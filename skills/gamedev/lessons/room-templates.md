# Room templates (Spelunky-style)

Also called: Spelunky level generation, room templates, critical path, chunk-based level generation, room grid, Derek Yu.

Walk a guaranteed path first, then fill each room from hand-made templates. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/room-templates/

## Symptoms

- random platformer levels are sometimes impossible
- the exit is sealed off in my cave generator
- random rooms feel samey and undesigned
- i reroll levels until one is valid and it is slow

## Use it when

Use it for platformers and side-view roguelikes where traversal must be guaranteed and rooms need designed moments (a trap, an altar, a shop). The idea generalizes: generate the structure that guarantees playability first (a path, a graph of locks and keys), then fill it with authored pieces. For top-down dungeons with free room shapes, use BSP or graph-based dungeon generation; for tile-level coherence, use wave function collapse.

## Not when

Do not use a fixed room grid when your game's appeal is open, irregular spaces; it shows. Do not use it for a few hand-crafted levels players will replay to master.

## Targets and checks

Generate 10,000 seeds and run a platformer-aware reachability search from entrance to exit (target: 100% reachable without rerolls). Run a unit test over all templates that checks the exits for their type are open. Log how often each template appears and make sure none dominates. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate on a 4x4 room grid. Walk the path: random start column on row 0, choose left/right, move until a wall or a 1-in-5 roll, then drop a row; mark types 1 (left-right), 2 (left-right-bottom; set when the walk drops out of it), 3 (left-right-top; set on the room entered from above), 4 (all four sides; a type 3 that the walk also drops out of), 0 (off path). Pick a template per room from a list keyed by type; templates are strings of 10x8 tiles where '1' solid, '0' air, '2' solid with p=0.5. Place entrance in the first path room and exit in the last. Validate templates in a unit test: every template keeps the exits its type promises open, also when all its '2' tiles come out solid. Debug view: room types, the path, the seed.

- **Unity:** Store templates as text assets or ScriptableObjects and stamp them into a Tilemap with SetTilesBlock. Use a seeded System.Random. An EditMode test can load every template and check its exits.
- **Unreal:** Represent rooms as Level Instances or Paper2D tile maps per type and place them on the grid from a subsystem with FRandomStream. Validate templates with an automation test.
- **Godot:** Store templates as strings or as small TileMapLayer scenes; stamp them with set_cell. A tool script (@tool) can preview a seed in the editor.

## Traps

Letting a template block an exit its type promises, which breaks the guarantee for every level that picks it; test all templates automatically. Rolling random 'maybe solid' tiles on the exit tiles themselves. Forgetting the room that is entered from above and left downward: it needs a floor hole and a ceiling hole (type 4 here; Spelunky calls it 2 and opens the top when the room above is also a 2). Too few templates per type, so rooms repeat within one level. Forgetting the side rooms (type 0), which is where optional loot and secrets make the level more than a corridor.

## In VR

Side-view room grids do not translate directly to VR, but the structure-first idea does: generate a guaranteed route through connected spaces, then fill each space from authored modules sized for comfortable room-scale movement.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Spelunky Generator Lessons](https://tinysubversions.com/spelunkyGen/) (Darius Kazemi, 2013). An interactive breakdown of Spelunky's generator, step by step: the path walk, room types 0–3, templates and probabilistic tiles.
- [Procedural Content Generation in Games](https://pcgbook.com/) (Noor Shaker, Julian Togelius, Mark J. Nelson, 2016). Chapter 3 covers constructive generation and chapter 5 grammars that, like room templates, separate structure from content.
- [Practical Procedural Generation for Everyone](https://www.gdcvault.com/play/1024213/Practical-Procedural-Generation-for) (Kate Compton, 2017). Why authored pieces plus generated structure produce more interesting results than raw randomness.
- [Building the Level Design of a procedurally generated Metroidvania: a hybrid approach](https://www.gamedeveloper.com/design/building-the-level-design-of-a-procedurally-generated-metroidvania-a-hybrid-approach-) (Sébastien Bénard, 2017). Dead Cells step by step: a fixed world, hand-made rooms and a graph for each biome.
  - Verified fact: Every biome has its own graph, which sets the length, the number of special rooms, how much of it is a maze and how far the exit is. For each node, the generator tries random rooms made for that biome until one fits.

Shipped games:

- **Galak-Z**: Rooms sit on a grid, ordered along a Hilbert curve. Sampling a random window of a larger curve keeps the path from being recognizable, and leftover neighbor cells become dead ends for treasure and objectives. Cellular automata only shape each fixed-size room, from templates that designers paint over. [Galak-Z: Forever: Building Space-Dungeons Organically](https://www.youtube.com/watch?v=38xLmlomvyE)
- **Spelunky**: A level is a grid of 4 by 4 rooms. The game draws a path from the entrance at the top to the exit at the bottom, then picks a hand-made template for each room according to the area and whether it is on the path. Random chunks inside a template add variety, and monsters, treasure and traps go in last. [The Spelunky HD Postmortem](https://www.youtube.com/watch?v=RiDy6CgBKqs)
- **Path of Exile**: Start the economy over on a fixed 13-week calendar, ship content large enough to market, and get variety by stacking random axes and reusing what exists. [Designing Path of Exile to Be Played Forever](https://www.youtube.com/watch?v=tmuy9fyNUjY)
- **XCOM 2**: Build handmade plots with slots, fill them with handmade buildings and small cover pieces on one shared size base, and let rules on facing, driveways and zones decide what may go where. [Plot and Parcel: Procedural Level Design in XCOM 2](https://www.youtube.com/watch?v=5jrq5rDI4dk)
