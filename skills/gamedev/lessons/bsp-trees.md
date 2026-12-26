# BSP trees

Also called: BSP, binary space partitioning, BSP tree, Doom renderer, Quake BSP, painter's algorithm, front-to-back order, convex leaves, CSG brushes, geometry brushes, visibility sorting without depth buffer.

Split the level by its own walls once, and every view gets a free draw order. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/bsp-trees/

## Symptoms

- level compile takes minutes and the polygon count doubles after building
- thin cracks or 'hall of mirrors' smearing where walls meet
- moving doors or platforms need special-case code to draw and collide
- the camera sees through walls at certain angles (leaks)
- editing one wall forces a full rebuild of the level

## Use it when

Static, mostly planar indoor levels where you need exact visibility order or cheap point-in-region queries: software renderers, retro or tiny-memory targets, CSG level editors, and as the step before computing a PVS. Not for open worlds, dynamic geometry or dense meshes; use a BVH, octree or grid there.

## Not when

Don't write a BSP for a game on a modern engine. Unity, Unreal and Godot already cull and collide with BVHs and occlusion systems, and moving objects cannot live in a BSP. Consider it only for a software renderer, a retro-style engine, a CSG level tool, or as a step toward a PVS. It doesn't suit open worlds, dense meshes or procedural, destructible geometry. If you only need to know which room a point is in, a grid or a list of convex rooms is simpler.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Splitter score: weight on splits against balance decides how many extra walls you get.
- Classification tolerance: one shared thickness for every test stops cracks and leaks.
- Level geometry: sealed, simple brushes. A gap to the outside leaks whatever the tree does.
- Detail objects: keep small props out of the tree so they do not cut it.
- Moving parts: doors and lifts belong in a separate structure.
- Visibility bake: long compiles usually come from the PVS and lighting steps, not from the tree.

## Shipping bar

What a shipped version does that a first working version leaves out: The level tree is walked front to back, whole subtrees outside the view are rejected by their bounds, and a potentially visible set computed offline for each leaf, stored as compressed bits, limits what is considered, so the worst view costs little more than the best; in Quake that set came to about 20 KB for a good-size level and typically left around 50 percent overdraw.

Signs of the first-try version, to look for in a render or a run:
- Frame time follows the size of the level instead of what is visible
- The same pixels are drawn many times over in dense views
- Rooms behind walls are still submitted

From [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html).

## Targets and checks

Build the tree on a test level and print node count, leaf count, depth and the segment count before and after splitting. A ratio above about 1.5 to 2 means the splitter choice is poor. Assert every leaf is convex, and that point-in-leaf results match a brute-force test for 10,000 random points. From 100 random camera positions, cast 100 rays each: along every ray, the walls it hits must appear in the tree's order from nearest to farthest. Look at the debug view of leaf IDs and traversal order for cracks along split lines. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a 2D BSP tree from a set of wall segments offline: pick a splitter (score = splits*8 + |front-back|), split any segment that straddles it, recurse until each leaf is convex. Store per node the plane and a bounding box per child. At runtime, traverse from the camera: visit the near child first, test the far child's box against the view frustum and a 1D 'covered columns' array, and stop once every screen column is covered. Use the same tree for point-in-leaf queries and segment-vs-world collision. Keep moving objects in a separate BVH or grid. Show a debug view of leaf ids and traversal order.

- **Unity:** No BSP in the renderer or physics. For brush-style blockouts use ProBuilder, then rely on baked occlusion culling and the physics engine's own acceleration structures. A BSP is only worth writing yourself for a custom software renderer or level tool.
- **Unreal:** Geometry (BSP) brushes still exist for blocking out levels with additive and subtractive CSG. Convert them to Static Meshes before shipping; meshes get proper LODs, lightmap UVs, Nanite and better culling.
- **Godot:** CSG nodes (CSGBox3D, CSGCombiner3D and friends) cover brush-style blockouts; bake them to a mesh for final levels. Visibility uses frustum and occlusion culling, not a BSP.

## Traps

Choosing splitters only for balance, which explodes the polygon count through splits. Trying to put moving objects into the tree instead of a separate structure. Building the tree on the fly at load time for big levels and stalling. Using float epsilons inconsistently in classify, so slivers end up on both sides or neither, giving cracks and leaks. Assuming a BSP removes overdraw for free on a GPU, where an early depth pre-pass or occlusion culling is the real fix.

## In VR

A BSP itself is cheap, but its main gift, exact back-to-front order, matters less with a depth buffer. In VR the useful parts are leaf queries (which room is each hand or head in) and the visibility data built from the tree. Keep any runtime traversal stable between the two eyes, or objects can pop in one eye only. This holds on Quest, PC VR and PSVR2.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Graphics Programming Black Book, Ch. 59: The Idea of BSP Trees](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-59.md) (Michael Abrash, 1997). Plain-language explanation of BSP trees and how walking them gives a visibility order, by the Quake renderer's co-author.
- [On visible surface generation by a priori tree structures](https://doi.org/10.1145/965105.807481) (Henry Fuchs, Zvi M. Kedem, Bruce F. Naylor, 1980). The original BSP-tree paper: split space by planes once, offline, so any viewpoint gets a correct back-to-front (or front-to-back) order cheaply.
- [Graphics Programming Black Book, Ch. 60: Compiling BSP Trees](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-60.md) (Michael Abrash, 1997). How a tree is built offline: choosing splitting planes and the trade-off between tree balance and number of splits.
- [DOOM source: r_bsp.c — BSP walk and solidsegs](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/r_bsp.c) (id Software, 1997). R_RenderBSPNode walks the tree front to back, R_CheckBBox skips whole subtrees whose bounding box is hidden, and the solidsegs array records screen columns already covered.
- [Thinking Parallel, Part III: Tree Construction on the GPU](https://developer.nvidia.com/blog/thinking-parallel-part-iii-tree-construction-gpu/) (Tero Karras, 2012). How a BVH can be rebuilt from scratch every frame in parallel on the GPU, which is why dynamic scenes moved to BVHs instead of BSP trees.
- [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html) (Michael Abrash, 1997). How Quake went from BSP order and beam trees to a precomputed visible set, told while the engine was being built.

Shipped games:

- **DOOM (1993)**: DOOM walks a BSP tree built offline, so walls come out in front-to-back order. Each wall column it draws is marked as solid, so walls behind it are skipped with no depth buffer. Floors and ceilings are filled afterward from visplanes, and too many of them crashes the game (128 max). [Doom Engine source code review](https://fabiensanglard.net/doomIphone/doomClassicRenderer.php)
- **Quake**: After many runtime approaches failed to keep frame time steady, Quake precomputed which BSP leaves can see each other (the PVS) and draws only those. [Quake's Visible-Surface Determination (Graphics Programming Black Book, Ch. 64)](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-64.md)
