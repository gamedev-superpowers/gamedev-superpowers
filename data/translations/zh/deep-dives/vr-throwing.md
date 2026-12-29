## 两个相互拉扯的误差

控制器上报的是一个位置，而速度就是两个位置之差除以它们之间的时间。在 90 Hz 下，这个时间是 11.1 ms。如果每个位置都偏了 2 mm，速度偏差约为 2 × 1.41 / 0.0111 = 255 mm/s，即每秒约四分之一米。采样之间的时间越短，情况就越糟。

解决办法是使用更多的采样，而这又会带来第二种误差。投掷的手并不是以一个恒定的速度运动的。它先静止，然后在几十分之一秒内加速划出一道弧线，再减速。每个额外的采样都来自挥动中较早、较慢的部分，而它指向的是更早的方向。

所以短的窗口噪声大，长的窗口则偏差大。平均法可以让你在两者之间选择一个比例，但无法同时消除两者。

## 手指来得太晚

还有第三种误差，而且往往是最大的。真实的球会从手指上滚落。虚拟的球则要等扳机越过某个阈值才会释放。如果这发生在最快时刻之后的 30 ms，我们模型中的手大约已经转过了 20 度。最后一帧的速度大小正确，方向却错了，于是硬币飞得太低。

玩家确实能感觉到很小的时序误差。在都柏林三一学院的一项研究中，人们观看动画化的投掷，释放时刻被移动了最多 50 ms。10 ms 的偏移没有被察觉。从 20 ms 开始，人们报告投掷有变化的次数，比对原始动画报告的次数更多。

Charlie Deck 制作过一款以投掷为主题的 VR 游戏，他从源头上解决延迟问题。释放动作在扳机从抓取以来的最高值回落了某个设定量时触发，而不是等扳机完全松开。先做这件事。你在这里节省的每一毫秒，都是估算器不必去猜测的部分。

## 已发布的工具包怎么做

| 工具包 | 读取的采样 | 返回的结果 |
| --- | --- | --- |
| Godot XR Tools | 最近 5 个 | 总距离除以总时间 |
| Unity XR Interaction Toolkit | 最多 0.25 秒，至多 20 帧 | 加权平均，再乘以 1.5 |
| SteamVR 插件，短时估算 | 最近 5 个 | 简单平均 |
| SteamVR 插件，高级估算 | 最近 10 个中最快的那个 | 以该点结束的两帧的平均 |

这些都是默认值，都可以修改。Unity 的权重来自一条曲线，在你编辑它之前是平的。1.5 的系数弥补了长平均所损失的一部分速度。但它无法把投掷的方向转回正确的方向。

Deck 最初尝试的是平均，结果测试者会刻意用力投掷，仿佛在水下一样。峰值速度足够快，但方向常常不对，因为一个有噪声的采样就能决定结果。最后几个测量值的直线拟合效果最好。本课的方法结合了后两种思路：先找到最快的时刻，然后在那里拟合一条直线。

## 测试它

这是一段 Python 3 代码，不需要任何包。它摆动一个模型手臂，加入 2 mm 的噪声，让每次释放的时间随机偏移 12 ms，然后统计有多少次投掷落进了宽 0.9 m 的胸口区域。

```python
from math import cos, sin, pi, hypot, sqrt
from random import Random

HZ, G = 90, 9.81
REACH, SHOULDER, SWEEP, SWING = 0.6, 1.25, 2.4, 0.38
RIM, HALF = 0.4, 0.45                 # the chest: height of its rim, half its width

def hand(t):
    u = min(1, max(0, t / SWING))
    a = 112 * pi / 180 + SWEEP / 2 - SWEEP * u**3 * (10 - 15 * u + 6 * u * u)
    return REACH * cos(a), SHOULDER + REACH * sin(a)

def slope(s):
    """Least-squares line through (t, x, y) samples. Two samples give their difference."""
    mid = sum(p[0] for p in s) / len(s)
    tt = sum((p[0] - mid) ** 2 for p in s)
    return [sum((p[0] - mid) * p[k] for p in s) / tt for k in (1, 2)]

def last_frame(s):
    return slope(s[-2:])

def average(s, frames):
    a, b = s[-1 - frames], s[-1]
    return [(b[k] - a[k]) / (b[0] - a[0]) for k in (1, 2)]

def peak_fit(s, fit=5, back=8):
    lines = [slope(s[end - fit:end]) for end in range(len(s) - back, len(s) + 1)]
    top = max(lines, key=lambda v: hypot(*v))
    now = slope(s[-4:])
    return now if hypot(*now) < 0.35 * hypot(*top) else top   # the hand had stopped

def landing(p, v):
    return p[0] + v[0] * (v[1] + sqrt(max(0, v[1]**2 + 2 * G * (p[1] - RIM)))) / G

def true_velocity(t, e=1e-5):
    a, b = hand(t - e), hand(t + e)
    return [(b[k] - a[k]) / (2 * e) for k in (0, 1)]

CHEST = landing(hand(SWING / 2), true_velocity(SWING / 2))
WAYS = {
    "last frame": last_frame,
    "average, 5 frames": lambda s: average(s, 5),
    "average, 0.25 s": lambda s: average(s, 22),
    "same, times 1.5": lambda s: [1.5 * c for c in average(s, 22)],
    "peak, then line": peak_fit,
}

def test(way, late_ms, noise_mm=2, throws=4000):
    r, hits, total = Random(1), 0, 0
    for _ in range(throws):
        release = SWING / 2 + r.gauss(late_ms, 12) / 1000
        t, s = -0.3 + r.random() / HZ, []
        while t <= release:
            x, y = hand(t)
            s.append((t, x + r.gauss(0, noise_mm) / 1000, y + r.gauss(0, noise_mm) / 1000))
            t += 1 / HZ
        v = way(s)
        hits += abs(landing(s[-1][1:], v) - CHEST) < HALF
        total += hypot(*v)
    return f"{100 * hits / throws:4.0f}% {total / throws:4.1f} m/s"

print(f"{'release is late by':20}" + "".join(f"{ms:>9} ms   " for ms in (0, 30, 60)))
for name, way in WAYS.items():
    print(f"{name:20}" + "  ".join(test(way, ms) for ms in (0, 30, 60)))
```

