# Landings

Also called: landing, hard landing, landing recovery, landing lag, fall damage, impact velocity, distance matching, squash on landing, ground snapping, OnLanded.

A step off a curb and a fall from a tower should not feel alike. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/landing-and-footing/

## Symptoms

- the character stops dead after every jump
- landing feels weightless
- falling from high up has no impact
- the landing sound plays over and over going down stairs
- fall damage seems random
- fall damage is different at another frame rate
- my jump is ignored right after I land
- the feet pop or slide on landing

## Use it when

Every character that can fall needs tiers of feedback. Add recovery when a drop should be a decision, as in a slow action game. Add fall damage only when height is meant to be a threat and the player can judge it before jumping. In a game about climbing and trying things, both may cost more than they give. For staying on the ground down slopes and steps, see slopes and stairs.

## Not when

Do not add recovery frames to a fast platformer or an arena shooter where flow is the point. Do not add fall damage to a game that asks players to climb high and experiment, or where the drop cannot be seen from the jump-off point.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Silent threshold: whether stairs and bumps trigger anything.
- Squash, camera dip and pose depth: how much weight the body shows.
- Sound by surface and by speed: what was hit and how hard.
- Dust and decals: where and how large the impact was.
- Recovery length and which actions break it: the price of the drop.
- Forward speed kept: whether a landing ends a run or flows into it.
- Input buffer before touchdown: whether chained jumps come out.
- Fall speed limit: the hardest landing that can happen.
- Damage thresholds: which drops are routes and which are walls.
- Animation timing against the floor: feet arriving early or late.

## Shipping bar

What a shipped version does that a first working version leaves out: Celeste scales a squash of the sprite with impact speed, raises dust only past half the fall limit, adds a stumble after a long drop at full run speed, picks the landing sound from the surface and taps the rumble, without locking movement.

Signs of the first-try version, to look for in a render or a run:
- A step and a tower drop look and sound the same
- Every landing freezes the character
- Landing effects fire on each stair
- One landing sound on every surface

From [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs).

## Targets and checks

Drop the character from a list of heights at 30, 60 and 144 fps and log impact speed, tier and damage: they must match. Walk down stairs and ramps at full speed and assert zero landing events. Assert the highest normal jump is below the damage tier. Press jump a few frames before touchdown and during recovery, and check that it comes out. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Detect landing as the step where the character goes from airborne to grounded, and take the impact speed from before the collision zeroes it. Ignore anything below a threshold, so steps and slopes stay silent. Above it, scale squash or camera dip, sound volume, dust and rumble with impact speed, and choose the sound by surface. Keep control on ordinary landings. Only past a higher threshold play a recovery (try 0.2 to 0.35 s and tune; one Unity sample asks for 10 m/s down and 5 m/s forward), buffer jump and dodge through it, and let a roll carry forward speed. If there is fall damage, compute it from impact speed with a safe band above the highest normal jump.

- **Unity:** With CharacterController, save your vertical velocity before Move and compare isGrounded with the last step. Step Offset lets it climb small ledges. With Rigidbody, read the contact's relative velocity in OnCollisionEnter.
- **Unreal:** Override ACharacter OnLanded (or bind LandedDelegate) and read the fall speed from the character or the hit there. MaxStepHeight sets the steps walked up without leaving the floor.
- **Godot:** Store velocity.y before move_and_slide() and react when is_on_floor() turns true. floor_snap_length keeps the body on the floor down slopes and steps.

## Traps

Reading the vertical speed after the collision, when it is already zero. Treating every loss of ground contact as a fall, so stairs make a drumroll of landing sounds. Locking movement after every jump. Eating the jump pressed just before touchdown. A damage height that the player cannot read from above.

## In VR

Do not bob, dip or shake the camera on landing. Use sound and controller vibration, and keep any recovery from turning or slowing the view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Celeste Player.cs](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) (Noel Berry, Maddy Thorson (Extremely OK Games), The collision callback for vertical hits). Squash, dust, rumble and surface sound, all scaled and none of them blocking.
- [Animation Bootcamp: 2018 Tricks of the Trade](https://www.youtube.com/watch?v=o1tti636Kag) (Gwen Frey, Joe Han, Almudena Soria, Jalil Sadool, Kyle Chittenden, James Benson, 2018, Minutes 28 to 30). How to animate a landing from high up and drive its frames by distance to the floor.
- [Quake III Arena bg_pmove.c](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (id Software, 1999, PM_CrashLand). Impact speed solved from positions, so the result does not depend on the frame rate.
- [g_active.c, Quake III Arena](https://raw.githubusercontent.com/id-Software/Quake-III-Arena/master/code/game/g_active.c) (id Software, 2005, ClientEvents). Where the two heavy landing events turn into damage.
- [Landing (3D Game Kit sample)](https://kybernetik.com.au/animancer/docs/samples/animator-controllers/3d-game-kit/landing) (Animancer). A small state that chooses between a soft landing you can steer and a hard one.
- [How different would Overwatch be with fall damage?](https://devtrackers.gg/overwatch/p/2d6def0e-how-different-would-overwatch-be-with) (Jeff Kaplan (Blizzard), reposted by Devtrackers). A director's account of why a hero shooter dropped fall damage.
- [Zelda: Echoes of Wisdom initially had fall damage, devs talk about why it was removed](https://nintendoeverything.com/?p=865996) (Nintendo Everything, translating a developer interview, 2024). A team explaining what fall damage did to experimenting.
