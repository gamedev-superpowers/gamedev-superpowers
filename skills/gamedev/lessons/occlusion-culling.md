# Occlusion culling

Also called: Umbra, HZB, Hi-Z, hierarchical Z buffer, occlusion queries, hardware occlusion queries, software occlusion, GPU occlusion culling, OccluderInstance3D, Cull Distance Volume, occluders, hidden object culling.

Skip what is behind the wall. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/occlusion-culling/

## Symptoms

- draw calls stay high in interiors and cities even though little is visible
- frame time does not drop when looking at a wall
- objects pop in when a door opens

## Use it when

In dense scenes with large occluders. Skip it in open fields, space scenes and top-down cameras, where little is hidden and the test only adds cost.

## Not when

Skip it in open fields, space scenes, top-down cameras and small levels: little is hidden, so the test only adds cost. Signals: with the system toggled, the draw count barely changes in your busiest views. Do not mark every small prop as an occluder, only big opaque walls, buildings and terrain. A baked system does not fit procedurally generated or fully dynamic levels (use runtime hierarchical-Z culling there), and it does nothing for a GPU pixel bottleneck or CPU script cost.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Occluders: a few large, simple shapes hide more for each triangle than detailed ones.
- Layout of the level: corners, doors and hills decide how much can be hidden at all.
- Frustum and size culling before the test: fewer objects to check.
- Bounds of the hidden objects: loose boxes stay visible.
- Size of merged meshes: a merged street is visible as soon as one corner is.
- Delay: a result from the last frame shows holes when the camera turns fast.
- What else is tested: shadow casters, lights, particles and animation can use the same answer.
- Draw cost: if draws are already cheap, the test may cost more than it saves.

## Shipping bar

What a shipped version does that a first working version leaves out: Splinter Cell: Conviction draws a chosen set of simple occluders, mostly made by artists, into a 512 by 256 depth image and tests the bounds of every object against it on the GPU. The same system also culls lights, particles, decals and shadow casters. Battlefield: Bad Company does the same job on the CPU, so it can also skip the animation of characters that are hidden.

Signs of the first-try version, to look for in a render or a run:
- Objects appear late when the camera turns quickly
- Every small prop is marked as an occluder
- Hidden characters still animate and cast shadows
- An occluder is larger than the wall it stands for, so things disappear in plain sight

Measured cost: Conviction: 0.52 ms on Xbox 360 for one camera and about 22,000 objects. Bad Company: 2.3 ms of work for each of five SPUs on PS3 with about 6,000 occluder triangles and 3,000 tests.

