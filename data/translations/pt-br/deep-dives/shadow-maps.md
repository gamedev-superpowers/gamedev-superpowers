## Por que um shadow map não basta ao ar livre

Um shadow map é uma imagem da fase tirada a partir da luz. Ele não guarda cores, só a distância da superfície mais próxima. Quando o jogo desenha a sua visão, ele consulta cada ponto nessa imagem. Um ponto mais longe da luz do que a distância guardada está na sombra.

Isso funciona em um quarto pequeno. Estique um mapa de `2048 × 2048` sobre uma fase ao ar livre de `500 m × 500 m`, e três coisas dão errado:

1. As sombras ficam grossas demais. Um pixel do mapa, chamado de ==texel==, cobre `500 / 2048 = 24.4 cm` de chão. Um poste de cerca com `10 cm` de largura pode cair entre os centros de dois texels e não projetar sombra nenhuma. Perto da câmera, as bordas das sombras parecem escadinhas.
2. O chão faz sombra em si mesmo. Um texel guarda uma única distância para todo o seu pedaço de chão. Onde o chão está inclinado para longe da luz por um ângulo `θ`, metade desse pedaço fica atrás da distância guardada, por até `Δz ≈ 0.5 · texelSize · tan(θ)`. Essas partes escurecem, e você vê listras. Isso é shadow acne.
3. As sombras se soltam. Uma tolerância grande na comparação (um depth bias de `0.05`) esconde as listras em chão íngreme. Em chão plano, ela empurra a sombra para longe do que a projeta, e pés e paredes parecem flutuar. Isso é peter-panning.

A cura tem duas partes: vários mapas para distâncias diferentes, e um bias que segue a inclinação do chão.

---

## Cascatas, texel snapping e normal offset

Coisas perto da câmera cobrem muitos pixels da sua tela, e coisas longe cobrem poucos. Um mapa só dá o mesmo detalhe para ambas. ==Cascaded shadow maps== (CSM) corta a visão em `3–4` faixas de distância e dá a cada faixa um mapa `2048 × 2048` próprio. A faixa perto da câmera é curta, então seus texels são pequenos. As seguintes ficam cada vez mais longas, geralmente por uma mistura de divisões iguais e divisões que crescem por um fator fixo (Zhang et al.):

```text
  Câmera ──►│ C0 (0–12m) │   C1 (12–40m)   │     C2 (40–130m)     │   C3 (130–400m)   │
  Tamanho do texel:   ~1.5 cm        ~4.8 cm              ~16 cm               ~48 cm
  (mapa 2048, campo vertical de 60°, 16:9, ajuste por esfera envolvente)

  Bias por normal-offset x bias de profundidade constante numa superfície inclinada:

     Raio de luz ▼              Degrau de profundidade plano do texel
         │  ───[ texel ]───     (metade da inclinação fica abaixo da profundidade do texel!)
         │        ╱ ↖
         │      ╱     N (o normal offset desloca a amostra PARA FORA ao longo de N em texelSize * filter * sin(θ))
         ▼    ╱
```

A parte de baixo do desenho mostra o bias. Antes da consulta, cada ponto é deslocado um pouco ao longo da sua normal, a direção para a qual a superfície aponta. Esse ==normal offset== levanta o ponto acima da distância guardada. Ele cresce com o tamanho do texel e com a inclinação, então o chão que encara a luz quase não se move e as sombras dele continuam presas.

Resta um problema. Quando a câmera se move ou gira, as bordas das sombras rastejam e tremeluzem. Há duas causas:

- O mapa muda de tamanho. Se ele é ajustado de forma justa à parte da visão que cobre, girar a câmera muda esse ajuste em todo frame, e todos os texels crescem ou encolhem com ele. Ajuste o mapa em torno de uma esfera que contenha essa parte da visão. Uma esfera tem o mesmo raio `R` em todos os lados.
- O mapa se move por uma fração de texel. Quando a câmera anda `0.3` texels, a grade inteira desloca `0.3` texels, e cada borda muda um pouco. Mova o mapa só em passos inteiros. Arredonde o centro dele `(cx, cy)` para múltiplos de `worldUnitsPerTexel = (2 * R) / shadowMapRes`. Isso se chama texel snapping.

