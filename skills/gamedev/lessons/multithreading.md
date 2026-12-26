# Multithreading and job systems

Also called: Web Workers, worker threads, job system, Unity Jobs, Burst, WorkerThreadPool, thread pool, parallel for, task graph, multithreading, data races, double buffering, frame synchronization.

Share the work without making the frame wait. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/multithreading/

## Symptoms

- moving a game update to a web worker or background thread
- one CPU core is busy while the rest are idle
- waiting for jobs takes most of the frame
- the simulation changes with the worker count
- the worker falls further behind every frame

## Use it when

Use jobs when CPU work still misses the frame budget after removing wasted work and there are independent batches such as pose sampling, path requests or terrain generation. A browser worker also helps when an expensive task can finish later and the page needs to stay responsive. For a small loop, a GPU bottleneck or a chain where each result depends on the last, keep it serial.

## Not when

When asked to move a slow update to another thread, trace the inner loop first. If every object scans every other object for nearby matches, a worker still pays the quadratic cost plus messaging and synchronization. Replace that scan first with spatial partitioning. Bin positions once per tick in cells as wide as the largest query radius, visit adjacent cells and filter by squared distance for each rule. Measure again before adding workers unless running off the main thread is itself a requirement.

## Targets and checks

Replay the same input for 1,000 ticks in serial and with different worker counts. Compare each completed tick by stable object ID, exactly for integers and within a stated tolerance for floats. Log p95 frame time, time waiting for results, bytes transferred and the age of the last completed tick. Keep the parallel version only if it improves the target metric without growing the queue or missing the deadline, for example 16.7 ms at 60 Hz. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Profile a single-threaded baseline first. Split a large update into ranges of 64 items to start. Reuse a worker pool and two state buffers. Each job reads the current tick and writes its own range in the next buffer. Run independent main-thread work, wait for the group, then swap once and apply scene changes on the main thread. Add a timeline showing dispatch, each job, the longest wait and the point where the new tick becomes visible. Compare one worker, several workers and the serial loop on identical input.

- **Unity:** In Unity 6 schedule an IJobParallelFor over NativeArray data. Mark inputs [ReadOnly], write only the output at the current index and pass JobHandle dependencies to later jobs. Use Burst for compatible code. Call Complete before reading results on the main thread or reusing the arrays.
- **Unreal:** In UE5 use UE::Tasks::Launch with prerequisites to express dependencies. Copy the data the job needs and apply the results to actors on the game thread. Avoid waiting between tasks that can run together.
- **Godot:** In Godot 4 use WorkerThreadPool.add_group_task with a callable that takes an index. Preallocate output slots. Keep the active scene tree on the main thread and call wait_for_group_task_completion for every group before consuming its results.

## Traps

Starting a thread per object spends the frame on setup. One job per tiny operation can cost more to queue than to run. Reading a neighbor while another job moves it makes the result depend on scheduling. A lock around the whole loop puts the work back in series. Waiting immediately after dispatch leaves no work to overlap. An unbounded queue can keep rendering smooth while input falls seconds behind.

## Web workers

Keep a worker alive across frames. Send a compact snapshot with postMessage. Messages normally clone the data. Transferring an ArrayBuffer hands ownership to the receiver and detaches it on the sender, so keep a separate completed snapshot for drawing and transfer the spare back for reuse. Tag replies with the tick and discard stale results. For optional work, coalesce requests while one is in flight. For simulation, preserve tick order and never draw half a tick or block the browser waiting for a message.

## In VR

Keep pose sampling late. Measure the worst wait before submitting the eyes, since a missed deadline can repeat an entire frame.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Parallelizing the Naughty Dog Engine Using Fibers](https://www.gdcvault.com/play/1022186/Parallelizing-the-Naughty-Dog-Engine) (Christian Gyrling, 2015). How The Last of Us Remastered divided a frame into jobs on PS4, and how Naughty Dog dealt with locks and memory allocation.
- [Spatial Partition](https://gameprogrammingpatterns.com/spatial-partition.html) (Robert Nystrom). How a fixed grid cuts down the number of nearby pairs a game has to test. Try this before splitting a proximity search across cores.
- [Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) (MDN contributors). How to launch a worker, send messages and get results back without blocking the page.
- [Transferable objects](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects) (MDN contributors). What moves when you send an ArrayBuffer in the transfer list and why the sender can no longer read it.
- [Job system overview](https://docs.unity3d.com/6000.0/Documentation/Manual/job-system-overview.html) (Unity). How the worker pool steals work, what the safety system checks and where Burst fits.
- [IJobParallelFor](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Unity.Jobs.IJobParallelFor.html) (Unity). Independent indices, batch size and a worked example of scheduling early and waiting later.
- [Tasks System](https://dev.epicgames.com/documentation/en-us/unreal-engine/tasks-systems-in-unreal-engine) (Epic Games). How to launch tasks with prerequisites and why waiting in the middle of a chain wastes parallel work.
- [WorkerThreadPool](https://docs.godotengine.org/en/stable/classes/class_workerthreadpool.html) (Godot Engine). How to split a group task by index and collect it when it finishes.
- [Thread-safe APIs](https://docs.godotengine.org/en/stable/tutorials/performance/thread_safe_apis.html) (Godot Engine). Which operations on the active scene tree and shared resources to keep off worker threads.

Shipped games:

- **Halo Infinite**: Physics and networked simulation stay on a fixed 60 Hz step with interpolation between ticks, systems that can take the real frame time do, and a job graph with declared dependencies replaces the hand-made schedule. [One Frame in 'Halo Infinite'](https://www.youtube.com/watch?v=IUiNUky-ibM)
- **Shadow of the Colossus (2018)**: Bluepoint kept the original gameplay code running and built its own engine under it for rendering, memory, files and audio, checking against the old game at every step. [Beyond the Remake of 'Shadow of the Colossus': A Technical Perspective](https://www.youtube.com/watch?v=fcBZEZWGYek)
