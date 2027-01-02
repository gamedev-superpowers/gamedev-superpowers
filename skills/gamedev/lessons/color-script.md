# Color scripts and grading

Also called: color script, color grading, teal and orange, lift gamma gain.

Color over time: planning a whole story as a strip of swatches. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-script/

## Symptoms

- levels all look the same
- no emotional arc

## Use it when

Before you light the levels, when all areas look alike, and when a story needs a visible arc. Tools and competitive maps should stay constant.

## Not when

Tools and productivity apps should stay constant.

## Targets and checks

Plot mean L and C over scenes; extremes align with story beats. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Plan a strip with one entry per scene: dominant hue, mean L, mean C. Ensure adjacent scenes differ in at least one by a clear step and the climax holds the extreme.

- **Unity:** Give each area a Volume profile, blend between them with local Volumes, and keep a strip of small screenshots in level order.
- **Unreal:** Give each area a Post Process Volume with a blend radius, and keep a strip of small screenshots in level order.
- **Godot:** Give each area an Environment, tween its values when the player enters, and keep a strip of small screenshots in level order.

## Traps

Applying a heavy filter to hide weak lighting. The same grade for every scene. Grading so that skin turns orange and whites turn cyan.

## In VR

Fade between grades over seconds. A sudden change of the whole view feels like a fault in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Pixar in a Box](https://www.khanacademy.org/computing/pixar) (Khan Academy and Pixar). Color scripts taught by the people who make them.
- [Color grading](https://en.wikipedia.org/wiki/Color_grading) (Wikipedia). What grading is and how it developed.
- [The Art of Journey](https://www.gdcvault.com/play/1017799/) (Matt Nava, 2013). A game that tells its story almost entirely in color shifts.
- [The Art of Firewatch](https://gdcvault.com/play/1023707/The-Art-of) (Jane Ng). Layered color as the look of a whole game.
- [How color scripting conveyed the emotional arcs of Beast Breaker](https://www.gamedeveloper.com/art/how-color-scripting-conveyed-the-emotional-arcs-of-beast-breaker) (Holly Green, interview with Jemma Salume, 2022). The color script of a shipped game, with its goals and what changed on the second pass.

Shipped games:

- **Firewatch**: Break the reference into color layers, silhouettes and story details, then rebuild each with a system artists can tune: a sky built from chosen colors, fog colored by a texture strip, and trees that puff up with distance. [The Art of Firewatch](https://www.youtube.com/watch?v=SdxQ3HlhTE8)
