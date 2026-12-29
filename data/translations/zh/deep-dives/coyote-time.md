## 为什么精确的落地检测让人觉得不对

最简单的跳跃检测只问两件事：跳跃键是否刚被按下，角色是否站在地面上？

```cpp
if (justPressedJump && isGrounded) {
    vy = JUMP_VELOCITY;
}
```

让别人玩一分钟，你就会听到：“跳跃键没反应。”

按键其实有反应，只是按得太晚了。原因在于人的反应方式：

- 健康的成年人对所看到的事物需要大约 213 ms 才能做出反应（[Woods 等，2015](https://doi.org/10.3389/fnhum.2015.00131)）。所以没有人能等到边缘出现之后再及时按下。玩家会提前把按键按下去。
- 在 60 fps 下，一帧只持续 16.67 ms。
- 一个朝悬崖跑去的玩家，想在边缘处起跳。如果按键晚了 2 到 5 帧（33 到 83 ms），脚已经离开了地面。
- 上面的检测忽略了这次按键，于是角色掉进了坑里。

有了==土狼时间（coyote time）==，游戏会在角色走出平台边缘之后的一小段时间内，仍然接受跳跃，通常是 80 到 120 ms。这个名字来自威利·E·郊狼（Wile E. Coyote），他在坠落之前，会先在半空中跑上一会儿。

---

## 在同一个控制器中实现土狼时间和输入缓冲

当按键稍微晚了一点、角色已经离开平台边缘时，土狼时间能起作用。==输入缓冲（input buffering）==则在按键稍微早了一点、脚还没有碰到地面时起作用。

两者都可以放进同一个小控制器里。它有两个倒计时的计时器，计时单位是秒，而不是帧：

```cpp
struct JumpController {
    static constexpr float COYOTE_TIME  = 0.11f; // 走下平台边缘后有 110 ms 的宽限
    static constexpr float BUFFER_TIME  = 0.10f; // 落地前记住按键 100 ms
    static constexpr float JUMP_SPEED   = 11.5f;
    static constexpr float CUT_MULT     = 0.50f; // 提前松开跳跃键，产生短跳

    float coyoteTimer = 0.0f;
    float bufferTimer = 0.0f;
    bool  wasJumping  = false;
    bool  cutReady    = false; // 本次跳跃仍可能被提前截短

    void step(float dt, bool grounded, bool jumpPressed, bool jumpHeld, float& vy) {
        // 1. 只有在着地、且不是起跳那一帧时，才刷新土狼计时器。
        if (grounded && !wasJumping) {
            coyoteTimer = COYOTE_TIME;
        } else {
            coyoteTimer = std::max(0.0f, coyoteTimer - dt);
        }

        // 2. 在新的按键边沿出现时，刷新跳跃缓冲。
        if (jumpPressed) {
            bufferTimer = BUFFER_TIME;
        } else {
            bufferTimer = std::max(0.0f, bufferTimer - dt);
        }

        // 3. 如果两个窗口都开着，就起跳，然后同时关闭两者。
        if (bufferTimer > 0.0f && coyoteTimer > 0.0f) {
            vy = JUMP_SPEED;
            coyoteTimer = 0.0f; // 土狼窗口内不能二段跳
            bufferTimer = 0.0f; // 同一次按键不能再次触发跳跃
            wasJumping  = true;
            cutReady    = true;
        }

        // 4. 当向上速度脱离地面后，解除起跳锁定
        if (!grounded || vy <= 0.0f) {
            wasJumping = false;
        }

        // 5. 可变跳跃高度：上升途中松开按键会削减向上速度，每次跳跃只生效一次
        if (cutReady && !jumpHeld && vy > 0.0f) {
            vy *= CUT_MULT;
            cutReady = false;
        }
    }
};
```
```plain
一种能宽容小的时机误差的跳跃方式，有两个倒计时。

1. 第一个计时器在你站在地面上时保持满值。你走下平台边缘之后，它会运行 110 ms。
2. 第二个计时器在你按下跳跃键时开始，运行 100 ms。
3. 如果两者都还没有耗尽，你就跳起来。两者都会被设为零，因此一次按键只产生一次跳跃。
4. 如果你在上升途中松开按键，速度会减半，跳跃就会变短。每次跳跃只发生一次。
```

---

## 典型数值

| 设置 | 典型范围 | 太短时 | 太长时 |
| --- | --- | --- | --- |
| 土狼窗口 | 80 到 120 ms（60 Hz 下 5 到 7 帧） | 跳跃失败，玩家会怪控制器不好用 | 角色在空中明显地又跳了一次 |
| 跳跃缓冲 | 80 到 120 ms（60 Hz 下 5 到 7 帧） | 连续快速跳跃时，部分跳跃失败 | 玩家已经改变主意，角色却还是跳了一下 |

Celeste 的土狼窗口约为 100 ms（60 Hz 下 6 帧）。它还会在头部刚好擦到的转角处把角色推过去（转角修正），并且在跳跃的最高点把重力减半。

> [!WARNING] 不要掩盖时有时无的落地检测
> 如果玩家站在斜坡上，或站在两块瓦片的接缝上时跳跃频繁失效，那么落地检测很可能在相邻步之间在 `true` 和 `false` 之间来回切换。应先修复这个问题，例如向下做一次短射线检测，并限制地面的最大坡度。土狼时间只会把这个 bug 掩盖起来，直到有人从一个陡峭的斜坡上走下去。

---

## 常见错误

- 跳跃之后没有停止计时器。如果角色起跳时没有把 `coyoteTimer` 设为 0，那么在 100 ms 之内的第二次点按，就会在空中产生第二次跳跃。
- 在跳跃的第一帧信任落地检测。它常常在角色还没有向上移动之前就已运行，所以 `grounded` 仍为 `true`，又把 `coyoteTimer` 填满了。应使用 `wasJumping` 之类的标志，或检查 `vy <= 0`。
- 按帧数计时。`coyoteFrames = 6` 在 60 Hz 下是 100 ms，在 144 Hz 下是 42 ms，在 30 Hz 下则是 200 ms。应改为减去 `dt`。
- 在空中的第一帧就切换到下落的姿势。这样，游戏明明允许的跳跃看起来就像是失误。应保持奔跑的姿势 2 到 3 帧，或者直到角色下落速度超过一个小的限值为止。
