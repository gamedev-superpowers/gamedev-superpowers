# Joints and limits

Also called: hinge, revolute joint, joint anchor.

Tie two objects together and choose what can still move. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/physics-joints/

## Symptoms

- A door jumps when physics starts despite zero gravity
- A hanging sign swings through its angular stop
- my hinge turns around the wrong axis
- jointed objects shake or fly apart when the scene starts

## Not when

Use a spring for a connection that should stretch. For a door that only opens and closes, animate a kinematic body: a joint earns its cost when something has to push it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Anchors and axis: a joint that jumps on the first frame was built stretched or turned
- Collision between the joined bodies: it shakes a joint that is set up correctly
- Mass ratio: a heavy body on a light link stretches any chain
- Substeps: four short steps hold a pivot far better than one long one
- Limits and motor torque: a motor with no cap can push through a stop

## Targets and checks

With gravity off, start the scene and check that nothing moves in the first second. Release a 1 m rod from horizontal at 60 Hz for 5 s and log the gap between the two anchor points: under 2 mm with 4 substeps (a run gave 0.6 mm, against 9 mm with one step per frame). Throw the rod at a 30 degree stop: the angle must not pass it by more than 1 degree, and no outward speed may remain after it. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose the pivot in world space and store it twice, once in each body's local frame. Store the starting angle between the bodies too, so the joint reads 0 at rest. In each substep of length h, solve for the impulse that makes both anchor points move together, and add a correction of 0.2 * gap / h for any drift. For a limit, measure the room left, C = limit - angle. While there is room, allow an outward speed of at most C / h. Past the limit, push back at 0.2 * |C| / h. Accumulate the limit impulse and let it push only inward. Start at 60 Hz with 4 substeps. In an engine, use its hinge, set the anchor, the axis and the limits, and turn off collision between the two joined bodies.

- **Unity:** HingeJoint: set Anchor and Axis in local space, leave Auto Configure Connected Anchor on, tick Use Limits and set Min, Max and Contact Distance. Leave Enable Collision off for overlapping bodies. Use ConfigurableJoint when more than one axis moves.
- **Unreal:** Physics Constraint Component between two components, placed at the pivot. For a hinge, lock two of the angular motions and set the third to Free or Limited with its angle. Turn on Disable Collision. If a chain still stretches, turn on Enable Linear Projection.
- **Godot:** 3D: HingeJoint3D with node_a and node_b, angular_limit/enable, angular_limit/lower and angular_limit/upper in radians. With Jolt, its bias, softness and relaxation do nothing. 2D: PinJoint2D at the pivot, with angular_limit_enabled, angular_limit_lower and angular_limit_upper.

## Traps

Copying the same local coordinates into two different bodies can start the joint already stretched. Convert the same world anchor into each local frame. Stopping the hinge only after it has passed the limit lets it overshoot and then snap back. Leaving collision on between the two joined bodies makes them fight where they overlap.

## In VR

Use limited drive torque for grabbed mechanisms.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Joints](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/Joints.html) (NVIDIA PhysX). Compare joint frames, allowed degrees of freedom, drives and limits.
- [Box2D revolute_joint.c](https://github.com/erincatto/box2d/blob/main/src/revolute_joint.c) (Box2D). Inspect anchor, motor and angular limit impulses separately.
- [Understanding Constraints](https://box2d.org/files/ErinCatto_UnderstandingConstraints_GDC2014.pdf) (Erin Catto (Blizzard), 2014). Derives constraints from first principles, runs the solver on small examples, and measures convergence against mass ratio: the source of the rule that heavy-on-light needs far more iterations.

Shipped games:

- **The Legend of Zelda: Tears of the Kingdom**: Drive every object with the same physics, give players parts with real joints, and let sound follow the motion. [Tunes of the Kingdom: Evolving Physics and Sounds for 'The Legend of Zelda: Tears of the Kingdom'](https://www.youtube.com/watch?v=N-dPDsLTrTE)
- **Control**: Tag every asset with what it is made of, let material rules in Houdini pre-break it into levels of chunks, and fill the smaller scales with particles and decals. [Destructible Environments in Control: Lessons in Procedural Destruction](https://www.youtube.com/watch?v=kODJsQGXanU)
