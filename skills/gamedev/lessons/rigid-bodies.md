# Rigid bodies and impulses

Also called: center of mass, moment of inertia, angular impulse.

Push a crate in the middle, then at the corner. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rigid-bodies/

## Symptoms

- an object I hit slides away but never tips or spins
- A hard kick at the corner moves a crate without spinning it
- heavy and light objects fly off at the same speed
- a physics push gets stronger at a higher frame rate

## Not when

For a door, a lift or a prop on a set path, move a kinematic body instead of a simulated one. For a hit that only has to look right, a short animation is cheaper.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Where the push lands: through the center of mass it never spins the body, off the center it does
- Mass: the same impulse gives half the speed at twice the mass, unless the call ignores mass
- Center of mass and inertia: a center set low, or a collider much larger than the model, makes a body hard to tip
- Friction with the ground: it catches the lower edge, and this is what tips a tall crate
- Angular damping and locked rotation axes: either one can hide the spin
- How often the push runs: an impulse on every frame grows with the frame rate

## Targets and checks

Turn gravity, friction and damping off. Hit a 2 kg box, 2 m wide and 1.2 m high, sideways with 4 N·s half a meter above its center: it must leave at 2 m/s and 2.2 rad/s. Double the mass and check for half of both. A push through the center must give no spin, and mirrored offsets must give opposite spins. Run the same hit at 30 and 120 frames per second: the speeds must match. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

On the hit, once, compute r = contact point minus the world center of mass. Add J / mass to the velocity and cross(r, J) / inertia to the angular velocity. In 3D, multiply cross(r, J) by the world inverse inertia, R * inverse(localInertia) * transpose(R). A solid box has inertia mass * (a*a + b*b) / 12 about an axis, where a and b are the two sides across that axis. In an engine, call its impulse-at-a-point function on the physics tick instead of writing this, and let the collider set the center of mass and the inertia. Choose the impulse from the speed you want: J = mass * speed, so 4 N·s moves a 2 kg crate at 2 m/s. For a push that lasts, apply a force on every physics step. Add a debug view with the center of mass and the impulse line.

- **Unity:** Rigidbody.AddForceAtPosition(impulse, worldPoint, ForceMode.Impulse), once per hit. The point is in world space. When nothing spins, check Constraints > Freeze Rotation and Rigidbody.worldCenterOfMass. ForceMode.VelocityChange ignores mass.
- **Unreal:** Add Impulse at Location on a component with Simulate Physics on. The location is in world space. Lengths are in centimeters, so 4 N·s is an impulse of 400. Add Impulse has a Vel Change option that ignores mass.
- **Godot:** apply_impulse(impulse, offset) on RigidBody3D or RigidBody2D, once per hit. The offset is measured from the body's origin along the global axes, so pass contact_point - global_position. For a push that lasts, call apply_force from _physics_process.

## Traps

A one-time kick applied on every update becomes a continuous push that changes with the frame rate. Writing the velocity directly erases the speed the body already had and ignores its mass. Godot wants the hit point as an offset from the body, so passing a world position spins the crate wildly. A rigid body also cannot show dents without an extra deformation system.

## In VR

Cap thrown-object impulses from noisy tracking samples.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Physics in 3D](https://gafferongames.com/post/physics_in_3d/) (Glenn Fiedler (Gaffer On Games), 2004). Goes from a moving point to a spinning cube in small steps: torque, angular momentum, inertia and orientation, each with a few lines of code.
- [Rigid Body Dynamics](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/RigidBodyDynamics.html) (NVIDIA PhysX). Inspect inertia, forces at positions and wake conditions.
- [Box2D documentation: Simulation](https://box2d.org/documentation/md_simulation.html) (Erin Catto, 2024). States the engine's contract: a fixed time step (1/60 s is usual, with 4 sub-steps), why damping depends on the step at large values, and what sub-stepping buys.
- [Architecture of Jolt Physics](https://jrouwe.github.io/JoltPhysics/) (Jolt Physics). Find the solver jobs, island building and sleeping rules.
- [Fast and Simple Physics using Sequential Impulses](https://box2d.org/files/ErinCatto_SequentialImpulses_GDC2006.pdf) (Erin Catto (Crystal Dynamics), 2006). A rigid body solver small enough to write yourself, and the five habits that keep it from jittering: accept a little overlap, remember the past, apply impulses early and often, chase the true impulse and update position last.

Shipped games:

- **Horizon Forbidden West**: Jolt splits physics work into jobs. Independent groups can make progress in parallel, while one large connected group needs a different scheduling strategy. [Architecting Jolt Physics for 'Horizon Forbidden West'](https://gdcvault.com/play/1027891/Canadian-Gaming-Technology-Conferences)
- **The Legend of Zelda: Tears of the Kingdom**: Drive every object with the same physics, give players parts with real joints, and let sound follow the motion. [Tunes of the Kingdom: Evolving Physics and Sounds for 'The Legend of Zelda: Tears of the Kingdom'](https://www.youtube.com/watch?v=N-dPDsLTrTE)
