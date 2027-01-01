## What draw calls cost the CPU

In a traditional renderer, the CPU goes through the objects of the scene one by one. It tests each bounding box against the camera frustum, binds the vertex buffer and the material, and records a draw call (`vkCmdDrawIndexed` / `DrawIndexedInstanced`).

This is where the time goes:

- Every draw call costs CPU time to cull, record and submit. ==That time grows with the number of objects== in the scene, even when few of them end up on screen.
- At 60 fps a frame lasts 16.7 ms. Say culling and recording take 1 µs per object (an example; measure your own): 10,000 objects cost 10 ms, and 50,000 cost 50 ms, before the GPU has drawn anything.
- Meanwhile the GPU can sit idle, waiting for commands it could easily handle.
- Hardware occlusion queries (`BeginQuery` / `GetQueryObject`) do not save the CPU. Their answer has to travel back from the GPU, so it stalls the pipeline or arrives a few frames late, and props pop in when the camera turns fast.

In ==GPU-driven rendering==, the CPU uploads the scene data once and issues a single indirect draw command. Compute shaders on the GPU test which objects are visible, choose their level of detail and write the draw commands.

---

## Shared buffers and two-phase culling

One `vkCmdDrawIndexedIndirectCount` (or `ExecuteIndirect` in DirectX 12) can draw thousands of different meshes. Three things have to be in place for that:

1. Shared geometry buffers. The vertices of all static meshes go into one large storage buffer, and their indices into one large index buffer. Each mesh is then three numbers, 12 bytes: `{indexCount, firstIndex, vertexOffset}`.
2. Materials that are looked up by number. `gl_DrawID` (or `firstInstance` / `gl_BaseInstance`) tells the vertex and fragment shaders which draw they belong to. With it, they find the transform matrix, the material and the textures of the object in global arrays. This is called bindless, because nothing has to be bound between two meshes.
3. ==Occlusion culling in two phases.== It uses a ==depth pyramid== (hierarchical Z-buffer, or Hi-Z), which is the depth buffer plus a chain of smaller and smaller copies, so that a few reads can test a whole object. The only pyramid that exists when a frame starts is the one of the last frame, and it is out of date wherever something has moved. So the renderer draws, builds a new pyramid and tests the rejected objects again. No object appears a frame late, and the CPU never has to read anything back:

```text
  All N Instances (SSBO)
         │
         ▼
  [Phase 1 Compute Cull] ──► Frustum test + test against PREV-FRAME Hi-Z pyramid
         │                    ├─ Visible now      ──► DrawBuffer_Phase1
         │                    └─ Occluded by prev ──► FalseNegativeList (save for Phase 2)
         ▼
  [Phase 1 Indirect Draw] ──► Draw everything that survived Phase 1 into G-Buffer / Depth
         │
         ▼
  [Build Current Hi-Z]    ──► Downsample Depth buffer into conservative min/max mip chain
         │
         ▼
  [Phase 2 Compute Cull] ──► Re-test ONLY FalseNegativeList against CURRENT Hi-Z
         │                    (catches objects newly revealed by camera motion THIS frame!)
         ▼
  [Phase 2 Indirect Draw] ──► Draw newly disoccluded objects (zero 1-frame pop-in!)
         │
         ▼
  [Rebuild Final Hi-Z]    ──► Saved as next frame's Prev-Frame Hi-Z
```

> [!NOTE] The depth pyramid with reverse-Z
> With reverse-Z, the near plane is `1.0`, the far plane is `0.0` and the depth test is `GL_GREATER`. Each texel of a smaller copy then takes the `min()` of the 2×2 texels it replaces, which is the farthest depth in that tile of the screen. Use a power-of-two pyramid, because a copy with an odd size leaves a row out. When the closest depth of an object's projected bounding box (`maxZ`) is less than the texel (`hizMinZ`), nearer geometry is certain to hide the object.

---

## A culling shader in GLSL

This Vulkan GLSL 4.60 compute shader culls instances in parallel. It projects each bounding sphere onto the screen, picks the level of the pyramid where the sphere covers at most 2×2 texels, and appends one draw command (`VkDrawIndexedIndirectCommand`) for every instance that survives.

