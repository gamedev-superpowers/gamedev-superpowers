## 为什么等待服务器的感觉不对

在竞技型多人游戏中，服务器必须决定什么是真的。否则，一个改过客户端的玩家就能瞬移，或者穿墙走。

最简单的循环是这样的：

1. 客户端看到 `D`（向右移动）被按下，把这个输入发给服务器。
2. 服务器模拟这次输入，并把新位置发回来。
3. 客户端在那个位置绘制角色。

往返服务器的路程，即==往返时间==（round-trip time，RTT），通常要 100 ms。在这种循环下，每次按键之后都有 6 帧什么都没发生。角色会感觉笨重，而且总是慢半拍。

---

## 先预测，服务器回复时再修正

==客户端预测（client-side prediction）==在玩家按下按键的那一刻就在客户端运行移动代码。它运行的正是服务器上执行的同一段代码。每个输入还会得到一个编号，每次加一，即它的 `tick`，这样双方都能指向同一个时刻：

```text
客户端时间线（RTT 100 ms，60 Hz tick）：
  tick 100：按下右键 -> 本地预测 -> 发送 Cmd(100)  [存入环形缓冲区]
  tick 101：持续按住右键 -> 本地预测 -> 发送 Cmd(101)
  ...
  tick 106：服务器回复：“执行 Cmd(100) 之后，权威状态是 S_100”
            1. 将 S_100 与我们保存的预测 P_100 比较。
            2. 误差在 epsilon 之内？什么都不做。
            3. 不一致（例如另一名玩家撞到了我们）？
               把状态回退到 S_100，然后在一帧内重放 Cmd(101..106)。
```

当某个 tick 的服务器结果到达时，客户端会把它和自己的预测做比较。如果两者不同，它就回到服务器的状态，再把之后的输入重新播放一遍。这一步叫做==校正（reconciliation）==。你自己的角色会立即做出反应，而最终的决定权仍在服务器手中。

---

## 代码：两个环形缓冲区

客户端保存最近 1,024 个输入，以及每个输入之后预测出的状态。两个列表都是环形缓冲区，写满后会从头开始覆盖。`simulateMove` 在两端是同一个函数。`onServerAck` 负责比较、回退并重放。修正会让画面跳动，所以这段距离被记入 `visualErrorOffset`，画面在几帧之内慢慢追上。

