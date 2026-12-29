## Por que os ângulos de Euler quebram em 3D

Três ângulos `(yaw, pitch, roll)` são um jeito fácil de guardar para onde um personagem ou uma câmera aponta. Eles funcionam até que o pitch aponte direto para cima. Aí um dos modos de girar desaparece.

Pegue a ordem usual `R = R_z(psi) * R_y(theta) * R_x(phi)`, com yaw `psi`, pitch `theta` e roll `phi`. Quando os três ângulos mudam com o tempo, o objeto gira em torno de algum eixo, em alguma velocidade. Essa é a velocidade angular `omega`. Uma matriz `J`, o Jacobiano, diz como `omega` depende das velocidades dos três ângulos:

```text
omega = J(theta, psi) * [ dphi/dt, dtheta/dt, dpsi/dt ]^T

        [ cos(psi)*cos(theta)   -sin(psi)   0 ]
J     = [ sin(psi)*cos(theta)    cos(psi)   0 ]
        [     -sin(theta)           0       1 ]

det(J) = cos(theta)
```

Três coisas dão errado. As duas primeiras acontecem quando o pitch `theta` fica perto de `±90°`:

1. Um eixo se perde. Em `theta = +90°`, `cos(theta) = 0`, então `det(J) = 0`. A coluna 1 vira `[0, 0, -1]^T` e a coluna 3 vira `[0, 0, +1]^T`, então roll e yaw passam a girar em torno do mesmo eixo do mundo. De três modos de girar, sobram dois. Isso é o ==gimbal lock==.
2. Os ângulos disparam perto do polo. Para um giro suave, você precisa das velocidades dos três ângulos que dão uma certa `omega`, e voltar nessa conta divide por `cos(theta)`. Em `theta = 89.5°`, `1 / cos(89.5°) = 114.6`. Um giro leve de `1°/s` em torno de um eixo horizontal pode então exigir `114.6°/s` de roll e de yaw, então câmeras e aviões dão um salto quando apontam quase reto para cima.
3. O caminho entre duas orientações fica torto. Se você mistura os três ângulos um por um, o objeto não toma o caminho mais curto. Uma torre que vai de uma boa pose para outra cai e rola no meio do caminho.

Quaterniões unitários não têm um ponto onde um eixo desaparece. Eles usam quatro números no lugar de três, e cada orientação vira um ponto na esfera unitária em quatro dimensões, escrita `S^3`.

---

## Quaterniões unitários e como eles giram um vetor

Um quaternião `q = w + xi + yj + zk` é guardado como `(x, y, z, w)`, ou como um número e um vetor, `(w, v)` com `v = (x, y, z)`. Ele representa um giro de ângulo `theta` em torno de um eixo `u` de comprimento 1, e guarda metade desse ângulo:

```text
q = [ cos(theta / 2),  u * sin(theta / 2) ]
||q||^2 = w^2 + x^2 + y^2 + z^2 = 1
```

Dois quaterniões `p = (p_w, p_v)` e `q = (q_w, q_v)` se multiplicam pela regra de Hamilton:

```text
p * q = ( p_w * q_w - dot(p_v, q_v),
          p_w * q_v + q_w * p_v + cross(p_v, q_v) )
```

Para girar um vetor `v`, escreva-o como o quaternião `(0, v)`, multiplique por `q` pela esquerda e pelo inverso de `q` pela direita:

```text
v' = q * (0, v) * q^-1
```

Como `||q|| = 1`, o inverso só troca três sinais: `q^-1 = q* = (w, -x, -y, -z)`. Não há divisão e não há matriz para inverter. Cada uma das duas multiplicações soma metade do ângulo, então juntas giram o vetor pelo `theta` inteiro. O primeiro número do resultado sai zero de novo, o que deixa um vetor puro.

### Uma forma mais curta

Escrito por extenso, `q * (0, v) * q*` leva duas multiplicações completas de quaterniões, que são 32 multiplicações e 24 somas. Com um pouco de álgebra, cai para 15 multiplicações e 15 somas. Para um único vetor, isso é menos trabalho do que montar primeiro uma matriz 3×3:

