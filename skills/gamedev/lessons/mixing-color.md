# Mixing paint, mixing light

Also called: additive, subtractive, gamma, linear light, CMYK.

Screens add light, paint takes it away, and a plain average does neither. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mixing-color/

## Symptoms

- dark fringe in blur
- muddy gradient

## Use it when

When blurs, gradients or alpha edges show a dark seam, and when you paint textures by hand. Keep an existing tool’s sRGB blending when results have to match it exactly.

## Not when

Matching an existing tool's sRGB blending may be required for parity.

## Targets and checks

50/50 blend of sRGB (255,0,0) and (0,255,0) in linear gives about (188,188,0). Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Blend, blur, resize and composite in linear light. Interpolate UI gradients in OKLab. Never average sRGB bytes.

- **Unity:** Use the Linear color space in Player Settings, and mark data textures as not sRGB, so that blending happens on light.
- **Unreal:** Rendering is linear already. Set the sRGB flag correctly on each texture, and remember that UMG blends in display space.
- **Godot:** Forward+ and Mobile blend 3D in linear light. 2D blends in sRGB unless HDR 2D is on in the project settings.

## Traps

Blurring or resizing in sRGB, which leaves dark fringes between saturated colors. Expecting a digital brush to mix like oil. Adding black to darken a paint color every time.

## In VR

No special rule, but dark fringes around foliage and text are easier to see in a headset, where each pixel is large.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Color Spaces](https://ciechanow.ski/color-spaces/) (Bartosz Ciechanowski, 2019). Light, primaries and gamma, with interactive figures.
- [The Dimensions of Colour](http://www.huevaluechroma.com/) (David Briggs). Additive and subtractive mixing explained in full.
- [Color wheels](https://www.handprint.com/HP/WCL/color13.html) (Bruce MacEvoy, handprint). Why pigment mixing defeats every simple wheel.
- [Linear color space](https://docs.unity.com/en-us/engine/6000.0/manual/materials-and-shaders/graphics-color/color-spaces/linear-color-space/space) (Unity). How one engine turns sRGB textures into light when it reads them, and when to switch that off.
