# Time slicing

Also called: amortize, amortized update, stagger updates, round robin updates, work spreading, update intervals, TickInterval, Significance Manager, Animation Budget Allocator, AI LOD, bucketed updates, spread over frames.

Spread heavy work over several frames. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/time-slicing/

## Symptoms

- spikes when many AI agents think on the same frame
- pathfinding requests cause hitches
- cost scales with agent count

## Use it when

Use it for decisions, path requests, visibility checks, spawning and loading: work that can be a few frames late without anyone noticing. Keep input, physics and anything the player is looking at closely on every frame.

## Not when

Do not slice work that must run every frame (movement, animation, collision, input, anything the player watches closely), and do not slice work that is already cheap: with about 20 agents, or when the system takes under roughly 10% of the budget with no spike, it adds latency for nothing. It fixes only periodic spikes from many agents thinking together; a one-time stall from loading, garbage collection or shader compilation will not change. When a guard must notice the player within a fixed time, such as 200 ms, keep the longest wait well below it: six groups at 60 fps wait up to 100 ms. If that does not fit, let the event skip the queue.

## Targets and checks

With 200 agents, log per-frame ms spent in the sliced system for 10 s. Before: a spike every Nth frame. After: the worst frame is no more than about 1.5x the mean. Assert the number of decisions per second is unchanged within 5%, and the longest wait between two turns of any agent is below your reaction limit. Trigger an urgent event (agent shot) and assert it reacts on the next frame. Check that start offsets are spread, with a histogram of the frame each agent next thinks. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give each agent a fixed group number and process one group per frame. Keep movement, animation and collision running every frame for everyone. Size the groups so the largest one fits the budget, then check that the longest wait for a turn is still acceptable. Let urgent events, such as being shot, skip the queue.

- **Unity:** Bucket by `index % N == frame % N`; or async jobs (IJobParallelFor + Burst) for the heavy part. NavMeshAgent pathfinding is already spread by NavMesh.pathfindingIterationsPerFrame.
- **Unreal:** PrimaryActorTick.TickInterval per tier, chosen by the Significance Manager (`stat significancemanager`, `ShowDebug SignificanceManager`). Animation Budget Allocator plugin caps skeletal animation cost with `a.Budget.BudgetMs`. AsyncLineTraceByChannel / AsyncSweepByChannel return results next frame. `DumpTicks` to find what is ticking.
- **Godot:** Distribute work with `Engine.get_physics_frames() % N`; NavigationServer is safe to call from threads and applies changes once per physics frame, so a new path target takes effect a step later.

## Traps

Giving agents dt when they only think every sixth frame; pass the time since their last turn. Starting every timer at zero, so all of them fire together again. Splitting one long job by count when its items have very different costs. Making groups so small that a guard needs half a second to notice the player.

## In VR

Spikes cost more in VR (dropped frame = reprojection artifacts). Time-slice everything that isn't tied to the player's hands or head; keep held-object physics every frame.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Beyond Framerate: Taming Your Timeslice Through Asynchrony](https://www.youtube.com/watch?v=RDCCyrC1sto) (Ben Sunshine-Hill (Havok), 2017). Async task processing that guarantees an exact time limit for the AI step and uses idle cores.
- [AI for Games, 3rd ed.](https://www.routledge.com/AI-for-Games-Third-Edition/Millington/p/book/9781138483972) (Ian Millington, 2019, Ch. 10 Execution Management (scheduling, anytime algorithms, level-of-detail AI)). The most complete treatment of AI budgets: frequency and phase scheduling, priority schedulers, interruptible algorithms.
- [Programming Game AI by Example](https://www.oreilly.com/library/view/programming-game-ai/9781556220784/) (Mat Buckland, 2005, Chapter on path planning — time-sliced path planning). Concrete C++ for an A* search that runs a few cycles per frame and resumes.
- [More AI in Less Processor Time: 'Egocentric' AI](https://www.gamedeveloper.com/programming/more-ai-in-less-processor-time-egocentric-ai) (James Marshall, 2000). Global per-frame AI budget with priority allocation across agents.
- [Project Orion: C++ Co-op Action Roguelike in Unreal Engine 5](https://tomlooman.com/unreal-engine-sample-game-action-roguelike/) (Tom Looman, 2026). The sample's performance section shows several throttling tools in working C++: Significance Manager buckets, the Animation Budget Allocator (`a.Budget.BudgetMs`), deferred tasks for frame pacing, and `AsyncSweepByChannel` traces whose results arrive next frame.
- [Unreal Engine 5 C++ Timers: SetTimer, FTimerHandle & Delegates Guide](https://tomlooman.com/unreal-engine-cpp-timers/) (Tom Looman, 2015). Its frame pacing section warns that moving heavy work onto a low-frequency timer gives periodic spikes, and recommends time slicing or async work instead. A useful counterpoint for this concept.
- [Aggregating Ticks to Manage Scale in Sea of Thieves](https://www.youtube.com/watch?v=CBP5bpwkO54) (Jon Holmes (Rare), 2019). Not by Looman (linked from his timers article). Jon Holmes (Rare) on replacing thousands of individual actor/component ticks with batched manager updates.

Shipped games:

- **Ghost of Tsushima**: Moving to fine-grained streaming made a seamless open world with fast loads possible, with clear trade-offs in build and runtime complexity. [Zen of Streaming: Building and Loading 'Ghost of Tsushima'](https://gdcvault.com/play/1027205/Zen-of-Streaming-Building-and)
- **For Honor**: Let every peer compute the soldiers' inputs inside the same deterministic, rewindable simulation, so they cost no network traffic, and update them only about 3 times a second. [Deterministic vs. Replicated AI: Building the Battlefield of For Honor](https://www.youtube.com/watch?v=4Z0aUEBp_Os)
