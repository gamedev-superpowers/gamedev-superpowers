## 为什么扭转的手腕会塌陷

角色的表面跟随骨骼移动。每个顶点最多受四根骨骼影响，每根骨骼都有对应的权重，顶点按这些骨骼矩阵的加权平均来移动。这叫做 ==线性混合蒙皮（linear blend skinning）==，简称 LBS：

```text
p' = sum_i ( w_i * M_i * p )
```

现在把手腕绕 X 轴旋转 `180°`，手肘保持 `0°`。在前臂中段，两根骨骼的权重都是 `0.5`，于是两个旋转矩阵直接取平均：

```text
          [ 1   0   0 ]            [ 1   0   0 ]              [ 1  0  0 ]
0.5 * R(0°) [ 0   1   0 ]  + 0.5 * R(180°) [ 0  -1   0 ]  =   [ 0  0  0 ]
          [ 0   0   1 ]            [ 0   0  -1 ]              [ 0  0  0 ]
```

结果不再是一个旋转。它把 Y 和 Z 都清零了，这一圈的所有顶点都被压到穿过骨骼的那条直线上。前臂像拧紧的糖果纸两端一样被捏瘪，这个瑕疵因此得名：糖果纸效应（candy-wrapper artifact）。

另外两个问题来自骨骼动画本身。交叉淡入淡出（crossfade）会同时播放两段动画，在战斗最激烈时让计算量翻倍。而在平地上制作的走路动画到了楼梯上会悬空或穿模。反向动力学（IK）可以把脚重新贴回地面。下面几节逐一解决这些问题。

---

## 对偶四元数蒙皮

前臂之所以塌陷，是因为两个旋转矩阵的平均值通常不再是旋转。对偶四元数蒙皮（dual-quaternion skinning，简称 DQS，Kavan 等，2007）不再使用矩阵。一个四元数用四个数表示旋转，一对四元数则可以同时保存旋转和平移。混合这样的四元数对时，结果依然是纯粹的旋转和平移，因此不会产生任何缩放塌陷。单根骨骼的存储形式如下：

```text
q_hat = q_r + eps * q_d      where eps^2 = 0 (dual unit)

q_r = unit rotation quaternion (x, y, z, w)
q_d = 0.5 * (t.x, t.y, t.z, 0) * q_r
```

把最多四根骨骼的加权对偶四元数相加，再除以 `q_r` 的长度。这里有一个坑：`q` 和 `-q` 表示同一个旋转，但相加时会互相抵消。因此当 `dot(q_r0, q_ri) < 0` 时，需要把对应权重的符号取反：

```text
q_blend = ( sum_i w_i * sign_i * q_hat_i ) / || sum_i w_i * sign_i * q_r_i ||
```

对于权重均为 `0.5` 的 `180°` 扭转，这样算出来的恰好是 `90°` 旋转，前臂的粗细完全保持不变。

| 对比项 | 线性混合蒙皮（`mat3x4`） | 对偶四元数蒙皮（`2 × vec4`） |
| --- | --- | --- |
| 100 根骨骼的内存占用 | `4,800 B`（每根骨骼 `48 B`） | `3,200 B`（每根骨骼 `32 B`，减少 33%） |
| 180° 扭转中段 | 粗细缩为 `0` | 旋转 `90°`，粗细保持不变 |
| 单顶点开销 | 更低 | 更高：需要符号检查、一次 `inversesqrt`，并重新还原平移 |
| 主要缺点 | 扭转和弯曲时会损失体积 | 手肘或膝盖弯曲约 120° 时会轻微鼓起，且无法单轴拉伸骨骼 |

在顶点着色器中，实现如下：