---

## O código: cascatas em C++ e a consulta em GLSL

O código em C++ monta a matriz de uma cascata, com um tamanho que nunca muda e um centro ajustado por snapping. A profundidade vai de `[0, 1]`, de 0 perto da luz a 1 longe dela:

```cpp
#include <algorithm>
#include <array>
#include <cmath>

struct Vec3 { float x, y, z; };
struct Vec4 { float x, y, z, w; };
struct Mat4 { float m[16]; }; // Column-major

// Funções auxiliares que se espera da sua biblioteca de matemática:
Mat4 inverse(const Mat4& a);
Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up);
Mat4 orthoZO(float l, float r, float b, float t, float zNear, float zFar);
Mat4 mul(const Mat4& a, const Mat4& b);
Vec3 transformPoint(const Mat4& m, Vec3 p);

struct Cascade {
    Mat4 lightViewProj;
    float splitDepth;        // Plano distante desta cascata, em Z positivo no espaço de visão
    float worldUnitsPerTexel;
};

// Esquema prático de divisão (Zhang et al. 2006): mistura divisões logarítmicas e lineares.
void computeCascadeSplits(float camNear, float camFar, float lambda,
                          int count, float* outSplits) {
    float ratio = camFar / camNear;
    float range = camFar - camNear;
    for (int i = 0; i < count; ++i) {
        float p = float(i + 1) / float(count);
        float zLog = camNear * std::pow(ratio, p);
        float zLin = camNear + range * p;
        outSplits[i] = lambda * zLog + (1.0f - lambda) * zLin;
    }
}

Cascade buildStabilizedCascade(const Mat4& invCamViewProj,
                               float sliceNear01, float sliceFar01,
                               Vec3 lightDirUnit,
                               int shadowRes,
                               float casterPullback) {
    // 1. Desprojeta os 8 cantos NDC desta fatia do frustum para o espaço do mundo.
    std::array<Vec3, 8> corners{};
    int idx = 0;
    for (int z = 0; z < 2; ++z) {
        float ndcZ = (z == 0) ? sliceNear01 : sliceFar01;
        for (int y = 0; y < 2; ++y) {
            for (int x = 0; x < 2; ++x) {
                Vec3 ndc{x ? 1.0f : -1.0f, y ? 1.0f : -1.0f, ndcZ};
                corners[idx++] = transformPoint(invCamViewProj, ndc);
            }
        }
    }

    // 2. Calcula uma esfera envolvente invariante à rotação (evita o tremor ao girar a câmera).
    Vec3 center{0, 0, 0};
    for (Vec3 c : corners) { center.x += c.x; center.y += c.y; center.z += c.z; }
    center.x *= 0.125f; center.y *= 0.125f; center.z *= 0.125f;

    float radius = 0.0f;
    for (Vec3 c : corners) {
        float dx = c.x - center.x, dy = c.y - center.y, dz = c.z - center.z;
        radius = std::max(radius, std::sqrt(dx * dx + dy * dy + dz * dz));
    }
    // Arredonda o raio para cima em um passo fixo, para que o drift de float abaixo de um milímetro nunca redimensione os texels.
    radius = std::ceil(radius * 16.0f) / 16.0f;

    // 3. Monta a matriz de visão da luz e ajusta a origem a texels inteiros do shadow map.
    Vec3 up = (std::abs(lightDirUnit.y) > 0.99f) ? Vec3{0, 0, 1} : Vec3{0, 1, 0};
    Mat4 lightView = lookAt({0, 0, 0}, lightDirUnit, up);

    Vec3 centerLS = transformPoint(lightView, center);
    float worldUnitsPerTexel = (2.0f * radius) / float(shadowRes);
    centerLS.x = std::floor(centerLS.x / worldUnitsPerTexel) * worldUnitsPerTexel;
    centerLS.y = std::floor(centerLS.y / worldUnitsPerTexel) * worldUnitsPerTexel;

    // Recua o plano próximo, para que prédios altos ou montanhas atrás da câmera ainda projetem sombras.
    float zNear = -centerLS.z - radius - casterPullback;
    float zFar  = -centerLS.z + radius;
    Mat4 lightProj = orthoZO(
        centerLS.x - radius, centerLS.x + radius,
        centerLS.y - radius, centerLS.y + radius,
        zNear, zFar
    );

    // Quem chama define splitDepth a partir de computeCascadeSplits().
    return {mul(lightProj, lightView), 0.0f, worldUnitsPerTexel};
}
```
```plain
Prepara as sombras do sol para um mundo grande. Um único desenho de sombra não pode ser nítido ao mesmo tempo aos seus pés e no horizonte. Então a visão é cortada em fatias, e cada fatia recebe o seu próprio desenho.

1. Decida onde cortar. As fatias perto da câmera são finas, porque é ali que você vê o detalhe.
2. Coloque uma esfera em volta de cada fatia. Uma esfera mantém o tamanho quando a câmera gira, então as sombras não tremem.
3. Mova o desenho só por passos inteiros de texel. Do contrário, as bordas das sombras rastejariam quando você andasse.
4. Comece o desenho mais longe, em direção ao sol. Assim, uma torre atrás da câmera ainda projeta a sombra dela na visão.
```

