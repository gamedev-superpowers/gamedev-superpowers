# Position-based dynamics and XPBD

Also called: PBD, XPBD, compliance, Lagrange multiplier.

Make a rope as soft as you like, and keep it that way. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/position-based-dynamics/

## Symptoms

- my rope gets stiffer when I raise the solver iterations
- An isolated XPBD spring still stiffens on every extra pass
- A rope gets stiffer when physics frequency doubles

## Not when

Use a simple rigid link if no compliance is wanted and one joint already handles it.

## Targets and checks

Hang 1 kg from a fixed point on compliance 0.002 m/N, with gravity 10 m/s². It must settle at a stretch of 20.0 mm at 30, 60 and 120 Hz, with 1, 4 and 8 passes. If it settles near 4 mm with 4 passes at 60 Hz, the multiplier is being cleared on every pass. Pinned particles must not move at all. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Split each 60 Hz frame into 8 substeps of length h. In each substep: add g * h to the velocity, store the old position, move by v * h, and set the multiplier of every edge to 0. For each edge with ends a and b, let n point from a to b, C = distance - rest length and alpha = compliance / (h * h). Then change = (-C - alpha * multiplier) / (wa + wb + alpha), multiplier += change, a -= wa * change * n, b += wb * change * n. w is the inverse mass, and a pinned point has 0. Skip an edge whose ends touch. After one pass over the edges, handle collisions, then set v = (new - old) / h. Compliance is in meters per newton: 0 is rigid, and at rest the stretch is load * compliance. If you need more passes, keep the multiplier between them.

- **Unity:** There is no built-in particle solver for this. Run the loop in FixedUpdate over plain arrays, or in a Burst job, and draw a rope with a LineRenderer. For fabric on a character, the Cloth component is already there.
- **Unreal:** For a rope, start with the Cable Component (Num Segments, Solver Iterations, Substep Time). For fabric, Chaos Cloth offers XPBD constraint types in the Panel Cloth Editor. Write your own loop only when neither fits, and update the mesh after the solve.
- **Godot:** Advance the particles in _physics_process and draw them with a Line2D or an ArrayMesh. SoftBody3D covers simple cloth, and Godot recommends Jolt for it.

## Traps

Resetting the multiplier on every pass makes repeated projections artificially stiff. Clear it once at the start of each substep in the basic algorithm.

## In VR

Substep fast hand motion before projecting attached particles.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Position Based Dynamics](https://matthias-research.github.io/pages/publications/posBasedDyn.pdf) (Matthias Müller, Bruno Heidelberger, Marcus Hennix, John Ratcliff, 2006). Derive position projections and velocity reconstruction from the original workshop paper.
- [XPBD: Position-Based Simulation of Compliant Constrained Dynamics](https://matthias-research.github.io/pages/publications/XPBD.pdf) (Miles Macklin, Matthias Muller, Nuttapong Chentanez, 2016). Inspect how compliance and the accumulated multiplier set the response of an isolated constraint.
- [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf) (Miles Macklin, Kier Storey, Michelle Lu, Pierre Terdiman, Nuttapong Chentanez, Stefan Jeschke, Matthias Müller, 2019). Shows that n substeps with one iteration each beat one step with n iterations at the same cost, with cloth and rigid body figures you can compare at a glance.
- [A Survey on Position Based Dynamics, 2017](https://matthias-research.github.io/pages/publications/PBDTutorial2017-CourseNotes.pdf) (Jan Bender, Matthias Müller, Miles Macklin, 2017). Compare bending, stretching, volume and compliance formulations.
