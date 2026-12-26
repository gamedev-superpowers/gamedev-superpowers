# Progression curves

Also called: XP curve, leveling curve, experience curve, level-up curve, XP table, exponential XP, power curve, level scaling, grind length, time to level, CurveTable, AnimationCurve progression.

How much XP each level costs shapes how long the game feels. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/progression-curves/

## Symptoms

- players quit at a specific level where time per level suddenly jumps
- early levels fly by so fast that unlocks overwhelm the player
- max-level players outnumber everyone else within weeks
- content at the player's level is too easy or too hard
- players grind old content because it gives better XP per minute

## Use it when

Any game with levels, tiers, ranks or upgrade costs: RPGs, roguelites with meta-progression, battle passes, skill trees, crafting tiers. Also for difficulty ramps that must keep pace with player power.

## Not when

Don't pick a formula (especially an exponential) before you have decided how many minutes each level should take. Don't add a level system at all to a short or skill-based game; a 2-hour game rarely needs 50 levels, and unlocking abilities may work better. In roguelikes where power comes from gear or choices made inside a run, tune the run, not the level costs. Don't tune from a spreadsheet alone once playtest logs exist.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Cost of a level: the number everybody changes first
- Income at that level: often the real cause, when a zone has too few quests or slow enemies
- Power against enemies: slow fights lower the income without any change to the curve
- Pace of new things: a level that brings nothing new feels longer than it is
- Boosts and catch-up content: they flatten the curve for some players only

## Targets and checks

Print time per level (cost divided by income at that level) and cumulative hours for every level, and compare with the target curve; flag any level more than about 20% off. Compare the last level's time with the median of the previous five: a ratio above 3 is a cliff. Plot cost, time per level and power per level on one chart. Check against a bot run or playtest log that real minutes per level match the model within about 25%.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose a target minutes-per-level curve first (e.g. 5 min at level 2 rising to 60 min at the cap). Model expected income per minute at each level from content (enemies per minute, XP per enemy, quest XP). Derive cost(level) = target_minutes(level) * income(level). Fit a simple formula (polynomial or piecewise) to those values, store it as a data curve, and plot time per level, cumulative time and power per level. Validate against playtest telemetry and adjust the target curve, not the raw costs.

- **Unity:** Store the curve as an AnimationCurve or a table in a ScriptableObject; write an editor window that plots time per level from income assumptions.
- **Unreal:** Curve Float or Curve Table assets (importable from CSV); GAS attributes can scale by level using scalable floats tied to curve tables.
- **Godot:** Curve resources or an exported Array in a Resource; a small @tool script can draw time per level in the editor.

## Traps

Picking a formula because it looks nice instead of starting from time per level. Exponential costs with linear income, making the last few levels take longer than the rest of the game. Rewards that shrink relative to cost, so late levels feel empty. Power growth that outpaces enemy scaling, trivializing content (or the reverse, making leveling pointless). Not accounting for catch-up content and boosts, which flatten the curve for some players. Tuning only from spreadsheets without telemetry on real play speed.

## In VR

Physical effort makes play sessions shorter and more variable in VR, on Quest/standalone, PC VR and PSVR2, so measure progression in minutes of active play and aim for meaningful milestones within one 20-40 minute session rather than relying on long grinds.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Level 7: Advancement, Progression and Pacing](https://gamebalanceconcepts.wordpress.com/2010/08/18/level-7-advancement-progression-and-pacing/) (Ian Schreiber, 2010). Progression as challenge versus skill plus power, and how to pace power growth in PvE and PvP.
- [Level 2: Numeric Relationships](https://gamebalanceconcepts.wordpress.com/2010/07/14/level-2-numeric-relationships/) (Ian Schreiber, 2010). Linear, exponential and triangular relationships between game values.
- [Level 3: Transitive Mechanics and Cost Curves](https://gamebalanceconcepts.wordpress.com/2010/07/21/level-3-transitive-mechanics-and-cost-curves/) (Ian Schreiber, 2010). Deriving a cost curve so that cost and benefit grow together.
- [Experience](https://bulbapedia.bulbagarden.net/wiki/Experience) (Bulbapedia contributors, 2024). A documented real example of several published XP-curve families (fast, medium, slow, erratic) in one long-running series.
- [Game Balance](https://www.routledge.com/Game-Balance/Schreiber-Romero/p/book/9781498799577) (Ian Schreiber, Brenda Romero, 2021, Chapter 4, The Components of Progression: Curves, and Chapter 11, Progression in PvE Games). The book-length version: the shapes a curve can have, and how to pace a player against the world.

Shipped games:

- **Dome Keeper**: Waves of monsters put a clock on the mining, so which way to dig and how much to carry become real choices. What you bring back buys upgrades for digging or for fighting, and each phase gives the other its reason. [Dome Keeper — game overview](https://godotengine.org/showcase/dome-keeper/)
