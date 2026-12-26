# Signed distance fields

Also called: SDF, distance field, SDF fonts, TextMesh Pro SDF, MSDF, multichannel signed distance field, Valve SDF text, distance field text, mesh distance fields, Generate Mesh Distance Fields, distance field shadows.

Store how far each pixel is from the edge, and the edge stays sharp at any size. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/signed-distance-fields/

## Symptoms

- text looks blurry or blocky when the camera gets close
- rounded corners on letters and icons that should be sharp
- outlines that are cut off or uneven
- shimmering text edges on world-space UI as it moves
- neighboring glyphs leak into each other as faint lines

## Use it when

Text, icons and decals that must stay sharp under zoom, rotation or perspective (world-space UI, VR menus, scalable HUDs); cheap outlines and glows; procedural shapes in shaders; ray-marched effects; and soft shadows or AO from baked mesh distance fields. Not ideal for detailed photos or very thin features smaller than a texel of the field.

## Not when

Don't use SDFs for photographic or highly detailed images, for features thinner than one texel of the field, or when fixed-size HUD text at a single resolution works as a plain bitmap font. Don't generate your own when TextMesh Pro, Godot's MSDF font import or UI Toolkit already do it. A single-channel SDF rounds sharp corners, so use MSDF for square icons and angular type. Skip mesh distance fields if you don't need the soft shadows or AO they feed: they cost memory and build time.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Edge width: from screen derivatives, or text is blurry large and jagged small.
- Distance range: limits outlines and glows, and too little of it breaks small text.
- Atlas resolution: thin strokes below one texel disappear.
- Channels: one rounds corners, three keep them.
- Padding: must be at least the range, or glyphs leak into each other.
- Compression and color flag: errors at 0.5 move the edge. Store the field uncompressed and linear.
- Canvas scale: text rendered to a small texture stays blurry whatever the font does.

## Shipping bar

What a shipped version does that a first working version leaves out: Decals, signs and HUD shapes are stored as distance fields generated from far larger source art, such as a 64x64 field from a 4096x4096 drawing, so a small texture keeps crisp edges under magnification with a threshold or a smooth step, and the same channel draws outlines and drop shadows.

Signs of the first-try version, to look for in a render or a run:
- Edges turn blurry or stair-stepped up close
- Outlines are baked into a second texture
- Thin strokes break up at distance
- Sharp corners come out rounded where only one channel is stored

From [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf).

## Targets and checks

Render the same glyph or icon at 8 px, 32 px and 512 px on screen, rotated, and in perspective, and compare each with a vector reference render: edges should stay crisp and, for MSDF, corners sharp. Draw all glyphs with the widest outline and glow you use and check the effect does not clip (the distance range is large enough) and neighbours do not bleed (padding is enough). Check the shader uses fwidth or screen pixel range rather than a fixed smoothstep width. Compare atlas memory against a bitmap alternative, and confirm the atlas is not block-compressed in a way that adds error at the 0.5 edge. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Render UI text and icons with multi-channel SDF atlases: generate MSDF glyphs offline (e.g. msdfgen, 32-48 px per em, distance range 4-8 px), pack an atlas with padding equal to the range, and in the shader compute sd = median(r, g, b) - 0.5, screenPxRange = max(range * (screen pixels per atlas texel), 1), alpha = clamp(sd * screenPxRange + 0.5, 0, 1). Support outline (second threshold), soft shadow (offset sample) and glow as material parameters. Fall back to single-channel SDF for effects that need true distance far from the edge.

- **Unity:** TextMesh Pro (and UI Toolkit text) use SDF font atlases; set atlas size and padding on the font asset and tune outline and softness in the material. For custom shapes write an SDF in Shader Graph or HLSL.
- **Unreal:** UMG text (5.5 and later): turn on Project Settings > User Interface > UMG Fonts > Enable Distance Field Font Rasterization, then Enable Distance Field Rendering on the font face. For shadows and AO, enable Generate Mesh Distance Fields; the DistanceToNearestSurface node reads them in a material.
- **Godot:** Fonts can be imported with Multichannel Signed Distance Field enabled for crisp scalable text. SDFGI builds a scene distance field for GI, and custom SDF shapes are easy in a canvas or spatial shader.

## Traps

Generating the field with too small a distance range, so outlines and shadows clip or the edge aliases when minified. Too little atlas padding, so neighboring glyphs bleed into each other. Using a fixed smoothstep width instead of fwidth, giving jagged text when small and blurry text when large. Expecting a single-channel SDF to keep sharp corners. Compressing SDF textures with block formats that add error right at the 0.5 edge.

## In VR

VR text is viewed at changing distances and angles, with the headset's lenses magnifying it, so bitmap fonts blur or shimmer quickly. SDF or MSDF text keeps edges sharp with one small atlas, which also saves memory on standalone headsets like Quest. Use fwidth-based edges to limit shimmer, and keep text in world space large enough to read on every headset, including PC VR and PSVR2.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf) (Chris Green, 2007). Store a distance field in a low-res texture's alpha and alpha-test it at 0.5: sharp text and decals from a 64x64 or 128x128 texture, plus soft edges, outlines, glows and drop shadows from the same data.
- [Sphere tracing: a geometric method for the antialiased ray tracing of implicit surfaces](https://doi.org/10.1007/s003710050084) (John C. Hart, 1996). Ray marching by distance: step along a ray by the distance-field value, which can never overshoot a surface. The basis of SDF ray marching in shaders.
- [Adaptively sampled distance fields](https://doi.org/10.1145/344779.344899) (Sarah F. Frisken, Ronald N. Perry, Alyn P. Rockwood, Thouis R. Jones, 2000). Distance fields sampled more densely only where detail needs it, so sharp features do not cost a uniformly fine grid.
- [Shape Decomposition for Multi-channel Distance Fields](https://github.com/Chlumsky/msdfgen/files/3050967/thesis.pdf) (Viktor Chlumský, 2015). The multi-channel SDF method behind msdfgen: three distance channels and a median keep sharp corners that single-channel SDFs round off.
- [Distance functions](https://iquilezles.org/articles/distfunctions/) (Inigo Quilez, 2011). The standard reference list of SDFs for 3D primitives plus union, subtraction, smooth blending and repetition operators used for ray-marched scenes.
- [About SDF fonts](https://docs.unity3d.com/Packages/com.unity.ugui@2.0/manual/TextMeshPro/FontAssetsSDF.html) (Unity Technologies, 2024). How TextMesh Pro font assets store contour distance as grayscale gradients so text stays crisp when scaled and supports outlines and shadows.
- [Mesh Distance Fields in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/mesh-distance-fields-in-unreal-engine) (Epic Games, 2025). Baked per-mesh distance fields used for dynamic soft shadows and ambient occlusion by tracing against distance instead of triangles.
- [Using Signed Distance Field Text Rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-signed-distance-field-text-rendering-in-unreal-engine) (Epic Games). Where the setting is, what it costs and when plain font rendering is the better choice.

Shipped games:

- **Team Fortress 2**: Valve stored a signed distance field in one 8-bit channel and alpha-tested it at 0.5, which gives sharp text and decals from small textures: 128×128 for a sign in Team Fortress 2. That simple form runs on any GPU with alpha testing. Soft edges, outlines and glows need a few more pixel shader instructions. [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf)
