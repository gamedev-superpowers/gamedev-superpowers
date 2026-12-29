## 在这个粒子之前有多少个存活的粒子

你有 1,000,000 个粒子，还有一个计算着色器负责判断哪些粒子是存活的。存活的粒子应当在缓冲区中彼此相邻地排列，这样一次间接绘制（indirect draw）就能把它们全部画出来。每个存活的粒子都需要知道自己该写到哪里：它的槽位就是它前面存活粒子的数量。对每一个元素同时算出这个数字，就是一个==前缀和（prefix sum）==，也叫==扫描（scan）==。

```text
alive:   1 0 1 1 0 0 1 1
slot:    0 1 1 2 3 3 3 4     exclusive scan: 我前面所有元素的和
total:   5
```

在 CPU 上，这是一个五行的循环。而在有几万个线程的 GPU 上，它看起来不可能完成，因为每个输出都依赖于它前面的每一个输入。但它是可以做到的：流压缩（stream compaction）、基数排序（radix sort）、GPU 粒子发射器、光源列表、GPU 剔除、直方图均衡化以及稀疏体素构建，都建立在它之上。在这些场景中，每个线程都需要属于自己的输出槽位，而扫描能在几次短促的派发中找到所有槽位。

---

## 三种累加一行数据的方法

普通的循环需要 `n − 1` 次加法，分 `n − 1` 步完成。它不浪费任何一次加法，但也没有任何并行。

Hillis 和 Steele 的版本是最简单的并行方法。在第 `d` 步中，每个元素都加上它左边 `2^d` 位置的那个元素。经过 `log2(n)` 步之后，每个元素都保存了从开头到它自身为止的全部和。对于一百万个元素，只需要 20 步。但每一步几乎都要触碰每一个元素，因此总共大约要做 `n × log2(n)` 次加法，即 2000 万次，而不是 100 万次。

Blelloch 的版本（1990 年）是工作高效的（work-efficient），也就是说，它需要的加法次数与循环大致相同。它把这一行数据看作一棵树的底层，并且要遍历这棵树两次：

1. 上扫（reduce）。两两相加，再把成对的结果两两相加，并把部分和原地保存。最后一个元素会得到总和。
2. 下扫（down-sweep）。把最后一个元素置为 0，然后沿树往回走。每个节点把自己的值传给左子节点，并把 `value + 原左子节点的值` 传给右子节点。

这需要 `2 × log2(n)` 步和大约 `2n` 次加法：工作量是循环的两倍，但树的同一层上的所有节点都是并行运行的。

| n = 1,048,576 | 步数（深度） | 加法次数（工作量） |
| --- | --- | --- |
| 顺序循环 | 1,048,575 | 1,048,575 |
| Hillis–Steele | 20 | ≈ 1990 万 |
| Blelloch | 40 | ≈ 210 万 |

在 GPU 上，加法消耗带宽和功耗，而步数则消耗同步屏障（barrier）的开销。在一个 256 个线程的工作组内，Hillis 和 Steele 多出来的加法很便宜，而更简单的代码往往更胜一筹。对于一百万个元素，只有工作高效的版本才跟得上。

---

## CPU 上的 Blelloch 扫描

先在 CPU 上写出这个算法，并与普通循环对比测试。GPU 版本使用相同的索引计算，只是在每一步之间加一个屏障。

