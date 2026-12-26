# Area lights and light shapes

Also called: area light, Rect Light, rectangle light, Rectangular Area Light, tube light, capsule light, disc light, sphere light, AreaLight3D, Source Radius, Source Length, representative point, LTC, linearly transformed cosines, polygonal lights, soft box, IES profile, IES light, photometric light, light cookie, gobo, light function, emissive mesh light, emissive lighting.

Real lights have size, so highlights and shadows should too. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/area-lights/

## Symptoms

- highlights on glossy surfaces are tiny dots or missing
- metal and plastic look fake under point lights
- a window or tube light should reflect as a rectangle or a line
- a bigger light changes the brightness of the whole room
- emissive mesh glows but lights nothing around it

## Use it when

Use sphere and tube lights for bulbs, lamps, neon and fluorescent tubes: they are cheap enough for dozens in view. Use rectangle lights (LTC) for windows, TVs, softboxes and signs, where the shape of the highlight is part of the look; budget them as hero lights, not hundreds. Use IES profiles for real fixtures, such as a downlight or a street lamp, where the angular pattern matters, and cookies, gobos or light functions for patterns such as window blinds, foliage shadows or a flickering fire. Do not use real-time area lights on mobile or standalone VR: bake them into lightmaps, or fake them with a spot light plus a cookie and a soft source radius. Do not expect real-time area light shadows to be exact: LTC and the representative point give no shadows at all, and engines approximate them as a point light or with a shadow map; use baked light for soft large shadows. For a flat or toon look the shape of a highlight is art-directed anyway, so a point light and a painted highlight are enough.

## Not when

Do not use real-time area lights where a baked light, an emissive mesh in a lightmap bake or a soft point light would look the same: mobile, standalone VR, stylized games and static interiors. Do not reach for LTC when you only need a nicer highlight: a sphere light with the representative point is a few instructions and covers lamps and bulbs. If the problem is soft shadows rather than highlight shape, change the shadow technique (PCSS, ray-traced or baked shadows), not the light shape.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Source size and shape: sets how broad and how soft the highlight is, and most of how real the lamp reads.
- Energy normalization: decides whether a bigger source keeps the same total light in the highlight.
- Surface roughness: rough surfaces hide most of the difference from a point light, polished ones expose it.
- Units: lumens keep total output fixed when the size changes, nits add light as the source grows.
- Shadows: a soft highlight over a hard point-light shadow still reads as a point light.
- Attenuation radius: cuts the cost and, set too small, cuts the light off visibly.

## Shipping bar

What a shipped version does that a first working version leaves out: Unreal Engine 4 keeps its point-light shading for sphere and tube lights: it moves the light vector to the representative point on the source closest to the reflection ray, then renormalizes the specular term by the square of the original over the widened roughness so the highlight does not gain energy.

Signs of the first-try version, to look for in a render or a run:
- A lamp with a visible size still leaves a pinpoint highlight on polished metal
- Polished materials look rough under a large light, the sign of widening roughness instead of moving the light vector
- The highlight gains total brightness as the source radius grows

From [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf).

## Targets and checks

Lock exposure. Put a diffuse patch facing a uniform sphere entirely above the horizon. Keep the center fixed and outside the largest radius. At fixed lumens its direct illuminance should stay constant as the sphere grows. At fixed nits it should scale with surface area. On a glossy surface check that the highlight broadens. Compare the unshadowed rectangle with converged numerical integration including projected area and distance. Slide it below the horizon and check for a smooth fall to zero. Draw the sphere representative point. A ray through the sphere can select an interior point, but a miss must clamp to the surface. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement sphere, tube and rectangular emitters. Hold total radiant flux fixed when changing size and normalize emitted radiance by area and angular distribution. For rectangles integrate the solid angle using linearly transformed cosines and clip to the horizon. Do not multiply the resulting integral by a second inverse-square factor. Compare against numerical quadrature at two distances and report visibility sampling separately.

