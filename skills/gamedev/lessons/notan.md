# Notan: the two-value design

Also called: notan, massing, two-value study, thumbnail.

If it works in black and white, the hard part is done. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/notan/

## Symptoms

- scattered composition
- no strong design

## Use it when

At the sketch stage of key art, levels and character casts, and when a design feels scattered. It tells you nothing about color or mood. Patterns, camouflage and crowds may want the dark spread evenly.

## Not when

Pattern design may want even scatter.

## Targets and checks

Largest dark region covers at least 40% of all dark pixels. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Threshold the image at its median lightness and at plus or minus 0.1. Count connected dark regions above 1% of area. Aim for 1 to 4 dominant regions with unequal sizes.

- **Unity:** Add a full screen pass in URP or HDRP that thresholds luminance, with the threshold on a slider, and look at common views through it.
- **Unreal:** Make a Post Process Material that compares scene luminance with a scalar parameter and returns black or white.
- **Godot:** Use a full screen ColorRect with a shader that reads the screen texture and applies step() to its luminance.

## Traps

Splitting the picture half and half, so that neither side leads. Keeping every object apart because they are separate objects. Drawing outlines, when the exercise is about areas. Losing the hero inside the dark mass: somewhere the outline has to stand against the light.

## In VR

Threshold the views from the spots where players stand and wait. While they walk, the masses change too fast to matter.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Composition](https://www.gutenberg.org/ebooks/45410) (Arthur Wesley Dow, 1899). The original textbook, free, with dozens of notan exercises.
- [Connecting Visuals to Gameplay at Valve](https://cdn.fastly.steamstatic.com/apps/valve/2008/MIGS08_ConnectingVisualsToGameplay.pdf) (Jason Mitchell, 2008, Pages 16 to 18). Solving the design of a character with its silhouette alone.
- [Notan](https://en.wikipedia.org/wiki/Notan) (Wikipedia). Where the word comes from.
- [Pyle as a Picture Maker](https://www.illustrationhistory.org/essays/pyle-as-a-picture-maker) (Illustration History, Norman Rockwell Museum). How Howard Pyle worked through many small sketches before a painting.

Shipped games:

- **Darkest Dungeon**: Write a creative direction that does not depend on taste, then test art, camera, voice, features and trailers against it and cut what it does not need. [A Torch in the Dark: Using Creative Direction to Light The Darkest Dungeon](https://www.youtube.com/watch?v=k4ETK1C1KNs)
