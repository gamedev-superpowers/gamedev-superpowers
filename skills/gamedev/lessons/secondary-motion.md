# Secondary motion: spring bones, cloth and hair

Also called: spring bone, jiggle bone, jiggle physics, Dynamic Bone, Magica Cloth, Magica Cloth 2, SpringBoneSimulator3D, VRM spring bone, UniVRM, KawaiiPhysics, AnimDynamics, Rigid Body node, Chaos Cloth, Panel Cloth, Unity Cloth, Verlet chain, TressFX, Groom, hair cards, strand hair, follow-through, overlapping action, damped spring, cape physics.

Hair, tails and capes that lag, swing and settle. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/secondary-motion/

## Symptoms

- hair, tail or ears are stiff or have no bounce when the character moves
- hair or cape clips through the shoulders
- cloth looks stiff at low frame rate and floppy at high frame rate
- ponytail whips around after a teleport or camera cut
- cloth stretches like rubber

## Use it when

Use spring bones for things that hang off bones and should swing: ponytails, tails, ears, scarves, skirts, cape bones, antennas. Use a cloth simulation for large surfaces that the player sees up close and that move unpredictably: capes, long coats, flags. Use strand hair only for hero close-ups on high-end hardware; for everything else cards plus three to five spring bones read as hair. Do not simulate when the motion is always the same: a flag in a cutscene, a cape in a fixed idle loop or far background cloth can be baked into the clip or into vertex animation, which costs nothing at runtime and cannot explode. Do not simulate when a sine wave in the vertex shader already sells the wind.

## Not when

If a flag or a banner only needs to look windy, use a vertex-shader wave before any simulation, and bake what is always the same. If hair needs only to sway, use cards and three to five spring bones before strands. Do not use cloth where a spring bone chain on a skirt or cape is enough. Do not simulate far-away characters; fade to the animation pose.

## Targets and checks

Hit the character with a scripted 0.2 s turn at 30, 60 and 144 fps and record the tip angle for 2 s: the time to settle within 5 percent of rest should agree within about 10 percent across frame rates, or the chain is not frame-rate independent. Log the worst length error per chain (under 1 percent of the bone length) and count collider penetrations over a walk, run and spin test (zero). Profile it: a spring chain should cost microseconds, one cloth panel well under 0.5 ms, and strand hair is the item to budget. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add a SpringChain component to a bone chain of 3 to 6 bones. Per joint keep tail and previous tail. Run it in a fixed 60 Hz loop. For each joint, root to tip: inertia = (tail - prev) x (1 - drag); pull = parent rotation x rest direction x stiffness x dt; external = gravity x dt + wind x dt; next = tail + inertia + pull + external; restore the bone length from the head; push out of sphere and capsule colliders on head, neck, shoulders and torso, then fix the length again; aim the bone at the tail. Starting values: drag 0.4, stiffness 1.0, gravity 0.2. Add a half-life damper for single values. Debug view: tails, colliders, length error. Reset after teleports.

- **Unity:** The Cloth component works only with a Skinned Mesh Renderer (adding it to a Mesh Renderer replaces it). Settings: Stretching and Bending Stiffness, Damping, External and Random Acceleration, World Velocity Scale, World Acceleration Scale, Solver Frequency (iterations per second), Use Virtual Particles. Paint Max Distance and Surface Penetration in the Edit Constraints tool. Collision is one-way and only against sphere, capsule and conical-capsule colliders (a pair of Sphere Colliders), and self-collision uses vertices, not triangles. Unity has no built-in spring bones: use an asset (Dynamic Bone, Magica Cloth 2), a VRM 1.0 spring-bone implementation, or the Animation Rigging package's Damped Transform constraint for a simple lagging follow. Hair is cards plus spring bones.
- **Unreal:** Cloth: Chaos Cloth authored as a Panel Cloth / Chaos Cloth Asset in a Dataflow graph (UE 5.3 and later), with XPBD cloth constraints and level-set collision; check whether the Dataflow cloth editor is still marked beta in your version. Bones: the AnimDynamics node (one per chain; Linear and Angular Damping Override, Gravity Scale, Enable Wind and Wind Scale, Planar and Spherical limits, Simulation Space; set Num Solver Iterations Pre Update to about four times Post), which does not do real collision, or the Rigid Body node, which uses the Physics Asset. The KawaiiPhysics plugin adds sphere, capsule and plane collision and wind (UE 5.3 to 5.9, MIT). Hair: Groom assets support strands and cards; AMD's TressFX 5.0 patch exists for source builds of 5.4.
- **Godot:** SpringBoneSimulator3D (a SkeletonModifier3D, Godot 4.4 and later): give each setting a root and an end bone (branching chains are not supported), then stiffness, drag and gravity, with curves to shape them along the chain; set_individual_config must be on for per-joint values. center_from (world origin, node or bone) cancels locomotion, and external_force acts as constant wind. Add SpringBoneCollisionSphere3D, Capsule3D or Plane3D as children. Keep the Skeleton3D and bones at scale 1, because a scaled simulator will likely not behave. Cloth on a skinned character is not built in; most projects use spring-bone chains or baked animation.

