# Divergence, convergence & incubation

Also called: brainstorming, divergent thinking, convergent thinking, incubation, creative block, take a walk, ideation phases, diverge then converge, creative process, defer judgment, scratch scene for experiments.

Collect ideas first, judge them later, and take a walk in between. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/divergence-and-incubation/

## Symptoms

- Brainstorms die on the first critique
- Staring at the same stuck design doc for hours
- Every prototype looks like a small tweak of the first idea

## Use it when

Whenever a creative session stalls on a mediocre first draft, during design reviews that turn prematurely negative, or when solving a gnarly level-design or narrative knot.

## Not when

This is a process for creative blocks, not for implementation work. Don't run a long ideation session when the person asked for a specific feature or a bug fix; give 2-3 quick options and move on. An agent cannot incubate, so when a real break is needed hand the decision back to the human instead of faking it in one sitting.

## Targets and checks

Keep a log of the three blocks with timestamps: 20 minutes of divergence with at least 15 ideas and an empty score column, a break of at least 15 minutes (a gap in the log), then 20 minutes of convergence. The convergence table must score every idea against the written constraints and end with exactly two picks to prototype. If divergence produced fewer than 15 ideas or a pick was made before the break, redo that block.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Run ideation in three timed blocks: 20 minutes of pure divergence (target 15+ sketches or mechanics with zero criticism allowed), a mandatory incubation break away from the desk (a 15-minute walk or overnight sleep), and a 20-minute convergence pass that scores candidates against your constraints and picks two to prototype.

- **Unity:** Keep an `Experiments/` folder or separate prototype branch where rough scenes live without breaking the main vertical slice.
- **Unreal:** Use lightweight scratch levels for divergent mechanic spikes before promoting winners into the main project plugin.
- **Godot:** Spin up isolated scene files in a `sandbox/` directory so divergent ideas never tangle with production autoloads.

## Traps

Opening a brainstorm by debating feasibility and edge cases on idea #1. Staring at a broken design doc for six straight hours hoping brute force will unlock a fresh angle. Never converging: endlessly collecting moodboards and ideas without committing to a prototype.

## In VR

Stepping out of the headset for short breaks prevents both visual fatigue and design tunnel vision.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Give your ideas some legs: The positive effect of walking on creative thinking](https://doi.org/10.1037/a0036577) (Marily Oppezzo, Daniel L. Schwartz, 2014, Experiments 1–4). Controlled evidence that walking measurably boosts divergent idea generation by ~60%.
- [Stanford study finds walking improves creativity](https://news.stanford.edu/stories/2014/04/walking-vs-sitting-042414) (Stanford Report, 2014). The walking study in two pages: what people did, what changed, and what walking did not help with.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, Chapter 7, Brainstorming Tips (Defer Judgement & Incubate)). Practical habits for separating wild idea generation from analytical filtering.
- [Game Design Workshop: A Playcentric Approach to Creating Innovative Games, 4th ed.](https://www.gamedesignworkshop.com/) (Tracy Fullerton, 2018, Chapter 6, Conceptualization). Structured divergent brainstorming, mind-mapping and selection workflows for game teams.
- [Designing Games: A Guide to Engineering Experiences](https://tynansylvester.com/book/) (Tynan Sylvester, 2013, Part Three, on the process of design). How to keep yourself and a team motivated without fear, and how that bends decisions.

Shipped games:

- **Balatro**: Dress a new system in a theme people already know, put a hobby project down when the drive goes, and limit a demo by its content instead of its rounds. [The Balatro Timeline](https://localthunk.com/blog/balatro-timeline-3aarh)
- **Super Mario Bros. Wonder**: Nintendo let the course itself transform, gathered ideas on sticky notes from the whole team, worked out what the good ones shared, and prototyped those in groups that mixed every craft. [2D and Tomorrow: How the Devs of ‘Super Mario Bros. Wonder’ Find Joy in Making Side-Scrolling Games](https://www.youtube.com/watch?v=DLyW2rmVukk)
