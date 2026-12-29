## 像素乘以光源

取一块 `1920 × 1080` 的屏幕，约 `207 万`个像素，再加上一个有 `200` 个动态点光源的场景。

普通的前向着色（forward shading）会对每个网格的每一个像素，计算每一盏光源。这意味着每帧 `207 万 × 200 ≈ 4.15 亿`次光照计算，而且因为存在过度绘制（overdraw，即同一个像素被绘制多次），实际还会更多。这 200 盏灯中，大多数可能都离你 80 米远，对这个像素的贡献恰好是 `0.0`。

有三种方法可以避免“所有像素乘以所有光源”：延迟着色（deferred shading）、分块着色（tiled shading）和分簇着色（clustered shading）。

---

## 三种减少光源检测次数的方法

### 延迟着色（Deferred shading）

这一帧分两个阶段绘制：

1. 几何阶段，每个不透明网格只绘制一次，并把它表面的属性写进一组图像，即==G-buffer==。通常有 3 到 4 张，分别存放基础颜色（albedo）、法线、粗糙度与金属度，以及自发光，外加深度。
2. 光照阶段，为每盏光源绘制一个球体或一个圆锥体。只有落在其中的像素会读取 G-buffer，并把这盏光加进去。

代价在于显存带宽。在 `1920×1080` 下，如果 G-buffer 每个像素占 24 字节，大约是 `50 MB`，在第一阶段写入，在第二阶段读取。在 4K 下，每个阶段大约是 `200 MB`。手机可以把一块屏幕分块放在芯片上的高速内存里处理，而桌面 GPU 的所有数据都要经过显存。此外还有两个限制：

- 透明表面不能使用 G-buffer，因为每个像素只能存放一个表面的深度和法线。它们需要单独的前向阶段。
- 硬件 MSAA 通过每个像素存多个采样点来平滑边缘，这会让 G-buffer 大得多。4 个采样点可能使原始存储变为 4 倍，不过压缩和缓存会改变实际的数据流量。这就是为什么延迟渲染引擎依赖 TAA，它借助之前的帧来平滑边缘。

### 分块着色（Tiled shading）

分块着色把屏幕切成正方形的块，通常是 `16×16` 像素。在 1080p 下，这会得到 `120 × 68 = 8,160` 个块。使用前向着色时称为 Forward+，使用 G-buffer 时称为分块延迟着色（tiled deferred）。

1. 第一遍只绘制不透明表面的深度。这很快，因为不做任何着色。
2. 计算着色器遍历每个块。对每个块，它找出其 256 个像素中的最小深度和最大深度（`minDepth` 与 `maxDepth`），并在两者之间构建一个窄的三维体积。它用这个体积测试所有光源，并写出一份很短的光源列表。
3. 在着色阶段，每个像素查找自己所在的块（`floor(gl_FragCoord.xy / 16.0)`），然后只遍历该列表中的光源。

薄弱之处在于，一个块里同时包含近处和远处的东西。比如枪管在 0.5 米处，天空在 500 米处，那么 `minDepth..maxDepth` 就会覆盖整个关卡，沿着这 500 米分布的每一盏光源都会进入列表。

### 分簇着色（Clustered shading）

分簇着色同样在深度方向上切分，从而得到一个由==簇（froxels，或称 clusters）==组成的三维网格。切分面遵循对数规律：靠近相机时很薄，远处则很厚。

```text
对正的视图深度 z，且 0 < zNear < zFar，其对数切片为：
slice = clamp(floor(log(max(z, zNear) / zNear) / log(zFar / zNear) * numSlices), 0, numSlices - 1)

示例（DOOM 2016）：16 × 8 × 24 = 3,072 个簇
  - 剔除光源时不需要为此先做深度预通道（depth pre-pass）
  - 对不透明和透明几何体的处理方式完全相同
  - 深度的跳变不再把整个块的列表都撑满
```

| 方法 | 每像素的光源检测次数 | G-buffer | MSAA | 透明表面 | 主要弱点 |
| --- | --- | --- | --- | --- | --- |
| 前向（Forward） | N（所有光源） | 无 | 原生支持 | 原生支持 | 工作量随每盏光源增长 |
| 延迟（Deferred） | 重叠的光源 | 大（每像素 16–32 字节） | 代价高 | 需要前向阶段 | 显存带宽、材质数量、MSAA |
| 分块前向（Tiled forward，Forward+） | 块的列表 | 无（第一遍用于深度） | 原生支持 | 需要一份忽略不透明表面深度的列表 | 深度跳变会让列表变长 |
| 分簇（Clustered） | 簇的列表 | 无（可选） | 原生支持 | 原生支持 | 列表占用的内存，以及一次计算通道 |

