# Gamma and linear color

Also called: sRGB, linear color space, gamma correction, linear workflow, gamma 2.2, color space, washed out lighting, dark midtones, sRGB texture, gamma space, blending too dark.

Do the light math on light, not on pixel values. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gamma-linear/

## Symptoms

- colors look washed out or too dark
- lighting looks harsh with dark midtones and blown highlights
- overlapping lights make a bright ring
- normal maps look wrong (imported as sRGB)
- colors look different from the mockup

## Use it when

Always for 3D rendering. Gamma-space workflows only survive on very old hardware or in purely 2D games that never light anything.

## Not when

Do not switch a 2D-only or unlit project to a linear workflow just because 3D projects do it: a game that never lights anything and only draws sprites can stay in gamma space. Some old targets cannot do linear (very old mobile OpenGL ES or WebGL 1); there, stay in gamma and compensate. Do not change the color space mid-project without retuning, because every color changes. If the image looks too dark or too bright, check texture sRGB flags and double conversions before touching lights.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Project color space: whether light adds up correctly at all.
- Texture flags: a data map marked as color reads far too low, a color map marked as data looks washed out.
- Double conversion: a manual power curve on top of the hardware one.
- Tone mapping and exposure: change contrast and brightness after the light is right.
- Render target format: an 8-bit linear target bands in the dark.
- Interface blending: transparent panels look lighter in linear than in the mockup.
- Display and capture settings: HDR output or an editor preview can differ from the build.

## Targets and checks

Blend test: draw a 50% white over black with a linear pipeline and assert the output pixel is about 188 in sRGB (128 would mean gamma-space blending). Round trip test: turn tone mapping, exposure and post effects off, draw a mid-gray unlit texture and assert the output pixel equals the source within 1; a different value means a double conversion. Script a list of all textures and assert that those named normal, ORM, mask, roughness or metallic have sRGB off and all color textures have it on. Compare two overlapping lights in a screenshot: the overlap should be brighter but not blown out. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use the engine's linear color space; mark albedo, emissive and UI color textures as sRGB and every data texture (normal, roughness, metallic, AO, masks, flow) as linear; light, blend and filter in linear; output through tonemapping and the sRGB transfer once at the end; and pick colors in the color picker's sRGB but feed them to shaders as linear.

- **Unity:** Player Settings → Color Space = Linear; texture import 'sRGB (Color Texture)' on for color, off for data.
- **Unreal:** Linear by default; texture sRGB checkbox (off for masks, normal maps use the Normalmap compression).
- **Godot:** 3D light is linear by default, while 2D blends stored values unless the HDR 2D viewport setting is on. In a custom shader mark every color texture and color uniform with the hint `source_color`; leave it off for normal, roughness and mask textures.

## Traps

Normal maps or masks imported as sRGB. Converting twice (texture flagged sRGB and a manual pow(2.2) in the shader). Blending UI in linear and then tweaking colors by eye to compensate. Comparing colors between a gamma-space mockup and a linear engine.

## In VR

Same rules; on Quest make sure the eye buffers use an sRGB format so the compositor does not apply the curve twice.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Linear-Space Lighting (i.e. Gamma)](http://filmicworlds.com/blog/linear-space-lighting-i-e-gamma/) (John Hable, 2010). The clearest explanation of why lighting must happen in linear space, with side-by-side images.
- [The Importance of Being Linear](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-24-importance-being-linear) (Larry Gritz, Eugene d'Eon, 2007). Where gamma errors creep into a renderer (textures, lighting, mipmaps, blending) and how to fix each.
- [Linear or gamma workflow](https://docs.unity3d.com/Manual/LinearLighting.html) (Unity, 2024). Color space setting, sRGB texture flags and what changes when switching.
- [HDR in Valve's Source Engine (slides)](https://cdn.fastly.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_HDRInValvesSourceEngine_Slides.pdf) (Gary McTaggart, 2006). How HDR shipped in Lost Coast on 2004-era GPUs: tone mapping, auto-exposure from a luminance histogram, and the compromises taken.
- [Foundations of Game Engine Development, Volume 2: Rendering](https://foundationsofgameenginedev.com/) (Eric Lengyel, 2019, §5.2 Color Science; §5.3 Gamma Correction). What sRGB encoding is and where to convert so lighting math stays linear.
