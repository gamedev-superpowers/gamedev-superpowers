## The two bills a general heap sends you

A game that calls `malloc` and `free` (or `new` and `delete`) for everything pays twice.

The first bill is ==time==. A general-purpose allocator must accept any size, freed in any order, from any thread. To do that it keeps free lists, splits and merges blocks, and takes locks. In the program below, 2,000 small allocations per frame through the Windows C runtime's `malloc` cost 140 to 370 nanoseconds each across five runs: a quarter to three quarters of a millisecond per frame for memory that is all thrown away at the end of the frame anyway.

The second bill is ==fragmentation==. Short-lived and long-lived blocks interleave, the short ones are freed, and the long ones stay behind as islands. Free memory exists, just not in one piece. In the simulation below the heap failed to find 46 blocks while 195 blocks were free, because the largest hole was 28. On a console with a fixed memory budget, that is a crash an hour into play.

Both bills come from the same mistake: asking an allocator that knows nothing about lifetimes to manage objects whose lifetimes you already know.

---

## Games know their lifetimes

Sort a game's allocations by how long they live and almost all of them fall into a few bins:

| Lifetime | Examples | Allocator |
| --- | --- | --- |
| One frame | strings for the HUD, path results, culling lists, command buffers | ==frame arena==, reset every frame |
| Two frames | data the GPU or a job reads after the frame that wrote it | two frame arenas, alternating |
| One level | level geometry, navmesh, spawned props | level arena, reset on unload |
| Many short, one size | bullets, particles, enemies, sound voices | ==pool== of fixed-size slots |
| The whole run | engine systems, asset registries | allocate once at start-up |
| Unknown | user-generated content, editor tools | general heap (it is still useful) |

David Hanson described the arena idea in 1990: group allocations by lifetime and free each group at once. Naughty Dog's engine ran its job system on tagged per-frame heaps that are freed in bulk once every frame using them is done (Christian Gyrling, GDC 2015), and Unity exposes the same idea to C# as `Allocator.Temp`, `TempJob` and `Persistent`.

---

## The complete program

It builds with any C11 compiler: `cc -std=c11 -O2 -DNDEBUG arena.c -o arena`, and runs clean under AddressSanitizer and UBSan. (The numbers here came from `zig cc` on Windows, linking the Windows C runtime's `malloc`; other platforms' allocators differ, so run it on yours.)

