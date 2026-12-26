# Animation blending and IK

Also called: blend tree, blend space, inverse kinematics, foot IK, foot placement, two bone IK, FABRIK, Animation Rigging, Control Rig, AnimationTree, foot sliding.

Feet that land on the ground. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/animation-blending-ik/

## Symptoms

- feet float or sink on stairs and slopes
- character pops between walk and run
- feet slide while walking
- hands do not touch the weapon grip

## Use it when

Blending for every locomotion set and for transitions between actions. Foot IK for any character that walks on uneven ground; hand IK for holding weapons with two hands and touching handles or walls.

## Not when

Do not add foot IK for flat ground, a side-view or top-down camera where feet are small or hidden, or characters far from the camera. Each foot costs a raycast and a solve every frame, so limit it by distance or significance for crowds rather than running it for 100 NPCs. Do not blend clips whose footfalls do not line up by lengthening the blend; fix the clips or sync them by normalized time. The signal that you need IK is feet floating or sinking on stairs and slopes.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Speed of the clip against speed of the character: most foot sliding starts here, not in the IK.
- Foot timing between clips: a blend of a left step and a right step crosses the legs.
- Length of the transition: short feels quick, long hides the change and adds delay.
- How a transition is made: a crossfade evaluates two animations, and inertialization evaluates one.
- Smoothing of the ground height: raw raycasts make the hips shake on stairs.
- Pelvis height: without it the lower leg stretches or the other foot floats.
- When IK is on: off in the air, and faded in as the foot plants.
- Shape of the collision: a smooth ramp over the stairs changes what the rays hit.

## Shipping bar

What a shipped version does that a first working version leaves out: Gears of War replaced most crossfades with inertialization. When the state changes, only the new animation runs. The difference in pose and speed from the old one is stored for each joint and faded out along a curve, so the old animation is no longer evaluated and the motion keeps its momentum. The curve is limited so that a joint never goes past the target pose, and the transition is shortened if it would.

Signs of the first-try version, to look for in a render or a run:
- Movement slows down and speeds up again in the middle of a transition
- A fast transition swings a weapon through the body
- Both animations are evaluated for the whole blend on every character
- The hips jump by a full step on stairs

From [Inertialization: High-Performance Animation Transitions in 'Gears of War'](https://www.gdcvault.com/play/1025331/Inertialization-High-Performance-Animation).

## Targets and checks

Walk a test course with stairs, a 30 degree slope and flat ground. Log the gap between each planted foot and the ground and assert it is under about 2 cm, the planted foot's world speed is under about 5 cm/s, and the pelvis height changes smoothly (no frame-to-frame jump above a small threshold). Sweep speed from walk to run and assert footfall phases of the blended clips differ by under about 0.05 of a cycle. Assert IK weight is zero while airborne. Measure IK cost per character at 50 characters. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Drive locomotion with a 1D or 2D blend space on speed (and direction), with clips that share foot timing (synchronized by normalized time); on top, run two-bone foot IK: raycast from above each foot to the ground, set the IK target to hit point + foot height and align to the hit normal, lower the pelvis by the larger foot offset, and fade IK weight out when the foot is in the air or the character is moving fast.

- **Unity:** Animator blend trees; Animator IK pass (OnAnimatorIK, SetIKPosition) or the Animation Rigging package (Two Bone IK constraint).
- **Unreal:** Blend Spaces and the AnimGraph; Control Rig or Leg IK / Two Bone IK nodes; IK Rig for retargeting.
- **Godot:** AnimationTree with BlendSpace1D/2D; IKModifier3D nodes since 4.6 (TwoBoneIK3D for legs and arms, plus ChainIK3D, FABRIK3D and others); SkeletonIK3D is deprecated.

## Traps

Blending clips with different stride timing (feet cross and slide). Raycasting from the animated foot, which is already under the ground. Forgetting to lower the pelvis, so one leg over-stretches. Running foot IK at full weight while jumping. No damping, so the feet jitter on noisy collision.

## In VR

Full-body avatars are driven by IK from the head and hands (and estimated legs); use the same foot IK for remote avatars, and never let IK move the local player's camera.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [FABRIK: A fast, iterative solver for the Inverse Kinematics problem](http://www.andreasaristidou.com/publications/papers/FABRIK.pdf) (Andreas Aristidou, Joan Lasenby, 2011). A simple, fast IK solver for chains, widely used for feet, hands and spines in games.
- [Motion graphs](https://doi.org/10.1145/566654.566605) (Lucas Kovar, Michael Gleicher, Frédéric Pighin, 2002). Blending and transitioning between captured clips; the groundwork for blend trees and motion matching.
- [Motion Matching and The Road to Next-Gen Animation](https://www.gdcvault.com/play/1023280/Motion-Matching-and-The-Road) (Simon Clavet (Ubisoft Montreal), 2016). Where blend trees run out and how searching a pose database replaces them.
- [Blend Trees](https://docs.unity3d.com/Manual/class-BlendTree.html) (Unity, 2024). 1D and 2D blend trees, threshold setup and foot-timing considerations.
- [Half-Life SDK: StudioModelRenderer.cpp](https://github.com/ValveSoftware/halflife/blob/master/cl_dll/StudioModelRenderer.cpp) (Valve, 1999). Skeletal models: bones set up per frame, with StudioSlerpBones blending two animations by spherical interpolation of bone rotations.
- [Faceposer](https://developer.valvesoftware.com/wiki/Faceposer) (Valve, 2026). Valve's tool for authoring HL2's facial animation and choreographed scenes: phoneme-driven lip sync blended with FACS-style expressions.
- [FABRIK Animation Blueprint in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/fabrik-animation-blueprint-in-unreal-engine) (Epic Games). Compare precision, chain roots and iteration caps.
- [Inertialization: High-Performance Animation Transitions in 'Gears of War'](https://www.gdcvault.com/play/1025331/Inertialization-High-Performance-Animation) (David Bollo (Microsoft), 2018). Why a transition does not need two sets of clips, and the curve that carries the old motion into the new pose. The method in the long read.
- [Skinning with Dual Quaternions](https://users.cs.utah.edu/~ladislav/kavan07skinning/kavan07skinning.html) (Ladislav Kavan, Steven Collins, Jiří Žára, Carol O'Sullivan, 2007). The skinning method that keeps a twisted wrist from collapsing, with the paper and sample code.

Shipped games:

- **For Honor**: Searching a large mocap database every frame for the best-matching pose replaced hand-built blend trees and stayed responsive to input. [Motion Matching and The Road to Next-Gen Animation](https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road)
- **Half-Life (1998)**: Quake animated models by storing every vertex for every frame. Half-Life switched to skeletal models, so animations could be blended (e.g. aim while walking) and mouths could move with speech, using far less memory. [Half-Life SDK: StudioModelRenderer.cpp](https://github.com/ValveSoftware/halflife/blob/master/cl_dll/StudioModelRenderer.cpp)
- **Just Cause 3**: Play the animation for the look, but pull its root movement out and correct it part by part: turn, direction and speed each from the clip or from the game. [Realizing Responsive High Fidelity Character Movement in Just Cause 3](https://www.youtube.com/watch?v=4Go_hzVhh90)