```text
t  = 2 * cross(q.xyz, v)
v' = v + q.w * t + cross(q.xyz, t)
```

| Operação | Multiplicações | Somas | Armazenamento | Melhor para |
| --- | --- | --- | --- | --- |
| Girar 1 vetor (forma curta) | 15 | 15 | 16 B (`float4`) | Um ponto por objeto, um osso ou junta |
| Converter para matriz 3×3 e girar `N` vetores | 15 + 9N | 12 + 6N | 36 B (`mat3`) | Skinning, ou lotes com `N >= 3` |
| Combinar duas rotações (quaternião ou `mat3`) | 16 ou 27 | 12 ou 18 | 16 B ou 36 B | Esqueletos com `50–200` juntas |

---

## Dois quaterniões para cada orientação

Como `q` guarda metade do ângulo, trocar os quatro sinais faz isto:

```text
-q = [ -cos(theta / 2), -u * sin(theta / 2) ]
   = [  cos((theta + 2*pi) / 2),  u * sin((theta + 2*pi) / 2) ]
```

É um giro de `theta + 360°`, que termina na mesma orientação. Os dois sinais de menos se cancelam ao girar um vetor: `(-q) * v * (-q)* = (-1)^2 * (q * v * q*) = q * v * q*`. Então toda orientação tem dois quaterniões, `q` e `-q`, em lados opostos da esfera. Isso se chama ==dupla cobertura==.

Para uma pose isolada, não faz diferença qual você guarda. Para uma mistura, faz. Digamos que o keyframe `A` está em `0°` (`q_a = [1, 0, 0, 0]`) e o keyframe `B` está em `10°`, mas o exportador guardou `B` do outro lado, como `-q_b ≈ [-0.996, -0.087, 0, 0]`.

- O produto escalar entre eles é `dot(q_a, -q_b) = -0.996 < 0`.
- O caminho de `q_a` até `-q_b` tem `175°` na esfera, e o osso gira duas vezes mais do que deveria. Ele vai pelo lado comprido, `350°`, quando `10°` bastaria.

> [!WARNING] Verifique o sinal antes de cada mistura
> Antes de um SLERP, de um NLERP ou de uma soma ponderada de várias poses, teste `dot(q0, q1) < 0.0f`. Se for negativo, inverta os quatro componentes de `q1`. Quando você mistura mais de dois, compare cada um com o primeiro, ou com o de maior peso.

---

## SLERP e NLERP: velocidade e custo

Quando `q0` e `q1` estão do mesmo lado (`cosTheta = dot(q0, q1) >= 0`), há duas formas usuais de misturá-los com um `t` em `[0, 1]`:

1. ==SLERP==, interpolação linear esférica, segue o arco entre eles com velocidade de giro constante:
   `slerp(q0, q1, t) = (sin((1 - t) * omega) * q0 + sin(t * omega) * q1) / sin(omega)`, onde `omega = acos(cosTheta)`.
2. NLERP, interpolação linear normalizada, pega a reta entre eles e depois ajusta o comprimento de volta para 1:
   `nlerp(q0, q1, t) = normalize((1 - t) * q0 + t * q1)`.

As duas fazem o objeto girar pelo mesmo caminho. Só a velocidade muda. O NLERP é um pouco mais rápido perto de `t = 0.5` e um pouco mais lento nas duas pontas.

| Giro entre `q0` e `q1` | Maior erro do NLERP |
| --- | --- |
| `10°` (`omega = 5°` em `S^3`) | `0.001°` |
| `30°` (`omega = 15°` em `S^3`) | `0.03°` |
| `60°` (`omega = 30°` em `S^3`) | `0.27°` |
| `120°` (`omega = 60°` em `S^3`) | `2.2°` |
| `170°` (`omega = 85°` em `S^3`) | `6.8°` |

O SLERP precisa de um `acos`, de três chamadas de `sin` e de uma divisão. O NLERP precisa de uma raiz quadrada e de uma divisão. Qual usar depende de quão distantes estão as duas poses:

- Animação com 30 a 60 keys por segundo. Keys vizinhas raramente diferem mais de `15°–30°`, faixa em que o NLERP erra menos de `0.1°`. Ninguém percebe. Quando você soma várias poses e normaliza só no fim, a ordem não importa (`A + B + C`), o que não vale para uma cadeia de SLERPs.
- Trilhos de câmera e giros de mais de `60°`. Use SLERP, ou um polinômio que se aproxime dele, quando os pontos estão longe um do outro ou quando uma mudança de velocidade apareceria.

---

## Matemática de quaterniões em C++

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>

struct Vec3 {
    float x, y, z;
};

struct Quat {
    float x, y, z, w; // Scalar last: matches SIMD (SSE/NEON) and GLSL vec4 layout.
};

inline Vec3 cross(Vec3 a, Vec3 b) {
    return { a.y * b.z - a.z * b.y,
             a.z * b.x - a.x * b.z,
             a.x * b.y - a.y * b.x };
}

inline float dot(Quat a, Quat b) {
    return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}

inline Quat normalize(Quat q) {
    float lenSq = dot(q, q);
    if (lenSq <= 1e-12f) return { 0.0f, 0.0f, 0.0f, 1.0f };
    float invLen = 1.0f / std::sqrt(lenSq);
    return { q.x * invLen, q.y * invLen, q.z * invLen, q.w * invLen };
}

// Hamilton product: applies b first, then a.
inline Quat mul(Quat a, Quat b) {
    return {
        a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
    };
}

// Fast sandwich product: v' = q * (0, v) * q* (15 muls, 15 adds).
inline Vec3 rotateVec(Quat q, Vec3 v) {
    Vec3 qv{ q.x, q.y, q.z };
    Vec3 c1 = cross(qv, v);
    Vec3 t{ 2.0f * c1.x, 2.0f * c1.y, 2.0f * c1.z };
    Vec3 c2 = cross(qv, t);
    return {
        v.x + q.w * t.x + c2.x,
        v.y + q.w * t.y + c2.y,
        v.z + q.w * t.z + c2.z
    };
}

// Shortest-path NLERP: fast, commutative, safe for multi-bone animation blends.
inline Quat nlerp(Quat a, Quat b, float t) {
    if (dot(a, b) < 0.0f) {
        b = { -b.x, -b.y, -b.z, -b.w };
    }
    float s = 1.0f - t;
    return normalize({
        s * a.x + t * b.x,
        s * a.y + t * b.y,
        s * a.z + t * b.z,
        s * a.w + t * b.w
    });
}

// Shortest-path SLERP: constant angular velocity with small-angle NLERP fallback.
inline Quat slerp(Quat a, Quat b, float t) {
    float cosTheta = dot(a, b);
    if (cosTheta < 0.0f) {
        b = { -b.x, -b.y, -b.z, -b.w };
        cosTheta = -cosTheta;
    }

    // Clamp to [0, 1] to prevent acos(1.0000001f) -> NaN, and fall back to NLERP
    // near zero angle where 1 / sin(omega) loses precision.
    if (cosTheta > 0.9995f) {
        return nlerp(a, b, t);
    }

    cosTheta = std::clamp(cosTheta, 0.0f, 1.0f);
    float omega = std::acos(cosTheta);
    float invSin = 1.0f / std::sin(omega);
    float wa = std::sin((1.0f - t) * omega) * invSin;
    float wb = std::sin(t * omega) * invSin;

    return {
        wa * a.x + wb * b.x,
        wa * a.y + wb * b.y,
        wa * a.z + wb * b.z,
        wa * a.w + wb * b.w
    };
}
```
```plain
As ferramentas básicas para girar coisas com quatro números em vez de três ângulos.

