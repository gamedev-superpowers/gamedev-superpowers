## 通用堆向你收取的两笔费用

如果一个游戏把所有东西都交给 `malloc` 和 `free`（或 `new` 和 `delete`），它要付两笔费用。

第一笔费用是==时间==。通用分配器必须接受任意大小、任意顺序释放、来自任意线程的请求。为此它要维护空闲链表、拆分和合并块，还要加锁。在下面的程序里，通过 Windows C 运行时的 `malloc`，每帧 2,000 次小分配在五轮运行中每次耗时 140 到 370 纳秒：每帧要花四分之一到四分之三毫秒，而这些内存反正在帧末都会被丢弃。

第二笔费用是==碎片化（fragmentation）==。短命块和长命块交错分布，短命的被释放后，长命的留下来，成为一个个孤岛。空闲内存其实是存在的，只是不在同一块连续的地方。在下面的模拟中，堆找不到 46 个块的空间，而此时有 195 个块是空闲的，因为最大的空洞只有 28 个块。在内存预算固定的主机上，这会在玩了一小时之后变成一次崩溃。

两笔费用来自同一个错误：让一个对生命周期一无所知的分配器，去管理你早已知道生命周期的对象。

---

## 游戏知道对象的生命周期

把游戏里的分配按存活时间排序，几乎全部可以归入几类：

| 生命周期 | 例子 | 分配器 |
| --- | --- | --- |
| 一帧 | HUD 的字符串、寻路结果、剔除列表、命令缓冲区 | ==帧竞技场（frame arena）==，每帧重置 |
| 两帧 | GPU 或任务在写入它的那一帧之后还要读取的数据 | 两个帧竞技场，交替使用 |
| 一关 | 关卡几何体、导航网格、生成的道具 | 关卡竞技场，卸载时重置 |
| 大量短命、大小统一 | 子弹、粒子、敌人、声音通道 | 固定大小槽位的==对象池（pool）== |
| 整个运行期间 | 引擎系统、资源注册表 | 启动时一次性分配 |
| 未知 | 用户生成的内容、编辑器工具 | 通用堆（它仍然有用） |

David Hanson 在 1990 年描述了竞技场的思路：按生命周期把分配归组，每组一次性全部释放。Naughty Dog 的引擎把任务系统跑在带标签的逐帧堆上，这些堆在使用它们的所有帧都完成之后整体释放（Christian Gyrling，GDC 2015）。Unity 则以 `Allocator.Temp`、`TempJob` 和 `Persistent` 向 C# 提供同样的思路。

---

## 完整程序

它可以用任何支持 C11 的编译器构建：`cc -std=c11 -O2 -DNDEBUG arena.c -o arena`，并且在 AddressSanitizer 和 UBSan 下运行干净。（这里的数字来自 Windows 上的 `zig cc`，链接的是 Windows C 运行时的 `malloc`；其他平台的分配器不同，请在你自己的平台上运行。）

