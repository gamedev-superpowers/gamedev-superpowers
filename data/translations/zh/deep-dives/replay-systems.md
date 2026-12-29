## 回放里看不见的那一枪

每秒 60 tick 跑 10 秒，一共是 600 个 tick。如果在 30 Hz 的屏幕上每画一帧才存一条指令，你只能得到 300 条指令。第 69 帧画面底下对应的两个 tick 里，到底是哪一个开了枪？

==输入回放（input replay）== 记录的是模拟层真正消耗掉的输入。如果那一枪是在第 137 个 tick 开的，这条指令就该放在从 0 开始编号的数组下标 136 处。输入可以来自玩家、网络数据包或测试机器人。回放时照样读取这个槽位，哪怕显示端跳了一帧画面。

你可以在演示里试试：把步长波动设为 0，反弹种子保持不变，两段回放会完全一致。只改一下种子，球第一次落地反弹时，落点与录制时相同，但弹起后的水平速度不一样了。在轨迹彻底分叉之前，你就能抓到这个偏差。

## 根据需求决定要记录什么

竞速游戏的幽灵车只需要一条看起来像样的轨迹；而排查“为什么这一枪没打中”的测试员，需要知道枪的状态、冷却时间以及开枪前的每一次判定。两者的存储预算完全不同。

| 录制 10 秒 | 数据布局 | 体积 |
| --- | --- | --- |
| 一名玩家的指令 | 600 ticks × 1 字节 | 600 字节 |
| 一辆 20 采样/秒的幽灵车 | 200 采样 × 3 坐标 × 4 字节 | 2,400 字节 |
| 100 个角色的位置轨迹 | 100 × 2,400 字节 | 240,000 字节 |

这些数字假设采样间隔固定，且不含文件头、旋转和压缩。==快照（snapshot）== 可以按需携带任意多的状态。对幽灵车来说，在采样之间做插值，并把瞬移标记为切镜即可。而要**恢复游玩**，你还得存下所有会影响下一 tick 的东西，包括计时器、待处理事件以及每条玩法随机流的当前状态。

## 录一段操作并破坏一条指令

用 Python 3 运行下面这段代码。玩家每按住右键一个 tick 就移动 1 单位，开枪消耗 1 发子弹。没有其他角色或随机数，所以位置和弹药就是整个世界。

20 字节的文件头保存一个 4 字节格式标签、两个 16 位数字（构建号和 tick 率）、一个 32 位指令数，以及两个有符号 32 位初始值。后面按 tick 顺序紧跟 600 字节指令。单独的诊断轨迹（trace）用来把回放和原始运行做对比。

```python
from struct import Struct

HEADER = Struct("<4sHHIii")
RIGHT, FIRE = 1, 2
BUILD, HZ = 7, 60

def step(state, command):
    x, ammo = state
    if command & RIGHT:
        x += 1
    if command & FIRE and ammo:
        ammo -= 1
    return x, ammo

def record(start, commands):
    header = HEADER.pack(b"RPL1", BUILD, HZ, len(commands), *start)
    trace = []
    state = start
    for command in commands:
        state = step(state, command)
        trace.append(state)
    return header + commands, trace

def compare(blob, trace, interval):
    tag, build, hz, count, x, ammo = HEADER.unpack_from(blob)
    if (tag, build, hz) != (b"RPL1", BUILD, HZ):
        raise ValueError("Incompatible replay")
    if len(blob) != HEADER.size + count or len(trace) != count:
        raise ValueError("Wrong number of ticks")
    state = x, ammo
    for tick, command in enumerate(blob[HEADER.size:], 1):
        state = step(state, command)
        if tick % interval and tick != count:
            continue
        for name, expected, actual in zip(("x", "ammo"), trace[tick - 1], state):
            if expected != actual:
                return tick, name, expected, actual
    return None

commands = bytearray([RIGHT] * 600)
commands[136] |= FIRE
blob, trace = record((40, 3), bytes(commands))
assert len(blob) == 620
assert compare(blob, trace, 1) is None

broken = bytearray(blob)
broken[HEADER.size + 136] &= ~FIRE
print(compare(broken, trace, 60))
print(compare(broken, trace, 1))
```
```plain
只把游戏录成按键序列，并找出回放出错的那一刻。

1. 录制文件开头写游戏版本和初始状态，后面每个 tick 存 1 字节按键。600 个 tick 只要 620 字节。
2. 回放时，从同样的初始状态出发，喂进同样的按键。同样的规则会导出同样的游戏过程。
3. 要检查它，就把当前状态和录下来的状态做对比。
4. 测试删掉了第 137 个 tick 的一次开枪。每 60 tick 查一次会在第 180 tick 才报出来，逐 tick 查就能报出准确位置。
```

第一行打印 `(180, 'ammo', 2, 3)`，第二行打印 `(137, 'ammo', 2, 3)`。两次运行结束时 x 都是 640——单看完美的位置轨迹，根本看不出漏掉了一枪。

## 你需要往回查多远？

第 120 tick 采样字段一致，第 180 tick 出现了差异，说明至少有一次变化发生在第 121 到 180 tick 之间。更早的差异也可能在两次采样之间出现又消失了。试试在两边模拟的第 150 tick 都加上一次弹药补满，每秒一次的对比就会把漏掉的那一枪完全放过去。

对长对局来说，平时按间隔做紧凑校验，只在可复现的故障附近保留详细轨迹，或者复现时再抓一份。单靠校验和没法告诉你弹药“本来该是多少”。两次回放甚至可能犯一模一样的错，所以原始运行记录才是最有价值的参照。

## 不从头开始也能跳转进度

每隔 120 个 tick 保存一个可恢复的 ==检查点（checkpoint）==，包括第 0 tick 的起点。要查看第 137 tick，加载第 120 tick **之后** 的状态，再依次执行第 121 到 137 条指令，只需要 17 步。如果从第 120 条指令开始，就会把第 120 条重复执行一遍。

按这个间距，任意跳转最多只需 119 步。如果每个检查点占 64 KiB，一段 10 秒的录像在 0、120、240、360、480、600 处存检查点，会多花 384 KiB。存储紧张时可以把间距翻倍，然后实测最坏情况下的跳转耗时。
