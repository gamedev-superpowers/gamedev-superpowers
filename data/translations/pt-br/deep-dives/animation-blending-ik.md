## Por que um pulso torcido colapsa

A superfície de um personagem segue os seus ossos. Cada vértice pertence a até quatro ossos, com um peso para cada um, e se move pela média ponderada das matrizes deles. Isso se chama ==linear blend skinning==, ou LBS:

```text
p' = sum_i ( w_i * M_i * p )
```

Agora gire o pulso em `180°` em volta do eixo X e deixe o cotovelo em `0°`. No meio do antebraço, os dois pesos valem `0,5`, então as duas matrizes de rotação são médias:

```text
          [ 1   0   0 ]            [ 1   0   0 ]              [ 1  0  0 ]
0.5 * R(0°) [ 0   1   0 ]  + 0.5 * R(180°) [ 0  -1   0 ]  =   [ 0  0  0 ]
          [ 0   0   1 ]            [ 0   0  -1 ]              [ 0  0  0 ]
```

O resultado já não é uma rotação. Ele zera Y e Z, então cada vértice daquele anel vai para a linha em cima do osso. O antebraço fica espremido como a ponta torcida de um papel de bala, e é daí que vem o nome do erro: o artefato de papel de bala (candy-wrapper).

Dois outros problemas vêm das próprias animações. Um crossfade toca duas delas ao mesmo tempo, o que dobra o trabalho justamente quando a luta está mais cheia. E uma caminhada feita num chão plano flutua acima de escadas ou atravessa os degraus. A cinemática inversa (IK) pode devolver os pés ao chão. As próximas seções tratam esses problemas um a um.

---

## Dual-quaternion skinning

O antebraço colapsa porque a média de duas matrizes de rotação geralmente não é uma rotação. O dual-quaternion skinning, ou DQS (Kavan et al., 2007), dispensa as matrizes. Um quaternion são quatro números que descrevem uma rotação, e um par deles pode guardar uma rotação e um deslocamento. Quando você mistura esses pares, o resultado continua sendo uma rotação e um deslocamento, então nada pode encolher. Um osso é guardado assim:

```text
q_hat = q_r + eps * q_d      where eps^2 = 0 (dual unit)

q_r = unit rotation quaternion (x, y, z, w)
q_d = 0.5 * (t.x, t.y, t.z, 0) * q_r
```

Some os pares ponderados de até quatro ossos e depois divida pelo comprimento de `q_r`. Há uma armadilha. `q` e `-q` descrevem a mesma rotação, mas numa soma eles se cancelam. Então inverta o sinal de um peso quando `dot(q_r0, q_ri) < 0`:

```text
q_blend = ( sum_i w_i * sign_i * q_hat_i ) / || sum_i w_i * sign_i * q_r_i ||
```

Para a torção de `180°` com pesos de `0,5` e `0,5`, isso dá uma rotação de exatamente `90°`, e o antebraço mantém a espessura.

| O que | Linear blend skinning (`mat3x4`) | Dual-quaternion skinning (`2 × vec4`) |
| --- | --- | --- |
| Memória para 100 ossos | `4.800 B` (`48 B` por osso) | `3.200 B` (`32 B` por osso, 33% a menos) |
| No meio de uma torção de 180° | A espessura cai para `0` | Girado em `90°`, espessura mantida |
| Custo por vértice | Menor | Maior: checagens de sinal, um `inversesqrt` e o deslocamento precisa ser reconstruído |
| Principal fraqueza | Perde volume em torções e dobras | Incha um pouco quando um cotovelo ou joelho dobra cerca de 120°, e não consegue esticar um osso em uma só direção |

Num vertex shader, fica assim:

