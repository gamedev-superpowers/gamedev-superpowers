# Dot product

Also called: dot product, scalar product, field of view cone, vision cone, backstab check, vector projection, wall sliding, Lambert, half Lambert, cosine similarity.

One number for how much two arrows agree. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/dot-product/

## Symptoms

- enemy sees me while I am standing behind it
- backstab registers from the front
- the view cone is wider or narrower than the debug drawing
- distant enemies spot me but close ones do not
- character sticks to the wall instead of sliding along it
- guard spots me through walls
- player cannot walk away from a wall after touching it
- back side of my characters is flat black
- stealth check fails when I am above or below the guard

## Use it when

Any question about facing: who is behind whom, whether a guard can see you, which side of a doorway you are on, how head-on a crash was. When you need to know which way to turn, use the cross product or atan2. A cone says nothing about walls in between, which takes a raycast.

## Not when

Do not use the dot product alone to steer: its sign says front or back, not left or right. Do not write a custom slide when the engine's character controller already slides.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Normalization: without it the result scales with distance.
- Threshold: the cosine of the half angle sets how wide the cone is.
- Which forward: body, head or eyes give different answers.
- Height: a 3D cone and a flattened one disagree on stairs and ledges.
- Line of sight: the cone ignores walls until a raycast checks them.
- Order of subtraction: reversing it swaps front and back.
- Sign test before sliding: removing outward velocity glues bodies to walls.
- Collision normal: an edge or a noisy mesh gives a normal that jumps.
- Detection delay: instant detection feels unfair even with a correct cone.
- Lighting clamp: negative values darken what another light adds.

## Targets and checks

Place a target straight ahead, behind, and to each side and print the dot: about 1, -1, 0 and 0. Walk a target along the edge of the cone at two distances and check that detection flips at the same angle. Move diagonally into a wall and check the speed along the wall equals the along-wall part of the input, and that walking away is free. Draw the cone and the arrows in the debug view. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Answer facing questions with dot products, not with angles. Take the arrow from observer to target, skip it when its length is near zero, normalize it and dot it with the observer's forward: positive is in front, negative is behind. For a view cone, compare with the cosine of half the cone angle, computed once, after a squared distance check and before a line-of-sight raycast. Flatten out height first when the cone is meant to be horizontal. To slide along a surface, subtract dot(v, n) * n from the velocity only when dot(v, n) is negative. Clamp lighting dot products at 0.

- **Unity:** Vector3.Dot(transform.forward, (target - transform.position).normalized) against Mathf.Cos(halfAngle * Mathf.Deg2Rad). Vector3.ProjectOnPlane(velocity, normal) to slide, after checking the sign of the dot.
- **Unreal:** FVector::DotProduct or the | operator. UKismetMathLibrary::ProjectVectorOnToPlane to slide. AI Perception's sight sense takes a peripheral vision half angle in degrees, measured from forward.
- **Godot:** forward.dot(position.direction_to(target)). velocity.slide(normal) removes the part along the normal, and CharacterBody2D/3D move_and_slide does it for you.

## Traps

Forgetting to normalize, so a far target passes a cone test that a near one fails. Passing degrees to a cosine that wants radians. Using the whole cone angle where the half belongs: a 120 degree view compares with the cosine of 60. Subtracting in the wrong order, which swaps front and back. Removing the wall part of a velocity even when it already points away, which glues things to walls.

## In VR

Use the headset's forward vector for what the player is looking at, and allow a wide cone: eyes move inside the headset without the head.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Math for Game Devs [2022, part 1] • Numbers, Vectors & Dot Product](https://www.youtube.com/watch?v=fjOdtSu4Lm4) (Freya Holmér, 2022, From 137:00 for the dot product, 175:00 for projecting one arrow onto another). Drags two arrows around in a game engine while the number changes, then uses it to project one onto the other.
- [Team Fortress 2: tf_weapon_knife.cpp](https://raw.githubusercontent.com/ValveSoftware/source-sdk-2013/master/src/game/shared/tf/tf_weapon_knife.cpp) (Valve, 2025, IsBehindAndFacingTarget). The backstab rule as shipped: three dot products and three limits you can read in a minute.
- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999, PM_ClipVelocity). A few lines that take away the part of a velocity that points into a surface.
- [Illustrative Rendering in Team Fortress 2](https://steamcdn-a.akamaihd.net/apps/valve/2007/NPAR07_IllustrativeRenderingInTeamFortress2.pdf) (Jason Mitchell, Moby Francke, Dhabih Eng, 2007, Half Lambert). How Valve reshaped the lighting dot product so characters keep their form on the dark side.
- [Advanced vector math](https://docs.godotengine.org/en/stable/tutorials/math/vectors_advanced.html) (Godot contributors, 2026). Takes the dot product one step further, to planes and to asking which side of a wall a point is on.
