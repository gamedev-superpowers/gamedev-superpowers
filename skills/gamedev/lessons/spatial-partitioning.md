# Spatial partitioning

Also called: uniform grid, spatial hash, spatial hashing, quadtree, octree, BVH, bounding volume hierarchy, sweep and prune, broad phase, k-d tree, neighbor queries, O(n^2) collision.

Only compare things that are close together. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/spatial-partitioning/

## Symptoms

- collision or proximity checks scale as N²
- 'find enemies near me' is slow
- frame time grows with object count

## Use it when

Use a grid when objects are many, of similar size and move a lot, such as bullets or a crowd. Use a quadtree or a bounding volume tree when sizes vary widely or the world has large empty areas. Below about 50 objects, comparing every pair is often just as fast. Physics engines already do this for their own colliders.

## Not when

Don't add a grid or tree below roughly 50 objects, or when the profiler does not show the pair loop as the hot spot; brute force is as fast there and has no cell-size bugs. Physics colliders already sit in the engine's own broad phase, so a custom grid only makes sense for logic-only queries such as boids, AI sensing or bullet-vs-enemy checks outside the physics engine. If object sizes differ by more than about 10x, a single uniform grid performs badly and a quadtree or BVH is the better pick.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Cell size: as wide as the search radius or the largest object, and at most twice that
- Memory layout: flat arrays filled in one pass, no list per cell
- How often you ask: spread sensing over several frames before you optimize the query
- Density: no grid helps when everyone stands in one cell, so limit how many neighbors each one needs
- Object sizes: keep the few giant ones in a separate list

## Targets and checks

Print the number of pair tests per frame before and after: with 200 objects brute force is 19,900 and the grid should be a small fraction of that. Add a test that runs both methods on 1,000 random frames (include negative coordinates and objects sitting exactly on cell borders) and asserts that the sets of colliding pairs are identical. Then stress it with 1,000, 5,000 and 20,000 objects and record frame time; it should grow roughly linearly with N, not quadratically. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Divide the world into square cells at least as wide as the largest object or search radius. Each step, put every object into its cell, then test each one against that cell and its eight neighbors. Skip pairs you have already tested. If cells are hashed into a table, two cells of the same query can share a bucket, so check each object's own cell before you report it. The grid only suggests pairs; run the real collision test on them.

- **Unity:** Physics already has a broad phase; use Physics.OverlapSphereNonAlloc for physics objects. For non-physics queries (AI, boids) build your own grid: arrays filled by a counting sort in a Burst job, or a NativeParallelMultiHashMap to start with.
- **Unreal:** Chaos already has a broad phase; use OverlapMultiByChannel. For gameplay queries without colliders, THierarchicalHashGrid2D in the AIModule, a hashed grid with several cell sizes, so big and small items can share it.
- **Godot:** PhysicsDirectSpaceState3D.intersect_shape for physics; your own Dictionary-keyed grid for logic-only entities.

## Traps

Making cells smaller than the objects, so a touching pair sits two cells apart and is missed. Making them so large that everything shares one cell, which brings the slow version back. Allocating new lists for every cell every frame. Rounding toward zero, which merges the cells on both sides of the origin; use floor for negative positions.

## Variants

Every spatial index answers the same query (which objects are near this point or box?) with a different trade between rebuild speed, memory layout and handling mixed object sizes.

- **Brute force (all pairs)** (Baseline): Check every object against every other object in a nested loop: N(N−1)/2 tests. Cost: O(N²). Good: zero setup, fastest for a few dozen objects, cache-friendly. Watch out: explodes quadratically as entity counts grow.
- **Uniform grid / spatial hash** (1980s →): Divide space into fixed-size cells (or hash cell coordinates into a table) and check only the 3×3 neighborhood. Cost: O(1) insert & query. Good: blazing fast for uniform-sized bullets, particles and crowds; cheap full rebuild every frame. Watch out: cell size tuning breaks when giant and tiny objects mix.
- **Sweep and prune (SAP)** (1995, I-COLLIDE): Maintain sorted lists of AABB min/max endpoints along X, Y, Z; exploit frame-to-frame coherence with insertion sort. Cost: O(N) coherent, O(N²) worst. Good: handles mixed sizes cleanly; classic physics broad phase. Watch out: degrades if many objects cluster along one axis or teleport.
- **Quadtree / Octree** (1974 →): Recursively split space into 4 (2D) or 8 (3D) equal children wherever object density exceeds a threshold. Cost: O(log N) query. Good: adapts naturally to sparse open worlds with dense towns. Watch out: objects crossing split planes sit high in the tree; pointer chasing hurts cache.
- **Dynamic BVH (bounding volume hierarchy)** (2000s → (Box2D, Bullet, RT)): Binary tree of tight object-fitted bounding boxes; refit or incrementally rebalance as objects move. Cost: O(log N) query & raycast. Good: handles arbitrary sizes, supports both collision broad phase and fast raycasting. Watch out: more complex to build and maintain than a grid.

