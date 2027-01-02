# Logos and marks

Also called: logomark, wordmark, favicon, negative space.

Can someone draw it from memory?. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/logos/

## Symptoms

- logo looks amateur
- logo unreadable when small

## Use it when

For the title, the studio mark and the app icon. A ceremonial crest may be complex.

## Not when

Seals and crests for ceremonies may be complex.

## Targets and checks

Recognisable at 16 px; testers can redraw the gist after 5 seconds. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Design in solid black on a square at 512, 64 and 16 px. Maximum 2-3 shapes. Verify inverted and monochrome before adding color. Consider wordmark-only first.

- **Unity:** Check the app icon at every size in Player Settings, and the title over the brightest and darkest screens of the game.
- **Unreal:** Check the icon at every size in the platform settings, and the title over the brightest and darkest screens of the game.
- **Godot:** Check the icon at every size in the export presets, and the title over the brightest and darkest screens of the game.

## Traps

Telling the whole story in one picture. Thin lines and tiny text. Trends that will date it within two years. Starting on the computer.

## In VR

Fix the title in the world, about two meters away, and do not attach it to the head.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Swiss Style](https://en.wikipedia.org/wiki/Swiss_Style_(design)) (Wikipedia). A tradition of strong, simple marks.
- [Store Graphical Assets (Steamworks Documentation)](https://partner.steamgames.com/doc/store/assets/standard) (Valve). The sizes at which your logo has to be readable.
- [Community and Client Icons](https://partner.steamgames.com/doc/store/assets/community) (Steamworks). Where the icon appears without the name.
- [Bauhaus](https://en.wikipedia.org/wiki/Bauhaus) (Wikipedia). Reduction to basic shapes as a way of thinking.
- [A Century of Gestalt Psychology in Visual Perception I](https://pmc.ncbi.nlm.nih.gov/articles/PMC3482144) (Wagemans et al., 2012). Closure and figure-ground, the tools behind clever marks.
