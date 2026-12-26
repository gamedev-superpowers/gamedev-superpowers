# Blockouts

Also called: blockout, greybox, graybox, whitebox, blockmesh, level metrics, scale figure, level prototype, metrics room, ProBuilder, CSG.

Play the boxes before you build the art. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/level-blockout/

## Symptoms

- the level feels too big and empty
- doors and corridors feel cramped
- testers can't make a jump that I can make
- we redo art every time the layout changes
- I want to block out a level before making art
- the level looks fine in the editor but plays badly

## Use it when

Any level where space affects play: jumping, cover, stealth, navigation, sense of scale. Start before the art and before the story of the place is fixed. When the open question is mood, writing or art direction, build one small finished slice and test that instead.

## Not when

Don't add art, lighting polish or clutter to a layout nobody has played. Don't use a blockout to answer a question it cannot: if the experience depends on scenery, voice or mood, build one small finished slice. Don't copy real-architecture sizes. In a 2D tile game the tilemap with placeholder tiles already is the blockout; no 3D tooling is needed.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Player metrics (size, speed, jump): every gap, door and distance is measured against them
- Width, height and length of spaces: decide how big and how fast the level feels
- Camera height and field of view: the same room reads bigger or smaller
- Surface color by role: lets testers tell floor, wall and climbable apart before art
- Who tests and what you tell them: the author already knows the route
- Pass order: rough layout of every level first, or one level polished first

## Shipping bar

What a shipped version does that a first working version leaves out: Bethesda built Fallout 3 and Skyrim levels in passes run across the whole game: a written concept, then a layout from kit pieces with no encounters, lighting or clutter and no kitbashing, then gameplay, then content complete, then art.

Signs of the first-try version, to look for in a render or a run:
- One level is polished while others do not exist yet
- Kit pieces are bent or stacked to hide a gap in the layout
- The level has only been flown through in the editor

From [Joel Burgess: GDC 2014 Transcript: The Iterative Level Design Process Used to Ship Fallout 3 and Skyrim](http://blog.joelburgess.com/2014/07/gdc-2014-transcript-iterative-level.html).

## Targets and checks

Play from spawn to exit with the real controller: every door, stair and jump on the main route works for you and for at least one person who has not seen it. Log positions and deaths, and time spawn-to-goal against the duration you intended.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before any art, build the level from engine primitives or a blockout tool with real collision. Read the player's size, run speed and jump height from the code or a running build and derive door, hall, step and gap sizes from them; build a test room with one of each. Add a player-sized scale reference, give each surface role (floor, wall, climbable, hazard) one flat color or grid, then play it with the real controller, not a free camera. Record where testers stop, fall or turn back and change geometry until those go away.

- **Unity:** ProBuilder for blockout geometry; NavMesh.CalculatePath to measure walking routes between two points.
- **Unreal:** Modeling Mode and its CubeGrid tool for blockout geometry.
- **Godot:** CSGBox3D and CSGCombiner3D with use_collision on, which the docs offer for prototyping levels; GridMap once a kit is settled.

## Traps

Judging scale from the editor camera instead of walking it. Adding art, lighting detail or clutter before the layout holds up. Sizing rooms like real architecture, which tends to make a level feel too big. Bending a modular piece to hide a layout problem. Only ever testing it yourself.

## In VR

Judge scale in the headset, not on the monitor: walk every space at the player's real eye height and check that things meant to be touched are within reach for short and seated players.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Level Design Book: Blockout](https://book.leveldesignbook.com/process/blockout) (The Level Design Book). What a blockout is for, a step-by-step process, common problems and cases where it did not help.
- [The Level Design Book: Metrics](https://book.leveldesignbook.com/process/blockout/metrics) (The Level Design Book). Player metrics against building guidelines, a metrics test map, and why real-world sizes mislead.
- [Joel Burgess: GDC 2014 Transcript: The Iterative Level Design Process Used to Ship Fallout 3 and Skyrim](http://blog.joelburgess.com/2014/07/gdc-2014-transcript-iterative-level.html) (Joel Burgess, 2014). The pass-by-pass process Bethesda used, with what is left out of each pass and why.
- [Invisible Intuition: Blockmesh and Lighting Tips to Guide Players](http://davidshaver.net/DShaver_Invisible_Intuition_DirectorsCut.pdf) (David Shaver, 2018). Why a Naughty Dog designer's blockmesh carries color and lighting, and what to test with it.
- [The Level Design Book: Playtesting](https://book.leveldesignbook.com/process/blockout/playtesting) (The Level Design Book). How to run a blockout test: a hypothesis, then watching behavior more than comments.
- [Level Design Fundamentals & Techniques](https://www.gdcvault.com/play/1022444/) (Joel Burgess, Lee Perry). Vault page of a level design tutorial covering layout, pacing and difficulty; the abstract lists the games used as examples.
- [Prototyping levels with CSG](https://docs.godotengine.org/en/stable/tutorials/3d/csg_tools.html) (Godot Engine documentation). Boxes, cylinders and boolean operations for greyboxing inside the engine.
- [Blocktober: Dirty Bomb](https://splashdamage.com/?p=5172) (Splash Damage, 2020). Level designers on blocking out a competitive map: main-path timing, combat ranges and daily playtests.

Shipped games:

- **Half-Life 2 (2004)**: Small groups of designers and programmers built 15 minutes of rough play at a time in plain orange maps, watched outside testers without helping them, and let each playtest set the next week's work. Art came after a level had tested well. [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf)
- **Mirror's Edge Catalyst**: Agree on a few keywords and concrete references, strip detail until only what has a purpose remains, settle the big shapes while the level is simple, and let color point the way. [Mirror's Edge Catalyst: Evolving and Creating a Style](https://www.youtube.com/watch?v=0N2-6ZTl5bs)
- **Untitled Goose Game**: Start each level from a real place that fits its gameplay needs, check the level against it while building, and change or swap the place when play demands it. [Google Maps, Not Greyboxes: Digital Location Scouting for 'Untitled Goose Game'](https://www.youtube.com/watch?v=tA-64QuWgLk)
- **Rayman Legends**: Give designers editable geometry that already wears the final art and updates while the game runs, and let artists work in a separate layer of the same level. [Rayman Legends: The Design Process Within the UbiArt Framework](https://www.youtube.com/watch?v=WFu1utKAZ18)
- **Titanfall 2**: Before designing the sequel's levels, designers built small playable prototypes, each with a skill test, and showed them weekly, failures included. Levels drew on that library. [Designing Unforgettable Titanfall Single Player Levels with Action Blocks](https://www.youtube.com/watch?v=CkHGuHd9BgU)
