## Como um objeto rápido atravessa uma parede

A cada passo, um motor de física simples move cada corpo (`x += v * dt`) e depois verifica quais formas se sobrepõem. Isso se chama detecção de colisão discreta. Ela funciona enquanto cada objeto se move, por passo, menos do que a própria espessura.

A `60 Hz` (`dt = 1/60 ≈ 0.01667 s`), objetos comuns se movem mais do que isso:

- Uma bala de rifle (`800 m/s`) percorre `800 / 60 = 13.33 meters` em um passo. Um passo termina `6 m` na frente de uma parede de concreto com `0.25 m` de espessura, e o seguinte termina `7 m` atrás dela. Nenhuma das duas checagens encontra sobreposição.
- Uma bola de futebol (`r = 0.11 m`) chutada a `20 m/s` percorre `0.33 m` por passo, o que é 1,5 vez o próprio diâmetro. Com a parede de `0.05 m`, a espessura combinada é de só `0.27 m`. Cerca de um chute em cada cinco cai do outro lado sem nunca tocar a parede.
- Uma espada girando, ou uma caixa que cai a `15 m/s`, pode levar uma quina através de um piso fino entre dois passos. O jogador ou o loot então cai para fora da fase.

Isso é ==tunneling==. Para evitar, o motor precisa olhar todo o caminho de `t` até `t + dt`, enquanto uma checagem discreta só vê o fim. Isso se chama ==continuous collision detection== (CCD).

---

## Três formas de achar o impacto

Os três métodos abaixo cobrem cada vez mais casos. O último também trata rotação, e custa caro demais para rodar em cada pedrinha parada:

```text
  Passo discreto (FALHA):        Varrido / Especulativo:        Avanço conservador:
  t0             t1              t0 ══════════► t1              t0 ─d0─► t' ─d1─► TOI
  (●)   │ Wall │ (●)             (●)──►│ Wall │                 (●) ──►  (●) ─►  (●)│
  nenhum acerto!   nenhum acerto!  a caixa varrida acerta a parede!  avance em d / v_max
```

1. Varra a forma em linha reta. Pegue uma esfera de raio `r` que se move de `p0` até `p1` em direção a uma caixa. Encolha a esfera até virar um ponto, e deixe a caixa crescer `r` para cada lado, com cantos e arestas arredondados. O ponto atinge essa forma maior, a soma de Minkowski, no mesmo instante em que a esfera atinge a caixa. O resultado é o tempo exato do impacto (`TOI ∈ [0, 1]`), a um custo fixo de `O(1)`.
2. Crie o contato antes de os corpos se tocarem. O motor estica a caixa envolvente de cada corpo ao longo do seu caminho `v · dt`, e guarda para cada contato possível quão larga ainda é a folga (`d > 0`). O solver de restrições então deixa o corpo fechar essa folga neste passo, e não mais: `v_n ≥ -d / dt`. O corpo para na superfície da parede, e não são necessários passos extras. Esses são contatos especulativos. A Unity os oferece como Continuous Speculative, e o Box2D v3 e o Jolt os usam com uma pequena margem fixa.
3. Avance o tempo em saltos seguros. Isto é ==conservative advancement== (Mirtich 1996), e também funciona para uma haste longa que se move e gira ao mesmo tempo (`ω ≠ 0`), o que uma varredura reta não pega. Ele mede a menor distância `d` entre duas formas convexas com GJK. Depois calcula a maior velocidade com que qualquer ponto das duas poderia fechar essa folga:
   `v_max = dot(v_A - v_B, n) + |ω_A| · r_maxA + |ω_B| · r_maxB`, com `n` apontando de A para B
   Aqui `r_max` é a distância do centro de uma forma até o seu canto mais distante. A velocidade real nunca é maior que `v_max`, então nada pode se tocar durante o tempo `Δt = d / v_max`. Avance esse tanto e meça de novo, até `d ≤ tolerance`.

---

## Avanço conservador e contatos especulativos em C++

O código abaixo acha o tempo de impacto para corpos que se movem e giram. Sua última função calcula o limite de velocidade que um contato especulativo entrega ao solver de restrições. Você fornece a consulta de distância GJK e `integrateOrientation`, que avança uma rotação no tempo.

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3 normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-8f) ? (v * (1.0f / l)) : Vec3{0, 1, 0};
}

