## 户外为什么一张阴影贴图不够用

阴影贴图是从光源位置拍下的关卡“照片”。它不存颜色，只存每个方向上最近表面离光源有多远。游戏绘制你看到的画面时，会在这张图里查找每个点。比阴影贴图存的距离更远的点，就处于阴影中。

这在小房间里没问题。但如果把一张 `2048 × 2048` 的贴图铺满一个 `500 m × 500 m` 的户外关卡，会出现三个问题：

1. 阴影太粗糙。贴图上的一个像素，也就是一个纹素（texel），覆盖的地面是 `500 / 2048 = 24.4 cm`。一根宽 `10 cm` 的栅栏柱可能恰好落在两个纹素中心之间，于是完全不投下阴影。离镜头近的地方，阴影边缘会呈锯齿状。
2. 地面会自己遮挡自己。一个纹素只存一个距离，代表它覆盖的整块地面。如果地面相对光线倾斜了角度 `θ`，这块地面的一半会落在存储距离的后面，偏差最多为 `Δz ≈ 0.5 · texelSize · tan(θ)`。这些部分会变暗，形成条纹，这就是阴影痤疮（shadow acne）。
3. 阴影会脱离物体。比较时使用很大的容差（深度偏移 `0.05`）可以压住陡坡上的条纹，但在平地上它会把阴影推离投影物，脚和墙看起来像是悬浮着的，这就是彼得潘效应（peter-panning）。

解决办法分两部分：用多张贴图覆盖不同的距离，再让偏移随地面坡度变化。

---

## 级联、纹素吸附与法线偏移

靠近镜头的东西在屏幕上占很多像素，远处的东西占很少。单张贴图对两者给出同样的细节。==级联阴影贴图==（CSM，Cascaded Shadow Maps）把视野切成 `3–4` 段距离，每段各配一张 `2048 × 2048` 的贴图。靠近镜头的那段很短，所以纹素很小；越远的段越长，通常混用均匀切分和按固定倍数增长的切分（Zhang 等人）：

```text
  Camera ──►│ C0 (0–12m) │   C1 (12–40m)   │     C2 (40–130m)     │   C3 (130–400m)   │
  Texel size:   ~1.5 cm        ~4.8 cm              ~16 cm               ~48 cm
  (2048 map, 60° vertical field of view, 16:9, bounding-sphere fit)

  Normal-offset bias vs constant depth bias on a sloped surface:

     Light ray ▼                Texel flat depth step
         │  ───[ texel ]───     (half the slope sits below the texel depth!)
         │        ╱ ↖
         │      ╱     N (normal offset shifts sample OUT along N by texelSize * filter * sin(θ))
         ▼    ╱
```

下图的下半部分展示了这种偏移。查找之前，每个点先沿其法线（表面朝向的方向）移动一小段。这种==法线偏移==把点抬到存储距离的上方。偏移量随纹素大小和坡度增加，所以朝向光源的地面几乎不移动，阴影仍然贴合在地面上。

还剩一个问题。镜头移动或转动时，阴影边缘会爬动、闪烁，原因有两个：

- 贴图的尺寸会变。如果把贴图紧紧包住视野中被覆盖的那部分，镜头转动时这个包围盒每一帧都会变化，所有纹素随之放大或缩小。应该用一个能包住这部分视野的球体来确定范围。球体从各个方向看半径都是 `R`。
- 贴图会以不足一个纹素的量移动。镜头移动 `0.3` 个纹素时，整个网格也会平移 `0.3` 个纹素，每条边缘都会轻微变化。所以贴图只能按整数步移动：把中心 `(cx, cy)` 取整到 `worldUnitsPerTexel = (2 * R) / shadowMapRes` 的整数倍。这叫纹素吸附（texel snapping）。

---

## 代码：C++ 中构建级联，GLSL 中做查找

