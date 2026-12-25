# GPU-driven rendering

Also called: Nanite, indirect draw, multi-draw indirect, ExecuteIndirect, GPU Resident Drawer, BatchRendererGroup, meshlets, mesh shaders, virtualized geometry, GPU culling, cluster culling, two-phase occlusion.

Let the gpu decide what to draw, so the cpu cost stops growing with the scene. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gpu-driven-rendering/

## Symptoms

- render thread is saturated by draw calls and culling while the gpu is not busy
- culling tens of thousands of instances takes milliseconds on the cpu
- draw calls grow with the number of objects even after instancing
- frame time is dominated by triangles smaller than a pixel
- dense city or forest scene runs out of draw call budget

## Use it when

Use it when the scene has tens of thousands of instances or very dense meshes, when CPU draw submission or CPU culling is the limit, and when the target has compute shaders and indirect draws (D3D12, Vulkan, Metal, current consoles, desktop WebGPU). Skip it for a few hundred to a few thousand objects, for frames that are GPU-bound on shading or overdraw, and for weak targets such as OpenGL ES 3.0, WebGL2 and old phones. There, use instancing, batching and CPU culling. Inside Unity or Unreal, switch on the engine's version (GPU Resident Drawer, Nanite) before writing your own.

## Not when

Do not go GPU-driven for a few hundred or a few thousand objects. CPU frustum culling with instancing is simpler, debuggable on every platform (GLES, WebGL, old phones) and often just as fast. It also does not help a frame that is bound by shading or overdraw, and Ubisoft's own numbers show a small GPU gain in the geometry passes (under 10%); the win is draw calls on the CPU. Do not write virtualized geometry yourself; use Nanite where it is available. Do not use it where transparency sorting or per-object shader state dominates, because indirect draws share one pipeline state.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- culling granularity, object, cluster or triangle: rejected work against the cost of testing
- occlusion depth source: how much hides behind what and how late disocclusion shows
- draw merging and material binding: how many state changes survive
- CPU work left per object: what still scales with scene size
- cluster size: culling precision against overhead
- shadow and other views: whether they are culled too

## Shipping bar

What a shipped version does that a first working version leaves out: Objects and then triangle clusters are culled on the GPU and drawn with a few indirect calls, occlusion is tested first against last frame's depth pyramid and what was rejected is tested again against this frame's, and shadow views are culled as well, so the CPU no longer scales with the object count.

Signs of the first-try version, to look for in a render or a run:
- CPU frame time still climbs with the number of objects
- Objects appear a frame late when the camera swings or something moves out of the way
- Shadow passes submit geometry the main view culled

Measured cost: In Assassin's Creed Unity the CPU cost was about 75 percent of the previous game's with about 10 times the objects.

From [GPU-Driven Rendering Pipelines](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf).

## Targets and checks

Print two numbers per frame: instances submitted and instances visible after culling, read back two frames late in a debug build only. In a dense street, expect visible to be well under submitted (for example below 20%), and CPU render-thread time to drop. Time the cull and pyramid passes with GPU timestamps: tens of thousands of instances should take a few tenths of a millisecond (Ubisoft measured 0.28 and 0.26 ms for 250,000 objects on Xbox One) and must cost less than the draws they remove. Add a freeze-culling toggle and fly a second camera to check nothing visible is dropped. Flip between the CPU and GPU path and diff the screenshots; they should match. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add a GPU culling path beside the CPU path, behind a toggle. Upload per-instance bounding spheres and mesh ids once, and update only objects that moved. Each frame: reset the per-mesh draw arguments, run a 64-thread compute pass that tests the frustum and then last frame's Hi-Z pyramid, append survivors with one atomic add into a fixed slot range per mesh, and issue one indirect draw per mesh (or a single multi-draw). Build the Hi-Z from the finished depth and run a second pass over objects that were skipped. The pyramid keeps the farthest depth (max, or min with reversed Z). Pick level ceil(log2(longest side of the screen rectangle in pixels)), read the 2x2 texels it touches with point sampling, and compare them with the object's nearest depth. Debug view: tint objects by visible or culled, a freeze-culling mode with a second free camera, and an on-screen submitted-versus-visible count read two frames late.

