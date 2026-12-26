# Forgiveness beyond coyote time

Also called: forgiveness, corner correction, edge correction, ledge assist, apex hang, apex modifier, half gravity peak, hitbox shrinking, item magnetism, lenient input, game feels unfair, near miss.

Give a near miss the result the player meant. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/forgiveness-mechanics/

## Symptoms

- I jumped and hit the corner and fell
- my dash stops just short of the ledge
- the character gets stuck on tiny lips and edges
- I fall into one-tile gaps I should run over
- spikes kill me when I did not touch them
- players restart the level by accident
- jumping feels unfair even with coyote time

## Use it when

Precision platformers, action games with tight gaps, and any control where players say they did the right thing and failed. Use less where exactness is the point: simulations, some competitive games and puzzles about precise placement.

## Not when

Don't add assists before measuring where players fail: a floaty or unresponsive complaint can come from latency, acceleration or the camera. Don't use them where precision is the challenge the player chose, or in competitive play without the same rule for everyone. Don't correct positions without checking the whole path for walls and moving solids.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- coyote window: late presses after a ledge
- input buffer: early presses before landing
- corner correction distance: head bonks and clipped dashes
- apex gravity scale and speed threshold: time to steer at the top
- hurt area size: how close a hazard can be passed
- pickup area and magnetism: how precise collecting must be
- collision shape pinch: lips and one-tile gaps
- hold time on destructive buttons: accidental restarts

## Shipping bar

What a shipped version does that a first working version leaves out: Beyond coyote time and jump buffering: corner correction on upward and dash movement, half gravity at the apex while jump is held, popping up onto one-way platforms, stored momentum from moving platforms and wider wall-jump windows.

Signs of the first-try version, to look for in a render or a run:
- A head bonk on a corner kills all upward speed
- A dash ends against the top pixel of a ledge
- Coyote time is the only assist
- Hazards hurt exactly at the edge of their sprite

From [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html).

## Targets and checks

Log each time a correction fires, with its offset, and each death with the distance to the nearest ledge or hazard edge. Replay the same recorded inputs with the rules off and on and count deaths. Test every correction next to walls, moving platforms and one-way platforms, at the lowest and highest frame rate you support. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Find where players fail by a small margin, then forgive that case only. Timing: coyote time and buffered presses. Position: when an upward move hits a corner, test sideways offsets up to a few pixels and move there if the path is clear, keeping the speed; when a dash clips a ledge, lift the body onto it the same way. Apex: scale gravity down (0.5 in Celeste) while the jump is held and vertical speed is small. Shapes: shrink hazard hurt areas inside the drawing, grow pickup areas outside it, and check the favorable result of a contact before the harmful one. Require a short hold for costly buttons such as restart. Express every distance relative to the character's size and put each in data with a toggle.

- **Unity:** Before a move, probe with Physics2D.BoxCast or CapsuleCast at the offset positions and move the Rigidbody2D only to a clear one; use separate child colliders for hurt and pickup areas on their own layers.
- **Unreal:** Sweep the capsule at offset positions before committing (capsule trace by channel); CharacterMovementComponent already has Max Step Height and Perch Radius Threshold for lips and ledges, so tune those first.
- **Godot:** In CharacterBody2D, use test_move from offset transforms to find a clear position before move_and_slide; floor_snap_length handles small drops; give hazards an Area2D shape smaller than the sprite.

## Traps

Correcting through a wall because only the destination was checked. Sizes in pixels copied from a game with another resolution and character size. Apex hang that also applies to a fall off a ledge when no jump was made. Assists so large the player sees the snap. A rule that fires for enemies as well as the player by accident.

## In VR

Do not move the view sideways to correct a near miss: unrequested motion can cause sickness. Forgive with larger grab and interaction volumes and by snapping the hand or object, not the player.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html) (Maddy Thorson, 2020). Ten forgiveness rules from a shipped precision platformer, in a few lines each.
- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games)). The shipped constants and the collision code that applies the corrections.
  - Verified fact: UpwardCornerCorrection = 4 and DashCornerCorrection = 4 pixels; JumpGraceTime = 0.1 s.
  - Verified fact: Gravity is multiplied by 0.5 while jump is held and the absolute vertical speed is under HalfGravThreshold = 40.
- [Forgiveness Mechanics: Reading Minds for Responsive Gameplay](https://www.youtube.com/watch?v=HCnZhs-92j0) (Seth Coster (Butterscotch Shenanigans), 2020, Minutes 8 to 11 on buffering and resets, 14 to 16 on a hold to restart, 16 to 27 on shapes). Late, early and accidental inputs, pinched collision shapes, generous pickups and a benefit-of-the-doubt order for contacts.
- [CharacterBody2D](https://docs.godotengine.org/en/stable/classes/class_characterbody2d.html) (Godot Engine). move_and_slide, floor snapping and the safe margin that a custom correction has to work with.
- [Physics2D.CapsuleCast](https://docs.unity3d.com/ScriptReference/Physics2D.CapsuleCast.html) (Unity). Drag a character-shaped capsule along a path to test an offset before moving there.

Shipped games:

- **Celeste**: Late jumps count, early presses are remembered, and gravity halves at the peak of a held jump. Thorson lists each forgiveness trick and the mistake it absorbs. [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html)
- **Devil May Cry 5**: Success need not be all or nothing: the exact frame still pays the full charge, a near try pays part of it, and after a death the player chooses how much to spend on health. [Devil May Cry 5: Creating a Standout Action Game](https://www.youtube.com/watch?v=CWi5gjxdh4o)
