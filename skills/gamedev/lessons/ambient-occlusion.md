# Ambient occlusion

Also called: AO, SSAO, HBAO, HBAO+, GTAO, XeGTAO, SAO, screen-space ambient occlusion, ground truth AO, contact darkening, distance field ambient occlusion, RTAO.

Darkening the corners light cannot reach. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ambient-occlusion/

## Symptoms

- objects look like they float above the ground
- dark halos around characters against the sky or distant walls
- corner darkening appears and disappears as the camera turns
- AO gets much stronger when the camera moves close
- sunlit surfaces look dirty

## Use it when

Almost every 3D game with ambient or probe lighting benefits. Bake AO into textures or lightmaps for static detail. Use SSAO/GTAO for dynamic objects and contact. Use ray-traced AO only when you already have ray tracing in the frame and the screen-space artifacts are visible.

## Not when

Don't add screen-space AO to flat-shaded or heavily stylized scenes, or on top of baked AO, because corners get double dark. On mobile and standalone VR it is often too expensive; bake it. Don't turn on ray-traced AO when ray-traced GI or Lumen is already in the frame. If the picture looks flat, look at the lighting and the contrast before adding AO.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Radius in world units: sets whether the effect reads as contact shading or as a gray halo.
- Resolution and upsampling filter: most of the cost, and halos on depth edges when the filter ignores depth.
- Samples spread over neighbors and frames: noise against cost.
- Where it is applied: indirect light only, or direct light gets dirtied.
- Albedo: pale surfaces bounce light back into creases, so plain occlusion over-darkens them.
- Thin geometry: leaves and poles cast too much occlusion in screen space.

## Shipping bar

What a shipped version does that a first working version leaves out: Activision's GTAO computes occlusion at half resolution from one direction per pixel (12 steps, both sides), filters over a 4 by 4 neighborhood, rotates the directions over 6 frames with reprojection for 96 effective directions, upsamples bilaterally, limits the occlusion cast by thin objects and remaps it by albedo to stand in for multiple bounces.

Signs of the first-try version, to look for in a render or a run:
- Dark halos around leaves, railings and other thin objects that shift as the camera moves
- Creases on white or brightly colored surfaces turn flat gray or black
- A fixed noise or dot pattern visible on open walls

Measured cost: 0.5 ms on PS4 for a game at 1080p with a half-resolution occlusion buffer.