```glsl
// Production Dual-Quaternion Vertex Skinning (GLSL 450)
struct DualQuat {
    vec4 real; // (x, y, z, w) unit rotation quaternion
    vec4 dual; // 0.5 * (t.xyz, 0) * real
};

layout(std430, binding = 0) readonly buffer BonePalette {
    DualQuat uBones[];
};

layout(location = 0) in vec3  inPos;
layout(location = 1) in vec3  inNormal;
layout(location = 2) in uvec4 inJoints;
layout(location = 3) in vec4  inWeights;

void skinDualQuat(vec3 pos, vec3 nrm, uvec4 j, vec4 w, out vec3 outPos, out vec3 outNrm) {
    DualQuat b0 = uBones[j.x];
    DualQuat b1 = uBones[j.y];
    DualQuat b2 = uBones[j.z];
    DualQuat b3 = uBones[j.w];

    // q e -q são a mesma rotação. Escolha a que fica do lado de b0, para que a mistura siga pelo caminho curto.
    if (dot(b0.real, b1.real) < 0.0) w.y = -w.y;
    if (dot(b0.real, b2.real) < 0.0) w.z = -w.z;
    if (dot(b0.real, b3.real) < 0.0) w.w = -w.w;

    vec4 r = b0.real * w.x + b1.real * w.y + b2.real * w.z + b3.real * w.w;
    vec4 d = b0.dual * w.x + b1.dual * w.y + b2.dual * w.z + b3.dual * w.w;

    float invLen = inversesqrt(max(dot(r, r), 1e-12));
    r *= invLen;
    d *= invLen;

    // Extrai a translação: t = 2 * (d * r*)_xyz
    vec3 t = 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz));

    // Gira a posição e a normal com o sanduíche rápido de quaternions:
    vec3 pRot = pos + 2.0 * cross(r.xyz, cross(r.xyz, pos) + r.w * pos);
    outPos = pRot + t;
    outNrm = normalize(nrm + 2.0 * cross(r.xyz, cross(r.xyz, nrm) + r.w * nrm));
}
```
```plain
Move um ponto da pele do personagem que até quatro ossos puxam. Cada osso é guardado como uma rotação e um deslocamento, e só isso. Assim, uma mistura de vários ossos não consegue encolher a pele, e um pulso torcido mantém a espessura.

1. Busque os quatro ossos e a força com que cada um puxa.
2. A mesma rotação pode ser escrita de duas maneiras, com sinais opostos. Se um osso estiver escrito de forma contrária ao primeiro, inverta-o. Senão, a mistura daria a volta pelo caminho longo.
3. Some os quatro pelo peso e escale o resultado para que seja de novo uma rotação e um deslocamento limpos.
4. Gire o ponto e depois o desloque. A normal, que a iluminação precisa, é só girada.
```

> [!NOTE] Squash and stretch
> Dual quaternions só conseguem girar e mover. Se o seu personagem de desenho animado também estica, aplique uma matriz de escala antes deste passo. Ou fique com o linear blend skinning e adicione um osso de torção extra no antebraço.

---

## Transições que precisam de um único clipe

Um crossfade normal calcula `pose = lerp(eval(ClipA, tA), eval(ClipB, tB), alpha)` por `0,2–0,4 s`. Para um herói só, isso não é problema. Numa série rápida, como `Idle -> Sprint -> Dodge -> HitReact -> Stagger`, o próximo crossfade começa antes de o anterior terminar. Um único personagem passa então a rodar 3 ou 4 clipes ao mesmo tempo. Ler, descompactar e misturar tudo isso custa de 3 a 4 vezes mais, e isso acontece quando há 40 inimigos na tela.

==Inertialization== (David Bollo, Gears of War 4, GDC 2018) precisa apenas do novo clipe:

1. Quando a transição começa, pare de ler o clipe antigo. A partir desse frame, só o novo roda.
2. Guarde quanto a pose antiga está da nova, `x0 = oldPose - newPose`, e a velocidade com que esse desvio muda, `v0 = (x0 - xPrev) / dt`. Se `v0` fizer o desvio crescer, zere-o.
3. Em cada frame seguinte, leia a pose nova e some um desvio `x(t)` que encolhe até zero. Ele começa com `x(0) = x0`, `x'(0) = v0` e `x''(0) = a0`, e termina parado, com `x(t1) = x'(t1) = x''(t1) = 0`.

Um polinômio de quinto grau faz isso, com cerca de 12 operações para cada valor animado:

```text
a0 = max( 0, (-8 * v0 * t1 - 20 * x0) / (t1^2) )              (for x0 > 0, v0 <= 0)
A  = -(a0 * t1^2 + 6 * v0 * t1 + 12 * x0) / (2 * t1^5)
B  =  (3 * a0 * t1^2 + 16 * v0 * t1 + 30 * x0) / (2 * t1^4)
C  = -(3 * a0 * t1^2 + 12 * v0 * t1 + 20 * x0) / (2 * t1^3)
x(t) = (((A * t + B) * t + C) * t + 0.5 * a0) * t^2 + v0 * t + x0
```