```glsl
#version 460
#extension GL_KHR_shader_subgroup_ballot : require

layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;

struct InstanceData {
    vec4 sphereBounds;   // xyz = world center, w = world radius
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

layout(binding = 4) uniform sampler2D hizPyramid; // Reverse-Z min-depth mip chain. Point sampling, clamp to edge.

layout(push_constant) uniform CullParams {
    mat4 view;
    vec4 frustumPlanes[6]; // Normalized world-space planes, normals pointing inward
    float P00;             // proj[0][0]
    float P11;             // proj[1][1]
    float zNear;           // Positive near-plane distance (Reverse-Z: depth = zNear / -viewZ)
    uint  instanceCount;
    vec2  hizSize;         // Base mip width, height in pixels
} pc;

// Exact screen-space AABB of a view-space sphere (Mara & McGuire 2013).
// Returns false if sphere intersects the near plane (conservatively mark visible).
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

    // NDC [-1, 1] -> UV [0, 1]. P11 keeps its sign: negative in the usual Vulkan projection (y down).
    // With a y-up projection and a flipped viewport, use 0.5 - 0.5 * y instead.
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

        // 1. Six-plane world-space frustum cull.
        for (int i = 0; i < 6; ++i) {
            if (dot(pc.frustumPlanes[i].xyz, centerW) + pc.frustumPlanes[i].w < -radius) {
                visible = false;
                break;
            }
        }

        // 2. Conservative Reverse-Z Hi-Z occlusion test.
        if (visible) {
            vec3 centerV = (pc.view * vec4(centerW, 1.0)).xyz;
            vec4 uv;
            if (projectSphereToUV(centerV, radius, uv)) {
                vec2 sizePx = (uv.zw - uv.xy) * pc.hizSize;
                float mip = ceil(log2(max(max(sizePx.x, sizePx.y), 1.0)));

                // Sample the 4 corners at the mip where the box spans <= 2x2 texels.
                float d00 = textureLod(hizPyramid, uv.xy, mip).r;
                float d10 = textureLod(hizPyramid, vec2(uv.z, uv.y), mip).r;
                float d01 = textureLod(hizPyramid, vec2(uv.x, uv.w), mip).r;
                float d11 = textureLod(hizPyramid, uv.zw, mip).r;
                float hizFarthest = min(min(d00, d10), min(d01, d11));

                // Closest point on the sphere in Reverse-Z (larger Z = closer to camera).
                float sphereNearestZ = pc.zNear / (-centerV.z - radius);
                if (sphereNearestZ < hizFarthest) {
                    visible = false;
                }
            }
        }
    }

    // 3. Subgroup ballot compaction: 1 global atomic per wave of 32 or 64 threads.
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
Lets the graphics card decide what it has to draw. It runs once for every object in the scene.

1. Put a ball around the object. If the ball lies outside the view, drop the object.
2. Find the rectangle that the ball covers on the screen.
3. Look up the farthest thing that is already drawn in this rectangle. A set of ever smaller copies of the depth picture answers that with four samples. If the whole ball lies behind it, the object is hidden, so drop it.
4. Write a draw command for each object that is left. A group of 32 or 64 reserves its places in the list with one request. Single requests would have to queue.
```

---

## Measured timings

Ubisoft published timings for a stress scene (SIGGRAPH 2015): 250,000 separate moving objects and 1 GB of mesh data on an Xbox One at 1080p.

| Step | First phase | Second phase |
| --- | --- | --- |
| Object culling and LOD | 0.28 ms | 0.26 ms |
| Cluster culling | 0.09 ms | 0.04 ms |
| Draw (G-buffer) | 1.60 ms | under 0.01 ms |
| Depth pyramid | 0.06 ms | |
| GPU in total | 2.3 ms | |
| CPU in total | 0.2 ms on one core | |

The last row shows the gain: ==a quarter of a million objects== for 0.2 ms of CPU time. In Assassin's Creed Unity itself, the same talk reports 1 to 2 orders of magnitude fewer draw calls, but less than 10% off the GPU's geometry work.

Culling itself is mostly reading memory. At 32 bytes per instance, 100,000 instances are 3.2 MB per pass, so keep `InstanceData` small.

The last part of the shader saves time as well. Without `subgroupBallot`, every surviving thread does its own `atomicAdd` on the same counter, and they queue up. With it, each wave of 32 or 64 threads does one.

To go further, split large meshes into ==meshlets==, small pieces with typically 64 vertices and up to 126 triangles each. Run the same frustum and Hi-Z tests for every meshlet, plus a cone test that rejects those facing away from the camera. A detailed statue half behind a pillar then loses most of its hidden triangles before a vertex shader runs. Unreal's Nanite works on clusters of 128 triangles in the same spirit.

---

## Common failure modes, and when to leave it out

- Only one phase. The depth of the last frame is out of date when the camera moves past the corner of a wall or cuts to a new shot. Objects are then missing for a frame. Add the second phase, or skip the Hi-Z test after a teleport or a camera cut (`dot(prevForward, curForward) < 0.9`).
- Testing the center of the sphere instead of its nearest point (`-centerV.z - radius`). The center of a large object can lie behind a thin pillar while the front of the object sticks out before it. The object is then culled although you can see it.
- Too many kinds of material. One `DrawIndexedIndirectCount` runs with one pipeline state object. If 10,000 objects use 400 different shaders and blend states, you still need 400 calls. Draw all opaque geometry with one large shader, or use a visibility buffer: write `triangleID + instanceID` with a single pipeline, then shade the materials in a full-screen compute pass.
- A missing barrier between the compute pass and the draw. The graphics queue reads `OutDraws` and `DrawCounter`. Without a `COMPUTE_SHADER → DRAW_INDIRECT` pipeline barrier, it may read them too early, and you get broken geometry, no geometry or a GPU that hangs.
- ==Using it for a small game.== Up to a few thousand objects (most 2D games, stylized indie games, small indoor arenas), frustum culling on the CPU plus instancing is simpler. It is easier to debug in RenderDoc and never waits for a depth pyramid. On older targets such as WebGL2 and OpenGL ES 3.0 you have no choice, because they lack compute shaders and `DrawIndirectCount`.
