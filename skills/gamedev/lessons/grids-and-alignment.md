# Grids and alignment

Also called: grid, alignment, columns, optical alignment, baseline grid.

Every edge should line up with another edge. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/grids-and-alignment/

## Symptoms

- layout looks messy
- looks amateur

## Use it when

When a screen looks amateur and nobody can say why. A playful layout may break the grid once, clearly.

## Not when

Playful layouts may break the grid once, clearly.

## Targets and checks

Count unique x-positions of left edges: at most 3 per section. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Snap elements to a shared column grid; allow at most 2-3 distinct left edges per view. Correct optical alignment for round and triangular shapes by 1-4%.

- **Unity:** Let Layout Groups or UI Toolkit flexbox place things, with one set of margins. Do not drag elements to positions by eye.
- **Unreal:** Let boxes and grid panels place things, with one set of paddings. On a Canvas Panel, turn on snapping to the grid.
- **Godot:** Let containers place things, with one set of margins from the Theme. Turn on grid snapping for what stays free.

## Traps

Mixing centered headings with left-aligned text. Almost-aligned edges, 3 px apart. Centering everything because it feels neutral.

## In VR

Align to a curve around the player, with all panels at one distance, so that the eyes do not refocus between them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Grid Systems in Graphic Design](https://openlibrary.org/works/OL3106695W) (Josef Müller-Brockmann, 1981). The bible of the grid.
- [Atlus Reveals Design Secrets Behind Persona 5's Distinctive UI](https://www.siliconera.com/atlus-reveals-design-secrets-behind-persona-5s-distinctive-ui/) (Siliconera, 2017). How tilted menus stay readable.
- [Swiss Style](https://en.wikipedia.org/wiki/Swiss_Style_(design)) (Wikipedia). Where the style comes from.
- [Composition](https://www.gutenberg.org/ebooks/45410) (Arthur Wesley Dow, 1899). Dividing a rectangle beautifully, a century earlier.
- [Grids and spacing](https://m3.material.io/foundations/layout/understanding-layout/spacing) (Material Design 3). A modern grid system in practice.
