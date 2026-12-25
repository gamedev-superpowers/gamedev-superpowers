# Angles and rotation

Also called: atan2, radians, degrees, angle wrapping, shortest rotation, lerp angle, sine and cosine, look at 2D, signed angle, turn rate.

Turn toward a target without spinning the long way round. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/angles-and-rotation/

## Symptoms

- turret spins the long way round when the target passes behind it
- enemy does a full circle when its angle crosses from 359 to 0
- sprite faces 90 degrees off from where it moves
- up and down are mirrored when the enemy looks at the player
- rotation jitters back and forth around the target angle
- I expected 90 and got 1.57
- camera yaw jumps when it passes 180
- turn speed changes with the frame rate
- character snaps to face east when standing on the target

## Use it when

Turrets, enemies that turn to face you, compass needles, clock hands, anything that orbits or swings on one axis. If you only need to know whether something is in front of you, stay with arrows and use the dot product. If the object tumbles freely in 3D, use quaternions.

## Not when

Do not convert two vectors into angles just to compare directions: a dot product does it. Do not keep three Euler angles for an object that turns freely in 3D: use quaternions.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Argument order of atan2: swapping the two mirrors the angle across the diagonal.
- Units: degrees passed as radians point somewhere that looks random.
- Rest direction of the art: a sprite drawn facing up needs a quarter turn of offset.
- Axis convention: y down on the screen reverses which way is positive.
- Wrap range: without it the object takes the long way at the seam.
- Turn speed: how long an enemy takes to face you.
- Step limit: without it the object oscillates around the target.
- Dead zone: small differences that should not move anything.
- Parent rotation: the local angle and the world angle differ by the parent's.
- What turns: the whole body, only the head, or the body after a delay.

## Targets and checks

Assert difference(350, 10) is +20, difference(10, 350) is -20 and difference(0, 180) has size 180. Circle the target around the turret twice, slower than the turret can turn, and check that it never turns more than turnSpeed * dt in a step and never reverses. Put the target exactly on the turret and check the angle does not change. Time a 180 degree turn at 30 and at 144 frames per second: the two must agree within one slow frame. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Turn an object on one axis with one signed angle. Get the wanted angle with atan2(dy, dx) in the engine's own axis convention, add the offset for the way the art faces, and convert between degrees and radians in one place. Take the difference with the engine's shortest-angle function, or mod(diff + 180, 360) - 180 with a mod that never returns a negative. Turn by at most turnSpeed * dt and stop on the target, never past it; 180 degrees per second is a place to start. When the direction to the target has almost no length, keep the old angle. Blend yaw values with the angle-aware lerp, not a plain one.

- **Unity:** Mathf.Atan2(y, x) returns radians, multiply by Mathf.Rad2Deg. Mathf.DeltaAngle gives the shortest difference, Mathf.MoveTowardsAngle turns at a fixed rate and Mathf.LerpAngle blends. Vector3.SignedAngle(from, to, axis) on a ground plane.
- **Unreal:** FMath::FindDeltaAngleDegrees(A1, A2) for the smallest difference. FRotator is in degrees. To blend, UKismetMathLibrary::RLerp (the Lerp (Rotator) node) with bShortestPath on; FMath::LerpRange on rotators does not take the shortest path. UKismetMathLibrary::RInterpTo_Constant turns at a steady rate.
- **Godot:** atan2(y, x) and Vector2.angle() are in radians, with deg_to_rad and rad_to_deg to convert. angle_difference(from, to), rotate_toward(from, to, delta) and lerp_angle(from, to, weight) all handle the wrap.

## Traps

Writing atan2(x, y) when the function wants y first. Passing degrees to a function that expects radians. Blending 350 toward 10 as ordinary numbers. Turning by a fixed step and shaking around the target instead of stopping on it. Forgetting that on screens where y grows downward, a positive angle turns clockwise. Using art drawn facing up as if it faced right.

## In VR

Do not rotate the player's view smoothly from a script unless they chose it; offer snap turns in fixed steps. Headset and stick headings wrap like any other angle, so compare them with the short difference.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Trigonometry • Math for Game Devs [Part 3]](https://www.youtube.com/watch?v=1NLekEd770w) (Freya Holmér, 2020, From 45:00 for the circle and radians, 111:00 for turning an arrow back into an angle). Draws radians, sine, cosine and atan2 on one circle and then moves them around in a game engine.
- [Axes and Angles](https://www.redblobgames.com/coordinates/axes-and-angles) (Amit Patel, 2019). Shows how screens, math class and engines disagree about which way is up and which way angles grow.
- [Quake III Arena: cg_players.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_players.c) (id Software, 2005, CG_SwingAngles and CG_PlayerAngles). How a shipped game makes legs and torso trail behind the head without ever turning the long way.
- [@GlobalScope](https://docs.godotengine.org/en/stable/classes/class_@globalscope.html) (Godot contributors, 2026, atan2, angle_difference, lerp_angle, rotate_toward). The wrap-aware functions side by side, with the odd case of two angles exactly half a turn apart.
- [Mathf.LerpAngle](https://docs.unity3d.com/ScriptReference/Mathf.LerpAngle.html) (Unity Technologies, 2026). One short example of a blend that goes the short way around the circle.
