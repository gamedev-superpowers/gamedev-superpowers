# Numerical integration

Also called: Euler integration, semi-implicit Euler, symplectic Euler, Verlet, velocity Verlet, RK4, Runge-Kutta, explicit Euler, physics instability, energy gain, springs explode, custom_integrator.

Watch update order change the energy of a spring. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/integrators/

## Symptoms

- a spring or pendulum swings higher every cycle
- objects gain energy and fly apart
- an orbit spirals outward
- the simulation explodes when i make a spring stiffer
- motion changes when i change the physics rate

## Use it when

Look at the integrator when something gains energy: a spring that swings higher each cycle, an orbit that spirals out, a pendulum that never settles, or a stiff joint that explodes when the step gets longer. Write your own step for rope, cloth, hair and orbit toys (semi-implicit Euler or Verlet), for projectiles with a closed form, and for deterministic simulations where you must control every operation. Do not replace the integrator inside a physics engine to fix jitter or tunneling. Those come from contacts and from the step size, and RK4 will not cure them.

## Not when

Do not write your own integrator, or try to swap the engine's, for ordinary rigid bodies. Unity, Unreal, Godot, Box2D and Jolt already use a semi-implicit scheme, all but Unreal at a fixed step by default, and the bugs players see (tunneling, jitter, stacking) come from contacts and the step, not from the integrator. Write your own for ropes, cloth, hair and other Verlet effects, for deterministic or rollback simulation where you must control every operation, and for projectiles that have an exact formula. If a stiff spring explodes, lower the stiffness or the step before changing the method, and never use explicit Euler for springs.

## Targets and checks

Simulate an undamped spring (period 1 s, x0 = 1) for 10 s at 60 Hz and log E = 0.5*v^2 + 0.5*k*x^2. Semi-implicit Euler should end within 1% of the starting energy and never wobble more than about 6%; velocity Verlet and RK4 should stay within 0.3%; explicit Euler ends near 700 times the start, which is the failing case to keep as a regression test. Then rerun at 120, 60, 30 and 15 Hz and plot the final drift against the step, and compare the position after 10 s at two physics rates against the exact cosine. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build an integrator test bench: a unit mass on a spring (x'' = -w^2 x, w = 2*pi rad/s, x0 = 1, v0 = 0) stepped at dt = 1/60 for 10 s. Put four step functions behind one interface: explicit Euler, semi-implicit Euler (v += a*dt; x += v*dt), velocity Verlet and RK4. Log the energy 0.5*v^2 + 0.5*w^2*x^2 after every step and print the final drift and the worst drift per method. Make the rate a parameter and rerun at 120, 60, 30 and 15 Hz. Then use semi-implicit Euler in the game's own step, driven by a fixed-timestep loop, and keep the energy check as a unit test. Add a debug overlay that plots energy over time.

- **Unity:** PhysX steps at Time.fixedDeltaTime (Project Settings > Time > Fixed Timestep, default 0.02 s = 50 Hz), and you cannot swap its integrator. To run your own, make the body kinematic and move it with Rigidbody.MovePosition from FixedUpdate, or set Physics.simulationMode to Script and call Physics.Simulate(dt) yourself. Set Rigidbody.interpolation = Interpolate on anything the camera follows.
- **Unreal:** Chaos steps with the game tick by default, so the step changes with the frame rate. In Project Settings > Engine > Physics > Framerate, Substepping splits long frames (Max Substep Delta Time, Max Substeps), and Tick Physics Async runs at a true fixed rate (Async Fixed Time Step Size). Epic still marks both as experimental. The integrator is not replaceable. For your own integration, turn on Tick Physics Async, call SetAsyncPhysicsTickEnabled(true) on the component and do the work in AsyncPhysicsTickComponent. Do not use FBodyInstance::AddCustomPhysics for it: in Unreal 5 its callback runs once per call, not once per substep.
- **Godot:** Physics runs in _physics_process at physics/common/physics_ticks_per_second (default 60). A RigidBody2D or RigidBody3D with custom_integrator = true skips the built-in integration, and _integrate_forces(state) lets you write velocity and transform yourself. Jolt is the default 3D engine for projects created in Godot 4.6 or later. GodotPhysics3D and Jolt both step at the project rate.

## Traps

Updating the position before the velocity, which is explicit Euler and quietly adds energy. Using a variable delta time, so the same input gives different motion on different machines and a fixed spring can pass its stability limit on a slow frame. Reaching for RK4 because it is more accurate, then finding that it loses energy at long steps and costs four force evaluations per body. Judging the energy by one instant, when semi-implicit Euler's energy wobbles within every swing and has to be compared over whole swings. Adding damping to hide an explosion instead of lowering the stiffness or the step. Mixing a Verlet particle's position-only state with code that writes velocities, so the two disagree.

