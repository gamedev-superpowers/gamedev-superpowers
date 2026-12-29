## 当贴图被当成错误的数据类型读取时

许多 PBR 着色器的数学公式是正确的，但效果看起来仍然不对，因为它们的纹理是用错误的方式加载的。

只要一个标志错了，就足以毁掉效果。颜色是按一种称为==sRGB==的曲线存储的，而当 GPU 读取一张被标记为 `sRGB` 的纹理时，它会撤销这条曲线。粗糙度贴图存放的是普通的数值，因此必须标记为 `Linear`（`UNORM`）。如果误标为 `sRGB`，GPU 就会对每个数值大约施加 `x^2.2`。以一面粗糙度为 `0.50`（`128/255`）的哑光墙为例：

- 着色器拿到的是 `0.50^2.2 ≈ 0.218`，而不是 `0.50`。
- 高光公式（GGX）会把粗糙度平方（`α = roughness²`），因此 `α` 从 `0.25` 降到了 `0.047`。高光变窄了 `5.3×`，亮了 `28×`。游戏里每一块哑光砖和每一块布料都会看起来像湿漉漉的塑料。

相反的错误是在基础颜色上忘了 `sRGB`。深炭灰色（`sRGB 50/255`，线性光下约 `0.03`）会被读成 `0.20`。它反射的光多了 6 倍，场景的阴影看起来就发白、失去对比。

内存也同样容易出错。一种不经压缩的材质，若包含五张 `2048 × 2048` 的 `RGBA8` 贴图，仅一种材质就要 `80 MB`（5 张贴图 × 16 MB）。若使用 GPU 压缩，并把几张贴图打包进同一张纹理的各个通道（==通道打包（channel packing）==），同一种材质只需 `10 MB`。

---

## 每张贴图对着色器意味着什么

每张贴图都提供反射光公式中的一部分，即 Cook-Torrance BRDF：`f = k_d · albedo / π + (D · F · G) / (4 · N·V · N·L)`。前半部分是在材质内部散射的光，后半部分是高光：

```text
  磁盘上的纹理           GPU 格式       颜色空间          着色器中的作用
  ─────────────────────────────────────────────────────────────────────────────
  BaseColor (RGB)    ──► BC7_SRGB      sRGB -> 线性     漫反射反照率（电介质）
                                                        或镜面 F0 色调（金属！）
  ORM (R=AO,G=R,B=M) ──► BC1 / BC7     严格线性         1 次采样 -> 3 个物理标量
  Normal (仅 RG!)    ──► BC5_UNORM     严格线性         重建 Z = sqrt(1 - x² - y²)
                                                             │
                                                             ▼
  [线性 HDR 光照] ──► （能量守恒的 BRDF）──► [ACES / AgX 色调映射] ──► sRGB 显示
```

在打包的贴图中，ORM 分别代表遮蔽（occlusion）、粗糙度（roughness）和金属度（metallic）。AO 即==环境光遮蔽（ambient occlusion）==，表示周围各方向的光有多少被挡在缝隙之外。

| 贴图 | 读取方式 | 数值 | GPU 格式 | 常见错误 |
| --- | --- | --- | --- | --- |
| 基础颜色 | sRGB | 非金属为线性 `0.02–0.87`（`sRGB 40–240`），金属为 `0.50–0.98` | `BC7_SRGB`（每像素 1 字节） | 在 `0.0` 处为黑、在 `1.0` 处为雪白，或者把阴影画进了颜色里 |
| 金属度 | 线性 | 非金属为 `0.0`，裸露金属为 `1.0`，避免 `0.2–0.8` | ORM 贴图的 `B` 通道 | 中间灰，会让塑料看起来像脏了的镀铬 |
| 粗糙度 | 线性 | `0.045–1.0`，绝不能恰好为 `0.0` | ORM 贴图的 `G` 通道 | 被标记为 sRGB，或者为 `0.0`，这会得到 `0/0` 和 `NaN` |
| 法线 | 线性 | X 与 Y 在 `[-1, 1]` 之间，`Z > 0` | `BC5_UNORM`（每像素 1 字节） | 把 DirectX 贴图（绿色通道为 `-Y`）与 OpenGL 贴图（绿色通道为 `+Y`）混用 |
| AO | 线性 | `[0.0, 1.0]` | ORM 贴图的 `R` 通道 | 用它去压暗直射的阳光。AO 只应作用于环境光 |

金属与非金属对光的处理方式不同。木头、石头、皮肤和油漆会在表面反射约 `4%` 的光而不染色（`F0 = 0.04`），其余的光则在基础颜色中散射出去。金、铜和钢则不散射任何光（它们的漫反射部分为 `0.0`），并且会给反射本身染色（`F0 = BaseColor`）。两个公式覆盖了这两种情况：`F0 = mix(vec3(0.04), baseColor, metallic)`，以及 `kD = (1.0 - F) * (1.0 - metallic)`。

