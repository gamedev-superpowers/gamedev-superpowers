# Volumetric clouds

Also called: Volumetric Clouds (HDRP volume override), Volumetric Cloud component (Unreal), Volumetric Advanced Material Output, cloudscapes, Nubis, Perlin-Worley noise, raymarched clouds, cloud map, beer-powder, sky clouds.

Raymarch a slab of noise between two heights and light it like a cloud, not like smoke. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/volumetric-clouds/

## Symptoms

- clouds look like flat cards or a painted skybox
- clouds look like smoke or cotton wool, dark in the middle
- no silver lining around the sun on the clouds
- cloud raymarch costs too many milliseconds
- clouds shimmer or leave ghost trails when the camera turns

## Use it when

Use it when clouds are part of the world, not wallpaper: the sun moves, the weather changes, the camera climbs or flies, clouds must shadow the ground, or the horizon is a selling point. Do not use it for a fixed time of day, a flat or stylized sky, ground-only views on mobile or standalone VR, or a budget under about 1 ms. A painted dome or a 2D cloud layer scrolled by a flow map costs one texture fetch. Cloud meshes with a soft alpha and a distortion map gave Sea of Thieves art-directed storm clouds with real silhouettes and no raymarching. If you do raymarch, start at half resolution with one octave of multiple scattering, and spend the saved milliseconds elsewhere.

## Not when

Do not raymarch clouds when the player stays on the ground at one time of day, on mobile or standalone VR, or when the style is flat or painted. A dome texture or a cloud layer with a flow map costs one texture fetch, and cloud meshes (Sea of Thieves shipped art-directed storms without raymarching) give real silhouettes and parallax for a few draws. Add volumetric clouds when clouds follow weather and time of day, the camera flies or climbs through them, or they must cast shadows. Even then, start with one octave of multiple scattering and a half-resolution trace.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- weather map and coverage: where clouds form
- density noise and erosion: shape and edge detail
- step counts and ray length: banding against cost
- light samples and phase function: silver edges and dark cores
- render resolution and reprojection: cost against ghosting
- composition with sky and aerial perspective: whether they sit at a distance

## Shipping bar

What a shipped version does that a first working version leaves out: Horizon: Zero Dawn marches with cheap samples until the ray may be inside a cloud and only then takes full samples (64 potential steps overhead, up to 128 toward the horizon), with 6 light samples in a cone toward the sun. Its noise textures are small (128^3, 32^3 and 128^2). Each frame it traces a buffer a quarter as wide and as high as the screen, which fills 1 pixel of every 4 x 4 block, and reprojects the previous frame for the other 15.

Signs of the first-try version, to look for in a render or a run:
- Full-detail samples along the whole ray, including empty sky
- Every pixel marched every frame, with nothing reused from the previous frame

Measured cost: About 20 ms before the reprojection scheme and about 2 ms with it, in 20 MB of memory, for the build shown in the talk.

