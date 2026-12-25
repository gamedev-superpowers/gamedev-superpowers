# Constraints and solvers

Also called: PBD, XPBD, position based dynamics, sequential impulses, Gauss-Seidel, substepping, TGS, solver iterations, PhysX, Havok, Jolt Physics, Box2D.

Why ropes stretch, stacks shake and small steps help. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/constraint-solvers/

## Symptoms

- ropes or chains stretch like rubber
- stacked boxes jitter or slowly sink
- joints drift apart or separate under load
- a heavy object on a light one explodes or drags it through
- cloth is too stretchy unless i add many iterations
- stiffness changes when i change the frame rate

## Use it when

Use the engine's joints and contacts for rigid bodies, ragdolls and vehicles. They already contain years of work on stacking, friction and sleeping. Write your own position-based solver for ropes, chains, cloth, hair, grapple lines and tentacles, where it is about fifty lines and the engine's joints stretch or cost too much, and for simulations that need determinism or a stylized feel. When something stretches or jitters, spend the budget in this order: more substeps, a lower mass ratio between connected bodies, more iterations, and only then softer or stiffer constraints.

## Not when

Do not write your own solver for ordinary rigid bodies, stacks, ragdolls or vehicles. Use the engine's, and raise its solver iterations or substeps and lower the mass ratios first; that fixes most stretching and jitter. Write your own position-based solver only for ropes, chains, cloth, hair or stylized effects, or when you need determinism or rollback and the engine cannot give it. If you do, start with substeps and one iteration, not many iterations in one big step, and add XPBD compliance if the feel must not change with the frame rate.

## Targets and checks

Rope, 14 links of 0.1 m with a ball 15 times heavier, released from horizontal at 60 Hz: log the peak of (total length / rest length) - 1. In a reference run, 1 step of 4 passes peaked at 40%, 4 substeps of 1 pass at 14% and 8 substeps of 1 pass at 5%. Yours should land close, and in that order. Then run at 30 and 120 Hz with the same substep length, for example 8 substeps at 30 Hz and 2 at 120: the peaks should match. With a fixed substep count they will not. Stack 10 boxes of 1 m at 60 Hz and let them settle: no overlap above 5 mm, the top box moves less than 1 mm per second for 10 s, and it does not drift sideways. Give the boxes a restitution of 0.5 and repeat: the stack must stay at rest. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a 2D rope solver test. Rope: 14 links of 0.1 m, pinned at one end, a ball 15 times heavier than a rope particle at the other, gravity 9.81 m/s^2, 60 Hz frames, released from horizontal. Per substep of length h: add gravity to the velocity, move the particles, run N Gauss-Seidel passes of the distance constraint weighted by inverse mass, then set velocity = (new - old) / h. Expose substeps S and passes N, keep S*N fixed, and log the peak stretch for S = 1, 2, 4, 8. Debug view: color links by strain. Then add XPBD compliance (alpha / h^2) and one multiplier per link, cleared once per substep, so the stiffness stops changing with S and N once the solve has converged. For box stacks, keep the impulse of each contact between steps: compute the closing speed and bounce target of every contact first, and only then apply the cached impulses, in a second loop.

- **Unity:** Project Settings > Physics: Default Solver Iterations (6) and Default Solver Velocity Iterations (1), and Solver Type, Projected Gauss Seidel (default) or Temporal Gauss Seidel, which handles high mass ratios better. Rigidbody.solverIterations and solverVelocityIterations override them for one body. Lowering Fixed Timestep acts as substepping. For long chains or robot arms use ArticulationBody. There is no built-in rope, and the Obi asset is an XPBD solver for ropes and cloth.
- **Unreal:** Each body has Position, Velocity and Projection Solver Iteration Count under Physics > Advanced. Substepping is in Project Settings > Engine > Physics > Framerate (Max Substep Delta Time, Max Substeps) and is still marked experimental. CableComponent has Solver Iterations and Substep Time for ropes. Chaos Cloth has Iteration Count and Subdivision Count, which is substeps. Constraint components have Enable Linear Projection and Enable Angular Projection, which pull a joint back together after the solve.
- **Godot:** GodotPhysics3D: physics/3d/solver/solver_iterations (default 16), with a 2D counterpart. Jolt, the default in projects created with 4.6 or later: physics/jolt_physics_3d/simulation/velocity_steps (default 10) and position_steps (default 2). Raising physics_ticks_per_second also substeps. SoftBody3D has simulation_precision (default 5) for cloth and rope. A chain of RigidBody3D and PinJoint3D stretches under load, so for ropes use a Verlet script.

## Traps

Raising the iteration count to fix stretch when the real problem is a huge step or a mass ratio above about 10 to 1, so the cost grows and the rope still stretches. Clamping the impulse of each iteration instead of the accumulated impulse of the whole step, which makes resting contacts jitter. Applying cached impulses while still reading closing speeds for the bounce, which can blow up a resting stack. Skipping warm starting, so a stack has to re-solve its weight from zero every frame and sits sunk into itself. Tuning PBD stiffness at one frame rate and iteration count, then shipping at another, where the same rope feels twice as stiff or half as stiff. Solving constraints in a fixed order every frame, which pulls chains and stacks to one side, and forgetting that the order matters for convergence. Letting a player-driven body pull a light object through a stiff joint with no force limit.

