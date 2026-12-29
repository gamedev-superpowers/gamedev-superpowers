## Por que um tiro bem mirado erra

Quando o servidor decide cada acerto de um shooter, nenhum cliente consegue forjar um. O servidor mais simples testa o tiro que chega contra o lugar onde o alvo está agora.

Pense num jogador que corre de lado a `6.0 m/s`, com números comuns de rede:

- O round trip (RTT) do atirador é de `100 ms`. A imagem do jogo leva `50 ms` para chegar, e o tiro leva `50 ms` para voltar.
- O cliente desenha os outros jogadores mais `50 ms` atrasados. Ele precisa deste ==buffer de interpolação==, cerca de três snapshots a `64 Hz`, porque os snapshots não chegam em intervalos iguais. Os jogos da Source usam `100 ms` por padrão.
- Quando o tiro chega ao servidor, a imagem que o atirador mirou tem `100 ms + 50 ms = 150 ms`. Com o padrão da Source, ela tem `200 ms`.
- Em `150 ms`, o alvo andou `6.0 m/s × 0.15 s = 0.90 metros`.

Um torso tem cerca de `0.45 m` de largura, e uma cabeça cerca de `0.20 m`. O atirador mira no meio da cabeça, e no servidor o alvo está quase um metro longe. Sem ==compensação de lag==, os jogadores precisam mirar à frente de quem corre, e quanto à frente depende do ping de cada um.

---

## Voltar ao que o atirador viu

Três momentos importam em cada tiro: o presente no servidor, o snapshot mais recente que o atirador já recebeu e o que ele está vendo.

```text
  Tempo (ms)   0         50        100       150       200       250
               ├─────────┼─────────┼─────────┼─────────┼─────────┤
  Servidor     [S0]      [S1]      [S2]      [S3]      [S4]      [S5]  ◄── agora = 250 ms
                                    ▲         │
  Atirador                          │         └─ 50 ms descendo ─► o snapshot mais novo, a 200 ms, é o S3
                                    │   desenhado 50 ms atrás, o alvo estava onde estava em S2
                                    │   o clique dispara em 200 ms ─ 50 ms subindo ─► o servidor recebe em 250 ms
                                    │
  O servidor VOLTA o alvo para 100 ms, faz o raycast,
  depois RESTAURA as hitboxes atuais de 250 ms. 250 - 100 = 150 ms = RTT + interpolação.
```

Quando o jogador atira, o cliente anota no pacote `UserCmd` qual momento estava na tela. Normalmente é o tick que ele desenhava (`viewTick`) e o quanto já tinha misturado para o seguinte (`interpAlpha`). O servidor também pode calcular isso sozinho: `rewindTime = serverTime - RTT - clientInterpDelay`.

Em seguida, o servidor faz quatro passos:

1. Gravar. No fim de cada tick, ele guarda a pose e as hitboxes de cada jogador em um buffer circular que cobre os últimos `200–500 ms`. Um tick dura `15.625 ms` a `64 Hz` e `7.8125 ms` a `128 Hz`.
2. Limitar. Ele volta no máximo `MAX_REWIND_MS`, tipicamente `150–250 ms`. Sem isso, um cliente com atraso de `600 ms` poderia matar jogadores meio segundo depois de eles chegarem à cobertura.
3. Voltar. Ele encontra os dois snapshots em volta de `rewindTime`, mistura as hitboxes de cada alvo entre eles e coloca o resultado no lugar das atuais.
4. Testar e restaurar. Ele roda o mesmo teste de acerto de sempre, registra os acertos e, antes de o tick seguir, sempre recoloca as hitboxes atuais no lugar.

É também por isso que existe o "tiro por cima da quina" em um jogo sem bugs. Na tela de quem levou o tiro, a vítima já tinha saído atrás da parede faz um tempo. O atirador clicou em `t = 200 ms` numa imagem de `t = 100 ms`, e ali a vítima ainda estava parada na porta aberta. O servidor decide a favor do atirador, para que todo mundo possa confiar na própria mira.

O custo é que uma vítima pode morrer até `RTT_atirador + RTT_vítima + T_interp` depois de chegar à cobertura, onde `T_interp` é o buffer de interpolação do atirador. O passo da vítima leva metade do round trip dela para chegar ao servidor, e a notícia do acerto leva a outra metade para voltar.

---

## O código: um buffer circular de hitboxes

