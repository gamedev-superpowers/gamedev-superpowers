## Por que uma lista de luzes por tile da tela não basta

Um frame em `1920 × 1080` tem `2.073.600` pixels. Com `500` luzes pontuais dinâmicas, um shader forward simples calcula `2.073.600 × 500 = 1,037 bilhão` interações de luz em todo frame. O overdraw, em que um pixel é sombreado mais de uma vez, soma-se a isso. A maioria dessas luzes não acrescenta nada, porque estão atrás da câmera, de lado ou longe demais para alcançar o pixel.

O tiled shading reduz esse trabalho. Ele divide a tela em tiles quadrados, normalmente de `16 × 16` pixels, e monta uma lista de luzes para cada tile. Numa arena plana, isso funciona bem. Funciona mal quando um mesmo tile tem algo perto e algo longe, como um corrimão a `2 m` da câmera e a parede de um beco a `80 m` dela.

```text
Vista lateral de um tile 2D da tela (uma linha de visada longa):

Câmera -->  | corrimão (2 m) |   [ar vazio]   * * * *   | beco (80 m) | * *
            ^                                                          ^
            o tile mantém na mesma lista as luzes de 2 m até 80 m
```

Cada pixel do corrimão então percorre os postes de luz a `78 m` de distância. O clustered shading (Olsson, Billeter e Assarsson, HPG 2012) divide também cada tile pela profundidade de visão, a distância até a câmera. Isso transforma a vista numa grade 3D de células chamadas ==clusters==, ou froxels. O corrimão e o beco caem em fatias de profundidade diferentes, então cada pixel testa só as luzes perto da sua própria profundidade.

---

## Fatias iguais e fatias logarítmicas

Suponha que uma câmera veja de `near = 0,1 m` até `far = 1000 m`, e que a grade tenha `24` fatias de profundidade (`nz = 24`).

Com fatiamento linear, cada fatia tem a mesma profundidade: `(1000 - 0,1) / 24 ≈ 41,66 m`. A fatia `0` vai então de `0,1 m` até `41,8 m`, que é quase tudo o que o jogador consegue andar. As fatias `10..23` ficam a mais de `416 m`, onde há pouco o que iluminar.

==Fatiamento logarítmico==, também chamado de exponencial, faz cada fatia ser mais profunda que a anterior pelo mesmo fator. Isso combina com a perspectiva, em que as coisas diminuem com a distância, então os clusters mantêm mais ou menos a forma de um cubo do primeiro plano até o horizonte. A fatia `i` começa em `near * pow(far / near, i / nz)`.

O shader precisa do sentido contrário: ele conhece a profundidade de um pixel e procura a fatia. Com `viewZ` como profundidade de visão positiva, isso é um logaritmo, uma escala e um deslocamento:

```text
i = floor(nz * log(viewZ / near) / log(far / near))
  = floor(log(viewZ) * sliceScale + sliceBias)
```

Com `near = 0,1 m`, `far = 1000 m` e `24` fatias, cada fatia é `10000^(1/24) ≈ 1,468` vezes mais profunda que a anterior:

| Fatia | Z próximo (m) | Z distante (m) | Espessura (m) |
| ---: | ---: | ---: | ---: |
| 0 | 0,10 | 0,15 | 0,05 |
| 4 | 0,46 | 0,68 | 0,22 |
| 8 | 2,15 | 3,16 | 1,01 |
| 12 | 10,00 | 14,68 | 4,68 |
| 16 | 46,42 | 68,13 | 21,71 |
| 23 | 681,29 | 1000,00 | 318,71 |

As fatias `0..12` cobrem os primeiros `14,7 m` em passos finos, e as fatias `16..23` ainda alcançam a cidade distante.

> [!TIP] Calcule a escala e o deslocamento uma vez, na CPU
> Passe `sliceScale = nz / log(far / near)` e `sliceBias = -nz * log(near) / log(far / near)` como uniforms. A fatia é então `floor(log(viewZ) * sliceScale + sliceBias)`. Prenda o resultado entre 0 e nz − 1, também no plano distante. Os slides sobre o DOOM (2016) trazem a mesma fórmula, com um plano próximo e um plano distante estendidos.

