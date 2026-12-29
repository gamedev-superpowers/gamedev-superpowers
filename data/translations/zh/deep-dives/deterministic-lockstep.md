## 发送整个世界，还是只发送输入

假设你在做一款有 2,000 个单位的策略游戏。每个单位的位置、速度、血量和朝向共占 48 字节。以每秒 30 次的频率发送，每个客户端就需要 `2,000 × 48 B × 30 = 2.88 MB/s`，即 23 Mbps。许多家用网络都跟不上这个速度。

使用==确定性锁步（deterministic lockstep）==时，每台机器运行完全相同的模拟，只有玩家的输入在网络上传递。每个 tick 大约 16 到 32 字节，即每名玩家 0.5 到 1 KB/s。

最简单的形式是：在运行一个 tick 之前，先等待对方玩家的输入。试想一款 60 fps 的格斗游戏，往返延迟为 100 ms，即单程 50 ms，也就是 3 帧：

1. 每次按键都要等 3 到 5 帧（50 到 83 ms），直到对方同一个 tick 的输入到达。操作会感觉很沉重。
2. 一个迟到的数据包会让所有玩家的画面都停住。
3. 只要有一个比特不同，就足以让对局分裂。比如第 420 帧的一次碰撞检测，在两台机器上的舍入结果相差 `0.0000001`。这一枪在机器 A 上没打中，在机器 B 上却打中了，5 秒之后，两名玩家就进入了不同的对局。这叫做==失步（desync）==。

下一节讲的回滚（rollback）可以解决前两个问题。对于第三个问题，模拟必须在每台机器上产生完全相同的比特。为了发现它何时出错，各台机器会持续比较彼此状态的校验和。

---

## 输入延迟与回滚

==回滚（rollback）==由 Tony Cannon 的 GGPO 率先提出。它会猜测对方按了什么，然后继续运行。只有在猜测了一定数量的帧之后，它才会等待，这个数量称为它的窗口。通常的猜测是最后一次到达的输入。这种猜测大多数时候是对的，因为玩家常常会按住一个方向或一个按钮好几帧。你自己的操作会在 0 到 2 帧内得到响应。

有时，真实的输入会晚到 `k` 帧，而猜测是错的：

```text
Tick：      100      101      102      103      104（现在）
本地：      [A]─────►[A]─────►[B]─────►[B]─────►[B]
远端：      [R]  （预测：     [R]      [R]      [R]）
                  ▲
                  └── 数据包在 tick 104 到达：远端其实在 tick 101 按了 [X]！

在第 104 帧内回滚（渲染之前）：
  1. 恢复 Tick 101 保存的快照
  2. 用真实的 [X] 加上本地的 [A, B, B, B]，重新模拟 tick 101 -> 102 -> 103 -> 104
  3. 渲染修正后的 Tick 104
```

这给一个 tick 的耗时设定了硬性上限：

- 在 60 Hz 下，一帧持续 16.67 ms。窗口 `k = 7` 帧，单程约覆盖 117 ms，往返则是 230 ms。于是某一帧可能需要恢复一个状态、运行 8 个 tick，然后绘制。
- 因此，在你支持的最慢机器上，一个 tick 必须保持在 0.5 到 1.0 ms 以内。保存和恢复状态应当只是一次普通的内存复制。一个 64 KB 的状态，在 20 GB/s 下复制只需 3.3 微秒。
- 大多数已发布的游戏会把两种方法结合起来。它们把玩家自己的输入延迟 1 到 3 帧（17 到 50 ms），以掩盖小的延迟，然后再留出 5 到 7 帧用于回滚。

---

## 两台机器在哪里会算出不同的结果

Intel、AMD 和苹果的 ARM 处理器并不总是以相同的方式舍入，MSVC、Clang 和 GCC 这些编译器也是如此。以下是最常见的出错地方：

