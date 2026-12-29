## 绘制调用占用的 CPU 时间

在传统渲染器中，CPU 会逐个遍历场景中的对象。它用相机视锥测试每个包围盒，绑定顶点缓冲区和材质，然后记录一次绘制调用（`vkCmdDrawIndexed` / `DrawIndexedInstanced`）。

时间就花在这里：

- 每一次绘制调用都要占用 CPU 时间来剔除、记录和提交。这段时间随场景中对象的数量增长，即使其中只有很少一部分最终出现在屏幕上。
- 在 60 fps 下，一帧持续 16.7 ms。假设剔除和记录每个对象各需 1 µs（这只是一个例子，请测量你自己的数值）：10,000 个对象耗时 10 ms，50,000 个对象耗时 50 ms，而这还没算上 GPU 绘制任何东西的时间。
- 与此同时，GPU 可能处于空闲状态，等待那些它本可以轻松处理的命令。
- 硬件遮挡查询（`BeginQuery` / `GetQueryObject`）并不能节省 CPU。它们的结果必须从 GPU 传回来，因此要么阻塞流水线，要么晚几帧才到达。当相机快速转动时，道具就会突然跳出来。

在==GPU 驱动渲染（GPU-driven rendering）==中，CPU 只上传一次场景数据，然后发出一条间接绘制命令。GPU 上的计算着色器测试哪些对象可见，选择它们的细节层级，并写出绘制命令。

---

## 共享缓冲区与两阶段剔除

一条 `vkCmdDrawIndexedIndirectCount`（或 DirectX 12 中的 `ExecuteIndirect`）可以绘制数千个不同的网格。要做到这一点，需要满足三件事：

1. 共享的几何缓冲区。所有静态网格的顶点放进一个大的存储缓冲区，它们的索引放进一个大的索引缓冲区。这样每个网格就只需要三个数字，共 12 字节：`{indexCount, firstIndex, vertexOffset}`。
2. 通过编号查找的材质。`gl_DrawID`（或 `firstInstance` / `gl_BaseInstance`）告诉顶点和片元着色器它们属于哪一次绘制。借助它，着色器就能在全局数组中找到对应对象的变换矩阵、材质和纹理。这叫做无绑定（bindless），因为两个网格之间不需要绑定任何东西。
3. 两阶段遮挡剔除。它使用==深度金字塔（depth pyramid）==（层级 Z 缓冲区，即 Hi-Z），也就是深度缓冲区加上一串越来越小的副本，这样只需少量读取就能测试整个对象。帧开始时唯一存在的金字塔是上一帧的，而它在任何有东西移动的地方都已经过时。因此，渲染器先绘制，再构建新的金字塔，然后重新测试被剔除的对象。这样没有对象会晚一帧出现，CPU 也从不需要读回任何东西：

```text
  全部 N 个实例（SSBO）
         │
         ▼
  [第一阶段计算剔除] ──► 视锥测试 + 对照【上一帧】Hi-Z 金字塔测试
         │                    ├─ 当前可见      ──► DrawBuffer_Phase1
         │                    └─ 被上一帧遮挡  ──► FalseNegativeList（保存给第二阶段）
         ▼
  [第一阶段间接绘制] ──► 把通过第一阶段的全部对象绘制到 G-Buffer / 深度
         │
         ▼
  [构建当前 Hi-Z]    ──► 把深度缓冲区降采样为保守的最小/最大 mip 链
         │
         ▼
  [第二阶段计算剔除] ──► 仅对 FalseNegativeList 对照【当前】Hi-Z 重新测试
         │                    （捕捉本帧因相机运动而新显露的对象！）
         ▼
  [第二阶段间接绘制] ──► 绘制新显露的对象（没有一帧的突然出现！）
         │
         ▼
  [重建最终 Hi-Z]    ──► 保存下来，作为下一帧的【上一帧 Hi-Z】
```

> [!NOTE] 反向 Z 的深度金字塔
> 使用反向 Z 时，近平面为 `1.0`，远平面为 `0.0`，深度测试使用 `GL_GREATER`。于是，较小副本中的每个纹素取它所替代的 2×2 纹素的 `min()`，也就是屏幕上该块中最远的深度。金字塔要使用 2 的幂次尺寸，因为奇数尺寸的副本会漏掉一行。当对象投影包围盒的最近深度（`maxZ`）小于纹素（`hizMinZ`）时，说明更近的几何体一定会遮住该对象。

---

## GLSL 中的剔除着色器

这是一个 Vulkan GLSL 4.60 的计算着色器，它并行地剔除实例。它把每个包围球投影到屏幕上，选择金字塔中球体覆盖至多 2×2 纹素的那一层级，并且为每个通过剔除的实例追加一条 `VkDrawIndexedIndirectCommand`。

