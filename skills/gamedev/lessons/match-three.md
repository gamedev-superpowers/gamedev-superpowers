# Match-three

Also called: match-3, match three, swap puzzle, cascade, chain reaction, no more moves, reshuffle, level difficulty, how to make a game like Candy Crush.

One small swap, a board that never runs dry, and difficulty you can count. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/match-three/

## Symptoms

- board has no possible moves
- there are matches as soon as the level starts
- level feels impossible
- level is too easy
- players say it is all luck
- special pieces never appear
- waiting for cascades is slow
- swapping while pieces fall breaks the board
- difficulty jumps between levels

## Use it when

It fits short turns on a phone, players of any age and a game that grows by adding levels. The price is content: you will make hundreds of boards and test each one. When you want every outcome to follow from the player's own planning, use a puzzle with no random refill. When the pleasure should be speed of hand, a falling-block or action game gives more of it.

## Not when

Don't add diagonal swaps or free rotation without testing: more moves to scan slows most players. Don't bend the refill where players can notice it. Don't tune hundreds of levels by hand feel when a bot can count. Don't animate inside the matching code.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of colors: how often matches and cascades happen
- board size and shape: how many moves are on offer
- move limit: how much luck can be absorbed
- goal type and amount: where on the board the player must work
- blockers: what gets in the way and for how long
- special piece rules: how much can be planned
- refill randomness: how far a move can be predicted
- shuffle rule: what happens on a dead board
- fall and clear speed: how long a turn takes
- hint delay: how long a stuck player waits

## Shipping bar

What a shipped version does that a first working version leaves out: King predicts a Candy Crush level's difficulty before release with a neural network that learned which move people make from player data, instead of waiting for human testers.

Signs of the first-try version, to look for in a render or a run:
- nobody knows the success rate of any level
- a dead board leaves the player stuck or ends the level
- the next swap is accepted while pieces still fall

Measured cost: For Candy Crush Saga the estimate for a new level fell from 7 days of human testing per episode of 15 levels to under a minute per level.

From [Human-Like Playtesting with Deep Learning](https://www.gwern.net/doc/reinforcement-learning/imitation-learning/2018-gudmundsson.pdf).

## Targets and checks

Test thousands of random boards: no starting match, a legal move after every settle, and every turn ends. Replay a seed and confirm the same result. Compare the bot's success rate with real players' on released levels before trusting it, and look for spikes between neighboring levels. Time the longest cascade and watch whether players can follow it. Runnable recipes: [feel](../../game-verify/feel.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a match-3. Keep the board as a grid of piece ids, separate from the sprites. Fill it with no ready match and at least one legal move. A swap that makes no match swaps back. Resolve a turn fully in data: find all matches, clear, turn matches of 4 and 5 into special pieces, drop, refill from a seeded generator, repeat until stable, then shuffle if no move exists. Animate the resulting list of events while input is locked. Start values: 8x8, 5 colors, 20 to 30 moves, one goal per level. Store levels as data. Add a headless bot that plays a level 1000 times and reports success rate and moves left on wins.

- **Unity:** A plain C# board model with a view that replays its events as coroutines or tweens; ScriptableObjects for levels; run the bot on the model alone, from the editor or with -batchmode -executeMethod.
- **Unreal:** Board logic in a C++ class with no actors, a UMG or Paper 2D view that plays its events, Data Tables for levels and FRandomStream for seeded refills.
- **Godot:** A RefCounted board script separate from the nodes, Sprite2D pieces moved with create_tween, Resources for levels and RandomNumberGenerator with a set seed.

## Traps

Checking for a legal move only when the level starts. Reading matches from sprite positions while things are still falling. Letting a second swap land in the middle of a cascade. So many colors that nothing ever cascades, or so few that the board plays itself. Judging a level by your own tenth try. A goal that depends on one lucky drop in a corner that matches rarely reach.

## Build it in this order

1. An 8x8 grid in plain data that finds matches, clears, drops and refills, printed as text. Done when thousands of random boards all settle.
2. The swap, the swap back when nothing matches, and the check for a move with its shuffle. Done when a bot can play 1,000 turns and never gets stuck.
3. The picture, which plays the finished turn back with input locked. Done when a tester can say why the second match happened.
4. The piece you get for four in a row. Done when testers set one up on purpose.
5. One goal, a limit of 25 moves and five levels. Done when testers lose some and start again.
6. The bot plays each level 1,000 times and reports the success rate. Done when you can sort the five by difficulty. Then make the sixth.

## In VR

A board works well at table distance, with pieces large enough to grab or point at. Keep it below eye level, flash matches gently and keep falling pieces inside the frame.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Classic Game Postmortem - Bejeweled](https://www.youtube.com/watch?v=e1jlw64ddlg) (Jason Kapalka (PopCap), 2011, Minutes 18 to 20 and 49). How the game that started the craze ends, what luck does to it, and when it began to promise a move.
- [Human-Like Playtesting with Deep Learning](https://www.gwern.net/doc/reinforcement-learning/imitation-learning/2018-gudmundsson.pdf) (Stefan Freyr Gudmundsson and others (King), 2018). How King defines a level's difficulty and predicts it with a bot before players see the level.
- [Estimating Player Completion Rate in Mobile Puzzle Games Using Reinforcement Learning](https://arxiv.org/pdf/2306.14626) (Jeppe Theiss Kristensen, Arturo Valdivia and Paolo Burelli (Tactile Games), 2023). Which measure from a bot's runs best predicts how often players finish a level of Lily's Garden.
- [Candy Crush Saga Postmortem: Luck in the Right Places](https://www.gdcvault.com/play/1018053/Candy-Crush-Saga-Postmortem-Luck) (Tommy Palm (King), 2013, Session overview). The case for luck in a casual game with hundreds of levels. We read the session summary, not the talk.
- [Casual Game Design: PopCap's Jason Kapalka and Bejeweled Twist](https://www.gamedeveloper.com/design/casual-game-design-popcap-s-jason-kapalka-and-i-bejeweled-twist-i-) (Gamasutra, interview with Jason Kapalka, 2008). Why Bejeweled allows no diagonal moves, and what a new way of moving cost.
- [Blockers: Analyzing Difficulty Drivers in Candy Crush Games](https://www.gdcvault.com/play/1026879/Blockers-Analyzing-Difficulty-Drivers-in) (Lucien Chen (King), 2020, Session overview). Treating the things in the way as enemies with stats, from the session summary.