---

## GLSL 中的完整着色器

这个片段着色器读取一张打包的 ORM 贴图，以及一张只有两个通道（BC5）的法线贴图。它在基础公式上增加了两点。当法线在一个像素内变化很大时，它会提高粗糙度，使远处的边缘不会闪烁（Kaplanyan 和 Hill 的滤波方法）。它还使用与高度相关的史密斯 GGX 项来计算可见性，即表面的细小起伏会挡住多少光。其中 `4 · N·V · N·L` 被约掉了，因此不会出现除以零的情况。

```glsl
#version 450

layout(binding = 0) uniform sampler2D texBaseColor; // VK_FORMAT_BC7_SRGB_BLOCK（GPU 会将其转换为线性）
layout(binding = 1) uniform sampler2D texORM;       // VK_FORMAT_BC7_UNORM_BLOCK（R=AO, G=Rough, B=Metal）
layout(binding = 2) uniform sampler2D texNormalXY;  // VK_FORMAT_BC5_UNORM_BLOCK（仅 XY 两个通道）

const float PI = 3.14159265359;

// 从两通道的 BC5 贴图重建单位切线空间法线，并用 MikkTSpace TBN 变换到世界空间。
vec3 decodeWorldNormal(vec2 uv, vec3 geomN, vec4 geomT) {
    vec2 xy = texture(texNormalXY, uv).rg * 2.0 - 1.0;
    // 如果法线贴图是为 DirectX（-Y）制作的，而管线是 OpenGL（+Y），就在这里翻转 xy.y。
    float z = sqrt(max(1.0 - dot(xy, xy), 0.0));
    vec3 nTS = vec3(xy, z);

    vec3 N = normalize(geomN);
    vec3 T = normalize(geomT.xyz - N * dot(geomT.xyz, N)); // Gram-Schmidt 重新正交化
    vec3 B = cross(N, T) * geomT.w;                        // geomT.w = 手性（+1 或 -1）
    return normalize(T * nTS.x + B * nTS.y + N * nTS.z);
}

// 几何镜面抗锯齿（Vlachos / Kaplanyan）：利用屏幕空间的法线导数，在亚像素曲线上加宽粗糙度，
// 以防止运动时镜面高光闪烁。
float filterRoughnessAA(vec3 worldNormal, float perceptualRoughness) {
    vec3 dndu = dFdx(worldNormal);
    vec3 dndv = dFdy(worldNormal);
    float variance = 0.25 * (dot(dndu, dndu) + dot(dndv, dndv));
    float kernelRoughness2 = min(2.0 * variance, 0.18);
    float alpha = perceptualRoughness * perceptualRoughness;
    float filteredAlpha2 = clamp(alpha * alpha + kernelRoughness2, 4.1e-6, 1.0); // 0.045^4
    return sqrt(sqrt(filteredAlpha2));
}

// Trowbridge-Reitz GGX 法线分布函数（D）。
float distributionGGX(float NoH, float alpha) {
    float a2 = alpha * alpha;
    float denom = NoH * NoH * (a2 - 1.0) + 1.0;
    return a2 / (PI * denom * denom);
}

// 与高度相关的史密斯 GGX 可见性项 V = G / (4 * NoV * NoL)。
// 约掉 4*NoV*NoL，可以避免掠射角时出现 NaN。
float visibilitySmithGGXCorrelated(float NoV, float NoL, float alpha) {
    float a2 = alpha * alpha;
    float lambdaV = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
    float lambdaL = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
    return 0.5 / max(lambdaV + lambdaL, 1e-5);
}

// Schlick 菲涅耳近似。
vec3 fresnelSchlick(float VoH, vec3 F0) {
    float f = pow(clamp(1.0 - VoH, 0.0, 1.0), 5.0);
    return F0 + (1.0 - F0) * f;
}

vec3 evaluateDirectPBR(vec2 uv, vec3 geomN, vec4 geomT,
                       vec3 V, vec3 L, vec3 lightRadiance, vec3 ambientIrradiance) {
    vec3  baseColor = texture(texBaseColor, uv).rgb; // 已经是线性的，得益于 *_SRGB 格式。
    vec3  orm       = texture(texORM, uv).rgb;
    float ao        = orm.r;
    float roughRaw  = max(orm.g, 0.045);             // 32 位运算的下限。半精度下使用 0.089。
    float metallic  = orm.b;

    vec3 N = decodeWorldNormal(uv, geomN, geomT);
    float roughness = filterRoughnessAA(N, roughRaw);
    float alpha     = roughness * roughness;

    vec3 H = normalize(V + L);
    float NoV = max(dot(N, V), 1e-4);
    float NoL = clamp(dot(N, L), 0.0, 1.0);
    float NoH = clamp(dot(N, H), 0.0, 1.0);
    float VoH = clamp(dot(V, H), 0.0, 1.0);

    vec3 F0 = mix(vec3(0.04), baseColor, metallic);
    float D = distributionGGX(NoH, alpha);
    float Gv = visibilitySmithGGXCorrelated(NoV, NoL, alpha);
    vec3  F = fresnelSchlick(VoH, F0);

    vec3 specular = (D * Gv) * F;
    vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
    vec3 diffuse  = kD * (baseColor / PI);

    // AO 只作用于环境光，绝不作用于直接光。
    vec3 direct  = (diffuse + specular) * lightRadiance * NoL;
    // ambientIrradiance 已经除以了 PI，因为大多数辐照度贴图都是这样存储的。
    // 环境反射也要加在这里，否则远离光源的金属会是黑色的。
    vec3 ambient = kD * baseColor * ambientIrradiance * ao;
    return direct + ambient;
}
```
```plain
根据一个表面上某一点的贴图和一盏灯，算出这一点的颜色。

1. 读取贴图。它们说明表面是什么颜色、朝向哪里、有多粗糙、是不是金属，以及它的裂缝会损失多少光。
2. 如果表面在一个像素之内弯曲得很厉害，就让它稍微粗糙一些。否则一旦有东西移动，细小的亮点就会闪烁。
3. 高光分为三部分：有多少微小的面把光朝眼睛反射过来，其中有多少面彼此遮挡，以及你沿着表面去看时，它会额外反射多少。
4. 没有被镜面反射的光会带上表面的颜色。金属没有这一部分。
5. 再加上从四面八方来的光。裂缝只压暗这一部分，因为灯光本身已经有自己的阴影。
```