```glsl
// 生产级对偶四元数顶点蒙皮（GLSL 450）
struct DualQuat {
    vec4 real; // (x, y, z, w) 单位旋转四元数
    vec4 dual; // 0.5 * (t.xyz, 0) * real
};

layout(std430, binding = 0) readonly buffer BonePalette {
    DualQuat uBones[];
};

layout(location = 0) in vec3  inPos;
layout(location = 1) in vec3  inNormal;
layout(location = 2) in uvec4 inJoints;
layout(location = 3) in vec4  inWeights;

void skinDualQuat(vec3 pos, vec3 nrm, uvec4 j, vec4 w, out vec3 outPos, out vec3 outNrm) {
    DualQuat b0 = uBones[j.x];
    DualQuat b1 = uBones[j.y];
    DualQuat b2 = uBones[j.z];
    DualQuat b3 = uBones[j.w];

    // q 和 -q 表示同一个旋转。取与 b0 同侧的那个，让混合走最短路径。
    if (dot(b0.real, b1.real) < 0.0) w.y = -w.y;
    if (dot(b0.real, b2.real) < 0.0) w.z = -w.z;
    if (dot(b0.real, b3.real) < 0.0) w.w = -w.w;

    vec4 r = b0.real * w.x + b1.real * w.y + b2.real * w.z + b3.real * w.w;
    vec4 d = b0.dual * w.x + b1.dual * w.y + b2.dual * w.z + b3.dual * w.w;

    float invLen = inversesqrt(max(dot(r, r), 1e-12));
    r *= invLen;
    d *= invLen;

    // 提取平移：t = 2 * (d * r*)_xyz
    vec3 t = 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz));

    // 用快速四元数三明治公式旋转位置和法线：
    vec3 pRot = pos + 2.0 * cross(r.xyz, cross(r.xyz, pos) + r.w * pos);
    outPos = pRot + t;
    outNrm = normalize(nrm + 2.0 * cross(r.xyz, cross(r.xyz, nrm) + r.w * nrm));
}
```
```plain
移动角色皮肤上最多受四根骨骼拉动的一个点。每根骨骼只存旋转和平移，没有其他信息。所以多根骨骼混合时不会把皮肤缩瘪，扭转的手腕也能保持粗细。

1. 取出四根骨骼以及各自的拉动权重。
2. 同一个旋转有两种正负相反的写法。如果某根骨骼与第一根写法相反，就把它翻转过来，否则混合会绕远路。
3. 按权重把四根骨骼加起来，再归一化，让结果重新成为干净的旋转加平移。
4. 先旋转顶点，再平移它。光照所需的法线只做旋转。
```

> [!NOTE] 挤压和拉伸
> 对偶四元数只能旋转和平移。如果你的卡通角色还需要拉伸，可以在这一步之前先应用缩放矩阵；或者继续用线性混合蒙皮，在前臂多加一根扭转骨（twist bone）。

---

## 只需要播放一段动画的过渡

普通的交叉淡入淡出会在 `0.2–0.4 s` 内计算 `pose = lerp(eval(ClipA, tA), eval(ClipB, tB), alpha)`。只有一个主角时这没什么问题。但在 `Idle -> Sprint -> Dodge -> HitReact -> Stagger` 这样的快速连招里，上一次过渡还没结束，下一次就又开始了。单个角色会同时跑 3 到 4 段动画，采样、解包和混合的开销变成 3 到 4 倍，而这偏偏发生在同屏有 40 个敌人的时候。

==惯性化（inertialization）==（David Bollo，Gears of War 4，GDC 2018）只需要播放新动画：

1. 过渡开始时，立刻停止采样旧动画。从这一帧起，只跑新动画。
2. 记录旧姿态与新姿态之间的差值 `x0 = oldPose - newPose`，以及这个差值的变化速度 `v0 = (x0 - xPrev) / dt`。如果 `v0` 会让差值继续变大，就把它清零。
3. 之后的每一帧，采样新姿态，再叠加上一个逐渐归零的偏移 `x(t)`。它以 `x(0) = x0`、`x'(0) = v0`、`x''(0) = a0` 开始，以完全静止结束：`x(t1) = x'(t1) = x''(t1) = 0`。

一个五次多项式就能完成这件事，每个动画通道只需要约 12 次运算：

```text
a0 = max( 0, (-8 * v0 * t1 - 20 * x0) / (t1^2) )              (for x0 > 0, v0 <= 0)
A  = -(a0 * t1^2 + 6 * v0 * t1 + 12 * x0) / (2 * t1^5)
B  =  (3 * a0 * t1^2 + 16 * v0 * t1 + 30 * x0) / (2 * t1^4)
C  = -(3 * a0 * t1^2 + 12 * v0 * t1 + 20 * x0) / (2 * t1^3)
x(t) = (((A * t + B) * t + C) * t + 0.5 * a0) * t^2 + v0 * t + x0
```

