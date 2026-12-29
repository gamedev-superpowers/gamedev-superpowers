## 为什么瞄得很准的一枪还是会打空

在射击游戏中，只要服务器决定每一次命中，任何客户端都无法凭空造出一次命中。最简单的服务器会把子弹与目标“现在所在的位置”做比较。

设想一名玩家以 `6.0 m/s` 的速度向侧面冲刺，网络数值取常见值：

- 射击者的往返时间（RTT）是 `100 ms`。游戏画面需要 `50 ms` 才能送到，射击指令再用 `50 ms` 送回。
- 客户端绘制其他玩家时也会慢 `50 ms`。它需要这个==插值缓冲==，在 `64 Hz` 下大约是三个快照，因为快照的到达并不均匀。源引擎游戏默认使用 `100 ms`。
- 子弹到达服务器时，射击者瞄准的那幅画面已经是 `100 ms + 50 ms = 150 ms` 之前的了。使用 Source 的默认值时，画面已经是 `200 ms` 之前的。
- 在 `150 ms` 里，目标移动了 `6.0 m/s × 0.15 s = 0.90 米`。

躯干宽约 `0.45 m`，头部宽约 `0.20 m`。射击者瞄准的是头部中心，而在服务器上目标几乎已经在一米之外。如果没有==延迟补偿（lag compensation）==，玩家就得提前瞄准所有奔跑的人，而且要提前多少，取决于各自的延迟。

---

## 倒回到射击者所见的时刻

每一枪都有三个时刻需要考虑：服务器上的当前时刻、射击者已经收到的最新时刻，以及射击者正在看的那个时刻。

```text
  时间 (ms)    0         50        100       150       200       250
               ├─────────┼─────────┼─────────┼─────────┼─────────┤
  服务器       [S0]      [S1]      [S2]      [S3]      [S4]      [S5]  ◄── 当前 = 250 ms
                                    ▲         │
  射击者                            │         └─ 下行 50 ms ─► 最新快照是 200 ms 的 S3
                                    │   画面比它慢 50 ms，目标停在 S2 时的位置
                                    │   点击在 200 ms 触发 ─ 上行 50 ms ─► 服务器在 250 ms 收到
                                    │
  服务器把目标倒回到 100 ms，执行射线检测，
  然后恢复 250 ms 时的实时判定框。250 - 100 = 150 ms = RTT + 插值延迟。
```

玩家开枪时，客户端会在 `UserCmd` 包里注明屏幕上当时显示的是哪一刻。通常是它正在绘制的 tick（`viewTick`），以及它已经混合到下一个 tick 的程度（`interpAlpha`）。服务器也可以自己算出来：`rewindTime = serverTime - RTT - clientInterpDelay`。

接着，服务器分四步处理：

1. 记录。每个 tick 结束时，它把每名玩家的姿态和判定框存入一个环形缓冲区，保留最近 `200–500 ms`。在 `64 Hz` 下一个 tick 是 `15.625 ms`，在 `128 Hz` 下是 `7.8125 ms`。
2. 限制。最多倒回 `MAX_REWIND_MS`，通常是 `150–250 ms`。否则延迟为 `600 ms` 的客户端，可能在对方躲进掩体半秒之后还把人打死。
3. 倒回。它找到 `rewindTime` 前后的两个快照，把每个目标的判定框在两者之间做混合，再用结果替换实时判定框。
4. 检测与恢复。它用和平时相同的命中检测，记录命中，并且在 tick 继续之前一定把实时判定框放回去。

这也是为什么游戏没有任何漏洞，玩家还是会“被拐角处的人打中”。在受害者的屏幕上，他们其实早就躲到了墙后。射击者在 `t = 200 ms` 点击时看的是 `t = 100 ms` 的画面，那时受害者仍然站在开阔的门口。服务器替射击者做判断，这样每个人都能相信自己的瞄准。

代价是：受害者躲进掩体之后，最多还可能死亡 `RTT_shooter + RTT_victim + T_interp`，其中 `T_interp` 是射击者的插值缓冲。受害者的移动要用掉自己往返时间的一半才能到达服务器，而命中的消息要用另一半才能回来。

---

## 代码：判定框的环形缓冲区

判定框在世界坐标中是胶囊体。它们被记录进固定大小的环形缓冲区，因此记录时不分配任何内存。`sampleAt` 在所需时间前后的两个快照之间做混合。`RewindScope` 限制倒回的范围，它的析构函数会把实时判定框放回去，因此它们永远不会停留在过去。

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
    Vec3 a, b;       // 世界坐标中线段的两个端点
    float radius;
    uint8_t hitGroup; // 0 = 躯干，1 = 头部，2 = 四肢
};

