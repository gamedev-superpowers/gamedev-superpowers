# HDR rendering and bloom

Also called: glow, HDR, high dynamic range, Kawase blur, emissive glow, bloom threshold, WorldEnvironment glow, overexposed glow, lens glow, convolution bloom, Gaussian blur bloom, bloom post-processing.

Keep light brighter than white, then let it glow. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hdr-bloom/

## Symptoms

- bright lights and the sun do not glow
- bloom makes the whole image washed out or foggy
- bright pixels flicker or sparkle with bloom on
- bloom looks like a hard-edged halo or pops on and off
- lights look the same brightness as white walls

## Use it when

Use HDR rendering in any 3D game with real lighting, emissive materials, sun or sky: it is the base for tone mapping, exposure and physically based lights. Use bloom when bright sources should feel bright: sun and sky, fire, neon, magic, lasers, specular glints on wet surfaces, and the transition into white-out flashes. Skip bloom when the art style is flat, crisp or pixel-perfect, when a bright area is the result of clipped values rather than real light, or on a very weak GPU where a full-screen mip chain costs more than the effect is worth. In a 2D game you can fake the same look with additive glow sprites. If only a few objects should glow, give them emissive values above 1 and keep the global intensity low.

## Not when

Do not turn up bloom to fix flat or dull lighting; fix exposure and lighting first. Do not bloom a clipped LDR image, where every white pixel glows the same. Skip it for pixel art and crisp UI-heavy looks, and where a few additive sprites for the sun or a laser are cheaper. If only emissive objects should glow, keep the global mix at 5 to 15 percent and give those materials values above 1 instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Emissive and light values: nothing glows until the scene holds values above white.
- Exposure: the same lamp blooms or not depending on it.
- Buffer format: 8-bit or 10-bit targets clip the lamp to the level of paper.
- Mix strength: how much glow, and how milky the image gets.
- Number of levels: how wide the glow reaches.
- Threshold and knee: which pixels glow, at the price of popping.
- First-level weighting and anti-aliasing: flicker from single hot pixels.
- Tone curve: how white the core of the lamp looks.

## Shipping bar

What a shipped version does that a first working version leaves out: Call of Duty: Advanced Warfare feeds bloom the unthresholded HDR color, downsamples with a 13-fetch filter (36 texels) instead of a single bilinear fetch, weights bright samples down by luma only on the first downsample and in separate blocks of four (a partial Karis average), then upsamples one level at a time with a 3x3 tent filter, summing as it goes, over 6 R11G11B10 mips.

Signs of the first-try version, to look for in a render or a run:
- A small bright object that moves makes the glow pulse or flicker from frame to frame: compare consecutive frames of a slow pan
- Only pixels above a hard cutoff glow, so a surface that crosses the cutoff switches its halo on and off
- The wide glow is blocky or shows the grid of a low level, the sign of upsampling a small mip straight to full size

Measured cost: 0.35 ms for bloom on Xbox One, as reported in the 2014 talk.

From [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare).

## Targets and checks

Read back the HDR buffer (or a 1x1 downsample) and log the maximum luminance and the fraction of pixels above 1.0; a scene with a visible sun should have a maximum far above 1, otherwise bloom has nothing to work with. Compare screenshots with bloom on and off: with intensity 0 the output must equal the baseline exactly, and with the mix blend a flat gray image must not change and the mean of a real frame should change by less than about 2 percent. Blink a single pixel of value 10000 on and off and log the brightest bloom pixel: the weighting should cut that peak to about a third. Time the pass with a GPU timer and compare it with your budget. For scale: 0.35 ms on Xbox One in Call of Duty: Advanced Warfare (2014). Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add an HDR bloom pass before tone mapping. Render the scene to an RGBA16F or R11G11B10F target. Downsample it through 6 mips with the 13-tap filter (weights 0.125 center, 0.0625 and 0.03125 rings), weighting the first level by 1 / (1 + luma) to suppress fireflies. Upsample from the smallest mip with a 3x3 tent filter, adding each level into the next with a radius of 1 texel, and divide the final sum by the number of levels. Composite: color = mix(scene, bloom, 0.15), useful range 0.05 to 0.3. Expose intensity, a soft threshold (0 by default) and a tint. Add a debug view that shows the bloom texture alone and a log of the maximum scene luminance and the pass time.

- **Unity:** URP: turn on HDR in the URP Asset (Quality > HDR, HDR Precision 32 bit by default, 64 bit if you see banding) and add a Bloom override to a Volume. Properties: Threshold (default 0.9, in gamma space), Intensity (default 0, so nothing happens until you raise it), Scatter (0.7), Tint, Clamp (65472), High Quality Filtering, Downscale, Max Iterations (6) and Lens Dirt. Newer Unity 6 versions add Filter (Gaussian, or the cheaper Dual and Kawase). URP adds the bloom to the image, so a high Intensity brightens everything. HDRP: Bloom override with Threshold, Intensity, Scatter, Tint, Lens Dirt, and advanced Resolution (Quarter or Half), High Quality Prefiltering and High Quality Filtering.
- **Unreal:** Post Process Volume > Bloom. Method is Standard (a six-level chain, with per-level Size and Tint) or Convolution (a texture kernel, for cinematics and high end). A Threshold of -1 lets every pixel contribute, which gives the thresholdless look and is the default in UE5; older projects may still carry 1. Intensity and the Dirt Mask are on the same panel. Scene color is already HDR in UE5, so emissive materials with values above 1 glow; judge bloom after setting exposure.
- **Godot:** WorldEnvironment > Environment > Glow: glow_enabled, glow_intensity (0.3), glow_strength (1.0), glow_bloom (0.0, adds bloom from the whole image), glow_blend_mode (Screen by default, plus Additive, Softlight, Replace and Mix), glow_levels/1 to /7 (which mips contribute), glow_hdr_threshold (1.0), glow_hdr_scale (2.0) and glow_hdr_luminance_cap (12.0). Forward+ and Mobile only for the full set, and Mobile stores little above white unless Viewport hdr_2d is on, so lower the threshold there; the Compatibility renderer has a simpler glow since 4.3 with fixed Screen blend. For 2D glow enable Viewport use_hdr_2d (4.2+, Forward+ and Mobile).

