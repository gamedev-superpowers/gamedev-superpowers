# Color schemes on the wheel

Also called: analogous, complementary, split complementary, triadic, monochromatic.

Harmony rules are starting positions, not guarantees. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-schemes/

## Symptoms

- colors clash
- which colors go together

## Use it when

At the start of a palette, to decide how much hue contrast a place or a faction gets. It says nothing about value and amounts, so it is never the whole answer.

## Not when

Do not justify a palette by wheel geometry alone.

## Targets and checks

Area-weighted hue histogram shows one dominant cluster. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose scheme by desired hue contrast: mono/analogous for calm, split-complementary for accent, triadic for playful. Assign one dominant hue at 60%+ area; keep at most one hue at high chroma.

- **Unity:** Store the scheme as a ScriptableObject of named colors and let materials and UI read from it, so a scheme can be swapped in one place.
- **Unreal:** Store the scheme in a Material Parameter Collection and a data asset for UI, so a scheme can be swapped in one place.
- **Godot:** Store the scheme as a custom Resource of named colors that themes and materials read, so it can be swapped in one place.

## Traps

Following the wheel exactly at full saturation. Changing scheme repeatedly when the problem is proportion. Forgetting neutrals, which hold most good palettes together.

## In VR

A strong complementary pair around the whole view is tiring. Give one hue the surroundings and the other a small object.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Aesthetic response to color combinations: preference, harmony, and similarity](https://pmc.ncbi.nlm.nih.gov/articles/PMC3037488) (Schloss and Palmer, 2011). 992 rated pairs: similarity in hue drives harmony.
- [Color wheels](https://www.handprint.com/HP/WCL/color13.html) (Bruce MacEvoy, handprint). How color wheels are built and where they mislead.
- [Theory of Colours](https://www.gutenberg.org/ebooks/50572) (Johann Wolfgang von Goethe, 1810). An early argument for complementary pairs.
- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve, Color and saturation; Color schemes; Character color key palettes). The schemes on the heroes of a shipped game, with the order to choose colors in.
