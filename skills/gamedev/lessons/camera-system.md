# Camera selection and blending

Also called: camera priority, view target, virtual camera.

Choose one view when several cameras want control. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/camera-system/

## Symptoms

- the camera jumps when a cinematic is interrupted
- the view flickers between two cameras
- the camera snaps when switching between aiming and following
- the camera flies through a wall during a transition

## Use it when

Use it as soon as more than one thing wants the camera: following the player, a boss introduction, aiming, a cutscene, a photo mode. With one follow camera and nothing else, a manager is extra code. Engines ship one, so set theirs up before you write your own.

## Not when

Cut between distant rooms where interpolation would travel through scenery.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Who writes the camera: flicker between two views is almost always two scripts writing in the same frame.
- Where the blend starts from: the picture on screen or the old target.
- Update order: a camera that moves before its target trembles, and no blend setting fixes that.
- Blend time or a cut: a long blend across a level shows walls and loses the player.
- Follow damping: a separate matter from choosing the shot. Look there if the camera jerks with one shot active.

## Targets and checks

Interrupt a blend at 50 % and assert the camera moves less than its normal per-frame step on that frame. Register the same shots in reverse order and assert the same winner. Count writers: only one place may set the camera transform, so log a warning when it changes outside the manager. Blend between two shots with a wall between them and assert the player stays visible. Destroy the owner of the active shot and assert the camera returns to follow. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give one manager the only right to write the camera. Shots register with a priority (follow 10, aim 15, scripted 20, cutscene 30); each frame, after movement, pick the highest, and on a tie the one switched on last. Blend from the pose on screen, not from the old shot's target, so an interrupted blend never jumps. Starting blend times: 0.2 to 0.4 s into and out of aiming, 0.5 to 1 s between gameplay shots, 1.5 to 2 s for a reveal, 0 (a cut) when the two views are in different rooms or face opposite ways. Blend position and field of view linearly on a smooth curve and rotation along the shortest arc. After blending, pull the camera in front of walls. Remove a shot when its owner is destroyed.

- **Unity:** Cinemachine 3: CinemachineCamera components with a Priority, and one Cinemachine Brain on the Unity camera that picks and blends them. The default blend is 2 s, long for gameplay: set Custom Blends per pair. Leave Update Method on Smart Update, and stop any other script from moving the main camera. In Cinemachine 2 the component is called CinemachineVirtualCamera.
- **Unreal:** PlayerController::SetViewTargetWithBlend, resolved by PlayerCameraManager. Interrupting a blend restarts it from the old target and jumps, unless you pass bLockOutgoing = true, which holds the picture that was on screen. Put a Camera Component on each shot actor.
- **Godot:** One Camera2D or Camera3D is current per viewport (make_current) and there is no blend between two of them. Keep one real camera and move it between the poses of marker nodes with your own blend, or use the Phantom Camera add-on. On a Camera2D, set process_callback to match how the target moves.

## Traps

A smooth path between clear endpoints can still pass through a wall. Check the blended camera and its line of sight after target selection.

## In VR

Avoid forced view rotation or cinematic travel in a headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Cinemachine Brain component](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineBrain.html) (Unity). How the camera is chosen by priority, when it updates, and how cuts and blends are set per pair.
- [Cameras in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/cameras-in-unreal-engine) (Epic Games). Trace view targets and the camera manager’s final point of view.
- [Camera2D](https://docs.godotengine.org/en/stable/classes/class_camera2d.html) (Godot Engine). Check position smoothing, limits, processing callbacks and reset behavior.
- [Designing and Implementing a Dynamic Camera System](https://web.cs.wpi.edu/~rich/courses/imgd4000-d09/lectures/camera.pdf) (Phil Wilkins (SCEA Santa Monica), 2008, Zones from slide 22, blending from slide 94). A whole designer-driven camera: trigger zones that do not flicker where they overlap, limits on where the player may sit on screen, blends driven by time or position, and cameras on rails.

Shipped games:

- **Baldur's Gate 3**: Put a scene template with standard staging, cameras and later lights between the dialogue file and the timeline, so hand work goes only to the nodes that need something of their own. [Larian Cinematics: A Top-Down Look at Our Bottom-Up Approach in 'Baldur's Gate 3'](https://www.youtube.com/watch?v=MdmY9Mt-vz8)