---

## Quanta memória as listas ocupam

Uma grade de exemplo tem `16 × 9 × 24 = 3.456` clusters. Em `1920 × 1080`, cada um cobre `120 × 120` pixels da tela. Uma grade mais fina, de `32 × 18 × 24 = 13.824` clusters, tem tiles de `60 × 60` pixels. A primeira grade precisa destes buffers:

| Buffer | Tamanho do elemento | Quantidade (`16 × 9 × 24`) | Total em bytes |
| --- | ---: | ---: | ---: |
| `clusterAABBs` (mín/máx no espaço de visão) | 32 B (`vec4` × 2) | 3.456 | 110,6 KB |
| `clusterGrid` (`offset`, `count`) | 8 B (`u32` × 2) | 3.456 | 27,6 KB |
| `lightIndices` (lista global compacta) | 4 B (`u32`) | 3.456 × 64 no máximo | 884,7 KB |
| `lights` (posição, raio, cor, intensidade) | 32 B (`vec4` × 2) | 1.024 luzes | 32,8 KB |

As caixas em volta dos clusters são medidas a partir da câmera, então continuam iguais quando a câmera se move. Só as posições das luzes no espaço de visão mudam. Refaça as caixas quando a grade, a viewport ou a projeção mudarem, o que inclui as distâncias próxima e distante.

---

## As três etapas em WGSL

1. Construa uma caixa em volta de cada cluster no espaço de visão. Repita isso só quando a projeção ou a grade mudarem.
2. Teste as luzes pontuais contra cada caixa e escreva os acertos numa lista compartilhada. Isso roda uma vez por frame.
3. No fragment shader, ache o cluster do pixel e faça cada luz cair a zero no seu raio.

Cada caixa é uma AABB, uma axis-aligned bounding box, cujos lados seguem os eixos da câmera. O exemplo assume uma câmera em perspectiva que olha para o Z negativo, e a profundidade padrão do WebGPU.

Coloque cada etapa no seu próprio módulo de shader. As duas etapas de compute compartilham as declarações de `ClusterParams` e `ClusterAABB`. Os auxiliares do fragment precisam do mesmo uniform `params`, e de bindings de storage somente leitura para as luzes e os intervalos.

### Construa as caixas dos clusters

```wgsl
struct ClusterAABB {
    minPoint: vec4f,
    maxPoint: vec4f,
};

struct ClusterParams {
    invProj:    mat4x4f,
    gridSize:   vec3u,  // ex.: (16, 9, 24)
    zNear:      f32,
    screenSize: vec2f,  // pixels
    zFar:       f32,
    _pad:       f32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read_write> aabbs: array<ClusterAABB>;

fn screenToView(screenXY: vec2f) -> vec3f {
    let ndc = vec4f(
        screenXY / params.screenSize * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0),
        0.0, // plano próximo na profundidade NDC [0, 1] do WebGPU/D3D
        1.0,
    );
    let view = params.invProj * ndc;
    return view.xyz / view.w;
}

// Interseciona um raio de visão, saindo da origem, com o plano z = planeZ.
// O espaço de visão destro olha para -Z, então planeZ é negativo.
fn rayToZPlane(rayDir: vec3f, planeZ: f32) -> vec3f {
    return rayDir * (planeZ / rayDir.z);
}

@compute @workgroup_size(1, 1, 1)
fn build_aabbs(@builtin(global_invocation_id) id: vec3u) {
    if (any(id >= params.gridSize)) { return; }

    let tileSize = params.screenSize / vec2f(params.gridSize.xy);
    let minPx = vec2f(id.xy) * tileSize;
    let maxPx = minPx + tileSize;

    // A origem da tela no WebGPU/D3D é o canto superior esquerdo; screenToView inverte o Y para o NDC.
    let minView = screenToView(minPx);
    let maxView = screenToView(maxPx);

    let nz = f32(params.gridSize.z);
    let ratio = params.zFar / params.zNear;
    let sliceNear = -params.zNear * pow(ratio, f32(id.z) / nz);
    let sliceFar  = -params.zNear * pow(ratio, f32(id.z + 1u) / nz);

    let p0 = rayToZPlane(minView, sliceNear);
    let p1 = rayToZPlane(minView, sliceFar);
    let p2 = rayToZPlane(maxView, sliceNear);
    let p3 = rayToZPlane(maxView, sliceFar);

    let idx = id.x + id.y * params.gridSize.x + id.z * params.gridSize.x * params.gridSize.y;
    aabbs[idx].minPoint = vec4f(min(min(p0, p1), min(p2, p3)), 0.0);
    aabbs[idx].maxPoint = vec4f(max(max(p0, p1), max(p2, p3)), 0.0);
}
```
```plain
Divide tudo o que a câmera pode ver em pequenas caixas, e descobre onde cada caixa fica. Roda uma vez para cada caixa.

1. Corte a tela em tiles, por exemplo 16 na horizontal e 9 na vertical. Ache dois cantos opostos do tile que pertence a esta caixa.
2. Transforme os dois cantos em linhas que começam na câmera.
3. Corte a profundidade em fatias. Cada fatia é mais grossa que a anterior pelo mesmo fator, então as fatias perto da câmera são finas.
4. A caixa é onde as duas linhas cruzam a frente e o fundo da fatia. Guarde o seu canto menor e o seu canto maior.
```