```c
// Arena, pool and a first-fit heap, side by side. Build: cc -O2 arena.c -o arena && ./arena
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
#include <time.h>

// ---------- Arena: a pointer that only moves forward ----------
typedef struct { uint8_t *base; size_t cap, used, peak; } Arena;

Arena arena_make(size_t cap) { Arena a = { malloc(cap), cap, 0, 0 }; assert(a.base); return a; }

void *arena_push(Arena *a, size_t size, size_t align) {      // align must be a power of two
    size_t start = (a->used + (align - 1)) & ~(align - 1);
    if (start + size > a->cap) return NULL;                   // out of space: caller decides (assert in debug)
    a->used = start + size;
    if (a->used > a->peak) a->peak = a->used;
    return a->base + start;
}
#define PUSH(a, T, n) ((T *)arena_push((a), sizeof(T) * (n), _Alignof(T)))

size_t arena_mark(Arena *a) { return a->used; }
void arena_reset_to(Arena *a, size_t mark) {
#ifndef NDEBUG
    memset(a->base + mark, 0xCD, a->used - mark);             // poison: stale pointers read garbage at once
#endif
    a->used = mark;
}

// ---------- Pool: fixed-size slots, free list threaded through the free slots ----------
typedef struct { uint32_t index, gen; } Handle;               // gen catches use after free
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
    if (!pool_get(p, h)) return;                              // double free or stale handle: ignored
    p->gen[h.index]++;
    *(uint32_t *)(p->slots + h.index * p->slot_size) = p->free_head;
    p->free_head = h.index; p->live--;
}

// ---------- A first-fit heap over 64-byte blocks, to watch fragmentation ----------
#define BLOCKS 2560                                           // 160 KB in 64-byte blocks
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

    // 1. Speed: the same per-frame temporary allocations through malloc/free and through an arena.
    static void *ptrs[PER_FRAME];
    double t0 = now(); uint64_t sink = 0;
    for (int f = 0; f < FRAMES; f++) {
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = malloc(n); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        for (int i = 0; i < PER_FRAME; i++) free(ptrs[(i * 7919) % PER_FRAME]);   // freed in scattered order
    }
    double t_malloc = now() - t0;
    Arena frame = arena_make(1 << 20);
    t0 = now();
    for (int f = 0; f < FRAMES; f++) {
        size_t m = arena_mark(&frame);
        for (int i = 0; i < PER_FRAME; i++) { size_t n = 16 + rnd() % 241; ptrs[i] = arena_push(&frame, n, 16); ((uint8_t *)ptrs[i])[0] = (uint8_t)i; }
        for (int i = 0; i < PER_FRAME; i++) { sink += ((uint8_t *)ptrs[(i * 7919) % PER_FRAME])[0]; }
        arena_reset_to(&frame, m);                                                  // one store frees all 2,000
    }
    double t_arena = now() - t0;
    double per = 1e9 / ((double)FRAMES * PER_FRAME);
    printf("malloc+free: %.1f ns per allocation\narena:       %.1f ns per allocation (peak %zu KB)\n",
           t_malloc * per, t_arena * per, frame.peak / 1024);

    // 2. Fragmentation: long-lived enemies and short-lived temporaries share one first-fit heap.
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

    // 3. Pool: handles survive reuse safely.
    Pool enemies = pool_make(96, 256);
    Handle a = pool_alloc(&enemies); pool_free(&enemies, a);
    Handle b = pool_alloc(&enemies);                                                // reuses a's slot
    printf("pool: slot reused %s, stale handle %s, live %u\n", a.index == b.index ? "yes" : "no",
           pool_get(&enemies, a) ? "still valid (bug)" : "rejected", enemies.live);
    return (int)(sink & 0);
}
```
```plain
Three ways to hand out memory, and a race between them.

1. The arena is like a notepad. It gives out the next free part of the page, and never takes a single part back. At the end of the frame, the whole page is wiped at once.
2. The pool is a rack of equal boxes, for things that come and go, such as enemies. A box that comes back is used again. Each box counts how often that has happened, so an old claim to it is recognized and refused.
3. The heap gives out parts of any size, and searches for a gap every time. After a while the free memory lies in many small gaps, and a large part fits in none of them.
4. The program times the arena against the usual `malloc`, counts how often the heap fails although there is enough free memory, and checks that the pool refuses an old claim.
```

### What it printed

```text
malloc+free: 370.8 ns per allocation
arena:       14.3 ns per allocation (peak 292 KB)
first failure, frame 527: wanted 46 blocks, 195 of 2560 free, largest run 28
first-fit heap after 600 frames: 1 failed allocations, 1014 blocks scanned per allocation
pool: slot reused yes, stale handle rejected, live 1
```

Across five runs ==the arena was 18 to 34 times faster== than `malloc` plus `free` for the same 2,000 allocations per frame (4.8 to 16.8 ns against 139 to 371 ns; the spread is other load on the machine, the ratio held). A later run built with MSVC on a quieter machine gave 70 ns against 2.1 ns, 33 times. Most of the arena's time is the random size and the write, not the allocation: an `arena_push` is an add, a mask and a compare. Freeing all 2,000 is one store.

The first-fit heap shows the other bill. With long-lived enemies sitting between temporaries, every allocation walked about 1,000 blocks before it found a hole, and at frame 527 a request for 46 blocks failed with four times that much memory free. The arena never searches and never fragments, because nothing inside it is freed on its own.

---

## How each piece works