## Traps

Applying bloom after tone mapping, when values are already clamped, so only white pixels glow and the effect looks like gray fog. Adding bloom on top (scene + bloom) instead of mixing, so turning it up brightens the whole image and washes out contrast. Adding the levels without dividing by how many there are, which lights up plain walls too. A hard threshold with no soft knee, so glow pops on and off as objects cross it. Too few mips or full-resolution passes, so the glow is tiny or costs milliseconds. No firefly protection, so one specular pixel flickers into a screen-wide flash. Bloom after UI composition, so the UI glows too.

## Variants

Ways to blur the bright parts of the image, from cheapest to most flexible.

- **Kawase blur** (2003): Repeat a four-tap blur with growing offsets, using the GPU's bilinear filter to average more pixels per tap. Cost: A handful of cheap passes at reduced resolution.. Good: Fast, no large kernels, easy on old hardware.. Watch out: Passes and offsets are tuned by eye; glow shape is less controllable..
- **Threshold plus separable Gaussian** (2004): Extract the bright pixels, blur them horizontally then vertically at reduced resolution, and add them back. Cost: Two passes per blur at 1/4 resolution plus a bright pass.. Good: Simple, art-directable through the threshold, runs anywhere.. Watch out: A wide glow needs a large kernel or many iterations; the threshold can pop..
- **Downsample and upsample mip chain** (2014): Filter down through half-size mips and add the tent-filtered levels back up, with no threshold and a low blend strength. Cost: About 12 small passes, cheap because the mips shrink fast.. Good: Wide, smooth, energy-conserving glow with no pop.. Watch out: Less control over the glow shape; needs firefly protection..

## In VR

Bloom is a full-screen pass per eye, so a six-mip chain doubles in cost and is memory-bandwidth heavy on mobile GPUs. On standalone headsets use few mips at low resolution or skip it and use emissive sprites. Make sure the effect runs for both eyes (single-pass stereo can break post effects) and that the glow is not offset between eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Physically Based Bloom](https://learnopengl.com/Guest-Articles/2022/Phys.-Based-Bloom) (LearnOpenGL guest article, 2022). Code and the exact filter weights for the Jimenez method: the 13-tap downsample (0.125, 0.0625, 0.03125 groups), Karis average on the first mip, and the 3x3 tent upsample.
  - Verified fact: Here the levels are added together on the way up, without an average, and the sum is mixed in at about 0.04. The author calls 0.03 to 0.15 a good range.
- [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare) (Jorge Jimenez (Activision), 2014). The mip-chain bloom of this lesson: progressive downsample with a firefly-safe weighting, tent upsample and no threshold. The page links the slides (a large PPTX).
- [Bloom](https://learnopengl.com/Advanced-Lighting/Bloom) (Joey de Vries, 2016). The classic version: extract bright pixels with a threshold, blur with a two-pass Gaussian, add back in HDR. Easier to read, more expensive for a wide glow.
- [HDR](https://learnopengl.com/Advanced-Lighting/HDR) (Joey de Vries, 2016). Why a floating-point framebuffer (RGBA16F) is needed, what clipping does to bright scenes, and the first tone mapping operators and exposure.
- [Frame Buffer Postprocessing Effects in DOUBLE-S.T.E.A.L (Wreckless)](https://www.gdcvault.com/play/1022664/Frame-Buffer-Postprocessing-Effects-in) (Masaki Kawase (Bunkasha Games), 2003). The origin of the cheap repeated small blur, glare and star filters used in console-era bloom. The vault page is the listing; transcripts of the slides circulate.
- [An investigation of fast real-time GPU-based image blur algorithms](https://www.intel.com/content/www/us/en/developer/articles/technical/an-investigation-of-fast-real-time-gpu-based-image-blur-algorithms.html) (Filip Strugar (Intel), 2014). Measures Kawase blur against Gaussian: a five-pass Kawase approximates a 35x35 Gaussian at a fraction of the cost, and explains how the offsets are chosen.
- [Real-Time Glow, GPU Gems chapter 21](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-21-real-time-glow) (Greg James, John O'Rorke, 2004). A shipped-game glow (Tron 2.0): render glowing objects to a small texture, blur it separably at a fraction of the resolution, and add it back.
- [Bloom in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/bloom-in-unreal-engine) (Epic Games, 2025). The Standard and Convolution methods, Intensity, Threshold (-1 lets every pixel contribute), per-level size and tint, and the dirt mask.
- [Bloom in URP](https://docs.unity.com/en-us/engine/6000.0/manual/post-processing-and-full-screen-effects/urp/effect-list/bloom) (Unity Technologies, 2025). Threshold, Intensity, Scatter, Tint, Clamp, Downscale, Max Iterations and lens dirt in Unity 6 URP.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 12 Image-Space Effects (bloom and lens flares)). Where bloom sits among the other post effects and why it works on HDR values.

Shipped games:

- **Call of Duty: Advanced Warfare**: Each effect got its own small slice of the frame. On Xbox One, bloom cost 0.35 ms, motion blur 0.52 ms while running, and depth of field 1.27 ms in a portrait shot. Bloom shrinks the image with a 13-tap filter, which stopped the pulsing of simpler averages, and grows it back one mip level at a time. On the first shrink, very bright pixels are weighted down in blocks of four to calm flicker. [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare)
