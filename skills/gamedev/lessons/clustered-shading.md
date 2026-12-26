# Clustered shading

Give each box of space its own short list of lights. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/clustered-shading/

## Symptoms

- near foreground geometry slows down because of distant lights in the same screen tile
- hard square seams appear where point lights clip at cluster boundaries
- bright lamps disappear or flicker in dense areas when the camera turns
- every fragment evaluates slice 0 after switching to a right-handed camera
- one large-radius local light ruins clustered culling performance

## Use it when

Use clustered forward shading (Forward+) when a scene has dozens to thousands of finite-range local lights and still needs hardware MSAA or transparent surfaces to share the same lighting path. Use clustered deferred when you already pay for a G-buffer for screen-space effects (SSAO, SSR, decals). Stick with plain forward below roughly 8 dynamic lights or on tight mobile/standalone VR bandwidth budgets.

## Not when

Don't build a custom clustered renderer inside Unity, Unreal, or Godot when the engine's built-in Forward+ or deferred path already ships one. Don't use clustering for fewer than ~8 dynamic lights where a simple forward loop is faster and simpler.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Grid dimensions and depth slicing: how many false lights each cluster carries.
- Light radius: overlap is what makes lists long.
- What goes in the lists: decals and reflection probes can share them.
- Where the lists are built: CPU jobs or a compute pass.
- Cap per cluster: overflow drops lights and shows as square patches.
- Shading path: forward keeps transparency and MSAA, deferred avoids overdraw cost.

## Shipping bar

What a shipped version does that a first working version leaves out: idTech 666 (DOOM, 2016) voxelizes lights, decals and environment probes on the CPU, one job per depth slice with logarithmic slicing, into a 16 by 8 by 24 grid; each cluster stores an offset and counts, and opaque and transparent surfaces read the same lists. Its hotspot case is about 300 lights and 1.2 thousand decals.

Signs of the first-try version, to look for in a render or a run:
- Square patches where lighting changes along cluster boundaries when the camera moves
- Transparent surfaces and particles lit differently from the opaque geometry behind them
- Frame time follows the number of lights in the level instead of the number near each pixel

From [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf).

## Targets and checks

Toggle a cluster-count heatmap and assert overflowCount stays 0 on the heaviest camera angle in the scene. Verify exponential slice indices increase monotonically from near to far without NaN on right-handed viewZ. Confirm every local light has a finite culling radius and that screenshots match an uncapped brute-force reference within floating-point tolerance. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build clustered shading in three passes: (1) On grid, viewport or projection changes including near and far planes, run a compute shader to compute view-space AABBs for a 3D frustum grid (e.g. 16x9x24 = 3,456 clusters) using exponential depth slices z_i = near * (far/near)^(i/nz). (2) Each frame, reset a global atomic index counter and overflow counter to 0, then cull every finite-range local light sphere against each cluster AABB (batch lights in workgroup shared memory above ~1,024 lights), cap per-cluster count (e.g. 64), and compact indices into a global buffer with bounds checks. Mark any incomplete span and fall back to testing all local lights for that cluster. (3) In the fragment shader, map (fragCoord, positive viewZ) to the cluster index using precomputed sliceScale/sliceBias uniforms and evaluate inverse-square falloff multiplied by a smooth window that reaches exact zero at light.radius. Keep directional lights outside the cluster loop and expose a heatmap debug view plus overflow counter.

- **Unity:** URP Forward+ uses clustered light culling and supports transparency and MSAA with the same light lists. HDRP uses tiled/clustered culling for lights, decals, and reflection probes.
- **Unreal:** Uses clustered/tiled light grids in both deferred and forward shading paths; inspect overlap with Light Complexity view mode.
- **Godot:** Forward+ is clustered forward. Use the viewport Cluster debug draw modes to inspect light counts per cluster and catch overflows.

## Traps

Using linear depth slices, which lump almost the whole playable level into slice 0. Passing negative view Z to the positive-depth clamp, which sends all fragments to the near plane. Dropping the smooth falloff window so 1/d^2 pops off sharply at cluster boundaries. Allowing unbounded-range local lights that land in every cluster. Silently truncating cluster lists on overflow without counting affected clusters or showing a heatmap.

## In VR

Clustered forward works well for desktop PC VR where MSAA is preferred for stereo sharpness and transparent effects share the light list. On standalone mobile VR headsets, keep cluster grids coarse, local light counts low, and ranges tight to stay inside the 11.1 ms (90 Hz) stereo frame budget.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Clustered Deferred and Forward Shading](https://www.cse.chalmers.se/~uffe/clustered_shading_preprint.pdf) (Ola Olsson, Markus Billeter, Ulf Assarsson, 2012). Introduces 3D view-space clustering of lights to overcome 2D tiled shading's depth-discontinuity problem.
- [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf) (Tiago Sousa, Jean Geffroy, 2016). Production clustered forward architecture in DOOM (2016) binning lights, decals, and reflection probes into one frustum grid.
- [Real-time many-light management and shadows with clustered shading](https://doi.org/10.1145/2776880.2792712) (Ola Olsson, Emil Persson, Markus Billeter, 2015). Practical course notes on cluster bounds, light-list compaction, and scaling shadows with clustered shading.
- [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf) (Brian Karis (Epic Games), 2013). Defines the smooth windowed inverse-square attenuation function that reaches exact zero at the light culling radius.
- [Forward and Forward+ rendering paths in URP](https://docs.unity3d.com/6000.0/Documentation/Manual/urp/rendering/forward-plus-rendering-path.html) (Unity Technologies, 2024). Documents Unity URP's clustered Forward+ path, light limits, and trade-offs vs Forward and Deferred.
- [Overview of renderers](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html) (Godot Engine contributors, 2024). Compares Godot's clustered Forward+ renderer against Mobile and Compatibility paths.