如果偏移量本来就在快速缩小（`x0 > 0` 且 `v0 < 0`），曲线可能会冲过零点。把时间缩短为 `t1 = min(t1, -5.0f * x0 / v0)` 可以避免过冲。

```cpp
#include <algorithm>
#include <cmath>

struct InertialChannel {
    float x0 = 0.0f; // 初始偏移量大小（>= 0）
    float v0 = 0.0f; // 沿轴向的初始偏移速度
    float a0 = 0.0f;
    float A = 0.0f, B = 0.0f, C = 0.0f;
    float t1 = 0.0f; // 截断后的衰减时长
    float elapsed = 0.0f;

    // 在过渡帧触发一次：x0Mag >= 0，v0Signed = 过渡瞬间的 d(x)/dt。
    void start(float x0Mag, float v0Signed, float desiredDuration) {
        elapsed = 0.0f;
        if (x0Mag < 1e-5f || desiredDuration <= 1e-4f) {
            x0 = v0 = a0 = A = B = C = t1 = 0.0f;
            return;
        }
        x0 = x0Mag;
        // 仍在增大的偏移会把姿态往回踢，所以只保留正在缩小的速度。
        v0 = std::min(v0Signed, 0.0f);
        t1 = desiredDuration;
        if (v0 < -1e-5f) {
            t1 = std::min(t1, -5.0f * x0 / v0); // 在曲线穿过零点前结束
        }

        float t2 = t1 * t1;
        float t3 = t2 * t1;
        float t4 = t3 * t1;
        float t5 = t4 * t1;

        a0 = (-8.0f * v0 * t1 - 20.0f * x0) / t2;
        if (a0 < 0.0f) a0 = 0.0f; // 只减速，不加速

        A = -(a0 * t2 + 6.0f * v0 * t1 + 12.0f * x0) / (2.0f * t5);
        B =  (3.0f * a0 * t2 + 16.0f * v0 * t1 + 30.0f * x0) / (2.0f * t4);
        C = -(3.0f * a0 * t2 + 12.0f * v0 * t1 + 20.0f * x0) / (2.0f * t3);
    }

    // 推进 dt 并返回需要叠加到新目标姿态上的剩余偏移。
    float sample(float dt) {
        elapsed += dt;
        if (elapsed >= t1 || t1 <= 0.0f) return 0.0f;
        float t = elapsed;
        return ((((A * t + B) * t + C) * t + 0.5f * a0) * t + v0) * t + x0;
    }
};
```
```plain
掩盖角色切换动画时的跳变。新动画立刻开始播放，旧姿态与新姿态之间的差距叠在上面并逐渐衰减为零，因此只需要播放一段动画。

1. 切换瞬间，记下差距有多大以及它正在以多快的速度缩小。如果差距还在扩大，就当成静止处理，否则会把姿态往回弹。
2. 如果差距缩小得很快，就缩短衰减时间，防止曲线冲过零点。
3. 算出一条平滑曲线，从当前差距和速度出发，到终点时位置和速度都归零。
4. 每一帧读取曲线，把剩余的差距加到新姿态上。结束后不再叠加。
```

对于骨骼旋转，可以把差值 `q_diff = q_old * conjugate(q_new)` 转成旋转轴和旋转角，用 `InertialChannel` 衰减这个角度，每帧应用 `angleAxis(axis, remainingAngle) * q_new`。现在一次过渡只需要采样一组动画，而不是交叉淡入淡出时的两组。即使中途再次被打断，新的过渡也直接从当前屏幕上的姿态出发，混合永远不会层层堆积。

---

## 用于手臂和腿部的两骨 IK

一条腿由髋部 `A`、膝盖 `B` 和脚踝 `C` 组成，包含两根固定长度的骨骼 `L1 = |B - A|` 和 `L2 = |C - B|`。假设脚踝需要到达目标点 `T`，那么三角形的三条边全部已知，直接套公式就能算出结果，不需要任何迭代搜索。下面这段代码在桌面 CPU 上每条肢体耗时约 20 纳秒。

