# Teaching through level design

Also called: tutorial design, onboarding, introduce develop twist conclude, kishotenketsu, level design teaching, Mario 3D Land, safe introduction, learn by doing, no-text tutorial, environmental teaching, mechanic introduction, tutorial level.

Introduce, practice, twist, test. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/teaching-through-level-design/

## Symptoms

- players forget a mechanic two levels later
- tutorial completion is high but later deaths cluster on that mechanic
- players skip tutorial text
- playtesters solve a puzzle by accident and cannot repeat it
- the first real use of a mechanic causes a wall of deaths

## Use it when

Any mechanic the player must master: movement abilities, enemy types, puzzles, tools. Also onboarding a new control scheme. Less useful for narrative-only or sandbox games, where players set their own goals.

## Not when

Don't build the four-step teaching sequence for mechanics players already know (jump, shoot, open a door) or in sandbox and narrative games without a skill to master. In a very short game one room can introduce and test the mechanic. Check telemetry first to confirm players fail on this mechanic; if they fail elsewhere, more teaching won't help, and text pop-ups are not a fix.

## Targets and checks

Tag every segment with a mechanic ID and a step (introduce, develop, twist, conclude) and log first-attempt success per step. Starting targets, to adjust per game: introduce 90% or more, develop 75%, twist 50%, conclude 60%. Log every time a player hesitates over 5 seconds. Run 5 players who have never seen the game and change the level (not the text) wherever 3 or more fail the same step.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build each mechanic's first appearance as introduce (no fail state, ~30 s), develop (2-3 uses with mild risk), twist (combine with one earlier mechanic or change the context), conclude (a short test with a checkpoint just before); bring it back in later levels at increasing gaps, keep any text prompt to a single verb + button shown only after the player hesitates for ~5 s, and track first-attempt success per step in playtests.

- **Unity:** Tag each segment with a mechanic ID and step; log attempts and successes with Analytics custom events; ProBuilder for fast graybox iteration.
- **Unreal:** Data Layers or level instances per segment for quick reordering; log step outcomes via the Analytics plugin; graybox with Modeling Tools.
- **Godot:** One scene per segment instanced into a level; an autoload logs per-step attempts; CSG nodes for grayboxing.

## Traps

Teaching everything in a front-loaded tutorial and never revisiting it. Introducing a mechanic where failure is lethal. Twists that rely on a rule the player was never shown. Text boxes that interrupt play to explain what the level already shows. Testing only with people who already know the game.

## In VR

Players must learn the body movements themselves (reaching, throwing, climbing) as well as the rules, so the introduce step needs more time and real physical safety, and diegetic demonstrations work better than floating text.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Structure of Fun: Learning from Super Mario 3D Land's Director](https://www.gamedeveloper.com/design/the-structure-of-fun-learning-from-i-super-mario-3d-land-i-s-director) (Christian Nutt (interview with Koichi Hayashida), 2012). Hayashida describes building stages like a four-panel kishōtenketsu comic: introduce, develop, twist, conclude.
- [Super Mario 3D World's 4 Step Level Design](https://www.youtube.com/watch?v=dBmIkEvEBtA) (Mark Brown (Game Maker's Toolkit), 2015). Ten-minute walkthrough of introduce → develop → twist → conclude in real levels.
- [Test-Enhanced Learning](https://doi.org/10.1111/j.1467-9280.2006.01693.x) (Henry L. Roediger III, Jeffrey D. Karpicke, 2006). Retrieval practice beat restudying on tests 2 days and 1 week later, even though restudying felt more effective.
- [Distributed practice in verbal recall tasks: A review and quantitative synthesis](https://doi.org/10.1037/0033-2909.132.3.354) (Nicholas J. Cepeda, Harold Pashler, Edward Vul, John T. Wixted, Doug Rohrer, 2006). Meta-analysis of the spacing effect: spaced practice beats massed practice for retention.
- [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf) (David Speyrer, Brian Jacobson, 2006). How Valve playtested and iterated HL2's levels, including introducing a mechanic safely before testing the player on it.
- [Integrating Narrative and Design: A Portal Post-Mortem](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf) (Kim Swift, Erik Wolpaw, 2008). Portal's makers on weekly playtesting, teaching one portal idea per test chamber, and fitting the story around the puzzles.
- [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-) (Ken Birdwell, 1999). How small cross-discipline 'cabal' groups designed Half-Life's chapters and kept iterating them through playtests.
- [GDC 2012: 10 tutorial tips from Plants vs. Zombies creator George Fan](https://www.gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan) (Tom Curtis, Game Developer, 2012). Ten rules for teaching without a manual, from a strategy game that also reached people who did not play strategy games.
  - Verified fact: Fan aims for at most eight words on the screen at any moment, and says that he breaks the rule from time to time.

Shipped games:

- **Hi-Fi RUSH**: One rhythm system tells every object where the beat is, through Unreal delegates that Blueprints can use. When a player attacks early or late, the start of the animation is stretched or sped up so the impact lands on the beat, and pressing in time earns extras instead of avoiding a penalty. Jumps, dashes and parries are left alone. [Hi-Fi RUSH was inspired by Shaun of the Dead and Futurama](https://www.unrealengine.com/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama)
- **Portal (2007)**: Portal was playtested from its first week, every week. Afterward testers told the story back, and what they had missed was mostly cut, or moved into the scenery. The companion cube came from testing too: players forgot a box, so GLaDOS talks about it, and burning it teaches the move that wins the last fight. [Integrating Narrative and Design: A Portal Post-Mortem](https://cdn.fastly.steamstatic.com/apps/valve/2008/GDC2008_PortalPostMortem.pdf)
- **DOOM (1993)**: Tom Hall and John Romero revisit how a level designer could make a place feel larger and less predictable by using height changes and different lighting across connected spaces. [Classic Game Postmortem - DOOM](https://www.gdcvault.com/play/1014627/ClassicGame-Postmortem)
- **Super Mario Bros.**: Arrange the space so that a player who panics still gets the good thing and learns from the result. [Iwata Asks: Letting Everyone Know It Was A Good Mushroom](https://iwataasks.nintendo.com/interviews/wii/nsmb/0/3)
- **Baba Is You**: Re-read the whole level in passes whenever words change, give overriding rules a fixed priority, and design levels so players do not need to know the deep ordering. [Reading the Rules of Baba Is You](https://www.youtube.com/watch?v=Jf5O8S5GiOo)
- **Celeste**: Celeste gives each screen a small story and keeps it fixed through revisions. Whatever is not part of that story gets easier, and routes that cannot work are made to look impossible. [Level Design Workshop: Designing Celeste](https://www.youtube.com/watch?v=4RlpMhBKNr0)
- **Lemmings**: Gary Timmons made easy versions of hard levels by giving more skills, added new levels as simple as digging down, and ordered them into a smooth curve. [Classic Game Postmortem: Lemmings](https://www.youtube.com/watch?v=ybs5FR-uUNI)
