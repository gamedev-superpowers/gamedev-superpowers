## 为什么欧拉角在三维中会出问题

三个角度 `(yaw, pitch, roll)`（偏航、俯仰、翻滚）是一种简单的方式，用来记录角色或相机朝向哪里。只要俯仰角不指向正上方，它们就能正常工作。一旦俯仰角到达正上方，就会失去一种转动的方式。

以常见的顺序 `R = R_z(psi) * R_y(theta) * R_x(phi)` 为例，偏航为 `psi`，俯仰为 `theta`，翻滚为 `phi`。当这三个角随时间变化时，物体会以某种速度绕某个轴转动。这就是它的角速度 `omega`。矩阵 `J`（雅可比矩阵）说明了 `omega` 如何由三个角的变化速度得到：

```text
omega = J(theta, psi) * [ dphi/dt, dtheta/dt, dpsi/dt ]^T

        [ cos(psi)*cos(theta)   -sin(psi)   0 ]
J     = [ sin(psi)*cos(theta)    cos(psi)   0 ]
        [     -sin(theta)           0       1 ]

det(J) = cos(theta)
```

有三件事会出错。前两件发生在俯仰角 `theta` 接近 `±90°` 时：

1. 丢失一个轴。当 `theta = +90°` 时，`cos(theta) = 0`，因此 `det(J) = 0`。第一列变成 `[0, 0, -1]^T`，第三列是 `[0, 0, +1]^T`，于是翻滚和偏航绕的是世界中的同一个轴。三种转动方式只剩两种。这就是==万向节锁（gimbal lock）==。
2. 在极点附近，角度变化会失控。要得到某个确定的 `omega`，需要的三个角的变化速度，反推时要除以 `cos(theta)`。当 `theta = 89.5°` 时，`1 / cos(89.5°) = 114.6`。于是一个温和的、绕水平轴的 `1°/s` 转动，可能需要翻滚和偏航都达到 `114.6°/s`，因此当相机和飞机几乎正对上方时，它们会猛地转过去。
3. 两个朝向之间的路径会弯曲。如果逐个混合这三个角，物体就不会走最短的路。一个从一个好姿态转到另一个好姿态的炮塔，中途会下沉并翻滚。

单位四元数没有这种会让某个轴消失的地方。它们用四个数代替三个数，每个朝向都成为四维空间中单位球面上的一个点，记作 `S^3`。

---

## 单位四元数及其如何旋转向量

四元数 `q = w + xi + yj + zk` 存储为 `(x, y, z, w)`，或者存储为一个数加一个向量，即 `(w, v)`，其中 `v = (x, y, z)`。它代表绕长度为 1 的轴 `u` 旋转角度 `theta`，并且存储的是这个角度的一半：

```text
q = [ cos(theta / 2),  u * sin(theta / 2) ]
||q||^2 = w^2 + x^2 + y^2 + z^2 = 1
```

两个四元数 `p = (p_w, p_v)` 和 `q = (q_w, q_v)` 按照 Hamilton 法则相乘：

```text
p * q = ( p_w * q_w - dot(p_v, q_v),
          p_w * q_v + q_w * p_v + cross(p_v, q_v) )
```

要旋转向量 `v`，把它写成四元数 `(0, v)`，然后左乘 `q`、右乘 `q` 的逆：

```text
v' = q * (0, v) * q^-1
```

因为 `||q|| = 1`，所以逆只需翻转三个符号：`q^-1 = q* = (w, -x, -y, -z)`。既不需要除法，也不需要求逆矩阵。两次乘法各自加上一半的角度，合起来就把向量旋转了完整的 `theta`。结果的第一个分量会再次变为零，剩下的就是一个普通的向量。

### 更短的形式

按展开写出，`q * (0, v) * q*` 需要两次完整的四元数乘法，即 32 次乘法和 24 次加法。经过一些代数变换，可以缩减为 15 次乘法和 15 次加法。对于单个向量来说，这比先构造一个 3×3 矩阵的工作量更少：

```text
t  = 2 * cross(q.xyz, v)
v' = v + q.w * t + cross(q.xyz, t)
```

