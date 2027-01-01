# First read, second read

Also called: visual hierarchy, read, glance value.

A picture is a sequence: decide what comes first, second and third. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/first-read/

## Symptoms

- people miss the main thing
- confusing key art

## Use it when

For capsules, key art, boss introductions, menus and any view the player sees for a moment. Reference sheets, inventories and tables have no single first read.

## Not when

Reference sheets and tables have no single first read.

## Targets and checks

Order of prominence at 64 px, 200 px and full size matches first, second, third read.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

State the intended first, second and third read. Rank regions by value contrast times area at low resolution and compare to the intended order.

- **Unity:** Take the shot at capsule size as well as full size with ScreenCapture, and rank the areas by contrast before you add detail.
- **Unreal:** Take the shot with HighResShot, shrink it to capsule size, and compare which area wins at both sizes.
- **Godot:** Save the viewport image, resize it with Image.resize to capsule size, and compare which area wins at both sizes.

## Traps

Making the logo, the title and the hero equally big because all three are important. Hiding a story point in the third read when the viewer needs it in the first.

## In VR

The player chooses where to look, so the first read needs a sound, a light or a movement that turns the head.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Web users judge sites in the blink of an eye](https://www.nature.com/news/2006/060109/full/news060109-13.html) (Nature News on Lindgaard et al., 2006). The 50 ms finding, reported when it came out.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007). Valve designed characters by read: team, class, then weapon and detail.
- [Framed Ink](https://designstudiopress.com/products/framed-ink) (Marcos Mateu-Mestre, 2010). How to plan what a frame says first.
