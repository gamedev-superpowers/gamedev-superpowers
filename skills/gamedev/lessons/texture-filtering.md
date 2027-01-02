# Texture filtering

Also called: texture_filter, point sampling, blurry pixel art, bilinear filtering, trilinear filtering, anisotropic filtering, AF, nearest vs linear, sampler state, pixelated textures, Filter Mode Point, nearest neighbor.

How a picture looks when it changes size. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/texture-filtering/

## Symptoms

- pixel art looks blurry
- textures look blocky up close
- floors smear at grazing angles

## Use it when

Check it on every import, because most engines default to linear and turn pixel art into a blur. Use nearest also for textures that store data, such as IDs or lookup tables, where a mix of two values means nothing.

## Not when

Do not change filter settings on textures that already look right. Check them where they are wrong: pixel art often arrives with the default linear filter and goes blurry, so set point (nearest) with no mipmaps and no compression. Do not use nearest for painted or photographic 3D textures; distant shimmer there is a mipmap and anisotropic filtering job, not a filter-mode job. Do not blame the filter for pixel art that shimmers while moving; snap the position to the art grid. For a fractional scale, draw at the whole number below with nearest, then stretch.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Filter mode: sharp squares or smooth blends when the texture is enlarged.
- Mipmaps: stop sparkle when it is shrunk.
- Anisotropic filtering: keeps slanted floors sharp.
- Compression: dirt and blocks around pixel art, whatever the filter.
- Scale: a fraction of a whole number gives uneven pixels with nearest.
- Position: a sprite between two pixels shimmers as it moves.
- Render resolution or an upscaler: softens the whole frame, not one texture.

## Targets and checks

Print the filter mode, mipmap and compression setting of each pixel-art texture and assert point, off, none. Screenshot the sprite at 5x and at 5.5x and assert at 5x each source pixel is a block of equal size and the set of colors in the screenshot is a subset of the source palette (no blended colors). Move the sprite in 0.1 px steps for 2 s and assert no new colors appear. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose the filter per texture. For pixel art use nearest, no mipmaps, no compression, and scale by whole numbers. For painted or photographed textures use linear with mipmaps, blended between levels (trilinear). On floors, roads and walls seen at a slant add anisotropic filtering, starting at 8x. When pixel art must scale by a fraction, draw it at the whole number below with nearest, then stretch the result with linear.

- **Unity:** Texture import: Filter Mode Point / Bilinear / Trilinear, Aniso Level; for pixel art also Compression None and mips off.
- **Unreal:** Texture Group '2D Pixels (unfiltered)' or Filter = Nearest; anisotropy via r.MaxAnisotropy and the sampler.
- **Godot:** CanvasItem.texture_filter = NEAREST (project default under rendering/textures/canvas_textures); 3D: BaseMaterial3D.texture_filter.

## Traps

Mixing pixel art of different scales on one screen. Moving the sprite by fractions of a pixel and blaming the filter for the shimmer; round the position to the art's own grid. Expecting linear filtering to calm a distant floor, when that is the job of mipmaps. Compressing pixel art as if it were a photo, which adds colored dirt around edges.

## In VR

Floors and walls are seen at grazing angles all the time in VR; use anisotropic filtering (8x–16x) on them. Nearest filtering shimmers badly with head motion.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Textures](https://learnopengl.com/Getting-started/Textures) (Joey de Vries). Nearest, linear and mipmapped sampling side by side, with pictures and the code that switches between them.
- [Fundamentals of Texture Mapping and Image Warping](https://www.cs.cmu.edu/~ph/texfund/texfund.pdf) (Paul S. Heckbert, 1989). Why texture sampling is a resampling problem, and how point, bilinear and elliptical filters (the basis of anisotropic filtering) relate.
- [Survey of Texture Mapping](https://doi.org/10.1109/MCG.1986.276672) (Paul S. Heckbert, 1986). Short overview of the mapping and filtering choices.
- [Physically Based Rendering, 4th ed.](https://pbr-book.org/) (Pharr, Jakob, Humphreys, 2023, Texture sampling and antialiasing (Ch. 10 Textures and Materials)). Rigorous treatment of filter footprints and ray differentials.
- [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf) (Chris Green, 2007). Store a distance field in a low-res texture's alpha, then alpha-test it: sharp text and decals from tiny textures, plus cheap outlines and glows.
- [Remaking Celeste's Lighting](https://noelberry.ca/posts/celeste_lighting/) (Noel Berry, 2017). One of the makers of Celeste gives the size the game is drawn at, 320 by 180, and rebuilds its lights at that size.

Shipped games:

- **Team Fortress 2**: Valve stored a signed distance field in one 8-bit channel and alpha-tested it at 0.5, which gives sharp text and decals from small textures: 128×128 for a sign in Team Fortress 2. That simple form runs on any GPU with alpha testing. Soft edges, outlines and glows need a few more pixel shader instructions. [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf)
