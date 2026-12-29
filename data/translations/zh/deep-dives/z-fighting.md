## 远处的墙为什么会闪烁和抖动

在一个 `near = 0.1 m`、`far = 1,000 m` 的场景中，把一张海报挂在混凝土墙前方 2 cm 处。走近时它看起来是正确的。但退到 200 米远时，一个深度步长跨越 2.4 cm，海报就会碎成锯齿状的条带，随着你的移动而爬动。这就是 z-fighting（深度冲突）。

深度缓冲区的位数是固定的，而透视投影把这些位数分配得极不均匀。在标准的 `[0, 1]` 深度缓冲区（Direct3D、Vulkan）中，距离为 `z` 的表面被存储为 `z_ndc`：

```text
z_ndc(z) = (f / (f - n)) * (1 - n / z)
```

在 `near = 0.1 m`、`far = 1,000 m` 时，结果如下：

- 在 `z = 0.1 m` 处，`z_ndc = 0.0000`。
- 在 `z = 0.2 m` 处，`z_ndc = 0.5000`。一半的范围被用在了最前面的 10 cm 上。
- 在 `z = 1.0 m` 处，`z_ndc = 0.9001`。距离相机 1 米以内，就已经用掉了 90% 的范围。
- 在 `z = 100 m` 处，`z_ndc = 0.9991`。
- 在 `z = 1,000 m` 处，`z_ndc = 1.0000`。

`100 m` 到 `1,000 m` 之间的所有距离，共享最后的 `0.09%` 范围。在 24 位整数缓冲区（`D24_UNORM`）中，这 900 米大约只有 `15,000` 个步长。一个步长在 `400 m` 处是 9.5 cm，在 `1,000 m` 处是 60 cm。两个相距小于一个步长的表面会得到相同的数字，而哪一个胜出可能会在逐个像素之间变化。

---

## 为什么只换成浮点深度缓冲区没有用

32 位浮点缓冲区（`D32_SFLOAT`）看起来是个简单的解决办法。但在标准的 `[0, 1]` 深度下，它几乎没有改变任何东西。

原因在于 `float32` 分布其取值的方式，取值的形式为 `(-1)^s * 2^(e - 127) * (1 + m / 2^23)`。从一个值到下一个值的步长称为它的 ==ULP==，即最后一位单位（unit in the last place）：

```text
Range on [0, 1]         Exponent e    Representable floats    Step size (ULP)
───────────────────────────────────────────────────────────────────────────────
[0.5,       1.0     )     -1          8,388,608 (2^23)        2^-24 ≈ 5.96e-8
[0.25,      0.5     )     -2          8,388,608 (2^23)        2^-25 ≈ 2.98e-8
[0.125,     0.25    )     -3          8,388,608 (2^23)        2^-26 ≈ 1.49e-8
...
[0.000122,  0.000244)    -13          8,388,608 (2^23)        2^-36 ≈ 1.46e-11
```

每当数值向 `0` 减半一次，就多出 838 万个数字，而且排列得密了一倍。小范围 `[0.0001, 0.0002)` 包含的 `float32` 取值，与整个上半区间 `[0.5, 1.0)` 一样多。

标准深度缓冲区把这些取值放在了错误的位置：

- `z in [0.1 m, 0.2 m]` 被存储在 `[0.0, 0.5)` 中。相机前方的这 10 cm 占去了超过 10 亿个取值。
- `z in [0.2 m, 1,000 m]` 被存储在 `[0.5, 1.0]` 中。在那里，步长处处都是 `2^-24`，与 `D24_UNORM` 相同。

所以 99% 的浮点取值都分给了最前面的 10 cm，而在远处，这个缓冲区与 `D24_UNORM` 一样粗糙。

---

## 为什么把深度反过来有效

把刻度反过来，让近裁剪面存储为 `1.0`，远裁剪面存储为 `0.0`。当远裁剪面位于无穷远时，公式为 `z_ndc(z) = n / z`。这就是==反向 Z==（Reverse-Z）。

