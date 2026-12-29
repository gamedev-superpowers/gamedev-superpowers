## Por que paredes distantes tremem e piscam

Pendure um pôster a 2 cm na frente de uma parede de concreto, numa cena com `near = 0.1 m` e `far = 1,000 m`. De perto, fica certo. Ande 200 metros para trás, onde um passo de profundidade cobre 2,4 cm, e o pôster se quebra em faixas serrilhadas que se arrastam conforme você se move. Isto é o z-fighting.

O depth buffer tem um número fixo de bits, e a perspectiva os espalha de forma muito desigual. Num depth buffer padrão `[0, 1]` (Direct3D, Vulkan), uma superfície à distância `z` é guardada como `z_ndc`:

```text
z_ndc(z) = (f / (f - n)) * (1 - n / z)
```

Com `near = 0,1 m` e `far = 1.000 m`, isso dá:

- Em `z = 0,1 m`, `z_ndc = 0,0000`.
- Em `z = 0,2 m`, `z_ndc = 0,5000`. Metade do intervalo é gasta nos primeiros 10 cm.
- Em `z = 1,0 m`, `z_ndc = 0,9001`. Dentro de 1 metro da câmera, 90% do intervalo já foi.
- Em `z = 100 m`, `z_ndc = 0,9991`.
- Em `z = 1.000 m`, `z_ndc = 1,0000`.

Tudo entre `100 m` e `1.000 m` divide os últimos `0,09%` do intervalo. Num buffer inteiro de 24 bits (`D24_UNORM`), esses 900 metros recebem cerca de `15.000` passos. Um passo mede 9,5 cm a `400 m` e 60 cm a `1.000 m`. Duas superfícies mais próximas do que um passo recebem o mesmo número, e qual delas vence pode mudar de pixel para pixel.

---

## Por que um buffer de profundidade float sozinho não ajuda

Um buffer float de 32 bits (`D32_SFLOAT`) parece uma correção fácil. Com a profundidade `[0, 1]` padrão, quase não muda nada.

O motivo está em como um `float32` espalha os seus valores, que têm a forma `(-1)^s * 2^(e - 127) * (1 + m / 2^23)`. A diferença de um valor para o seguinte chama-se ==ULP==, sigla de unit in the last place (unidade no último lugar):

```text
Intervalo em [0, 1]         Expoente e    Floats representáveis    Tamanho do passo (ULP)
───────────────────────────────────────────────────────────────────────────────
[0.5,       1.0     )     -1          8,388,608 (2^23)        2^-24 ≈ 5.96e-8
[0.25,      0.5     )     -2          8,388,608 (2^23)        2^-25 ≈ 2.98e-8
[0.125,     0.25    )     -3          8,388,608 (2^23)        2^-26 ≈ 1.49e-8
...
[0.000122,  0.000244)    -13          8,388,608 (2^23)        2^-36 ≈ 1.46e-11
```

Cada vez que o valor é dividido pela metade em direção a `0`, há mais 8,39 milhões de números, espremidos duas vezes mais juntos. O intervalo pequeno `[0,0001; 0,0002)` guarda tantos valores `float32` quanto toda a metade superior `[0,5; 1,0)`.

Um depth buffer padrão coloca esses valores no lugar errado:

- `z` em `[0.1 m, 0.2 m]` é guardado em `[0.0, 0.5)`. Esses 10 cm à frente da câmera recebem mais de 1 bilhão de valores.
- `z` em `[0.2 m, 1,000 m]` é guardado em `[0.5, 1.0]`. Ali o passo é `2^-24` em toda parte, igual ao de `D24_UNORM`.

Assim, 99% dos valores float vão para os primeiros 10 cm, e à distância o buffer é tão grosseiro quanto `D24_UNORM`.

---

## Por que inverter a profundidade funciona

Inverta a escala, de modo que o plano próximo seja guardado como `1.0` e o plano distante como `0.0`. Com o plano distante no infinito, a fórmula é `z_ndc(z) = n / z`. Isto é ==Reverse-Z==.

