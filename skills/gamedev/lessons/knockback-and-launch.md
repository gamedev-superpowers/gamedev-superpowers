# Knockback and launch

Also called: knockback, pushback, launch angle, hit stun, stagger, juggle, wall bounce, wall splat, stun lock, impulse, LaunchCharacter.

A hit should move somebody, without taking the game away from them. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/knockback-and-launch/

## Symptoms

- hits don't move the enemy at all
- knockback gets canceled on the next frame
- enemies fly across the whole room
- I keep getting knocked into pits
- I'm stunlocked and can't do anything
- enemies get pushed through walls
- enemies slide forever after a hit
- every enemy flies the same way whatever hits it

## Use it when

Use an impulse for explosions, shooters and physics play, where bodies should react to the world. Use a fixed curve for melee combos, and near pits, where you need to know where a body will stop. Shrink or skip the player's knockback in precise platforming, where a shove turns one mistake into a fall, and on large enemies that are meant to hold their ground.

## Not when

Do not add large player knockback to precision platforming or beside pits unless falling is the point of the fight. Do not push bosses or heavy enemies that must hold a spot. Do not rely on a free physics impulse where a combo, a cutscene or a network rollback needs the same landing spot every time.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Push strength or distance: how much space a hit makes.
- Curve shape: a sharp start that eases out reads as a blow, a constant speed reads as a conveyor belt.
- Launch angle: whether the target slides, pops up for a follow-up or leaves.
- Target weight and fall speed: the same attack reads differently on each body.
- Friction and input strength while stunned: whether the victim can fight the push.
- Stun length and reaction state: when either side may act again.
- Repeat-hit rule: whether several attackers can hold one victim.
- Walls, ledges and other bodies: bonus damage, rebounds or deaths.
- Contact pause before the launch: a freeze makes the same push look stronger.
- Invincibility after the hit: whether the next attack can catch a victim who has not recovered.

## Shipping bar

What a shipped version does that a first working version leaves out: Dreamscaper separates stagger, flyback, pop-up and knockdown reactions. A flying enemy knocks aside and damages those in its path and takes extra damage and rebounds off walls, juggle hits add to the damage on landing, and a knockdown splashes onto enemies nearby.

Signs of the first-try version, to look for in a render or a run:
- Every hit produces the same small slide
- A launched enemy stops dead against a wall
- Flying bodies pass through other enemies
- Heavy and light targets move the same distance

From [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4).

## Targets and checks

For each attack, log distance moved and time until the target acts again, at 30, 60 and 144 fps; they must match within one physics step. Hit a target three times in quick succession and assert the lockout stays under the cap. Launch targets into a wall, off a ledge, up a slope and into another body: no overlap, and the chosen reaction fires each time. Compare the lightest and heaviest targets. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give each attack its own knockback data: direction (a launch angle, not just the line between centers), strength, stun time and reaction (flinch, stagger, launch, knockdown). Choose one motion model: an impulse divided by the target's mass, or a curve when combos and ledges need predictable stops. For human-sized targets try 0.5 m for a light hit and 1.5 m for a heavy one, both over 0.2 s and easing out, then tune by eye. While stunned, movement input must not overwrite the push: cut friction and input strength, then restore them. On the player, do not restart a running stun, or cap the total lockout (try 0.5 s). On enemies a fresh stun per hit is what makes combos work, so give it an end too. Sweep the motion, and define what a wall, a ledge, a slope and another body do to a launched target.

- **Unity:** Rigidbody.AddForce with ForceMode.Impulse (scaled by mass) or VelocityChange (ignores mass). With CharacterController, keep a separate knockback velocity, decay it and add it to the Move call.
- **Unreal:** LaunchCharacter(LaunchVelocity, bXYOverride, bZOverride) throws a Character; for a fixed distance and time use a root motion montage or root motion source.
- **Godot:** CharacterBody2D/3D: add the push to your own velocity and skip the input step while stunned, before move_and_slide(). RigidBody2D/3D: apply_central_impulse().

## Traps

Movement code that sets the velocity from the stick on the next frame and erases the push. Multiplying a one-time impulse by the frame time. Pushing straight from the attacker's center, which drives targets into the floor. Letting each new hit restart the stun, so two enemies can hold a player forever. No rule for walls, so a launched body passes through or sticks.

## In VR

Do not throw the player's camera. Show a hit with controller vibration, sound and a directional cue; if the position must change, fade and move.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999, PM_Friction and PM_WalkMove, the knockback flag). What the movement code does differently while that timer runs.
- [Knockback in Super Smash Bros. [Programming & Tech]](https://www.youtube.com/watch?v=HVktK4a9Yfo) (Masahiro Sakurai, 2023). Three minutes on the numbers each Smash attack carries: direction, growth, a guaranteed minimum and a fixed strength.
- [g_combat.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_combat.c) (id Software, 2005, G_Damage). A complete impulse knockback with its stun timer in a few dozen lines.
- [Dreamscaper: Killer Combat on an Indie Budget](https://www.youtube.com/watch?v=3Omb5exWpd4) (Ian Cofino (Afterburner Studios), 2022, Minutes 15 to 18). Which hit reactions a small team built and what each one does for the pace of a fight.
- [Season 5 - Core Fight Update](https://www.ubisoft.com/en-us/game/for-honor/news-updates/1ZO1qG5mqCaURiMFVgwlJl/season-5-core-fight-update) (Ubisoft, For Honor team, Parry). A live game pulling back a punishment that threw healthy players off ledges.
- [Street Fighter 6: Ryu frame data](https://www.streetfighter.com/6/en-us/character/ryu/frame) (Capcom, The notes column). Published per-move rules for juggle states, and for what happens when pushback reaches the stage wall.
