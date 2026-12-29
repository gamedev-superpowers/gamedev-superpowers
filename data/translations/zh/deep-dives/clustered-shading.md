## 为什么每个屏幕块一份光源列表还不够

一帧 `1920 × 1080` 的画面有 `2,073,600` 个像素。如果场景中有 `500` 个动态点光源，简单的前向着色器每帧要计算 `2,073,600 × 500 = 10.37 亿` 次光照交互。再加上过度绘制（overdraw，即同一像素被着色多次）。这些光源大多毫无贡献，因为它们在相机背后、在侧面，或者距离太远，根本照不到该像素。

分块着色（tiled shading）可以减少这部分工作。它把屏幕划分为方形的块，通常是 `16 × 16` 像素，并为每个块建立一份光源列表。在平坦的竞技场里，这种方法效果很好。但如果一个块里同时包含近处和远处的东西，效果就差了。例如一个离相机 `2 m` 的栏杆，和一面离相机 `80 m` 的小巷墙壁落在同一块里。

```text
一个二维屏幕块的侧视图（一条很长的视线）：

相机 -->  | 栏杆 (2 m) |   [空气]   * * * *   | 小巷 (80 m) | * *
          ^                                                         ^
          这个块把 2 m 到 80 m 之间的光源都放进同一份列表
```

这样一来，栏杆上的每个像素都要遍历 `78 m` 外的路灯。分簇着色（clustered shading，Olsson、Billeter 和 Assarsson，HPG 2012）还会按视深（即到相机的距离）再划分每个块。这样视锥就变成了一个三维的格子，格子称为==簇（clusters）==，或 froxel。栏杆和小巷落在不同的深度切片里，所以每个像素只需测试与自己深度相近的光源。

---

## 等距切片与对数切片

假设相机的视野从 `near = 0.1 m` 到 `far = 1000 m`，格子有 `24` 个深度切片（`nz = 24`）。

使用线性切片时，每个切片的深度相同：`(1000 - 0.1) / 24 ≈ 41.66 m`。于是切片 `0` 从 `0.1 m` 延伸到 `41.8 m`，这已经是玩家能走到的大部分范围。切片 `10..23` 都在 `416 m` 以外，那里几乎没有需要照亮的东西。

==对数切片（logarithmic slicing）==也叫指数切片（exponential slicing），让每个切片的深度都是前一个切片的同一倍数。这与透视相符：物体随距离缩小，所以从前景到地平线，簇的形状大致保持为立方体。切片 `i` 的起点是 `near * pow(far / near, i / nz)`。

着色器需要反方向的计算：它已经知道像素的深度，要查出它所在的切片。以 `viewZ` 作为正的视深，计算需要一个对数、一个缩放和一个偏移：

```text
i = floor(nz * log(viewZ / near) / log(far / near))
  = floor(log(viewZ) * sliceScale + sliceBias)
```

取 `near = 0.1 m`、`far = 1000 m` 和 `24` 个切片，每个切片的深度是前一个的 `10000^(1/24) ≈ 1.468` 倍：

| 切片 | 近端 Z (m) | 远端 Z (m) | 厚度 (m) |
| ---: | ---: | ---: | ---: |
| 0 | 0.10 | 0.15 | 0.05 |
| 4 | 0.46 | 0.68 | 0.22 |
| 8 | 2.15 | 3.16 | 1.01 |
| 12 | 10.00 | 14.68 | 4.68 |
| 16 | 46.42 | 68.13 | 21.71 |
| 23 | 681.29 | 1000.00 | 318.71 |

切片 `0..12` 以细的步长覆盖前 `14.7 m`，而切片 `16..23` 仍然能覆盖远方的城市。

> [!TIP] 在 CPU 上一次性计算缩放和偏移
> 把 `sliceScale = nz / log(far / near)` 和 `sliceBias = -nz * log(near) / log(far / near)` 作为 uniform 传入。切片就是 `floor(log(viewZ) * sliceScale + sliceBias)`。把结果钳制到 0 到 nz − 1 之间，远平面处也要钳制。DOOM（2016）的演讲给出了同样的公式，只是用了扩展的近平面和远平面。

