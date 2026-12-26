# Forward, deferred and clustered shading

Also called: forward rendering, deferred rendering, Forward+, clustered forward, tiled deferred, G-buffer, many lights, visibility buffer, light culling, MegaLights, tiled shading, light limit per object.

Hundreds of lamps, without checking each one for every pixel. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lighting-models/

## Symptoms

- frame time jumps when a few more point lights are added
- lights pop on and off as objects move between them
- objects only receive the 4-8 nearest lights
- MSAA does not work with the deferred path
- high GPU bandwidth even with simple materials

## Use it when

Forward for small scenes, VR and mobile, where MSAA and bandwidth matter more than light count. Deferred when you need many lights and screen-space effects that read the G-buffer (SSAO, SSR, decals) on desktop or console. Clustered/tiled forward when you want many lights and transparency or MSAA together; it is the default in Unity URP Forward+ and Godot Forward+.

## Not when

Don't change the rendering path (forward, deferred, clustered) unless a profile shows light count or G-buffer bandwidth as the cost; switching can break custom shaders, MSAA and transparency. With fewer than about 8 dynamic lights, or on mobile and standalone VR, plain forward is usually right. Don't write your own clustered renderer inside Unity, Unreal or Godot; use the engine's Forward+ or deferred path.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Number of lights that reach a pixel: radius and overlap cost more than the total in the scene.
- Grid of clusters: smaller cells give shorter lists and take longer to fill.
- Shadowed lights: the shadow maps usually cost more than the shading.
- Overdraw: a depth pass first keeps hidden pixels from being lit.
- Memory for each pixel: a wide G-buffer costs bandwidth on mobile and at high resolution.
- Transparent surfaces: deferred paths need a second way to light them.
- Baked light: a light that never changes does not need to be in the list.
- Number of shader variants: compile time and hitches.

## Shipping bar

What a shipped version does that a first working version leaves out: DOOM (2016) sorts lights, decals and reflection probes into one grid of 16 by 8 by 24 cells, with the depth slices spaced logarithmically and one CPU job for each slice. Opaque surfaces, transparent ones and particles all read the same lists and share one lighting code path. A busy spot holds about 300 lights and 1,200 decals. The shader leaves a light early when it does not reach the pixel, which makes up for the coarse grid.

Signs of the first-try version, to look for in a render or a run:
- Glass and particles are lit differently from the wall behind them
- Lights have a much larger radius than what you can see of them
- The grid has equal slices in depth, so most lights land in the nearest ones
- A light disappears when a cell reaches its limit, with no warning

Measured cost: The opaque pass on PS4 at 1080p went from 8.9 ms to 6.2 ms when pixels that share a cell also shared the reading of its list.

From [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf).

## Targets and checks

Time the same camera route with lights spread out and with their ranges overlapping. Record culling and shading time and the distribution of list lengths. Exceed the cap in one cluster and check that the overflow counter rises and the image still matches the uncapped reference, including transparent surfaces. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use clustered forward shading: split the view frustum into a grid (e.g. 16x9 screen tiles x 24 exponential depth slices), run a compute pass each frame that tests every visible light's bounding sphere against each cluster and writes a compact light-index list, then in the pixel shader find the cluster from screen position and view depth and loop only over its lights. Handle directional lights separately. Fade each local light to zero at its finite range so culling works, keep a per-cluster cap (e.g. 64) and show a heatmap debug view of lights per cluster. On overflow, fall back to a conservative light list and count affected clusters. Compare against an uncapped reference.

- **Unity:** URP: choose Forward, Forward+ or Deferred on the Universal Renderer asset; Forward+ removes the per-object light cap. HDRP is tiled/clustered with deferred or forward lit materials. Check light counts with the Rendering Debugger.
- **Unreal:** Deferred by default with tiled/clustered light culling; the Forward Shading project setting exists mainly for VR and MSAA. Use the Light Complexity view mode to see overlap.
- **Godot:** Forward+ is clustered forward; Mobile is a simpler forward renderer with per-object light limits; Compatibility targets old GPUs and WebGL. Lights per cluster are visible in the Cluster debug draw modes.

## Traps

Lights with infinite range, which land in every cluster and defeat culling. Linear depth slices, which waste clusters far away and starve the near range. Using deferred on a bandwidth-limited GPU (mobile, standalone VR) and losing more to G-buffer traffic than you save. Forgetting that transparent objects in a deferred renderer need their own forward lighting path. Measuring with few lights and then shipping a level with 200.

## Variants

Shading architectures decide when geometry, materials and lights meet — trading transparency and MSAA support against scaling to hundreds of dynamic lights.