O shader escolhe a cascata de cada ponto e desloca o ponto ao longo da normal por uma quantidade que depende de `worldUnitsPerTexel`. Depois lê o mapa 16 vezes em torno desse lugar e tira a média das respostas, o que dá uma borda suave. Isso se chama percentage-closer filtering (PCF). As 16 posições ficam em uma espiral, um disco de Vogel, girado de forma diferente em cada pixel para que nenhum padrão apareça:

```glsl
#version 450

layout(binding = 0) uniform sampler2DArrayShadow shadowCascades;

layout(std140, binding = 1) uniform ShadowUniforms {
    mat4  lightVP[4];
    vec4  splitDepths;        // Z distante no espaço de visão das cascatas 0..3
    vec4  texelWorldSize;     // worldUnitsPerTexel das cascatas 0..3
    vec4  lightDir;           // Vetor unitário da superfície até a luz
    float shadowMapInvRes;    // 1.0 / 2048.0
} sh;

// Interleaved gradient noise (Jimenez 2014) gira as amostras do PCF por pixel.
float ign(vec2 pixelPos) {
    return fract(52.9829189 * fract(dot(pixelPos, vec2(0.06711056, 0.00583715))));
}

float sampleCascadeShadow(vec3 worldPos, vec3 geomNormal, float viewDepth, vec2 fragCoord) {
    // 1. Escolhe o índice da cascata pela profundidade linear positiva no espaço de visão.
    int c = 3;
    if (viewDepth < sh.splitDepths.x)      c = 0;
    else if (viewDepth < sh.splitDepths.y) c = 1;
    else if (viewDepth < sh.splitDepths.z) c = 2;

    // 2. Bias por normal-offset: meio texel de frente para a luz, mais em ângulos rasantes.
    //    Cresce com o raio do filtro, porque as amostras externas alcançam mais longe na inclinação.
    const float FILTER_TEXELS = 2.0;
    float ndl = clamp(dot(geomNormal, sh.lightDir.xyz), 0.0, 1.0);
    float sinTheta = sqrt(max(1.0 - ndl * ndl, 0.0));
    vec3 biasedPos = worldPos + geomNormal * (sh.texelWorldSize[c] * (0.5 + (FILTER_TEXELS + 0.5) * sinTheta));

    vec4 clip = sh.lightVP[c] * vec4(biasedPos, 1.0);
    vec3 ndc  = clip.xyz / clip.w;
    vec2 uv   = ndc.xy * 0.5 + 0.5;
    float refDepth = ndc.z - 2.0 / 65535.0; // dois passos de um mapa de 16 bits

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || refDepth > 1.0) {
        return 1.0;
    }

    // 3. PCF de 16 amostras em disco de Vogel girado (comparação bilinear 2x2 por hardware em cada amostra).
    const int TAPS = 16;
    const float GOLDEN_ANGLE = 2.39996323;
    float angleOffset = ign(fragCoord) * 6.2831853;
    float filterRadiusUV = FILTER_TEXELS * sh.shadowMapInvRes;

    float lit = 0.0;
    for (int i = 0; i < TAPS; ++i) {
        float r = sqrt((float(i) + 0.5) / float(TAPS)) * filterRadiusUV;
        float theta = float(i) * GOLDEN_ANGLE + angleOffset;
        vec2 offset = vec2(cos(theta), sin(theta)) * r;
        lit += texture(shadowCascades, vec4(uv + offset, float(c), refDepth));
    }
    return lit / float(TAPS);
}
```
```plain
Descobre se um ponto está na sombra, e suaviza a borda.

1. Escolha a fatia em que o ponto está, pela distância até a câmera.
2. Afaste um pouco o ponto da superfície dele. Um texel do desenho de sombra cobre um pedaço inteiro, então sem este passo um chão inclinado projetaria listras de sombra em si mesmo.
3. Pergunte ao desenho de sombra, em 16 lugares bem próximos, se algo está mais perto do sol, e tire a média. Isso dá uma borda suave.
4. Gire o padrão dos 16 lugares em um ângulo diferente para cada pixel. Assim o olho vê um grão fino, e nenhuma faixa.
```