| 原因 | 结果为何不同 | 怎么做 |
| --- | --- | --- |
| 乘加融合（`a * b + c`，称为 FMA） | 支持 FMA3 或 NEON 的处理器只舍入一次；SSE2 则舍入两次，即 `(a * b) + c`。结果可能相差 1 ULP，也就是两个浮点数之间的最小间隔 | 编译模拟代码时使用 `-ffp-contract=off`（Clang、GCC）或 `/fp:strict`（MSVC），或者只使用整数 |
| C 库中的 `sin`、`cos`、`atan2`、`pow` 和 `exp` | IEEE-754 标准规定了 `+ - * /` 和 `sqrt` 的舍入方式，而这些函数的结果则未作规定。glibc、MSVCRT 和 libSystem 之间相差 1 到 4 ULP | 自己实现这些函数，用多项式、CORDIC 或查表来构建，模拟内部绝不要为此调用 `<cmath>` |
| 处理器设置 | 旧的 32 位 x87 代码会把结果保存在 80 位寄存器中。音频或物理库有时会在 `MXCSR` 寄存器中开启 flush-to-zero（FTZ、DAZ），把极小的数变成 0 | 为 SSE2 或 64 位编译。每个 tick 之前保存 `MXCSR`，设置 `FE_TONEAREST` 并关闭 FTZ，之后再恢复 |
| 列表的顺序 | `std::unordered_map`、指针组成的 `std::set`，或使用随机种子的哈希表，会以不同的顺序累加力，而 `(a+b)+c != a+(b+c)` | 使用平坦数组，以只会递增的 `uint32_t EntityId` 作为索引 |
| 状态中的指针和填充 | 指针在每次运行时都不同；结构体各字段之间未使用的字节中残留的数据，会改变校验和 | 存储索引。用 `memset` 清零结构体，或逐个字段写入 |

如果一台 PC、一台主机和一部手机必须得出一致的结果，那么定点数（`Q16.16` 或 `Q32.32`）可以一次性消除舍入、FMA 和极小数带来的问题。它们本质上是整数，而 `int64_t` 的加、减、乘和移位在每种处理器上都会给出相同的比特。

---

## C++ 中的回滚核心

下面的代码是完整的 C++17。它包含：

1. 带有 `mul`、`div` 以及整数 `sqrt` 的 `Q16.16` 数。它的范围从 -32,768 到 `32,767.9999`，步长为 `1/65,536 ≈ 0.000015`。
2. 一个环形缓冲区，保存最近 32 帧，每帧包含一个平坦的 `SimState` 以及双方的输入。游戏运行期间不分配任何内存。
3. 状态的 FNV-1a 校验和，逐字段读取，因此永远不会读到填充字节。它只比较双方都确定无误的帧。被猜测的状态可能不同，但这并不意味着失步。
4. 回滚循环。当窗口已满时，它会停下来等待，因为一个晚到而无法再使用的输入，本身就会导致失步。