From [Practical Real-Time Strategies for Accurate Indirect Occlusion](https://research.activision.com/publications/archives/practical-real-time-strategies-for-accurate-indirect-occlusion).

## Targets and checks

Switch to the AO-only debug view and check the values: white on open surfaces, dark only in creases. Compare the direct-only buffer with AO on and off. It should be unchanged. Check that the indirect-only view darkens at contact. Take screenshots at 1 m and 5 m from the same crease to confirm the radius is in world units, and measure the AO pass at 1080p on the target GPU (aim for 1 ms or less). Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement GTAO at half resolution: for each pixel, take 2-4 slice directions (rotated per pixel with blue noise and per frame), march up to a fixed world radius (~1 m, clamped in pixels) in both directions to find the max horizon angles, integrate the cosine-weighted visible arc analytically, apply the multi-bounce albedo fit, then denoise and upsample using depth and normals. Reproject history and reject disocclusions. Apply visibility to indirect diffuse. For probe reflections use a separate roughness and view dependent specular occlusion term.

- **Unity:** URP: Screen Space Ambient Occlusion renderer feature. HDRP: Ambient Occlusion override (GTAO-based) with an optional ray-traced mode. Bake AO into lightmaps for static scenes.
- **Unreal:** Screen-space AO in the post-process volume; Lumen provides its own short-range occlusion when enabled. Hardware ray-traced AO exists but is mostly replaced by Lumen.
- **Godot:** SSAO and SSIL in the Environment resource (Forward+ only); use a material AO texture for baked creases. LightmapGI bakes lighting for static meshes.

## Traps

Applying AO to direct lighting so sunlit areas get dirty smudges. A radius in pixels rather than world units, so the same pixel radius covers more of the world as the camera moves away. Dark halos around characters against distant backgrounds from no depth falloff. Ignoring that SSAO vanishes when the occluder leaves the screen edge. Stacking baked AO, SSAO and RTAO on the same surface and getting double-dark corners.

## Variants

AO methods from baked to ray-traced, plus the AO-derived terms (bent normals, specular occlusion, micro-shadowing) that stop occluded areas from glowing.

- **Baked AO** (1998 →): Computed offline by tracing rays, stored in lightmaps or in a texture channel of each asset. Cost: texture storage and sampling. Good: stable, with no frame-to-frame sampling noise. Watch out: an asset keeps its baked creases when moved, but contact with new neighbors is missing.
- **Bent normals** (2002 →): Store the average unoccluded direction next to the occlusion value, and use it instead of the surface normal when looking up diffuse sky or probe light. Cost: low; one extra vector from the bake or AO pass. Good: ambient light takes the color of the open sky, not of the occluded side, and leaks less. Watch out: only for ambient light, never direct light; needs the extra data stored or output; mixing with normal maps needs care.
- **SSAO** (2007, Crytek): For each pixel, test a handful of random points in a sphere around it against the depth buffer; the fraction behind the depth is the occlusion. Cost: low. Good: any scene, no precomputation. Watch out: gray self-occlusion on flat walls, dark halos around objects, only sees what is on screen.
- **HBAO / HBAO+** (2008, NVIDIA): March the depth buffer in several directions to find the horizon angle in each; the sky above the horizons is open. Cost: medium. Good: far fewer artifacts than sphere sampling, crisper contact shadows. Watch out: still screen-space; HBAO+ trades some quality for speed with interleaved sampling.
- **SAO (scalable AO)** (2012, NVIDIA): Alchemy-style obscurance that reads a mip-mapped depth buffer, so wide radii cost the same as small ones. Cost: low–medium. Good: large radius at a fixed cost. Watch out: an obscurance approximation, not a physically weighted integral.
- **Specular occlusion** (2014, Frostbite): Turn the AO value into a specular occlusion that also depends on roughness and view angle, then multiply reflection-probe light by it. Plain AO is too wide for a glossy lobe. Cost: a few operations in the lighting shader; no extra pass. Good: stops reflection probes from glowing inside crevices, using AO you already have. Watch out: an empirical fit, not physical; on very smooth surfaces SSR or ray-traced reflections are a better answer.
- **GTAO** (2016, Activision): Horizon-based, but the inner integral is solved analytically and cosine-weighted, so it matches a ray-traced reference; spread over frames with temporal and spatial filtering. Adds a multi-bounce fit and specular occlusion. Cost: medium. Good: close to ground truth, stable, the current default in many engines. Watch out: screen-space: off-screen and hidden occluders are still missing.
- **Micro-shadowing** (2016, Naughty Dog): Treat the baked AO value as a cone angle. When the light arrives lower than the edge of that cone, fade the direct light out softly, mostly near the light terminator. Cost: a few operations in the material or lighting shader. Good: fills small cracks that the low-poly mesh and normal map cannot shadow, so direct light looks less flat. Watch out: approximate: AO plus a normal is not enough data, as the authors say; it needs consistent AO maps.
- **XeGTAO** (2021, Intel): An open-source, documented GTAO implementation with bent normals and a denoiser, ready to drop into an engine. Cost: medium. Good: readable reference code with tuning notes. Watch out: same screen-space limits as GTAO.
- **Distance-field AO** (2014, Unreal Engine 4): Cone-trace precomputed signed distance fields of meshes instead of the depth buffer, so occluders behind the camera still count. Cost: medium. Good: sees off-screen geometry, soft large-scale occlusion. Watch out: only static, rigid meshes; small details are lost at distance-field resolution.
- **Ray-traced AO** (2018 →): Short rays against the scene's BVH, one or a few per pixel, then a denoiser. Cost: high. Good: correct for off-screen and hidden geometry, moving objects included. Watch out: needs RT hardware and a denoiser; noise and ghosting if under-sampled.

## In VR

Screen-space AO can differ between the two eyes because each eye sees different depth edges, which shows up as shimmer; use a stable world-space radius, temporal filtering and keep it subtle. Standalone VR usually relies on AO baked into textures or lightmaps.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Practical Real-Time Strategies for Accurate Indirect Occlusion](https://research.activision.com/publications/archives/practical-real-time-strategies-for-accurate-indirect-occlusion) (Jorge Jimenez, Xian-Chun Wu, Angelo Pesce, Adrian Jarabo, 2016). GTAO: horizon-based AO that matches ray-traced ground truth, a multi-bounce fit, and specular occlusion, all within a console budget.
  - Verified fact: The paper reports 0.5 ms for the baseline GTAO on a PS4 at 1080p, with occlusion computed at half resolution and upsampled.
- [Finding next gen: CryEngine 2](https://doi.org/10.1145/1281500.1281671) (Martin Mittring, 2007). Introduced screen-space ambient occlusion as shipped in Crysis.
- [Image-space horizon-based ambient occlusion](https://doi.org/10.1145/1401032.1401061) (Louis Bavoil, Miguel Sainz, Rouslan Dimitrov, 2008). HBAO: marching the depth buffer to find horizon angles, the step between SSAO and GTAO.
- [An ambient light illumination model](https://doi.org/10.1007/978-3-7091-6453-2_5) (S. Zhukov, A. Iones, G. Kronin, 1998). The 'obscurance' model that ambient occlusion grew from: ambient light reduced by nearby geometry within a distance.
- [Ray Tracing Gems](https://doi.org/10.1007/978-1-4842-4427-2) (Eric Haines, Tomas Akenine-Moller (eds.), 2019). Free book on real-time ray tracing with DXR; the place to start before replacing screen-space AO with traced rays plus a denoiser.
- [Hardware Ray Tracing in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-ray-tracing-in-unreal-engine) (Epic Games, 2024). What ray-traced effects (shadows, AO, reflections, translucency) cost and how they are configured in a shipping engine.

Shipped games:

- **Crysis**: Estimate occlusion from the depth already in a texture, in one full-screen pass. All opaque objects are handled alike in constant time and memory, and reflecting the samples about a random plane at each pixel keeps their number low. [Finding Next Gen: CryEngine 2](https://advances.realtimerendering.com/s2007/Mittring-Finding_NextGen_CryEngine2(Siggraph07%20Course%20Notes).pdf)
