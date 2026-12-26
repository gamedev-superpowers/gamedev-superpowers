# Reflections

Also called: reflection probes, reflection captures, SSR, screen space reflections, planar reflections, cubemap reflections, box projection, parallax-corrected cubemaps, Lumen Reflections, ray-traced reflections, mirror rendering, stochastic SSR.

Reuse the screen, a stored picture or rays, and know where each one fails. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/reflections/

## Symptoms

- reflections in puddles disappear when looking down
- reflections cut off at the edge of the screen
- indoor floors reflect the bright sky
- a reflection slides across the floor as the player walks
- a mirror shows nothing behind the player

## Use it when

Probes always, as the fallback. SSR for wet floors, water and polished surfaces seen at grazing angles in third- or first-person games. Ray-traced reflections for mirrors, glass and off-screen content on RT-capable PC and console hardware.

## Not when

Don't turn on screen-space or ray-traced reflections everywhere. Matte surfaces (roughness above about 0.4) look the same with a probe, and mobile and VR usually can't afford more than probes. Use planar reflections only for a single flat mirror or water surface, since each one costs a second render. In a mostly matte level, well-placed box-projected probes are enough.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- source, probe, screen space, planar or ray traced: what can appear in the reflection
- probe placement and proxy shape: whether it lines up with the room
- blend weights and volumes: popping and seams
- roughness filtering: sharpness against material
- screen space ray steps and fallback: holes and edge fade
- occlusion of reflections: glow in closed corners

## Shipping bar

What a shipped version does that a first working version leaves out: Local cubemaps placed per room are corrected for parallax against a proxy shape and blended by influence volumes, with smaller volumes taking priority and weights that reach full and zero at their boundaries, so reflections line up with the room and never pop.

Signs of the first-try version, to look for in a render or a run:
- Reflections of windows and doors slide or sit in the wrong place as the camera moves
- Lighting seams on the floor between neighboring objects
- A visible pop when crossing into another room
- The outdoor sky reflected indoors