Para comparar os dois, calcule a menor diferença em metros que cada um ainda consegue distinguir, `dz_min(z)`. É o passo do número guardado, `ULP(z_ndc)`, dividido pela velocidade com que esse número muda com a distância, `|dz_ndc / dz|`.

### 1. `[0, 1]` padrão em `D32_SFLOAT`

Para `z >= 2n`, `z_ndc` fica em `[0.5, 1.0]`, então `ULP(z_ndc) = 2^-24` em toda parte. Derivando `z_ndc = (f / (f - n)) * (1 - n / z)`, obtemos:

```text
|dz_ndc / dz| = (n * f) / ((f - n) * z^2)  ≈  n / z^2

dz_min(z) = ULP(z_ndc) / |dz_ndc / dz|  ≈  2^-24 * (z^2 / n)
```

A diferença cresce com o quadrado da distância. A duas vezes mais longe, ela fica 4 vezes mais larga.

### 2. Reverse-Z `[1, 0]` em `D32_SFLOAT` (plano distante infinito)

Com `z_ndc(z) = n / z`, temos `|dz_ndc / dz| = n / z^2`. Para qualquer float `v`, `ULP(v)` fica entre `[2^-24 * v, 2^-23 * v]`. Cada vez que `z` dobra, `z_ndc` cai pela metade, e o passo dele fica mais fino junto. Colocando `v = n / z` nisso:

```text
ULP(n / z)  ≈  2^-23.5 * (n / z)

dz_min(z) = ULP(n / z) / (n / z^2)
          ≈ (2^-23.5 * n / z) / (n / z^2)
          =  2^-23.5 * z   (n cancels out completely!)
```

A perspectiva junta os números guardados à distância, e os floats ficam mais finos ali na mesma proporção. Os dois efeitos se cancelam. A diferença agora cresce só na mesma proporção que a distância, cerca de 1 parte em 10 milhões, e a escolha de `near` e `far` quase não muda isso.

| Distância `z` (`near = 0.1 m`, `far = 10 km`) | `D24_UNORM` padrão | `D32_SFLOAT` padrão | `D32_SFLOAT` Reverse-Z (infinito) |
| --- | --- | --- | --- |
| `1 m` | `0.0006 mm` | `0.0006 mm` | `0.00007 mm` |
| `10 m` | `0.06 mm` | `0.06 mm` | `0.0009 mm` |
| `100 m` | `5.96 mm` | `5.96 mm` | `0.012 mm` |
| `1,000 m` (1 km) | `59.6 cm` | `59.6 cm` | `0.073 mm` (8.200× mais fino) |
| `10,000 m` (10 km) | `59.6 m` (inutilizável) | `59.6 m` (inutilizável) | `0.91 mm` (65.000× mais fino) |
| `100,000 m` (100 km) | cortado | cortado | `11 mm` |

> [!IMPORTANT] Reverse-Z precisa de um buffer float e de um intervalo de profundidade de 0 a 1
> Inverter um buffer `D24_UNORM` não ganha nada, porque os seus passos têm o mesmo tamanho em toda parte. O OpenGL precisa de mais uma mudança. O intervalo padrão dele é `[-1, 1]`, então os valores finos perto de `0` caem perto da câmera, e não no plano distante. Chame `glClipControl(GL_LOWER_LEFT, GL_ZERO_TO_ONE)`, disponível desde o OpenGL 4.5. Direct3D 12, Vulkan, Metal e WebGPU já usam `[0, 1]`.

---

## Uma matriz de projeção Reverse-Z sem plano distante

Com `far` no infinito, a matriz fica mais simples, montanhas e planetas distantes deixam de ser cortados, e a profundidade continua tão precisa quanto um float permite.

Num espaço de visão destro, a câmera olha ao longo de `-Z`. Os pontos visíveis têm `z_view < 0`, e a distância deles é `d = -z_view`. Esta matriz os leva a uma profundidade em `[0, 1]` (Vulkan, D3D12 ou OpenGL com `ZERO_TO_ONE`):