| 操作 | 乘法次数 | 加法次数 | 存储 | 最适合 |
| --- | --- | --- | --- | --- |
| 旋转 1 个向量（更短的形式） | 15 | 15 | 16 B（`float4`） | 每个物体一个点，一根骨骼或一个关节 |
| 转换为 3×3 矩阵后旋转 `N` 个向量 | 15 + 9N | 12 + 6N | 36 B（`mat3`） | 蒙皮，或者 `N >= 3` 的批量 |
| 合并两个旋转（四元数或 `mat3`） | 16 或 27 | 12 或 18 | 16 B 或 36 B | 有 `50–200` 个关节的骨架 |

---

## 每个朝向对应两个四元数

因为 `q` 存储的是一半的角度，所以把四个分量全部取反，得到的是：

```text
-q = [ -cos(theta / 2), -u * sin(theta / 2) ]
   = [  cos((theta + 2*pi) / 2),  u * sin((theta + 2*pi) / 2) ]
```

这相当于旋转了 `theta + 360°`，最终得到的朝向相同。旋转向量时，两个负号会相互抵消：`(-q) * v * (-q)* = (-1)^2 * (q * v * q*) = q * v * q*`。因此，每个朝向都对应两个四元数 `q` 和 `-q`，它们位于球面的两侧。这称为==双覆盖（double cover）==。

对于单个姿态，存储哪一个都没有区别。但对于混合来说，就有区别了。假设关键帧 `A` 位于 `0°`（`q_a = [1, 0, 0, 0]`），关键帧 `B` 位于 `10°`，但导出工具把 `B` 存在了球面的另一侧，即 `-q_b ≈ [-0.996, -0.087, 0, 0]`。

- 它们的点积为 `dot(q_a, -q_b) = -0.996 < 0`。
- 从 `q_a` 到 `-q_b` 的路径在球面上长 `175°`，而骨骼会转动两倍的距离。本该只转 `10°` 的地方，它却沿着较长的方向转了 `350°`。

> [!WARNING] 每次混合之前都要检查符号
> 在 SLERP、NLERP 或对多个姿态做加权求和之前，先检测 `dot(q0, q1) < 0.0f`。如果为负，就把 `q1` 的四个分量全部取反。如果混合的不止两个，就要把每一个与第一个，或者与权重最大的那一个进行比较。

---

## SLERP 与 NLERP：速度与代价

一旦 `q0` 和 `q1` 位于同一侧（`cosTheta = dot(q0, q1) >= 0`），就有两种常用方法，用 `t`（取值在 `[0, 1]` 之间）来混合它们：

1. ==SLERP==，即球面线性插值（spherical linear interpolation），以恒定的转动速度沿着它们之间的弧线前进：
   `slerp(q0, q1, t) = (sin((1 - t) * omega) * q0 + sin(t * omega) * q1) / sin(omega)`，其中 `omega = acos(cosTheta)`。
2. NLERP，即归一化线性插值（normalized linear interpolation），取它们之间的直线，然后把长度重新设为 1：
   `nlerp(q0, q1, t) = normalize((1 - t) * q0 + t * q1)`。

两者沿着同样的路径转动物体，只是速度不同。在 `t = 0.5` 附近，NLERP 略快，而在两端则略慢。

| `q0` 与 `q1` 之间的转角 | NLERP 的最大误差 |
| --- | --- |
| `10°`（在 `S^3` 上 `omega = 5°`） | `0.001°` |
| `30°`（在 `S^3` 上 `omega = 15°`） | `0.03°` |
| `60°`（在 `S^3` 上 `omega = 30°`） | `0.27°` |
| `120°`（在 `S^3` 上 `omega = 60°`） | `2.2°` |
| `170°`（在 `S^3` 上 `omega = 85°`） | `6.8°` |

SLERP 需要一次 `acos`、三次 `sin` 调用和一次除法。NLERP 只需要一次平方根和一次除法。该用哪一种，取决于两个姿态相隔多远：

