## Envie o mundo inteiro, ou só as entradas

Suponha que você esteja fazendo um jogo de estratégia com 2.000 unidades. Posição, velocidade, vida e direção ocupam 48 bytes por unidade. Enviado 30 vezes por segundo, isso dá `2.000 × 48 B × 30 = 2,88 MB/s`, ou 23 Mbps, para cada cliente. Muitas conexões domésticas não aguentam isso.

Com ==deterministic lockstep==, cada máquina roda exatamente a mesma simulação, e só as entradas dos jogadores viajam. São cerca de 16 a 32 bytes por tick, ou 0,5 a 1 KB/s por jogador.

A forma mais simples espera a entrada do outro jogador antes de rodar um tick. Tente isso em um jogo de luta a 60 fps com um ping de 100 ms, ou seja, 50 ms ou 3 quadros em cada sentido:

1. Cada aperto espera de 3 a 5 quadros (50 a 83 ms) até a entrada do outro jogador para o mesmo tick chegar. Os controles ficam pesados.
2. Um pacote atrasado para a imagem de todos os jogadores.
3. Um único bit diferente basta para partir a partida. Imagine que um teste de colisão no quadro 420 arredonde de forma diferente em `0,0000001`. O golpe erra na máquina A e acerta na máquina B, e 5 segundos depois os dois jogadores estão em partidas diferentes. Isso se chama ==desync==.

O rollback, que a próxima seção explica, resolve os dois primeiros problemas. Contra o terceiro, a simulação precisa produzir exatamente os mesmos bits em todas as máquinas. Para perceber quando isso não acontece, as máquinas ficam comparando checksums dos seus estados.

---

## Atraso de entrada e rollback

O ==rollback==, criado por Tony Cannon com o GGPO, adivinha o que o outro jogador apertou e segue em frente. Ele só espera depois de ter chutado um certo número de quadros, o que se chama janela. O chute usual é a última entrada que chegou. Ele acerta na maior parte das vezes, porque os jogadores mantêm uma direção ou um botão por muitos quadros. Os seus próprios controles respondem em 0 a 2 quadros.

Às vezes a entrada real chega `k` quadros atrasada e o chute estava errado:

```text
Tick:       100      101      102      103      104 (agora)
Local:      [A]─────►[A]─────►[B]─────►[B]─────►[B]
Remoto:     [R]  (previsto:   [R]      [R]      [R])
                  ▲
                  └── Pacote chega no tick 104: o remoto na verdade apertou [X] no tick 101!

Rollback dentro do quadro 104 (antes de desenhar):
  1. Restaura o snapshot do Tick 101
  2. Resimula os ticks 101 -> 102 -> 103 -> 104 usando o [X] real + local [A, B, B, B]
  3. Desenha o Tick 104 corrigido
```

Isso impõe um limite rígido ao tempo de um tick:

- A 60 Hz um quadro dura 16,67 ms. Uma janela de `k = 7` quadros cobre cerca de 117 ms em um sentido, ou 230 ms de ida e volta. Um quadro pode então ter que restaurar um estado, rodar 8 ticks e desenhar.
- Por isso um tick precisa ficar abaixo de 0,5 a 1,0 ms na máquina mais lenta que você suporta. Salvar e restaurar o estado deve ser uma simples cópia de memória. Um estado de 64 KB copia em 3,3 microssegundos a 20 GB/s.
- A maioria dos jogos lançados mistura as duas coisas. Eles atrasam a entrada do próprio jogador em 1 a 3 quadros (17 a 50 ms), o que esconde pequenos atrasos, e deixam de 5 a 7 quadros a mais para o rollback.

---

## Onde duas máquinas calculam resultados diferentes

Os processadores Intel, AMD e ARM da Apple nem sempre arredondam do mesmo jeito, e o mesmo vale para os compiladores MSVC, Clang e GCC. Estes são os lugares típicos onde dá errado:

