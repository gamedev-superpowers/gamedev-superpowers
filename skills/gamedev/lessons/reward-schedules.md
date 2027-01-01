# Reward schedules and drops

Also called: variable ratio schedule, fixed ratio schedule, operant conditioning, Skinner box, intermittent reinforcement, daily rewards, login rewards, compulsion loop, variable rewards, reward timing, reinforcement schedule.

When rewards arrive shapes how people play. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/reward-schedules/

## Symptoms

- players stop after getting the rare item and never return
- forum threads about 200-kill dry streaks
- players save-scum chests
- engagement spikes only right before a guaranteed reward
- complaints that drops feel rigged

## Use it when

Loot, crafting materials, rare enemy spawns, critical hits, daily rewards and any repeated action with a chance of success. Prefer fixed, visible progress (XP bars, shard counters) for things players must get to finish the game.

## Not when

Don't use random drops for items the player must have to finish the game; use a fixed or visible progress counter. Skip pity timers on cosmetic or throwaway drops, and in a very short game players will see everything anyway. Do not add randomized rewards sold for real money without asking: they are regulated in several countries and need published odds. In an online game roll on the server, not the client.

## Targets and checks

Run a Monte Carlo test with 1,000,000 simulated players: the measured drop rate, pity included, must match the promised rate r, and the longest miss streak must never exceed the guarantee, ceil(2.5/r). For r = 0.05 pure random leaves about 7.3% of players with nothing after 51 tries (0.95^51); with pity that must be 0%. Add a test that saving and reloading, or reloading mid-roll, cannot change the next result. Log the pity counter and show it in the UI. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Start from the average drop rate r the design promises. Use a flat base chance for the first 1/r misses, then add half the base after each further miss, guarantee the drop after ceil(2.5/r) misses, and reset on a hit. Pity adds drops, so solve the base numerically until the average equals r: for r = 5% the base is about 2.9%, and using 5% as the base gives 6.7%; key the RNG per player and table so it cannot be rerolled by reloading, show progress toward the guarantee in the UI, and never sell randomized rewards for real money without published odds.

- **Unity:** Drop tables as ScriptableObjects; System.Random or Unity.Mathematics.Random seeded per player and table; persist pity counters with your save system.
- **Unreal:** Loot tables in DataTables (row = item, weight); FRandomStream seeded per table; pity counters on the PlayerState or SaveGame object.
- **Godot:** Drop tables as Resources with exported weights; RandomNumberGenerator with a stored seed/state per table; counters saved in ConfigFile or a save Resource.

## Traps

Adding pity on top of the planned drop rate, which quietly raises it. Pure random drops for a required item, so some players grind ten times longer than others. Rerollable RNG (save-scum) that makes the system a reload loop. Hidden odds. Stacking many low-probability gates in a row. Making the reward itself tiny so the schedule does all the work.

## In VR

Rewards in VR are physical: picking up and inspecting a drop takes seconds and arm movement, so fewer, more tangible rewards with strong haptic and audio confirmation work better than showers of small pickups.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Schedules of reinforcement](https://doi.org/10.1037/10627-000) (C. B. Ferster, B. F. Skinner, 1957). The original catalog of fixed/variable ratio and interval schedules and the response patterns each one produces.
- [A neural substrate of prediction and reward](https://doi.org/10.1126/science.275.5306.1593) (Wolfram Schultz, Peter Dayan, P. Read Montague, 1997). Dopamine neurons fire to unexpected rewards, shift to the cue once a reward is predicted, and dip when a predicted reward is missing.
- [What is the role of dopamine in reward: hedonic impact, reward learning, or incentive salience?](https://doi.org/10.1016/S0165-0173(98)00019-8) (Kent C. Berridge, Terry E. Robinson, 1998). Argues dopamine signals 'wanting' (incentive salience) rather than pleasure: the useful correction to 'dopamine hit' talk.
- [Video game loot boxes are linked to problem gambling: Results of a large-scale survey](https://doi.org/10.1371/journal.pone.0206767) (David Zendle, Paul Cairns, 2018). Survey of 7,422 gamers: loot-box spending correlated with problem-gambling severity. Read before shipping paid random rewards.
  - Verified fact: 7,422 gamers answered. What they spent on loot boxes went up with the severity of their problem gambling (eta squared 0.054). The survey shows a link, not which one causes the other.
- [Video game loot boxes are psychologically akin to gambling](https://doi.org/10.1038/s41562-018-0360-1) (Aaron Drummond, James D. Sauer, 2018). Checks loot boxes in 22 games against the psychological criteria for gambling.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, Ch. 11 The Player's Mind Is Driven by the Player's Motivation; Ch. 13 Game Mechanics Must Be in Balance). Intrinsic vs. extrinsic motivation and how rewards should be paced.