## Traps

Writing the lag as lerp(x, goal, 0.1) every frame: the response is three times slower in seconds at 30 fps than at 90 fps. Use an exact form with a half-life instead. Letting the chain follow the head's world motion, so a teleport or a camera cut whips the hair across the screen. Reset after teleports and evaluate the chain in a center space that cancels locomotion, as the VRM spec's center node does. Skipping collision, so capes and hair cut through the shoulders; four to six capsules on the body are enough. Trusting a PBD stiffness slider: the same cloth feels different at another iteration count or frame rate. Use substeps or XPBD compliance, and see the constraint solvers lesson. Letting cloth stretch. Real cloth stretches maybe 0 to 5 percent, so use rigid edge constraints and tune only the bending. Simulating every strand at full rate at any distance. In early Frostbite tests, simulating a tenth of the strands and interpolating the rest gave about a 5x speed-up, so give far hair a few guide strands or turn it off.

## Variants

Ways to make things lag and swing, from the cheapest to the most expensive.

- **Damped spring on a value** (classic): Pull a value or bone toward its goal with a spring and a damper, in closed form so the step size does not matter. Cost: a few multiplies per value. Good: Cheapest follow-through; exact at any dt; easy to tune with a half-life.. Watch out: One value at a time; no collision and no chain behavior..
- **Verlet spring-bone chain** (2001): Each tip moves by Verlet integration with drag, a pull to the rest pose and gravity, then is clamped to the bone length and pushed out of colliders. Cost: microseconds per chain. Good: Hair, tails and skirts that swing, overshoot and collide with the body.. Watch out: Chains only; stiffness depends on the step unless it is fixed..
- **PBD cloth** (2006): Move particles directly and project distance and bending constraints, a few passes per step; velocity comes from the position change. Cost: particles x constraints x iterations. Good: Stable and simple; collisions are projections.. Watch out: Stiffness depends on iteration count and step..
- **XPBD cloth** (2016): PBD with a compliance term (alpha / dt squared) so stiffness is a physical number. Cost: like PBD plus one multiplier per constraint. Good: Same cloth at any step or iteration count; constraint forces available.. Watch out: Still needs substeps for big mass ratios and fast collisions..
- **Hair cards with bones** (common practice): Clumps of fibres as 2D strips, with a few spring bones or a baked clip for movement. Cost: a few hundred triangles; a few bones. Good: Cheap and art-directable on every platform.. Watch out: Looks flat up close; cards need hand work..
- **Strand hair simulation** (2017 to 2019): Simulate each strand as points with constraints (and a grid for friction and volume), and render strands as thin geometry. Cost: milliseconds: 4.7 ms physics and 4.5 ms render for 10,000 long strands on PS4. Good: Movie-like hair with real collisions and wind.. Watch out: Costly; needs LODs, guide hairs and high-end hardware..

## In VR

