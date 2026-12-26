# Third-person camera mistakes

Also called: third person camera, camera collision, occlusion, whiskers, spring arm, line of sight, motion sickness, simulation sickness, camera control, dynamic camera, field of view.

A good camera goes unnoticed: check the ways it gets noticed. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/camera-mistakes/

## Symptoms

- the camera clips through walls
- the camera jumps when I walk past a pole
- the camera fights me when I turn it
- I cannot see where I am going to land
- the camera gets stuck in corners
- the game makes me motion sick
- I get lost after a camera cut

## Use it when

Any 3D game with a camera that follows a character or vehicle. Fixed and first-person cameras avoid most of the list. For choosing between several cameras and blending them, see camera selection; for 2D, the dead zone and look-ahead lessons.

## Not when

Don't add whiskers and hints to a problem a level change or fixed angle solves. Don't build a general constraint solver. Don't override player control to show something unless the view already contains what they need to act.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- camera type: fixed, first person or following
- default distance and height: how often the view is blocked
- avoidance: early turning against moving closer
- occlusion time and damping: jumpiness against hidden character
- input priority and re-center delay: who steers
- follow source: stick direction or actual velocity
- pitch near drops and slopes: judging distance
- field of view: speed feel and sickness
- shake, bob and fast transitions: comfort
- level geometry: the problems the camera never gets

## Shipping bar

What a shipped version does that a first working version leaves out: Obstacles avoided before they block the view, player input never overridden on the axis in use, tagged thin objects allowed to pass in front, level hints for what matters that the player can override, inverted axes and options to reduce motion.

Signs of the first-try version, to look for in a render or a run:
- A single ray that teleports the camera forward
- Auto-rotation that fights the stick
- No invert option
- The camera level while running off a cliff

From [50 Game Camera Mistakes](https://www.youtube.com/watch?v=C7307qRmlMI).

## Targets and checks

Record a path through the worst places (corners, pillars, ledges, slopes, narrow rooms) and replay it after each change: count frames with the character hidden, distance jumps and camera intersections. Watch testers and count manual corrections. Ask about nausea directly and include people who are prone to it. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store the camera as yaw, pitch, distance and offsets around the character, not a free position. Reproduce the failure and name it before changing code: occlusion, fighting the player, losing the way, hidden drop or landing, or sickness. Player input wins on the axes it controls; automatic follow and hints wait a short delay after it. Avoid occlusion early with side casts, fall back to moving closer with a sphere cast, and let tagged thin objects occlude. Follow velocity when the stick is idle, pitch down ahead of drops, pull back to include a nearby target and rotate for a distant one. Keep cuts rare and never remap movement mid-danger. Rank conflicting rules per axis. Add invert, sensitivity, field of view, shake and bob options.

- **Unity:** Cinemachine with the Deoccluder extension (Pull Camera Forward or Preserve Camera Distance, with Minimum Occlusion Time, Damping and Transparent Layers); obstacles need colliders.
- **Unreal:** USpringArmComponent with collision test enabled, its probe size set to cover the near plane, and camera lag tuned; add side traces for early turning.
- **Godot:** SpringArm3D with a shape (or a Camera3D as direct child, which uses the near-plane shape) under a pivot node; add ShapeCast3D or ray casts as whiskers.

## Traps

Snapping forward every time a post crosses the view. A scripted look that grabs control back the moment the stick is released. Turning to face two nearby targets instead of pulling back to show both. The near plane slicing through the character against a wall. No invert option.

## In VR

Never move or rotate the player's view on its own: no auto-follow, shake, bob or field of view changes. Keep head tracking in control and use comfort options for any artificial movement.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [50 Game Camera Mistakes](https://www.youtube.com/watch?v=C7307qRmlMI) (John Nesky (thatgamecompany), 2014, Minutes 11 to 23 on occlusion, 24 to 28 on cuts, 29 to 34 on guidance, 43 to 56 on control and comfort). Fifty failures with a fix for each, from Journey and other games.
- [Cinemachine Deoccluder](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineDeoccluder.html) (Unity). Its strategies and timing settings for keeping the target visible.
- [Using Spring Arm Components](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-spring-arm-components-in-unreal-engine) (Epic Games). The component that shortens the camera boom when geometry is in the way.
- [Third-person camera with spring arm](https://docs.godotengine.org/en/stable/tutorials/3d/spring_arm.html) (Godot Engine). SpringArm3D sweeps a shape each physics frame; why a plain ray is not enough.
- [Scroll Back: The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers) (Itay Keren, 2015). The 2D counterpart: what to show and when to move.
- [Real-Time Cameras](https://www.sciencedirect.com/book/9780123116345/real-time-cameras) (Mark Haigh-Hutchinson, 2009). The book-length treatment of game cameras, which the talk names.

Shipped games:

- **God of War (2018)**: Let only a few enemies attack at once, give each a zone it may stand in instead of one best spot, keep off-screen ones in the quadrant where they were last seen, point to them with arrows and push hit enemies back into view. [Evolving Combat in 'God of War' for a New Perspective](https://www.youtube.com/watch?v=hE5tWF-Ou2k)
