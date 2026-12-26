# Hitbox and hurtbox

Also called: hit box, hurt box, fighting game collision boxes, attack collider, damage collider, weapon collider, melee hit detection, active frames, frame data, hitbox layers, swing hit detection, multi-hit prevention.

Let each swing hit each target once. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hitbox-hurtbox/

## Symptoms

- attacks hit during wind-up or recovery
- one swing hits the same enemy many times
- hits register on sprite overlap that looks wrong
- fast swings pass through an enemy without a hit

## Use it when

Use separate shapes in fighting games, melee combat and shooters with weak spots. A puzzle game or a simple shoot 'em up can use one shape per object. For the player, a hurtbox smaller than the sprite feels fair, and for attacks a hitbox slightly larger does.

## Not when

Don't build startup, active and recovery frame data for a game where damage comes from projectiles or touch only, such as a shoot 'em up or a puzzle game; one collider per object is enough there. Don't give every enemy in a crowd per-limb hurtboxes unless the game has weak spots; one capsule is cheaper and easier to tune. In physics-driven VR melee, gate damage on impact speed instead of animation frames.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Victim list: it decides how often one swing can hit the same target
- Active window: too short feels like the hit does not register, too long feels unfair
- Hitbox and hurtbox size: attacks slightly larger than the picture, the player slightly smaller
- Sweep from the last position: the fix when fast swings pass through
- Layers and teams: a hitbox that finds nothing is often on the wrong mask

## Shipping bar

What a shipped version does that a first working version leaves out: Dreamscaper is not symmetric: the player's attacks get very generous hitboxes and enemies get precise ones, so a near miss by the player can still count. One attack can carry several shapes; a projectile tests enemies, the environment and breakables with separate ones, so it is kind to enemies without catching on the scenery.

Signs of the first-try version, to look for in a render or a run:
- An attack that visibly grazes the target does nothing
- The player is damaged by a swing that visibly passed beside them
- A projectile made easy to land explodes on walls and props it only passed near
- Player and enemy attacks use the same box sizes

From [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4).

## Targets and checks

Add a debug toggle that draws all hitboxes and hurtboxes, and keep it. Then write a test that swings at a dummy 100 times and asserts exactly one hit per target per swing, and that damage is only dealt on frames inside the active window (for example frames startup+1 to startup+active). Interrupt a swing on every frame of its animation and assert the hitbox is off by the next frame. Log the frame of each hit so you can compare the real active window with the design. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give each attack three phases counted in fixed steps: startup, active and recovery, for example 6, 3 and 12 at 60 per second. Count them in code on the physics tick, not from animation events, so a slow frame cannot skip the window. While active, test the hitbox against hurtboxes on the other team, along the path from its last position to this one if the weapon moves fast. Remember who was hit in this swing and clear that list only when the next swing starts. Turn the hitbox off on every way out of the attack: a cancel, a stagger, a death. Use a separate shape to keep bodies from overlapping. Add a debug view of all the boxes.

- **Unity:** Count the phases in FixedUpdate and keep a HashSet of victims per swing. On each active step call Physics.OverlapCapsuleNonAlloc with a hurtbox layer mask, or CapsuleCast from the last position for a fast blade. A trigger collider you switch on also works, but its callback comes a step later. Keep animation events for sound and effects.
- **Unreal:** Keep the phase timer in the attack or ability. An Anim Notify State can mark the active window on the montage. While active, sweep from the weapon sockets' last position to the current one with SweepMultiByChannel, and keep a set of actors hit in this swing. Clear it in the end callback of the montage too, because a montage can be interrupted.
- **Godot:** Count the phases in _physics_process. Use an Area2D or Area3D as the hitbox and toggle monitoring. Its overlap list changes once per physics step, so a hit arrives one step later. For a hit on the same step, use a ShapeCast3D with force_shapecast_update. If an AnimationPlayer toggles the box, set its callback_mode_process to physics.

## Traps

Using the sprite's rectangle, with its empty corners and its long scarf. Clearing the list of victims every frame, so one swing hits three times. Leaving the hitbox on when the attack is interrupted. Building all of this with no way to draw the boxes on screen, when that view is how you will find every other bug.

## In VR

Physics-driven melee (as in Blade & Sorcery) replaces active frames with velocity: the weapon is always 'out', and damage depends on impact speed and the part that hit. Gate hits by minimum relative velocity and by a per-target cooldown instead of animation frames.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [SF Seminar, Hour 7: The Basics of Boxes](https://web.archive.org/web/20240531142536/https://game.capcom.com/cfn/sfv/column/131422?lang=en) (Capcom (Shadaloo C.R.I.), 2019). The Street Fighter team defines hurtboxes, hitboxes and collision (push) boxes and how they interact each frame. Archived copy, because the live site blocks automated access.
- [SF Seminar, Hour 9: The Basics of Attacking — Attack Composition](https://web.archive.org/web/20250315143813/https://game.capcom.com/cfn/sfv/column/131432?lang=en) (Capcom (Shadaloo C.R.I.), 2019). How an attack is built from startup, active and recovery frames, which decide when a hitbox exists. From the Street Fighter team.
- [Real-Time Collision Detection](https://realtimecollisiondetection.net/) (Christer Ericson, 2004, Ch. 4 Bounding Volumes). Choosing capsule vs box vs sphere for hurtboxes and how to test them cheaply.
- [Using Area2D](https://docs.godotengine.org/en/stable/tutorials/physics/using_area_2d.html) (Godot Engine). Implement damage zones with overlap events.
- [Area2D](https://docs.godotengine.org/en/stable/classes/class_area2d.html) (Godot Engine). Distinguish shape-level notifications from body-level contact.
- [Physics introduction](https://docs.godotengine.org/en/stable/tutorials/physics/physics_introduction.html) (Godot Engine). Compare layers, masks and query types before wiring combat triggers.
- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minutes 34 to 36). Boxes bent for feel in an action game: generous for the player's attacks, precise for the enemies', and a separate one per target type, so a projectile lands easily without catching on scenery.
- [Forgiveness Mechanics: Reading Minds for Responsive Gameplay](https://www.youtube.com/watch?v=HCnZhs-92j0) (Seth Coster (Butterscotch Shenanigans), 2020, Minutes 16 to 26). Shaping boxes in the player's favor: hazards smaller than their art, the area that counts for a stomp larger than the enemy, and a pinched movement box that does not snag on ledges.

Shipped games:

- **Celeste / TowerFall**: Splitting the world into Solids and Actors that move pixel by pixel keeps platformer collision tight and stops objects passing through walls. [Celeste & TowerFall Physics](https://maddymakesgames.com/articles/celeste_and_towerfall_physics)