它输出：

```text
release is late by          0 ms          30 ms          60 ms   
last frame            68%  7.0 m/s    22%  6.9 m/s     0%  6.2 m/s
average, 5 frames     57%  6.4 m/s    84%  6.8 m/s    10%  6.6 m/s
average, 0.25 s        0%  2.6 m/s     0%  3.3 m/s     0%  3.8 m/s
same, times 1.5        0%  4.0 m/s     0%  5.0 m/s    22%  5.8 m/s
peak, then line       75%  6.6 m/s    86%  7.0 m/s    69%  7.0 m/s
```

先看第二行。短平均在 30 ms 时表现出色。它的采样平均有 28 ms 的延迟，所以它的滞后恰好碰巧抵消了手指的延迟。换一个玩家或另一个扳机，延迟就会不同，同样的代码在 60 ms 时只能命中十次中的一次。最后一行并不是在每一列都大幅获胜。它的优势在于在三列中都保持可用。

我们的摆动短而均匀，这对 0.25 秒的平均不利。缓慢的低手投掷损失会小一些。请看表格的形状，并测量你自己的数据：在头显中录制真实的投掷及其时间，然后对同一段录像运行所有估算器。

## 测量手，而不是锤子

刚体既会移动也会转动。距手的距离为 r 的一点，速度等于手的速度加上转动角速度乘以 r。手腕可以毫不费力地以每秒 10 弧度转动。那么握在 30 cm 外的物体，即使手静止不动，也会以 3 m/s 的速度移动。

这在物理上是正确的，但感觉不对。玩家的肌肉知道的是控制器的重量，而不是屏幕上锤子的重量。为此，Deck 在控制器自身的质心处进行测量。如果你的游戏希望重型工具的挥动像真实的一样，那就有意地使用物体的中心，并通过声音和触觉反馈告诉玩家。

## 从房间到世界

OpenXR 返回的速度位于你所请求的空间中，通常是活动区域。游戏可能已经转动或移动过该区域。应使用刚体的变换把速度旋转到世界坐标，如果玩家在行走或乘坐，还要加上刚体本身的速度。角速度也需要同样的旋转。OpenXR 还为这两项各设置了一个有效标志。如果某个标志缺失，就用你自己的历史数据，而不要用零。

## 出问题时

| 你看到的现象 | 可能的原因 | 修复方法 |
| --- | --- | --- |
| 每次投掷都偏短 | 窗口延伸到了缓慢的起始阶段 | 回看到峰值；减少读取的采样数 |
| 投掷太低或直接砸到地板上 | 释放被检测得太晚 | 提高扳机阈值；回看 |
| 相同的动作，距离却不同 | 两个有噪声的采样决定了速度 | 对大约五个采样拟合一条直线 |
| 轻轻一甩，东西就飞过房间 | 速度是在物体上测量的 | 在控制器上测量 |
| 放下东西时东西会飞走 | 回看找到了更早的快速动作 | 与释放时的速度比较 |
| 物体笔直落下 | 刚体仍是运动学物体，或最后两个采样是相同的姿势 | 先把它改为动力学物体；跳过重复的姿势 |
| 投掷的方向随玩家转动 | 把追踪空间当作了世界空间 | 用刚体的变换进行旋转 |
