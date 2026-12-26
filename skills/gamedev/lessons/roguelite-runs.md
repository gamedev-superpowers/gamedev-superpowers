# Roguelite runs

Also called: roguelite, roguelike, run based game, meta progression, permadeath, permanent upgrades, build synergy, run length, action roguelite, how to make a roguelike.

Decide what dies with the player, what stays, and why starting over sounds good. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/roguelite-runs/

## Symptoms

- every run feels the same
- players quit after dying
- upgrades do not feel like they matter
- players grind upgrades instead of getting better
- game gets too easy after a few hours
- new players cannot get past the first boss
- one build wins every time
- runs take too long
- the start of each run is boring

## Use it when

Runs pay off when a small set of rooms, enemies and rewards can combine in ways that stay surprising, and when losing and starting again is part of the pleasure. They fit a small team that cannot build dozens of hours of one-time levels. When your levels are few and hand-made and the story needs its order, checkpoints do the job better, and death should cost a minute, not a run.

## Not when

Don't add permadeath to a game of a few hand-made levels whose story needs its order. Don't add a permanent upgrade to get players past a room or boss they fail: fix that room first. Don't stack strong progression inside the run and strong progression between runs without testing both extremes.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- run length: how much a death costs
- time from death to control: whether another try happens
- what carries over: the reason to start again
- strength of permanent upgrades: whether skill or grinding wins
- cap on stat upgrades: how far a profile can outgrow the content
- rewards per offer and rerolls: how far the player steers a build
- tags and combinations between rewards: whether builds click
- rarity of build-defining pieces: whether runs differ
- variety of rooms and enemies: how long it stays fresh
- what differs in the first minute: whether openings blur together
- difficulty ladder or assist option: who stays

## Shipping bar

What a shipped version does that a first working version leaves out: Slay the Spire's team gathered anonymous data from every run, on death or victory, and could split it by difficulty level.

Signs of the first-try version, to look for in a render or a run:
- a death opens a score screen and a main menu
- balance is judged on the developer's own maxed profile
- a reward seen mostly in late rooms is read as overpowered

From [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0).

## Targets and checks

Record win rate, death room and run length for an empty profile and for a full one. If the full profile makes the first boss trivial, or the empty one can never beat it, upgrades are carrying the balance. Check how often each reward is taken when offered and which pairs appear in wins, keeping in mind that rewards found late look stronger than they are. Time death to control. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give the game a run structure. Split state in two: run state that resets on death and a saved profile that survives. A run is a seeded chain of rooms with a reward choice after most of them and a boss at the end. Offer 3 rewards from a tagged table, at least one sharing a tag with something the player already holds. Start values to tune: a winning run of 20 to 40 minutes and under 10 seconds from death to control. Add unlocks that widen choices before any that add raw power, and cap every stat upgrade. Add a debug switch that plays with an empty profile, and log seed, picks, death room, run time and profile level for every run.

- **Unity:** Rewards as ScriptableObjects with tags; the profile serialized to Application.persistentDataPath; one seeded System.Random per system so a run can be replayed.
- **Unreal:** A SaveGame object for the profile, run state on the GameInstance, rewards in a Data Table with Gameplay Tags, and FRandomStream for seeded rolls.
- **Godot:** Rewards as Resources with tags; the profile written under user:// with FileAccess or ResourceSaver; a RandomNumberGenerator with a stored seed.

## Traps

Ten identical minutes at the start of every run. Rewards that are all small percentages, so no pick changes how you play. A permanent upgrade that players must buy before the first boss is fair. Menus, scores and cutscenes between death and the next attempt. A death that gives nothing back, not a clue, an unlock or a line of story. Dice that can end a run with no answer.

## Build it in this order

1. Five rooms, one boss and a restart. Done when you are back in control within ten seconds of dying.
2. Eight rewards in two families that feed each other, three on offer after each room. Done when two runs in a row play differently.
3. A log of the seed, the picks and the room where each run ended. Done when you have twenty runs on paper and nothing carries over yet.
4. Fix the room that kills most and the reward nobody takes. Done when a careful player can beat the boss with an empty profile.
5. One thing that survives death, best an unlock that adds a choice. Done when twenty more runs show that the first boss is still a fight.
6. More rooms and rewards, then a cap on every upgrade that adds raw power.

## In VR

A headset session may be shorter than a run, so let the player suspend one between rooms. Restart in a calm, still space instead of dropping them straight back into fast movement.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Rogue Legacy Design Postmortem: Budget Development](https://www.youtube.com/watch?v=apfNODay1_s) (Teddy Lee and Kenny Lee (Cellar Door Games), 2014, Minutes 7 to 12 and 18 to 21). Why they kept upgrades across deaths, how short they wanted a life, and an upgrade price rule they disliked and kept.
- [Dead Cells: What the F*n!?](https://www.youtube.com/watch?v=OfSpBoA6TWw) (Sébastien Bénard (Motion Twin), 2019, Minutes 7 to 12). Turning permadeath into progress, and cutting the wait after a death.
- [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0) (Anthony Giovannetti (Mega Crit Games), 2019, Minutes 3 to 12). What balance means when runs differ, and how run data can mislead.
- [Level Up Your Game: The Untapped Potential of Roguelikes](https://www.youtube.com/watch?v=IE19Te46kYc) (Tom Cadwell (Riot Games), 2015, Minutes 57 to 61, in the questions). The case against strong progression between runs on top of strong progression inside them.
- [Hades exclusive: Supergiant explains why we love (and hate) roguelikes](https://www.tomsguide.com/features/hades-exclusive-interview-supergiant) (Tom's Guide, interview with Greg Kasavin, 2021). Why every run of Hades is meant to count, and what permanent upgrades are for.
- [Hades devs reveal how God Mode solves the worst thing about the genre](https://www.inverse.com/gaming/hades-god-mode-interview) (Inverse, interview with Greg Kasavin, 2021). An assist that grows with each death, with its numbers, and why it suits this game in particular.

Shipped games:

- **Hades**: Give every story event its own requirements, sort events into priority tiers so critical news beats small talk, pick at random inside what qualifies, and play through a whole bark table before any line comes back. [Breathing Life into Greek Myth: The Dialogue of 'Hades'](https://www.youtube.com/watch?v=m5KJSAj4afg)
