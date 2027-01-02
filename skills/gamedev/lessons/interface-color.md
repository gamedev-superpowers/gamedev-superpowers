# Color systems for interfaces

Also called: design tokens, semantic color, dark mode, neutrals.

Lots of grays, one accent, and a few colors with a meaning. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/interface-color/

## Symptoms

- UI colors look random
- dark mode looks bad

## Use it when

From the first UI kit, when menus look random, and when you add a dark theme or a second faction theme. A promotion screen may add its own colors.

## Not when

Marketing pages may add campaign colors on top.

## Targets and checks

No raw color values in components; contrast passes in both themes. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Tokens: 9-10 neutrals (C 0.005-0.02 tinted), 5-9 primary steps, 4 semantic hues with 3 steps each. Components use role tokens only. Dark theme remaps roles; surfaces L 0.18-0.28; accents C reduced by 10-20%.

- **Unity:** Name colors by role as USS variables or in one ScriptableObject, and let components read only the role.
- **Unreal:** Name colors by role in one Data Asset or a Material Parameter Collection for widgets, and let components read only the role.
- **Godot:** Name colors by role in the Theme, and swap the Theme for another look. Components read only the role.

## Traps

Five accent colors in one screen. A pure black dark theme with fully saturated accents. A color used for both decoration and warnings.

## In VR

Prefer dark panels with light text, and avoid pure white areas, which glare close to the eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Color system](https://m3.material.io/styles/color/overview) (Material Design 3). A fully worked role-based system.
- [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc) (Dino Ignacio (Visceral Games), 2013, From 10:48). Blue means usable, red means locked, amber means scenery.
- [Atlus Reveals Design Secrets Behind Persona 5's Distinctive UI](https://www.siliconera.com/atlus-reveals-design-secrets-behind-persona-5s-distinctive-ui/) (Siliconera, 2017). One loud color, and what replaces the others.
- [Refactoring UI](https://www.refactoringui.com/) (Adam Wathan and Steve Schoger, 2018). How many colors you really need.
- [Okhsv and Okhsl: two color spaces for color picking](https://bottosson.github.io/posts/colorpicker/) (Björn Ottosson, 2021). Even steps for ramps.
- [Understanding Success Criterion 1.4.1: Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) (W3C). Never rely on color alone.

Shipped games:

- **Dead Space**: Put health on the character's back and menus in the world, under fixed rules: the character stays on one side, important items stay low enough to be seen, and each color means one thing. [Crafting Destruction: The Evolution of the Dead Space User Interface](https://www.youtube.com/watch?v=pXGWJRV1Zoc)
