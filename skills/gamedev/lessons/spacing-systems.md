# Spacing systems

Also called: spacing scale, 8pt grid, padding, whitespace.

Stop choosing 13 pixels. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/spacing-systems/

## Symptoms

- spacing feels off
- UI looks homemade

## Use it when

When a screen feels homemade or cramped, and from the first day of a UI kit. Optical corrections of a pixel or two are allowed.

## Not when

Icons and optical corrections may use 1-2 px nudges.

## Targets and checks

Lint: no spacing values outside the token list; inner gap is smaller than outer gap for every group. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use only tokens 4, 8, 12, 16, 24, 32, 48, 64, 96. Nested gaps increase outward by at least one step at each level.

- **Unity:** Define the steps as USS variables in UI Toolkit, or as constants that set Layout Group spacing, and allow no other numbers.
- **Unreal:** Define the steps as named Margin values in one Blueprint function library or data asset, and allow no other numbers in padding.
- **Godot:** Define the steps as constants in the Theme, for separation and margins, and allow no other numbers.

## Traps

Equal space everywhere, so nothing groups. Padding in a card smaller than the gaps inside it. Fixing one place with a `margin-top: 7px`.

## In VR

Space also prevents wrong presses. Give targets for a hand ray or a finger more room than a mouse needs.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Refactoring UI](https://www.refactoringui.com/) (Adam Wathan and Steve Schoger, 2018). Where many programmers learned this.
- [How game developers pick their fonts](https://www.pcgamer.com/how-game-developers-pick-their-fonts/) (Lauren Morton (PC Gamer), 2021). What the interface designer of Backbone weighs besides the font.
- [Grids and spacing](https://m3.material.io/foundations/layout/understanding-layout/spacing) (Material Design 3). An official spacing scale.
- [Proximity Principle in Visual Design](https://www.nngroup.com/articles/gestalt-proximity/) (Nielsen Norman Group). Why inside must be smaller than outside.
