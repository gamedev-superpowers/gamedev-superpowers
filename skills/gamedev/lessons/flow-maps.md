# Flow maps

Also called: flowmap, flow map, advected textures, texture distortion, UV distortion, river shader, lava shader, current map, Water Body River velocity.

Slide a texture along a painted vector field, with two phase-shifted copies hiding the reset. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/flow-maps/

## Symptoms

- river water scrolls in one direction and ignores rocks and bends
- scrolling texture looks like a sliding sheet, not flowing water
- flowing texture visibly resets or pulses every few seconds
- texture gets stretched and smeared when i distort it with a flow map
- lava or mud needs to flow around obstacles

## Use it when

Use it where the direction of motion matters and varies: rivers around rocks, streams, the pools under waterfalls, lava, mud, oil, drifting cloud layers (HDRP's Cloud Layer takes a flowmap), energy fields. Valve also used it as a gameplay hint, because players follow the current. Do not use it for open sea, where the surface needs real wave geometry (see ocean waves), or for a uniform current, where plain scrolling is enough. A flow map is baked, so it does not react to a boat or a player: for wakes use a dynamic simulation or a render-to-texture of disturbance. If objects float on the water, sample the same data in gameplay code, as Unity's current maps and Unreal's river velocity do, or the surface and the boat disagree.

## Not when

Do not use a flow map for open sea (use real wave geometry), for a uniform current (scroll the UV), for water the player disturbs (a baked map cannot react: use a render-to-texture ripple or a wake simulation on top), or when the surface is seen from so far away that scrolling normals look identical. A single scrolled normal map is the smaller thing to try first; reach for flow when the direction changes across the surface and the player notices it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- flow direction field: whether water goes around obstacles and follows the banks
- distortion strength: how far the texture stretches before it resets
- cycle speed: how fast the reset comes around
- two-layer phase offset and per-layer UV offset: hiding the reset and the repeat
- phase noise: breaking up a pulse that hits the whole surface at once
- normal strength by speed: calm water against fast water
- flow map and normal map resolution and tiling: detail against repetition

## Shipping bar

What a shipped version does that a first working version leaves out: A hand-authored or baked low-resolution flow map drives two layers half a cycle apart, each with its own UV offset so the repeat does not show, with noise on the phase to remove pulsing and normal strength scaled by flow speed, so slow water lies flat and fast water is rough.

Signs of the first-try version, to look for in a render or a run:
- The whole surface brightens or sharpens on a beat
- The texture smears into streaks before it resets
- The same ripple shape returns every cycle
- Water at the bank moves as fast and as rough as in midstream

Measured cost: In Left 4 Dead 2 and Portal 2, compared with two scrolling normal maps: 2 more texture fetches and 21 more arithmetic instructions.

From [Water Flow in Portal 2](https://cdn.cloudflare.steamstatic.com/apps/valve/2010/siggraph2010_vlachos_waterflow.pdf).

## Targets and checks

Set the flow strength to 0 and the surface must show a static, non-popping texture. Log wA + wB for 1,000 random times and check they stay within 0.001 of 1. Capture frames just before and after a reset, with noise off: the mean absolute difference should be under 2 percent of the full range. With the noise off, all pixels reset together, so a plot of the image's contrast over time should show a beat at 2 / cycle (it dips each time both layers weigh one half); with noise on, that beat should flatten. Draw the flow vectors as arrows over the surface and check they follow the banks and go around obstacles. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write a flow shader. Flow map: R and G hold the direction (decode × 2 - 1), A holds low-frequency noise; import it linear (not sRGB) and uncompressed. t = time × speed + noise. For phase p in {0, 0.5}: progress = frac(t + p), cycle = floor(t + p), uv_p = uv × tiling - flow × strength × progress + p + jump × cycle, weight_p = 1 - |1 - 2 × progress|. Blend the two samples by weight (the weights sum to 1). For normal maps, unpack, blend, renormalize, and scale the bump by flow speed. For debris or color, shift progress by -0.5. Keep the largest distortion near a third of a tile. Debug views: flow arrows, weights A and B, noise, strength 0.

- **Unity:** HDRP: the Water System has current maps for rivers and seas (Simulation > Current Map; R and G are the direction, B the influence, linear import, neutral value (1, 0.5, 1)); they differ from flow maps in that the current cannot stop and has constant speed. The Cloud Layer override has a Flowmap distortion mode for 2D clouds. For everything else (lava, mud, custom water) build the shader in Shader Graph with a Sample Texture 2D, Fraction, Absolute and Lerp, or write HLSL; import the flow map with sRGB off.
- **Unreal:** Water Body River actors have no waves: the velocity on each spline point is written to a flow map that drives the surface, and Visualize Water Velocity shows it. For lava, mud or custom materials use the engine's FlowMaps material function (Engine/Functions/Engine_MaterialFunctions02), with the map imported as linear data (sRGB off) and remapped to -1..1 first. It has no noise or jump, so add those yourself if the surface pulses. Use a Panner only for the uniform-current case.
- **Godot:** No flow-map node. Write a spatial shader: uniform sampler2D flow_map (without source_color, so it stays linear), the ripple texture with hint_normal and repeat_enable, TIME for the clock, and the two-phase blend from this lesson. Set the flow map's import to no compression or VRAM compressed with care, since block artifacts show in the distortion.

## Traps

Importing the flow map as sRGB or with strong block compression: the direction is data, so it must be linear, and DXT1 blockiness turns into visible blocks in the distortion; use an uncompressed or high-quality format. Forgetting to decode × 2 - 1, so every direction points up and right and the water slides one way. A visible reset: the two weights do not sum to 1, the phase offset is not exactly half a cycle, or you blended unpacked normals without renormalizing. Log wA + wB over random times and check it stays at 1. Strength too high, so the texture smears into streaks. Keep the largest distortion near a third of a tile; if you need faster flow, raise the speed or lower the tiling instead. No noise and no jump: all pixels reset on the same frame, which shows as a pulse, and the same pattern repeats at every point. Put noise in the map's alpha and a small jump per cycle. A flow map that is too coarse or has a seam where two tiles meet, so the direction steps at texel edges; paint or generate it at 4 texels per meter or more, and let the speed fall to zero at banks.

## Variants

Ways to make a surface look as if it moves, simplest first.

- **Scrolling UVs** (classic): Add time to the UV, in one direction for the whole surface. Cost: Free.. Good: Fine for a uniform current or a conveyor.. Watch out: Moves like a rigid sheet; ignores rocks and bends; the tile repeats..
- **Single-layer flow map** (1995): Offset the UV by the flow vector times a repeating progress value. Cost: One fetch for the map and one for the texture.. Good: Direction varies across the surface.. Watch out: A visible snap at every reset; the texture smears as the distortion grows..
- **Two-phase flow map** (2010): Blend two layers half a cycle apart with a triangle-wave weight; add noise to the time and offsets per cycle. Cost: Two extra fetches and about 21 instructions compared with scrolling two normal maps.. Good: No visible reset; water flows around obstacles; shipped at 360 and low-end PC cost.. Watch out: Pulsing and repetition unless the noise and the jump are added; distortion limited to about a third of a tile..
- **Flow with jump, offset and derivative maps** (2018): Add a UV jump per cycle, flow strength and flow offset controls, and bumps from height-derivative maps. Cost: The same two phases; derivative maps replace normal maps.. Good: Longer apparent loop time, tunable look, good bump filtering.. Watch out: More parameters to tune; Unity tutorial code, not an engine feature..
- **Engine current maps and spline velocity** (2022): The engine owns the vector field and uses it for the surface, floating objects and effects. Cost: Part of the engine's water simulation cost.. Good: The same data moves the water and the boats.. Watch out: Engine-specific; HDRP's current cannot stop and has constant speed..

## In VR

Flow-map distortion works in the pixel shader and is the same for both eyes, so it is stereo-safe and cheap. Watch parallax: flat flowing normals on a flat surface read as a painted texture up close, so add height or small waves where the player can lean over the water.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Water Flow in Portal 2](https://cdn.cloudflare.steamstatic.com/apps/valve/2010/siggraph2010_vlachos_waterflow.pdf) (Alex Vlachos (Valve), 2010). The original two-layer flow shader: distort only the first third of UV space, blend two half-phase layers, fix pulsing with noise and repetition with offsets, scale the normal by flow speed, and flow color maps with a different range. Costs, authoring in Houdini and the 17 percent playtest result are in the slides.
- [Texture Distortion (Flow, part 2)](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/) (Jasper Flick (Catlike Coding), 2018). A complete Unity implementation step by step: the flow map in RG, the sawtooth and triangle weight, two phases, noise in the alpha channel, UV jump, tiling, flow strength and flow offset, then derivative maps for bumps.
- [Water Technology of Uncharted](https://gdcvault.com/play/1015517/Water-Technology-of) (Carlos Gonzalez-Ochoa (Naughty Dog), 2012). How a console series used flow maps in production: the water shader (normal mapping, refraction, reflection, flow), flow-based displacement of the surface, the mesh LOD system, and the ocean built for Uncharted 3. The GDC Vault page has the abstract; third-party copies of the slides are on SlideShare.
- [Create a current in the water system (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/water-create-a-current-in-the-water-system.html) (Unity Technologies, 2025). Unity's version: a current map with direction in R and G and influence in B, neutral value (1, 0.5, 1), linear import, and the rule that a current can't stop and keeps a constant speed, unlike a general flow map.
- [Cloud Layer Volume Override reference (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/cloud-layer-volume-override-reference.html) (Unity Technologies, 2025). Distortion modes None, Horizontal and Flowmap: a texture that moves a 2D cloud layer, the same technique applied to the sky.
- [Water Body Actors in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/water-body-actors-in-unreal-engine) (Epic Games, 2025). Rivers have no waves; velocity values on the spline are written to a flow map that drives the surface, and you can query depth and flow from gameplay. Visualize Water Velocity shows the arrows.
- [Godot shading language](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/shading_language.html) (Godot Engine contributors, 2025). Uniform hints you need for a flow shader: a sampler2D without source_color stays linear data, hint_normal for the ripple texture, repeat_enable and filter modes, and TIME.

Shipped games:

- **Left 4 Dead 2 and Portal 2**: Water that flowed toward the correct path helped players find their way: in Left 4 Dead 2 playtests they took 17% fewer wrong turns. It cost 2 extra texture reads and 21 shader instructions over scrolling two normal maps. [Water Flow in Portal 2](https://cdn.cloudflare.steamstatic.com/apps/valve/2010/siggraph2010_vlachos_waterflow.pdf)
- **God of War (2018)**: A small 3D grid of wind vectors follows the camera, weapons and effects push into it, and each plant sways toward that wind on a damped spring. A plain ambient wind supplies the large, far-reaching flow. [Interactive Wind and Vegetation in 'God of War'](https://www.youtube.com/watch?v=MKX45_riWQA)
