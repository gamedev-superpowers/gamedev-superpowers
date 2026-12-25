# Tower defense

Also called: tower defense, tower defence, TD game, mazing, creep waves, wave spawner, tower range, lane defense, how to make a tower defense.

Place what cannot move, watch the wave test it, and know why it failed. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tower-defense/

## Symptoms

- one tower beats everything
- players build once and then just watch
- a wave is suddenly impossible
- nobody builds the short range towers
- players do not know why they lost
- money piles up late in the level
- early waves are boring
- enemies get stuck when the path is blocked
- every level is solved the same way

## Use it when

It suits players who like to plan, watch and fix, on any screen, with touch or a mouse. It is cheap to start: a path, a tower and an enemy already make a game. When the fun should be aiming or moving, an arena with enemies does that better. When the player should command an army that goes places, you are making a strategy game and need its controls.

## Not when

Don't add mazing to levels built around drawn paths and fixed spots. Don't add an enemy with a single counter. Don't fill the quiet time with a hero or clicking chores before the building decisions are interesting. Don't add towers that do the same job with other numbers.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- range: coverage and time on target
- damage and fire rate: kill speed and overkill
- enemy speed: seconds inside each circle
- path shape: how good the best spot is
- number and place of build spots: how hard the choice is
- starting money, rewards and interest: when the next tower comes
- health growth per wave: where difficulty spikes
- enemy kinds and counters: whether towers differ
- information before a wave: whether a loss was fair
- pause, speed and early call: how long the dead time is
- sell refund and upgrades: cost of a mistake

## Shipping bar

What a shipped version does that a first working version leaves out: Defender's Quest shows full stats for any tower or enemy and details of each coming wave, accepts orders while paused and runs from quarter speed to four times speed.

Signs of the first-try version, to look for in a render or a run:
- range appears only after the tower is paid for
- the next wave is a surprise
- no way to pause and build, or to speed up a solved wave

From [Optimizing Tower Defense for FOCUS and THINKING - Defender's Quest](https://www.gamedeveloper.com/design/optimizing-tower-defense-for-focus-and-thinking---defender-s-quest).

## Targets and checks

Log per wave: health destroyed and leaked, money earned and spent, towers built and sold, seconds without input. Run bots that build only one tower type: if one wins every level, fix it. Check that each wave can be beaten with the money available by then. For mazing, try to close every route in a test and confirm one always remains. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a tower defense. Default to drawn paths with build spots, not mazing. Keep towers, enemies and waves as data: cost, damage, fire rate, range; health, speed, reward; per wave what, how many, when. Order: one path, tower and enemy with money and lives; a wave list with a preview of the next; range shown before placing; upgrade and sell; two or three towers and enemy kinds that make each other matter; pause, speed up, call the next wave early for a bonus. Starting values to tune: towers cost 50, 10 damage, 1 shot per second, range 3 tiles; wave one is 8 enemies, 30 health, 1 tile per second, 1 second apart; start money 100, since two such towers hold it and one does not; each wave's total health 15 to 25 percent over the last. Compute firing time per build spot and simulate waves without graphics to tune.

- **Unity:** Towers, enemies and waves as ScriptableObjects; a Tilemap or grid component for build spots; for mazing a flow field, or NavMesh with carving NavMeshObstacles, where a route counts only if its path status is PathComplete; ObjectPool for shots and enemies.
- **Unreal:** Data Tables for towers and waves; Data Assets for enemy types; for mazing a grid search of your own, or a navigation mesh with Runtime Generation set to Dynamic; Set Global Time Dilation for speed.
- **Godot:** Resources for towers and waves; TileMapLayer for the board; Path2D with PathFollow2D (turn loop off) for drawn paths, AStarGrid2D with set_point_solid for mazing; Engine.time_scale for speed, which makes each physics tick cover more time.

## Traps

One long-range tower that beats every other. An enemy that only one tower can hurt, so the level becomes a shopping check. A wave that brings something new with no warning. Dozens of towers, half of them never worth building. Minutes of watching with nothing to decide. In a mazing game, a way to wall the path shut, or to make enemies pace back and forth forever.

## Build it in this order

1. One road with a hairpin, ten lives and the eight enemies from the example. Done when all eight get through and two lives are left.
2. One tower with the numbers above, and its circle shown before you pay. Done when it stops two beside the straight road and four in the hairpin.
3. Money for two towers, a reward for each kill, and ten waves with the next one shown. Done when two towers hold the first wave and one does not.
4. Upgrading and selling, then a tower that is short and strong and an enemy that makes you want it. Done when testers build both kinds.
5. Pause, double speed and a bonus for calling the next wave early. Done when nobody sits waiting for a wave.
6. A second map, once testers argue about the best spot on the first.

## In VR

A board on a table in front of the player suits the genre: towers placed by hand, enemies small. Keep the whole map within an easy head turn and put money and the next wave on the table edge.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Optimizing Tower Defense for FOCUS and THINKING - Defender's Quest](https://www.gamedeveloper.com/design/optimizing-tower-defense-for-focus-and-thinking---defender-s-quest) (Lars Doucet (Level Up Labs), 2014). A maker's rules for the genre, with reasons: information, time control, range, single counters and mazing.
- [How I Got My Mom to Play Through Plants vs. Zombies](https://www.youtube.com/watch?v=fbzhHSexzpY) (George Fan (PopCap), 2012, Minutes 17 to 26). How a price change taught new players to build their economy first.
- [Making a Hit Tower Defense Game: A Top App Dev Interview](https://www.kodeco.com/30636/top-developer-interviews-ironhide-game-studio) (Kodeco, interview with Alvaro Azofra (Ironhide), 2013). Why Kingdom Rush set out to keep the player busy during a fight.
- [Kingdom Rush - the wonderful Campaign level design](https://www.gamedeveloper.com/design/kingdom-rush---the-wonderful-campaign-level-design) (Game Developer community blog). A level by level reading, with how calling a wave early pays.
- [A Course About Game Balance](https://www.youtube.com/watch?v=tR-9oXiytsk) (Ian Schreiber, 2016, Minute 13). Desktop Tower Defense as an exercise in values that depend on the board and the next wave.
- [Gnomes: Tower Defense with 10-month dev time hits $367,484](https://howtomarketagame.com/2025/08/13/gnomes-tower-defense-with-10-month-dev-time-hits-367484/) (Chris Zukowski (How To Market A Game), 2025). A small, quick tower defense that bends the rule about fixed towers without breaking it.
