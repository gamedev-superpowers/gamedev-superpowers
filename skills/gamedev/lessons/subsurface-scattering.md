# Subsurface scattering and translucency

Also called: SSS, subsurface scattering, sub-surface scattering, translucency, transmission, BSSRDF, diffusion profile, Diffusion Profile, Subsurface Profile, separable SSS, screen-space SSS, SSSSS, pre-integrated skin, normalized diffusion, Burley diffusion, wrap lighting, half lambert, fast translucency, back lighting, thin translucency, Two Sided Foliage, thickness map, skin shading, Preintegrated Skin, terminator color.

Light that goes in here and comes out over there. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/subsurface-scattering/

## Symptoms

- skin looks like plastic or wax
- ears and fingers do not glow when lit from behind
- leaves and grass look opaque and flat against the sun
- bright halo around a character's silhouette or ears after the skin blur
- marble, candle or jade looks like painted stone
- skin looks like plastic
- face looks dead

## Use it when

Use real subsurface for skin on characters seen close up, and for wax, marble, jade, candles, milk and fruit. Match the technique to the distance: wrap lighting or fast translucency is enough for leaves, grass, background characters and ears; screen-space SSS is for faces that fill part of the screen. Skip the blur when its radius falls under about a pixel, as Unity's HDRP does (no filtering for sub-pixel kernels, 21 samples for medium ones, 55 otherwise). Do not turn it on scene-wide, on transparent surfaces (the blur works on the opaque diffuse buffer), or on stylized characters, where a colored shadow ramp is cheaper and easier to art-direct. If a material only needs to look soft, wrap lighting costs nothing and often reads well enough.

## Not when

Do not enable screen-space SSS for the whole scene or for distant characters; below about a pixel of kernel radius it costs a full-screen pass for no visible change. Do not use it on transparent materials or stylized characters. For leaves and grass use wrap lighting or fast translucency; for a soft toon look use a colored shadow ramp. If your skin looks wrong, check specular, roughness and normal maps before adding more scattering.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Specular: a single broad highlight or a blurred one is the usual cause of plastic or waxy skin.
- Scatter distance per channel: too long, or equal in all three, turns skin into wax.
- Color and normal detail: pores and freckles blurred along with the light.
- Thickness map and its convention: which parts glow from behind.
- Light settings: in Unreal, light passes through an ear only when Transmission is on for that light.
- Depth and profile checks in the blur: halos at the silhouette.

## Shipping bar

What a shipped version does that a first working version leaves out: Diffuse light alone is filtered with a diffusion profile, sampled densely near the center from a precomputed pattern and weighted by depth so it follows the surface, light through thin parts comes from an authored thickness map combined with shadow map depth, and pixels where the filter is smaller than a pixel skip it.

Signs of the first-try version, to look for in a render or a run:
- Light bleeds across silhouettes or from the nose onto the background
- Specular highlights turn soft with the skin
- Ears and nostrils stay opaque against the light
- The blur has the same width near and far