```c
// 竞技场、对象池和首次适配堆，并排放在一起。构建：cc -O2 arena.c -o arena && ./arena
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
#include <time.h>

// ---------- 竞技场：一个只会向前移动的指针 ----------
typedef struct { uint8_t *base; size_t cap, used, peak; } Arena;

Arena arena_make(size_t cap) { Arena a = { malloc(cap), cap, 0, 0 }; assert(a.base); return a; }

void *arena_push(Arena *a, size_t size, size_t align) {      // align 必须是 2 的幂
    size_t start = (a->used + (align - 1)) & ~(align - 1);
    if (start + size > a->cap) return NULL;                   // 空间不足：由调用者决定（调试版本中断言）
    a->used = start + size;
    if (a->used > a->peak) a->peak = a->used;
    return a->base + start;
}
#define PUSH(a, T, n) ((T *)arena_push((a), sizeof(T) * (n), _Alignof(T)))

size_t arena_mark(Arena *a) { return a->used; }
void arena_reset_to(Arena *a, size_t mark) {
#ifndef NDEBUG
    memset(a->base + mark, 0xCD, a->used - mark);             // 毒化：过期指针会立刻读到垃圾数据
#endif
    a->used = mark;
}

// ---------- 对象池：固定大小的槽位，空闲链表穿过空闲槽位本身 ----------
typedef struct { uint32_t index, gen; } Handle;               // gen 用于捕获释放后的使用
typedef struct { uint8_t *slots; uint32_t *gen; size_t slot_size; uint32_t count, free_head, live; } Pool;
#define POOL_END 0xFFFFFFFFu

Pool pool_make(size_t slot_size, uint32_t count) {
    if (slot_size < sizeof(uint32_t)) slot_size = sizeof(uint32_t);
    Pool p = { malloc(slot_size * count), calloc(count, sizeof(uint32_t)), slot_size, count, 0, 0 };
    for (uint32_t i = 0; i < count; i++) *(uint32_t *)(p.slots + i * slot_size) = i + 1 < count ? i + 1 : POOL_END;
    return p;
}
Handle pool_alloc(Pool *p) {
    if (p->free_head == POOL_END) return (Handle){ POOL_END, 0 };
    uint32_t i = p->free_head;
    p->free_head = *(uint32_t *)(p->slots + i * p->slot_size);
    p->live++;
    return (Handle){ i, p->gen[i] };
}
void *pool_get(Pool *p, Handle h) { return h.index < p->count && p->gen[h.index] == h.gen ? p->slots + h.index * p->slot_size : NULL; }
void pool_free(Pool *p, Handle h) {
    if (!pool_get(p, h)) return;                              // 重复释放或过期句柄：忽略
    p->gen[h.index]++;
    *(uint32_t *)(p->slots + h.index * p->slot_size) = p->free_head;
    p->free_head = h.index; p->live--;
}

// ---------- 以 64 字节块为单位的首次适配堆，用来观察碎片化 ----------
#define BLOCKS 2560                                           // 160 KB，共 64 字节的块
typedef struct { uint8_t used[BLOCKS]; uint64_t scanned; } Heap;
int heap_alloc(Heap *h, int n) {
    int run = 0;
    for (int i = 0; i < BLOCKS; i++) { h->scanned++; run = h->used[i] ? 0 : run + 1;
        if (run == n) { memset(h->used + i - n + 1, 1, n); return i - n + 1; } }
    return -1;
}
void heap_free(Heap *h, int at, int n) { memset(h->used + at, 0, n); }
int free_blocks(Heap *h) { int n = 0; for (int i = 0; i < BLOCKS; i++) n += !h->used[i]; return n; }
int largest_free(Heap *h) { int best = 0, run = 0; for (int i = 0; i < BLOCKS; i++) { run = h->used[i] ? 0 : run + 1; if (run > best) best = run; } return best; }

static uint32_t rng = 12345;
static uint32_t rnd(void) { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return rng; }
static double now(void) { struct timespec t; timespec_get(&t, TIME_UTC); return t.tv_sec + t.tv_nsec * 1e-9; }

int main(void) {
    enum { FRAMES = 2000, PER_FRAME = 2000 };

    // 1. 速度：同样的每帧临时分配，分别通过 malloc/free 和竞技场完成。
    static void *ptrs[PER_FRAME];
    double t0 = now(); uint64_t sink = 0;
    for (int f = 0; f < FRAMES; f++) {
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = malloc(n); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        for (int i = 0; i < PER_FRAME; i++) free(ptrs[(i * 7919) % PER_FRAME]);   // 以分散的顺序释放
    }
    double t_malloc = now() - t0;
    Arena frame = arena_make(1 << 20);
    t0 = now();
    for (int f = 0; f < FRAMES; f++) {
        size_t m = arena_mark(&frame);
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = arena_push(&frame, n, 16); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        arena_reset_to(&frame, m);                                                  // 一次写入释放全部 2,000 个
    }
    double t_arena = now() - t0;
    double per = 1e9 / ((double)FRAMES * PER_FRAME);
    printf("malloc+free: %.1f ns per allocation\narena:       %.1f ns per allocation (peak %zu KB)\n",
           t_malloc * per, t_arena * per, frame.peak / 1024);

    // 2. 碎片化：长命的敌人和短命的临时对象共用一个首次适配堆。
    Heap heap = {0}; int fails = 0;
    typedef struct { int at, n, ttl; } Block;
    static Block live[4096]; int nlive = 0;
    for (int f = 0; f < 600; f++) {
        if (rnd() % 2) { int at = heap_alloc(&heap, 4); if (at < 0) fails++; else live[nlive++] = (Block){ at, 4, 200 + rnd() % 400 }; }
        for (int k = 0; k < 24; k++) { int n = 1 + rnd() % 48; int at = heap_alloc(&heap, n);
            if (at < 0 && !fails++) printf("first failure, frame %d: wanted %d blocks, %d of %d free, largest run %d\n",
                                           f, n, free_blocks(&heap), BLOCKS, largest_free(&heap));
            if (at < 0) continue; else live[nlive++] = (Block){ at, n, 1 + rnd() % 3 }; }
        for (int i = 0; i < nlive; ) { if (--live[i].ttl <= 0) { heap_free(&heap, live[i].at, live[i].n); live[i] = live[--nlive]; } else i++; }
    }
    printf("first-fit heap after 600 frames: %d failed allocations, %.0f blocks scanned per allocation\n",
           fails, (double)heap.scanned / (600 * 24.5));

    // 3. 对象池：句柄在复用时依然安全。
    Pool enemies = pool_make(96, 256);
    Handle a = pool_alloc(&enemies); pool_free(&enemies, a);
    Handle b = pool_alloc(&enemies);                                                // 复用了 a 的槽位
    printf("pool: slot reused %s, stale handle %s, live %u\n", a.index == b.index ? "yes" : "no",
           pool_get(&enemies, a) ? "still valid (bug)" : "rejected", enemies.live);
    return (int)(sink & 0);
}
```
```plain
三种分发内存的方式，以及它们之间的一场竞赛。

1. 竞技场像一本便签本。它依次分出页面上下一块空闲的部分，但从不收回任何一小块。帧末时，整页一次性清空。
2. 对象池像一排大小相同的格子，用来放那些会来来去去的东西，比如敌人。用完归还的格子会被再次使用。每个格子都记录被使用过多少次，因此对旧格子的旧引用会被识别并拒绝。
3. 堆分出任意大小的部分，每次都要寻找空隙。过了一段时间，空闲内存散落在许多小空隙里，而一大块内存却不能放进任何一个空隙。
4. 程序把竞技场与常用的 `malloc` 计时比较，统计在空闲内存足够时堆失败了多少次，并检查对象池是否拒绝了旧的引用。
```

