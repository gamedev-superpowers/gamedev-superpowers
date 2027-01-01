# Finishing a game

Also called: finishing a game, shipping, release checklist, planning fallacy, scope, last 10 percent, estimation, unfinished game.

Why the last part takes so long, and habits that get you to release. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/finishing-a-game/

## Symptoms

- the game has looked almost done for months
- there is a prototype level but no menu, save or ending
- the release date has moved again
- someone wants to rewrite the code or switch engines late
- new features arrive while old ones stay half finished

## Use it when

From the first week of any project you mean to release, and again when a game has looked nearly done for months. A prototype built to answer one question is different: answer the question and throw the prototype away.

## Not when

Do not refactor, change engine or add systems to a project that is trying to release unless a named blocker requires it. Do not cut features on your own: propose each cut with what it saves. Do not call the game finished because it runs in the editor.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- scope: how many features, levels and modes must exist at release
- quality bar: how polished each of them must be
- time: the hours a week that really go into the game
- date: an outside deadline, such as a competition or festival, forces decisions
- tools: an existing engine and libraries instead of your own
- assets: licensed or free assets instead of made ones, at the price of looking familiar
- platforms: each one adds builds, input and requirements
- order: one complete path first, content after

## Shipping bar

What a shipped version does that a first working version leaves out: Has the parts a prototype skips (a title screen, menus, screen transitions, saving and loading) and has been through the months of detail work and bug fixing that come after a system first works.

Signs of the first-try version, to look for in a render or a run:
- The game starts inside a level and the only way out is closing the window
- Winning or losing leads nowhere
- Progress is gone after a restart
- Only the developer's computer has ever run it

From [Finishing a Game](https://makegames.tumblr.com/post/1136623767/finishing-a-game).

## Targets and checks

Run the exported build with no saved data and complete the whole path without the editor: first launch, new game, pause, settings kept after a restart, save and continue, ending, quit. Report which steps fail or are missing. State the items left, the closing rate of the last four weeks and the date that rate implies. Record the number of open must-fix items each week: it has to fall. If it does not, something must be cut.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before adding content, check that the game has one complete path: start an exported build, reach a level from a title screen, pause, change a setting, quit, relaunch and continue, finish or fail, and return to the title. Build the missing parts first, in their plainest form. Then list what is left as items of a day or less, ask the person how many hours a week they have and when they want to release, and compare the list with the rate at which items have been closed (from git history or the tracker). If it does not fit, propose cuts of whole features and let the person choose. From the feature freeze on, mark each open item as must fix (crash, lost progress, blocked player, store requirement) or nice to have, and work on the must-fix items only.

- **Unity:** Make a release build profile early (File > Build Profiles) and run the built player on a second computer, not only Play mode.
- **Unreal:** Package the project early for the target platform and test the packaged build, not only Play In Editor.
- **Godot:** Add an export preset and run `godot --headless --export-release <preset> <path>` early, then play the exported file instead of the editor run.

## Traps

Counting features that exist as features that are done. Starting over because the code is messy. Adding the new idea to this game instead of saving it for the next one. Building an engine or tools the game does not need. Leaving menus, saves and the first export to the last week. Polishing the first level while the last one does not exist. Treating every bug as equally urgent.

## In VR

Put comfort settings, recentering and a seated or standing choice in the first complete path, and count them in the plan.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Finishing a Game](https://makegames.tumblr.com/post/1136623767/finishing-a-game) (Derek Yu). Fifteen habits from the maker of Spelunky, from prototyping first to cutting and getting through the last 10 percent.
- [No Time, No Budget, No Problem: Finishing The First Tree](https://www.youtube.com/watch?v=g5f7yixtQPc) (David Wehle, 2019). A solo developer with a job and a family gives the hours, the money, the shortcuts and what they cost.
- [Exploring the "Planning Fallacy": Why People Underestimate Their Task Completion Times](https://bear.warrington.ufl.edu/brenner/mar7588/Papers/buehler-et-al-1994.pdf) (Roger Buehler, Dale Griffin and Michael Ross, 1994). The study behind the optimism of finishing dates: predictions follow the plan, not the record of past tasks.
  - Verified fact: Students expected to finish their theses in 33.9 days on average and took 55.5.
- ["What Went Right and What Went Wrong": An Analysis of 155 Postmortems from Game Development](https://thomas-zimmermann.com/publications/files/washburn-icse-2016.pdf) (Michael Washburn Jr., Pavithra Sathiyanarayanan, Meiyappan Nagappan, Thomas Zimmermann, Christian Bird, 2016). What 155 game teams said went wrong, with obstacles and schedule at the top.
- [Game Industry Problems: an Extensive Analysis of the Gray Literature](https://arxiv.org/abs/2009.02440) (Cristiano Politowski, Fabio Petrillo, Gabriel C. Ullmann, Yann-Gaël Guéhéneuc, 2020). Underestimation and missing people are among the most repeated problems in 200 postmortems.
- [Spelunky](https://bossfightbooks.com/products/spelunky-by-derek-yu) (Derek Yu, 2016, The pages on finishing the first version and remaking it). Yu follows one game from a small free version to a released remake.
- [Release Process](https://partner.steamgames.com/doc/store/releasing) (Valve). The checklists, the reviews and the two weeks as coming soon that stand between a finished build and a sale on Steam.
- [Review Process](https://partner.steamgames.com/doc/store/review_process) (Valve). What Valve checks in the store page and the build, and why to submit at least seven business days ahead.
- [Evidence Based Scheduling](https://www.joelonsoftware.com/2007/10/26/evidence-based-scheduling/) (Joel Spolsky). Shows how to track the ship date over time, and what it means when it moves away faster than the days pass.
- [Decide When to Stop](https://basecamp.com/shapeup/3.5-chapter-14) (Ryan Singer). How a team tells must-haves from nice-to-haves at the end, and treats found bugs as optional until proven otherwise.
- [Exporting projects](https://docs.godotengine.org/en/stable/tutorials/export/exporting_projects.html) (Godot Engine). How to make a release build from the command line in one engine, so that it can happen every week.

Shipped games:

- **Gunpoint**: Rank features by value for the work they cost, give an uncertain one about a day to find out what it takes, keep a list in order of importance, and ship when what is left matters little. [Lessons Learned Making Gunpoint Quickly Without Going Mad](https://www.youtube.com/watch?v=aXTOUnzNo64)
