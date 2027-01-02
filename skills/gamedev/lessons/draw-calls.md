# Draw calls

Also called: batching, instancing, GPU instancing, SRP Batcher, static batching, dynamic batching, MultiMeshInstance3D, HISM, Instanced Static Mesh, Frame Debugger, RenderMeshInstanced, draw call count.

Fewer, larger orders for the GPU. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/draw-calls/

## Symptoms

- too many animated characters, enemies or units to draw at the target frame rate
- render thread / CPU-bound with a cheap GPU frame
- thousands of draw calls for repeated props
- SetPass calls high in Unity stats

## Use it when

Use it when the CPU side of rendering is slow: forests, crowds, bullets, modular buildings. Look at a frame capture before starting. If the GPU is the slow side because of pixels or triangles, fewer calls will change nothing.

## Not when

For an unexplained slowdown, look for CPU submission cost in a capture. For a scale target, first count how many draws each object adds across all passes and project that cost to the target. Quick test: lower the resolution. If frame time drops a lot you are pixel-bound (see overdraw and render scale), and if the GPU bar is the long one, fewer calls alone may not help. Check which draws the engine actually combines. The Unity SRP Batcher reduces setup work and can still issue a draw for each mesh. Inspect the Frame Debugger or use `stat scenerendering` in Unreal. Do not merge a whole level into one mesh to cut calls, because that defeats culling.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- instancing and merging: how many calls remain for the same objects
- material and pipeline variety: what can be merged at all
- batch size against culling granularity: a merged mesh is drawn whole
- shadow and depth passes: the same objects submitted again
- API and submission threading: cost of each call
- triangle and bounds culling: work sent to the vertex stage

## Shipping bar

What a shipped version does that a first working version leaves out: Instances are batched into single draws, a compute pass removes back-facing, off-screen and tiny triangles and writes the survivors of different meshes that share pipeline state into one index buffer drawn with one indirect call, so opaque and depth draws almost disappear.

Signs of the first-try version, to look for in a render or a run:
- Draw count tracks the number of different meshes on screen
- Shadow passes cost as many calls as the main view
- Vertex work is spent on triangles smaller than a pixel

From [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf).

## Targets and checks

Read the call count at one fixed camera spot before and after: Unity Frame Debugger event count or the Stats window Batches, Unreal `stat scenerendering` (mesh draw calls), Godot Debugger > Monitors > Draw Calls. Assert it fell by the expected factor (for 400 identical crates, from about 400 to a handful). Then check the render-thread or CPU frame time on the same camera path improved; if the count fell but ms did not, calls were not the bottleneck. Compare a screenshot to confirm per-object tint, scale and rotation survived instancing. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Within each pass, group compatible visible objects by mesh, submesh, material and render state. Preserve any required transparency order. Split at the API instance limit and draw each batch in one instanced call, with a buffer of transforms and any per-object values such as tint. Merge small static props when they use the same material and stand close together. Cut down the number of unique materials first, because each one starts a new group.