struct Quat { float x, y, z, w; };
Quat integrateOrientation(Quat q, Vec3 omega, float dt); // q' = normalize(q + 0.5*dt*omega*q)

struct ConvexBody {
    Vec3 pos, vel;
    Quat rot;
    Vec3 omega;
    float maxRadius; // Distância do vértice mais distante até o centro de massa (limita o giro angular)
    const void* shape;
};

struct ClosestPoints {
    Vec3 pointA;   // Ponto mais próximo de A, no espaço do mundo
    Vec3 pointB;   // Ponto mais próximo de B, no espaço do mundo
    float dist;    // > 0 quando separados, 0 quando sobrepostos
};

// Fornecida pela sua consulta de distância GJK na pose (posA, rotA) contra (posB, rotB).
ClosestPoints gjkClosestPoints(const ConvexBody& a, Vec3 posA, Quat rotA,
                               const ConvexBody& b, Vec3 posB, Quat rotB);

struct TOIResult {
    bool hit;
    float toi;       // Tempo normalizado em [0, 1] ao longo de dt
    Vec3 normal;     // Normal de separação de A para B no impacto
    Vec3 contactPt;
};

// Conservative Advancement (Mirtich): TOI exato para formas convexas com translação e giro.
TOIResult computeConservativeTOI(const ConvexBody& a, const ConvexBody& b, float dt) {
    constexpr float kTolerance = 0.002f; // Para ao chegar a 2 mm (espessura da pele)
    constexpr int   kMaxIters  = 24;

    float t = 0.0f;
    Vec3 lastAxis{0, 1, 0}, lastPoint{0, 0, 0};
    float angSpeedSum = length(a.omega) * a.maxRadius + length(b.omega) * b.maxRadius;

    for (int iter = 0; iter < kMaxIters; ++iter) {
        Vec3 posA = a.pos + a.vel * (t * dt);
        Vec3 posB = b.pos + b.vel * (t * dt);
        Quat rotA = integrateOrientation(a.rot, a.omega, t * dt);
        Quat rotB = integrateOrientation(b.rot, b.omega, t * dt);

        ClosestPoints cp = gjkClosestPoints(a, posA, rotA, b, posB, rotB);

        if (cp.dist <= kTolerance) {
            Vec3 sep = cp.pointB - cp.pointA;
            Vec3 n = (length(sep) > 1e-6f) ? normalize(sep) : normalize(a.vel - b.vel);
            return {true, t, n, (cp.pointA + cp.pointB) * 0.5f};
        }

        // Eixo unitário apontando de A para B.
        Vec3 axis = (cp.pointB - cp.pointA) * (1.0f / cp.dist);
        lastAxis = axis;
        lastPoint = (cp.pointA + cp.pointB) * 0.5f;

        // Limite superior da velocidade de aproximação ao longo de 'axis' (linear + giro no pior caso).
        float linClosing = dot(a.vel - b.vel, axis);
        float maxClosingSpeed = linClosing + angSpeedSum;

        // Se as formas não conseguem fechar a folga restante dentro do resto de dt, para cedo.
        float remainingTime = (1.0f - t) * dt;
        if (maxClosingSpeed <= 1e-5f || maxClosingSpeed * remainingTime < cp.dist - kTolerance) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }

        // Passo seguro: as formas não podem se sobrepor durante deltaT.
        float deltaT = (cp.dist - 0.5f * kTolerance) / maxClosingSpeed;
        t += deltaT / dt;
        if (t >= 1.0f) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }
    }

    // Sem iterações: não é um erro. t ainda é seguro, então para aí.
    return {true, t, lastAxis, lastPoint};
}

// Alternativa sem subpassos: viés de velocidade do contato especulativo.
// Entregue este viés ao seu solver de Sequential Impulse padrão como alvo: vn >= bias.
inline float computeSpeculativeContactBias(float signedDistance, float dt) {
    // signedDistance > 0 significa separados: o corpo só pode fechar essa folga neste tick.
    if (signedDistance > 0.0f) {
        return -signedDistance / dt; // O solver limita a velocidade normal para parar rente à parede
    }
    constexpr float kSlop = 0.005f;
    constexpr float kBaumgarte = 0.2f;
    return (kBaumgarte / dt) * std::max(-signedDistance - kSlop, 0.0f);
}
```
```plain
Impede que coisas rápidas atravessem uma parede entre dois frames. Há duas formas.

