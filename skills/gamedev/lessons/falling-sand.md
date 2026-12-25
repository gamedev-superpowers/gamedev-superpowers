# Falling sand

Also called: falling sand, sand simulation, powder game, cellular automata, dirty rect, chunk sleeping, Margolus neighborhood, pixel physics, destructible pixels, Noita.

One rule per material, run on every pixel in the right order. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/falling-sand/

## Symptoms

- falling sand stretches out into a trail
- sand spreads further to one side and water drifts the same way every time
- particles jump many cells in a single frame
- sand hangs in the air at chunk borders
- the frame rate drops as the world fills up
- the multithreaded version duplicates or loses pixels
- falling chunks jitter and kill the player
- the whole level collapses into rubble
- players die and do not know why

## Use it when

Games where the material is the toy or the level: digging, burning, flooding, melting, sandbox building, snow that piles up and can be walked on. A splash or a smoke puff that never changes play is cheaper with particles or a shader. Levels whose layout must survive are a poor fit, because a wall that can turn to dust takes your design with it.

## Not when

Do not use it for effects that never change play. Do not simulate a large world without dirty rectangles. Do not add threads before a single-threaded version with dirty rectangles has proved too slow. Do not let it reach level geometry that a route or a puzzle depends on. Do not expect stable lockstep multiplayer from threads and unseeded randomness.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- cell size: the grain of the picture against cells per frame
- scan order and direction: water drift, lopsided collapses and stretched falls
- cells moved per step: how fast things fall and how quickly liquid levels out
- material properties: what sinks, burns, melts or floats
- dirty rectangle and sleep rules: what a settled world costs
- chunk size and pass pattern: thread safety and the longest safe move
- free particles for splashes: whether liquid flies or slumps
- rigid bodies: whether collapse comes as pieces or as powder
- damage rules: whether a physics glitch can kill
- communication: whether players see why something happened

## Shipping bar

What a shipped version does that a first working version leaves out: Splashing pixels leave the grid as free particles with velocity and gravity and return on impact, settled areas are skipped with dirty rectangles, and a rigid piece gets a new shape when its pixels are destroyed.

Signs of the first-try version, to look for in a render or a run:
- Liquid lands as a blob with no splash
- A settled cave costs as much as an explosion
- Broken objects keep their old collision outline

From [Exploring the Tech and Design of Noita](https://www.youtube.com/watch?v=prXuyMCgbTc).

## Targets and checks

Drop a column and check that it falls together. Test for bias where it shows, over several seeds: tip a wide block of sand and compare the reach on both sides, drip sand on a narrow ledge and count what falls off each end, and drop water in the middle of a basin and compare the halves while it spreads. A slow drip on flat ground looks even with either fault. Count each material before and after thousands of steps with reactions off: the counts must not change. Pour across chunk borders. Compare threaded and single-threaded runs for conservation. Record cells updated and milliseconds per step for a settled scene and a chaotic one. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store one material per cell in a dense array, with a few bytes of state and an updated stamp. Give each material a movement class (static, powder, liquid, gas) and properties (density, flammability, lifetime), and keep reactions in a table of pairs. Step at a fixed rate, rows from bottom to top, alternating the horizontal direction each step and picking the first diagonal from a seeded random generator. Stamp moved cells. Split the world into chunks of 64 by 64 cells, each with a dirty rectangle, and wake neighbors across borders. Only when profiling demands it, run chunks in four checkerboard passes and limit a move to half a chunk. Upload the grid as one texture. Add a debug view of dirty rectangles and cells updated per step.

- **Unity:** Keep cells in a NativeArray and update chunks with the C# Job System and Burst, one batch of jobs per checkerboard pass. Draw by writing the pixels with Texture2D.SetPixelData and calling Apply, with point filtering.
- **Unreal:** Keep cells in a TArray and run each checkerboard pass with ParallelFor over its chunks, then copy the changed regions into a dynamic texture.
- **Godot:** Run the step in C# or GDExtension, since a per-cell GDScript loop limits the grid size. Split passes with WorkerThreadPool.add_group_task, write an Image and call ImageTexture.update.

## Traps

Updating from the top down, so a column falls in a stretched trail. Reading every row in the same direction, so water drifts and heavy falls spread to one side. Trying the same diagonal first every time, which a neat pile on flat ground hides and a narrow ledge shows. Letting a grain that moved ahead of the scan move again in the same step. Waking only the cell that moved, so sand hangs in the air at a chunk border. Running two threads on neighboring chunks at once. Writing a special case for every pair of materials where density and flammability would do. Letting the simulation kill the player with nothing on screen to explain it.

## In VR

A flat cell grid reads as a screen: show it on a wall or table at a fixed distance, with each cell covering several display pixels so that single grains do not shimmer. A voxel version multiplies the cell count by the depth.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Exploring the Tech and Design of Noita](https://www.youtube.com/watch?v=prXuyMCgbTc) (Petri Purho (Nolla Games), 2019, Minutes 2 to 14 for the simulation, 14 to 26 for taming it). A Noita developer goes from a few lines of sand to rigid bodies, threads and a world that does not break the game.
- [Noita: a Game Based on Falling Sand Simulation](https://80.lv/articles/noita-a-game-based-on-falling-sand-simulation/) (Petri Purho (Nolla Games)). The same design in writing, with why the update runs bottom up and how the four passes avoid collisions.
- [Making Sandspiel](https://maxbittker.com/making-sandspiel) (Max Bittker, 2019). How a browser sand game packs a cell into 32 bits, stops double moves and draws the grid as a texture.
- [Sandspiel: lib.rs](https://raw.githubusercontent.com/MaxBittker/sandspiel/master/crate/src/lib.rs) (Max Bittker, Universe::tick). A short real update loop that flips its scan direction on alternate steps.
- [A Port of Falling Turnip to Futhark](https://futhark-lang.org/blog/2016-12-04-diving-beet.html) (Futhark, 2016). The other design, updating 2 by 2 blocks that shift each step so every block can run in parallel, and its drawbacks.
