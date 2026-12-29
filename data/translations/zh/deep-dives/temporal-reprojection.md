## 交易：现在一个采样，随时间得到十六个采样

一帧 1440p 的画面有 370 万个像素。要把三角形边缘做好抗锯齿，每个像素需要许多采样，而 8 倍超采样意味着每 16.7 ms 要着色 2950 万个采样。为了降低这个成本，许多游戏改为把采样分散到时间上：每一帧在像素内部的略微不同位置上只着色==一个采样==，并用一张历史图像记住之前的结果。

这个思路只有在能为每个像素回答一个问题时才成立：*这个表面上一帧在哪里？* 这就是==重投影==（reprojection），其答案是每个像素的==运动向量==（motion vector）。本页的全部内容，以及基于它构建的每一种时间性效果（TAA、TSR、FSR、DLSS、时间降噪器、体积雾、SSR），其成败都取决于这个答案，以及能否判断旧数据什么时候在撒谎。

---

## 第一步：用亚像素偏移给相机抖动

如果相机从不移动，每一帧都会在每个像素中采样同一个位置，历史数据就毫无用处。所以每一帧都要把投影矩阵按一个不同的亚像素偏移量平移。==Halton (2,3) 序列==给出的偏移量能均匀地覆盖像素，不会扎堆，常用 8 或 16 个相位（Karis 2014；INSIDE 的代码使用相同的模式）。

```js
// Halton radical inverse: index i in base b, in [0, 1)
function halton(i, b) {
  let f = 1, r = 0;
  for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); }
  return r;
}
// offset in pixels, centered on 0: 16 phases
function jitter(frame, phases = 16) {
  const i = (frame % phases) + 1;            // skip index 0, which is (0, 0)
  return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
}
// apply to the projection matrix (column-major, clip space spans 2 units across the screen)
function jitteredProjection(proj, frame, width, height) {
  const [jx, jy] = jitter(frame);
  const p = proj.slice();
  // Add the offset times clip.w before the divide. UV origin at bottom left.
  for (let col = 0; col < 16; col += 4) {
    p[col]     += (2 * jx / width)  * proj[col + 3];
    p[col + 1] += (2 * jy / height) * proj[col + 3];
  }
  return p;
}
```
```plain
每一帧把相机移动不到一个像素，使每个像素看向的点都略有不同。16 帧之后，它就看过了 16 个点。

1. 取下一个点，共 16 个。它们均匀分布，既不扎堆也没有空隙。
2. 把它们移动到像素中心附近。
3. 把这段距离加到相机上，使近处和远处的物体在屏幕上移动的量相同。
```

同时要保留==未抖动==的矩阵。运动向量必须描述*表面*的移动，而不是抖动的移动，否则一个完全静止的场景也会显示出运动，历史图像就会因为半个像素而晃动。

上采样器把相位数与缩放倍数绑定在一起：FSR 2 的指南要求大约 8 ×（显示宽度 / 渲染宽度）² 个相位，因此 2 倍上采样使用 32 个相位。

---

## 第二步：运动向量

对每个像素，需要 `uv_now - uv_last_frame`。它有两个来源：

- **相机运动**，用于静态几何体：用抖动矩阵的逆，从深度重建世界坐标，然后用本帧未抖动的矩阵投影一次，再用上一帧的矩阵投影一次，两个屏幕坐标相减。这是一次全屏通道。
- **物体运动**，用于任何自行移动的东西：顶点着色器同时输出当前位置和上一帧的位置（上一帧的模型矩阵，蒙皮网格则用上一帧的骨骼矩阵，顶点动画则用上一帧的时间），像素着色器把两者的差写入 RG16F 目标。

```glsl
// vertex shader: object motion vectors
uniform mat4 viewProj, prevViewProj;      // both UNjittered
uniform mat4 model, prevModel;
out vec4 clipNow, clipPrev;
void main() {
  vec4 p = vec4(position, 1.0);
  clipNow  = viewProj * model * p;
  clipPrev = prevViewProj * prevModel * vec4(prevPosition, 1.0); // prevPosition = last frame's skinned position
  gl_Position = jitteredViewProj * model * p;
}
// fragment shader
in vec4 clipNow, clipPrev; out vec2 velocity;
void main() {
  velocity = (clipNow.xy / clipNow.w - clipPrev.xy / clipPrev.w) * 0.5; // in UV units
}
```
```plain
算出每个表面自上一帧以来在屏幕上移动了多远。

1. 算出一个点现在在屏幕上的位置，以及它在上一帧的位置。相机的移动要算进去，物体的移动和角色姿势的变化也要算进去。
2. 这里忽略相机那一点点的抖动位移。如果把它算进去，静止的东西也会显得在动。抖动只用于绘制。
3. 两个位置之差就是运动量。
```

