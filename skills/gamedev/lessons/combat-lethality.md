# Lethality and hits to kill

Also called: lethality, hits to kill, time to kill, TTK, sword sponge, bullet sponge, HP inflation, enemy health scaling, one hit kill, combat balance.

Decide how fast a fight ends before you tune any health bar. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/combat-lethality/

## Symptoms

- enemies feel like sword sponges
- bullet sponge enemies
- my attacks feel weak and weightless
- the game gets too easy after a few upgrades
- hard mode just takes longer
- boss fights are over in seconds
- players die before they understand what hit them

## Use it when

Any game where damage ends fights: action, shooters, RPGs, survival. Set the target before tuning weapons, health or difficulty. Damage and armor formulas decide the arithmetic; this decides what result the arithmetic should give.

## Not when

Don't change lethality when the complaint is about feedback: weak hit reactions, sound or hit stop can make a correct number feel wrong. Don't force a narrow band onto games whose pleasure is number growth. Don't copy another game's hit counts: they depend on attack speed, enemy count and defense.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- enemy health: hits to kill
- player damage and upgrade steps: whether gear is felt
- enemy damage: how many mistakes the player can make
- enemy blocking, dodging and armor: how a low health pool survives
- stagger and guard break: how the player gets through defense
- attack speed and recovery: hits per second, so the same count takes longer or shorter
- number of enemies and attackers at once: total length and pressure
- hit feedback: how strong each hit feels at the same number
- checkpoint distance: how costly high lethality is

## Shipping bar

What a shipped version does that a first working version leaves out: Hit counts held in a narrow band charted per stage and difficulty; harder modes raise enemy damage and aggression without raising enemy health or stagger; enemies defend their low health and the player can break the defense; duels tuned separately with a health bar; models for players who do little, some or all optional content.

Signs of the first-try version, to look for in a render or a run:
- Difficulty levels that only multiply health
- Upgrades that do not change any hit count
- Health bars needed to tell whether a hit did anything
- Bosses and fodder tuned by the same rule

From [Honoring the Blade: Lethality and Combat Balance in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=dKS2kaI3aXE).

## Targets and checks

Script or bot the common fights and count hits and seconds to kill at each stage with low, typical and high gear. Flag any enemy outside its range. In playtests with players who rush and players who do everything, compare actual hits per kill and deaths with the targets, and ask whether upgrades felt like they mattered. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write the target first: hits to kill each enemy type at each stage, and hits the player can take from each, as ranges. Derive health and damage from the targets using the damage players really have at that stage, including upgrades and optional content, not the starting weapon. Where the target is low, protect it with enemy behavior (block, dodge, spacing) and give the player a readable way through. Scale difficulty by enemy damage, aggression, attack mix and timing windows before health. Give duels and bosses their own targets and show progress when a fight takes many hits. Keep the numbers in one table and log hits per kill in play.

- **Unity:** Keep hits-to-kill targets in a ScriptableObject or table and compute health at spawn; log hits per kill with Analytics custom events.
- **Unreal:** Curve Tables or Data Tables keyed by stage for health and damage; with the Gameplay Ability System apply them as attributes and scalable floats in Gameplay Effects.
- **Godot:** Custom Resources per enemy with target hits per stage; an autoload computes health from the expected damage and records hits per kill.

## Traps

Raising health for every difficulty step. Balancing against the starting weapon. Showing big damage numbers that mean nothing without the health they are taken from. Using one lethality rule for crowds, duels and bosses. Lowering health without giving enemies a way to defend it.

## In VR

Melee hit counts interact with how hard and how often players swing. Count hits by distinct swings with a minimum speed, or a wrist flick will end fights at once.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Honoring the Blade: Lethality and Combat Balance in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=dKS2kaI3aXE) (Theodore Fishman (Sucker Punch), 2021, Minutes 2 to 7 on the prototypes, 13 to 17 on data and difficulty, 17 to 21 on duels and co-op). The failed approaches, the narrow hits-to-kill band and the places where the team had to break it.
- [How Obsidian fixed combat in The Outer Worlds 2](https://www.thumbsticks.com/how-obsidian-fixed-combat-in-the-outer-worlds-2/) (Thumbsticks, 2026). Report on Robert Donovan's GDC 2026 talk: balancing against a fixed damage value failed, and hits to kill replaced it.
- [Design in Detail: Changing the Time Between Shots for the Sniper Rifle from 0.5 to 0.7 Seconds for Halo 3](https://gdcvault.com/play/1012211) (Jaime Griesemer (Bungie), 2010). How one timing value that sets how fast a weapon kills was proposed, tested and judged.
- [Game Design Deep Dive: One-hit kills in Titan Souls](https://gamedeveloper.com/design/game-design-deep-dive-one-hit-kills-in-i-titan-souls-i-) (Mark Foster, 2015). The far end of lethality: one hit for player and boss, and what had to carry the difficulty instead.
- [Master of the Katana: Melee Combat in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=1ih5BxnJu2I) (Chris Zimmerman (Sucker Punch), 2021, Minutes 7 to 11). Keeping fast attacks powerful while stopping them from winning every fight.
- [Level 3: Transitive Mechanics and Cost Curves](https://gamebalanceconcepts.wordpress.com/2010/07/21/level-3-transitive-mechanics-and-cost-curves/) (Ian Schreiber, 2010). Keeping cost and power in step, which upgrades that change hit counts have to do.

Shipped games:

- **Darkest Dungeon**: Give stress its own visible meter that breaks into behavior the player cannot fully control, and close the tactics that let players ignore it. [Darkest Dungeon: A Design Postmortem](https://www.youtube.com/watch?v=0IUaGQhlPwo)
- **Halo 3**: Keep damage and range, which make the weapon what it is, and limit it through its cadence: 0.5 to 0.7 seconds between shots slows both missed follow-ups and spamming up close. [Changing the Time Between Shots for the Sniper Rifle from 0.5 to 0.7 Seconds for Halo 3](https://www.youtube.com/watch?v=8YJ53skc-k4)
