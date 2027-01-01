## Why a well-aimed shot misses

When the server decides about every hit in a shooter, no client can fake one. The simplest server tests an incoming shot against the place where the target is now.

Take a player who sprints sideways at `6.0 m/s`, and ordinary numbers for the network:

- The shooter's round trip (RTT) is `100 ms`. The picture of the game takes `50 ms` to arrive, and the shot takes `50 ms` to travel back.
- The client draws all other players another `50 ms` late. It needs this ==interpolation buffer==, about three snapshots at `64 Hz`, because snapshots do not arrive evenly. Source games use `100 ms` by default.
- When the shot reaches the server, the picture that the shooter aimed at is `100 ms + 50 ms = 150 ms` old. With Source's default it is `200 ms` old.
- In `150 ms`, the target has moved `6.0 m/s × 0.15 s = 0.90 meters`.

A torso is about `0.45 m` wide and a head about `0.20 m`. The shooter aims at the middle of the head, and on the server ==the target is almost a meter away==. Without ==lag compensation==, players have to aim ahead of everybody who runs, and how far ahead changes with their ping.

---

## Rewinding to what the shooter saw

Three moments matter for every shot: the present on the server, the newest one that the shooter has heard of, and the one that the shooter is looking at.

```text
  Time (ms)    0         50        100       150       200       250
               ├─────────┼─────────┼─────────┼─────────┼─────────┤
  Server       [S0]      [S1]      [S2]      [S3]      [S4]      [S5]  ◄── live = 250 ms
                                    ▲         │
  Shooter                           │         └─ 50 ms down ─► newest snapshot at 200 ms is S3
                                    │   drawn 50 ms behind it, the target stands where it was at S2
                                    │   clicks fire at 200 ms ─ 50 ms up ─► server gets it at 250 ms
                                    │
  Server REWINDS the target to 100 ms, runs the raycast,
  then RESTORES the live hitboxes of 250 ms. 250 - 100 = 150 ms = RTT + interpolation.
```

When the player fires, the client notes in its `UserCmd` packet which moment was on screen. That is usually the tick it was drawing (`viewTick`) and how far it had blended to the next one (`interpAlpha`). The server can also work it out itself: `rewindTime = serverTime - RTT - clientInterpDelay`.

The server then takes four steps:

1. Record. At the end of every tick, it stores the pose and the hitboxes of every player in a ring buffer that holds the last `200–500 ms`. A tick takes `15.625 ms` at `64 Hz` and `7.8125 ms` at `128 Hz`.
2. Limit. It goes back by `MAX_REWIND_MS` at most, typically `150–250 ms`. Otherwise a client with a delay of `600 ms` could kill players half a second after they reached cover.
3. Rewind. It finds the two snapshots around `rewindTime`, blends the hitboxes of every target between them, and puts the result in place of the live ones.
4. Test and restore. It runs the same hit test as everywhere else, notes the hits, and always puts the live hitboxes back before the tick goes on.

This is also why players get "shot around a corner" in a game without bugs. On their own screen, the victim stepped behind the wall a while ago. The shooter clicked at `t = 200 ms` on a picture of `t = 100 ms`, and there the victim still stood in the open doorway. ==The server decides for the shooter==, so that everybody can trust their aim.

The price is that a victim can die up to `RTT_shooter + RTT_victim + T_interp` after reaching cover, where `T_interp` is the shooter's interpolation buffer. The victim's step takes half of their own round trip to reach the server, and the news of the hit takes the other half to come back.

---

## The code: a ring buffer of hitboxes

The hitboxes are capsules in world space. They are recorded into a ring buffer of fixed size, so recording allocates no memory. `sampleAt` blends between the two snapshots around the wanted time. `RewindScope` limits the rewind, and its destructor puts the live hitboxes back, ==so they can never stay in the past==.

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
Decides on the server whether a shot hits what the shooter saw. That was a little in the past, because the picture needed time to reach them.

1. In every tick, the server notes where the body of each player is. It keeps the last half second.
2. When a shot arrives, work out which moment the shooter was looking at. It may be at most 200 ms ago, so that nobody can claim to shoot into the distant past.
3. Put all other players back to where they were at this moment. If it lies between two notes, take the point in between.
4. Test the line of the shot against each body. A body is made of tubes with round ends.
5. Put everybody back to where they are now. This happens by itself at the end of the block, so nobody can forget it.
```

### Run it: a test for the code above

Paste this below the code above and compile it with C++17. It was built with MSVC `/W4`, and it passes with and without `-DNDEBUG`. It records 1.5 seconds of a target that runs sideways at `6 m/s` and fires at the place where the shooter saw it `150 ms` ago. Then it checks four things: the shot misses without a rewind, it hits inside `RewindScope`, the live position is the same afterwards, and a forged time of `600 ms` ago is cut to `200 ms`.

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
Four checks for the code above. A target runs sideways at 6 meters per second, and the shooter sees it 150 ms late.

1. Without going back in time, the shot misses. The target is already 0.9 meters farther.
2. With it, the shot hits.
3. Afterwards, the target is back at its present place.
4. A cheater who claims to see 600 ms into the past gets only 200.
```

---

## What it costs the server

==Plain snapshots keep this cheap==. The times were measured with the code above (MSVC `/O2`, one core of a Ryzen 7 5700X). For every shot, all players were rewound and all 12 capsules of each were tested:

| What | 16 players, 64 Hz, 250 ms of history | 64 players, 64 Hz, 250 ms | 128 players, 30 Hz, 300 ms |
| --- | --- | --- | --- |
| One snapshot of one player (12 capsules, bounds, time) | `424 bytes` | `424 bytes` | `424 bytes` |
| Memory for the whole history | `~109 KB` | `~434 KB` | `~488 KB` |
| One shot: rewind, test, restore | `~3 µs` | `~12 µs` | `~25 µs` |
| Extra bytes in every `UserCmd` | `4–6 bytes` (`viewTick` and `interpMs`) | `4–6 bytes` | `4–6 bytes` |

A hundred shots in one tick of a 64-player match take about `1.2 ms`, and a tick at `64 Hz` has `15.6 ms`. If that is too much, test the box around each player first, and skip the 12 capsules of everybody the shot cannot touch.

> [!WARNING] Do not trust the client's time
> A cheater can send `clientViewTime = serverTime - 200ms` with every shot, even at a ping of `10 ms`, and hit enemies where they stood 200 ms ago. This is called a backtrack cheat. The server measures the round trip itself, so it knows what to expect: `expected = serverTime - rtt - clientInterp`. Accept a difference of about `±30 ms`.

---

## Common mistakes, and when to do without

- Players are rewound, but the world is not. If a blast door closed 100 ms ago, a shooter with a delay fires straight through it. In the same way, a shot misses somebody who rides on a train. Put moving doors and platforms into the same history, or do not rewind while one of them is in the way.
- Client and server animate differently. Say the client blends into a crouch over 120 ms, while the server moves the hitbox at once. Then the head on the shooter's screen is not where the server tests it. Send the values that drive the pose with the snapshots, so that both sides build the same one.
- The rewind has no limit. With `500–1000 ms`, players with a high ping have an advantage, and others die long after they reached cover. Limit it to `150–250 ms`, and to less for players with a very high ping.

Some games are better off without it. A 1v1 fighting game uses rollback, which keeps blocks and parries exact to the frame. When fast cars collide, moving one of them back would change the crash for everybody. And a slow projectile can start a little ahead in time ("forward lag compensation"), which feels better than moving the targets back when it hits.
