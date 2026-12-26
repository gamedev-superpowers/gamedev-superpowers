# Frame pacing and present modes

Also called: VSync, FIFO, mailbox, swapchain.

See which finished picture reaches the screen. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/frame-pacing/

## Symptoms

- the game stutters even though it says 60 fps
- slow camera pans look jerky
- capping at 30 fps feels worse than it should
- Three frames finish before the next refresh
- The camera tears during fast pans with VSync disabled

## Not when

Do not use mailbox on phones or laptops on battery, because it renders pictures nobody sees, nor where every picture has to be shown. Do not smooth over a real overrun: when frames take longer than the refresh, cut the work or choose the next lower rate.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Frame cost: one frame over budget repeats a picture in every mode
- Target rate: it has to divide the refresh rate
- Frame time used for movement: a noisy value stutters although every picture is on time
- Present mode and queue length: tearing, delay or wasted pictures
- Shader compilation and loading: single hitches that no mode hides
- Physics rate: if only moving bodies jitter, blend them between ticks

## Targets and checks

Record 60 s of a steady camera pan with PresentMon, or the platform's own tool, on a machine that holds the rate. Every picture must stay up for the same number of refreshes: count the ones that do not, and aim for zero. Then make one frame per second 25 ms long on purpose and check that the count finds them. If you write a present queue yourself, submit three images before one refresh: FIFO must show the oldest, mailbox the latest. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick a frame rate that the slowest machine you support can hold, and make it the refresh rate divided by a whole number: 60 or 30 on a 60 Hz screen, 40 on a 120 Hz screen. Turn VSync on and show every nth refresh, instead of capping with a timer. On a variable refresh display, keep VSync on and cap a little below the maximum, for example 115 at 120 Hz. While the rate holds, move the world by the refresh interval or by a smoothed frame time, because the raw time between two frame starts wobbles even when the pictures do not. Judge by the time between displayed pictures, not by the frame counter. Let players turn VSync off, since it adds delay.

- **Unity:** QualitySettings.vSyncCount = 1 shows every refresh, 2 every second one. While it is above 0, Application.targetFrameRate is ignored; without VSync that cap alone still stutters a little. On Android and iOS it is the other way round: vSyncCount is ignored, so set targetFrameRate (30 by default).
- **Unreal:** r.VSync 1 with rhi.SyncInterval, where 1 shows every refresh and 2 every second one. t.MaxFPS only caps and does not sync. Look at the frame times with stat unitgraph and stat raw, which removes the smoothing from the graph.
- **Godot:** DisplayServer.window_set_vsync_mode with VSYNC_ENABLED, ADAPTIVE or MAILBOX; the last two need Forward+ or Mobile. Engine.max_fps sets the cap. application/run/delta_smoothing is on by default and works only with VSYNC_ENABLED.

## Traps

Trusting the time between two frame starts. It can wobble while the pictures appear evenly, and a game that moves by that time stutters at a perfect 60 fps. Capping at a rate that does not divide the refresh rate, such as 45 on a 60 Hz screen, so that some pictures stay up twice as long. A full FIFO queue can stall the producer. Treating it as unlimited predicts impossible delays and hides back-pressure.

## In VR

Leave headset presentation scheduling to the XR compositor.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [VkPresentModeKHR](https://docs.vulkan.org/refpages/latest/refpages/source/VkPresentModeKHR.html) (Khronos Group). Read exactly when FIFO, mailbox and immediate modes replace an image.
- [The Elusive Frame Timing](https://medium.com/@alen.ladavac/the-elusive-frame-timing-168f899aec92) (Alen Ladavac (Croteam), 2018). Shows with short clips why a game at a steady 60 fps can still stutter: the time the game measures is not the time the picture appears.
- [Frame Pacing library](https://developer.android.com/games/sdk/frame-pacing) (Android Developers). See how presentation timestamps and fences address uneven delivery and queue buildup.
- [Myths and Misconceptions of Frame Pacing](https://www.youtube.com/watch?v=n0zT8YSSFzw) (Alen Ladavac (Croteam), 2019). Why a steady average frame time can still stutter: present timing, frame pacing and what to measure. From Croteam, who studied it in depth.

Shipped games:

- **Halo Infinite**: Physics and networked simulation stay on a fixed 60 Hz step with interpolation between ticks, systems that can take the real frame time do, and a job graph with declared dependencies replaces the hand-made schedule. [One Frame in 'Halo Infinite'](https://www.youtube.com/watch?v=IUiNUky-ibM)