From [Practical, Dynamic Visibility for Games](https://blog.selfshadow.com/publications/practical-visibility/).

## Targets and checks

Pick three to five fixed camera spots inside the densest area and record draw calls and CPU or GPU frame time with occlusion on and off. It is worth keeping only if net frame time is lower, not just the draw count. Use the engine view (Unreal `r.VisualizeOccludedPrimitives 1` and FreezeRendering, Godot's occlusion buffer debug draw, Unity's occlusion visualization). Take a screenshot with it on and off from the same spot: freeze animation and jitter, then check for missing visible surfaces. Walk through and open a door to check nothing pops in. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Enable occlusion culling where large opaque occluders hide many objects (cities, interiors, terrain ridges): mark big static walls, buildings and terrain as occluders, small props only as occludees, bake visibility for static levels or use GPU hierarchical-Z culling for dynamic ones, and confirm with the engine's culling visualization and draw-call counts that it removes more than it costs.

- **Unity:** Unity 6, URP or HDRP: enable the GPU Resident Drawer, then GPU Occlusion Culling (URP: GPU Occlusion in the active Universal Renderer). The baked system (Window > Rendering > Occlusion Culling) is deprecated since Unity 6.7 and hidden in new projects; use it only where a project already depends on it.
- **Unreal:** On by default (hardware queries / HZB; Nanite uses two-pass HZB). Cut query count with a Cull Distance Volume or per-primitive Min/Max Draw Distance on small props (non-Nanite only), plus level streaming and HLOD. `r.VisualizeOccludedPrimitives 1`, `FreezeRendering` to inspect.
- **Godot:** OccluderInstance3D + Bake Occluders, enabled in Project Settings (Embree-based software raster).

## Traps

Marking every small prop as an occluder, which bloats the bake and the test. Expecting it to help in an open landscape. Forgetting to rebake after moving walls. Doors and moving occluders treated as static, so objects pop in when the door opens.

## In VR

Cull only if hidden in both eyes. A shared frustum covers both views but cannot prove occlusion. Check narrow gaps near the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Hierarchical Z-Buffer Visibility](https://doi.org/10.1145/166117.166147) (Ned Greene, Michael Kass, Gavin Miller, 1993). The depth pyramid used by most GPU occlusion culling today.
- [Visibility Culling using Hierarchical Occlusion Maps](https://doi.org/10.1145/258734.258781) (Hansong Zhang, Dinesh Manocha, Tom Hudson, Kenneth E. Hoff III, 1997). Occluder selection and occlusion maps, the basis of many runtime systems.
- [Occlusion culling](https://docs.unity3d.com/Manual/OcclusionCulling.html) (Unity, 2024). How Unity's baked occlusion culling works and is set up, with the notice that it is deprecated since 6.7 and that GPU occlusion culling replaces it.
- [Visibility and Occlusion Culling](https://dev.epicgames.com/documentation/en-us/unreal-engine/visibility-and-occlusion-culling-in-unreal-engine) (Epic Games, 2024). Hardware occlusion queries, HZB, precomputed visibility and the debug views.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 19 Acceleration Algorithms (occlusion culling)). Occlusion queries, HZB and portal systems.
- [Unreal Engine Game Optimization on a Budget](https://tomlooman.com/unreal-engine-optimization-talk/) (Tom Looman, 2022). Occlusion and distance culling in practice: reduce the number of primitives considered (level streaming, HLOD, distance culling), find wasteful queries on tiny or far objects in RenderDoc, and note that Nanite uses a two-pass HZB on the GPU instead of per-object queries.
- [Doom Engine source code review](https://fabiensanglard.net/doomIphone/doomClassicRenderer.php) (Fabien Sanglard, 2010). Step-by-step pictures of DOOM's renderer: walk the BSP front to back, clip wall segs against an occlusion array, then fill floors and ceilings from visplanes.
- [DOOM source: r_bsp.c — BSP walk and solidsegs](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/r_bsp.c) (id Software, 1997). R_RenderBSPNode walks the tree front to back; the solidsegs array records screen columns already covered so hidden walls are skipped.
- [Visibility preprocessing for interactive walkthroughs](https://doi.org/10.1145/127719.122725) (Seth J. Teller, Carlo H. Séquin, 1991). The cell-and-portal visibility precomputation that Quake's PVS builds on: work out offline which cells can ever see which.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-64.md) (Michael Abrash, 1997, Ch. 64: Quake's Visible-Surface Determination). Why Quake moved from runtime clipping to a precomputed potentially visible set per BSP leaf, and the dead ends on the way there.
- [Quake Source Code Review: rendition](https://fabiensanglard.net/quakeSource/quakeSourceRendition.php) (Fabien Sanglard, 2009). Shows the PVS as a per-leaf bit vector, and why it is run-length compressed to fit 1996 PC memory.
- [PVS](https://developer.valvesoftware.com/wiki/PVS) (Valve, 2026). What the potentially visible set is in GoldSrc/Source maps and how the map compiler computes it; useful for level designers controlling what draws.
- [GPU Gems: Programming Techniques, Tips, and Tricks for Real-Time Graphics](https://developer.nvidia.com/gpugems/gpugems/contributors) (Randima Fernando (ed.), 2004, Ch. 29 Efficient Occlusion Culling). Hardware occlusion queries, how to avoid stalling on their results, and when they pay off.
- [GPU Gems 2: Programming Techniques for High-Performance Graphics and General-Purpose Computation](https://developer.nvidia.com/gpugems/gpugems2/copyright) (Matt Pharr (ed.), 2005, Ch. 6 Hardware Occlusion Queries Made Useful). Coherent hierarchical culling: reuse last frame's query results so the CPU never waits on the GPU.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://github.com/jagregory/abrash-black-book) (Michael Abrash, 1997, Ch. 64 Quake's Visible-Surface Determination). The path from beam trees to the precomputed potentially visible set (PVS) that Quake shipped.
- [Practical, Dynamic Visibility for Games](https://blog.selfshadow.com/publications/practical-visibility/) (Stephen Hill, Daniel Collin, 2011). Two shipped dynamic occlusion systems (Splinter Cell: Conviction's GPU Hi-Z test and Battlefield: Bad Company's software rasterizer) with their trade-offs.

Shipped games:

- **DOOM (1993)**: DOOM walks a BSP tree built offline, so walls come out in front-to-back order. Each wall column it draws is marked as solid, so walls behind it are skipped with no depth buffer. Floors and ceilings are filled afterward from visplanes, and too many of them crashes the game (128 max). [Doom Engine source code review](https://fabiensanglard.net/doomIphone/doomClassicRenderer.php)
- **DOOM Eternal**: GPU triangle culling plus merging survivors into one indirect draw per pipeline state saved up to 5 ms, and only works because the engine keeps very few uber shader variants. [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf)
- **Quake**: After many runtime approaches failed to keep frame time steady, Quake precomputed which BSP leaves can see each other (the PVS) and draws only those. [Quake's Visible-Surface Determination (Graphics Programming Black Book, Ch. 64)](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-64.md)
