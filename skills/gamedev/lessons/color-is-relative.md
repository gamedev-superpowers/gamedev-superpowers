# Color is relative

Also called: simultaneous contrast, color interaction, Albers.

A color has no fixed look; its neighbors decide. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-is-relative/

## Symptoms

- eyedropped color looks dead
- shadow looks too blue

## Use it when

When a color taken from a photo looks dead in your scene, when shadows need to feel cool without blue paint, and when one icon looks different on two panels. For a color that has to be recognized everywhere, test it in each place.

## Not when

Brand color matching needs absolute measurement.

## Targets and checks

Re-check each color against its actual neighbors after layout. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Evaluate colors only in final context. When importing a reference palette, sample pairs and preserve the differences between them, not absolute values.

- **Unity:** Judge a material in the final lighting and Volume, not on the preview sphere, and compare it with its real neighbors.
- **Unreal:** Judge a material in the level with its final Post Process Volume, not in the material preview, and compare it with its real neighbors.
- **Godot:** Judge a material in the scene with its WorldEnvironment, not in the inspector preview, and compare it with its real neighbors.

## Traps

Judging swatches on a white page and expecting the same look in the game. Using real blue for every shadow. Eyedropping one color from a reference and not its neighbors.

## In VR

The eyes adapt to the whole scene. After a few minutes in an orange world, gray looks blue, so check colors after that time.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Interaction of Color](https://yalebooks.yale.edu/book/9780300179354/interaction-of-color/) (Josef Albers, 1963). The original exercises, still the best training there is.
- [Aesthetic response to color combinations: preference, harmony, and similarity](https://pmc.ncbi.nlm.nih.gov/articles/PMC3037488) (Schloss and Palmer, 2011). People prefer pairs with lightness contrast and related hues.
- [Theory of Colours](https://www.gutenberg.org/ebooks/50572) (Johann Wolfgang von Goethe, 1810). An early, sharp-eyed record of colored shadows.
- [The Gamut Masking Method](https://gurneyjourney.blogspot.com/2011/09/part-3-gamut-masking-method.html) (James Gurney, 2011). Two paintings in which the same neutral gray reads as blue and as yellow.
