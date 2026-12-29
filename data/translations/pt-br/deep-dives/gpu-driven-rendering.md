## O que as draw calls custam para a CPU

Em um renderizador tradicional, a CPU percorre os objetos da cena um por um. Ela testa cada caixa delimitadora contra o frustum da câmera, vincula o buffer de vértices e o material, e registra uma draw call (`vkCmdDrawIndexed` / `DrawIndexedInstanced`).

É aqui que o tempo vai embora:

- Cada draw call custa tempo de CPU para fazer culling, registrar e submeter. Esse tempo cresce com o número de objetos na cena, mesmo quando poucos acabam na tela.
- A 60 fps um quadro dura 16,7 ms. Digamos que culling e registro levem 1 µs por objeto (um exemplo; meça o seu): 10.000 objetos custam 10 ms, e 50.000 custam 50 ms, antes de a GPU ter desenhado qualquer coisa.
- Enquanto isso, a GPU pode ficar ociosa, esperando comandos que ela daria conta de processar facilmente.
- Consultas de oclusão por hardware (`BeginQuery` / `GetQueryObject`) não poupam a CPU. A resposta precisa voltar da GPU, então ou trava o pipeline ou chega com alguns quadros de atraso, e os props aparecem de repente quando a câmera gira rápido.

No ==GPU-driven rendering==, a CPU envia os dados da cena uma vez e emite um único comando de desenho indireto. Shaders de compute na GPU testam quais objetos estão visíveis, escolhem o nível de detalhe e escrevem os comandos de desenho.

---

## Buffers compartilhados e culling em duas fases

Um `vkCmdDrawIndexedIndirectCount` (ou `ExecuteIndirect` no DirectX 12) pode desenhar milhares de malhas diferentes. Três coisas precisam estar no lugar para isso:

1. Buffers de geometria compartilhados. Os vértices de todas as malhas estáticas vão para um único storage buffer grande, e os índices para um único index buffer grande. Cada malha passa a ser três números, 12 bytes: `{indexCount, firstIndex, vertexOffset}`.
2. Materiais consultados por número. `gl_DrawID` (ou `firstInstance` / `gl_BaseInstance`) diz aos shaders de vértice e de fragmento a qual desenho pertencem. Com isso, eles encontram a matriz de transformação, o material e as texturas do objeto em arrays globais. Isso se chama bindless, porque nada precisa ser vinculado entre duas malhas.
3. Culling de oclusão em duas fases. Ele usa uma ==pirâmide de profundidade== (Z-buffer hierárquico, ou Hi-Z), que é o buffer de profundidade mais uma cadeia de cópias cada vez menores, para que poucas leituras testem um objeto inteiro. A única pirâmide que existe quando um quadro começa é a do quadro anterior, e ela está desatualizada onde algo se moveu. Então o renderizador desenha, constrói uma pirâmide nova e testa de novo os objetos rejeitados. Nenhum objeto aparece com um quadro de atraso, e a CPU nunca precisa ler nada de volta:

```text
  Todas as N instâncias (SSBO)
         │
         ▼
  [Culling em compute, fase 1] ──► Teste de frustum + teste contra a pirâmide Hi-Z do QUADRO ANTERIOR
         │                    ├─ Visível agora    ──► DrawBuffer_Fase1
         │                    └─ Ocluído pelo anterior ──► FalseNegativeList (guardar para a fase 2)
         ▼
  [Desenho indireto, fase 1] ──► Desenha tudo que passou na fase 1 no G-Buffer / Profundidade
         │
         ▼
  [Constrói o Hi-Z atual]    ──► Reduz o buffer de profundidade em uma cadeia de mips min/max conservadora
         │
         ▼
  [Culling em compute, fase 2] ──► Testa de novo SÓ a FalseNegativeList contra o Hi-Z ATUAL
         │                    (pega objetos revelados pelo movimento da câmera NESTE quadro!)
         ▼
  [Desenho indireto, fase 2] ──► Desenha os objetos recém-revelados (sem pop-in de 1 quadro!)
         │
         ▼
  [Reconstrói o Hi-Z final]  ──► Guardado como o Hi-Z do quadro anterior do próximo quadro
```

> [!NOTE] A pirâmide de profundidade com Z reverso
> Com Z reverso, o plano próximo é `1.0`, o plano distante é `0.0` e o teste de profundidade é `GL_GREATER`. Cada texel de uma cópia menor então pega o `min()` dos 2×2 texels que substitui, que é a profundidade mais distante naquele bloco da tela. Use uma pirâmide com potência de dois, porque uma cópia de tamanho ímpar deixa uma linha de fora. Quando a profundidade mais próxima da caixa projetada do objeto (`maxZ`) é menor que o texel (`hizMinZ`), a geometria mais próxima com certeza esconde o objeto.

---

## Um shader de culling em GLSL

Este shader de compute em Vulkan GLSL 4.60 faz culling das instâncias em paralelo. Ele projeta cada esfera delimitadora na tela, escolhe o nível da pirâmide em que a esfera cobre no máximo 2×2 texels, e acrescenta um `VkDrawIndexedIndirectCommand` para cada instância que sobrevive.