```text
      [ f / aspect    0        0       0    ]
P  =  [     0         f        0       0    ]     onde f = 1 / tan(fovY / 2)
      [     0         0        0      near  ]
      [     0         0       -1       0    ]
```

Para conferir, divida `z_ndc = z_clip / w_clip`:

- `z_clip = near`
- `w_clip = -z_view = d`
- `z_ndc = near / d`

Em `d = near`, `z_ndc = 1.0`. Quando `d` vai ao infinito, `z_ndc` vai a `0.0`. O elemento `P[2][2]` é exatamente `0.0`, então não há subtração que possa perder precisão.

Este código C++ monta a matriz. Ele também calcula a menor diferença para qualquer configuração de câmera, para você conferir a sua:

```cpp
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>

struct Mat4 {
    float m[16]; // Column-major: o elemento (linha r, coluna c) fica em m[c * 4 + r].
};

// Espaço de visão destro (frente = -Z), clip space Reverse-Z em [0, 1], plano distante infinito.
// Nota: para o clip space de Vulkan com Y para baixo, inverta o sinal de m[5].
Mat4 perspectiveReverseZInfiniteRH(float fovYRadians, float aspect, float nearZ) {
    float f = 1.0f / std::tan(fovYRadians * 0.5f);
    Mat4 out{};
    out.m[0]  = f / aspect;
    out.m[5]  = f;
    out.m[11] = -1.0f;  // linha 3, coluna 2: w_clip = -z_view
    out.m[14] = nearZ;  // linha 2, coluna 3: z_clip = +nearZ
    return out;
}

// Espaço de visão esquerdo (frente = +Z), clip space Reverse-Z em [0, 1], plano distante infinito.
Mat4 perspectiveReverseZInfiniteLH(float fovYRadians, float aspect, float nearZ) {
    float f = 1.0f / std::tan(fovYRadians * 0.5f);
    Mat4 out{};
    out.m[0]  = f / aspect;
    out.m[5]  = f;
    out.m[11] = 1.0f;   // w_clip = +z_view
    out.m[14] = nearZ;  // z_clip = +nearZ
    return out;
}

// ULP exato do float32 IEEE-754 no valor positivo v (distância até o próximo float representável).
float float32ULP(float v) {
    uint32_t bits = 0;
    std::memcpy(&bits, &v, sizeof(bits));
    uint32_t nextBits = bits + 1;
    float nextVal = 0.0f;
    std::memcpy(&nextVal, &nextBits, sizeof(nextVal));
    return nextVal - v;
}

// Calcula a menor separação resolvível no mundo (em metros) à distância z.
double resolvableDeltaZ(double z, double nearZ, double farZ, bool reverseZ, bool isFloat32) {
    double ndc = 0.0;
    double dNdcDz = 0.0;

    if (reverseZ) {
        // Plano distante infinito: z_ndc = near / z
        ndc = nearZ / z;
        dNdcDz = nearZ / (z * z);
    } else {
        // [0, 1] padrão com plano distante finito: z_ndc = (far / (far - near)) * (1 - near / z)
        double scale = farZ / (farZ - nearZ);
        ndc = scale * (1.0 - nearZ / z);
        dNdcDz = (nearZ * scale) / (z * z);
    }

    double stepNdc = isFloat32
        ? static_cast<double>(float32ULP(static_cast<float>(ndc)))
        : (1.0 / 16777215.0); // D24_UNORM: 2^24 - 1 passos

    return stepNdc / dNdcDz;
}
```
```plain
Configura a câmera para que superfícies distantes não tremam, e calcula a que distância duas superfícies podem estar uma da outra.

1. A profundidade é guardada ao contrário: 1 perto da câmera e 0 no infinito. Os números do computador são mais finos perto de 0, e agora é justamente a distância grande que fica perto de 0.
2. Há duas versões, porque algumas engines contam a profundidade para frente e outras para trás.
3. A última função dá a menor diferença entre duas superfícies que o depth buffer ainda consegue distinguir numa dada distância. Superfícies mais próximas do que isso tremem.
```

### O que mais precisa mudar

Só com a matriz nova, a cena sai invertida. Mais quatro coisas precisam acompanhar:

