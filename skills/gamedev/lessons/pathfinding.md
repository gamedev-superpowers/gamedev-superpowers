# A* pathfinding

Also called: A-star, A star, Dijkstra, NavMesh, navigation mesh, Recast and Detour, JPS, jump point search, NavMeshAgent, NavigationServer3D, AStarGrid2D, AI Navigation.

Find a short route around obstacles. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/pathfinding/

## Symptoms

- paths are slow to compute
- units take ugly zig-zag paths
- search explores the whole map

## Use it when

Use it for units that go to different places on a grid, a set of waypoints or a navigation mesh. When hundreds of units share one goal, a flow field is cheaper. On open ground with no walls, walk straight there. Most engines ship a navigation mesh, so use that first.

## Not when

Do not write A* when the engine has navigation (navmesh, AStarGrid2D, Detour): use that first. Do not search on open ground with no walls (walk straight), and do not run one search per unit when hundreds of units share a goal (use a flow field). Do not search every frame for unreachable goals or for every unit at once; cap searches per frame. Signs that you need your own: units on a tile map or waypoint graph with different goals and no engine navmesh.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Data structures: hash maps and allocation per search cost more than the search. Flat arrays made the same searches about three times faster in our test.
- The estimate and its tie-break: how many tiles are opened on open ground.
- Map representation: a navmesh or a coarser level on top has far fewer nodes than a fine grid.
- How many searches run: cap them per frame, share one flow field when many units have the same goal, and never repeat a failed search.
- Unreachable goals: each one floods everything the unit can reach. Check connected areas first.
- Smoothing: zigzags come from following tile centers, not from the search.

## Targets and checks

On 100 random grids compare your path length to a plain Dijkstra and assert they are equal (within 0.01 % if the estimate has a 1.0001 tie-breaker). For an unreachable goal assert it returns 'no path' quickly, within a node cap and about 1 ms. On a 256 by 256 worst-case map print nodes expanded and ms per search, and assert it fits the budget or is sliced across frames. With 200 units assert searches per frame stay under the cap. Check a path does not cut between two diagonal walls and that closing a door triggers a repath. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use the engine's navigation if it covers the case. Otherwise: keep the tiles to visit in a priority queue ordered by cost so far plus estimate. Use Manhattan distance for four directions and octile distance for eight. Refuse a diagonal step when either tile beside it is blocked. Store where each tile was reached from, stop when the goal comes out of the queue, and walk back through those links. Return an explicit 'no path' and do not search again for that goal until the map changes; label connected areas so an unreachable goal is refused without a search. Smooth the result (skip corners that have a clear line between their neighbors, or string pulling on a navmesh) before a unit follows it. Limit searches per frame, for example to 1 ms in total, and queue the rest. Reuse flat arrays between searches instead of allocating maps.

- **Unity:** AI Navigation package (NavMeshSurface, NavMeshAgent, NavMesh.CalculatePath). Grid games: your own A* with a binary heap.
- **Unreal:** Recast/Detour NavMesh (UNavigationSystemV1::FindPathToLocationSynchronously or async); Mass for crowds.
- **Godot:** NavigationServer3D / NavigationAgent3D for meshes; AStarGrid2D for grids, with diagonal_mode and heuristics built in.

## Traps

Using an estimate that is too high, such as Manhattan distance on a map with diagonal moves, which can return a longer path. Letting units cut between two diagonal walls. Searching the whole map each time a goal is unreachable, every frame, for every unit. Following tile centers exactly, so units walk in zigzags; smooth the path first. Never recomputing when a door closes.

## Variants

Graph search trades upfront precomputation and memory for faster routes across large maps or crowds.

- **Dijkstra's algorithm** (1959): Expand the lowest-cost frontier node first until the goal is reached; no directional guess. Cost: O(E log V). Good: guaranteed shortest path; finds distances to every reachable tile at once. Watch out: explores equally away from the goal, wasting work on single-target queries.
- **A* (A-star)** (1968, SRI): Order frontier by cost-so-far g(n) plus an admissible heuristic h(n) toward the goal. Cost: far fewer nodes than Dijkstra. Good: optimal shortest path with a fraction of explored cells; standard game default. Watch out: grid A* still creates jagged paths and slows down on huge open maps.
- **Jump Point Search (JPS)** (2011): Skip symmetric empty-space grid steps by jumping straight along corridors until a forced neighbor appears. Cost: 25–30× faster than plain A* on the paper's game maps. Good: exact same shortest path as A* on uniform-cost grids with tiny open lists. Watch out: uniform-cost grids only; breaks with weighted terrain like mud or roads.
- **NavMesh + Funnel smoothing** (2000s → (Recast/Detour)): Run A* on a coarse mesh of walkable convex polygons, then pull the path taut through portal edges. Cost: very low (hundreds vs millions of nodes). Good: smooth natural 3D routes across bridges, ramps and open rooms; modern 3D standard. Watch out: dynamic obstacles need local carving or tile rebuilds.
- **Flow fields (vector fields)** (2006 → (Supreme Commander 2, 2010)): Run one reverse Dijkstra from the goal and store a unit direction arrow in every cell for all agents to read. Cost: O(map) once, O(1) per agent. Good: scales to thousands of RTS or horde units sharing one destination. Watch out: memory grows with distinct goals; coarse around narrow doorways.

