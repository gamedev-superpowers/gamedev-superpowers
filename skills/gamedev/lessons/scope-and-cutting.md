# Scope: what to cut and when

Also called: scope creep, feature creep, cut list, descoping, scope hammering, nice to have, production planning.

The deadline stays, so features have to leave, and early is cheaper. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/scope-and-cutting/

## Symptoms

- the deadline gets closer and the task list gets longer
- many features are half finished and none is done
- polish and bug fixing are squeezed into the last weeks
- a new idea gets added and nothing is removed

## Use it when

Use it when you write the first plan, again each time something is added, and as soon as finished work falls behind the calendar. It matters most before a team starts making content, while a cut still costs little.

## Not when

Do not cut silently or decide for the person what matters: propose, with the cost of keeping. Do not cut saving, settings or accessibility basics only because they are not fun. Do not present a guessed estimate as a measured one.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- features: how many whole things are promised
- depth: how rough each one may stay
- content: the number of levels, enemies and lines
- reuse: fewer parts in more combinations
- order: the most central and riskiest work first, so that cuts happen early
- date and people: often the hardest to change

## Shipping bar

What a shipped version does that a first working version leaves out: Each part is judged by whether the game is ruined if it is bland, growth is allowed only toward the core, requests outside the scope are declined, and the amount that must be built before anything can be learned is kept small.

Signs of the first-try version, to look for in a render or a run:
- every item on the list is marked essential
- nothing has been removed since the plan was written
- cut features still appear in menus, tutorials or store text

