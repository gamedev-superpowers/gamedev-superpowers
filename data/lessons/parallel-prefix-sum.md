## How many living particles come before this one

You have 1,000,000 particles and a compute shader that decides which ones are alive. The living ones should stand side by side in a buffer, so that one indirect draw can render them. Each living particle needs to know where to write: its slot is the number of living particles before it. That number, for every element at once, is a ==prefix sum==, or ==scan==.

```text
alive:   1 0 1 1 0 0 1 1
slot:    0 1 1 2 3 3 3 4     exclusive scan: sum of everything before me
total:   5
```

On a CPU this is a five-line loop. On a GPU with tens of thousands of threads it looks impossible, because every output depends on every input before it. It can be done, and stream compaction, radix sort, GPU particle emitters, light lists, GPU culling, histogram equalization and sparse voxel builds all rest on it. In each of them, every thread needs an output slot of its own, and a scan finds all the slots in a few short dispatches.

---

## Three ways to add up a row

The plain loop needs `n − 1` additions in `n − 1` steps. It wastes no addition, and nothing runs in parallel.

Hillis and Steele's version is the simplest parallel one. In step `d`, every element adds the element `2^d` places to its left. After `log2(n)` steps, each element holds the sum of everything up to and including itself. That is only 20 steps for a million elements. But every step touches almost every element, so the total is about `n × log2(n)` additions, 20 million instead of 1 million.

Blelloch's version (1990) is ==work-efficient==, which means that it needs about as few additions as the loop. It treats the row as the bottom of a tree and goes through that tree twice:

1. Up-sweep (reduce). Add pairs, then pairs of pairs, and store the partial sums in place. The last element ends up holding the total.
2. Down-sweep. Set the last element to 0, then walk back down the tree. Each node passes its value to its left child, and passes `value + old left child` to its right child.

That is `2 × log2(n)` steps and about `2n` additions: twice the work of the loop, and all nodes on one level of the tree run in parallel.

| n = 1,048,576 | Steps (depth) | Additions (work) |
| --- | --- | --- |
| Sequential | 1,048,575 | 1,048,575 |
| Hillis and Steele | 20 | ≈ 19.9 million |
| Blelloch | 40 | ≈ 2.1 million |

On a GPU, additions cost bandwidth and power, and steps cost barriers. Inside one workgroup of 256 threads, the extra additions of Hillis and Steele are cheap, and the simpler code often wins. For a million elements, only a work-efficient version keeps up.

---

## Blelloch's scan on the CPU

Write the algorithm on the CPU first and test it against the plain loop. The GPU version is ==the same index math with a barrier between steps==.

```js
// Exclusive Blelloch scan, in place. Works for any length: pads to a power of two.
function blellochScan(input) {
  let n = 1; while (n < input.length) n <<= 1;
  const a = new Uint32Array(n); a.set(input);
  // up-sweep: stride 1, 2, 4, ...
  for (let s = 1; s < n; s <<= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) a[i] += a[i - s];        // every i in this loop runs in parallel
  const total = a[n - 1];
  a[n - 1] = 0;
  // down-sweep: stride n/2, n/4, ..., 1
  for (let s = n >> 1; s >= 1; s >>= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) { const t = a[i - s]; a[i - s] = a[i]; a[i] += t; }
  return { scan: a.subarray(0, input.length), total };
}

function sequentialScan(input) {
  const out = new Uint32Array(input.length); let sum = 0;
  for (let i = 0; i < input.length; i++) { out[i] = sum; sum += input[i]; }
  return { scan: out, total: sum };
}

// test on random sizes, including non-powers of two
for (let trial = 0; trial < 200; trial++) {
  const n = 1 + Math.floor(Math.random() * 5000);
  const v = Uint32Array.from({ length: n }, () => Math.floor(Math.random() * 4));
  const A = blellochScan(v), B = sequentialScan(v);
  if (A.total !== B.total || A.scan.some((x, i) => x !== B.scan[i])) throw new Error('mismatch at n=' + n);
}
console.log('blelloch scan matches the loop');
```
```plain
Turns a list of numbers into running totals: each place gets the sum of everything before it. It is written so that many workers could share the job.

1. On the way up, add the numbers in pairs, then the pairs in pairs, until the last place holds the sum of all.
2. Put this total aside, and write 0 in its place.
3. On the way down, go from the largest groups to the smallest. In each group, two places swap and add. This spreads the right totals over the whole list.
4. For comparison, there is the simple way: one number after another. The two agree on 200 random lists.
```

---

## One workgroup scans 512 elements

Each thread loads two elements into shared memory, the small fast memory of its workgroup. The tree runs there, and ==a barrier separates every level==. This WGSL kernel scans 512 numbers per workgroup and writes each block's total to a second buffer:

