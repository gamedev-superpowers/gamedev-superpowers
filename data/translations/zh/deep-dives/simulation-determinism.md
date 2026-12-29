## 两个有效的到达顺序，一枚硬币

在第 108 tick，两名跑者同时到达 3 号硬币。一个工作线程在一次运行中先报告 actor 12，在另一次运行中先报告 actor 7。两个工作线程都正确记录了碰撞。如果游戏一收到报告就把硬币发给对方，那么哪个工作线程更快，就由谁决定胜负。

锁可以防止工作线程同时写入同一个槽位，但它仍然允许任何一个线程先到。在演示中，打开 **Resolve by actor ID**，然后观察下一次结果。两次运行现在会做出同样的选择。

## 把决定与报告分开

有两处顺序很重要。

- **发放**硬币时，顺序会改变分数。应先收集该 tick 的所有认领，再决定谁获胜。
- **比较**两次运行时，即使分数一致，顺序也会改变读到的字节。应使用一致的字段顺序，并按持久 ID 对玩家排序。

本游戏在平局时把硬币发给 ID 最小的合格玩家。这条规则容易测试，但它在每次平局中都偏向同一个玩家。游戏也可以改为优先照顾上一次平局中输掉的玩家。在这种情况下，上一次的获胜者就成了需要保存的状态的一部分。

## 试遍三条报告的所有顺序

用 Python 3 运行下面的代码。一名工作线程看到 actor 7 碰到了两枚硬币，另一名工作线程看到 actor 12 到达了其中一枚。三条报告有六种可能的到达顺序。每种顺序都应得到相同的分数。

```python
from itertools import permutations
from struct import Struct

ROW = Struct("<II")  # player ID, score
claims = [(3, 12), (3, 7), (4, 7)]

def resolve(events, players, stable):
    scores = dict.fromkeys(players, 0)
    winner = {}
    for coin, actor in events:
        if coin not in winner or (stable and actor < winner[coin]):
            winner[coin] = actor
    for actor in winner.values():
        scores[actor] += 1
    return scores

def encode(scores, canonical):
    rows = sorted(scores.items()) if canonical else scores.items()
    return b"".join(ROW.pack(actor, score) for actor, score in rows)

def outcomes(stable, canonical):
    return {
        encode(resolve(events, players, stable), canonical)
        for events in permutations(claims)
        for players in [(7, 12), (12, 7)]
    }

assert resolve(claims, [7, 12], True) == {7: 2, 12: 0}
print(len(outcomes(False, True)))
print(len(outcomes(True, False)))
print(len(outcomes(True, True)))
```
```plain
两名玩家在同一时刻够到一枚硬币。无论消息以什么顺序到达，每台电脑都必须把它发给同一个人。

1. 试遍三次抓取可能到达的每一种顺序，以及两名玩家的每一种排列顺序。
2. 如果规则是“先到先得”，获胜者就取决于顺序。如果编号最小的玩家获胜，就不取决于顺序了。
3. 结果也要按固定顺序写出。否则两个内容相同的结果看起来会不一样。
4. 程序统计会得到多少种不同的结果。没有第一条规则时是 2 种，没有第二条规则时是 2 种，两条规则都有时是 1 种。
```

输出是 **2、2、1**。在第一个测试中，各次运行对争夺的那枚硬币有两个不同的获胜者。在第二个测试中，同一名玩家每次都获胜，但各行的顺序有时会颠倒。只有第三种情况在同一字节顺序下只产生一种结果。

这个捷径之所以成立，是因为每个合格的跑者都可以赢得任意数量的硬币，而且加分与发放顺序无关。如果拾取第一枚硬币会占满最后一个背包格子，那么你还需要一个稳定的顺序来结算各枚硬币本身。

## 选择记录什么

示例为每名玩家用固定字节序写入两个 32 位值。在 100 名玩家、每秒 60 tick 的情况下，保留这些行每秒要花 48,000 字节，即每分钟 2.88 MB，还不包括位置和计时器。每个 tick 一个 4 字节的校验值，每秒只占 240 字节。但计算它本身仍然需要读取这些字段。

校验失败时，应比较原始运行和回放中被点名的字段。如果分数一致，就检查下一块可能影响游戏进程的状态。随机数流可能已经比屏幕上每个位置都一致的状态多抽了一次。紧凑的校验值也可能漏掉差异，比如两种状态得到相同的值，或者你漏掉了某个已改变的字段。

## 确定哪些运行必须得到一致的结果

从一个全新的世界开始，使用相同的构建版本和相同的输入序列。然后反转实体的存储顺序，并改变工作线程数量。接着在保持模拟 tick 不变的情况下改变显示刷新率。如果你还要支持在另一种 CPU 或编译器上回放，也要在那里运行一次记录。

Box2D 提供了一个有用的例子。它的落下铰链测试比较了物体进入休眠的那一步，以及它们最终变换的哈希值。两次运行可能以不同的时间落到相同的姿态上。同时记录这两项测量，就能抓到单独任何一项都可能漏掉的错误。