### 它的输出

```text
malloc+free: 370.8 ns per allocation
arena:       14.3 ns per allocation (peak 292 KB)
first failure, frame 527: wanted 46 blocks, 195 of 2560 free, largest run 28
first-fit heap after 600 frames: 1 failed allocations, 1014 blocks scanned per allocation
pool: slot reused yes, stale handle rejected, live 1
```

在五轮运行中，对于每帧相同的 2,000 次分配，竞技场比 `malloc` 加 `free` 快 18 到 34 倍（4.8 到 16.8 纳秒对比 139 到 371 纳秒；波动来自机器上的其他负载，但比例保持稳定）。之后用 MSVC 在一台较空闲的机器上构建的一次运行，结果是 70 纳秒对 2.1 纳秒，即快 33 倍。竞技场的大部分时间花在随机大小和写入上，而不是分配本身：`arena_push` 只是一次加法、一次掩码和一次比较。释放全部 2,000 个对象只是一次写入。

首次适配堆展示了另一笔费用。长命的敌人夹在临时对象之间，每次分配在找到空洞之前都要遍历大约 1,000 个块；到第 527 帧时，一个需要 46 个块的请求失败了，而此时空闲内存是它所需的四倍还多。竞技场从不搜索，也从不产生碎片，因为它内部的东西都不会被单独释放。

---

## 每个部件如何工作

### 竞技场
竞技场就是一块内存加一个偏移量。分配时，把偏移量向上对齐到所需的对齐边界（`(used + align - 1) & ~(align - 1)` 之所以成立，是因为对齐值都是 2 的幂），返回对应的地址，然后把偏移量移到这次请求之后。释放时，把偏移量往回移。`arena_mark` 和 `arena_reset_to` 提供了作用域：先记下一个标记，做一些临时工作，然后重置回这个标记。==帧竞技场==就是同样的东西，只是在每一帧结束时重置。

按实测来确定大小。程序记录下==高水位线==（这里的 `peak`，即 292 KB）。发布时，留出大约试玩中所见最坏峰值的 1.5 倍，并且在每个构建中，只要一次 push 失败就断言报错。

