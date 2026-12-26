# Level of detail

Also called: LOD, HLOD, LODGroup, Mesh LOD, LOD crossfade, discrete LOD, continuous LOD, distance LOD, mesh simplification, decimation, LOD popping, visibility ranges.

Simpler models for things far away. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/level-of-detail/

## Symptoms

- too many triangles in the distance
- visible popping between LODs
- LODs flicker at a threshold distance

## Use it when

Use it for trees, rocks, buildings, characters and anything that appears both near and far. Reduce more than triangles: use fewer bones, cheaper materials and slower animation updates. A small room or a fixed camera rarely needs it. Unreal's Nanite does this automatically for supported meshes.

## Not when

Do not add LODs to a fixed camera, a small room, or objects that never appear small. Skip them for meshes under a few hundred triangles, and in Unreal for static meshes with Nanite on, which does it itself. LODs only cut vertex and triangle work (and bone or material cost if you lower those): if the capture shows you are CPU-bound on draw calls or pixel-bound (see overdraw and render scale), LODs will not change frame time. Check the triangle count and GPU vertex time first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Switch size on the screen: how early the cheap version appears.
- Triangles left in each version, and the shape they keep: outline first.
- The swap: a fade or dither hides the pop, and drawing both versions for a moment costs more.
- Materials: a distant version with the same number of materials keeps its draw calls.
- Impostors: replace the last version when an object is only a few pixels wide.
- Bones, animation rate and shadows: often cost more than the triangles of a distant character.
- Number of objects: merging distant ones or culling them can save more than another version.
- Who makes them: versions that somebody has to remember to build go missing.

## Shipping bar

What a shipped version does that a first working version leaves out: Halo: Reach made low-detail models automatically, because in earlier Halo games artists could attach their own and mostly forgot to. Each asset got a default when it was updated, down to about 10% in one example: a character of around 10,000 vertices became about 1,000, with materials and skinning carried over so that it still animated. The team switched objects at about 30 times their bounding radius. Artists could turn it off for any part that came out badly or replace it by hand.

Signs of the first-try version, to look for in a render or a run:
- Some large assets have no low version and nobody noticed
- The low version keeps every material, so the draw count does not fall
- The outline changes at the switch
- The switch uses a fixed distance for objects of every size

