# Survivors-likes

Also called: survivors-like, survivor-like, Vampire Survivors like, bullet heaven, reverse bullet hell, auto shooter, horde survival, action roguelite, auto attack game.

You only steer. The weapons fire alone, and each level up you choose what you become. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/survivors-likes/

## Symptoms

- survivors game gets boring after a few minutes
- level up choices feel meaningless
- player stands still and wins
- every run ends up with the same build
- frame rate drops with lots of enemies
- died to something I could not see
- the first minutes are too slow
- one weapon is obviously the best
- nothing left to do late in the run

## Use it when

Choose this shape for short sessions, one-thumb or one-stick controls and a small team: a few enemy types and many upgrade combinations carry a lot of play. It is the wrong choice when the pleasure you want is aiming or timing. A twin-stick shooter keeps those. 20 Minutes Till Dawn's developer disliked auto-fire and made the player shoot and reload, for people who want more to master in a short session.

## Not when

Don't use auto-fire where aiming or timing is meant to be the skill, or with a few dangerous enemies whose openings the player should pick. Don't add missions, inventories or dialogue until moving and choosing are fun alone. Don't build a custom entity system before profiling shows that the enemy count needs it.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- spawn rate over the clock: how fast pressure rises
- enemy speed against player speed: whether a gap can be used
- XP needed per level: how often a choice comes
- cards per level up and rerolls: how far the player steers the build
- pickup radius: how often the player walks back into danger
- weapon and item slots: when a build has to commit
- combinations between items: whether a build clicks
- enemy shapes and speeds: whether movement has to change
- run length and ending: whether the game overstays
- effect brightness and clutter: whether threats can be read
- permanent upgrades: how much easier a later run is

## Shipping bar

What a shipped version does that a first working version leaves out: Deep Rock Galactic: Survivor's phone port moved the enemies out of the regular physics system into Burst jobs, steered them with a flow field, baked their single animation into textures for instancing, and drew damage numbers with a particle system.

Signs of the first-try version, to look for in a render or a run:
- an enemy is a full game object with its own animator and pathfinder
- each damage number builds a new text mesh
- gems are never merged or cleaned up and the frame rate falls late in the run

Measured cost: The port had about 1,850 MB to work with on a 3 GB iPad and aimed for at least 30 fps on a low-tier device.

From [Optimizing Deep Rock Galactic Survivor for mobile](https://unity.com/blog/optimizing-deep-rock-galactic-survivor-for-mobile).

## Targets and checks

Log each run: time of every level-up, cards offered and taken, damage by weapon, time and cause of death. The first choice should arrive within about 15 seconds. Run a bot that never moves: it should die well before the end. Check which upgrades are almost never taken. Spawn the enemy cap with every weapon active on the weakest target device and read the frame time. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a top-down survivors-like. The player only moves; each weapon fires by itself on its own cooldown, with its own targeting or pattern. Order: one enemy walking at the player, one weapon, XP gems dropped on death; a level-up that pauses and offers 3 upgrades; several weapon slots and passive items; pairs that combine; a spawn table keyed to the run clock; an ending at a fixed time. Starting values to tune: a 10 to 20 minute run, first level-up within 15 seconds, 1 enemy per second rising by 1 each minute, 300 alive at most, spawns just outside the view. Keep enemies, upgrades and the spawn table as data. Pool enemies, shots and gems, find neighbors with a grid, and draw enemies in batches.

- **Unity:** ScriptableObjects for weapons, upgrades and spawn tables; UnityEngine.Pool.ObjectPool for shots and gems; Graphics.RenderMeshInstanced for the horde, in batches (511 instances per call by default); C# jobs compiled with Burst for movement.
- **Unreal:** Data Tables for waves and upgrades; Instanced Static Mesh components with animation baked into textures, or Mass Entity, for the horde; Niagara for hit effects and damage numbers.
- **Godot:** Resources for weapons and upgrades; MultiMeshInstance2D for the horde and gems; move enemies from one script over arrays instead of one physics body each.

## Traps

Upgrades that add a few percent, so no pick is felt. A pickup radius so large that you never walk back into danger. One weapon that covers every side, so position stops mattering. Enemies that appear on top of the player. Effects so bright that they hide what hurts you. Extra objectives piled on until steering and choosing are no longer the game. One object with physics, script and text for each enemy, which falls over in the hundreds.

## Build it in this order

1. One enemy that walks at you, one weapon that fires alone, and gems. Done when testers circle back for gems without being told.
2. The level-up screen with three choices. Done when the first one comes within about 15 seconds.
3. A second and a third weapon that cover different directions. Done when each makes you stand somewhere else.
4. A table of which enemies arrive at which minute, and an ending. Done when a player who never moves dies well before it.
5. One pair of items that combine. Done when testers hope for the second half.
6. More enemies, up to the cap of 300, then more weapons. Done when the frame rate holds with every weapon firing on your weakest device.

## In VR

A horde on every side forces constant turning and hides what is behind. Look down on the arena like a tabletop, and do not carry a first-person camera through the crowd.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Vampire Survivors, l'intervista all'autore dietro al gioco e il successo improvviso](https://multiplayer.it/articoli/vampire-survivors-intervista.html) (Multiplayer.it, interview with Luca Galante, 2022, The answer about what is automated and what the player chooses). The maker's own account of why the attack is automatic and the Pac-Man comparison (in Italian).
- [Vampire Survivors creator 'didn't have a vision' when he started making the game](https://www.pcgamer.com/uk/vampire-survivors-creator-didnt-have-a-vision-when-he-started-making-the-game-that-allowed-him-to-quit-his-job/) (PC Gamer, interview with Luca Galante, 2022). How the weapons grew from two or three into combos, and why broken ones were allowed to stay.
- [Optimizing Deep Rock Galactic Survivor for mobile](https://unity.com/blog/optimizing-deep-rock-galactic-survivor-for-mobile) (Unity, interview with Marcus Ekelund and Fredrik Åkerblom (Piktiv), 2026). What gets expensive with thousands of enemies and what replaced each part.
- [How Deep Rock Galactic: Survivor's Levels Were Designed Around Mining](https://80.lv/articles/how-deep-rock-galactic-survivor-s-levels-were-designed-around-mining/) (80 Level, interview with Søren Lauge Boll (Funday Games), 2026). One twist on the genre, and what it forced on map size and pacing.
- ['Deep Rock Galactic: Survivor' finds joy in breaking 'Vampire Survivors'](https://www.nme.com/features/deep-rock-galactic-survivor-finds-joy-in-breaking-the-rules-of-vampire-survivors-3461649) (NME, interview with Funday Games, 2023). The month the team spent adding missions, and why they took them out.
- [20 Minutes Till Dawn's half-million-dollar week](https://howtomarketagame.com/2022/06/14/20-minutes-till-dawn/) (Chris Zukowski, How To Market A Game, 2022). Why one developer put manual shooting back in.
- [Brotato on Steam](https://store.steampowered.com/app/1942280/Brotato/) (Blobfish, 2023). The wave and run lengths of a game that added a shop to the formula.
- [Inside Halls of Torment: An Interview with Chasing Carrots](https://fullcleared.com/features/inside-halls-of-torment-an-interview-with-chasing-carrots/) (FullCleared, interview with Chasing Carrots, 2024). Rules borrowed from arcade shooters for fair movement, and the performance wall the team hit.
