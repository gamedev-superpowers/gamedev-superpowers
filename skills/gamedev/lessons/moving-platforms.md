# Moving platforms

Also called: moving platform, platform momentum, lift boost, lift speed, elevator physics, carry and push, squish, crush damage, movement base, platform velocity on leave.

Decide who moves first, and what the rider keeps. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/moving-platforms/

## Symptoms

- the player slides off the moving platform
- the character jitters on an elevator
- jumping off a moving platform loses all momentum
- the player gets launched way too far off a fast platform
- a platform pushes the player through a wall
- the player gets stuck inside a closing door
- the rider is left behind when the platform moves down
- the player does not rotate with a turning platform

## Use it when

Write these rules for any platform, elevator, door or block that moves while something can stand on it or be in its way. A lift that only plays during a cutscene, with the player locked, can simply move both together.

## Not when

Don't write carry and push code for scenery nobody can touch, or when the engine's controller handles platforms well enough for your game. Don't give momentum in slow puzzle games where an exact drop matters more.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Update order: jitter and one-step lag
- Rider test: whether hanging or climbing counts as riding
- Carry through collision: whether walls stop a rider or swallow it
- Push before carry: which rule wins when both apply
- Crush rule: kill, damage, reverse, stop or squeeze free
- Speed kept on leaving: how far jumps from platforms reach
- Memory time for platform speed: whether a late jump still gets it
- Caps on inherited speed: how silly a fast platform can get
- Rotation: swing of the rider and turn of the camera
- Interpolation between physics steps: visible shaking on screen

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste 64 keeps a platform's last velocity for a tenth of a second after the platform stops or the player leaves it, and adds it to the jump, with the upward part held between 0 and 180 and the sideways part to 300.

Signs of the first-try version, to look for in a render or a run:
- A jump from a fast platform goes straight up
- The rider shakes on an elevator
- A door closes and the character ends up inside it

From [Celeste 64 Player.cs](https://raw.githubusercontent.com/ExOK/Celeste64/main/Source/Actors/Player.cs).

## Targets and checks

Ride platforms moving in all four directions and along both diagonals at twice the planned speed and assert the rider's offset stays constant. Drag a rider past a wall and under a ceiling and assert no overlap. Close a door on a character against a wall and assert the crush rule fires. Jump on the last step before a platform stops or reverses, and again 0.05 s later, and check the speed gained. Repeat at 30 and 144 updates per second. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement moving platforms for a character you move yourself. Each fixed step: list the riders, then for x and after it for y move the platform, and for each body either push it out of the platform's leading edge (if they now overlap) or move it by the platform's delta (if it was a rider). Both use the body's own collision-checked move, with the moving platform excluded. A blocked push triggers one explicit crush rule. Store the platform's last nonzero velocity on the body for 0.1 s and add it to a jump, capped to values you set, with downward speed dropped. Update platforms before characters and interpolate both the same way. If the engine's controller already follows platforms, configure that instead.

- **Unity:** Move a kinematic Rigidbody2D with MovePosition in FixedUpdate so that the physics engine sees motion, not a teleport. A character you move yourself does not ride by itself: add the platform's delta to its move.
- **Unreal:** CharacterMovementComponent moves with the object it stands on. Impart Base Velocity X, Y and Z choose what is kept on leaving, and Ignore Base Rotation whether the character turns with it.
- **Godot:** Build platforms as AnimatableBody2D with sync_to_physics. CharacterBody2D follows floor bodies, and platform_on_leave adds their velocity, adds it without any downward part, or adds nothing.

## Traps

Looking for riders after the platform has already moved away from them. Updating the character before the platform, so the rider lags a step behind. Teleporting the platform in a physics engine, so nothing learns that it moved. Letting the rider collide with the platform that is carrying it. Adding a falling platform's downward speed to a jump. Moving a diagonal platform in one go, so its rider is pushed up but never carried sideways. Overwriting the stored speed with zero when the platform stops, so a jump one step late gets nothing. Leaving the crush case to chance.

## In VR

A platform moves the player without their legs, which can make people sick. Keep the speed constant, make starts and stops short and rare, and avoid turning it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics/index.html) (Maddy Thorson, Moving Solids Prep and The Heavy Lifting). The whole carry, push and squish scheme of two shipped games, small enough to copy.
- [Quake III Arena g_mover.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_mover.c) (id Software, 1999, G_TryPushingEntity, G_MoverPush and Blocked_Door). Doors, lifts and rotating movers that push players, undo a blocked move and deal crush damage.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), LiftBoost and OnSquish). How the lift boost is capped, what a crush tries before it kills, and what walking off a rising platform does.
- [Celeste 64 Player.cs](https://raw.githubusercontent.com/ExOK/Celeste64/main/Source/Actors/Player.cs) (Extremely OK Games, 2024, RidingPlatformSetVelocity and AddPlatformVelocity). The same ideas in 3D, including the short memory of platform velocity.
- [The guide to implementing 2D platformers](http://higherorderfun.com/blog/2012/05/20/the-guide-to-implementing-2d-platformers/) (Rodrigo Monteiro (Higher-Order Fun), 2012, Moving Platforms). The update order for riders, in four steps.
- [CharacterBody2D](https://docs.godotengine.org/en/stable/classes/class_characterbody2d.html) (Godot Engine, platform_on_leave). What an engine does for you on riding and leaving, and the three choices for leftover speed.
- [Rigidbody2D.MovePosition](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Rigidbody2D.MovePosition.html) (Unity). How to move a kinematic platform so that other bodies feel it.
