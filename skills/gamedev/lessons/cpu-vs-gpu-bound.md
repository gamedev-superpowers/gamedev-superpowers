# CPU-bound or GPU-bound: where did my frame go

Also called: CPU-bound, GPU-bound, bottleneck, stat unit, game thread, render thread, frame timing, input latency, pipelining.

Three workers pass each frame along, and the slowest one sets the frame rate. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/cpu-vs-gpu-bound/

## Symptoms

- lowering graphics settings does not raise the frame rate
- the game is slow but the GPU usage is low
- removing gameplay systems does not help the frame rate
- the game feels sluggish even at a good frame rate
- frame rate drops in crowded scenes only

## Use it when

Use it first, every time a game misses its frame budget, and again after each optimization, because fixing one stage often hands the bottleneck to another. Look here too when a game feels sluggish although the frame rate looks fine: frames waiting in the queue add delay to every input.

## Not when

Do not use this classification alone for hitches: a single 80 ms spike is usually a shader compile, a garbage collection or a loading stall, not a bound stage. Profile spikes with a timeline capture of the exact frame.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The limiting stage: work removed anywhere else does not shorten the frame.
- Resolution: moves GPU pixel cost and leaves the CPU alone.
- Draw submission: looks like graphics, but it is CPU time.
- The longest chain of dependent work: a CPU can limit the frame while most of its cores are idle.
- Overlap between stages: running game logic and rendering on different frames raises the frame rate and adds latency.
- Waits: a sync point makes one processor look busy while it waits for the other.
- Frame cap, VSync and heat: they hide the real limit.

## Shipping bar

What a shipped version does that a first working version leaves out: Naughty Dog measured again after every change while bringing The Last of Us Remastered to 60 fps. The first PS4 port took 132 ms. With game and command work split into jobs the CPU frame was 55 ms. With most graphics features added, the frame was limited by the GPU. Once that was optimised, the CPU limited it again at 25 ms with many cores idle, because one chain of work could not be split further. Running game logic and render logic at the same time on different frames brought it to 15.5 ms.

Signs of the first-try version, to look for in a render or a run:
- One measurement at the start decides the whole optimisation plan
- Total CPU use is reported as a percentage, so an idle core hides a full one
- Graphics settings are lowered while the main thread is the limit
- The frame rate improves and nobody measures the added latency

From [Parallelizing the Naughty Dog Engine Using Fibers](http://www.swedishcoding.com/wp-content/uploads/2015/03/parallelizing_the_naughty_dog_engine_using_fibers.pdf).

## Targets and checks

Compare median and 99th percentile frame times for the same 300-frame path in all three runs. Check that the intended workload actually fell in each trace. Require a matching drop in frame time and busy time on the suspected limiting stage before claiming a speedup. Inspect geometry, waits and caps if neither test helps. Repeat after the fix. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Replay the slow scene uncapped with VSync off where supported. Record frame intervals and available CPU game, render and GPU timings for at least 300 frames. Separate work from waits on a timeline. Mark unsupported counters unavailable. Repeat with half the internal width and height, then with gameplay work disabled but the same visible scene. Profile the limiting work with a CPU timeline or GPU pass timings. Report mixed or capped results when appropriate. Measure input-to-display latency separately if needed.

- **Unity:** Enable Frame Timing Stats in Player Settings, then read FrameTimingManager in a development build; the Profiler's CPU Usage module shows the main and render threads, and the GPU module (where supported) shows GPU time. `Gfx.WaitForPresentOnGfxThread` can include GPU or VSync waits; `Gfx.WaitForCommands` on the render thread means it is waiting for commands from the main thread.
- **Unreal:** `stat unit` (Frame, Game, Draw, GPU, RHIT) and `stat unitgraph`; `r.ScreenPercentage 50` as the resolution test. Unreal Insights shows the game, render and RHI threads on one timeline with GPU timing; `ProfileGPU` breaks GPU time down by pass.
- **Godot:** Use Debugger > Profiler for frame and process times; Debugger > Visual Profiler splits CPU and GPU time per rendering step. For scripted viewport timings, call RenderingServer.viewport_set_measure_render_time(viewport_rid, true) before reading viewport_get_measured_render_time_gpu. Scale the 3D viewport with Rendering > Scaling 3D > Scale as the resolution test.

## Traps

Optimizing whatever looks expensive in a profiler without checking which stage is late. Measuring with VSync on, where every stage looks idle because all of them wait for the display. Reading the GPU time as the time the GPU was busy when it includes waiting for the CPU. Profiling in the editor instead of a build. Forgetting that the bottleneck moves: lowering resolution on a GPU-bound game can leave it CPU-bound at a frame rate only slightly higher.

## In VR

VR runtimes report CPU and GPU frame times separately (SteamVR frame timing, the Meta Performance HUD); missing the budget on either triggers reprojection. GPU-bound is the common case in VR because of the high resolution; use fixed or eye-tracked foveation before cutting content.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Best practices for profiling game performance](https://unity.com/how-to/best-practices-for-profiling-game-performance) (Unity Technologies). A flowchart from "over budget" to the late stage, with examples for a late main thread, render thread, worker thread and GPU. The reasoning holds in any engine.
- [The Peak-Performance-Percentage Analysis Method for Optimizing Any GPU Workload](https://developer.nvidia.com/blog/the-peak-performance-analysis-method-for-optimizing-any-gpu-workload/) (Louis Bavoil (NVIDIA), 2019). How to tell from GPU counters whether a frame is limited by the GPU at all, and which unit inside it is the limiter.
- [A trip through the Graphics Pipeline 2011](https://fgiesen.wordpress.com/2011/07/09/a-trip-through-the-graphics-pipeline-2011-index/) (Fabian Giesen, 2011). What happens between your draw call and the GPU: the driver, the command buffer and the queues that let CPU and GPU run frames apart.
- [Stat Commands in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/stat-commands-in-unreal-engine) (Epic Games, 2025). `stat unit` shows Frame, Game, Draw and GPU times side by side: the standard first look at which stage is late.
- [Frame timing manager introduction](https://docs.unity3d.com/Manual/frame-timing-manager.html) (Unity Technologies, 2025). Per-frame CPU main thread, render thread and GPU times in a build, and how to read them to find the bottleneck.
- [Debugger panel](https://docs.godotengine.org/en/stable/tutorials/scripting/debug/debugger_panel.html) (Godot Engine, 2025). Where to find the Profiler and Visual Profiler and which times each measures.
- [Tracy Profiler](https://github.com/wolfpld/tracy) (Bartosz Taudul). An open-source frame profiler that draws CPU threads and GPU zones on one timeline, the same picture as the demo.
- [Avoiding Catastrophic Performance Loss: Detecting CPU-GPU Sync Points](https://www.gdcvault.com/play/1020349/Avoiding-Catastrophic-Performance-Loss-Detecting) (John McDonald (NVIDIA), 2014). A third case besides CPU-bound and GPU-bound: one side stalls waiting for the other. The session shows how to detect and fix such sync points in Direct3D 11 and OpenGL.
- [Parallelizing the Naughty Dog Engine Using Fibers](http://www.swedishcoding.com/wp-content/uploads/2015/03/parallelizing_the_naughty_dog_engine_using_fibers.pdf) (Christian Gyrling (Naughty Dog), 2015, Slides 40 to 64). A shipped game whose limit moved from the CPU to the GPU and back, with the time at each step.