- **Unity:** Unity 6 URP: turn on the GPU Resident Drawer in the URP Asset (Forward+ or Deferred+, not OpenGL ES; it hands Mesh Renderers to BatchRendererGroup) and tick GPU Occlusion on the Universal Renderer. It also needs the SRP Batcher on, and in Unity 6.0 to 6.3 Compatibility Mode off in the Render Graph settings (6.4 removed that mode). Set BatchRendererGroup Variants to Keep All, which lengthens builds. Exclude an object with the Disallow GPU Driven Rendering component. For your own pipeline use a GraphicsBuffer filled with GraphicsBuffer.IndirectDrawIndexedArgs and Graphics.RenderPrimitivesIndexedIndirect; the Frame Debugger shows what was drawn.
- **Unreal:** Nanite is the engine's GPU-driven path. Enable Nanite on static or skeletal meshes and the engine builds clusters, culls with a two-pass HZB and picks detail itself. Not supported in 5.9: translucent materials, mesh decals, morph targets, forward rendering, MSAA, stereo rendering and lighting channels. Use the viewport Nanite Visualization modes, and r.Nanite 0 to compare against the classic path. Non-Nanite meshes still use GPU Scene and instancing (ISM/HISM components).
- **Godot:** Godot 4's stock renderer has no GPU-driven culling or Nanite equivalent. Culling runs on the CPU (frustum, plus optional baked occluders with OccluderInstance3D) and MultiMeshInstance3D is the instancing tool. A custom pipeline on RenderingDevice can use compute_list_dispatch_indirect and draw_list_draw_indirect, but then you own the whole render path. For big scenes prefer MultiMesh, visibility ranges and mesh LOD.

## Traps

Culling with last frame's depth only, so a fast turn makes objects vanish for a frame; add the second phase or keep the test conservative. Bounds that ignore skinning, animation or vertex displacement, which makes the object disappear at the screen edge. Reading the visible count back to the CPU to size the draw, which brings the stall back; let the indirect call read the count buffer. Per-object state that cannot sit in a buffer: indirect draws share one pipeline state, so merge by shader and use bindless or array textures. DOOM Eternal keeps few uber shaders for this reason. Sorted transparency: atomic appends give an unstable order, so keep transparent objects on the CPU path. Running the cull pass in a scene where little is hidden, which is pure GPU overhead; Unity's own docs warn about this for GPU occlusion.

## Variants

Steps from cheapest to most ambitious. Each one keeps the previous ones and moves more of the decisions onto the GPU.

- **Indirect draw with GPU-written arguments** (2012-2015): Compute fills a buffer of draw arguments and one call (ExecuteIndirect, multi-draw indirect) draws them. Cost: A compute pass, a buffer, and a pipeline state shared by the whole batch.. Good: The CPU no longer touches per-object draws.. Watch out: Needs compute and indirect support, and one shader state per batch..
- **Object and cluster culling** (2015): Test instance bounds, then 64-triangle clusters, and write only survivors. Cost: Two small compute passes and cluster data per mesh.. Good: Removes 20 to 40% of triangles in Assassin's Creed Unity.. Watch out: Meshes must be split into clusters offline..
- **Two-phase Hi-Z occlusion** (2015): Draw last frame's visible set, build a depth pyramid, then test the rest against it. Cost: A pyramid build and a second cull pass, about 0.06 ms for the pyramid on Xbox One.. Good: No occluder authoring, and it works on moving geometry.. Watch out: Sudden camera cuts make the first phase poor..
- **Triangle culling and merging** (2016): A compute prepass drops backfacing, off-screen, tiny and hidden triangles and writes one compacted index buffer per pipeline state. Cost: One compute dispatch per geometry set, and bindless resources.. Good: About 70% of submitted triangles removed in DOOM Eternal, up to 5 ms saved.. Watch out: Requires few shader variants..
- **Meshlets with task and mesh shaders** (2018): Cluster culling moves into the pipeline: a task shader culls meshlets, a mesh shader emits their triangles. Cost: Re-authored geometry (64 vertices, 126 primitives) and hardware that supports mesh shaders.. Good: Culling without an extra buffer round trip.. Watch out: Not available on older GPUs and most phones..
- **Virtualized geometry (Nanite)** (2021): A hierarchy of clusters picks detail per cluster by screen size, with a software rasterizer for tiny triangles and a visibility buffer. Cost: A heavy offline build, streaming, and a modern GPU.. Good: Cost follows screen pixels, not scene complexity.. Watch out: Limits on materials and deformation; not a fit for every platform..

