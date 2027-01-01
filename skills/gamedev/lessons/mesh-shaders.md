# Meshlets and mesh shaders

Also called: mesh shader, task shader, amplification shader, meshlet, cone culling, VK_EXT_mesh_shader, DispatchMesh.

Cut meshes into small chunks the GPU can cull and expand like compute work. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mesh-shaders/

## Symptoms

- vertex shading is the bottleneck on dense meshes
- back faces of dense meshes still cost vertex work
- GPU-driven culling is per object and too coarse
- the input assembler limits throughput
- need to generate geometry on the GPU

## Use it when

Use mesh shaders for dense static geometry, GPU-driven renderers and procedural geometry (terrain, hair, particles expanded on the GPU). Keep the classic pipeline for low-poly content, skinned characters where your engine's path is already fast, and any platform that lacks mesh shader support.

## Not when

Skip mesh shaders for low-poly or stylized games, mobile targets without support, and teams without a GPU-driven renderer to plug them into. They do not reduce pixel shading cost, which is the usual bottleneck.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- meshlet size: culling precision against per-meshlet cost
- per-meshlet frustum, cone and occlusion tests: how much is rejected
- task stage amplification: whether it saves more than it costs
- payload and vertex output size: bandwidth between stages
- level of detail selection: tiny triangles
- fallback path: hardware without mesh shaders

## Shipping bar

What a shipped version does that a first working version leaves out: A GPU-driven pipeline culls whole meshes and then their meshlets, tests occlusion with everything in the scene able to occlude, down to single-pixel precision, and draws only what survives.

Signs of the first-try version, to look for in a render or a run:
- A whole mesh is submitted when a corner of it shows
- Only hand-picked occluders hide anything
- Meshlet bounds are never tested