为了比较两者，计算每种方法还能分辨的最小距离差 `dz_min(z)`，单位为米。它等于存储数字的步长 `ULP(z_ndc)`，除以该数字随距离变化的速率 `|dz_ndc / dz|`。

### 1. `D32_SFLOAT` 上的标准 `[0, 1]`

对于 `z >= 2n`，`z_ndc` 位于 `[0.5, 1.0]` 之内，所以 `ULP(z_ndc) = 2^-24` 处处成立。对 `z_ndc = (f / (f - n)) * (1 - n / z)` 求导，得到：

```text
|dz_ndc / dz| = (n * f) / ((f - n) * z^2)  ≈  n / z^2

dz_min(z) = ULP(z_ndc) / |dz_ndc / dz|  ≈  2^-24 * (z^2 / n)
```

间隙随距离的平方增长。距离加倍，间隙就宽四倍。

### 2. `D32_SFLOAT` 上的反向 Z `[1, 0]`（远平面无穷远）

在 `z_ndc(z) = n / z` 的情况下，`|dz_ndc / dz| = n / z^2`。对于任意浮点数 `v`，`ULP(v)` 位于 `[2^-24 * v, 2^-23 * v]` 之间。每当 `z` 加倍，`z_ndc` 减半，它的步长也随之变得更细。把 `v = n / z` 代入：

```text
ULP(n / z)  ≈  2^-23.5 * (n / z)

dz_min(z) = ULP(n / z) / (n / z^2)
          ≈ (2^-23.5 * n / z) / (n / z^2)
          =  2^-23.5 * z   (n cancels out completely!)
```

透视让远处的存储数字挤在一起，而浮点数在那里恰好以同样的速率变得更细。两种效应相互抵消。间隙现在只随距离线性增长，大约是千万分之一的比例，而 `near` 和 `far` 的选择几乎不影响它。

| 距离 `z`（`near = 0.1 m`，`far = 10 km`） | `D24_UNORM` 标准 | `D32_SFLOAT` 标准 | `D32_SFLOAT` 反向 Z（远平面无穷远） |
| --- | --- | --- | --- |
| `1 m` | `0.0006 mm` | `0.0006 mm` | `0.00007 mm` |
| `10 m` | `0.06 mm` | `0.06 mm` | `0.0009 mm` |
| `100 m` | `5.96 mm` | `5.96 mm` | `0.012 mm` |
| `1,000 m`（1 km） | `59.6 cm` | `59.6 cm` | `0.073 mm`（精细 8,200 倍） |
| `10,000 m`（10 km） | `59.6 m`（无法使用） | `59.6 m`（无法使用） | `0.91 mm`（精细 65,000 倍） |
| `100,000 m`（100 km） | 被裁掉 | 被裁掉 | `11 mm` |

> [!IMPORTANT] 反向 Z 需要浮点缓冲区，以及 0 到 1 的深度范围
> 把 `D24_UNORM` 缓冲区反过来毫无收益，因为它的步长处处相同。OpenGL 还需要多改一处。它的默认范围是 `[-1, 1]`，所以 `0` 附近的精细取值会落在靠近相机的地方，而不是远平面。请调用 `glClipControl(GL_LOWER_LEFT, GL_ZERO_TO_ONE)`，它自 OpenGL 4.5 起可用。Direct3D 12、Vulkan、Metal 和 WebGPU 已经使用 `[0, 1]`。

---

## 没有远平面的反向 Z 投影矩阵

当 `far` 位于无穷远时，矩阵变得更简单，远处的山脉和行星不再被裁掉，而深度的精度也尽可能高。

在右手坐标系的视图空间中，相机沿 `-Z` 方向观察。可见点的 `z_view < 0`，它们的距离为 `d = -z_view`。下面的矩阵把它们映射到 `[0, 1]` 的深度（适用于 Vulkan、D3D12，或使用 `ZERO_TO_ONE` 的 OpenGL）：

