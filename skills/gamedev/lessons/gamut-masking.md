# Gamut masking

Also called: gamut mask, limited palette, subjective neutral.

Harmony by leaving colors out. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gamut-masking/

## Symptoms

- colors do not belong together
- asset looks out of place

## Use it when

When assets from several people or packs do not belong together, and when each area needs its own light. Skip it for team colors, rarities and anything else players have to tell apart by hue.

## Not when

Skip for data encoding and brand systems.

## Targets and checks

All sampled ab values lie inside the mask polygon. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define a gamut as a center (a0,b0) and radius in OKLab ab. Map each color: ab' = center + (ab - center) * k with k under 1, then clamp to the polygon. Keep L.

- **Unity:** Bake the mask into a color lookup texture and apply it with the Color Lookup override of URP or Tonemapping > External in HDRP.
- **Unreal:** Bake the mask into a lookup table and set it as Color Grading LUT in the Post Process Volume, or use the color grading wheels.
- **Godot:** Bake the mask into a lookup texture and set it as Color Correction in the Environment adjustments.

## Traps

Choosing a mask, then adding a color outside it only for variety. A mask that covers the whole wheel. Forgetting that value still has to do its job.

## In VR

A graded world tints everything, hands included. Leave interface panels outside the mask so that their text keeps its contrast.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Color Wheel Masking Basics](https://gurneyjourney.blogspot.com/2022/05/color-wheel-masking-basics.html) (James Gurney, 2022). Gurney's short introduction with pictures.
- [The Gamut Masking Method](https://gurneyjourney.blogspot.com/2011/09/part-3-gamut-masking-method.html) (James Gurney, 2011). The method step by step.
- [From Mask to Palette](https://gurneyjourney.blogspot.com/2008/02/from-mask-to-palette.html) (James Gurney, 2008). From mask to a usable palette.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). The full chapter.