---

## Quanto custa cada configuração

O custo cresce com o número de cascatas e com a resolução delas:

| Configuração | Memória | Texels para limpar e preencher | Tamanho de um texel se um mapa cobre 100 m |
| --- | --- | --- | --- |
| 4 × `1024²` `D16_UNORM` | `8 MB` | 4,2 milhões | `9.8 cm` |
| 4 × `2048²` `D16_UNORM` | `32 MB` | 16,8 milhões | `4.9 cm` |
| 4 × `2048²` `D32_FLOAT` | `64 MB` | 16,8 milhões | `4.9 cm` |
| 4 × `4096²` `D32_FLOAT` | `256 MB` | 67,1 milhões | `2.4 cm` |

`D16_UNORM` guarda uma distância em 2 bytes e `D32_FLOAT` em 4.

A resolução não muda quanta geometria é desenhada. Tudo o que projeta sombra é desenhado de novo para cada cascata que toca. Por isso, meça o tempo do passe de sombra na sua própria cena antes e depois de mudar o número de objetos, a distância e a resolução.

Duas formas de gastar menos, e um erro a evitar:

- Use `D16_UNORM` para o sol. Os mapas dele são desenhados sem perspectiva, então todos os passos de profundidade têm o mesmo tamanho. Sobre `200 m`, a profundidade de `16-bit` dá passos de `200 / 65535 ≈ 3 mm`, com metade do tráfego de memória de `D32_FLOAT`. Spotlights têm perspectiva, o que deixa poucos passos para a distância. Eles precisam de `D32_FLOAT` com Reverse-Z.
- Atualize as cascatas distantes com menos frequência. A cascata 0, perto da câmera, é desenhada em todo frame a 60 Hz. A cascata 3, de `130` a `400 m`, pode ser desenhada a cada 4º frame, ou só quando o sol se mover.
- Tire a normal do offset da geometria, nunca de um normal map. As saliências de uma parede de tijolo empurrariam os pontos de lado para dentro da parede seguinte, e a luz vazaria.

---

## Falhas comuns, e quando usar outra coisa

- Um plano próximo ajustado de forma apertada demais. O mapa precisa alcançar atrás da câmera (`casterPullback` no código). Senão, um arranha-céu a `80 m` atrás da câmera fica de fora do mapa, e a sombra dele some da rua à sua frente.
- Esconder o acne desenhando só as faces de trás no mapa. Isso funciona para objetos grossos e fechados. Falha em folhas, paredes finas de metal e chão aberto, e a luz entra pelas paredes.
- Uma linha visível entre duas cascatas. Onde a cascata 0 termina e a cascata 1 começa, as sombras ficam de repente mais suaves, e essa linha desliza pelo chão junto com a câmera. Misture as duas nos `10%` externos de cada cascata.
- Muitas luzes em movimento, ou sombras que precisam ser nítidas a qualquer distância. As cascatas são feitas para um só sol. Para 50 ou mais luzes locais em movimento, ou para sombras exatas ao milímetro à distância, use virtual shadow maps, que guardam só os tiles de que a visão precisa, ou sombras por ray tracing. Ray tracing não tem texels, então não há linhas entre cascatas e bem menos acne. Ele exige o hardware e um filtro contra ruído.
