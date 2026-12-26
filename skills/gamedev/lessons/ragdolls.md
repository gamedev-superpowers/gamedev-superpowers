# Ragdolls and physical animation

Also called: ragdoll physics, active ragdoll, powered ragdoll, physics-based animation, physical animation, Physical Animation component, Physics Asset, PhysicalBone3D, PhysicalBoneSimulator3D, Euphoria, NaturalMotion, Gang Beasts, pose matching, get-up animation, partial ragdoll, hit reaction, Ragdoll Wizard, ConfigurableJoint, PD controller.

Bodies that fall, push back and get up again. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ragdolls/

## Symptoms

- ragdoll jitters or stretches at the joints
- the ragdoll drops limp and straight down on death, and loses the speed and push it had
- character pops to a different pose when it turns into a ragdoll
- dead body twists into impossible poses
- character snaps or faces the wrong way when it gets up
- i want the animation to stay but get pushed by physics

## Use it when

Use a plain ragdoll for deaths, knockouts and big hits, where the body only has to land plausibly. Add the blend and a get-up clip when the character survives. Use a powered ragdoll when the body must feel heavy against the world: carrying, being shoved into a wall, climbing, party brawlers such as Gang Beasts. Do not use one for a normal hit flinch: an additive hit clip or a short procedural shake costs far less and cannot go wrong. For cosmetic debris, send the trigger and initial motion and let clients simulate locally. When a body can block a door or take damage, give the server authority over the collision state.

## Not when

Use a clip for a brief repeatable hit flinch. For a death with no recovery, skip the motors. Keep cosmetic simulation separate from authoritative hit detection and movement.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Handover: which frame it starts on and the velocities the bodies inherit
- Start position: overlap with the world removed before the first step
- Impulse: direction, point of application and size, timed to the contact
- Body and joint design: which bones have bodies, shape thickness, mass spread, angle limits
- Collision filtering between parts of the same body and between corpses
- Solver: step size, iterations and sleep
- What animation still drives: leaf bones, dismemberment, a delay before going limp

## Shipping bar

What a shipped version does that a first working version leaves out: Diablo III spawns the bodies where the bones are and gives them the linear and angular velocity of the death animation, taken from two frames. Before simulating, it casts rays along the bones from the pelvis and shifts the whole ragdoll out of the terrain. It drops hand and foot collision, overlaps and fattens shapes, keeps heavy parts off light ones, and fires a directed explosion on the attack's contact frame, applied at the closest point of each shape so the body spins. The culling sphere is rebuilt from the bones, and animation triggers choose when the ragdoll starts and which joints break for dismemberment.

Signs of the first-try version, to look for in a render or a run:
- The body stops dead or snaps as it turns into a ragdoll, losing the motion it had
- A corpse twitches or crawls on the ground with a limb caught under the terrain
- Every death falls the same way, whatever hit it and from where
- The corpse vanishes or loses its lighting when it is thrown far from where it died
- A ragdoll with thin or tiny parts jitters, spins and never sleeps

