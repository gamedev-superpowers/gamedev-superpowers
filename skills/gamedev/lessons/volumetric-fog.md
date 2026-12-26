# Volumetric fog and light shafts

Also called: god rays, crepuscular rays, volumetric lighting, froxel, froxels, light scattering, height fog, Exponential Height Fog, FogVolume, volumetric light, godrays, sunbeams.

Let the air itself catch the light. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/volumetric-fog/

## Symptoms

- i want visible light shafts through a window or trees
- fog does not react to my lights or shadows
- volumetric fog shows visible slices or flickers
- volumetric fog costs too many milliseconds
- god rays disappear when the sun leaves the screen

## Use it when

Use it when light and shadow in the air are part of the look and the lights can change: indoor shafts through windows, spotlights in dust, forests with haze, caves and horror corridors, sunsets over a valley. It is the right tool when fog must react to dynamic lights and shadows and when the density varies from place to place, such as a local mist bank. Do not use it for plain distance haze that never meets a light: exponential height fog is almost free. For a single, fixed god ray, a soft additive cone mesh or a baked card is cheaper and easier to art direct. Use the screen-space radial blur only when the light is always on screen, such as a sun over a horizon. On mobile and standalone VR, plan on baked or faked shafts.

## Not when

Do not use froxel fog for plain distance haze; exponential height fog costs almost nothing. Do not enable shadows for many point lights inside the volume. For one fixed shaft through a window, a soft additive cone or card is cheaper and easier to control. If the sun is always on screen, a screen-space radial blur may be all you need. On weak hardware, plan to bake or fake the fog.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- density and its falloff with height: how thick the air reads
- froxel resolution, depth distribution and range: blockiness and leaking against cost
- shadow lookup resolution and filtering: shaft detail against flicker
- ambient and sky light in the fog: whether shadowed fog goes black
- phase function: brightness toward the light
- jitter and temporal blend: noise against ghosting
- application to transparents and particles: whether they sit inside the fog

## Shipping bar

What a shipped version does that a first working version leaves out: Light and density go into a low-resolution volume aligned to the camera with more slices nearby, sun shadows are read from a downsampled and filtered copy of the shadow maps so shafts do not flicker, transparent objects take the same fog, and fog in shadow is lit by the sky.

Signs of the first-try version, to look for in a render or a run:
- Shafts flicker or crawl when leaves move or the camera turns
- Glass and particles stand out sharp from the fog
- Shadowed areas in fog turn much darker than without it
- Depth slices show as bands

Measured cost: Assassin's Creed IV: about 1.1 ms for a 160x90x64 volume or its 128-slice variant depending on the platform, 1.6 ms at double resolution.

