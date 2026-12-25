# Wall jumps and wall slides

Also called: wall jump, wall kick, wall slide, wall run, wall coyote time, input lockout, wall detection, walljump, sticky walls.

Find the wall, forgive the press, then push away. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/wall-jumps/

## Symptoms

- my wall jump only works sometimes
- I jump off the wall and go straight back into it
- the character sticks to walls when I fall past them
- players climb a single wall and skip the level
- the wall jump sends me the wrong way
- wall sliding feels like glue
- I pressed jump just after leaving the wall and nothing happened
- wall run goes up when I wanted to go sideways

## Use it when

Vertical platforming, shafts and action games where a wall should be a route or a second chance. Leave it out if the level relies on tall walls as barriers: a wall jump turns every pair of them into a ladder.

## Not when

Don't add a wall jump to a level built with tall walls as limits without rechecking every one. Don't copy pixel values from a game with another character size. Don't lock input longer than the arc needs, and don't apply a lockout when no direction is held.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- wall probe distance: how close counts as touching
- grace time after leaving: late presses
- jump buffer: early presses before contact
- horizontal push: distance from the wall
- vertical speed: height gained per jump
- lockout time: how soon the player can steer back
- slide fall limit and how fast it rises: time to decide
- stamina or a per-airtime jump count: whether walls can be climbed
- air acceleration: how much the arc can be corrected

## Shipping bar

What a shipped version does that a first working version leaves out: Beyond a touch test and a fixed kick: a probe that reaches past the collision shape, a forced direction only when a direction is held, a slide whose fall limit grows over time, buffered presses, the speed of a moving wall added to the jump, and a grace window that converts a straight-up climb jump into a jump away.

Signs of the first-try version, to look for in a render or a run:
- The jump needs exact contact with the wall
- Holding toward the wall cancels the jump's distance
- The slide falls at one fixed speed forever
- Walls slide the player who only brushed them

From [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs).

## Targets and checks

Record inputs and replay them at the lowest and highest frame rate. Log, for each jump press in the air near a wall, the gap to the wall and the time since contact, and count the failures. In a test room, try to climb one wall, to jump between two walls at the minimum and maximum spacing, and to wall jump from a moving platform and from a one-way surface. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Probe for a wall on each side with the character's collision shape offset a few pixels or centimeters outward, and keep the wall's side or normal. Start a slide only when airborne, falling and pushing toward the wall; cap fall speed with a limit that begins low and rises to the normal limit over about a second (Celeste: 20 to 160 px/s over 1.2 s), and let pressing down cancel it. On a buffered jump press, if a wall was found now or within a short grace timer, set both velocity components away from that wall, clear the buffer and the timer, and if a direction is held, force movement input away from the wall for a short time (Celeste: 0.16 s), then return control. Add the velocity of a moving wall. Decide in advance whether one wall can be climbed by repeated jumps: the horizontal push and the lockout set that. In 3D, also require the wall normal to be near horizontal and let the player change direction on the wall.

- **Unity:** Probe with Physics2D.BoxCast or CapsuleCast a short distance to each side and read RaycastHit2D.normal; set the velocity on your kinematic mover or Rigidbody2D, and keep the lockout in your input code, not in the physics.
- **Unreal:** Capsule-trace sideways and read the hit's ImpactNormal; apply the jump with LaunchCharacter with both override flags on, and suppress AddMovementInput toward the wall during the lockout.
- **Godot:** CharacterBody2D.is_on_wall_only() and get_wall_normal() report contacts from the last move_and_slide() only, so add a ShapeCast2D or test_move() probe for a margin, and set velocity from the wall normal.

## Traps

A wall test that only passes on exact contact. No lockout, so a player holding toward the wall turns back into it. A lockout so long that it feels like a cutscene. Sliding on any wall the character brushes while falling past. A grace timer that lets the wall jump fire after the player is far from the wall. Ignoring the speed of a moving wall.

## In VR

A forced push away from a wall moves the view without the player asking. Prefer a slower, arm-driven push-off, keep the view level and offer a comfort vignette.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games)). The shipped wall check, slide limits, jump speeds and forced direction.
  - Verified fact: WallJumpCheckDist = 3, WallJumpForceTime = 0.16 s, horizontal speed MaxRun (90) + 40; forceMoveX is set only if moveX is not 0.
  - Verified fact: Wall slide limit is interpolated from 20 to MaxFall (160) with a 1.2 s timer.
- [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html) (Maddy Thorson, 2020). The wider wall jump window, and the grace that turns a climb jump into a jump away.
- [Level Design Workshop: Designing Celeste](https://www.youtube.com/watch?v=4RlpMhBKNr0) (Maddy Thorson, 2017, Minutes 3 to 5). Why Celeste pushes you far from the wall and saves single-wall climbing for stamina.
- [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g) (Doug Sheahan (Insomniac Games), 2019, Minutes 38 to 47). What went wrong when wall run direction followed momentum, and how a short wall run redirects the player.
- [CharacterBody2D](https://docs.godotengine.org/en/stable/classes/class_characterbody2d.html) (Godot Engine). is_on_wall and get_wall_normal, and when their values are valid.

Shipped games:

- **Marvel’s Spider-Man**: Insomniac kept the physics and added assists meant to go unnoticed. The simulation swings from a pivot moved away from the wall while the web still touches it, and camera pitch and field of view change to sell the arc and the speed. [Concrete Jungle Gym: Building Traversal in Marvel's Spider-Man](https://www.youtube.com/watch?v=OEaGEaCUq3g)