From [Automated Level of Detail Generation for HALO: REACH](https://www.youtube.com/watch?v=tnzcuJOT1ek).

## Targets and checks

At one fixed camera spot (for example 100 rocks spread near to far), log the triangle count and GPU ms with LODs off and on; the triangle count should fall by the ratio you designed (for instance 1,280 to 80 to 20 per rock far away) and the GPU time should follow. Take a screenshot at each switch distance and compare against the higher LOD; the difference should be small. Oscillate the camera distance about 3% around each threshold for 5 s and count LOD changes: with hysteresis of about 10% you should see one or two, not dozens. Check that shadows use the same LOD. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make two to four versions, each with a half to a quarter of the triangles before it. Choose by the share of the screen the object covers, not by distance alone, so zoom and field of view are included. Switch back at a slightly larger size than you switch down, about 10%, to stop flicker. Fade between versions where the swap is visible.

- **Unity:** LODGroup (switches by screen relative height), Fade Mode Cross Fade + LOD Cross Fade in URP; Mesh LOD (Unity 6.2+) for auto-generated LODs.
- **Unreal:** Static Mesh LOD Screen Size and auto LOD generation; Nanite for most static geometry; HLOD for distant clusters. For skeletal meshes: Update Rate Optimization (bEnableUpdateRateOptimizations), VisibilityBasedAnimTickOption, and the Animation Budget Allocator.
- **Godot:** Automatic mesh LOD on import (lod_bias), visibility ranges (HLOD) with fade.

## Traps

Switching on one exact value, so the model flickers when the camera breathes. Simplifying until the outline changes, which the eye notices before anything else. Keeping the full set of bones on a character ten pixels tall. Making the first step too late, so the expensive version is used almost everywhere. Using a different version for the shadow than for the object, which leaves dark patches on its surface.

## Variants

LOD variants differ in what they swap for the full model and how smooth the swap is. The cheap ones swap meshes by distance, and the heavy ones change how the whole scene is stored.

- **Discrete LOD meshes** (1976 →): Keep two to four simpler versions of each model and switch by projected screen size, with a margin so it does not flicker at the boundary. Cost: low; extra meshes in memory and one size test per object. Good: simple, predictable, works everywhere, and also cuts bones, materials and animation cost. Watch out: visible pops at the switch; every LOD is another asset to make and keep.
- **Cross-fade / dithered transitions** (2010s →): Draw both LODs during the switch and blend them with a fade value the engine passes to the shader, typically as a dither pattern so nothing needs sorting. Unity's LOD Group has a Cross Fade mode for this. Cost: low to medium; two LODs drawn during the overlap, extra shader variants. Good: hides the pop of discrete LODs without changing the assets. Watch out: a dither shows without TAA or an upscaler; double cost while fading; shadow casters must fade the same way.
- **Impostors** (1995 →): Replace a distant object (a tree, a building) with a textured quad, or a set of captured views chosen by view direction. A cluster can be baked into one image. Cost: very low per object; two triangles and a texture lookup, plus memory for the views. Good: forests and crowds at far distances for almost nothing; batches well. Watch out: flat: parallax errors up close; lighting is baked into the views unless normals and depth are captured; pops between views.
- **HLOD (merged proxy meshes)** (2001 →): Merge a cluster of nearby objects into one simplified mesh and one material that replaces all of them at a distance. Unreal's World Partition HLOD layers do this and also stand in for streaming cells that are not loaded. Cost: low at runtime; a bake step and storage for the proxies. Good: cuts draw calls as well as triangles, by grouping many objects in one draw. Watch out: must be rebuilt when the content changes; merged materials lose detail; a visible switch from the cluster to the objects.
- **Progressive meshes (continuous LOD)** (1996 →): Store a coarse base mesh plus an ordered list of vertex splits. Apply as many as the budget allows, so the mesh can have a triangle count near the target, even per view. Cost: medium; applying splits and updating buffers each frame. Good: fine steps in detail and smooth transitions when vertices morph between levels. Watch out: per-frame mesh changes fight static GPU buffers and instancing; awkward with skinning, UV seams and hard edges; rarely used in games.
- **Virtualized geometry (Nanite)** (2021, Unreal Engine 5): Cut meshes into small clusters in a hierarchy. Each frame, pick clusters whose error is about a pixel, cull on the GPU, and draw tiny triangles with a software rasterizer. Cost: high fixed cost that stays roughly flat as scene detail grows. Good: no LOD authoring and no pops, film-detail meshes, and detail scales with the screen. Watch out: supports a limited set of mesh and material types, so keep another LOD path for the rest; large data; a baseline cost on low-end GPUs.

## In VR

Use the larger projected size from the two eyes to choose one shared LOD. Check fades and silhouettes in both eyes and measure the cost during overlap.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Surface Simplification Using Quadric Error Metrics](https://doi.org/10.1145/258734.258849) (Michael Garland, Paul S. Heckbert, 1997). The edge-collapse simplifier used by most LOD generators (meshoptimizer, Simplygon-style tools).
- [Level of Detail for 3D Graphics](https://www.sciencedirect.com/book/9781558608382/level-of-detail-for-3d-graphics) (Luebke, Reddy, Cohen, Varshney, Watson, Huebner, 2002, Part II Application (selection, transitions, hysteresis) and Part III Advanced issues (perceptual metrics)). The full reference on choosing screen-space error metrics, hysteresis and blending.
- [Progressive Meshes](https://doi.org/10.1145/237170.237216) (Hugues Hoppe, 1996). Continuous LOD via reversible edge collapses and geomorphing between levels.
- [Nanite: A Deep Dive](https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf) (Brian Karis, Rune Stubbe, Graham Wihlidal (Epic Games), 2021). How cluster-based, screen-space-error LOD removes discrete LOD switching entirely.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) (Arseny Kapoulkine). Fast production-quality simplifier and vertex cache optimizer for generating LODs.
- [Unreal Engine Game Optimization on a Budget](https://tomlooman.com/unreal-engine-optimization-talk/) (Tom Looman, 2022). The animation section covers LOD for skeletal meshes, the part static-mesh LOD guides skip: Update Rate Optimization (URO) for distant characters, VisibilityBasedAnimTickOption, OnlyTickPoseWhenRendered, and the Animation Compression Library.
- [GPU Gems 2: Programming Techniques for High-Performance Graphics and General-Purpose Computation](https://developer.nvidia.com/gpugems/gpugems2/copyright) (Matt Pharr (ed.), 2005, Ch. 2 Terrain Rendering Using GPU-Based Geometry Clipmaps). Nested rings of terrain detail around the camera, updated incrementally, as used for large height-map terrain.
- [Introduction to Turing Mesh Shaders](https://developer.nvidia.com/blog/introduction-turing-mesh-shaders/) (Christoph Kubisch (NVIDIA), 2018). Meshlets and task/mesh shaders: per-cluster culling and LOD selection on the GPU, the model Nanite-style renderers build on.
- [Automated Level of Detail Generation for HALO: REACH](https://www.youtube.com/watch?v=tnzcuJOT1ek) (Xi Wang (Bungie), 2011, Minutes 1 to 3 on the reasons, 5 to 16 on the method and its settings). Why a studio stopped relying on hand-made low versions, and the size and distance it shipped with.

Shipped games:

- **Marvel's Spider-Man**: Fitting a dense Manhattan on disc and streaming it at web-swinging speed required rethinking asset counts, streaming and lighting. ['Marvel's Spider-Man': A Technical Postmortem](https://gdcvault.com/play/1026496)
- **Horizon Zero Dawn**: Artist-authored placement rules evaluated on the GPU around the player generate dense, deterministic vegetation and props from streamed 2D maps. [GPU-Based Run-Time Procedural Placement in 'Horizon: Zero Dawn'](https://www.gdcvault.com/play/1024120/GPU-Based-Run-Time-Procedural)
- **DOOM Eternal**: GPU triangle culling, plus merging the survivors of up to 256 meshes into one indirect draw, saved up to 5 ms of GPU time in dense scenes. [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf)
- **The Witcher 3: Wild Hunt**: A script walked the built world, wrote the properties of every entity and component into a SQL database, and let anyone query it, plot the hits on the map and jump there in the editor. Fixed weekly queries gave a burndown chart. [The Witcher 3: Optimizing Content Pipelines for Open-World Games](https://www.youtube.com/watch?v=p8CMYD_5gE8)
- **Firewatch**: Break the reference into color layers, silhouettes and story details, then rebuild each with a system artists can tune: a sky built from chosen colors, fog colored by a texture strip, and trees that puff up with distance. [The Art of Firewatch](https://www.youtube.com/watch?v=SdxQ3HlhTE8)
- **Assassin's Creed Unity**: Draw the far crowd as very cheap animated meshes with no game entity, swap in characters from a pre-spawned pool as the player comes close, and run full AI only within 12 m, on 40 at most. [Massive Crowd on Assassin's Creed Unity: AI Recycling](https://www.youtube.com/watch?v=Rz2cNWVLncI)
