# Motion-to-photon latency

Also called: motion-to-photon latency, head tracking latency, pose prediction, late latching, predicted display time, swimming.

When you turn your head, the world must not turn with it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/motion-to-photon/

## Symptoms

- world swims when turning the head
- VR feels laggy
- nausea during head turns
- world wobbles at turn starts

## Use it when

In every VR and head-mounted AR application, from the first prototype. It also explains why a smooth 60 fps flat game can make people sick when run in a headset at the same frame times.

## Not when

Do not add camera smoothing, lag or interpolation to the head pose in VR, even for cinematic moments; move the world or fade instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Pose source: smoothing, an old pose or a script that moves the camera after tracking adds delay that no runtime can take away.
- Missed frames: an old picture stays up for one more refresh, which feels like latency; check the missed-frame counter first.
- GPU queue: every extra queued frame adds one refresh, 11 ms at 90 Hz.
- Frame time: a shorter frame means a shorter prediction, so smaller errors when a turn starts or reverses.

## Shipping bar

What a shipped version does that a first working version leaves out: Valve keeps the time from predicted pose to photons short and accurate: it re-predicts head and controller transforms and updates the global constants right before submitting, and starts submitting to the GPU 2 ms before vsync (a running start), which regains 1.5 to 2.0 ms of GPU time at the price of predicting that much further ahead.

Signs of the first-try version, to look for in a render or a run:
- The pose is read at the start of the frame and reused for rendering
- Controllers lag the head or the real hand
- The GPU sits idle at the start of each frame waiting for commands
- Prediction time was never written down or checked

From [Advanced VR Rendering](https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf).

## Targets and checks

Check the runtime's reported motion-to-photon or app latency in its performance overlay during fast head turns; keep it stable. Film a high-speed video of the headset lens and a physical marker while turning (the method Carmack describes) to measure end-to-end latency. Confirm no script modifies the camera after the tracked pose is applied. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Read the predicted display-time head pose from the runtime (OpenXR xrLocateViews with the frame's predictedDisplayTime) as late as possible in the frame, and never cache poses across frames. Keep at most one frame queued for the GPU; if the game simulates the next frame while it renders this one, read the pose again right before submitting. Submit depth (and motion vectors where supported) so the compositor can reproject. Measure motion-to-photon latency with the platform's performance tools and keep the app's share within the frame budget.

- **Unity:** Let the XR Plugin drive the camera with a Tracked Pose Driver set to Update and Before Render; avoid scripts that move the camera afterward. Check latency with the OVR Metrics Tool or the platform's overlay.
- **Unreal:** Leave late update enabled on the motion controller and camera components and keep frames in flight at one; use the stat commands and platform tools to check timing.
- **Godot:** Use XRCamera3D driven by the OpenXR interface and avoid tweening it; keep the renderer at the headset's refresh with V-Sync handled by the XR runtime.

## Traps

Reading the head pose at the start of the game update and rendering with it a frame later. Moving the camera with smoothing or interpolation, which adds latency on purpose. Letting the GPU queue several frames. Copying the camera pose into gameplay code and using that stale copy for rendering.

## In VR

This lesson is VR-specific; it is the first number to check when a VR build feels wrong.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Latency Mitigation Strategies](https://danluu.com/latency-mitigation/) (John Carmack, 2013). Where VR latency comes from and the strategies (late latching, prediction, time warp) that reduce it.
- [The Latent Power of Prediction](https://developers.meta.com/horizon/blog/the-latent-power-of-prediction/) (Meta, developer blog). How the runtime predicts head pose for the display time and why short frames make prediction accurate.
- [Advanced VR Rendering](https://media.steampowered.com/apps/valve/2015/Alex_Vlachos_Advanced_VR_Rendering_GDC2015.pdf) (Alex Vlachos (Valve), 2015). Latency, prediction and the rendering choices that keep it low.
- [OpenXR Specification (xrWaitFrame, xrLocateViews)](https://registry.khronos.org/OpenXR/specs/1.1/html/xrspec.html#xrWaitFrame) (Khronos, 1.1). The frame loop and predicted display time that standard runtimes expose.

Shipped games:

- **The Lab / SteamVR**: A stencil mesh over the hidden corners cut the pixels to fill by 17%. Submitting draw calls 2 ms before vsync won back 1.5 to 2.0 ms of idle GPU time. Valve submitted its command buffers once per eye at the time, and rated instancing better because it halves the API calls. [Advanced VR Rendering](https://www.gdcvault.com/play/1021771/Advanced-VR)