---

## 列表占用多少内存

一个示例格子有 `16 × 9 × 24 = 3,456` 个簇。在 `1920 × 1080` 下，每个簇覆盖屏幕上 `120 × 120` 像素。更细的格子 `32 × 18 × 24 = 13,824` 个簇，块的大小是 `60 × 60` 像素。第一种格子需要以下缓冲区：

| 缓冲区 | 元素大小 | 数量（`16 × 9 × 24`） | 总字节数 |
| --- | ---: | ---: | ---: |
| `clusterAABBs`（视图空间的最小/最大值） | 32 B（两个 `vec4`） | 3,456 | 110.6 KB |
| `clusterGrid`（`offset`、`count`） | 8 B（两个 `u32`） | 3,456 | 27.6 KB |
| `lightIndices`（紧凑的全局列表） | 4 B（`u32`） | 最多 3,456 × 64 | 884.7 KB |
| `lights`（位置、半径、颜色、强度） | 32 B（两个 `vec4`） | 1,024 个光源 | 32.8 KB |

簇的包围盒是从相机量出来的，所以相机移动时它们保持不变。只有光源在视图空间中的位置会变化。当格子、视口或投影改变时（包括近平面和远平面的距离），需要重新构建包围盒。

---

## WGSL 中的三个阶段

1. 在视图空间中为每个簇构建一个包围盒。只有投影或格子改变时才需要重复这一步。
2. 把点光源与每个包围盒做测试，并把命中结果写入一份共享列表。这一步每帧运行一次。
3. 在片元着色器中，找到像素所在的簇，并让每个光源在其半径处衰减到零。

每个包围盒都是 AABB（轴对齐包围盒），它的各边沿相机的坐标轴。示例假设使用沿负 Z 方向观察的透视相机，并采用标准的 WebGPU 深度。

把每个阶段放在各自的着色器模块中。两个计算阶段共享 `ClusterParams` 和 `ClusterAABB` 的声明。片元辅助函数需要同一个 `params` uniform，以及用于读取光源和区间的只读存储绑定。

### 构建簇的包围盒

```wgsl
struct ClusterAABB {
    minPoint: vec4f,
    maxPoint: vec4f,
};

struct ClusterParams {
    invProj:    mat4x4f,
    gridSize:   vec3u,  // 例如 (16, 9, 24)
    zNear:      f32,
    screenSize: vec2f,  // 像素
    zFar:       f32,
    _pad:       f32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read_write> aabbs: array<ClusterAABB>;

fn screenToView(screenXY: vec2f) -> vec3f {
    let ndc = vec4f(
        screenXY / params.screenSize * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0),
        0.0, // WebGPU/D3D 的 [0, 1] NDC 深度下的近平面
        1.0,
    );
    let view = params.invProj * ndc;
    return view.xyz / view.w;
}

// 求从原点出发的视图空间射线与平面 z = planeZ 的交点。
// 右手视图空间沿 -Z 方向观察，所以 planeZ 为负数。
fn rayToZPlane(rayDir: vec3f, planeZ: f32) -> vec3f {
    return rayDir * (planeZ / rayDir.z);
}

@compute @workgroup_size(1, 1, 1)
fn build_aabbs(@builtin(global_invocation_id) id: vec3u) {
    if (any(id >= params.gridSize)) { return; }

    let tileSize = params.screenSize / vec2f(params.gridSize.xy);
    let minPx = vec2f(id.xy) * tileSize;
    let maxPx = minPx + tileSize;

    // WebGPU/D3D 的屏幕原点在左上角；screenToView 为 NDC 翻转了 Y。
    let minView = screenToView(minPx);
    let maxView = screenToView(maxPx);

    let nz = f32(params.gridSize.z);
    let ratio = params.zFar / params.zNear;
    let sliceNear = -params.zNear * pow(ratio, f32(id.z) / nz);
    let sliceFar  = -params.zNear * pow(ratio, f32(id.z + 1u) / nz);

    let p0 = rayToZPlane(minView, sliceNear);
    let p1 = rayToZPlane(minView, sliceFar);
    let p2 = rayToZPlane(maxView, sliceNear);
    let p3 = rayToZPlane(maxView, sliceFar);

    let idx = id.x + id.y * params.gridSize.x + id.z * params.gridSize.x * params.gridSize.y;
    aabbs[idx].minPoint = vec4f(min(min(p0, p1), min(p2, p3)), 0.0);
    aabbs[idx].maxPoint = vec4f(max(max(p0, p1), max(p2, p3)), 0.0);
}
```
```plain
把相机能看到的一切划分成小盒子，并算出每个盒子的位置。每个盒子都要运行一次。

1. 把屏幕切成块，例如横向 16 块、纵向 9 块。找出属于这个盒子的那个块的两个对角顶点。
2. 把这两个顶点变成从相机出发的射线。
3. 把深度切成片。每一片都是前一片的同一倍数，所以靠近相机的片很薄。
4. 盒子就是两条射线穿过该片前端和后端的区域。保存它的最小角和最大角。
```