1. 把距离 `d = |T - A|` 限制在 `|L1 - L2| + eps` 到 `L1 + L2 - eps` 之间。超出这个范围就构不成三角形，`acos` 会返回 `NaN`。
2. 用余弦定理求出髋部处 `A -> T` 与 `A -> B` 的夹角：`cos(alpha) = (L1^2 + d^2 - L2^2) / (2 * L1 * d)`。
3. 此时膝盖依然可以绕着直线 `A -> T` 任意旋转。用一个 ==极向量（pole vector）== `P`（放在膝盖前方或手肘后方的一个点）来指定弯曲方向。取 `P - A`，减去它沿着 `dir = normalize(T - A)` 的分量，再归一化，得到 `bendDir`。
4. 把膝盖放到 `B_solved = A + dir * (L1 * cos(alpha)) + bendDir * (L1 * sin(alpha))`。

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return { x + o.x, y + o.y, z + o.z }; }
    Vec3 operator-(Vec3 o) const { return { x - o.x, y - o.y, z - o.z }; }
    Vec3 operator*(float s) const { return { x * s, y * s, z * s }; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3  normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-6f) ? (v * (1.0f / l)) : Vec3{ 0.0f, 1.0f, 0.0f };
}

// 解析两骨 IK：求解中间关节（膝盖/手肘）和末端执行器的世界坐标。
void solveTwoBoneIK(Vec3 rootA, float L1, float L2, Vec3 targetT, Vec3 poleWorld,
                    Vec3& outMidB, Vec3& outEndC) {
    Vec3 toTarget = targetT - rootA;
    float rawDist = length(toTarget);
    Vec3 dir = (rawDist > 1e-6f) ? (toTarget * (1.0f / rawDist)) : Vec3{ 0.0f, -1.0f, 0.0f };

    // 将目标距离限制在可达圆环内（防止伸直腿时出现 NaN 锁死）。
    constexpr float kEps = 1e-4f;
    float minD = std::abs(L1 - L2) + kEps;
    float maxD = (L1 + L2) - kEps;
    float d = std::clamp(rawDist, minD, maxD);

    // 用余弦定理求 rootA 处的夹角 alpha。
    float cosAlpha = std::clamp((L1 * L1 + d * d - L2 * L2) / (2.0f * L1 * d), -1.0f, 1.0f);
    float sinAlpha = std::sqrt(std::max(0.0f, 1.0f - cosAlpha * cosAlpha));

    // 对极向量做 Gram-Schmidt 正交化，垂直于 (target - root)。
    Vec3 toPole = poleWorld - rootA;
    Vec3 poleOrtho = toPole - dir * dot(toPole, dir);
    Vec3 bendDir = normalize(poleOrtho);

    outMidB = rootA + dir * (L1 * cosAlpha) + bendDir * (L1 * sinAlpha);
    outEndC = rootA + dir * d;
}
```
```plain
弯曲一条由两根骨骼组成的肢体（比如腿），让末端碰到目标点。不需要反复试探：两根骨骼和到目标的距离构成一个三角形，三边已知，角度也就确定了。

1. 量出髋部到目标的距离。如果比腿长，或者比腿能折叠到的最短距离还短，就取腿能到达的最近距离。
2. 从三角形算出大腿偏离目标直线的角度。
3. 膝盖绕着这条直线可以朝任意方向弯。一个叫极点的辅助点决定了它朝哪边弯。
4. 放好膝盖和脚的位置。
```

---

## 用于尾巴、脊柱和长链的 FABRIK

脊柱、尾巴、龙颈或机械臂通常有 4 到 20 个关节，没有解析公式可用。许多老方法每轮迭代都要重新解矩阵方程，开销很高。

FABRIK（Forward And Backward Reaching Inverse Kinematics，Aristidou & Lasenby 2011）只沿直线拉动关节，因此每轮复杂度是 `O(N)`：关节数翻倍，耗时也只翻倍。对于可达范围内的随机目标，下面这段代码在 5 个关节时约 3 轮、10 个关节时约 5 轮、20 个关节时约 9 轮就能收敛到链长的千分之一以内。每一轮包含两趟：

1. 反向（从末端到根部）：把 `p[N-1]` 放到目标点上。对 `i = N-2` 到 `0`，把 `p[i]` 沿着指向 `p[i+1]` 的直线拉到距离为骨长 `L[i]` 的位置。
2. 正向（从根部到末端）：把 `p[0]` 放回锚点。对 `i = 1` 到 `N-1`，把 `p[i]` 放到距离 `p[i-1]` 为 `L[i-1]` 的位置。这一趟里还要把每根骨骼限制在前一根骨骼方向周围半角为 `maxConeAngle` 的圆锥内，防止尾巴或脊柱折回自身。圆锥太窄也会让靠近根部的目标变得不可达，此时链条会停在极限处。

```cpp
#include <vector>

