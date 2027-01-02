# Type hierarchy

Also called: type scale, modular scale, weight, heading.

Three sizes, two weights, and the courage to make the big one big. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/type-hierarchy/

## Symptoms

- text looks messy
- headings do not stand out

## Use it when

When a menu has nine text sizes and none of them stands out. A poster or a title card may use one extreme jump.

## Not when

Editorial and poster work may use one extreme jump instead of a scale.

## Targets and checks

Distinct font sizes per view at most 4; adjacent levels differ by 20% or more. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate sizes from one ratio (1.2 to 1.5). Use at most 4 sizes and 2 weights per view. Tighten line height to 1.0-1.2 and tracking to -1 to -3% for sizes over 32 px.

- **Unity:** Put the four sizes in a TextMesh Pro style sheet or in USS variables, and search the project for sizes that are not on the list.
- **Unreal:** Put the four sizes in CommonUI text styles, and search the widgets for sizes that are not on the list.
- **Godot:** Put the four sizes in the Theme as type variations of Label, and search the scenes for font size overrides.

## Traps

Sizes 14, 15, 16 and 18 on one screen. Bold, italic, capitals and color, all on one word. Centered paragraphs.

## In VR

Set sizes as an angle: decide the distance of the panel first, then the smallest size that reads there, then the scale above it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Summary of key rules](https://practicaltypography.com/summary-of-key-rules.html) (Matthew Butterick). Short, strict and useful.
- [How game developers pick their fonts](https://www.pcgamer.com/how-game-developers-pick-their-fonts/) (Lauren Morton (PC Gamer), 2021). The title font of Yakuza 0 that had to be replaced.
- [The Elements of Typographic Style](https://openlibrary.org/works/OL854086W) (Robert Bringhurst, 1992). Scales and proportion in depth.
- [Grid Systems in Graphic Design](https://openlibrary.org/works/OL3106695W) (Josef Müller-Brockmann, 1981). Type sizes tied to a grid.
- [Swiss Style](https://en.wikipedia.org/wiki/Swiss_Style_(design)) (Wikipedia). The movement that made this style.
