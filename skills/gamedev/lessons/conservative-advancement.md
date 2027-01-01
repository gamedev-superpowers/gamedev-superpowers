# Conservative advancement

Also called: CCD, time of impact, closing speed.

Approach first contact without stepping past it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/conservative-advancement/

## Symptoms

- a spinning blade passes through a post without a hit
- A fast puck passes through a post between two samples
- my time of impact search says clear and the object still goes through

## Not when

Prefer a closed-form sweep for simple known shapes.

## Targets and checks

Compare with the exact answer: a disk that moves 10 m in one step past a post, with 1 m between centers at contact and a side offset of 0.8 m, must hit at 0.44 of the step. Offset 1.2 m must be clear. Offset 1.0 m may come back unresolved but never clear. Then spin a rod past a post 1,000 times, check each case against 400 small steps, and assert that no hit is reported as clear. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set t = 0. Repeat at most 24 times: place both shapes at time t, find the gap d and the unit direction n from A to B. If d is at most the tolerance (2 mm for objects around a meter), return a hit at t. The closing speed bound is dot(vA - vB, n) + |spinA| * radiusA + |spinB| * radiusB, where each radius reaches the farthest point from the center. If the bound is 0 or less, or if it cannot close the gap in the time left, return clear. Otherwise add (d - half the tolerance) / bound to t. If the loop runs out, return unresolved with the last safe t, and let the caller stop the body there. Check for an overlap at t = 0 before the loop, and treat it as its own case.

- **Unity:** There is no public call for this. For motion without spin, use Rigidbody.SweepTest or Physics.SphereCast. For spinning bodies, Continuous Speculative considers the rotation. Write this search only for shapes you simulate yourself.
- **Unreal:** A sweep such as SweepSingleByChannel returns Time, the fraction of the path, in FHitResult. It keeps the rotation fixed. For a spinning blade, sweep between the old and new position of several points along it.
- **Godot:** cast_motion on PhysicsDirectSpaceState2D or 3D returns the safe and unsafe fraction of a straight motion. It ignores rotation and shapes that already overlap. Split a fast spin into several short casts.

## Traps

Waiting for a gap of exactly zero. The jumps get shorter and shorter, and the loop never ends. Accept a small gap as contact, limit the number of jumps, and report a search that ran out as unresolved, not as a miss.

## In VR

Include rotational tip speed for a tracked bat.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Continuous Collision](https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf) (Erin Catto (Box2D), 2013). The practical view from the Box2D author: time of impact (TOI), conservative advancement, sub-stepping, and the trade-offs each made in shipped games (Diablo 3).
  - Verified fact: Discrete overlap checks tunnel whenever displacement per step v * dt exceeds object thickness + barrier thickness; raising solver iterations does not fix missing contacts.
  - Verified fact: Swept AABB / raycast or time-of-impact (TOI) conservative advancement tests the full segment [p_prev, p_next] and resolves at earliest t in [0, 1].
- [Box2D distance.c](https://raw.githubusercontent.com/erincatto/box2d/main/src/distance.c) (Box2D). Trace support vertices, simplex caching and time-of-impact iterations.
- [Advanced Collision Detection](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/AdvancedCollisionDetection.html) (NVIDIA PhysX). Review CCD passes, thresholds and remaining-time behavior.
- [Computing Distance](https://box2d.org/files/ErinCatto_GJK_GDC2010.pdf) (Erin Catto, 2010). Follow the closest point on each simplex in a GJK distance query.
