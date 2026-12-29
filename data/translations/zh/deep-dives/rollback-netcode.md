## 一帧就能决定一局胜负

格斗游戏以每秒 60 帧运行，一帧是 16.7 ms。很多招式的确反窗口只有 2 到 4 帧。现在把两名玩家放在相距 80 ms 网络延迟的两端，对手某一帧的输入要过大约 5 帧才能传到你这里。

有两种应对方式：

1. 等。直到拿到对手这一帧的输入才模拟这一帧。这就是 ==延迟型网络代码（delay-based netcode）==。
2. 猜。现在就模拟，等发现猜错了再修补过去。这就是 ==回滚网络代码（rollback netcode）==。

等待会把双方玩家的输入都延迟相同的帧数，这样两台机器模拟的是完全一样的内容。延迟 5 帧时，每一次轻拳都要在按下 83 ms 后才出招。而且延迟会随 ping 波动，玩家练到肌肉记忆里的时机全都会失效。回滚会立刻响应你自己的输入，把对手的延迟藏起来。

---

## 为什么猜得准

玩家不会每一帧都改输入。他们会按住前 20 帧、蹲 30 帧，或者按一下攻击键。所以最简单的猜测在大多数帧里都是对的：假设对手继续保持上一个已知输入。只有猜错时，游戏才需要重跑那些不知道真实输入的帧。

```text
frame:        100 101 102 103 104 105 106
real remote:   →   →   →   ↓   ↓   ↓   ↓      (第 103 帧开始蹲)
predicted:     →   →   →   →   →   →          (上次已知输入是 →)
arrives at:   105 106 107 108 109 110 111     (晚 5 帧到达)

第 108 帧时收到第 103 帧的输入：↓ ≠ →
  -> 加载第 103 帧保存的状态
  -> 用第 103 帧的真实输入 ↓ 和后续的新猜测 ↓ 重新模拟 103..107
  -> 接着跑第 108 帧，仿佛什么都没发生
```

重新模拟的那些帧永远不会画出来，屏幕上只画修正后的“现在”。如果蹲下在 5 帧里变化很小，玩家只会看到轻微修正；如果猜测藏掉了一整套攻击，对手就会突然跳到出招中途。所以带回滚的游戏通常还是会加 1 到 3 帧的 ==输入延迟（input delay）==，让回滚变短。

---

## 模拟层必须满足的条件

只有当游戏模拟满足以下条件时，回滚才行得通：

| 模拟层必须 | 原因 | 需要做到 |
| --- | --- | --- |
| 确定性 | 相同输入在两台机器上必须算出相同结果，否则回滚后会分叉 | 固定时间步长、整数或定点数、已知种子的随机数、总是按相同顺序遍历的列表 |
| 存读状态便宜 | 每一帧都要拍快照，每次回滚都要加载 | 纯数组和结构体。NetherRealm 花了 1 到 2 个人年在状态保存与恢复上，靠内存拷贝和缓冲区交换，而不是去修复指针 |
| 单步模拟便宜 | 每画一帧可能最多要多跑 *N* 步 | 窗口为 8 帧时，单步只有大约 1/9 帧的预算 |
| 与声画分离 | 重跑某帧时，音效和粒子不能再触发一遍 | 特效只在已确认的帧上触发，或给每个特效分配 ID 只播一次 |

NetherRealm 在 GDC 2018 上做过一次分享，标题直接点出了 Mortal Kombat 和 Injustice 2 的预算：16 ms 内跑 8 帧。

---

## 一个完整的回滚循环

下面是用 Python 写的双人游戏完整回滚核心。模拟部分是一个只用整数的迷你格斗游戏，和演示里跑的是同一个。输入用位掩码表示：1 是左，2 是右，4 是攻击。

