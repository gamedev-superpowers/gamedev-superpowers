# Variable rate shading

Also called: VRS, variable rate shading, coarse pixel shading, shading rate image, foveated rendering, contrast adaptive shading, Tier 2 VRS.

Run the pixel shader once per 2 x 2 or 4 x 4 pixels where nobody will notice. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/variable-rate-shading/

## Symptoms

- pixel shading cost dominates the GPU frame
- 4K output is too expensive
- lowering resolution blurs edges too much
- large calm areas of the screen cost as much as detailed ones
- VR frame misses the budget at full resolution

## Use it when

Use VRS when a game is held back by the pixel shaders of its draws: complex materials, forward lighting, layers of transparent effects, 4K output or VR. It works best on scenes with large calm or blurred areas. Expect little if the shaders are cheap, if the frame is bound by bandwidth, geometry or the CPU, or if most of the lighting runs in compute shaders, which the hardware feature does not touch.

## Not when

Skip VRS when pixel shading is cheap, at 1080p and below, when lighting and materials run in compute shaders, on hardware without Tier 2 for content-adaptive use, and on 2D, pixel-art or text-heavy games. Lower the render scale with a temporal upscaler instead. Never coarsen UI or the passes that write the final image.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- rate source, per draw or screen tile: where coarse shading lands
- edge threshold: saving against visible blocks
- which passes opt in: artifacts in sensitive ones
- render resolution: the saving shrinks at low resolution
- cost of building the rate image: it can exceed the saving
- interaction with dynamic resolution: which one gives way first

## Shipping bar

What a shipped version does that a first working version leaves out: A rate image built by edge detection on the last frame's final color, reprojected to the current one, coarsens flat and blurred areas, sensitive passes can take a more conservative copy or stay at full rate, and dynamic resolution only steps in if the frame is still over budget.

Signs of the first-try version, to look for in a render or a run:
- Blocky text, edges or translucency
- The frame is slower with it on because the rate image costs more than it saves
- Blurred areas under depth of field still shade at full rate

Measured cost: Gears 5 on an AMD 6900 XT at 4K Ultra: 13.3 ms down to 12.3 ms at the quality setting.

