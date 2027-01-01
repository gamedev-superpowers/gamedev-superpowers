# Image-based lighting

Also called: SH lighting, spherical harmonics lighting, irradiance map, irradiance environment map, ambient probe, light probe, Sky Light, skylight, Reflection Probe, Reflection Capture, HDRI, HDRI Sky, environment map, cubemap lighting, split-sum approximation, prefiltered environment map, radiance map, BRDF LUT, DFG LUT, specular occlusion, Environment Lighting, ambient light (Godot), skybox lighting.

Light a scene from a picture of the world around it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/image-based-lighting/

## Symptoms

- indoor lighting looks flat and dull even with several lights
- metal looks black or flat gray
- interiors glow with outdoor sky light
- bright sparkles in rough reflections when the sky has a sun
- the character looks pasted on and does not match the environment
- the sun makes everything too bright because it is counted twice

## Use it when

Use it for any physically based 3D game: it is the cheapest way to make metals, glass and glossy paint look like they belong in the scene. Use one sky picture outdoors and local probes indoors, because a sky probe is infinitely far away and shows the sky inside a closet. A toon, pixel-art or 2D game does not need it: two ambient colors, sky above and ground below, are enough. Most engines ship it as Sky Light, Environment or Reflection Probes, so set those up before you write your own. A big interior also needs global illumination (lightmaps, probe volumes or Lumen) and specular occlusion.

## Not when

Skip IBL in flat, toon, pixel-art and 2D games where a two-color hemisphere ambient does the job. Do not use one global sky probe inside rooms; use baked local probes or a GI system plus specular occlusion. If the engine already has a Sky Light, Environment or Reflection Probe system, set it up instead of writing a prefilter. For a day and night cycle prefer a procedural sky with a re-captured probe (spread over several frames) over a library of fixed HDRIs.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Environment source: a probe that does not match the room looks wrong however well it is filtered.
- Specular prefilter with the shader's own distribution, one mip per roughness.
- The 2D table for Fresnel and visibility: without it rough and grazing reflections have the wrong strength.
- Diffuse irradiance: spherical harmonics or a small cubemap.
- Occlusion: without it, cavities and interiors glow with sky light.
- Probe count, placement and box correction: decides whether reflections line up with the room.

## Shipping bar

What a shipped version does that a first working version leaves out: Unreal Engine 4 splits the specular integral in two: the environment is importance-sampled with GGX ahead of time into cubemap mips by roughness, and the BRDF part is read from a 2D table by roughness and N dot V. At runtime each local map costs one sample, which is what makes blending several maps per pixel affordable.

Signs of the first-try version, to look for in a render or a run:
- Rough metals show a sharp mirror image of the sky
- Speckles on glossy surfaces, the sign of sampling the environment live with too few samples
- Every material reflects the sky at the same strength, with no change toward grazing angles

From [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf).

## Targets and checks

White furnace test: put a white Lambertian sphere (albedo 1) in a constant environment of radiance 1.0; the SH diffuse output must be 1.0 within 0.01, which checks the constants and the divide by pi. Repeat with a specular-only sphere (F0 = 1): it should stay within about 5 percent of 1.0 for roughness up to 0.3 and fall at high roughness unless you add multiple-scattering compensation, so log the curve. Compare irradianceSH against a brute-force cubemap convolution for 64 random normals: average error under 3 percent (the paper reports about 1 percent average, 9 percent worst case). Log the brightest environment texel before and after clamping; it must be finite and below 65504. Isolate indirect specular and compare an open patch with a fully occluded patch using the same material and view. Check that the occlusion term suppresses the latter. In a sealed room check the diffuse probe contribution separately. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build IBL from an HDR equirectangular map. At load: handle the sun before conversion. Remove its disc if a directional light represents it. Scale or clamp into the finite float16 range before storing the cubemap; weight each cubemap texel by its solid angle and project to 9 SH coefficients per channel and evaluate irradiance with the Ramamoorthi constants (0.429043, 0.511664, 0.743125, 0.886227, 0.247708); prefilter the cubemap with GGX importance sampling (1024 samples, N=V=R, cosine weighted) into about 6 mips, mip = roughness x (mips - 1); bake a 128x128 RG16F split-sum table over (NoV, roughness). Shade: diffuse = albedo / pi x irradianceSH(n) x ao; specular = prefiltered(R, roughness) x (F0 x lut.x + lut.y) x specularAO. Add debug views for the irradiance, each prefiltered mip, and a chrome and a white sphere.

