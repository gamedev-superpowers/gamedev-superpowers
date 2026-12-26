# Active ragdolls

Also called: active ragdoll, powered ragdoll, physical animation, joint motors, PD control, NaturalMotion, Euphoria, GTA IV, GTA 4, Grand Theft Auto IV.

Why a bent arm yields to a shove and springs back. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/active-ragdolls/

## Symptoms

- active ragdoll vibrates while holding a pose
- powered limbs lag behind the target pose
- character collapses even with strong joint motors

## Use it when

Use motors for characters that must keep reaching, carrying or bracing while colliding with the scene. For a permanent knockout, let the joints go limp.

## Not when

Skip motors for a body that stays limp. Use a short additive clip for a repeatable flinch without contact.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Motor frequency against the step rate: above half the step rate the joint shakes at any damping
- Damping ratio: below 1 the limb swings around its pose
- Mass and inertia ratio between linked bodies: past about 10:1 the solver shakes whatever the gains are
- Collision between neighboring bodies: overlapping capsules push each other every step
- Joint limits: a target pose outside a limit makes the motor fight the limit
- Target velocity: without it the limb always trails a moving pose
- Foot support and balance: strong joints do not keep a body upright

## Targets and checks

Lock the base for the motor test. Hold a bent elbow, shove the wrist and log peak error, time back within 5 degrees (under 0.5 s at full strength) and steps at the torque cap (none while the arm is only holding the pose). Repeat at 60 and 120 physics steps per second. With strength zero, measure zero drive torque. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep an animation target separate from the simulated rig. At each fixed step compute the shortest rotation error in the joint frame and the difference between desired and measured relative angular velocities. Apply bounded equal and opposite torques. Set the gains from a frequency and a damping ratio rather than by hand: kp = I * (2πf)² and kd = 2 * ζ * I * 2πf, with I the inertia the joint has to turn. Start at f = 8 Hz and ζ = 1 for a body that yields. At 60 steps per second 20 Hz is already stiff, and above half the step rate the motor is unstable. Lower the inertia ratio between linked bodies before you raise the gains. Expose strength and damping. Show the target skeleton and average angle error. Make any pelvis support independently switchable.

- **Unity:** Convert the target into the ConfigurableJoint drive frame using its rest rotation and axes. Set a finite maximum force on the rotation drive. Sample targets on the physics clock.
- **Unreal:** Assign a Physical Animation Profile in the Physics Asset and apply it below the selected bone. Check simulated bodies and capsule collision filtering before increasing strength.
- **Godot:** Keep an animated Skeleton3D as a target. Read each PhysicalBone3D transform in the same joint frame and apply equal and opposite torque impulses scaled by the physics step to dynamic partners.

## Traps

A joint can hit its target while the whole body tips over. Check floor contacts and support before raising drive strength. Mixing a world-space target with a parent-relative angle makes the elbow twist when the character turns. A motor that reads its own output as the target loses the original pose.

## In VR

Limit motor impulses near tracked hands. Keep camera motion independent of any simulated head.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Jolt Physics: Ragdoll.h](https://github.com/jrouwe/JoltPhysics/blob/master/Jolt/Physics/Ragdoll/Ragdoll.h) (Jorrit Rouwe, 2026). A shipping ragdoll API in one header: SetPose and GetPose, DriveToPoseUsingKinematics, DriveToPoseUsingMotors (previous and current pose give the target velocity too), DisableParentChildCollisions, CalculateConstraintPriorities and Stabilize.
- [Jolt Physics documentation: constraint motors](https://jrouwe.github.io/JoltPhysics/#constraint-motors) (Jorrit Rouwe). Defines the motor force as stiffness x position error + damping x velocity error, offers a frequency and damping-ratio form, and warns that a frequency above half the simulation rate is unstable. The numbers to start a powered ragdoll from.
- [Stable Proportional-Derivative Controllers](https://www.cc.gatech.edu/~turk/my_papers/stable_pd.pdf) (Jie Tan, Karen Liu, Greg Turk, 2011). Why high-gain PD joints explode at large steps, and a reformulation that uses the next step's position and velocity so gains can be arbitrarily high. Read it when your motors need to be stiff.
- [Physics Driven Ragdolls and Animation at EA: From Sports to Star Wars](https://www.gdcvault.com/play/1025210/Physics-Driven-Ragdolls-and-Animation) (Jalpesh Sachania, 2018). Frostbite’s production tradeoffs for following animation, responding to collisions and sending feedback to the animation system.
- [Product: Grand Theft Auto IV Using NaturalMotion's Euphoria](https://www.gamedeveloper.com/game-platforms/product-i-grand-theft-auto-iv-i-using-naturalmotion-s-euphoria) (Brandon Boyer, 2007). NaturalMotion confirmed that Rockstar used Euphoria for interactive character animation in GTA IV. The announcement describes motor control and muscle simulation.
- [Creating and applying a Physical Animation Profile](https://dev.epicgames.com/documentation/en-us/unreal-engine/creating-a-physical-animation-profile-in-unreal-engine) (Epic Games, 2026). Epic's own recipe for a powered ragdoll: assign bodies to a profile, start from 1000, 100, 1000, 100, 0, 0, then apply it below a bone together with Set All Bodies Below Simulate Physics.
- [Configurable Joint (Unity manual)](https://docs.unity.com/en-us/engine/current/manual/physics-section/physics-overview/joints-section/create-configurable-joint/class-configurable-joint) (Unity Technologies, 2026). The joint to build a Unity powered ragdoll from: Target Rotation, Rotation Drive Mode, Position Spring, Position Damper, Maximum Force and Projection Mode, with the note that Target Rotation is relative to the attached body.
- [Hairibar.Ragdoll: powered ragdolls for Unity](https://github.com/hairibar/Hairibar.Ragdoll) (Aitor Iribar, 2021). A readable open-source powered ragdoll: an animated Target and a physical Ragdoll, forces each step to follow, alpha from physics to animation, and a README listing the real problems (shock stability, collision vibration, snapping on switch) and the fixes.

Shipped games:

- **Grand Theft Auto IV**: NaturalMotion confirmed that GTA IV used Euphoria to synthesize character motion at runtime. Try shoving your own character first on a planted foot and then in mid-stride. Watch which foot can catch the fall. [Product: Grand Theft Auto IV Using NaturalMotion's Euphoria](https://www.gamedeveloper.com/game-platforms/product-i-grand-theft-auto-iv-i-using-naturalmotion-s-euphoria)
- **Uncharted 4: A Thief's End**: Naughty Dog drove ragdolls with joint motors and a world-space keyframe controller at once, weighted per body, limited how much of the parent's acceleration reached them, and switched scripted profiles from animation events. [Physics Animation in Uncharted 4: A Thief's End](https://www.youtube.com/watch?v=7S-_vuoKgR4)
