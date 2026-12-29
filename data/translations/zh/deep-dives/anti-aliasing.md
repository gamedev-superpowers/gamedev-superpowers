## 为什么光栅化的边缘会爬行和闪烁

三角形的边缘是从一种颜色到另一种颜色的硬跳变，每像素一次采样根本跟不上这种变化。任何比 `0.5 cycles/pixel` 更细的图案（也就是重复周期小于两个像素），都会折叠成场景里原本不存在的更粗图案。信号理论把这个上限叫做奈奎斯特频率（Nyquist frequency）。

你在画面上看到的就是轮廓上的锯齿、忽隐忽现的细电线，以及高光边缘上闪烁的亮点。只要相机移动哪怕不到一个像素，这些瑕疵就会全部跟着晃动。

最直接的治本办法是 ==超采样（supersampling）==。`4× SSAA` 要着色四倍数量的像素，着色器计算、纹理读取和显存占用全都翻四倍，受像素开销限制的帧耗时最高可能变成四倍。游戏通常在三种更便宜的方案之间做取舍，每种都放弃了不同的东西：MSAA、FXAA 和 TAA。

---

## MSAA：多次覆盖测试，一次着色

多重采样抗锯齿（MSAA）利用了一个观察：三角形边缘是硬跳变，而三角形内部的光照通常变化平缓。因此硬件高频测试边缘覆盖，只算一次光照。

- 光栅化器在每个像素内测试 `4×` 或 `8×` 个位置。这些采样点排在一个微微旋转的网格上，这样几乎水平或几乎垂直的边缘也能穿过多个采样点。深度和模板值按采样点分别存储。
- 对于覆盖了像素一部分的每个三角形，片元着色器只每像素运行一次。它在像素中心或被覆盖采样点的质心（centroid）处运行，确保纹理坐标不会跑出三角形外，然后把算出的颜色复制到该三角形覆盖的所有采样点。
- 在这一趟渲染结束时，硬件把一个像素的 `N` 个采样点平均成一种颜色。这一步叫做解析（resolve）。

### 为什么 MSAA 在延迟渲染器里这么贵

前向渲染器在绘制每个物体时直接计算光照。在那里，`4× MSAA` 只是多了一个 `4×` 颜色目标和一个 `4×` 深度缓冲，1080p 下 4 字节颜色大约多占 66 MB，`RGBA16F` 约 100 MB，而着色开销基本维持在 `1×`。

延迟渲染器则先把每个像素的表面信息存进一组纹理，也就是 ==G-buffer==，之后再统一算光照。开了 MSAA 后，整个 G-buffer 也必须按 `4×` 存储：

| 渲染目标（1920×1080，16 B/px G-buffer + 4 B 深度） | `1×`（无 MSAA） | `4× MSAA` | 4K（3840×2160）下的 `4× MSAA` |
| --- | --- | --- | --- |
| G-buffer 和深度显存 | `41.5 MB` | `165.9 MB` | `663.6 MB` |
| 光照 pass 每帧读取量 | `41.5 MB` | `165.9 MB` | `663.6 MB` |
| 光照着色器执行次数 | `2.07 M` | 三角形内部 `2.07 M`，边缘像素 `4×` | 三角形内部 `8.29 M`，边缘像素 `4×` |

光照是在全屏 pass 里统一计算的，因此这一趟还得区分像素：简单像素里 4 个采样点来自同一个三角形，只算一次光照；边缘像素则要算 4 次。

即便如此，MSAA 对着色器自身产生的闪烁也无能为力。镂空树叶、法线贴图上的细高光和噪点亮点依然会闪，因为着色器对每个三角形仍然只跑每像素一次。

---

## FXAA：在成品画面里找边缘

快速近似抗锯齿（FXAA）由 NVIDIA 的 Timothy Lottes 编写。它是在色调映射（tone mapping）之后、对成品画面跑的一趟后处理。它不需要额外的 G-buffer 显存，在前向和延迟渲染器里表现完全一样。根据 NVIDIA 的数据，1920×1200 的一帧在 GTX 480 上耗时不到 1 ms。

FXAA 不知道三角形在哪里，它只靠像素的亮度（luma）来找边缘：`luma = dot(rgb, vec3(0.299, 0.587, 0.114))`，从 sRGB 颜色算出，通常顺手存在画面的 alpha 通道里。

