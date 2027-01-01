# Dissolve and burn

Also called: dissolve shader, disintegration effect, burn shader, alpha clip, cutout, alpha erosion, noise threshold, death effect, teleport effect.

A noise texture tells every pixel when to go. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dissolve-and-burn/

## Symptoms

- a dissolved enemy still casts a full shadow
- invisible parts still hide things behind them
- the dissolve looks like TV static
- seams show in the dissolve noise
- the glowing edge is visible before the effect starts
- bits are left over at the end
- fading corpses sort wrongly and look inside out
- the edges crawl and shimmer
- frame rate drops when many enemies dissolve

## Use it when

Deaths, spawns and teleports, burning paper, a barrier that magic eats away. CryEngine 2 used a dissolve to soften the switch between detail levels of a model. Skip it for things that should feel solid to the end, such as a falling rock, and for objects so small on screen that nobody can see the holes. A puff of particles does that job better. In a busy fight, let the glow die quickly so a fallen enemy does not pull the eye from the ones still standing.

## Not when

Do not use alpha blending for a disappearance that a cutout can do. Do not leave discard in a material that never dissolves. Do not dissolve things too small on screen to show holes; spawn a puff and hide the mesh.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- noise scale and contrast: chunky pieces or fine grit
- direction term: whether the burn has a source
- speed curve: slow start and fast finish or the reverse
- edge width and brightness: how hot it reads
- char band: whether material seems to burn or just vanish
- particles at the cut: whether pieces go somewhere
- shadow and depth passes: whether it stays believable
- anti-aliasing: shimmer on the edge
- sound: what kind of thing is happening

## Targets and checks

Set the amount to 0, 0.5 and 1 and check: no edge at 0, nothing left at 1. At 0.5 compare the shadow with the body, and put an object behind a hole to see that it shows. Orbit for seams. Dissolve the worst realistic number at once and record draw calls and GPU time. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Drive the dissolve with one per-object value from 0 to 1. Per pixel compute order = mix(noise, direction term, weight), discard where order is at or below the remapped threshold, and tint a band 0.03 to 0.1 wide above it: emissive above 1 next to the cut, dark char behind it. Remap so that 0 shows no edge and 1 removes every pixel. Keep the material opaque with alpha clipping and apply the identical test in shadow, depth prepass, depth-normal and motion vector passes. Sample noise in rest-pose space so it does not swim on a skinned mesh, or with UVs whose seams you have checked. Spawn particles along the cut. Start from 1.5 s. Set the value per object in the way your engine batches, and swap back to the plain material when idle.

- **Unity:** URP Lit or a Shader Graph with Alpha Clipping on: feed the noise test into Alpha and Alpha Clip Threshold, the band into Emission, keep Surface Type Opaque and Cast Shadows on. A hand-written shader needs clip() in every pass. In URP and HDRP a material instance per object still suits the SRP Batcher; a MaterialPropertyBlock does not.
- **Unreal:** Material Blend Mode Masked: the noise test goes to Opacity Mask (cut set by Opacity Mask Clip Value), the band to Emissive Color. Drive the amount with Custom Primitive Data rather than a dynamic material instance per object.
- **Godot:** Spatial shader with ALPHA and ALPHA_SCISSOR_THRESHOLD (or discard) and EMISSION for the band. Declare amount as an instance uniform and set it with set_instance_shader_parameter().

## Traps

The shadow stays whole while the body vanishes. A glow that shows before the effect starts, or specks left when it ends, because the threshold range ignores the edge width. Seams or static from noise mapped badly or too fine. An even speckle with no direction. Edges that shimmer with no anti-aliasing. Turning a cutout into an alpha-blended material, which brings back the sorting problem.

## In VR

Cutout edges shimmer badly in a headset. With forward rendering and MSAA turn on alpha to coverage, and keep the noise coarse so holes are not sub-pixel.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Disintegrating Meshes with Particles in 'God of War'](https://www.youtube.com/watch?v=ajNSrTprWsg) (Rupert Renard (Santa Monica Studio), 2019, Minutes 3 to 8). The cutout test with a noise texture, and particles born from the pixels about to disappear.
- [Dissolve Shader Breakdown](https://www.cyanilux.com/tutorials/dissolve-shader-breakdown/) (Cyanilux, tutorial). The step-by-step graph, with a glowing edge and a height-based direction.
- [Storing Custom Data in Unreal Engine Materials Per Primitive](https://dev.epicgames.com/documentation/en-us/unreal-engine/storing-custom-data-in-unreal-engine-materials-per-primitive) (Epic Games). How to keep the dissolve value on the object, so that many props share one material.
  - Verified fact: Epic's example scene has 94 mesh draw calls without dynamic instancing and 46 with it. Dynamic material instances give a result like the one without, because they are not instanced the way custom primitive data is.
- [Shader Sauce: How to Use Shaders to Create Stylized VFX](https://www.youtube.com/watch?v=pqdVG_qcKok) (Veer Sharma (ProbablyMonsters), 2021, Minutes 11 to 15). Why eating a texture away from its dark parts looks richer than fading it.
- [Restoring the Forest: Capturing the Themes of 'Kena' Through VFX](https://www.youtube.com/watch?v=bpFdfrg8SvY) (Nolan Carnahan (Ember Lab), 2022, Minutes 13 to 15). A shipped world clearing with noise dissolves, and the draw call problem that came with it.
- [To Early-Z, or Not To Early-Z](https://therealmjp.github.io/posts/to-earlyz-or-not-to-earlyz/) (Matt Pettineo, 2021, Discard/Alpha Test). What throwing pixels away does to early depth testing.
- [Finding Next Gen: CryEngine 2](https://advances.realtimerendering.com/s2007/Mittring-Finding_NextGen_CryEngine2(Siggraph07%20Course%20Notes).pdf) (Martin Mittring (Crytek), 2007, Section 8.6.2, Dissolve). An engine dissolving between levels of detail in the early depth pass.
- [Spatial shaders](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/spatial_shader.html) (Godot Engine contributors). Alpha scissor, discard and which outputs push a material into the transparent pipeline.
