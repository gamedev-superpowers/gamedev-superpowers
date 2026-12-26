# Coordinate spaces

Also called: model matrix, local to world, view matrix, socket transform.

The same point, counted from the robot, the level or the camera. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/coordinate-spaces/

## Symptoms

- attached effects drift on turns
- a socket moves twice with its parent
- effect trails one frame behind the hand
- effect spawns at the world origin

## Not when

Keep an effect parented locally if no world query needs the position.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Space of the stored offset: a world-space offset ignores every turn of the parent.
- Update order: reading the bone before animation gives last frame's position.
- Number of parents: a parented effect that also copies the position moves twice.
- Non-uniform scale on a parent: it skews and stretches everything below it.
- Particle simulation space: local particles follow the hand, world ones stay behind it.

## Targets and checks

Rotate the parent 90°, move it 2 m, then move only the camera. The distance between the effect and the socket must stay under 0.001 m in all three steps, and the camera move must not change either world position. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store the attach point in the bone's local space. After animation has updated this frame, multiply it by the bone's world transform once. Apply translation to positions and leave it out for directions. Take world to view with the inverse of the camera transform, then project. Either parent the effect to the bone or copy its world position every frame, never both.

- **Unity:** Parent to the bone (Animator.GetBoneTransform on a humanoid). TransformPoint for a position, TransformDirection for a direction. Read bones in LateUpdate, after animation.
- **Unreal:** AttachToComponent with a socket name, or GetSocketTransform(Name, RTS_World). Read it after the mesh has ticked (AddTickPrerequisiteComponent), or the value is one frame old.
- **Godot:** A BoneAttachment3D with bone_name set follows an animated bone. Use Node3D.to_global for a point and global_basis * v for a direction.

## Traps

A rigged hand can move relative to the body. Use the animated bone or socket transform. For a point on deforming cloth, several bones may contribute through skinning.

## In VR

Share one world anchor and project it per eye.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [WebGL model view projection](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_model_view_projection) (MDN contributors). Follow one vertex through a working WebGL example.
- [Transformations](https://pbr-book.org/4ed/Geometry_and_Transformations/Transformations) (Pharr, Jakob and Humphreys). Check inverse transforms and the distinction between points and vectors.
- [Transform3D](https://docs.godotengine.org/en/stable/classes/class_transform3d.html) (Godot contributors). Compare composing in local and parent coordinates.
- [Math for Game Programmers: Understanding Homogeneous Coordinates](https://www.youtube.com/watch?v=o1n02xKP138) (Squirrel Eiserloh (SMU Guildhall), 2015, From 16:00 for perspective and clip space). Builds the fourth coordinate from 2D pictures: why directions carry w = 0 and positions w = 1, and how a perspective matrix just puts depth in w so the later divide shrinks what is far.