From [Image-based Lighting approaches and parallax-corrected cubemap](https://seblagarde.wordpress.com/2012/09/29/image-based-lighting-approaches-and-parallax-corrected-cubemap/).

## Targets and checks

Set up a reflective floor with an object just off screen and compare SSR on and off: force a miss with ray tracing off. Compare the result against the probe-only view at the same pixels. Rotate the camera and check that the reflected walls stay aligned. Pitch the camera down and sweep objects across the screen edge to check the reflection fades instead of cutting. Measure each technique's GPU time separately, and compare a probe's average brightness with the room's lighting; they should be within about 2x. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Layer reflections: per-room box-projected reflection probes as the base, SSR (hierarchical depth march, max ~64 steps, thickness test, fade near screen edges and for rays pointing at the camera) blended over them, and ray-traced reflections only on surfaces with roughness below ~0.4, traced at half resolution and denoised. Normalize probe brightness against the local lighting so reflections do not glow in dark corners.

- **Unity:** Reflection Probes (baked, realtime or custom) with Box Projection; HDRP adds SSR and ray-traced reflections in the Screen Space Reflection override.
- **Unreal:** Lumen Reflections by default (screen traces, then distance-field or hardware RT, Hit Lighting for highest quality); Sphere/Box Reflection Captures and SSR when Lumen is off.
- **Godot:** ReflectionProbe nodes with box projection and Once/Always update; SSR in the Environment (Forward+); VoxelGI and SDFGI also feed rough reflections.

## Traps

SSR with no fallback, leaving black holes where rays fail. A hard cut-off at the screen edge instead of a fade. One global sky cube map used indoors, making interiors glow. Probes captured with the wrong exposure or before lighting is final. Tracing ray-traced reflections on every rough surface where a probe would look the same.

## Variants

Reflection methods trade correctness for cost; shipped games layer several and fall back from one to the next.

- **Environment / cube maps** (1976): Look up a pre-rendered image of the surroundings by the reflected direction. Cost: very low. Good: cheap, stable, works on rough surfaces with prefiltered mips. Watch out: assumes the environment is infinitely far: reflections slide and do not line up.
- **Parallax-corrected probes** (2012): Intersect the reflected ray with a proxy box around the probe before the lookup, so the reflection lines up with the room. Cost: low. Good: convincing interiors from baked probes. Watch out: only correct for box-like rooms; static content.
- **Planar reflections** (1990s →): Render the scene a second time from a camera mirrored in the plane. Cost: high (a second scene render). Good: exact for one flat surface such as water or a mirror. Watch out: one plane per extra render; doubles draw calls.
- **Screen-space reflections** (2011 →): March the reflected ray through the depth buffer and reuse the color where it hits. Cost: medium. Good: dynamic, contact-correct reflections of what is on screen. Watch out: anything off screen or hidden is missing; needs a probe fallback.
- **Hi-Z screen-space reflections** (2014): Build a hierarchy of nearest depths (minimum for conventional depth, maximum for reversed depth). The ray takes large steps through empty space and drops to finer mips only near a surface. The chapter also cone-traces the color pyramid for glossy blur. Cost: medium; the mip build plus fewer samples per ray than a linear march. Good: long rays stay affordable, and rough surfaces get blurrier reflections with distance. Watch out: same screen-space gaps as plain SSR; the fast tracer and the cone tracer want different step patterns.
- **Stochastic SSR** (2015, Frostbite): Importance-sample rough reflections with a few rays per pixel, reuse neighbors' rays and filter over time. Cost: medium. Good: glossy reflections that match the material roughness. Watch out: screen-space limits remain; temporal noise.
- **Ray-traced reflections** (2018 →): Trace reflection rays against the BVH, shade the hits, and denoise; often hybrid with SSR first. Cost: high. Good: off-screen and hidden objects reflect correctly. Watch out: shading the hit points is expensive; needs simplified materials and a denoiser.
- **Hybrid SSR with ray-traced fallback** (2018 →): Try screen traces first. On failure Lumen can trace distance fields or use hardware rays. A simpler renderer can fall back to local captures. Cost: high but adaptive; expensive rays only where screen traces fail. Good: off-screen and hidden surfaces appear, and on-screen detail stays sharp. Watch out: visible seams where the tracers disagree; needs ray-tracing hardware or distance fields, plus denoising and tuning.

## In VR

SSR is risky in VR: each eye sees different on-screen content, so reflections can differ between eyes and break stereo fusion. Prefer parallax-corrected probes and baked reflections; on standalone, a few low-resolution probes are the realistic budget. Budget a mirrored view per eye for planar mirrors. For traced mirrors measure ray count, hit shading and denoising per eye.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Efficient GPU Screen-Space Ray Tracing](https://jcgt.org/published/0003/04/04/) (Morgan McGuire, Michael Mara, 2014). Clear explanation of marching the depth buffer in screen space (DDA), thickness, and why rays fail. Free, with code.
- [Stochastic Screen-Space Reflections](https://advances.realtimerendering.com/s2015/Stochastic%20Screen-Space%20Reflections.pptx) (Tomasz Stachowiak (Frostbite, EA), 2015). Frostbite's SSR for glossy surfaces: importance-sampled rays, ray reuse between neighbors and temporal filtering.
- [Image-based Lighting approaches and parallax-corrected cubemap](https://seblagarde.wordpress.com/2012/09/29/image-based-lighting-approaches-and-parallax-corrected-cubemap/) (Sebastien Lagarde, 2012). How local cube maps with box proxies fix the 'reflection slides across the floor' problem, with shader code.
- [Texture and reflection in computer generated images](https://doi.org/10.1145/360349.360353) (James F. Blinn, Martin E. Newell, 1976). The origin of environment (reflection) mapping.
- [Environment Mapping and Other Applications of World Projections](https://doi.org/10.1109/MCG.1986.276658) (Ned Greene, 1986). Introduced cube maps as the projection for environment maps, still the format of every reflection probe.
- [Hybrid Rendering for Real-Time Ray Tracing](https://media.contentapi.ea.com/content/dam/ea/seed/presentations/2019-ray-tracing-gems-chapter-25-barre-brisebois-et-al.pdf) (Colin Barre-Brisebois, Henrik Halen, Graham Wihlidal, Andrew Lauritzen, Jasper Bekkers, Tomasz Stachowiak, Johan Andersson, 2019). PICA PICA's ray-traced reflections at half resolution with spatiotemporal reconstruction, inside a raster pipeline.
- [Reflection probes](https://docs.godotengine.org/en/stable/tutorials/3d/global_illumination/reflection_probes.html) (Godot Engine contributors, 2024). Box projection, update modes and blending between probes in practice.
- [Oblique View Frustum Depth Projection and Clipping](https://terathon.com/lengyel/Lengyel-Oblique.pdf) (Eric Lengyel, 2005). Turn the near plane into the mirror or portal plane by editing the projection matrix, so nothing behind the portal leaks into the view; also covers the depth-precision cost.
- [Half-Life 2 / Valve Source Shading](https://cdn.fastly.steamstatic.com/apps/valve/2004/GDC2004_Half-Life2_Shading.pdf) (Gary McTaggart, 2004). The original slides for radiosity normal mapping, the lighting equation for models, shader permutations and water reflection/refraction.

Shipped games:

- **Portal (2007)**: Portal's team drew the scene again from a virtual camera and used a clip plane to cut away everything behind the exit portal. Lengyel's paper, a general method that does not describe Portal's code, gets the same cut by moving the camera's near plane onto the portal. Portal rendered two levels of recursion and faked the next from the last frame. [Oblique View Frustum Depth Projection and Clipping](https://terathon.com/lengyel/Lengyel-Oblique.pdf)
- **Killzone Shadow Fall**: Each reflection tries the screen first, then a cubemap placed by an artist, then a background cubemap. A miss falls through to the next one, so there is always something to show. The half-resolution ray trace took about 0.73 ms on PS4. [Reflections and Volumetrics of Killzone Shadow Fall](https://advances.realtimerendering.com/s2014/valient/Valient_Siggraph14_Killzone.pptx)