- 每秒 30 到 60 个关键帧的动画。相邻关键帧很少相差超过 `15°–30°`，此时 NLERP 的误差小于 `0.1°`，没有人能看出来。当你把若干姿态加起来并在最后归一化一次时，顺序无关紧要（`A + B + C`），但对于一串 SLERP 来说就不成立了。
- 相机轨道以及超过 `60°` 的转动。当各点相距很远，或者速度变化会被看出来时，就使用 SLERP，或者使用与它很接近的多项式。

---

## C++ 中的四元数运算

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>

struct Vec3 {
    float x, y, z;
};

struct Quat {
    float x, y, z, w; // 标量放在最后：与 SIMD（SSE/NEON）和 GLSL vec4 的布局一致。
};

inline Vec3 cross(Vec3 a, Vec3 b) {
    return { a.y * b.z - a.z * b.y,
             a.z * b.x - a.x * b.z,
             a.x * b.y - a.y * b.x };
}

inline float dot(Quat a, Quat b) {
    return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}

inline Quat normalize(Quat q) {
    float lenSq = dot(q, q);
    if (lenSq <= 1e-12f) return { 0.0f, 0.0f, 0.0f, 1.0f };
    float invLen = 1.0f / std::sqrt(lenSq);
    return { q.x * invLen, q.y * invLen, q.z * invLen, q.w * invLen };
}

// Hamilton 乘积：先应用 b，再应用 a。
inline Quat mul(Quat a, Quat b) {
    return {
        a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
    };
}

// 快速的夹心乘积：v' = q * (0, v) * q*（15 次乘法，15 次加法）。
inline Vec3 rotateVec(Quat q, Vec3 v) {
    Vec3 qv{ q.x, q.y, q.z };
    Vec3 c1 = cross(qv, v);
    Vec3 t{ 2.0f * c1.x, 2.0f * c1.y, 2.0f * c1.z };
    Vec3 c2 = cross(qv, t);
    return {
        v.x + q.w * t.x + c2.x,
        v.y + q.w * t.y + c2.y,
        v.z + q.w * t.z + c2.z
    };
}

// 最短路径的 NLERP：快速、可交换，适合多骨骼动画混合。
inline Quat nlerp(Quat a, Quat b, float t) {
    if (dot(a, b) < 0.0f) {
        b = { -b.x, -b.y, -b.z, -b.w };
    }
    float s = 1.0f - t;
    return normalize({
        s * a.x + t * b.x,
        s * a.y + t * b.y,
        s * a.z + t * b.z,
        s * a.w + t * b.w
    });
}

// 最短路径的 SLERP：恒定角速度，小角度时回退到 NLERP。
inline Quat slerp(Quat a, Quat b, float t) {
    float cosTheta = dot(a, b);
    if (cosTheta < 0.0f) {
        b = { -b.x, -b.y, -b.z, -b.w };
        cosTheta = -cosTheta;
    }

    // 限制在 [0, 1] 内，以防 acos(1.0000001f) 得到 NaN；在角度接近零时回退到 NLERP，
    // 因为那里 1 / sin(omega) 会丢失精度。
    if (cosTheta > 0.9995f) {
        return nlerp(a, b, t);
    }

    cosTheta = std::clamp(cosTheta, 0.0f, 1.0f);
    float omega = std::acos(cosTheta);
    float invSin = 1.0f / std::sin(omega);
    float wa = std::sin((1.0f - t) * omega) * invSin;
    float wb = std::sin(t * omega) * invSin;

    return {
        wa * a.x + wb * b.x,
        wa * a.y + wb * b.y,
        wa * a.z + wb * b.z,
        wa * a.w + wb * b.w
    };
}
```
```plain
用四个数代替三个角度来转动物体的基本工具。