## In VR

Teleport locomotion can use the same NavMesh to validate targets, so players can't teleport into places the AI can't reach.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Introduction to the A* Algorithm](https://www.redblobgames.com/pathfinding/a-star/introduction.html) (Amit Patel (Red Blob Games), 2014). Interactive build-up from BFS to Dijkstra to A*, with code. The best first read.
- [A Formal Basis for the Heuristic Determination of Minimum Cost Paths](https://doi.org/10.1109/TSSC.1968.300136) (Peter E. Hart, Nils J. Nilsson, Bertram Raphael, 1968). The original A* paper and the admissibility proof behind 'never overestimate'.
- [Heuristics (Amit's A* Pages)](http://theory.stanford.edu/~amitp/GameProgramming/Heuristics.html) (Amit Patel, 2024). Manhattan vs octile vs Euclidean, tie-breaking, and the speed vs optimality dial.
- [Online Graph Pruning for Pathfinding on Grid Maps (Jump Point Search)](https://ojs.aaai.org/index.php/AAAI/article/view/7994) (Daniel Harabor, Alban Grastien, 2011). An order of magnitude faster than A* on uniform-cost grids, with no preprocessing.
- [Game AI Pro: Collected Wisdom of Game AI Professionals](http://www.gameaipro.com/) (Steve Rabin (ed.), 2013, Ch. 17 Pathfinding Architecture Optimizations). Practical speedups for A* in shipped games.

Shipped games:

- **Half-Life: Alyx**: Valve offers blink, shift and continuous movement. The teleports show the player's feet at the target, check a path a body could take, prefer the floor and go part of the way when the exact spot is not valid. Footsteps that follow distance and drop height make an instant move feel like a walk. [How height, audio cues, and trust sculpted VR locomotion in Half-Life: Alyx](https://www.gamedeveloper.com/design/how-height-audio-cues-and-trust-sculpted-vr-locomotion-in-i-half-life-alyx-i-)
- **F.E.A.R.**: A three-state FSM plus a goal-oriented action planner produced squad tactics that looked smart without hand-scripted transitions. [Three States and a Plan: The A.I. of F.E.A.R.](https://www.gamedevs.org/uploads/three-states-plan-ai-of-fear.pdf)
- **Hitman (2016)**: Each level gets simple room and portal shapes for sound. A breadth-first search from the listener's room adds up what each portal swallows and gives every room one muffling value, which eases off as you step in front of the opening, so a voice seems to come through the door. A cone of rays handles crates and other objects. [Sound Propagation in Hitman](https://www.gdcvault.com/play/1022774/Sound-Propagation-in-Hitman)
- **Left 4 Dead**: Valve used the highest of four survivor intensity estimates to pace encounters. The director maintained full pressure for 3 to 5 seconds after a peak, then let the fight wind down. The navigation mesh helped it place new threats out of sight. [The AI Systems of Left 4 Dead](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
- **Dwarf Fortress**: Model the basic causes, such as rainfall, drainage and liquid on feet, and let the things players name arise from them. [Simulation Principles from Dwarf Fortress](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter41_Simulation_Principles_from_Dwarf_Fortress.pdf)
- **RollerCoaster Tycoon**: Draw what you can in advance, write the busy code tightly, and let a cheap guest behavior pass for a human flaw. [Interview with RollerCoaster Tycoon's Creator, Chris Sawyer](https://medium.com/atari-club/interview-with-rollercoaster-tycoons-creator-chris-sawyer-684a0efb0f13)
- **Death Stranding**: Keep rough ground walkable but costly, with a separate one-time cost to enter it, repath only when a check says the path has broken, string-pull it every frame and fall back to a hand-placed road graph for long detours. ['Death Stranding': An AI Postmortem](https://www.youtube.com/watch?v=yqZE5O8VPAU)
- **Ultima Online**: Tag objects with resources and let creatures want them; but creature searches, pathfinding and every closed supply of resources have to survive real player counts and hoarding. [Classic Game Postmortem: Ultima Online](https://www.youtube.com/watch?v=lnnsDi7Sxq0)
