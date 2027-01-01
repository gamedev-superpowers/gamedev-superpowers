# Tunneling

Also called: bullet through paper, CCD, continuous collision detection, ContinuousDynamic, speculative CCD, projectiles pass through walls, fast objects through walls, swept collision, sweep test, thin wall, continuous_cd, falling through the floor.

A fast object skips through a thin wall. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tunneling/

## Symptoms

- bullets or fast objects pass through walls
- thin colliders are ignored at high speed
- it only happens at low frame rates

## Use it when

Compare the distance per step with the thinnest thing the object can hit. If the distance is larger, you need a sweep. Bullets, thrown weapons, racing cars and falling characters often do. Use a ray for something tiny and a sphere or capsule for something with width.

## Not when

Don't turn on continuous detection for every body, and don't thicken walls and hope. First compute speed x step time for the fastest object (for example speed * Time.fixedDeltaTime) and compare it with the thinnest collider it can meet; if the step is under about half that thickness, normal detection is fine and CCD only costs time. Instant-hit weapons should use a raycast, not a fast rigidbody, and a game that moves things one tile or pixel at a time has nothing to tunnel through.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Speed times step against thickness: the numbers that tell you whether this is tunneling at all
- Sweep or continuous mode on the fast object: the real fix
- Physics rate: a shorter step helps everything a little and costs everything
- Collider thickness: buys time until someone raises the speed
- How the object is moved: writing the position directly skips every sweep
- Layer matrix: an object that never collides, even when slow, has a wrong layer

## Shipping bar

What a shipped version does that a first working version leaves out: Diablo 3's physics uses a time-of-impact solver with sub-stepping, and because that is expensive it runs only between dynamic and static objects, where thrown ragdolls and debris would otherwise fall out of the world or stick in walls.

Signs of the first-try version, to look for in a render or a run:
- Thicker geometry catches the object at one speed and misses it again at a higher one
- Speculative contacts stop an object against an invisible wall (a ghost collision)
- A body stopped at the time of impact loses the rest of its step, which shows as a hitch

From [Continuous Collision](https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf).

## Targets and checks

Write a test that fires a body at the thinnest wall in the scene at 2x and 10x the game's top speed, at fixed steps of 1/30, 1/60 and 1/144 s, 100 runs each, and assert that zero runs end on the far side. Log speed * dt next to the wall thickness for the fastest objects; the ratio should stay under 0.5 for bodies without CCD. Compare physics time in the profiler with CCD on and off for N fast bodies (try 50 and 500) to confirm you only enabled it where it was needed. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Sweep fast objects instead of testing positions: cast a ray or shape from the previous position to the next one and stop at the first hit. Use the object's own shape or a sphere of its radius, since a center ray misses corners. Where a sweep is not possible, sub-step until each move is shorter than half the size of the object. Enable continuous collision detection only on fast rigidbodies. Give any time-of-impact search an iteration limit, and when it runs out stop at the last safe time instead of reporting a miss.

- **Unity:** Rigidbody.collisionDetectionMode = ContinuousDynamic (sweep) or ContinuousSpeculative, which also covers spin and kinematic bodies but can stop at an edge it would have missed. Move the body with forces or MovePosition, because setting its Transform skips the sweep. For projectiles, Physics.Raycast/SphereCast from last to current position instead of a rigidbody.
- **Unreal:** BodyInstance > Use CCD (bUseCCD). For kinematic movement use SetActorLocation(..., bSweep=true) or a SweepSingleByChannel.
- **Godot:** RigidBody3D.continuous_cd = true (RigidBody2D has Cast Ray and Cast Shape). For bullets, move by hand in _physics_process and query first: PhysicsDirectSpaceState3D.cast_motion for a shape, intersect_ray for a point. A RayCast3D or ShapeCast3D node needs force_raycast_update or force_shapecast_update after you change its target in the same step.
- **Web:** Rapier sweeps fast dynamic bodies against fixed colliders by itself. Against moving bodies it does not, until you call setCcdEnabled(true) on the RigidBodyDesc or enableCcd(true) on the body, so keep that for bullets and the like. Two bodies that both have it can still miss each other. For a shot without travel time, cast a ray. Docs: [Rapier CCD](https://rapier.rs/docs/user_guides/javascript/rigid_body_ccd).

## Traps

Turning on continuous detection for every object, when only a few are fast and it costs more. Making the walls thicker and hoping, which breaks again when someone raises the bullet speed. Sweeping with a ray for a wide object, so its edge clips through a corner. Moving an object by setting its position directly, which skips the physics engine's own sweep.

## In VR

Hand-held weapons reach 10+ m/s in a swing and move between frames by more than their own thickness. Enable CCD on held items and tracked hand colliders, and sweep blade edges between frames for slicing and stabbing.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Continuous Collision](https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf) (Erin Catto (Box2D), 2013). The practical view from the Box2D author: time of impact (TOI), conservative advancement, sub-stepping, and the trade-offs each made in shipped games (Diablo 3).
  - Verified fact: Discrete overlap checks tunnel whenever displacement per step v * dt exceeds object thickness + barrier thickness; raising solver iterations does not fix missing contacts.
  - Verified fact: Swept AABB / raycast or time-of-impact (TOI) conservative advancement tests the full segment [p_prev, p_next] and resolves at earliest t in [0, 1].
- [Real-Time Collision Detection](https://realtimecollisiondetection.net/) (Christer Ericson, 2004, §5.5 Dynamic Intersection Tests (swept spheres, moving AABBs, interval halving)). The exact tests behind a sweep: what to compute when the object moves between frames.
- [Continuous collision detection (CCD)](https://docs.unity3d.com/Manual/ContinuousCollisionDetection.html) (Unity Manual, 2024). Explains the difference between sweep-based and speculative CCD in PhysX and which body types each covers.
- [Box2D distance.c](https://raw.githubusercontent.com/erincatto/box2d/main/src/distance.c) (Box2D). Trace support vertices, simplex caching and time-of-impact iterations.
- [Advanced Collision Detection](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/AdvancedCollisionDetection.html) (NVIDIA PhysX). Review CCD passes, thresholds and remaining-time behavior.

Shipped games:

- **Celeste / TowerFall**: Splitting the world into Solids and Actors that move pixel by pixel keeps platformer collision tight and stops objects passing through walls. [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics)
- **Titanfall**: Respawn rebuilt it around the CPU: a four-way box tree with 64-byte nodes, four boxes tested at once without branches, and cheap rejects before the triangle math. Speed more than doubled on console. [Extreme SIMD: Optimized Collision Detection in Titanfall](https://www.youtube.com/watch?v=6BIfqfC1i7U)
