# Depth and shadows in interfaces

Also called: elevation, box-shadow, drop shadow.

A good shadow is hard to notice. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/depth-and-shadows/

## Symptoms

- shadow looks dirty
- UI looks dated

## Use it when

When panels look dirty or dated, and when a window has to float above the game. Flat styles use no shadow, or a hard offset.

## Not when

Flat or brutalist styles use none, or a hard offset.

## Targets and checks

All shadows share direction; no single layer exceeds 15% alpha. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define 3 elevation tokens, each 2-3 stacked shadows, y-offset = blur/2, alpha 4-12%, hue tinted to the background. Dark theme: raise surface L by 3-5% per level instead.

- **Unity:** Bake soft shadows into 9-sliced sprites. The Shadow component of uGUI draws a hard copy and is right only for hard styles.
- **Unreal:** Bake soft shadows into 9-sliced images set to Draw As Box. The shadow of a text block is a hard copy.
- **Godot:** Use shadow_size, shadow_offset and shadow_color on StyleBoxFlat, or a baked soft shadow in a StyleBoxTexture.

## Traps

Same black blur on everything. Shadows in different directions. Shadow plus border plus gradient on one card.

## In VR

Use real distance between layers, a centimeter or two, before you paint shadows. The eyes read it at once.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Designing Beautiful Shadows in CSS](https://www.joshwcomeau.com/css/designing-shadows/) (Josh W. Comeau, 2021). Layered, tinted shadows step by step.
- [Hearthstone: How to Create an Immersive User Interface](https://www.youtube.com/watch?v=axkPXCNjOh8) (Derek Sakamoto (Blizzard Entertainment), 2015). Menus and cards designed as real objects.
- [Elevation](https://m2.material.io/design/environment/elevation.html) (Material Design 2). A complete system of elevation levels.
- [Lights and Shadows](https://ciechanow.ski/lights-and-shadows/) (Bartosz Ciechanowski, 2020). How real shadows behave.