### Reúna as luzes de cada cluster

```wgsl
struct PointLight {
    posRadius: vec4f,      // xyz = posição no espaço de visão, w = raio
    colorIntensity: vec4f, // rgb = cor linear, w = intensidade
};

struct ClusterSpan {
    offset: u32,
    count:  u32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read> aabbs: array<ClusterAABB>;
@group(0) @binding(2) var<storage, read> lights: array<PointLight>;
@group(0) @binding(3) var<storage, read_write> spans: array<ClusterSpan>;
@group(0) @binding(4) var<storage, read_write> lightIndices: array<u32>;
@group(0) @binding(5) var<storage, read_write> globalCounter: atomic<u32>;
@group(0) @binding(6) var<storage, read_write> overflowCount: atomic<u32>;

const MAX_LIGHTS_PER_CLUSTER: u32 = 64u;

fn sphereIntersectsAABB(center: vec3f, radius: f32, bmin: vec3f, bmax: vec3f) -> bool {
    let closest = clamp(center, bmin, bmax);
    let d = center - closest;
    return dot(d, d) <= radius * radius;
}

@compute @workgroup_size(64, 1, 1)
fn cull_lights(@builtin(global_invocation_id) gid: vec3u) {
    let clusterCount = params.gridSize.x * params.gridSize.y * params.gridSize.z;
    let c = gid.x;
    if (c >= clusterCount) { return; }

    let bmin = aabbs[c].minPoint.xyz;
    let bmax = aabbs[c].maxPoint.xyz;
    let totalLights = arrayLength(&lights);
    let maxIndices = arrayLength(&lightIndices);

    var localList: array<u32, MAX_LIGHTS_PER_CLUSTER>;
    var count: u32 = 0u;
    var overflowed = false;

    for (var i: u32 = 0u; i < totalLights; i++) {
        let l = lights[i];
        if (sphereIntersectsAABB(l.posRadius.xyz, l.posRadius.w, bmin, bmax)) {
            if (count < MAX_LIGHTS_PER_CLUSTER) {
                localList[count] = i;
                count++;
            } else {
                overflowed = true;
            }
        }
    }

    let offset = atomicAdd(&globalCounter, count);
    if (overflowed || offset + count > maxIndices) {
        atomicAdd(&overflowCount, 1u);
        spans[c] = ClusterSpan(0u, 0xffffffffu);
        return;
    }

    for (var j: u32 = 0u; j < count; j++) {
        lightIndices[offset + j] = localList[j];
    }
    spans[c] = ClusterSpan(offset, count);
}
```
```plain
Faz uma lista de luzes para cada caixa. Um pixel então olha só para as luzes que podem alcançá-lo.

1. Para cada luz, ache o ponto da caixa mais próximo dela. Se esse ponto estiver ao alcance da luz, coloque a luz na lista. A lista tem espaço para 64.
2. Todas as listas dividem um único array longo. Um contador compartilhado dá a cada caixa a sua parte, para que duas caixas nunca escrevam no mesmo lugar.
3. Copie a lista para lá, e anote onde ela começa e quanto ela tem.
4. Se a lista ou o array estiverem cheios, marque a caixa, e conte isso. O código de desenho então percorre todas as luzes dessa caixa, o que é lento, mas correto.
```