## Variants

Constraint solvers for games, oldest first. They are close relatives: all of them visit constraints one at a time and repeat.

- **Relaxation on Verlet particles** (2001): Move positions so each constraint holds, repeat a few times; velocity is implied. Cost: 1 pass is often enough for cloth. Good: Tiny code and it does not blow up.. Watch out: Stiffness depends on the iteration count, and rigid bodies need extra care..
- **Sequential impulses (projected Gauss-Seidel)** (2005): Apply an impulse per constraint to fix velocities, repeat, keep accumulated impulses, warm start. Cost: 4 to 10 iterations per step. Good: Stable stacks and good friction; the standard in Box2D, Bullet and PhysX.. Watch out: Needs many iterations for high mass ratios and long chains..
- **Position based dynamics (PBD)** (2007): Predict positions, project every constraint onto them, derive velocity from the move. Cost: a few iterations per step. Good: Unconditionally stable and easy to extend to cloth, soft bodies and fluids.. Watch out: Stiffness changes with iteration count and time step..
- **XPBD** (2016): PBD with a compliance and a running Lagrange multiplier per constraint. Cost: same as PBD. Good: Stiffness in physical units that does not depend on step or iterations, and constraint forces.. Watch out: Still converges slowly with large mass ratios unless substepped..
- **Small steps (substepping, TGS)** (2019): Replace n iterations with n substeps of one iteration each. Cost: same constraint work, more integration work. Good: Less stretch, less damping and better stability at the same cost.. Watch out: Collision detection usually runs once per frame, so fast bodies still need care..
- **Soft step (Box2D v3)** (2024): Substeps with soft constraints, then a relax pass and a restitution pass. Cost: 4 substeps by default. Good: Stiff joints and stable stacks without Baumgarte jitter.. Watch out: More stages to understand than plain PGS..

## In VR

A physics hand pulled to a tracked controller is a light body on a heavy driver, and a held object pressed into a wall is a huge impulse. Cap the force the hand joint can apply, keep mass ratios between held objects and hands low, and prefer more substeps over more iterations at 90 or 120 Hz.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fast and Simple Physics using Sequential Impulses](https://box2d.org/files/ErinCatto_SequentialImpulses_GDC2006.pdf) (Erin Catto (Crystal Dynamics), 2006). The talk that defined the Box2D solver: apply one impulse per constraint, repeat, clamp the accumulated impulse, warm start. Short, and the reasoning for each choice is on the slides.
- [Understanding Constraints](https://box2d.org/files/ErinCatto_UnderstandingConstraints_GDC2014.pdf) (Erin Catto (Blizzard), 2014). Derives constraints from first principles, runs the solver on small examples, and measures convergence against mass ratio: the source of the rule that heavy-on-light needs far more iterations.
- [Solver2D](https://box2d.org/posts/2024/02/solver2d/) (Erin Catto, 2024). Eight solvers (PGS, soft step, TGS, XPBD) run on the same scenes, with what each one gets right and wrong. The best single comparison of the options, and it explains why Box2D v3 moved to substeps.
- [Position Based Dynamics](https://matthias-research.github.io/pages/publications/posBasedDyn.pdf) (Matthias Müller, Bruno Heidelberger, Marcus Hennix, John Ratcliff, 2006). The method: predict positions, project constraints, derive velocities from the displacement. Covers distance, bending, collision and volume constraints for cloth and soft bodies.
- [XPBD: Position-Based Simulation of Compliant Constrained Dynamics](https://matthias-research.github.io/pages/publications/XPBD.pdf) (Miles Macklin, Matthias Muller, Nuttapong Chentanez, 2016). Removes the dependence of PBD stiffness on step and iteration count by adding a compliance term. The update fits in a few lines and gives constraint forces as a side effect.
- [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf) (Miles Macklin, Kier Storey, Michelle Lu, Pierre Terdiman, Nuttapong Chentanez, Stefan Jeschke, Matthias Müller, 2019). Shows that n substeps with one iteration each beat one step with n iterations at the same cost, with cloth and rigid body figures you can compare at a glance.
- [Ten Minute Physics](https://matthias-research.github.io/pages/tenMinutePhysics/index.html) (Matthias Muller, 2022). Short videos with runnable JavaScript for each step: tutorial 09 introduces XPBD, 14 builds a stable cloth, 22 a rigid body simulator with position-based dynamics.
- [Detailed Rigid Body Simulation with Extended Position Based Dynamics](https://matthias-research.github.io/pages/publications/PBDBodies.pdf) (Matthias Muller, Miles Macklin, Nuttapong Chentanez, Stefan Jeschke, Tae-Yong Kim, 2020). Everything needed for a full rigid body solver on substeps: contacts, joints, friction and soft-body interaction, with the pseudocode.
- [Box2D v3 solver.c](https://github.com/erincatto/box2d/blob/main/src/solver.c) (Erin Catto, 2024, Warm start, solve, relax and restitution). A shipping substep solver: the stage order inside each substep and how contact and joint constraints are walked color by color.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 13 Collision and Rigid Body Dynamics). Where constraints and the solver sit in the whole engine, from contact points to joints.
