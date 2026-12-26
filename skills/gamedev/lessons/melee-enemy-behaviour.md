# Designing melee enemies

Also called: attack token, kung fu circle, attack slots, enemy coordination, combat director, melee AI, enemy spacing, crowd combat, brawler enemies, attack capacity, grid slots.

Decide who may attack now, and give everyone else something to do. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/melee-enemy-behaviour/

## Symptoms

- all the enemies attack me at once
- enemies wait in line and attack one at a time
- I get hit from behind by enemies I cannot see
- melee enemies just run straight at the player
- enemies clump on top of each other
- fights with many enemies are unreadable
- stunlocked by a group

## Use it when

Brawlers, action adventures and shooters with melee enemies, whenever more than one can reach the player. Single duels need spacing and tells but no token limit.

## Not when

Don't add a coordinator for a single enemy or for games where swarms that all hit are the point. Don't use it to cover attacks that cannot be read: fix the tell first. Don't let tokens make enemies passive; if the player can stand still safely, raise capacity or give waiting enemies weak attacks.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- tokens or capacity: how many attack at once
- attack weight: how much a heavy enemy crowds out the others
- cooldown per attack kind: how often the same threat repeats
- gap between impacts: whether each can be answered
- wind-up length and clarity: whether it can be read
- tracking cutoff: whether a dodge works
- ring radius and slot spread: who reads as a threat and from where
- off-screen penalty: hits from behind
- waiting behavior: whether the group looks alive
- enemy mix: how many different answers one fight asks for

## Shipping bar

What a shipped version does that a first working version leaves out: A shared limit on attackers with tokens per attack kind, cooldowns and counts that change with difficulty; enemies without a token keep acting with lesser attacks or repositioning; a token can be taken over so the enemy in front of the player does not stand idle.

Signs of the first-try version, to look for in a render or a run:
- Every enemy runs the same path to the same point
- Simultaneous hits from two sides
- Enemies idling in a circle while one attacks
- Difficulty that changes only health and damage

From [Embracing Push Forward Combat in DOOM](https://www.youtube.com/watch?v=2KQNpQD8Ayo).

## Targets and checks

Draw each enemy's state, token and ring slot on screen. Log concurrent attackers, the time between impacts on the player, hits taken from off screen and token leaks (tokens held by dead or idle enemies). Run a long fight with random deaths and interrupts and check that used capacity returns to zero. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add one combat coordinator per target. Enemies request permission before attacking; grant it from a capacity counted in tokens or weights, with a cooldown per attack kind and values per difficulty. Release it on finish, interruption, death and despawn. Assign positions around the player: attackers close, waiting enemies on an outer ring, spread around rather than stacked. Give waiting enemies behavior that shows intent (circle, threaten, reposition, weaker attack). Prefer on-screen and nearest enemies when granting, and let the one right in front of the player take over a token. Give every attack a readable wind-up, keep impact times apart, stop tracking before the hit, and define start conditions (range, facing, clear line) in data.

- **Unity:** A coordinator MonoBehaviour owns the tokens; NavMeshAgent moves enemies to their ring positions; Animation Events or state callbacks release the token, plus OnDisable as a safety.
- **Unreal:** A World Subsystem owns the tokens; Behavior Tree tasks request and release them, with Environment Query System queries to pick positions around the player; Anim Notify States mark tracking and hit windows.
- **Godot:** An autoload or a node on the player owns the tokens; NavigationAgent3D for ring positions; release on the AnimationPlayer's finished signal and in _exit_tree.

## Traps

A token that is never returned when its holder dies. Waiting enemies standing still and staring. Two wind-ups that hit in the same instant from opposite sides. Attacks from off screen with no sound. Fixing an unfair fight by cutting health when the problem is how many may attack.

## In VR

Attacks from behind are far harder to notice and turning takes effort. Keep attackers in the front arc more strictly, add spatial sound on every wind-up and allow fewer at once.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Beyond the Kung-Fu Circle: A Flexible System for Managing NPC Attacks](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter28_Beyond_the_Kung-Fu_Circle_A_Flexible_System_for_Managing_NPC_Attacks.pdf) (Michael Dawe). The complete system from Kingdoms of Amalur: slots, weights, two circles and difficulty scaling, with the edge cases.
- [Embracing Push Forward Combat in DOOM](https://www.youtube.com/watch?v=2KQNpQD8Ayo) (Kurt Loudy, Jake Campbell (id Software), 2018, Minutes 16 to 24 on roles and encounters, 39 to 43 on tokens). Enemy roles, limits on active attackers and the token system.
- [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I) (Chris Zimmerman (Sucker Punch), 2021, Minutes 7 to 9 and 23 to 26). Overlapping wind-ups with separate impacts, enemy types that blunt one strategy, and archers announced by sound.
- [How Naughty Dog defined melee attacks and behaviors in The Last of Us Part II](https://www.gamedeveloper.com/design/how-naughty-dog-defined-melee-attacks-and-behaviors-in-i-the-last-of-us-part-ii-i-) (Game Developer, 2021). Report on Ming-Lun Chou's GDC 2021 talk: attacks and behaviors as data, longer tells and a dodge.
- [Building a Better Battle: The Halo 3 AI Objectives System](https://web.cs.wpi.edu/~rich/courses/imgd4000-d09/lectures/halo3.pdf) (Damián Isla, 2008). The layer above single attackers: where a squad holds and when it falls back.
- [NavMeshAgent](https://docs.unity3d.com/ScriptReference/AI.NavMeshAgent.html) (Unity). The agent that walks an enemy to its assigned place around the player.

Shipped games:

- **Ghost of Tsushima**: An enemy's opening attack winds up long enough to react, and follow-ups can be faster because the player is anticipating. One enemy may start winding up while another finishes, as long as the hits land at separate times. [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I)
- **God of War (2018)**: Let only a few enemies attack at once, give each a zone it may stand in instead of one best spot, keep off-screen ones in the quadrant where they were last seen, point to them with arrows and push hit enemies back into view. [Evolving Combat in 'God of War' for a New Perspective](https://www.youtube.com/watch?v=hE5tWF-Ou2k)