```glsl
#version 460
#extension GL_KHR_shader_subgroup_ballot : require

layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;

struct InstanceData {
    vec4 sphereBounds;   // xyz = 世界中心，w = 世界半径
    uint indexCount;
    uint firstIndex;
    int  vertexOffset;
    uint materialAndLod;
};

struct DrawIndexedIndirectCommand {
    uint indexCount;
    uint instanceCount;
    uint firstIndex;
    int  vertexOffset;
    uint firstInstance;
};

layout(std430, binding = 0) readonly  buffer Instances { InstanceData instances[]; };
layout(std430, binding = 1) writeonly buffer OutDraws  { DrawIndexedIndirectCommand draws[]; };
layout(std430, binding = 2) writeonly buffer OutIds    { uint visibleInstanceIds[]; };
layout(std430, binding = 3) buffer DrawCounter         { uint drawCount; };

layout(binding = 4) uniform sampler2D hizPyramid; // 反向 Z 的最小深度 mip 链。点采样，边缘钳制。

layout(push_constant) uniform CullParams {
    mat4 view;
    vec4 frustumPlanes[6]; // 归一化的世界空间平面，法线指向内侧
    float P00;             // proj[0][0]
    float P11;             // proj[1][1]
    float zNear;           // 正的近平面距离（反向 Z：深度 = zNear / -viewZ）
    uint  instanceCount;
    vec2  hizSize;         // 基础 mip 的宽、高（像素）
} pc;

// 视图空间球体的精确屏幕空间 AABB（Mara & McGuire 2013）。
// 如果球体与近平面相交则返回 false（保守地标记为可见）。
bool projectSphereToUV(vec3 c, float r, out vec4 aabbUV) {
    if (-c.z - r < pc.zNear) return false;

    vec2 cx = vec2(c.x, -c.z);
    vec2 vx = vec2(sqrt(max(dot(cx, cx) - r * r, 0.0)), r);
    vec2 minx = mat2(vx.x, vx.y, -vx.y, vx.x) * cx;
    vec2 maxx = mat2(vx.x, -vx.y, vx.y, vx.x) * cx;

    vec2 cy = vec2(c.y, -c.z);
    vec2 vy = vec2(sqrt(max(dot(cy, cy) - r * r, 0.0)), r);
    vec2 miny = mat2(vy.x, vy.y, -vy.y, vy.x) * cy;
    vec2 maxy = mat2(vy.x, -vy.y, vy.y, vy.x) * cy;

    // NDC [-1, 1] -> UV [0, 1]。P11 保留其符号：在常见的 Vulkan 投影中为负（y 向下）。
    // 如果是 y 向上的投影并翻转了视口，则改用 0.5 - 0.5 * y。
    vec2 a = vec2(minx.x / minx.y * pc.P00, miny.x / miny.y * pc.P11);
    vec2 b = vec2(maxx.x / maxx.y * pc.P00, maxy.x / maxy.y * pc.P11);
    aabbUV = clamp(vec4(min(a, b), max(a, b)) * 0.5 + 0.5, 0.0, 1.0);
    return true;
}

void main() {
    uint idx = gl_GlobalInvocationID.x;
    bool visible = (idx < pc.instanceCount);
    InstanceData inst;

    if (visible) {
        inst = instances[idx];
        vec3 centerW = inst.sphereBounds.xyz;
        float radius = inst.sphereBounds.w;

        // 1. 六平面世界空间视锥剔除。
        for (int i = 0; i < 6; ++i) {
            if (dot(pc.frustumPlanes[i].xyz, centerW) + pc.frustumPlanes[i].w < -radius) {
                visible = false;
                break;
            }
        }

        // 2. 保守的反向 Z Hi-Z 遮挡测试。
        if (visible) {
            vec3 centerV = (pc.view * vec4(centerW, 1.0)).xyz;
            vec4 uv;
            if (projectSphereToUV(centerV, radius, uv)) {
                vec2 sizePx = (uv.zw - uv.xy) * pc.hizSize;
                float mip = ceil(log2(max(max(sizePx.x, sizePx.y), 1.0)));

                // 在包围盒跨越不超过 2x2 纹素的 mip 层级上，采样四个角。
                float d00 = textureLod(hizPyramid, uv.xy, mip).r;
                float d10 = textureLod(hizPyramid, vec2(uv.z, uv.y), mip).r;
                float d01 = textureLod(hizPyramid, vec2(uv.x, uv.w), mip).r;
                float d11 = textureLod(hizPyramid, uv.zw, mip).r;
                float hizFarthest = min(min(d00, d10), min(d01, d11));

                // 反向 Z 下球体上最近的点（Z 越大越靠近相机）。
                float sphereNearestZ = pc.zNear / (-centerV.z - radius);
                if (sphereNearestZ < hizFarthest) {
                    visible = false;
                }
            }
        }
    }

    // 3. 子组投票压缩：每个 32 或 64 线程的 wave 只做一次全局原子操作。
    uvec4 ballot = subgroupBallot(visible);
    uint localCount = subgroupBallotBitCount(ballot);
    uint baseSlot = 0;
    if (subgroupElect() && localCount > 0) {
        baseSlot = atomicAdd(drawCount, localCount);
    }
    baseSlot = subgroupBroadcastFirst(baseSlot);

    if (visible) {
        uint slot = baseSlot + subgroupBallotExclusiveBitCount(ballot);
        visibleInstanceIds[slot] = idx;
        draws[slot] = DrawIndexedIndirectCommand(
            inst.indexCount,
            1u,
            inst.firstIndex,
            inst.vertexOffset,
            slot
        );
    }
}
```
```plain
让显卡自己决定需要绘制什么。它对场景中的每个对象运行一次。

1. 给对象套上一个球。如果球位于视野之外，就丢弃这个对象。
2. 找出这个球在屏幕上覆盖的矩形。
3. 查出这个矩形中已经绘制的最远的东西。一组越来越小的深度图副本，只用四次采样就能回答这个问题。如果整个球都在它后面，对象就被遮住了，于是丢弃它。
4. 为每个剩下的对象写下一条绘制命令。一组 32 或 64 个线程只用一次请求，就能在列表中预留它们的位置。如果每个线程单独请求，就得排队。
```