```python
from dataclasses import dataclass, field

def step(s, a, b):
    """确定性整数模拟：s = [x1, cd1, hp1, x2, cd2, hp2, hit1, hit2]。"""
    s = s[:]
    for p, inp in ((0, a), (1, b)):
        o = p * 3
        move = (1 if inp & 2 else 0) - (1 if inp & 1 else 0)
        if s[o + 1] < 18:
            s[o] = max(40, min(600, s[o] + move * 3))
        if s[o + 1] > 0:
            s[o + 1] -= 1
        elif inp & 4:
            s[o + 1] = 30
        if s[o + 1] == 0:
            s[6 + p] = 0
    if s[3] - s[0] < 36:                      # 防止两名角色重叠
        m = (s[0] + s[3]) // 2
        s[0], s[3] = m - 18, m + 18
    for p in (0, 1):
        o, e = p * 3, (1 - p) * 3
        active = 20 <= s[o + 1] <= 24
        if active and not s[6 + p] and s[3] - s[0] < 76:
            s[6 + p] = 1
            s[e + 2] = s[e + 2] - 1 if s[e + 2] > 1 else 10
            s[e] += -14 if p else 14
    return s

@dataclass
class Rollback:
    delay: int                                 # 本地输入延迟（帧）
    window: int = 8                            # 最大允许回滚帧数
    frame: int = 0
    state: list = field(default_factory=lambda: [220, 0, 10, 420, 0, 10, 0, 0])
    saved: dict = field(default_factory=dict)  # frame -> 帧初状态
    local: dict = field(default_factory=dict)  # frame -> 本地输入（已延迟）
    used: dict = field(default_factory=dict)   # frame -> 模拟时用的远端输入
    remote: dict = field(default_factory=dict) # frame -> 已确认的远端输入
    last_confirmed: int = -1
    rollbacks: int = 0

    def guess(self, f):
        if f in self.remote:
            return self.remote[f]
        return self.remote.get(self.last_confirmed, 0)   # 重复最近一次已知输入

    def receive(self, f, inp):
        """当对手第 f 帧的输入到达时调用。"""
        self.remote[f] = inp
        while self.last_confirmed + 1 in self.remote:
            self.last_confirmed += 1

    def can_advance(self):
        return self.frame - self.last_confirmed <= self.window   # 否则暂停一帧

    def advance(self, pressed_now):
        self.local[self.frame + self.delay] = pressed_now
        # 1. 找到最早猜错的那一帧
        wrong = [f for f, r in self.remote.items()
                 if f < self.frame and f in self.used and self.used[f] != r]
        if wrong:
            start = min(wrong)
            s = self.saved[start]
            for f in range(start, self.frame):            # 2. 重新模拟到现在
                self.saved[f] = s
                self.used[f] = self.guess(f)
                s = step(s, self.local.get(f, 0), self.used[f])
            self.state = s
            self.rollbacks += 1
        # 3. 模拟新的一帧
        self.saved[self.frame] = self.state
        self.used[self.frame] = self.guess(self.frame)
        self.state = step(self.state, self.local.get(self.frame, 0), self.used[self.frame])
        self.frame += 1
        # 4. 清理再也不可能回滚到的旧快照
        for f in [f for f in self.saved if f < self.frame - self.window - 2]:
            del self.saved[f]
```
```plain
一个不等网络的双人迷你格斗游戏。

1. 规则只用整数，所以两台电脑算出的结果完全一致。
2. 你自己的按键晚几帧才生效，留出传到对面的时间。
3. 如果对手的按键还没到，就猜对方还在做和刚才一样的事，继续往下跑，并给每一帧留一份拷贝。
4. 真实按键到了且发现猜错时，退回那一帧，把到现在为止的所有帧重跑一遍。玩家只能看到最终结果。
5. 如果对面落后超过 8 帧，就等一等。太老、不可能再回滚的拷贝直接删掉。
```

下面的测试模拟了一名带延迟的对手。在每一个已确认的帧上，它把当前状态与“从一开始就知道全部输入”的真值模拟做对比。

