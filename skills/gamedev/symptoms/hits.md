# Hits and damage feel wrong or unfair

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Draw the hitboxes and slow the game down. If the overlap is wrong, fix shapes, timing or network lag compensation. If hits connect cleanly but feel weak, check swing anticipation and follow-through, target recoil or stagger, layered impact audio, and knockback before reaching for hit stop.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Challenge and motivation

- losing everything on death feels unfair: [Checkpoints and respawning](../lessons/checkpoints-and-respawning.md)

## Progression and balance

- rubber banding feels unfair: [Positive and negative feedback loops](../lessons/feedback-loops.md)
- a crit or stun lands three times in a row and the fight feels unfair: [Loot tables and pity systems](../lessons/loot-tables-and-pity.md)
- some enemies take 0 damage from fast weapons: [Damage formulas and armor](../lessons/damage-formulas.md)
- one build hits damage numbers far beyond anything else because multipliers chain: [Stat systems and modifiers](../lessons/stat-modifiers.md)
- the spreadsheet and the game disagree on a weapon's damage: [Balancing with spreadsheets and simulation](../lessons/balancing-with-simulation.md)
- comeback mechanics feel unfair: [Feedback across a competitive match](../lessons/systemic-feedback.md)

## Levels and puzzles

- tutorial completion is high but later deaths cluster on that mechanic: [Teaching through level design](../lessons/teaching-through-level-design.md)
- the ambush feels unfair: [Combat encounters](../lessons/encounter-design.md)

## Genres

- dodging feels unfair: [Bullet hell](../lessons/bullet-hell.md)
- I cannot punish a missed attack; it feels like whoever attacks first wins: [Fighting games](../lessons/fighting-games.md)
- A high hit chance that misses gets reported as a bug; Players save before each attack and reload until it lands: [Tactics games](../lessons/tactics-games.md)

## Story and dialogue

- damage effect hides the enemies: [Diegetic and non-diegetic cues](../lessons/diegetic-and-non-diegetic.md)

## Game feel

- hits feel weak even though the damage numbers are right: [Juice and feedback layers](../lessons/juice-and-feedback-layers.md)
- hits feel weightless; players can't tell whether an attack connected: [Hit stop](../lessons/hit-stop.md)

## Moving a character

- jumping off the edge of a platform is unfair or unreliable: [Coyote time](../lessons/coyote-time.md)
- fall damage seems random; fall damage is different at another frame rate: [Landings](../lessons/landing-and-footing.md)
- I jumped and hit the corner and fell; jumping feels unfair even with coyote time: [Forgiveness beyond coyote time](../lessons/forgiveness-mechanics.md)
- I got hit even though I rolled: [Dash and dodge roll](../lessons/dash-and-dodge-roll.md)
- the player hits the ground at the bottom of the swing: [Grappling hooks and ropes](../lessons/grappling-hooks-and-ropes.md)

## Cameras

- attacks miss the enemy right in front of me: [Lock-on targeting](../lessons/lock-on-targeting.md)

## Combat

- attacks hit during wind-up or recovery; one swing hits the same enemy many times; hits register on sprite overlap that looks wrong; fast swings pass through an enemy without a hit: [Hitbox and hurtbox](../lessons/hitbox-hurtbox.md)
- players say they got hit by nothing; deaths cluster on one enemy type; hard mode feels unfair rather than hard; players cannot tell which enemy is about to attack: [Telegraphing attacks](../lessons/telegraphing.md)
- players say the game is unfair or random; players cannot tell why they took damage; players stop planning and attack whatever is nearest: [Showing what will happen next](../lessons/showing-enemy-intent.md)
- attacks feel sluggish or unresponsive; players can spam an attack with no risk; enemies hit you before you can react; a dodge pressed during an attack is ignored: [Attack phases and cancel windows](../lessons/attack-phases-and-cancel-windows.md)
- player dies instantly from overlapping hits; damage ticks every frame while touching an enemy: [Invincibility frames](../lessons/invincibility-frames.md)
- hits don't move the enemy at all; enemies slide forever after a hit; every enemy flies the same way whatever hits it: [Knockback and launch](../lessons/knockback-and-launch.md)
- my attacks feel weak and weightless; players die before they understand what hit them: [Lethality and hits to kill](../lessons/combat-lethality.md)
- all the enemies attack me at once; enemies wait in line and attack one at a time; I get hit from behind by enemies I cannot see: [Designing melee enemies](../lessons/melee-enemy-behaviour.md)
- boss feels unfair; boss gets stuck or spams one attack: [Boss fights](../lessons/boss-fights.md)
- the new character feels unfair and we cannot say why: [Frame data as a balance tool](../lessons/frame-data-balance.md)

## Aiming and shooting