From [How Northlight makes Alan Wake 2 shine](https://www.remedygames.com/article/how-northlight-makes-alan-wake-2-shine).

## Targets and checks

Count meshlets tested and culled per test per frame; on a closed mesh about half of the triangles face away, so that is the ceiling for cone culling; the culled share must rise when meshlets get smaller. Zero means a wrong sign or cutoff. Then fly close along the surface and compare with cone culling off: any hole means the test is too aggressive. Compare vertex shader invocations (pipeline statistics query) between the classic and mesh path. Profile the task shader pass; it should cost far less than the vertex work it saves. Check the fallback path renders identically. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build meshlets offline with meshoptimizer: meshopt_buildMeshlets with 64 vertices, 96 triangles and cone_weight 0.25, then meshopt_computeMeshletBounds for sphere and normal cone. Treat the size as a setting: NVIDIA recommends up to 64/126, AMD up to 128/256. Store per meshlet: vertex index list, packed 8-bit local triangle indices, bounding sphere, cone axis and cutoff. Task/amplification shader: one thread per meshlet, skipping ids past the meshlet count. With d = center - cameraPos, cull if the sphere is outside the frustum, if it fails the Hi-Z test, or if dot(d, coneAxis) >= coneCutoff * length(d) + radius (all triangles face away). Skip the cone test for two-sided materials, and move camera and cone into the same space for scaled or animated meshes. Compact survivors with a wave/subgroup prefix count if one wave covers the group, else with a groupshared atomic counter, and dispatch one mesh group per survivor. Mesh shader: 64-128 threads; call SetMeshOutputCounts, then transform vertices and write primitive indices. Fall back to an index-buffer path where mesh shaders are unsupported. Report meshlets tested, culled by each test, and vertices shaded per frame.

- **Unity:** Unity 6 has no mesh shader stage: its shader directives stop at vertex, tessellation, geometry and fragment. Use the GPU Resident Drawer, or compute culling into Graphics.RenderMeshIndirect, or a native rendering plugin for DX12/Vulkan mesh shaders.
- **Unreal:** Nanite uses mesh shaders for its hardware-rasterized clusters where the GPU supports them (`r.Nanite.MeshShaderRasterization`). There is no mesh shader path for materials on regular meshes, so turn Nanite on instead of writing one.
- **Godot:** Godot has no mesh shader stage (checked in 4.8). Godot's RenderingDevice compute can cull meshlets and write indirect draw arguments as an alternative.

## Traps

Meshlets that are too big, so the normal cones are wide and almost never cull, or too small, so per-meshlet overhead dominates. Building meshlets in index order instead of by adjacency, which duplicates vertices across meshlets. Testing the normal cone from the meshlet's center without adding its radius, which punches holes in nearby surfaces. Writing outputs before calling SetMeshOutputCounts. Shipping without a fallback on hardware or drivers that lack mesh shaders. Expecting a speedup on low-poly scenes that were never vertex-bound.

## In VR

Mesh shaders help VR scenes that are vertex-bound; cull meshlets against the union of both eye frustums, or use multiview with per-view culling in the task shader.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Introduction to Turing Mesh Shaders](https://developer.nvidia.com/blog/introduction-turing-mesh-shaders/) (Christoph Kubisch (NVIDIA), 2018). The introduction of mesh and task shaders: meshlets of up to 64 vertices and 126 primitives, cone culling in the task shader, and why the classic pipeline wastes work.
- [Mesh Shader (DirectX-Specs)](https://microsoft.github.io/DirectX-Specs/d3d/MeshShader.html) (Microsoft, 2020). The DirectX 12 specification: amplification and mesh shader stages, output limits (256 vertices and primitives), payloads and SetMeshOutputCounts.
- [Mesh shaders on AMD RDNA graphics cards: optimization and best practices](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-optimization_and_best_practices/) (AMD GPUOpen, 2024). Measured advice for RDNA: meshlets of up to 128 vertices and 256 triangles, 128 threads per group, and which thread should write which output.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) (Arseny Kapoulkine). meshopt_buildMeshlets and meshopt_computeMeshletBounds: a widely used open-source meshlet builder, with the exact cone-culling formulas in the header and size advice per GPU maker.
- [Mesh Shading for Vulkan](https://www.khronos.org/blog/mesh-shading-for-vulkan) (Khronos Group, 2022). The cross-vendor VK_EXT_mesh_shader extension and how it differs from the NVIDIA-only version.
- [Advanced API Performance: Mesh Shaders](https://developer.nvidia.com/blog/advanced-api-performance-mesh-shaders/) (NVIDIA, 2021). Short do and don't list for mesh shader performance: meshlet sizes, output counts and when the classic pipeline is faster.
- [GPU-Driven Rendering Pipelines](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf) (Ulrich Haar, Sebastian Aaltonen (Ubisoft), 2015). Culling small triangle clusters on the GPU with compute, before mesh shaders existed: the route left when the hardware lacks them.
- [Performance Comparison of Meshlet Generation Strategies](https://jcgt.org/published/0012/02/01/paper-lowres.pdf) (Mark Bo Jensen, Jeppe Revall Frisvad, J. Andreas Bærentzen, 2023). Measures how the way a mesh is cut into meshlets changes render time, from 70 thousand to 39 million triangles; local, greedy builders come out ahead on the NVIDIA hardware tested.
- [How Northlight makes Alan Wake 2 shine](https://www.remedygames.com/article/how-northlight-makes-alan-wake-2-shine) (Remedy Entertainment, 2023). A shipped game's short account of its mesh shader pipeline with mesh and meshlet culling.
- [Transform your geometry with Metal mesh shaders](https://developer.apple.com/videos/play/wwdc2022/10162/) (Apple, 2022). The same pipeline in Metal, where the task shader is called an object shader, with meshlet culling as the example.
  - Verified fact: Metal has mesh shaders, with an object stage before the mesh stage, for generated geometry and for culling meshlets on the GPU.

Shipped games:

- **Alan Wake 2**: Meshes are split into small groups of triangles called meshlets, and the GPU skips each group that is hidden. Anything in the scene can hide anything else, with precision down to a single pixel. [How Northlight Makes Alan Wake 2 Shine](https://www.remedygames.com/article/how-northlight-makes-alan-wake-2-shine)
