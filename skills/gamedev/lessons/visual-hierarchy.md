# Visual hierarchy

Also called: hierarchy, emphasis, scale.

Rank things by importance, then make the ranking visible. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/visual-hierarchy/

## Symptoms

- flat design
- do not know where to look on the page

## Use it when

For loot cards, menus, HUDs, capsules and shop screens, whenever people read everything to find one thing. The rows of a reference table need even weight.

## Not when

Reference tables need even weight in the body.

## Targets and checks

Five-second test: users name the level-1 element first. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Rank elements 1 to 3. Use at most three text levels, each step clearly visible in size, weight or lightness (no fixed ratio is proven; check with a blurred screenshot). De-emphasize secondary before emphasizing primary.

- **Unity:** Define three text styles as TextMesh Pro style sheet entries, or as USS classes in UI Toolkit, and forbid sizes typed by hand.
- **Unreal:** Define three text styles as Data Assets for CommonUI’s CommonTextStyle, and forbid sizes typed by hand in widgets.
- **Godot:** Define three text styles as Theme type variations of Label, and forbid font size overrides on single nodes.

## Traps

Everything bold. Six text sizes that are all close together. Labels that are louder than the values they describe. Making the first thing louder each time the rest gets louder.

## In VR

Size in degrees of view counts, not pixels. Place the first item straight ahead, a little below eye level, because looking up tires the neck.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Visual Hierarchy in UX](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/) (Nielsen Norman Group). Clear definitions with examples.
- [5 Principles of Visual Design in UX](https://www.nngroup.com/articles/principles-visual-design/) (Nielsen Norman Group). Scale, hierarchy, balance, contrast and Gestalt in one page.
- [Refactoring UI](https://www.refactoringui.com/) (Adam Wathan and Steve Schoger, 2018). "Hierarchy is everything", with concrete tactics.
- ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8) (Zach Bohn (Santa Monica Studio), 2023). How the team gave Kratos room and arranged the menus around him.

Shipped games:

- **God of War Ragnarök**: Santa Monica rebuilt most of the UI code, set a minimum body font size, built dynamic layouts for text scaling and translation, moved icons into one custom font and reworked menus where playtests showed players lost. ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8)
