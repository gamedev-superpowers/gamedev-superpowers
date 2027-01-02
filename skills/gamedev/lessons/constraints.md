# Constraints make style

Also called: limited palette, constraints, low poly, 1-bit.

Four colors will teach you more than four million. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/constraints/

## Symptoms

- I cannot draw but need game art
- art looks inconsistent

## Use it when

When you cannot draw and need game art, when the art is uneven, and in jams. Drop a limit as soon as it stops people from reading the game.

## Not when

Drop a limit that blocks readability or accessibility.

## Targets and checks

Every asset passes the limits; no exceptions in the first milestone. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Propose 3-5 hard limits matched to team skill (palette size, shape set, outline rule, resolution). Encode as lint rules or import settings.

- **Unity:** Enforce the limit in the project: one palette texture for all materials, a fixed RenderTexture resolution, or one shader for everything.
- **Unreal:** Enforce the limit in the project: one palette texture and one master material, or a fixed screen percentage with nearest upscaling.
- **Godot:** Enforce the limit in the project: one palette texture for all materials, or a small viewport size with integer scaling.

## Traps

Adding "just one more" color. A limit that hides the message. Changing rules mid-project.

## In VR

Limits on triangles, materials and real-time lights are given on standalone headsets. Choose a look that wants them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Steal Like an Artist](https://openlibrary.org/works/OL16489931W) (Austin Kleon, 2012). "Creativity is subtraction", a short chapter.
- [Palette List](https://lospec.com/palette-list) (Lospec, ongoing). Palettes built around hard limits.
- [The Art of The Witness](https://gdcvault.com/play/1020552/The-Art-of-The-Witness) (Luis Antonio, 2014). A small team that chose simplicity.
- [Classic Game Postmortem - Another World](https://www.youtube.com/watch?v=JFaOYYSxSEA) (Eric Chahi, 2011). Sixteen colors, and a palette that took a week.
  - Verified fact: The first palette took a full week, and the skin color of the hero is also used for the sunset.
- [Return of the Obra Dinn](https://en.wikipedia.org/wiki/Return_of_the_Obra_Dinn) (Wikipedia). A limit chosen freely, decades after the machines that had it.
  - Verified fact: Its 1-bit look is inspired by games on early Macintosh computers.
- [Game Boy](https://en.wikipedia.org/wiki/Game_Boy) (Wikipedia). The screen behind the four greens.
  - Verified fact: The screen shows four shades.