1. Mantenha os quatro números com comprimento um. Pequenos erros de arredondamento se acumulam, e depois de muitos passos um giro também mudaria o tamanho das coisas.
2. Multiplicar dois deles dá um giro que faz os dois, um depois do outro.
3. Um ponto é girado por uma fórmula curta que precisa de só dois produtos vetoriais.
4. Há duas formas de ir de um giro até outro. A rápida mistura os números e corrige o comprimento, e anda um pouco mais depressa no meio. A exata mantém uma velocidade uniforme.
5. O mesmo giro pode ser escrito de duas formas. As duas funções invertem um dos dois quando preciso, para que o movimento tome o caminho curto.
```

---

## Empacotando um referencial tangente em 8 bytes

Um normal map precisa de três direções em cada vértice: a normal, a tangente e a bitangente. Três `float3` ocupam 36 bytes por vértice. Uma normal (`float3`) e uma tangente com sinal (`float4`) ocupam 28 bytes. Numa cena com 5 milhões de vértices, isso dá 140–180 MB para ler em cada passada que usa normais.

As três direções são perpendiculares entre si, então juntas formam uma rotação, e uma rotação cabe em um quaternião. Onde as UVs de uma malha são espelhadas, o referencial também é, e um sinal chamado handedness (`+1` ou `-1`) registra isso. Então converta `[T, handedness * B, N]` para um quaternião unitário e guarde-o como `int16_t[4]` (`SNORM16`). São 8 bytes por vértice, de 3,5 a 4,5 vezes menos.

A handedness ainda precisa de um bit, e a dupla cobertura tem um sobrando:

1. Monte uma matriz destrógira (`det = +1`). Se `dot(cross(N, T), B) < 0`, inverta `B`.
2. Converta para um quaternião unitário `q` com `q.w >= 0`.
3. Mantenha `q.w` pelo menos um passo acima de zero (`bias = 1.0f / 32767.0f`) e escale `(x, y, z)` para combinar, de modo que `q.w` continue positivo depois de arredondado para 16 bits.
4. Se o referencial original era canhoto (`handedness < 0`), guarde `-q`. Tanto `q` quanto `-q` desempacotam para a mesma rotação, então o sinal de `q.w` fica livre para carregar a handedness.

```cpp
#include <array>

struct PackedTBN {
    int16_t x, y, z, w; // 8 bytes total (VK_FORMAT_R16G16B16A16_SNORM)
};