任何跳过这一通道的物体（例如两次写入同一姿势的蒙皮网格、滚动 UV 的着色器、粒子），可能只保留相机运动。在相机固定的情况下，这意味着读取的是同一个屏幕位置，而那里可能已经是另一个表面：这就是经典的==鬼影拖尾==（ghost trail）。

---

## 第三步：解析（resolve）

解析通道读取当前帧，找到对应的历史像素，决定对它信任多少，然后混合：

```glsl
// Conventional depth (near 0), clamp-to-edge samplers, single mip.
// Mark history invalid on frame one and cuts. Supply a rejection mask
// for newly revealed surfaces and invalid previous projections.
uniform bool historyValid;
uniform sampler2D current, history, velocityTex, depthTex, rejectTex;
uniform vec2 texel;            // 1 / resolution
uniform float alpha;           // weight of the new frame, e.g. 0.1
in vec2 uv; out vec4 outColor;

vec3 toYCoCg(vec3 c) { return vec3( c.r/4. + c.g/2. + c.b/4.,  c.r/2. - c.b/2.,  -c.r/4. + c.g/2. - c.b/4.); }
vec3 toRGB(vec3 c)   { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }

void main() {
  // 1. velocity dilation: use the motion of the closest surface in the 3x3, so edges move with the object
  vec2 best = vec2(0); float bestZ = texture(depthTex, uv).r;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y) * texel; float z = texture(depthTex, uv + o).r;
    if (z < bestZ) { bestZ = z; best = o; }
  }
  vec2 vel = texture(velocityTex, uv + best).xy;
  vec2 prevUV = uv - vel;

  // 2. neighborhood statistics of the current frame, in YCoCg
  vec3 m1 = vec3(0), m2 = vec3(0), cur = toYCoCg(texture(current, uv).rgb);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = toYCoCg(texture(current, uv + vec2(x, y) * texel).rgb);
    m1 += c; m2 += c * c;
  }
  vec3 mu = m1 / 9.0, sigma = sqrt(max(m2 / 9.0 - mu * mu, 0.0));
  vec3 lo = mu - 1.0 * sigma, hi = mu + 1.0 * sigma;     // variance clipping box, gamma = 1

  if (!historyValid || texture(rejectTex, uv).r > 0.5 ||
      any(lessThan(prevUV, vec2(0))) || any(greaterThanEqual(prevUV, vec2(1)))) {
    outColor = vec4(toRGB(cur), 1.0);
    return;
  }

  // 3. rectify the history: clip it toward the box center (not a plain clamp, which shifts hue)
  vec3 hist = toYCoCg(textureLod(history, prevUV, 0.0).rgb);
  vec3 c = 0.5 * (hi + lo), e = 0.5 * (hi - lo) + 1e-4, v = hist - c;
  vec3 a = abs(v / e); float k = max(a.x, max(a.y, a.z));
  if (k > 1.0) hist = c + v / k;

  outColor = vec4(toRGB(mix(hist, cur, alpha)), 1.0);
}
```
```plain
把新的一帧与之前各帧的结果混合在一起。

1. 在本像素周围的 3 × 3 个像素中，找出最近的表面，取它的运动量。这样边缘就会跟着它的物体一起移动。
2. 沿运动方向倒推，找到这个点原来的位置。如果那个位置在屏幕之外、直到现在才被遮住，或者出现了切换镜头，就只取新的颜色。
3. 看看 3 × 3 个像素现在有哪些颜色。如果旧颜色不符合，就把它向这些颜色的中间拉，直到符合为止。这样就能去掉鬼影。
4. 把少量新颜色混入旧颜色中，例如十分之一。
```

这段代码里有三个选择决定了大部分质量：

- **速度膨胀**（取 3 × 3 中最近的深度）：移动物体的抗锯齿边缘一半是背景，它会跟随物体而不是背景移动。
- **YCoCg** 把亮度与颜色分开，于是裁剪盒子紧紧贴住亮度范围，而在几乎不变化的通道上则很窄。
- **方差裁剪**（Salvi 2016）：盒子由 3 × 3 的均值和标准差构成，而不是最小值和最大值。单个很亮的离群像素对它的影响比对最大值的影响要小，因此能更有力地排除鬼影。