### 收集每个簇的光源

```wgsl
struct PointLight {
    posRadius: vec4f,      // xyz = 视图空间位置，w = 半径
    colorIntensity: vec4f, // rgb = 线性颜色，w = 强度
};

struct ClusterSpan {
    offset: u32,
    count:  u32,
};

@group(0) @binding(0) var<uniform> params: ClusterParams;
@group(0) @binding(1) var<storage, read> aabbs: array<ClusterAABB>;
@group(0) @binding(2) var<storage, read> lights: array<PointLight>;
@group(0) @binding(3) var<storage, read_write> spans: array<ClusterSpan>;
@group(0) @binding(4) var<storage, read_write> lightIndices: array<u32>;
@group(0) @binding(5) var<storage, read_write> globalCounter: atomic<u32>;
@group(0) @binding(6) var<storage, read_write> overflowCount: atomic<u32>;

const MAX_LIGHTS_PER_CLUSTER: u32 = 64u;

fn sphereIntersectsAABB(center: vec3f, radius: f32, bmin: vec3f, bmax: vec3f) -> bool {
    let closest = clamp(center, bmin, bmax);
    let d = center - closest;
    return dot(d, d) <= radius * radius;
}

@compute @workgroup_size(64, 1, 1)
fn cull_lights(@builtin(global_invocation_id) gid: vec3u) {
    let clusterCount = params.gridSize.x * params.gridSize.y * params.gridSize.z;
    let c = gid.x;
    if (c >= clusterCount) { return; }

    let bmin = aabbs[c].minPoint.xyz;
    let bmax = aabbs[c].maxPoint.xyz;
    let totalLights = arrayLength(&lights);
    let maxIndices = arrayLength(&lightIndices);

    var localList: array<u32, MAX_LIGHTS_PER_CLUSTER>;
    var count: u32 = 0u;
    var overflowed = false;

    for (var i: u32 = 0u; i < totalLights; i++) {
        let l = lights[i];
        if (sphereIntersectsAABB(l.posRadius.xyz, l.posRadius.w, bmin, bmax)) {
            if (count < MAX_LIGHTS_PER_CLUSTER) {
                localList[count] = i;
                count++;
            } else {
                overflowed = true;
            }
        }
    }

    let offset = atomicAdd(&globalCounter, count);
    if (overflowed || offset + count > maxIndices) {
        atomicAdd(&overflowCount, 1u);
        spans[c] = ClusterSpan(0u, 0xffffffffu);
        return;
    }

    for (var j: u32 = 0u; j < count; j++) {
        lightIndices[offset + j] = localList[j];
    }
    spans[c] = ClusterSpan(offset, count);
}
```
```plain
为每个盒子做一份光源列表。像素只需查看能照到它的光源。

1. 对每个光源，找出盒子上离它最近的那一点。如果这一点在光源的照射范围之内，就把这个光源放进列表。列表最多能放 64 个。
2. 所有列表共用一个很长的数组。共享的计数器给每个盒子分配它自己的那一段，因此没有两个盒子会写到同一个位置。
3. 把列表复制到那里，并记下它从哪里开始、有多长。
4. 如果列表或数组已满，则改为标记这个盒子并计数。绘制代码随后会遍历这个盒子的全部光源。这样慢一些，但结果是正确的。
```

