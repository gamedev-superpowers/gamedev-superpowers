## 快速物体如何穿过墙

在每一步中，一个简单的物理引擎先移动每个刚体（`x += v * dt`），然后检查哪些形状发生了重叠。这叫做离散碰撞检测。只要每个物体在一步中移动的距离小于它自身的厚度，它就能正常工作。

在 `60 Hz`（`dt = 1/60 ≈ 0.01667 s`）下，普通物体的移动距离会超过这个值：

- 步枪子弹（`800 m/s`）一步就飞行 `800 / 60 = 13.33 米`。一步结束时它在一堵 `0.25 m` 厚的混凝土墙前方 `6 m` 处，下一步结束时则已经在墙后方 `7 m` 处。两次检查都没有发现重叠。
- 以 `20 m/s` 踢出的足球（`r = 0.11 m`）每步移动 `0.33 m`，是它自身直径的 1.5 倍。加上一堵 `0.05 m` 的墙，总厚度也只有 `0.27 m`。大约每五脚中就有一脚，球会直接落到墙的另一侧，从未接触过墙。
- 旋转的剑，或者以 `15 m/s` 下落的箱子，可能在两步之间让一个角穿过薄地板。玩家或战利品就会掉出关卡。

这就是==穿模==（tunneling）。要防止它，引擎必须检查从 `t` 到 `t + dt` 的整段路径，而离散检测只看到终点。这种方法叫做==连续碰撞检测==（CCD，continuous collision detection）。

---

## 三种找到碰撞的方法

下面三种方法覆盖的情况越来越多。最后一种还能处理旋转，但它的计算代价太高，不适合对每个静止的小石子都运行：

```text
  Discrete step (FAILS):         Swept / Speculative:           Conservative Advancement:
  t0             t1              t0 ══════════► t1              t0 ─d0─► t' ─d1─► TOI
  (●)   │ Wall │ (●)             (●)──►│ Wall │                 (●) ──►  (●) ─►  (●)│
  no hit!       no hit!          swept box hits wall!           advance by d / v_max
```

1. 让形状沿直线扫掠。取一个半径为 `r` 的球，它从 `p0` 朝一个盒子移动到 `p1`。把球缩成一个点，再让盒子向各个方向扩大 `r`，边角和棱边都是圆角。这个点与更大的形状（即闵可夫斯基和）相碰的时刻，与球碰到盒子的时刻相同。结果就是精确的碰撞时间（`TOI ∈ [0, 1]`），计算代价固定为 `O(1)`。
2. 在物体接触之前就建立接触。引擎把每个物体的包围盒沿其路径 `v · dt` 拉伸，并为每个可能的接触记录剩余的间隙宽度（`d > 0`）。然后约束求解器允许物体在这一步内缩小这段间隙，但不会更远：`v_n ≥ -d / dt`。物体会停在墙面上，无需额外的步骤。这些叫做预测接触（speculative contact）。Unity 将它们提供为 Continuous Speculative，Box2D v3 和 Jolt 则以一个小而固定的余量使用它们。
3. 以安全的跳跃推进时间。这就是==保守推进==（conservative advancement，Mirtich 1996），它对同时移动和旋转的长杆（`ω ≠ 0`）同样有效，而直线扫掠会漏掉这种情况。它用 GJK 计算两个凸形状之间的最短距离 `d`，然后算出两者上任何一点能够缩小这段间隙的最高速度：
   `v_max = dot(v_A - v_B, n) + |ω_A| · r_maxA + |ω_B| · r_maxB`，其中 `n` 从 A 指向 B
   这里 `r_max` 是形状中心到最远角点的距离。真实速度永远不会超过 `v_max`，因此在时间 `Δt = d / v_max` 之内，两者不可能接触。把时间向前推进这么多，然后重新测量，直到 `d ≤ tolerance`。

---

## 用 C++ 实现保守推进和预测接触

下面的代码为同时移动和旋转的物体找出碰撞时间。它的最后一个函数计算预测接触交给约束求解器的速度上限。GJK 距离查询和 `integrateOrientation`（把旋转向前推进一段时间）需要由你自己提供。

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3 normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-8f) ? (v * (1.0f / l)) : Vec3{0, 1, 0};
}