```js
// 原地的 exclusive Blelloch 扫描。适用于任意长度：补齐到 2 的幂。
function blellochScan(input) {
  let n = 1; while (n < input.length) n <<= 1;
  const a = new Uint32Array(n); a.set(input);
  // 上扫：步长 1, 2, 4, ...
  for (let s = 1; s < n; s <<= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) a[i] += a[i - s];        // 这个循环中的每个 i 都是并行运行的
  const total = a[n - 1];
  a[n - 1] = 0;
  // 下扫：步长 n/2, n/4, ..., 1
  for (let s = n >> 1; s >= 1; s >>= 1)
    for (let i = 2 * s - 1; i < n; i += 2 * s) { const t = a[i - s]; a[i - s] = a[i]; a[i] += t; }
  return { scan: a.subarray(0, input.length), total };
}

function sequentialScan(input) {
  const out = new Uint32Array(input.length); let sum = 0;
  for (let i = 0; i < input.length; i++) { out[i] = sum; sum += input[i]; }
  return { scan: out, total: sum };
}

// 在随机长度上测试，包括非 2 的幂的长度
for (let trial = 0; trial < 200; trial++) {
  const n = 1 + Math.floor(Math.random() * 5000);
  const v = Uint32Array.from({ length: n }, () => Math.floor(Math.random() * 4));
  const A = blellochScan(v), B = sequentialScan(v);
  if (A.total !== B.total || A.scan.some((x, i) => x !== B.scan[i])) throw new Error('mismatch at n=' + n);
}
console.log('blelloch scan matches the loop');
```
```plain
把一串数字变成累计和：每个位置得到它前面所有数字的和。它的写法让许多工作者可以分担这项工作。

1. 向上走时，把数字两两相加，再把成对的结果两两相加，直到最后一个位置保存了全部数字的和。
2. 把这个总和留出来，在它原来的位置写入 0。
3. 向下走时，从最大的组走到最小的组。在每个组里，两个位置交换并相加。这样就能把正确的累计值分布到整个列表中。
4. 作为对照，还有简单的方法：一个数字接着一个数字地累加。两种方法在 200 个随机列表上结果一致。
```

---

## 一个工作组扫描 512 个元素

每个线程把两个元素加载到共享内存（即其工作组的小而快的内存）中。树形计算在那里进行，每一层之间都有一个屏障。下面这个 WGSL 内核每个工作组扫描 512 个数字，并把每个块的总和写入第二个缓冲区：

```wgsl
const N: u32 = 512u;                       // 每个工作组的元素数，每个线程 2 个
@group(0) @binding(0) var<storage, read>       src:  array<u32>;
@group(0) @binding(1) var<storage, read_write> dst:  array<u32>;
@group(0) @binding(2) var<storage, read_write> sums: array<u32>;   // 每个工作组一个总和
var<workgroup> t: array<u32, 512>;

@compute @workgroup_size(256)
fn scan_block(@builtin(local_invocation_index) li: u32, @builtin(workgroup_id) wg: vec3u) {
  let base = wg.x * N;
  let len = arrayLength(&src);
  // 加载两个元素，尾部用 0 补齐（绝不能提前 return：每个线程都必须到达每一个屏障）
  t[2u * li]      = select(0u, src[base + 2u * li],      base + 2u * li      < len);
  t[2u * li + 1u] = select(0u, src[base + 2u * li + 1u], base + 2u * li + 1u < len);

  // 上扫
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
  // 保存块的总和，并清零根节点
  if (li == 0u) { sums[wg.x] = t[N - 1u]; t[N - 1u] = 0u; }

  // 下扫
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
在显卡上做同样的事。256 名工作者一组，负责处理 512 个数字的一个块。

1. 每名工作者加载两个数字。超出列表末尾的，就取 0 并留下来，因为每个人都必须到达每一个会合点。
2. 和之前一样向上走。每一轮中，有事可做的工作者减半。
3. 保留这个块的总和，因为它后面的块需要知道它前面有什么。然后把最后一个位置设为 0。
4. 和之前一样向下走，并写出结果。
```

这里的索引模式来自 GPU Gems 3（Harris、Sengupta 和 Owens，2007）。在 NVIDIA 和 AMD 的硬件上，共享内存被划分为若干个存储体（bank），每个存储体一次只能服务一次访问。在树的深层，正在使用的元素彼此相隔 2 的幂次。这时其中许多元素落在同一个存储体中，线程之间就必须相互等待。该章的解决办法是在每 16 个元素之后空出一个槽位，因为 2007 年的硬件有 16 个存储体，这样相邻的线程就会落在不同的存储体中。对于今天的 32 个存储体，做法是 `index + (index >> 5)`。

---

## 大于一个工作组的数组

一个工作组可以扫描它自己的块，但在同一次派发中，块与块之间不能相互等待。经典的解法是三次派发：

1. 扫描各个块。上面的内核独立扫描每个块，并把它的总和写入 `sums`。
2. 扫描块的总和。1,048,576 个元素是 2,048 个、每个 512 个元素的块；再用一个工作组（或一次递归调用）扫描这 2,048 个总和。
3. 相加。每个元素加上它所在块的扫描总和。

