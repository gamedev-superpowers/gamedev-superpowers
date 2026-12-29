## Por que molas não seguram uma pilha

Quando dois corpos se sobrepõem, o conserto mais simples é uma mola que os empurra para longe: `F = k · d - c · v_n`. Aqui `d` é o quanto eles se sobrepõem e `v_n` a velocidade com que se afastam, enquanto `k` define a rigidez e `c` o amortecimento. Isso se chama mola de penalidade. Leva três linhas de código e só funciona para coisas macias.

Pegue uma pilha de dez caixotes de `100 kg`. Juntos eles têm massa de `1.000 kg`, então `9.810 N` pressionam o contato mais baixo. Suponha que o caixote de baixo possa afundar no chão no máximo `1 mm` (`0.001 m`):

- A mola precisa de rigidez `k = F / d = 9.810 / 0.001 ≈ 9.81 × 10⁶ N/m`.
- Um caixote de `100 kg` nessa mola oscila com `ω = √(k / m) = √(9.81 × 10⁴) ≈ 313 rad/s`.
- O Euler semi-implícito, a forma usual de mover corpos, só fica estável enquanto `ω · h < 2`. A 60 Hz (`h = 1/60 s`) esse valor é `313 / 60 ≈ 5.22`, mais de 2,6 vezes o limite, então a mola ganha energia a cada passo até a pilha explodir.

Para manter essa mola estável, o passo precisa ser menor que `0.006 s`, o que exige pelo menos 3 subpassos por quadro. Para um caixote de 10 kg, são cerca de 3 vezes mais. A outra saída é uma mola mais mole. Com `k ≈ 3 × 10⁵ N/m` a pilha inteira fica estável a 60 Hz, mas o caixote de baixo afunda `3,3 cm` no chão.

Box2D, Jolt, PhysX e Bullet usam um ==solver de restrições== para isso. Nenhuma rigidez precisa ser chutada. O solver procura o empurrão que cada contato ou junta precisa neste passo, para que os corpos não se movam um para dentro do outro depois. Esse empurrão é um impulso, escrito `λ`.

---

## Como funcionam os impulsos sequenciais

Cada contato e cada junta é uma regra, chamada restrição. Para um contato, a regra é `C(x) ≥ 0`: a folga não pode ficar abaixo de zero. Para uma junta, é `C(x) = 0`: as duas pontas continuam juntas. Uma regra para velocidades segue dela. Para um contato, isso é `J · v ≥ 0`: onde os corpos se tocam, eles não podem se mover um na direção do outro. `J`, o Jacobiano, guarda a direção do contato e quanto um empurrão ali gira cada corpo (`r × n`).

Com `M` contatos ao mesmo tempo, um empurrão muda o que os outros precisam:

```text
  J · M⁻¹ · Jᵀ · λ  =  -(J · v_free + b)      sujeito a:  λ_min ≤ λ ≤ λ_max

  Matriz global A = J M⁻¹ Jᵀ é esparsa e acoplada entre corpos que se tocam:

      [ Caixote 3 ]
      ─── λ₂ ────   ← o impulso λ₂ muda a velocidade do Caixote 2...
      [ Caixote 2 ]
      ─── λ₁ ────   ← ...o que invalida a velocidade do Caixote 1 em λ₁!
      [ Caixote 1 ]
      ─── λ₀ ────
      ═══ Chão ═══
```

Na fórmula, `M⁻¹` não é o número de contatos. Ele representa as massas inversas, e `b` é uma pequena correção explicada mais abaixo. Os limites de `λ` dizem o que um contato pode fazer: ele pode empurrar e nunca puxar, então seu limite inferior é 0.

Resolver todas as regras juntas de forma exata custa `O(M³)` no caso geral, então o dobro de contatos leva oito vezes mais tempo. Os ==impulsos sequenciais== são mais baratos. O solver calcula o impulso de um contato, aplica-o aos dois corpos na hora e segue para o próximo. Ele visita todos os contatos de 4 a 10 vezes por passo, e os empurrões sobem e descem a pilha. Na matemática, o método é conhecido como Gauss-Seidel projetado, ou PGS.

Três detalhes fazem isso funcionar em um jogo:

1. Limite o impulso total, nunca uma correção isolada. A primeira passagem pode empurrar forte demais (`λ = +12`) antes que um vizinho empurre de volta. A terceira passagem precisa poder tirar parte disso (`Δλ = -3`, deixando `λ = +9`), desde que o total não fique abaixo de 0. Se cada correção tiver de ser positiva, o empurrão extra fica e a pilha treme.
2. Comece com a última resposta, o que se chama ==warm starting==. Guarde o `λ` final de cada contato e aplique-o no início do quadro seguinte. Um ID feito dos cantos e arestas que se tocam diz ao solver qual contato é qual. Uma pilha parada quase não muda, então o `λ` guardado já está quase certo. Em um teste com dez caixotes de 1 m a 60 Hz, 8 passagens com impulsos guardados deixaram 2,6 mm de sobreposição. Sem eles, 8 passagens deixaram 18 mm, e até 40 deixaram 6,6 mm.
3. Conserte a sobreposição que já existe. Uma regra sobre velocidade não faz isso. O conserto mais simples soma um pouco de velocidade, `b = -(β / h) · max(d - slop, 0)`. A cada passo ele tira a parcela `β` da sobreposição, e ignora sobreposições até uma pequena profundidade, a folga (slop). Isso é conhecido como estabilização de Baumgarte. Depois de um golpe forte, a velocidade extra pode parecer um quique. Por isso alguns motores a separam e a usam só para mover os corpos (impulsos divididos). O XPBD segue outro caminho e corrige as posições diretamente, com uma maciez de `α̃ = α / h²` em cada subpasso.

---

## Um solver de contato 3D com atrito

O código abaixo resolve contatos entre corpos rígidos em 3D. Ele leva a rotação em conta, usa warm starting e limita o impulso total. O atrito cresce com a força com que as superfícies são pressionadas (atrito de Coulomb). Os contatos em si vêm da sua detecção de colisão.

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    Vec3& operator+=(Vec3 o) { x += o.x; y += o.y; z += o.z; return *this; }
    Vec3& operator-=(Vec3 o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

struct Mat3 {
    float m[3][3]; // Row-major world-space inverse inertia tensor
    Vec3 operator*(Vec3 v) const {
        return {
            m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
            m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
            m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z
        };
    }
};

struct Body {
    Vec3 pos, vel, omega;
    float invMass;   // 0.0f for static bodies
    Mat3 invInertia; // Zero matrix for static bodies
};

struct ContactConstraint {
    uint32_t bodyA, bodyB;
    Vec3 rA, rB;           // Contact point relative to body centers of mass
    Vec3 normal;           // Unit normal pointing from A to B
    Vec3 tangent1, tangent2;
    float penetration;     // Positive when overlapping
    float friction;        // Combined Coulomb mu (e.g. sqrt(muA * muB))
    float restitution;     // Bounce [0, 1]

    // Precomputed once per step (invariant across solver iterations)
    float normalMass;
    float tangentMass1, tangentMass2;
    float bias;

    // Warm-start cache persisted across frames by contact feature ID
    float normalImpulse = 0.0f;
    float tangentImpulse1 = 0.0f;
    float tangentImpulse2 = 0.0f;
};

static float computeEffectiveMass(const Body& a, const Body& b, Vec3 rA, Vec3 rB, Vec3 axis) {
    Vec3 rnA = cross(rA, axis);
    Vec3 rnB = cross(rB, axis);
    float k = a.invMass + b.invMass
            + dot(rnA, a.invInertia * rnA)
            + dot(rnB, b.invInertia * rnB);
    return (k > 1e-8f) ? (1.0f / k) : 0.0f;
}

static void applyImpulse(Body& a, Body& b, Vec3 rA, Vec3 rB, Vec3 impulse) {
    a.vel   -= impulse * a.invMass;
    a.omega -= a.invInertia * cross(rA, impulse);
    b.vel   += impulse * b.invMass;
    b.omega += b.invInertia * cross(rB, impulse);
}

void prepareAndWarmStart(std::vector<Body>& bodies,
                         std::vector<ContactConstraint>& contacts,
                         float dt) {
    constexpr float kSlop = 0.005f;       // 5 mm allowed overlap prevents micro-jitter
    constexpr float kBaumgarte = 0.2f;    // Recover 20% of penetration per step
    constexpr float kBounceThresh = 1.0f; // m/s below which resting contacts don't bounce

    // First pass: read the speeds before any cached impulse changes them.
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];

        c.normalMass   = computeEffectiveMass(a, b, c.rA, c.rB, c.normal);
        c.tangentMass1 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent1);
        c.tangentMass2 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent2);

        Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
        float vn = dot(vRel, c.normal);

        float posBias = (kBaumgarte / dt) * std::max(c.penetration - kSlop, 0.0f);
        float bounce  = (vn < -kBounceThresh) ? (-c.restitution * vn) : 0.0f;
        c.bias = posBias + bounce;
    }

    // Second pass: apply last frame's impulses to start near the solution.
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];
        Vec3 warm = c.normal * c.normalImpulse
                  + c.tangent1 * c.tangentImpulse1
                  + c.tangent2 * c.tangentImpulse2;
        applyImpulse(a, b, c.rA, c.rB, warm);
    }
}

