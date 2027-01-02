# Hue, value, chroma

Also called: hue, value, chroma, saturation, Munsell, HSL.

Every color is three separate decisions. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hue-value-chroma/

## Symptoms

- color looks wrong
- too saturated

## Use it when

Whenever somebody says a color is wrong. Name which of the three is off before anyone moves a slider. Colors that already mean something in the game, such as a team color, stay as they are.

## Not when

Brand colors with fixed values are not adjustable.

## Targets and checks

Before/after differ in one channel by a stated amount. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Specify and adjust colors in OKLCH. When correcting, change exactly one of L, C or H and name which.

- **Unity:** The color picker offers HSV, whose V is not perceived lightness. Convert to OKLCH in a small helper when you compare two colors.
- **Unreal:** The color picker works in linear RGB and HSV, whose V is not perceived lightness. Convert to OKLCH when you compare two colors.
- **Godot:** The ColorPicker has an OKHSL mode, and Color has ok_hsl_h, ok_hsl_s and ok_hsl_l, so one of the three can change alone.

## Traps

Saying "darker" when you mean "less gray". Darkening a color by adding black only, which also kills chroma. Assuming equal slider values give equal strength in every hue.

## In VR

Check vivid colors on the device: headset panels cover different color ranges and lens edges add fringes to strong contrasts.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Munsell color system](https://en.wikipedia.org/wiki/Munsell_color_system) (Wikipedia). The system that gave painters hue, value and chroma.
- [The Dimensions of Colour](http://www.huevaluechroma.com/) (David Briggs). The most thorough free text on the dimensions of color.
- [Color and Light: A Guide for the Realist Painter](https://gurneyjourney.blogspot.com/) (James Gurney, 2010). Color for painters, in plain words with many examples.
- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve, Value gradient; Value patterning). Why the artists of a shipped game settle value before color.
