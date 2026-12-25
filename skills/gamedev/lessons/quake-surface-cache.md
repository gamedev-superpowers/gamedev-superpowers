# Quake and the cost of lighting a wall

Also called: Quake, surface caching, software rasterizer, lightmap cache, Michael Abrash, PVS.

Light a wall once, then reuse it until a lamp moves. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/quake-surface-cache/

## Symptoms

- Static walls relight on every frame
- Lighting a still room costs the same every frame
- A moving light leaves a bright patch behind
- Shadows of lights that never move are redrawn every frame

## Use it when

Cache lit texture patches when many views reuse the same surface colors and the active set fits in memory.

## Not when

Avoid a CPU surface cache for GPU materials that already combine light and albedo cheaply, or for highly view-dependent effects.

## Targets and checks

Warm a stationary view and require zero further builds while the working set fits. Move a light away and check the old patch is restored. Compare all pixels against always rebuilding.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store the lit texels of each surface so that a moving camera costs nothing. Keep one slot per surface and mip level with the pixels and the state they were built from: the source texture, the level of every light style on the surface, and whether a moving light touched it. Reuse a slot only when texture and light levels still match, no moving light touches the surface now and none did at the last build. That last test removes the glow after a lamp leaves. To build, read the light samples, one every 16 texels plus the far edge, blend between them and multiply with the texel. Pick the mip from the nearest vertex, since every level down costs a quarter. Limit surfaces to 256 x 256 texels, or a long floor gets built at full detail to its far end. Give the cache a fixed size. Quake used 600 KB at 320 x 200 and three more bytes for each extra pixel. Evict the oldest patch and log when a patch built this frame is thrown out, because then the cache is too small. Build only surfaces that pass the visibility set and are really on screen. Count builds, hits and bytes per frame, and compare every pixel against a run that always rebuilds.

- **Unity:** Bake static light into lightmaps. In HDRP, set a light's shadow Update Mode to On Enable or On Demand so its shadow map is cached. Compare baked and mixed lighting in the Profiler.
- **Unreal:** Runtime Virtual Textures cache camera-independent shading, for example a landscape with many layers. Virtual Shadow Maps cache pages by default until a light or an object near it moves. Find the objects that spoil them in the Cached Page view.
- **Godot:** Use LightmapGI for static light. Omni and spot shadows stay in the shadow atlas and are redrawn only when an object they touch changes or the light needs a slot of another size, so keep moving objects out of the range of lights that should stay cheap.

## In VR

Share view-independent lighting across eyes while preserving each eye’s visibility.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quake’s Lighting Model: Surface Caching](https://valvedev.info/archives/abrash/chap68.html) (Michael Abrash, Building and reusing surfaces). Explains light samples, texture-space shading and the cost of rebuilding.
- [d_surf.c](https://raw.githubusercontent.com/id-Software/Quake/master/WinQuake/d_surf.c) (id Software, D_CacheSurface). Inspect the mip slot, texture, light adjustments and dynamic-light flags that determine a hit.
- [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html) (Michael Abrash, 1997, Potentially visible set). Explains preprocessing, bit vectors and rejecting entire regions before drawing.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://github.com/jagregory/abrash-black-book) (Michael Abrash, 1997, Chapters 64 and 68). The collected explanations of visibility and caching from a member of the renderer team.
- [Quake](https://store.steampowered.com/app/2310/QUAKE?l=english) (id Software, Release date). Dates the original game to 1996.

Shipped games:

- **Quake**: Quake kept lit wall texels in surface space. The software renderer could turn the camera and resample the wall without combining each brick with its lighting all over again. [Quake’s Lighting Model: Surface Caching](https://valvedev.info/archives/abrash/chap68.html)