Um intervalo com a contagem `0xffffffffu` marca um cluster que transbordou. Para ele, pule o buffer de índices e percorra todas as luzes locais. Zere `globalCounter` e `overflowCount` com `0` antes de cada dispatch, e mantenha o número de clusters vezes o limite por cluster dentro do alcance do contador sem sinal. Com mais de `1.024` luzes, copie-as para a memória `var<workgroup>` em lotes de 64. As threads de um workgroup passam então a compartilhar uma leitura de cada luz, em vez de buscá-la de novo na memória de vídeo.

### Ache o cluster de um pixel e faça suas luzes esmaecerem

```wgsl
fn clusterIndex(fragCoord: vec2f, viewZPos: f32, sliceScale: f32, sliceBias: f32) -> u32 {
    let tile = vec2u(clamp(
        fragCoord / (params.screenSize / vec2f(params.gridSize.xy)),
        vec2f(0.0),
        vec2f(params.gridSize.xy - vec2u(1u)),
    ));
    let slice = u32(clamp(
        floor(log(max(viewZPos, params.zNear)) * sliceScale + sliceBias),
        0.0,
        f32(params.gridSize.z - 1u),
    ));
    return tile.x
        + tile.y * params.gridSize.x
        + slice * params.gridSize.x * params.gridSize.y;
}

// Janela suave de Karis (SIGGRAPH 2013), para que a atenuação chegue a zero exato no raio.
fn pointLightAttenuation(dist: f32, radius: f32) -> f32 {
    let invSq = 1.0 / max(dist * dist, 1e-4);
    let r4 = pow(dist / radius, 4.0);
    let window = pow(clamp(1.0 - r4, 0.0, 1.0), 2.0);
    return invSq * window;
}
```
```plain
Dois auxiliares para desenhar com essas listas.

1. O primeiro acha a caixa em que um pixel está. O tile vem da posição na tela, e a fatia, do logaritmo da profundidade. Então nenhuma busca é necessária.
2. O segundo diz quão forte é uma luz a uma distância. A luz real nunca chega exatamente a zero. Esta curva é dobrada para que chegue, exatamente no alcance da luz. Sem isso, você veria onde a luz é cortada.
```

---

## O que dá errado

1. Bordas quadradas onde uma luz para. `1 / d²` nunca chega a zero. Sem a janela suave acima, uma luz que some do cluster seguinte termina na fronteira entre os dois, onde `1 / d²` ainda está acima de zero.
2. Lâmpadas que somem. Quando um cluster tem mais de `MAX_LIGHTS_PER_CLUSTER` luzes, ou o buffer de índices compartilhado está cheio, uma lista encurtada deixa de lado as últimas. Isso costuma deixar retângulos escuros, e lâmpadas piscando conforme a câmera gira. Conte os transbordamentos, e mostre o número de luzes por cluster como um mapa de calor numa visão de depuração.
3. Luzes sem limite. Uma luz local que cobre a vista inteira cai em todos os clusters. Dê a cada luz local um raio finito, e trate as luzes direcionais fora do loop dos clusters.
4. O sinal errado do Z do espaço de visão. Com esta câmera, use `-viewPosition.z`. Sem o sinal de menos, o clamp antes do logaritmo empurra todo ponto visível para o plano próximo.
5. Superfícies transparentes num renderizador deferred. O clustered forward shading (Forward+ no Unity URP e no Godot) ilumina as superfícies opacas e as transparentes pelo mesmo buffer de clusters, e mantém o MSAA de hardware. Um renderizador deferred ainda precisa de uma passada forward para as transparentes.
6. Caixas grandes demais. Uma caixa alinhada aos eixos em volta de um cluster inclinado é maior que o próprio cluster. Em fatias profundas, ou com um campo de visão largo, luzes de fora do cluster ainda podem tocar a sua caixa e alongar a lista. Testes contra os planos do cluster, ou tiles menores, reduzem isso.
