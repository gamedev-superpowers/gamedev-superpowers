# Memory arenas and pools

Also called: memory arena, linear allocator, bump allocator, frame allocator, pool allocator, fragmentation, Allocator.Temp, FMemStack, region allocation.

Allocate by lifetime: a frame arena that resets, pools for same-size objects. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/memory-arenas-and-pools/

## Symptoms

- allocation fails even though memory is free
- too many mallocs per frame
- garbage collector spikes every few seconds
- memory fragmentation after long play sessions
- use after free crash on a reused object

## Use it when

Use a frame arena for anything that dies within the frame: temporary strings, query results, command lists, scratch arrays in systems. Use a level or scene arena for data that lives exactly as long as a level. Use pools for many objects of one type created and destroyed often: bullets, particles, network messages, pathfinding nodes. Keep the general heap for rare, long-lived or variable-size data. In C# the same idea is object pooling and reusing buffers, to avoid garbage collector pauses. GDScript has no garbage collector, but creating nodes and arrays every frame still costs time.

## Not when

Do not write custom allocators before a profiler shows allocation cost or fragmentation. Do not use an arena for data with unpredictable lifetimes; the rules will be broken. In managed engines, prefer the engine's pools and native containers to unsafe custom memory.

## Targets and checks

Count heap allocations per frame (Unity Profiler GC Alloc, Unreal Memory Insights, a malloc hook in C++); target 0 in steady gameplay. Record each arena's high-water mark over a long session and size it with margin. Run a long soak test and track the largest free block over time; it should not shrink. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Replace per-frame heap traffic with lifetime-based allocators. FrameArena: one big block (size from profiling peak x 1.5), alloc(size, align) bumps an offset, reset() at end of frame, assert on overflow; double-buffer it if data must live into the next frame (GPU upload). LevelArena: reset on level unload. Pool<T>: fixed capacity array + intrusive free list, O(1) alloc/free, generation counters in handles to catch use-after-free. Track per-allocator high-water marks and print them. In debug builds, fill reset arenas with a pattern (0xCD) to expose dangling pointers.

- **Unity:** Use NativeArray with Allocator.Temp (frame) or TempJob (up to 4 frames) in jobs and Burst code; pool GameObjects with UnityEngine.Pool.ObjectPool<T>; avoid per-frame managed allocations (check GC Alloc in the Profiler).
- **Unreal:** FMemStack (FMemMark) is a scoped stack arena; TInlineAllocator and TFixedAllocator keep small arrays off the heap; use object pools for actors (or Mass entities). Track allocations with Memory Insights (-trace=memory).
- **Godot:** Engine memory is managed internally; in GDScript and C# reuse arrays and PackedArrays instead of creating them per frame, and pool nodes (hide and reuse) instead of instancing and freeing them often. In C++ modules, use your own arenas.

## Traps

Keeping a pointer into the frame arena past the end of the frame (caching it on an entity); give arena data a lifetime you can check, and fill reset memory with a pattern in debug. Ignoring alignment, which crashes or slows SIMD code on some platforms. Sizing arenas by guess instead of a measured high-water mark. A pool without handle generations, so a freed and reused slot is mistaken for the old object. Pooling objects that are created once, which only adds complexity.

## In VR

VR frame budgets (11 ms at 90 Hz) leave no room for allocator stalls or garbage collector pauses; a 3 ms GC spike is a dropped frame the player feels. Treat zero per-frame heap allocations as a requirement in VR.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Untangling Lifetimes: The Arena Allocator](https://www.rfleury.com/p/untangling-lifetimes-the-arena-allocator) (Ryan Fleury, 2022). A clear modern argument for arenas: how they simplify code and ownership, not only speed it up.
- [Fast allocation and deallocation of memory based on object lifetimes](https://doi.org/10.1002/spe.4380200104) (David R. Hanson, 1990). The arena idea in print: group allocations by lifetime and free each group at once, with measurements against malloc.
- [Memory Allocation Strategies](https://www.gingerbill.org/series/memory-allocation-strategies/) (Ginger Bill, 2019). A series with complete code for linear, stack, pool and free-list allocators, including alignment.
- [Parallelizing the Naughty Dog Engine Using Fibers](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine) (Christian Gyrling, 2015). Shipped engine memory design: tagged per-frame heaps that are freed in bulk once the frames using them are done.
- [Allocator overview](https://docs.unity3d.com/Packages/com.unity.collections@2.5/manual/allocator-overview.html) (Unity Technologies, 2024). Allocator.Temp, TempJob and Persistent in Unity's Collections package: lifetime-based allocators exposed to C#.

Shipped games:

- **Shadow of the Colossus (2018)**: Bluepoint kept the original gameplay code running and built its own engine under it for rendering, memory, files and audio, checking against the old game at every step. [Beyond the Remake of 'Shadow of the Colossus': A Technical Perspective](https://www.youtube.com/watch?v=fcBZEZWGYek)