Se o desvio já está encolhendo depressa (`v0 < 0` enquanto `x0 > 0`), a curva poderia passar de zero. Um tempo menor, `t1 = min(t1, -5.0f * x0 / v0)`, evita isso.

```cpp
#include <algorithm>
#include <cmath>

struct InertialChannel {
    float x0 = 0.0f; // Magnitude inicial do desvio (>= 0)
    float v0 = 0.0f; // Velocidade inicial do desvio no eixo
    float a0 = 0.0f;
    float A = 0.0f, B = 0.0f, C = 0.0f;
    float t1 = 0.0f; // Duração de decaimento já limitada
    float elapsed = 0.0f;

    // Dispare uma vez no frame da transição: x0Mag >= 0, v0Signed = d(x)/dt na transição.
    void start(float x0Mag, float v0Signed, float desiredDuration) {
        elapsed = 0.0f;
        if (x0Mag < 1e-5f || desiredDuration <= 1e-4f) {
            x0 = v0 = a0 = A = B = C = t1 = 0.0f;
            return;
        }
        x0 = x0Mag;
        // Um desvio que ainda cresce empurraria a pose para trás, então só conta uma velocidade decrescente.
        v0 = std::min(v0Signed, 0.0f);
        t1 = desiredDuration;
        if (v0 < -1e-5f) {
            t1 = std::min(t1, -5.0f * x0 / v0); // termina antes que a curva possa passar de zero
        }

        float t2 = t1 * t1;
        float t3 = t2 * t1;
        float t4 = t3 * t1;
        float t5 = t4 * t1;

        a0 = (-8.0f * v0 * t1 - 20.0f * x0) / t2;
        if (a0 < 0.0f) a0 = 0.0f; // só freia, nunca acelera

        A = -(a0 * t2 + 6.0f * v0 * t1 + 12.0f * x0) / (2.0f * t5);
        B =  (3.0f * a0 * t2 + 16.0f * v0 * t1 + 30.0f * x0) / (2.0f * t4);
        C = -(3.0f * a0 * t2 + 12.0f * v0 * t1 + 20.0f * x0) / (2.0f * t3);
    }

    // Avance por dt e devolva o desvio que resta para somar à nova pose alvo.
    float sample(float dt) {
        elapsed += dt;
        if (elapsed >= t1 || t1 <= 0.0f) return 0.0f;
        float t = elapsed;
        return ((((A * t + B) * t + C) * t + 0.5f * a0) * t + v0) * t + x0;
    }
};
```
```plain
Esconde o salto quando um personagem troca de uma animação para outra. A nova animação começa na hora. A diferença entre a pose antiga e a nova é colocada por cima e vai diminuindo até zero, então só uma animação precisa tocar.

1. Na troca, anote o tamanho da diferença e a velocidade com que ela está fechando. Uma diferença que ainda cresce conta como parada, porque empurraria a pose para trás.
2. Se a diferença fecha depressa, encurte o desvanecimento. Assim a curva não consegue passar do zero.
3. Calcule a curva suave que começa com essa diferença e essa velocidade, e termina em zero sem nenhuma velocidade restante.
4. Em cada frame, leia a curva e some o que sobrou da diferença à nova pose. Depois do fim, não some nada.
```

Para a rotação de um osso, transforme a diferença `q_diff = q_old * conjugate(q_new)` em um eixo e um ângulo. Deixe o `InertialChannel` encolher o ângulo, e use `angleAxis(axis, remainingAngle) * q_new` em cada frame. Agora uma transição lê um conjunto de clipes onde um crossfade lê dois. Quando outra transição a interrompe, a nova começa da pose que está na tela, então as misturas nunca se acumulam.

---

## Cinemática inversa de dois ossos para braços e pernas

Uma perna é um quadril `A`, um joelho `B` e um tornozelo `C`, com dois ossos de comprimento fixo, `L1 = |B - A|` e `L2 = |C - B|`. Digamos que o tornozelo precise alcançar um alvo `T`. Então os três lados do triângulo são conhecidos, e uma fórmula dá a resposta sem nenhuma busca. O código abaixo levou cerca de 20 nanossegundos por membro num processador de desktop.

