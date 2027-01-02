# Why HSL lies to you

Also called: OKLCH, OKLab, HSL, perceptual uniformity, gamut.

Equal numbers should look equal, and in HSL they don't. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/perceptual-color-spaces/

## Symptoms

- generated palette looks uneven
- yellow is too bright

## Use it when

For generated palettes, team colors, rarities, ramps and themes in code. Mix light in linear RGB instead: these spaces are for choosing colors, not for physics.

## Not when

Physical light mixing belongs in linear RGB.

## Targets and checks

Category colors share L within 0.03; ramp steps have even delta L. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate palettes and ramps in OKLCH. For out-of-gamut results, reduce C at fixed L and H until in sRGB. Do not use HSL lighten/darken.

- **Unity:** Gradient has a Perceptual blend mode that interpolates in Oklab. For palettes, write the short OKLab conversion in C# or HLSL.
- **Unreal:** Convert OKLab to linear RGB in a Material Function or an editor utility, and feed the result to parameters. The built-in HSV nodes are not perceptual.
- **Godot:** Use Color.from_ok_hsl, and set a Gradient’s interpolation color space to OKLab.

## Traps

Building a theme with `lighten(10%)` in HSL. Assuming OKLCH picks beautiful colors; it only makes the numbers honest. Clipping out-of-range RGB.

## In VR

Even lightness matters more here, because one glaring label in a dark scene fills the view with glare.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/) (Björn Ottosson, 2020). The original post, with the reasoning and a few lines of code.
- [Okhsv and Okhsl: two color spaces for color picking](https://bottosson.github.io/posts/colorpicker/) (Björn Ottosson, 2021). Turning OKLab into friendly sliders.
- [Color Spaces](https://ciechanow.ski/color-spaces/) (Bartosz Ciechanowski, 2019). Beautiful interactive explanation of what a color space is.