```text
      [ f / aspect    0        0       0    ]
P  =  [     0         f        0       0    ]     where f = 1 / tan(fovY / 2)
      [     0         0        0      near  ]
      [     0         0       -1       0    ]
```

要验证它，用 `z_ndc = z_clip / w_clip` 相除：

- `z_clip = near`
- `w_clip = -z_view = d`
- `z_ndc = near / d`

在 `d = near` 处，`z_ndc = 1.0`。当 `d` 趋于无穷时，`z_ndc` 趋于 `0.0`。矩阵元素 `P[2][2]` 恰好为 `0.0`，因此不存在可能丢失精度的减法。

下面的 C++ 代码构建这个矩阵。它还能针对任何相机设置计算最小间隙，因此你可以检查自己的设置：

```cpp
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>

struct Mat4 {
    float m[16]; // Column-major: element (row r, col c) is m[c * 4 + r].
};

// Right-handed view space (-Z forward), [0, 1] Reverse-Z clip space, infinite far plane.
// Note: For Vulkan Y-down clip space, negate m[5].
Mat4 perspectiveReverseZInfiniteRH(float fovYRadians, float aspect, float nearZ) {
    float f = 1.0f / std::tan(fovYRadians * 0.5f);
    Mat4 out{};
    out.m[0]  = f / aspect;
    out.m[5]  = f;
    out.m[11] = -1.0f;  // row 3, col 2: w_clip = -z_view
    out.m[14] = nearZ;  // row 2, col 3: z_clip = +nearZ
    return out;
}

// Left-handed view space (+Z forward), [0, 1] Reverse-Z clip space, infinite far plane.
Mat4 perspectiveReverseZInfiniteLH(float fovYRadians, float aspect, float nearZ) {
    float f = 1.0f / std::tan(fovYRadians * 0.5f);
    Mat4 out{};
    out.m[0]  = f / aspect;
    out.m[5]  = f;
    out.m[11] = 1.0f;   // w_clip = +z_view
    out.m[14] = nearZ;  // z_clip = +nearZ
    return out;
}

// Exact IEEE-754 float32 ULP at positive value v (distance to next representable float).
float float32ULP(float v) {
    uint32_t bits = 0;
    std::memcpy(&bits, &v, sizeof(bits));
    uint32_t nextBits = bits + 1;
    float nextVal = 0.0f;
    std::memcpy(&nextVal, &nextBits, sizeof(nextVal));
    return nextVal - v;
}

// Computes exact minimum resolvable world-space separation (meters) at distance z.
double resolvableDeltaZ(double z, double nearZ, double farZ, bool reverseZ, bool isFloat32) {
    double ndc = 0.0;
    double dNdcDz = 0.0;

    if (reverseZ) {
        // Infinite far plane: z_ndc = near / z
        ndc = nearZ / z;
        dNdcDz = nearZ / (z * z);
    } else {
        // Standard finite [0, 1]: z_ndc = (far / (far - near)) * (1 - near / z)
        double scale = farZ / (farZ - nearZ);
        ndc = scale * (1.0 - nearZ / z);
        dNdcDz = (nearZ * scale) / (z * z);
    }

    double stepNdc = isFloat32
        ? static_cast<double>(float32ULP(static_cast<float>(ndc)))
        : (1.0 / 16777215.0); // D24_UNORM: 2^24 - 1 steps

    return stepNdc / dNdcDz;
}
```
```plain
让相机设置得当，使远处的表面不会闪烁，并算出两个表面最多能靠多近。

1. 深度的存储方式反过来了：靠近相机时为 1，在无穷远处为 0。计算机的数字在接近 0 时最精细，而现在距离恰好就在这里。
2. 有两个版本，因为有些引擎正向计算深度，有些则反向计算。
3. 最后一个函数给出在某个距离上，深度缓冲区仍能分辨的两个表面之间的最小间隔。间隔更近的表面会闪烁。
```

### 还需要改动什么

