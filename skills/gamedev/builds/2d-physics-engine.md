# A 2D physics engine

*integrators, collision, impulses and joints, written from scratch* · advanced · a month

Physics engines are full of choices that only matter once you break them: the integrator drifts, a stack sinks, a pile jitters. Writing one yourself, with a test for each failure, shows what an engine solves for you and which settings to change when your own game misbehaves.

**You end up with:** A 2D engine with circles and boxes, a broad and narrow phase, friction and restitution, a sequential impulse solver with warm starting, joints and a deterministic stepping mode, plus a test suite that proves each property.

**Build first:** [game-loop-arcade](game-loop-arcade.md)

## 1. Integrate motion and compare integrators

Simulate a pendulum or spring with explicit Euler, semi-implicit Euler, Verlet and RK4 at a fixed step. Plot the total energy over time.

**Check:** Undamped pendulum, 60 s at 120 Hz: semi-implicit Euler's energy stays within 5% of the start and does not trend upward. Explicit Euler grows by more than 10 times. RK4 stays within 0.1%.

**Lessons:** [Numerical integration](../lessons/integrators.md), [Fixed timestep](../lessons/fixed-timestep.md)

- [Integration Basics](https://gafferongames.com/post/integration_basics/) (Glenn Fiedler, 2004). Explicit, semi-implicit Euler and RK4 with the energy behavior of each.
- [Spring Physics](https://gafferongames.com/post/spring_physics/) (Glenn Fiedler, 2004). Springs and damping as a test case for an integrator.

## 2. Add rigid bodies with rotation

Give each body mass, inertia, orientation and angular velocity. Build circles and boxes and apply forces at points.

**Check:** A body in free flight with spin keeps its linear momentum and angular momentum within 1e-6 of the start over 10,000 steps. A box spun about its center rotates at a constant rate.

**Lessons:** [Numerical integration](../lessons/integrators.md), [Quaternions](../lessons/quaternions.md)

- [Physics in 3D](https://gafferongames.com/post/physics_in_3d/) (Glenn Fiedler, 2004). Linear and angular motion, inertia and rotation integration.
- [How to Create a Custom 2D Physics Engine: The Basics and Impulse Resolution](https://code.tutsplus.com/how-to-create-a-custom-2d-physics-engine-the-basics-and-impulse-resolution--gamedev-6331t) (Randy Gaul, 2013). Rigid body structure and impulse math in a 2D engine tutorial.

## 3. Detect collisions

Add a broad phase with a uniform grid or sort-and-sweep and a narrow phase for circle-circle, circle-box and box-box (separating axis) that returns normal, depth and contact points.

**Check:** On 1,000 random box pairs the SAT result matches a brute-force sampled overlap test. With 2,000 bodies the broad phase returns the same pair set as the O(n squared) loop and runs at least 10 times faster.

**Lessons:** [Spatial partitioning](../lessons/spatial-partitioning.md), [Hitbox and hurtbox](../lessons/hitbox-hurtbox.md), [Tunneling](../lessons/tunneling.md)

- [Spatial Partition (Game Programming Patterns)](https://gameprogrammingpatterns.com/spatial-partition.html) (Bob Nystrom, 2014). How a grid or tree reduces pair tests.
- [box2d-lite: a small 2D physics engine](https://github.com/erincatto/box2d-lite) (Erin Catto, 2006). A compact, readable box-box collision with contact generation.
- [ImpulseEngine: a simple 2D impulse-based physics engine for education](https://github.com/RandyGaul/ImpulseEngine) (Randy Gaul). A small educational engine with the same pieces, to compare against.

## 4. Resolve with impulses, friction and restitution

Compute an impulse along the normal from relative velocity, restitution and masses, then a friction impulse clamped by the Coulomb limit. Correct a little penetration each step.

**Check:** Drop a ball from 1 m with restitution 0.5: the first bounce reaches 0.25 m within 5%. A box on a 30 degree ramp slides with friction 0.4 and stays still with friction 0.7.

**Lessons:** [Constraints and solvers](../lessons/constraint-solvers.md)

- [How to Create a Custom 2D Physics Engine: The Basics and Impulse Resolution](https://code.tutsplus.com/how-to-create-a-custom-2d-physics-engine-the-basics-and-impulse-resolution--gamedev-6331t) (Randy Gaul, 2013). The impulse math and friction in a worked tutorial.
- [Sequential Impulses (GDC 2006)](https://box2d.org/files/ErinCatto_SequentialImpulses_GDC2006.pdf) (Erin Catto, 2006). The sequential impulse idea in the form Box2D uses.

## 5. Solve resting contact with iterations and warm starting

Accumulate and clamp impulses per contact, iterate over all contacts several times and carry the impulses of the last step into the next one (warm starting).

**Check:** A stack of 10 boxes stays within 1 cm of its start for 60 s with at most 10 iterations per step and warm starting on. With warm starting off, measure and record the sinking or jitter.

**Lessons:** [Constraints and solvers](../lessons/constraint-solvers.md)

- [Understanding Constraints (GDC 2014)](https://box2d.org/files/ErinCatto_UnderstandingConstraints_GDC2014.pdf) (Erin Catto, 2014). Explains constraints, Jacobians and why iteration with accumulated impulses works.
- [Solver2D](https://box2d.org/posts/2024/02/solver2d/) (Erin Catto, 2024). Compares the solver families on the same test scenes with numbers and videos.

## 6. Add joints and constraints

Add distance, revolute and rope joints as constraints in the same solver. Build a chain and a simple ragdoll.

**Check:** A pendulum on a revolute joint keeps its length within 0.1% over 60 s. A chain of 10 links under its own weight stretches by under 2% with 10 iterations. Try a position-based version of the same chain and compare the stretch.

**Lessons:** [Constraints and solvers](../lessons/constraint-solvers.md), [Numerical integration](../lessons/integrators.md)

- [Understanding Constraints (GDC 2014)](https://box2d.org/files/ErinCatto_UnderstandingConstraints_GDC2014.pdf) (Erin Catto, 2014). Shows how joints become constraint rows.
- [Advanced Character Physics](https://www.cs.cmu.edu/afs/cs/academic/class/15462-s13/www/lec_slides/Jakobsen.pdf) (Thomas Jakobsen, 2001). A simple position-based method for ropes and ragdolls.
- [Ten Minute Physics](https://matthias-research.github.io/pages/tenMinutePhysics/) (Matthias Müller). Short video lessons and runnable demos of position-based constraints.

## 7. Make it deterministic and shippable

Step with a fixed time step, sort bodies and contacts in a stable order and add sleeping for resting bodies. Hash the world state each step.

**Check:** Run the same scripted input twice for 10,000 steps: the world hash is equal at every step. Sleeping cuts the step time of a resting pile by at least 80%.

**Lessons:** [Fixed timestep](../lessons/fixed-timestep.md), [Deterministic lockstep and input replays](../lessons/deterministic-lockstep.md), [Fixed-point math](../lessons/fixed-point-math.md), [Profiling and instrumentation](../lessons/profiling-instrumentation.md)

- [Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/) (Glenn Fiedler, 2014). What determinism requires from a simulation and where it fails.
- [Box2D documentation: Simulation (sleeping and determinism)](https://box2d.org/documentation/md_simulation.html) (Erin Catto). States how a shipped engine handles sleeping and determinism across threads and platforms.
- [Box2D documentation: FAQ (determinism)](https://box2d.org/documentation/md_faq.html) (Erin Catto). Says exactly when Box2D results are reproducible and when they are not.

## Go further

- Add continuous collision for fast bodies and test it against the tunneling case.
- Replace the solver with a position-based one (extended PBD) and compare stack stability.
- Add polygon shapes and a convex hull builder.
- Port the engine to run 10,000 circles on the GPU in the particle build.

Background for people: https://gamedevsuperpowers.com/build/2d-physics-engine/
