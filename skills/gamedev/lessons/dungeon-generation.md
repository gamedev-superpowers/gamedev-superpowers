# Dungeon and level generation

Also called: procedural dungeon, roguelike level generation, cellular automata caves, drunkard's walk, BSP dungeon, room and corridor, procedural levels, random level generator, Spelunky level generation, flood fill, PCG, procedural content generation.

Carve rooms and tunnels, then prove the player can finish. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dungeon-generation/

## Symptoms

- generated levels have unreachable rooms or an exit that is walled off
- caves split into disconnected islands
- generated levels feel random and have no pacing
- levels are all dead ends with no loops or shortcuts
- roguelike levels need to be generated but must always be finishable

## Use it when

Use it when hand-made levels would cost too much or when replayability is the promise: roguelikes, arena maps, loot runs. Pick the method by the shape you want: BSP for rooms and corridors, cellular automata for caves, a drunkard walk for rough tunnels, and a graph or grammar first when the level needs a story with keys, locks and shortcuts. Do not use pure random carving when the game depends on pacing or puzzles, because random shapes carry no intent and have no difficulty curve. With only five or six levels, build them by hand. To get a hand-made feel on random layouts, stitch authored room templates along a guaranteed path, as Spelunky does.

## Not when

Do not use a random carver when the level must teach, pace difficulty or deliver a puzzle with keys, locks and bosses: random shapes carry no intent. Build the mission graph first (start, key, lock, exit, optional loops) and fit rooms to it, or stitch hand-authored rooms along a guaranteed path as Spelunky does. For a short game with a handful of levels, hand-made maps cost less than a generator plus its validators, and they play better. Never ship any carver without a reachability check.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Order of work: goals and path first, shapes second.
- Size of a chunk: algorithms that look good in one room fall apart over a whole level.
- Connections: fixed doors on a grid remove most of the bad corridors.
- Share of hand-made parts: templates carry intent and random filling gives variety.
- Repair or reject: fix a bad room, or throw it away and try the next seed.
- Placement of enemies, loot and landmarks: decides whether two layouts feel different.
- Loops: a tree of rooms makes players walk back through empty ones.
- Number of templates and how they repeat: players learn them faster than layouts.

## Shipping bar

What a shipped version does that a first working version leaves out: Galak-Z tried one large cellular-automata cave and then rooms from space partitioning joined by tunnels, and dropped both: the first could not be controlled, and the second gave corridors that were too long or cut into rooms badly. The shipped generator lays rooms of a fixed size on a grid, takes a path through them from a space-filling curve and removes some cells so that the curve cannot be recognised. Cellular automata only shape the inside of each room. Designers keep the shapes they like in a template editor, touch up single pixels, mark places for loot, enemies and goals, and tag rooms for a mission or for the end of a dungeon.

Signs of the first-try version, to look for in a render or a run:
- Corridors cross rooms or run a long way for no reason
- The level is one organic shape with nowhere obvious to place a goal
- A passage is one cell too narrow for the player
- Every room is equally likely at the start and at the end

