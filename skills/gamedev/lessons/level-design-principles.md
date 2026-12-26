# Principles of good level design

Also called: level design principles, level review, good level design, player agency, optional challenge, backtracking, Ten Principles of Good Level Design, level critique.

A checklist you answer by playing. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/level-design-principles/

## Symptoms

- is this level any good
- review my level design
- the level is boring
- the level feels repetitive
- what makes a good level
- players get through the level but don't remember it

## Use it when

Reviewing a level before and after a playtest, giving another designer feedback, or deciding what to fix first. Pick the two or three principles that matter for this level; a horror maze and a first tutorial do not share a list.

## Not when

Don't treat the list as acceptance criteria; a level can break a principle on purpose, such as a maze meant to disorient. Don't use it to replace a playtest, and don't apply shooter or action advice to a puzzle or story level without asking what that level is for.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- The goal of the level: decides which principles matter
- Layout and sightlines: what can be understood without words
- Number of workable approaches: what-not-how needs more than one
- Optional routes and rewards: difficulty the player picks
- What changes on reuse: new enemies, tools or direction on the same space
- Enemy and item placement: often the cause of what looks like a layout problem

## Shipping bar

What a shipped version does that a first working version leaves out: Valve treated Half-Life 2 playtests as experiments: external players, no hints and no answers from the team, one or two week increments where the test set the next week's work, and reactions to trends without overcorrecting.

Signs of the first-try version, to look for in a render or a run:
- The only tester is the author
- Testers are coached past the spot that confuses them
- Every single comment turns into a change

From [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf).

## Targets and checks

Each principle you claim the level meets has an observation behind it from someone who did not build the level: a path log, a death cluster, a time, or what they did at a choice. A claim with no observation is reported as untested.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When asked to judge or improve a level, first write its goal in one sentence (what the player should feel, learn and do), pick the two or three principles that serve that goal, and turn each into something observable in a playtest or a log. Report each finding as place, observed behavior, principle and one change. Do not score all the principles or redesign the whole level.

- **Unity:** Log positions and deaths per level to a file, then draw them back with Debug.DrawLine.
- **Unreal:** Log positions and deaths to a file, then draw them back with Draw Debug Line.
- **Godot:** An autoload that appends position samples to a file under user://; draw them back with an ImmediateMesh.

## Traps

Grading a level against all ten at once. Arguing about a principle instead of watching someone play. Optional challenges the player cannot see, or cannot tell are risky. Reusing an area with nothing changed. Carrying a rule from one genre into another without asking what the level is for.

## In VR

Add two questions no flat-screen list has: does any space or movement cause discomfort, and can a seated or short player reach what the level asks them to.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Ten Principles of Good Level Design (Part 1)](https://www.gamedeveloper.com/design/ten-principles-of-good-level-design-part-1-) (Dan Taylor). The first five principles, each with shipped examples.
- [Ten Principles of Good Level Design (Part 2)](https://www.gamedeveloper.com/design/ten-principles-of-good-level-design-part-2-) (Dan Taylor). Empowerment, player-chosen difficulty, efficient reuse, emotion and mechanics.
- [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf) (David Speyrer, Brian Jacobson, 2006). How to test a level as an experiment, and which qualities only show once everything is together.
- [The Level Design Book: Flow](https://book.leveldesignbook.com/process/layout/flow) (The Level Design Book). Why awkward movement can be right: the answer depends on what the level is meant to do.
- [The Level Design Book: Playtesting](https://book.leveldesignbook.com/process/blockout/playtesting) (The Level Design Book). Turning a question about a level into a test you can run.
- [Joel Burgess: GDC 2014 Transcript: The Iterative Level Design Process Used to Ship Fallout 3 and Skyrim](http://blog.joelburgess.com/2014/07/gdc-2014-transcript-iterative-level.html) (Joel Burgess, 2014). Deciding which feedback to act on across many levels and many passes.

Shipped games:

- **Celeste**: Celeste gives each screen a small story and keeps it fixed through revisions. Whatever is not part of that story gets easier, and routes that cannot work are made to look impossible. [Level Design Workshop: Designing Celeste](https://www.youtube.com/watch?v=4RlpMhBKNr0)
- **Manifold Garden**: Give each outdoor space a layout recognizable at a glance, so its repeated copies act as a map, shape architecture so it shows how it is used, and put windows where hallways turn. [Manifold Garden: Level Design in Impossible Geometry](https://www.youtube.com/watch?v=ed2zmmcEryw)
- **Super Mario Bros. Wonder**: Nintendo let the course itself transform, gathered ideas on sticky notes from the whole team, worked out what the good ones shared, and prototyped those in groups that mixed every craft. [2D and Tomorrow: How the Devs of ‘Super Mario Bros. Wonder’ Find Joy in Making Side-Scrolling Games](https://www.youtube.com/watch?v=DLyW2rmVukk)
- **Deus Ex**: Designers planned a skill path, an action path and a character interaction path past problems by hand. Early playable missions showed which game systems were dull and what to cut. [Postmortem: Ion Storm's Deus Ex](https://www.gamedeveloper.com/design/postmortem-ion-storm-s-i-deus-ex-i-)
