# Height-based material blending

Also called: height blend, height lerp, heightmap-based blending, texture splatting, splat map, terrain layer blending, LB Height Blend, Landscape Layer Blend, Enable Height-based Blend, HeightMask, vertex color blending, material blending, depth blending, Terrain Lit, index map terrain.

Let the stones poke through the sand instead of cross-fading. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/height-blending/

## Symptoms

- terrain texture transitions look like a blurry cross-fade
- sand fades over the rocks instead of settling between them
- grass to dirt blend looks smeared and fake
- a vertex color blend between two materials looks like a low-opacity overlay
- the border between two terrain layers is a straight soft line that ignores the stone shapes

## Use it when

Use it wherever two materials meet and one should sit on or between the other: sand and cobbles, soil and gravel, moss on rock, snow in gaps, grass over dirt, and painted vertex-color blends on kit meshes. It needs a usable height map per material, which most PBR scans and Substance materials already have. Do not use it for flat painted or stylized layers with no relief, for far terrain where the border is a few pixels wide (a plain lerp or the cheap base map is enough), or when a material has no real height data. A grayscale copy of the albedo as height gives noisy, ugly borders. In those cases keep a normal lerp and break the border up with noise instead.

## Not when

Skip it for flat or stylized materials with no relief, for far terrain where the border is a few pixels wide, and for materials that have no real height map (a gray copy of the albedo makes noisy borders). Do not choose a plain lerp to save time: the Unity sample could not measure a cost difference between simple and height blending, so cost is not the reason. The real reasons to skip are missing height data and too many layers, because every extra layer adds texture samples.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Height contrast in the source textures: a flat or missing height map gives a plain cross-fade however the shader is written.
- Resolution of the painted weights: a coarse splat map makes every border wide and soft, and no blend formula hides it.
- Height strength: how far relief can push the border away from the painted line.
- Blend window: how hard the edge is. Very small values shimmer at distance.
- Which channels use the weights: if normals or roughness still cross-fade, the edge looks blurred.

## Shipping bar

What a shipped version does that a first working version leaves out: Near the camera the layers blend by their height maps and painted weight with an adjustable sharpness, so one material fills the low spots of the other, and with distance the blend eases into a plain linear one because the small mips of the height maps make height blending blocky.

Signs of the first-try version, to look for in a render or a run:
- Transitions look like a soft cross-fade up close
- The same blend turns blocky or speckled in the distance
- Raising the sharpness leaves hard aliased edges

