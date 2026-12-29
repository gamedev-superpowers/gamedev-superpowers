## 为什么弹簧撑不住一叠箱子

当两个物体重叠时，最简单的修复方法是一根把它们推开的弹簧：`F = k · d - c · v_n`。其中 `d` 是它们重叠的深度，`v_n` 是它们分开的速度，`k` 决定刚度，`c` 决定阻尼。这叫做罚函数弹簧（penalty spring）。它只需三行代码，但只适用于柔软的东西。

假设有一叠十个、每个 `100 kg` 的箱子。它们的总质量是 `1,000 kg`，所以最底层的接触点承受 `9,810 N` 的压力。假设最底层的箱子最多可以陷入地面 `1 mm`（`0.001 m`）：

- 弹簧需要的刚度是 `k = F / d = 9,810 / 0.001 ≈ 9.81 × 10⁶ N/m`。
- 一个 `100 kg` 的箱子挂在这根弹簧上，以 `ω = √(k / m) = √(9.81 × 10⁴) ≈ 313 rad/s` 的角频率振动。
- 半隐式欧拉法（移动物体时常用的方法）只有在 `ω · h < 2` 时才稳定。在 60 Hz（`h = 1/60 s`）下，这个值是 `313 / 60 ≈ 5.22`，超过极限的 2.6 倍多，所以弹簧在每一步都会增加能量，直到整叠箱子爆开。

要让这一根弹簧保持稳定，步长必须短于 `0.006 s`，也就是每帧至少要做 3 个子步。如果箱子只有 10 kg，所需的子步数大约还要再乘以 3。另一条出路是使用更软的弹簧。取 `k ≈ 3 × 10⁵ N/m` 时，整叠箱子在 60 Hz 下是稳定的，但最底层的箱子会陷入地面 `3.3 cm`。

Box2D、Jolt、PhysX 和 Bullet 用的是==约束求解器（constraint solver）==来解决这个问题。不需要猜测刚度。求解器会找出每个接触或关节在这一步中所需的推力，使得之后物体之间不再相互穿入。这个推力是一个冲量，记作 `λ`。

---

## 顺序冲量如何工作

每个接触和每个关节都是一条规则，称为约束。对于接触，规则是 `C(x) ≥ 0`：间隙不能小于零。对于关节，规则是 `C(x) = 0`：两端必须保持在一起。由此可以导出一条关于速度的规则。对于接触，它是 `J · v ≥ 0`：物体接触的地方，不能朝彼此移动。`J`（雅可比矩阵）保存接触的方向，以及在该处的推力会让每个物体转动多少（`r × n`）。

当有 `M` 个接触同时存在时，一次推力会改变其他接触所需的结果：

```text
  J · M⁻¹ · Jᵀ · λ  =  -(J · v_free + b)      约束条件：λ_min ≤ λ ≤ λ_max

  全局矩阵 A = J M⁻¹ Jᵀ 是稀疏的，并且在相互接触的物体之间耦合：

      [ 箱子 3 ]
      ─── λ₂ ────   ← 冲量 λ₂ 改变箱子 2 的速度……
      [ 箱子 2 ]
      ─── λ₁ ────   ← ……这使箱子 1 在 λ₁ 处的速度失效！
      [ 箱子 1 ]
      ─── λ₀ ────
      ═══ 地面 ═
```

在公式中，`M⁻¹` 并不表示接触的数量。它代表逆质量，而 `b` 是下面将解释的一个小修正项。`λ` 的限制决定了接触能做什么：它只能推，不能拉，所以它的下限是 0。

在一般情况下，精确地同时求解所有规则的代价是 `O(M³)`，所以接触数翻倍，耗时就变成八倍。==顺序冲量（sequential impulses）==则便宜得多。求解器算出一个接触的冲量，立即把它施加到两个物体上，然后处理下一个接触。它每个步长对所有接触访问 4 到 10 次，推力会沿着这一叠箱子上下传递。在数学上，这种方法称为投影高斯-赛德尔法（projected Gauss-Seidel，PGS）。

有三个细节让它在游戏中能够工作：

