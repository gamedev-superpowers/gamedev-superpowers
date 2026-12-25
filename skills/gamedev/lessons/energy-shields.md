# Energy shields

Also called: energy shield, force field, shield shader, bubble shield, Fresnel rim, intersection glow, depth fade, hit ripple, impact ripple, barrier effect.

Light the edge, the ground line and the spot that was hit. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/energy-shields/

## Symptoms

- my character is hidden inside the shield
- the whole back half of the bubble is solid color
- the shield has a hard ugly edge where it meets the floor
- no line appears where the dome touches the ground
- a second hit erases the first ripple
- parts of the dome flicker in front of each other when the camera turns
- particles inside the shield disappear
- smoke behind the shield vanishes when i add distortion
- frame rate drops when many shields are up

## Use it when

Personal shields, barriers, portal surfaces and the edge of a capture zone. Each has to say where it starts. A full bubble is the wrong choice for small characters in a crowded top-down view, where a ring on the ground covers less and reads faster. If a shader bubble clashes with your art style, try what Jeremy Mitchell showed from Headlander: render the shields into a separate buffer and run a color ramp over it.

## Not when

Do not write depth from the shield. Do not sort by hand what additive blending makes order-free. Do not add distortion or a second pass before the rim, contact line and ripple read well. Do not use a full bubble where a ground ring says the same thing on tiny characters.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- rim power: how much of the middle stays clear
- contact line width: how firmly the dome sits on the ground
- ripple speed and lifetime: how hard the hit feels
- stored hit count: what happens under rapid fire
- pattern strength and scroll: energy look against readability
- blend mode: glow only or a tinted volume
- state colors: healthy, low, broken
- raise and break timing: whether the change is noticed
- distortion: a sense of substance for one more screen read
- sound: what a blocked hit is like

## Targets and checks

Put a character inside and a bright wall behind, and check that the pose still reads. Orbit the camera full circle and from inside, looking for solid back faces and popping. Hit it three times within ten frames and count three rings. Walk it up a slope and check the contact line follows. Spawn the most shields the game allows and record GPU time. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the shield as separate terms that can be tuned one at a time: a Fresnel rim raised to a high power, a contact line from the difference between scene depth and shield depth, a ring per recent hit driven by distance to the hit point and its age, and an optional faint pattern. Keep the middle nearly clear so the character and attacks read through it. Prefer additive blending with both faces drawn, depth test on and depth write off; if the shield must tint, draw back faces then front faces. Flip or take the absolute of the normal on back faces. Store several hits in the shield's local space so the rings move with it. Start from a 0.25 m contact line and rings that grow 4 m per second for 0.4 s. Give hit, low and broken states distinct looks.

- **Unity:** URP Shader Graph, Surface Type Transparent, additive blending, both faces rendered. Fresnel Effect node for the rim (Render Face set to Both; flip its normal with Is Front Face). Scene Depth in Eye mode minus the Screen Position raw W for the contact line, with the depth texture enabled. Hit points go in with Material.SetVectorArray, read in a Custom Function node; set the array at full length the first time, because it cannot grow.
- **Unreal:** Additive or Translucent material, Two Sided. Fresnel expression for the rim, correcting the normal with TwoSidedSign. One minus DepthFade gives the contact line. For each hit, subtract a SphereMask from one with a larger radius to get a ring, fed by vector parameters.
- **Godot:** Spatial shader with render_mode unshaded, blend_add, cull_disabled, depth_draw_never. FRONT_FACING to flip the normal, a hint_depth_texture sampler for the contact line (convert it to view space with INV_PROJECTION_MATRIX first, it is not linear), and a uniform array of hit points on a material per shield.

## Traps

Back faces that light up solid, because the rim math assumed the normal points at the camera. Writing depth, so sparks and effects inside the dome vanish. A hexagon pattern so bright that enemy tells cannot be read through it. One stored hit point, so a second bullet moves the first ripple. Expecting the contact line or a screen distortion to notice smoke or glass: the copied screen and depth usually hold only the solid scene.

## In VR

A dome around the player's own head covers both eyes with see-through pixels. Keep only a faint rim and the hit rings there, fade it close to the camera and leave out screen distortion.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Screen-reading shaders (Godot 4)](https://docs.godotengine.org/en/stable/tutorials/shaders/screen-reading_shaders.html) (Godot Engine contributors, 2025, Depth texture). How to read scene depth, and what the screen copy leaves out.
- [Forcefield Shader Breakdown](https://www.cyanilux.com/tutorials/forcefield-shader-breakdown/) (Cyanilux, tutorial). Rim, scene intersections, distortion and an array of hit ripples, built node by node, with the limits stated.
- [GDC2011 Debrief: Chris Tchou's Halo Reach Effects Tech](https://beyond3d.com/content/articles/116/3) (Beyond3D, on a talk by Chris Tchou (Bungie), 2011, Shields Up!). What a shipped shooter asked of its shields and how depth controls delivered it.
- [Art Directing VFX for Stylized Games](https://www.youtube.com/watch?v=x30j-PUN1G4) (Bill Kladis, Bryanna Lindsey, Jeremy Mitchell, Shen-Ming Spurgeon, 2017, Minutes 7 to 10, Mitchell on Headlander). Shields that looked wrong as a mesh and right as a post-process.
- [Cheap tricks for OpenGL transparency](https://www.alecjacobson.com/weblog/2750.html) (Alec Jacobson, blog). Pictures of what goes wrong with two see-through faces and how drawing back faces before front faces helps.
- [GPU Gems, chapter 6: Fire in the "Vulcan" Demo](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-6-fire-vulcan-demo) (Hubert Nguyen (NVIDIA), 2004). Why additive layers need no sorting, and what you give up in color control.
- [Depth material expressions](https://dev.epicgames.com/documentation/en-us/unreal-engine/depth-material-expressions-in-unreal-engine) (Epic Games, docs, DepthFade). The node that compares a see-through surface with the solid scene behind it.