```cpp
struct InputCmd {
    uint32_t tick;
    float    moveX, moveY;
    bool     jump;
};

struct PlayerState {
    float x, y, vx, vy;
    bool  grounded;
};

// 客户端和服务器都编译这同一个函数。
PlayerState simulateMove(PlayerState s, const InputCmd& cmd, float dt) {
    s.vx = cmd.moveX * 6.0f;
    if (cmd.jump && s.grounded) { s.vy = 8.5f; s.grounded = false; }
    s.vy -= 22.0f * dt;
    s.x  += s.vx * dt;
    s.y  += s.vy * dt;
    if (s.y <= 0.0f) { s.y = 0.0f; s.vy = 0.0f; s.grounded = true; }
    return s;
}

static constexpr uint32_t BUF_SIZE = 1024; // 60 Hz 下约 17 秒
InputCmd    cmdRing[BUF_SIZE];
PlayerState stateRing[BUF_SIZE];
uint32_t    clientTick = 0;
PlayerState currentState{};
Vec2        visualErrorOffset{0, 0}; // 加到绘制位置上，每帧都会缩小

void onClientTick(const InputCmd& rawInput, float dt) {
    ++clientTick;
    InputCmd cmd = rawInput;
    cmd.tick = clientTick;

    // 1. 立即预测，并同时保存输入和预测状态
    currentState = simulateMove(currentState, cmd, dt);
    cmdRing[clientTick % BUF_SIZE]   = cmd;
    stateRing[clientTick % BUF_SIZE] = currentState;

    sendToServer(cmd);
}

void onServerAck(uint32_t ackTick, PlayerState authState, float dt) {
    if (ackTick > clientTick || clientTick - ackTick >= BUF_SIZE) return;

    const PlayerState& predicted = stateRing[ackTick % BUF_SIZE];
    float dx = authState.x - predicted.x;
    float dy = authState.y - predicted.y;
    if (dx * dx + dy * dy < 1e-4f) return; // 预测正确

    // 2. 预测有误：在覆盖模拟状态之前，先记录画面偏移
    PlayerState oldRendered = currentState;

    // 3. 回到服务器的状态，并重放它尚未确认的每一个输入
    PlayerState replayed = authState;
    stateRing[ackTick % BUF_SIZE] = replayed;
    for (uint32_t t = ackTick + 1; t <= clientTick; ++t) {
        replayed = simulateMove(replayed, cmdRing[t % BUF_SIZE], dt);
        stateRing[t % BUF_SIZE] = replayed;
    }
    currentState = replayed;

    // 4. 用混合的方式隐藏小幅修正
    float errX = oldRendered.x - currentState.x;
    float errY = oldRendered.y - currentState.y;
    if (errX * errX + errY * errY < 4.0f) { // 小于 2 米：平滑过渡
        visualErrorOffset.x += errX;
        visualErrorOffset.y += errY;
    } else {
        visualErrorOffset = {0, 0}; // 距离太远无法混合，直接跳过去
    }
}
```
```plain
立即移动你自己的角色，不等服务器；如果服务器不同意，就修正它。

1. 移动的规则是同一个函数。你的电脑和服务器运行的是同一个函数。
2. 你按下按键时，你的电脑立刻移动角色。它记下按键和结果，并把按键发给服务器。
3. 过一段时间，服务器回复你在那个时刻所在的位置。如果与记录一致，什么都不做。
4. 如果不一致，就回到服务器给出的位置，从那里把之后的所有按键重新播放一遍。
5. 不到 2 米的修正会被隐藏：画面滑到正确的位置。更大的修正则会直接跳过去。
```

---

## 预测为什么会出错

偶尔修正一下是正常的。如果每次更新都把角色拉回去，玩家称之为“橡皮筋效应”（rubber-banding）。这时请检查以下原因之一：

1. 移动代码或时间步长不一致。如果客户端用可变的 `dt` 移动，而服务器用 60 Hz 的固定步长，那么每次跳跃两边都会对不上。双方需要相同的移动公式和相同的固定 `dt`。
2. 服务器知道一些客户端没有预测到的事情，比如击退、移动平台、速度增益或体力限制。要在客户端以同样的方式模拟它们，或者随服务器的回复一起发过来。`authState` 除了 `x` 和 `y`，还必须包含速度、是否着地的标志、土狼时间计时器和冷却时间。
3. 某个输入丢失了。如果 `Cmd(102)` 始终没有到达，服务器就会漏掉一个 tick，最后停在另一个位置。UDP 不会重发丢失的包，所以要把最近 3 到 5 个输入放进每个包里。一个 `InputCmd` 大约 8 到 12 字节，发送四个大约只需 40 字节。

> [!TIP] 自己预测，别人插值
> 你可以预测本地玩家，因为你知道自己按下了哪些键。对其他玩家则不行。他们会被稍微往过去绘制，通常是 50 到 100 ms，这样总有两个已知位置可以在其间移动。这叫做快照插值（snapshot interpolation）。

## 常见错误

- 重放期间，特效被再次播放。重放 6 个 tick 会再次运行它们的代码，于是每次脚步声、跳跃音效和枪口火焰都会重复出现。应把声音和视觉特效放在 `if (!isReplaying)` 之后。
- 2 cm 的修正也会让镜头跳动。小修正很常见，比如在斜坡上，每次都跳一下很难看。把小误差加到 `visualErrorOffset` 上，并在每一帧用 `offset *= exp(-18 * dt)` 缩小它，这样大约每 40 ms 减半一次。
- 服务器的回复漏掉了部分移动状态。如果它只包含 `(x, y)`，而没有 `(vx, vy, grounded, dashTimer)`，重放就会以客户端旧的速度开始，最后偏得比修正前还远。