1. Limite a distância `d = |T - A|` ao intervalo de `|L1 - L2| + eps` até `L1 + L2 - eps`. Fora dele não existe tal triângulo, e o `acos` devolveria `NaN`.
2. Encontre o ângulo no quadril, entre `A -> T` e `A -> B`, pela lei dos cossenos: `cos(alpha) = (L1^2 + d^2 - L2^2) / (2 * L1 * d)`.
3. O joelho ainda pode girar em volta da linha `A -> T`. Um ==vetor de polo== `P`, um ponto na frente do joelho ou atrás do cotovelo, diz para que lado ele deve ir. Pegue `P - A`, remova a parte que segue `dir = normalize(T - A)` e escale o resto para comprimento 1. Isso é `bendDir`.
4. Coloque o joelho em `B_solved = A + dir * (L1 * cos(alpha)) + bendDir * (L1 * sin(alpha))`.

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return { x + o.x, y + o.y, z + o.z }; }
    Vec3 operator-(Vec3 o) const { return { x - o.x, y - o.y, z - o.z }; }
    Vec3 operator*(float s) const { return { x * s, y * s, z * s }; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3  normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-6f) ? (v * (1.0f / l)) : Vec3{ 0.0f, 1.0f, 0.0f };
}

// IK analítico de 2 ossos: resolve as posições no mundo do meio da articulação (joelho/cotovelo) e do efetor final.
void solveTwoBoneIK(Vec3 rootA, float L1, float L2, Vec3 targetT, Vec3 poleWorld,
                    Vec3& outMidB, Vec3& outEndC) {
    Vec3 toTarget = targetT - rootA;
    float rawDist = length(toTarget);
    Vec3 dir = (rawDist > 1e-6f) ? (toTarget * (1.0f / rawDist)) : Vec3{ 0.0f, -1.0f, 0.0f };

    // Limita a distância do alvo ao anel alcançável (evita o travamento NaN de perna esticada).
    constexpr float kEps = 1e-4f;
    float minD = std::abs(L1 - L2) + kEps;
    float maxD = (L1 + L2) - kEps;
    float d = std::clamp(rawDist, minD, maxD);

    // Lei dos cossenos para o ângulo alpha em rootA.
    float cosAlpha = std::clamp((L1 * L1 + d * d - L2 * L2) / (2.0f * L1 * d), -1.0f, 1.0f);
    float sinAlpha = std::sqrt(std::max(0.0f, 1.0f - cosAlpha * cosAlpha));

    // Projeção de Gram-Schmidt do vetor de polo, ortogonal a (alvo - raiz).
    Vec3 toPole = poleWorld - rootA;
    Vec3 poleOrtho = toPole - dir * dot(toPole, dir);
    Vec3 bendDir = normalize(poleOrtho);

    outMidB = rootA + dir * (L1 * cosAlpha) + bendDir * (L1 * sinAlpha);
    outEndC = rootA + dir * d;
}
```
```plain
Dobra um membro de dois ossos, como uma perna, para que a ponta alcance um alvo. Não é preciso tentativa e erro: os dois ossos e a distância até o alvo formam um triângulo, e um triângulo com três lados conhecidos tem ângulos conhecidos.

1. Meça a distância do quadril ao alvo. Se for mais longe do que a perna alcança, ou mais perto do que ela consegue dobrar, use a distância mais próxima que a perna pode atingir.
2. A partir do triângulo, calcule quanto a coxa se inclina para longe da linha reta até o alvo.
3. O joelho poderia dobrar em qualquer direção em volta dessa linha. Um ponto auxiliar, chamado polo, diz para que lado ele vai.
4. Posicione o joelho e o pé.
```

---

## FABRIK para caudas, colunas e cadeias longas

Uma coluna, uma cauda, o pescoço de um dragão ou um braço de robô têm de 4 a 20 articulações, e não existe uma fórmula assim para eles. Muitos métodos antigos resolvem equações matriciais de novo a cada rodada de busca, o que é caro.

O FABRIK (Forward And Backward Reaching Inverse Kinematics, Aristidou & Lasenby 2011) só move as articulações em linhas retas, então uma rodada custa `O(N)`: o dobro de articulações, o dobro de tempo. Para alvos aleatórios ao alcance, o código abaixo chegou a menos de um milésimo do comprimento da cadeia após cerca de 3 rodadas com 5 articulações, 5 rodadas com 10 e 9 rodadas com 20. Cada rodada tem duas passadas:

1. Para trás, do efetor final até a raiz. Ponha `p[N-1]` sobre o alvo. Para `i = N-2` até `0`, mova `p[i]` ao longo da linha até `p[i+1]` até que o osso entre eles tenha de novo seu comprimento `L[i]`.
2. Para frente, da raiz até o efetor final. Ponha `p[0]` de volta na âncora. Para `i = 1` até `N-1`, posicione `p[i]` à distância `L[i-1]` de `p[i-1]`. Nesta passada, cada osso também precisa ficar dentro de um cone em torno da direção do osso anterior, com meio ângulo `maxConeAngle`. Assim, uma cauda ou uma coluna não se dobra através de si mesma. Um cone apertado também deixa fora de alcance os alvos perto da raiz, e então a cadeia para antes.

```cpp
#include <vector>

