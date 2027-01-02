# Integer pixel scaling

Also called: pixel perfect, Pixel Perfect Camera, integer scaling, nearest neighbor scaling, uneven pixels, pixel art scaling, non-integer scaling, pixel shimmer, integer stretch scale, crisp pixels, viewport stretch mode, pixel snapping.

Keep every texel the same width on screen. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/pixel-scaling/

## Symptoms

- Pixel art shimmers
- Sprite outlines have uneven widths

## Use it when

Use this for low-resolution sprites with deliberate one-pixel outlines.

## Not when

Don't force integer scaling for games that are not pixel art (filtered 3D, high-resolution or vector art). Don't force it when window sizes are unknown and the black bars would be large, as on many phones and ultrawide monitors. Rotated or smoothly scaled sprites and sub-pixel camera moves are part of some looks and conflict with it. In those cases scale to fit with filtering, or render at a larger internal resolution.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Scale factor: whole numbers give even pixels; anything else gives uneven columns.
- Sampling: point filtering, no compression and no mipmaps on the art.
- Camera and sprite positions: fractions of an art pixel make edges crawl even at a whole scale.
- Rotation and scaling of single sprites: breaks the grid unless the game draws at the low resolution first.
- Window and system scaling: a display set to 125% or 150%, or a browser canvas in CSS pixels, scales the finished picture again.

## Targets and checks

Write a function that picks the scale and assert the results for a 320×180 base across common window sizes: 1280×720 gives 4, 1366×768 gives 4, 1920×1080 gives 6, 2560×1440 gives 8, 3440×1440 gives 8. Assert the centred image's offsets are whole pixels. Screenshot a one-pixel-wide line at each size and print the output width of every source column; they must all equal the scale factor. Move the camera by fractional amounts and check nothing shimmers, snapping the camera to whole source pixels if it does. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use nearest sampling. For a viewport that fits the base image, take the floor of the smaller width and height ratios, then center the integer-scaled result.

- **Unity:** URP: add the Pixel Perfect Camera component, set Reference Resolution and Assets Pixels Per Unit to the art, Grid Snapping to Upscale Render Texture and Crop Frame to add the border. Sprites need Filter Mode Point and Compression None.
- **Unreal:** Render to a fixed-size target and present with nearest sampling at whole multiples.
- **Godot:** Project Settings > Display > Window > Stretch: Mode = viewport, Scale Mode = integer. Set Rendering > Textures > Default Texture Filter to Nearest.
- **Web:** Give the canvas the resolution of the art, scale it with CSS to a whole multiple, and set image-rendering: pixelated. Pixels come out uneven when devicePixelRatio is not a whole number, which browser zoom also causes, so choose a size that is a whole number of device pixels for each art pixel. On a 2D canvas that scales while drawing, set imageSmoothingEnabled = false. Phaser: pixelArt: true in the game config. Docs: [Crisp pixel art](https://developer.mozilla.org/en-US/docs/Games/Techniques/Crisp_pixel_art_look).

## Traps

Turning off filtering but still stretching to fill a fractional viewport.

## In VR

Check the final projected size. A tilted world-space panel cannot guarantee integer screen pixels.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Multiple resolutions](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html) (Godot Engine, Integer scaling). See examples of uneven pixel sizes and integer scaling.
- [Pixel Perfect Camera component reference for URP](https://docs.unity3d.com/Manual/urp/2d-pixelperfect-ref.html) (Unity Technologies, Reference Resolution, Grid Snapping and Crop Frame). Walks through integer upscaling, snap-to-pixel cameras and avoiding sub-pixel shimmer.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Section 6.2, Image Texturing (magnification)). Explains nearest-neighbour sampling and why non-integer ratios produce uneven texel footprints.
- [Choosing the resolution of your 2D art assets](https://unity.com/blog/engine-platform/choosing-the-resolution-of-your-2d-art-assets) (Unity, blog). Reference resolutions, pixels per unit and scaling for 2D games.
- [Breaking the NES for Shovel Knight](https://www.gamedeveloper.com/design/breaking-the-nes-for-shovel-knight) (David D'Angelo (Yacht Club Games), 2014). A shipped game that breaks the whole-number rule: 400×240 art shown at 4.5 screen pixels per art pixel at 1080p.

Shipped games:

- **Crawl**: Draw screens only about 150 pixels high and spend the time saved on movement. Few of the in-between frames sit halfway between two poses. Most stay close to the pose before or after, with a smear where the blade travels, so each strike snaps. Sprites are also scaled, rotated and placed off the pixel grid on purpose. [Game Design Deep Dive: Creating the striking pixel art of Crawl](https://www.gamedeveloper.com/design/game-design-deep-dive-creating-the-striking-pixel-art-of-i-crawl-i-)