- **Unity:** GPU Resident Drawer (Unity 6, URP or HDRP, Forward+ or Deferred+) for many copies of a mesh; SRP Batcher for different meshes with the same shader variant; Graphics.RenderMeshInstanced from code. Static Batching merges static props but is off by default in projects created in Unity 6.7. The Frame Debugger says why a batch broke and why the GPU Resident Drawer left an object out.
- **Unreal:** Instanced Static Mesh / HISM components; auto-instancing of identical static meshes; Nanite for high-poly geometry. `stat scenerendering` for draw counts.
- **Godot:** Forward+ draws identical opaque meshes that share a material as instances by itself. Use MultiMeshInstance3D for thousands of copies and split it by area, because all of its instances are culled together. 2D batching is automatic.
- **Web:** Three.js: InstancedMesh for many copies of one geometry and material, BatchedMesh for different geometries with one material. After setMatrixAt, set instanceMatrix.needsUpdate = true. Read renderer.info.render.calls after a frame. PixiJS batches sprites by itself: a change of object type or blend mode starts a new batch, so group them in the drawing order. Docs: [InstancedMesh](https://threejs.org/docs/#api/en/objects/InstancedMesh), [PixiJS performance tips](https://pixijs.com/8.x/guides/concepts/performance-tips).

## Traps

Merging a whole city into one mesh, so it is all drawn even when you see one door. Changing a color through the material, which creates a copy and breaks the group. Uploading transforms for thousands of static objects every frame. Reading advice about a fixed safe number of calls; it depends on the platform, the API and what changes between calls.

## Animated crowds

Bryan Dudash's Animated Crowd Rendering stores animation matrices in a texture. Instances share the mesh and material but select their own clip and time. Keep the original actions, transitions, per-instance tint and matching poses in the shadow pass. Budget texture bytes, instance uploads and draws per pass separately. If the update is still slow, count nearby pair checks before changing renderers.

## In VR

Use single-pass stereo (Multiview on Quest and other Android headsets, single-pass instanced on PC VR and consoles) so each draw renders both eyes; otherwise draw calls double. Check the stereo rendering mode in each platform's XR plug-in settings, because it is set per provider.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Batch, Batch, Batch: What Does It Really Mean?](https://www.nvidia.com/docs/IO/8228/BatchBatchBatch.pdf) (Matthias Wloka (NVIDIA), 2003). The classic measurement of per-draw-call CPU cost and why batching, instancing and atlasing matter. Numbers are dated, the reasoning still holds.
- [Animated Crowd Rendering](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering) (Bryan Dudash, 2007, GPU Gems 3, chapter 2). Instanced skinned meshes sample a texture of bone matrices with a different animation and time for each character.
- [Approaching Zero Driver Overhead in OpenGL](https://gdcvault.com/play/1020791/Approaching-Zero-Driver-Overhead-in) (Cass Everitt, Tim Foley, John McDonald, Graham Sellers, 2014). Multi-draw indirect, persistent buffers and bindless: how modern APIs remove per-draw overhead.
- [GPU-Driven Rendering Pipelines](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf) (Ulrich Haar, Sebastian Aaltonen (Ubisoft), 2015). Moving culling and draw submission to the GPU, the approach behind Unity's GPU Resident Drawer and Nanite.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, §18.4 Optimization (API calls, batching, instancing)). Where draw-call cost comes from and the ordering of fixes.
- [GPU Gems 2: Programming Techniques for High-Performance Graphics and General-Purpose Computation](https://developer.nvidia.com/gpugems/gpugems2/copyright) (Matt Pharr (ed.), 2005, Ch. 3 Inside Geometry Instancing). The instancing methods (and their trade-offs) that cut per-object draw cost for repeated meshes.
- [Optimizing the Graphics Pipeline With Compute](https://www.gdcvault.com/play/1023109/Optimizing-the-Graphics-Pipeline-With) (Graham Wihlidal (Frostbite / EA), 2016). Culling and compacting triangles in compute before they reach the fixed-function pipeline, the GPU-side half of cutting draw and geometry cost.
- [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf) (Jean Geffroy, Axel Gneiting, Yixin Wang (id Software), 2020). How a shipped 60 fps shooter merged geometry and culled triangles on the GPU to get rid of most opaque draw calls.

Shipped games:

- **V Rising**: Adopting ECS early let a small team ship a persistent open world with thousands of interactive objects on PC and PS5. [V Rising: Behind the vampire realm built on 1,600 ECS systems](https://unity.com/resources/stunlock-studios-v-rising)
- **DOOM (2016)**: A pass-by-pass breakdown of one PC frame: clustered forward lighting with two thin G-buffers, a cached shadow atlas, streamed texture tiles, and reflections and TAA that reuse the previous frame. [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/)
- **DOOM Eternal**: GPU triangle culling, plus merging the survivors of up to 256 meshes into one indirect draw, saved up to 5 ms of GPU time in dense scenes. [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf)
- **ABZÛ**: Draw fish as instanced static meshes and animate them with vertex math and a few blend shapes, then keep the picture readable with iconic shapes, tuned fog and cards that brighten the way. [Creating the Art of ABZU](https://www.youtube.com/watch?v=l9NX06mvp2E)