1. 让这四个数保持长度为一。小的舍入误差会累积，多次迭代之后，转动还会改变物体的大小。
2. 把两个四元数相乘，得到一次同时完成两者的转动，即先后做两次转动。
3. 旋转一个点时，使用一个只需两次叉乘的短公式。
4. 从一个转动到另一个转动有两种方法。快的那种混合这些数，再修正长度，中间略快一些。精确的那种则保持匀速。
5. 同一个转动可以用两种方式写出。两个函数都会在需要时翻转其中一个，使运动走最短的路。
```

---

## 把切线框架打包进 8 个字节

法线贴图需要每个顶点上的三个方向：法线、切线和副切线。三个 `float3` 每个顶点占 36 字节。一个法线（`float3`）加上带符号的切线（`float4`），占 28 字节。在一个有 500 万个顶点的场景中，每一次用到法线的遍历都要读取 140–180 MB。

这三个方向两两垂直，因此它们合在一起就是一个旋转，而一个旋转正好可以装进一个四元数。当网格的 UV 是镜像的时候，切线框架也会被镜像，而一个称为手性（handedness，`+1` 或 `-1`）的符号会记录这一点。因此，把 `[T, handedness * B, N]` 转换为单位四元数，并以 `int16_t[4]`（`SNORM16`）存储。这样每个顶点只需 8 字节，比原来少 3.5 到 4.5 倍。

手性仍然需要一个比特，而双覆盖正好空出了一个：

1. 构造一个右手矩阵（`det = +1`）。如果 `dot(cross(N, T), B) < 0`，就翻转 `B`。
2. 把它转换为单位四元数 `q`，并使 `q.w >= 0`。
3. 让 `q.w` 至少比零高出一个步长（`bias = 1.0f / 32767.0f`），并相应缩放 `(x, y, z)`，使得 `q.w` 在舍入为 16 位之后仍然为正。
4. 如果原始框架是左手的（`handedness < 0`），就存储 `-q`。`q` 和 `-q` 解包后得到的旋转相同，因此 `q.w` 的符号可以空出来用于记录手性。

```cpp
#include <array>

struct PackedTBN {
    int16_t x, y, z, w; // 共 8 字节（VK_FORMAT_R16G16B16A16_SNORM）
};

