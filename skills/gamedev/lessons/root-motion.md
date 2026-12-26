# Root motion and motion warping

Also called: Apply Root Motion, Animator root motion, OnAnimatorMove, in-place animation, root bone motion, root motion extraction, Root Motion Mode, Root Motion from Montages Only, Root Motion Source, Motion Warping (Unreal), Skew Warp, Animator.MatchTarget, Stride Warping, animation-driven movement, foot sliding, foot skate, root_motion_track, RootMotionView.

Choose who moves the character through the world. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/root-motion/

## Symptoms

- feet slide on the ground when the character walks
- animation and collider drift apart
- attack animation should move the character forward but it stays in place
- vault or mantle never lines up with the ledge
- root motion character desyncs or rubber-bands in multiplayer

## Use it when

Use root motion for actions where the exact travel matters: melee attacks with a lunge, rolls, vaults, mantles, climbs, finishers, hit reactions and any move with a contact point you must hit. Add motion warping when the target moves or the distance varies. Keep player locomotion code-driven (an accelerating capsule plus stride warping, blend spaces or motion matching) so input feels instant: a start-up step that takes 12 frames at 30 fps adds 0.4 seconds before the character really moves, and the player feels it. For the feel side, tune the capsule with the acceleration-and-friction lesson and let the animation catch up. Do not use root motion for jump arcs or knockback that physics should own, or for 2D sprites with no skeleton. If the only problem is foot sliding in a walk cycle, match the animation playback rate to the capsule speed before changing who owns the movement.

## Not when

For responsive movement, keep the capsule under code control. Startup delay depends on the clip and transition. Measure it before changing control schemes. Do not use root motion for anything physics should own (jumps, knockback, ragdolls). Do not warp a clip beyond about 0.5 to 1.5 times its authored distance (author a second clip or snap instead), and do not add root motion to multiplayer before you know how your engine replicates it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Who owns the movement at each moment: the clip, the code, or the clip only for part of its length.
- Length and shape of start and stop clips: under root motion they are the input delay.
- Playback rate matched to speed: fixes sliding while code keeps control.
- Warping: bends the clip so that a hand or a foot reaches the real target.
- Clips for more directions and speeds: less correction for each one.
- When the player may leave the clip: early exits return control.
- Networking: movement that comes from a clip has to be predicted and corrected like any other.

## Shipping bar

What a shipped version does that a first working version leaves out: Horizon Zero Dawn marks in each directional start the part where the clip turns the body. Only that part moves the character, which ends in the right direction with less foot sliding, and normal movement code takes over afterwards. Stops driven by the clip took control away on short taps, so the team added single steps and shuffles that a start can turn into at marked moments. For vaults, the clip is stretched to the real obstacle one axis at a time, only inside marked windows so that planted feet do not slide, and the hand is placed exactly on the surface.

Signs of the first-try version, to look for in a render or a run:
- A short tap on the stick plays a full start and a full stop
- Warping runs while both feet are on the ground, so they slide
- A hand lands beside the ledge
- The player cannot steer or cancel until the clip ends