| Causa | Por que os resultados diferem | O que fazer |
| --- | --- | --- |
| Multiplicação e soma juntas (`a * b + c`, chamada FMA) | Processadores com FMA3 ou NEON arredondam uma vez. O SSE2 arredonda duas vezes, `(a * b) + c`. Os resultados podem diferir em 1 ULP, o menor passo entre dois floats | Compile a simulação com `-ffp-contract=off` (Clang, GCC) ou `/fp:strict` (MSVC), ou use números inteiros |
| `sin`, `cos`, `atan2`, `pow` e `exp` da biblioteca C | O padrão IEEE-754 fixa o arredondamento de `+ - * /` e `sqrt`, e deixa essas funções em aberto. glibc, MSVCRT e libSystem diferem em 1 a 4 ULPs | Use suas próprias funções, feitas com polinômios, CORDIC ou tabelas, e nunca chame `<cmath>` para elas dentro da simulação |
| Configurações do processador | Código antigo de 32 bits x87 guarda resultados em registradores de 80 bits. Bibliotecas de áudio ou física às vezes ligam o flush-to-zero (FTZ, DAZ) no registrador `MXCSR`, que transforma números minúsculos em 0 | Compile para SSE2 ou 64 bits. Salve o `MXCSR` antes de cada tick, defina `FE_TONEAREST` sem FTZ, e restaure depois |
| Ordem de uma lista | `std::unordered_map`, um `std::set` de ponteiros ou uma tabela hash com semente aleatória soma as forças em ordem diferente, e `(a+b)+c != a+(b+c)` | Use arrays planos, indexados por um `uint32_t EntityId` que só cresce |
| Ponteiros e preenchimento no estado | Ponteiros mudam a cada execução, e os bytes não usados entre os campos de uma struct guardam sobras que mudam o checksum | Guarde índices. Zere as structs com `memset`, ou escreva os campos um a um |

Se um PC, um console e um celular precisam concordar, números de ponto fixo (`Q16.16` ou `Q32.32`) resolvem de uma vez os problemas de arredondamento, FMA e números minúsculos. São números inteiros, e as somas, subtrações, multiplicações e deslocamentos de `int64_t` dão os mesmos bits em todo processador.

---

## Um núcleo de rollback em C++

O código abaixo é C++17 completo. Ele contém:

1. Números `Q16.16` com `mul`, `div` e uma raiz quadrada inteira. Vão de -32.768 a `32.767,9999`, em passos de `1/65.536 ≈ 0,000015`.
2. Um anel com os últimos 32 quadros, cada um com um `SimState` plano e as duas entradas. Ele não aloca memória enquanto o jogo roda.
3. Um checksum FNV-1a do estado, que lê campo a campo, para nunca tocar no preenchimento. Ele só é comparado em quadros que os dois lados conhecem com certeza. Um estado chutado pode diferir sem que exista desync.
4. O laço de rollback. Ele para e espera quando a janela está cheia, porque uma entrada que chega atrasada demais para ser usada causaria ela mesma um desync.

