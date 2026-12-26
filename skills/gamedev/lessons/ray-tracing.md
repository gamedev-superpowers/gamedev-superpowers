# Real-time ray tracing

Also called: RTX, DXR, DirectX Raytracing, hardware ray tracing, BLAS, TLAS, acceleration structure, Vulkan ray tracing, RT cores, RayTracingAccelerationStructure, inline ray queries, two-level BVH.

Rays are cheap to cast, expensive to shade. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ray-tracing/

## Symptoms

- GPU frame time spikes when many skinned characters appear
- ray-traced shadows look noisy or speckled
- frame time scales with how many rough reflective surfaces are on screen
- foliage makes ray tracing much slower
- acne or dark speckles on surfaces with RT shadows

## Use it when

Use for effects screen-space methods get wrong: soft shadows from area lights, off-screen reflections, dynamic GI. Skip it on hardware without RT cores, on standalone VR and mobile, and when baked lighting already looks right.

## Not when

Don't add ray tracing for consoles' base mode, mobile, standalone VR, or GPUs without RT hardware, or when baked lighting already looks right. In Godot there is no built-in hardware ray tracing, so use SDFGI or VoxelGI. In Unity it is HDRP only, and HDRP is in maintenance mode (no new features planned), so don't start a new project around it without telling the person.

## Targets and checks

Log BLAS build, TLAS build, trace and denoise times separately in the GPU profiler and compare the total with a budget you agree on first (for example 3 ms at 1080p, 60 fps). Render a flat plane with only the ray-traced shadow visible: no speckles (acne) should show. Capture RT on and off from a fixed camera. Compare refitting skinned meshes with full rebuilds, and report rays per pixel. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add hybrid ray-traced shadows: keep rasterised G-buffer, build one BLAS per static mesh at load (prefer fast trace), build deforming meshes with ALLOW_UPDATE, update after skinning and rebuild when topology changes or traversal cost warrants it, rebuild the TLAS each frame, and in a compute pass use inline ray queries (RayQuery) from each pixel toward one jittered point on the light with ACCEPT_FIRST_HIT_AND_END_SEARCH. Trace at 1 ray per pixel, mark alpha-tested geometry non-opaque only where needed, then denoise. Log BLAS build time, TLAS build time and trace time separately.

- **Unity:** HDRP only: enable DXR in the HDRP asset and enable ray-traced shadows on the Light. Configure reflections, AO and GI in Volume overrides; the RayTracingAccelerationStructure API is available for custom passes. Since Unity 6.5 HDRP is in maintenance mode (no new features planned) and URP has no ray-traced overrides.
- **Unreal:** Enable Support Hardware Ray Tracing; Lumen can use it for GI and reflections, plus ray-traced shadows and translucency. Use ProfileGPU and ray tracing debug views to find costly instances.
- **Godot:** No built-in hardware ray tracing in the stable release at time of writing; SDFGI and VoxelGI give ray-traced-style effects through software tracing of distance fields and voxels.

## Traps

Rebuilding every BLAS every frame instead of refitting or reusing. Marking all geometry non-opaque so every hit runs an any-hit shader. Tracing full-resolution reflections with full material shading on rough surfaces. No ray offset, causing self-intersection acne. Measuring trace time but ignoring BVH builds and the denoiser, which can cost as much.

## In VR

Not practical on standalone headsets (check hardware support and sustained thermal budgets). On PC VR and PSVR2-class hardware, two eyes at high resolution and 90-120 Hz leave very little for rays; if used at all, keep it to low-resolution, low-ray-count effects like soft shadows for a few lights, and keep the denoiser stable between eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [An improved illumination model for shaded display](https://doi.org/10.1145/358876.358882) (Turner Whitted, 1980). The classic recursive ray tracer: shadow, reflection and refraction rays.
- [Bounding Volume Hierarchies](https://pbr-book.org/4ed/Primitives_and_Intersection_Acceleration/Bounding_Volume_Hierarchies) (Pharr, Jakob and Humphreys). Follow the scan over buckets and the decision to emit a leaf.
- [Ray Tracing Gems](https://doi.org/10.1007/978-1-4842-4427-2) (Eric Haines, Tomas Akenine-Moller (eds.), 2019). Free collection on DXR basics, ray offsets, BVH use, hybrid rendering and denoising from people who shipped RT games.
- [Hybrid Rendering for Real-Time Ray Tracing](https://media.contentapi.ea.com/content/dam/ea/seed/presentations/2019-ray-tracing-gems-chapter-25-barre-brisebois-et-al.pdf) (Colin Barre-Brisebois, Henrik Halen, Graham Wihlidal, Andrew Lauritzen, Jasper Bekkers, Tomasz Stachowiak, Johan Andersson, 2019). PICA PICA: which effects to rasterise, compute or trace, with budgets for shadows, reflections, AO and GI.
- [DirectX Raytracing (DXR) Functional Spec](https://microsoft.github.io/DirectX-Specs/d3d/Raytracing.html) (Microsoft, 2024). Authoritative definitions of BLAS/TLAS, shader tables, ray flags, and the inline raytracing (RayQuery) model.
- [Maximizing Parallelism in the Construction of BVHs, Octrees, and k-d Trees](https://doi.org/10.2312/EGGH/HPG12/033-037) (Tero Karras, 2012). Fast parallel BVH builds on the GPU, the kind of build behind per-frame acceleration structure updates.
- [Video Series: Shiny Pixels and Beyond: Real-Time Ray Tracing at SEED](https://developer.nvidia.com/blog/video-series-shiny-pixels-and-beyond-real-time-raytracing-at-seed/) (NVIDIA, 2018). The GDC 2018 SEED talk in video form: early hybrid RT with half-resolution reflections and spatiotemporal filtering.
- [Hardware Ray Tracing in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-ray-tracing-in-unreal-engine) (Epic Games, 2024). Which effects use hardware RT in UE5, project settings and performance notes.
- [Ray Tracing in One Weekend](https://raytracing.github.io/books/RayTracingInOneWeekend.html) (Peter Shirley, Trevor David Black & Steve Hollasch, 2025, Rays, a Simple Camera, and Background). Follow a primary ray from a pixel through a virtual camera into the scene.

Shipped games:

- **Battlefield V**: Spend rays where reflections matter, sort them by position and direction, and try a screen-space trace first, which removes about 40% of them. Culling objects that look small cut most of the bottom-level rebuilds. Staggered refits, a fast-build flag and skipping unchanged meshes then brought the build to 1.15 ms. [It Just Works: Ray-Traced Reflections in Battlefield V](https://www.youtube.com/watch?v=ncUNLDQZMzQ)
- **Teardown**: Make every object its own small voxel volume, draw it by marching rays inside its box, and keep a one-bit copy of the world for shadows. [GDC Plays Teardown with Dennis Gustafsson](https://www.youtube.com/watch?v=Z8QbY-xmbUQ)
- **Assassin's Creed Shadows**: Shadows ships two systems: a sparse baked one with probes packed only where detail matters, and ray-traced GI for quality modes and the player's editable hideout. [Rendering 'Assassin's Creed Shadows'](https://www.youtube.com/watch?v=yj5pYktC3X8)
