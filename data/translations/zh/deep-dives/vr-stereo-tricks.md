## 角落的开销与中间一样大

Valve 2015 年的头显为每只眼睛绘制 1512 × 1680 像素，每秒 90 次。两只眼睛加起来每秒 4.57 亿像素，这还没算任何被重复绘制的像素。之后镜头畸变又把角落丢掉了。使用==隐藏区域网格==（hidden-area mesh）之后，像素数约为 3.78 亿，减少了 17%，而画面看起来一样。

这个几何可以在纸上验证。一个与该缓冲区同样高的圆，半径为 840 像素，两侧被略微切掉。它覆盖了矩形面积的约 84%。演示从一次真实绘制中统计自己的遮罩，得到 16% 被隐藏。每款头显的镜头形状都不同，所以网格要从运行时获取，永远不要自己画一个圆。

## 为什么顺序很重要

GPU 可以在运行像素着色器之前，把像素的深度与缓冲区中的深度进行比较。如果那里已经有更近的东西，着色器就根本不会启动。网格正是利用了这一点。它先绘制，使用缓冲区能容纳的最近深度，于是之后角落里的每个三角形都会被剔除。

有三个细节决定它是否有效：

- **位置。** OpenXR 给出的是距眼睛一米的平面上的点。它们需要用该眼睛自己的投影矩阵。在每款头显上，两只眼睛都不是镜像对称的。
- **深度。** 把投影后的深度覆盖为最近的值。在常见的设置中这是 0，使用反向 Z 时则是 1。
- **剔除。** 关闭背面剔除。OpenVR 提醒，不同的头显、不同的眼睛，其绕序可能不同。

这个网格对不做深度测试的通道没有作用。关闭深度测试绘制的天空仍会着色角落。所有全屏特效也是如此。OpenXR 还提供了相反的网格，即可见区域（visible area）。用它来代替全屏三角形绘制特效，就能把节省的开销找回来。

## 画面旁边的黑色

我们的第一个演示版本有一个值得了解的缺陷。我们比较了打开和关闭网格时的镜头画面，结果 184,320 个像素中有 224 个不同。镜头一直读到网格的边缘。纹理过滤会混合相邻的像素，MSAA 会混合同一像素内的采样，所以一点黑色渗了进来。我们把镜头圆形提前到网格之前 2%，差异就降到了零。

泛光和模糊读取的范围远不止一个像素。Unity 为此提供了一个设置，`XRSettings.occlusionMaskScale`，它把遮罩向外扩展，使模糊能够读取到真实的颜色。多出来的那圈像素是要付出代价的。

## 提前行动的控制器

现在谈突发的负载。你读到的计时器属于上一帧，而且还有一两帧已经排在队列里了。如果你在某一帧已经超时之后才做出反应，接下来至少还会有一帧超时。

Valve 的解决办法有三条规则。在 90 Hz 下，一帧持续 11.1 ms：

| 规则 | 条件 | 动作 |
| --- | --- | --- |
| 太高 | 上一帧超过 90%，即 10.0 ms | 降低两级 |
| 正在逼近 | 上一帧超过 85%，即 9.4 ms，并且通过最近几帧的直线外推会超过 90% | 降低两级 |
| 还有余量 | 最近三帧都低于 70%，即 7.8 ms | 升高一级 |

每次改变之后，它会等待两帧，这样判断的就是新的尺寸，而不是旧的尺寸。

各级之间相差 15% 的像素数，而不是宽度。从略低于 70% 升高一级，最多也只会到约 80，远离降级的界线。正是这段距离防止了尺寸来回跳动。

下面是完整的控制器，用 Python 3 写成，并用一阵烟雾来测试。开销模型是我们自己的假设：15% 的帧时间与像素数无关，满屏烟雾会使像素的工作量增加 90%。