## In VR

Same as flat games. Useful for hand-proximity queries (what can I grab?) that run every frame for both hands.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Game Programming Patterns](https://gameprogrammingpatterns.com/spatial-partition.html) (Robert Nystrom, 2014, Spatial Partition chapter). Gentle intro with code; compares grids, quadtrees, BSPs and k-d trees.
- [Optimized Spatial Hashing for Collision Detection of Deformable Objects](https://matthias-research.github.io/pages/publications/tetraederCollision.pdf) (Matthias Teschner, Bruno Heidelberger, Matthias Müller, Danat Pomeranets, Markus Gross, 2003). The standard hash function and analysis of hash table size and cell size for a hashed uniform grid.
- [Real-Time Collision Detection](https://realtimecollisiondetection.net/) (Christer Ericson, 2004, Ch. 7 Spatial Partitioning (uniform grids, hashed grids, trees, sort and sweep)). The reference chapter: how to pick a cell size, how to hash infinite grids, when trees beat grids.
- [Ten Minute Physics — Spatial hashing](https://matthias-research.github.io/pages/tenMinutePhysics/) (Matthias Müller, 2022). Short video plus source for a dense-array spatial hash (no linked lists), fast enough for thousands of particles.
- [On visible surface generation by a priori tree structures](https://doi.org/10.1145/965105.807481) (Henry Fuchs, Zvi M. Kedem, Bruce F. Naylor, 1980). The original BSP-tree paper: split space by planes once, offline, so any viewpoint can get a correct back-to-front (or front-to-back) order cheaply.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://raw.githubusercontent.com/jagregory/abrash-black-book/master/src/chapter-59.md) (Michael Abrash, 1997, Ch. 59: The Idea of BSP Trees). A plain-language explanation of BSP trees and how walking them gives a visibility order, written by the Quake renderer's co-author.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://raw.githubusercontent.com/jagregory/abrash-black-book/master/src/chapter-60.md) (Michael Abrash, 1997, Ch. 60: Compiling BSP Trees). How a BSP tree is built offline: choosing splitting planes and the trade-off between tree balance and number of splits.
- [DOOM source: r_bsp.c — BSP walk and solidsegs](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/r_bsp.c) (id Software, 1997). R_RenderBSPNode walks the tree front to back; the solidsegs array records screen columns already covered so hidden walls are skipped.
- [DOOM source: p_maputl.c — blockmap](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/p_maputl.c) (id Software, 1997). The blockmap grid buckets lines and things into 128-unit cells so collision only tests nearby objects.
- [Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/) (Fabien Sanglard, 2018, Software chapter, §3D Renderer: Binary Space Partitioning: Theory / Practice). How a precomputed BSP tree gives front-to-back wall order with no depth buffer.
- [Chapter 32. Broad-Phase Collision Detection with CUDA](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-32-broad-phase-collision-detection-cuda) (NVIDIA). Compare sort and sweep with a parallel spatial subdivision.

Shipped games:

- **Fortnite Battle Royale**: Persistent graph nodes reuse lists of relevant actors across frames and connections. Look at the grid node to see how a server avoids repeated distance tests. [Replication Graph Overview and Proper Replication Methods](https://www.unrealengine.com/tech-blog/replication-graph-overview-and-proper-replication-methods)
- **DOOM (1993)**: DOOM walks a BSP tree built offline, so walls come out in front-to-back order. Each wall column it draws is marked as solid, so walls behind it are skipped with no depth buffer. Floors and ceilings are filled afterward from visplanes, and too many of them crashes the game (128 max). [Doom Engine source code review](https://fabiensanglard.net/doomIphone/doomClassicRenderer.php)
- **DOOM (1993)**: Collision and sight tests use precomputed data: a 128-unit blockmap grid limits which lines are tested, and the REJECT table answers 'can sector A ever see sector B' before any trace runs. Cheap tests first, expensive traces only when needed. [DOOM source: p_sight.c — REJECT and line of sight](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/p_sight.c)
- **Quake**: After many runtime approaches failed to keep frame time steady, Quake precomputed which BSP leaves can see each other (the PVS) and draws only those. [Quake's Visible-Surface Determination (Graphics Programming Black Book, Ch. 64)](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-64.md)
- **Noita**: Simulating every pixel as a physical material (oil, fire, acid, gunpowder, water) turned tiny cellular rules into wild emergent combat, and updating only the parts of each chunk that changed keeps it affordable. [Exploring the Tech and Design of Noita](https://www.gdcvault.com/play/1025695/Exploring-the-Tech-and-Design)
- **Titanfall**: Respawn rebuilt it around the CPU: a four-way box tree with 64-byte nodes, four boxes tested at once without branches, and cheap rejects before the triangle math. Speed more than doubled on console. [Extreme SIMD: Optimized Collision Detection in Titanfall](https://www.youtube.com/watch?v=6BIfqfC1i7U)