- **Unity:** HDRP: Light > Shape > Area with Rectangle (Size X and Y), Tube (Length, realtime only) or Disc (Radius, baked only); intensity in lumen, nits or EV100; IES Profile and Cookie on Rectangle; Display Emissive Mesh for Rectangle and Tube makes a mesh that matches the light. HDRP's real-time area lighting builds on LTC (the ltc_code repository credits Unity's linear-light work). URP has Area lights (Rectangle or Disc) as baked-only: Mode is set to Baked automatically and light cookies are not supported for them, so use point or spot lights with cookies for real-time and bake the rest. URP Light Cookie: 2D texture for Directional and Spot, cubemap for Point.
- **Unreal:** Rect Light: Source Width and Height (default 64), Barn Door Angle (default 88, no effect) and Length, Source Texture, Attenuation Radius, always inverse-squared falloff. Point and Spot lights have Source Radius, Soft Source Radius and Source Length for specular shape and soft shadows; there is no separate tube light actor, so use Source Length on a point light. IES: Light Profiles > IES Texture on Point, Spot and Rect lights with Use IES Intensity and IES Intensity Scale; the page prefers IES over a light function because it costs little. Light Function Material (material domain Light Function) works on Directional, Point, Spot and Rect lights with Light Function Scale, Fade Distance and Disabled Brightness; it needs Movable or Stationary lights. Emissive: Use Emissive for Static Lighting for baked light, and under Lumen small emissive meshes are culled from the Lumen Scene, so only screen traces see them; the Lumen Technical Details page points to the Emissive Light Source setting in the Details panel as the fix.
- **Godot:** AreaLight3D arrived in Godot 4.7 and is in 4.8: a rectangle with area_size (meters), area_range, area_attenuation (2.0 is inverse square), area_normalize_energy (true by default, so a larger area is dimmer), an optional area_texture that shows up in reflections, and PCSS soft shadows driven by light_size (0 turns them off). It is the most expensive light: in Forward+ one visible area light adds a cost to every rendered object, and in Compatibility it casts no shadows and cannot be textured. OmniLight3D and SpotLight3D have light_size for soft shadows and light_projector for cookies. Before 4.7, use emissive materials plus VoxelGI, SDFGI or LightmapGI.

## Traps

Raising roughness to fake a bigger highlight on a point light, which couples the material to one lighting setup and breaks in the next scene; give the light a size instead. Skipping the energy normalization in the representative point method, so a bigger sphere or tube is much brighter than a small one with the same lumens. Forgetting to clip a rectangle to the horizon, which makes pixels near the light go dark or flicker; also forgetting that an area light behind the surface or one-sided lights facing away must contribute nothing. Treating an emissive mesh as a light and wondering why nothing around it is lit: without GI, a screen-space effect or a lightmap bake it only changes its own pixels. Applying an IES profile to a large mesh or area light; the profile was measured for a point source and the pattern will be wrong. Expecting real-time area lights to cast exact shadows, and putting dozens of rectangle lights in a Forward+ scene: in Godot, one visible area light adds a cost to every object on screen.

## Variants

From a dot to a shape: how real-time engines handle lights that have size, from cheapest to most accurate.

- **Point and spot (punctual)** (classic): A single position; intensity from the inverse-square law plus cone angles for spots. Cost: very low. Good: cheap, stable, the base of every renderer. Watch out: no source shape in the highlight, hard shadows from a single visibility test.
- **Representative point (sphere and tube)** (2013): Move the light to the point of the shape nearest the reflection ray and divide out the added energy. Cost: low. Good: keeps the BRDF unchanged, bulbs and tubes with real highlight shapes, cheap enough for many lights. Watch out: only simple shapes; highlights are approximate; no shadows.
- **Linearly Transformed Cosines (polygons)** (2016): Fit the BRDF with a transformed cosine from a lookup table, transform the polygon by the inverse and integrate analytically. Cost: medium (about 0.9 ms on a PS4 at 1080p for diffuse plus specular). Good: noise-free, accurate for rectangles and polygons, also handles textured lights. Watch out: needs a separate shadow test, horizon handling and tables fitted to the chosen material response.
- **LTC lines and disks** (2017): Extend the same fit to line segments and disks, with a closed form for the line. Cost: low to medium. Good: proper tube and disk lights without sampling. Watch out: still no shadows.
- **Baked area light or emissive mesh in GI** (offline): Let the lightmapper or GI system treat bright surfaces as light sources and store the result. Cost: bake time, texture memory and sampling. Good: soft shadows and bounce from complex shapes at the resolution of the bake. Watch out: static: cannot move or change brightness at runtime without a dynamic GI system.

