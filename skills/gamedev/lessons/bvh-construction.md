# Building a BVH with surface area costs

Also called: SAH, binned BVH, bounding volume hierarchy, BVH refit.

Trade build time for fewer ray tests. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/bvh-construction/

## Symptoms

- rays visit both children too often
- BVH misses long thin triangles

## Not when

Prefer a fast rebuild if the object disappears before enough rays amortize the search.

## Targets and checks

Replay the same rays through both trees and brute force. Compare nearest hits, build time and total node and primitive tests. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Bin centroids per axis, accumulate counts and full primitive bounds from both ends, then minimize Ctrav + Cisect × (AL NL + AR NR) / Aparent. Compare against the leaf cost and reject empty partitions. Skip axes with zero centroid extent. For zero parent area or no valid split, make a leaf or split by index if the leaf cap requires it.

- **Unity:** Benchmark a CPU or compute BVH separately from the opaque hardware builder.
- **Unreal:** Separate mesh build and trace timings in ray tracing diagnostics.
- **Godot:** Prototype a flat node array with AABB bounds in a compute buffer.

## Traps

Centroids choose bins, but surface areas must bound whole primitives. Coincident centroids need a leaf or a forced fallback for a hard leaf cap. For deforming geometry, compare refit cost plus tracing time with periodic rebuilds.

## In VR

Reuse geometry acceleration across both eye views.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [On fast Construction of SAH-based Bounding Volume Hierarchies](https://publications.sci.utah.edu/publications/wald07/fastbuild.pdf) (Ingo Wald, 2007). Compare binning with testing every possible split plane.
- [Bounding Volume Hierarchies](https://pbr-book.org/4ed/Primitives_and_Intersection_Acceleration/Bounding_Volume_Hierarchies) (Pharr, Jakob and Humphreys). Follow the scan over buckets and the decision to emit a leaf.
- [Maximizing Parallelism in the Construction of BVHs, Octrees, and k-d Trees](https://doi.org/10.2312/EGGH/HPG12/033-037) (Tero Karras, 2012). Fast parallel BVH builds on the GPU, the kind of build behind per-frame acceleration structure updates.

Shipped games:

- **Battlefield V**: Spend rays where reflections matter, sort them by position and direction, and try a screen-space trace first, which removes about 40% of them. Culling objects that look small cut most of the bottom-level rebuilds. Staggered refits, a fast-build flag and skipping unchanged meshes then brought the build to 1.15 ms. [It Just Works: Ray-Traced Reflections in Battlefield V](https://www.youtube.com/watch?v=ncUNLDQZMzQ)
- **Titanfall**: Respawn rebuilt it around the CPU: a four-way box tree with 64-byte nodes, four boxes tested at once without branches, and cheap rejects before the triangle math. Speed more than doubled on console. [Extreme SIMD: Optimized Collision Detection in Titanfall](https://www.youtube.com/watch?v=6BIfqfC1i7U)