```python
import random

def opponent(f):                       # 每个输入大约按住 14 帧
    random.seed(f // 14)
    return random.choice([0, 1, 2, 4, 5, 6])

def me(f):
    random.seed(10_000 + f // 20)
    return random.choice([0, 1, 2, 4, 5, 6])

LATENCY, DELAY = 5, 2                  # 帧
rb = Rollback(delay=DELAY)
truth = [220, 0, 10, 420, 0, 10, 0, 0]
truth_at = {}
for F in range(3000):
    arrived = F - LATENCY + DELAY      # 远端同样把自己的输入延迟 DELAY 帧
    if arrived >= 0:
        rb.receive(arrived, opponent(arrived))
    truth_at[F] = truth
    rb.advance(me(F))
    truth = step(truth, rb.local.get(F, 0), opponent(F))
    c = rb.last_confirmed
    if c >= 0 and c + 1 in rb.saved and c + 1 in truth_at:
        assert rb.saved[c + 1] == truth_at[c + 1], F
print("rollbacks:", rb.rollbacks, "state matched at every confirmed frame")
```
```plain
一段 3,000 帧的测试，对手的每个按键都要花 5 帧才到。另一份游戏拷贝一开始就拿到全部按键，因此知道真相。每一帧在尘埃落定后都必须和这份真值拷贝完全一致。
```

5 帧延迟配 2 帧输入延迟，最多只需要猜 3 帧，因此任何一次回滚都不会超过 3 帧。

---

## 选择输入延迟

每多加 1 帧输入延迟，就少猜 1 帧。在单程 5 帧（约 83 ms）延迟下，权衡如下：

| 输入延迟 | 需要猜的帧数 | 你自己的输入 | 能看到的最大修正 |
| --- | --- | --- | --- |
| 0 | 5 | 立刻响应 | 对手瞬移 5 帧的位移 |
| 2 | 3 | 33 ms 后，几乎察觉不到 | 3 帧 |
| 5 | 0 | 83 ms 后，手感发沉 | 无（这就是延迟型） |

大多数回滚游戏选 1 到 3 帧，并把选项开放给玩家。有些游戏会根据实测 ping 动态调整，这样回滚能保持很短，但延迟不再恒定，竞技玩家通常更喜欢固定值。

---

## 常见错误

- 回滚后两台机器不同步（desync）。同一帧重跑时算出了和第一次不同的结果，说明快照之外有东西变了——可能是静态变量、缓存的物理结果、没保存的随机数生成器，或者遍历顺序不同的哈希表。每确认一帧就交换校验和，记录第一个出现差异的帧。
- 特效播放两遍。第 103 帧触发了受击火花，回滚重跑第 103 帧时又触发了一次。只在已确认的帧上触发特效，或者给每个特效分配 ID（帧号 + 来源），跳过已经播过的 ID。
- 回滚太长。网络差时，要重跑的帧数超过 CPU 在一帧内能算完的量，画面就会卡顿。限制最大回滚窗口，满了就暂停一帧。
- 一台机器跑得比另一台快。跑得快的那一边总是要多猜更多帧。对比双方的超前量，像 GGPO 那样时不时让快的那一方放慢一帧。
- 浮点数舍入不同。哪怕时间步长固定，不同编译器或处理器也可能算出不同的最后一位。格斗游戏通常对所有影响胜负的逻辑使用整数或定点数。

---

## 什么时候用，什么时候不用

适合格斗游戏、平台格斗，以及人数较少的体育和竞速游戏；也适合其他两机直连、输入小、状态紧凑的游戏。

不要用在人数众多、物理世界庞大或有成千上万单位的游戏里——每帧保存并重跑这些状态的开销太大。这类游戏更适合客户端预测配权威服务器，或者带输入延迟的确定性帧同步（deterministic lockstep）。

---

## 来源

- Tony Cannon, *GGPO: Good Game, Peace Out Rollback Network SDK* (open source): https://github.com/pond3r/ggpo
- Michael Stallone, *8 Frames in 16ms: Rollback Networking in Mortal Kombat and Injustice 2*, GDC 2018: https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback
- Edgegap, a written summary of that talk with its numbers: https://edgegap.com/blog/game-backend-deep-dive-mortal-kombat-x-injustice-2-rollback
- Infil, *Netcode [p1]: Fightin' Words*, 2020: https://words.infil.net/w02-netcode.html
- Glenn Fiedler, *Deterministic Lockstep*: https://gafferongames.com/post/deterministic_lockstep/
- Glenn Fiedler, *Floating Point Determinism*: https://gafferongames.com/post/floating_point_determinism/