---

## 实测耗时

Ubisoft 公布了一个压力场景的耗时（SIGGRAPH 2015）：在 Xbox One 上以 1080p 渲染 250,000 个独立运动的对象，共 1 GB 的网格数据。

| 步骤 | 第一阶段 | 第二阶段 |
| --- | --- | --- |
| 对象剔除与 LOD | 0.28 ms | 0.26 ms |
| 簇剔除 | 0.09 ms | 0.04 ms |
| 绘制（G-buffer） | 1.60 ms | 不到 0.01 ms |
| 深度金字塔 | 0.06 ms | |
| GPU 合计 | 2.3 ms | |
| CPU 合计 | 单核 0.2 ms | |

最后一行显示了收益：25 万个对象只需 0.2 ms 的 CPU 时间。在《刺客信条：大革命》本身中，同一场演讲报告绘制调用减少了 1 到 2 个数量级，但 GPU 的几何工作量只减少了不到 10%。

剔除本身主要是读取内存。每个实例 32 字节，10 万个实例每次遍历就是 3.2 MB，所以要让 `InstanceData` 保持小巧。

着色器的最后一部分同样节省时间。如果没有 `subgroupBallot`，每个通过剔除的线程都会对同一个计数器做自己的 `atomicAdd`，它们就会排起队来。有了它，每个 32 或 64 线程的 wave 只做一次原子操作。

要进一步优化，可以把大网格拆分成==小网格块（meshlets）==，每块通常有 64 个顶点，最多 126 个三角形。对每个小网格块执行相同的视锥和 Hi-Z 测试，再加一个锥体测试，用来剔除背向相机的小网格块。一座半被柱子遮挡的精细雕像，因此能在顶点着色器运行之前，就丢掉大部分被遮挡的三角形。Unreal 的 Nanite 也本着同样的思路，处理每组 128 个三角形的簇。

---

## 常见故障模式，以及何时不该使用

- 只有一个阶段。当相机移过墙角，或切换到新的镜头时，上一帧的深度已经过时。于是对象会缺失一帧。应加入第二阶段，或者在传送或切镜之后跳过 Hi-Z 测试（`dot(prevForward, curForward) < 0.9`）。
- 测试球心，而不是它最近的点（`-centerV.z - radius`）。大型对象的中心可能位于一根细柱子的后面，而对象的正面却先从柱子旁边探出来。于是，尽管你其实看得见它，它却被剔除了。
- 材质种类过多。一次 `DrawIndexedIndirectCount` 只能使用一个管线状态对象运行。如果 10,000 个对象使用了 400 种不同的着色器和混合状态，你仍然需要 400 次调用。应该用一个大的着色器绘制全部不透明几何体，或者使用可见性缓冲区：用单个管线写入 `triangleID + instanceID`，然后在一个全屏计算通道中为材质着色。
- 计算通道与绘制之间缺少屏障。图形队列会读取 `OutDraws` 和 `DrawCounter`。如果没有 `COMPUTE_SHADER → DRAW_INDIRECT` 管线屏障，它可能读得太早，结果就是几何体错乱、几何体消失，或者 GPU 挂起。
- 用在小型游戏上。在几千个对象以内（大多数 2D 游戏、风格化的独立游戏、小型室内竞技场），CPU 视锥剔除加实例化更简单。它更容易用 RenderDoc 调试，也从不需要等待深度金字塔。在 WebGL2 和 OpenGL ES 3.0 这类较旧的目标平台上，你别无选择，因为它们没有计算着色器，也没有 `DrawIndirectCount`。