```cpp
#include <algorithm>
#include <cstdint>

// ---- 1. 按位精确的 Q16.16 定点数运算 ----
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

    // 非负 Q16.16 值的精确整数二进制平方根。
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

// ---- 2. 平坦、无指针的确定性模拟状态 ----
struct PlayerInput {
    int8_t  moveX = 0;   // -1、0、+1
    uint8_t buttons = 0; // 位掩码（跳跃、攻击、格挡等）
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
    uint32_t prngState = 0x9E3779B9u; // 专用于模拟的 xorshift32 伪随机数生成器
    Fighter  p[2];
};

// 标准 FNV-1a 64 位哈希：显式逐个字段输入，因此编译器的填充永远不会混入。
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
    const Fx16 gravity   = { -32768 }; // -0.5 单位/tick^2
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

// ---- 3. 快照环形缓冲区 + 回滚驱动 ----
class RollbackSession {
public:
    static constexpr uint32_t MAX_ROLLBACK = 8;
    static constexpr uint32_t RING_SIZE    = 32; // 2 的幂，足以容纳旧帧和提前到达的帧
    static constexpr uint32_t RING_MASK    = RING_SIZE - 1;

    SimState state{};       // state.frame 开始时的状态
    uint32_t confirmed = 0; // 所有 frame < confirmed 的远端输入都已到达

    explicit RollbackSession(uint32_t localPlayer) : local(localPlayer), remote(1 - localPlayer) {}

    // 一条远端输入。数据包会重复发送旧的输入，因此出现重复是正常的。
    void onRemoteInput(uint32_t frame, PlayerInput in) {
        if (frame < confirmed || known(frame)) return;
        if (frame >= state.frame + RING_SIZE - MAX_ROLLBACK) return; // 过早到达：对方会重新发送
        Slot& s = slots[frame & RING_MASK];
        const bool wrongGuess = frame < state.frame && s.in[remote] != in;
        s.in[remote] = in;
        s.knownTag = frame + 1;
        while (known(confirmed)) lastRemote = slots[confirmed++ & RING_MASK].in[remote];
        if (wrongGuess) resimulateFrom(frame);
    }

    // 推进一个 tick。当回滚窗口已满时返回 false：需要重新绘制同一帧并等待，
    // 因为超出窗口的输入无法再被应用。
    bool tickLocal(PlayerInput localIn) {
        if (state.frame >= confirmed + MAX_ROLLBACK) return false;
        slots[state.frame & RING_MASK].in[local] = localIn;
        simulateOne();
        return true;
    }

    // 起始状态不会再改变的最新帧。把它的哈希发给对方。
    uint32_t finalFrame() const { return std::min(confirmed, state.frame); }
    uint64_t finalHash() const { return hashAt(finalFrame()); }

    // 只比较在这一端也已确定的帧：被猜测的状态即使不同，也不代表失步。
    enum class Check { Match, Desync, NotFinalYet, TooOld };
    Check compareHash(uint32_t frame, uint64_t remoteHash) const {
        if (frame > finalFrame()) return Check::NotFinalYet; // 先保留，稍后再询问
        if (frame + RING_SIZE <= state.frame) return Check::TooOld;
        return hashAt(frame) == remoteHash ? Check::Match : Check::Desync;
    }

private:
    struct Slot {
        SimState    before;       // 该帧开始时的状态
        PlayerInput in[2];        // 用于模拟该帧的输入
        uint32_t    knownTag = 0; // 真实的远端输入到达后，为 frame + 1
    };
    Slot        slots[RING_SIZE]{};
    PlayerInput lastRemote{};     // frame confirmed - 1 的输入，用作猜测值
    uint32_t    local, remote;

    bool known(uint32_t frame) const { return slots[frame & RING_MASK].knownTag == frame + 1; }
    uint64_t hashAt(uint32_t frame) const {
        return hashSimState(frame == state.frame ? state : slots[frame & RING_MASK].before);
    }

    void simulateOne() {
        Slot& s = slots[state.frame & RING_MASK];
        s.before = state;                                       // 推进之前先保存
        if (!known(state.frame)) s.in[remote] = lastRemote;     // 猜测：对方会继续按住
        stepSimulation(state, s.in);
    }

    void resimulateFrom(uint32_t frame) {
        const uint32_t now = state.frame;
        state = slots[frame & RING_MASK].before;                // 平坦的 POD 恢复
        while (state.frame < now) simulateOne();
    }
};
```
```plain
两名玩家各自运行整个游戏，网络上只传输他们的按键。只有当两台电脑算出的结果完全一致时，这才行得通。因此所有的数都是整数。

1. 小数以整数形式保存，这个整数计算的是 1/65,536 的步数。使用这种表示，每种处理器都得到相同的结果。
2. 另一名玩家的按键晚到了。先猜测他仍然按着上一次的按键，在每一帧之前保存状态，然后继续运行。
3. 如果真实的按键到达了，而且猜测是错的，就回到那一帧保存的状态，并把之后的一切重新运行一遍。
4. 如果对方落后超过 8 帧，就等待。
5. 双方比较一个已经不会再改变的那一帧的校验和。如果两者不同，说明两个游戏已经分道扬镳。
```

### 运行它：两个对等端在糟糕的网络上

把这段代码粘贴在上面的代码之后，用 C++17 编译。两个会话互相对战 3,000 步，并丢失 5% 的数据包。延迟为 5 帧时，没有任何停顿，所有比较过的校验和都一致。延迟为 12 帧时，超过了窗口，游戏会停顿，但仍然不会失步。被模拟过却从未发送出去的输入，会被报告为失步。