1. 限制总冲量，而不是限制单次修正。第一轮可能推得太用力（`λ = +12`），然后邻居再把它推回来。第三轮必须能够取走其中一部分（`Δλ = -3`，剩下 `λ = +9`），只要总和不低于 0。如果每次修正都必须为正，多余的推力就会留下，整叠箱子就会抖动。
2. 从上一次的结果开始，这称为==热启动（warm starting）==。保存每个接触最终的 `λ`，并在下一帧开始时施加。由接触的角和边构成的 ID 告诉求解器哪个接触是哪一个。静止的箱子堆几乎不变，所以保存下来的 `λ` 几乎是正确的。在一个测试中，十个 1 m 的箱子在 60 Hz 下运行：使用保存的冲量做 8 轮后，重叠还剩 2.6 mm；不使用时，8 轮后剩 18 mm，即使做 40 轮，也还剩 6.6 mm。
3. 修复已经存在的重叠。关于速度的规则做不到这一点。最简单的修复是加上一点速度：`b = -(β / h) · max(d - slop, 0)`。每一步它都会消除重叠的一部分 `β`，并忽略小于某个小深度（即 slop）的重叠。这称为 Baumgarte 稳定化。在剧烈碰撞之后，这部分附加速度看起来像是弹跳。因此有些引擎把它单独分开，只用来移动物体（分裂冲量，split impulses）。XPBD 则采取另一种方式，直接修正位置，在每个子步中使用柔度 `α̃ = α / h²`。

---

## 带摩擦的三维接触求解器

下面的代码求解三维刚体之间的接触。它考虑了旋转，使用热启动，并限制总冲量。摩擦力随表面压紧的程度而增加（库仑摩擦）。接触点本身来自你的碰撞检测。

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    Vec3& operator+=(Vec3 o) { x += o.x; y += o.y; z += o.z; return *this; }
    Vec3& operator-=(Vec3 o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

struct Mat3 {
    float m[3][3]; // 行主序的世界空间逆惯性张量
    Vec3 operator*(Vec3 v) const {
        return {
            m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
            m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
            m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z
        };
    }
};

struct Body {
    Vec3 pos, vel, omega;
    float invMass;   // 静态物体为 0.0f
    Mat3 invInertia; // 静态物体为零矩阵
};

struct ContactConstraint {
    uint32_t bodyA, bodyB;
    Vec3 rA, rB;           // 接触点相对于物体质心的位置
    Vec3 normal;           // 从 A 指向 B 的单位法线
    Vec3 tangent1, tangent2;
    float penetration;     // 重叠时为正
    float friction;        // 组合后的库仑 mu（例如 sqrt(muA * muB)）
    float restitution;     // 弹性系数 [0, 1]

    // 每个步长预先计算一次（在求解器的各次迭代中保持不变）
    float normalMass;
    float tangentMass1, tangentMass2;
    float bias;

    // 按接触特征 ID 跨帧保存的热启动缓存
    float normalImpulse = 0.0f;
    float tangentImpulse1 = 0.0f;
    float tangentImpulse2 = 0.0f;
};

static float computeEffectiveMass(const Body& a, const Body& b, Vec3 rA, Vec3 rB, Vec3 axis) {
    Vec3 rnA = cross(rA, axis);
    Vec3 rnB = cross(rB, axis);
    float k = a.invMass + b.invMass
            + dot(rnA, a.invInertia * rnA)
            + dot(rnB, b.invInertia * rnB);
    return (k > 1e-8f) ? (1.0f / k) : 0.0f;
}

static void applyImpulse(Body& a, Body& b, Vec3 rA, Vec3 rB, Vec3 impulse) {
    a.vel   -= impulse * a.invMass;
    a.omega -= a.invInertia * cross(rA, impulse);
    b.vel   += impulse * b.invMass;
    b.omega += b.invInertia * cross(rB, impulse);
}

void prepareAndWarmStart(std::vector<Body>& bodies,
                         std::vector<ContactConstraint>& contacts,
                         float dt) {
    constexpr float kSlop = 0.005f;       // 允许 5 mm 的重叠，以防止微小抖动
    constexpr float kBaumgarte = 0.2f;    // 每步修复 20% 的穿透
    constexpr float kBounceThresh = 1.0f; // 低于 1 m/s 时，静止接触不产生弹跳

    // 第一遍：在任何缓存冲量改变速度之前，先读取速度。
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];

        c.normalMass   = computeEffectiveMass(a, b, c.rA, c.rB, c.normal);
        c.tangentMass1 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent1);
        c.tangentMass2 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent2);

        Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
        float vn = dot(vRel, c.normal);

        float posBias = (kBaumgarte / dt) * std::max(c.penetration - kSlop, 0.0f);
        float bounce  = (vn < -kBounceThresh) ? (-c.restitution * vn) : 0.0f;
        c.bias = posBias + bounce;
    }

    // 第二遍：施加上一帧的冲量，使起点接近解。
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];
        Vec3 warm = c.normal * c.normalImpulse
                  + c.tangent1 * c.tangentImpulse1
                  + c.tangent2 * c.tangentImpulse2;
        applyImpulse(a, b, c.rA, c.rB, warm);
    }
}