## In VR

Rectangle lights cost a lot per pixel and you render twice, so on standalone headsets bake them into lightmaps. On PC VR keep to a few hero area lights, and prefer sphere or tube lights with the representative point. Specular highlights from bright lights alias and shimmer in a headset; wide area lights and roughness above 0.1 calm them down.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Real-Time Polygonal-Light Shading with Linearly Transformed Cosines](https://eheitzresearch.wordpress.com/415-2/) (Eric Heitz, Jonathan Dupuy, Stephen Hill, David Neubelt, 2016). The paper behind real-time rectangle lights: fit a GGX lobe with a transformed cosine, apply the inverse transform to the polygon and integrate a clamped cosine analytically. Slides, supplemental material and a WebGL demo are linked from the page.
- [Real Shading in Unreal Engine 4](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf) (Brian Karis (Epic Games), 2013). The Area Lights section lists the requirements for a good method, shows why widening the specular lobe fails for GGX, and derives the representative point method with its energy normalization for sphere and tube lights. Also the windowed inverse-square falloff.
- [Real-Time Area Lighting: a Journey from Research to Production](https://blog.selfshadow.com/publications/s2016-advances/) (Stephen Hill, Eric Heitz, 2016). What went wrong between the paper and a shipped renderer: numerical stability of the lookup tables, horizon clipping, a cheaper clipped form factor, textured lights and the cost (about 0.9 ms on a PS4 at 1080p).
- [Real-Time Line- and Disk-Light Shading](https://blog.selfshadow.com/publications/s2017-shading-course/) (Eric Heitz, Stephen Hill, 2017). Extends LTC to line (tube) and disk lights; slides and code are linked from the course page.
- [ltc_code: LTC reference implementation and WebGL demos](https://github.com/selfshadow/ltc_code) (Eric Heitz, Jonathan Dupuy, Stephen Hill, David Neubelt). The fitting code and the WebGL quad, line and disk demos. The quad shader shows the whole runtime: a 64x64 lookup by roughness and sqrt(1 - NoV), two textures, horizon clipping and edge integrals.
- [Moving Frostbite to Physically Based Rendering 3.0](https://seblagarde.files.wordpress.com/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf) (Sébastien Lagarde, Charles de Rousiers (EA Frostbite), 2014). Section 4.7 on area light units (lumens versus nits), 4.5 on photometric (IES) lights and 4.8 on emissive surfaces, with the sphere, disk, tube and rectangle conversion formulas.
- [Light component reference (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/reference-light-component.html) (Unity Technologies, 2025). The Rectangle, Tube and Disc shapes (Tube realtime only, Disc baked only), area light units, IES Profile, Cookie and the Display Emissive Mesh option.
- [Rectangular Area Lights in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/rectangular-area-lights-in-unreal-engine) (Epic Games, 2026). Source Width and Height, Barn Door Angle and Length, Source Texture, and the rule that intensity is averaged over the surface, so a larger light needs more of it.
- [Using IES Light Profiles in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-ies-light-profiles-in-unreal-engine) (Epic Games, 2026). How to assign an IES texture, Use IES Intensity versus the light's own Intensity, and which light types accept a profile.
- [3D lights and shadows](https://docs.godotengine.org/en/stable/tutorials/3d/lights_and_shadows.html) (Godot Engine contributors, 2026). The AreaLight3D node added in Godot 4.7: size, energy normalization, textured area lights, renderer limits and a candid list of its approximations.

Shipped games:

- **Killzone Shadow Fall**: Give every light a shape: spheres, discs, rectangles and textured rectangles, each integrated over its area, for diffuse light and for highlights. Guerrilla reported an easier workflow and high-quality results, and said it was time to say goodbye to point lights. [Lighting Killzone: Shadow Fall](https://d3d3g8mu99pzk9.cloudfront.net/MichalDrobot/drobotlightingofkillzoneshadowfall.pdf)