From [Diablo 3 Ragdolls](https://media.gdcvault.com/gdc2012/slides/Programming%20Track/Catto_Erin_Diablo%203%20Ragdolls.pdf).

## Targets and checks

Log the largest joint anchor gap each step (stay under 1 cm) and the largest body speed (after a 3 m drop nothing should pass about 15 m/s without an impulse). Drop the ragdoll from 2 m onto flat ground at 60 and 120 Hz: every body should be under 0.05 m/s or asleep within 5 s, with no limb folded past a limit. For a powered ragdoll, plot the mean angle between each body and its animated bone: under about 5 degrees at strength 1 while idle, rising when you shove it, and back under 5 degrees within 0.5 s of the shove. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a ragdoll from the animated skeleton: a capsule per bone (pelvis, two spine, head, upper and lower limbs; boxes for hands and feet), joint limits (knee and elbow hinge 0 to 140 degrees, hip cone 70 swing and 30 twist, neck 45, spine 25), total mass about 70 kg with no connected pair beyond 10:1, parent-child collisions off. Keep two skeletons: animated (no physics) and ragdoll. Add modes Animated, Ragdoll (copy animated velocities at the switch) and Powered (per-joint PD toward the animated pose, strength 0 to 1). Add get-up: wait until every speed is under 0.3 m/s for 0.5 s, pick the face-up or face-down clip from the chest direction, check ground and capsule clearance, save the final pose, align the movement root to the pelvis without moving the mesh, blend from the saved pose over 0.3 s. Debug view: joint limits and per-bone pose error.

- **Unity:** GameObject > 3D Object > Ragdoll opens the Ragdoll Builder: Auto-Fill needs a Humanoid avatar, and it adds a Rigidbody, Character Joint and collider to each bone. For a powered ragdoll use ConfigurableJoint instead: Rotation Drive Mode Slerp (or X and YZ), Position Spring, Position Damper, Maximum Force, and write Target Rotation in FixedUpdate. Target Rotation is relative to the joint's own frame, the usual bug. Raise Rigidbody.solverIterations on the bones (project defaults: Physics.defaultSolverIterations 6, velocity iterations 1), set Projection Mode to Position and Rotation if joints drift, and raise Rigidbody.maxAngularVelocity (default 7). ArticulationBody has a Spherical joint its manual calls well suited to humanoid limbs, with Stiffness, Damping and Force limit drives.
- **Unreal:** The Physics Asset Editor holds the capsule bodies and constraints. The Physics Constraint Reference gives Swing 1, Swing 2 and Twist Motion (Free, Limited, Locked) with Soft Constraint, Stiffness and Damping, Disable Collision, and Enable Shock Propagation, which Epic suggests for ragdolls. For a pose-following body, add a Physical Animation Profile in the Physics Asset (Epic's starting values 1000, 100, 1000, 100, 0, 0), then call Apply Physical Animation Profile Below on a PhysicalAnimationComponent and Set All Bodies Below Simulate Physics on the bone you want physical (spine_01 in Epic's example). Set the mesh's collision preset so it does not collide with Pawns, or it ejects itself from the capsule. Angular motors on the constraint (Angular Drive Mode, Target Orientation, Strength, Max Force) are the lower-level option.
- **Godot:** Select the Skeleton3D and choose Create Physical Skeleton: you get a PhysicalBoneSimulator3D with one PhysicalBone3D per bone, whose default joint is an unconstrained pin that the manual says leads to crumpling, so set Cone or Hinge per limb and fit the collision shapes. Call physical_bones_start_simulation() on the PhysicalBoneSimulator3D, or pass an array of bone names for a partial ragdoll, and physical_bones_stop_simulation() to end it; the same calls on Skeleton3D are deprecated. The modifier's influence (default 1.0) blends animation and physics. Use physical_bones_add_collision_exception with the character body's RID. Godot has no built-in pose-driving motor, so a powered ragdoll needs your own PD loop.

## Traps

Making connected bodies too different in mass. A light hand on a heavy forearm, or a torso 20 times heavier than a thigh, makes joints stretch and jitter, and more solver iterations only hide it. Leaving the ragdoll bodies free to collide with the character's own movement capsule or with their parent bone, so the body ejects itself or shakes at every joint. Setting joint axes by eye: a joint frame turned 90 degrees gives a knee that bends sideways, so draw the swing and twist limits as a debug view. Driving the motors with a very high gain at a long step, which makes the PD loop itself unstable (keep the motor frequency below half the physics rate, as Jolt's docs state). Switching to ragdoll without copying velocities, so a running character freezes in the air. Choosing the get-up clip from the root direction instead of the chest, or cutting to it in one frame, so the character stands up facing the wrong way or pops.

## Variants

Ways to put physics into a character, from the cheapest to the most ambitious.