From [Galak-Z: Forever: Building Space-Dungeons Organically](https://www.youtube.com/watch?v=38xLmlomvyE).

## Targets and checks

Generate 1000 seeds and flood-fill each from the start. Assert that every floor cell you keep and the exit are reachable, and log the failure rate: target 0 after repair, and under 10% of attempts rejected before repair (the cave rule above gives about 4 to 5%). Print the start-to-exit path length and its minimum, median and maximum over all seeds (target: no seed below the minimum you chose, for example 30 steps). If the game has keys and locks, simulate a playthrough that picks up keys and opens locks, and assert it reaches the exit on every seed. Add a debug overlay that colors unreachable floor red. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate a 60 by 40 grid of floor and wall cells from a seed. Implement three carvers: BSP (split until leaves are about 10 by 8, put a room at 70% of each leaf, join sibling rooms with an L-shaped corridor), cellular automata (45% random walls, then 4 smoothing passes with the 5-wall rule) and a drunkard walk (stop at 40% floor). After carving, run a breadth-first flood fill from the start cell and keep the largest region. Put the exit at the cell with the longest path from the start. If the region is under 35% of the grid or the path is under 30 steps, retry, up to 20 attempts. Debug view: unreachable floor in red, the start-to-exit path highlighted, and the floor percentage and region count printed.

- **Unity:** Keep the grid in a plain int[,] or NativeArray<byte> and carve there. Write it to a Tilemap with SetTilesBlock, with a RuleTile for the borders. Run the flood fill on your array, not on tiles read back from the Tilemap. Use Unity.Mathematics.Random(seed) per level. If enemies need to walk it, build the navigation surface after carving (AI Navigation package, NavMeshSurface.BuildNavMesh).
- **Unreal:** Generate on a grid in C++ with FRandomStream, then spawn room meshes as Instanced Static Mesh instances, or feed the grid into the PCG Framework. For AI set Project Settings > Navigation Mesh > Runtime Generation to Dynamic, so the navmesh rebuilds after spawning. Your grid flood fill stays the authority on reachability.
- **Godot:** Use TileMapLayer (Godot 4.3+; TileMap is deprecated) with set_cell, and keep your own array for the flood fill. AStarGrid2D gives a ready reachability check: get_id_path returns an empty array when there is no route. Use set_cells_terrain_connect to draw borders after carving, and RandomNumberGenerator with a seed per level.

## Traps

Checking connectivity once and then adding doors, locks or props that change the walls; check again after every step that changes walls. Flood-filling with eight neighbors when the player cannot squeeze through a diagonal gap; use the same moves as the player. Running cellular automata once at a high wall density and shipping the islands; keep the largest region and tune the density near 45%. Placing a key behind the door it opens; simulate a playthrough that collects keys in order. Retrying forever when a seed is hard, which hangs the frame; cap the attempts, generate off the main thread and fall back to a hand-made level. Sharing one global random stream, so the same seed gives a different level once other code calls random; give each level its own generator.

## Variants

Ways to lay out a level, from the oldest carvers to graph-first design.

- **BSP rooms** (classic): Split the map in halves again and again, put a room in each leaf, join sibling rooms with corridors. Cost: Cheap, linear in the number of rooms. Good: Tidy rooms; connected by construction when every pair of siblings is joined. Watch out: Looks like a grid; no loops unless you add them.
- **Cellular automata caves** (classic): Fill with about 45% random walls, then smooth with a neighbor-count rule. Cost: Cheap; a few passes over the grid. Good: Organic cave shapes in a few lines. Watch out: Can leave disconnected islands.
- **Drunkard walk** (classic): A digger takes random steps and clears each cell it visits until enough floor exists. Cost: Cheap, but needs many steps. Good: Winding tunnels; always one connected region. Watch out: Uneven density; can wander into a corner.
- **Guaranteed path plus room templates** (2008): Walk a path through a grid of rooms from top to bottom first, then fill the rest with authored room templates. Cost: Needs a library of hand-made rooms. Good: Always finishable and still hand-made in feel. Watch out: A fixed room grid limits the shapes.
- **Cyclic graph grammar** (2017): Build a mission graph out of loops with rewrite rules, then turn each node into a room. Cost: Needs a rule set and a tool to author it. Good: Keys, locks and shortcuts by design; levels have pacing. Watch out: Real design work up front.

## In VR

Room-scale play needs corridors wide enough for the player body plus a controller swing, so check minimum width in the same pass as connectivity. Sharp bends and cramped caves are also uncomfortable with smooth locomotion.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Spelunky Generator Lessons](https://tinysubversions.com/spelunkyGen/) (Darius Kazemi, 2013). A working copy of Spelunky that shows how a 4 by 4 grid of rooms gets a guaranteed solution path first, and the rest of the rooms second.
- [Dungeon Generation in Unexplored](https://www.boristhebrave.com/2021/04/10/dungeon-generation-in-unexplored/) (Boris the Brave, 2021). How the graph rewriting rules of Unexplored build lock-and-key dungeons, with the rule examples.
- [Unexplored's Secret: 'Cyclic Dungeon Generation'](https://www.gamedeveloper.com/design/unexplored-s-secret-cyclic-dungeon-generation-) (Tommy Thompson, 2021). A readable account of Joris Dormans's cycles: why loops make better levels than trees and how the locked-door pattern is built.
- [Generating Missions and Spaces for Adaptable Play Experiences](https://doi.org/10.1109/TCIAIG.2011.2149523) (Joris Dormans, Sander Bakkes, 2011). The research behind cyclic generation: a mission graph first, then a space built to fit it.
- [Rooms and Mazes: A Procedural Dungeon Generator](https://journal.stuffwithstuff.com/2014/12/21/rooms-and-mazes/) (Bob Nystrom, 2014). Places rooms, grows mazes around them and then connects regions on purpose, with a connectivity step you can copy.
- [Basic BSP Dungeon generation](https://www.roguebasin.com/index.php/Basic_BSP_Dungeon_generation) (RogueBasin). The binary space partition method step by step, with the choice of split and the way rooms get joined.
- [Cellular Automata Method for Generating Random Cave-Like Levels](https://www.roguebasin.com/index.php/Cellular_Automata_Method_for_Generating_Random_Cave-Like_Levels) (RogueBasin). The 4-5 rule for caves, and a section on the isolated cave problem with flood fill as the fix.
- [Random Walk Cave Generation](https://www.roguebasin.com/index.php?title=Random_Walk_Cave_Generation) (RogueBasin, 2014). The drunkard walk: how long to walk and how to stop, and what the shapes look like.
- [Procedural Content Generation in Games, Ch. 3 Constructive generation methods for dungeons and levels](https://www.pcgbook.com/chapter03.pdf) (Noor Shaker, Antonios Liapis, Julian Togelius, Ricardo Lopes, Rafael Bidarra, 2016). A free textbook chapter that compares the carving methods and shows how to combine them.
- [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu) (Derek Yu, 2016, the chapters on prototyping and procedural room design). Derek Yu on how room templates, a guaranteed path and systemic traps made the levels both readable and surprising.
- [Galak-Z: Forever: Building Space-Dungeons Organically](https://www.youtube.com/watch?v=38xLmlomvyE) (Zach Aikman (17-BIT), 2015, Minutes 4 to 18). Two approaches that failed, why they failed, and the mix of a grid, a curve and edited rooms that shipped.

Shipped games:

- **Galak-Z**: Rooms sit on a grid, ordered along a Hilbert curve. Sampling a random window of a larger curve keeps the path from being recognizable, and leftover neighbor cells become dead ends for treasure and objectives. Cellular automata only shape each fixed-size room, from templates that designers paint over. [Galak-Z: Forever: Building Space-Dungeons Organically](https://www.youtube.com/watch?v=38xLmlomvyE)
- **Stardew Valley**: Let skill catch up by redoing early work, and cut what still is not fun after real effort. [Stardew Valley 10-year Anniversary Video (Retrospective & New Spouse Reveal)](https://www.youtube.com/watch?v=geiTg6Z7w3A)
