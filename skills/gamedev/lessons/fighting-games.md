# Fighting games

Also called: fighting game, neutral game, footsies, spacing, whiff punish, strike throw mixup, throw tech, frame advantage, okizeme, modern controls, auto combo, versus fighter.

Every plan needs an answer, at a distance the players control. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fighting-games/

## Symptoms

- everyone just blocks
- one move beats everything
- players just mash buttons
- I cannot punish a missed attack
- it feels like whoever attacks first wins
- throws are too strong
- new players cannot do the special moves
- my fighting game has no neutral
- beginners get stuck in a combo and quit
- moves do not come out when I press them

## Use it when

Two players, one screen, short rounds, and the fun of reading each other. It also fits any duel in another genre where guarding must be answered. If the player fights crowds, a throw and a tight spacing game get in the way: use crowd control, reach and hit reactions there. If you cannot run the game at a steady rate with low input delay, or cannot do rollback online, keep it local or slower and more forgiving.

## Not when

Don't build a roster before one mirror match is fun. Don't answer block-heavy play with damage through block alone, which leaves the guess out. Don't add an easy control mode with its own separate rules. Don't use this design for one player against many.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- throw range and speed: how much blocking can be trusted
- strike recovery on a miss: whether spacing pays
- walk and dash speed: how well players control distance
- reach of each attack: where the fight happens
- advantage after hit and block: who acts first
- damage per exchange: how much one guess decides
- input buffer and motion leniency: whether intent comes out
- readability of reactions: whether players know whose turn it is
- options on getting up: whether the loser still has a choice
- network delay handling: whether timing survives online

## Targets and checks

Record matches between two people who have played for an hour. Count how often block, strike and throw each win the exchange and look for one that is never chosen. Count whiffed attacks that get punished. Ask each player who could act first after a blocked poke. With a new player, count presses that did not produce the move they named. Check that a mirror match between equal players ends in different winners. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build one mirror match with two identical fighters before any roster: walk forward and back, one poke, one throw, block by holding back. Run a deterministic simulation on a fixed 60 Hz step, apart from the drawing, so that rollback stays possible, with an input buffer of a few frames. Give each attack startup, active and recovery frames, separate hitstun and blockstun, and explicit hitboxes and hurtboxes drawn on a debug key. Block stops strikes and never throws; a throw is short-ranged, starts slower than the poke and loses to a strike that connects first. A missed attack must leave time to be hit. Tune walk speed, reach and recovery until stepping in and out is a decision. Then add jump and its answer, then specials, then a second character, then online with rollback.

- **Unity:** Simulate on your own 60 Hz step or in FixedUpdate with Fixed Timestep changed from its default of 0.02 to 1/60, not in Animator time; boxes as data checked with Physics2D.OverlapBox; Input System actions fed into your own frame buffer.
- **Unreal:** A fixed-step simulation that drives Animation Montages by frame; hit windows as data or AnimNotifyStates for a first version; Enhanced Input into your own buffer.
- **Godot:** Logic in _physics_process at 60 ticks, Area2D or PhysicsShapeQueryParameters2D for boxes, AnimationPlayer advanced by frame, InputMap actions into your own buffer.

## Traps

Blocking with no answer. Attacks so long-reaching or so fast to recover that a miss costs nothing. A throw with the reach of a punch. Walking so slow that nobody can step in and out. Hit and block reactions that all look alike, so players cannot tell whose turn it is. An easy mode that plays itself and teaches nothing. Adding characters before two identical ones are fun.

## Build it in this order

1. Two identical fighters who walk, with their boxes drawn. Done when a player can stop just outside the other's reach on purpose.
2. One strike, with a reaction to a hit and another to a block. Done when a watcher can say whose turn it is.
3. The throw. Done when holding back loses to somebody who walks in.
4. Health, a clock and an input buffer. Done when two friends ask for another round.
5. A jump and an attack that stops it, then one special move.
6. A second character, then online play.

## In VR

Standing across from a life-size opponent makes distance physical, but a walk speed and frame data tuned for a flat screen do not carry over. Treat it as a different game and do not move the player's camera on a hit.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- ['09 to '19: A Decade of Approachability in Fighting Games](https://www.youtube.com/watch?v=TivpMwuGzeM) (Noah Sasso (Iron Galaxy Studios), 2019, Minutes 21 to 28). What games tried for newcomers, from tutorials to auto combos, and which of these teach the game.
- [What Are Footsies?](https://sonichurricane.com/?p=460) (Maj (sonichurricane.com)). The distance game explained through one bait that a player can try the same evening.
- [Welcome to Fantasy Strike](https://www.fantasystrike.com/part1) (Sirlin Games, Blocking and Throws). A small ruleset written out in full: blocking, throws, throwable frames and buffering.
- [How Fantasy Strike Tackles the 'Accessible Fighter' Paradox](https://blog.playstation.com/?p=213018) (David Sirlin, 2019). The designer on making moves come out and showing who acts first.
- [Street Fighter 6 director says Modern Control Type isn't an easy mode](https://www.nme.com/news/gaming-news/street-fighter-6-director-says-modern-control-type-isnt-an-easy-mode-3260653) (NME, quoting Takayuki Nakayama (Capcom), 2022). A large series treating simple controls as a tournament option.
