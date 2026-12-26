# Reprojection and missed frames

Also called: timewarp, asynchronous timewarp, ATW, asynchronous spacewarp, ASW, Application SpaceWarp, AppSW, motion smoothing, SteamVR motion smoothing, judder, missed frames VR, late latching.

An old frame, turned to where your head is now. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/reprojection/

## Symptoms

- the world judders when I turn my head
- moving objects stutter in the headset but the PC fps counter looks fine
- black or smeared edges at the side of the view during fast turns
- wobbly, warping edges around hands and moving objects

## Use it when

Always: every VR title runs on top of the compositor's reprojection. Design for it: keep CPU and GPU under budget, submit depth so positional warps work, and use the platform's deliberate half-rate mode (Application SpaceWarp, PSVR2 60→120 reprojection) when a scene cannot hit full rate.

## Not when

Do not use reprojection, SpaceWarp or motion smoothing as the fix for a scene that is too slow; it is a safety net, and the half-rate modes add warping artifacts. Turn a half-rate mode on only after optimizing and still missing full rate. Do not write your own timewarp on top of OpenXR; the compositor does it. Reprojection hides missed frames, so the frame counter can look fine while the player sees judder: check the runtime's missed-frame counters, not an fps readout. Submit real depth with correct near and far planes, or the warp artifacts get worse.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What is reprojected: rotation only, position with depth, or motion vectors
- When: only on a miss, or a fixed half rate
- What moves in the view: near objects, hands, locomotion
- Draw and dispatch length, which sets when the warp can cut in
- Layers for text and panels, resampled apart from the scene
- Frame timing and prediction time

## Shipping bar

What a shipped version does that a first working version leaves out: Valve treats reprojection as the last safety net for a missed frame, not as a way to make budget: rotation-only reprojection is acceptable for a single miss, while moving the head, animation and objects in tracked hands show judder as a double image. Where a GPU cannot reproject asynchronously, the app asks for a steady half rate and reprojects every other frame. An asynchronous warp also needs the long passes split, such as tiled post-processing, so it can cut in before vsync.

Signs of the first-try version, to look for in a render or a run:
- Frame times show the app missing vsync for long stretches and relying on the runtime
- A double image on hands, held objects or moving characters
- The frame rate swings between full and half rate
- One long full-screen pass blocks the warp and the old frame is shown unwarped

From [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf).

## Targets and checks

On the headset, record CPU and GPU ms per frame for 60 s over a representative path. Assert p99 stays below the refresh budget minus about 1 ms (about 10 ms at 90 Hz, 7.3 ms at 120 Hz). Read the runtime's missed or reprojected frame counter (OVR Metrics Tool, SteamVR frame timing, PSVR2 performance HUD) and assert it is zero in steady play and stays at a handful per minute at worst. Confirm in the runtime log that depth submission is on. If you use a half-rate mode, record video of a fast-moving object and look for warping. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Treat reprojection as a safety net, not a frame rate: budget every frame to finish under the display refresh (11.1 ms at 90 Hz, 8.3 ms at 120 Hz) with ~1 ms spare, submit the predicted head pose and depth (and motion vectors where the platform supports it) with every frame, and track missed and reprojected frames in your performance capture. If the game cannot hold the rate, drop to a half-rate mode the platform reprojects deliberately (e.g. 60→120 Hz) rather than missing frames at random.

- **Unity:** XR Plug-in Management + OpenXR/Oculus/PS5 XR provider handles pose prediction and submission. Enable depth submission; on Quest use Application SpaceWarp (URP, motion-vector pass) for deliberate half rate. Profile with the OVR Metrics Tool or the PSVR2 performance HUD, not the editor fps.
- **Unreal:** OpenXR plugin submits depth (xr.OpenXRAllowDepthLayer / XR depth submission) and predicts poses. Quest: enable Application SpaceWarp in the MetaXR plugin. Use `stat unit` / `stat gpu` and the headset's frame-timing tools for missed frames.
- **Godot:** OpenXR handles prediction and submission; enable 'Submit Depth Buffer' in the OpenXR settings. Use the runtime's tools (OVR Metrics, SteamVR frame timing) to see reprojected frames.

## Traps

Measuring average fps instead of missed frames per minute. Not submitting depth, which leaves positional reprojection off. Locking UI or the camera to the head without going through the compositor's layers, so it judders differently from the world. Animating at a variable rate that fights the warp.

## In VR

Quest: ATW always on, ASW/AppSW for half rate (36→72, 45→90). PSVR2: 60→120 Hz reprojection is a supported mode, but moving objects show a double image, so prefer native 90 Hz for fast games; native 90/120 must hold the rate. SteamVR: Motion Smoothing kicks in automatically when frames are missed; the Frame Timing graph shows reprojected frames.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Asynchronous Time Warp for Virtual Reality on Consumer Hardware](https://doi.org/10.1145/2993369.2993375) (J.M.P. van Waveren, 2016). The definitive write-up of timewarp: how the compositor re-projects the last frame to the newest head pose, and what it cannot fix.
- [Advanced VR Rendering Performance](https://media.steampowered.com/apps/valve/2016/Alex_Vlachos_Advanced_VR_Rendering_Performance_GDC2016.pdf) (Alex Vlachos (Valve), 2016). Valve's frame-timing model for VR: adaptive quality to avoid missed frames, and reprojection as the fallback.
- [Introducing Application SpaceWarp](https://developers.meta.com/horizon/blog/introducing-application-spacewarp/) (Meta, 2021). Why Quest apps may render at half rate and let the compositor synthesise every other frame from app-supplied motion vectors and depth.
- [Application SpaceWarp (Unity)](https://developers.meta.com/horizon/documentation/unity/os-app-spacewarp/) (Meta, 2024). Half-rate rendering with app-supplied motion vectors and depth on Quest: setup, costs and artifacts.

Shipped games:

- **The Lab / Aperture Robot Repair**: Adaptive quality changes resolution and MSAA from measured GPU time: drop two levels when a frame passes 90% of the budget, raise one after three frames under 70%. With it, Robot Repair held 90 fps on an NVIDIA 680. Reprojection is only the last resort. [Advanced VR Rendering Performance](https://www.gdcvault.com/play/1023522/Advanced-VR-)