- **Unity:** Window > Rendering > Lighting > Environment tab: Skybox Material, Environment Lighting Source (Skybox, Gradient or Color) with an Intensity Multiplier (0 to 8, default 1), and Environment Reflections Source (Skybox with a Resolution, or a Custom cubemap) with its own Intensity Multiplier. Reflection Probe component: Type Baked, Custom or Realtime, plus Resolution, HDR, Importance, Intensity and Box Projection. In URP, Probe Blending and Box Projection must also be enabled in the URP Asset (Lighting > Reflection Probes). Adaptive Probe Volumes store SH L1 or L2 (SH Bands in the URP Asset); L2 is the 9-coefficient version. HDRP: add a Visual Environment and an HDRI Sky override; its Intensity Mode is Exposure, Multiplier or Lux.
- **Unreal:** Sky Light actor: Source Type is SLS Captured Scene or SLS Specified Cubemap (Cubemap, Source Cubemap Angle); Real Time Capture recaptures the sky every frame but needs a Sky Atmosphere, Volumetric Cloud or an IsSky-tagged mesh, or the light is black; Cubemap Resolution; Lower Hemisphere Is Solid Color (advanced). Intensity Scale multiplies pixel values in cd/m2. Occlusion Max Distance, Min Occlusion and Occlusion Tint belong to Distance Field Ambient Occlusion on movable Sky Lights; with Lumen GI on, Lumen computes the sky occlusion instead. Reflection Capture actors (Sphere with Influence Radius, Box with Box Transition Distance, Brightness): at most 341 per world (100 on mobile), resolution set by Reflection Capture Resolution in Project Settings (128 default), and they only contribute when Lumen is not providing indirect lighting. A Sky Light gives no local reflections because its cubemap is infinitely far away.
- **Godot:** WorldEnvironment > Environment > Background mode Sky with a Sky resource; its sky_material is PanoramaSkyMaterial (use .hdr or .exr), ProceduralSkyMaterial or PhysicalSkyMaterial. Ambient Light source: Background, Disabled, Color or Sky (Sky Contribution 1.0 by default, plus Energy); Reflected Light source: Background, Disabled or Sky. Sky.radiance_size defaults to 256 (up to 2048) and process_mode is Automatic, Quality, Incremental or Real-Time (the fast real-time filter needs 256). In the Import dock, Process > HDR Clamp Exposure removes sparkles caused by an unclipped sun. ReflectionProbe node: update_mode Once (default) or Always, Box Projection, Interior, Ambient mode, Intensity; up to 4 probes blend at a point, Forward+ allows 64 by default, Mobile 8 per mesh, Compatibility 2.

## Traps