限制它的是内存流量：数据被读取两次、写入两次，大约要移动 `4n` 个元素，而直接复制只需 `2n`。Merrill 和 Garland 的==解耦回看（decoupled look-back）==（2016）把它压缩到了一次遍历。每个块一拿到自己的总和，就立即将其发布出去。然后它回看前面各个块已经发布的值并把它们加起来，直到找到一个已经包含了前面全部内容的值为止。他们的 CUB 实现速度大约与同样数据的 memcpy 相当。

问题在于可移植性。在回看过程中，一个块会在循环中等待另一个块写入的值，因此那个块必须在某个时刻能够运行。NVIDIA 上的 CUDA 保证了这一点。Vulkan、Metal 和 WebGPU 则没有承诺（需要搜索的术语是 forward progress，即前向进展）。Raph Levien（2021）讲解了为什么回看在每一种 GPU 和 API 上都不能保证完成，以及要让它可移植需要做什么。对于可移植的代码，三次派发的版本是安全的默认选择。只有在平台保证了前向进展，并且你已经测得确实有收益时，才使用单次遍历的版本。

---

## 把存活的粒子打包起来

把它们打包叫做流压缩（stream compaction）。对“存活”标记做 exclusive 扫描之后，只需两行：

```wgsl
// 在将 alive[] 扫描到 slot[] 之后
if (alive[i] == 1u) { packed[slot[i]] = particles[i]; }
// 绘制数量为 slot[n-1] + alive[n-1]，直接写入间接参数缓冲区
```
```plain
把粒子列表中的空隙合上。每个存活的粒子都知道它前面有多少个存活的粒子，而这个数字就是它的新位置。它们可以同时移动，因为没有两个粒子会得到同一个位置。
```

这不需要原子操作，而且数量也从不离开 GPU。顺序是稳定的：幸存者之间的相对位置保持不变，这对于透明物体排序和确定性很重要。基数排序对每一位数字做的也是同样的事：扫描各数位的直方图，于是每个键都知道自己的输出槽位。

---

## 失败模式

- 把 inclusive 和 exclusive 搞混。exclusive 扫描累加的是元素前面的所有值，inclusive 扫描还会把元素自身也加进去。压缩需要的是 exclusive 扫描。如果用了 inclusive，每个幸存者都会落到右边偏移一个槽位的地方，第一个槽位空着，而最后一次写入会越过末尾。
- 在屏障之前返回。一个线程如果因为超出了数组末尾而跳过了 `workgroupBarrier()`，整个工作组的行为就没有定义；在某些驱动上还会卡死。应如上面那样用零补齐。
- 溢出。32 位计数在 42.9 亿之后会溢出。字节大小的总和比计数更快达到这个值。应使用 64 位，或者用比字节更大的单位来计数。
- 在 CPU 上读取结果。在同一帧里把 `total` 映射回 JavaScript 或 C++ 会让流水线停顿。应把它写入间接参数缓冲区。
- 共享内存用得过多。512 个 `u32` 值只有 2 KB，在任何地方都没问题。1,024 个 `vec4` 或 4,096 个 `u32` 就已经占满 WebGPU 保证的 16 KB 了。块大时，同一时间能放进一个核心的工作组也更少。

---

## 来源

- Guy E. Blelloch, *Prefix Sums and Their Applications*，CMU 技术报告，1990：https://www.cs.cmu.edu/~guyb/papers/Ble93.pdf
- Mark Harris, Shubhabrata Sengupta, John D. Owens, *Parallel Prefix Sum (Scan) with CUDA*，GPU Gems 3 第 39 章，2007：https://developer.nvidia.com/gpugems/gpugems3/part-vi-gpu-computing/chapter-39-parallel-prefix-sum-scan-cuda
- Duane Merrill, Michael Garland, *Single-pass Parallel Prefix Scan with Decoupled Look-back*，NVIDIA 技术报告，2016：https://research.nvidia.com/publication/2016-03_single-pass-parallel-prefix-scan-decoupled-look-back
- Raph Levien, *Prefix sum on portable compute shaders*，2021：https://raphlinus.github.io/gpu/2021/11/17/prefix-sum-portable.html
