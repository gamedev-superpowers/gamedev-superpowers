# Building a palette

Also called: palette, ramp, swatches, design tokens.

From a mood to eight usable colors, in six steps. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/palette-building/

## Symptoms

- need a color palette
- palette looks flat

## Use it when

At the start of a game, an area or a character, before textures are painted. For a tiny pixel-art palette, start from the ramps lesson.

## Not when

Do not exceed two accent hues without a stated need.

## Targets and checks

Text pairs reach 4.5:1; scene reads in grayscale. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Output: 6-7 step ramp in the dominant hue (L 0.18 to 0.96, hue shift about 20 degrees toward 270 in darks and 90 in lights), 3 tinted neutrals at C 0.01-0.02, 1 accent. Name by role.

- **Unity:** Keep the palette as a color preset library, and give shared materials references to role-named colors in one ScriptableObject.
- **Unreal:** Save the palette in the color picker’s theme bar and in one Material Parameter Collection with names by role.
- **Godot:** Save the palette as presets in the ColorPicker and as one Resource or Theme with names by role.

## Traps

Starting with a random palette generator and forcing the picture to obey. Too many hues and too few values. No near-black or near-white, so text has nowhere to live.

## In VR

Leave out pure white and pure black for large surfaces: white glares, and black smears on some OLED panels.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Pixelblog 1: Color Palettes](https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes) (Raymond Schlitter (Slynyrd), 2018). A step-by-step palette method from pixel art, usable anywhere.
- [Palette List](https://lospec.com/palette-list) (Lospec, ongoing). Thousands of palettes to study and take apart.
- [Palettes from cosines](https://iquilezles.org/articles/palettes/) (Inigo Quilez). A compact formula for generating palettes in code.
- [From Mask to Palette](https://gurneyjourney.blogspot.com/2008/02/from-mask-to-palette.html) (James Gurney, 2008). Building strings of paint from a mask.
- [Dota 2 Workshop — Character Art Guide](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) (Valve, Color and saturation; Color mixing). New colors come only from mixtures of the first three.