```glsl
#version 460
#extension GL_KHR_shader_subgroup_ballot : require

layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;

struct InstanceData {
    vec4 sphereBounds;   // xyz = world center, w = world radius
    uint indexCount;
    uint firstIndex;
    int  vertexOffset;
    uint materialAndLod;
};

struct DrawIndexedIndirectCommand {
    uint indexCount;
    uint instanceCount;
    uint firstIndex;
    int  vertexOffset;
    uint firstInstance;
};

layout(std430, binding = 0) readonly  buffer Instances { InstanceData instances[]; };
layout(std430, binding = 1) writeonly buffer OutDraws  { DrawIndexedIndirectCommand draws[]; };
layout(std430, binding = 2) writeonly buffer OutIds    { uint visibleInstanceIds[]; };
layout(std430, binding = 3) buffer DrawCounter         { uint drawCount; };

layout(binding = 4) uniform sampler2D hizPyramid; // Reverse-Z min-depth mip chain. Point sampling, clamp to edge.

layout(push_constant) uniform CullParams {
    mat4 view;
    vec4 frustumPlanes[6]; // Normalized world-space planes, normals pointing inward
    float P00;             // proj[0][0]
    float P11;             // proj[1][1]
    float zNear;           // Positive near-plane distance (Reverse-Z: depth = zNear / -viewZ)
    uint  instanceCount;
    vec2  hizSize;         // Base mip width, height in pixels
} pc;

// Exact screen-space AABB of a view-space sphere (Mara & McGuire 2013).
// Returns false if sphere intersects the near plane (conservatively mark visible).
bool projectSphereToUV(vec3 c, float r, out vec4 aabbUV) {
    if (-c.z - r < pc.zNear) return false;

    vec2 cx = vec2(c.x, -c.z);
    vec2 vx = vec2(sqrt(max(dot(cx, cx) - r * r, 0.0)), r);
    vec2 minx = mat2(vx.x, vx.y, -vx.y, vx.x) * cx;
    vec2 maxx = mat2(vx.x, -vx.y, vx.y, vx.x) * cx;

    vec2 cy = vec2(c.y, -c.z);
    vec2 vy = vec2(sqrt(max(dot(cy, cy) - r * r, 0.0)), r);
    vec2 miny = mat2(vy.x, vy.y, -vy.y, vy.x) * cy;
    vec2 maxy = mat2(vy.x, -vy.y, vy.y, vy.x) * cy;

    // NDC [-1, 1] -> UV [0, 1]. P11 keeps its sign: negative in the usual Vulkan projection (y down).
    // With a y-up projection and a flipped viewport, use 0.5 - 0.5 * y instead.
    vec2 a = vec2(minx.x / minx.y * pc.P00, miny.x / miny.y * pc.P11);
    vec2 b = vec2(maxx.x / maxx.y * pc.P00, maxy.x / maxy.y * pc.P11);
    aabbUV = clamp(vec4(min(a, b), max(a, b)) * 0.5 + 0.5, 0.0, 1.0);
    return true;
}

void main() {
    uint idx = gl_GlobalInvocationID.x;
    bool visible = (idx < pc.instanceCount);
    InstanceData inst;

    if (visible) {
        inst = instances[idx];
        vec3 centerW = inst.sphereBounds.xyz;
        float radius = inst.sphereBounds.w;

        // 1. Six-plane world-space frustum cull.
        for (int i = 0; i < 6; ++i) {
            if (dot(pc.frustumPlanes[i].xyz, centerW) + pc.frustumPlanes[i].w < -radius) {
                visible = false;
                break;
            }
        }

        // 2. Conservative Reverse-Z Hi-Z occlusion test.
        if (visible) {
            vec3 centerV = (pc.view * vec4(centerW, 1.0)).xyz;
            vec4 uv;
            if (projectSphereToUV(centerV, radius, uv)) {
                vec2 sizePx = (uv.zw - uv.xy) * pc.hizSize;
                float mip = ceil(log2(max(max(sizePx.x, sizePx.y), 1.0)));

                // Sample the 4 corners at the mip where the box spans <= 2x2 texels.
                float d00 = textureLod(hizPyramid, uv.xy, mip).r;
                float d10 = textureLod(hizPyramid, vec2(uv.z, uv.y), mip).r;
                float d01 = textureLod(hizPyramid, vec2(uv.x, uv.w), mip).r;
                float d11 = textureLod(hizPyramid, uv.zw, mip).r;
                float hizFarthest = min(min(d00, d10), min(d01, d11));

                // Closest point on the sphere in Reverse-Z (larger Z = closer to camera).
                float sphereNearestZ = pc.zNear / (-centerV.z - radius);
                if (sphereNearestZ < hizFarthest) {
                    visible = false;
                }
            }
        }
    }

    // 3. Subgroup ballot compaction: 1 global atomic per wave of 32 or 64 threads.
    uvec4 ballot = subgroupBallot(visible);
    uint localCount = subgroupBallotBitCount(ballot);
    uint baseSlot = 0;
    if (subgroupElect() && localCount > 0) {
        baseSlot = atomicAdd(drawCount, localCount);
    }
    baseSlot = subgroupBroadcastFirst(baseSlot);

    if (visible) {
        uint slot = baseSlot + subgroupBallotExclusiveBitCount(ballot);
        visibleInstanceIds[slot] = idx;
        draws[slot] = DrawIndexedIndirectCommand(
            inst.indexCount,
            1u,
            inst.firstIndex,
            inst.vertexOffset,
            slot
        );
    }
}
```
```plain
Deixa a placa de vídeo decidir o que precisa desenhar. Roda uma vez para cada objeto da cena.

1. Coloque uma bola em volta do objeto. Se a bola estiver fora da vista, descarte o objeto.
2. Encontre o retângulo que a bola cobre na tela.
3. Procure o ponto mais distante que já foi desenhado nesse retângulo. Um conjunto de cópias cada vez menores da imagem de profundidade responde com quatro amostras. Se a bola inteira estiver atrás dele, o objeto está escondido, então descarte-o.
4. Escreva um comando de desenho para cada objeto que sobrou. Um grupo de 32 ou 64 reserva seus lugares na lista com um único pedido. Pedidos individuais teriam de esperar na fila.
```

