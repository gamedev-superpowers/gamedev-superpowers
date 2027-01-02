# Local value and light

Also called: local value, albedo, light family, shadow family.

A white cup in shadow can be darker than a black cup in the sun. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/local-value/

## Symptoms

- objects look flat
- white object looks wrong in shadow

## Use it when

When painted props look flat, when white objects glow in the shadow, and when you pick colors from a photo. Flat styles can leave out light and shadow. On an overcast day or in a bright white room the shadows are weak, and then white stays lighter than black everywhere.

## Not when

Flat graphic styles may drop light families entirely.

## Targets and checks

Sample lit and shaded pixels of the same material: ratio in linear light matches the key-to-fill ratio. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Treat displayed value as reflectance times illumination. Keep all shadow-side values below the darkest light-side value for materials of similar albedo.

- **Unity:** View the scene with the Albedo and Lighting debug modes of the Rendering Debugger to see which of the two makes a surface too bright.
- **Unreal:** Compare the Base Color buffer visualization with the Lighting Only view mode to see which of the two makes a surface too bright.
- **Godot:** Use Debug Draw > Unshaded and Lighting in the 3D viewport to see material and light apart from each other.

## Traps

Painting the light that bounces into a shadow as bright as the lit side. Shading every color with pure black. Making the shadows of a white object almost white. Painting shadows into a texture that the engine will light again, so that they count twice.

## In VR

Brightness adapts over the whole view. Judge light and shadow families after a minute in the headset, not in the first second.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Dimensions of Colour: specular and diffuse reflection](http://www.huevaluechroma.com/021.php) (David Briggs). How reflectance and light combine, explained for painters.
- [Question about Lights and Darks](https://gurneyjourney.blogspot.com/2015/10/question-about-lights-and-darks.html) (James Gurney, 2015). The two rules for lights and shadows, and when the second one fails.
- [Tonal value](https://www.handprint.com/HP/WCL/color11.html) (Bruce MacEvoy, handprint). Judging value in context.
- [Checker shadow illusion](https://en.wikipedia.org/wiki/Checker_shadow_illusion) (Wikipedia, after Edward Adelson). The illusion that proves your brain edits brightness.
