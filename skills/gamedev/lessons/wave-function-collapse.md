# Wave function collapse

Also called: WFC, tiled model, overlapping model, constraint solving tiles, Maxim Gumin, model synthesis, procedural tile placement, Townscaper, texture synthesis, adjacency rules, entropy cell, Paul Merrell.

Fill a grid cell by cell so every neighbor fits. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/wave-function-collapse/

## Symptoms

- generated levels look random and not designed
- tile edges do not line up or seams show between pieces
- the generator sometimes fails or never finishes
- output looks like the sample but has no overall layout
- i need a tile kit assembled into varied layouts

## Use it when

Use it when you have a kit of tiles or modules and want many layouts that look hand-assembled: towns, building facades, rooms, tracks, island dioramas, texture fill. It works best when the rules are local, meaning what may touch what. Do not use it when the level needs global structure such as a guaranteed route, a boss in the farthest room or a difficulty curve, because WFC only checks neighbors. Build that skeleton first with a graph, a BSP split or a path walk, fix those tiles in place, and let WFC dress the rest. If you only need borders that line up with the tiles already placed, a bitmask autotile lookup is enough.

## Not when

Do not use WFC when the level needs a guaranteed layout: a route from entrance to exit, locked doors, a boss room. It only checks neighbors, so it can build a tidy map with no way through. If you only need borders that match, use a bitmask autotile lookup. If you need a skeleton, build a graph or BSP first, fix those tiles, and let WFC fill the details. Also start with a tiny tileset: 100 or more tiles with sparse adjacency fail often and are hard to debug.

## Targets and checks

Generate 1000 seeds at the real grid size and log the first-try contradiction rate and the number of restarts; a good start is under 5% first-try failures and every seed finishing within 50 restarts. After each run, check every neighboring pair against the adjacency table and expect 0 violations. Run the same seed twice and expect identical output. If the level needs a route, flood-fill from the entrance and print how many seeds reach the exit (target 1000 of 1000, or force it with fixed tiles). Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the simple tiled model on a 24 by 24 grid. Give each tile one socket label per side; two tiles may touch only if the facing labels match. Add a weight per tile. Each cell stores a bitmask of the tiles still allowed. Loop: pick the undecided cell with the lowest weighted entropy (add a tiny seeded random number to break ties), collapse it by weighted random choice, then propagate with a queue: shrink each neighbor to the tiles that still have a partner, and queue any neighbor that changed. If a cell reaches zero options, restart with the next seed, up to 50 tries. Debug view: shade each cell by its option count and flash contradictions red. Log the restart rate over 1000 seeds.

- **Unity:** No built-in WFC. Write it on plain arrays: a ulong bitmask per cell holds up to 64 tiles, and Unity.Mathematics math.countbits gives the option count. Use Unity.Mathematics.Random(seed), not UnityEngine.Random. Place the result with Tilemap.SetTilesBlock or instantiate prefabs. Boris the Brave's DeBroglie library and Tessera asset are third-party options. Jobs and Burst help on big grids.
- **Unreal:** No built-in WFC node in Unreal Engine 5. Write it in C++ with TArray<uint64> bitmasks and FRandomStream(Seed), then spawn the result as Instanced Static Mesh instances or feed it into a custom PCG Framework node. Plugins exist on Fab; check that they accept a seed and expose the contradiction count before relying on one.
- **Godot:** No built-in solver. Time the solve in GDScript at your real grid size and move it to C# or GDExtension if it causes a hitch. Write results with TileMapLayer.set_cell (Godot 4.3+; TileMap is deprecated). TileSet terrains only match neighbors you have already placed, they do not solve. Use RandomNumberGenerator with a fixed seed.

## Traps

Writing each adjacency rule in one direction only, so a tile may sit left of another but the other cannot sit right of it; add both directions and test that the table is symmetric. Treating a contradiction as a bug, when it is normal for rule sets with long-range needs; cap the restarts, measure how often it happens, and look for the missing tile that would have fitted. Giving every tile the same weight, which turns the output into noise because tile frequency is what makes it look designed. Scanning the whole grid for the lowest entropy at every step, which gets slow on big maps; keep a priority queue or work in chunks. Using the engine's global random function for ties, so the same seed gives a different map. Shipping a tile that has no legal partner on one side, which makes every run fail; check each tile before generating.