1. Limpe o depth buffer com `0.0f`, que agora significa distante, e não mais com `1.0f`.
2. Compare com `GREATER_OR_EQUAL` (ou `GREATER`) no lugar de `LESS_OR_EQUAL` (ou `LESS`).
3. Desenhe o céu em `gl_Position.z = 0.0` no lugar de `gl_Position.w`, e compare com `GREATER_OR_EQUAL`.
4. Shaders que transformam uma profundidade guardada `d` de volta em distância agora precisam de uma única divisão: `float linearZ = nearZ / max(d, 1e-7);`.

---

## Polygon offset e os seus problemas

O Reverse-Z não ajuda superfícies que estão exatamente no mesmo lugar (`dz = 0.0`), como marcas de estrada, furos de bala ou um wireframe desenhado sobre o terreno. Os triângulos delas têm cantos diferentes, então o rasterizador calcula valores de `z` levemente diferentes para cada uma, e elas continuam brigando.

O hardware consegue aproximar uma delas um pouco da câmera. Isto é ==polygon offset==, `glPolygonOffset(factor, units)` no OpenGL, e `DepthBias` com `SlopeScaledDepthBias` no Direct3D:

```text
z_biased = z_ndc + factor * max(|dz/dx|, |dz/dy|) + units * r
```

Aqui `r` é o menor passo do depth buffer. O offset traz problemas próprios:

1. O sinal se inverte com o Reverse-Z. Mais perto da câmera agora significa um `z_ndc` maior, então um decal precisa de um bias positivo, enquanto no `[0, 1]` padrão ele precisa de um negativo. Com o sinal errado, todo decal afunda no chão.
2. `r` não é igual em toda parte no `D32_SFLOAT`. O Direct3D escala o bias constante pelo expoente da maior profundidade do primitivo. Por isso o mesmo valor de `units` move um triângulo próximo e um distante em quantidades diferentes, e um valor ajustado no `D24_UNORM` não se transfere.
3. O bias cresce em ângulos rasos. O `SlopeScaledDepthBias` é multiplicado por `max(|dz/dx|, |dz/dy|)`. Numa estrada vista num ângulo raso de `5°`, `|dz/dy|` fica muito grande, e a marca da estrada passa por cima dos pneus e das guias que estão sobre ela.
4. Decals costumam se sair melhor sem isso. Muitas engines os desenham como caixas projetadas. O shader reconstrói a posição de cada pixel a partir do depth buffer e grava cor e rugosidade direto no G-buffer. Não há segunda superfície, então nada pode brigar. Para wireframes num editor, basta uma pequena mudança na matriz de projeção (`P[2][3] = nearZ * (1.0f + 1e-4f)`).

---

## Falhas comuns

- Usar Reverse-Z no OpenGL sem `glClipControl`. O intervalo padrão `[-1, 1]` coloca `0.0` em `z = 2 * near`, e não no plano distante. Os valores float finos são gastos perto da câmera, e a distância não ganha nada.
- Manter `D24_UNORM_S8_UINT` porque você precisa de stencil. Troque para `D32_SFLOAT_S8_UINT`. Ele ocupa 64 bits por pixel (5 bytes usados, 3 vazios), cerca de 8 MB a mais em 1080p, e torna a profundidade distante milhares de vezes mais fina.
- Definir `near = 0.001 m` para ficar do lado seguro. Num buffer inteiro, cada passo fica então 100 vezes mais largo do que com `near = 0.1 m`. O Reverse-Z com profundidade float esconde a perda, até que algum efeito copie a profundidade para um formato menor. Mantenha `near` entre `0.05 m` e `0.2 m` em jogos em escala humana, ou desenhe as mãos e a arma em primeira pessoa num intervalo de profundidade próprio (`[0.9, 1.0]`).
- Transformar profundidade em distância sem uma proteção para `d == 0.0`. O céu guarda `0.0`, então `nearZ / d` dá `+inf`. Multiplicado por `0` depois, vira `NaN` e se espalha pela oclusão ambiente, pela névoa e pelo depth of field.
