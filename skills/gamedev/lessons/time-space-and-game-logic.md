# Turns, real time and hybrids

Also called: turn-based, real-time, real-time with pause, active pause, simultaneous turns, simultaneous resolution, turn order, energy system, action points, time pressure, grid-based, tactics.

When things happen decides what the player has time to think about. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/time-space-and-game-logic/

## Symptoms

- combat is too frantic to read
- players wait too long between their turns
- the game freezes while it waits for input
- pausing does not let players give orders
- simultaneous moves favor the first player
- turns drag late in a match

## Use it when

Use it at the start of a project, and again when playtests say combat is too frantic to read or too slow to sit through. Before changing genre, try a middle road: a slower clock, a pause with queued orders, a shorter turn, or choosing at the same time.

## Not when

Don't convert a game between turns and real time to fix one complaint; try slowing, pausing, queueing or a smaller decision first. Don't put turns into play whose pleasure is movement, or real time into play that needs several systems read at once.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- clock: player, turn order, committed orders or real time
- time pressure: how long a decision may take
- load: how many things must be controlled and read at once
- pause and preview: what can be inspected and queued
- space: grid or continuous, and so how exactly a player can plan
- waiting: what the others do during a turn

## Targets and checks

Play one encounter and record the time and the number of actions for each decision. Submit the same simultaneous orders in a different order and assert the same result. Pause in the middle of an action and check that input, UI and previews respond and that no simulation state changes.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write down what advances the clock (the player's action, a turn order, everyone's committed orders or real time) and what that is meant to test: planning, prediction or reaction. Keep the simulation step apart from the render loop, so that a waiting turn still animates and takes input. Make actions data that is chosen first and resolved second, resolve simultaneous orders from one snapshot with written collision and tie rules, and in pause modes let the player inspect and give orders while time is stopped.

- **Unity:** Time.timeScale = 0 pauses work that is frame-rate independent; time menus and previews with Time.unscaledDeltaTime. For turns keep your own turn queue instead of scaling time.
- **Unreal:** Set Game Paused stops play and Set Global Time Dilation slows it for a tactical mode; keep turn order in your own manager rather than deriving it from frame timing.
- **Godot:** get_tree().paused = true pauses the tree; set process_mode on command UI so it keeps running. Engine.time_scale slows play.

## Traps

Halting the whole program to wait for the player, so animations and menus freeze. Resolving simultaneous orders in list order, which quietly favors player one. A pause in which you cannot inspect or order anything. Time pressure on a game with more systems than a new player can juggle. Turns that make others wait with nothing to do.

## In VR

Time effects are comfortable only while the view stays live: never freeze or slow head or hand tracking when the world pauses, and keep rendering at full rate.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GD Column 8: Turn-Based vs. Real-Time](https://www.designer-notes.com/game-developer-column-8-turn-based-vs-real-time/) (Soren Johnson, 2009). The trade-offs side by side, Civilization's real-time prototype, and the hybrids between the two.
- [A Turn-Based Game Loop](https://journal.stuffwithstuff.com/2014/07/15/a-turn-based-game-loop/) (Robert Nystrom, 2014). Actions as objects, speed through energy, and a loop that waits for the player without blocking.
- [Game Loop](https://gameprogrammingpatterns.com/game-loop.html) (Robert Nystrom, 2014). Why even a turn-based game needs a loop that does not block on input.
- [Diplomacy rules](https://media.wizards.com/2015/rules/diplomacy_rules.pdf) (Wizards of the Coast, 2015). A complete simultaneous-turn system: secret orders, joint reveal and written rules for standoffs.
- [FTL: Faster Than Light](https://en.wikipedia.org/wiki/FTL:_Faster_Than_Light) (Wikipedia contributors, 2026). A shipped real-time game whose pause lets the player assess the fight and give orders.
- [The origin and future of frozen time FPS hit SUPERHOT, and the positive crunching behind it](https://www.gamedeveloper.com/disciplines/the-origin-and-future-of-frozen-time-fps-hit-superhot-and-the-positive-crunching-behind-it) (John Polson, 2013). Time that moves only when the player does, as a way to reward spatial awareness.
- [Baldur's Gate 3 Devs Went With Turn-Based Combat Because They Find the Real Time Pause System “Messy”](https://gamingbolt.com/baldurs-gate-3-devs-went-with-turn-based-combat-because-they-find-the-real-time-pause-system-messy) (Shubhankar Parijat, 2020). Larian's reasons for turns over pause in a series known for real time with pause.
- [GDC: Sid Meier's Lessons On Gamer Psychology](https://www.gamedeveloper.com/game-platforms/gdc-sid-meier-s-lessons-on-gamer-psychology) (Kris Graft, 2010). Why the Civilization prototype moved from real time to turns.

Shipped games:

- **Sid Meier's Civilization**: Switching to turns drew the player in and gave them time to think ahead. The rest took shape as one designer rebuilt the game and another played each new version daily. [Classic Game Postmortem: Sid Meier's Civilization](https://www.youtube.com/watch?v=AJ-auWfJTts)
