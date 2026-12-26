# Physics hands

Also called: physical hands, hand physics, hands clip through walls, hand collision, ConfigurableJoint hands, Boneworks, physics-based hand interaction, VR grabbing, grab interaction, Physics Handle, hand presence.

Hands that stop at the wall. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/physics-hands/

## Symptoms

- hands go through walls and tables
- held weapons pass through shields and enemies
- pushing a door with the hand does nothing
- hand jitters or explodes when pressed into geometry

## Use it when

Whenever hands touch the world: pushing doors, leaning on tables, swinging weapons that should stop on a shield. Not needed for UI pointers or games whose hands only grab and release.

## Not when

Do not use physics hands for UI pointers or games where hands only grab and release; kinematic hands are enough and cannot launch props. Do not drive the hand with transform.position, and do not fix jitter or tunnelling by raising the force: use velocity tracking in the fixed step with a cap and continuous collision detection. Budget for it on mobile VR with many rigid bodies. If nothing in the world can be pushed or blocked, skip it.

## Targets and checks

Push the hand into a wall and assert penetration stays under 1 cm and the ghost hand shows when the gap exceeds 3 cm. Swing toward a thin wall at 10 m/s, 1,000 times, and assert zero tunnelling. Hit a 1 kg prop and assert the speed it gets is under your cap. Move the controller 40 cm away in free space and assert the hand snaps back within one frame; put it 40 cm behind a wall and assert the hand stays on the near side. Log the hand-to-controller gap each physics step; the median in free motion should be under 1 cm. Check the held object does not collide with the holding hand. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Drive each hand as a rigid body toward the controller pose with velocity tracking in FixedUpdate (linear velocity = delta / dt, capped; angular velocity from the rotation delta in radians, taken the short way round, also capped), enable continuous collision detection, keep the rendered hand on the physics body, show a ghost at the tracked pose when the gap exceeds ~3 cm, and when the gap exceeds ~30 cm, drop what the hand holds and teleport the body to the controller only if a hand-sized sweep from the head to the controller hits nothing; otherwise leave it on the near side of the wall.

- **Unity:** Rigidbody per hand driven in FixedUpdate (linearVelocity and angularVelocity) or a ConfigurableJoint to a kinematic target; Quaternion.ToAngleAxis returns 0 to 360 degrees, so subtract 360 above 180 and convert to radians; keep Default Max Angular Speed at 50 rad/s, because 7 turns the hand only 4.5 degrees per step at 90 Hz; CollisionDetectionMode.ContinuousDynamic; ignore collisions between a hand and what it holds.
- **Unreal:** Physics Handle or a physics-constraint to the motion controller; set physics linear/angular velocity each substep; enable CCD on the hand bodies.
- **Godot:** RigidBody3D per hand with linear_velocity set in _physics_process, or Godot XR Tools' physics hand; enable continuous_cd.

## Traps

Moving the hand with transform.position (it tunnels and pushes nothing). Driving the body in Update instead of the fixed step. Using huge forces with no cap, so the hand launches props across the room. Letting the held object collide with the hand holding it. Forgetting the player's body: a hand pressed into a wall can push the whole rig.

## In VR

Applies equally to Quest, PSVR2 and PC VR. Tracking runs faster than physics on most headsets, so interpolate the rendered hand and keep the physics step at 72–120 Hz to match the display.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Efficient Physics-Based Implementation for Realistic Hand-Object Interaction in Virtual Reality](https://doi.org/10.1109/VR.2018.8448284) (Markus Höll, Markus Oberweger, Clemens Arth, Vincent Lepetit, 2018). Driving virtual hands with physics so they collide and grasp believably while following tracking.
- [XR Grab Interactable: movement type Velocity Tracking](https://docs.unity3d.com/Packages/com.unity.xr.interaction.toolkit@3.0/manual/xr-grab-interactable.html) (Unity, 2024). The velocity-tracking approach for held objects, so they collide with the world instead of clipping.
- [Rigidbody.collisionDetectionMode](https://docs.unity3d.com/ScriptReference/Rigidbody-collisionDetectionMode.html) (Unity, 2024). The four collision modes of a Rigidbody, and which one keeps a fast hand from passing through thin things.

Shipped games:

- **Half-Life: Alyx**: The gravity gloves add a lock-on step between selecting and pulling, each stage with its own sound, so the player and the game always agree on which object is coming. [VR Design Unpacked: The Incredible Details of 'Half-Life: Alyx'](https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/)
- **Job Simulator**: Job Simulator hides the hand while it holds something, so the object stands in for it, and builds objects to do what playtesters expect of them. [The Job Simulator Postmortem](https://www.youtube.com/watch?v=G5a5VIdjiJA)