## In VR

In Unreal, Nanite does not support stereo rendering, so use instancing and LODs there. In your own renderer, cull once for both eyes with a frustum (and Hi-Z) that covers both, then draw each eye from the same visible list. Last frame's depth is less reliable under fast head turns at 90 Hz, so keep the second phase.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GPU-Driven Rendering Pipelines](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf) (Ulrich Haar, Sebastian Aaltonen (Ubisoft), 2015). The talk that named the approach: 64-triangle clusters, object then cluster culling in compute, two-phase Hi-Z occlusion. Read the results slides for honest numbers: 20 to 40% of triangles culled, 1 to 2 orders of magnitude fewer draw calls, and a 250,000-object stress test at 2.3 ms GPU and 0.2 ms CPU on Xbox One.
- [Nanite: A Deep Dive](https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf) (Brian Karis, Rune Stubbe, Graham Wihlidal (Epic Games), 2021). What GPU-driven becomes at the far end: clusters of 128 triangles in a hierarchy of detail levels, two-pass HZB occlusion, a visibility buffer, and a software rasterizer for tiny triangles because hardware setup handles about 4 triangles per clock.
- [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf) (Jean Geffroy, Axel Gneiting, Yixin Wang (id Software), 2020). A shipped, modest version: a compute prepass culls triangles (backface, frustum, tiny, occlusion), then merges survivors into one indirect index buffer per pipeline state. About 70% of submitted triangles are removed and dense scenes save up to 5 ms. It works because the game keeps few shader variants and is fully bindless.
- [Indirect drawing](https://learn.microsoft.com/en-us/windows/win32/direct3d12/indirect-drawing) (Microsoft, 2025). ExecuteIndirect in D3D12: command signatures, what the GPU may change per command (draw arguments, vertex and index buffers, root constants), and the alignment rules that cause silent bugs.
- [GPU Driven Rendering (legacy chapter)](https://vkguide.dev/docs/gpudriven/gpu_driven_engines/) (Victor Blanco (vkguide.dev), 2020). A step-by-step Vulkan build of indirect draws, atomicAdd in a compute culling shader, and a depth pyramid from the previous frame. The author marks it legacy, but the structure is the one to copy.
- [Hierarchical-Z map based occlusion culling](https://www.rastergrid.com/blog/2010/10/hierarchical-z-map-based-occlusion-culling/) (Daniel Rákos (RasterGrid), 2010). The original recipe: build the depth mip chain with max reduction, pick the mip so the object's screen rectangle covers about 2x2 texels, compare the nearest depth. Took about 0.2 ms to build on a 2010 GPU. A migrated post, so double-check small details.
- [Introduction to Turing Mesh Shaders](https://developer.nvidia.com/blog/introduction-turing-mesh-shaders/) (Christoph Kubisch (NVIDIA), 2018). Meshlets in hardware: up to 64 vertices and 126 primitives each, and a task shader that culls whole meshlets before the mesh shader runs. Explains why those numbers fit the index packing.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) (Arseny Kapoulkine). Open-source builder of meshlets with bounding cones for backface cluster culling, and the recommended sizes. Build clusters offline with it instead of writing your own.
- [Reducing rendering work on the CPU: GPU Resident Drawer (URP)](https://docs.unity3d.com/Manual/urp/gpu-resident-drawer.html) (Unity, 2026). What Unity 6 does for you: Mesh Renderers go through BatchRendererGroup as instanced batches, with optional GPU occlusion culling. Lists the requirements and the platforms that are left out.
- [Nanite Virtualized Geometry in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine) (Epic Games). What Nanite supports and what it does not (materials, skeletal meshes, world position offset, rendering features), plus the viewport visualization modes for clusters and overdraw.

Shipped games:

- **DOOM Eternal**: GPU triangle culling, plus merging the survivors of up to 256 meshes into one indirect draw, saved up to 5 ms of GPU time in dense scenes. [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf)
- **Alan Wake 2**: Meshes are split into small groups of triangles called meshlets, and the GPU skips each group that is hidden. Anything in the scene can hide anything else, with precision down to a single pixel. [How Northlight Makes Alan Wake 2 Shine](https://www.remedygames.com/article/how-northlight-makes-alan-wake-2-shine)