### The arena
An arena is a block of memory and an offset. To allocate, round the offset up to the alignment (`(used + align - 1) & ~(align - 1)` works because alignments are powers of two), hand out that address and move the offset past the request. To free, move the offset back. `arena_mark` and `arena_reset_to` give you scopes: take a mark, do some temporary work, reset to the mark. A ==frame arena== is the same thing reset at the end of every frame.

Size it from measurement. The program records the ==high-water mark== (`peak`, 292 KB here); ship with about 1.5 times the worst peak you saw in play-testing, and assert, in every build, when a push fails.

### The pool
A pool is an array of equal slots. Free slots form a linked list, and the link is stored *inside* the free slot itself, so the free list costs no extra memory. Allocation pops the head of the list, freeing pushes the slot back: both O(1), and a freed hole is always exactly the size the next request needs.

Pools hand out ==handles==, not pointers: a slot index plus a generation number. Freeing a slot bumps its generation, so an old handle to a slot that has since been reused no longer matches and `pool_get` returns NULL instead of someone else's enemy. The last line of the output checks exactly that.

---

## Failure modes

### 1. A pointer that outlives its arena
The classic arena bug: a system keeps a pointer to something allocated in the frame arena (a path, a string) and reads it next frame, after the reset. The memory is still mapped, so nothing crashes; it just holds next frame's data. That is why `arena_reset_to` fills the released bytes with `0xCD` in debug builds: the stale read becomes an obvious garbage value at once instead of a rare wrong answer. If the data must survive, copy it into a longer-lived arena, or use two frame arenas and alternate them so data lives exactly two frames.

### 2. Sizing by guess
An arena that overflows has no fallback. Track the peak of every arena, show it in your debug overlay, and fail loudly in every build when a push returns NULL. A silent fallback to `malloc` hides the overflow until it causes fragmentation again.

### 3. Destructors that never run
Resetting an arena does not call destructors. In C++, objects that own other resources (a `std::string`, a file handle, a reference count) leak when their arena is reset. Keep arena contents trivially destructible, or keep a small list of cleanup callbacks per arena and run it on reset.

### 4. Sharing an arena between threads
A bump allocator is only cheap because nothing else touches the offset. Give each worker thread its own frame arena, or bump the offset with an atomic add if several threads must share one (which reintroduces contention). Pools need the same care: per-thread free lists, or a lock-free list with the generation in the head to avoid the ABA problem.

### 5. Mixing lifetimes in one allocator
A level arena that also receives per-frame garbage grows every frame until the level ends. A frame arena that receives one long-lived object forces you to keep the whole frame alive. ==Every allocation site should name its lifetime==, and a debug build can tag each allocation with its arena to check.

---

## When to use it

- Use a frame arena as soon as profiling shows many small allocations per frame: strings, temporary arrays, query results.
- Use pools for things spawned and destroyed at a high rate whose size is fixed: projectiles, particles, enemies, network messages.
- Keep a general heap for data of truly unknown lifetime. ==Arenas replace most allocations, not all of them==.
- In C# (Unity, or Godot with .NET), the same idea shows up as pooling objects and, in Unity, native containers with `Allocator.Temp`; the win there is fewer collector pauses rather than faster allocation. GDScript counts references instead of collecting garbage, so it has no pauses to avoid, only the cost of creating things.

## Sources

- David R. Hanson, *Fast allocation and deallocation of memory based on object lifetimes*, Software: Practice and Experience, 1990, [doi:10.1002/spe.4380200104](https://doi.org/10.1002/spe.4380200104).
- Ryan Fleury, [Untangling Lifetimes: The Arena Allocator](https://www.rfleury.com/p/untangling-lifetimes-the-arena-allocator), 2022.
- Ginger Bill, [Memory Allocation Strategies](https://www.gingerbill.org/series/memory-allocation-strategies/), 2019: linear, stack, pool and free-list allocators with alignment.
- Christian Gyrling, [Parallelizing the Naughty Dog Engine Using Fibers](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine), GDC 2015.
- Unity, [Allocator overview](https://docs.unity3d.com/Packages/com.unity.collections@2.5/manual/allocator-overview.html), Collections package.