// Encodes orthonormal (T, B, N) into 8 bytes; sign of w stores bitangent handedness.
PackedTBN packTangentFrame(Vec3 T, Vec3 B, Vec3 N) {
    // 1. Detect handedness and force a proper right-handed rotation matrix (det = +1).
    Vec3 expectedB = cross(N, T);
    float handedness = (expectedB.x * B.x + expectedB.y * B.y + expectedB.z * B.z) < 0.0f
                           ? -1.0f
                           : 1.0f;
    Vec3 B_rh = { B.x * handedness, B.y * handedness, B.z * handedness };

    // Columns of M are [T, B_rh, N]: m[row][col].
    float m00 = T.x, m01 = B_rh.x, m02 = N.x;
    float m10 = T.y, m11 = B_rh.y, m12 = N.y;
    float m20 = T.z, m21 = B_rh.z, m22 = N.z;

    // 2. Shepperd's method: choose largest diagonal branch to avoid division by ~0.
    Quat q;
    float trace = m00 + m11 + m22;
    if (trace > 0.0f) {
        float s = std::sqrt(trace + 1.0f) * 2.0f;
        q = { (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25f * s };
    } else if (m00 > m11 && m00 > m22) {
        float s = std::sqrt(1.0f + m00 - m11 - m22) * 2.0f;
        q = { 0.25f * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s };
    } else if (m11 > m22) {
        float s = std::sqrt(1.0f + m11 - m00 - m22) * 2.0f;
        q = { (m01 + m10) / s, 0.25f * s, (m12 + m21) / s, (m02 - m20) / s };
    } else {
        float s = std::sqrt(1.0f + m22 - m00 - m11) * 2.0f;
        q = { (m02 + m20) / s, (m12 + m21) / s, 0.25f * s, (m10 - m01) / s };
    }
    q = normalize(q);

    // 3. Canonicalize w >= 0, then enforce |w| >= 1 LSB so sign bit never quantizes to 0.
    if (q.w < 0.0f) q = { -q.x, -q.y, -q.z, -q.w };
    constexpr float kBias = 1.0f / 32767.0f;
    if (q.w < kBias) {
        float scale = std::sqrt(1.0f - kBias * kBias);
        q.x *= scale;
        q.y *= scale;
        q.z *= scale;
        q.w = kBias;
    }

    // 4. Encode reflection via double-cover negation.
    if (handedness < 0.0f) {
        q = { -q.x, -q.y, -q.z, -q.w };
    }

    auto toSnorm16 = [](float v) -> int16_t {
        return static_cast<int16_t>(std::round(std::clamp(v, -1.0f, 1.0f) * 32767.0f));
    };
    return { toSnorm16(q.x), toSnorm16(q.y), toSnorm16(q.z), toSnorm16(q.w) };
}
```
```plain
Guarda como um ponto de uma superfície é girado em 8 bytes, em vez de 36.

1. Um ponto tem três setas em ângulos retos: ao longo da textura, através dela e para fora da superfície. Juntas formam um giro, e quatro números bastam para isso.
2. Numa textura espelhada, uma seta aponta para o lado oposto. Anote isso, e inverta a seta antes de seguir.
3. Converta as setas num giro. Há quatro fórmulas para isso. Use a que não divide por um número perto de zero.
4. Um giro continua o mesmo quando todos os sinais são invertidos. Então o sinal fica livre para dizer se a textura foi espelhada.
5. Arredonde cada número para 16 bits. O último não pode virar zero, porque zero não tem sinal.
```

O vertex shader desempacota `N`, `T` e `B` com algumas multiplicações e somas:

```glsl
void unpackTangentFrame(vec4 q, out vec3 T, out vec3 B, out vec3 N) {
    // q arrives normalized from R16G16B16A16_SNORM; renormalize after vertex interpolation if needed.
    float handedness = (q.w < 0.0) ? -1.0 : 1.0;

    // Column 0 (Tangent) and Column 2 (Normal) of the rotation matrix from q:
    T = vec3(
        1.0 - 2.0 * (q.y * q.y + q.z * q.z),
        2.0 * (q.x * q.y + q.w * q.z),
        2.0 * (q.x * q.z - q.w * q.y)
    );
    N = vec3(
        2.0 * (q.x * q.z + q.w * q.y),
        2.0 * (q.y * q.z - q.w * q.x),
        1.0 - 2.0 * (q.x * q.x + q.y * q.y)
    );
    B = cross(N, T) * handedness;
}
```
```plain
O caminho de volta, no shader: quatro números viram três setas de novo. A primeira seta e a terceira saem do giro, e a segunda fica em ângulo reto com as duas. O sinal do último número diz se ela precisa ser invertida, no caso de textura espelhada.
```

> [!TIP] Separe os vértices nas costuras espelhadas das UVs
> Nunca deixe um triângulo misturar cantos com `q.w` positivo e negativo, porque os valores entre eles não significam nada. Separe os vértices nas costuras espelhadas das UVs, como você já faz para as tangentes de um normal map. Assim `sign(q.w)` é o mesmo em todos os cantos.

---

## Falhas comuns

- Nunca normalizar. Cada `q = dq * q` arredonda um pouco, e `||q||` se afasta de `1.0`. `q * v * q*` escala os vetores por `||q||^2`. Num teste em float32, isso saiu 0,1 a 0,2% fora depois de 60.000 atualizações, e continuava crescendo. Normalize depois de cada atualização.
- Chamar `acos(dot)` sem um clamp. Dois quaterniões unitários iguais podem dar `dot(a, b) = 1.0000001f` depois do arredondamento. `std::acos(1.0000001f)` devolve `NaN`, e dentro de um frame isso se espalha pelo esqueleto inteiro.
- Converter toda matriz com a mesma fórmula. Dividir por `sqrt(1 + trace)` falha quando o giro se aproxima de `180°` (`trace -> -1`), e as tangentes viram `NaN`. O método de Shepperd, usado no código acima, escolhe o maior entre quatro valores para dividir.
- Esperar que um quaternião guarde escala ou cisalhamento. Um quaternião unitário guarda uma rotação e nada mais. Separe uma transformação em `(translação, rotação, escala)` antes de convertê-la.
