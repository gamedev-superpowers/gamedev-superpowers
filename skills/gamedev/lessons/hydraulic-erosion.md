# Hydraulic erosion

Also called: hydraulic erosion, thermal erosion, droplet erosion, terrain erosion, sediment, talus angle, Gaea, World Machine.

Let simulated rain carve valleys and drop silt into fans. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hydraulic-erosion/

## Symptoms

- noise terrain looks fake and lumpy
- my terrain has no valleys or rivers
- erosion leaves spikes and pits
- erosion simulation takes too long
- terrain looks the same at every slope

## Use it when

Use it to post-process noise terrain for open worlds, strategy maps and flight games where valleys, ridges and drainage read at a distance. Use thermal erosion (material slides when slope exceeds a talus angle) alongside it for scree and softer cliffs. Use grid-based shallow-water erosion on the GPU when you need rivers and lakes or interactive editing. Skip it for small or stylized maps where the cost buys nothing visible.

## Not when

Do not erode when the terrain is mostly hand-sculpted; use the editor's erosion brush on regions instead. Do not run it at runtime on low-end hardware or when the map regenerates often.

## Targets and checks

Track total soil moved and max height change per 10,000 drops; changes should shrink, not grow (growth means pits or spikes). Compare the mean height before and after: it must stay within 0.1% (a drop of several percent means sediment is lost). Count cells lower than all 8 neighbors: after 100,000 drops there must not be more than before. Time the bake and keep it under your load budget, or move it offline. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement droplet erosion (after Beyer 2015): per drop, random start; per step (max 30) compute height and gradient by bilinear interpolation; dir = dir*inertia - grad*(1-inertia), normalized; move one cell; dh = newHeight - oldHeight; capacity = max(-dh * speed * water * capacityFactor, minCapacity). If carrying more than capacity or dh > 0, deposit (fill up to dh when going uphill, else (sediment-capacity)*depositRate) bilinearly at the old position; else erode min((capacity-sediment)*erodeRate, -dh) using a radius-3 weighted brush. speed = sqrt(max(0, speed^2 - dh*gravity)), water *= (1 - evaporation). When a drop ends or leaves the map, put its remaining sediment back with the same brush at its last cell. Starting values for heights in 0-1: inertia 0.05, capacityFactor 4, minCapacity 0.01, erodeRate 0.3, depositRate 0.3, evaporation 0.01, gravity 4, speed 1, water 1, 100,000 drops on 256 x 256. Expose drops, erode, deposit, inertia, seed. Never erode more than -dh in a step. Debug view: drop paths this frame, total soil moved.

- **Unity:** Run droplets in a compute shader (Lague's project shows how) or a Burst job over a float array, then write it to TerrainData.SetHeights. Bake in the editor; store the eroded heightmap.
- **Unreal:** Landscape has an Erosion tool and the Landscape Patch and Water plugins; for procedural maps run droplets in C++ or use an external tool such as Gaea or World Machine and import the height map.
- **Godot:** Run droplets in C# or a compute shader (RenderingDevice) on an Image or float array, then build a mesh or a HeightMapShape3D. Bake to a 16-bit height texture for runtime.

## Traps

Eroding more than the height difference in one step, which digs pits that drops then get stuck in, growing into spikes; clamp to −dh. Eroding at a single cell instead of a brush, which cuts one-pixel trenches. Zero inertia, so drops zigzag down the gradient and valleys look noisy. Running it at runtime every load on the main thread; bake it. Eroding a map whose edges are below sea level without handling drops that leave the map, so sediment vanishes and the coast keeps sinking.

## In VR

Eroded terrain reads especially well in VR flight and landscape games, where depth cues come from valleys and ridges; bake at high resolution and keep runtime cost at zero.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Hydraulic-Erosion](https://github.com/SebLague/Hydraulic-Erosion) (Sebastian Lague, 2019). The widely copied open implementation of droplet erosion in Unity (C# and compute shader), with a brush, inertia and all parameters.
- [erodr](https://github.com/henrikglass/erodr) (Henrik Glass, 2019). A small C implementation of Beyer's droplet algorithm, with a link to Beyer's 2015 thesis that describes it.
- [The synthesis and rendering of eroded fractal terrains](https://doi.org/10.1145/74333.74337) (F. Kenton Musgrave, Craig E. Kolb, Robert S. Mace, 1989). The first erosion of fractal terrain in graphics: hydraulic and thermal erosion on a grid, and why noise alone looks wrong.
- [Fast Hydraulic Erosion Simulation and Visualization on GPU](https://inria.hal.science/inria-00402079) (Xing Mei, Philippe Decaudin, Bao-Gang Hu, 2007). Grid-based shallow-water erosion on the GPU, fast enough to edit interactively. The method to use for rivers and lakes.

Shipped games:

- **Halo Wars**: McAnlis put hydraulic erosion in the terrain editor: millions of simulated raindrops move downhill, picking up and dropping dirt. Artists can erode a selected area and get masks back to texture it with. [The Terrain of Halo Wars](https://www.youtube.com/watch?v=In1wzUDopLM)
- **Dwarf Fortress**: Model the basic causes, such as rainfall, drainage and liquid on feet, and let the things players name arise from them. [Simulation Principles from Dwarf Fortress](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter41_Simulation_Principles_from_Dwarf_Fortress.pdf)
