# Metroidvania gates

Also called: metroidvania, ability gating, lock and key design, backtracking, sequence break, softlock, progression gates, interconnected world, how to make a metroidvania.

Abilities work as keys, old rooms pay again, and nobody gets locked in. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/metroidvania-gates/

## Symptoms

- players do not know where to go next
- backtracking is boring
- players forget where the locked doors were
- softlocked after a sequence break
- stuck in a pit without the ability to get out
- new ability only opens one door
- the map is confusing
- walking back takes too long
- players never return to old areas

## Use it when

Choose it when exploring and remembering places is the pleasure, and your movement is good enough to repeat for hours. It costs more than a line of levels, because every room has to work on the first visit and on later ones. If your story and difficulty need a fixed order, build levels in a line. If you want new places on every attempt, a run-based structure fits better.

## Not when

Don't gate a linear story with items only to make players walk back. Don't remove a skip that players enjoy unless it can strand them: add a way out instead. Don't lock the main path behind a secret. Don't add fast travel before shortcuts, which keep the world connected in the player's head.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of abilities: how often the world changes
- order and which gates are optional: how free the route is
- places each ability opens: whether coming back pays
- movement and combat uses of an ability: whether it is more than a key
- travel time, shortcuts and fast travel: cost of going back
- what the map records: how often players get lost
- landmarks and area identity: whether a place is remembered
- secrets and new enemies on old routes: whether a detour is dull
- world size: how much has to be kept in the head
- one-way drops and save points: where a softlock can happen
- skips and tight jumps: what experts can bypass

## Shipping bar

What a shipped version does that a first working version leaves out: Hollow Knight's team left in the skips it became aware of unless a player could easily get stuck, and linked areas in as many places as it could, which helps backtracking.

Signs of the first-try version, to look for in a render or a run:
- every ability has exactly one use
- the check of what is reachable lives in the designer's head
- a one-way drop leads somewhere with no exit for a new player

From [How to design a great Metroidvania map](https://www.pcgamer.com/how-to-design-a-great-metroidvania-map/).

## Targets and checks

Run the graph check in CI and load a few states it marks as odd by hand. Ask testers returning after a break where they would go next. Log the time each player spends without seeing a new room, pickup or shortcut, and where it spikes. Watch whether they return to a blocked door after getting its ability, and how long the trip takes. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Describe the world as data: rooms, doors with the abilities they need and whether they work both ways, pickups, save points and the goal. Write a check that explores every (room, abilities held) state from the start, with taking a pickup as a step of its own because players miss them, then walks back from the goal, and reports every reachable state that can no longer finish, every door that never opens and every unreachable pickup. Run it on each map change and add an edge for each skip testers find. Start values for a first game: 3 to 5 movement abilities, each used within a minute of pickup and opening at least two places already seen. Let the map record a blocked door with the ability it needs, and open shortcuts back to hubs.

- **Unity:** Rooms as additive scenes, doors and pickups as ScriptableObject data, and the graph check as an editor test in the Unity Test Framework.
- **Unreal:** Rooms as streaming levels, gates and pickups in Data Assets with Gameplay Tags for abilities, and the graph check as an Automation test.
- **Godot:** Rooms as PackedScenes, doors and pickups as Resources, and the graph check as a script run with --headless in CI.

## Traps

An ability that opens one door and does nothing else. A long walk back through rooms that have not changed. A map that shows rooms but not what stopped you there. A one-way drop into a place that needs an ability you might not have. A save point inside such a place. Trusting that no player will find a way around a gate.

## Build it in this order

1. A jump in six gray rooms with nothing to do. Done when testers keep moving around for the fun of it.
2. One ability, the door it opens and two rooms you have already seen that it changes. Done when testers go back without being told.
3. A map that marks blocked doors and what they need. Done when somebody returns after a day and knows where to go.
4. The check from the example, run on every map change. Done when it finds a trap that you put in on purpose.
5. A second ability and a shortcut back. Done when the walk to an old door is no longer the part testers complain about.
6. More areas, secrets, then art.

## In VR

A looping world is hard to hold in your head without a map at hand, so put one on the wrist or a held object. Gate progress with verbs that are comfortable in a headset, and test dashes and long falls before building the map around them.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How to design a great Metroidvania map](https://www.pcgamer.com/how-to-design-a-great-metroidvania-map/) (PC Gamer, interview with Ari Gibson and William Pellen (Team Cherry), 2017). The makers of Hollow Knight walk through their map sketches, what they cut and which skips they kept.
- [How Memory Shards help players find secrets in Prince of Persia: The Lost Crown](https://www.gamedeveloper.com/design/how-memory-shards-help-players-find-secrets-in-prince-of-persia-the-lost-crown) (Game Developer, with Rémi Boutin (Ubisoft Montpellier), 2024). A map tool for remembering blocked rooms, why it has a limit and how it was tuned.
- [Interview: Jacobo Luengo](https://shinesparkers.net/interviews/jacobo-luengo/) (Shinesparkers, with Jacobo Luengo (principal designer of Metroid Dread), 2024). What sequence breaking costs a team, with an editor's note on a route that ends in a softlock. The note does not say whether an update changed it.
- [Metroid Dread Report Vol. 10](https://metroid.nintendo.com/dread/news/metroid-dread-report-vol-10) (Nintendo, with notes from MercurySteam, 2021). Placing abilities, enemies and secrets for the next visit as well as the first.
- [Evaluation of Algorithms for Randomizing Key Item Locations in Game Worlds](https://www.ece.lsu.edu/lpeng/papers/IEEE-Acc-21.pdf) (Caleb Johnson and Lu Peng, 2021, Introduction and section III). A game world as a graph with locked and one-way edges, and how to compute what is reachable.