void solveVelocityConstraints(std::vector<Body>& bodies,
                              std::vector<ContactConstraint>& contacts,
                              int iterations) {
    for (int iter = 0; iter < iterations; ++iter) {
        for (auto& c : contacts) {
            Body& a = bodies[c.bodyA];
            Body& b = bodies[c.bodyB];

            // 1. Solve friction along both tangent axes first (clamped to Coulomb cone).
            float maxFriction = c.friction * c.normalImpulse;
            Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));

            float dT1 = -dot(vRel, c.tangent1) * c.tangentMass1;
            float oldT1 = c.tangentImpulse1;
            c.tangentImpulse1 = std::clamp(oldT1 + dT1, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent1 * (c.tangentImpulse1 - oldT1));

            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float dT2 = -dot(vRel, c.tangent2) * c.tangentMass2;
            float oldT2 = c.tangentImpulse2;
            c.tangentImpulse2 = std::clamp(oldT2 + dT2, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent2 * (c.tangentImpulse2 - oldT2));

            // 2. Solve non-penetration along contact normal (accumulated impulse >= 0).
            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float vn = dot(vRel, c.normal);
            float dN = (-vn + c.bias) * c.normalMass;

            float oldN = c.normalImpulse;
            c.normalImpulse = std::max(oldN + dN, 0.0f);
            applyImpulse(a, b, c.rA, c.rB, c.normal * (c.normalImpulse - oldN));
        }
    }
}
```
```plain
Impede que os objetos afundem uns nos outros, e deixa que eles quiquem e raspem. Roda depois que a física achou todos os pontos onde dois objetos se tocam.