void solveVelocityConstraints(std::vector<Body>& bodies,
                              std::vector<ContactConstraint>& contacts,
                              int iterations) {
    for (int iter = 0; iter < iterations; ++iter) {
        for (auto& c : contacts) {
            Body& a = bodies[c.bodyA];
            Body& b = bodies[c.bodyB];

            // 1. 先沿两个切线方向求解摩擦（限制在库仑锥内）。
            float maxFriction = c.friction * c.normalImpulse;
            Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));

            float dT1 = -dot(vRel, c.tangent1) * c.tangentMass1;
            float oldT1 = c.tangentImpulse1;
            c.tangentImpulse1 = std::clamp(oldT1 + dT1, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent1 * (c.tangentImpulse1 - oldT1));

            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float dT2 = -dot(vRel, c.tangent2) * c.tangentMass2;
            float oldT2 = c.tangentImpulse2;
            c.tangentImpulse2 = std::clamp(oldT2 + dT2, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent2 * (c.tangentImpulse2 - oldT2));

            // 2. 沿接触法线求解不穿透（累积冲量 >= 0）。
            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float vn = dot(vRel, c.normal);
            float dN = (-vn + c.bias) * c.normalMass;

            float oldN = c.normalImpulse;
            c.normalImpulse = std::max(oldN + dN, 0.0f);
            applyImpulse(a, b, c.rA, c.rB, c.normal * (c.normalImpulse - oldN));
        }
    }
}
```
```plain
让物体不再相互陷入，并让它们能弹跳和摩擦。它在物理找到所有两个物体相接触的点之后运行。