1. 跳过平坦区域。读取当前像素 `M` 和上下左右 4 个邻居 `N, S, E, W`，计算 `range = lumaMax - lumaMin`。如果 `range < max(0.0312, lumaMax * 0.125)`，这里没有可见边缘，着色器读完 5 次直接退出。
2. 判断边缘方向。再读 4 个对角邻居 `NW, NE, SW, SE`，比较亮度在行方向和列方向上的变化剧烈程度，从而判断边缘是水平还是垂直，以及哪一侧（`+step` 还是 `-step`）对比度最强。
3. 寻找边缘两端。沿边缘向正负两个方向各走最多 8–12 步，直到亮度偏差超过 `0.25 * gradient`。两端距离决定了这段锯齿台阶的长度。
4. 偏移采样。计算 `pixelOffset = 0.5 - min(distNeg, distPos) / (distNeg + distPos)`，沿垂直边缘方向偏移这个距离再采样一次，利用硬件纹理过滤把两侧混合在一起。

```glsl
// 核心 FXAA 3.11 边缘方向判断 + 端点搜索 pass（GLSL 450）
layout(binding = 0) uniform sampler2D uColorLuma; // rgb = sRGB 颜色，a = 感知亮度 luma
layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outColor;

void main() {
    vec2 invRes = 1.0 / vec2(textureSize(uColorLuma, 0));
    vec4 cM = texture(uColorLuma, vUV);
    float lM = cM.a;
    float lN = textureOffset(uColorLuma, vUV, ivec2( 0,  1)).a;
    float lS = textureOffset(uColorLuma, vUV, ivec2( 0, -1)).a;
    float lE = textureOffset(uColorLuma, vUV, ivec2( 1,  0)).a;
    float lW = textureOffset(uColorLuma, vUV, ivec2(-1,  0)).a;

    float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
    float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
    float range = lMax - lMin;

    // 1. 对比度提前退出：跳过平坦内部像素。
    if (range < max(0.0312, lMax * 0.125)) {
        outColor = vec4(cM.rgb, 1.0);
        return;
    }

    float lNW = textureOffset(uColorLuma, vUV, ivec2(-1,  1)).a;
    float lNE = textureOffset(uColorLuma, vUV, ivec2( 1,  1)).a;
    float lSW = textureOffset(uColorLuma, vUV, ivec2(-1, -1)).a;
    float lSE = textureOffset(uColorLuma, vUV, ivec2( 1, -1)).a;

    // 2. 判断边缘是水平还是垂直。
    float edgeH = abs(lNW - 2.0 * lN + lNE) + 2.0 * abs(lW - 2.0 * lM + lE) + abs(lSW - 2.0 * lS + lSE);
    float edgeV = abs(lNW - 2.0 * lW + lSW) + 2.0 * abs(lN - 2.0 * lM + lS) + abs(lNE - 2.0 * lE + lSE);
    bool isHorizontal = (edgeH >= edgeV);

    float lNeg = isHorizontal ? lS : lW;
    float lPos = isHorizontal ? lN : lE;
    float gradNeg = abs(lNeg - lM);
    float gradPos = abs(lPos - lM);
    bool steepNeg = (gradNeg >= gradPos);

    float stepLen = isHorizontal ? invRes.y : invRes.x;
    if (steepNeg) stepLen = -stepLen;

    float lEdgeAvg = 0.5 * (lM + (steepNeg ? lNeg : lPos));
    float gradScaled = 0.25 * max(gradNeg, gradPos);

    // 先移动半个像素到边缘边界上，再沿切线方向搜索。
    vec2 edgeUV = vUV;
    vec2 tangent = isHorizontal ? vec2(invRes.x, 0.0) : vec2(0.0, invRes.y);
    if (isHorizontal) edgeUV.y += stepLen * 0.5;
    else              edgeUV.x += stepLen * 0.5;

    vec2 uvNeg = edgeUV - tangent;
    vec2 uvPos = edgeUV + tangent;
    float endNeg = 0.0, endPos = 0.0;
    bool doneNeg = false, donePos = false;

    for (int i = 0; i < 8; ++i) {
        if (!doneNeg) endNeg = texture(uColorLuma, uvNeg).a - lEdgeAvg;
        if (!donePos) endPos = texture(uColorLuma, uvPos).a - lEdgeAvg;
        doneNeg = doneNeg || (abs(endNeg) >= gradScaled);
        donePos = donePos || (abs(endPos) >= gradScaled);
        if (doneNeg && donePos) break;
        if (!doneNeg) uvNeg -= tangent;
        if (!donePos) uvPos += tangent;
    }

    float distNeg = isHorizontal ? (vUV.x - uvNeg.x) : (vUV.y - uvNeg.y);
    float distPos = isHorizontal ? (uvPos.x - vUV.x) : (uvPos.y - vUV.y);
    bool closerNeg = (distNeg < distPos);
    bool goodSpan = ((closerNeg ? endNeg : endPos) < 0.0) != ((lM - lEdgeAvg) < 0.0);

    float edgeOffset = goodSpan ? (0.5 - min(distNeg, distPos) / (distNeg + distPos)) : 0.0;

    // 结合轻微的亚像素抗锯齿混合。
    float lAvg = (2.0 * (lN + lS + lE + lW) + (lNW + lNE + lSW + lSE)) / 12.0;
    float subpix = clamp(abs(lAvg - lM) / range, 0.0, 1.0);
    subpix = smoothstep(0.0, 1.0, subpix);
    float finalOffset = max(edgeOffset, subpix * subpix * 0.75);

    vec2 finalUV = vUV;
    if (isHorizontal) finalUV.y += finalOffset * stepLen;
    else              finalUV.x += finalOffset * stepLen;

    outColor = vec4(texture(uColorLuma, finalUV).rgb, 1.0);
}
```
```plain
把成品画面里的锯齿边缘抹平。它对场景一无所知，只看亮度，每个像素跑一次。

1. 把当前像素和四个邻居比较。如果亮度差不多，这里没有边缘，直接原样输出。
2. 找出边缘是横着还是竖着，以及在当前像素的哪一侧。
3. 斜边看起来像楼梯。沿着边缘往两头各走最多 8 步，找出这一级台阶从哪儿开始、到哪儿结束。
4. 越靠近台阶两端，就混入越多的邻居颜色，中间不混。楼梯就变成了斜坡。孤立的噪点和细线再额外柔化一点。
```