## Variants

Constraint solvers for tile worlds, from the research ancestor to the versions made for games.

- **Model synthesis** (2007): Fills a 3D model from an example, one block at a time, using adjacency rules learned from the example. Cost: Fast on small blocks. Good: Scales to large models because each block is solved on its own. Watch out: Fixed fill order; contradictions are handled by re-solving a block.
- **Simple tiled WFC** (2016): You list the tiles and which ones may touch. Always pick the cell with the lowest entropy, collapse it, propagate. Cost: Cheap per step. Good: Full control from the tileset; the model most games use. Watch out: Local rules only; you must write the adjacency data.
- **Overlapping WFC** (2016): Cuts an example image into N by N patterns, and lets two patterns touch if they agree where they overlap. Cost: Heavier: many more patterns. Good: No rules to write; works from one picture. Watch out: Hard to steer; can copy the example too closely.
- **WFC with global constraints** (2020): Adds fixed tiles and a path constraint that forces chosen tiles to form one connected region. Cost: Extra checks after each step. Good: Gives the guaranteed route plain WFC cannot. Watch out: More failures, more restarts.

## In VR

A long solve is a hitch, and in VR a hitch is a comfort problem. Solve on a worker thread, or one chunk ahead of the player. Tile kits also keep door and wall sizes consistent, which keeps rooms at believable human scale.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) (Maxim Gumin, 2016). The original implementation and a short README with the exact algorithm (observe the lowest entropy cell, collapse, propagate), the simple tiled and overlapping models, and many example tilesets.
- [Wave Function Collapse in Bad North](https://www.youtube.com/watch?v=0bcZb-SsnrA) (Oskar Stålberg, 2018). How a shipped game built island dioramas from a hand-made tileset, and what he changed to make the output playable.
- [Wave Function Collapse Explained](https://www.boristhebrave.com/2020/04/13/wave-function-collapse-explained/) (Boris the Brave, 2020). Builds WFC up from mini sudokus and constraint programming, so you see why it is a solver and not magic.
- [Wave Function Collapse tips and tricks](https://www.boristhebrave.com/2020/02/08/wave-function-collapse-tips-and-tricks/) (Boris the Brave, 2020). Practical advice for games: tileset design, fixed tiles, big tiles and a path constraint for the global structure WFC lacks.
- [Infinite procedurally generated city with the Wave Function Collapse algorithm](https://marian42.de/article/wfc/) (Marian Kleineberg, 2019). A 3D, infinite, chunked WFC with a walk-through of slots, modules, propagation and how contradictions at chunk borders are handled.
- [The Wavefunction Collapse Algorithm explained very clearly](https://robertheaton.com/2018/12/17/wavefunction-collapse-algorithm/) (Robert Heaton, 2018). A gentle, step-by-step walk-through with small diagrams, including what happens when the solver gets stuck.
- [Example-based model synthesis](https://doi.org/10.1145/1230100.1230119) (Paul Merrell, 2007). The earlier technique that WFC reimplements, aimed at 3D models. Read it to see which ideas are old and which are Gumin's.
- [WaveFunctionCollapse is constraint solving in the wild](https://doi.org/10.1145/3102071.3110566) (Isaac Karth, Adam M. Smith, 2017). Places WFC in the constraint solving literature, so you can reuse known tricks such as better ordering and backtracking.
- [How Townscaper Works: A Story Four Games in the Making](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making) (Tommy Thompson, 2021). Follows Stålberg from Bad North to Townscaper and shows how the same idea moved from a square grid to irregular grids.

Shipped games:

- **Bad North**: The island is collapsed from about 300 modules, starting with rules such as sky around the outside and water at the bottom. Each module carries a simple idea of how it can be walked, a heuristic keeps the walkable area growing, and islands without enough beach are discarded. [Wave Function Collapse in Bad North](https://www.youtube.com/watch?v=0bcZb-SsnrA)
- **Townscaper**: Let the player build on an irregular grid whose dual is made only of four-sided cells, fill those with skewed corner pieces, and let a constraint solver pick pieces that fit together. Give rare pieces a high priority and strict edges. [How Townscaper Works: A Story Four Games in the Making](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making)