```cpp
#include <algorithm>
#include <cstdint>

// ---- 1. Bit-exact Q16.16 fixed-point math ----
struct Fx16 {
    int32_t raw = 0;

    static constexpr int SHIFT = 16;
    static constexpr Fx16 fromInt(int32_t v) { return { v << SHIFT }; }

    Fx16 operator+(Fx16 o) const { return { raw + o.raw }; }
    Fx16 operator-(Fx16 o) const { return { raw - o.raw }; }

    Fx16 operator*(Fx16 o) const {
        int64_t prod = static_cast<int64_t>(raw) * static_cast<int64_t>(o.raw);
        return { static_cast<int32_t>(prod >> SHIFT) };
    }

    Fx16 operator/(Fx16 o) const {
        int64_t num = static_cast<int64_t>(raw) << SHIFT;
        return { static_cast<int32_t>(num / o.raw) };
    }

    // Exact integer binary square root for non-negative Q16.16 values.
    static Fx16 sqrt(Fx16 v) {
        if (v.raw <= 0) return { 0 };
        uint64_t n = static_cast<uint64_t>(v.raw) << SHIFT;
        uint64_t res = 0;
        uint64_t bit = 1ULL << 62;
        while (bit > n) bit >>= 2;
        while (bit != 0) {
            if (n >= res + bit) {
                n -= res + bit;
                res = (res >> 1) + bit;
            } else {
                res >>= 1;
            }
            bit >>= 2;
        }
        return { static_cast<int32_t>(res) };
    }
};

// ---- 2. Flat, pointer-free deterministic simulation state ----
struct PlayerInput {
    int8_t  moveX = 0;   // -1, 0, +1
    uint8_t buttons = 0; // Bitmask (jump, attack, block, etc.)
};
inline bool operator!=(PlayerInput a, PlayerInput b) {
    return a.moveX != b.moveX || a.buttons != b.buttons;
}

struct Fighter {
    Fx16 x, y, vx, vy;
    int32_t hp;
};

struct SimState {
    uint32_t frame = 0;
    uint32_t prngState = 0x9E3779B9u; // Dedicated sim-only xorshift32 PRNG
    Fighter  p[2];
};

// Canonical FNV-1a 64-bit hash: feeds fields explicitly so compiler padding never leaks in.
inline void hashU32(uint64_t& h, uint32_t v) {
    for (int i = 0; i < 4; ++i) {
        h ^= (v >> (i * 8)) & 0xFFu;
        h *= 1099511628211ULL;
    }
}

uint64_t hashSimState(const SimState& s) {
    uint64_t h = 14695981039346656037ULL;
    hashU32(h, s.frame);
    hashU32(h, s.prngState);
    for (int i = 0; i < 2; ++i) {
        hashU32(h, static_cast<uint32_t>(s.p[i].x.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].y.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].vx.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].vy.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].hp));
    }
    return h;
}

void stepSimulation(SimState& s, const PlayerInput inputs[2]) {
    const Fx16 moveSpeed = Fx16::fromInt(5);
    const Fx16 gravity   = { -32768 }; // -0.5 units/tick^2
    for (int i = 0; i < 2; ++i) {
        s.p[i].vx = Fx16::fromInt(inputs[i].moveX) * moveSpeed;
        s.p[i].vy = s.p[i].vy + gravity;
        s.p[i].x  = s.p[i].x + s.p[i].vx;
        s.p[i].y  = s.p[i].y + s.p[i].vy;
        if (s.p[i].y.raw < 0) {
            s.p[i].y = { 0 };
            s.p[i].vy = { 0 };
        }
    }
    s.frame++;
}

// ---- 3. Snapshot ring buffer + rollback driver ----
class RollbackSession {
public:
    static constexpr uint32_t MAX_ROLLBACK = 8;
    static constexpr uint32_t RING_SIZE    = 32; // Power of 2, room for old and early frames
    static constexpr uint32_t RING_MASK    = RING_SIZE - 1;

    SimState state{};       // State at the start of state.frame
    uint32_t confirmed = 0; // Every remote input for frames < confirmed has arrived

    explicit RollbackSession(uint32_t localPlayer) : local(localPlayer), remote(1 - localPlayer) {}

    // One remote input. Packets repeat old inputs, so duplicates are normal.
    void onRemoteInput(uint32_t frame, PlayerInput in) {
        if (frame < confirmed || known(frame)) return;
        if (frame >= state.frame + RING_SIZE - MAX_ROLLBACK) return; // Absurdly early: the peer resends it
        Slot& s = slots[frame & RING_MASK];
        const bool wrongGuess = frame < state.frame && s.in[remote] != in;
        s.in[remote] = in;
        s.knownTag = frame + 1;
        while (known(confirmed)) lastRemote = slots[confirmed++ & RING_MASK].in[remote];
        if (wrongGuess) resimulateFrom(frame);
    }

    // Advance one tick. Returns false when the rollback window is full: draw the same
    // frame again and wait, because an input older than the window could not be applied.
    bool tickLocal(PlayerInput localIn) {
        if (state.frame >= confirmed + MAX_ROLLBACK) return false;
        slots[state.frame & RING_MASK].in[local] = localIn;
        simulateOne();
        return true;
    }

    // The newest frame whose start state can no longer change. Send its hash to the peer.
    uint32_t finalFrame() const { return std::min(confirmed, state.frame); }
    uint64_t finalHash() const { return hashAt(finalFrame()); }

    // Compare only frames that are final here too: a guessed state differs without any desync.
    enum class Check { Match, Desync, NotFinalYet, TooOld };
    Check compareHash(uint32_t frame, uint64_t remoteHash) const {
        if (frame > finalFrame()) return Check::NotFinalYet; // Keep it and ask again later
        if (frame + RING_SIZE <= state.frame) return Check::TooOld;
        return hashAt(frame) == remoteHash ? Check::Match : Check::Desync;
    }

private:
    struct Slot {
        SimState    before;       // State at the start of this frame
        PlayerInput in[2];        // Inputs used to simulate it
        uint32_t    knownTag = 0; // frame + 1 once the real remote input is in
    };
    Slot        slots[RING_SIZE]{};
    PlayerInput lastRemote{};     // Input of frame confirmed - 1, used as the guess
    uint32_t    local, remote;

    bool known(uint32_t frame) const { return slots[frame & RING_MASK].knownTag == frame + 1; }
    uint64_t hashAt(uint32_t frame) const {
        return hashSimState(frame == state.frame ? state : slots[frame & RING_MASK].before);
    }

    void simulateOne() {
        Slot& s = slots[state.frame & RING_MASK];
        s.before = state;                                       // Save before stepping
        if (!known(state.frame)) s.in[remote] = lastRemote;     // Guess: they keep holding it
        stepSimulation(state, s.in);
    }

    void resimulateFrom(uint32_t frame) {
        const uint32_t now = state.frame;
        state = slots[frame & RING_MASK].before;                // Flat POD restore
        while (state.frame < now) simulateOne();
    }
};
```
```plain
Dois jogadores rodam o jogo inteiro, e só os apertos de botão viajam pela rede. Isso só funciona se os dois computadores calcularem exatamente a mesma coisa. Por isso todos os números são inteiros.

1. Uma fração é guardada como um número inteiro que conta passos de 1/65.536. Todo processador chega ao mesmo resultado com eles.
2. Os botões do outro jogador chegam atrasados. Chute que ele continua segurando o que segurava por último, guarde o estado antes de cada quadro e siga em frente.
3. Se os botões reais chegarem e o chute estava errado, volte ao estado salvo daquele quadro e reproduza tudo o que aconteceu desde então.
4. Se o outro lado estiver mais de 8 quadros atrás, espere.
5. Os dois lados comparam um checksum de um quadro que não pode mais mudar. Se os dois forem diferentes, os jogos se separaram.
```

