## Send the whole world, or only the inputs

Suppose you are building a strategy game with 2,000 units. Position, velocity, health and facing take 48 bytes for each unit. Sent 30 times a second, that is `2,000 × 48 B × 30 = 2.88 MB/s`, or 23 Mbps, for every client. Many home connections cannot keep up with that.

With ==deterministic lockstep==, every machine runs exactly the same simulation, and ==only the players' inputs travel==. That is about 16 to 32 bytes per tick, or 0.5 to 1 KB/s per player.

The simplest form waits for the other player's input before it runs a tick. Try that in a 60 fps fighting game with a round trip of 100 ms, which is 50 ms or 3 frames each way:

1. Every press waits 3 to 5 frames (50 to 83 ms) until the other player's input for the same tick is there. The controls feel heavy.
2. One late packet stops the picture for every player.
3. One different bit is enough to split the match. Say a collision test on frame 420 is rounded differently by `0.0000001`. The shot misses on machine A and hits on machine B, and 5 seconds later the two players are in different matches. This is called a ==desync==.

Rollback, which the next section explains, solves the first two. Against the third, the simulation has to give the same bits on every machine. To notice when it does not, the machines keep comparing checksums of their states.

---

## Input delay and rollback

==Rollback==, pioneered by Tony Cannon's GGPO, ==guesses what the other player pressed and goes on==. It only waits after it has guessed a certain number of frames, which is called its window. The usual guess is the last input that arrived. It is mostly right, because players hold a direction or a button for many frames. Your own controls answer within 0 to 2 frames.

Sometimes the real input arrives `k` frames late and the guess was wrong:

```text
Tick:       100      101      102      103      104 (now)
Local:      [A]─────►[A]─────►[B]─────►[B]─────►[B]
Remote:     [R]  (predicted:  [R]      [R]      [R])
                  ▲
                  └── Packet arrives at tick 104: Remote actually pressed [X] on tick 101!

Rollback inside frame 104 (before rendering):
  1. Restore saved snapshot of Tick 101
  2. Re-simulate ticks 101 -> 102 -> 103 -> 104 using true [X] + local [A, B, B, B]
  3. Render corrected Tick 104
```

This sets a hard limit on how long a tick may take:

- At 60 Hz a frame lasts 16.67 ms. A window of `k = 7` frames covers about 117 ms one way, or 230 ms there and back. One frame may then have to restore a state, run 8 ticks and draw.
- So one tick has to stay below 0.5 to 1.0 ms on the slowest machine you support. Saving and restoring the state should be one plain copy of memory. A state of 64 KB copies in 3.3 microseconds at 20 GB/s.
- Most released games mix the two. They delay the player's own input by 1 to 3 frames (17 to 50 ms), which hides small delays, and leave 5 to 7 more frames to rollback.

---

## Where two machines compute different results

Intel, AMD and Apple's ARM processors ==do not always round in the same way==, and neither do the compilers MSVC, Clang and GCC. These are the usual places where it goes wrong:

| Cause | Why the results differ | What to do |
| --- | --- | --- |
| Joined multiply and add (`a * b + c`, called FMA) | Processors with FMA3 or NEON round once. SSE2 rounds twice, `(a * b) + c`. The results can differ by 1 ULP, the smallest step between two floats | Compile the simulation with `-ffp-contract=off` (Clang, GCC) or `/fp:strict` (MSVC), or use whole numbers |
| `sin`, `cos`, `atan2`, `pow` and `exp` from the C library | The IEEE-754 standard fixes the rounding of `+ - * /` and `sqrt`, and leaves these open. glibc, MSVCRT and libSystem differ by 1 to 4 ULPs | Ship your own functions, built from polynomials, CORDIC or tables, and never call `<cmath>` for them inside the simulation |
| Processor settings | Old 32-bit x87 code keeps results in 80-bit registers. Audio or physics libraries sometimes switch on flush-to-zero (FTZ, DAZ) in the `MXCSR` register, which turns tiny numbers into 0 | Build for SSE2 or 64-bit. Save `MXCSR` before each tick, set `FE_TONEAREST` and no FTZ, and restore it afterwards |
| Order of a list | `std::unordered_map`, a `std::set` of pointers or a hash map with a random seed adds up forces in a different order, and `(a+b)+c != a+(b+c)` | Use flat arrays, indexed by a `uint32_t EntityId` that only counts up |
| Pointers and padding in the state | Pointers differ in every run, and the unused bytes between the fields of a struct hold leftovers that change the checksum | Store indices. Clear the structs with `memset`, or write their fields one by one |