1. 对每个点，算出把两个物体推到那里有多费力。这取决于它们的重量，以及它们转动的难易程度。
2. 设定目标。物体不应该靠得更近。如果它们重叠超过 5 mm，也应该稍微分开一点。如果它们以超过每秒 1 米的速度相碰，就应该弹开。
3. 从上一帧的推力开始。在一堆静止不动的东西中，它们几乎已经是正确的。
4. 逐点检查，修正推力。每次修正都会扰动邻居，所以要绕着转几圈。
5. 摩擦力只能承受物体被压紧的程度。接触也只能推，不能拉。
```

> [!TIP] 子步比额外的迭代更有用
> 一个步长内的所有迭代都使用该步开始时的力臂 `rA` 和 `rB`。子步会重新计算它们。在短的步长内，重力也使物体移动得少得多：位移与 `dt` 的平方成正比。在提出这一想法的论文中，一块布料每帧耗时 12.4 ms（30 次迭代），而使用 30 个子步、每个子步 1 次迭代时耗时 13.5 ms，而且后者的拉伸要小得多。正因为如此，Box2D v3 和 XPBD 都使用子步。参见 [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf)。

---

## 每种求解器的代价

在上面的代码中，一个接触占用 108 字节，所以 `1,000` 个接触点大约需要 108 KB，可以放进桌面 CPU 的 L2 缓存。至于实测时间，Box2D 的作者在一台 AMD 7950X 上、用四个工作线程，运行了一个由 5,050 个箱子组成、有 14,950 对接触的金字塔。使用 AVX2（一次处理八个数字的指令）时，一个步长耗时 0.90 ms；不使用时为 1.91 ms。参见 [SIMD Matters](https://box2d.org/posts/2024/08/simd-matters/)。

在下表中，`M` 是接触的数量，`N` 是物体的数量，`k` 是迭代次数，`s` 是子步数。质量比是指较重的物体与它所压着的较轻物体之间的比值。

| 求解器类别 | 每步代价 | 质量比的限制 | 典型设置 | 使用者 |
| --- | --- | --- | --- | --- |
| 罚函数弹簧 | `O(M)` | 由步长决定，而不是求解器 | 许多子步，弹簧越硬需要越多 | 柔软的垫子、车轮 |
| 顺序冲量（PGS） | `O(k · M)` | 约 10:1 以内表现良好 | Unity 中为 6 次位置迭代和 1 次速度迭代；Godot 的 Jolt 中为 10 次速度步和 2 次位置步 | Box2D v2、Bullet、Jolt、PhysX |
| 带子步的 PGS、TGS、XPBD | `O(s · k · M)` | 同样代价下优于 PGS，但仍非无限 | Box2D v3 中为 4 个子步 | Box2D v3、PhysX TGS |
| 直接求解器、Featherstone（ABA） | 对于树状连接的物体为 `O(N)`，一般情况下为 `O(M³)` | 精确，因此求解器不设限制 | 一次遍历 | 机器人、布娃娃、载具 |

为了观察质量比的作用，在 60 Hz 下，把一个 5 kg 的箱子放在一个较重的箱子下面进行测试。在 50 kg 时，8 次迭代留下 2.4 mm 的重叠，而 4 个子步、每步 2 次迭代则留下 0.8 mm。在 100 kg 时分别为 4.1 mm 和 1.7 mm。在 500 kg 时两者都失败了：轻的箱子被压碎，或者被甩出去。

这里，数据在内存中如何排布，比算术更重要。内层循环一直在读取 `bodies[c.bodyA]` 和 `bodies[c.bodyB]`。如果一个 `Body` 还包含变换、网格指针和碰撞标志，它就会占用 `256+ 字节`，而 CPU 加载的大部分内容都用不到。在循环之前，只把 `{vel, omega, invMass, invInertia}` 复制到一个 `SolverBody` 数组中，每个物体占用 `64 字节`，也就是一条缓存行。彼此不接触的一组物体称为岛（island）。每个岛都可以在各自的工作线程上独立求解，无需加锁。

---

## 常见错误，以及何时该换用其他方法

- 限制每次修正（`dN = max(dN, 0)`），而不是限制总量。求解器就无法收回过强的推力，于是箱子堆会抖动，并从地面弹起。
- 轻的物体上压着重的物体，比如一个 `5 kg` 的箱子上放着 `1,000 kg` 的坦克。每次迭代只能移动负载的一小部分，所以 8 次迭代远远不足以让箱子承受住它，坦克就会穿进去。应使用子步，或者让求解器中两个质量更接近。对于布娃娃和起重机，有一些求解器把所有相连的物体视为一个系统，例如 Featherstone 的方法。
- 修复重叠过快。`kBaumgarte` 大于 `0.3` 而又没有分裂冲量时，深度重叠的物体会被猛地弹开。应把它保持在 `0.1` 到 `0.2` 之间，slop 取 2 到 5 mm。分裂冲量，或者单独的位置修正通道（NGS），可以避免这个问题。
- 把冲量用到了错误的接触上。当两个物体已经相互滑开，或者以其他的角相接触时，上一帧的 `normalImpulse` 会给它们一次冲击。应根据接触的角和边的 ID 来匹配保存的冲量，并丢弃不再匹配的冲量。
- 在不需要求解器的地方使用它。玩家角色应使用沿墙滑动的扫掠来移动，因为这样更容易控制。抛射物的弧线、简单的门和电梯都有精确且便宜得多的公式。