### Rode: dois peers em uma rede ruim

Cole isto abaixo do código acima e compile com C++17. Duas sessões jogam 3.000 passos uma contra a outra e perdem 5% dos pacotes. Com 5 quadros de latência nada trava, e todos os checksums comparados batem. Com 12 quadros, mais do que a janela, o jogo trava e ainda assim nunca tem desync. Uma entrada que foi simulada mas nunca enviada é reportada como desync.

```cpp
#include <cstdio>
#include <cstdlib>

// Self-check that still runs under -DNDEBUG (assert() would vanish).
static void check(bool ok, const char* what) {
    std::printf("%s: %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) std::exit(1);
}

// A player who changes direction every 7 frames, always the same way for the same frame.
static PlayerInput press(uint32_t player, uint32_t frame) {
    uint32_t h = (frame / 7 + 1) * 2654435761u ^ (player * 97u + 13u);
    h ^= h >> 13;
    return { int8_t(int(h % 3) - 1), 0 };
}

// Two peers, `latency` frames apart, 5% packet loss. From `cheatAt` on, one simulates an input it never sent.
static void play(uint32_t latency, uint32_t cheatAt, uint32_t& stalls, uint32_t& matches, uint32_t& desyncs) {
    RollbackSession peer[2] = { RollbackSession(0), RollbackSession(1) };
    static uint32_t sent[2][3000];                       // sent[p][t]: inputs p had made by step t
    uint32_t seed = 1;
    stalls = matches = desyncs = 0;
    for (uint32_t t = 0; t < 3000; ++t) {
        for (uint32_t p = 0; p < 2; ++p) {
            seed = seed * 1664525u + 1013904223u;
            const bool lost = (seed >> 24) < 13;
            if (t >= latency && !lost)                   // A packet repeats every unacknowledged input
                for (uint32_t f = peer[p].confirmed; f < sent[1 - p][t - latency]; ++f)
                    peer[p].onRemoteInput(f, press(1 - p, f));
            PlayerInput in = press(p, peer[p].state.frame);
            if (p == 1 && t == cheatAt) in.moveX = int8_t(in.moveX == 1 ? -1 : 1);
            if (!peer[p].tickLocal(in)) ++stalls;
            sent[p][t] = peer[p].state.frame;
        }
        const auto c = peer[0].compareHash(peer[1].finalFrame(), peer[1].finalHash());
        matches += c == RollbackSession::Check::Match;
        desyncs += c == RollbackSession::Check::Desync;
    }
}

int main() {
    uint32_t stalls, matches, desyncs;
    play(5, ~0u, stalls, matches, desyncs);
    check(stalls == 0 && desyncs == 0 && matches > 2000, "5 frames of latency: no stall, no desync");
    play(12, ~0u, stalls, matches, desyncs);
    check(stalls > 0 && desyncs == 0 && matches > 1000, "12 frames: the window fills, it stalls, still no desync");
    play(5, 1500, stalls, matches, desyncs);
    check(desyncs > 0, "an input that was never sent is reported as a desync");
}
```

