# Constraint-based level generation

Also called: answer set programming, ASP, clingo, constraint solving, constraint programming, SAT, CP-SAT, declarative level generation, design space, shortcut-free puzzle.

Describe what a good level is and let a solver find one. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/constraint-level-gen/

## Symptoms

- generated levels are sometimes impossible to finish
- the puzzle can be solved without the mechanic it teaches
- every fix to the generator breaks another rule
- the generator rerolls for a long time and sometimes hangs
- all generated levels look the same

## Use it when

Use it when levels are small and the rules are strict: puzzles, lock-and-key rooms, one screen of a tactics map, placing a few dozen objects with guarantees. It suits design work where the rules keep changing, and offline generation where you ship the results. Wave function collapse covers the case where the only rule is which neighbors fit; reach for a general solver when you also need counts, distances, reachability or a required order. Skip it for large open terrain, for quality that is a matter of degree rather than yes or no, and when a short constructive generator already guarantees what you need.

## Not when

Do not use a solver for large maps in one piece, for graded qualities such as fun, or where carving plus a flood fill already guarantees what the game needs. Do not add a solver dependency to a shipped build without the user's agreement. Do not call a level valid because the solver returned it: the encoding can disagree with the game.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Grid size and number of placeable things: preparation time and memory
- How the rules are encoded (reachability, not move sequences): solve time by orders of magnitude
- Which constraints are hard: whether any level exists
- Solver randomness and heuristic: variety of the output
- Shortcut checks: level quality and a much harder search
- Splitting into stages or rooms: size of each solve and loss of global guarantees
- Offline batch or runtime: the time you can afford

## Targets and checks

Generate at least 1,000 levels from recorded seeds and assert every one passes the game-rules validator. For each forced mechanic, assert no solution exists without it. Log preparation time and search time separately, at the largest map size, with the 50th and 99th percentiles and the number of timeouts. Measure variety with a figure that matters in play (route length, key position, open area) and plot its spread. Feed the constraints an impossible case and assert the fallback loads. Regenerate after a game-rule change and rerun the validator. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Split the generator into three lists in one file the designer can read: choices (what the solver may place, with minimum and maximum counts), derived facts (reachability, distances, what a key opens) and constraints that must never happen. Prototype in clingo, or a CP-SAT or SAT solver if the project already has one. Generate offline and ship the levels as data unless runtime generation is required; then run the solver off the main thread with a seed, a time limit and a hand-made fallback. Check every output with an independent validator that uses the game's own movement and rules. Where a level must force a skill or item, state the unwanted route and reject levels that allow it: solve again with that item removed or that rule banned and require no solution. Randomize the solver's choices and compare outputs for sameness.

- **Unity:** No built-in constraint solver for level layout. Run clingo or another solver from an editor script and import its output into ScriptableObject assets, so builds ship data and no solver binary.
- **Unreal:** The PCG framework scatters and filters content and is not a general constraint solver. Run the solver from an editor utility or commandlet and save the results as Data Assets; if players need new levels at runtime, check that the solver's license and target platforms allow linking it.
- **Godot:** No built-in solver. Call it from an @tool script or an EditorScript and save each result as a Resource.

## Traps

Checking only that a solution exists, so the level can be finished by walking straight past the idea it was built to teach. Writing the path as a sequence of moves over many time steps when plain reachability would do, which multiplies the size of the problem. Running the solver with its default settings and shipping the first answers, which tend to look alike. Calling it from the game thread with no time limit. Adding constraints until no level exists and not knowing which one did it: add them one at a time and keep the failing set. Testing on 8 by 8 and shipping 40 by 40. Trusting the model of the rules more than the game: replay each level in the real movement code.

## In VR

A solve of unpredictable length must not sit in the frame. Generate before the level starts or ship the levels.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Answer Set Programming for Procedural Content Generation: A Design Space Approach](https://adamsmith.as/papers/tciaig-asp4pcg.pdf) (Adam M. Smith, Michael Mateas, 2011). The method: describe the space of content as a program, then narrow it with constraints, with worked maze examples and timings.
- [ASP with applications to mazes and levels](https://www.pcgbook.com/chapter08.pdf) (Mark J. Nelson, Adam M. Smith). A free tutorial from choice rules to dungeon levels with runnable clingo code.
- [A Case Study of Expressively Constrainable Level Design Automation Tools for a Puzzle Game](https://homes.cs.washington.edu/~zoran/answer-set-level-design.pdf) (Adam M. Smith, Erik Andersen, Michael Mateas, Zoran Popović, 2012). Refraction's puzzle tools built twice, by hand and with a solver, with code size and timings for both.
- [Quantifying over Play: Constraining Undesirable Solutions in Puzzle Design](https://grail.cs.washington.edu/wp-content/uploads/2015/08/smith2013qop.pdf) (Adam M. Smith, Eric Butler, Zoran Popović, 2013). Why a solvable puzzle can still be broken by a shortcut, and how to forbid every unwanted solution.
- [clingo](https://potassco.org/clingo/) (Potassco). The solver most ASP level generators are prototyped with.
- [Beyond WaveFunctionCollapse: Constraint-Based Tile Map Generation and Editing](https://www.gdcvault.com/play/1028925/AI-Summit-Beyond-WaveFunctionCollapse-Constraint) (Seth Cooper, 2023). General solvers for tile maps: constraints learned from examples, placement and reachability, infilling and repair.

Shipped games:

- **Townscaper**: Let the player build on an irregular grid whose dual is made only of four-sided cells, fill those with skewed corner pieces, and let a constraint solver pick pieces that fit together. Give rare pieces a high priority and strict edges. [How Townscaper Works: A Story Four Games in the Making](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making)
- **XCOM 2**: Build handmade plots with slots, fill them with handmade buildings and small cover pieces on one shared size base, and let rules on facing, driveways and zones decide what may go where. [Plot and Parcel: Procedural Level Design in XCOM 2](https://www.youtube.com/watch?v=5jrq5rDI4dk)
