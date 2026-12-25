# Scrolling textures

Also called: UV scrolling, panning texture, Panner, texture offset animation, scrolling shader, conveyor belt shader, lava shader, force field texture, two layer noise, tiling texture.

Slide the picture across the surface and a still object starts to move. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/scrolling-textures/

## Symptoms

- my lava looks like a sliding carpet
- there is a line where the scrolling texture repeats
- the conveyor texture does not match the speed of the boxes
- the scrolling gets choppy after playing for a while
- the texture jumps once an hour
- a thin flickering line appears where the UVs wrap
- changing the belt speed makes the texture jump
- the texture stretches on corners and curves
- other sprites from the atlas slide into view
- the texture scrolls on my phone but looks blocky

## Use it when

For anything that flows in one steady direction on a surface that keeps its shape: lava, waterfalls, conveyors, force fields, energy in a pipe, drifting clouds, warning signs. Water that has to curve around rocks needs a flow map. An explosion that changes shape needs a flipbook. Waves that change the outline need the vertices to move. In pixel art a slow scroll moves in whole-texel steps that can look uneven: see sub-pixel animation.

## Not when

Do not use it where the outline must change, where the flow must curve around obstacles, or where the surface must react to the player. Do not scroll high-contrast stripes over a large part of the screen. Do not scroll the UVs of an object that shares a texture atlas without handling the wrap inside its rectangle.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- scroll speed: calm against violent
- speed difference between layers: churn against two sliding sheets
- tiling: size of the features and how soon the repeat shows
- how layers combine: multiply gives dark gaps, add gives glow
- how well the texture tiles: visible seams
- offset precision: stutter in long sessions
- UV layout on the mesh: stretching, direction and seams
- color ramp and contrast: what the gray noise reads as
- distortion of one layer by another: straight drift against swirling
- mip mapping: shimmer in the distance
- edge fade on the mesh: whether the surface ends in a hard line

## Targets and checks

Watch the wrap from up close and from far away for a line. Set the clock or the offset several hours ahead and test on the weakest phone. Change the speed while it runs and confirm nothing jumps. On a conveyor, film a crate and a painted mark for ten seconds and check that they stay together. Where stripes are bright, multiply repeats per second by stripes per repeat and keep the result at three or less. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Move the surface's texture coordinates, not its geometry. Keep one offset per layer, add speed times frame time each frame, wrap it to 0..1 and pass it to the material. Use textures that tile, with the sampler set to repeat, and do not wrap the coordinate per pixel before sampling. For churning surfaces combine two layers, one tiled twice as often, drifting at close speeds: start with 0.05 and 0.07 of the surface per second, multiply them, double the result and map it through a color ramp. Use whole-number tiling on meshes whose coordinates wrap around. For a conveyor, derive the texture offset and the push on objects from one speed in meters per second, dividing by the meters covered by one repeat. Keep strong light and dark stripes under a fifth of the screen, and let no more than three of them pass any point in a second.

- **Unity:** Shader Graph: Tiling And Offset node into Sample Texture 2D, with the offset set from a script; Wrap Mode Repeat on the texture. For a conveyor, one developer's way is a kinematic Rigidbody that steps back by setting its position and forward by the same distance with MovePosition, in every FixedUpdate.
- **Unreal:** Panner expression for a fixed speed, or add an offset parameter to TextureCoordinate and set it from Blueprint with Set Scalar Parameter Value when the speed changes. The Time expression has a Period setting that wraps it, and it feeds Panner's Time input.
- **Godot:** Add an offset uniform to UV and set it from a script; mark the sampler repeat_enable. TIME restarts every 3,600 seconds by default, so a scroll built on it jumps unless speed times 3,600 is a whole number of repeats. StaticBody3D constant_linear_velocity pushes objects on a belt.

## Traps

Multiplying the game's clock by a speed inside the shader: after a long session the number is large, small steps get lost and the motion stutters, first on phones. Keep a wrapped offset instead. Changing that speed with the multiply in place, which makes the picture jump. Cutting the coordinate back to 0 to 1 for each pixel, which draws a thin line where it wraps. A picture whose edges do not match. Scrolling inside an atlas, so the neighboring pictures slide into view. Hazard stripes with strong contrast racing across a big part of the screen, which can harm players with photosensitivity.

## In VR

The surface is really there, so scrolling holds up in stereo. A large moving floor or wall near the player can make them feel that they are moving, so keep it slow or small.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Shader Sauce: How to Use Shaders to Create Stylized VFX](https://www.youtube.com/watch?v=pqdVG_qcKok) (Veer Sharma (ProbablyMonsters), 2021, Minutes 5 to 11). Scrolling on strips, rings and waterfalls shown node by node, including when a texture should repeat and when it should stop at its edge.
- [Insight: Diablo 3 VFX Experiments](https://jangafx.com/insights/diablo-3-vfx-experiments) (Nick Seavert (JangaFX), blog). Multiplied scrolling layers rebuilt from Julian Love's talk, with the ways the illusion breaks.
- [Conveyor belt physics and UV tricks](https://islanddelta.blogspot.com/2015/08/conveyor-belt-physics-and-uv-tricks.html) (Timo and Sami Kuronen (Island Delta), 2015). A short developer log: the push on the crates and the sliding picture, kept in step.
- [At Home on the Range: Why Floating Point Formats Matter in Graphics](https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/at-home-on-the-range---why-floating-point-formats-matter-in-graphics) (Sean Ellis (Arm), blog). Why a growing time value makes a phone shader lurch and stop, and the fix of wrapping it before it gets there.
- [Distinctive Derivative Differences](https://bgolus.medium.com/distinctive-derivative-differences-cce38d36797b) (Ben Golus, blog). Why a jump in the coordinates between two pixels draws a line, for anyone who has to wrap them in the shader.
- [CanvasItem shaders](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/canvas_item_shader.html) (Godot Engine, docs, Global built-ins). The hourly restart of the shader clock, which a scrolling texture has to survive.
- [Constant Material Expressions in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/constant-material-expressions-in-unreal-engine) (Epic Games, docs, Time). Wrapping the material clock with Period, and what mobile does with it.
- [Xbox Accessibility Guideline 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118) (Microsoft, docs, Spatial pattern failure). How much contrast and how much of the screen a pattern of stripes may have before it can harm someone.
