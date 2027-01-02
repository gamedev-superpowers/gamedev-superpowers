# Proportion: 60, 30, 10

Also called: 60-30-10, dominance, accent.

The same three colors look cheap or planned, depending on how much of each. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-proportion/

## Symptoms

- accent color does not stand out
- colors look random

## Use it when

For characters, vehicles, levels, menus and factions, when the right colors still look random. Flags, patterns and the pieces of a puzzle follow other rules.

## Not when

Flags, patterns and data graphics follow other rules.

## Targets and checks

Quantize the render to the palette and measure pixel share. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Assign area shares: dominant 55-70%, secondary 20-35%, accent 3-10%. Reserve the accent for one role.

- **Unity:** Measure it: read back a small RenderTexture, assign each pixel to the nearest palette color and count the shares.
- **Unreal:** Measure it: take a screenshot, reduce it to the palette in an editor script or an image tool, and count the shares.
- **Godot:** Measure it: take the viewport image, assign each pixel to the nearest palette color in a tool script and count the shares.

## Traps

Giving every color of a character the same area. Letting the accent creep up to 30%, where it is no longer an accent. Using the accent for decoration and for things the player can use.

## In VR

Count shares over the whole sphere around the player, floor and ceiling included, and not over one framed view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Using Color to Enhance Your Design](https://www.nngroup.com/articles/color-enhance-design/) (Nielsen Norman Group). Using color deliberately in interfaces.
- [Interaction of Color](https://yalebooks.yale.edu/book/9780300179354/interaction-of-color/) (Josef Albers, 1963). Quantity studies: the same colors in different amounts.
- [Refactoring UI](https://www.refactoringui.com/) (Adam Wathan and Steve Schoger, 2018). Practical advice on how many colors an interface really needs.
- [The Philosophy of Faith: A Mirror's Edge Interview](https://www.gamedeveloper.com/design/the-philosophy-of-faith-a-mirror-s-edge-interview) (Game Developer, interview with Nick Channon, 2008). The producer on sparse color and on red as runner vision.