From [Delta Force: Performant High-Quality Terrain and Biome Technology for PC and Mobile](https://media.gdcvault.com/gdc2025/Slides/Jiao_Hang_Delta+Force+Performant.pdf).

## Targets and checks

Render the debug view that shows the winning layer as a flat color next to the normal output, and check at a sand-to-rock border that the border follows the stone shapes and not a straight soft line. Check that a pixel painted at weight 1 for one layer shows only that layer (the other three w_i must be exactly 0). Try a high unpainted layer beside three painted layers, empty paint and zero width. Require finite nonnegative weights summing to one and the specified fallback. Measure packed and separate height inputs against plain blending on the target GPU. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add height blending to the terrain or layered-material shader. Per layer you have albedo, normal, roughness and a height in the albedo alpha (0 to 1, centered near 0.5). Weights come from a splat map (RGBA = 4 layers) and sum to 1. If paint is absent use layer zero. For nonpositive window use normalized paint. Otherwise exclude zero paint weights, score remaining layers by height × heightStrength + paint and take max(score − highestScore + window, 0). Normalize by the sum, falling back to normalized paint if the sum vanishes. Keep excluded weights at zero. Start with heightStrength 0.5 and window 0.2, and expose both. Blend albedo, normal and roughness with the same w_i, then renormalize the normal. Add two debug views: the winning layer as a flat color, and the four weights in separate channels.

- **Unity:** Built-in Terrain with the Terrain Lit shader (URP and HDRP): give each Terrain Layer a Mask Map (R metallic, G occlusion, B height, A smoothness) and turn on Enable Height-based Blend on the Terrain Lit material; with it off, the per-layer Opacity as Density option appears instead. Use Channel Remapping on the mask map to stretch the height range. For custom control the Shader Graph Terrain Shaders sample (Shader Graph 17.3, Unity 6.3) has Blend Layers Alpha plus a HeightMask node and array-texture shaders that need only 6 samples for 4 layers. Painted layers: up to 8 in HDRP; URP adds a pass for each set of 4 and ignores height blending above four Terrain Layers.
- **Unreal:** Landscape material: add one Landscape Layer Blend node and set each layer's Blend Type to LB Weight Blend, LB Alpha Blend or LB Height Blend; the Height input shows up on LB Height Blend layers, so wire it to the height channel of that layer's texture. If every layer is LB Height Blend, areas with no weight can render black and normals can become (0,0,0); make one layer LB Alpha Blend (Epic's example is a Soil layer) or paint a non-zero base. To blend placed meshes and road splines into the landscape, write them into a Runtime Virtual Texture with the Runtime Virtual Texture Output node instead of overlaying geometry.
- **Godot:** StandardMaterial3D has no height blending. The Terrain3D plugin (C++ GDExtension for Godot 4) does it: put height in the albedo alpha and roughness in the normal alpha of each texture set (up to 32 sets); without a height texture there is no height blending. It stores a base ID, an overlay ID and a blend value per vertex rather than a splat map, and the shader parameter blend_sharpness (0 to 1, default 0.5) sets how hard the transition is. Terrain3DMaterial.displacement_sharpness only affects displaced geometry. For your own material, use a spatial shader with a Texture2DArray (sampler2DArray), vertex color or a splat texture as weights, and the formula above.

## Traps

Letting a zero-weight layer win: with height strength 1, an unpainted peak can tie a fully painted hollow. Exclude unpainted layers before finding the maximum and keep their final weights at zero. Packing the height into the alpha of BC1 (DXT1), which has at most one bit of alpha; use BC7, BC3 or ASTC. Giving every material a different average height so one layer always wins; remap each height map so it spans 0 to 1 around a mid gray. Forgetting to renormalize, which leaves dark seams. Blending the heights before mipmapping and then raising the contrast to fix the distance, which shimmers; mip-averaged heights flatten but the window still sharpens paint differences. Fade to painted weights explicitly at distance. Using more layers than the area needs: every layer is more samples.

## Variants

Ways to blend terrain and kit layers, cheapest and oldest first. All use per-layer weights from a splat map, vertex colors or an index map.

- **Linear splat blend** (2000): Multiply each layer by its painted weight and add. Splatting paints high-resolution tiling layers with automatic alpha transitions. Cost: One multiply-add per layer.. Good: Trivial, order independent, supported everywhere.. Watch out: Every border is a smooth cross-fade; stones look evenly dusted..
- **Height blend with a window** (2013): Add each layer's height to its weight, keep layers within a small window of the top one, renormalize. Cost: A few extra math ops per layer; no extra texture sample if the height is in the albedo alpha. Unity could not measure a difference from a lerp.. Good: Natural borders where relief decides the edge; same painted data.. Watch out: Needs good height maps; a window that is too small gives noisy borders; unpainted layers leak in unless you exclude them..
- **Index map with height blending** (2020s): Store two texture IDs and a blend value per grid point, interpolate the four neighbors in the shader, and apply height blending to the result. Cost: 5 to 20 lookups per pixel depending on distance; far fewer bytes than a splat map (32 layers in 36 MB on a 4k terrain, against 512 MB for splat maps).. Good: Dozens of layers cheaply, and a smaller memory footprint.. Watch out: Only two textures per vertex (more come from interpolating four neighbors); harder to paint with Photoshop-style tools; custom shader..

## In VR

Height blending is a per-pixel effect and holds up in stereo; the cost is the extra samples in both eyes. In VR the player looks at the ground up close, so keep the blend on near layers and drop parallax and extra layers first when the budget is tight.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Advanced Terrain Texture Splatting](https://www.gamedeveloper.com/programming/advanced-terrain-texture-splatting) (Andrey Mishkinis, 2013). The four-line height blend this lesson is built on, shown step by step from a plain weighted sum to the version with a depth window (0.2). Short enough to read in five minutes.
- [Terrain Texture Compositing by Blending in the Frame-Buffer ("Splatting" Textures)](https://www.cbloom.com/3d/techdocs/splatting.txt) (Charles Bloom, 2000). The original description of splatting: high-resolution tiling layers painted per terrain tile with automatic transitions, and why that beats one giant texture. Gives you the vocabulary for splat maps.
- [Terrain Shaders sample: Performance Comparison](https://docs.unity3d.com/Packages/com.unity.shadergraph@17.3/manual/Shader-Graph-Sample-Terrain-Performance.html) (Unity Technologies, 2026). Measured costs of 4-layer terrain shaders. Its finding is the reason to use height blending: simple and height blending differ too little to measure, while the look differs a lot.
- [Terrain Shaders sample: Layers](https://docs.unity3d.com/Packages/com.unity.shadergraph@17.3/manual/Shader-Graph-Sample-Terrain-Layers.html) (Unity Technologies, 2026). Per-layer texture sample counts and the layer limits (HDRP up to 8 painted layers; URP can use more but each set of 4 costs another pass).
- [Terrain Layers](https://docs.unity3d.com/6000.0/Documentation/Manual/class-TerrainLayer.html) (Unity Technologies, 2026). The Mask Map channel layout (R metallic, G occlusion, B height, A smoothness), channel remapping, and the Enable Height-based Blend option on the Terrain Lit material.
- [Landscape Materials](https://dev.epicgames.com/documentation/en-us/unreal-engine/landscape-materials-in-unreal-engine) (Epic Games, 2026). The Landscape Layer Blend node with its Weight, Alpha and Height blend types, and the black-spot trap when every layer uses Height Blend.
- [Shader Design (Terrain3D)](https://terrain3d.readthedocs.io/en/latest/docs/shader_design.html) (Cory Petkovsek, Roope Palmroos and contributors, 2026). A Godot terrain shader explained line by line: splat maps versus an index map of two texture IDs and a blend value per vertex, with measured lookups and VRAM, and where height blending is applied.
- [Runtime Virtual Texturing](https://dev.epicgames.com/documentation/en-us/unreal-engine/runtime-virtual-texturing-in-unreal-engine) (Epic Games, 2026). How Unreal caches the shaded landscape in a virtual texture so road splines and decal-like materials can write into it, the usual answer to blending props into terrain.
- [Delta Force: Performant High-Quality Terrain and Biome Technology for PC and Mobile](https://media.gdcvault.com/gdc2025/Slides/Jiao_Hang_Delta+Force+Performant.pdf) (Lichuan Wang, Hang Jiao (TiMi Studio Group, Tencent Games), 2025, Slides 66 and 82). Gives a height-blend formula with painted weight and sharpness, then shows it turning blocky in the distance, where high mips lose height precision, and the fade to a linear blend that fixes it.
- [The Challenges of Rendering an Open World in Far Cry 5](https://www.advances.realtimerendering.com/s2018/The%20Challenges%20of%20Rendering%20an%20Open%20World%20in%20Far%20Cry%205%20(With%20Notes).pdf) (Stephen McAuley (Ubisoft Montreal), 2018). Two masks in one equation: where the paint wears, and which parts of the wood go first.

Shipped games:

- **Far Cry 5**: Ubisoft combines the two masks in one equation where 0 gives the first material, 1 gives the second, and in between the detail mask decides which parts change first. On painted wood, paint flakes off in the cracks between planks first. [The Challenges of Rendering an Open World in Far Cry 5: Blending Materials](https://advances.realtimerendering.com/s2018/The%20Challenges%20of%20Rendering%20an%20Open%20World%20in%20Far%20Cry%205%20(With%20Notes).pdf)