1. Para cada ponto, calcule o quão difícil é mover os dois objetos ali. Isso depende do peso deles e de quão facilmente giram.
2. Defina a meta. Os objetos não devem se aproximar. Se se sobrepõem em mais de 5 mm, devem também se afastar um pouco. Se se chocam a mais de 1 metro por segundo, devem quicar.
3. Comece com os empurrões do quadro anterior. Em uma pilha parada, eles já estão quase certos.
4. Vá de ponto em ponto e corrija o empurrão. Cada correção perturba os vizinhos, então passe várias vezes.
5. O atrito só consegue segurar o que os objetos são pressionados um contra o outro. E um contato só pode empurrar, nunca puxar.
```

> [!TIP] Subpassos ajudam mais do que passagens extras
> Todas as passagens de um passo usam os braços de alavanca `rA` e `rB` do início dele. Os subpassos os recalculam. A gravidade também move um corpo bem menos em um passo curto: a distância diminui com o quadrado de `dt`. No artigo que deu nome à ideia, um tecido levou 12,4 ms por quadro com 30 iterações e 13,5 ms com 30 subpassos de uma iteração, e o segundo esticou muito menos. Box2D v3 e XPBD usam subpassos por esse motivo. Veja [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf).

---

## Quanto custa cada solver

Um contato ocupa 108 bytes no código acima, então `1.000` pontos de contato precisam de cerca de 108 KB e cabem no cache L2 de uma CPU de desktop. Para um tempo medido, o autor do Box2D rodou uma pirâmide de 5.050 caixas com 14.950 pares em contato em um AMD 7950X com quatro threads. Um passo levou 0,90 ms com AVX2, instruções que trabalham com oito números de uma vez, e 1,91 ms sem elas. Veja [SIMD Matters](https://box2d.org/posts/2024/08/simd-matters/).

Na tabela, `M` é o número de contatos, `N` o número de corpos, `k` o número de passagens e `s` o número de subpassos. A razão de massa compara um corpo pesado com o leve sobre o qual ele repousa.

| Família de solver | Custo por passo | Limite da razão de massa | Configurações típicas | Usado em |
| --- | --- | --- | --- | --- |
| Molas de penalidade | `O(M)` | Definido pelo passo, não pelo solver | Muitos subpassos, mais para molas mais rígidas | Almofadas macias, rodas |
| Impulsos sequenciais (PGS) | `O(k · M)` | Bom até cerca de 10:1 | 6 iterações de posição e 1 de velocidade na Unity; 10 de velocidade e 2 de posição no Jolt da Godot | Box2D v2, Bullet, Jolt, PhysX |
| PGS com subpassos, TGS, XPBD | `O(s · k · M)` | Melhor que PGS no mesmo custo, ainda não ilimitado | 4 subpassos no Box2D v3 | Box2D v3, PhysX TGS |
| Solvers diretos, Featherstone (ABA) | `O(N)` para corpos ligados em árvore, `O(M³)` no geral | Exato, então sem limite vindo do solver | Uma passagem | Robôs, ragdolls, veículos |

Para ver a razão de massa em ação, uma caixa de 5 kg foi colocada sob outra mais pesada a 60 Hz. Abaixo de 50 kg, 8 iterações deixaram 2,4 mm de sobreposição, e 4 subpassos de 2 iterações deixaram 0,8 mm. Abaixo de 100 kg foram 4,1 mm e 1,7 mm. Abaixo de 500 kg as duas falharam: a caixa leve foi esmagada ou jogada para fora.

A forma como os dados ficam na memória importa mais aqui do que a aritmética. O laço interno lê `bodies[c.bodyA]` e `bodies[c.bodyB]` o tempo todo. Um `Body` que também guarda transformações, ponteiros de malha e flags de colisão ocupa `256+ bytes`, e a maior parte do que a CPU carrega não é necessária. Antes do laço, copie só `{vel, omega, invMass, invInertia}` para um array de `SolverBody`, que ocupa `64 bytes`, ou uma linha de cache, por corpo. Grupos de corpos que não se tocam são chamados de ilhas. Cada um pode ser resolvido em sua própria thread, sem travas.

---

## Erros comuns, e quando usar outra coisa

- Limitar cada correção (`dN = max(dN, 0)`) em vez do total. O solver não consegue mais tirar um empurrão forte demais, então as pilhas tremem e quicam no chão.
- Um corpo pesado sobre um leve, como um tanque de `1.000 kg` sobre uma caixa de `5 kg`. Cada passagem move só uma pequena parte da carga, então 8 iterações terminam muito antes de a caixa aguentar, e o tanque afunda através dela. Use subpassos, ou aproxime as duas massas no solver. Para ragdolls e guindastes há solvers que tratam todos os corpos ligados como um sistema só, como o de Featherstone.
- Consertar a sobreposição rápido demais. Com `kBaumgarte` acima de `0.3` e sem impulsos divididos, corpos que se sobrepõem fundo são jogados para longe. Mantenha entre `0.1` e `0.2` com uma folga de 2 a 5 mm. Impulsos divididos, ou uma passagem separada que corrige posições (NGS), evitam o problema.
- Reaproveitar um impulso no contato errado. Quando dois corpos deslizaram para longe ou se tocam por outros cantos, o `normalImpulse` do quadro anterior dá um empurrão indevido. Associe os impulsos guardados pelo ID dos cantos e arestas que se tocam, e descarte os que não servem mais.
- Usar um solver onde ele não é necessário. Mova o personagem do jogador com uma varredura que desliza ao longo das paredes, porque isso é mais fácil de controlar. A trajetória de um projétil, uma porta simples e um elevador têm fórmulas exatas e bem mais baratas.
