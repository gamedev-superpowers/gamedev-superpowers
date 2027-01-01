# Dynamic bounce light with DDGI and Lumen

Also called: DDGI, RTXGI, Lumen, irradiance fields, probe hysteresis.

Probes that keep tracing rays, so bounce light follows a closing door. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dynamic-gi/

## Symptoms

- indirect light leaks through a wall
- bounce light changes too slowly

## Not when

Use baked lightmaps when geometry and lighting never change.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Trace representation: distance fields are cheap and coarse, hardware rays match the meshes and suffer under overlapping instances.
- Lighting cache and its update budget: how fast indirect light follows a change.
- Rays per pixel and spatial and temporal reuse: noise against lag.
- Geometry thickness: walls thinner than the representation leak.
- Screen traces in front of the world trace: fine contact detail, lost at the screen edges.
- Emissive size: small bright emitters are the hardest source of noise.

## Shipping bar

What a shipped version does that a first working version leaves out: Lumen traces rays against a simplified scene and looks up lighting from a surface cache that holds material and lighting on cards, updated under a fixed budget each frame and fed back into itself for multiple bounces; a final gather traces few rays adaptively and reuses them across neighbors and frames.

Signs of the first-try version, to look for in a render or a run:
- Light bleeds through walls or appears inside sealed rooms
- Splotches that boil on indoor walls lit mostly by bounce
- Indirect light stays for seconds after the lamp that made it is off

Measured cost: Final gather tracing alone took 0.94 to 1.83 ms with software tracing on PS5 at 1080p across three Epic demos.

From [Lumen: Real-time Global Illumination in Unreal Engine 5](https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-Lumen-Wright%20et%20al.pdf).

## Targets and checks

Close a door and plot leak intensity and frames to settle. Check probes inside geometry before raising ray count. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Trace rays from each scheduled probe. Blend directional irradiance, mean distance and mean squared distance into separate history channels. Estimate variance as max(meanSquaredDistance − meanDistance², 0). Use directional visibility to downweight probes beyond blockers. Normalize surviving interpolation weights and return zero indirect light if all are rejected. Invalidate history on large changes. Record update cost and lag.

- **Unity:** Compare probe volume coverage with an HDRP real-time GI reference.
- **Unreal:** Inspect Lumen Surface Cache coverage and isolate screen traces.
- **Godot:** Inspect VoxelGI or SDFGI coverage before implementing a custom probe grid.

## In VR

Share the world cache and budget view-dependent traces for both eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dynamic Diffuse Global Illumination with Ray-Traced Irradiance Fields](https://jcgt.org/published/0008/02/01/) (Zander Majercik, Jean-Philippe Guertin, Derek Nowrouzezahrai, Morgan McGuire, 2019). DDGI: ray-traced probe grid with irradiance and distance in octahedral maps, visibility tests to stop leaks, and hysteresis to spread cost over frames. The basis of RTXGI.
- [RTXGI-DDGI](https://github.com/NVIDIAGameWorks/RTXGI-DDGI) (NVIDIA). Inspect probe update shaders and visibility weighting.
- [Lumen: Real-time Global Illumination in Unreal Engine 5](https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-Lumen-Wright%20et%20al.pdf) (Daniel Wright et al., 2022). Compare the surface cache with the screen probes used in the final gather.
- [Lumen Technical Details in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine) (Epic Games). Find uncovered surfaces and compare tracing modes.

Shipped games:

- **Fortnite Battle Royale**: Lumen computes global illumination and reflections in real time, within an average budget of 4 ms at 60 fps on next-generation consoles, at an average internal resolution of 55 to 60% of 4K. [Lumen brings real-time global illumination to Fortnite Battle Royale Chapter 4](https://www.unrealengine.com/tech-blog/lumen-brings-real-time-global-illumination-to-fortnite-battle-royale-chapter-4)
- **Assassin's Creed Shadows**: Shadows ships two systems: a sparse baked one with probes packed only where detail matters, and ray-traced GI for quality modes and the player's editable hideout. [Rendering 'Assassin's Creed Shadows'](https://www.youtube.com/watch?v=yj5pYktC3X8)
