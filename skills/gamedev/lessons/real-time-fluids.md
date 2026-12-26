# Real-time water and smoke

Also called: fluid simulation, real-time fluids, stable fluids, Navier-Stokes, Eulerian grid, SPH, position based fluids, FLIP, height field water, shallow water equations, volumetric smoke, interactive water, falling sand, cellular automata, flipbook, ripple simulation.

Simulate only the water and smoke that the player can change. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/real-time-fluids/

## Symptoms

- smoke goes through walls
- my smoke looks like sprites and not a volume
- water does not react to the boat or player
- the water simulation explodes
- the fluid sim is too slow
- particle water looks like marbles
- players see the smoke differently on different machines

## Use it when

Simulate when the player can push the fluid and the result matters: it blocks sight, spreads fire, floats a boat or fills a level. For smoke that only rises and fades, bake a simulation into a flipbook. For an ocean nobody reshapes, sum waves in a shader.

## Not when

Do not simulate what nothing can disturb. Do not use particle liquid for a large calm body, or a height field for waterfalls and breaking waves. Do not let competitive play depend on a simulation that can differ between machines.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Representation: fake, height field, 2D grid, 3D grid or particles.
- Extent and resolution of the simulated region, and whether it follows the player.
- Solver iterations: how much volume is preserved against time.
- Time step: fixed or not, and substeps.
- Rendering: ray march resolution, surface reconstruction, foam and spray that hide a coarse sim.
- Gameplay link: which decisions read the fluid and how they stay in step.
- Baking: what can be simulated offline and played back.

## Shipping bar

What a shipped version does that a first working version leaves out: Simulation runs only where something can see or touch it, at a fixed step, inside a measured budget; large water is analytic with local interaction added, and rules agree across machines.

Signs of the first-try version, to look for in a render or a run:
- a wake that stops at the edge of a visible square
- smoke leaking through a wall
- the frame rate halving when two effects overlap

Measured cost: Atlas reports ocean waves and local interactive simulation together at barely more than 1 ms on contemporary GPUs (GDC 2019).

From [Wakes, Explosions and Lighting: Interactive Water Simulation in Atlas](https://www.youtube.com/watch?v=Dqld965-Vv0).

## Targets and checks

Record GPU and CPU time and memory with the most fluid the game can produce at once. Fire a long frame and a 20 Hz frame rate at it and check it stays stable and looks the same speed. Push it against thin walls and doors and look for leaks. Watch conserved amounts (height or density) over a minute for drift. In multiplayer, compare what two clients can see through the same smoke. Put the camera inside the volume. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First ask what the fluid must do that a fake cannot: what the player can change, whether rules depend on it, how large and how far from the camera it is, and whether it is networked. Then pick the least: scrolling normal maps, summed waves or a flipbook for scenery; a height field for wakes, ripples and flooding over ground; a coarse 2D grid for gas or liquid seen from above or for spreading rules; cellular automata for pixel or block worlds; a 3D grid only for a small local volume; particles for pouring and splashes. Run the simulation at a fixed step, only where active, with solids written into it. Keep rules that must agree between players in a coarse deterministic CPU grid or analytic function and let the GPU detail be decoration. Set a budget in milliseconds and megabytes first and report both.

- **Unity:** No general fluid solver built in; HDRP has a Water System for oceans, rivers and pools with deformers and foam. Otherwise write a compute shader grid or use VFX Graph particles and baked flipbooks.
- **Unreal:** Niagara Fluids plugin: 2D templates aimed at games and 3D aimed at cinematics, with a flipbook baker for cheap playback. The Water plugin covers water bodies and buoyancy.
- **Godot:** No built-in fluid solver: GPUParticles3D for particle effects, FogVolume for smoke-like density, and your own grid in a compute shader through RenderingDevice.

## Traps

Running a 3D grid across a whole level when a small box around the effect would do. Letting gameplay depend on GPU results read back frames late, or on a simulation that differs between players. Tuning at one frame rate, so the water behaves differently at another. Forgetting walls, so smoke leaks into the next room.

## In VR

A volume seen up close in stereo shows its grid and costs twice to draw. Keep volumes small, march at reduced resolution and check the edges in the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Wakes, Explosions and Lighting: Interactive Water Simulation in Atlas](https://www.youtube.com/watch?v=Dqld965-Vv0) (Mark Mihelich (Grapeshot Games), Tim Tcheblokov (NVIDIA), 2019, Wakes from 37:30, cost at 43:00). A shipped ocean: what is computed from time alone, what is simulated locally, how boats float and what was left out for gameplay.
- [Exploring the Tech and Design of Noita](https://www.youtube.com/watch?v=prXuyMCgbTc) (Petri Purho (Nolla Games), 2019, Simulation and threading in the first 13 minutes, design after). Falling-sand liquids and gases with rigid bodies, chunks with dirty rectangles on many threads, and the work of making it a fair game.
- [Real-Time Fluid Dynamics for Games](https://research.autodesk.com/?p=2415) (Jos Stam, 2003). The stable grid solver written for game programmers, with code.
- [Chapter 30. Real-Time Simulation and Rendering of 3D Fluids](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids) (Keenan Crane, Ignacio Llamas, Sarah Tariq, 2007). 3D smoke, fire and water on the GPU as used for Hellgate: London: memory per cell, obstacles and rendering.
- [Real-time Simulation of Large Bodies of Water with Small Scale Details](https://matthias-research.github.io/pages/publications/hfFluid.pdf) (Nuttapong Chentanez, Matthias Müller, 2010). Height field water with particles for the breaking waves, falls and splashes it cannot hold.
- [Position Based Fluids](https://mmacklin.com/pbf_sig_preprint.pdf) (Miles Macklin, Matthias Müller, 2013). A particle liquid that stays stable with large steps, inside a position based solver.
- [Niagara Fluids in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/niagara-fluids-in-unreal-engine) (Epic Games, 2026). Ready-made 2D and 3D solvers, and baking them to flipbooks.

Shipped games:

- **Returnal**: Let each GPU particle run its own code and read its parent, then build tubes, voxel fog and breakable pieces out of the same particles. [Can We Do It with Particles?: VFX Learnings from 'Returnal'](https://www.youtube.com/watch?v=qbkb8ap7vts)
- **God of War (2018)**: A small 3D grid of wind vectors follows the camera, weapons and effects push into it, and each plant sways toward that wind on a damped spring. A plain ambient wind supplies the large, far-reaching flow. [Interactive Wind and Vegetation in 'God of War'](https://www.youtube.com/watch?v=MKX45_riWQA)