From [Player Traversal Mechanics in the Vast World of Horizon Zero Dawn](https://www.youtube.com/watch?v=LrLHsbTK5bM).

## Targets and checks

Walk a straight 10 m with each method and log the planted foot's world speed during stance: assert it stays under 5 cm/s (root motion should give under 2 cm/s). Log input-to-motion latency, the frames from stick press until the capsule has moved 5 cm: code-driven should start on the first simulation step after the press and cover the 5 cm as fast as its own acceleration allows (about 70 ms at 20 m/s²), and a root-motion start should be reported with its number so you can compare it to your design target of about 100 ms. Test warping with 20 random targets between 0.5 and 1.5 times the authored distance and up to 45 degrees off the axis: assert final position error under 1 cm, yaw error under 1 degree, and the per-frame warp scale within the clamp. In a networked test with 100 ms ping, count server corrections during a root-motion move: it should be zero in normal play, and the final client and server positions should differ by under 2 cm. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Put two characters side by side playing the same walk. One is in-place with code-driven speed, the other uses root motion. Extract the root delta each frame as inverse(rootPrev) * rootNow, in the root's local space, handle the loop wrap (end - prev, then first - start), and zero the root bone so the mesh stays on the capsule. Feed delta / dt to the character mover as a desired velocity so collision and slopes still apply. Add motion warping: a clip window [t0, t1] with a named target, and, before the character moves, turn and scale the root delta so that what is left of the clip ends on the target (scale = distance left / clip travel left, both measured before this step, clamped to 0.5 to 1.5), with the yaw spread over the window. Debug view: capsule path, root bone path, planted-foot speed, and the warp scale over time.

- **Unity:** Animator > Apply Root Motion (Animator.applyRootMotion): the Animator moves the GameObject by the root delta each frame. To route it through a CharacterController or Rigidbody, implement OnAnimatorMove() on the same GameObject as the Animator and apply animator.deltaPosition and deltaRotation yourself; this replaces the automatic move, and it runs after the state machine and before OnAnimatorIK. Clip import settings (Root Transform Rotation, Position (Y), Position (XZ), Bake Into Pose, Based Upon) decide what counts as root motion. Animator.MatchTarget moves a body part to a position over a normalized time window on humanoid clips, the built-in warp. Nothing replicates animator root motion for you.
- **Unreal:** Enable Root Motion on each sequence or montage, then pick Root Motion Mode in the Animation Blueprint Class Defaults: No Root Motion Extraction, Ignore Root Motion, Root Motion from Everything or Root Motion from Montages Only. The last two move the graph update to the game thread. Enable the Motion Warping plugin, add the Motion Warping component, put a Motion Warping notify state (Skew Warp or Scale) in the montage, give it a Warp Target Name and call Add or Update Warp Target from Blueprint. The Character Movement Component replicates root motion from montages and from Root Motion Sources, and root motion overrides normal movement physics while it plays. Pose Warping (Stride and Orientation Warping, Animation Warping plugin) keeps locomotion in the code-driven family.
- **Godot:** AnimationMixer.root_motion_track (set it on the AnimationTree) names the root bone's position, rotation or scale track. The track is cancelled visually, and you read get_root_motion_position(), get_root_motion_rotation() and get_root_motion_scale() every frame, then apply them to a CharacterBody3D (divide by delta for a velocity and call move_and_slide). root_motion_local changes how translation is extracted before blending, and the RootMotionView node draws the motion. There is no built-in motion warping node.

## Traps

Moving the character by the root delta directly instead of through the character mover, so it walks through walls and ignores slopes. Forgetting the loop wrap, so the character snaps back once per cycle. Leaving root travel on the root bone and also applying it to the capsule, so the mesh runs ahead of its collider or moves twice as far. Warping the whole clip instead of the travel window, which stretches the anticipation and the strike, and not clamping the warp scale, so a far target produces a lunge that skates. Blending root-motion clips without blending their deltas with the same weights and a shared normalized time. Playing root motion in a networked game on the client alone: the server never sees the same movement and keeps correcting the owner.

## Keeping a planted foot still

For in-place locomotion, read the export notes or measure the source clips before guessing a speed. For each gait, divide distance per loop by loop duration (frames / fps). Choose walk or run near its natural speed and set playback to actual horizontal distance traveled per second divided by that speed. Switch back at a slightly lower threshold to avoid chatter. Reset the rate outside locomotion. A faster walk cannot cover every sprint.

Match contact phase across a switch. Mark left and right foot strikes in both clips and start the incoming clip the same fraction of the way between matching strikes. Starting every blend at frame zero can put both feet in the air. If feet still float only on slopes, raycast under each foot, lower the pelvis to keep the lower contact in reach and blend a two-bone IK target onto each hit during stance.

## Variants

Who decides how far the character moves, and how the two sides are made to agree. Rows run from fully code-driven to fully data-driven, with the correction methods between them.

- **In-place clip, code speed** (1990s): The root stays still and code moves the capsule; the playback rate is matched to the speed. Cost: Cheapest: no extraction, no root bone data.. Good: Instant response and full control of speed, turning and acceleration.. Watch out: Feet slide whenever code speed and clip stride disagree..
- **Root motion** (1990s): The clip's root travel is extracted each frame and drives the capsule through the mover. Cost: Cheap per frame, but in Unreal moves the graph update to the game thread.. Good: Feet plant, exact lunges, vaults and rolls, no tuning of speed constants.. Watch out: The capsule obeys the clip, so start-ups and stops cost input latency; harder to network..
- **Motion warping** (1995): Scale or skew the root delta inside a marked window so the clip ends exactly on a target. Cost: Cheap: a scale and a rotation per frame.. Good: One mantle or attack clip fits many distances and targets.. Watch out: Looks wrong beyond roughly 0.5 to 1.5 times the authored distance..
- **Stride and orientation warping** (2020s): Keep the capsule code-driven and change the pose: stretch the stride and twist the legs to the capsule's speed and direction. Cost: Cheap: IK on legs and a spine twist per frame.. Good: Fills gaps in animation coverage and kills most foot sliding without touching input feel.. Watch out: Visible stretching if pushed too far; the clips need root motion data to read the speed from..
- **Damped adjustment** (2021): Let capsule and character move on their own and pull the character toward the capsule with a half-life damper, limited by the character's velocity. Cost: Cheap: one damper for position and one for rotation.. Good: Keeps responsiveness and avoids snapping; tunable per axis.. Watch out: Some foot sliding remains, and the two half-lives need tuning..

## In VR

Never let root motion move the local player's camera or tracking origin. The headset owns the head; apply root motion, if at all, to a remote or third-person avatar body, or you move the world under the player and cause sickness.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Code vs Data Driven Displacement](https://theorangeduck.com/page/code-vs-data-driven-displacement) (Daniel Holden, 2021). The best explanation of the trade-off: a code-driven simulation object against the data-driven character, and the options (sync, adjust, clamp, foot lock) with working code and a web demo.
- [Motion warping](https://doi.org/10.1145/218380.218422) (Andrew Witkin, Zoran Popovic, 1995). The original idea: edit a clip with a small set of warped constraints so it still looks like itself but hits new targets. Every engine's motion warping descends from it.
- [Footskate Cleanup for Motion Capture Editing](https://research.cs.wisc.edu/graphics/Gallery/kovar.vol/Cleanup/) (Lucas Kovar, John Schreiner, Michael Gleicher, 2002). Why feet slide when clips are edited or driven by code, and a method to detect contacts and pin the feet again.
- [Root Motion in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/root-motion-in-unreal-engine) (Epic Games, 2026). Enable Root Motion, Root Lock options and the Root Motion Mode choices, and a warning that the graph update moves to the game thread.
- [Motion Warping in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine) (Epic Games, 2026). The Motion Warping component, warp windows in montages (Skew Warp, Scale) and a worked punch example that warps to a target point.
- [Understanding Networked Movement in the Character Movement Component](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-networked-movement-in-the-character-movement-component-for-unreal-engine) (Epic Games, 2026). How montage root motion and Root Motion Sources travel through saved moves and corrections, and the warning that you must make sure the montages play on every machine.
- [How Root Motion works](https://docs.unity3d.com/6000.0/Documentation/Manual/RootMotion.html) (Unity, 2026). Body transform versus root transform, and what Bake Into Pose and Based Upon change in the clip settings.
- [Using AnimationTree: Root motion](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html) (Godot Engine, 2026). Pick a root bone track, then read position, rotation and scale deltas from the AnimationTree each frame.
- [Pose Warping in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/pose-warping-in-unreal-engine) (Epic Games, 2026). Orientation Warping and Stride Warping change the pose to match the capsule, the middle path between in-place and fully data-driven movement.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 12 Animation Systems). How engines extract and apply the root transform and where the animation update sits relative to physics.
- [Player Traversal Mechanics in the Vast World of Horizon Zero Dawn](https://www.youtube.com/watch?v=LrLHsbTK5bM) (Paul van Grinsven (Guerrilla), 2017, Minutes 8 to 12 on starts and stops, 22 to 28 on warping). Which part of a movement belongs to the clip and which to the code in a shipped game.

Shipped games:

- **Gears of War 4**: The Coalition introduced warp points. They let the team describe where an action has to meet its surroundings and adjust the motion to reach that location. [Motion Warping in 'Gears of War 4': Doing More with Less](https://www.gdcvault.com/play/1024219/Motion-Warping-in-Gears-of)
- **Just Cause 3**: Play the animation for the look, but pull its root movement out and correct it part by part: turn, direction and speed each from the clip or from the game. [Realizing Responsive High Fidelity Character Movement in Just Cause 3](https://www.youtube.com/watch?v=4Go_hzVhh90)