- I cannot tell whether my shots hit; hit marker appears but the enemy takes no damage; crosshair is on the enemy but the shot hits the wall beside me: [Crosshairs](../lessons/crosshairs.md)
- controller players cannot hit moving enemies: [Aim assist](../lessons/aim-assist.md)
- shots hit cover that the crosshair was clear of: [Projectiles and ballistics](../lessons/projectiles-and-ballistics.md)

## HUDs and menus

- I can't tell how much damage that hit did: [Health bars](../lessons/health-bars.md)
- damage numbers cover the whole screen; why did my attack do less damage; the hit marker sound is annoying; critical hits don't feel any different; damage numbers drop the frame rate: [Damage numbers and hit markers](../lessons/damage-numbers-and-hit-markers.md)
- players think the edge flash means they were hit: [Objective markers](../lessons/objective-markers.md)

## Characters and figures

- players attack the friendly NPC: [Shape language](../lessons/shape-language.md)

## Animation principles

- attacks feel sluggish: [Timing and spacing](../lessons/timing-and-spacing.md)
- attack comes out of nowhere: [Anticipation and follow-through](../lessons/anticipation-and-follow-through.md)

## Effects

- the attack has no punch even with lots of particles; weak and strong attacks look the same: [Anatomy of an effect](../lessons/anatomy-of-an-effect.md)
- hits have no impact; cannot tell whether the attack connected; every hit looks the same; cannot tell a block from a hit; hit effects cover the enemy and I miss the next attack; the hit effect appears inside the enemy: [Hit sparks and impact frames](../lessons/hit-sparks-and-impact-frames.md)
- a second hit erases the first ripple: [Energy shields](../lessons/energy-shields.md)
- the player takes damage while the screen is black: [Screen transitions](../lessons/screen-transitions.md)

## Sound and music

- the hits sound weak or cheap: [Making sound effects](../lessons/making-sound-effects.md)
- hit sounds come after the music they belong to: [Rhythm game timing](../lessons/rhythm-game-timing.md)

## Math you can see

- enemies far past the end of the laser still take damage; explosion right next to a big boss does little damage: [Closest point](../lessons/closest-point.md)

## Architecture

- boss gets stuck between attack phases: [Coroutines and timelines](../lessons/coroutines-and-timelines.md)
- client applies damage to the wrong entity: [Stable handles](../lessons/stable-handles.md)

## Procedural generation

- every level feels random but unfair: [Designed randomness](../lessons/designed-randomness.md)

## Tools and pipeline

- i cannot tell why the attack did not hit; networked objects look right but hits do not register: [Debug drawing and in-game tools](../lessons/debug-visualization.md)

## Collisions

- my bullets hit the player who fired them: [Collision layers and triggers](../lessons/collision-layers-and-triggers.md)
- hitscan hits the shooter; my ray hits nothing even though something is there: [Raycasting](../lessons/raycasting.md)
- sometimes I land on a corner and sometimes I hit its side: [Tile collision](../lessons/tile-collisions.md)
- a spinning blade passes through a post without a hit: [Conservative advancement](../lessons/conservative-advancement.md)
- A convex overlap test reports a hit but gives no push-out vector: [GJK and EPA](../lessons/gjk-epa.md)

## Physics

- an object I hit slides away but never tips or spins: [Rigid bodies and impulses](../lessons/rigid-bodies.md)
- the soft body turns inside out after a hard hit: [Soft bodies and volume](../lessons/soft-bodies.md)

## AI and navigation

- the guard reacts instantly and feels unfair: [Sense, think, act](../lessons/sense-think-act.md)
- stealth feels unfair or random: [Perception and stealth](../lessons/perception-and-stealth.md)

## Character animation

- attack animation should move the character forward but it stays in place: [Root motion and motion warping](../lessons/root-motion.md)
- shoulder hit makes the whole character collapse; legs stop walking during a hit reaction; second hit snaps the arm back to its starting pose: [Physical hit reactions](../lessons/physical-hit-reactions.md)
- character pops when an attack is cancelled into a dodge: [Inertialization](../lessons/inertialization.md)

## Multiplayer

- remote players move smoothly but are hard to hit: [Interpolation and extrapolation (netcode)](../lessons/network-interpolation.md)
- you shot right at someone but the hit did not count: [Client-side prediction and reconciliation](../lessons/client-prediction.md)
- hit registration feels off: [Tick rate and bandwidth budgets](../lessons/tick-rate-bandwidth.md)
- players must aim ahead of moving targets by their ping; 'I was already behind the wall' complaints in killcams; hit markers appear but no damage is dealt: [Lag compensation (server rewind)](../lessons/lag-compensation.md)
- sounds and hit effects fire twice: [Using a rollback library: GGPO](../lessons/using-ggpo.md)

## The first games and machines

- nobody can say how damage is worked out: [From tabletop to code](../lessons/tabletop-roots-of-video-games.md)
- Ball sticks to the paddle or hits it several times: [Pong and the hardwired paddle](../lessons/arcade-hardware.md)