If a PC, a console and a phone have to agree, fixed-point numbers (`Q16.16` or `Q32.32`) remove the problems with rounding, FMA and tiny numbers in one step. They are whole numbers, and `int64_t` addition, subtraction, multiplication and shifts give the same bits on every processor.

---

## A rollback core in C++

The code below is complete C++17. It contains:

1. `Q16.16` numbers with `mul`, `div` and a whole-number `sqrt`. They reach from -32,768 to `32,767.9999`, in steps of `1/65,536 ≈ 0.000015`.
2. A ring of the last 32 frames, each with a flat `SimState` and both inputs. It allocates no memory while the game runs.
3. An FNV-1a checksum of the state that reads field by field, so it never touches the padding. It is compared only for frames that both sides know for certain. ==A guessed state can differ without a desync==.
4. The rollback loop. It stops and waits when its window is full, because an input that arrives too late to be used would itself cause a desync.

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
Two players each run the whole game, and only their button presses go over the network. This works only if both computers calculate exactly the same. So all numbers are whole numbers.

1. A fraction is stored as a whole number that counts steps of 1/65,536. Every processor gets the same result with those.
2. The buttons of the other player arrive late. Guess that they still hold what they held last, save the state before each frame, and play on.
3. If the real buttons arrive and the guess was wrong, go back to the saved state of that frame, and play everything since then again.
4. If the other side is more than 8 frames behind, wait.
5. Both sides compare a checksum of a frame that can no longer change. If the two differ, the games have drifted apart.
```

### Run it: two peers on a bad network

Paste this below the code above and compile it with C++17. Two sessions play 3,000 steps against each other and lose 5% of their packets. With 5 frames of latency nothing stalls, and every checksum that is compared matches. With 12 frames, which is more than the window, the game stalls and still never desyncs. An input that was simulated but never sent is reported as a desync.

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

## Packet size and lost packets

Do not send the inputs over TCP. TCP delivers everything in order, so ==one lost packet holds back all the later ones== for 1 to 2 round trips (100 to 200 ms). At 1% loss, the game keeps freezing.

Send a UDP packet every tick, and put all the inputs into it that the other side has not confirmed yet:

| Part of the packet | Bytes | Why |
| --- | --- | --- |
| Header (a marker for your game, sequence number, newest frame, confirmed frame) | `12 B` | Names the packet and confirms what has arrived |
| Every own input that is not confirmed yet, typically up to `8` (`4 B` × 8) | `32 B` | A lost packet costs nothing, because the next one carries the same inputs again |
| Checksum of the state, every 4th or 8th frame | `8 B` | Finds a desync early, for few bytes |
| IPv4 and UDP headers | `28 B` | Added by the network |
| Total per packet | `80 B` | At 60 Hz: `80 B × 60 = 4.8 KB/s`, or 38.4 kbps |

Even with every input sent up to 8 times and a checksum in the packet, this stays under 5 KB/s. Sending the state of 2,000 units takes about 600 times as much.

> [!TIP] Two clocks never run at the same speed
> If machine A runs at 60.02 Hz and machine B at 59.98 Hz, A is 4 frames ahead after 100 seconds. It then has to guess more of B's inputs and rolls back all the time, while B already has A's inputs and never does. This is called one-sided rollback. Send along how many frames you are ahead. While one side leads by more than 1 to 2 frames, make its frames 0.5 to 1.0 ms longer.

---

## Common mistakes

- Sounds and effects repeat. A punch plays its sound again each time its frame is simulated again. Give every sound and particle an ID made of `(frame, entityId, eventId)` and play it only once, or stop it and start it again when the rollback is over.
- Effects use the random numbers of the simulation. If camera shake or sparks draw from the same generator as critical hits, two players desync as soon as one looks another way or plays with lower graphics settings. Keep `SimState::prngState` for the rules of the game only.
- The saved state misses something. Positions go back, but a cooldown, an animation state or the sleep flag of a physics object does not. The two machines then drift apart only after a rollback, which makes the cause hard to find. Keep the whole simulation in one block of memory.
- The rollback takes longer than the frame. If 8 ticks take 18 ms and the frame has 16.67 ms, the machine falls further behind, and the next rollback is even deeper. Limit `MAX_ROLLBACK` to 7 or 8 frames, and wait for the other side when that is not enough.
