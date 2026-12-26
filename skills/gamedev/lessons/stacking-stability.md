# Stable stacks and warm starting

Also called: warm start, sequential impulses, contact cache.

Start each step from the answer of the last one. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/stacking-stability/

## Symptoms

- A cached floor impulse launches a stack after the top crate is removed
- The lowest box sinks further as the pile grows
- my stack of boxes wobbles and falls over by itself

## Not when

Do not cache a hit that lasts one step, because there is nothing to carry over. In an engine, change its settings and the masses before you write a solver. If a tall stack is only scenery, keep it asleep or static until something touches it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Passes and substeps: more of either carries the load further down the stack
- Mass order: heavy boxes at the bottom are easy, a heavy box on light ones is the hard case
- Contact points: a box needs its four corners in contact, and one point per face lets it rock
- Collision shape: rounded or slightly tilted colliders make a tower lean whatever the solver does
- Friction: low friction lets a stack slide apart sideways
- Sleeping: a stack that goes to sleep cannot creep

## Targets and checks

Stack 1, 5 and 10 boxes of 1 m at 60 Hz with 8 passes. At rest, the impulse at the floor must equal total mass * g * h within 1%. The worst overlap should stay under the 5 mm slop with the cache on, and grow several times with it off (a run with 10 boxes gave 2.6 mm and 18 mm). Take the top box away: the rest must not hop. Give the boxes a restitution of 0.5 and repeat: the stack must stay at rest. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every contact point an ID made from the two shapes and the features that touch, and keep its normal and friction impulses while the same ID stays in contact. In each step, first compute the closing speed and bounce target of every contact. Then, in a second loop, apply the cached impulses. Doing both in one loop reads speeds that the cache has already changed, and a stack with some bounce flies apart. Then run 8 passes from the bottom up: change = (target - vn) * effectiveMass, total = max(total + change, 0), and apply only total minus the old total. Push out overlap beyond 5 mm at 0.2 * (overlap - slop) / h. Drop a cached impulse when its point disappears or a body is teleported. Add a switch that clears the cache, to compare cold and warm at the same pass count.

- **Unity:** PhysX already warm starts. Project Settings > Physics: raise Default Solver Iterations (6) or set Solver Type to Temporal Gauss Seidel. Rigidbody.solverIterations raises it for one stack. Lower Fixed Timestep (0.02 s) if it still leans.
- **Unreal:** Raise Position Solver Iteration Count on the bodies, under Physics > Advanced. Check that the collision shapes are plain boxes with flat faces, and that Max Physics Delta Time is not stretching the step on slow frames.
- **Godot:** With Jolt: physics/jolt_physics_3d/simulation/velocity_steps (10), position_steps (2) and penetration_slop (0.02 m), and leave body_pair_contact_cache_enabled on. With GodotPhysics3D: physics/3d/solver/solver_iterations (16). Raise physics_ticks_per_second if the stack still moves.

## Traps

A normal contact may push but cannot pull. Clamp its accumulated impulse to zero or above and apply only the change, including a negative correction to an excessive guess.

## In VR

Invalidate old contact data on teleporting a held prop.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Fast and Simple Physics using Sequential Impulses](https://box2d.org/files/ErinCatto_SequentialImpulses_GDC2006.pdf) (Erin Catto (Crystal Dynamics), 2006). The talk that defined the Box2D solver: apply one impulse per constraint, repeat, clamp the accumulated impulse, warm start. Short, and the reasoning for each choice is on the slides.
- [Contact Manifolds](https://box2d.org/files/ErinCatto_ContactManifolds_GDC2007.pdf) (Erin Catto, 2007). Follow persistent contact features from collision detection into the solver.
- [Solver2D](https://box2d.org/posts/2024/02/solver2d/) (Erin Catto, 2024). Eight solvers (PGS, soft step, TGS, XPBD) run on the same scenes, with what each one gets right and wrong. The best single comparison of the options, and it explains why Box2D v3 moved to substeps.
- [Box2D v3 solver.c](https://github.com/erincatto/box2d/blob/main/src/solver.c) (Erin Catto, 2024, Integrating velocities, then positions). A shipping engine's loop: b2IntegrateVelocitiesTask applies gravity and damping first, b2IntegratePositionsTask then moves bodies with the new velocity.
