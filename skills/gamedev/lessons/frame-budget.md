# Frame budget

Also called: frame time, ms per frame, 60 fps budget, 16.6 ms, stat unit, stat unitgraph, FrameTimingManager, frame rate, FPS drops, frame pacing, frame time spikes, performance budget.

How much time one frame can spend. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/frame-budget/

## Symptoms

- frame rate drops but you don't know why
- optimizing something didn't help
- CPU and GPU both look busy

## Use it when

Set the budget at the start of a project and check it every week, not at the end. Set it per platform: a phone also has to stay cool for half an hour, so it can use much less than its peak speed. In VR a missed frame can make people ill, so leave more room.

## Not when

The budget is a planning tool, not a technique, so do not use it to justify shaving a system that is already under its share while the other side (CPU or GPU) is the one finishing last. Do not use a single 16.7 ms for every platform; set one per target, and give phones less than their peak for heat. An average under budget does not rule out hitches: periodic spikes need their own diagnosis (garbage collection, loading, shader compilation). Do not chase 120 fps in a turn-based or puzzle game where 30 or 60 is plenty.

## Targets and checks

On the slowest device you support, in a packaged build with vsync off, log CPU ms and GPU ms per frame for 60 s over a repeatable path (Unity FrameTimingManager, Unreal `stat unit`, Godot Visual Profiler). Print median, p99 and worst frame. Assert p99 is below the target minus about 10% headroom (about 15 ms for 60 Hz) and that no frame exceeds 2x the median. Print a per-system table in ms for each side and check that it adds up to the measured CPU or GPU time, so that nothing is missing; report which side is slower and re-measure the same scene after each change. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick a target frame time and split it between systems, leaving about 10% free, and about 35% on phones so that they stay cool. Measure the CPU and the GPU separately on the slowest machine you support. Record the 99th percentile as well as the average. Fix the side that finishes last, change one thing, and measure the same scene again.

- **Unity:** Profiler + Frame Debugger; ProfilerMarker / ProfilerRecorder in code; FrameTimingManager for CPU/GPU frame times, with Frame Timing Stats switched on in the Player settings for release builds. Its results arrive four frames late.
- **Unreal:** `stat unit` / `stat unitgraph` (Game, Draw, GPU, RHIT), `stat gpu`, Unreal Insights with -trace=default,counters. `DumpTicks` lists every ticking actor and component. Add your own scopes with SCOPE_CYCLE_COUNTER or SCOPED_NAMED_EVENT. Profile a packaged build, not the editor.
- **Godot:** Debugger > Profiler and Visual Profiler; Performance.get_monitor() for in-game overlays.

## Traps

Trusting average FPS, which hides the one slow frame per second that players feel. Timing the draw calls on the CPU and calling it GPU time; the GPU does that work later. Measuring inside the editor, or in an empty level. Adding up CPU and GPU times, when they run side by side and the slower one sets the pace.

## In VR

Budgets are 11.1 ms at 90 Hz and 8.3 ms at 120 Hz, for two views, and missing one triggers reprojection or judder that players feel. Budget with headroom (target ~80% of the frame) and profile on the device.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Best practices for profiling game performance](https://unity.com/how-to/best-practices-for-profiling-game-performance) (Unity Technologies). Starts with the frame budget: why milliseconds beat frames per second, how to tell which side is late, and how much room a phone needs to stay cool.
- [Myths and Misconceptions of Frame Pacing](https://www.youtube.com/watch?v=n0zT8YSSFzw) (Alen Ladavac (Croteam), 2019). Why a steady average frame time can still stutter: present timing, frame pacing and what to measure. From Croteam, who studied it in depth.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 10 Tools for Debugging and Development and Ch. 8 The Game Loop). How a real engine splits a frame, measures it and budgets each subsystem.
- [Tracy Profiler](https://github.com/wolfpld/tracy) (Bartosz Taudul). Free frame profiler with CPU/GPU zones, used in many shipped engines; its manual is a good primer on instrumenting a frame.
- [Unity Manual — Profiler overview](https://docs.unity3d.com/Manual/Profiler.html) (Unity, 2024). Where to look first in Unity: CPU main/render thread, GPU module, ProfilerMarker for your own code.
- [Unreal Engine Game Optimization on a Budget](https://tomlooman.com/unreal-engine-optimization-talk/) (Tom Looman, 2022). Write-up of his JetBrains GameDev Day talk. Covers profiling setup (packaged build, vsync off, lighting built), finding the bottleneck thread, Unreal Insights trace channels and bookmarks, and `DumpTicks` / `memreport -full` for game-thread and memory cost.
- [Adding Counters & Traces to Unreal Insights & Stats System](https://tomlooman.com/unreal-engine-profiling-stat-commands/) (Tom Looman, 2026). How to make your own code show up in the budget: `DECLARE_CYCLE_STAT` + `SCOPE_CYCLE_COUNTER` for timings, `TRACE_COUNTER_SET` for counts (needs `-trace=counters`), and `SCOPED_NAMED_EVENT` to see which class ran the code.
- [The Road to 60 fps in The Witcher 4 Unreal Engine 5 Tech Demo](https://www.youtube.com/watch?v=ji0Hfiswcjo) (Epic Games / CD Projekt Red, 2025). Not by Looman (he links it from his 5.7 notes). Epic and CD Projekt Red on getting rendering, animation and streaming to a steady 60 fps on PS5: a concrete console frame-budget case.
- [GPU Gems: Programming Techniques, Tips, and Tricks for Real-Time Graphics](https://developer.nvidia.com/gpugems/gpugems/contributors) (Randima Fernando (ed.), 2004, Ch. 28 Graphics Pipeline Performance). A step-by-step method to find which pipeline stage is the bottleneck before optimizing.
- [Frame Pacing library](https://developer.android.com/games/sdk/frame-pacing) (Android Developers). See how presentation timestamps and fences address uneven delivery and queue buildup.

Shipped games:

- **Marvel's Spider-Man**: Fitting a dense Manhattan on disc and streaming it at web-swinging speed required rethinking asset counts, streaming and lighting. ['Marvel's Spider-Man': A Technical Postmortem](https://gdcvault.com/play/1026496)
- **Ghost of Tsushima**: Moving to fine-grained streaming made a seamless open world with fast loads possible, with clear trade-offs in build and runtime complexity. [Zen of Streaming: Building and Loading 'Ghost of Tsushima'](https://gdcvault.com/play/1027205/Zen-of-Streaming-Building-and)
- **The Lab / Aperture Robot Repair**: Adaptive quality changes resolution and MSAA from measured GPU time: drop two levels when a frame passes 90% of the budget, raise one after three frames under 70%. With it, Robot Repair held 90 fps on an NVIDIA 680. Reprojection is only the last resort. [Advanced VR Rendering Performance](https://www.gdcvault.com/play/1023522/Advanced-VR-)
- **DOOM (1993)**: To hit 35 Hz on a 386, DOOM uses 16.16 fixed-point integers and lookup tables (finesine, tantoangle) in place of floating point and trig calls. It fakes lighting by picking a darker palette row (COLORMAP) with distance, and draws monsters as one of 8 sprite angles. [DOOM Open Source Release](https://github.com/id-Software/DOOM)
