# Flipbooks and motion vectors

Also called: flipbook, sprite sheet VFX, SubUV, texture sheet animation, motion vector blending, frame blending, optical flow flipbook, animated texture sheet, explosion sheet.

Keep fewer pictures and let each pixel travel between them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/flipbooks-and-motion-vectors/

## Symptoms

- my explosion animation looks choppy
- flipbook stutters in slow motion
- smoke puffs show double when frames blend
- motion vectors make the texture smear and wobble
- flipbook frames are blurry up close
- I can see the edge of the next frame on my particle
- the explosion is too short and the sheet is full
- VFX textures use too much memory
- every explosion looks identical

## Use it when

For fire, smoke and blasts that last long enough, or come close enough, to show their frame rate, and for anything that plays in slow motion. A short hit spark does not need motion vectors: a few hand-timed frames with hard jumps can hit harder. If the effect has to react to wind, to the player or to a new camera angle every time, use particles or a simulation instead.

## Not when

Do not add motion vectors to effects shorter than about half a second or to hard-edged, hand-drawn styles that are meant to step. Do not use a baked sheet where gameplay needs the cloud to move with wind or bodies. Do not pay for a large sheet for something that covers a few dozen pixels on screen.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- frame count: smoothness against pixels per frame
- playback curve: whether the burst hits and the smoke lingers
- blending mode: hard steps, cross-fade or motion vectors
- vector strength: too low doubles the image, too high smears it
- vector compression: blocks in the data become wobble
- cell margin: leaks from neighboring frames
- channel packing: gray masks colored by a ramp give variety for less memory
- quad size on screen: resolution needed and fill cost
- random rotation, flip and speed: whether repeats are noticed
- soft particles: the hard line where the card meets the floor
- mip level: small cells bleed into each other at a distance

## Targets and checks

Play the effect at normal speed and at one tenth, and step frame by frame across one blend: a lump of smoke should move, not fade in two places. Check the last frame and the cell borders for leaks. Work out megabytes per second of effect for color plus vectors and compare choices. Measure GPU time with the largest number of blasts the game allows, close to the camera. Set off as many blasts as the game allows and check that together they flash no more than three times a second and cover well under a fifth of the screen. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Play a baked simulation from a grid texture. Drive the frame index from particle age with a curve, fast through the burst and slow through the smoke. Blend the two neighboring frames. If it stutters at its real speed, add a motion vector sheet: offset the current frame forward by its vector times the blend fraction, the next frame backward by its vector times one minus the fraction, then blend. Import vectors as linear data and take the strength from the bake's maximum displacement. Start from an 8 by 8 sheet at 2048 pixels, motion vectors at a quarter of that width or less, a small flash sprite of 2 to 4 frames at 60 fps in front, never full screen, and smoke that is gone in 2 to 3 seconds. Give each cell an empty margin. When blasts overlap, send their flashes through one shared limit of three a second.

- **Unity:** VFX Graph: Flipbook Player block for the frame rate, output UV Mode set to FlipbookBlend or FlipbookMotionBlend, which adds the Motion Vector Map and Motion Vector Scale inputs. Built-in Particle System: the Texture Sheet Animation module picks the frame, and the UV2 and AnimBlend vertex streams hand your shader the next frame and the blend amount; do the motion vector offsets there. Turn sRGB (Color Texture) off on the vector texture.
- **Unreal:** Niagara Sprite Renderer: set Sub Image Size, turn on Sub UV Blending, and drive the frame with the SubUV Animation module. In a material, ParticleSubUV with Blend on gives a plain cross-fade. Motion vectors need a custom material that samples both frames and both vectors, with sRGB off on the vector texture.
- **Godot:** StandardMaterial3D with Billboard set to Particle Billboard, H Frames and V Frames under Particles Anim, and Animation Speed Min and Max above zero on the ParticleProcessMaterial. Motion vector blending needs your own spatial shader on the particle's mesh, where INSTANCE_CUSTOM.z carries the animation frame.

## Traps

Importing the motion texture as a color image (sRGB), which bends every vector. Flipping one axis, so the pixels run backwards and the image doubles. Guessing the distortion strength when the bake tool knows the largest movement it wrote. Leaving the vectors empty around the shape, so its outline cannot move: spread them a little past the edge. Leaving no empty margin in each cell, so the next frame leaks in at the edge. Playing the sheet at one steady speed: a blast should rush through its first frames and linger on the smoke. Three colored sheets for three colors of fire, where one gray sheet and a color ramp would do.

## In VR

A flipbook card close to the face looks flat in stereo and swings as the head moves. Use it at a distance, and build near effects from several small layers at different depths.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Frame Blending with Motion Vectors](http://www.klemenlozar.com/frame-blending-with-motion-vectors/) (Klemen Lozar, blog post). The whole shader step by step, with the sheet sizes and import settings the author used.
- [Visual Effects Bootcamp: The Rise of Realtime](https://www.youtube.com/watch?v=gQMeyedKmh0) (Keith Guerrette and Drew Skillman, 2017, Minutes 9 to 16). The frame count against resolution trade, shown with numbers, and what motion vectors and baked passes buy back.
- [Creating optimized, convincing explosions for Unreal Engine 5](https://loronsodev.github.io/posts/explosion-fx) (loronsodev, blog). A before and after with frame counts, plus baked lighting and separate emission for a sheet you can recolor.
- [Texture Block Compression in Direct3D 11](https://learn.microsoft.com/en-us/windows/win32/direct3d11/texture-block-compression-in-direct3d-11) (Microsoft, docs). Bytes per block for each format, which is all you need to work out what a sheet costs.
- [Flipbook Player Block (Visual Effect Graph)](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.0/manual/Block-FlipbookPlayer.html) (Unity Technologies, 2024). How Unity drives the frame rate and which UV modes blend.
- [How to Create a Smoke Effect using Sprite Particles in Niagara](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-smoke-effect-using-sprite-particles-in-niagara-for-unreal-engine) (Epic Games, docs). Setting up an 8 by 8 sheet with blending in Unreal.
- [BaseMaterial3D](https://docs.godotengine.org/en/stable/classes/class_basematerial3d.html) (Godot Engine contributors, 2025, BillboardMode). The switch that turns on flipbook animation for Godot particles.
