# Sweep and prune

Also called: SAP, broad phase, interval endpoints.

Reject distant boxes before testing their shapes. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/sweep-and-prune/

## Symptoms

- collision checks get slow when everything lines up or stacks
- A hallway produces almost every possible candidate when swept across its width
- Two touching crates disappear from the broad phase on an axis change

## Not when

Use a grid when the objects are similar in size and spread in every direction, and a bounding volume tree when you also need rays. Do not sweep along an axis where every box spans nearly the full range, such as X for a tower.

## Targets and checks

On 300 random scenes, compare the set of pairs with brute force: they must be identical, along every axis. Include equal edges, objects that teleport and boxes inside other boxes. Then line 100 boxes up in a long hallway and log comparisons for both axes: the long axis should need several times fewer. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pick the axis along which the boxes are most spread out. Keep an array of boxes sorted by their minimum on that axis, and on each step repair the order with an insertion sort, which is almost free when things move little. For each box i, walk forward from i + 1 while min[j] <= max[i], and stop at the first box beyond it. Compare the other axes for each candidate, with <= so that touching counts, and emit the pair as (smaller id, larger id). Pass the pairs on to the exact shape test. Count comparisons per step, and choose the axis again when the count grows.

- **Unity:** PhysX has this built in. Project Settings > Physics > Broadphase Type offers Sweep and Prune, Multibox Pruning and Automatic Box Pruning, which suit wide flat worlds better. Write your own only for objects without colliders.
- **Unreal:** Chaos has its own broad phase, so do not add one for physics bodies. For objects without collision, sort plain structs by their minimum X and sweep.
- **Godot:** Physics bodies already have a broad phase. For objects without collision, sort an array of Rect2 or AABB with sort_custom on position.x and sweep.

## Traps

Crossing out one box before writing down another that starts at the same coordinate, which loses pairs that just touch. Decide whether touching counts, and sort equal edges to match. Sorting from scratch on every step, which throws away the main gain: boxes move little, so the last step's order is almost right.

## In VR

Keep hand colliders in the candidate set even during fast swings.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Chapter 32. Broad-Phase Collision Detection with CUDA](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-32-broad-phase-collision-detection-cuda) (NVIDIA). Compare sort and sweep with a parallel spatial subdivision.
- [Bullet btAxisSweep3Internal.h (the copy in Godot 3)](https://github.com/godotengine/godot/blob/3.x/thirdparty/bullet/BulletCollision/BroadphaseCollision/btAxisSweep3Internal.h) (Bullet Physics). Follow endpoint swaps as overlapping proxies enter and leave the pair cache.
- [Rigid Body Collision](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/RigidBodyCollision.html) (NVIDIA PhysX). Compare broad phases and inspect the material rules for friction and bounce.
- [Efficient Large-Scale Sweep and Prune Methods with AABB Insertion and Removal](https://mathweb.ucsd.edu/~sbuss/ResearchWeb/EnhancedSweepPrune/SAP_paper_online.pdf) (Daniel J. Tracy, Samuel R. Buss, Bryan M. Woods, 2009). What to do when objects are created and destroyed in a large world: segmented interval lists add and remove boxes without re-sorting whole axes, compared in tests with other sweep and prune variants and octrees.