---

## Tamanho do pacote e pacotes perdidos

Não envie as entradas por TCP. O TCP entrega tudo em ordem, então um pacote perdido segura todos os seguintes por 1 a 2 viagens de ida e volta (100 a 200 ms). Com 1% de perda, o jogo continua travando.

Envie um pacote UDP a cada tick, e coloque nele todas as entradas que o outro lado ainda não confirmou:

| Parte do pacote | Bytes | Por quê |
| --- | --- | --- |
| Cabeçalho (uma marca do seu jogo, número de sequência, quadro mais novo, quadro confirmado) | `12 B` | Identifica o pacote e confirma o que chegou |
| Cada entrada própria ainda não confirmada, tipicamente até `8` (`4 B` × 8) | `32 B` | Um pacote perdido não custa nada, porque o próximo leva as mesmas entradas de novo |
| Checksum do estado, a cada 4º ou 8º quadro | `8 B` | Encontra um desync cedo, por poucos bytes |
| Cabeçalhos IPv4 e UDP | `28 B` | Adicionados pela rede |
| Total por pacote | `80 B` | A 60 Hz: `80 B × 60 = 4,8 KB/s`, ou 38,4 kbps |

Mesmo com cada entrada enviada até 8 vezes e um checksum no pacote, isso fica abaixo de 5 KB/s. Enviar o estado de 2.000 unidades custa cerca de 600 vezes mais.

> [!TIP] Dois relógios nunca rodam na mesma velocidade
> Se a máquina A roda a 60,02 Hz e a B a 59,98 Hz, a A fica 4 quadros à frente depois de 100 segundos. Ela então precisa chutar mais entradas da B e faz rollback o tempo todo, enquanto a B já tem as entradas da A e nunca faz. Isso se chama rollback de um lado só. Envie também quantos quadros você está à frente. Enquanto um lado estiver mais de 1 a 2 quadros à frente, faça os quadros dele durarem 0,5 a 1,0 ms a mais.

---

## Erros comuns

- Sons e efeitos se repetem. Um soco toca o som de novo a cada vez que o seu quadro é simulado de novo. Dê a cada som e partícula um ID feito de `(frame, entityId, eventId)` e toque só uma vez, ou pare e recomece quando o rollback terminar.
- Efeitos usam os números aleatórios da simulação. Se o tremor da câmera ou as faíscas sorteiam do mesmo gerador que os acertos críticos, dois jogadores entram em desync assim que um olha para outro lado ou joga com gráficos mais baixos. Mantenha `SimState::prngState` só para as regras do jogo.
- O estado salvo deixa algo de fora. As posições voltam, mas um cooldown, um estado de animação ou a flag de repouso de um objeto físico não voltam. As duas máquinas então se separam só depois de um rollback, o que torna a causa difícil de achar. Mantenha a simulação inteira em um único bloco de memória.
- O rollback demora mais que o quadro. Se 8 ticks levam 18 ms e o quadro tem 16,67 ms, a máquina fica cada vez mais para trás, e o próximo rollback é ainda mais fundo. Limite `MAX_ROLLBACK` a 7 ou 8 quadros, e espere pelo outro lado quando isso não bastar.
