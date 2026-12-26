# Dithering: ordered, error diffusion and blue noise

Also called: Bayer matrix, Bayer dithering, Floyd-Steinberg, error diffusion, blue noise, dither pattern, dither, screen-door transparency, alpha hash, color banding, debanding, Return of the Obra Dinn, banding.

Trade a few more pixels for more shades, and keep the pattern still when the camera moves. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ordered-dithering/

## Symptoms

- gradients show visible bands in fog, sky or dark scenes
- want a 1-bit or limited-palette look in a 3D game
- dither pattern swims or shimmers when the camera moves
- alpha transparency needs sorting and looks wrong
- LOD switch pops and needs a cross-fade without blending
- banding in gradient
- limited palette looks rough

## Use it when

Use it for hard color limits (1-bit, 4-bit, CGA or Game Boy looks), to hide banding in dark gradients, fog and HDR output (noise of about one step before rounding to 8 bits), and for cheap transparency or LOD cross-fades with no sorting. Do NOT use ordered or error-diffusion dithering to get smooth shades on a high-resolution display that moves: it shimmers when the camera pans, and temporal anti-aliasing then smears it. For banding, add blue noise of about one least-significant bit, or render in higher precision. Run Floyd-Steinberg only on baked images, never per frame.

## Not when

Do not dither to get smooth shading on a modern display: it adds a pattern that shimmers when the camera moves and fights temporal anti-aliasing. If the goal is only to hide banding, add blue or triangular noise of about one step before the final 8-bit rounding, or render in higher precision. If the goal is transparency, try alpha blending with a sort or order-independent technique first. Choose visible dithering only when it is part of the art direction, such as a 1-bit or retro look, and budget time for making it stable.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Where the pattern lives: screen, texture, or a surface around the camera
- Matrix or noise, and its size
- Output resolution and how it is scaled up
- Number of output levels and the palette
- Contrast and detail of the source image before thresholding
- Camera speed, which sets how visible the crawl is
- Supersampling before the threshold or the downsample

## Shipping bar

What a shipped version does that a first working version leaves out: Return of the Obra Dinn renders in 8-bit gray and thresholds to 1 bit in a post pass, with an 8x8 Bayer matrix where shades should be smooth and a 128x128 blue noise field where they should be less ordered. A screen-fixed pattern made moving scenes crawl, so the pattern is moved with the camera's rotation: offset one screen per field of view in one mode, or mapped on a sphere around the camera, thresholded at twice the resolution and filtered down, in the fullscreen mode. It stays pinned under rotation, not translation.

Signs of the first-try version, to look for in a render or a run:
- Shading wriggles and swims as the camera turns, worse when the picture is scaled up
- The pattern stays glued to the screen while surfaces slide under it
- Pattern dots and screen pixels differ slightly in size and make moire
- Each object carries the pattern in texture space, so dot sizes differ and alias with distance