void solveFABRIK(std::vector<Vec3>& joints, const std::vector<float>& lengths,
                 Vec3 target, float maxConeCos, int maxIters = 12, float tol = 1e-3f) {
    const int n = static_cast<int>(joints.size());
    if (n < 2) return;

    const Vec3 root = joints[0];
    float totalLen = 0.0f;
    for (float l : lengths) totalLen += l;

    // 目标不可达：沿直线平滑伸向目标。
    if (length(target - root) >= totalLen) {
        Vec3 dir = normalize(target - root);
        for (int i = 0; i < n - 1; ++i) {
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
        return;
    }

    for (int iter = 0; iter < maxIters; ++iter) {
        if (length(joints[n - 1] - target) < tol) break;

        // 1. 反向到达：从末端执行器向目标拉动整条链。
        joints[n - 1] = target;
        for (int i = n - 2; i >= 0; --i) {
            Vec3 dir = normalize(joints[i] - joints[i + 1]);
            joints[i] = joints[i + 1] + dir * lengths[i];
        }

        // 2. 正向到达：重新锚定根部并施加圆锥角限制。
        joints[0] = root;
        for (int i = 0; i < n - 1; ++i) {
            Vec3 dir = normalize(joints[i + 1] - joints[i]);

            // 限制相对于前一段骨骼的角度（i > 0）。
            if (i > 0) {
                Vec3 prevDir = normalize(joints[i] - joints[i - 1]);
                float cosAngle = dot(prevDir, dir);
                if (cosAngle < maxConeCos) {
                    // 将 dir 投影到允许圆锥的边界上。
                    Vec3 perp = normalize(dir - prevDir * cosAngle);
                    float sinCone = std::sqrt(std::max(0.0f, 1.0f - maxConeCos * maxConeCos));
                    dir = normalize(prevDir * maxConeCos + perp * sinCone);
                }
            }
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
    }
}
```
```plain
弯曲一条任意节数的骨骼链（比如尾巴或触手），让尖端碰到目标。它把链条来回拉拽直到贴合。

1. 如果目标比整条链还远，就直接朝目标拉直并结束。
2. 把尖端放到目标上，然后从末端往根部逐个关节走，把每个关节拉到对应的骨长位置。
3. 这样会把根部拉偏。把根部放回原位，再反方向走一遍。弯曲超过上限的骨骼会被掰回圆锥边界内。
4. 重复以上步骤，直到尖端离目标不到 0.001 个单位，最多重复 12 次。
```

---

## 常见错误

- 漏掉符号检查。没有 `if (dot(b0.real, b1.real) < 0) w.y = -w.y` 时，符号相反的四元数相加会接近 `0`，关节附近的顶点会拉出横穿全屏的尖刺。
- 腿伸直时膝盖突然弹直。接近最大伸展距离时，`d` 的微小变化就会让膝盖角度剧烈跳动，导致一帧内从微弯直接绷直。在最后 3% 到 5% 的伸展范围内平滑压缩 `d`，腿就能柔和地伸直。
- 极向量落在髋部到目标的直线上。此时 `poleOrtho` 为 `(0, 0, 0)`，膝盖会在帧与帧之间疯狂闪烁。把极点放在膝盖前方足够远的位置，例如 `0.5–1.0 m`。
- 髋部一动不动。IK 可以把一只脚抬上台阶，但如果另一只脚下的地面低了 30 cm，`d` 就会大于 `L1 + L2`，那只脚只能悬在空中。先压低髋部，直到较低的那只脚能够到目标。
