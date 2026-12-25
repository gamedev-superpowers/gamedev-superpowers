# Animation retargeting

Also called: retargeting, animation retargeting, motion retargeting, IK Retargeter, IK Rig, Humanoid avatar, Mecanim, Avatar, BoneMap, SkeletonProfileHumanoid, RetargetModifier3D, retarget pose, T-pose, A-pose, Mixamo, foot sliding, foot skate, stride warping, Rest Fixer, bone mapping, Animation Rigging.

One clip, many bodies, feet still on the ground. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/retargeting/

## Symptoms

- retargeted animation makes the arms cross the body
- feet slide or skate after retargeting
- character is in an A-pose but the animation expects a T-pose
- animation from one character looks wrong on a taller or shorter one
- feet sink into the floor on another skeleton

## Use it when

Use retargeting when you buy or capture animation for one rig and need it on several characters of different size: Mixamo or mocap clips onto your own cast, shared locomotion across NPCs, user-made avatars. Do not retarget when one animation set can serve everyone. Give all characters one skeleton and vary the mesh or the bone lengths, which many games do to avoid every retargeting artifact. Do not retarget between bodies so different that a human clip makes no sense (a spider, a horse from a biped), or for contact-heavy actions that must be precise (climbing, prop interactions): re-key those on the target. Bake retargeted clips offline for shipping builds, and keep runtime retargeting for avatars you cannot know in advance.

## Not when

Do not retarget at runtime if you can bake: characters of one family can share a skeleton and differ in mesh and bone scale, which needs no retargeter. Do not expect retargeting to fix poor source animation or to carry a human clip onto a body with very different anatomy; re-author those. If the height difference is under about 10 to 15 percent, scale the character and let foot IK handle the rest.

## Targets and checks

Identity test: retarget a skeleton onto an exact copy and check every bone rotation matches within 0.1 degrees (in 32-bit floats an angle taken from acos cannot resolve less than about 0.04). Rest test: feed the source's rest pose and check the target shows its own rest pose. Scale test: a copy of the rig scaled 1.5x must reproduce the clip with positions scaled 1.5x. Contact test: for frames where the source ankle is planted (speed under 5 cm/s), measure the target ankle's world speed; aim for a mean under 2 cm/s and a maximum under 5 cm/s, and print it with the IK on and off to see the gain. Check that no foot sinks more than 1 cm below the ground, and raise only the left hand to check the sides. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write a retargeter from skeleton S to skeleton T. 1) Bone map: a name table or auto-match for pelvis, spine, neck, head, arms, legs; unmapped bones keep their rest pose and are listed. 2) Retarget pose: put both skeletons in the same reference pose (T or A) and store each bone's global rest rotation. 3) Per frame, root to tip: dWorld = Gs x inverse(GsRest); Gt = dWorld x GtRest; local = inverse(Gt of the parent) x Gt. 4) Pelvis translation x (T hip height / S hip height). 5) Two-bone IK for feet and hands, goal = source contact position x the same ratio, weighted by a contact flag. Debug view: both skeletons side by side, stance foot speed, and an identity test (retarget onto a copy).

