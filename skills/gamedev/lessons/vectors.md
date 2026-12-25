# Vectors

Also called: vector math, normalize, unit vector, magnitude, direction vector, diagonal movement speed, vector subtraction, squared distance, NaN position.

An arrow is a step: which way, and how far. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vectors/

## Symptoms

- my character moves faster diagonally
- the enemy runs away from the player instead of toward them
- object disappears and its position becomes NaN
- enemy jitters back and forth on top of the player
- a slight stick tilt makes the character run at full speed
- homing pickup overshoots and circles the player
- explosion knockback gets stronger the farther away you are
- diagonal bullets fly faster than straight ones
- range check triggers at the wrong distance

## Use it when

Any time something on screen has a position and has to get somewhere: chasing, shooting, knockback, a camera that leans ahead. When movement is locked to a grid, counting tiles is the honest distance. When all you need is which way a door is turned, one angle is simpler than an arrow.

## Not when

Do not normalize where the length carries meaning, such as velocity, impulse or stick tilt. On a board where a diagonal counts as one step, keep the rule of the board and do not force straight-line length onto it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Order of subtraction: target minus self points at the target, the reverse points away.
- Normalize or limit: normalizing turns a light stick tilt into full speed.
- Zero-length guard: without it a chaser standing on its target has no direction.
- Step size: a step longer than the remaining distance overshoots and jitters.
- Frame time: speed per frame instead of per second changes with the frame rate.
- Dead zone shape: a dead zone on each axis pulls the stick toward straight lines.
- Acceleration and friction: how fast the velocity arrow grows and dies.
- Camera-relative input: turning the input by the camera yaw changes what up means.
- Collision response: a wall that removes part of the arrow changes the speed along it.
- Walk animation: feet that do not match the length of the velocity slide.

## Targets and checks

Start from one spot and hold each of the eight directions for 2 seconds: all eight distances match within 1%. Tilt a stick halfway and check the speed is about half. Put a chaser exactly on its target, run a frame and assert no position is NaN. Move the target behind the chaser and check it turns around toward it. Log speed as the length of the position change divided by the frame time. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Move and aim with vectors, not with separate branches for x and y. Get the direction to a target as target position minus own position, and divide by its length only when the length is above a small threshold such as 0.001. Below it, keep the last facing or do nothing. For player input, build one vector from both axes and shorten it to length 1 only if it is longer, so diagonals match straight speed and a half-tilted stick still walks. Apply any dead zone to the length of that vector. Multiply by speed in units per second and by the frame time. When moving onto a target, limit the step to the remaining distance. For range checks, compare the squared distance with the squared radius.

- **Unity:** Vector2/Vector3: (target - transform.position).normalized returns the zero vector when the input is too small to normalize. Vector2.ClampMagnitude(input, 1f) for movement input. sqrMagnitude against radius * radius for range checks.
- **Unreal:** Subtract FVectors, then GetSafeNormal(), which returns zero when the vector is too short to normalize. GetClampedToMaxSize(1) for input. SizeSquared() of the difference against a squared radius.
- **Godot:** position.direction_to(target) is the normalized difference, and normalized() gives (0, 0) at length 0. Input.get_vector() already limits input to length 1 with a circular dead zone; limit_length(1.0) does it for your own vector. distance_squared_to() for range checks.

## Traps

Subtracting the wrong way round, so the enemy runs away. Normalizing a stick that is barely tilted, which turns a nudge into a sprint: shorten only arrows longer than 1. Normalizing a velocity and losing the speed that was in it. Dividing by a length of zero. Comparing a squared distance with a plain radius.

## In VR

Flatten the head or controller forward onto the floor and normalize again before walking along it, or looking down slows the player. Guard that step: looking straight down leaves a zero vector.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999, PM_CmdScale). The short function a shipped shooter uses so that holding two keys asks for no more speed than one.
- [Vectors & Dot Product • Math for Game Devs [Part 1]](https://www.youtube.com/watch?v=MOYiVLEnhrw) (Freya Holmér, 2020, From 100:00 for normalizing and dividing by zero, 105:00 for the direction to a point). Builds each idea live in a game engine, so you watch the arrows move while the numbers change.
- [Quake III Arena: q_math.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/q_math.c) (id Software, 2005, VectorNormalize). Normalizing in a few lines, with the check that keeps a zero length from being divided by.
- [Vector2](https://docs.godotengine.org/en/stable/classes/class_vector2.html) (Godot contributors, 2026, normalized, direction_to, limit_length). A short list of everything an engine does with an arrow, including what it returns for one of length zero.
- [Vector3.Normalize](https://docs.unity3d.com/ScriptReference/Vector3.Normalize.html) (Unity Technologies, 2026). Says what Unity hands back when the vector is too small to have a direction.