- **Passive ragdoll** (2001): Stop the animation and give every bone to the physics engine; joints have angle limits. Hitman built it from Verlet particles and distance constraints. Cost: one body and one joint per bone. Good: Falls and tumbles on any surface with no authored clip.. Watch out: No control: it goes limp and cannot stand up or hold a pose..
- **Partial ragdoll and blend** (common practice): Simulate only some bones, or fade the physics in and out, so a hit shoves the upper body and the legs keep animating. Cost: a passive ragdoll plus a blend weight. Good: Cheap hit reactions with real contact and a way back to animation.. Watch out: The seam between animated and simulated bones needs tuning..
- **Powered ragdoll (joint motors)** (common practice): Each joint has a motor with a spring and a damper that drives the bone toward the animated pose. Cost: one motor per joint, a few more solver iterations. Good: Body follows the animation and yields to the world; strength is one slider.. Watch out: Too stiff and it explodes; too soft and it sags. No balance of its own..
- **Behavior synthesis (Euphoria)** (2006): Simulate the body with muscles and a motor 'nervous system' and synthesise reactions on the fly instead of playing clips. Cost: proprietary middleware and a controller per behavior. Good: Unique stumbles, grabs and falls every time.. Watch out: Hard to art-direct and tune, and closed source..
- **Stable PD tracking** (2011): Compute the PD torque from the next step's state so gains can be very high without exploding. Cost: a small linear solve per character. Good: Stiff, accurate pose tracking at normal game time steps.. Watch out: Needs an articulated-body or reduced-coordinate solver to get the full benefit..
- **Learned controllers (DeepMimic)** (2018): Train a policy with reinforcement learning to imitate motion clips under physics, with balance and recovery learned. Cost: hours of training and a small network at runtime. Good: Robust, balanced motion that recovers from pushes and follows a task.. Watch out: Heavy tooling and little hand control after training..

## In VR

