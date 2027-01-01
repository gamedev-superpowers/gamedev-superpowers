# Raycasting

Also called: raycast, ray casting, line trace, LineTraceByChannel, hitscan, ray query, Physics.Raycast, intersect_ray, line of sight, ground probe, SphereCast, RaycastCommand.

Ask what lies along a line. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/raycasting/

## Symptoms

- hitscan hits the shooter
- impact effects appear at the wrong spot
- raycasts miss thin or fast targets
- my ray hits nothing even though something is there
- bullets go through walls when the gun touches them

## Use it when

Use it for weapons that hit the moment you fire (hitscan), line of sight, picking with the mouse, ground checks and placing objects. Use an overlap test for an area such as an explosion, and a sweep for something with thickness.

## Not when

Don't use one thin ray for something that has width, such as a thrown object, a character ground check or a projectile with a radius; cast a sphere or capsule instead. Don't fire hundreds of physics rays per frame from every agent: stagger them across frames, batch them (RaycastCommand, async traces) or use a cheaper query. On a plain tile or voxel grid skip the physics engine and walk the grid with a DDA loop or just look up the cell.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Filter: the layers and triggers it counts are the first thing to check when a ray hits the wrong thing or nothing
- Origin: where it starts relative to the shooter's own colliders and to nearby walls
- Direction: a target position passed as a direction sends the ray somewhere else
- Timing: an object moved this frame may still be at its old place for the physics engine
- Width: a line slips through gaps, so thick things need a shape cast

## Targets and checks

Build a small test scene with known answers: a wall 10 m away must return distance 10 +/- 0.001 and the wall's normal, and a ray fired from the shooter must never return the shooter (assert hit.collider != self). Also test a miss (the no-hit branch runs), a ray starting inside a collider, and a thin target at 5, 20 and 50 m. Turn on a debug draw that colors rays by hit or miss, and log casts per frame; keep the total under a budget you pick up front (for example 100 casts or 0.5 ms). Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Cast from the origin along a normalized direction with a maximum distance and a filter that lists which layers count. Include solid blockers in that filter, not only the targets. Exclude the object that fires, with all its child colliders. Take the nearest hit and handle the case where there is none. For a third-person gun, cast from the camera to find the aim point, then from the muzzle to that point to find what is in the way. If the muzzle may be inside a wall, test for an overlap there first. For anything wider than a point, cast a sphere or a capsule.

- **Unity:** Physics.Raycast(origin, dir, out hit, maxDist, layerMask, QueryTriggerInteraction.Ignore). It never reports a collider the ray starts inside. After moving an object by script in the same frame, call Physics.SyncTransforms first. Batch many with RaycastCommand in a job.
- **Unreal:** World->LineTraceSingleByChannel with FCollisionQueryParams::AddIgnoredActor(shooter). Use a dedicated trace channel (e.g. Weapon). A trace that starts inside something returns a hit with bStartPenetrating true.
- **Godot:** get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(from, to, mask, [self])), called from _physics_process. An empty dictionary means no hit. Shapes the ray starts inside are skipped unless hit_from_inside is true.

## Traps

Passing a target position where the function expects a direction. Forgetting the layer filter, so the ray stops on an invisible trigger. Expecting a wall you stand inside to block the shot: by default, Unity's 3D physics and Godot report nothing for a shape the ray starts in. Firing from the camera without checking the muzzle, which lets players shoot from behind cover. Using one thin ray under the character's center as the ground check, so they fall while standing on an edge.

## In VR

