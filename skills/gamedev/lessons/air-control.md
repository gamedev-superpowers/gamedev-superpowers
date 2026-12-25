# Air control

Also called: air control, air acceleration, air strafing, fast fall, terminal velocity, max fall speed, committed jump, momentum conservation, mid-air steering, air friction, AirControl.

How much can you change your mind after your feet leave the ground?. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/air-control/

## Symptoms

- I can't steer my jump
- the jump feels stiff, like it's on rails
- the character drops straight down when I let go of the stick in the air
- I lose all my speed the moment I jump out of a dash
- long falls are too fast to see where I'm going
- jumps are so easy to correct that gaps don't matter
- air movement feels floaty and slippery

## Use it when

Give strong control when levels ask for corrections in flight: tight landings, moving targets, dodging. Reduce or remove it when judging the takeoff is the game you want. You can also switch it off for one jump only. In Psychonauts 2, a jump toward a pole or ledge in range follows a computed arc with steering briefly disabled, so it arrives.

## Not when

Do not add steering to a game built on committed jumps, whose gaps and enemies assume the takeoff decides. Do not steer jumps that must reach an authored target such as a pole or a grapple point: follow a computed arc instead. Leave physics-driven characters alone when keeping momentum is the skill.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Air acceleration: how fast a correction or a reversal takes effect.
- Deceleration with the stick released: whether letting go stops you over the gap.
- Drain rate above run speed: how long a boost lasts.
- Fall speed limit: how readable and survivable a long drop is.
- Fast fall: whether the player can choose to come down sooner.
- Gravity and time near the apex: more air time means more correction with the same rate.
- Ground speed at takeoff: often sets the reach more than anything done in the air.
- Steering lock after a wall jump or a hit: whether the push away actually carries the character.
- Camera during falls: a camera that does not look down hides the landing.
- Level gap widths: the same control feels generous or cruel depending on them.

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste keeps speed above run speed on a slower drain while the stick is held that way, raises the fall limit only while down is held, ramping toward it, and stretches the sprite as the fast fall builds.

Signs of the first-try version, to look for in a render or a run:
- Nobody can say what letting go of the stick in the air is meant to do
- A boost vanishes on the first frame in the air
- Falls keep speeding up for as long as they last
- A fast fall looks exactly like a normal one

From [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs).

## Targets and checks

Record position and horizontal speed at every physics step for three jumps: stick held, released and reversed. A full reversal in the air should take twice run speed divided by the air acceleration (0.28 s with Celeste's values). Assert that a boost drains over many steps while the stick is held that way (240 to 90 px/s takes 0.58 s with Celeste's values), and that fall speed never passes its limit. Measure the longest reachable gap and replay the tightest level gaps. Results must match at 30, 60 and 144 fps. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Steer in the air with the same approach-toward-target step as on the ground, with its own rate. Start at 0.65 of ground acceleration (Celeste), then tune. Choose on purpose what a released stick does: at Celeste's rate a running jump stops in 0.14 s, while a game about momentum needs a much lower rate. While horizontal speed is above run speed and the stick points the same way, drain the excess more slowly (Celeste: 400 against 1000 px/s^2) instead of clamping, so dash, platform and launch speed survive. Clamp downward speed to a fall limit; for a fast fall, ramp the limit up while down is held (Celeste: 160 to 240 px/s at 300 px/s^2, scaled to the project's units). Lock steering briefly after a wall jump (Celeste: 0.16 s) or a knockback. Measure the longest reachable gap before and after, and name the levels that depend on it.

- **Unity:** CharacterController.Move applies no gravity, so keep your own velocity, choose the horizontal rate by grounded state, use Mathf.MoveTowards, and clamp the downward component yourself. With Rigidbody2D, set linearVelocity in FixedUpdate the same way.
- **Unreal:** CharacterMovementComponent: AirControl (0 none, 1 full at MaxWalkSpeed), AirControlBoostMultiplier with AirControlBoostVelocityThreshold (raises control at low lateral speed, 0 disables it), FallingLateralFriction and BrakingDecelerationFalling for how speed bleeds off. The fall limit is TerminalVelocity on the physics volume.
- **Godot:** CharacterBody2D and 3D have no air control setting: in _physics_process pick the move_toward rate with is_on_floor(), and cap velocity.y with minf (2D, y down) or velocity.y with maxf (3D, y up) before move_and_slide().

## Traps

Never deciding what letting go of the stick does. In Celeste it stops you in about a seventh of a second, which would ruin a game about keeping speed. Clamping sideways speed to run speed every frame, which deletes dash and platform boosts. No fall limit, so a long drop ends too fast to react to. Changing air control after the levels are built without replaying the widest gaps. Full steering right after a wall jump, so the player turns straight back into the wall.

## In VR

Steering a jump in first person moves the view while the body stays still, which is a comfort risk. Keep artificial jumps short with little or no steering, and offer teleport.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Behind the Code: Designing Raz's Jump](https://www.doublefine.com/news/devin-article-raz-jump) (Devin Kelly-Sneed (Double Fine), 2024, The Jump Arc and the targeted jumps). How Psychonauts 2 shaped one jump for steering and precise landings, and when it takes steering away.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), NormalUpdate and the constants at the top). The shipped code for air acceleration, keeping speed above the run speed, and fast falling.
- [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g) (Doug Sheahan (Insomniac Games), 2019, Minutes 39 to 41). What playtests showed when in-air steering favored momentum over the player's input.
- [The Making Of Hollow Knight](https://www.gameinformer.com/2018/10/16/the-making-of-hollow-knight) (Game Informer, 2018, The part about the jump). Why Team Cherry chose instant control in the air.
- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999, PM_AirMove and the pm_ constants). A 3D version of the same split: one acceleration on the ground and a much smaller one in the air.
- [The Art of the Platformer](https://www.gamedeveloper.com/design/the-art-of-the-platformer) (Josh Bycer, 2012, Hang Time). A short history of air control and what else can happen mid-jump.
- [CharacterMovementComponent, Unreal Engine Python API](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/CharacterMovementComponent) (Epic Games, 2026). What each of Unreal's air settings does.