- **Unity:** Humanoid avatar: set Animation Type to Humanoid, Avatar Definition Create From This Model, then Configure. The model needs at least 15 bones and should be in a T-stance; Mapping > Automap and Pose > Enforce T-Pose help; Copy From Other Avatar reuses a mapping. Clips are stored relative to the body transform (the mass centre), and the clip inspector's Root Transform options (Bake Into Pose, Based Upon) control root motion. Avatar masks limit which body parts a layer drives. For feet, enable IK Pass on the Animator layer and set positions in OnAnimatorIK, or add a Two Bone IK Constraint from the Animation Rigging package. Generic rigs are not retargeted: their clips only play on the same bone hierarchy.
- **Unreal:** Create an IK Rig per skeleton (retarget chains, Set Pelvis, optional IK goals), then an IK Retargeter asset with source and target IK Rigs. Edit the Retarget Pose: Auto Align offers Align All Bones, Align Selected and Align Selected and Children, with Direction, Local Rotation Axes, Global Rotation Axes or Mesh methods; Snap Character to Ground. FK Chains (5.7 docs): Rotation Mode Interpolated, One to One, One to One Reversed, None; Translation Mode None, Globally Scaled, Absolute, Stretch Bone Length Uniformly, Stretch Bone Length Non-Uniformly, Orient and Scale. Pelvis translation has Scale Horizontal and Scale Vertical; IK goals have Blend to Source. The docs since 5.7 describe an op stack (Pelvis Motion, FK Chains, Run IK Rig, Pin Bones, Stretch Chains, Root Motion and more); older 5.x show similar settings in other panels, so check your version. Retarget Pose From Mesh is the runtime anim node.
- **Godot:** Godot 4: in the advanced import dialog select the Skeleton3D and set Retarget > bone_map to a BoneMap using SkeletonProfileHumanoid (56 bones in the groups Body, Face, LeftHand and RightHand; root_bone Root, scale_base_bone Hips); auto-mapping fills most of it, and mismatches show in red. Rest Fixer: Apply Node Transforms, Normalize Position Tracks (scales position tracks by the Hips height), Overwrite Axis, Fix Silhouette. Remove Tracks: Except Bone Transform, Unimportant Positions, Unmapped Bones. At runtime use RetargetModifier3D and TwoBoneIK3D (SkeletonIK3D is deprecated).

## Traps