---

## GLSL 中的分块着色器

这个片段着色器读取事先构建好的列表。每个块保存影响它的光源总数，但只保存放得下的那么多索引。光源数超过这个数字时，着色器会改为遍历场景中的全部光源。

```glsl
struct Light {
    vec4 posRadius; // xyz = 世界/视图位置，w = 半径
    vec4 colorInt;  // rgb = 颜色，         w = 强度
};

layout(std430, binding = 0) readonly buffer Lights      { Light lights[]; };
layout(std430, binding = 1) readonly buffer TileCounts  { uint  tileCount[]; };
layout(std430, binding = 2) readonly buffer TileIndices { uint  tileLightIdx[]; };

uniform uint uTileCols;
uniform uint uMaxLightsPerTile;
uniform uint uTotalLights;

vec3 evalPointLight(Light L, vec3 P, vec3 N, vec3 albedo) {
    vec3 toL = L.posRadius.xyz - P;
    float d2 = dot(toL, toL);
    float r  = L.posRadius.w;
    if (d2 == 0.0 || d2 >= r * r) return vec3(0.0);

    float d = sqrt(d2);
    float ndotl = max(dot(N, toL / d), 0.0);
    // 平滑窗口衰减（Karis / UE4），在 r 处精确达到 0
    float ratio = d / r;
    float win = clamp(1.0 - ratio * ratio * ratio * ratio, 0.0, 1.0);
    float atten = (win * win) / (d2 + 1.0);
    return albedo * L.colorInt.rgb * L.colorInt.w * ndotl * atten;
}

vec3 shadeTiled(vec3 P, vec3 N, vec3 albedo) {
    uvec2 tile = uvec2(gl_FragCoord.xy) / 16u;
    uint tileId = tile.y * uTileCols + tile.x;
    uint count  = tileCount[tileId];
    bool overflow = count > uMaxLightsPerTile;
    if (overflow) count = uTotalLights;
    uint base   = tileId * uMaxLightsPerTile;

    vec3 sum = vec3(0.0);
    for (uint i = 0u; i < count; ++i) {
        uint idx = overflow ? i : tileLightIdx[base + i];
        sum += evalPointLight(lights[idx], P, N, albedo);
    }
    return sum;
}
```
```plain
一个像素只计算那些能照到屏幕这一部分的灯。

1. 屏幕被切成 16 × 16 像素的块。前面的步骤已经为每个块列出了灯。找到这个像素所在的块，以及它的列表。
2. 把列表中灯的光加起来。这取决于距离，也取决于光线照射到表面的角度。
3. 灯光恰好在它的范围处结束，因此你永远不会看到边缘。
4. 如果一个块里的灯超过了列表能容纳的数量，就改为遍历所有灯。这样慢一些，但结果是正确的。
```

> [!IMPORTANT] 让每盏光在半径处衰减到零
> `1 / d²` 永远不会等于零。如果一盏灯在其剔除球的边缘仍然贡献 2%，你就会在块的边界上看到一道硬的台阶。要乘以一个平滑的窗口函数，例如 `saturate(1 - (d/r)^4)^2`。

---

## 可能出什么问题

- 列表太短。当 `uMaxLightsPerTile = 32` 时，一次爆炸给一个房间增加了 60 盏灯，就放不下了。多出来的灯会消失，并且随着镜头转动而闪烁。应保留一个共享列表，并为每个块记录偏移量和数量，或使用上面的回退方案，同时记录每一次溢出。
- 像素彼此等待。GPU 会同步地着色一组像素，在循环的同一轮中，它们可能读取到不同的灯。列表短的像素就得等列表长的像素。当列表不同时，不要把一个灯的索引交给整组像素，否则有些像素会用错误的灯着色。
- 延迟渲染器中的透明表面。水、玻璃和粒子无法写入 G-buffer。如果延迟路径是唯一的路径，它们就会得不到光照，或者漏掉动态光源。
- 没有调试视图就调参。在改变块的大小或簇的数量之前，先画一个叠加层，按 `count / maxLights` 给每个块上色。它能显示出深度跳变在哪里让列表变长。