```cpp
#include <cstdio>
#include <cstdlib>

// 在 -DNDEBUG 下仍然运行的自检（assert() 会被去掉）。
static void check(bool ok, const char* what) {
    std::printf("%s: %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) std::exit(1);
}

// 每 7 帧改变一次方向的玩家；对于同一帧，方向总是相同的。
static PlayerInput press(uint32_t player, uint32_t frame) {
    uint32_t h = (frame / 7 + 1) * 2654435761u ^ (player * 97u + 13u);
    h ^= h >> 13;
    return { int8_t(int(h % 3) - 1), 0 };
}

// 两个对等端相隔 `latency` 帧，丢包率 5%。从 `cheatAt` 开始，其中一端会模拟一个它从未发送过的输入。
static void play(uint32_t latency, uint32_t cheatAt, uint32_t& stalls, uint32_t& matches, uint32_t& desyncs) {
    RollbackSession peer[2] = { RollbackSession(0), RollbackSession(1) };
    static uint32_t sent[2][3000];                       // sent[p][t]：到第 t 步为止，p 已经做出的输入数
    uint32_t seed = 1;
    stalls = matches = desyncs = 0;
    for (uint32_t t = 0; t < 3000; ++t) {
        for (uint32_t p = 0; p < 2; ++p) {
            seed = seed * 1664525u + 1013904223u;
            const bool lost = (seed >> 24) < 13;
            if (t >= latency && !lost)                   // 数据包会重复所有未被确认的输入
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

## 数据包大小与丢失的数据包

不要通过 TCP 发送输入。TCP 会按顺序投递所有数据，因此一个丢失的数据包会把之后所有的数据包扣留 1 到 2 个往返（100 到 200 ms）。丢包率为 1% 时，游戏会不断卡住。

每个 tick 发送一个 UDP 数据包，并把对方尚未确认的所有输入都放进去：

| 数据包的部分 | 字节 | 原因 |
| --- | --- | --- |
| 包头（游戏的标识、序号、最新帧、已确认帧） | `12 B` | 标明数据包，并确认已收到的内容 |
| 每个尚未确认的自身输入，通常最多 `8` 个（`4 B` × 8） | `32 B` | 丢失一个数据包不会造成损失，因为下一个数据包会再次携带相同的输入 |
| 状态的校验和，每 4 或 8 帧一次 | `8 B` | 用很少的字节尽早发现失步 |
| IPv4 和 UDP 包头 | `28 B` | 由网络层添加 |
| 每个数据包的总计 | `80 B` | 在 60 Hz 下：`80 B × 60 = 4.8 KB/s`，即 38.4 kbps |

即使每个输入最多发送 8 次，并且数据包中带有校验和，总量仍然低于 5 KB/s。发送 2,000 个单位的状态则需要大约 600 倍的流量。

> [!TIP] 两个时钟永远不会以相同的速度运行
> 如果机器 A 以 60.02 Hz 运行，机器 B 以 59.98 Hz 运行，那么 100 秒之后，A 就领先 4 帧。它必须猜测更多的 B 的输入，并且不停地回滚；而 B 已经拿到了 A 的输入，从不需要回滚。这称为单边回滚。要同时发送自己领先了多少帧。当某一端领先超过 1 到 2 帧时，让它的帧长度增加 0.5 到 1.0 ms。

---

## 常见错误

- 声音和特效重复播放。每次某一帧被重新模拟时，拳击的声音都会再次播放。应为每个声音和粒子分配一个由 `(frame, entityId, eventId)` 组成的 ID，只播放一次；或者在回滚结束后停止再重新开始。
- 特效使用了模拟的随机数。如果镜头抖动或火花使用的生成器与暴击相同，那么只要一名玩家转头看向别处，或者使用了较低的画质设置，两名玩家就会失步。应把 `SimState::prngState` 只用于游戏规则。
- 保存的状态漏掉了某些内容。位置会回到之前的值，但冷却时间、动画状态或物理对象的休眠标志却不会。两台机器只会在回滚之后才逐渐分离，原因很难找到。应把整个模拟放在同一块内存中。
- 回滚的耗时超过了一帧。如果 8 个 tick 耗时 18 ms，而一帧只有 16.67 ms，机器就会越落越远，下一次回滚会更深。应把 `MAX_ROLLBACK` 限制在 7 或 8 帧，当这样还不够时，就等待对方。