Retargeting between a T-pose rig and an A-pose rig without aligning the rest poses: arms hang at 45 degrees off and hands pass through the body. Fix the retarget pose (Unreal's Auto Align) or export both in the same pose. Copying position tracks for every bone, which stretches limbs when proportions differ. Copy only the pelvis or root translation, scaled, and rotations for the rest; Godot's Remove Tracks option Unimportant Positions keeps just Root and Hips. Scaling the pelvis by overall character height instead of hip or leg length, so the stride and the ground height are wrong; Godot's Normalize Position Tracks uses the Hips height for this reason. Hiding foot skate by slowing the clip down instead of using IK or stride warping. Mixing root motion into the pelvis retarget, so the character slides over the ground; keep root motion extraction separate. Leaving extra bones (fingers, twist bones, face, cloth) unmapped without noticing, so they snap to rest.

## Variants

Ways to reuse an animation on another body, from the oldest research to what engines ship.

- **Spacetime constraints** (1998): Solve for a new motion over the whole clip that keeps features such as foot plants as constraints and the shape of the original signal. Cost: an offline optimization per clip. Good: Preserves what matters in the motion for a figure with different segment lengths.. Watch out: Offline and slow; for the same structure with different proportions..
- **Footskate cleanup** (2002): After retargeting or editing, adjust the pose with IK so planted feet are exactly still, with only smooth changes. Cost: a pass of IK per frame. Good: Removes foot skate cheaply and works in real time.. Watch out: Fixes contacts only; does not fix wrong poses..
- **Humanoid avatar mapping (Unity)** (Unity 4): Map your bones to a fixed humanoid set once; any humanoid clip plays on any humanoid avatar, relative to the body transform. Cost: one avatar setup per character. Good: Almost no setup for humanoids; shared clips across the cast.. Watch out: Humanoids only, a T-stance model, and little control over how proportions are handled..
- **IK Rig chain retargeting (Unreal)** (UE 5.0): Describe each skeleton as chains and a pelvis, edit a retarget pose, and set per-chain rotation, translation and IK modes. Cost: an IK Rig per skeleton and one retargeter asset per pair. Good: Works on any skeleton, not only humanoids, with IK goals for feet and hands.. Watch out: More settings to tune per chain..
- **BoneMap and profile (Godot)** (Godot 4): Map bones to a humanoid profile at import, fix rest poses and normalize position tracks, or retarget at runtime with a modifier. Cost: a BoneMap per skeleton. Good: Free, built into the import pipeline; also works at runtime.. Watch out: Humanoid profile; extra bones and unusual rigs need manual work..

## In VR

Headset and controllers give only the head and two hands, so the body is solved by IK from three points, and the avatar must fit the player: scale it to the player's hip height and arm span instead of retargeting body clips, and let IK pin the hands to the controllers. Retarget the clips you play (gestures, emotes) offline into the avatar's skeleton.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [IK Rig Animation Retargeting in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/ik-rig-animation-retargeting-in-unreal-engine) (Epic Games, 2026). The most complete practical guide: an IK Rig per skeleton with retarget chains and a pelvis, an IK Retargeter asset, and editing the Retarget Pose with Auto Align to cancel T-pose versus A-pose differences.
- [Retargeting Operation Stack](https://dev.epicgames.com/documentation/en-us/unreal-engine/retargeting-operation-stack-in-unreal-engine) (Epic Games, 2026). The newer, more explicit structure: ops for Pelvis Motion, FK Chains (rotation and translation modes), Run IK Rig, Pin Bones, Stretch Chains, Pole Vector Alignment and Root Motion, showing each step a retargeter needs.
- [Retarget humanoid animation (Unity manual)](https://docs.unity.com/en-us/engine/current/manual/animation-section/animation-mecanim/avatar-creationand-setup/retargeting) (Unity Technologies, 2026). Unity's Humanoid workflow: set Animation Type to Humanoid, create the avatar from the model in a T-stance, then play the same Animator Controller on another humanoid.
- [Configuring the Avatar (Unity manual)](https://docs.unity.com/en-us/engine/current/manual/assets-and-media/asset-types/models/importing/configuringthe-avatar) (Unity Technologies, 2026). The mapping rules: at least 15 bones, Automap, Enforce T-Pose, the 'Character not in T-Pose' warning, Copy From Other Avatar, and Muscles and Settings.
- [Retargeting 3D Skeletons (Godot manual)](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/retargeting_3d_skeletons.html) (Godot Engine contributors, 2026). Godot's import-time workflow: a BoneMap with SkeletonProfileHumanoid, Remove Tracks options, and the Rest Fixer (Normalize Position Tracks, Overwrite Axis, Fix Silhouette).
- [RetargetModifier3D (Godot class reference)](https://docs.godotengine.org/en/stable/classes/class_retargetmodifier3d.html) (Godot Engine contributors, 2026). Runtime retargeting as a SkeletonModifier3D: a profile, an enable mask for position, rotation and scale, use_global_pose and copy_bone_skin_scale.
- [Retargetting Motion to New Characters](https://graphics.cs.wisc.edu/Papers/1998/Gle98/) (Michael Gleicher, 1998). The foundational paper: adapt a motion to a figure with the same structure but different segment lengths by keeping features such as foot plants as constraints and solving a spacetime problem that keeps the frequency content of the original.
- [Footskate Cleanup for Motion Capture Editing](https://research.cs.wisc.edu/graphics/Gallery/kovar.vol/Cleanup/) (Lucas Kovar, John Schreiner, Michael Gleicher, 2002). Fixes skating after editing or retargeting: it satisfies footplant constraints exactly with smooth changes, needs no nonlinear optimisation, and lets leg length change slightly. The algorithm behind many game foot-lock fixes.
- [Animation Rigging: constraint components](https://docs.unity3d.com/Packages/com.unity.animation.rigging@1.3/manual/ConstraintComponents.html) (Unity Technologies, 2025). The IK constraints you layer on a retargeted pose in Unity: Two Bone IK, Chain IK, Multi-Aim, Override Transform and Damped Transform.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 12 Animation Systems). Covers skeletons, local and global poses, blending and retargeting inside a full animation pipeline, so you can see where retargeting sits in an engine.

Shipped games:

- **The Sims 4**: The talk lists retargeting, inverse kinematics and block models among the team's answers. A useful place to inspect the result is the frame where a hand first touches an object. [Animation Summit: Animation and Customization in 'The Sims 4'](https://www.gdcvault.com/play/1027958)