> [!IMPORTANT] 为什么着色器要限制粗糙度
> 有些 GPU 会用半精度（`float16`）运行着色器，在这种精度下，能保持精度的最小数值是 `6.1 × 10⁻⁵`。GGX 使用的是 `α² = roughness⁴`，因此粗糙度为 `0.02` 时，`α² = 1.6 × 10⁻⁷`，会被舍入为 `0.0`。于是 `D = 0 / 0 = NaN`，而泛光（bloom）会把它扩散成大片的黑色方块。当 `roughness >= 0.045` 时，`α² ≈ 4.1 × 10⁻⁶` 在 32 位浮点数中是安全的。在半精度中，请使用 `roughness >= 0.089`。

---

## 贴图的代价

把五张单独的 `RGBA8` 贴图（`2048 × 2048`，包含全部 mip 级别，`× 1.33`）与同一种材质打包并压缩之后的情况做比较：

| 布局 | 每像素纹理读取次数 | 一个 `2K` 材质占用的内存 | 读取一整个 4K 屏幕（830 万像素）的数据量 |
| --- | --- | --- | --- |
| 5 张未压缩的 `RGBA8` 贴图 | `5`（`20 B/px`） | `~106.7 MB` | `~166 MB` |
| 3 张打包贴图（`BC7`、`BC5`，以及 ORM 用的 `BC1`） | `3`（`2.5 B/px`） | `~13.3 MB`，少 `8×` | `~20.7 MB`，少 `8×` |

打包通道的顺序是有原因的。`BC1` 为红色存储 5 位，绿色 6 位，蓝色 5 位。粗糙度通常是三者中梯度最细腻的，因此它放在 `G` 通道，AO 放在 `R`，金属度放在 `B`。

---

## 常见的失败模式，以及什么时候应该跳过 PBR

- 法线贴图的绿色通道弄错了。Substance 和 Unreal 默认使用 DirectX 贴图（绿色为 `-Y`）。Blender、Godot 和 glTF 使用 OpenGL 贴图（绿色为 `+Y`）。用错了的话，铆钉会看起来像凹陷，而划痕会异常突出。要测试它，可以从上方照亮一个半球的法线贴图。
- 金属与非金属之间出现暗边。当金属扣环和深色皮革共用一张贴图时，过滤和 mipmap 会在接缝处把 `metallic = 0.0` 与 `1.0` 混合成 `0.5`，于是出现油腻的光晕。在 2K 分辨率下，应在展开后的网格碎片（UV 岛）之间至少留出 `8–16 px`，或者让边缘稍微粗糙一些。
- `BC1` 格式的法线贴图。`BC1` 会让一个 4×4 块中的所有颜色都落在一条直线上，因此 X、Y 和 Z 不能再各自独立变化，弯曲金属上的高光会断裂成台阶。应把法线存储在 `BC5` 中，它为 X 和 Y 各自提供 8 位的端点，然后在着色器中计算 `Z`。
- 在不需要它的风格中使用 PBR。赛璐璐风格的美术、不受光照的界面和特效，以及廉价手机上的 2D 游戏，从每个像素都使用 GGX 和 3 张贴图中获益很少。它会消耗时间和电量，而且与你想要的画面风格背道而驰。
