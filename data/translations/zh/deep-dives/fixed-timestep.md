## 为什么一个大步长会改变跳跃

你的角色以 10 m/s 的速度起跳。重力每秒夺走 20 m/s 的向上速度。纸面上计算，跳跃会在半秒后达到 2.5 m 的最高点。你的游戏先更新速度，然后用新速度移动。这种选择叫做==半隐式欧拉法（semi-implicit Euler）==。

在 60 Hz 下，每次移动之前大约会损失 0.333 m/s。在 30 Hz 下，第一次移动之前损失的速度是它的两倍。一个 2.38 m 高的平台能接住其中一次跳跃，却挡不住另一次。

| 模拟频率 | 步长时长 | 采样到的最高位置 | 与 60 Hz 的差异 |
| --- | --- | --- | --- |
| 144 Hz | 6.94 ms | 2.465 m | +4.9 cm |
| 60 Hz | 16.67 ms | 2.417 m | 0 cm |
| 30 Hz | 33.33 ms | 2.333 m | −8.3 cm |
| 15 Hz | 66.67 ms | 2.178 m | −23.9 cm |

你可以用 `y(n) = 10nh − 10h²n(n + 1)` 来检验这张表，其中 h 是步长（秒），n 是已完成的步数。它对每次重力更新之后的速度求和。在 15 Hz 下，半秒恰好落在第 7 步和第 8 步之间。对整数步计算，你会发现最高采样点出现在第 7 步。

## 把剩余的时间留到下一次

给物理一个固定的步长，让显示独立运行。一帧 40 ms，累加器里的时间足够运行两个 60 Hz 的 tick。剩下的 6.67 ms 计入下一个 tick。在高刷新率的显示器上，某一帧可能一个 tick 也运行不了。

同样的规则也适用于按键。在一个不运行 tick 的帧中到达的按键，必须保留下来，直到某个 tick 消耗它为止。如果某一帧运行了三个 tick，那么一次按键只应该让角色跳起一次。

## 在三种显示器上运行同一次跳跃

运行这个 Python 3 示例。每个显示器提供一秒钟的帧时间。我们以整数纳秒乘以物理频率来计时，因此一个 tick 总是恰好等于十亿个单位。这样就避免了把 60 Hz 的 tick 舍入成 16 ms。

```python
SECOND = 1_000_000_000
HZ = 60
H = 1 / HZ

class Jump:
    def __init__(self):
        self.credit = self.ticks = self.dropped = 0
        self.y = self.previous = self.speed = self.peak = 0.0
        self.pending = False

    def frame(self, elapsed_ns, pressed=False):
        self.pending |= pressed
        self.credit += elapsed_ns * HZ
        steps = 0
        while self.credit >= SECOND and steps < 5:
            self.previous = self.y
            if self.pending:
                self.speed = 10.0
                self.pending = False
            self.speed -= 20 * H
            self.y += self.speed * H
            self.peak = max(self.peak, self.y)
            self.credit -= SECOND
            self.ticks += 1
            steps += 1

        # 本地的慢动作策略。保留小数部分，用于插值。
        skipped, self.credit = divmod(self.credit, SECOND)
        self.dropped += skipped
        alpha = self.credit / SECOND
        return self.previous + alpha * (self.y - self.previous)

for fps in (30, 60, 144):
    game = Jump()
    last = 0
    for frame in range(1, fps + 1):
        now = frame * SECOND // fps
        picture = game.frame(now - last, pressed=(frame == 1))
        last = now
    assert game.ticks == 60 and game.dropped == 0
    assert abs(game.peak - 145 / 60) < 1e-9
    print(fps, game.ticks, round(game.peak, 3))

hitch = Jump()
hitch.frame(110_000_000)
assert (hitch.ticks, hitch.dropped, hitch.credit) == (5, 1, 600_000_000)
```
```plain
同一次跳跃，分别以每秒 30、60 和 144 帧运行。每次都达到相同的高度，因为游戏按它自己的步长计时。

1. 每一帧都把流逝的时间记入一个账户。
2. 只要账户里有六十分之一秒，就用它来运行游戏的一步。时间以整数纳秒计算，因此不会因舍入而损失。
3. 经历一次很长的卡顿之后，最多只运行五步，其余的丢弃。否则，游戏每一帧都要补上更多的欠账。
4. 账户里剩下的时间不足一步。它表示在最后两个位置之间，玩家应该画到哪里。
5. 测试检查三种帧率都得到 60 步，并且高度相同。
```

三次运行都打印出 60 个 tick，最高点为 2.417 m。在 144 Hz 下，第一帧画面在第一个 tick 之前到达。在 60 Hz 下也是如此，只是相差不到一纳秒，因为 1/60 秒无法整除为整数纳秒。如果把清除 `pending` 的那一行移到循环之外，让它在每一帧结束时运行，那么 30 Hz 的测试仍然会通过，而 60 Hz 和 144 Hz 的测试就会丢失这次跳跃。

## 玩家在两个 tick 之间看到什么

在每秒 144 幅画面的情况下，60 个姿势必须覆盖整整一秒。直接显示最新的姿势，会让某些姿势停留两幅画面，另一些停留三幅。返回的 `picture` 则使用剩余的小数部分，混合最近的两个姿势。

当小数部分为 0.4 时，你看到的是从上一个 tick 到最新 tick 之间 40% 处的姿势。这比最新==已完成的== tick 落后 0.6 个 tick；如果没有丢弃任何时间，则比==已经流逝的时间==落后一整个 tick。绘制时使用混合后的姿势。如果把它输入下一次碰撞步骤，物理就会重新依赖显示的时序。

## 步数预算用完时

一个需要 18 ms 计算的 tick，跟不上 16.67 ms 的时钟。补算的工作会推迟下一幅画面，并产生更多的工作。这个反馈循环就是==死亡螺旋（spiral of death）==。

示例把每一帧限制为最多五步。一次 110 ms 的卡顿会提供 6.6 个 tick。示例运行五步，丢弃一整个 tick 的流逝时间，并把 0.6 结转到下一帧。这会让本地游戏变慢。在联机对战中，丢弃一个带编号的命令可能改变胜负。应保持命令序列完整，并使用游戏自己的追赶或重新同步策略。

## 还有什么会改变结果？

测试让每次运行在同一个 tick 发出同样的命令。单个待处理位会在一个 tick 之前把多次按键合并为一次。如果按键的数量或顺序很重要，就把带时间戳的事件排队。如果引擎已经掌管固定更新，就使用它的回调和它的计时规则。

两台机器仍然可能在同时发生的接触的顺序，或算术舍入上产生分歧。Box2D 的确定性测试会在不同的编译器和 CPU 架构上运行。如果你承诺回放兼容，就要在你支持的每个目标平台上，测试同一段录像。
