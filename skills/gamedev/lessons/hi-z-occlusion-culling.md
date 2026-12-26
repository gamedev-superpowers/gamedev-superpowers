# Hi-Z occlusion culling

Also called: Hi-Z, HZB, hierarchical Z-buffer, depth pyramid, two-phase occlusion culling, GPU occlusion culling, Z-pyramid.

A pyramid of farthest depths answers "is this hidden?" in four reads. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hi-z-occlusion-culling/

## Symptoms

- objects behind walls still cost draw calls
- objects pop in a frame late after a fast camera turn
- occlusion culling removes objects that should be visible
- occlusion queries stall the CPU
- frame time does not drop indoors

## Use it when

Use Hi-Z culling in scenes with heavy occlusion: cities, interiors, forests, terrain with hills, and in GPU-driven renderers with thousands of instances. Its value is low in open, flat scenes where little hides anything, and in small scenes where the culling pass costs more than the draws it removes.

## Not when

Skip it for open, flat scenes with little occlusion and for small object counts where frustum culling suffices. For static levels that never change, baked visibility (PVS, portals) is cheaper at runtime.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- which depth builds the pyramid: how stale the occluders are
- second test pass: whether newly visible objects pop
- reduction rule and depth convention: false culling against weak culling
- bounds tightness: how often an object passes that could be rejected
- object against cluster tests: granularity
- views covered, main and shadow: where the saving shows

## Shipping bar

What a shipped version does that a first working version leaves out: Culling runs in two phases: objects and clusters are tested against the depth pyramid of the last frame and the survivors drawn, the pyramid is rebuilt, and only what was rejected is tested again and drawn if it is now visible, with no separate low-poly occluder pass.

Signs of the first-try version, to look for in a render or a run:
- Objects blink or arrive a frame late after a camera turn
- A hand-made occluder mesh has to be maintained
- Things visible through a gap vanish
- Nothing extra is culled indoors

From [GPU-Driven Rendering Pipelines](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf).

## Targets and checks

Render a debug view coloring culled objects; walk behind a large wall and check most objects behind it are culled. Spin the camera 180 degrees in one frame and confirm no object appears a frame late (phase 2 catches it). Count tests, culls and draws per frame and log the compute pass time; it should be a small fraction of the draw time it saves. Check objects crossing the near plane are always visible. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement Hi-Z occlusion culling in a compute pass. Build a max-depth mip pyramid from the depth buffer (min-depth if using reversed Z), padding the base to powers of two with far depth. For each object: project its bounding sphere or AABB to a screen rectangle and its nearest depth in the same projected depth convention as the pyramid; choose mip = ceil(log2(max(1, width, height) in pixels)) clamped to the pyramid, use unfiltered integer loads for the up to 2 x 2 texels covering the rectangle, and cull if the object's nearest depth is farther than all four. Run first against last frame's pyramid reprojected with the current camera (phase 1), draw the survivors, rebuild the pyramid from this frame's depth, re-test objects rejected in phase 1 (phase 2) and draw any that pass. Treat objects that cross the near plane as visible. Write survivors into an indirect draw buffer; do not read results back to the CPU. Report objects tested, culled and drawn per phase.

- **Unity:** Unity 6's GPU occlusion culling works this way for everything the GPU Resident Drawer draws: in URP enable the GPU Resident Drawer, then GPU Occlusion in the active Universal Renderer. The older baked occlusion culling is another technique, deprecated since Unity 6.7. For custom instancing, build the pyramid in a compute shader and cull into a Graphics.RenderMeshIndirect args buffer.
- **Unreal:** Hardware occlusion queries are the default for regular meshes (`r.HZBOcclusion 1` switches to HZB tests). Nanite always culls clusters against the HZB in two passes. Visualize culled objects with `r.VisualizeOccludedPrimitives 1`.
- **Godot:** Godot 4 uses a CPU occlusion culler: bake OccluderInstance3D nodes and enable Rendering > Occlusion Culling. It rasterizes occluders into a small depth buffer with Embree and tests bounding boxes against it, the same idea on the CPU.

## Traps

Building the pyramid with min instead of max (or the reverse with reversed Z), which culls visible objects. Picking a mip level so fine that the box covers more than 2 by 2 texels and reading only four of them. Non-power-of-two depth sizes where the last row or column is dropped from the pyramid. Using only last frame's depth, so objects revealed by a fast camera turn pop in a frame late. Reading the visibility results back to the CPU, which stalls or lags two frames.

## In VR

Test each eye against its own pyramid. For a shared draw list retain anything visible to either eye.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Hierarchical Z-Buffer Visibility](https://doi.org/10.1145/166117.166147) (Ned Greene, Michael Kass, Gavin Miller, 1993). The original Z-pyramid: a hierarchy of depth values that rejects hidden geometry with a few comparisons.
- [GPU-Driven Rendering Pipelines](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf) (Ulrich Haar, Sebastian Aaltonen (Ubisoft), 2015). The talk covers Assassin's Creed Unity cluster culling and separately demonstrates two-phase culling with a refreshed depth pyramid.
- [Hierarchical-Z map based occlusion culling](https://www.rastergrid.com/blog/2010/10/hierarchical-z-map-based-occlusion-culling/) (Daniel Rákos (RasterGrid), 2010). A clear walkthrough with shaders: building the max-depth mip chain, handling odd sizes, choosing the level and the four-texel test.
- [Optimizing the Graphics Pipeline With Compute](https://www.gdcvault.com/play/1023109/Optimizing-the-Graphics-Pipeline-With) (Graham Wihlidal (Frostbite / EA), 2016). Compute culling of clusters and triangles in Frostbite, including depth-pyramid tests and their cost.
- [niagara](https://github.com/zeux/niagara) (Arseny Kapoulkine, 2024). A small open-source Vulkan renderer with a complete depth pyramid build and two-phase occlusion culling you can read in an afternoon.

Shipped games:

- **DOOM Eternal**: GPU triangle culling, plus merging the survivors of up to 256 meshes into one indirect draw, saved up to 5 ms of GPU time in dense scenes. [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf)