As hitboxes são cápsulas em coordenadas do mundo. Elas são gravadas em um buffer circular de tamanho fixo, então gravar não aloca memória. `sampleAt` mistura os dois snapshots em volta do tempo pedido. `RewindScope` limita o retrocesso, e o destrutor dele recoloca as hitboxes atuais no lugar, para que elas nunca fiquem presas no passado.

```cpp
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 lerp(Vec3 a, Vec3 b, float t) { return a + (b - a) * t; }

struct Capsule {
    Vec3 a, b;       // World-space segment endpoints
    float radius;
    uint8_t hitGroup; // 0 = torso, 1 = head, 2 = limb
};

static constexpr size_t MAX_HITBOXES = 12;
static constexpr size_t HISTORY_CAPACITY = 32; // 32 ticks @ 64 Hz = 500 ms

struct PlayerSnapshot {
    double serverTime = -1.0;
    Vec3 boundsMin{}, boundsMax{};
    uint8_t capsuleCount = 0;
    std::array<Capsule, MAX_HITBOXES> capsules{};
};

struct PlayerState {
    uint32_t id;
    bool alive;
    PlayerSnapshot live;
    std::array<PlayerSnapshot, HISTORY_CAPACITY> history{};
    size_t writeIndex = 0;
    size_t count = 0;

    void recordSnapshot(double now) {
        live.serverTime = now;
        history[writeIndex] = live;
        writeIndex = (writeIndex + 1) % HISTORY_CAPACITY;
        if (count < HISTORY_CAPACITY) ++count;
    }

    // Reconstructs interpolated hitboxes at targetTime. Returns false if no history.
    bool sampleAt(double targetTime, PlayerSnapshot& out) const {
        if (count == 0) return false;

        // Walk newest -> oldest to locate bracketing snapshots [older, newer].
        size_t newestIdx = (writeIndex + HISTORY_CAPACITY - 1) % HISTORY_CAPACITY;
        const PlayerSnapshot* newer = &history[newestIdx];
        if (targetTime >= newer->serverTime) {
            out = *newer;
            return true;
        }

        for (size_t step = 1; step < count; ++step) {
            size_t idx = (newestIdx + HISTORY_CAPACITY - step) % HISTORY_CAPACITY;
            const PlayerSnapshot* older = &history[idx];
            if (older->serverTime <= targetTime) {
                double span = newer->serverTime - older->serverTime;
                float alpha = (span > 1e-6)
                    ? float(std::clamp((targetTime - older->serverTime) / span, 0.0, 1.0))
                    : 0.0f;

                out.serverTime = targetTime;
                out.boundsMin = lerp(older->boundsMin, newer->boundsMin, alpha);
                out.boundsMax = lerp(older->boundsMax, newer->boundsMax, alpha);
                out.capsuleCount = std::min(older->capsuleCount, newer->capsuleCount);
                for (uint8_t i = 0; i < out.capsuleCount; ++i) {
                    out.capsules[i].a = lerp(older->capsules[i].a, newer->capsules[i].a, alpha);
                    out.capsules[i].b = lerp(older->capsules[i].b, newer->capsules[i].b, alpha);
                    out.capsules[i].radius = older->capsules[i].radius;
                    out.capsules[i].hitGroup = older->capsules[i].hitGroup;
                }
                return true;
            }
            newer = older;
        }

        out = *newer; // Clamped to oldest recorded snapshot
        return true;
    }
};

// Exact ray-vs-capsule distance test (returns hit distance t >= 0, or -1 on miss).
float intersectRayCapsule(Vec3 ro, Vec3 rd, const Capsule& c, float maxDist) {
    Vec3 ba = c.b - c.a;
    Vec3 oa = ro - c.a;
    float baba = dot(ba, ba);
    float bard = dot(ba, rd);
    float baoa = dot(ba, oa);
    float rdoa = dot(rd, oa);
    float oaoa = dot(oa, oa);

    float a = baba - bard * bard;
    float b = baba * rdoa - baoa * bard;
    float k = baba * oaoa - baoa * baoa - c.radius * c.radius * baba;
    float h = b * b - a * k;
    if (h < 0.0f) return -1.0f;

    float t = (-b - std::sqrt(h)) / std::max(a, 1e-8f);
    float y = baoa + t * bard;
    if (y >= 0.0f && y <= baba) {
        return (t >= 0.0f && t <= maxDist) ? t : -1.0f; // Cylinder body hit
    }

    // Check spherical endcap closest to the ray intersection.
    Vec3 oc = (y < 0.0f) ? oa : (ro - c.b);
    float bCap = dot(rd, oc);
    float cCap = dot(oc, oc) - c.radius * c.radius;
    float hCap = bCap * bCap - cCap;
    if (hCap < 0.0f) return -1.0f;
    t = -bCap - std::sqrt(hCap);
    return (t >= 0.0f && t <= maxDist) ? t : -1.0f;
}

// RAII scope guarantees live server positions are always restored after the raycast.
struct RewindScope {
    std::vector<PlayerState>& players;
    std::vector<PlayerSnapshot> backups;
    uint32_t shooterId;

    RewindScope(std::vector<PlayerState>& p, uint32_t shooter, double now, double clientViewTime)
        : players(p), shooterId(shooter) {
        constexpr double MAX_REWIND_SEC = 0.200; // Hard 200 ms anti-exploit ceiling
        double clampedTime = std::clamp(clientViewTime, now - MAX_REWIND_SEC, now);

        backups.resize(players.size());
        for (size_t i = 0; i < players.size(); ++i) {
            backups[i] = players[i].live;
            if (players[i].id == shooterId || !players[i].alive) continue;
            PlayerSnapshot rewound;
            if (players[i].sampleAt(clampedTime, rewound)) {
                players[i].live = rewound;
            }
        }
    }

    ~RewindScope() {
        for (size_t i = 0; i < players.size(); ++i) {
            players[i].live = backups[i];
        }
    }
};
```
```plain
Decide no servidor se o tiro acerta o que o atirador viu. Isso já estava um pouco no passado, porque a imagem levou tempo para chegar até ele.

1. A cada tick, o servidor anota onde está o corpo de cada jogador. Ele guarda os últimos meio segundo.
2. Quando um tiro chega, descubra qual momento o atirador estava olhando. Pode ser no máximo 200 ms atrás, para que ninguém consiga dizer que atirou no passado distante.
3. Coloque todos os outros jogadores de volta onde estavam naquele momento. Se o momento cai entre duas anotações, use o ponto no meio do caminho.
4. Teste a linha do tiro contra cada corpo. Cada corpo é feito de tubos com as pontas arredondadas.
5. Coloque todo mundo de volta onde está agora. Isso acontece sozinho no fim do bloco, então ninguém esquece.
```