From [The Real-time Volumetric Cloudscapes of Horizon: Zero Dawn](https://advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf).

## Targets and checks

Print the GPU time of the cloud pass at your target resolution: aim for 2 ms or less (Horizon about 2 ms, Frostbite 1.60 ms at 1080p on Xbox One). Hold the camera still for 16 frames, which is one full 4×4 cycle, and compare with a one-frame full-resolution trace: the mean absolute difference should be under about 2 percent. Then spin the camera at about 90 degrees per second and check that ghost trails fade within 16 frames. Show a heat map of steps per pixel and confirm that empty sky exits early (a handful of steps) while cloud centers stop on the transmittance cutoff. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a cloud pass between 1,500 m and 4,000 m. Textures: 128³ base noise (Perlin-Worley in R, Worley octaves in GBA), 32³ Worley detail, 512² weather map (R coverage, G rain, B type). Per sample: density = base × height gradient(type, h) × coverage, minus detail erosion. Step 3 m + 60 m × distance / 16,384, twice as long until the first hit, stop at transmittance 0.02. Light with 6 samples toward the sun: dual Beer exp(-d) and 0.7·exp(-0.25 d), two Henyey-Greenstein lobes (g 0.6, and 0.89 weighted 0.5), powder 1 - exp(-2d). Trace 1 pixel of every 4×4 block per frame in Bayer order (start at full output resolution, and drop to half if the budget needs it), reproject, clamp history to the 3×3 neighborhood. Debug views: coverage, density, steps per pixel, light only, history off.

- **Unity:** HDRP only: add a Volumetric Clouds override to a Volume (and make sure the feature is on in the HDRP asset and camera frame settings). Cloud Control: Simple (presets Sparse, Cloudy, Overcast, Storm Clouds or Custom, with density, erosion and ambient occlusion curves over height), Advanced (cumulus, alto stratus, cumulonimbus and rain maps) or Manual (your own cloud map and lookup table; red is coverage, green is rain). Set Bottom Altitude and Altitude Range, then trade quality for cost with Num Primary Steps (linear cost), Num Light Steps (steeper), Temporal Accumulation Factor and Ghosting Reduction. Powder Effect Intensity and Multi Scattering are the two lighting terms of this lesson. The clouds behave like transparent objects in the Before Refraction queue, are off in planar and realtime reflection probes by default, and MSAA gives darker edges. The separate Cloud Layer override is a 2D texture scrolled by wind or a flowmap, good for distant clouds. URP has no built-in volumetric clouds (checked in Unity 6.7); use a Renderer Feature or a third-party package and check its Unity version.
- **Unreal:** Place a Volumetric Cloud actor with Sky Atmosphere and a Sky Light set to Real Time Capture. The look comes from a cloud material (Material Domain Volume) with a Volumetric Advanced Material Output node: multiple-scattering octaves (the docs advise one for games; raise Contribution and lower Occlusion for the same look), eccentricity, and Ray March Volume Shadow. Shadows are ray-marched (sharp, short range) or Beer Shadow Maps (cascaded, cheaper, recommended by the docs on console-class hardware); turn on Cast Cloud Shadows on the sun. r.VolumetricRenderTarget.Mode 0 traces at quarter resolution, reconstructs at half and upsamples to full, the same idea as Horizon; Mode 1 traces at half; Mode 2 is sharp and fast but clouds do not intersect opaque meshes. Cost knobs: r.VolumetricCloud.ViewRaySampleMaxCount, SampleMinCount, DistanceToSampleMaxCount, and the component's Trace Sample Count Scale.
- **Godot:** Godot 4 has no volumetric clouds. Route 1: a sky shader (shader_type sky) that marches the slab per pixel; add render_mode use_half_res_pass or use_quarter_res_pass and run the cloud code in AT_HALF_RES_PASS or AT_QUARTER_RES_PASS, which is the docs' own clouds example, and skip it in AT_CUBEMAP_PASS or the radiance cubemap pays for it too. Route 2: a CompositorEffect (4.3 and later, Forward+) with a compute pass and your own history texture. Density source: NoiseTexture3D filled by FastNoiseLite (make it seamless; a Cellular noise gives the Worley part), or a baked 3D texture. FogVolume nodes cover low mist, not sky clouds.

## Traps

Every ray starts at the same depth, so the steps show as rings in the sky; offset the start by a blue-noise or per-frame jitter and let temporal accumulation smooth it. Using only Beer's law, so clouds look like dark smoke with a bright rim; add the second, slower Beer term or a multiple-scattering octave, an ambient term, and the powder darkening that depends on the view angle. Reprojecting without clamping the history to the neighborhood, which leaves ghost trails behind moving clouds and fast camera turns; clamp, and reset where the reprojected pixel left the screen. Marching the lighting with full-quality samples at every step; use the cheap noise (no detail erosion) for light samples once transmittance falls below about 0.7, as Horizon did, and stop when it is near zero. A flat slab with no aerial perspective, so the clouds are cut out sharply at the horizon; fade them into the sky color with distance, and use a curved shell if the camera can fly high. Doing it all in low-range color: the sun is thousands of times brighter than the sky, so keep the result in HDR and let the tone mapper handle exposure.

## Variants

Ways to put clouds in the sky, cheapest first.

- **Sky dome or cloud layer texture** (classic): Paint the clouds on a dome or a 2D layer, scroll it with the wind or distort it with a flow map. Cost: One texture fetch per sky pixel.. Good: Almost free, fully art-directed, fine on mobile and VR.. Watch out: No depth, no flying through, no response to weather or to the sun beyond a tint..
- **Cloud meshes with soft shading** (2018): Hand-built cloud geometry with a distortion map for a fluffy look, wrapped around the player and thinned or thickened by a weather map. Cost: Ordinary mesh draws; no raymarch.. Good: Real silhouettes and parallax, strong art direction (storms, skull-shaped clouds).. Watch out: Shapes are authored, so new cloud types and weather need new content..
- **Raymarched noise layer** (2015): March a slab with Perlin-Worley density, weather map and height gradients; Beer, phase and powder lighting; temporal update. Cost: About 20 ms naive, about 2 ms with 1-in-16 temporal updates.. Good: Fully dynamic coverage, type and time of day; 20 MB of memory for the whole sky.. Watch out: Needs reprojection and tuning; ghosting and noise are the price..
- **Multiple-scattering clouds in a unified atmosphere** (2016): Treat clouds as one participating medium, sum octaves of scattering, share transmittance with the sky and fog. Cost: 0.91 ms at 720p and 1.60 ms at 1080p on Xbox One in the worst case (half-resolution main view).. Good: Energy conserving; clouds, sky, aerial perspective and shadows agree.. Watch out: Single constant-height slab; octave sum cannot do side or back scattering well..
- **Vertical profile and envelope models** (2022): Describe a cloud by a density profile over height (skies) or an envelope (near clouds), then add noise, with distance-based step sizes. Cost: One test scene went from 4.2 ms to 1.3 ms with cone-step and distance-step marching.. Good: Skies, fly-through clouds and VFX from one lighting model.. Watch out: Needs an authoring tool and discipline to keep the profiles consistent..
- **Voxel clouds** (2023): Model or grow clouds (even with fluid simulation) in voxel grids, compress them, and sample them while marching. Cost: Memory heavy: BC4 compression is 0.5 byte per voxel.. Good: True 3D shapes, hero clouds that look different from every side.. Watch out: Large data and an offline pipeline; not for a whole procedural sky..

## In VR

A raymarched cloud depends on the view, so each eye needs its own trace or a shared one, and the temporal reprojection that makes it affordable is also the most visible artifact in a headset: ghosting and shimmer on head turns. Clouds are far away, so stereo disparity is tiny; a half-resolution trace per eye with fewer steps, or one shared view, is usually enough. Many VR titles keep a 2D sky layer instead.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Real-time Volumetric Cloudscapes of Horizon: Zero Dawn](https://advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf) (Andrew Schneider and Nathan Vos (Guerrilla), 2015). The original recipe, with the speaker notes: Perlin-Worley 128³ and Worley 32³ textures, a curl-noise texture, height gradients per cloud type, Beer's law plus Henyey-Greenstein plus the powdered-sugar term, 64 to 128 steps with 6 cone samples toward the sun, 20 ms naive and about 2 ms with 1-in-16 temporal updates.
- [Nubis: Authoring Real-Time Volumetric Cloudscapes with the Decima Engine](https://advances.realtimerendering.com/s2017/Nubis%20-%20Authoring%20Realtime%20Volumetric%20Cloudscapes%20with%20the%20Decima%20Engine%20-%20Final%20.pdf) (Andrew Schneider (Guerrilla), 2017). The lighting model as an attenuation model with three probabilities: two Henyey-Greenstein lobes combined with max() for the silver lining, two Beer terms combined with max() for multiple scattering, and an in-scatter term for dark edges and bases. Also how artists author cloud types and weather maps.
- [Nubis, Evolved: Real-time Volumetric Clouds for Skies, Environments, and VFX](https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf) (Andrew Schneider (Guerrilla), 2022). The vertical profile model for skies (density = profile × coverage, then erode with noise), the distance-based step size (3 m near, plus 60 m at 16,384 m), a multiple-scattering term in the direct light, and the envelope model for clouds you can fly through.
- [Nubis³: Methods (and Madness) to Model and Render Immersive Real-Time Voxel-Based Clouds](https://advances.realtimerendering.com/s2023/Nubis%20Cubed%20(Advances%202023).pdf) (Andrew Schneider (Guerrilla), 2023). Where it goes next: clouds modeled or grown with fluid simulation into voxel grids (BC4-compressed at 0.5 byte per voxel), then sampled at render time, plus cone-step and distance-step marching that cut one test scene from 4.2 ms to 1.3 ms.
- [Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/s2016-pbs-frostbite-sky-clouds-new.pdf) (Sébastien Hillaire (EA Frostbite), 2016). The physically based version: one participating medium for clouds, Wrenninge's octave sum for multiple scattering (keep a ≤ b so energy is conserved), random sample offsets blended by an exponential moving average, and Xbox One costs (0.91 ms at 720p, 1.60 ms at 1080p, worst case).
- [Creating the Atmospheric World of Red Dead Redemption 2: A Complete and Integrated Solution](https://advances.realtimerendering.com/s2019/slides_public_release.pptx) (Fabian Bauer (Rockstar Games), 2019). A shipped open-world version: a 512² R16G16 cloud map over 32 km, an altitude lookup, 3D noise plus 2D displacement, phase g = 0.8, a 768² cloud shadow map, and a half-resolution march that casts 1 ray in 4 with blue-noise offsets and a clamped reprojection.
- [Coding Adventure: Clouds](https://www.youtube.com/watch?v=4QOcCGI6xOU) (Sebastian Lague, 2019). A friendly build-it-from-scratch walk-through in Unity: marching a box, density from 3D noise, light marching, phase function and jitter, with each term switched on in turn so you see what it adds.
- [Volumetric Clouds Volume Override reference (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/volumetric-clouds-volume-override-reference.html) (Unity Technologies, 2025). Cloud Control modes (Simple, Advanced, Manual), the cloud map and lookup table channels, Num Primary Steps, Num Light Steps, Temporal Accumulation Factor, Powder Effect Intensity, Multi Scattering and cloud shadows.
- [Volumetric Cloud Component in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-cloud-component-in-unreal-engine) (Epic Games). The material-driven cloud volume, multiple-scattering octaves, ray-marched versus Beer shadow maps, sky light capture, and r.VolumetricRenderTarget.Mode 0, 1 and 2 (quarter or half resolution trace plus reconstruction).
- [Sky shaders (Godot 4)](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/sky_shader.html) (Godot Engine contributors, 2025). The sky shader passes (cubemap, half-resolution, quarter-resolution, full) with a clouds-at-low-resolution example, and why expensive sky code must not run in the radiance cubemap pass every frame.

Shipped games:

- **Horizon Zero Dawn**: In 2015, before release, the clouds cost about 20 ms. Updating 1 of every 16 pixels per frame and reprojecting the rest brought them to about 2 ms, with about 20 MB of memory, and replaced the studio’s older cloud assets. [The Real-time Volumetric Cloudscapes of Horizon: Zero Dawn](https://advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf)
