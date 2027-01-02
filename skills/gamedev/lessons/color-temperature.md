# Warm and cool

Also called: warm, cool, color temperature, chromatic gray.

Warm or cool is a comparison, and it can separate without an outline. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/color-temperature/

## Symptoms

- grays look dead
- flat neutral design

## Use it when

When grays look dead, when a character needs to separate without an outline, and when you set key and fill lights. Do not let temperature alone carry a meaning.

## Not when

Do not encode meaning in temperature alone.

## Targets and checks

Delta L under 0.02 and visible separation at normal zoom. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Create low-key separation by shifting hue at constant L and low C: warm (h 40-90) for lit or primary surfaces, cool (h 220-280) for shadow or secondary ones.

- **Unity:** Turn on Color Temperature for lights and set kelvin per light, then lean the ambient light the other way.
- **Unreal:** Turn on Use Temperature on lights and set kelvin, then tint the Sky Light the other way. Leave the post process white balance alone while you do it.
- **Godot:** Set light_temperature on lights, which works with physical light units, or tint light_color, and lean the ambient color the other way.

## Traps

Memorizing "warm = near" as a law. Painting every shadow blue. Mixing up light bulbs and colors: a "6500 K" lamp has a higher physical temperature and looks cooler.

## In VR

Small temperature shifts separate planes without the glare of strong value contrast, which helps over long sessions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Color temperature](https://www.handprint.com/HP/WCL/color12.html) (Bruce MacEvoy, handprint). Where the warm and cool idea comes from, and what holds up.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Temperature of light and shadow in practice.
- [Color and Light: How To Paint Under Different Light Sources](https://drawpaintacademy.com/how-to-paint-under-different-light-sources/) (Dan Scott, Draw Paint Academy). Paintings compared under different light sources.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007, Sections 3 and 4). Shadows that go to cool instead of black, and a warm base against a cool one.
