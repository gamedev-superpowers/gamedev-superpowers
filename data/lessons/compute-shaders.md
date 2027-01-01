## What a GPU thread is

The word thread misleads many people who write their first compute shader. A thread on the CPU goes its own way. A thread on the GPU belongs to a fixed bundle, and the whole bundle takes the same step at the same time.

NVIDIA calls the bundle a ==warp== (32 threads). AMD calls it a wavefront, or wave (32 or 64 threads). Each place in a bundle is a lane. All lanes run the same instruction at the same moment, each on its own data:

```text
Workgroup (64 threads), sits on ONE compute unit / SM, shares 16 to 32 KB fast LDS
├── Wave 0: [lane 0 .. lane 31]  <-- executes 1 instruction in lockstep
└── Wave 1: [lane 32 .. lane 63] <-- executes 1 instruction in lockstep
```

Three things follow from this:

1. ==A branch can cost both sides.== Say 1 lane of a 32-lane warp takes the `if`, and the other 31 take the `else`. The hardware runs both blocks one after the other, and switches off the lanes that do not take part. If the two blocks cost the same, the warp needs twice the time.
2. Neighboring lanes should read neighboring memory. When lanes `0..31` read 4-byte floats that lie side by side, `buf[i]`, one fetch of 128 bytes serves the whole warp. This is called ==coalescing==. With `buf[i * 17]` or `buf[randomIndex[i]]`, the same instruction can need up to 32 separate fetches.
3. A barrier works only inside one workgroup. The threads of a workgroup share fast memory on the chip (`var<workgroup>` in WGSL, `groupshared` in HLSL, `shared` in GLSL), and they can wait for each other at `workgroupBarrier()`. Two workgroups cannot wait for each other inside one dispatch. End the dispatch and start a second pass for that.

---

## Adding up many numbers

Suppose you want to count living particles, or add up an array of 100,000 numbers, on the GPU.

In the simplest version, every thread calls `atomicAdd(&total, value)`. An atomic operation lets only one thread at a time change a value in memory. So all 100,000 threads stand in line for the same address, and a GPU made to do thousands of things at once does them one by one.

The better version adds up the numbers of each workgroup in shared memory first. After that, ==a workgroup needs a single atomic==. With groups of 64 or 256 threads, there are 64 or 256 times fewer of them:

```wgsl
@group(0) @binding(0) var<storage, read>       input: array<u32>;
@group(0) @binding(1) var<storage, read_write> total: atomic<u32>;

const GROUP_SIZE: u32 = 64u;
var<workgroup> scratch: array<u32, 64>;

@compute @workgroup_size(64)
fn sum_reduce(
    @builtin(global_invocation_id)  gid: vec3u,
    @builtin(local_invocation_index) li: u32,
) {
    // 1. Guard the tail. With ceil(N / 64) groups, the last one has threads
    //    with gid.x >= arrayLength(&input). They add 0 and do not return,
    //    because every thread has to reach the workgroupBarrier() below.
    let n = arrayLength(&input);
    scratch[li] = select(0u, input[gid.x], gid.x < n);
    workgroupBarrier();

    // 2. Sequential-addressing tree reduction:
    //    stride = 32, 16, 8, 4, 2, 1.
    //    Adjacent lanes touch adjacent banks of shared memory, so they do not collide.
    for (var stride = GROUP_SIZE >> 1u; stride > 0u; stride >>= 1u) {
        if (li < stride) {
            scratch[li] += scratch[li + stride];
        }
        // Outside the if, so that every thread reaches it.
        workgroupBarrier();
    }

    // 3. Only lane 0 touches global memory: 1 atomic per 64 elements.
    if (li == 0u) {
        atomicAdd(&total, scratch[0]);
    }
}
```
```plain
Adds up a long list of numbers on the graphics card, in teams of 64 workers.

1. Each worker fetches one number. At the end of the list there may be none left, and the worker takes a 0. It cannot leave early, because the team waits for everybody at each meeting point.
2. Half of the workers add the number of a partner to their own. Then half of those do the same, and so on. After six rounds, the first worker holds the sum of all 64.
3. Only this worker adds to the grand total. All workers of all teams have to take turns there, so it helps that only one in 64 comes.
```

On the CPU side, round the number of groups up:

```js
// Math.floor(n / 64) would drop the last n % 64 items.
// Math.ceil covers them all, and the shader adds 0 for the threads left over.
const groups = Math.ceil(n / 64);
pass.dispatchWorkgroups(groups);
```

> [!WARNING] Do not `return` above a `workgroupBarrier()`
> In WGSL, SPIR-V and HLSL, every thread of a workgroup has to reach the same `workgroupBarrier()`. If the threads past the end of the array return early, the shader fails validation, or the GPU hangs until the system resets its driver (a TDR on Windows).

---

## Choosing the size of a workgroup

64 is a safe size to start with.

- It is a multiple of 32 (NVIDIA warps, RDNA wave32, Apple Silicon) and of 64 (AMD GCN and RDNA wave64). With 33 threads in a group, 31 of the 32 lanes in its second warp have nothing to do.
- ==Larger groups== (512 or 1,024) ==are not always faster==. Each core of the GPU has a fixed amount of registers and shared memory. An NVIDIA core has 65,536 registers, which is 256 KB, and 64 KB or more of shared memory. A shader with 1,024 threads that needs many registers can fill a core with a single workgroup. When its threads then wait for video memory, about 300 to 500 cycles, the core has no other group to work on.

| Workload | Good workgroup shape | Why |
| --- | --- | --- |
| Particles, culling, prefix sum (1D) | `(64, 1, 1)` or `(128, 1, 1)` | Neighboring threads read neighboring places in a buffer |
| Image filter, Hi-Z, tile lighting (2D) | `(8, 8, 1)` or `(16, 16, 1)` | Textures are stored in small tiles, so a square group reads pixels that lie close together in memory |
| Volume, or froxel grid: the camera's view cut into boxes (3D) | `(4, 4, 4)` | The same in three dimensions, without going over 64 threads |

---

## Reading results back to the CPU

The GPU runs 1 to 3 frames behind the CPU. A call that waits for a result (`ComputeBuffer.GetData`, `buffer_get_data`, or `await mapAsync()` inside the frame loop) stops the CPU until the GPU has finished everything before it. That can cost most of a frame.

So ==keep the data on the GPU==:

- Particles: the compute shader writes position and velocity to a storage buffer, and the vertex shader reads the same buffer (`drawIndirect` or vertex pulling). The CPU never touches it.
- Culling: the compute shader writes the numbers of the visible instances and counts them in the arguments of an indirect draw. `DrawIndexedIndirect` reads that count on the GPU.
- When the CPU does need a number, such as a particle count to show on the screen, use 2 or 3 buffers in turn (`AsyncGPUReadback`, or `mapAsync` without waiting). The number is then 2 or 3 frames old.

---

## When to use a compute shader

- Use one for ==many thousands of independent items== whose results stay on the GPU: particles, frustum and Hi-Z culling, skinning, cloth and fluid grids, light clustering, terrain generation.
- Use something else for a few hundred items, because starting the work costs more than a loop on the CPU. The same goes for decisions that the CPU needs in this frame, such as AI and hitboxes. For a full-screen effect in which every pixel is independent, a fragment shader is simpler.
