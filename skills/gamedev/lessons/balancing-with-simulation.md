# Balancing with spreadsheets and simulation

Also called: game balance, Monte Carlo, DPS, damage per second, TTK, time to kill, cost curve, spreadsheet balancing, headless simulation, playtest bots, balance spreadsheet, power per cost.

Test thousands of fights in a spreadsheet before one playtest. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/balancing-with-simulation/

## Symptoms

- each balance patch introduces a new dominant option
- nobody can say why an item costs what it costs
- playtests spend hours finding math problems a sheet would catch in seconds
- the spreadsheet and the game disagree on a weapon's damage
- win rates for one class swing wildly between patches

## Use it when

Any game with many tunable options: weapons, units, cards, classes, items, economies. Most valuable for competitive and strategy games and live games with frequent balance patches. Small linear games can get away with a spreadsheet alone.

## Not when

Don't build a simulator for a game with a handful of options, one linear path, or a design that depends on feel (platformers, fixed-level puzzles); a spreadsheet of DPS and time-to-kill plus playtests is enough. Don't simulate while the rules are still changing, because the sim gets rewritten with them. If your bots play far worse than people, the win rates mislead, so test the bots on a case with known balance first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The numbers of the option itself: what everybody changes first
- How the bots play: an option that needs skill looks weak in clumsy hands
- Which options meet: an average hides one terrible matchup
- Combinations: two fair options can be broken together
- The copy of the rules: a sheet that differs from the game balances another game

## Targets and checks

Run 10,000 headless matches with a fixed seed and print win rate and number of games per option with a confidence interval; set a band such as 45% to 55% and fail the run outside it. Prove the sim can see imbalance: add a deliberately overpowered option (+50% damage) and confirm its win rate stands out. Check determinism by running the same seed twice and comparing results. Compare average game length and resource flow with playtest or telemetry, aiming within about 15%, and record how long 10,000 matches take.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep all tuning numbers in a single source of truth (data assets exported to or imported from a spreadsheet). In the sheet compute DPS, time-to-kill against reference enemies, effective HP and value per cost, and flag rows more than 10-15% off the cost curve. Build a headless simulation of the core rules (no rendering) that can run 10,000 matches with simple bot policies in seconds. Give every option at least 2,000 games: with 500, chance alone moves a win rate by more than 4 points either way. Report win rates per option, game length distributions and resource flows. Run it in CI on every balance change and fail if any option's win rate leaves a set band.

- **Unity:** Import/export ScriptableObject data to CSV or Google Sheets with an editor script; run the simulation as plain C# in an Edit Mode test or batch-mode build.
- **Unreal:** Data Tables and Curve Tables round-trip with CSV; run headless sims with a commandlet or automation tests; Gauntlet for larger automated runs.
- **Godot:** Resources exported to CSV/JSON; run simulations headless with godot --headless --script for CI.

## Traps

Spreadsheet numbers drifting from the game data because they are copied by hand. Simulations whose bots play so badly that win rates say nothing about real players. Balancing everything to exactly equal, which removes interesting choices. Trusting averages and missing combos or edge cases that break the game. Using only the model and skipping playtests, so the math is right but the game feels bad. Ignoring telemetry once the game is live.

## In VR

Simulations cannot model VR body mechanics well: reach, arm fatigue, tracking limits and how hard it is to aim while moving differ from flatscreen, and also between Quest/standalone, PC VR and PSVR2 controllers. Use the model for the math, then check time-to-kill and accuracy assumptions with in-headset telemetry on each target platform.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Level 3: Transitive Mechanics and Cost Curves](https://gamebalanceconcepts.wordpress.com/2010/07/21/level-3-transitive-mechanics-and-cost-curves/) (Ian Schreiber, 2010). How to build and use a cost curve in a spreadsheet.
- [Level 8: Metrics and Statistics](https://gamebalanceconcepts.wordpress.com/2010/08/25/level-8-metrics-and-statistics/) (Ian Schreiber, 2010). Using data from play and statistics to check balance.
- [Evaluating Competitive Game Balance with Restricted Play](https://homes.cs.washington.edu/~zoran/jaffe2012ecg.pdf) (Alexander Jaffe, Alex Miller, Erik Andersen, Yun-En Liu, Anna Karlin, Zoran Popović, 2012). Measuring balance by how well automated agents do when restricted to one strategy.
- [Demonstrating the Feasibility of Automatic Game Balancing](https://doi.org/10.1145/2908812.2908913) (Vanessa Volz, Günter Rudolph, Boris Naujoks, 2016). Evolutionary search plus simulated play to tune card decks toward balance goals.
- [Simulating Mechanics to Study Emergence in Games](https://doi.org/10.1609/aiide.v7i3.12477) (Joris Dormans, 2011). Machinations used to simulate and balance a game design before it was built.
- [Game Balance](https://www.routledge.com/Game-Balance/Schreiber-Romero/p/book/9781498799577) (Ian Schreiber, Brenda Romero, 2021, Chapter 24, Statistics, and Chapters 26 to 37 on spreadsheets). How to read a win rate, and how to build a balance sheet from the first formula.

Shipped games:

- **Sid Meier's Civilization**: Switching to turns drew the player in and gave them time to think ahead. The rest took shape as one designer rebuilt the game and another played each new version daily. [Classic Game Postmortem: Sid Meier's Civilization](https://www.youtube.com/watch?v=AJ-auWfJTts)
