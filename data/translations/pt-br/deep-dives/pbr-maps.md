## Quando um mapa é lido como o tipo errado de dado

Muitos shaders PBR têm matemática correta e ainda assim ficam errados, porque as texturas são carregadas do jeito errado.

Uma flag errada já basta. As cores são guardadas numa curva chamada ==sRGB==, e a GPU desfaz essa curva quando lê uma textura marcada como `sRGB`. Um mapa de rugosidade guarda números simples, então precisa ser marcado como `Linear` (`UNORM`). Se for marcado como `sRGB` por engano, a GPU aplica cerca de `x^2.2` a cada valor. Pegue uma parede fosca com rugosidade de `0.50` (`128/255`):

- O shader recebe `0.50^2.2 ≈ 0.218` em vez de `0.50`.
- A fórmula de realce (GGX) eleva a rugosidade ao quadrado (`α = roughness²`), então `α` cai de `0.25` para `0.047`. O realce fica `5.3×` mais estreito e `28×` mais brilhante. Todo tijolo e todo tecido fosco do jogo parece plástico molhado.

O erro contrário é esquecer o `sRGB` na cor base. Um carvão escuro (`sRGB 50/255`, cerca de `0.03` em luz linear) é então lido como `0.20`. Ele reflete 6× mais luz do que deveria, e as sombras da cena ficam lavadas.

A memória dá errado com a mesma facilidade. Cinco mapas `RGBA8` de `2048 × 2048` sem compressão ocupam `80 MB` para um único material (5 mapas × 16 MB). Com compressão na GPU, e com vários mapas nos canais de uma mesma textura (==empacotamento de canais==), o mesmo material ocupa `10 MB`.

---

## O que cada mapa significa para o shader

Cada mapa alimenta uma parte da fórmula da luz refletida, o BRDF Cook-Torrance: `f = k_d · albedo / π + (D · F · G) / (4 · N·V · N·L)`. A primeira metade é a luz que se espalha dentro do material, e a segunda é o realce:

```text
  Textura em disco        Formato GPU     Espaço de cor   Papel no shader
  ─────────────────────────────────────────────────────────────────────────────
  BaseColor (RGB)    ──► BC7_SRGB      sRGB -> Linear  Albedo difuso (dielétrico)
                                                       OU tinta do F0 especular (metal!)
  ORM (R=AO,G=R,B=M) ──► BC1 / BC7     LINEAR ESTRITO  1 leitura -> 3 escalares físicos
  Normal (só RG!)    ──► BC5_UNORM     LINEAR ESTRITO  Reconstrói Z = sqrt(1 - x² - y²)
                                                             │
                                                             ▼
  [Iluminação linear HDR] ──► (BRDF que conserva energia) ──► [Mapa de tom ACES / AgX] ──► Display sRGB
```

No mapa empacotado, ORM significa occlusion, roughness e metallic. AO é ==ambient occlusion==, quanto da luz vinda de todos os lados fica de fora de uma fresta.

| Mapa | Lido como | Valores | Formato GPU | Erro comum |
| --- | --- | --- | --- | --- |
| Base color | sRGB | Não metais `0.02–0.87` linear (`sRGB 40–240`), metais `0.50–0.98` | `BC7_SRGB` (1 B/px) | Preto em `0.0` ou neve em `1.0`, sombras pintadas na cor |
| Metallic | Linear | `0.0` para não metal, `1.0` para metal puro, evite `0.2–0.8` | `B` do mapa ORM | Cinzas intermediários, que fazem plástico parecer cromo sujo |
| Roughness | Linear | `0.045–1.0`, nunca exatamente `0.0` | `G` do mapa ORM | Marcado como sRGB, ou `0.0`, que dá `0/0` e `NaN` |
| Normal | Linear | X e Y em `[-1, 1]`, `Z > 0` | `BC5_UNORM` (1 B/px) | Misturar mapas DirectX (`-Y` no verde) com mapas OpenGL (`+Y` no verde) |
| AO | Linear | `[0.0, 1.0]` | `R` do mapa ORM | Escurecer a luz direta do sol com ele. AO vale só para a luz ambiente |

Metal e não metal tratam a luz de forma diferente. Madeira, pedra, pele e tinta refletem cerca de `4%` dela na superfície sem tingi-la (`F0 = 0.04`), e espalham o resto na cor base. Ouro, cobre e aço não espalham nada (a parte difusa deles é `0.0`) e tingem o próprio reflexo (`F0 = BaseColor`). Duas fórmulas cobrem os dois casos: `F0 = mix(vec3(0.04), baseColor, metallic)` e `kD = (1.0 - F) * (1.0 - metallic)`.

---

## Um shader completo em GLSL