From [Volumetric Fog: Unified Compute Shader Based Solution to Atmospheric Scattering](https://advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf).

## Targets and checks

Test the extinction first: with a uniform density of 0.05 per meter and no lights, a white surface 10 meters away should show a transmittance of exp(-0.5), about 0.607, so its pixel value should be within 2 percent of 0.607 times the unfogged value. Raise the density to 10 per meter and confirm no pixel exceeds the light radiance times albedo (energy conservation). Freeze the camera and measure frame-to-frame brightness noise with jitter on: it should be under about 1 percent after the temporal blend. Time the passes with a GPU timer at 1080p and compare 8 and 16 pixel tiles; plan for about 1 to 3 ms at 8 pixels on a desktop GPU. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a froxel volumetric fog. Create two RGBA16F 3D textures of 160x90x64 (scatter RGB, extinction A), with exponential depth slices out to 64 m. Per frame in compute: (1) per froxel, jitter the sample position with a Halton sequence, compute world position, density = 0.02 to 0.05 per meter times a height falloff, albedo 0.9; (2) add the sun with its shadow cascades times a Henyey-Greenstein phase (g = 0.2); (3) blend with the reprojected history (about 90 percent history); (4) integrate front to back with S = (Ls - Ls * exp(-sigma * dz)) / sigma and a running transmittance; (5) in the composite, color = color * T + S. Debug views: one slice, density only, history on and off.

- **Unity:** HDRP: add a Fog override to a Volume and enable Volumetric Fog; set Albedo, Volumetric Fog Distance, Anisotropy, Denoising Mode (None, Reprojection, Gaussian or Both) and Slice Distribution Uniformity (0 is exponential). Fog Control Mode Balance exposes a Volumetric Fog Budget and a Resolution Depth Ratio; Manual exposes Screen Resolution Percentage and Volume Slice Count. Add Local Volumetric Fog objects for banks of mist, and use each light's volumetric settings. URP in Unity 6 has no official volumetric fog; community packages exist, so check their license and Unity version before relying on one.
- **Unreal:** Exponential Height Fog > Volumetric Fog: enable it, set View Distance, Scattering Distribution (anisotropy), Albedo, Emissive and Extinction Scale. Lights have Volumetric Scattering Intensity and Cast Volumetric Shadow (point and spot lights with shadows cost about three times more). Cvars (defaults in the 5.9 reference): r.VolumetricFog.GridPixelSize 8, r.VolumetricFog.GridSizeZ 128, r.VolumetricFog.HistoryWeight 0.9. Raise the first to 16 and lower the second to 64 for about an eighth of the cells; the scalability levels change both. Local Fog Volume actors add mist banks. For a cheaper sun shaft use the Directional Light's Light Shaft Occlusion and Light Shaft Bloom.
- **Godot:** Forward+ only. Environment > Volumetric Fog: volumetric_fog_enabled, density (0.05), albedo, emission, anisotropy (0.2), length (64), detail_spread (2.0), gi_inject, ambient_inject, sky_affect, and temporal_reprojection_enabled with amount 0.9. Add FogVolume nodes (Ellipsoid, Cone, Cylinder, Box or World) with a FogMaterial for local fog, even negative density to carve holes. Light3D light_volumetric_fog_energy controls how much each light feeds the fog. Project Settings rendering/environment/volumetric_fog/volume_size and volume_depth (64 each) set the froxel resolution.

## Traps

Adding the integrated light on top of the scene without multiplying the scene by the transmittance, so the fog only brightens and never hides. Summing slices as scatter times thickness, which blows up at high density; use the closed-form slice integral. No jitter or temporal blending, so the grid shows as slices and flickers; or too much history, leaving ghost trails when the camera or a light moves. Letting every point light cast a volumetric shadow, which multiplies the cost. A grid too coarse near the camera, so shafts look blocky at the player's eye. A hard seam where the fog volume ends at its maximum distance.

## Variants

Ways to get light shafts and fog, cheapest first.

- **Exponential height fog** (2006): Fog density falls off exponentially with height. Integrate it in closed form along each view ray, in the pixel shader, with no volume and no ray march. Cost: a few operations per pixel. Good: smooth, noise-free distance and valley fog for almost nothing; the cheapest fog that still looks like fog. Watch out: one global layer: no local density, no light shafts, no shadows in the fog, no per-light scattering.
- **Screen-space radial blur** (2007): Blur the bright, unoccluded sky pixels along rays toward the light's screen position. Cost: One full-screen pass with tens of samples per pixel.. Good: Cheap and works on old hardware.. Watch out: Needs the light on screen; no real density or shadowed local fog..
- **Froxel volume (compute)** (2014): A 3D grid in the view frustum holds density and in-scattered light; integrate along depth and sample from surfaces. Cost: About 1 ms on 2013 consoles in AC IV.. Good: Works for any number of lights, shadows and local density, fully dynamic.. Watch out: Coarse grid needs jitter and temporal filtering; memory and tuning..
- **Physically based unified volumes** (2015): Describe all participating media (fog, smoke, particles) with scattering, absorption and phase, and put them in one froxel grid. Cost: About 0.8 to 3 ms on PS4 at 900p, depending on tile size.. Good: Energy conserving, artist parameters match physical ones, particles and fog share lighting.. Watch out: More setup; cost scales with grid resolution..

## In VR

A froxel grid is computed per eye or for a wide shared frustum, so the cost doubles or the grid gets coarser. Use larger tiles and fewer slices on mobile VR or bake the shafts. Temporal reprojection artifacts (ghosting, shimmer) are more visible and more uncomfortable in a headset; keep history blending conservative and test with fast head turns.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Volumetric Fog: Unified Compute Shader Based Solution to Atmospheric Scattering](https://advances.realtimerendering.com/s2014/wronski/bwronski_volumetric_fog_siggraph2014.pdf) (Bartlomiej Wronski (Ubisoft Montreal), 2014). The froxel method as shipped in Assassin's Creed IV: grid sizes, exponential depth, shadow sampling, the integration pass and the costs (about 1.1 ms). Temporal reprojection is described as an extension after the game.
- [Physically Based and Unified Volumetric Rendering in Frostbite](https://www.slideshare.net/slideshow/physically-based-and-unified-volumetric-rendering-in-frostbite/51840934) (Sébastien Hillaire (DICE), 2015). A physically based version: scattering, absorption, albedo and phase parameters, 8x8-pixel froxels, Halton jitter with a temporal filter, and the energy-conserving slice integral. PS4 costs at 900p are given for 8x8 and 16x16 tiles. The original deck is a PPTX on the course page.
- [Volumetric Light Scattering as a Post-Process (GPU Gems 3, ch. 13)](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process) (Kenny Mitchell, 2007). The screen-space radial blur toward the light, with decay, weight, exposure and density parameters, and its limit: the light has to be on screen.
- [Volumetric Fog in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/volumetric-fog-in-unreal-engine) (Epic Games, 2025). Exponential Height Fog's Volumetric Fog options (View Distance, Scattering Distribution, Albedo, Extinction Scale), per-light Volumetric Scattering Intensity and Cast Volumetric Shadow, and the GridSizeZ quality knob.
- [Using Light Shafts in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-light-shafts-in-unreal-engine) (Epic Games, 2025). The cheaper screen-space light shafts on a directional light: Occlusion and Bloom settings, and the limit that the sun can be only slightly off screen.
- [Fog Volume override reference (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/fog-volume-override-reference.html) (Unity Technologies, 2025). Volumetric Fog toggle, Albedo, Volumetric Fog Distance, Anisotropy, Denoising Mode, Slice Distribution Uniformity and the Balance and Manual control modes in HDRP.
- [Local Volumetric Fog reference (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/local-volumetric-fog-volume-reference.html) (Unity Technologies, 2025). Fog boxes with Blend Distance, Size, a 3D Density Mask Texture, Blending Mode and Priority for mist banks and local effects.
- [Volumetric fog and fog volumes](https://docs.godotengine.org/en/stable/tutorials/3d/volumetric_fog.html) (Godot Engine contributors, 2025). Environment volumetric fog (density, albedo, anisotropy, length, temporal reprojection), FogVolume nodes with FogMaterial, per-light fog energy, and the Forward+ requirement.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 14 Volumetric and Translucency Rendering). The theory of absorption, scattering and phase functions that froxel fog implements, and how it relates to participating media in games.

Shipped games:

- **INSIDE**: Playdead added triangular blue noise before writing to 8-bit buffers, in the lighting, final, transparent and post passes. Volumetric light uses about three jittered samples per pixel at half resolution, only inside the light and fog volumes, and temporal anti-aliasing soaks up the noise. [Low Complexity, High Fidelity - INSIDE Rendering](https://www.gdcvault.com/play/1023002/Low-Complexity-High-Fidelity-INSIDE)
- **COCOON**: Show a small stand-in scene inside the carried object, draw the real second world with another camera only during the jump, and cut that camera down to the pixels the opening can show. [Pondering Orbs: The Rendering and Art Tools of 'COCOON'](https://www.youtube.com/watch?v=_xbGK_5wlfs)
- **Returnal**: Let each GPU particle run its own code and read its parent, then build tubes, voxel fog and breakable pieces out of the same particles. [Can We Do It with Particles?: VFX Learnings from 'Returnal'](https://www.youtube.com/watch?v=qbkb8ap7vts)