struct Quat { float x, y, z, w; };
Quat integrateOrientation(Quat q, Vec3 omega, float dt); // q' = normalize(q + 0.5*dt*omega*q)

struct ConvexBody {
    Vec3 pos, vel;
    Quat rot;
    Vec3 omega;
    float maxRadius; // Farthest vertex distance from center of mass (bounds angular swing)
    const void* shape;
};

struct ClosestPoints {
    Vec3 pointA;   // Closest point on A in world space
    Vec3 pointB;   // Closest point on B in world space
    float dist;    // > 0 when separated, 0 when overlapping
};

// Provided by your GJK distance query at pose (posA, rotA) vs (posB, rotB).
ClosestPoints gjkClosestPoints(const ConvexBody& a, Vec3 posA, Quat rotA,
                               const ConvexBody& b, Vec3 posB, Quat rotB);

struct TOIResult {
    bool hit;
    float toi;       // Normalized time in [0, 1] along dt
    Vec3 normal;     // Separating normal from A to B at impact
    Vec3 contactPt;
};

// Conservative Advancement (Mirtich): exact TOI for translating + spinning convex shapes.
TOIResult computeConservativeTOI(const ConvexBody& a, const ConvexBody& b, float dt) {
    constexpr float kTolerance = 0.002f; // Stop once within 2 mm (skin thickness)
    constexpr int   kMaxIters  = 24;

    float t = 0.0f;
    Vec3 lastAxis{0, 1, 0}, lastPoint{0, 0, 0};
    float angSpeedSum = length(a.omega) * a.maxRadius + length(b.omega) * b.maxRadius;

    for (int iter = 0; iter < kMaxIters; ++iter) {
        Vec3 posA = a.pos + a.vel * (t * dt);
        Vec3 posB = b.pos + b.vel * (t * dt);
        Quat rotA = integrateOrientation(a.rot, a.omega, t * dt);
        Quat rotB = integrateOrientation(b.rot, b.omega, t * dt);

        ClosestPoints cp = gjkClosestPoints(a, posA, rotA, b, posB, rotB);

        if (cp.dist <= kTolerance) {
            Vec3 sep = cp.pointB - cp.pointA;
            Vec3 n = (length(sep) > 1e-6f) ? normalize(sep) : normalize(a.vel - b.vel);
            return {true, t, n, (cp.pointA + cp.pointB) * 0.5f};
        }

        // Unit axis pointing from A toward B.
        Vec3 axis = (cp.pointB - cp.pointA) * (1.0f / cp.dist);
        lastAxis = axis;
        lastPoint = (cp.pointA + cp.pointB) * 0.5f;

        // Upper bound on closing speed along 'axis' (linear + worst-case rotational swing).
        float linClosing = dot(a.vel - b.vel, axis);
        float maxClosingSpeed = linClosing + angSpeedSum;

        // If the shapes cannot close the remaining gap within the rest of dt, stop early.
        float remainingTime = (1.0f - t) * dt;
        if (maxClosingSpeed <= 1e-5f || maxClosingSpeed * remainingTime < cp.dist - kTolerance) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }

        // Safe step: the shapes cannot overlap during deltaT.
        float deltaT = (cp.dist - 0.5f * kTolerance) / maxClosingSpeed;
        t += deltaT / dt;
        if (t >= 1.0f) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }
    }

    // Out of iterations: this is not a miss. t is still safe, so stop there.
    return {true, t, lastAxis, lastPoint};
}

// Alternative zero-substep defense: Speculative Contact velocity bias.
// Feed this bias into your standard Sequential Impulse solver as the target: vn >= bias.
inline float computeSpeculativeContactBias(float signedDistance, float dt) {
    // signedDistance > 0 means separated: the body may close only that gap in this tick.
    if (signedDistance > 0.0f) {
        return -signedDistance / dt; // Solver clamps normal velocity to stop flush at wall
    }
    constexpr float kSlop = 0.005f;
    constexpr float kBaumgarte = 0.2f;
    return (kBaumgarte / dt) * std::max(-signedDistance - kSlop, 0.0f);
}
```
```plain
让快速的东西在两帧之间不会穿过墙。有两种方法。