Este fragment shader lê um mapa ORM empacotado e um normal map com 2 canais (BC5). Ele acrescenta duas coisas à fórmula básica. Onde a normal muda muito dentro de um pixel, ele aumenta a rugosidade, para que bordas distantes não faiscarem (filtragem de Kaplanyan e Hill). E usa o termo de visibilidade Smith GGX correlacionado pela altura, que diz quanta luz as pequenas saliências da superfície bloqueiam. Ali, `4 · N·V · N·L` se cancela, então nada é dividido por zero.

```glsl
#version 450

layout(binding = 0) uniform sampler2D texBaseColor; // VK_FORMAT_BC7_SRGB_BLOCK (the GPU converts it to linear)
layout(binding = 1) uniform sampler2D texORM;       // VK_FORMAT_BC7_UNORM_BLOCK (R=AO, G=Rough, B=Metal)
layout(binding = 2) uniform sampler2D texNormalXY;  // VK_FORMAT_BC5_UNORM_BLOCK (2-channel XY only)

const float PI = 3.14159265359;

// Reconstruct unit tangent-space normal from 2-channel BC5 map and transform by MikkTSpace TBN.
vec3 decodeWorldNormal(vec2 uv, vec3 geomN, vec4 geomT) {
    vec2 xy = texture(texNormalXY, uv).rg * 2.0 - 1.0;
    // Flip xy.y here if the normal map was made for DirectX (-Y) and the pipeline is OpenGL (+Y).
    float z = sqrt(max(1.0 - dot(xy, xy), 0.0));
    vec3 nTS = vec3(xy, z);

    vec3 N = normalize(geomN);
    vec3 T = normalize(geomT.xyz - N * dot(geomT.xyz, N)); // Gram-Schmidt re-orthogonalize
    vec3 B = cross(N, T) * geomT.w;                        // geomT.w = handedness (+1 or -1)
    return normalize(T * nTS.x + B * nTS.y + N * nTS.z);
}

// Geometric Specular Anti-Aliasing (Vlachos / Kaplanyan): widens roughness on sub-pixel curves
// using screen-space normal derivatives to stop shimmering specular sparkles in motion.
float filterRoughnessAA(vec3 worldNormal, float perceptualRoughness) {
    vec3 dndu = dFdx(worldNormal);
    vec3 dndv = dFdy(worldNormal);
    float variance = 0.25 * (dot(dndu, dndu) + dot(dndv, dndv));
    float kernelRoughness2 = min(2.0 * variance, 0.18);
    float alpha = perceptualRoughness * perceptualRoughness;
    float filteredAlpha2 = clamp(alpha * alpha + kernelRoughness2, 4.1e-6, 1.0); // 0.045^4
    return sqrt(sqrt(filteredAlpha2));
}

// Trowbridge-Reitz GGX Normal Distribution Function (D).
float distributionGGX(float NoH, float alpha) {
    float a2 = alpha * alpha;
    float denom = NoH * NoH * (a2 - 1.0) + 1.0;
    return a2 / (PI * denom * denom);
}

// Height-Correlated Smith GGX Visibility term V = G / (4 * NoV * NoL).
// Canceling 4*NoV*NoL avoids NaN at grazing angles.
float visibilitySmithGGXCorrelated(float NoV, float NoL, float alpha) {
    float a2 = alpha * alpha;
    float lambdaV = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
    float lambdaL = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
    return 0.5 / max(lambdaV + lambdaL, 1e-5);
}

// Schlick Fresnel approximation.
vec3 fresnelSchlick(float VoH, vec3 F0) {
    float f = pow(clamp(1.0 - VoH, 0.0, 1.0), 5.0);
    return F0 + (1.0 - F0) * f;
}

vec3 evaluateDirectPBR(vec2 uv, vec3 geomN, vec4 geomT,
                       vec3 V, vec3 L, vec3 lightRadiance, vec3 ambientIrradiance) {
    vec3  baseColor = texture(texBaseColor, uv).rgb; // Already linear, thanks to the *_SRGB format.
    vec3  orm       = texture(texORM, uv).rgb;
    float ao        = orm.r;
    float roughRaw  = max(orm.g, 0.045);             // Floor for 32-bit math. Use 0.089 in half precision.
    float metallic  = orm.b;

    vec3 N = decodeWorldNormal(uv, geomN, geomT);
    float roughness = filterRoughnessAA(N, roughRaw);
    float alpha     = roughness * roughness;

    vec3 H = normalize(V + L);
    float NoV = max(dot(N, V), 1e-4);
    float NoL = clamp(dot(N, L), 0.0, 1.0);
    float NoH = clamp(dot(N, H), 0.0, 1.0);
    float VoH = clamp(dot(V, H), 0.0, 1.0);

    vec3 F0 = mix(vec3(0.04), baseColor, metallic);
    float D = distributionGGX(NoH, alpha);
    float Gv = visibilitySmithGGXCorrelated(NoV, NoL, alpha);
    vec3  F = fresnelSchlick(VoH, F0);

    vec3 specular = (D * Gv) * F;
    vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
    vec3 diffuse  = kD * (baseColor / PI);

    // AO applies to ambient light only, never to direct light.
    vec3 direct  = (diffuse + specular) * lightRadiance * NoL;
    // ambientIrradiance is already divided by PI, as most irradiance maps store it.
    // Add the environment reflection here too, or metal stays black away from the lights.
    vec3 ambient = kD * baseColor * ambientIrradiance * ao;
    return direct + ambient;
}
```
```plain
Calcula a cor de um ponto de uma superfície, a partir das suas texturas e de uma luz.

1. Leia as texturas. Elas dizem qual cor a superfície tem, para onde ela aponta, quão áspera é, se é metal e quanta luz as suas frestas perdem.
2. Se a superfície faz uma curva forte dentro de um pixel, deixe-a um pouco mais áspera. Senão, pontinhos brilhantes piscariam assim que algo se mexesse.
3. O brilho tem três partes: quantas facetas minúsculas espelham a luz em direção ao olho, quantas delas se bloqueiam umas às outras, e quanto mais uma superfície espelha quando você olha rente a ela.
4. A luz que não é espelhada assume a cor da superfície. O metal não tem essa parte.
5. Some a luz que vem de todos os lados. As frestas escurecem só essa parte, porque a luz da lâmpada tem sombras próprias.
```