仅仅换一个矩阵，场景就会被从里到外地绘制。还有四处必须跟着改：

1. 把深度缓冲区清除为 `0.0f`，它现在表示远处，而不再是 `1.0f`。
2. 比较函数改用 `GREATER_OR_EQUAL`（或 `GREATER`），以代替 `LESS_OR_EQUAL`（或 `LESS`）。
3. 天空改为在 `gl_Position.z = 0.0` 处绘制，而不是 `gl_Position.w`，并用 `GREATER_OR_EQUAL` 比较。
4. 把存储的深度 `d` 还原成距离的着色器，现在只需一次除法：`float linearZ = nearZ / max(d, 1e-7);`。

---

## 多边形偏移及其问题

反向 Z 无法帮助那些位于完全相同位置的表面（`dz = 0.0`），例如道路标线、弹孔，或者画在地形上的线框。它们的三角形有不同的角点，所以光栅化器为它们算出的 `z` 值略有不同，它们仍然会互相争抢。

硬件可以把其中一个稍微朝相机方向移动一点。这就是==多边形偏移==（polygon offset），在 OpenGL 中是 `glPolygonOffset(factor, units)`，在 Direct3D 中是 `DepthBias` 配合 `SlopeScaledDepthBias`：

```text
z_biased = z_ndc + factor * max(|dz/dx|, |dz/dy|) + units * r
```

这里 `r` 是深度缓冲区的最小步长。偏移本身也会带来问题：

1. 符号会随反向 Z 翻转。现在离相机越近，`z_ndc` 越大，所以贴花需要正的偏移，而标准的 `[0, 1]` 需要负的偏移。符号一旦错了，每一块贴花都会沉进地面。
2. 在 `D32_SFLOAT` 中，`r` 并不处处相同。Direct3D 会按图元中最大深度的指数来缩放常数偏移。因此同一个 `units` 值会使近处和远处的三角形移动不同的量，在 `D24_UNORM` 上调好的数值无法直接移植。
3. 偏移在低角度时会变大。`SlopeScaledDepthBias` 会乘以 `max(|dz/dx|, |dz/dy|)`。在以 `5°` 的浅角度看一条道路时，`|dz/dy|` 非常大，道路标线会被推进躺在它上面的轮胎和路缘里。
4. 贴花常常不用偏移反而效果更好。许多引擎把它们画成投影盒子。着色器从深度缓冲区重建每个像素的位置，然后把颜色和粗糙度直接写入 G-buffer。这里没有第二个表面，所以不会有争抢。对于编辑器中的线框，对投影矩阵做一个很小的改动就够了（`P[2][3] = nearZ * (1.0f + 1e-4f)`）。

---

## 常见的失败模式

- 在 OpenGL 中使用反向 Z 却没有调用 `glClipControl`。默认范围 `[-1, 1]` 把 `0.0` 放在了 `z = 2 * near` 处，而不是远平面。精细的浮点取值被花在了相机附近，远处得不到任何好处。
- 因为需要模板而保留 `D24_UNORM_S8_UINT`。应改用 `D32_SFLOAT_S8_UINT`。它每像素占 64 位（实际用 5 字节，空出 3 字节），在 1080p 下大约多占 8 MB，但能让远处的深度精细上千倍。
- 为了保险而把 `near` 设为 `0.001 m`。在整数缓冲区中，每个步长都比 `near = 0.1 m` 时宽 100 倍。使用浮点深度的反向 Z 会掩盖这一损失，直到某个效果把深度复制到更小的格式里。在人类尺度的游戏中，应把 `near` 保持在 `0.05 m` 到 `0.2 m` 之间，或者把第一人称的手和武器画在它们自己的深度范围里（`[0.9, 1.0]`）。
- 把深度转换成距离时没有对 `d == 0.0` 做保护。天空存储的是 `0.0`，所以 `nearZ / d` 会得到 `+inf`。之后乘以 `0`，就会变成 `NaN`，并扩散到环境光遮蔽、雾效和景深里。