From [Return of the Obra Dinn devlog: dithering](https://forums.tigsource.com/index.php?topic=40832.msg1363742#msg1363742).

## Targets and checks

Render two frames with the camera panned by one pixel and count the output pixels that changed. For an anchored pattern on a flat shaded wall, the changed fraction should be near the fraction of source pixels that changed; a swimming pattern changes most of the dithered pixels (log the fraction, and treat under 5% on a flat wall as a pass). To check banding, render a dark gradient that climbs only 8 of the 255 steps across 1024 pixels, with and without triangular noise of plus or minus one step, and print the longest run of identical values: about 128 without noise, under 40 with it. Average a 64x64 dithered gray patch and assert it is within 1% of the input value. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write a dither post-process with a mode switch: off, Bayer 4x4, Bayer 8x8, blue noise (a tileable 64x64 or 128x128 texture) and, for stills only, Floyd-Steinberg. Input is a float image in 0..1, output is quantized to N levels per channel (N from 2 to 16). Ordered form: out = floor(v * (N - 1) + threshold[x mod S, y mod S]) / (N - 1), with the threshold map in 0..1. Add a toggle that anchors the map to screen pixels or offsets it by an object or world coordinate. Add two debug views: the quantization error, and the difference between two frames with the camera moved by one pixel.

- **Unity:** Shader Graph has a Dither node (screen-space Bayer) for alpha clip and screen-door fades. In Unity 6 URP, the camera Dithering option adds noise before the 8-bit output to reduce banding, and the URP asset Quality section has LOD Cross Fade with a Bayer or Blue Noise dithering type. Dithered looks need Point filtering and a pixel-perfect render scale or the pattern blurs.
- **Unreal:** Materials have the DitherTemporalAA node and a Dithered LOD Transition option, and Masked materials can use dithered opacity; these only look smooth with TAA or TSR running, and look grainy with anti-aliasing off. A 1-bit or palette-dither look is a post process material that thresholds against a Bayer or blue noise texture sampled at screen pixel coordinates.
- **Godot:** BaseMaterial3D Transparency > Alpha Hash is dithered transparency, and Distance Fade has Pixel Dither and Object Dither modes. Project Settings > Rendering > Anti Aliasing > Quality > Use Debanding (Viewport.use_debanding) adds dither to hide banding. For stylized 1-bit looks, run a canvas_item or spatial post-process shader on the screen texture, with the viewport scaled by whole numbers.

## Traps

Dithering in the wrong space: thresholds applied to sRGB-encoded values make the pattern's average brightness wrong, so work in linear light and encode afterwards, or accept the shift on purpose. Using white noise (a fresh random number per pixel) where Bayer or blue noise would do: it clumps and, if redrawn every frame, it twinkles. Scaling a dithered image with filtering or by a fractional factor, which turns the pattern into mush; render at low resolution and upscale by whole numbers with nearest sampling. Running error diffusion every frame: its serial dependency is slow on a GPU and any change boils the whole image after it. Using a blue noise texture that does not tile, which leaves a visible seam every 64 pixels. When hiding banding, adding the noise before tone mapping or before sRGB encoding: there it has to be the very last step before rounding to the display format.

## Variants

Dither methods, oldest or simplest first.

- **Ordered (Bayer matrix)** (1973): Compare each pixel with a small tiled threshold matrix. Cost: One lookup per pixel, fully parallel. Good: Stable between frames, fast, looks deliberate. Watch out: A visible crosshatch, repetitive at low levels.
- **Error diffusion (Floyd-Steinberg)** (1976): Round a pixel and push the error to its unvisited neighbors. Cost: Serial pass over the image. Good: Best look on still images. Watch out: Boils when the image changes; cannot run per pixel in parallel.
- **Blue noise mask** (1993): Compare with a precomputed texture whose noise has no low frequencies. Cost: One texture read. Good: No grid, no clumps, as cheap as ordered. Watch out: Needs a tileable texture; looks grainy at low levels.
- **Arbitrary-palette ordered dither** (2011): Mix the two or three nearest palette colors with a threshold map when levels are not evenly spaced. Cost: A few palette searches per pixel. Good: Works with fixed console palettes and stays stable. Watch out: Slower than uniform quantization.

## In VR

A pattern fixed to the display swims against the world every time the head moves, and the dots are tiny in a headset. Anchor the pattern to the world or the object, make each dot several display pixels wide, and prefer dithered transparency only with MSAA or TAA on, since stereo shimmer is very visible.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Ditherpunk: the article I wish I had about monochrome image dithering](https://surma.dev/things/ditherpunk/) (Surma, 2021). The clearest walk through thresholding, white noise, Bayer, blue noise and error diffusion with working code and side-by-side images, built around how Obra Dinn does it.
- [Return of the Obra Dinn devlog: dithering](https://forums.tigsource.com/index.php?topic=40832.msg1363742#msg1363742) (Lucas Pope, 2017). The game developer's own account: an 8x8 Bayer matrix and a 128x128 blue noise field, why a fixed screen pattern swims under camera motion, and the compromises made to hold it still. The forum may refuse automated fetches; it opens in a normal browser.
- [Free blue noise textures](https://momentsingraphics.de/BlueNoise.html) (Christoph Peters, 2016). Ready-made tileable blue noise textures, the void-and-cluster method that makes them, and where they help in a renderer.
- [Banding in Games: A Noisy Rant](http://loopit.dk/banding_in_games.pdf) (Mikkel Gjoel, 2016). Where banding in 8-bit games comes from and how a small triangular noise before the final rounding removes it.
- [Dithering part three: real world 2D quantization dithering](https://www.bartwronski.com/2016/10/30/dithering-part-three-real-world-2d-quantization-dithering/) (Bart Wronski, 2016). Compares ordered, blue-noise and error-diffusion dithers for real image quantization, with the cost and the artefacts of each.
- [Joel Yliluoma's arbitrary-palette positional dithering algorithm](https://bisqwit.iki.fi/story/howto/dither/jy/) (Joel Yliluoma, 2011). How to do ordered dithering when the palette is not evenly spaced, such as the fixed colors of old consoles, and why it stays stable between frames.
- [Dither node](https://docs.unity3d.com/Packages/com.unity.shadergraph@17.0/manual/Dither-Node.html) (Unity Technologies, 2024). The built-in screen-space Bayer dither, used both to hide banding and to fake transparency on opaque objects.
- [Standard Material 3D and ORM Material 3D: Alpha Hash](https://docs.godotengine.org/en/stable/tutorials/3d/standard_material_3d.html#transparency) (Godot contributors, 2025). Godot's dithered transparency mode, which is all-or-nothing per pixel but needs no sorting and still casts shadows.
- [Ordered dithering](https://en.wikipedia.org/wiki/Ordered_dithering) (Wikipedia). How the ordered matrix works.
- [The Pixel Art Tutorial](https://pixeljoint.com/forum/forum_posts.asp?TID=11299) (Cure, Pixel Joint, 2010). When dithering helps and when it hurts.
- [Pixel Art Tutorials](https://lospec.com/pixel-art-tutorials) (Lospec). More techniques and examples.

Shipped games:

- **INSIDE**: Playdead added triangular blue noise before writing to 8-bit buffers, in the lighting, final, transparent and post passes. Volumetric light uses about three jittered samples per pixel at half resolution, only inside the light and fog volumes, and temporal anti-aliasing soaks up the noise. [Low Complexity, High Fidelity - INSIDE Rendering](https://www.gdcvault.com/play/1023002/Low-Complexity-High-Fidelity-INSIDE)
- **Return of the Obra Dinn**: Map the dither pattern onto a sphere around the camera so that it stays on the scene as the view turns, then threshold at twice the resolution and downsample to control the aliasing. An 8×8 Bayer matrix and 128×128 blue noise serve different surfaces. [Return of the Obra Dinn devlog: dithering](https://forums.tigsource.com/index.php?topic=40832.msg1363742#msg1363742)