### Rode: um teste para o código acima

Cole este trecho abaixo do código acima e compile com C++17. Ele foi feito com o MSVC `/W4` e passa com e sem `-DNDEBUG`. Ele grava 1,5 segundo de um alvo que anda de lado a `6 m/s` e atira no lugar onde o atirador viu o alvo `150 ms` antes. Depois confere quatro coisas: o tiro erra sem voltar no tempo, acerta dentro do `RewindScope`, a posição atual é a mesma depois, e um tempo forjado de `600 ms` atrás é cortado para `200 ms`.

```cpp
#include <cstdio>
#include <cstdlib>

// Self-check that still runs under -DNDEBUG (assert() would vanish).
static void check(bool ok, const char* what) {
    std::printf("%s: %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) std::exit(1);
}

int main() {
    constexpr double kTick = 1.0 / 64.0;  // server tick
    constexpr float  kSpeed = 6.0f;       // target strafes along +y at 6 m/s
    const auto bodyAt = [&](double t) {   // standing capsule, 0.3 m radius
        const float y = float(kSpeed * t);
        return Capsule{{20.0f, y, 0.3f}, {20.0f, y, 1.5f}, 0.3f, 0};
    };

    std::vector<PlayerState> players(2);
    players[0].id = 0; players[0].alive = true;   // shooter
    players[1].id = 1; players[1].alive = true;   // target
    for (int tick = 0; tick <= 96; ++tick) {      // 1.5 s of history (the ring keeps the last 32 ticks)
        players[1].live.capsuleCount = 1;
        players[1].live.capsules[0] = bodyAt(tick * kTick);
        players[1].recordSnapshot(tick * kTick);
    }

    const double now = 96 * kTick;
    const double viewTime = now - 0.150;          // 100 ms round trip + 50 ms interpolation
    const Vec3 muzzle{0.0f, bodyAt(viewTime).a.y, 1.0f};  // crosshair is on the target's seen position
    const Vec3 forward{1.0f, 0.0f, 0.0f};

    check(intersectRayCapsule(muzzle, forward, players[1].live.capsules[0], 100.0f) < 0.0f,
          "without rewind the shot misses (target is 0.9 m away from the crosshair)");
    {
        RewindScope rewind(players, 0, now, viewTime);
        check(intersectRayCapsule(muzzle, forward, players[1].live.capsules[0], 100.0f) >= 0.0f,
              "inside RewindScope the shot hits");
    }
    check(std::fabs(players[1].live.capsules[0].a.y - bodyAt(now).a.y) < 1e-4f,
          "live position is restored afterwards");
    {
        RewindScope rewind(players, 0, now, now - 0.600);   // forged view time, 600 ms in the past
        check(std::fabs(players[1].live.capsules[0].a.y - bodyAt(now - 0.200).a.y) < 1e-3f,
              "a forged 600 ms view time is clamped to 200 ms");
    }
}
```
```plain
Quatro verificações para o código acima. Um alvo anda de lado a 6 metros por segundo, e o atirador o vê com 150 ms de atraso.

1. Sem voltar no tempo, o tiro erra. O alvo já está 0,9 metro mais adiante.
2. Voltando no tempo, o tiro acerta.
3. Depois, o alvo volta para onde está agora.
4. Quem finge ver 600 ms no passado consegue só 200.
```

