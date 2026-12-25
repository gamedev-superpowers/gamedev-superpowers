# How a GPU runs your code

Also called: warp, wavefront, SIMT, occupancy, latency hiding, streaming multiprocessor, compute unit, register pressure, divergence.

Thousands of tiny threads, run in lockstep groups, hiding slow memory by switching. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gpu-architecture/

## Symptoms

- a shader got slower after removing math
- GPU utilization is high but throughput is low
- compute shader is slower than the CPU version
- branchy shader is much slower than expected
- profiler reports low occupancy or memory stalls

## Use it when

Use this model whenever you write shaders or compute kernels and want to know why one version is faster: heavy post-processing, particles, culling, simulation, anything that runs per pixel or per element. It also explains why GPUs are bad at small or branchy jobs that a CPU finishes faster.

## Not when

Do not chase maximum occupancy for its own sake: kernels that reuse data in registers can be faster at lower occupancy. Do not move small, branch-heavy or sequential tasks to the GPU just because it has more cores.

## Targets and checks

Read registers per thread and computed occupancy for the kernel from the profiler; after a change, compare both and the measured GPU time. Check stall reasons (memory dependency vs execution) to confirm latency is the limiter. Test workgroup sizes 32, 64, 128 and 256 and keep the fastest on each target vendor. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When writing or reviewing GPU code, check occupancy and latency hiding. Read register and shared-memory use per thread from the compiler (RGA / RGP for AMD, Nsight Compute or the -Xptxas -v report for CUDA, the shader compiler statistics in PIX) and compute resident warps per core = min(hardware max, register file / (registers per thread x warp size), shared memory / per-group use). For memory-bound kernels aim for enough warps to cover memory latency (warps >= latency / instructions between loads). Keep threads of a warp on the same branch where possible (sort or bin work so neighbours take the same path), size workgroups as multiples of the warp/wave width (64 covers both vendors), and coalesce memory access so consecutive threads read consecutive addresses. Measure with a GPU profiler's occupancy and stall-reason counters before and after each change.

- **Unity:** Compile a shader and use Unity's shader compiler output or a platform profiler (PIX, Nsight, RGP via a native build) to read register counts. Size compute [numthreads] as 64 or a multiple; wave intrinsics need `#pragma require wavebasic`.
- **Unreal:** `r.ShaderDevelopmentMode` and the shader compiler stats show instruction counts; PIX or RGP captures show occupancy and stall reasons per dispatch. Wave intrinsics are available in global shaders on SM6 platforms.
- **Godot:** RenderingDevice compute shaders declare local_size; use 64. Godot does not show register counts; capture with RenderDoc or a vendor profiler on Vulkan to see occupancy.

## Traps

Launching too few threads (a few hundred) and expecting GPU speed. Workgroup sizes that are not multiples of 32 or 64, leaving lanes idle in every warp. Large per-thread arrays that spill to slow memory or eat registers. Data-dependent branches that split warps, so both sides run. Uncoalesced memory access, where neighboring threads read far-apart addresses and each warp makes 32 trips instead of one.

## In VR

VR pushes pixel throughput, so shader occupancy matters more; mobile VR GPUs (tile-based) have their own register limits and smaller warps. Profile on the headset GPU with its vendor tools.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Occupancy explained](https://gpuopen.com/learn/occupancy-explained/) (AMD GPUOpen, 2023). How registers, LDS and wave limits set occupancy on RDNA, why it hides latency, and when higher occupancy does not help.
- [CUDA Programming Guide](https://docs.nvidia.com/cuda/cuda-programming-guide/index.html) (NVIDIA, 2025). How the hardware runs threads, from the maker: warps, scheduling, divergence and the memory hierarchy. The appendix on compute capabilities lists registers and warps per core for every chip.
- [RDNA Architecture (white paper)](https://www.amd.com/system/files/documents/rdna-whitepaper.pdf) (AMD, 2019). AMD's compute unit in detail: wave32 and wave64, SIMD units, schedulers and caches.
- [A trip through the Graphics Pipeline 2011](https://fgiesen.wordpress.com/2011/07/09/a-trip-through-the-graphics-pipeline-2011-index/) (Fabian Giesen, 2011). Shader cores, warps and latency hiding explained from a programmer's point of view, inside a walk through the whole pipeline.
- [Using CUDA Warp-Level Primitives](https://developer.nvidia.com/blog/using-cuda-warp-level-primitives/) (NVIDIA, 2018). Shows threads of a warp cooperating directly (shuffles, ballots), which makes the warp as a unit concrete.