区间的计数为 `0xffffffffu` 时，表示该簇发生了溢出。对于这种簇，跳过索引缓冲区，遍历全部局部光源。每次分发（dispatch）之前，把 `globalCounter` 和 `overflowCount` 重置为 `0`，并确保簇的数量乘以每簇上限，不会超出无符号计数器的范围。当光源超过 `1,024` 个时，把它们以每批 64 个的方式复制到 `var<workgroup>` 内存中。这样，同一个工作组里的线程只需读取一次每个光源，而不必反复从显存中取。

### 找到像素所在的簇并衰减其光源

```wgsl
fn clusterIndex(fragCoord: vec2f, viewZPos: f32, sliceScale: f32, sliceBias: f32) -> u32 {
    let tile = vec2u(clamp(
        fragCoord / (params.screenSize / vec2f(params.gridSize.xy)),
        vec2f(0.0),
        vec2f(params.gridSize.xy - vec2u(1u)),
    ));
    let slice = u32(clamp(
        floor(log(max(viewZPos, params.zNear)) * sliceScale + sliceBias),
        0.0,
        f32(params.gridSize.z - 1u),
    ));
    return tile.x
        + tile.y * params.gridSize.x
        + slice * params.gridSize.x * params.gridSize.y;
}

// 来自 Karis（SIGGRAPH 2013）的平滑窗口，使衰减在半径处精确为零。
fn pointLightAttenuation(dist: f32, radius: f32) -> f32 {
    let invSq = 1.0 / max(dist * dist, 1e-4);
    let r4 = pow(dist / radius, 4.0);
    let window = pow(clamp(1.0 - r4, 0.0, 1.0), 2.0);
    return invSq * window;
}
```
```plain
两个辅助函数，用于借助这些列表进行绘制。

1. 第一个函数找出像素所在的盒子。块由像素在屏幕上的位置决定，切片由深度的对数决定。因此不需要任何搜索。
2. 第二个函数描述光在某个距离上的强度。真实的光永远不会真正衰减到零。这条曲线经过处理，使它恰好在光源的照射范围处归零。否则，你会看到光被突然切断的边界。
```

---

## 常见问题

1. 光源停止的地方出现方形边缘。`1 / d²` 永远不会到零。如果没有上面的平滑窗口，一个在相邻簇中缺失的光源，会在两个簇的边界处突然截止，而那里 `1 / d²` 仍然大于零。
2. 灯光莫名消失。当一个簇中的光源超过 `MAX_LIGHTS_PER_CLUSTER`，或共享的索引缓冲区已满时，被截短的列表会丢掉后面的光源。这往往会留下黑色的矩形，而且灯光会随着相机转动而闪烁。应统计溢出次数，并在调试视图中以热力图显示每个簇的光源数量。
3. 没有上限的光源。一个覆盖整个视野的局部光源会落进每一个簇。应给每个局部光源一个有限的半径，并把平行光放在簇循环之外处理。
4. 视图空间 Z 的符号错误。使用这台相机时，应使用 `-viewPosition.z`。如果没有负号，对数之前的钳制会把每个可见点都移到近平面。
5. 延迟渲染器中的透明表面。分簇前向着色（Unity URP 和 Godot 中的 Forward+）用同一份簇缓冲区为不透明和透明表面打光，并保留硬件 MSAA。延迟渲染器仍然需要为透明表面单独做一次前向渲染。
6. 包围盒过大。围绕一个倾斜簇的轴对齐包围盒，比簇本身还大。在较深的切片中，或视野较宽时，簇外的光源仍可能与其包围盒相交，从而使列表变长。用簇的平面做测试，或使用更小的块，可以减少这种情况。
