## Pixels vezes luzes

Pegue uma tela de `1920 × 1080`, que tem cerca de `2.07 milhões` de pixels, e uma cena com `200` luzes pontuais dinâmicas.

O forward shading comum calcula cada luz para cada pixel de cada malha. São `2.07M × 200 ≈ 415 milhões` de avaliações de luz por frame, e mais com overdraw, quando um pixel é desenhado várias vezes. A maioria dessas 200 luzes pode estar a 80 metros de distância e somar exatamente `0.0` ao pixel.

Três métodos evitam multiplicar todos os pixels por todas as luzes: deferred shading, tiled shading e clustered shading.

---

## Três jeitos de checar menos luzes

### Deferred shading

O frame é desenhado em duas passadas:

1. A passada de geometria desenha cada malha opaca uma vez e escreve as propriedades da superfície em um conjunto de imagens, o ==G-buffer==. Costumam ser 3 ou 4: a cor base (albedo), a normal, a rugosidade e o metálico, e a luz emitida, além da profundidade.
2. A passada de iluminação desenha uma esfera ou um cone para cada luz. Só os pixels dentro dela leem o G-buffer e somam aquela luz.

O preço é o tráfego de memória. Em `1920×1080`, um G-buffer com 24 bytes por pixel tem cerca de `50 MB`, escritos na primeira passada e lidos na segunda. Em 4K são cerca de `200 MB` por passada. Um celular consegue manter um bloco da tela por vez na memória rápida do chip. Numa GPU de desktop, tudo passa pela memória de vídeo. Há mais dois limites:

- Superfícies transparentes não podem usar o G-buffer, porque cada pixel tem espaço para a profundidade e a normal de uma única superfície. Elas precisam de uma passada forward separada.
- O MSAA por hardware suaviza bordas guardando várias amostras por pixel, e isso deixa o G-buffer bem maior. Quatro amostras podem multiplicar por quatro o armazenamento bruto, embora compressão e caches mudem o tráfego real. Por isso os engines deferred dependem de TAA, que suaviza as bordas com a ajuda de frames anteriores.

### Tiled shading

O tiled shading corta a tela em quadrados, tipicamente de `16×16` pixels. Em 1080p, isso dá `120 × 68 = 8.160` tiles. Com forward shading chama-se Forward+, e com G-buffer, tiled deferred.

1. Uma primeira passada desenha só a profundidade das superfícies opacas. É rápida, porque nada é sombreado.
2. Um compute shader percorre os tiles. Para cada um, ele encontra a menor e a maior profundidade dos seus 256 pixels (`minDepth` e `maxDepth`) e monta um volume 3D estreito entre elas. Testa todas as luzes contra esse volume e escreve uma lista curta de luzes.
3. Na passada de sombreamento, cada pixel busca o seu tile (`floor(gl_FragCoord.xy / 16.0)`) e percorre só as luzes dessa lista.

O ponto fraco é um tile que tem algo perto e algo longe. Com o cano de uma arma a 0,5 m e o céu a 500 m, `minDepth..maxDepth` cobre o nível inteiro, então toda luz ao longo desses 500 m cai na lista.

### Clustered shading

O clustered shading também corta os tiles em profundidade, o que dá uma grade 3D de células chamadas ==froxels==, ou clusters. As fatias seguem um logaritmo: finas perto da câmera e espaçadas ao longe.

```text
Fatias logarítmicas para a profundidade de visão positiva z, com 0 < zNear < zFar:
slice = clamp(floor(log(max(z, zNear) / zNear) / log(zFar / zNear) * numSlices), 0, numSlices - 1)

Exemplo (DOOM 2016): 16 × 8 × 24 = 3.072 clusters
  - Não é preciso um depth pre-pass só para descartar luzes
  - Funciona igual para geometria opaca e transparente
  - Um salto de profundidade não enche mais a lista do tile inteiro
```

| Método | Testes de luz por pixel | G-buffer | MSAA | Superfícies transparentes | Principal fraqueza |
| --- | --- | --- | --- | --- | --- |
| Forward | N (todas as luzes) | Nenhum | Nativo | Nativo | O trabalho cresce com cada luz |
| Deferred | Luzes que se sobrepõem | Grande (16–32 bytes por pixel) | Caro | Precisam de uma passada forward | Tráfego de memória, número de materiais, MSAA |
| Tiled forward (Forward+) | Lista do tile | Nenhum (primeira passada para a profundidade) | Nativo | Precisam de uma lista que ignore a profundidade das superfícies opacas | Saltos de profundidade deixam as listas longas |
| Clustered | Lista do froxel | Nenhum (opcional) | Nativo | Nativo | Memória para as listas, e uma passada de compute |