1. 第一种方法寻找接触的那一刻。量出两个形状之间的间隙，并算出它最快能以多快的速度缩小。旋转也要算在内。在那个时刻之前，什么都不可能接触，所以可以安全地先前进到那里。
2. 再量一次，重复进行，直到间隙小于 2 毫米。这就是接触。
3. 如果剩下的时间里间隙无法缩小，就没有接触。如果 24 轮还不够，就停在最后一个安全的位置。不要把它当作没有碰撞。
4. 第二种方法不需要搜索。它告诉物理系统间隙有多大。然后物理系统只允许物体在这一帧里缩小这段间隙，不会更多。
```

> [!NOTE] 为什么搜索需要容差
> 靠近墙时，每次安全的跳跃都比上一次短（`d / v_max → 0`）。如果没有 `kTolerance`，搜索会用完全部 24 次迭代，却永远到不了，所以它在间隙为 1 到 2 mm 时停止。取 2 mm 时，在一项针对 20,000 根旋转长杆的测试中，有一半的碰撞只需要 3 次迭代，十分之九需要 5 次或更少。只是擦过的一次撞击仍然可能用完所有迭代。代码此时会停在最后一个安全的时刻，而不把它当作没有碰撞。

---

## 每种方法的代价

保守推进对每对物体要多次重复距离查询，所以当物体移动得太少、不会穿模时，引擎会跳过它。请在你自己的场景中测量代价：

| 方法 | 每对的工作量 | 能处理快速旋转吗？ | 额外的子步？ | 典型用途 |
| --- | --- | --- | --- | --- |
| 离散测试（GJK 或 SAT） | 一次重叠测试 | 不能 | 无 | 慢速或静止的物体 |
| 预测接触 | 一次距离查询和一个接触 | 部分能 | 无 | Unity 的 Continuous Speculative，Box2D v3 和 Jolt 中的小余量 |
| 球体或胶囊体的扫掠 | 一次投射 | 不能 | 可选 | 弹丸、角色控制器，Jolt 中的 LinearCast |
| 保守推进 | 每次迭代一次距离查询 | 能 | 能，对与之相连的物体 | 快速翻滚的碎片，投掷武器 |

一个好的经验法则是：只有当物体一步移动的距离超过其最小半径的一半时，才去搜索碰撞时间：`|v| · dt + |ω| · r_max · dt > 0.5 · r_min`。在大多数场景中，任何时刻只有少数物体移动得这么快，其余物体就不会产生额外的开销。

---

## 常见错误，以及何时不用 CCD

- 与不存在的东西发生接触。预测接触把前方的表面当作一个没有边界的平面。一个快速移动的方块经过门框边缘时，可能会在半空中被这个平面勾住。对于最重要的那几个快速物体，应在物体内部加一个小球体的扫掠。
- 永远不会结束的搜索。当一个快速的球以 `d = 0.5 mm` 的距离沿墙滑动时，每次安全的跳跃可能只有 `t = 0.001`，帧就会卡住。应把每个物体每一步的碰撞搜索限制在 2 到 4 次。然后用离散的方式移动物体，完成剩下的 `dt`。
- 为整个世界做额外的步进。如果一颗手榴弹在 `t = 0.12` 时撞上墙，就没有理由把其他所有物体也倒回那一刻。只对与这个快速物体相接触的物体（即它所在的“岛”）重复这一步，或者先把快速物体与关卡中固定的部分做测试。
- 在更简单的方法就够用的地方使用 CCD。不要把 `800 m/s` 的子弹模拟成刚体。应在每一步从旧位置到新位置投射一条射线（`p_prev → p_curr`），并让重力改变 `v`。这样就能找到途中的每一面墙，开销小得多，也不会唤醒休眠的物体。这还能很容易地让子弹穿过木头或从钢铁上弹开。对于普通的碎片，`0.25 m` 厚的墙已经足够：在 60 Hz 下，速度低于 15 m/s 的东西都跳不过它们。
