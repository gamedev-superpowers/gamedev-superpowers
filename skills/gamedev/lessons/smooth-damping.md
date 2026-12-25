# Smooth damping

Also called: lerp smoothing, exponential smoothing, exponential decay, SmoothDamp, half-life, frame rate independent lerp, asymptotic averaging, camera lag, critically damped, FInterpTo, position smoothing.

Chase a moving thing softly, and get the same chase on every screen. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/smooth-damping/

## Symptoms

- camera follow feels different on a 144 Hz monitor
- camera gets sluggish when the frame rate drops
- follow overshoots the player after a lag spike
- camera jitters behind a running character
- camera jerks when the player turns around
- SmoothDamp takes much longer than the smooth time I set
- health bar drains at a different speed on another computer
- the turret gets close to the target but never quite reaches it
- camera glides across the whole level after a respawn

## Use it when

Use it for anything that chases a value that keeps changing: a follow camera, a health bar that drains after a hit, a turret's aim, a name tag, a correction to a networked player. The plain half-life version is enough when a sudden start is fine. Use a critically damped spring when the start has to be soft. For a move with a known start, end and duration, use an easing curve instead. Leave direct input alone, because lag on a mouse or a dragged card reads as a slow game.

## Not when

Do not damp direct input such as mouse look or a dragged item. Do not use it for a move with a fixed end and duration; use an easing curve. Do not drive a physics body by writing a damped position over it. Do not damp away a large error such as a teleport or a bad network position; snap it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Half-life: how long half the gap takes to close, and so how far the follower trails.
- Time base: a fixed share per frame changes with the frame rate.
- Kind of follow: plain smoothing starts at full speed, a critically damped spring starts from rest.
- Update order: following before the target moves adds a frame of lag and can shake.
- Target clock: a target moved by fixed physics steps needs interpolation, or the follower shows the steps.
- Dead zone: how far the target can move before anything follows.
- Look-ahead: aiming in front of the target hides the lag.
- Speed cap: limits how fast the follower chases after a long jump.
- Snap distance: when to stop easing and jump there.
- Separate axes: a slower vertical follow ignores small hops.

## Shipping bar

What a shipped version does that a first working version leaves out: Mushroom 11 changes its camera smoothing with the speed of the player's blob: accurate and jumpy when it moves fast, slow and gentle while the player trims it. It also aims where the pieces are projected to be a few milliseconds later.

Signs of the first-try version, to look for in a render or a run:
- The camera is tighter at 144 fps than at 30
- It kicks when the target reverses
- At top speed the player runs against the edge of the screen
- After a respawn it glides across the level

From [Scroll Back: The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers).

## Targets and checks

With a still target, run 1 s of game time at 30, 60 and 144 fps and assert the remaining gap matches to within rounding, and that it is half after one half-life. With a target at steady speed and a half-life of 0.1 s, the lag at the three rates should agree within about 10%, because the target moves in steps. Feed one 0.5 s frame and assert no overshoot. Feed dt = 0 and assert no NaN. Teleport the target and watch for a long glide. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write one function damp(current, target, halfLife, dt) that returns target + (current - target) * 2^(-dt / halfLife), and use it for every follow that must not overshoot. halfLife is in seconds and above zero: start at 0.1 for a follow camera and 0.05 for aim or interface that must feel direct. Call it after the target has moved in the same frame. Jump straight to the target on teleports, respawns and level loads, and when the gap is too small to see. Where motion must start gently, or the target jumps around, use a critically damped spring that keeps one velocity per follower: the engine's SmoothDamp or CriticallyDampedSmoothing. For angles, damp the shortest difference.

- **Unity:** Mathf.SmoothDamp and Vector3.SmoothDamp keep a velocity you pass by ref; behind a target at steady speed they trail by about speed times smoothTime. Mathf.SmoothDampAngle for angles. Unity's documentation warns that a deltaTime of 0 gives a NaN velocity, so skip the call while paused. Cinemachine's damping is the time to reduce the gap to about 1%. For the plain form, use 1 - Mathf.Exp(-rate * Time.deltaTime) as the lerp share, in LateUpdate.
- **Unreal:** FMath::CriticallyDampedSmoothing keeps a value and its rate, and its smoothing time is the lag behind constant motion. FMath::ExponentialSmoothingApprox is the version without velocity. Both are approximations meant for frame times under half the smoothing time. FInterpTo and VInterpTo take an interp speed: compare them at two frame rates before relying on them. A spring arm has Enable Camera Lag, Camera Lag Speed, a maximum lag distance, and Use Camera Lag Substepping for uneven frame rates.
- **Godot:** Camera2D has position_smoothing_enabled and position_smoothing_speed. Its source blends by speed times the frame time, so keep the speed far below the frame rate. For anything else, lerp(x, target, 1.0 - pow(2.0, -delta / half_life)). Tween is for moves with a fixed end.

## Traps

Using lerp(x, target, 0.1) every frame. Writing lerp(x, target, speed * dt), which is close for small values and jumps past the target when speed * dt goes over 1, unless the lerp clamps. Reading SmoothDamp's smoothTime as the arrival time: with 0.3, about 40% of the gap is still there after 0.3 seconds. Sharing one velocity variable between two followers. Following before the target has moved in that frame. Smoothing angles as plain numbers, so the aim goes the long way around. Smoothing a value that is already smoothed, which adds a second delay.

## In VR

Never put lag on the view that follows the player's head. Damping suits things that follow the head, such as a floating menu, with a dead zone so it holds still while the player reads.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Lerp smoothing is broken](https://www.youtube.com/watch?v=LSNQuFEDOyQ) (Freya Holmér, 2024, From 2:00 for the frame rate problem, 40:00 for half-life). Animates why the usual line depends on frame rate and builds the fix one step at a time.
- [Spring-It-On: The Game Developer's Spring-Roll-Call](https://theorangeduck.com/page/spring-roll-call) (Daniel Holden, 2021, The Exact Damper and The Half-Life). Short code for the half-life version, then the springs that come next.
- [Scroll Back: The Theory and Practice of Cameras in Side-Scrollers](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers) (Itay Keren, 2015, Smoothing, and the Mushroom 11 section). How real side-scrollers smoothed their cameras, including one that changes the amount with the player's speed.
- [Math for Game Programmers: Juicing Your Cameras With Math](https://www.youtube.com/watch?v=tu-Qe66AvtY) (Squirrel Eiserloh, 2016, From 15:40). Shows the lazy follow on a moving character and what turning it up does.
- [Unity C# reference: Mathf.cs](https://raw.githubusercontent.com/Unity-Technologies/UnityCsReference/master/Runtime/Export/Math/Mathf.cs) (Unity Technologies, 2026, SmoothDamp). The few lines inside SmoothDamp, with the overshoot guard and the source it is based on.
- [FMath::CriticallyDampedSmoothing](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/FMath/CriticallyDampedSmoothing) (Epic Games, 2026). Says plainly how far behind a moving target the smoothing time leaves you.
- [Godot source: camera_2d.cpp](https://raw.githubusercontent.com/godotengine/godot/master/scene/2d/camera_2d.cpp) (Godot contributors, 2026, position_smoothing_speed). Shows what the built-in camera smoothing computes each frame.
