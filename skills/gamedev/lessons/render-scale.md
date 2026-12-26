# Render scale and dynamic resolution

Also called: dynamic resolution, DRS, resolution scale, screen percentage, r.ScreenPercentage, resolution scaling, Scaling 3D, adaptive resolution, dynamic resolution scaling, ScalableBufferManager, lower resolution rendering.

Shade fewer pixels when the frame is late. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/render-scale/

## Symptoms

- GPU-bound at native resolution
- frame rate drops in heavy scenes only
- image sharpness pumps up and down
- textures look blurrier at lower resolution
- UI text blurry after lowering resolution

## Use it when

Whenever the GPU is the bottleneck and the content varies: open worlds, effects-heavy fights, and every VR title, where a missed frame costs more than a softer one. Not useful when the CPU is the bottleneck: fewer pixels do not help there.

## Not when

Do not add dynamic resolution to a CPU-bound game: set the scale to 0.5 and if frame time hardly drops, pixels are not the bottleneck. If GPU time is steady and a fixed scale or a settings slider already meets the budget on your lowest device, skip the controller. Pixel-art and 2D games should use integer scaling, not a fractional scale. Never drive it from fps or CPU time, and never scale the UI with the scene.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- internal resolution range: GPU time against sharpness
- controller response: how fast it drops and recovers
- upscaling filter and history: what the lower resolution looks like
- jitter pattern: detail recovered over frames
- which passes scale: interface and text stay native
- CPU-bound frames: where scaling gains nothing

## Shipping bar

What a shipped version does that a first working version leaves out: Internal resolution follows the load from any size in its range, not only half or full, a temporal upsampler always outputs the same size and adapts its subpixel jitter to motion, so the picture degrades gradually from supersampled to native.

Signs of the first-try version, to look for in a render or a run:
- Sharpness jumps between two fixed levels
- The output size itself changes
- Thin lines shimmer at low scale
- The interface blurs with the scene

From [Dynamic Temporal Antialiasing and Upsampling in Call of Duty](https://www.activision.com/cdn/research/Dynamic_Temporal_Antialiasing_and_Upsampling_in_Call_of_Duty_v4.pdf).

## Targets and checks

First check that GPU time responds: at scale 0.7 only 49% of the pixels are shaded, so a pixel-bound frame should drop clearly; separate fixed GPU work from pixel cost. Run a 60 s stress scene with spikes and log render scale and GPU ms per frame. Check that the scale holds steady between thresholds, falls above the high threshold and recovers below the low one. Report missed deadlines at minimum scale. Check that the scale never goes below your minimum (for example 0.6), and a steady workload does not cause repeated oscillations. Take a screenshot and check that the UI is still sharp at native resolution. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Render the 3D scene into a viewport of renderScale × the output size and upscale it before drawing the UI at native resolution; drive renderScale from GPU frame time (not CPU or fps) with a target ~10 % under the budget, separate up/down thresholds and a few frames of smoothing, clamp it to a minimum the art still survives (e.g. 0.6), and, only if the engine or upscaler does not already handle it, start with a texture mip bias of log2(renderScale) so textures do not blur.

- **Unity:** URP asset Render Scale for fixed scaling. Use HDRP Dynamic Resolution settings in HDRP; Camera Allow Dynamic Resolution + ScalableBufferManager.ResizeBuffers(); Quest: OVRManager Enable Dynamic Resolution with min/max scale.
- **Unreal:** r.ScreenPercentage; r.DynamicRes.OperationMode 2 with r.DynamicRes.MinScreenPercentage / MaxScreenPercentage and r.DynamicRes.FrameTimeBudget. On PC, UGameUserSettings::RunHardwareBenchmark then ApplyHardwareBenchmarkResults picks starting scalability levels.
- **Godot:** Project Settings → Rendering → Scaling 3D → Scale; set Viewport.scaling_3d_scale at runtime from your own GPU-time controller.

## Traps

Scaling linearly with the time ratio, forgetting that cost goes with the square of the scale. One threshold for up and down, so the resolution oscillates. Reacting to CPU time or fps. Scaling the UI with the scene. No minimum, so a stress spike turns the image to mush. Leaving dynamic resolution on while profiling, which hides the cost you are measuring.

## In VR

VR adjusts the eye-buffer scale (Meta's Dynamic Resolution, PSVR2 resolution scaling, SteamVR's per-app resolution) because a missed frame costs far more than a softer one; drive it from GPU time against the 11.1 ms (90 Hz) or 8.3 ms (120 Hz) budget and keep head-locked UI on compositor layers at native resolution.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dynamic Resolution Rendering](https://www.gamedeveloper.com/business/sponsored-feature-dynamic-resolution-rendering) (Doug Binks (Intel), 2011). The classic write-up: render into part of a target with a viewport, pick the scale from GPU time, and keep UI and post-processing at full resolution.
- [Dynamic Resolution in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/dynamic-resolution-in-unreal-engine) (Epic Games, 2024). r.DynamicRes.* settings, the frame-time budget it targets, and how it combines with screen percentage and TSR.
- [Introduction to Dynamic Resolution](https://docs.unity3d.com/Manual/DynamicResolution-introduction.html) (Unity, 2024). Unity's ScalableBufferManager and per-camera dynamic resolution, and which pipelines support it.
- [Resolution scaling](https://docs.godotengine.org/en/stable/tutorials/3d/resolution_scaling.html) (Godot Engine, 2024). Godot's 3D scale, its modes, and the automatic texture mip bias.
- [Dynamic Resolution (Unity)](https://developers.meta.com/horizon/documentation/unity/dynamic-resolution-unity/) (Meta, 2024). Quest dynamic resolution: min/max scale, how it reacts to dropped frames, and why to disable it while profiling.
- [Determine Optimal Scalability Settings for Players Hardware](https://tomlooman.com/unreal-engine-optimal-graphics-settings/) (Tom Looman, 2020). How Unreal's built-in hardware benchmark (`SynthBenchmark`, `scalability auto`, `UGameUserSettings::RunHardwareBenchmark`) scores CPU and GPU against a reference of 100 and picks scalability levels, including resolution quality, on first launch.
- [Dynamic Temporal Antialiasing and Upsampling in Call of Duty](https://www.activision.com/cdn/research/Dynamic_Temporal_Antialiasing_and_Upsampling_in_Call_of_Duty_v4.pdf) (Jorge Jimenez (Activision), 2017). Joins dynamic resolution with temporal upsampling, so a heavy frame costs antialiasing samples while the output stays at 1080p.

Shipped games:

- **The Lab / Aperture Robot Repair**: Adaptive quality changes resolution and MSAA from measured GPU time: drop two levels when a frame passes 90% of the budget, raise one after three frames under 70%. With it, Robot Repair held 90 fps on an NVIDIA 680. Reprojection is only the last resort. [Advanced VR Rendering Performance](https://www.gdcvault.com/play/1023522/Advanced-VR-)
- **DOOM (2016)**: A clustered forward renderer gives each cell its own list of lights, decals and probes. Decals come from one atlas without draw calls, particle light is computed in small fixed-size tiles, and dynamic resolution absorbs GPU load. [The Devil is in the Details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf)
