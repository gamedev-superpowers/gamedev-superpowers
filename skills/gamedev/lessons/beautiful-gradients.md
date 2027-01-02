# Gradients that glow

Also called: gradient, dead zone, banding, interpolation.

The gray dead zone, and how to route around it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/beautiful-gradients/

## Symptoms

- gray middle in gradient
- gradient looks cheap
- banding

## Use it when

For skies, ramps, health bars, menus and particle color over life. Scales for data need steady lightness first.

## Not when

Data color scales need monotonic lightness first.

## Targets and checks

Chroma at the midpoint is at least 70% of the mean of the ends. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Interpolate gradients with "in oklch shorter hue" or add a mid stop off the straight path. Include 15-40 degrees of hue shift across a lightness ramp. Add 1-2 levels of noise on dark ramps.

- **Unity:** Set a Gradient to the Perceptual blend mode, or add a key by hand in the middle. Turn on dithering on the camera against banding.
- **Unreal:** Add a middle key to the Curve Linear Color or Color Atlas by hand, off the straight path. Film grain or dither hides bands.
- **Godot:** Set the Gradient’s interpolation color space to OKLab, or add a middle point. Turn on Use Debanding for the viewport.

## Traps

Purple-to-blue on everything, the house style of generated websites. Gradients on every surface. A rainbow because the long way round was chosen by accident.

## In VR

Bands in a dark sky are easy to see in a headset. Dither the sky, and check it on the device.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Make Beautiful Gradients in CSS](https://www.joshwcomeau.com/css/make-beautiful-gradients/) (Josh W. Comeau, 2022). The dead zone explained, with a generator.
- [A perceptual color space for image processing](https://bottosson.github.io/posts/oklab/) (Björn Ottosson, 2020). Why interpolation in OKLab looks smoother.
- [Palettes from cosines](https://iquilezles.org/articles/palettes/) (Inigo Quilez). Cosine palettes for procedural gradients.
- [Pixelblog 1: Color Palettes](https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes) (Raymond Schlitter (Slynyrd), 2018). How far a working pixel artist shifts the hue between the colors of a ramp.