C++ 代码为一个级联构建矩阵，它的尺寸不再变化，中心经过吸附。深度范围是 `[0, 1]`，0 表示离光源最近，1 表示离光源最远：

```cpp
#include <algorithm>
#include <array>
#include <cmath>

struct Vec3 { float x, y, z; };
struct Vec4 { float x, y, z, w; };
struct Mat4 { float m[16]; }; // Column-major

// Helpers assumed from your math library:
Mat4 inverse(const Mat4& a);
Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up);
Mat4 orthoZO(float l, float r, float b, float t, float zNear, float zFar);
Mat4 mul(const Mat4& a, const Mat4& b);
Vec3 transformPoint(const Mat4& m, Vec3 p);

struct Cascade {
    Mat4 lightViewProj;
    float splitDepth;        // Far clip of this cascade in positive view-space Z
    float worldUnitsPerTexel;
};

// Practical split scheme (Zhang et al. 2006): blend log and linear splits.
void computeCascadeSplits(float camNear, float camFar, float lambda,
                          int count, float* outSplits) {
    float ratio = camFar / camNear;
    float range = camFar - camNear;
    for (int i = 0; i < count; ++i) {
        float p = float(i + 1) / float(count);
        float zLog = camNear * std::pow(ratio, p);
        float zLin = camNear + range * p;
        outSplits[i] = lambda * zLog + (1.0f - lambda) * zLin;
    }
}

Cascade buildStabilizedCascade(const Mat4& invCamViewProj,
                               float sliceNear01, float sliceFar01,
                               Vec3 lightDirUnit,
                               int shadowRes,
                               float casterPullback) {
    // 1. Unproject the 8 NDC corners of this frustum slice into world space.
    std::array<Vec3, 8> corners{};
    int idx = 0;
    for (int z = 0; z < 2; ++z) {
        float ndcZ = (z == 0) ? sliceNear01 : sliceFar01;
        for (int y = 0; y < 2; ++y) {
            for (int x = 0; x < 2; ++x) {
                Vec3 ndc{x ? 1.0f : -1.0f, y ? 1.0f : -1.0f, ndcZ};
                corners[idx++] = transformPoint(invCamViewProj, ndc);
            }
        }
    }

    // 2. Compute rotation-invariant bounding sphere (stops shimmer on camera rotation).
    Vec3 center{0, 0, 0};
    for (Vec3 c : corners) { center.x += c.x; center.y += c.y; center.z += c.z; }
    center.x *= 0.125f; center.y *= 0.125f; center.z *= 0.125f;

    float radius = 0.0f;
    for (Vec3 c : corners) {
        float dx = c.x - center.x, dy = c.y - center.y, dz = c.z - center.z;
        radius = std::max(radius, std::sqrt(dx * dx + dy * dy + dz * dz));
    }
    // Round radius up to a fixed step so sub-millimeter float drift never resizes texels.
    radius = std::ceil(radius * 16.0f) / 16.0f;

    // 3. Build the light view matrix and snap the origin to whole shadow texels.
    Vec3 up = (std::abs(lightDirUnit.y) > 0.99f) ? Vec3{0, 0, 1} : Vec3{0, 1, 0};
    Mat4 lightView = lookAt({0, 0, 0}, lightDirUnit, up);

    Vec3 centerLS = transformPoint(lightView, center);
    float worldUnitsPerTexel = (2.0f * radius) / float(shadowRes);
    centerLS.x = std::floor(centerLS.x / worldUnitsPerTexel) * worldUnitsPerTexel;
    centerLS.y = std::floor(centerLS.y / worldUnitsPerTexel) * worldUnitsPerTexel;

    // Pull the near plane back, so that tall buildings or mountains behind the camera still cast shadows.
    float zNear = -centerLS.z - radius - casterPullback;
    float zFar  = -centerLS.z + radius;
    Mat4 lightProj = orthoZO(
        centerLS.x - radius, centerLS.x + radius,
        centerLS.y - radius, centerLS.y + radius,
        zNear, zFar
    );

    // The caller sets splitDepth from computeCascadeSplits().
    return {mul(lightProj, lightView), 0.0f, worldUnitsPerTexel};
}
```
```plain
为一个大世界设置太阳的阴影。一张阴影图没法同时在脚下和地平线上都清晰，所以把视野切成若干片，每片配一张自己的图。

1. 决定在哪里切。靠近镜头的片要薄，因为你在那里能看到细节。
2. 给每一片套一个球。球在镜头转动时大小不变，阴影就不会闪烁。
3. 只按整数个点移动图像。否则你走动时阴影边缘会爬动。
4. 让图像在朝向太阳的方向上往后退一些。这样镜头身后的塔楼也能把阴影投到视野里。
```