```python
from math import sqrt

VSYNC = 1000 / 90
LOW, PREDICT, HIGH = 0.70 * VSYNC, 0.85 * VSYNC, 0.90 * VSYNC

# Each step shades 15% more pixels. Level 0 repeats the smallest size.
levels = [0.8]
scale = 0.8
while scale <= 1.4:
    levels.append(scale)
    scale *= sqrt(1.15)

def choose(level, waited, ms):
    """ms[-1] is the last finished frame. Returns the level to use next."""
    down = 1 if level == 2 else level - 2
    rise = ms[-1] - ms[-2]
    if waited >= 5:
        rise = max(rise, (ms[-1] - ms[-3]) / 2)
    if waited >= 3 and ms[-1] > HIGH:
        level = down
    elif waited >= 4 and ms[-1] > PREDICT and ms[-1] + rise > HIGH:
        level = down
    elif waited >= 5 and max(ms[-3:]) < LOW:
        level += 1
    return max(0, min(level, len(levels) - 1))

def play(adaptive, full_cost=9.5, visible=0.83):
    level = queued = 4
    changed, late, ms = -9, 0, [8.0, 8.0, 8.0]
    for frame in range(300):
        level = queued                        # last frame's choice arrives now
        if adaptive:
            queued = choose(level, frame - changed, ms)
            if queued != level:
                changed = frame
        size = levels[level] if adaptive else 1.0
        smoke = min(1, max(0, frame - 100) / 14) if frame < 200 else 0
        pixels = size * size * visible * (1 + 0.9 * smoke)
        ms.append(full_cost * (0.15 + 0.85 * pixels))
        late += ms[-1] > VSYNC
    return late, max(ms)

for name, adaptive, visible in [("neither", False, 1.0), ("mesh only", False, 0.83), ("mesh + adaptive", True, 0.83)]:
    late, worst = play(adaptive, visible=visible)
    print(f"{name:16} {late:3} late frames, worst {worst:.1f} ms")
```

它输出：

```text
neither           96 late frames, worst 16.8 ms
mesh only         93 late frames, worst 14.2 ms
mesh + adaptive    0 late frames, worst 10.2 ms
```

只有网格几乎不改变超时帧的数量。它让每一帧都减少了相同的比例，而这次突发的负载比这个比例要大。它的价值在于为控制器留出了空间：烟雾出现之前、期间和之后，画面都能保持更大。把烟雾改为在 3 帧内到来而不是 14 帧，再运行一次：会有一帧超时。一个只能读取过去的控制器，看不到两帧之间发生的跳变。

## 改变视口，而不是目标

创建渲染目标需要时间，而在卡顿的中途去创建，只会让卡顿更严重。应该一次性按最大尺寸分配，然后只绘制到其中的一部分。此后，每个读取该缓冲区的着色器都需要知道正在使用的那部分的尺寸。只要漏掉一个，尺寸变化时那个特效就会滑动或拉伸。

最大尺寸会一直占用显存。Valve 列出的数字是：1.4 倍分辨率加 8 倍 MSAA 时每只眼睛占 342 MB，1.0 倍分辨率加 4 倍 MSAA 时占 97 MB。先后绘制的两只眼睛可以共用一个目标。

## 它在哪里停止

Valve 的第一个版本可以降到 0.65。文字变得非常难以阅读，所以后来的版本停在约 0.8。如果最低一级仍然太慢，它会要求头显把每一帧显示两次，并根据头部转动进行调整。

也要为 GPU 留出一些空闲。合成器和桌面也需要它，所以 Valve 在 11.1 ms 中只规划了 10.0 ms 给渲染。

## 出问题时

| 你看到的现象 | 可能的原因 | 修复方法 |
| --- | --- | --- |
| 角落是黑的，GPU 时间却没有变化 | 遮罩是在场景之后绘制的，或者帧在等待 CPU | 先绘制它；检查是哪个处理器拖慢了 |
| 视野边缘有一圈暗边 | 模糊或泛光读取了被遮罩的角落 | 把遮罩向外扩展，或把采样限制在可见区域内 |
| 一只眼睛缺了一块月牙形 | 两只眼睛使用了同一个遮罩或同一个投影 | 为每只眼睛分别获取并放置遮罩 |
| 玩家调整头显之后，遮罩不对 | 忽略了变化事件 | 针对该视图重新获取遮罩 |
| 每次尺寸变化都会卡顿一下 | 创建了新的目标 | 只改变视口 |
| 静止的场景中，尺寸来回跳动 | 升降的阈值相对于步长太接近 | 让步长小于两个阈值之间的距离 |
| 尺寸降低了，GPU 时间却没有降低 | 开销在阴影、顶点或固定尺寸的通道中 | 按通道分析；问题不在像素上 |

## 来源

- Alex Vlachos, *Advanced VR Rendering*, GDC 2015，第 59 到 64 页：https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf
- Alex Vlachos, *Advanced VR Rendering Performance*, GDC 2016，第 41 到 47 页：https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf
- Valve, *The Lab Renderer*, ValveCamera.cs：https://github.com/ValveSoftware/the_lab_renderer/blob/master/Assets/TheLabRenderer/Scripts/ValveCamera.cs
- Khronos, *XrVisibilityMaskKHR*：https://registry.khronos.org/OpenXR/specs/1.1/man/html/XrVisibilityMaskKHR.html
- Valve, *IVRSystem::GetHiddenAreaMesh*：https://github.com/ValveSoftware/openvr/wiki/IVRSystem::GetHiddenAreaMesh
- Unity, *XRSettings.occlusionMaskScale*：https://docs.unity3d.com/ScriptReference/XR.XRSettings-occlusionMaskScale.html