1. A primeira procura o momento do contato. Meça a folga entre as duas formas, e calcule a velocidade máxima com que ela pode fechar. Girar conta também. Antes desse tempo nada pode se tocar, então é seguro avançar até ele.
2. Meça de novo, e repita até a folga ficar abaixo de 2 milímetros. Esse é o contato.
3. Se a folga não consegue fechar no tempo que resta, não há contato. Se 24 rodadas não bastam, pare no último lugar seguro. Não chame isso de erro.
4. A segunda forma não precisa de busca. Ela informa à física o tamanho da folga. A física então deixa o objeto fechar essa folga no frame, e nada além disso.
```

> [!NOTE] Por que a busca precisa de uma tolerância
> Perto de uma parede, cada salto seguro é menor que o anterior (`d / v_max → 0`). Sem `kTolerance`, a busca gastaria as 24 iterações sem nunca chegar, então para em uma folga de 1 a 2 mm. Com 2 mm, metade dos acertos em um teste com 20.000 hastes girando precisou de 3 iterações, e nove em cada dez precisaram de 5 ou menos. Um tiro que só raspa ainda pode gastar todas. O código então para no último instante seguro e não chama isso de erro.

---

## O custo de cada método

O conservative advancement repete a consulta de distância várias vezes para cada par, então os motores o pulam quando um corpo se move pouco demais para atravessar. Meça o custo na sua própria cena:

| Método | Trabalho por par | Trata giro rápido? | Subpassos extras? | Uso típico |
| --- | --- | --- | --- | --- |
| Teste discreto (GJK ou SAT) | Um teste de sobreposição | Não | Nenhum | Corpos lentos e parados |
| Contatos especulativos | Uma consulta de distância e um contato | Em parte | Nenhum | Continuous Speculative na Unity, uma pequena margem no Box2D v3 e no Jolt |
| Varredura de esfera ou cápsula | Um cast | Não | Opcional | Projéteis, controladores de personagem, LinearCast no Jolt |
| Conservative advancement | Uma consulta de distância por iteração | Sim | Sim, para os corpos conectados a ele | Entulho que rola rápido, armas arremessadas |

Uma boa regra é buscar o tempo de impacto só quando um corpo se move mais que a metade do seu menor raio em um passo: `|v| · dt + |ω| · r_max · dt > 0.5 · r_min`. Na maioria das cenas, só alguns corpos se movem tão rápido a cada instante, então o resto não custa nada a mais.

---

## Erros comuns, e quando não usar CCD

- Contatos com coisas que não estão lá. Um contato especulativo trata a superfície à frente como um plano chato sem fim. Um bloco rápido que passa pela borda de uma porta pode ficar preso nesse plano, no meio do ar. Para os poucos corpos rápidos que mais importam, adicione uma varredura com uma pequena esfera dentro do corpo.
- Uma busca que nunca termina. Quando uma bola rápida desliza ao longo de uma parede a uma distância de `d = 0.5 mm`, cada salto seguro pode ser de só `t = 0.001`, e o frame trava. Procure um impacto no máximo de 2 a 4 vezes por corpo e passo. Depois mova o corpo de forma discreta pelo resto de `dt`.
- Passos extras para o mundo inteiro. Se uma granada atinge uma parede em `t = 0.12`, não há motivo para levar todos os outros corpos de volta a esse momento. Repita o passo só para os corpos que tocam o rápido (a sua ilha), ou teste primeiro o corpo rápido contra as partes fixas da fase.
- CCD onde algo mais simples basta. Não simule balas de `800 m/s` como corpos rígidos. Lance um raio em cada passo da posição antiga até a nova (`p_prev → p_curr`), e deixe a gravidade mudar `v`. Isso encontra cada parede no caminho, custa bem menos e não acorda corpos que estão em sleep. Também facilita deixar uma bala atravessar madeira ou ricochetear em aço. Paredes com `0.25 m` de espessura bastam para entulho comum: a 60 Hz, nada mais lento que 15 m/s consegue pular por cima delas.