// 把正交的 (T, B, N) 编码为 8 字节；w 的符号用于存储副切线的手性。
PackedTBN packTangentFrame(Vec3 T, Vec3 B, Vec3 N) {
    // 1. 检测手性，并强制得到一个正确的右手旋转矩阵（det = +1）。
    Vec3 expectedB = cross(N, T);
    float handedness = (expectedB.x * B.x + expectedB.y * B.y + expectedB.z * B.z) < 0.0f
                           ? -1.0f
                           : 1.0f;
    Vec3 B_rh = { B.x * handedness, B.y * handedness, B.z * handedness };

    // M 的列为 [T, B_rh, N]：m[row][col]。
    float m00 = T.x, m01 = B_rh.x, m02 = N.x;
    float m10 = T.y, m11 = B_rh.y, m12 = N.y;
    float m20 = T.z, m21 = B_rh.z, m22 = N.z;

    // 2. Shepperd 方法：选择最大的对角线分支，以避免除以接近 0 的数。
    Quat q;
    float trace = m00 + m11 + m22;
    if (trace > 0.0f) {
        float s = std::sqrt(trace + 1.0f) * 2.0f;
        q = { (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25f * s };
    } else if (m00 > m11 && m00 > m22) {
        float s = std::sqrt(1.0f + m00 - m11 - m22) * 2.0f;
        q = { 0.25f * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s };
    } else if (m11 > m22) {
        float s = std::sqrt(1.0f + m11 - m00 - m22) * 2.0f;
        q = { (m01 + m10) / s, 0.25f * s, (m12 + m21) / s, (m02 - m20) / s };
    } else {
        float s = std::sqrt(1.0f + m22 - m00 - m11) * 2.0f;
        q = { (m02 + m20) / s, (m12 + m21) / s, 0.25f * s, (m10 - m01) / s };
    }
    q = normalize(q);

    // 3. 规范化为 w >= 0，然后强制 |w| >= 1 LSB，使符号位不会量化为 0。
    if (q.w < 0.0f) q = { -q.x, -q.y, -q.z, -q.w };
    constexpr float kBias = 1.0f / 32767.0f;
    if (q.w < kBias) {
        float scale = std::sqrt(1.0f - kBias * kBias);
        q.x *= scale;
        q.y *= scale;
        q.z *= scale;
        q.w = kBias;
    }

    // 4. 通过双覆盖的取负来编码镜像。
    if (handedness < 0.0f) {
        q = { -q.x, -q.y, -q.z, -q.w };
    }

    auto toSnorm16 = [](float v) -> int16_t {
        return static_cast<int16_t>(std::round(std::clamp(v, -1.0f, 1.0f) * 32767.0f));
    };
    return { toSnorm16(q.x), toSnorm16(q.y), toSnorm16(q.z), toSnorm16(q.w) };
}
```
```plain
把物体表面上一点的转动方式用 8 个字节而不是 36 个字节存下来。

1. 一个点有三支互相垂直的箭头：沿着纹理方向、穿过纹理方向，以及垂直于表面向外。它们合在一起就是一次转动，而四个数足以表示它。
2. 在镜像的纹理中，有一支箭头指向相反的方向。要记下这一点，并在继续之前把箭头转过来。
3. 把箭头转换为一次转动。这里有四个公式。选择那个不会除以接近零的数的公式。
4. 把转动的所有符号都翻转，转动不会改变。所以符号可以空出来，用来说明纹理是否被镜像了。
5. 把每个数舍入为 16 位。最后一个数不能变成零，因为零没有符号。
```

顶点着色器只需几次乘法和加法，就能解包出 `N`、`T` 和 `B`：

```glsl
void unpackTangentFrame(vec4 q, out vec3 T, out vec3 B, out vec3 N) {
    // q 从 R16G16B16A16_SNORM 读入时已归一化；如有需要，在顶点插值之后重新归一化。
    float handedness = (q.w < 0.0) ? -1.0 : 1.0;

    // 由 q 得到旋转矩阵的第 0 列（切线 T）和第 2 列（法线 N）：
    T = vec3(
        1.0 - 2.0 * (q.y * q.y + q.z * q.z),
        2.0 * (q.x * q.y + q.w * q.z),
        2.0 * (q.x * q.z - q.w * q.y)
    );
    N = vec3(
        2.0 * (q.x * q.z + q.w * q.y),
        2.0 * (q.y * q.z - q.w * q.x),
        1.0 - 2.0 * (q.x * q.x + q.y * q.y)
    );
    B = cross(N, T) * handedness;
}
```
```plain
在着色器中走回来的路：四个数重新变成三支箭头。第一支和第三支由转动直接得出，第二支则与这两者都成直角。最后一个数的符号说明，对于镜像的纹理，是否需要把它转过来。
```

> [!TIP] 沿着镜像的 UV 接缝拆分顶点
> 绝不要让一个三角形同时包含 `q.w` 为正和为负的角，因为它们之间的插值没有任何意义。应沿镜像 UV 接缝拆分顶点，正如你为法线贴图的切线已经做的那样。这样，每个角上的 `sign(q.w)` 都是相同的。

---

## 常见的失败模式

- 从不归一化。每次 `q = dq * q` 都会有一点舍入误差，`||q||` 会逐渐偏离 `1.0`。`q * v * q*` 会把向量按 `||q||^2` 缩放。在一次 float32 测试中，经过 60,000 次更新之后，误差达到 0.1% 到 0.2%，而且仍在增大。应在每次更新之后归一化。
- 调用 `acos(dot)` 时不做限制。两个相同的单位四元数，舍入之后可能得到 `dot(a, b) = 1.0000001f`。`std::acos(1.0000001f)` 会返回 `NaN`，并且在一帧之内就会蔓延到整个骨架。
- 对每个矩阵都使用同一个公式。当转角接近 `180°`（`trace -> -1`）时，除以 `sqrt(1 + trace)` 会失败，切线就会变成 `NaN`。上面代码中使用的 Shepperd 方法，会从四个值中选择最大的那个作为除数。
- 期望四元数能存储缩放或剪切。单位四元数只保存旋转，别无其他。在转换之前，应先把变换拆分为 `(translation, rotation, scale)`。
