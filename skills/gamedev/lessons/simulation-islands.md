# Sleeping and simulation islands

Also called: sleep threshold, wake propagation, island graph.

Wake one connected group without disturbing the room. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/simulation-islands/

## Symptoms

- Every pile wakes when one crate lands anywhere on a static floor
- A pendulum freezes at the top of its arc
- crates stay floating after I remove the floor under them
- physics costs the same when nothing is moving

## Not when

Do not write your own sleeping in an engine that has it, and Unity, Unreal and Godot all do. Do not let a body sleep if a script drives it and nothing will wake it: turn sleeping off for that one.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What keeps a pile awake: a script that writes its position or velocity, a moving platform under it, or jitter in the stack
- Threshold and quiet time: a higher speed limit saves more but stops slow motion early
- Wake radius: an explosion or a removed floor must wake what it affects
- Static colliders: merging the floor into a moving body joins every pile on it

## Targets and checks

Settle two piles on one floor, kick one and assert the other stays asleep. Join them with a moving link and repeat: now both must wake. Remove a support and check that the pile starts to fall on the next step. Hang a pendulum and check that it never sleeps at the top of a swing. Settle 200 crates and compare the physics time before and after they sleep. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

On each step, group the awake dynamic bodies with union-find over the contacts and joints that connect two of them. Static bodies never join groups. Give each body a quiet timer: add the step while its speed is under a threshold, reset it to 0 when it is not. Start with 0.03 m/s and 0.5 s, the defaults of Jolt in Godot. When the smallest timer in a group passes the limit, put the whole group to sleep: zero its velocities and leave it out of the solver, but keep its contacts. Wake the whole group when an awake body touches it, when a force, an impulse or a teleport reaches one of its bodies, when a joint is added or removed, when a support disappears, or when gravity changes. In an engine, tune its thresholds and look for what keeps waking the pile instead of writing this.

- **Unity:** Rigidbody.IsSleeping, WakeUp and Sleep. The limit is an energy divided by mass: Project Settings > Physics > Sleep Threshold, or Rigidbody.sleepThreshold for one body. Call WakeUp after you remove a support by script. Moving a Rigidbody through its Transform or setting its velocity on every frame keeps it awake.
- **Unreal:** Is Any Rigid Body Awake, Wake All Rigid Bodies and Put All Rigid Bodies to Sleep on the component. On Component Wake and On Component Sleep fire when Generate Wake Events is on. Sleep Family on the body sets how early it sleeps.
- **Godot:** can_sleep, sleeping and the signal sleeping_state_changed on RigidBody2D and RigidBody3D. The signal does not fire when a script sets sleeping. Jolt reads physics/jolt_physics_3d/simulation/sleep_velocity_threshold (0.03) and sleep_time_threshold (0.5). GodotPhysics3D reads physics/3d/sleep_threshold_linear (0.1) and time_before_sleep (0.5).

## Traps

A zero speed at the top of a swing lasts an instant. Sleeping on that single sample leaves a pendulum suspended in midair. Removing the floor under a sleeping crate without waking it leaves the crate floating.

## In VR

Wake props when a tracked hand starts manipulating them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Simulation Islands](https://box2d.org/posts/2023/10/simulation-islands/) (Erin Catto). See why static ground must not join independent piles and how islands split.
- [Architecting Jolt Physics for 'Horizon Forbidden West'](https://gdcvault.com/play/1027891/Canadian-Gaming-Technology-Conferences) (Jorrit Rouwe, 2022). Examine the job structure of a shipped multithreaded physics engine.
- [Architecture of Jolt Physics](https://jrouwe.github.io/JoltPhysics/) (Jolt Physics). Find the solver jobs, island building and sleeping rules.
- [Rigid Body Dynamics](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/RigidBodyDynamics.html) (NVIDIA PhysX). Inspect inertia, forces at positions and wake conditions.
- [About Havok Physics for Unity](https://docs.unity3d.com/Packages/com.havok.physics@1.3/manual/index.html) (Unity). Compare the Havok backend with Unity Physics before assuming the same behavior.

Shipped games:

- **Horizon Forbidden West**: Jolt splits physics work into jobs. Independent groups can make progress in parallel, while one large connected group needs a different scheduling strategy. [Architecting Jolt Physics for 'Horizon Forbidden West'](https://gdcvault.com/play/1027891/Canadian-Gaming-Technology-Conferences)
- **Control**: Tag every asset with what it is made of, let material rules in Houdini pre-break it into levels of chunks, and fill the smaller scales with particles and decals. [Destructible Environments in Control: Lessons in Procedural Destruction](https://www.youtube.com/watch?v=kODJsQGXanU)
