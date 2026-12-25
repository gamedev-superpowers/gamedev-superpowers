# Distortion and heat haze

Also called: heat haze, heat distortion, screen distortion, refraction shader, shockwave distortion, grab pass, screen texture, opaque texture, distortion buffer, air ripple.

Draw no color at all and bend what is already on the screen. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/distortion-and-heat-haze/

## Symptoms

- my heat haze distorts the character standing in front of it
- I can see the square edge of the distortion particle
- smoke disappears behind the refraction shader
- the distortion shader makes everything behind it blurry
- frame rate drops on mobile when I add refraction
- the UI wobbles with the heat effect
- heat shimmer is invisible on a phone screen
- distortion smears pixels from the edge of the screen
- the shockwave effect looks like a glass ball

## Use it when

For heat over fire, engines and desert roads, for shockwaves, for the edge of a portal or a cloaked enemy, and to give a clear effect some body. On a low-end phone, a ring of pale sprites or a scale punch on the camera often says the same thing without the copy. Skip it where players must aim or read through the area.

## Not when

Do not use it as decoration over a combat area, on anything with text, or where a player must judge a distance. Do not add it before the rest of the effect reads well without it. Do not copy the screen only for one tiny flame on a low-end phone.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- strength in pixels: visible against distracting
- noise scale and scroll speed: haze, water or glass
- mask shape and fade: whether the card is seen
- foreground depth test: leaks from nearer objects
- copy resolution: blur and bandwidth
- number of screen reads: cost with overlapping sources
- draw order: which transparents vanish
- lifetime curve of a shockwave: punch
- screen coverage: pixel cost
- background contrast: nothing to bend on a flat sky
- edge handling: clamped smears at the screen border

## Targets and checks

Place a grid and a character behind and in front of the effect and confirm only the background moves. Move the effect to each screen edge and look for streaks. Put smoke and glass behind it. Screenshot at the smallest supported screen. Capture GPU time and, on tiled mobile hardware, the loads and stores of the color buffer with the effect on and off. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement distortion as an offset to the screen UV, sampled from a copy of the opaque scene. Drive it with a two-channel noise or ring shape, multiplied by a mask that reaches zero at the mesh border and by a fade over lifetime. Reject the offset when the pixel at the displaced position is nearer than the effect. Express strength in pixels at a reference height and scale with resolution: start at 3 pixels for haze and 16 for a shockwave lasting 12 frames at 60 fps. Draw the interface after it. With several overlapping sources, accumulate offsets into a half-resolution buffer and apply once. Put it behind a quality setting and turn it off on devices where the copy costs too much.

- **Unity:** URP: enable Opaque Texture on the URP asset and sample it with the Shader Graph Scene Color node on a transparent material; Opaque Downsampling lowers its size. For the foreground test turn on Depth Texture and use the Scene Depth node in Eye mode. HDRP supports distortion through Shader Graph.
- **Unreal:** Translucent material with the Refraction input. For a haze card or a shockwave ring set Refraction Method to 2D Offset, where you supply the screen offset, its strength and its fade yourself. The default, Index Of Refraction, suits small curved objects and can read from off screen on large flat ones; Pixel Normal Offset suits water. Refraction Depth Bias helps against nearer objects leaking in.
- **Godot:** Spatial shader with a sampler using hint_screen_texture and SCREEN_UV, plus hint_depth_texture for the foreground test; convert that depth with the inverse projection matrix first. Transparent objects are not in the 3D screen texture. In 2D use a canvas_item shader, and a BackBufferCopy node between effects that overlap, or the second one misses the first.

## Traps

Bending things in front of the effect. A square border where the card ends, because the mask does not fade to zero. Smoke, glass and particles vanishing behind the haze, since the screen copy was taken before the see-through pass. Bending text, health bars or crosshairs. Strength set on a large monitor and never checked at phone size. A low-resolution copy that turns the whole area soft even where the offset is zero. Ten haze cards, each reading the screen again.

## In VR

Distortion over much of the view may be uncomfortable, so test it early. Keep it on small world objects, compute it per eye, and never bind it to the head.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GPU Gems 2, chapter 19: Generic Refraction Simulation](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-19-generic-refraction-simulation) (Tiago Sousa (Crytek), 2005). The screen-copy method, the leak it causes, shown in pictures, and a mask that stops it.
- [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/) (Adrian Courrèges, 2016, Distortion Map and Post-Process). Where distortion sits in the frame of a shipped shooter.
- [Universal Render Pipeline asset reference for URP](https://docs.unity3d.com/6000.0/Documentation/Manual/urp/universalrp-asset.html) (Unity Technologies, docs, Opaque Texture and Opaque Downsampling). What the screen copy contains and the cheaper sizes you can ask for.
- [Screen-reading shaders (Godot 4)](https://docs.godotengine.org/en/stable/tutorials/shaders/screen-reading_shaders.html) (Godot Engine contributors, 2025). Reading the screen and depth in Godot, and the objects that will be missing.
- [Refraction Using Pixel Normal Offset in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/refraction-using-pixel-normal-offset-in-unreal-engine) (Epic Games, docs). Why large flat surfaces need a different offset from a glass ball.
- [Loads, Stores, Passes, and Advanced GPU Pipelines](https://developers.meta.com/horizon/blog/loads-stores-passes-and-advanced-gpu-pipelines/) (Meta, blog). What it costs a tiled mobile chip to write its picture out and read it back, with a measured capture.