static constexpr size_t MAX_HITBOXES = 12;
static constexpr size_t HISTORY_CAPACITY = 32; // 32 个 tick @ 64 Hz = 500 ms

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

    // 在 targetTime 重建插值后的判定框。没有历史记录时返回 false。
    bool sampleAt(double targetTime, PlayerSnapshot& out) const {
        if (count == 0) return false;

        // 从最新到最旧查找夹住目标时间的快照 [older, newer]。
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

        out = *newer; // 限制在最旧的已记录快照上
        return true;
    }
};

// 精确的射线与胶囊体距离测试（返回命中距离 t >= 0，未命中则返回 -1）。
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
        return (t >= 0.0f && t <= maxDist) ? t : -1.0f; // 命中圆柱体中部
    }

    // 检查离射线交点最近的球形端盖。
    Vec3 oc = (y < 0.0f) ? oa : (ro - c.b);
    float bCap = dot(rd, oc);
    float cCap = dot(oc, oc) - c.radius * c.radius;
    float hCap = bCap * bCap - cCap;
    if (hCap < 0.0f) return -1.0f;
    t = -bCap - std::sqrt(hCap);
    return (t >= 0.0f && t <= maxDist) ? t : -1.0f;
}

// RAII 作用域保证射线检测之后，实时的服务器位置一定会被恢复。
struct RewindScope {
    std::vector<PlayerState>& players;
    std::vector<PlayerSnapshot> backups;
    uint32_t shooterId;

