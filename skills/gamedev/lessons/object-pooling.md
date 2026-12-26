# Object pooling

Also called: pooling, object pool, ObjectPool, bullet pool, spawn pool, recycling objects, avoid Instantiate, avoid Destroy, queue_free, pre-spawn, instantiate hitches, actor pooling.

Reuse objects to avoid creating new ones. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/object-pooling/

## Symptoms

- GC spikes when many things spawn
- Instantiate/Destroy shows in the profiler
- frame hitches during combat

## Use it when

Use it for things that come and go many times a second: bullets, hit effects, damage numbers, sounds, rows in a long list. Skip it for things created once per level. Measure first in C++ or Rust, where freeing memory does not pause the game and the gain is smaller.

## Not when

Pooling fixes repeated short garbage-collection or instantiate spikes during play: things created and destroyed many times a second, such as bullets, hit effects and damage numbers. It does not fix a one-time freeze on first use or at load time. That is asset loading (large textures, scenes, meshes read when first needed), where async loading and preloading fix it, or shader compilation, where a warm-up fixes it. A pool of objects whose assets are not loaded stalls just the same. Tell them apart: if the stall happens only the first time and the profiler shows load, deserialize or texture upload, do not pool; if it repeats and the profiler shows GC.Alloc growth, Instantiate or Destroy cost or GC spikes, pool. Also skip it for things made once per level, for C++ or Rust code with no collector pause, and for spawn rates of a few per second.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- How many things spawn: merging pellets, numbers or sounds can remove the need for a pool.
- What each spawn allocates: components, lists, closures and strings also produce garbage when the object is reused.
- Pool size, and what happens when it is empty: skip, take the oldest or grow.
- Reset on return: old velocity, trails, timers and subscriptions cause bugs that look random.
- Cost of activation: enabling a deep hierarchy can cost as much as creating it.
- First use: shaders, textures and sounds still load once, and a pool does not fix that hitch.
- Data layout: thousands of simple bullets may run better as one array than as pooled objects.

## Shipping bar

What a shipped version does that a first working version leaves out: Homeworld: Deserts of Kharak creates its pools up front at a fixed maximum. Each pool keeps one list of free objects and one of objects in use, hands them out through a reserve call and a return call, and cleans an object before it goes back. The studio used the same idea for plain C# objects as well as prefabs. Its entity system allocates for its maximum at the start, about 5,000 entities, and then needs no further allocation to run.

Signs of the first-try version, to look for in a render or a run:
- The pool starts empty and grows during the first fight
- A reused bullet shows the trail or velocity of its last life
- Prefabs are pooled but every shot still allocates a list or a string
- Nothing records the highest number in use

From [The Great Divide: Unique Visuals and Deterministic Gameplay in Deserts of Kharak](https://www.youtube.com/watch?v=wwLW6CjswxM).

## Targets and checks

Run a stress test at your highest expected spawn rate (for example 500 spawns per second) for 60 s. After warm-up, assert Instantiate calls are 0, GC allocation per frame is near 0 B and no frame is above 2x the median. Compare GC collection count and allocated bytes per minute before and after. Log the pool's high-water mark and assert it never exceeds the pool size and 'pool empty' events are 0 in normal play. Correctness test: return an object twice and assert it is ignored, and compare every field of a reused object against a fresh one. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Create the expected maximum at load time. To spawn, take an inactive object, reset every field and activate it. To despawn, deactivate it and return it. Decide what happens when the pool is empty: skip the spawn, take over the oldest object, or grow and log a warning. Record the highest count used so you can size the pool.

- **Unity:** UnityEngine.Pool.ObjectPool<T>; reset state in actionOnGet; prefer SetActive over Destroy. Turn on Incremental GC as a second line of defense.
- **Unreal:** No generic actor pool; write one (hide, disable collision and tick, park at a fixed spot) and pre-spawn during loading. Project Orion has a reference implementation. Pooling also cuts garbage for the UObject GC. Niagara has its own component pooling (Pooling Method on spawn).
- **Godot:** Manual pools: remove_child / add_child or set process_mode = DISABLED and hide, instead of queue_free().

## Traps

Resetting the position but not the rest, so a new bullet appears with an old trail, an old target or half its life gone. Returning the same object twice, which hands it to two owners. Keeping a reference to a missile after it went back, and then following whatever it became. Making the pool huge just in case and paying for memory nobody uses.

## In VR

A GC spike is a dropped frame in the headset. Pool projectiles, impact effects, decals and audio sources, and pre-warm pools during loading screens.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game Programming Patterns](https://gameprogrammingpatterns.com/object-pool.html) (Robert Nystrom, 2014, Object Pool chapter). Free-list pools, fragmentation, what to do when the pool is empty, and when NOT to pool.
- [ObjectPool<T>](https://docs.unity3d.com/ScriptReference/Pool.ObjectPool_1.html) (Unity Scripting API, 2024). Built-in pool with create/get/release/destroy callbacks and a max size.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Section 6.2 Memory Management (pool allocators)). Engine-level pool allocators and why fixed-size blocks avoid fragmentation.
- [Project Orion: C++ Co-op Action Roguelike in Unreal Engine 5](https://tomlooman.com/unreal-engine-sample-game-action-roguelike/) (Tom Looman, 2026). Working actor pool: monster corpses (`ARogueMonsterCorpse`) are pre-spawned during the load screen and parked, and game code asks the pool for one instead of spawning.
- [Taking back control of Garbage Collection in Unreal Engine](https://tomlooman.com/unreal-engine-garbage-collection-subsystem/) (Tom Looman, 2026). Explains why pooling matters in Unreal beyond spawn cost: every destroyed actor or temporary UObject is garbage the collector must later process, which shows up as a GC hitch.
- [Fast Efficient Fixed-Size Memory Pool: No Loops and No Overhead](https://arxiv.org/abs/2210.16471) (Ben Kenwright, 2022). The smallest version of a pool: the free list lives in the unused slots, so it needs no loop and no extra memory, with timings against the system allocator.
- [The Great Divide: Unique Visuals and Deterministic Gameplay in Deserts of Kharak](https://www.youtube.com/watch?v=wwLW6CjswxM) (Yossarian King (Blackbird Interactive), 2017, Minutes 45 to 47 and 53 to 55). A pool as a shipped Unity strategy game built it, and an entity system that allocates once.

Shipped games:

- **Assassin's Creed Unity**: Draw the far crowd as very cheap animated meshes with no game entity, swap in characters from a pre-spawned pool as the player comes close, and run full AI only within 12 m, on 40 at most. [Massive Crowd on Assassin's Creed Unity: AI Recycling](https://www.youtube.com/watch?v=Rz2cNWVLncI)