---

## Tempos medidos

A Ubisoft publicou tempos para uma cena de estresse (SIGGRAPH 2015): 250.000 objetos móveis separados e 1 GB de dados de malha em um Xbox One em 1080p.

| Etapa | Primeira fase | Segunda fase |
| --- | --- | --- |
| Culling de objetos e LOD | 0,28 ms | 0,26 ms |
| Culling de clusters | 0,09 ms | 0,04 ms |
| Desenho (G-buffer) | 1,60 ms | menos de 0,01 ms |
| Pirâmide de profundidade | 0,06 ms | |
| GPU no total | 2,3 ms | |
| CPU no total | 0,2 ms em um núcleo | |

A última linha mostra o ganho: um quarto de milhão de objetos por 0,2 ms de tempo de CPU. No próprio Assassin's Creed Unity, a mesma palestra relata de 1 a 2 ordens de grandeza menos draw calls, mas menos de 10% a mais de trabalho de geometria na GPU.

O culling em si é sobretudo leitura de memória. Com 32 bytes por instância, 100.000 instâncias são 3,2 MB por passagem, então mantenha `InstanceData` pequeno.

A última parte do shader também economiza tempo. Sem `subgroupBallot`, cada thread sobrevivente faz o seu próprio `atomicAdd` no mesmo contador, e elas entram em fila. Com ele, cada onda de 32 ou 64 threads faz um só.

Para ir além, divida malhas grandes em ==meshlets==, pedaços pequenos com tipicamente 64 vértices e até 126 triângulos cada. Rode os mesmos testes de frustum e Hi-Z para cada meshlet, mais um teste de cone que rejeita os que estão virados para longe da câmera. Uma estátua detalhada que está atrás de um pilar perde então a maior parte dos triângulos escondidos antes de um shader de vértice rodar. O Nanite da Unreal trabalha com clusters de 128 triângulos, no mesmo espírito.

---

## Falhas comuns, e quando deixar de fora

- Só uma fase. A profundidade do quadro anterior fica desatualizada quando a câmera passa pela quina de uma parede ou corta para um novo plano. Os objetos então somem por um quadro. Adicione a segunda fase, ou pule o teste Hi-Z depois de um teletransporte ou corte de câmera (`dot(prevForward, curForward) < 0.9`).
- Testar o centro da esfera em vez do seu ponto mais próximo (`-centerV.z - radius`). O centro de um objeto grande pode estar atrás de um pilar fino enquanto a frente do objeto aparece antes dele. O objeto então é descartado apesar de você poder vê-lo.
- Tipos demais de material. Um `DrawIndexedIndirectCount` roda com um único pipeline state object. Se 10.000 objetos usam 400 shaders e estados de mistura diferentes, você ainda precisa de 400 chamadas. Desenhe toda a geometria opaca com um único shader grande, ou use um visibility buffer: escreva `triangleID + instanceID` com um só pipeline, e depois sombreie os materiais em uma passagem de compute em tela cheia.
- Falta uma barreira entre a passagem de compute e o desenho. A fila gráfica lê `OutDraws` e `DrawCounter`. Sem uma barreira de pipeline `COMPUTE_SHADER → DRAW_INDIRECT`, ela pode lê-los cedo demais, e você tem geometria quebrada, geometria nenhuma ou uma GPU que trava.
- Usar isso em um jogo pequeno. Para até alguns milhares de objetos (a maioria dos jogos 2D, jogos indie estilizados, arenas internas pequenas), culling de frustum na CPU mais instancing é mais simples. É mais fácil de depurar no RenderDoc e nunca espera uma pirâmide de profundidade. Em alvos mais antigos, como WebGL2 e OpenGL ES 3.0, você não tem escolha, porque eles não têm shaders de compute nem `DrawIndirectCount`.
