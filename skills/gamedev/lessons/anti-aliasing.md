# Anti-aliasing

Also called: AA, MSAA, FXAA, SMAA, TAA, SSAA, jaggies, aliasing, jagged edges, supersampling, DLAA, shimmering edges.

Smooth edges without blurring everything. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/anti-aliasing/

## Symptoms

- jagged, crawling edges when the camera moves
- thin wires and fences flicker
- image is blurry or ghosts behind moving objects
- foliage shimmers

## Use it when

Always pick one AA method deliberately. MSAA for forward and VR renderers, temporal methods for deferred renderers with many small details, post-process AA when budgets are tiny.

## Not when

Do not stack AA methods (for example TAA plus FXAA plus an upscaler). Do not use MSAA on a deferred renderer expecting it to fix shader, specular or alpha-tested foliage aliasing; it does not. Do not use TAA where motion vectors are missing for animated objects, or in pixel-art and 2D games with integer scaling, which need no AA. Do not apply post-process AA to text and UI. If textures shimmer, check mipmaps and anisotropic filtering before changing AA; if highlights shimmer, filter the normal and roughness maps.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- AA method: edges, shading or both.
- Mipmaps and anisotropic filtering: stop textures from shimmering.
- Normal and roughness filtering: stops highlights from sparkling.
- Level of detail: a wire thinner than a pixel flickers with any single-frame method.
- Alpha to coverage: smooths cut-out foliage under MSAA.
- Motion vectors: missing or wrong ones cause ghosts and blur in temporal AA.
- History weight and clipping: trade trails for shimmer.
- Render resolution: a low upscaler input looks blurry whatever the AA.
- Dynamic lights and shadows: their own shimmer is not an edge problem.

## Shipping bar

What a shipped version does that a first working version leaves out: The projection is jittered in a short repeating pattern, history is reprojected with a velocity buffer that samples the closest depth in a 3x3 neighborhood, the history color is clipped to what the current neighborhood allows, the blend keeps as much history as it can, and a little motion blur covers fast-moving places where the history is rejected.

Signs of the first-try version, to look for in a render or a run:
- Trails behind moving objects
- Edges of moving silhouettes stay jagged
- A shimmering or swimming still image
- Fast turns that turn suddenly aliased
- A soft picture with jitter visible in a still frame

