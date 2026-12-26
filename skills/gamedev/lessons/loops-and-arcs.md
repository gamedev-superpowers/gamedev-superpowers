# Loops and arcs

Also called: core loop, narrative arc, skill atom, content treadmill, replayability, burnout, roguelite narrative, content consumption rate.

Some things you replay, some you use up. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/loops-and-arcs/

## Symptoms

- players finish the story and never come back
- players skip or complain about the same dialogue after every death
- retention depends on the next content update
- a roguelite feels the same after ten runs
- the team cannot make content as fast as players consume it

## Use it when

At the start of a design, and whenever you plan content. List what a player does in one session and mark each item as repeated or used once. Then ask how many hours of arcs you can really make. A short story game can be almost all arcs and be excellent. A game meant to be played for months needs a loop that holds up without new content.

## Not when

Do not force a short authored game into a loop to look longer: a good arc that ends is a valid design. Do not add randomness in place of a missing decision.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- depth of the core rules: how long repeating stays interesting
- variation of starting state: how different each repeat looks
- amount of authored arcs: how long the game stays new, at a production cost each
- what carries between repeats (items, unlocks, knowledge): why to start again
- skip and short forms: how much a repeat costs the player
- session length: how often arcs are reached

## Shipping bar

What a shipped version does that a first working version leaves out: Pre-written scenes sit inside the repeating loop and are picked from what happens in the run, such as meeting a character while health is low, so a repeat can bring a different line.

Signs of the first-try version, to look for in a render or a run:
- the same intro plays after every death
- no record of which lines were seen
- variety comes only from random layouts with identical decisions

From [How Supergiant weaves narrative rewards into Hades' cycle of perpetual death](https://www.gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death).

## Targets and checks

Replay the same section three times: list what was different for the player on the third pass. Measure arc seconds per run on a first and a tenth run; on the tenth, no unskippable arc may repeat.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

List everything one session contains and tag each item loop (the player repeats it and gets better or learns more) or arc (used up once seen: a line, a cutscene, a puzzle answer). Log which arc items a player has already seen and give repeats a skip, a shorter form or a different line chosen from the run's state. Before adding content to fix boredom, check whether the core loop still asks for a new decision; if it does not, change the loop. Report how many minutes of arcs exist and how fast a player consumes them.

- **Unity:** ScriptableObject per arc item with a seen flag kept in save data, not in the asset; PlayableDirector for cutscenes, with a skip that jumps the director to its end state.
- **Unreal:** Data Assets for arc items and a SaveGame object for what was seen; Sequencer level sequences for cutscenes with a skip input.
- **Godot:** A Resource per arc item and seen ids in a save file; AnimationPlayer for scripted sequences, seeking to the end to skip.

## Traps

Hiding a one-time arc inside a loop, so the player sits through the same speech after every death. Planning a long game on arcs you cannot keep producing. Adding randomness to a loop with no real decisions and calling it replayable: a new layout with the same choices soon reads as the same level. Cutting arcs entirely, when a story or a set piece is what draws a player in.

## In VR

Do not take the camera or repeat a locked-in-place speech on every retry: keep repeated arcs diegetic, ambient and interruptible.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Loops and Arcs](https://lostgarden.com/2012/04/30/loops-and-arcs/) (Daniel Cook, 2012). Defines both shapes, shows how games mix them and gives the question to ask of any design: what repeats and what does not.
- [The Chemistry of Game Design](https://lostgarden.com/2007/07/19/the-chemistry-of-game-design/) (Daniel Cook, 2007). The earlier model of a loop as a chain of skills the player learns, and where a player burns out in it.
- [Game Designers in Detail: Daniel Cook](https://gamecenter.nyu.edu/?p=5193) (NYU Game Center, 2012). Cook on the content treadmill and why they try to remove content production wherever they can.
- [Live, die, repeat: How Outer Wilds piques curiosity in an ambivalent solar system](https://www.gamedeveloper.com/design/live-die-repeat-how-i-outer-wilds-i-piques-curiosity-in-an-ambivalent-solar-system) (Game Developer). A time loop where the only thing carried forward is what the player has learned.
- [How Supergiant weaves narrative rewards into Hades' cycle of perpetual death](https://www.gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death) (Alissa McAloon, 2020). Authored scenes placed inside a repeating loop and chosen from what happened in the run.
- [How Spelunky's designer set out to create complexity with simplicity](https://www.gamedeveloper.com/design/how-i-spelunky-i-s-designer-set-out-to-create-complexity-with-simplicity) (Game Developer). A loop kept alive by simple behaviors that overlap differently in each floorplan.
- [The making of Outer Wilds: The many reincarnations of Mobius Digital's transcendent space adventure](https://www.gamesradar.com/the-making-of-outer-wilds) (GamesRadar+). How the team organised one-time discoveries so that each clue points at another.

Shipped games:

- **Path of Exile**: Start the economy over on a fixed 13-week calendar, ship content large enough to market, and get variety by stacking random axes and reusing what exists. [Designing Path of Exile to Be Played Forever](https://www.youtube.com/watch?v=tmuy9fyNUjY)