> [!IMPORTANT] Por que o shader limita a rugosidade
> Algumas GPUs rodam o shader em meia precisão (`float16`), onde o menor valor que mantém a precisão é `6.1 × 10⁻⁵`. O GGX trabalha com `α² = roughness⁴`, então uma rugosidade de `0.02` dá `α² = 1.6 × 10⁻⁷`, que é arredondado para `0.0`. Aí `D = 0 / 0 = NaN`, e o bloom espalha isso em grandes quadrados pretos. Com `roughness >= 0.045`, `α² ≈ 4.1 × 10⁻⁶` é seguro em floats de 32 bits. Em meia precisão, use `roughness >= 0.089`.

---

## Quanto custam os mapas

Compare cinco mapas `RGBA8` separados (`2048 × 2048` com todos os níveis de mip, `× 1.33`) com o mesmo material empacotado e comprimido:

| Layout | Leituras de textura por pixel | Memória para um material `2K` | Leitura para uma tela 4K inteira (8.3M px) |
| --- | --- | --- | --- |
| 5 mapas `RGBA8` sem compressão | `5` (`20 B/px`) | `~106.7 MB` | `~166 MB` |
| 3 mapas empacotados (`BC7`, `BC5` e `BC1` para ORM) | `3` (`2.5 B/px`) | `~13.3 MB`, `8×` menos | `~20.7 MB`, `8×` menos |

A ordem dos canais empacotados tem uma razão. `BC1` guarda 5 bits para o vermelho, 6 para o verde e 5 para o azul. A rugosidade costuma ter os gradientes mais finos dos três, então ela vai para `G`, com AO em `R` e metallic em `B`.

---

## Falhas comuns, e quando dispensar o PBR

- Um normal map com o canal verde errado. Substance e Unreal usam mapas DirectX por padrão (`-Y` no verde). Blender, Godot e glTF usam mapas OpenGL (`+Y` no verde). Com o errado, rebites parecem amassados e arranhões se destacam. Para testar, ilumine de cima o normal map de um meio globo.
- Uma borda escura entre metal e não metal. Quando uma fivela de metal e um couro escuro dividem uma textura, a filtragem e os mipmaps misturam `metallic = 0.0` e `1.0` em `0.5` ao longo da costura, e aparece um halo oleoso. Deixe pelo menos `8–16 px` entre as peças da malha desdobrada (UV islands) em 2K, ou deixe a borda um pouco mais áspera.
- Normal maps em `BC1`. `BC1` põe todas as cores de um bloco 4×4 numa mesma linha, então X, Y e Z não conseguem mais variar sozinhos, e os realces em metal curvo viram degraus. Guarde as normais em `BC5`, que dá a X e Y os seus próprios extremos de 8 bits, e calcule `Z` no shader.
- PBR onde o estilo não precisa dele. Arte cel-shaded, interface sem iluminação e efeitos, e jogos 2D em celulares baratos ganham pouco com GGX e com 3 mapas em cada pixel. Custa tempo e bateria, e trabalha contra o visual que você quer.