FXAA 只能处理画面里已经存在的信息。如果一根细电线漏过了像素中心，画面里根本没它，也就无从平滑。它还会让细腻的纹理变糊，也止不住帧与帧之间的闪烁。

---

## TAA：把采样分摊到多帧

==时间抗锯齿（TAA）== 把 `8×` 或 `16×` 次采样分摊到同样数量的帧里完成。它能同时压住三角形边缘、镂空树叶和闪烁高光，而 G-buffer 依然保持 `1×`。它只需要多两张缓冲：历史缓冲（history）保存之前几帧混合后的画面，速度缓冲（velocity）记录每个像素相比上一帧移动了多远。在 1080p 下，4 字节历史颜色加 `RG16F` 速度缓冲大约只占 `17 MB`，用 `RGBA16F` 历史缓冲也只有 `25 MB`。

成品游戏里的 TAA pass 通常有五步：

```text
Frame N (jittered projection)
   │
   ├──► Render G-buffer + Lighting + Motion Vectors (unjittered currNDC - prevNDC)
   │
   └──► TAA Resolve Pass:
          1. Closest-depth 3×3 velocity dilation (keeps silhouette edges crisp)
          2. Reproject prevUV = currUV - velocity
          3. 5-tap Catmull-Rom history fetch (prevents bilinear blur buildup)
          4. 3×3 YCoCg variance clipping (clamps stale/occluded history -> kills ghosting)
          5. Tone-mapped (Karis) blend: lerp(historyClipped, current, alpha ≈ 0.05..0.10)
```

### 1. 把相机偏移不到一个像素

每一帧把投影矩阵偏移 `[-0.5, +0.5]` 像素。偏移量取自 Halton(2, 3) 序列，每 8 帧或 16 帧循环一次。它的点在像素内分布均匀，而随机数会留下扎堆和空洞：