---

## 混合背后的数字

混合 `mix(history, current, alpha)` 是一个指数移动平均。取 `alpha = 0.1` 时，一帧在再过 `n` 帧之后的权重是 `0.1 × 0.9^n`：

| 之前的帧数 | 该帧的权重 | 所有更早的帧的总权重 |
| --- | --- | --- |
| 0 | 0.100 | 0.900 |
| 4 | 0.066 | 0.590 |
| 10 | 0.035 | 0.314 |
| 22 | 0.010 | 0.089 |

对于方差相同、互不相关且没有裁剪的独立采样，这种混合的==有效采样数==约为 `(2 − alpha) / alpha ≈ 19` 个。重复的抖动相位和相关的帧会削弱这种收益。这也解释了为什么在排除失败时，鬼影大约要在 20 帧内消退，60 fps 下约为三分之一秒。把 alpha 提高到 0.2 会更快地减弱旧信号，有效采样数降到 9：闪烁也会更多。大多数引擎保留 90% 到 95% 的历史，并按像素调整 alpha（在历史被强烈裁剪的地方，或像素刚刚出现的地方，取更大的值）。

---

## 失败模式，以及各自调整哪个参数

| 你看到的现象 | 原因 | 修复方法 |
| --- | --- | --- |
| 相机静止时，挥动的手臂后面有拖影 | 蒙皮网格写入了零速度（上一帧与当前帧的姿势相同） | 保留上一帧的骨骼矩阵，并输出 `prevPosition` |
| 整个画面晃动半个像素 | 抖动被留在了运动向量里 | 用未抖动的矩阵构建速度 |
| 粒子和烟雾被拉成拖影 | 半透明特效不写入速度，被错误地裁剪 | 在 TAA 之后绘制它们，或者给上采样器提供一张响应遮罩 |
| 移动中的汽车边缘在背景上留下鬼影 | 没有速度膨胀 | 使用最近深度的 3 × 3 速度 |
| 细线和栅栏闪烁或消失 | 盒子太紧：大多数帧中，亚像素细节都在邻域范围之外 | 使用更宽的盒子（gamma 1.25），或使用防闪烁的亮度加权（Karis 2014） |
| 即使静止，画面也很柔和 | 双线性的历史采样每帧都在模糊 | 使用 Catmull-Rom（5 次采样）的历史采样，再加轻微锐化；上采样时使用负 mip 偏移 `log2(renderWidth / displayWidth)` |
| 切换镜头后出现拖影 | 看起来有效、实际上无关的历史数据 | 在切换时重置历史（一帧内 `alpha = 1`） |
| 滚动的纹理或 UV 动画的水面出现鬼影 | 运动在材质里，而不在几何体上 | 把纹理运动换算成屏幕运动，或把这些像素标记为响应式 |

---

## 什么时候这个循环是错误的工具

时间累积假设画面相对于帧率变化缓慢。快速、不可预测的内容，例如火花、枪口火焰、雨丝和 UI，应该在解析之后绘制。像素风和扁平的 2D 游戏收益很小，还要付出画面变柔和的代价；这时 FXAA 或 SMAA，或者直接以原生分辨率渲染，才是更好的选择。同样帧数的拖影，在 30 fps 下持续的时间是 60 fps 下的两倍。

---

## 来源

- Brian Karis, *High Quality Temporal Supersampling*, SIGGRAPH 2014 Advances in Real-Time Rendering: https://advances.realtimerendering.com/s2014/epic/TemporalAA.pptx
- Marco Salvi, *An Excursion in Temporal Supersampling*, GDC 2016: https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf
- Lasse Jon Fuglsang Pedersen, *Temporal Reprojection Anti-Aliasing in INSIDE*, GDC 2016，以及代码：https://github.com/playdeadgames/temporal
- Lei Yang, Shiqiu Liu, Marco Salvi, *A Survey of Temporal Antialiasing Techniques*, Eurographics 2020 STAR, doi:10.1111/cgf.14018
- AMD, *FidelityFX Super Resolution 2 technique guide*（抖动相位数、响应遮罩、mip 偏移）: https://gpuopen.com/manuals/fidelityfx_sdk/techniques/super-resolution-temporal/
- Emilio Lopez, *Temporal AA and the Quest for the Holy Trail*, 2022: https://www.elopezr.com/temporal-aa-and-the-quest-for-the-holy-trail/