GLSL 着色器为每个点选择级联，并沿法线移动一个与 `worldUnitsPerTexel` 有关的距离。然后它在该位置附近读取贴图 16 次，平均结果，得到柔和的边缘。这叫百分比渐近过滤（PCF，percentage-closer filtering）。这 16 个位置排成一条螺旋线，即 Vogel 圆盘，并且每个像素的旋转角度都不同，这样就看不出规律：

```glsl
#version 450

layout(binding = 0) uniform sampler2DArrayShadow shadowCascades;

layout(std140, binding = 1) uniform ShadowUniforms {
    mat4  lightVP[4];
    vec4  splitDepths;        // View-space far Z of cascades 0..3
    vec4  texelWorldSize;     // worldUnitsPerTexel of cascades 0..3
    vec4  lightDir;           // Unit vector from the surface to the light
    float shadowMapInvRes;    // 1.0 / 2048.0
} sh;

// Interleaved gradient noise (Jimenez 2014) rotates the PCF taps per pixel.
float ign(vec2 pixelPos) {
    return fract(52.9829189 * fract(dot(pixelPos, vec2(0.06711056, 0.00583715))));
}

float sampleCascadeShadow(vec3 worldPos, vec3 geomNormal, float viewDepth, vec2 fragCoord) {
    // 1. Pick cascade index from positive linear view depth.
    int c = 3;
    if (viewDepth < sh.splitDepths.x)      c = 0;
    else if (viewDepth < sh.splitDepths.y) c = 1;
    else if (viewDepth < sh.splitDepths.z) c = 2;

    // 2. Normal-offset bias: half a texel facing the light, more at grazing angles.
    //    It grows with the filter radius, because outer taps reach farther down the slope.
    const float FILTER_TEXELS = 2.0;
    float ndl = clamp(dot(geomNormal, sh.lightDir.xyz), 0.0, 1.0);
    float sinTheta = sqrt(max(1.0 - ndl * ndl, 0.0));
    vec3 biasedPos = worldPos + geomNormal * (sh.texelWorldSize[c] * (0.5 + (FILTER_TEXELS + 0.5) * sinTheta));

    vec4 clip = sh.lightVP[c] * vec4(biasedPos, 1.0);
    vec3 ndc  = clip.xyz / clip.w;
    vec2 uv   = ndc.xy * 0.5 + 0.5;
    float refDepth = ndc.z - 2.0 / 65535.0; // two steps of a 16-bit map

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || refDepth > 1.0) {
        return 1.0;
    }

    // 3. 16-tap rotated Vogel-disk PCF (hardware bilinear 2x2 compare per tap).
    const int TAPS = 16;
    const float GOLDEN_ANGLE = 2.39996323;
    float angleOffset = ign(fragCoord) * 6.2831853;
    float filterRadiusUV = FILTER_TEXELS * sh.shadowMapInvRes;

    float lit = 0.0;
    for (int i = 0; i < TAPS; ++i) {
        float r = sqrt((float(i) + 0.5) / float(TAPS)) * filterRadiusUV;
        float theta = float(i) * GOLDEN_ANGLE + angleOffset;
        vec2 offset = vec2(cos(theta), sin(theta)) * r;
        lit += texture(shadowCascades, vec4(uv + offset, float(c), refDepth));
    }
    return lit / float(TAPS);
}
```
```plain
判断一个点是否处于阴影中，并让边缘变柔和。

1. 根据点到镜头的距离，选出它所在的那一片。
2. 把点从它所在的表面稍微移开。阴影图上的一个点覆盖的是一整块区域，如果不这样做，坡面会在自己身上投出条纹状的阴影。
3. 在阴影图上相互靠近的 16 个位置询问：是否有东西比它们更靠近太阳，然后取平均。这样边缘就是柔和的。
4. 每个像素把这 16 个位置的图案旋转不同的角度。眼睛看到的是细小的颗粒感，而不是一圈圈的条带。
```