Using an 8-bit sky image: the sun is stored as 1.0, the same as a white wall, so there are no real highlights and the lighting is flat; use .hdr or .exr floats. Leaving the sun in the HDRI and also adding a directional light: the sun lights the scene twice (on a clear morning Filament's measured table gives about 100,000 lux from the sun and 20,000 from the sky, so diffuse comes out roughly 1.8 times too bright) and the copy inside the cubemap casts no shadow. Paint nearby sky over the sun disc, or clamp it, and let the directional light carry it. Converting an unclipped HDRI to half floats: values above 65504 become infinity and the infinities spread through every mip; clamp first. One global sky probe used indoors, so rooms glow with sky light; replace it with local probes or GI and apply specular occlusion, and apply occlusion only to indirect light. A prefilter with too few samples or no source-mip sampling shows bright dots, and cubemap seams show on rough surfaces; enable seamless filtering and sample a blurred source mip. SH ringing: a bright sun in the data makes the reconstruction go negative on the far side, so clamp irradiance at zero, remove the sun from the data or window the coefficients.

## Audit local lights before adding fill

Fix exposure, check color texture decoding and inspect normal maps. In three.js, test a prefiltered room capture as scene.environment with direct lights disabled. Keep the PMREM render target alive until replacement and dispose of it then. Count shadowed point lights, six cube views per update and actual shadow casters. Remove unnecessary casters only after checking for leaks. Report texture bytes, draw calls and frame time from the same camera.

## Variants

Environment lighting grew from a flat ambient color to prefiltered probes and probe volumes. Pick the cheapest row that still matches your art and your levels.

- **Ambient color or hemisphere gradient** (classic): One sky color for normals pointing up and one ground color for normals pointing down, blended by n.y. Cost: almost free. Good: stable, fast, art-directable; fine for stylized and mobile games. Watch out: no directional detail and no reflections; everything looks evenly lit.
- **Irradiance cubemap** (before 2001): Convolve the environment with a cosine lobe once, store it as a tiny cubemap (32x32 per face in LearnOpenGL's example) and look it up by the normal. Cost: very low (one fetch). Good: smooth diffuse lighting for the captured environment. Watch out: extra texture and bake step; one cubemap per probe.
- **Spherical harmonics (order 2)** (2001): Project the environment onto 9 coefficients per channel and evaluate a quadratic polynomial of the normal. Cost: very low (27 floats, no texture). Good: about 1 percent average error for diffuse, easy to blend and to store per object or per probe. Watch out: diffuse only; can ring and go negative next to a very bright source.
- **Prefiltered specular cubemap with split-sum table** (2013): Store the environment blurred for each roughness in the mips and look up scale and bias for F0 in a 2D table. Cost: low (two fetches). Good: believable glossy and rough reflections of the whole sky from one cubemap. Watch out: assumes n = v = r, so reflections lose their long stretch at grazing angles; only correct at the capture point.
- **Local parallax-corrected probes** (2012): Capture a cubemap inside a room and intersect the reflection ray with a proxy box before the lookup; blend neighbors by influence volumes. Cost: low to medium. Good: reflections and ambient light that match the room instead of the sky. Watch out: box-shaped rooms only; static unless recaptured; placement work.
- **Dynamic sky capture** (2014): Render a physical sky into a cubemap on demand, convert to luminance and prefilter it, spreading the work over frames. Cost: medium. Good: image-based light that follows time of day and weather. Watch out: the sun must be handled separately; update lag and prefilter cost.

## In VR

Prefiltered cubemaps do not depend on the viewer, so they cost the same in both eyes, but wrong parallax on a local probe is easy to see in stereo: use box projection and place probes close to the room they describe. Smooth surfaces shimmer if the prefiltered mips are too sharp, so cap the base resolution (128 per face is common) and keep roughness above a small floor. On standalone headsets bake probes and SH instead of recapturing every frame.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf) (Brian Karis (Epic Games), 2013). The split-sum approximation in full: the prefiltered cubemap built with GGX importance sampling (n = v = r, cosine weighted), the environment BRDF table in R16G16 and the shader that multiplies the two. Also states which assumption causes the larger error: the lost long reflections at grazing angles.
- [PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html) (three.js). How to prefilter a scene or HDR texture into reflections for a range of roughness values.
- [An Efficient Representation for Irradiance Environment Maps](https://graphics.stanford.edu/papers/envmap/) (Ravi Ramamoorthi, Pat Hanrahan, 2001). Why nine SH coefficients are enough for diffuse light (about 1 percent average error, 9 percent worst case) and the closed form with the constants c1 to c5 that fits in a few lines of shader code.
- [Physically Based Rendering in Filament](https://google.github.io/filament/Filament.md.html) (Romain Guy, Mathias Agopian (Google), 2018). A readable, complete IBL chapter: SH irradiance, the DFG table, the four IBL types, specular occlusion and horizon occlusion with shader code, and the units an HDRI needs to be mixed with real lights.
- [Moving Frostbite to Physically Based Rendering 3.0](https://seblagarde.files.wordpress.com/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf) (Sébastien Lagarde, Charles de Rousiers (EA Frostbite), 2014). Section 4.9 covers distant and local probes, capturing probes in luminance units, why strong sources must be removed from an HDRI, and section 4.10.2 explains specular light leaking and the empirical specular occlusion.
- [Image-based Lighting approaches and parallax-corrected cubemap](https://seblagarde.wordpress.com/2012/09/29/image-based-lighting-approaches-and-parallax-corrected-cubemap/) (Sebastien Lagarde, 2012). The practical side of local probes: infinite versus local cubemaps, typical sizes (64 or 128 per face for specular, 8 or 16 for irradiance), blend weights from influence volumes and box projection.
- [Stupid Spherical Harmonics (SH) Tricks](https://www.ppsloan.org/publications/StupidSH36.pdf) (Peter-Pike Sloan, 2008). What ringing (Gibbs) is, why SH lighting can go negative next to a bright source, and how a windowing function trades ringing against blur.
- [Sky Lights in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-lights-in-unreal-engine) (Epic Games, 2026). Source Type, Real Time Capture, Cubemap Resolution, lower-hemisphere handling and the occlusion settings, including the note that Lumen computes sky occlusion itself.
- [Lighting window reference](https://docs.unity.com/en-us/engine/6000.0/manual/lighting-overview/lighting-reference/lighting-window) (Unity Technologies, 2025). The Environment tab: Skybox Material, Environment Lighting Source (Skybox, Gradient, Color), Environment Reflections Source and their intensity multipliers.

Shipped games:

- **Ghost of Tsushima**: Capture albedo, normals and depth cubes offline, then relight one probe a frame in async compute. Far shadow maps could not shadow interiors, so the depth cube is traced for occlusion with 4×4 filtering, which the talk calls crude but cheap. [Real-Time Samurai Cinema: Lighting, Atmosphere, and Tonemapping in Ghost of Tsushima](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf)