---

## Um shader tiled em GLSL

Este fragment shader lê listas montadas antes. Cada tile guarda o número total de luzes que o tocam, mas só o número de índices que cabem. Quando há mais luzes do que isso, o shader usa todas as luzes da cena.

```glsl
struct Light {
    vec4 posRadius; // xyz = world/view pos, w = radius
    vec4 colorInt;  // rgb = color,          w = intensity
};

layout(std430, binding = 0) readonly buffer Lights      { Light lights[]; };
layout(std430, binding = 1) readonly buffer TileCounts  { uint  tileCount[]; };
layout(std430, binding = 2) readonly buffer TileIndices { uint  tileLightIdx[]; };

uniform uint uTileCols;
uniform uint uMaxLightsPerTile;
uniform uint uTotalLights;

vec3 evalPointLight(Light L, vec3 P, vec3 N, vec3 albedo) {
    vec3 toL = L.posRadius.xyz - P;
    float d2 = dot(toL, toL);
    float r  = L.posRadius.w;
    if (d2 == 0.0 || d2 >= r * r) return vec3(0.0);

    float d = sqrt(d2);
    float ndotl = max(dot(N, toL / d), 0.0);
    // Smooth windowing attenuation (Karis / UE4) reaches exact 0 at r
    float ratio = d / r;
    float win = clamp(1.0 - ratio * ratio * ratio * ratio, 0.0, 1.0);
    float atten = (win * win) / (d2 + 1.0);
    return albedo * L.colorInt.rgb * L.colorInt.w * ndotl * atten;
}

vec3 shadeTiled(vec3 P, vec3 N, vec3 albedo) {
    uvec2 tile = uvec2(gl_FragCoord.xy) / 16u;
    uint tileId = tile.y * uTileCols + tile.x;
    uint count  = tileCount[tileId];
    bool overflow = count > uMaxLightsPerTile;
    if (overflow) count = uTotalLights;
    uint base   = tileId * uMaxLightsPerTile;

    vec3 sum = vec3(0.0);
    for (uint i = 0u; i < count; ++i) {
        uint idx = overflow ? i : tileLightIdx[base + i];
        sum += evalPointLight(lights[idx], P, N, albedo);
    }
    return sum;
}
```
```plain
Ilumina um pixel só com as lâmpadas que podem alcançar esta parte da tela.

1. A tela é cortada em tiles de 16 × 16 pixels. Uma etapa anterior montou uma lista de lâmpadas para cada tile. Ache o tile deste pixel, e a lista dele.
2. Some a luz das lâmpadas da lista. Ela depende da distância e de quão de frente a luz cai sobre a superfície.
3. A luz de uma lâmpada termina exatamente no seu alcance, então você nunca vê uma borda.
4. Se um tile tem mais lâmpadas do que a lista consegue guardar, percorra todas as lâmpadas. É lento, mas correto.
```

> [!IMPORTANT] Faça cada luz se apagar a zero no seu raio
> `1 / d²` nunca chega a zero. Se uma luz ainda somar 2% na borda da sua esfera de descarte, aparece um degrau duro ao longo das bordas dos tiles. Multiplique por uma janela suave como `saturate(1 - (d/r)^4)^2`.

---

## O que dá errado

- Uma lista curta demais. Com `uMaxLightsPerTile = 32`, uma explosão que põe 60 luzes numa sala não cabe. As luzes extras somem e piscam conforme a câmera gira. Mantenha uma lista compartilhada com um deslocamento e uma contagem para cada tile, ou use o fallback acima, e registre cada estouro.
- Pixels que esperam uns pelos outros. A GPU sombreia um grupo de pixels em passo, e na mesma rodada do laço eles podem ler luzes diferentes. Os pixels com lista curta ficam esperando os de lista longa. Não entregue um único índice de luz ao grupo inteiro quando as listas são diferentes, senão alguns pixels são sombreados com a luz errada.
- Superfícies transparentes num renderer deferred. Água, vidro e partículas não podem escrever no G-buffer. Se o caminho deferred é o único, elas ficam sem luz ou perdem as luzes dinâmicas.
- Ajustar sem uma visualização de depuração. Antes de mudar o tamanho dos tiles ou o número de clusters, desenhe uma sobreposição que pinte cada tile por `count / maxLights`. Ela mostra onde os saltos de profundidade deixam as listas longas.