```cpp
float halton(uint32_t index, uint32_t base) {
    float f = 1.0f;
    float r = 0.0f;
    while (index > 0) {
        f /= static_cast<float>(base);
        r += f * static_cast<float>(index % base);
        index /= base;
    }
    return r;
}

// 应用到列主序投影矩阵 P（索引 8、9 为第 2 列的第 0..1 行）：
void applyTAAJitter(float P[16], uint32_t frameIdx, uint32_t width, uint32_t height,
                    float& outJitterX, float& outJitterY) {
    uint32_t sampleIdx = (frameIdx % 16) + 1; // 从 1 开始，避免第 0 个采样是 (0, 0)
    float jx = halton(sampleIdx, 2) - 0.5f;   // [-0.5, +0.5] 像素
    float jy = halton(sampleIdx, 3) - 0.5f;
    outJitterX = jx * (2.0f / static_cast<float>(width));   // NDC 偏移
    outJitterY = jy * (2.0f / static_cast<float>(height));
    P[8] += outJitterX;
    P[9] += outJitterY;
}
```
```plain
每一帧把相机微移不到一个像素。经过 16 帧，每个像素相当于看过 16 个略微不同的位置，下一步再把它们平均起来。

1. 从 Halton 序列取 16 个点里的下一个。它分布均匀，不会像随机点那样扎堆或留白。
2. 把点平移到像素中心附近，左右上下最多偏半个像素。
3. 把这个距离换算成相机空间的单位，加到投影矩阵里。
```

绘制 G-buffer 时还要给纹理加一个负的 mip 偏移（mip bias），通常是 `-0.5` 到 `-1.0`，开启超分时为 `-log2(upscaleFactor)`。这样单帧采出来的纹理略微偏锐，多帧平均后清晰度刚好合适；不加偏移的话画面会显得发糊。

### 2. 找出每个像素上一帧在哪里

对每个像素计算它在屏幕上移动了多远（`vel = currNDC.xy - prevNDC.xy`，再缩放到 UV 空间），注意要用**未抖动**的矩阵来算。会移动或变形的网格需要保存前后两帧的姿态，顶点分别经过 `currBoneMat` 和 `prevBoneMat`。

运动物体的轮廓需要额外处理。物体在快速移动，而它平滑边缘旁边的背景像素根本没动。如果那个像素用自己的速度，就会把旧背景拖到运动边缘上，留下一圈糊掉的光晕。所以要看周围 3×3 像素，挑出离相机最近的那个（在 Reverse-Z 下就是深度最大的），用它的速度。

### 3. 剔除不再匹配的旧颜色

当角色移开、露出后面的墙壁时，历史缓冲里那个位置存的还是角色的颜色。如果直接按 `90% 历史 + 10% 当前` 混合，每个运动物体后面都会拖着大约 20 帧的暗色鬼影（ghosting）。

最早的做法是把历史颜色截断在当前 3×3 邻域的 RGB 最小最大值之间。但这个盒子往往太大：真实颜色通常沿着对角线分布，盒子的角落是空的，鬼影还是会漏进来。方差裁剪（variance clipping，Marco Salvi，GDC 2016）能做出更紧的盒子：先把 3×3 像素转到把亮度和色度分开的 `YCoCg` 空间，算出均值 `mu` 和标准差 `sigma`，盒子的范围就是 `[mu - gamma * sigma, mu + gamma * sigma]`，其中 `gamma` 大约取 `1.0` 到 `1.25`。落在盒子外的历史颜色会被沿着指向 `mu` 的方向拉回盒子表面。