From [Moving Gears to Tier 2 Variable Rate Shading](https://devblogs.microsoft.com/directx/gears-vrs-tier2/).

## Targets and checks

Show the rate overlay and check calm areas are coarse while edges, text and detailed materials stay at 1x1. Compare screenshots with VRS on and off at 100 percent zoom; differences should be invisible at normal viewing. Measure GPU time of the geometry and lighting passes on and off in the same view; report saved percentage alongside the share of tiles at each rate. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First find the ceiling: set a 2x2 rate for every opaque draw and measure. A finished version keeps roughly 30 to 50 percent of that saving; if it is too small, stop. Then add Tier 2 VRS with a screen-space shading rate image. Query support and the tile size (8 or 16 pixels in Direct3D 12). Each frame, run a compute pass over last frame's tone-mapped, gamma-encoded luminance (0 to 1), reprojected with the motion vectors, and rescaled if dynamic resolution changed the frame size. Per tile, find the largest luminance range inside any 4x4 block and inside any 2x2 block: use 4x4 if the first is below the threshold and the device supports it, else 2x2 if the second is, else 1x1. Start the threshold at 0.015 and tune it with an overlay. Force 1x1 on UI, text, the reticle and high-frequency materials; optionally raise the threshold with screen motion or strong depth-of-field blur. Bind the image for the opaque and translucent geometry passes, and set 1x1 again before the passes that write the final image. Compute passes ignore the image. Expose the threshold and a debug overlay tinting tiles by rate; log the fraction of pixel-shader invocations saved and the GPU time of the affected passes.

- **Unity:** URP, Unity 6.1 or later: check ShadingRateInfo.supportsPerImageTile, read ShadingRateInfo.imageTileSize, and set the rate image in your own render graph pass. Works with DirectX 12 on Windows, Vulkan on Android, and on consoles. The Frame Debugger shows shading rates since 6.3. For VR use the XR foveated rendering setting, which drives VRS or the platform's foveation.
- **Unreal:** `r.VRS.Enable 1` turns on hardware rate images (needs `r.VRS.Support`, on by default); `r.VRS.ContrastAdaptiveShading 1` builds the rate image from the previous frame's luminance, and `r.VRS.Preview` shows it. Nanite materials are shaded in compute and use `r.VRS.EnableSoftware` with `r.Nanite.SoftwareVRS`. For VR: Project Settings > Rendering > VR, or `xr.VRS.FoveationLevel` (0 to 4) and `xr.VRS.GazeTrackedFoveation`.
- **Godot:** Project Settings > Rendering > VRS (advanced settings) for the root viewport, or the same properties on a Viewport. Mode Texture uses a rate image you supply; mode XR generates one for foveation. Forward+ and Mobile only; on hardware without support nothing changes, so check with the --verbose output.

## Traps

Coarsening text, UI and thin high-contrast detail, which then looks blocky. Leaving VRS on in the passes that write the final image, where it blurs everything. Using last frame's rates without moving them along with the camera, so a sharp edge that just moved lands on a coarse tile. Giving smoke and water the same threshold as solid surfaces, when some passes show the blocks sooner. Measuring only total frame time on a CPU-bound scene and declaring that VRS does nothing. Not providing a fallback on hardware without Tier 2.

## In VR

VRS is a main tool for foveated rendering: full rate in the center or where the eye tracker says the user looks, coarse rates in the periphery that the lens already blurs. Keep the transition gradual and test for visible blocks in the periphery during head motion.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Moving Gears to Tier 2 Variable Rate Shading](https://devblogs.microsoft.com/directx/gears-vrs-tier2/) (Microsoft and The Coalition, 2020). A shipped game's experience, with pictures of the rate image: edge detection on the last frame, a stricter image for some passes, how it works with dynamic resolution, and the saving pass by pass.
- [Variable Rate Shading (DirectX-Specs)](https://microsoft.github.io/DirectX-Specs/d3d/VariableRateShading.html) (Microsoft, 2019). The specification: Tier 1 per-draw rates, Tier 2 per-primitive and screen-space rate images, tile sizes, combiners and which rates are optional.
  - Verified fact: On Tier 2 hardware the tile size of the shading rate image is 8 or 16 pixels. The query returns 0 when Tier 2 is missing.
- [Turing Variable Rate Shading in VRWorks](https://developer.nvidia.com/blog/turing-variable-rate-shading-vrworks/) (NVIDIA, 2018). The hardware that introduced it, with content-adaptive, motion-adaptive and foveated rate selection.
- [AMD FidelityFX Variable Shading](https://gpuopen.com/fidelityfx-variable-shading/) (AMD GPUOpen, 2020). Open-source rate-image generation from last frame's luminance and motion vectors, ready to drop in.
- [Advanced API Performance: Variable Rate Shading](https://developer.nvidia.com/blog/advanced-api-performance-variable-rate-shading/) (NVIDIA, 2022). Short performance rules: when VRS pays off, what it does not save, and how to combine it with other techniques.
- [Variable rate shading](https://docs.godotengine.org/en/stable/tutorials/3d/variable_rate_shading.html) (Godot Engine, 2025). Godot's texture-based VRS mode, how to author a rate texture and its XR foveation use.
- [Software-based Variable Rate Shading in Call of Duty: Modern Warfare](https://research.activision.com/publications/2020-09/software-based-variable-rate-shading-in-call-of-duty--modern-war) (Michal Drobot (Infinity Ward), 2020). Variable rate built from compute, so it does not depend on hardware support: how rates are estimated and pixels packed for the shading kernels.

Shipped games:

- **Gears 5**: An edge filter on the previous frame finds flat areas and shades those more coarsely. At the setting meant to show no difference, GPU time fell 14% at 4K on an AMD 6900 XT with everything on Insane and screen space global illumination on, and 8% at Ultra. Making the map of coarse areas took under 0.1 ms. [Moving Gears to Tier 2 Variable Rate Shading](https://devblogs.microsoft.com/directx/gears-vrs-tier2/)
