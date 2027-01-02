# Cross-contours

Also called: cross-contour, wrapping lines, hatching.

Lines that wrap tell the eye how a surface turns. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/cross-contours/

## Symptoms

- clothes look flat
- texture does not follow the shape

## Use it when

When sleeves, stripes and armor bands look pasted on, in drawings, sprites and texture work. Flat pattern styles ignore form on purpose.

## Not when

Deliberately flat pattern styles (e.g. Klimt) ignore form.

## Targets and checks

Bands on a cylinder match the ellipse openness at that height. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Any surface marking (stripe, seam, hatching) must follow surface parametrization. Bend bands as ellipse arcs consistent with the axis tilt.

- **Unity:** Lay UVs so that bands run around limbs, and check with a checker or stripe texture before you paint anything.
- **Unreal:** Lay UVs so that bands run around limbs, and check with a checker or stripe material before you paint anything.
- **Godot:** Lay UVs so that bands run around limbs, and check with a checker or stripe texture before you paint anything.

## Traps

Flat stripes on round things. Bands that bend in different directions on one limb. A texture that ignores the form under it.

## In VR

Bands on gloves and sleeves help the player read how their hands are turned. Keep them wide enough not to shimmer.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Drawabox Lesson 1: Lines, Ellipses and Boxes](https://drawabox.com/lesson/1) (Uncomfortable (Irshad Karim)). Lesson 2 trains contour lines on organic forms.
- [How to Draw](https://designstudiopress.com/products/how-to-draw) (Scott Robertson and Thomas Bertling, 2013). Sections and contours in construction.
- [Why Do Line Drawings Work? A Realism Hypothesis](https://arxiv.org/abs/2002.06260) (Aaron Hertzmann, 2020). How surface marks carry shape.
- [An Iconic Line: Claude Mellan's Sudarium of Saint Veronica (1649)](https://publicdomainreview.org/collection/mellan-sudarium-of-saint-veronica/) (The Public Domain Review, article). A face engraved with a single line, large enough to follow it.