```wgsl
const N: u32 = 512u;                       // elements per workgroup, 2 per thread
@group(0) @binding(0) var<storage, read>       src:  array<u32>;
@group(0) @binding(1) var<storage, read_write> dst:  array<u32>;
@group(0) @binding(2) var<storage, read_write> sums: array<u32>;   // one total per workgroup
var<workgroup> t: array<u32, 512>;

@compute @workgroup_size(256)
fn scan_block(@builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let base = wg.x * N;
  let len = arrayLength(&src);
  // load two elements, padding the tail with 0 (never return early: every thread must reach each barrier)
  t[2u * li]      = select(0u, src[base + 2u * li],      base + 2u * li      < len);
  t[2u * li + 1u] = select(0u, src[base + 2u * li + 1u], base + 2u * li + 1u < len);

  // up-sweep
  var offset = 1u;
  for (var d = N >> 1u; d > 0u; d >>= 1u) {
    workgroupBarrier();
    if (li < d) {
      let ai = offset * (2u * li + 1u) - 1u;
      let bi = offset * (2u * li + 2u) - 1u;
      t[bi] += t[ai];
    }
    offset <<= 1u;
  }
  // save the block total and clear the root
  if (li == 0u) { sums[wg.x] = t[N - 1u]; t[N - 1u] = 0u; }

  // down-sweep
  for (var d = 1u; d < N; d <<= 1u) {
    offset >>= 1u;
    workgroupBarrier();
    if (li < d) {
      let ai = offset * (2u * li + 1u) - 1u;
      let bi = offset * (2u * li + 2u) - 1u;
      let x = t[ai]; t[ai] = t[bi]; t[bi] += x;
    }
  }
  workgroupBarrier();
  if (base + 2u * li      < len) { dst[base + 2u * li]      = t[2u * li]; }
  if (base + 2u * li + 1u < len) { dst[base + 2u * li + 1u] = t[2u * li + 1u]; }
}
```
```plain
The same on the graphics card. A team of 256 workers handles a block of 512 numbers.

1. Each worker loads two numbers. Past the end of the list it takes a 0 and stays, because everybody has to come to each meeting point.
2. Go up, as before. In each round, half as many workers have something to do.
3. Keep the total of the block, because the blocks after it need to know what came before them. Then set the last place to 0.
4. Go down, as before, and write the results.
```

The index pattern is the GPU Gems 3 one (Harris, Sengupta and Owens 2007). On NVIDIA and AMD hardware, shared memory is divided into banks, and each bank serves one access at a time. In the deep levels of the tree, the elements in use lie a power of two apart. Many of them are then in the same bank, and the threads have to wait for each other. The chapter's fix leaves one empty slot after every 16 elements, because its 2007 hardware had 16 banks, so neighboring threads land in different ones. With today's 32 banks that is `index + (index >> 5)`.

---

## Arrays larger than a workgroup

A workgroup can scan its own block, but blocks cannot wait for each other inside one dispatch. The classic answer is ==three dispatches==:

1. Scan the blocks. The kernel above scans each block on its own and writes its total to `sums`.
2. Scan the block totals. 1,048,576 elements are 2,048 blocks of 512; one more workgroup (or a recursive call) scans those 2,048 totals.
3. Add. Every element adds its block's scanned total.

Memory traffic is what limits it: the data is read twice and written twice, about `4n` element moves, while a straight copy is `2n`. Merrill and Garland's ==decoupled look-back== (2016) gets to one pass. Each block publishes its own total as soon as it has it. Then it looks back at the values that the blocks before it have published and adds them, until it finds one that already includes everything before it. Their CUB implementation reaches about the speed of a memcpy of the same data.

The catch is portability. In a look-back, a block waits in a loop for a value that another block will write, so that other block has to run at some point. CUDA on NVIDIA guarantees this. Vulkan, Metal and WebGPU do not promise it (the term to search for is forward progress). Raph Levien (2021) walks through why the look-back is not guaranteed to finish on every GPU and API, and what it takes to make it portable. For portable code, the version with three dispatches is the safe default. Use the single pass where the platform guarantees progress and you have measured the win.

---

## Packing the living particles

Packing them is called ==stream compaction==. With an exclusive scan of the "alive" flags it takes two lines:

```wgsl
// after scanning alive[] into slot[]
if (alive[i] == 1u) { packed[slot[i]] = particles[i]; }
// the draw count is slot[n-1] + alive[n-1], written straight into the indirect args buffer
```
```plain
Closes the gaps in a list of particles. Each living particle knows how many living ones come before it, and this number is its new place. All of them can move at the same time, because no two get the same place.
```

This needs no atomics, and ==the count never leaves the GPU==. The order is stable: survivors keep their places relative to each other, which matters for transparent sorting and determinism. Radix sort does the same for each digit: scan the digit histograms, and every key knows its output slot.

---

## Failure modes

- Mixing up inclusive and exclusive. An exclusive scan adds everything before an element, and an inclusive one adds the element itself as well. Compaction needs the exclusive scan. With the inclusive one, every survivor lands one slot too far to the right, the first slot stays empty, and the last write goes past the end.
- Returning before a barrier. A thread that skips `workgroupBarrier()` because it is past the end of the array makes the whole group undefined; on some drivers it hangs. Pad with zeros instead, as above.
- Overflow. 32-bit counts overflow after 4.29 billion. Sums of byte sizes reach that sooner than counts do. Use 64 bits, or count in a larger unit than bytes.
- Reading results on the CPU. Mapping `total` back to JavaScript or C++ in the same frame stalls the pipeline. Write it into an indirect argument buffer instead.
- Too much shared memory. 512 `u32` values are 2 KB, fine everywhere. 1,024 `vec4` values or 4,096 `u32` values already fill the 16 KB that WebGPU guarantees. Large blocks also mean that fewer workgroups fit on a core at the same time.

---

## Sources

- Guy E. Blelloch, *Prefix Sums and Their Applications*, CMU technical report, 1990: https://www.cs.cmu.edu/~guyb/papers/Ble93.pdf
- Mark Harris, Shubhabrata Sengupta, John D. Owens, *Parallel Prefix Sum (Scan) with CUDA*, GPU Gems 3 chapter 39, 2007: https://developer.nvidia.com/gpugems/gpugems3/part-vi-gpu-computing/chapter-39-parallel-prefix-sum-scan-cuda
- Duane Merrill, Michael Garland, *Single-pass Parallel Prefix Scan with Decoupled Look-back*, NVIDIA technical report, 2016: https://research.nvidia.com/publication/2016-03_single-pass-parallel-prefix-scan-decoupled-look-back
- Raph Levien, *Prefix sum on portable compute shaders*, 2021: https://raphlinus.github.io/gpu/2021/11/17/prefix-sum-portable.html
