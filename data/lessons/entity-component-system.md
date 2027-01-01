## Why the memory layout matters

An Entity Component System (ECS) is often taught as a tidier alternative to class inheritance. That is a useful side effect. Games with very many entities use one mainly because of ==memory latency==, the time the CPU waits for data to arrive.

On a modern desktop CPU:

| Memory tier | Typical size | Approximate latency | Relative cost |
| --- | --- | --- | --- |
| L1 data cache | 32–64 KB / core | ~1 ns (~4 cycles) | 1× |
| L2 cache | 256 KB–2 MB / core | ~4 ns (~14 cycles) | 4× |
| L3 cache | 16–96 MB shared | ~12 ns (~40 cycles) | 12× |
| Main RAM (DRAM) | 16–64 GB | ~80–100 ns (~300 cycles) | ~80–100× |

A CPU never fetches a single `float` from RAM. It fetches a ==cache line==, a block of 64 bytes.

Suppose a movement system updates 100,000 entities, and each one is an object of its own somewhere on the heap. All the data of one entity sits together, as in an array of structures (AoS):

```text
AoS / Pointer-chased Entity (~192 bytes per entity, scattered on heap):
Cache line 0 (64 B): [ vptr 8B | id 4B | pos 8B | vel 8B | hp 4B | name[32] 32B ]
Cache line 1 (64 B): [ aiState 16B | meshPtr 8B | animPtr 8B | inventoryPtr 8B | ... ]
Cache line 2 (64 B): [ flags 4B | cooldowns[12] 48B | padding 12B ]
                       ^^^^^^^
   The movement loop loads line 0 of every entity and uses pos (8B) + vel (8B): 16 of its 64 bytes.
   The next entity is somewhere else, so its line has to be fetched on its own.
```

The other way gives each field an array of its own. This is a structure of arrays (SoA):

```text
SoA / Archetype Chunks (64 bytes = 16 floats packed tightly):
px[]: [ x0 | x1 | x2 | x3 | x4 | x5 | x6 | x7 | x8 | x9 | x10 | x11 | x12 | x13 | x14 | x15 ]
vx[]: [ vx0| vx1| vx2| vx3| vx4| vx5| vx6| vx7| vx8| vx9| vx10| vx11| vx12| vx13| vx14| vx15 ]
                       ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
   100% of every fetched 64-byte cache line is used!
   Sequential access lets the CPU load ahead, and the compiler can use AVX2 (8 floats per instruction) or NEON (4).
```

The next table shows what the same movement step cost per entity in a small C++ test. The objects had 192 bytes and a virtual `step` function, and were reached through shuffled pointers. The test was compiled with MSVC `/O2` and run three times on a Ryzen 7 5700X.

| Entities | Objects | Packed, one at a time | Packed, SIMD | Whole update |
| --- | --- | --- | --- | --- |
| 500 | 1.7 ns | 0.8 ns | 0.2 ns | 0.9 µs → 0.1 µs |
| 100,000 (19 MB) | 3.9 ns | 0.8 ns | 0.2 ns | 0.39 ms → 0.02 ms |
| 400,000 (77 MB, larger than the L3 cache) | 14–16 ns | 0.8 ns | 0.2 ns | 6 ms → 0.08 ms |

An object costs far less than the 80–100 ns of a trip to RAM, because the CPU has several loads on their way at the same time. The packed version costs the same per entity at any count. The object version gets slower each time the data outgrows a cache.

---

## Moving packed arrays in C++

In an ECS, ==an entity is only an integer ID==, often packed with a generation counter so that an old ID can be recognized. A component is plain data without virtual methods. A system is a loop over packed arrays:

```cpp
struct MovementChunk {
    static constexpr size_t CAPACITY = 1024;
    size_t count = 0;

    // 32-byte aligned for AVX2 SIMD (8 floats per register)
    alignas(32) float px[CAPACITY];
    alignas(32) float py[CAPACITY];
    alignas(32) float vx[CAPACITY];
    alignas(32) float vy[CAPACITY];
};

void stepMovement(MovementChunk& c, float dt) {
    // Compiler auto-vectorizes this loop cleanly: no aliasing, no branches,
    // no virtual dispatch, 100% cache-line utilization.
    float* __restrict px = c.px;
    float* __restrict py = c.py;
    const float* __restrict vx = c.vx;
    const float* __restrict vy = c.vy;

    const size_t n = c.count;
    for (size_t i = 0; i < n; ++i) {
        px[i] += vx[i] * dt;
        py[i] += vy[i] * dt;
    }
}
```
```plain
Moves up to 1,024 things in one go.

1. All x positions lie next to each other in memory. Then come all y positions, and then the speeds. In a list of whole objects, everything else about an object would lie in between.
2. The loop adds speed times time to each position. Because the numbers lie in a row, the processor loads many at once and can work on eight at a time.
```

### Two ways to store components

An ==archetype== is one exact set of components. Entities with the same set share a table, cut into chunks. A sparse set does it the other way around and keeps one array for each type of component.

| Layout | Used by | Fast at | Costly at |
| --- | --- | --- | --- |
| Archetype chunks | Unity DOTS, Flecs, Bevy | Going through entities, because all matching components sit in the same chunk | Adding or removing a component at runtime, which copies the entity into another table |
| Sparse sets | EnTT | Adding and removing components (O(1), by swapping with the last one) | Queries over several components, which need one index lookup for each further component |

---

## When an ECS does not pay off

Measure before you rebuild a game around an ECS.

- A game with 300 entities that spends 12 ms of its 16.6 ms in fragment shaders, or in the physics broadphase (the first, rough collision test), has nothing to win. In the test above, moving 500 objects took less than a microsecond. The rewrite would only make UI, quests, dialogue and one-off boss scripts harder to read and debug.
- You can have the packed layout ==without an ECS framework==. Often one or two loops (bullets, boids, particles, animation transforms) take most of the CPU time. Put their data in plain `std::vector` or `Float32Array` arrays and leave the rest of the game simple.
- Pointers can come back inside an ECS. A `std::string`, a `GameObject*` or a managed heap object in a component brings back the cache misses you wanted to avoid.

---

## Common failure modes

- Changing components inside a loop. Adding or removing them while you go through an archetype makes the chunk indices invalid. Entities are skipped, or the game crashes. Write the changes into a ==command buffer== and apply them between two systems.
- Too many small archetypes. 20 yes-or-no tag components (`IsPoisoned`, `IsStunned`, `IsWet`...) allow 2²⁰ combinations, about a million. Every combination that occurs gets its own chunks, and each chunk may hold only one or two entities. The loop is then back to jumping through memory. Keep states that change often as bits in one field.
- Measuring a debug build, or 500 entities. At 500 entities the packed version was already eight times faster in our test, and it saved 0.8 microseconds. A ratio tells you nothing until you see the milliseconds, at the entity count you will ship, in an optimized build.
