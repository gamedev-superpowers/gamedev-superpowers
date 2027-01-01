# From click to photon

Also called: NVIDIA Reflex, click to photon, render queue.

Find the delay hidden behind a high frame rate. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/input-latency/

## Symptoms

- aiming feels heavy even at a high frame rate
- the mouse feels laggy with VSync on
- controls feel delayed on some computers
- Aim lags behind the mouse when the GPU queue fills

## Not when

Do not give 1000 / fps as the delay from click to picture: it leaves out the queue and the display. Do not shorten the queue in a game that is already short of frame rate, since the two sides then wait for each other.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- When input is read: late reading makes the picture fresher and leaves less room for slow frames
- Frames in the queue: each one adds a whole frame time when the graphics card is the slower side
- VSync and frame cap: waiting for the refresh adds delay, a cap below the limit keeps the queue empty
- Physics ticks and interpolation: up to one step of extra delay each
- Smoothing of the mouse or the camera, and wind-up animations: delay that the game adds by design
- The display and the mouse themselves: outside the game, so measure them once

## Targets and checks

Over 100 clicks, log the time from the input event to the present call of the first frame that used it, with the same scene and graphics load before and after. Report the median and the 95th percentile. The shorter queue must lower both while the frame rate stays within 5%; if it does not, the queue was not the cause. Confirm the final number with a high-speed camera, and record the display, its refresh rate and the position on the screen. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Cut the delay in this order and measure after each step. 1. Read input at the start of the simulation, and add the newest mouse movement to the camera right before you submit the frame. 2. Keep the queue in front of the graphics card short: one waiting frame, or a low-latency mode such as NVIDIA Reflex. 3. Cap the frame rate a few percent below what the graphics card can hold, because the queue fills only when the card is the slower side. 4. Offer VSync off, and support variable refresh. 5. Show a first reaction on the frame that reads the press, such as a flash or a changed pose. Remove mouse smoothing before you blame the engine. Measure from the click to the light on the screen, always at the same spot, and note which stages each number covers.

- **Unity:** QualitySettings.maxQueuedFrames is 2 by default on PC. Set it to 1 and check that the frame rate holds. It works in Direct3D 11, Direct3D 12 and Vulkan only.
- **Unreal:** r.GTSyncType 1 syncs the game thread with the RHI thread, and 2 with the swap chain flip where the platform supports it. r.OneFrameThreadLag 0 removes one frame of lag and can cost frame rate. The NVIDIA Reflex plugin adds a low-latency mode and its markers.
- **Godot:** Set rendering/rendering_device/vsync/swapchain_image_count to 2 if the game always holds the refresh rate; otherwise it falls to half. Input.use_accumulated_input = false delivers every mouse event instead of one per frame. A higher physics tick rate shortens the delay of physics-driven movement.
- **Web:** Read pointer events when they arrive and apply them in the next requestAnimationFrame. Browsers merge several moves into one pointermove: getCoalescedEvents() returns them all, for drawing or a gesture. pointerrawupdate comes sooner and more often, so keep its listener tiny. getContext(type, { desynchronized: true }) asks for a canvas that skips the wait for the event loop. It is a hint, so measure it. Docs: [pointerrawupdate](https://developer.mozilla.org/en-US/docs/Web/API/Element/pointerrawupdate_event), [getContext](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext).

## Traps

A timestamp after presenting can mark a submission well before the pixels change. Label the endpoints on every trace.

## In VR

Measure controller response separately from head motion reprojection.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Introducing NVIDIA Reflex: Optimize and Measure Latency in Competitive Games](https://www.nvidia.com/en-us/geforce/news/reflex-low-latency-platform/) (NVIDIA). Trace the path from mouse to pixels and see how the render queue contributes.
- [Understanding and Measuring PC Latency](https://developer.nvidia.com/blog/understanding-and-measuring-pc-latency/) (NVIDIA). Distinguish instrumented PC latency from an end-to-end display measurement.
- [NVIDIA Ada Science](https://images.nvidia.com/aem-dam/Solutions/geforce/ada/ada-lovelace-architecture/nvidia-ada-gpu-science.pdf#page=9) (NVIDIA). Compare the queued and just-in-time Reflex pipelines in figure 8 on page 9.
- [Reflex SDK](https://developer.nvidia.com/performance-rendering-tools/reflex) (NVIDIA). Check which timing markers and low-latency controls an integration can expose.