```glsl
// 生产级 TAA 解析着色器（GLSL 450，Reverse-Z 深度，HDR 线性输入）
layout(binding = 0) uniform sampler2D uCurrentColor;
layout(binding = 1) uniform sampler2D uHistoryColor;
layout(binding = 2) uniform sampler2D uVelocity; // UV 差值：currUV - prevUV
layout(binding = 3) uniform sampler2D uDepth;    // Reverse-Z：1 = 近，0 = 远

layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outColor;

vec3 rgbToYCoCg(vec3 c) {
    return vec3(
         0.25 * c.r + 0.5 * c.g + 0.25 * c.b,
         0.5  * c.r             - 0.5  * c.b,
        -0.25 * c.r + 0.5 * c.g - 0.25 * c.b
    );
}

vec3 yCoCgToRgb(vec3 y) {
    float tmp = y.x - y.z;
    return max(vec3(tmp + y.y, y.x + y.z, tmp - y.y), vec3(0.0));
}

// 按最亮通道做可逆色调映射，防止高光噪点主导混合结果。
vec3 tonemap(vec3 c)    { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 invTonemap(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }

// 5 次采样的优化 Catmull-Rom 滤波（避免双线性历史累积导致变糊）。
vec3 sampleHistoryCatmullRom(sampler2D tex, vec2 uv, vec2 texSize) {
    vec2 pos = uv * texSize;
    vec2 center = floor(pos - 0.5) + 0.5;
    vec2 f = pos - center;
    vec2 f2 = f * f;
    vec2 f3 = f2 * f;

    vec2 w0 = f2 - 0.5 * (f3 + f);
    vec2 w1 = 1.5 * f3 - 2.5 * f2 + 1.0;
    vec2 w3 = 0.5 * (f3 - f2);
    vec2 w2 = 1.0 - w0 - w1 - w3;

    vec2 w12 = w1 + w2;
    vec2 tc0  = (center - 1.0) / texSize;
    vec2 tc12 = (center + w2 / w12) / texSize;
    vec2 tc3  = (center + 2.0) / texSize;

    vec3 sum = vec3(0.0);
    sum += texture(tex, vec2(tc12.x, tc0.y )).rgb * (w12.x * w0.y );
    sum += texture(tex, vec2(tc0.x,  tc12.y)).rgb * (w0.x  * w12.y);
    sum += texture(tex, vec2(tc12.x, tc12.y)).rgb * (w12.x * w12.y);
    sum += texture(tex, vec2(tc3.x,  tc12.y)).rgb * (w3.x  * w12.y);
    sum += texture(tex, vec2(tc12.x, tc3.y )).rgb * (w12.x * w3.y );
    float weightSum = (w12.x * w0.y) + (w0.x * w12.y) + (w12.x * w12.y)
                    + (w3.x * w12.y) + (w12.x * w3.y);
    return max(sum / weightSum, vec3(0.0));
}

// 将历史颜色朝盒子中心裁剪，而不是直接 clamp 到盒子角落。
vec3 clipAABB(vec3 boxMin, vec3 boxMax, vec3 center, vec3 history) {
    vec3 dir = history - center;
    vec3 halfExt = max(0.5 * (boxMax - boxMin), vec3(1e-5));
    vec3 unit = abs(dir / halfExt);
    float maxComp = max(unit.x, max(unit.y, unit.z));
    return (maxComp > 1.0) ? (center + dir / maxComp) : history;
}

void main() {
    vec2 texSize = vec2(textureSize(uCurrentColor, 0));
    vec2 invSize = 1.0 / texSize;

    // 1. 3x3 最近深度速度膨胀 + YCoCg 一阶和二阶矩。
    float bestDepth = -1.0; // Reverse-Z：深度越大越近
    ivec2 bestOffset = ivec2(0);
    vec3 m1 = vec3(0.0);
    vec3 m2 = vec3(0.0);
    vec3 currCenter = vec3(0.0);

    for (int y = -1; y <= 1; ++y) {
        for (int x = -1; x <= 1; ++x) {
            vec2 sampleUV = vUV + vec2(x, y) * invSize;
            float d = texture(uDepth, sampleUV).r;
            if (d > bestDepth) {
                bestDepth = d;
                bestOffset = ivec2(x, y);
            }
            vec3 c = tonemap(texture(uCurrentColor, sampleUV).rgb);
            vec3 ycocg = rgbToYCoCg(c);
            m1 += ycocg;
            m2 += ycocg * ycocg;
            if (x == 0 && y == 0) currCenter = c;
        }
    }

    vec2 velocity = texture(uVelocity, vUV + vec2(bestOffset) * invSize).rg;
    vec2 prevUV = vUV - velocity;

    // 2. 丢弃越界的重投影（屏幕边缘新露出的区域）。
    if (any(lessThan(prevUV, vec2(0.0))) || any(greaterThan(prevUV, vec2(1.0)))) {
        outColor = vec4(invTonemap(currCenter), 1.0);
        return;
    }

    // 3. YCoCg 空间的方差裁剪盒（gamma = 1.0..1.25 用于权衡鬼影与闪烁）。
    vec3 mu = m1 / 9.0;
    vec3 sigma = sqrt(max(m2 / 9.0 - mu * mu, vec3(0.0)));
    float gamma = 1.15;
    vec3 boxMin = mu - gamma * sigma;
    vec3 boxMax = mu + gamma * sigma;

    vec3 histRGB = tonemap(sampleHistoryCatmullRom(uHistoryColor, prevUV, texSize));
    vec3 histYCoCg = rgbToYCoCg(histRGB);
    vec3 clippedHistory = yCoCgToRgb(clipAABB(boxMin, boxMax, mu, histYCoCg));

    // 4. 固定混合权重。对响应式像素提高权重，切镜头时设为 1.0。
    float blendAlpha = 0.08;
    vec3 resolved = mix(clippedHistory, currCenter, blendAlpha);
    outColor = vec4(invTonemap(resolved), 1.0);
}
```
```plain
把新的一帧和之前的帧混在一起，让每个像素变成多次微移采样的平均值。难的地方在于剔除已经不再属于这里的旧颜色，否则运动物体后面会拖出鬼影。

1. 查看周围 3 × 3 个像素，取离相机最近那个表面的运动速度，让物体边缘跟着物体一起动。
2. 顺着这个速度倒推上一帧的位置。如果跑出屏幕外，就没有历史可复用，直接用当前颜色。
3. 用更锐利的滤波器读取旧颜色。普通双线性滤波每帧糊一点，很快就会叠成一片模糊。
4. 把旧颜色和当前 3 × 3 像素的颜色范围对比。如果偏离太远，就把它拉回范围边缘。
5. 把 92% 的旧颜色和 8% 的新颜色混合。混合前先把极亮的颜色压一下、混合后再还原，防止单个过曝像素带偏整块区域。
```