Never move the player's own camera with a ragdoll or a get-up clip: it is a fast way to cause nausea. Ragdoll NPCs and remote avatars freely. For the player's own hands, use physics hands instead of a full-body ragdoll.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Advanced Character Physics](https://www.cs.cmu.edu/afs/cs/academic/class/15462-s13/www/lec_slides/Jakobsen.pdf) (Thomas Jakobsen (IO Interactive), 2001). The Hitman paper behind game ragdolls: bodies as Verlet particles tied by distance constraints, solved by relaxation, giving 'unique death animations' that react to the level. Section 6 extends it to articulated bodies with angle limits.
- [Jolt Physics: Ragdoll.h](https://github.com/jrouwe/JoltPhysics/blob/master/Jolt/Physics/Ragdoll/Ragdoll.h) (Jorrit Rouwe, 2026). A shipping ragdoll API in one header: SetPose and GetPose, DriveToPoseUsingKinematics, DriveToPoseUsingMotors (previous and current pose give the target velocity too), DisableParentChildCollisions, CalculateConstraintPriorities and Stabilize.
- [Jolt Physics documentation: constraint motors](https://jrouwe.github.io/JoltPhysics/#constraint-motors) (Jorrit Rouwe). Defines the motor force as stiffness x position error + damping x velocity error, offers a frequency and damping-ratio form, and warns that a frequency above half the simulation rate is unstable. The numbers to start a powered ragdoll from.
- [Stable Proportional-Derivative Controllers](https://www.cc.gatech.edu/~turk/my_papers/stable_pd.pdf) (Jie Tan, Karen Liu, Greg Turk, 2011). Why high-gain PD joints explode at large steps, and a reformulation that uses the next step's position and velocity so gains can be arbitrarily high. Read it when your motors need to be stiff.
- [SIMBICON: Simple Biped Locomotion Control](https://www.cs.ubc.ca/~van/papers/Simbicon.htm) (KangKang Yin, Kevin Loken, Michiel van de Panne, 2007). A small state machine of target poses, each joint tracking its target with a PD controller, plus balance feedback on the swing hip. The clearest account of how a pose-following body stays on its feet; gains kp = 300 and kd = 30 are given.
- [Creating and applying a Physical Animation Profile](https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-a-physical-animation-profile-in-unreal-engine) (Epic Games, 2026). Epic's own recipe for a powered ragdoll: assign bodies to a profile, start from 1000, 100, 1000, 100, 0, 0, then apply it below a bone together with Set All Bodies Below Simulate Physics.
- [Configurable Joint (Unity manual)](https://docs.unity.com/en-us/engine/current/manual/physics-section/physics-overview/joints-section/create-configurable-joint/class-configurable-joint) (Unity Technologies, 2026). The joint to build a Unity powered ragdoll from: Target Rotation, Rotation Drive Mode, Position Spring, Position Damper, Maximum Force and Projection Mode, with the note that Target Rotation is relative to the attached body.
- [Ragdoll System (Godot manual)](https://docs.godotengine.org/en/stable/tutorials/physics/ragdoll_system.html) (Godot Engine contributors, 2026). Create Physical Skeleton, PhysicalBone3D joints and partial ragdolls with PhysicalBoneSimulator3D, including the default pin joint that 'crumples' until you set cone and hinge limits.
- [Hairibar.Ragdoll: powered ragdolls for Unity](https://github.com/hairibar/Hairibar.Ragdoll) (Aitor Iribar, 2021). A readable open-source powered ragdoll: an animated Target and a physical Ragdoll, forces each step to follow, alpha from physics to animation, and a README listing the real problems (shock stability, collision vibration, snapping on switch) and the fixes.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 12 Animation Systems and Ch. 13 Collision and Rigid Body Dynamics). Places ragdolls between the animation pipeline and the physics engine: how a pose becomes bodies and joints, and how the result is blended back.
- [Architecting Jolt Physics for 'Horizon Forbidden West'](https://gdcvault.com/play/1027891/Canadian-Gaming-Technology-Conferences) (Jorrit Rouwe, 2022). Examine the job structure of a shipped multithreaded physics engine.
- [Diablo 3 Ragdolls](https://media.gdcvault.com/gdc2012/slides/Programming%20Track/Catto_Erin_Diablo%203%20Ragdolls.pdf) (Erin Catto, 2012). Slides 35–40 show how Blizzard handled mismatched joint limits, sampled linear and angular velocities from animation and dealt with limbs caught in terrain.
- [Product: Grand Theft Auto IV Using NaturalMotion's Euphoria](https://www.gamedeveloper.com/game-platforms/product-i-grand-theft-auto-iv-i-using-naturalmotion-s-euphoria) (Brandon Boyer, 2007). NaturalMotion confirmed that Rockstar used Euphoria for interactive character animation in GTA IV. The announcement describes motor control and muscle simulation.
- [Animation Pose Snapshot](https://dev.epicgames.com/documentation/unreal-engine/animation-pose-snapshot-in-unreal-engine) (Epic Games, 2026). Follow the Blueprint example from a simulated fall through a saved pose into a get-up montage. Check which bones the current level of detail captures.

Shipped games:

- **Grand Theft Auto IV**: NaturalMotion confirmed that GTA IV used Euphoria to synthesize character motion at runtime. Try shoving your own character first on a planted foot and then in mid-stride. Watch which foot can catch the fall. [Product: Grand Theft Auto IV Using NaturalMotion's Euphoria](https://www.gamedeveloper.com/game-platforms/product-i-grand-theft-auto-iv-i-using-naturalmotion-s-euphoria)
- **Diablo III**: Blizzard sampled two animation frames to recover each body’s linear and angular velocity. Spin a character through the switch and track a hand to spot any break in its arc. [Diablo 3 Ragdolls](https://media.gdcvault.com/gdc2012/slides/Programming%20Track/Catto_Erin_Diablo%203%20Ragdolls.pdf)
- **Uncharted 4: A Thief's End**: Naughty Dog drove ragdolls with joint motors and a world-space keyframe controller at once, weighted per body, limited how much of the parent's acceleration reached them, and switched scripted profiles from animation events. [Physics Animation in Uncharted 4: A Thief's End](https://www.youtube.com/watch?v=7S-_vuoKgR4)