### 对象池
对象池是一个由大小相同的槽位组成的数组。空闲槽位构成一个链表，而链接指针存放在空闲槽位*自身的内部*，因此空闲链表不需要额外的内存。分配时取出链表头，释放时把槽位推回去：两者都是 O(1)，而且被释放的空洞总是恰好是下一次请求所需的大小。

对象池分发的是==句柄（handle）==，而不是指针：一个槽位索引加一个代数（generation）编号。释放槽位时会把它的代数加一，因此指向一个已被复用的槽位的旧句柄不再匹配，`pool_get` 返回 NULL，而不是返回别人的敌人。输出的最后一行正是检查这一点。

---

## 失败模式

### 1. 比竞技场活得更久的指针
这是竞技场的经典错误：某个系统保留了一个指向帧竞技场中分配的东西（比如一条路径、一个字符串）的指针，并在下一帧、重置之后仍然读取它。内存仍然是映射的，所以不会崩溃，只是里面装着下一帧的数据。这就是为什么 `arena_reset_to` 在调试构建中会用 `0xCD` 填充被释放的字节：过期的读取会立刻变成一个明显的垃圾值，而不是偶尔出现的错误答案。如果数据必须存活更久，就把它复制到生命周期更长的竞技场中，或者使用两个交替的帧竞技场，让数据恰好存活两帧。

### 2. 凭猜测定大小
溢出的竞技场没有后备方案。要跟踪每个竞技场的峰值，把它显示在调试叠加层上，并且在每个构建中，只要 push 返回 NULL 就大声失败。悄悄回退到 `malloc` 会把溢出隐藏起来，直到它再次造成碎片化。

### 3. 从不执行的析构函数
重置竞技场不会调用析构函数。在 C++ 中，持有其他资源的对象（`std::string`、文件句柄、引用计数）在其竞技场被重置时会泄漏。应保证竞技场中的内容是平凡可析构的（trivially destructible），或者为每个竞技场保留一个小的清理回调列表，并在重置时执行。

### 4. 在线程之间共享竞技场
指针碰撞式（bump）分配器之所以便宜，是因为没有其他人碰它的偏移量。应给每个工作线程各自的帧竞技场；如果多个线程必须共享一个，就用原子加法来推进偏移量（这会重新引入竞争）。对象池也需要同样的小心：使用每线程的空闲链表，或者使用无锁链表，并在链表头中加入代数以避免 ABA 问题。

### 5. 在同一个分配器中混合生命周期
一个关卡竞技场如果同时接收每帧的垃圾，就会在关卡结束之前每帧都变大。一个帧竞技场如果接收了一个长命对象，就会迫使你把整个帧都保留下来。每个分配点都应该说明它的生命周期，并且调试构建可以给每次分配标上它所属的竞技场，以便检查。

---

## 什么时候使用它

- 当性能分析显示每帧有大量小分配时（字符串、临时数组、查询结果），就使用帧竞技场。
- 对于以很高频率生成和销毁、且大小固定的东西（弹丸、粒子、敌人、网络消息），使用对象池。
- 对于生命周期真正未知的数据，保留通用堆。竞技场替代的是大部分分配，而不是全部。
- 在 C#（Unity，或使用 .NET 的 Godot）中，同样的思路表现为对象池，以及在 Unity 中使用 `Allocator.Temp` 的原生容器；这里的收益是更少的垃圾回收停顿，而不是更快的分配。GDScript 使用引用计数而不是垃圾回收，所以它没有需要避免的停顿，只有创建对象本身的开销。

## 来源

- David R. Hanson, *Fast allocation and deallocation of memory based on object lifetimes*, Software: Practice and Experience, 1990, [doi:10.1002/spe.4380200104](https://doi.org/10.1002/spe.4380200104)。
- Ryan Fleury, [Untangling Lifetimes: The Arena Allocator](https://www.rfleury.com/p/untangling-lifetimes-the-arena-allocator)，2022。
- Ginger Bill, [Memory Allocation Strategies](https://www.gingerbill.org/series/memory-allocation-strategies/)，2019：线性、栈、池和带对齐的空闲链表分配器。
- Christian Gyrling, [Parallelizing the Naughty Dog Engine Using Fibers](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine)，GDC 2015。
- Unity, [Allocator overview](https://docs.unity3d.com/Packages/com.unity.collections@2.5/manual/allocator-overview.html)，Collections 包。
