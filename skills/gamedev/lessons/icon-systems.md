# Icons as a family

Also called: iconography, stroke, optical size, keyline.

One stroke, one grid, one corner radius. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/icon-systems/

## Symptoms

- icons look inconsistent

## Use it when

For inventories, skill bars, controls and map markers, when icons come from several packs. Do not enlarge a 16-pixel icon to hero size.

## Not when

Do not enlarge 16 px icons to hero size; draw a detailed version.

## Targets and checks

Stroke width varies by under 5% across icons at the same size. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

One icon set per product. Fix stroke width, cap style, corner radius and grid. Scale by integer multiples. Optical overshoot of 3-6% for round and triangular shapes. Pair with labels unless universal.

- **Unity:** Pack icons in one Sprite Atlas from the same source size, and draw a sheet of all of them at the final size for review.
- **Unreal:** Keep icons at one source size in one texture group, and draw a sheet of all of them at the final size for review.
- **Godot:** Import SVG icons at the scale you use, keep them in one folder, and draw a sheet of all of them at the final size for review.

## Traps

Emoji next to line icons. Detailed icons at 16 px. Icons without names for unusual skills.

## In VR

Use bolder strokes than on a monitor, and add a label or a tooltip on hover, since pointing takes effort.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [5 Principles of Visual Design in UX](https://www.nngroup.com/articles/principles-visual-design/) (Nielsen Norman Group). Consistency as a visual principle.
- [Quick Gameplay Thoughts: November 20](https://www.leagueoflegends.com/en-us/news/dev/quick-gameplay-thoughts-nov-20/) (Riot Games, 2020). What had to change in item icons that were hard to read when small.
- [Understanding Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) (W3C). Minimum contrast for icons.
- [Refactoring UI](https://www.refactoringui.com/) (Adam Wathan and Steve Schoger, 2018). Practical tips on icon size and use.
