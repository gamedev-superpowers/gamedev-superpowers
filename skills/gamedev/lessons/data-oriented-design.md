# Data-oriented design and ECS

Also called: DOD, SoA, AoS, structure of arrays, array of structs, cache locality, cache misses, cache friendly code, Burst compiler, C# Job System, data locality, hot cold splitting.

Lay out data the way the loop reads it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/data-oriented-design/

## Symptoms

- frame time grows linearly with entity count even when nothing happens
- the profiler shows cache misses and pointer chasing in Update loops
- thousands of MonoBehaviour/Actor ticks dominate the frame
- hard to multithread because every object touches every other
- the update loop is slow although the math in it is trivial

## Use it when

Large counts of similar entities: projectiles, crowds, particles, physics bodies, building pieces, AI agents; and any loop that shows memory stalls in the profiler. Overkill for UI, menus and unique gameplay scripts, where readability beats cache layout.

## Not when

Don't restructure code into arrays and jobs until a profile of a release build shows one loop over thousands of similar elements dominating the frame with cache misses or allocations. Code that runs once per frame, UI, menus and unique gameplay logic should stay readable object code. Below a few thousand items the cause is often an allocation or an O(n²) lookup, which a local fix removes. In engines built around nodes or MonoBehaviours, apply it only to the hot loop (MultiMesh, servers, Burst jobs).

## Targets and checks

Profile an optimised build (release, IL2CPP or equivalent), not the editor in debug. Record milliseconds for the system at 1k, 10k and 100k elements before and after; per-element time should fall and scale about linearly. Check that garbage allocated inside the loop is 0 bytes per frame, and look at cache-miss counters if your platform tool exposes them (for example VTune or perf). Run old and new versions for 600 ticks with the same seed and compare the results to make sure behaviour did not change. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When a system updates thousands of similar things per frame, store the fields it needs in contiguous arrays (or ECS components grouped by archetype), iterate linearly, keep hot and cold data apart, avoid per-element allocation and virtual dispatch, and use the engine's job system and burst/SIMD compilation for the loop. Profile cache misses and time per entity before and after; keep ordinary object code for one-off gameplay logic.

- **Unity:** Entities (IComponentData, ISystem, SystemAPI.Query, archetype chunks), Burst compiler, C# Job System with NativeArray/NativeList.
- **Unreal:** Mass Entity framework (fragments, tags, UMassProcessor, archetypes); Mass Crowd/Mass AI for large agent counts.
- **Godot:** No ECS: go straight to servers (RenderingServer, PhysicsServer3D), MultiMeshInstance3D and Packed*Array buffers to process data in flat arrays instead of per-node _process.

## Traps

Converting everything to ECS, including code that runs once per frame and gains nothing. Structural changes (adding or removing components) inside hot loops, which move entities between chunks. Storing big rarely-used fields next to hot ones. Measuring with a debug build, where the gains do not show. Keeping references between entities as pointers instead of IDs.

## In VR

VR has to render two views at 72–120 Hz (11 ms or less per frame), so moving simulation (crowds, debris, physics props) into tight data-oriented jobs often decides whether a scene holds frame rate on Quest. Keep per-hand and per-eye data in flat arrays too, because the same transforms run twice.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Data-Oriented Design and C++](https://www.youtube.com/watch?v=rX0ItVEVjHc) (Mike Acton (Insomniac Games), 2014). The talk that popularized DOD: the data and its transforms are the program, so design for how the hardware reads memory.
- [Data-Oriented Design: Software Engineering for Limited Resources and Short Schedules](https://www.dataorienteddesign.com/dodbook/) (Richard Fabian, 2018, Whole book (free HTML edition)). A whole book, free to read online: thinking in tables instead of objects, and running code only for the rows that exist.
- [Data-Oriented Design (Or Why You Might Be Shooting Yourself in The Foot With OOP)](https://gamesfromwithin.com/data-oriented-design) (Noel Llopis, 2009). A short, early explanation of why object-per-thing code is slow on modern CPUs and how batching by data fixes it.
- ['Overwatch' Gameplay Architecture and Netcode](https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and) (Timothy Ford (Blizzard), 2017). A shipped ECS: components as pure data, systems as behavior, and how that made the netcode simpler.
- [Entities overview](https://docs.unity3d.com/Packages/com.unity.entities@1.3/manual/index.html) (Unity Technologies). Archetypes, chunks, components and systems: a production ECS with a cache-friendly layout you can try right away.
- [V Rising: Behind the vampire realm built on 1,600 ECS systems](https://unity.com/resources/stunlock-studios-v-rising) (Unity Technologies / Stunlock Studios, 2024). A shipped PC and PS5 game built on DOTS, with subscene baking and tools so non-programmers could work in the ECS codebase.
- [Project Orion: C++ Co-op Action Roguelike in Unreal Engine 5](https://tomlooman.com/unreal-engine-sample-game-action-roguelike/) (Tom Looman, 2026). Small, readable data-oriented examples inside an actor-based game: thousands of coin pickups stored as plain arrays and drawn with one InstancedStaticMeshComponent (`URoguePickupSubsystem`), and data-oriented projectiles updated in a subsystem tick instead of as actors.

Shipped games:

- **V Rising**: Adopting ECS early let a small team ship a persistent open world with thousands of interactive objects on PC and PS5. [V Rising: Behind the vampire realm built on 1,600 ECS systems](https://unity.com/resources/stunlock-studios-v-rising)
- **Overwatch**: An entity component system on a fixed tick made prediction and resimulation manageable: components hold state and no behavior, systems hold behavior and no state, and systems run in a set order. One-off state moved into singleton components. Large side effects such as impact effects are queued and created in one place later in the frame. ['Overwatch' Gameplay Architecture and Netcode](https://gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and)
- **Titanfall**: Respawn rebuilt it around the CPU: a four-way box tree with 64-byte nodes, four boxes tested at once without branches, and cheap rejects before the triangle math. Speed more than doubled on console. [Extreme SIMD: Optimized Collision Detection in Titanfall](https://www.youtube.com/watch?v=6BIfqfC1i7U)