From [Dealing with Scope Change in Heat Signature and Gunpoint](https://www.youtube.com/watch?v=r4-O_7wSyAQ).

## Targets and checks

Each week, count the features that are done (playable, tested, no blocking bug) against the features listed. If finished work grows more slowly than time runs out, cut again. After a cut, run the game from the title screen and confirm that no menu, prompt or save still points at the removed part. Search the project for the removed feature's name: no menu entry, tutorial line, save field or store text may still mention it.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

When asked to add a feature, or when the listed work is larger than the time left, write the list of features with a rough estimate for each and the date it is all due. Sort them into: the game is broken without it, a rough version is enough, nobody would miss it. Propose whole cuts first, say what each saves and what depends on it, and let the person decide. When something is added, name what comes out. Multiply the estimate by the team's measured ratio of actual to planned time, and say where that ratio came from. Remove a cut feature completely, including its UI, data and references.

- **Unity:** Give a Build Profile its own scene list, so a cut level or mode leaves the build without being deleted, and keep a cut system's entry points behind a custom scripting symbol.
- **Unreal:** Keep optional features in their own Game Feature plugins, so one can be left out without breaking the base game.
- **Godot:** Switch a cut mode off with a custom feature tag in the export preset, checked with OS.has_feature().

## Traps

Taking a little polish from everything instead of removing something. Keeping a feature because of the work already in it. Counting the building and forgetting testing, bug fixing and release. Accepting small requests without taking anything out. Waiting for the last month to cut. Hoping to work faster later instead of using the speed you have measured.

## In VR

Comfort options, other ways to move and testing on the headset are part of the scope, not extras. Count them before cutting content to make room.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Dealing with Scope Change in Heat Signature and Gunpoint](https://www.youtube.com/watch?v=r4-O_7wSyAQ) (Tom Francis, 2018). Two shipped games that grew far past their plans, and the questions Francis now asks about what to build.
- [Finishing a Game](https://makegames.tumblr.com/post/1136623767/finishing-a-game) (Derek Yu). Short, direct advice from the maker of Spelunky: cut to the core, save ideas for the next game.
- [Decide When to Stop](https://basecamp.com/shapeup/3.5-chapter-14) (Ryan Singer). How to decide what is good enough to ship, with a list of questions for cutting.
- [Fear of Scope: The #1 Reason We Make Ludicrous Production Decisions](https://www.gdcvault.com/play/1027880/) (Blazej Zywiczynski, 2022). Why scope makes teams anxious and gets cut late. The page gives only a summary of the talk.
- [Game Industry Problems: an Extensive Analysis of the Gray Literature](https://arxiv.org/abs/2009.02440) (Cristiano Politowski, Fabio Petrillo, Gabriel C. Ullmann, Yann-Gaël Guéhéneuc, 2020). Problems reported in 200 postmortems, including cut features, feature creep and optimistic estimates.
- ["What Went Right and What Went Wrong": An Analysis of 155 Postmortems from Game Development](https://thomas-zimmermann.com/publications/files/washburn-icse-2016.pdf) (Michael Washburn Jr., Pavithra Sathiyanarayanan, Meiyappan Nagappan, Thomas Zimmermann, Christian Bird, 2016). What 155 postmortems list as going right and wrong, with scope as one category.
- [Simulating a City, One Page at a Time](https://www.stonetronix.com/gdc-2013/SimCity-OnePage.pdf) (Stone Librande, 2013). Includes a scoping pass down to ten resources, made by looking at a printed diagram of how they connect.
- [République: Episode 1 Postmortem](https://www.gamedeveloper.com/production/r-publique-episode-1-postmortem) (Camouflaj). A studio that planned five episodes a year, then had to refocus everyone on the first.
- [Evidence Based Scheduling](https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/) (Joel Spolsky). How to correct estimates with your own history, why to plan a buffer, and the wood blocks that do not shrink.
- [Set Boundaries](https://basecamp.com/shapeup/1.2-chapter-03) (Ryan Singer). Start from the time you want to spend and shape the feature to fit it: fixed time, variable scope.

Shipped games:

- **Stardew Valley**: Let skill catch up by redoing early work, and cut what still is not fun after real effort. [Stardew Valley 10-year Anniversary Video (Retrospective & New Spouse Reveal)](https://www.youtube.com/watch?v=geiTg6Z7w3A)
- **FTL: Faster Than Light**: Hold one target feeling, build the simplest version of each idea and cut whatever does not serve it, even space combat's ship movement. ['FTL: Faster Than Light' Postmortem: Designing Without a Pitch](https://www.youtube.com/watch?v=P4Um97AUqp4)
- **Into the Breach**: Let one rule dictate the rest: enemies attack buildings that cannot move, pushing matters more than killing, weapons are only those the screen can explain, and upgrade systems that the combat cannot carry are cut. [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM)
- **RimWorld**: Treat the game as a story generator: threaten what characters care about instead of ending the run, make trouble last so events overlap, show little so players fill in intent, and cut what does not touch a character's emotional life. [RimWorld: Contrarian, Ridiculous, and Impossible Game Design Methods](https://www.youtube.com/watch?v=VdqhHKjepiE)
- **Darkest Dungeon**: Write a creative direction that does not depend on taste, then test art, camera, voice, features and trailers against it and cut what it does not need. [A Torch in the Dark: Using Creative Direction to Light The Darkest Dungeon](https://www.youtube.com/watch?v=k4ETK1C1KNs)
- **Super Mario Bros. Wonder**: Nintendo let the course itself transform, gathered ideas on sticky notes from the whole team, worked out what the good ones shared, and prototyped those in groups that mixed every craft. [2D and Tomorrow: How the Devs of ‘Super Mario Bros. Wonder’ Find Joy in Making Side-Scrolling Games](https://www.youtube.com/watch?v=DLyW2rmVukk)
- **Titanfall 2**: Before designing the sequel's levels, designers built small playable prototypes, each with a skill test, and showed them weekly, failures included. Levels drew on that library. [Designing Unforgettable Titanfall Single Player Levels with Action Blocks](https://www.youtube.com/watch?v=CkHGuHd9BgU)
- **Divinity: Original Sin 2**: Give the core story to a very small group, count unfinished placeholder lines, and measure every part of the game before release, because early access data only covers what early access contains. [The Making of Divinity: Original Sin 2](https://www.youtube.com/watch?v=uKwi_5nePZg)
- **Night in the Woods**: Give minor characters running stories that move on whether the player listens, let players miss them, and give the writer a plain text script that needs little programming. [Nuke Possum Springs: A Night in the Woods Design Postmortem](https://www.youtube.com/watch?v=Xzhe45Q8780)
- **Deus Ex**: Designers planned a skill path, an action path and a character interaction path past problems by hand. Early playable missions showed which game systems were dull and what to cut. [Postmortem: Ion Storm's Deus Ex](https://www.gamedeveloper.com/design/postmortem-ion-storm-s-i-deus-ex-i-)
- **Gunpoint**: Rank features by value for the work they cost, give an uncertain one about a day to find out what it takes, keep a list in order of importance, and ship when what is left matters little. [Lessons Learned Making Gunpoint Quickly Without Going Mad](https://www.youtube.com/watch?v=aXTOUnzNo64)