## Variants

The methods below, oldest first. All of them read the same forces; they differ in what they do with them.

- **Explicit (forward) Euler** (1768): Move with the old velocity, then update the velocity. Cost: 1 force evaluation per step. Good: Simplest possible code.. Watch out: Adds energy every step; unstable for springs at any step size..
- **Verlet / velocity Verlet** (1967): Derive velocity from the last two positions, or average the old and new acceleration. Cost: 1 force evaluation per step. Good: Second order, symplectic, and constraints become position projections.. Watch out: Velocity is implied, so velocity-based friction and damping need care..
- **Semi-implicit (symplectic) Euler** (1950s): Update velocity first, then move with the new velocity. Cost: 1 force evaluation per step. Good: Energy wobbles but does not grow; the default of game engines.. Watch out: First order, so orbits and swings drift out of phase..
- **Runge-Kutta 4 (RK4)** (1901): Sample the forces four times across the step and blend them. Cost: 4 force evaluations per step. Good: Very accurate at small steps on smooth motion.. Watch out: Slowly loses energy, costs four times as much, and does not mix well with contacts..
- **Implicit (backward) Euler** (1990s in graphics): Solve for the state at the end of the step, using forces evaluated there. Cost: a linear solve per step. Good: Stable at any step, so it suits very stiff cloth.. Watch out: Damps motion heavily and needs a solver, so it is rare in rigid body engines..

## In VR

A physics hand pulled toward a tracked controller by a stiff spring is the stress test from this lesson: it explodes when the step is long relative to the spring. Step physics at the headset rate (90 or 120 Hz) or soften the spring, and keep interpolation on for rendering.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Integration Basics](https://gafferongames.com/post/integration_basics/) (Glenn Fiedler, 2004). The shortest path from F = ma to working code: explicit Euler, semi-implicit Euler and RK4 on the same spring, with the energy gain and the phase drift visible in the plots.
- [Advanced Character Physics](https://www.cs.cmu.edu/afs/cs/academic/class/15462-s13/www/lec_slides/Jakobsen.pdf) (Thomas Jakobsen (IO Interactive), 2001). The Hitman paper that made Verlet integration the default for ropes, cloth and ragdolls: position-only state, velocity implied by the last position, and a stability argument that needs no mathematics.
- [Numerical Methods](https://box2d.org/files/ErinCatto_NumericalMethods_GDC2015.pdf) (Erin Catto (Blizzard), 2015). The Box2D author compares explicit, implicit and semi-implicit Euler with eigenvalue plots, shows where each goes unstable, and explains why semi-implicit Euler is the cheap, stable default.
- [Physically Based Modeling: Principles and Practice, Differential Equation Basics](https://www.cs.cmu.edu/~baraff/sigcourse/notesb.pdf) (Andrew Witkin and David Baraff, 1997). The classic course notes on how a physical system becomes a differential equation, Euler's method and why the step size matters. The companion chapter on implicit methods covers what to do for very stiff systems.
- [Geometric numerical integration illustrated by the Stormer-Verlet method](https://doi.org/10.1017/S0962492902000144) (Ernst Hairer, Christian Lubich, Gerhard Wanner, 2003). The mathematics behind 'energy only wobbles': symplectic methods keep a nearby energy exactly, so errors do not accumulate. Read the introduction, skip the proofs.
- [Floating Point Determinism](https://gafferongames.com/post/floating_point_determinism/) (Glenn Fiedler, 2010). What decides whether a fixed step and a clean integrator give the same result on two machines: compilers, instruction sets and operation order. Read it before promising determinism.
- [Box2D documentation: Simulation](https://box2d.org/documentation/md_simulation.html) (Erin Catto, 2024). States the engine's contract: a fixed time step (1/60 s is usual, with 4 sub-steps), why damping depends on the step at large values, and what sub-stepping buys.
- [Box2D v3 solver.c](https://github.com/erincatto/box2d/blob/main/src/solver.c) (Erin Catto, 2024, Integrating velocities, then positions). A shipping engine's loop: b2IntegrateVelocitiesTask applies gravity and damping first, b2IntegratePositionsTask then moves bodies with the new velocity.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 13 Collision and Rigid Body Dynamics). Places the integrator inside a full engine: the rigid body step, why the step is fixed and what the engine does when it cannot keep up.
- [Rigid Body Dynamics](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/RigidBodyDynamics.html) (NVIDIA PhysX). Inspect inertia, forces at positions and wake conditions.

Shipped games:

- **Kerbal Space Program**: Keep the ship near the origin and near zero velocity, hold the true values in doubles, and compute unpowered orbits from time instead of integrating them. [Unite 2013 - Building a new universe in Kerbal Space Program](https://www.youtube.com/watch?v=mXTxQko-JH0)