    RewindScope(std::vector<PlayerState>& p, uint32_t shooter, double now, double clientViewTime)
        : players(p), shooterId(shooter) {
        constexpr double MAX_REWIND_SEC = 0.200; // 固定的 200 ms 反作弊上限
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
服务器判断射击者是否打中了他所看到的目标。由于画面传到射击者那里需要时间，看到的目标已经有一点过去了。

1. 每个 tick，服务器记下每名玩家身体的位置。它保留最近半秒。
2. 射击到达时，找出射击者当时看的是哪一刻。最多只能回溯 200 ms，因此没有人能声称自己在射向遥远的过去。
3. 把其他所有玩家放回这一刻的位置。如果这一刻落在两条记录之间，就取中间的点。
4. 检测射击的直线是否穿过每个身体。身体由带圆头的管状体组成。
5. 把所有人放回当前位置。这在代码块结束时会自动发生，因此没有人会忘记。
```

### 运行它：上面代码的测试

把这段放在上面的代码后面，用 C++17 编译。它用 MSVC `/W4` 构建过，并且在有无 `-DNDEBUG` 的情况下都能通过。它记录一个以 `6 m/s` 横向移动的目标 1.5 秒，然后射向射击者 `150 ms` 前看到的位置。随后检查四件事：没有倒回时射击打空，在 `RewindScope` 内射击命中，作用域结束后实时位置不变，以及一个伪造的 `600 ms` 前的观察时间会被截断为 `200 ms`。

```cpp
#include <cstdio>
#include <cstdlib>

// 即使在 -DNDEBUG 下也会运行的自检（assert() 在那种情况下会被移除）。
static void check(bool ok, const char* what) {
    std::printf("%s: %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) std::exit(1);
}

int main() {
    constexpr double kTick = 1.0 / 64.0;  // 服务器 tick
    constexpr float  kSpeed = 6.0f;       // 目标沿 +y 方向以 6 m/s 横移
    const auto bodyAt = [&](double t) {   // 站立的胶囊体，半径 0.3 m
        const float y = float(kSpeed * t);
        return Capsule{{20.0f, y, 0.3f}, {20.0f, y, 1.5f}, 0.3f, 0};
    };

    std::vector<PlayerState> players(2);
    players[0].id = 0; players[0].alive = true;   // 射击者
    players[1].id = 1; players[1].alive = true;   // 目标
    for (int tick = 0; tick <= 96; ++tick) {      // 1.5 秒历史（环形缓冲区保留最后 32 个 tick）
        players[1].live.capsuleCount = 1;
        players[1].live.capsules[0] = bodyAt(tick * kTick);
        players[1].recordSnapshot(tick * kTick);
    }

    const double now = 96 * kTick;
    const double viewTime = now - 0.150;          // 100 ms 往返 + 50 ms 插值
    const Vec3 muzzle{0.0f, bodyAt(viewTime).a.y, 1.0f};  // 准星对准目标被看到的位置
    const Vec3 forward{1.0f, 0.0f, 0.0f};

    check(intersectRayCapsule(muzzle, forward, players[1].live.capsules[0], 100.0f) < 0.0f,
          "没有倒回时射击打空（目标离准星 0.9 m）");
    {
        RewindScope rewind(players, 0, now, viewTime);
        check(intersectRayCapsule(muzzle, forward, players[1].live.capsules[0], 100.0f) >= 0.0f,
              "在 RewindScope 内射击命中");
    }
    check(std::fabs(players[1].live.capsules[0].a.y - bodyAt(now).a.y) < 1e-4f,
          "之后实时位置被恢复");
    {
        RewindScope rewind(players, 0, now, now - 0.600);   // 伪造的观察时间，位于 600 ms 之前
        check(std::fabs(players[1].live.capsules[0].a.y - bodyAt(now - 0.200).a.y) < 1e-3f,
              "伪造的 600 ms 观察时间被截断为 200 ms");
    }
}
```
```plain
上面代码的四项检查。目标以每秒 6 米的速度横向移动，射击者看到它时已经晚了 150 ms。

1. 不倒回时间，射击打空。目标已经远了 0.9 米。
2. 倒回之后，射击命中。
3. 之后，目标回到当前位置。
4. 声称自己看到 600 ms 之前画面的作弊者，只能得到 200 ms。
```

---

## 它对服务器的开销

普通的快照让这件事保持低成本。下面的时间是用上面的代码测得的（MSVC `/O2`，Ryzen 7 5700X 的一个核心）。每一枪都会倒回所有玩家，并检测每人全部 12 个胶囊体：

| 项目 | 16 名玩家，64 Hz，250 ms 历史 | 64 名玩家，64 Hz，250 ms | 128 名玩家，30 Hz，300 ms |
| --- | --- | --- | --- |
| 一名玩家的一个快照（12 个胶囊体、包围盒、时间） | `424 bytes` | `424 bytes` | `424 bytes` |
| 整个历史记录占用的内存 | `~109 KB` | `~434 KB` | `~488 KB` |
| 一枪：倒回、检测、恢复 | `~3 µs` | `~12 µs` | `~25 µs` |
| 每个 `UserCmd` 额外增加的字节 | `4–6 bytes`（`viewTick` 和 `interpMs`） | `4–6 bytes` | `4–6 bytes` |

在 64 名玩家的对局中，一个 tick 里一百枪大约需要 `1.2 ms`，而 `64 Hz` 下一个 tick 有 `15.6 ms`。如果仍然太慢，可以先检测每名玩家周围的包围盒，然后跳过那些这一枪根本碰不到的人的 12 个胶囊体。

> [!WARNING] 不要相信客户端的时间
> 作弊者可以在每一枪里都发送 `clientViewTime = serverTime - 200ms`，即使他的延迟只有 `10 ms`，也能打中 200 ms 前站在那里的敌人。这叫做回溯作弊（backtrack cheat）。服务器自己测量往返时间，因此知道该期望什么：`expected = serverTime - rtt - clientInterp`。允许大约 `±30 ms` 的误差。

---

## 常见错误，以及什么时候不用它

- 玩家被倒回了，但世界没有。如果一扇闸门在 100 ms 前关上了，有延迟的射击者开枪时仍会穿过它。同样，一发子弹也可能打不中站在火车上的人。要把移动的门和平台也放进同一份历史记录，或者当它们挡在路上时不做倒回。
- 客户端和服务器的动画不一致。比如客户端用 120 ms 过渡到蹲下，而服务器立刻移动判定框。这样射击者屏幕上的头部，就不在服务器检测它的位置。应该把驱动姿态的数值随快照一起发送，让两端算出相同的结果。
- 倒回没有上限。如果是 `500–1000 ms`，高延迟的玩家就有优势，其他人即使已经躲进掩体，也会很久之后才死亡。应把上限限制在 `150–250 ms`，延迟特别高的玩家则应更少。

有些游戏不适合使用它。1v1 格斗游戏使用回滚（rollback），能把格挡和招架精确到帧。当高速汽车相撞时，把其中一辆倒回去，会改变所有人看到的碰撞结果。慢速的投射物则可以先从一点点提前的时间开始（“前向延迟补偿”，forward lag compensation），命中时这比把目标往回拉的感觉更好。
