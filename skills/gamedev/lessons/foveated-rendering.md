# Foveated rendering

Also called: FFR, fixed foveated rendering, eye-tracked foveation, ETFR, dynamic foveation, VRS, variable rate shading, foveation, fragment density map, gaze-tracked rendering, Tier 2 VRS.

Full detail only where you look. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/foveated-rendering/

## Symptoms

- GPU-bound in VR even though the scene is simple
- blocky or shimmering pixels at the edge of the headset view
- standalone headset too hot or dropping frames on fill-rate heavy scenes

## Use it when

On every standalone headset (fixed foveation is cheap and nearly free in quality) and on eye-tracked headsets for large GPU savings. Less useful when the bottleneck is the CPU or the vertex stage: foveation only reduces pixel shading.

## Not when

Do not expect a gain when the frame is CPU-bound or vertex-bound: foveation only reduces pixel shading. Quick test: lower the render resolution; if GPU time does not fall clearly, foveation will not help either. Do not set it to the highest level without checking the edges inside the headset, and keep text and HUD out of the low-rate rings. Full-resolution post-processing can erase the saving. Use eye-tracked foveation only where the headset has eye tracking and the player allows it; otherwise use fixed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Radius and shape of the full-resolution region
- Method: variable rate shading, fragment density map, density masking or layered resolution
- Fixed or following the eyes, and the tracker's latency
- Content at the edge: text and thin lines show it first
- Pixel shader cost: cheap shaders leave nothing to save
- Cost of reconstruction, and whether temporal shimmer appears

## Shipping bar

What a shipped version does that a first working version leaves out: Valve saves shading at the edge of each eye without eye tracking by skipping 2x2 pixel blocks in a checkerboard outside the center and filling them from their neighbors in a reconstruction pass. In Aperture Robot Repair that saved 5 to 15%, and more on low-end GPUs; where reconstruction costs more than the skipped pixel shading there is no gain.

Signs of the first-try version, to look for in a render or a run:
- The edge saves shading on paper and the frame time does not move
- A visible checker or crawl at the edge because skipped blocks are not reconstructed
- The same reduced rate is used in the center of the view

Measured cost: 5 to 15% GPU performance saved in Aperture Robot Repair.

From [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf).

## Targets and checks

On a fixed path in the headset, log GPU ms with foveation off, low, medium and high, and CPU ms too. Assert GPU time falls at each step and CPU time is unchanged, and pick the lowest level that meets the budget. Capture the shading-rate image to see the rings. Take a headset video while glancing sideways and check for shimmer or blockiness, and read text placed in the periphery. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Enable foveated rendering through the platform's API (variable rate shading, fragment density maps or the vendor's foveation levels), start at the medium level, use eye-tracked foveation where the headset has it, keep text and HUD out of the low-rate rings, and verify by capturing the shading-rate image and by glancing at the edges in the headset for shimmer.

- **Unity:** URP: XRDisplaySubsystem.foveatedRenderingLevel (0–1) and foveatedRenderingFlags = GazeAllowed for eye tracking; Meta and PS5 XR providers map it to their hardware path.
- **Unreal:** Variable Rate Shading (r.VRS.Enable) with the XR fixed/eye-tracked foveation image generator (xr.VRS.FoveationLevel, xr.VRS.GazeTrackedFoveation); MetaXR plugin exposes Quest foveation levels.
- **Godot:** OpenXR project settings: Foveation Level and Foveation Dynamic (combine Dynamic with the High level). With the Mobile or Forward+ renderer also set the Viewport's vrs_mode to VRS_XR, or nothing changes.

## Traps

Turning it to the highest level and never looking at the periphery in the headset. Putting thin high-contrast detail (text, wires) in the periphery, where it shimmers. Expecting gains in a CPU-bound or vertex-bound frame. Forgetting that post-processing passes at full resolution can erase the saving.

## In VR

Quest: fixed foveation everywhere, eye-tracked on Quest Pro. PSVR2: eye-tracked foveation is the main GPU saving and is expected for most titles. PC VR: VRS-based foveation on NVIDIA and AMD; eye-tracked on Varjo and Pimax with eye tracking.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Foveated 3D Graphics](https://doi.org/10.1145/2366145.2366183) (Brian Guenter, Mark Finch, Steven Drucker, Desney Tan, John Snyder, 2012). The first rendering system that lowered resolution outside the gaze point and measured how far users let it go.
- [Towards Foveated Rendering for Gaze-Tracked Virtual Reality](https://doi.org/10.1145/2980179.2980246) (Anjul Patney et al. (NVIDIA), 2016). Why naive foveation shimmers, and contrast-preserving filtering that hides the lower peripheral rate.
- [Foveated rendering](https://docs.unity3d.com/Manual/xr-foveated-rendering.html) (Unity, 2024). Unity's cross-platform foveation API (fixed and gaze-based) for URP on supported XR providers.
- [Fixed Foveated Rendering (FFR)](https://developers.meta.com/horizon/documentation/unity/os-fixed-foveated-rendering/) (Meta, 2024). Levels, costs and where the low-rate rings sit on Quest.
- [Variable Rate Shading: a scalpel in a world of sledgehammers](https://devblogs.microsoft.com/directx/variable-rate-shading-a-scalpel-in-a-world-of-sledgehammers/) (Jacques van Rhyn (Microsoft), 2019). The VRS tiers explained: per-draw, per-primitive and screen-space shading-rate images, the hardware feature behind fixed and eye-tracked foveation.
- [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf) (Alex Vlachos (Valve), 2016). A shipped case of fixed foveation without eye tracking: skip checkerboard blocks at the edge, reconstruct them, and measure the saving.

Shipped games:

- **The Lab / Aperture Robot Repair**: Adaptive quality changes resolution and MSAA from measured GPU time: drop two levels when a frame passes 90% of the budget, raise one after three frames under 70%. With it, Robot Repair held 90 fps on an NVIDIA 680. Reprojection is only the last resort. [Advanced VR Rendering Performance](https://www.gdcvault.com/play/1023522/Advanced-VR-)
