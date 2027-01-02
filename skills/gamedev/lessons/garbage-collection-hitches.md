# Garbage collection hitches

Also called: GC spikes, GC stutter, GC alloc, allocations per frame, incremental GC, memory churn, Mono GC, GC pauses, boxing allocations, string garbage, zero allocation, reference cycles.

Stop making trash every frame. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/garbage-collection-hitches/

## Symptoms

- a regular hitch every 30-60 seconds with no visible cause
- a short freeze every few seconds, more often when a fight fills the screen with shots and effects
- hitches get worse the longer a session lasts or the more enemies die
- the profiler shows GC or CollectGarbage spikes
- heavy per-frame allocations from string building, LINQ or temporary arrays
- spawning and destroying many short-lived objects such as projectiles or effects

## Use it when

Any engine with a garbage-collected scripting layer: Unity (C#), Unreal (UObjects), Godot (C#), plus Lua/JS scripting. Most visible in long sessions, on consoles and on low-memory mobile devices.

## Not when

Confirm it is garbage collection first: match the hitch to GC or CollectGarbage work on the timeline and inspect allocations leading up to it. A one-time stall the first time something appears may instead be asset loading or shader compilation; pooling or tuning the collector will not fix it. GDScript uses reference counting, so there is no collection spike to chase there (check C# scripts and reference cycles instead). Fix per-frame allocations that the profiler names (string building, LINQ, closures, boxing, new lists) before pooling objects, pool only the types it lists, and never call a full collect during gameplay to clean up.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Allocation in each frame: how soon the next collection comes.
- Live objects and references: how long a collection takes.
- Capacity of lists: a list that grows allocates a new array and throws the old one away.
- Strings, boxing, closures and enumerators: allocations that the code does not show.
- Pools: remove the repeated creation of objects.
- Incremental or generational collection: shorter pauses, with some extra cost in every frame.
- When it runs: a collection behind a loading screen is free.
- Other causes of a spike: loading, shader compilation and physics catching up look the same on a frame graph.

## Shipping bar

What a shipped version does that a first working version leaves out: For Homeworld: Deserts of Kharak the team used the allocation column of the Unity profiler as its first guide, because the memory a system allocated matched how slow it was. It brought allocations in a system as close to zero as it could before looking at raw speed. Lists are created at their maximum size, temporary lists are reused, custom collections have enumerators that do not allocate, and the entity system can be walked a couple of dozen times in each frame without allocating.

Signs of the first-try version, to look for in a render or a run:
- Garbage collection is tuned while gameplay still allocates in every frame
- Lists are created empty inside Update
- A score or timer builds a new string in every frame
- Only the average frame time was checked, so the spike never showed

From [The Great Divide: Unique Visuals and Deterministic Gameplay in Deserts of Kharak](https://www.youtube.com/watch?v=wwLW6CjswxM).

## Targets and checks

In a 60 s steady gameplay run, read GC allocation per frame from the profiler (Unity: GC Alloc column or the GC.Alloc recorder) and aim for 0 B in hot loops. Log the collection count (GC.CollectionCount(0) in Unity or C#) before and after a 5 minute session and the frame times, and assert no frame above 2x the median. In Unreal, watch stat uobjects and the GC entries in Insights, and compare the longest GC time before and after. Run the long session, because the hitch can take minutes to appear. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep per-frame managed allocation near zero in gameplay code: reuse buffers and lists, pool spawned objects, avoid string building, boxing, closures and LINQ in hot paths. Test supported incremental modes and only schedule explicit collections at natural pauses if profiling shows a benefit, and track GC allocations per frame and collection time in the profiler as a budget like any other.

- **Unity:** Enable Incremental GC (Player Settings); find allocations with the Profiler's GC Alloc column; pool objects; keep automatic collection enabled unless a bounded memory test justifies manual control.
- **Unreal:** Before enabling experimental incremental reachability, convert GC-visible UObject reference properties to TObjectPtr and review threading limits. Incremental reachability (gc.AllowIncrementalReachability=1, gc.IncrementalReachabilityTimeLimit) and gc.TimeBetweenPurgingPendingKillObjects; GEngine->PauseGarbageCollection() / ResumeGarbageCollection() in UE 5.8+; pool actors; check `stat uobjects` and the GC entries in Insights.
- **Godot:** GDScript uses reference counting, so there is no periodic collector; watch for reference cycles. C# scripts use the .NET GC: avoid per-frame allocations and pool nodes.
- **Web:** JavaScript stops while the browser collects, and a game cannot choose the moment. Allocate nothing per frame: reuse vectors and arrays, and avoid new objects, closures, map, filter and spread in the loop. Phaser groups reuse objects through getFirstDead. In Chrome, a heap that goes up and down like a saw in a Performance recording shows the collections, and Allocation sampling in the Memory panel names the functions. Docs: [Fix memory problems](https://developer.chrome.com/docs/devtools/memory-problems).

## Traps

Measuring GC only in short tests, while the hitch appears after minutes. Pooling objects but still allocating in their reset code. Calling a full collect during gameplay to 'clean up'. Building strings every frame for UI that did not change. In Unreal, huge numbers of UObjects that the collector has to walk every time.

## In VR

A 5-10 ms GC pause can miss one or more VR frames. Defer full collections to loading screens and menu fades, and keep gameplay allocations near zero.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Taking back control of Garbage Collection in Unreal Engine](https://tomlooman.com/unreal-engine-garbage-collection-subsystem/) (Tom Looman, 2026). Ties GC to game state: pause collection during combat with GEngine->PauseGarbageCollection() and resume when calm (UE 5.8), with a working subsystem from Project Orion and the built-in safety limits.
- [Incremental Garbage Collection in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/incremental-garbage-collection-in-unreal-engine) (Epic Games, 2026). Splitting reachability analysis across frames with a per-frame time limit (gc.AllowIncrementalReachability, gc.IncrementalReachabilityTimeLimit).
- [Garbage collection modes](https://docs.unity3d.com/Manual/performance-incremental-garbage-collection.html) (Unity, 2026). Incremental versus non-incremental GC in Unity and how to control collection timing.
- [Optimizing your code for managed memory](https://docs.unity3d.com/Manual/performance-garbage-collection-best-practices.html) (Unity, 2026). Concrete ways to stop allocating every frame: caching, pooling, avoiding boxing and closures.
- [A Real-time Garbage Collector with Low Overhead and Consistent Utilization](https://doi.org/10.1145/604131.604155) (David F. Bacon, Perry Cheng, V. T. Rajan, 2003). Argues that the longest pause is not enough to judge a collector: what matters too is the share of time your program keeps while it runs, and the spare memory that costs.
- [Garbage Collection in Lua](https://www.lua.org/wshop18/Ierusalimschy.pdf) (Roberto Ierusalimschy, 2018). For Lua scripting: the two settings that pace the incremental collector, why shorter pauses do not lower the total cost, and what a generational collector changes.
- [The Great Divide: Unique Visuals and Deterministic Gameplay in Deserts of Kharak](https://www.youtube.com/watch?v=wwLW6CjswxM) (Yossarian King (Blackbird Interactive), 2017, Minutes 40 to 55). Where a shipped Unity game found its hidden allocations, and the collections it wrote to avoid them.
