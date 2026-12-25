# Loot tables and pity systems

Also called: drop tables, drop rate, weighted random, pity timer, bad luck protection, gacha, random drops, loot drops, soft pity, weighted loot roll, FRandomStream, RNG streaks.

Weighted random drops, with guards against brutal bad luck. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/loot-tables-and-pity/

## Symptoms

- forum threads about 'cursed' accounts that never drop an item
- a crit or stun lands three times in a row and the fight feels unfair
- observed drop rates in telemetry differ from the design document
- players farm the same boss for hours with no reward
- a tweak to one table changes drops elsewhere

## Use it when

Drops, chests, crits and procs, gacha banners, card packs, random rewards. Use PRD or pity for effects players notice streaks in (crits, stuns, rare drops they farm for). Use true randomness when variance itself is the fun and outcomes are small.

## Not when

Don't add pity or PRD to drops where variance is the point (common trash loot, cosmetic rolls) or where players don't farm for the item. Don't use pity on real-money loot boxes to drive spending. Under about 100 entries a cumulative-weight scan is fast enough, so skip the alias method. In multiplayer, keep the rolls and pity counters on the server, not the client.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Drop chance: the average wait.
- Number of attempts in an hour: turns a chance into a time, which is what players feel.
- Limit on bad luck: a rising chance, a guarantee or a bag of outcomes cuts off the worst waits.
- Nested tables: choose the rarity first, then the item, so one can be tuned without the other.
- Duplicates: a drop the player already owns feels like a miss.
- Other ways to get it: crafting, trading or a vendor for people with no luck.
- What is shown: published odds and a visible counter change how the same chance is judged.
- Supply in a shared economy: more drops lower the price of the item.

## Shipping bar

What a shipped version does that a first working version leaves out: Diablo III added a pity timer so that a legendary item does drop in the end, because with enough players even a very unlikely run of bad luck happens to somebody. In the version Shay Pierce recommends, tables hold other tables and a weight can be a function: the legendary entry grows heavier with each miss and resets when it drops, and a table inside it adjusts the share of each class without touching the rest.

Signs of the first-try version, to look for in a render or a run:
- All items sit in one flat list, so adding one changes the chance of every other
- The counter for bad luck is lost when the game is saved or restarted
- A shuffled bag gives the same item at the end of one bag and the start of the next
- The random generator is seeded with the time, so players can find a pattern

From [Math for Game Programmers: Dark Secrets of the RNG](https://www.youtube.com/watch?v=J5qnnxFoBss).

## Targets and checks

Run 1,000,000 rolls with a fixed seed and print the observed rate (within about 0.2 percentage points of nominal for a 25% drop) and the longest miss streak. With pure random at 25% expect roughly 40 to 50; with pity it must never exceed the hard-pity limit. For PRD, assert that the solved constant gives an average rate equal to the nominal rate (about 8.5% for 25%). For hard pity, assert that the average including the guarantee equals the promised rate. Save and load mid-streak and check the counter survives. Print the effective percentage of every entry after any table edit.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement loot as data-defined weighted tables (entries: item or sub-table, weight, conditions). Use the alias method or a cumulative-weight binary search for large tables. Seed the RNG per player or per drop source so drops can be reproduced in tests. Add bad-luck protection to rare, wanted drops: either PRD (P = C * N since last success, C solved numerically for the nominal rate) or a hard pity counter, stored per player and per item group in the save. A hard guarantee raises the average: 5% with a guarantee on try 50 really gives 5.4%, and on try 20 it gives 7.8%. Lower the base chance until the simulated average is the promised rate (4.5% for the first case). Publish the effective rates, and run a 1,000,000-roll simulation in CI that checks the observed rate and the worst streak.

- **Unity:** Tables as ScriptableObjects; Unity.Mathematics.Random or System.Random seeded per source; store pity counters in the save data.
- **Unreal:** Data Tables for entries, FRandomStream for seeded rolls, pity counters in the SaveGame or player state on the server for multiplayer.
- **Godot:** Resources for tables, RandomNumberGenerator with an explicit seed per source; RandomNumberGenerator.rand_weighted for simple weighted picks.

## Traps

Using a nominal rate as the PRD constant, which lowers the real rate (C must be solved for, not copied). Adding a guarantee without lowering the base chance: a 5% drop with a guarantee on try 20 really comes 7.8% of the time. Pity counters not saved, so they reset on relog. Weights that do not add up the way designers think after adding entries. Hidden or misleading published odds, which in some regions breaks rules on loot box disclosure. Shared global RNG streams so one system's rolls change another's (bad for testing and determinism). Using pity on loot boxes bought with real money to drive spending; that links to problem-gambling concerns.

## In VR

Physical rewards (opening a chest with your hands, a weapon that visibly drops) have more impact in VR on Quest/standalone, PC VR and PSVR2, so streaks of nothing feel worse; use pity on wanted drops. Keep roll results server- or host-authoritative in multiplayer, never on the client that grabs the chest.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Level 4: Probability and Randomness](https://gamebalanceconcepts.wordpress.com/2010/07/28/level-4-probability-and-randomness/) (Ian Schreiber, 2010). The basics of dice, independent events and expected value for game balance.
- [Level 5: Probability and Randomness Gone Horribly Wrong](https://gamebalanceconcepts.wordpress.com/2010/08/04/level-5-probability-and-randomness-gone-horribly-wrong/) (Ian Schreiber, 2010). How players misread probability, and design responses to perceived unfairness.
- [A linear algorithm for generating random numbers with a given distribution](https://doi.org/10.1109/32.92917) (Michael D. Vose, 1991). The standard O(n) setup, O(1) sampling alias method for weighted tables.
- [Darts, Dice, and Coins: Sampling from a Discrete Distribution](https://www.keithschwarz.com/darts-dice-coins/) (Keith Schwarz, 2011). Clear walkthrough of weighted-sampling methods up to a numerically stable Vose alias method.
- [Calculate Pseudo Random for Dota 2](https://gist.github.com/SiAce/0a5ffadc0b58023ece037de16eb91c99) (SiAce, 2019). Code that solves the PRD constant C for a given nominal probability.
- [Video game loot boxes are linked to problem gambling: Results of a large-scale survey](https://doi.org/10.1371/journal.pone.0206767) (David Zendle, Paul Cairns, 2018). Survey evidence linking loot box spending to problem gambling, the ethical limit on paid random rewards.
- [Math for Game Programmers: Dark Secrets of the RNG](https://www.youtube.com/watch?v=J5qnnxFoBss) (Shay Pierce (Dire Wolf Digital), 2017, Minutes 1 to 16). Bags, pity timers and nested weighted tables, with bugs that reached live games.
