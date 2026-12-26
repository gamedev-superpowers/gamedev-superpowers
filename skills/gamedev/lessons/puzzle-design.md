# Designing puzzles

Also called: puzzle dependency graph, solution sentence, tutorialisation, gating, red herring, softlock, aha moment, level solver, combinatorial puzzle.

One idea at a time, then two together. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/puzzle-design/

## Symptoms

- testers solve it without using the idea
- players are stuck and try random things
- players think they need faster hands when they do not
- a later level assumes a rule that was never taught
- an adventure can be left in a state with no way forward

## Use it when

Puzzle games, dungeon rooms, adventure-game gates and environmental puzzles in action games. Keep the puzzle and the reflex test apart: Taylor found that when a few levels demanded quick timing, players assumed many did.

## Not when

Do not add noise objects or red herrings to make a weak puzzle harder. Do not gate the whole game behind one puzzle without a second path or a hint.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of rules in play: what the player must hold in mind
- size of the space: how much can be tried
- distractors: more wrong paths, more noise
- reversibility: cost of trying
- order of levels: when each idea arrives
- parallel puzzles: a stuck player has somewhere else to go
- hints: time to recover

## Shipping bar

What a shipped version does that a first working version leaves out: Each idea is introduced alone, gated so that it cannot be skipped by accident, then layered; rooms are changed after watching testers break or miss them.

Signs of the first-try version, to look for in a render or a run:
- two new ideas in the first room that has either
- a shortcut that avoids the lesson
- clutter that looks interactive
- only the designer has played it

From [Portal developer commentary](https://theportalwiki.com/wiki/Portal_developer_commentary).

## Targets and checks

A solver finds every level solvable and lists all shortest solutions; each of them uses the intended rule. Run at least a few playtests with people who have never seen the level and record where they stop.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each puzzle write a one-sentence solution naming the rule it teaches or combines, then build the smallest layout where only that works and delete anything the sentence does not need. Introduce one rule per puzzle, then combine two. Keep reflex demands out of reasoning puzzles. Write a solver (search over moves) and use it to find solutions that skip the intended idea and levels that cannot be solved. Plan gates as a dependency graph, working backwards from the goal, and ask the user to watch fresh players.

- **Unity:** Keep level state as plain data separate from the scene so a solver can search it; Tilemap or ScriptableObject levels; record moves for replaying playtests.
- **Unreal:** Keep puzzle state in a plain struct that a solver can step; Data Assets per room; log each action with a timestamp.
- **Godot:** Keep puzzle state in plain data a script can search; a Resource per level; AStarGrid2D only for movement, not for whole-puzzle search.

## Traps

Introducing two new rules in the same room. A solution the player can do without knowing why it worked. A platform gap that looks almost possible. Testing only with people who know the game: your expert hands and your knowledge of the answer make it easy. Keeping a level because it was hard to build.

## In VR

Test reach and bending for every solution from seated and standing play, and never require a precise throw to prove a logic answer.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Puzzle Game Magic](https://media.gdcvault.com/gdc2019/presentations/Taylor_Brett_PuzzleGameMagic.pdf) (Brett Taylor (My Dog Zorro), 2019). Solution sentences, noise, ambiguous solutions and playtest advice from the maker of Linelight.
- [Portal developer commentary](https://theportalwiki.com/wiki/Portal_developer_commentary) (Valve, transcribed by the Portal Wiki). Room by room: what testers did and what changed to teach each idea.
- [System-Centric Puzzle Design in Patrick's Parabox](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Traynor_Patrick_SystemCentricPuzzle.pdf) (Patrick Traynor, 2024). Building puzzles that show off a system, smoothing the curve and testing with fresh players.
- [Puzzle Dependency Charts](https://grumpygamer.com/puzzle_dependency_charts) (Ron Gilbert). The chart adventure designers use to see bottlenecks and dead ends before building.
- [30 Puzzle Design Lessons From The World's Greatest Puzzle Communities](https://www.gdcvault.com/play/1027306/30-Puzzle-Design-Lessons-From) (Elyot Grant (Lunarch Studios)). What puzzle hunts and other puzzle communities know that video games can borrow.
- [Open-Ended Puzzle Design at Zachtronics](https://www.gdcvault.com/play/1025715/Open-Ended-Puzzle-Design-at) (Zachtronics, 2019). The other school: puzzles whose solutions the designers have not found themselves.
- [IndieCade: Inside Jonathan Blow's Puzzle Design Process](https://www.gamedeveloper.com/design/indiecade-inside-jonathan-blow-s-puzzle-design-process) (Game Developer). Following the consequences of one rule to find the puzzles hidden in it.

Shipped games:

- **Baba Is You**: Re-read the whole level in passes whenever words change, give overriding rules a fixed priority, and design levels so players do not need to know the deep ordering. [Reading the Rules of Baba Is You](https://www.youtube.com/watch?v=Jf5O8S5GiOo)
- **Into the Breach**: Let one rule dictate the rest: enemies attack buildings that cannot move, pushing matters more than killing, weapons are only those the screen can explain, and upgrade systems that the combat cannot carry are cut. [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM)
- **Opus Magnum**: Give a small toolset, an open task and unlimited room, so any working machine passes, then offer cost, cycles and area to players who want to improve. [Open-Ended Puzzle Design at Zachtronics](https://www.youtube.com/watch?v=U4uH1ynH3Rs)
- **Gunpoint**: Rank features by value for the work they cost, give an uncertain one about a day to find out what it takes, keep a list in order of importance, and ship when what is left matters little. [Lessons Learned Making Gunpoint Quickly Without Going Mad](https://www.youtube.com/watch?v=aXTOUnzNo64)
- **SpaceChem**: Give a set of tools that combine, a precise goal and an empty space, check that each goal is different, and show players histograms of how others did instead of a leaderboard. [Ahead of the Curve: The SpaceChem Postmortem](https://www.youtube.com/watch?v=lH7gL3ivgFA)
