# VR frame budgets

Also called: VR frame budget, render scale, adaptive resolution, stale frames, GPU bound, OVR Metrics Tool, multiview.

11.1 ms at 90 Hz, two eyes, no excuses. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vr-frame-budget/

## Symptoms

- VR frame rate drops
- judder in VR
- stale or reprojected frames
- headset overheats or throttles

## Use it when

From the first VR prototype, on the weakest target headset. Re-check whenever you add a feature with per-pixel cost (shadows, transparency, post effects) or raise the refresh rate.

## Not when

Do not chase higher refresh rates (120 Hz) if the content cannot hold them; a stable 72 or 90 Hz is better than a 120 Hz that reprojects.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Frame time of CPU and of GPU, measured apart
- Resolution scale and MSAA level
- Thresholds and waiting time of the adaptive controller
- Pixel savings: hidden-area mesh, radial density masking, foveation
- Shader and overdraw cost in the worst view
- Safety net: reprojection, which hides a miss at a cost in judder

## Shipping bar

What a shipped version does that a first working version leaves out: Valve's Aperture Robot Repair changes quality from GPU timings instead of fixing it for one card. It aims for 70 to 90% of the 11.1 ms frame: past 90% it drops two levels at once, it raises one level only after three frames under 70%, and it predicts a spike from the last two frames. The levels trade MSAA, resolution scale from 1.4 down to 0.65 and radial density masking, so a low-end card holds frame rate and a strong one gets a sharper picture.

Signs of the first-try version, to look for in a render or a run:
- The frame rate is met on the development GPU only, with one fixed quality
- A heavy view drops frames for as long as the player looks at it
- Quality jumps up and down every few frames
- Text becomes unreadable when the resolution scales down
- Reprojection is what keeps the game at frame rate on supported hardware

From [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf).

## Targets and checks

Run a scripted worst-case path on the target headset for 10 minutes and log CPU time, GPU time, stale frames and render scale per second; stale frames should be zero outside loading. Confirm GPU time stays under about 85% of budget at the chosen settings, and that adaptive resolution recovers within a second after a spike. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Budget every VR frame at 1000 / refresh ms minus 1–2 ms of margin for the compositor and spikes, separately for CPU and GPU. Use single-pass (multiview) stereo, fixed or eye-tracked foveation, and 4× MSAA instead of TAA and heavy post-processing on mobile. Add adaptive resolution that lowers render scale when GPU time exceeds about 85% of budget and raises it below about 70%, waiting two frames after each change because GPU timings arrive late; stop at about 0.8 if the game has text to read. Profile on the headset with the platform tools (OVR Metrics Tool, SteamVR frame timing) and track stale or reprojected frames per minute.

- **Unity:** Enable Single Pass Instanced or Multiview in XR Plug-in Management, set MSAA 4× on the URP asset, set XRSettings.eyeTextureResolutionScale once to the largest scale you allow and change XRSettings.renderViewportScale (0 to 1) while playing, or use Dynamic Resolution, and profile with OVR Metrics Tool and the Unity Profiler on device.
- **Unreal:** Enable Mobile Multi-View and Instanced Stereo, use the Mobile HDR off path on standalone, set xr.SecondaryScreenPercentage.HMDRenderTarget (100 = the recommended size) and use dynamic resolution; profile with RenderDoc for Quest and stat GPU.
- **Godot:** Use the Mobile or Compatibility renderer for standalone headsets, enable foveation in the OpenXR settings, and lower Viewport scaling_3d_scale when GPU time is too high.

## Traps

Measuring in the editor or on a PC monitor instead of on the headset. Drawing each eye in its own pass on a CPU-bound title. Using desktop post-processing (TAA, SSAO, bloom with many passes) on a mobile headset. Running exactly at the limit with no margin. Treating reprojection as acceptable steady state.

## In VR

This lesson is VR-specific; missed frames are a comfort problem, not only a visual one.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Advanced VR Rendering](https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf) (Alex Vlachos (Valve), 2015). Stereo rendering, MSAA, the hidden-area mesh (17% fewer pixels) and choosing the render target size for a 90 Hz budget.
- [Advanced VR Rendering](https://www.gdcvault.com/play/1021771/Advanced-VR) (Alex Vlachos (Valve), GDC 2015). The recorded talk for the slides above.
- [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf) (Alex Vlachos (Valve), 2016). Adaptive quality: scaling resolution and MSAA from GPU timing to never miss a frame, with the exact rules on page 42. Also fixed foveation and radial density masking.
- [Rendering best practices](https://developers.meta.com/horizon/resources/bp-rendering) (Meta, Horizon developer resources). Frame budgets, MSAA and post-processing guidance for standalone headsets.
- [VRWorks](https://developer.nvidia.com/vrworks) (NVIDIA, developer). Multi-view and variable-rate shading features for VR rendering on PC GPUs.

Shipped games:

- **The Lab / Aperture Robot Repair**: Adaptive quality changes resolution and MSAA from measured GPU time: drop two levels when a frame passes 90% of the budget, raise one after three frames under 70%. With it, Robot Repair held 90 fps on an NVIDIA 680. Reprojection is only the last resort. [Advanced VR Rendering Performance](https://www.gdcvault.com/play/1023522/Advanced-VR-)
- **The Lab / SteamVR**: A stencil mesh over the hidden corners cut the pixels to fill by 17%. Submitting draw calls 2 ms before vsync won back 1.5 to 2.0 ms of idle GPU time. Valve submitted its command buffers once per eye at the time, and rated instancing better because it halves the API calls. [Advanced VR Rendering](https://www.gdcvault.com/play/1021771/Advanced-VR)