---

## 每种设置的代价

开销随级联数量和它们的分辨率增长：

| 配置 | 显存 | 需要清空和填充的纹素数 | 一张图覆盖 100 m 时的纹素大小 |
| --- | --- | --- | --- |
| 4 × `1024²` `D16_UNORM` | `8 MB` | `4.2 million` | `9.8 cm` |
| 4 × `2048²` `D16_UNORM` | `32 MB` | `16.8 million` | `4.9 cm` |
| 4 × `2048²` `D32_FLOAT` | `64 MB` | `16.8 million` | `4.9 cm` |
| 4 × `4096²` `D32_FLOAT` | `256 MB` | `67.1 million` | `2.4 cm` |

`D16_UNORM` 用 2 字节存一个距离，`D32_FLOAT` 用 4 字节。

分辨率不会改变需要绘制的几何体数量。凡是会投影的物体，都要为它所触及的每个级联重新绘制一次。所以在你自己的场景里，修改物体数量、距离或分辨率之前和之后，都要分别测量阴影通道的耗时。

有两种省开销的办法，以及一个要避免的错误：

- 太阳光使用 `D16_UNORM`。太阳的贴图是无透视绘制的，所以所有深度步长大小相同。在 `200 m` 范围内，`16 位` 深度的步长是 `200 / 65535 ≈ 3 mm`，显存带宽只有 `D32_FLOAT` 的一半。聚光灯有透视，深度步长分布不均，远处的精度很少，所以需要 `D32_FLOAT` 加反向 Z（Reverse-Z）。
- 远处的级联可以少更新。靠近镜头的级联 0 每帧都以 60 Hz 绘制。从 `130` 到 `400 m` 的级联 3 可以每 4 帧绘制一次，或者只在太阳移动时绘制。
- 法线偏移使用几何体的法线，绝不要用法线贴图的法线。砖墙上的凸起会把点横向推进隔壁的墙里，光线就会漏进去。

---

## 常见失败情况，以及何时该换别的方案

- 近裁剪面贴得太紧。贴图必须向镜头身后延伸（代码中的 `casterPullback`）。否则镜头身后 `80 m` 处的摩天楼会被切在贴图之外，它在你面前的街道上的阴影就消失了。
- 只把背面画进贴图来掩盖痤疮。这对厚实、封闭的物体有效，但对树叶、薄金属墙和开放的地面无效，光线会沿着墙漏进来。
- 两个级联之间出现可见的分界线。在级联 0 结束、级联 1 开始的地方，阴影会突然变软，而且这条线会随镜头在地面上滑动。在每个级联的外侧 `10%` 范围内把两者混合。
- 大量移动的光源，或在任何距离都必须清晰的阴影。级联是为一个太阳设计的。对于 50 个以上移动的局部光源，或者要求远处精确到毫米的阴影，应使用虚拟阴影贴图（只存视野需要的图块），或者光线追踪阴影。光线追踪没有纹素，因此不存在级联之间的分界线，痤疮也少得多。但它需要相应的硬件，并且要有降噪滤波器来处理噪点。