void solveFABRIK(std::vector<Vec3>& joints, const std::vector<float>& lengths,
                 Vec3 target, float maxConeCos, int maxIters = 12, float tol = 1e-3f) {
    const int n = static_cast<int>(joints.size());
    if (n < 2) return;

    const Vec3 root = joints[0];
    float totalLen = 0.0f;
    for (float l : lengths) totalLen += l;

    // Alvo inalcançável: estique suavemente em direção ao alvo, ao longo de uma linha reta.
    if (length(target - root) >= totalLen) {
        Vec3 dir = normalize(target - root);
        for (int i = 0; i < n - 1; ++i) {
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
        return;
    }

    for (int iter = 0; iter < maxIters; ++iter) {
        if (length(joints[n - 1] - target) < tol) break;

        // 1. Passada de alcance para trás: puxa a cadeia do efetor final em direção ao alvo.
        joints[n - 1] = target;
        for (int i = n - 2; i >= 0; --i) {
            Vec3 dir = normalize(joints[i] - joints[i + 1]);
            joints[i] = joints[i + 1] + dir * lengths[i];
        }

        // 2. Passada de alcance para frente: reancora a raiz e impõe os limites de ângulo do cone.
        joints[0] = root;
        for (int i = 0; i < n - 1; ++i) {
            Vec3 dir = normalize(joints[i + 1] - joints[i]);

            // Limita o ângulo em relação ao segmento de osso anterior (i > 0).
            if (i > 0) {
                Vec3 prevDir = normalize(joints[i] - joints[i - 1]);
                float cosAngle = dot(prevDir, dir);
                if (cosAngle < maxConeCos) {
                    // Projeta dir na borda do cone permitido.
                    Vec3 perp = normalize(dir - prevDir * cosAngle);
                    float sinCone = std::sqrt(std::max(0.0f, 1.0f - maxConeCos * maxConeCos));
                    dir = normalize(prevDir * maxConeCos + perp * sinCone);
                }
            }
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
    }
}
```
```plain
Dobra uma cadeia de qualquer número de ossos, como uma cauda ou um tentáculo, até que a ponta toque um alvo. Ela puxa a cadeia para lá e para cá até que ela se encaixe.

1. Se o alvo estiver mais longe do que a cadeia é comprida, estique a cadeia reta na direção dele e pare.
2. Ponha a ponta sobre o alvo. Depois vá de articulação em articulação em direção à raiz, puxando cada uma até o comprimento do seu osso.
3. Isso moveu a raiz. Devolva-a à posição, e percorra a cadeia no sentido contrário. Um osso que se dobra demais em relação ao anterior é virado de volta até o limite.
4. Repita até que a ponta esteja a menos de 0,001 unidade do alvo, mas no máximo 12 vezes.
```

---

## Erros comuns

- A checagem de sinal está faltando. Sem `if (dot(b0.real, b1.real) < 0) w.y = -w.y`, quaternions com sinais opostos somam quase `0`, e vértices perto de uma articulação viram espetos atravessando a tela inteira.
- O joelho estala quando a perna estica. Perto do alcance total, uma pequena mudança de `d` gira o joelho num ângulo grande, então ele pula de levemente dobrado para esticado num único frame. Encurte `d` suavemente nos últimos 3% a 5% do alcance, e a perna se estende até o comprimento total sem trancos.
- O vetor de polo fica sobre a linha do quadril até o alvo. Então `poleOrtho` é `(0, 0, 0)`, e o joelho pisca de frame em frame. Mantenha o ponto bem à frente do joelho, por exemplo a `0,5–1,0 m`.
- Os quadris ficam onde estão. O IK pode puxar um pé para cima de um degrau. Mas se o chão sob o outro pé estiver 30 cm mais baixo, `d` fica maior que `L1 + L2`, e esse pé fica pendurado no ar. Baixe os quadris primeiro, até que o pé mais baixo consiga alcançar o alvo.