From [Temporal Reprojection Anti-Aliasing in INSIDE](https://www.youtube.com/watch?v=2XXS5UyNjjU).

## Targets and checks

Judge it in motion. Capture a 3 s camera pan across thin geometry (a fence, wires, foliage) and compute the mean frame-to-frame difference on edge pixels for each method; lower means less crawl. Ghosting test: move a high-contrast object across a dark background and measure the trail behind it, which should be only a few pixels. Zoom into UI text in a screenshot to confirm it is sharp. Print the active AA settings and assert exactly one method is on (in VR, 4x MSAA). Log the GPU ms of the AA pass. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick one method from the renderer. Forward or VR: 4x MSAA, with alpha to coverage on foliage. Deferred: temporal AA or a temporal upscaler, with a Halton(2, 3) jitter of 8 or 16 samples, motion vectors on everything that moves, history clipped to the current 3x3 neighborhood and about 10% of the current frame blended in. No motion vectors or a tiny budget: SMAA or FXAA after tone mapping and before the UI. Reset history on a camera cut. Then test wire fences, a glossy roof and an object that uncovers the background, in motion.

- **Unity:** URP: MSAA on the pipeline asset (forward), FXAA/SMAA/TAA on the camera; Unity 6 STP for temporal upscaling + AA.
- **Unreal:** r.AntiAliasingMethod: 4 TSR (default), 2 TAA, 1 FXAA, 3 MSAA (forward renderer only, typical for VR), 5 SMAA (experimental since UE 5.7; r.Mobile.AntiAliasing=5 on mobile).
- **Godot:** Project Settings → Rendering → Anti Aliasing: MSAA 2D/3D, Screen Space AA (FXAA/SMAA), TAA. TAA needs Forward+. FXAA and SMAA need Forward+ or Mobile. In Compatibility use MSAA, or a 3D render scale above 1.

## Traps

Judging AA on still screenshots. TAA without motion vectors on animated objects, which ghost. Sharpening hard enough to bring the crawl back. Post-process AA on text and UI. Expecting MSAA to fix shimmering specular or alpha-tested foliage (use alpha to coverage).

## Variants

Anti-aliasing methods differ in where they find the missing detail: more samples, smarter edge filters, or previous frames.

- **SSAA (supersampling)** (always available): Render at a higher resolution and average down. Cost: very high (4× pixels for 2×2). Good: fixes every kind of aliasing, the reference. Watch out: rarely affordable.
- **MSAA** (1990s hardware →): Several coverage samples per pixel at triangle edges, shaded once per pixel. Cost: medium on forward renderers, high with deferred. Good: clean, stable geometry edges; cheap on tile-based mobile GPUs (the VR default). Watch out: does nothing for shader or texture aliasing; awkward with deferred G-buffers.
- **FXAA** (2009, NVIDIA): One post-process pass that finds high-contrast edges in the final image and blurs along them. Cost: very low. Good: drop-in, works on any renderer. Watch out: softens textures and text; edges still crawl in motion.
- **SMAA** (2012): Morphological edge detection that recognizes edge shapes (L, Z, U patterns) and blends with precomputed areas; optional temporal and MSAA modes. Cost: low. Good: sharper than FXAA, keeps text crisp. Watch out: single-frame modes still shimmer on sub-pixel detail.
- **TAA** (2014 →): Jitter the camera by a sub-pixel offset every frame and blend with the reprojected history, clamping history to the current neighborhood. Cost: low. Good: handles shader and specular aliasing; the base for upscalers. Watch out: blur, ghosting on moving and disoccluded pixels, needs motion vectors.
- **ML upscalers (DLSS, FSR, XeSS)** (2020 →): Temporal accumulation at a lower internal resolution, with a trained network (DLSS, XeSS, FSR 4) or hand-tuned heuristics (FSR 2/3) deciding what history to keep. Cost: low, and saves cost through lower internal resolution. Good: anti-aliasing and upscaling in one pass. Watch out: vendor and hardware support differ; artifacts on particles and fast motion.

## In VR

VR usually pairs forward rendering with 4× MSAA, because temporal AA blurs and ghosts with head motion. On a tile-based mobile GPU the samples stay in tile memory until the resolve, so MSAA costs far less there than on a desktop GPU.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [SMAA: Enhanced Subpixel Morphological Antialiasing](https://doi.org/10.1111/j.1467-8659.2012.03014.x) (Jorge Jimenez, Jose I. Echevarria, Tiago Sousa, Diego Gutierrez, 2012). Morphological AA done well, and how it combines with MSAA and temporal supersampling.
- [A Survey of Temporal Antialiasing Techniques](https://doi.org/10.1111/cgf.14018) (Lei Yang, Shiqiu Liu, Marco Salvi, 2020). How TAA works, why it ghosts and blurs, and the fixes used in shipped engines.
- [High Quality Temporal Supersampling](https://advances.realtimerendering.com/s2014/epic/TemporalAA.pptx) (Brian Karis (Epic Games), 2014). Unreal's TAA: jitter, history reprojection and neighborhood clamping.
- [FXAA](https://developer.download.nvidia.com/assets/gamedev/files/sdk/11/FXAA_WhitePaper.pdf) (Timothy Lottes (NVIDIA), 2009). The cheap post-process filter that made AA possible on deferred renderers.
- [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf) (Chris Green, 2007). Store a distance field in a low-res texture's alpha, then alpha-test it: sharp text and decals from tiny textures, plus cheap outlines and glows.
- [Filtering Approaches for Real-Time Anti-Aliasing](http://www.iryoku.com/aacourse/) (Jorge Jimenez, Diego Gutierrez, Jason Yang, Alexander Reshetov, Timothy Lottes, Tiago Sousa et al., 2011). Slides from the authors of MLAA, FXAA, SMAA, DLAA and the console AA variants, side by side with costs.
- [Nvidia DLSS 2.0 vs. TAA In Unreal Engine 4](https://www.youtube.com/watch?v=JSub3PQz76M) (Tom Looman, 2021). Short visual comparison of temporal AA against DLSS in motion; companion video to his DLSS article.
- [Temporal Reprojection Anti-Aliasing in INSIDE](https://www.youtube.com/watch?v=2XXS5UyNjjU) (Lasse Jon Fuglsang Pedersen, 2016). A shipped temporal anti-aliasing pass explained step by step, with its artifacts and what was done about each.

Shipped games:

- **DOOM (2016)**: A pass-by-pass breakdown of one PC frame: clustered forward lighting with two thin G-buffers, a cached shadow atlas, streamed texture tiles, and reflections and TAA that reuse the previous frame. [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/)
- **INSIDE**: A small team got a filmic look in Unity with temporal AA, dithering against banding, and careful fog and lighting tricks. [Low Complexity, High Fidelity - INSIDE Rendering](https://www.gdcvault.com/play/1023002/Low-Complexity-High-Fidelity-INSIDE)
- **Team Fortress 2**: Valve stored a signed distance field in one 8-bit channel and alpha-tested it at 0.5, which gives sharp text and decals from small textures: 128×128 for a sign in Team Fortress 2. That simple form runs on any GPU with alpha testing. Soft edges, outlines and glows need a few more pixel shader instructions. [Improved Alpha-Tested Magnification for Vector Textures and Special Effects](https://cdn.fastly.steamstatic.com/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf)
- **The Lab / SteamVR**: Instanced stereo halves API calls, a stencil hidden-area mesh skips pixels you cannot see, and starting submission 2 ms before vsync ('running start') fills GPU bubbles at 90 Hz. [Advanced VR Rendering](https://www.gdcvault.com/play/1021771/Advanced-VR)
