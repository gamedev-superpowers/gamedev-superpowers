## When a worker makes the frame wait

Suppose each fish in a school turns toward its neighbors. You send the update to a worker and immediately ask for the new transforms. The main thread looks idle, but the player still waits for every fish. What counts is ==the time until a complete tick is ready==.

### Find the dependency

Draw an arrow from each piece of work to the next one that needs its result. The longest chain is the ==critical path==. If every fish needs a finished map of nearby fish, build that map first. If a menu reads only last tick's score, you can prepare it while the fish move.

==A grid can save more time than another worker==. Count the candidate pairs before splitting the loop. A full scan of all other fish costs N × (N − 1) checks for N fish. A [spatial partition](https://gameprogrammingpatterns.com/spatial-partition.html) narrows the search, though a school packed into one cell can still be expensive.

### Make the tick independent of scheduling

Keep two arrays. ==Every job reads the old positions== and writes its own range of the new ones. With 130 fish and batches of 64, the ranges are [0, 64), [64, 128) and [128, 130). The last range is short. Its completion says nothing about the other two.

```text
grid = buildGrid(current)
group = pool.newGroup()
for begin in range(0, count, batchSize):
    end = min(begin + batchSize, count)
    group.submit(moveRange, begin, end, current, grid, next)

prepareMenuFromLastScore()
group.join()
swap(current, next)
applyTransforms(current)
```

Keep the grid and input unchanged through the join. Preallocate the output so no job can move the underlying storage by growing the array. When fish spawn or die, collect those requests separately and apply them at a tick boundary. Use stable IDs and a consistent neighbor order if you need a reproducible replay. Adding floating-point numbers in different orders can change the last bits.

### Look for a long tail

[Unity's job system](https://docs.unity3d.com/6000.0/Documentation/Manual/job-system-overview.html) can move queued work to an idle worker. It cannot divide a batch that another worker is already executing. If all the crowded cells land in one batch, the other workers may finish early. Try smaller batches. If the trace fills with dispatch work, try larger ones.

Cores exchange memory in small blocks called cache lines. When two workers write different values in the same line, they slow each other down, which is called ==false sharing==. A shared array of counters that each worker updates on every fish is a good place to look for it. Try accumulating a local count and writing it once at the end of the batch.

A fixed pool can also stall completely. Imagine every worker is running a parent task that waits for a child in the same queue. No worker is free to take a child. Express the follow-up work as a dependent task where the scheduler supports it, as in [Unreal's Tasks System](https://dev.epicgames.com/documentation/en-us/unreal-engine/tasks-systems-in-unreal-engine). Join from a point where the workers can still make progress.

### Check the result before the speedup

Replay the same inputs with a serial loop, one worker and several workers. Compare each completed tick by fish ID. Deliberately delay the first batch. The renderer must ==never see a mix of old and new positions==.

Then measure elapsed time from dispatch to the first consumer, the wait at the join and the age of the state on screen. If an unavoidable serial section takes 20% of a 16 ms update, that section alone takes 3.2 ms. Even free parallel work would leave a fivefold speedup as the ceiling. This is ==Amdahl's law==. Use the measured serial fraction from your game to decide whether another round of splitting is worth it.
