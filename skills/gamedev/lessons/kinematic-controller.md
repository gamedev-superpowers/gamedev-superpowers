# Kinematic character movement

Also called: collide and slide, kinematic controller, skin width, moving platform, platform carry, crush, squish.

Keep moving along a wall when a step is blocked. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/kinematic-controller/

## Symptoms

- A character speeds up parallel to walls after a late collision
- The player sticks to a flat wall while moving diagonally
- A character riding a moving platform is pushed into a wall or left behind
- A moving platform squeezes the player against geometry and they get stuck inside it

## Not when

Use a dynamic body when free tumbling and impulse exchange are essential. Try the engine's own controller before writing one: a custom version pays off for unusual gravity, wall walking, rollback or pixel-exact movement.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Skin width (stand-off): stability at contact against visible gaps.
- Slide iterations and how the remainder is clipped: behaviour in corners and creases.
- Step height and maximum slope: what counts as walkable.
- Ground probe distance and snap: staying attached on slopes and steps.
- Platform carry: riders moved by the platform's displacement through the swept move.
- Platform push and the crush rule: what happens to a character the platform runs into, and when geometry blocks the push.
- Order within the step: platform motion, then carry and push, then the character's own motion.

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste and TowerFall move platforms with two separate rules. A rider is carried by the platform's movement through its own collision-checked move, so a wall simply stops it. An actor the platform runs into is pushed by the overlap distance, push takes priority over carry, and a push that other geometry blocks calls a squish handler (destroy by default, or wiggle the actor out, depending on the game). Riders are collected before the platform moves, and the platform is non-collidable while it moves them.

Signs of the first-try version, to look for in a render or a run:
- A rider ends up inside a wall the platform passes, or is left behind by a fast platform
- A character squeezed between a platform and a wall stays stuck inside one of them, because no rule was chosen
- A character moved by a platform snags on the platform that is moving it

From [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics/index.html).

## Targets and checks

Drive diagonally into a wall and then a corner. Assert no penetration, preserved tangential distance and finite iterations. Ride a platform whose path carries the character into a wall and under a low ceiling: assert zero penetration on every step and that the wall stops the character while the platform continues. Stand between a wall and a platform moving toward it: assert the result is the chosen crush rule and never an overlap. Repeat while the character runs and jumps on the platform, and with a platform faster than the character. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Sweep a capsule along the desired displacement. Advance to contact minus skin (start with a tenth of the radius), then remove from the remaining displacement the part that points into the surface, and sweep again, 4 times at most. When the result points into a surface already hit in this step, move along the line where the two meet; with a third, stop. Stop too when the result points against the original request. Resolve initial overlap separately. For moving platforms, move the platform first and handle its two effects on a character separately. Carry: a character standing on the platform (collect the riders before the platform moves) is moved by the platform's displacement through the same swept move, so a wall or ceiling stops it instead of the carry placing it inside geometry. Push: a character the platform now overlaps is moved out along the platform's motion by the overlap distance, also through the swept move, and push wins when both apply. Decide what happens when other geometry blocks a push (crush, stop or reverse the platform, or let the character through the platform) and implement it, so a character is never left inside a collider. Ignore the platform's own collider while it moves its characters, and apply the character's own motion after the platform's.

- **Unity:** CharacterController.Move takes a displacement, slides and returns which sides were hit. Set Skin Width to about 10% of Radius, plus Step Offset and Slope Limit. It does not ride moving platforms or push rigidbodies, so add both yourself.
- **Unreal:** CharacterMovementComponent already slides, climbs steps and follows the object it stands on. For a pawn of your own, call SafeMoveUpdatedComponent, then SlideAlongSurface with the remaining time, and TwoWallAdjust for corners.
- **Godot:** Inspect slide collisions after move_and_slide. CharacterBody2D already follows floor bodies on platform_floor_layers and platform_on_leave sets what happens to the platform's velocity when the character leaves it, so build platforms as AnimatableBody2D and test the wall and crush cases before writing your own carry.

## Traps

Letting the character rest exactly on the wall, so the next sweep hits at distance zero again and again; stop a tiny gap before it. Expecting that gap to rescue a character that starts inside something solid. Moving a rider by a platform's displacement without a sweep, which puts the rider inside a wall the platform passes. Having no rule for a character squeezed between a platform and a wall, so it ends up stuck inside one of them.

## In VR

Resolve the locomotion base without forcibly snapping tracked head rotation.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Using CharacterBody2D/3D](https://docs.godotengine.org/en/stable/tutorials/physics/using_character_body_2d.html) (Godot Engine). Compare individual motion queries with the built-in sliding loop.
- [Quake III Arena bg_slidemove.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/bg_slidemove.c) (id Software). Trace plane clipping, crease handling and the step alternative.
- [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics/index.html) (Maddy Thorson). Moving platforms in two shipped games, with code: carrying riders, pushing actors, and what to do when a push squeezes an actor against geometry.
  - Verified fact: A moving solid lists its riders before it moves. After it moves, an actor it overlaps is pushed by the distance between the solid's leading edge and the actor's near edge, and otherwise an actor on the rider list is carried by the solid's movement. Both use the actor's own collision-checked move.
  - Verified fact: Pushing takes priority over carrying. A push passes a squish callback for the case where another solid blocks the actor (the default destroys it); a carried actor that meets a wall just stops.
  - Verified fact: The solid is made non-collidable while it moves its actors, so they do not get stuck on it.
- [Character Controllers](https://docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/CharacterControllers.html) (NVIDIA PhysX). Check sliding, contact offset, slopes and step handling.
- [CharacterBody2D](https://docs.godotengine.org/en/stable/classes/class_characterbody2d.html) (Godot Engine). What Godot's controller already does about moving platforms, before you write your own.
  - Verified fact: platform_floor_layers selects the floor bodies that act as moving platforms and propagate their velocity (all by default); platform_on_leave chooses between adding the platform's velocity on leaving, adding it without downward motion, or doing nothing.
- [Understanding Constraints](https://box2d.org/files/ErinCatto_UnderstandingConstraints_GDC2014.pdf) (Erin Catto (Blizzard), 2014, Slides 57 to 62). Two ways to move a character against several surfaces: clipping velocity, which suffers from precision error, and solving for position against planes collected with shape casts, with the sharp corner where that converges slowly.

Shipped games:

- **Quake III Arena**: The code sweeps the player's box, removes the part of the velocity that points into the surface it hit, and goes on with the time left. When two planes block the move, it keeps only the speed along their crease. If a plain slide hits something, it tries again from up to 18 units higher, which climbs stairs. [Quake III Arena bg_slidemove.c](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/bg_slidemove.c)