### 鬼影与闪烁的权衡

| 参数 | 调高 | 调低 |
| --- | --- | --- |
| 方差盒 `gamma`（`0.75` 到 `1.5`） | 细线闪烁更少 | 新露出区域鬼影更少，但闪烁略增 |
| 混合系数 `alpha`（`0.05` 到 `0.20`） | 响应更快，几乎无鬼影 | 静止时边缘更平滑，但切镜头后稳定更慢 |
| 响应式遮罩（粒子、滚动纹理、玻璃） | 强制使用高 `alpha`（`0.5–1.0`），没有运动向量的特效也不会拖尾 | 火花和滚动屏幕会留下涂抹状拖尾 |

---

## 如何选择方案

| 方案 | 额外显存（1080p） | 公开实测耗时 | 三角形边缘 | 高光与着色器细节 | 主要缺点 |
| --- | --- | --- | --- | --- | --- |
| `4× MSAA`（前向） | `~66 MB` | GTX 470 上 1080p 为 `2.3 ms` | 很好 | 无效 | 在延迟渲染器中开销大，无法消除着色器闪烁 |
| `FXAA` | `0 MB` | GTX 480 上 1920×1200 不到 `1 ms` | 良好 | 无效 | 会柔化细腻纹理，运动时仍会闪烁 |
| `TAA` | `~17 MB` | 在你自己的帧里实测 | 很好 | 很好 | 需要正确的运动向量，可能产生鬼影或模糊 |

MSAA 的数据来自 SMAA 论文，FXAA 的数据来自 NVIDIA 白皮书。两张显卡都很老了，这些数字只用来横向对比思路，实际开销请在自己的渲染管线里实测。

---

## 常见故障模式

- 用带抖动的矩阵算速度。抖动会混进 `currClip - prevClip` 里变成根本不存在的运动，整个静止世界都会晃动发糊。必须用未抖动的矩阵。
- 用普通双线性滤波读历史缓冲。相机只要每帧慢移 0.2 px，每帧叠一点模糊，很快就会把锐利的砖墙抹成一团。改用上面代码里的 Catmull-Rom 滤波。
- 切镜头后保留历史缓冲。上一个房间的画面会在新房间里残留一瞬。切镜头后把 `blendAlpha = 1.0` 保持 1 帧。
- 顶点动了却没写运动向量。在顶点着色器里随风摆动的草，或者带滚动纹理的公告板，在 TAA 下会被拉成条纹。给它们输出运动向量，或者标进响应式遮罩（reactive mask）。
