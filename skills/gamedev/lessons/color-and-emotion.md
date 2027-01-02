# Color and emotion

Also called: color psychology, mood, color coding.

Shared associations are real, and context can overrule them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-and-emotion/

## Symptoms

- wrong mood
- which color means danger

## Use it when

When you choose colors for moods, factions and states, or hear that blue means trust. Do not claim that a hue means the same thing everywhere.

## Not when

Do not claim universal meanings for a hue.

## Targets and checks

Each narrative role maps to one color family with no reuse. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Translate mood words into L, C and hue separately. Establish and reuse an in-work color code for characters and states; keep a table and check for collisions.

- **Unity:** Keep a table of roles and colors in one ScriptableObject, and have a test fail when two roles share a color family.
- **Unreal:** Keep a table of roles and colors in one Data Asset, and have an editor check report two roles with the same color family.
- **Godot:** Keep a table of roles and colors in one Resource, and have a tool script report two roles with the same color family.

## Traps

Choosing the colors of a game from a psychology infographic. Assuming one culture's meaning travels, such as white for weddings or for mourning. Using red for both "enemy" and "health".

## In VR

Color fills the whole view, so its effect is stronger. Move into an intense color over some seconds instead of cutting to it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Universal Patterns in Color-Emotion Associations](https://eprints.whiterose.ac.uk/id/eprint/169496/) (Jonauskaite et al., 2020). The 30-nation study.
- [Pixar in a Box](https://www.khanacademy.org/computing/pixar) (Khan Academy and Pixar). Pixar's free lessons on using color to tell a story.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Mood and light in story pictures.
- [How color scripting conveyed the emotional arcs of Beast Breaker](https://www.gamedeveloper.com/art/how-color-scripting-conveyed-the-emotional-arcs-of-beast-breaker) (Holly Green, interview with Jemma Salume, 2022). How one team gave yellow and magenta a meaning of their own.
