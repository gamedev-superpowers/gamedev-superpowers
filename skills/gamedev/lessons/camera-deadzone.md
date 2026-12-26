# Camera deadzone

Also called: dead zone, soft zone, Cinemachine, Framing Transposer, Position Composer, camera follow, camera lag, drag margins, camera smoothing, 2D camera follow, look-ahead, platformer camera.

Let the player move before the camera does. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/camera-deadzone/

## Symptoms

- camera jitters with every small movement
- the background shakes when the player nudges left and right

## Use it when

Use it in side-scrollers and top-down games where the player makes many small moves. Skip it when the player needs to see as far as possible in the direction they face, as in a fast runner; there, push the view ahead of the player instead.

## Not when

Don't use a dead zone in fast runners or any game that needs to look ahead; push the view ahead of the player instead. Don't use it for third-person orbit cameras in 3D (use a spring arm or lag) or for VR cameras. If the picture jitters because the camera updates before the player moves in the frame, fix the update order first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Window size per axis, measured against the jump height and the run speed
- What happens at the edge: push, speed-up zone or a smoothed catch-up
- Drift fix: snap on landing, or re-center slowly inside the window
- Smoothing, and whether it is independent of frame rate
- Level limits and camera regions, which override the window
- Look-ahead, which decides where in the window the character sits
- Pixel snapping, which makes slow camera motion step

## Shipping bar

What a shipped version does that a first working version leaves out: Shipped side-scrollers shape the window around the moves and then fix its drift. Rayman's window is just taller than the jump, so a jump does not move the view and it eases over when the landing is higher. Super Mario World snaps vertically to the platform landed on. Shinobi uses a very tall window and slowly re-centers inside it. Super Mario Bros. starts speeding the camera up at a point about 25% off center, so it is already at the player's speed when they reach the edge.

Signs of the first-try version, to look for in a render or a run:
- The view bobs with every ordinary jump on flat ground
- After climbing, the character stays pinned at the top or side of the window and sees almost nothing that way
- The camera goes from still to full speed in one frame when the player touches the edge
- The window has the same size whatever the jump height and speed of the game

From [Scroll Back: The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers).

## Targets and checks

Turn smoothing and look-ahead off for the first two tests. Move the player randomly by 3 px inside the zone for 120 frames and assert the camera position never changes. Walk the player past each edge and assert the player's screen position stays within 1 px of that edge. Run a scripted walk to every corner of the level and assert, on every frame, that the camera rectangle is inside the level bounds. Repeat at 30 and 144 fps and compare the camera paths. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give the camera a rectangle 25% as wide as the view. Each frame, measure how far the player is past each edge and move the camera by that amount. Then add look-ahead, smoothing and level limits in that order. Use a taller zone for a platformer, so ordinary jumps do not move the view.

- **Unity:** Cinemachine 3: Position Composer, with Dead Zone and Hard Limits (the area between them is the soft zone). Cinemachine 2: Framing Transposer, with Dead Zone and Soft Zone width and height.
- **Unreal:** No 2D deadzone built in; implement in the PlayerCameraManager or camera actor. SpringArm has CameraLagSpeed for smoothing.
- **Godot:** Camera2D drag margins: drag_horizontal_enabled, drag_left_margin, drag_right_margin, etc.

## Traps

Making the zone so wide that the player runs at the edge of the screen and cannot see what is coming. Moving the camera before the player in the frame, which adds one frame of lag and visible shaking. Limiting the target to the level but not the final camera position, so the view still shows the empty area outside. Leaving the camera off center when the player stands still for a long time.

## In VR

The head drives the camera in VR, so a deadzone does not apply to it. It is still useful for third-person VR cameras and for recentring world-locked UI only after the head has turned past a threshold.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Scroll Back: The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers) (Itay Keren, 2015). Taxonomy of 2D camera techniques (camera window, position snapping, platform snapping, lerp smoothing, look-ahead) with GIFs from dozens of games. The written version of the GDC 2015 talk.
- [Math for Game Programmers: Juicing Your Cameras With Math](https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing) (Squirrel Eiserloh, 2016). Smoothing, framing and multi-target cameras that build on a deadzone.
- [Real-Time Cameras](https://www.sciencedirect.com/book/9780123116345/real-time-cameras) (Mark Haigh-Hutchinson, 2009). A whole book on game cameras (3D and 2D): dead zones, damping, collision, look-at.

Shipped games:

- **Tiny Thor**: The horizontal zone lets small moves pass, and it shifts with facing and speed to show more ahead. Vertically the camera waits for the player to land, unless a high jump or long fall crosses one of two panic lines. [Camera Logic in a 2D Platformer](https://www.gamedeveloper.com/design/camera-logic-in-a-2d-platformer)
- **Astro Bot Rescue Mission**: The player's head was the only camera. The viewpoint followed the robot from 1.1 m away at one fixed speed of 1 m/s, and levels were built to make players lean, look up and look down. [Making of ASTRO BOT Rescue Mission: Reinventing Platformers for VR](https://www.youtube.com/watch?v=V4rq3vMxgQ0)
