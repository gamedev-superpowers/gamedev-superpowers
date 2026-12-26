# Slopes and stairs

Also called: slope handling, ground snapping, floor snap, step up, step offset, max slope angle, walkable floor, height array, slope tiles, stair stepping, bumpy ground.

Stay on the ramp going down, and walk up the curb. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/slopes-and-stairs/

## Symptoms

- my character bounces when walking down a slope
- the player can't jump while on a ramp
- the character stops at tiny bumps and curbs
- the player slides down slopes while standing still
- walking uphill is faster or slower than I want
- the character climbs walls that are too steep
- stairs make the camera jerk
- the player catches at the top of a slope
- my character floats above the slope on one side

## Use it when

Use height tables when a 2D level is built from tiles and needs ramps. Use a maximum slope, a snap and a step height in any 3D character controller. When stairs are only scenery, put a smooth ramp collider under them and skip the step code.

## Not when

Don't write step and snap code when a ramp collider under the stairs does the job or when the engine's controller already has these settings. Don't snap in games built on flying off hills, such as racing or skating, without a speed limit for it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Snap distance: hopping downhill against sticking to ledges
- Maximum walkable angle: what counts as floor and what counts as wall
- Speed rule on slopes: along the surface, horizontal or changed by gravity
- Step height: which curbs are walked over and which need a jump
- Camera smoothing: whether stairs jolt the view
- Sample point under the body: sinking or floating on inclines
- Tiles next to a slope: snagging at the top or bottom
- Body shape: a capsule or sphere rides up edges that stop a box
- Ride height and spring: how many bumps are swallowed and how floaty it feels
- Stop on slope: creeping while idle

## Shipping bar

What a shipped version does that a first working version leaves out: Quake III Arena retries a blocked move from up to 18 units higher and pushes the player back down, then blends the camera's height over 200 milliseconds so stairs do not jerk the view.

Signs of the first-try version, to look for in a render or a run:
- The view snaps up with every stair
- The character hops down a ramp and replays the landing
- A sprint stops dead at a curb

From [Quake III Arena bg_slidemove.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/bg_slidemove.c).

## Targets and checks

Run down the steepest ramp at top speed and assert the body stays grounded on every tick. Jump from the ramp, both ways, and assert it leaves the ground. Drop onto each slope from many heights at the fastest fall speed and 30 updates per second, and assert it never ends below the surface. Stand still on each slope for 10 seconds and assert no movement. Walk into curbs just below and just above the step height. Run off a ledge and assert there is no snap. Record the camera height while climbing stairs and check it has no jumps. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make a character stay on ramps and walk up small steps. Treat a surface as floor when its angle is at most 45 degrees. While grounded and not jumping, after the horizontal move look down by at least speed times step time times the slope's rise over run (rounded up to a whole pixel when heights are stored per column), and place the feet on the floor found. When falling, search from where the feet were before the step. Never snap while moving upward. For steps, when the move is blocked, retry it from one step height higher, then move down by the same amount, and accept the result only if it lands on floor; start at 0.3 m for a 2 m character. Choose and state one speed rule: constant along the surface, constant horizontally, or changed by the slope. Ease the camera height over each step.

- **Unity:** CharacterController has Slope Limit in degrees and Step Offset in meters (the manual suggests 0.1 to 0.4 for a 2 m character). Keep it on ramps going down with a downward move or cast of your own.
- **Unreal:** CharacterMovementComponent has Walkable Floor Angle (about 45 degrees by default), Max Step Height and Maintain Horizontal Ground Velocity. A physics body can override the walkable slope for itself.
- **Godot:** CharacterBody2D and 3D have floor_max_angle (45 degrees), floor_snap_length, floor_constant_speed and floor_stop_on_slope. In 3D a SeparationRayShape3D can lift a body onto stairs.

## Traps

A snap shorter than the drop in one step, which brings the hopping back. Looking for the ramp only near the new position, so a fast fall ends up underneath it. Snapping while rising, so the jump never leaves the ground. Letting a full tile at the top of a ramp catch the body before the feet get there. Measuring the ground at a corner of the box, so the hero floats on one side of the hill. Letting an idle character creep down a slope. Moving the camera up each stair in a single frame.

## In VR

A step taken in one frame moves the whole view at once. Smooth the eye height over a short time or walk on ramp colliders under the stairs, and never tilt the horizon with the ground.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The guide to implementing 2D platformers](http://higherorderfun.com/blog/2012/05/20/the-guide-to-implementing-2d-platformers/) (Rodrigo Monteiro (Higher-Order Fun), 2012, Slopes). Slope tiles step by step, including the tiles that snag you and the gravity needed to stay on the ramp.
- [Basic 2D Platformer Physics, Part 7: Slopes Groundwork](https://code.tutsplus.com/basic-2d-platformer-physics-part-7-slopes-groundwork--cms-28472t) (Tuts+). Height tables for several tile shapes and how to turn them into collision offsets.
- [Quake III Arena bg_slidemove.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/bg_slidemove.c) (id Software, PM_StepSlideMove). The step-up in a shipped shooter, short enough to read in a minute.
- [Quake III Arena cg_view.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/cgame/cg_view.c) (id Software, 1999, CG_StepOffset). The few lines that hide each stair step from the camera.
- [Making A Physics Based Character Controller In Unity (for Very Very Valet)](https://www.youtube.com/watch?v=qdskE8PJy6Q) (Toyful Games, 2021, Minutes 0 to 3). Why a shipped game floats its characters above the ground and how the spring works.
- [CharacterBody2D](https://docs.godotengine.org/en/stable/classes/class_characterbody2d.html) (Godot Engine, floor_snap_length, floor_constant_speed). Every slope setting of one engine in one place, with what each default does.
- [Character Controller component reference](https://docs.unity3d.com/Manual/class-CharacterController.html) (Unity). Slope limit, step offset and the advice on choosing them.
- [Walkable Slope in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/walkable-slope-in-unreal-engine) (Epic Games). The default floor angle and how a single object can be made more or less walkable.