- **Classic Forward** (1990s →): Shade each mesh triangle directly against active lights as it rasterises. Cost: O(pixels × lights) + overdraw. Good: trivial transparency, full MSAA, arbitrary per-material BRDFs. Watch out: light count per draw is tightly capped; occluded pixels waste shading.
- **Deferred Shading** (1990 (G-buffer) onward): First write albedo, normal, roughness and depth to a G-buffer; then shade screen pixels once per light volume. Cost: high bandwidth, O(lit pixels). Good: decouples geometry from light count; scales cleanly to many lights. Watch out: transparent surfaces need a separate forward pass; heavy G-buffer bandwidth; poor MSAA.
- **Forward+ (Tiled Forward)** (2012, AMD): Z-prepass, compute-cull lights into 2D screen tiles, then run a forward pass looping only over each tile's list. Cost: depth pass and list construction, then shading per overlapping light. Good: keeps MSAA, custom materials and transparency while handling many lights. Watch out: depth discontinuities inside a tile inflate its light list.
- **Clustered Shading** (2012 → (DOOM 2016)): Extend screen tiles into 3D frustum clusters sliced exponentially by depth, binning lights, decals and probes. Cost: fast & predictable. Good: tight light lists even across silhouettes; works for opaque and transparent surfaces. Watch out: cluster assignment compute pass and 3D index table management.
- **Visibility Buffer** (2013 → (UE5 Nanite)): Rasterise only triangle ID + instance ID into a tiny buffer, then reconstruct attributes and shade in compute. Cost: minimal raster bandwidth. Good: eliminates quad overshading on micro-triangles and shrinks G-buffer memory dramatically. Watch out: requires bindless mesh/material buffers and manual derivative math.

## In VR

VR usually favors forward (or clustered forward): MSAA is the cheapest clean anti-aliasing for stereo, and tile-based mobile GPUs on standalone headsets pay heavily for G-buffer bandwidth. Keep dynamic light counts low and ranges short; at 90 Hz the whole frame is 11.1 ms for two eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Clustered Deferred and Forward Shading](https://www.cse.chalmers.se/~uffe/clustered_shading_preprint.pdf) (Ola Olsson, Markus Billeter, Ulf Assarsson, 2012). The paper that introduced clustered shading: 3D clusters in view space, light lists per cluster, and why it scales better than 2D tiles when depth varies.
- [The Visibility Buffer: A Cache-Friendly Approach to Deferred Shading](https://jcgt.org/published/0002/02/04/) (Christopher A. Burns, Warren A. Hunt, 2013). Compare attribute bandwidth with reconstructing the visible surface from IDs.
- [Comprehensible rendering of 3-D shapes](https://doi.org/10.1145/97880.97901) (Takafumi Saito, Tokiichiro Takahashi, 1990). Origin of the G-buffer: storing per-pixel geometric attributes and shading them in a later pass.
- [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf) (Tiago Sousa, Jean Geffroy, 2016). Production use of clustered forward shading in DOOM (2016): lights, decals and probes binned into one cluster structure at 60 fps.
- [Real-time many-light management and shadows with clustered shading](https://doi.org/10.1145/2776880.2792712) (Ola Olsson, Emil Persson, Markus Billeter, 2015). Course notes covering tiled vs clustered culling in practice, plus how to give hundreds of lights shadows.
- [Forward and Forward+ rendering paths in URP](https://docs.unity3d.com/6000.0/Documentation/Manual/urp/rendering/forward-plus-rendering-path.html) (Unity Technologies, 2024). How URP's per-object light limit in Forward differs from clustered Forward+, and when to pick each.
- [Overview of renderers](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html) (Godot Engine contributors, 2024). Compares Godot's Forward+ (clustered), Mobile and Compatibility renderers and which lighting features each supports.
- [DOOM source: r_main.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_main.c) (id Software, 1997, Light tables). scalelight and zlight pick a darker COLORMAP row the farther a wall or floor is, giving DOOM's distance fog-like light diminishing.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-68.md) (Michael Abrash, 1997, Ch. 68: Quake's Lighting Model). Precomputed lightmaps combined with textures in a surface cache: the baked-lighting approach Half-Life later inherited.

Shipped games:

- **DOOM (2016)**: A pass-by-pass breakdown of one PC frame: clustered forward lighting with two thin G-buffers, a cached shadow atlas, streamed texture tiles, and reflections and TAA that reuse the previous frame. [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/)
- **DOOM (1993)**: To hit 35 Hz on a 386, DOOM uses 16.16 fixed-point integers and lookup tables (finesine, tantoangle) in place of floating point and trig calls. It fakes lighting by picking a darker palette row (COLORMAP) with distance, and draws monsters as one of 8 sprite angles. [DOOM Open Source Release](https://github.com/id-Software/DOOM)
- **Half-Life 2 (2004)**: HL2 bakes radiosity lighting into three lightmaps, one per basis direction, so normal-mapped surfaces still react to the baked light. Moving characters get light from an 'ambient cube' (six colors) sampled from the baked lighting, so they match the room. [Shading in Valve's Source Engine](https://cdn.fastly.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_ShadingInValvesSourceEngine.pdf)
- **DOOM (2016)**: A clustered forward renderer gives each cell its own list of lights, decals and probes. Decals come from one atlas without draw calls, particle light is computed in small fixed-size tiles, and dynamic resolution absorbs GPU load. [The Devil is in the Details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf)
- **Team Fortress 2**: Valve gave each of the nine classes its own silhouette, through body proportions, weapons, shoes and hats, and checked them as flat black shapes. Rim highlights, and shadows that turn cool instead of black, keep the shapes readable. Maps use mostly muted colors and painted textures with little noise. [Illustrative rendering in Team Fortress 2](https://doi.org/10.1145/1281500.1281666)