Controller laser pointers, hand-tracking pinch rays and eye-tracked gaze (PSVR2, Quest Pro, Vision Pro) are all raycasts. Smooth the ray direction, not the hit point, and cast from the runtime's aim (pointer) pose, not the grip pose; OpenXR exposes both.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Ray-casting](https://docs.godotengine.org/en/stable/tutorials/physics/ray-casting.html) (Godot Engine). Check exclusions, layer masks and when physics queries are valid.
- [Fast, Minimum Storage Ray-Triangle Intersection](https://doi.org/10.1080/10867651.1997.10487468) (Tomas Möller, Ben Trumbore, 1997). The ray-triangle test used almost everywhere.
- [Real-Time Collision Detection](https://realtimecollisiondetection.net/) (Christer Ericson, 2004, §5.3 Intersecting Lines, Rays, and (Directed) Segments). Ray vs sphere, box (slab test), triangle, and the numerical-robustness notes that keep them from missing at edges.
- [A Fast Voxel Traversal Algorithm for Ray Tracing](http://www.cse.yorku.ca/~amana/research/grid.pdf) (John Amanatides, Andrew Woo, 1987). DDA grid walking: how to raycast through tile maps and voxel worlds cell by cell.
- [Ray Tracing Complex Scenes](https://doi.org/10.1145/15922.15916) (Timothy L. Kay, James T. Kajiya, 1986). Origin of the slab method for ray vs bounding box.
- [Project Orion: C++ Co-op Action Roguelike in Unreal Engine 5](https://tomlooman.com/unreal-engine-sample-game-action-roguelike/) (Tom Looman, 2026). Shows asynchronous traces: `ARoguePlayerCharacter::FindCrosshairTarget()` uses `AsyncSweepByChannel` so the query runs on a worker thread and the result is read next frame. Notes the trade-off: one frame of extra latency.
- [Game Engine Black Book: Wolfenstein 3D, 2nd ed.](https://fabiensanglard.net/gebbwolf3d/) (Fabien Sanglard, 2018, Software chapter, §Action Phase: 3D Renderer (Drawing Walls, Fisheye Effect Corrected)). One ray per screen column, a grid walk to find the wall, and the distance fix that removes fisheye.
- [DOOM source: p_sight.c — REJECT and line of sight](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/p_sight.c) (id Software, 1997). Checks the precomputed REJECT table to skip impossible sector-to-sector sight tests before tracing through the BSP.
- [Ray Tracing Gems: High-Quality and Real-Time Rendering with DXR and Other APIs](https://link.springer.com/book/10.1007/978-1-4842-4427-2) (Eric Haines, Tomas Akenine-Möller (eds.), 2019, Ch. 2 What is a Ray?; Ch. 6 A Fast and Robust Method for Avoiding Self-Intersection). How to define a ray and offset its origin so hit tests do not report the surface you started on.
- [Ray Tracing Gems II: Next Generation Real-Time Rendering with DXR, Vulkan, and OptiX](https://link.springer.com/book/10.1007/978-1-4842-7185-8) (Adam Marrs, Peter Shirley, Ingo Wald (eds.), 2021, Ch. 2 Ray Axis-Aligned Bounding Box Intersection; Ch. 34 Improving Numerical Precision in Intersection Programs). The slab test written carefully, plus how to keep intersection results stable in floating point.
- [Foundations of Game Engine Development, Volume 1: Mathematics](https://foundationsofgameenginedev.com/) (Eric Lengyel, 2016, §3.3 Lines and Rays; §3.4 Planes). The geometry behind ray-plane and distance tests.
- [Collision](https://box2d.org/documentation/md_collision.html) (Box2D). Compare shape casts, distance queries, manifolds and time of impact.
- [Physics.Raycast](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Physics.Raycast.html) (Unity). The parameters in order, the layer mask, and how triggers are treated.
  - Verified fact: A raycast does not detect a collider that its origin is inside of.

Shipped games:

- **DOOM (1993)**: Collision and sight tests use precomputed data: a 128-unit blockmap grid limits which lines are tested, and the REJECT table answers 'can sector A ever see sector B' before any trace runs. Cheap tests first, expensive traces only when needed. [DOOM source: p_sight.c — REJECT and line of sight](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/p_sight.c)
- **Wolfenstein 3D (1992)**: Wolf3D casts one ray per screen column across a flat tile grid, so walls are always the same height and at right angles. DOOM swapped this for BSP rendering to get varying heights, angled walls and lighting. [Game Engine Black Book: Wolfenstein 3D (2nd ed.)](https://fabiensanglard.net/gebbwolf3d/)