In VR the camera is the head, so hair near the face reacts to every head turn and a stray collider can fill your view. Run the simulation at the display rate (90 or 120 Hz), keep colliders away from the camera near plane, and disable or fade the simulation for the hair you never see on your own avatar. Mirrors and remote avatars are where it pays off.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Spring-It-On: The Game Developer's Spring-Roll-Call](https://theorangeduck.com/page/spring-roll-call) (Daniel Holden, 2021). Exact, frame-rate-independent solutions for dampers and springs (the half-life form 1 - 2^(-dt/halflife), critically damped and under-damped springs), with code and plots. The cleanest base for any lag-and-settle effect.
- [Advanced Character Physics](https://www.cs.cmu.edu/afs/cs/academic/class/15462-s13/www/lec_slides/Jakobsen.pdf) (Thomas Jakobsen (IO Interactive), 2001). Verlet integration, constraint relaxation and the Hitman cloth: stick constraints between particles, one iteration per frame, and a square-root-free approximation. About fifty lines gets a working cape.
- [VRMC_springBone-1.0](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_springBone-1.0/README.md) (VRM Consortium, 2023). A standard spring-bone model with named parameters (stiffness, gravityPower, gravityDir, dragForce, hitRadius), sphere and capsule colliders, a centre node, and a reference Verlet update you can copy.
- [XPBD: Position-Based Simulation of Compliant Constrained Dynamics](https://matthias-research.github.io/pages/publications/XPBD.pdf) (Miles Macklin, Matthias Muller, Nuttapong Chentanez, 2016). Fixes the long-standing problem that PBD stiffness depends on the time step and iteration count, by adding a compliance term. Read the abstract and introduction to see why cloth tuned at 60 Hz stops feeling right at 120.
- [Ten Minute Physics 14: The secret of cloth simulation (notes and demo)](https://matthias-research.github.io/pages/tenMinutePhysics/14-cloth.pdf) (Matthias Muller, 2022). The notes and live demo (14-cloth.html): cloth barely stretches, so use zero-compliance XPBD edge constraints, leave bending as the one parameter, and build it in about 150 lines.
- [Strand-based Hair Rendering in Frostbite](https://www.advances.realtimerendering.com/s2019/hair_presentation_final.pdf) (Sebastian Tafuri (EA Frostbite), 2019). Cards versus strands in a shipping engine: points and constraints on a grid, measured costs (10,000 strands, 240,000 points, 4.7 ms physics on PS4), and the plan to simulate only a fraction of the strands.
- [AMD TressFX](https://gpuopen.com/tressfx/) (AMD GPUOpen, 2017). AMD's open-source GPU hair library (MIT): bone skinning for strand roots, signed-distance-field collision, shock propagation and local shape constraints, with an Unreal Engine patch.
- [Panel Cloth Editor overview (Chaos Cloth)](https://dev.epicgames.com/documentation/en-us/unreal-engine/panel-cloth-editor-overview) (Epic Games, 2026). Epic's current cloth authoring path: a Dataflow graph, XPBD cloth constraints and level-set collision, from UE 5.3 on.
- [SpringBoneSimulator3D (Godot class reference)](https://docs.godotengine.org/en/stable/classes/class_springbonesimulator3d.html) (Godot Engine contributors, 2026). Godot's built-in spring bones: chains from a root to an end bone, per-joint stiffness, drag and gravity, collision children, external force for wind, and the warning about scaled skeletons.
- [The Illusion of Life: Disney Animation](https://en.wikipedia.org/wiki/The_Illusion_of_Life) (Frank Thomas, Ollie Johnston, 1981, The principles of follow-through and overlapping action). Where the idea comes from: parts of a body stop at different times, and loose parts drag, overshoot and settle. Read it to know what the simulation should look like before tuning numbers.

Shipped games:

- **EA Sports FC 24**: EA shipped Warp in Frostbite to simulate jerseys and shorts with GPU compute shaders. Watch a shirt near the waist, where both the cloth mesh and contact with the body shape the silhouette. [Warp: High-Fidelity Cloth Simulation in 'EA SPORTS FC 24'](https://gdcvault.com/play/1034184/Warp-High-Fidelity-Cloth-Simulation)
- **Uncharted 4: A Thief's End**: Naughty Dog drove ragdolls with joint motors and a world-space keyframe controller at once, weighted per body, limited how much of the parent's acceleration reached them, and switched scripted profiles from animation events. [Physics Animation in Uncharted 4: A Thief's End](https://www.youtube.com/watch?v=7S-_vuoKgR4)