From [Efficient Screen-Space Subsurface Scattering Using Burley's Normalized Diffusion in Real-Time](http://advances.realtimerendering.com/s2018/Efficient%20screen%20space%20subsurface%20scattering%20Siggraph%202018.pdf).

## Targets and checks

Four numbers. Energy: blur a flat white SSS plane lit by a directional light and compare the mean of a 128 by 128 region before and after; the ratio should be within 1 percent of 1.0. Halo: put an SSS head 0.5 m in front of a bright red wall and compare red in the head's silhouette pixels (within 3 pixels of the edge) before and after the blur; change only the wall color with indirect bounce disabled. The filtered skin should not pick up that change. Check a same-depth different-profile neighbor too. Specular: the specular buffer must be bit-identical before and after the pass. Transmission: the term must read 0 (within 0.01) when the light is on the camera side of a thin plane seen head-on and clearly above 0 when it is behind; log the SSS pixel count at 1, 5 and 20 meters and expect it to drop to 0 where the radius falls under a pixel. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Flag scattering materials and separate diffuse light from specular. Blur only the diffuse, with a 1D RGB kernel fitted to a diffusion profile and normalized per channel. Jimenez’s SeparableSSS.h has ready kernels of 11, 17 and 25 taps; start with 17. For your own skin profile start at 0.75, 0.32 and 0.2 mm in red, green and blue, as HDRP’s does. Burley’s R(r) is infinite at r = 0, so integrate it over the center tap instead of evaluating it there. Project a world-space radius to pixels using focal length in pixels and positive view depth. Skip subpixel kernels. Filter diffuse horizontally and vertically. In both passes reject taps outside the same scattering profile or across depth gaps larger than the world-space radius, then renormalize. Restore albedo detail and sharp specular. For a backlit thin part add attenuated light color × albedo × thinness × pow(saturate(dot(V, −normalize(L + N × 0.2))), 4), with thinness 1 at the thinnest part. Show mask, thickness and projected radius.

- **Unity:** HDRP only. On the Lit material set Material Type to Subsurface Scattering (blur plus transmission) or Translucent (transmission only, no blur) and assign a Diffusion Profile asset (Assets > Create > Rendering > HDRP Diffusion Profile); also add the asset to the Diffusion Profile List in an active Volume so HDRP can find it. Profile fields: Scattering Color, Multiplier, Max Radius, World Scale (1 unit = 1 meter), Texturing Mode (Post-Scatter, or Pre- and Post-Scatter), Dual Lobe settings, and for transmission Transmission Mode (Thick Object uses shadow maps, Thin Object is for leaves), Transmission Tint and Min-Max Thickness (mm). Material inputs: Subsurface Mask, Thickness Map and Thickness. Enable SSS and Transmission in the HDRP Asset and Frame Settings; the High Quality option costs about 2.5 times more. SSS materials do not use Metallic. URP has no SSS, so use wrap lighting or a Shader Graph with the fast translucency formula.
- **Unreal:** Shading models: Subsurface (Opacity plus Subsurface Color; cheap, no blur), Preintegrated Skin (same inputs, tuned for skin), Subsurface Profile (screen-space; asset with Scatter Radius, Subsurface Color, Falloff Color, Boundary Color Bleed, plus a Burley Normalized group with Enable Burley, Mean Free Path Color and Distance, and a Transmission group; Burley requires Temporal AA, and Metallic is unavailable) and Two Sided Foliage (Subsurface Color sets how much light passes through leaves). Opacity masks the SSS strength. Console: r.SSS.Scale, r.SSS.SampleSet, r.SSS.Checkerboard, ShowFlag.VisualizeSSS 1. Substrate puts SSS on the Slab: SSS MFP, SSS MFP Scale, and profile, wrapped or simple-volume types.
- **Godot:** StandardMaterial3D, Forward+ renderer only (not Mobile or Compatibility): Subsurface Scattering group with subsurf_scatter_enabled, subsurf_scatter_strength (default 0), a strength texture and subsurf_scatter_skin_mode (tuned for skin). Transmittance: subsurf_scatter_transmittance_enabled with color, depth (0.1) and boost. Back Lighting (backlight_enabled, backlight color) for leaves, grass and ears. Project Settings > Rendering > Environment > Subsurface Scattering: quality (1), scale (0.05) and depth_scale (0.01); high scale values show sample artifacts and a large depth scale lets light leak across depth gaps. The cheap route in any renderer is Diffuse Mode = Lambert Wrap.

## Traps

Blurring the specular lighting as well, so skin goes matte and waxy; blur diffuse only and add specular back sharp. Ignoring depth in the filter, which makes halos: a bright wall or the neck bleeds into an ear or a jaw, so weights must drop where linear depth jumps. Measuring the kernel in pixels instead of world units, so the glow changes with zoom; keep scatter distance in centimeters or meters and scale by depth. Too much scattering: skin needs millimeters, mostly in red, and an even radius for all channels looks like wax or jade; reserve big distances for wax, jade and marble. Applying the whole albedo before the blur, which smears freckles and pores; apply it after the blur, or split it as Unity's Pre- and Post-Scatter mode does. Authoring the thickness map backwards: Frostbite's map is white where light passes easily, Unity's Thickness Map is a real thickness, and swapping the convention gives black ears and glowing torsos. Gray shadows on skin. Making the entire figure red instead of only the transition and thin parts.

## Variants

Ways to fake subsurface scattering, oldest first. Several of them stack: wrap lighting or a profile blur for reflectance, a thickness trick for transmission.

- **Wrap lighting** (2004): Let diffuse continue past the terminator: max(0, (N.L + w) / (1 + w)), optionally with a red shift in a lookup. Cost: One extra add and divide, no extra pass.. Good: Free, and it softens lighting well enough for foliage and background characters.. Watch out: No real blur and no transmission; the look is the same at every distance..
- **Texture-space diffusion** (2007): Unwrap the model into texture space, blur the lighting there with a sum of six Gaussians, and read it back when shading. Cost: Several full-resolution blur passes per character plus extra render targets.. Good: Reference-level skin for hero characters, and a shadow-map transmittance step.. Watch out: Needs clean unique UVs and a stretch correction; cost scales with character count, not screen size..
- **Pre-integrated skin** (2011): Pre-blur the diffuse response into a lookup indexed by N.L and curvature, and use per-channel bent normals for small bumps. Cost: One 2D lookup and a curvature estimate from derivatives.. Good: No extra pass or buffer, so it suits forward renderers, mobile and VR.. Watch out: Blurs only along lighting gradients, not across texture detail, and curvature estimates can be noisy..
- **Fast translucency** (2011): Light the back of a thin object using a baked local-thickness map and a view-versus-bent-light-vector term. Cost: About 13 ALU per light and one thickness fetch.. Good: Cheap enough to use everywhere; great for leaves, ears and wax.. Watch out: Handles transmission only, and the thickness map is baked per mesh rather than computed..
- **Separable screen-space SSS** (2015): Approximate the 2D scattering profile with one separable kernel: two 1D blurs of the diffuse lighting in the image. Cost: Two passes, about seven samples per pixel, under 0.5 ms per the paper.. Good: Fits into a deferred or forward+ pipeline as a post-process with one kernel for all pixels.. Watch out: Screen space: no transmission by itself, and halos at depth edges without depth-aware weights..
- **Burley normalized diffusion (screen space)** (2018): Use the one-parameter normalized diffusion profile with an importance-sampled, per-pixel-rotated kernel and bilateral weights. Cost: 21 or 55 samples by screen footprint, in a compute shader (21 on PS4).. Good: One scatter distance per channel, keeps base color as the albedo, and covers thin and thick transmission.. Watch out: More samples than the separable kernel, and the per-pixel rotation noise wants TAA (Unreal's docs say Burley requires it)..

## In VR

A screen-space pass runs per eye and faces are viewed close, so the kernel covers many pixels: cap its radius in pixels and its sample count. On standalone headsets use wrap lighting or a pre-integrated lookup, which need no extra pass or buffer.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Efficient Screen-Space Subsurface Scattering Using Burley's Normalized Diffusion in Real-Time](http://advances.realtimerendering.com/s2018/Efficient%20screen%20space%20subsurface%20scattering%20Siggraph%202018.pdf) (Evgenii Golubev (Unity), 2018). The whole shipped pipeline in one deck with speaker notes: importance-sampled Burley profile, depth-aware bilateral weights, thin versus thick transmission, a sample-count LOD (none, 21, 55) and per-pixel rotation. The notes explain each step.
- [Digital Humans](https://dev.epicgames.com/documentation/en-us/unreal-engine/digital-humans?application_version=4.27) (Epic Games). The skin section: the Subsurface Profile, two specular lobes, and the Transmission setting on lights that makes ears glow, shown on a scanned head.
- [Separable Subsurface Scattering](http://www.iryoku.com/separable-sss/) (Jorge Jimenez, Karoly Zsolnai, Adrian Jarabo, Christian Freude, Thomas Auzinger, Xian-Chun Wu, Javier von der Pahlen, Michael Wimmer, Diego Gutierrez, 2015). Two 1D convolutions and about seven samples per pixel, under half a millisecond, with source code and a demo. The easiest high-quality SSS to add to an existing renderer.
- [Extending the Disney BRDF to a BSDF with Integrated Subsurface Scattering](https://blog.selfshadow.com/publications/s2015-shading-course/burley/s2015_pbs_disney_bsdf_notes.pdf) (Brent Burley (Walt Disney Animation Studios), 2015). Source of normalized diffusion: R(r) = (e^(-r/d) + e^(-r/3d)) / (8 pi d r), a profile that integrates to 1 so base color stays the albedo and artists only set a scatter distance per channel.
- [Pre-Integrated Skin Shading](https://www.slideshare.net/slideshow/penner-preintegrated-skin-rendering-siggraph-2011-advances-in-realtime-rendering-course/13966747) (Eric Penner (Electronic Arts), 2011). A skin look with no blur pass: diffuse lighting pre-blurred with a skin profile into a lookup indexed by N.L and curvature, plus per-channel bent normals for small bumps and a pre-integrated shadow term. Needs no extra pass or G-buffer channels.
- [Approximating Translucency for a Fast, Cheap and Convincing Subsurface Scattering Look](https://colinbarrebrisebois.com/2011/03/07/gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look/) (Colin Barre-Brisebois, Marc Bouchard (DICE), 2011). The Frostbite 2 trick used in Battlefield 3: about 13 ALU, a baked local-thickness map made from ambient occlusion with inverted normals, and a pow() of the view against a light vector bent by the normal. The follow-up post explains how to bake the map.
- [Real-Time Realistic Skin Translucency](http://www.iryoku.com/translucency/) (Jorge Jimenez, David Whelan, Veronica Sundstedt, Diego Gutierrez, 2010). Turns a screen-space SSS pipeline into one that also transmits light through thin skin, using the shadow map to estimate thickness and a profile lookup. Includes a short HLSL listing.
- [GPU Gems 3](https://developer.nvidia.com/gpugems/gpugems3/contributors) (Hubert Nguyen (ed.), 2007, Ch. 14 Advanced Techniques for Realistic Real-Time Skin Rendering). d'Eon and Luebke's texture-space sum-of-six-Gaussians skin: the reference for what the screen-space methods approximate, with the profile theory and shadow-map transmittance.
- [GPU Gems: Programming Techniques, Tips, and Tricks for Real-Time Graphics](https://developer.nvidia.com/gpugems/gpugems/contributors) (Randima Fernando (ed.), 2004, Ch. 16 Real-Time Approximations to Subsurface Scattering). Simon Green's wrap lighting and the reasoning for why scattering softens lighting and shifts shadow edges toward red. The cheapest rung of the ladder.
- [Skin and diffusive surfaces (subsurface scattering) in HDRP](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/skin-and-diffusive-surfaces-subsurface-scattering.html) (Unity Technologies, 2025). How the HDRP setup works: the Diffusion Profile asset, Texturing Mode, thin versus thick Transmission Mode, the High Quality option and the frame settings that must be on.
- [Subsurface Profile Shading Model](https://dev.epicgames.com/documentation/en-us/unreal-engine/subsurface-profile-shading-model-in-unreal-engine) (Epic Games, 2025). Unreal's screen-space SSS: Scatter Radius, Falloff Color, Boundary Color Bleed, the Enable Burley option with Mean Free Path and Transmission settings, and the console variables for scale and sample set.
- [Subsurface scattering](https://en.wikipedia.org/wiki/Subsurface_scattering) (Wikipedia). What happens inside the material.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Subsurface scattering for painters.
- [Physically Based Rendering in Filament](https://google.github.io/filament/Filament.md.html) (Romain Guy, Mathias Agopian (Google), 2018). How real-time engines approximate it.
- [SkinDiffusionProfile.asset (Unity HDRP)](https://raw.githubusercontent.com/Unity-Technologies/Graphics/master/Packages/com.unity.render-pipelines.high-definition/Runtime/RenderPipelineResources/SkinDiffusionProfile.asset) (Unity). The ready-made skin profile, with its three scattering distances.
  - Verified fact: The scattering distance is 0.749 for red, 0.322 for green and 0.2 for blue. HDRP's manual says that this is in millimeters at a world scale of 1.
- [Approximating Translucency for a Fast, Cheap and Convincing Subsurface Scattering Look](https://www.slideshare.net/slideshow/colin-barrebrisebois-gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurfacescattering-look-7170855/7170855) (Colin Barré-Brisebois and Marc Bouchard, 2011). Light through thin parts from one baked thickness map, with times measured on three machines.

Shipped games:

- **Battlefield 3**: A thickness map is baked by computing ambient occlusion with the normals inverted and then inverting the result. A short shader term uses it so thin parts let more light through. [Approximating Translucency for a Fast, Cheap and Convincing Subsurface Scattering Look](https://www.slideshare.net/slideshow/colin-barrebrisebois-gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurfacescattering-look-7170855/7170855)
