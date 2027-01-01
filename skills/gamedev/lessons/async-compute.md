# Async compute

Also called: async compute, asynchronous compute, compute queue, multiple queues, queue overlap, fence, ExecuteCommandBufferAsync, ERDGPassFlags::AsyncCompute, async tax, concurrent execution, overlap compute and graphics.

A second queue that fills the units a graphics pass leaves idle, if you pair the jobs well. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/async-compute/

## Symptoms

- GPU profiler shows units idle during shadow or depth passes
- async compute made the frame slower
- compute queue work flickers or corrupts on one vendor
- frame time did not improve after moving work to a compute queue
- how to overlap compute and graphics work

## Use it when

Use it on D3D12, Vulkan or consoles when a frame has a compute job (light culling, particle simulation, BVH builds, SSAO, histograms) that could run beside a graphics pass bound by a different unit. Skip it on WebGL, on hardware or drivers that serialize queues, and whenever profiling shows no gain: a synchronous compute pass is simpler and easier to debug.

## Not when

Do not pair two passes bound by the same unit. Do not ship async without a measured gain on each target GPU, and keep a synchronous fallback. Do not use queue priorities to order work. Do not add async compute on WebGL or platforms without separate queues.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- which passes pair: whether they fight for the same hardware
- what has to wait for the result: sync points and their gaps
- pass length: overlap against switching overhead
- queue priority and occupancy: which side slows down
- platform differences: a gain on one GPU and a loss on another
- a path with it off: the measurement

## Shipping bar

What a shipped version does that a first working version leaves out: Work that later passes need early stays on the graphics queue, self-contained work such as strand rasterization and shading overlaps the opaque lighting passes on the compute queue, and the frame is measured with it on and off.

Signs of the first-try version, to look for in a render or a run:
- No measurement with async disabled
- Per-pass timings grow and the frame does not shrink
- The graphics queue waits on a fence for the compute result

Measured cost: In Indiana Jones and the Great Circle, async compute hid about 0.5 ms of the hair passes on average.

From [Strand-based hair and fur in Indiana Jones and the Great Circle](https://www.advances.realtimerendering.com/s2025/content/Strand%20Hair%20in%20IJGC%20-%20Final%20Slides%20(Post-Conference).pdf).

## Targets and checks

Capture with async off and on and compare GPU frame time over 300 frames per target GPU. In the profiler timeline, confirm the compute work overlaps the intended graphics pass and that the graphics queue does not stall at the fence. Check unit throughput during the overlap: neither unit pinned above its solo peak, and no new cache-thrash stalls. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Move a compute pass to an async compute queue only when profiling shows a candidate pair. 1) Check what the job reads: it can only overlap passes that do not produce its inputs. Capture a frame and record, per pass, the top limiting unit (geometry/raster, ALU, memory bandwidth) from the vendor profiler. 2) Pair a compute job with a graphics pass that is limited by a different unit (for example ALU-bound light culling or BVH build beside geometry-bound shadow or depth passes). Do not pair two bandwidth-bound passes. 3) Submit the job on a compute queue (D3D12 COMMAND_LIST_TYPE_COMPUTE, a Vulkan queue family with COMPUTE and without GRAPHICS), signal a fence when it finishes, and wait on that fence on the graphics queue just before the first consumer. Transfer resource ownership (Vulkan queue family release/acquire barriers or D3D12 common state) at both ends. 4) Keep the synchronous path behind a toggle and compare GPU frame time over 300 frames for async on and off on each target GPU; ship async only where it wins. 5) Keep async jobs short enough to finish before their consumer, and do not rely on queue priorities to order work.

- **Unity:** Unity exposes async compute through Graphics.ExecuteCommandBufferAsync or ScriptableRenderContext.ExecuteCommandBufferAsync with a ComputeQueueType, and fences from CreateAsyncGraphicsFence and WaitOnAsyncGraphicsFence; HDRP can run some passes (light lists, SSAO, contact shadows, volumetric voxelization) async, toggled in the HDRP frame settings. Check SystemInfo.supportsAsyncCompute.
- **Unreal:** Unreal's RDG lets passes run async with ERDGPassFlags::AsyncCompute; r.RDG.AsyncCompute toggles it globally and some features have their own switch, such as r.Lumen.AsyncCompute. Compare with stat gpu and Unreal Insights GPU tracks for async on and off.
- **Godot:** Godot 4's RenderingDevice does not expose a separate async compute queue to scripts; compute work runs on the main queue. Order compute and draw work in one frame and profile with RenderDoc or a vendor profiler instead.

## Traps

Pairing two passes that are bound by the same unit, such as a G-buffer and SSAO that both need bandwidth. Waiting on the fence too early, so the graphics queue stalls anyway. Forgetting queue ownership transfers, which shows up as flicker or corrupted data on one vendor only. Assuming a gain without measuring async off; the tax from cache contention can make the frame slower. Long async jobs that are still running when their result is needed.

## In VR

VR frames are tight and often bandwidth-bound; async compute can hide culling or simulation under the eye renders, but measure on the headset GPU, and keep async jobs short so they never delay the compositor's deadline.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Deep Dive: Asynchronous Compute](https://gpuopen.com/download/GDC2017-Asynchronous-Compute-Deep-Dive.pdf) (Stephan Hodes (AMD) and Alex Dunn (NVIDIA), 2017). The joint AMD and NVIDIA talk: queue types, the async tax, good pairings (geometry-limited shadow rendering beside ALU-heavy light culling) and poor ones (bandwidth-limited G-buffer beside bandwidth-limited SSAO), resource contention and fence models. Always profile async on and off.
- [Leveraging Asynchronous Queues for Concurrent Execution](https://gpuopen.com/learn/concurrent-execution-asynchronous-queues/) (Stephan Hodes (AMD), 2016). How GCN schedules wavefronts from several queues on the same compute units, what the graphics queue can do that compute queues cannot, and a measured case where moving an upload to a copy queue saved almost 10 percent of the frame.
- [Advanced API Performance: Async Compute and Overlap](https://developer.nvidia.com/blog/advanced-api-performance-async-compute-and-overlap) (Vladimir Bondarev and Sriharsha Niverty (NVIDIA), 2021). NVIDIA's do and don't list: pick pairs by unit throughput, not only by occupancy; throughputs cannot stack past 100 percent; do not use queue priorities to order work; fences between the async and sync queues.
- [Multi-engine synchronization](https://learn.microsoft.com/en-us/windows/win32/direct3d12/user-mode-heap-synchronization) (Microsoft, 2025). The D3D12 model of 3D, compute and copy engines, one queue per engine, and fences as the only way to order work between them, with a worked copy, compute and draw example.
- [Using async compute to saturate GPU](https://docs.vulkan.org/samples/latest/samples/performance/async_compute/README.html) (Khronos Vulkan Samples). A runnable Vulkan sample that moves a compute post pass to a second queue beside fragment work, with queue family ownership transfers, and reports a modest measured win (21.8 ms against 22.9 ms).
  - Verified fact: Moving the compute post pass to overlap with fragment work brought the frame from 22.9 ms to 21.8 ms. The page says not to expect a large gain, because both kinds of work share the same shader cores.
- [Strand-based hair and fur in Indiana Jones and the Great Circle](https://www.advances.realtimerendering.com/s2025/content/Strand%20Hair%20in%20IJGC%20-%20Final%20Slides%20(Post-Conference).pdf) (Sergei Kulikov, 2025). A shipped feature split between the graphics and compute queues, with its timings with async compute off.