---

## Quanto custa para o servidor

Registros simples mantêm isso barato. Os tempos foram medidos com o código acima (MSVC `/O2`, um núcleo de um Ryzen 7 5700X). Para cada tiro, todos os jogadores foram recuados e todas as 12 cápsulas de cada um foram testadas:

| O que | 16 jogadores, 64 Hz, 250 ms de histórico | 64 jogadores, 64 Hz, 250 ms | 128 jogadores, 30 Hz, 300 ms |
| --- | --- | --- | --- |
| Um snapshot de um jogador (12 cápsulas, limites, tempo) | `424 bytes` | `424 bytes` | `424 bytes` |
| Memória do histórico inteiro | `~109 KB` | `~434 KB` | `~488 KB` |
| Um tiro: voltar, testar, restaurar | `~3 µs` | `~12 µs` | `~25 µs` |
| Bytes extras em cada `UserCmd` | `4–6 bytes` (`viewTick` e `interpMs`) | `4–6 bytes` | `4–6 bytes` |

Cem tiros em um tick de uma partida de 64 jogadores levam cerca de `1.2 ms`, e um tick a `64 Hz` tem `15.6 ms`. Se isso for demais, teste primeiro a caixa em volta de cada jogador e pule as 12 cápsulas de quem o tiro não pode alcançar.

> [!WARNING] Não confie no tempo do cliente
> Um trapaceiro pode enviar `clientViewTime = serverTime - 200ms` com cada tiro, mesmo com um ping de `10 ms`, e acertar inimigos onde eles estavam 200 ms antes. Isso se chama trapaça de backtrack. O servidor mede o round trip por conta própria, então sabe o que esperar: `expected = serverTime - rtt - clientInterp`. Aceite uma diferença de cerca de `±30 ms`.

---

## Erros comuns, e quando dispensar

- Os jogadores voltam, mas o mundo não. Se uma porta blindada fechou 100 ms atrás, um atirador com atraso atira direto através dela. Do mesmo jeito, um tiro erra alguém que está num trem. Coloque portas e plataformas móveis no mesmo histórico, ou não volte no tempo enquanto uma delas estiver no caminho.
- Cliente e servidor animam de forma diferente. Digamos que o cliente leva 120 ms para entrar num agachamento, enquanto o servidor move a hitbox de uma vez. Então a cabeça na tela do atirador não está onde o servidor a testa. Envie os valores que controlam a pose junto com os snapshots, para que os dois lados montem a mesma pose.
- O retrocesso não tem limite. Com `500–1000 ms`, jogadores com ping alto levam vantagem, e outros morrem muito depois de chegar à cobertura. Limite a `150–250 ms`, e menos ainda para quem tem ping muito alto.

Alguns jogos ficam melhor sem isso. Um jogo de luta 1v1 usa rollback, que mantém bloqueios e aparadas exatos quadro a quadro. Quando carros rápidos colidem, voltar um deles mudaria a batida para todo mundo. E um projétil lento pode começar um pouco adiantado no tempo ("lag compensation para frente"), o que dá uma sensação melhor do que voltar os alvos quando ele acerta.
