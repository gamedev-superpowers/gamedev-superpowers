# Playtesting & killing your darlings

Also called: playtest, kill your darlings, think aloud, usability testing, user testing, designer blindness, friction heatmap, telemetry, silent observation, cut features, player observation, playtest notes.

Watch players silently, fix the problem not their solution. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/playtesting-and-kill-your-darlings/

## Symptoms

- Designer has to explain controls during tests
- Testers get stuck in a room that seemed obvious
- Beloved side feature slows down the whole game

## Use it when

Continuously from the first graybox through beta — especially whenever a team argues in circles about whether a puzzle, UI flow or difficulty spike is "obvious".

## Not when

Don't playtest with teammates or anyone who has seen the build, and don't playtest a build that crashes or has no core loop yet; smoke-test it first. With only 1-2 testers use the session to find confusion, not to judge difficulty numbers. Telemetry heatmaps from fewer than about 5 sessions are noise, and a tester's suggested fix is not a diagnosis.

## Targets and checks

Run 5 fresh players and record time to first success and every confusion event (a hesitation over 5 seconds, or the same wrong input 3 or more times) with a timestamp. Flag any spot where 3 or more of the 5 hit the same problem. With telemetry, log deaths per checkpoint and flag any above 3x the median. After the fix, run 5 new players and compare the same numbers; cut a feature that still fails after two targeted revisions.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Run 15-minute silent playtests every week with people who have not seen the build; ban the designer from giving hints unless a blocker stops the test; record confusion timestamps and heatmaps; separate observed symptoms from player-suggested fixes; and cut any feature that fails to serve the core loop after two targeted revisions. If you are an agent, your part is the build, the logging, the list of things to watch and the reading of the logs. The test itself needs real people, so ask for it and never make up a result.

- **Unity:** Log timestamped player positions and deaths to a CSV or JSON file during playtests so you can draw friction heatmaps in the Scene view.
- **Unreal:** Use Gameplay Debugger, Visual Logger or lightweight telemetry actors to record where playtesters stall and die.
- **Godot:** Write a tiny autoload that appends player position every 0.5 s during test sessions and plots stuck clusters on an overlay.

## Traps

Hovering over testers and saying "oh, you're supposed to press Q there" — which destroys the only fresh-eyes data you will ever get from that person. Implementing a tester's literal redesign instead of diagnosing the underlying confusion. Keeping a beloved side mechanic out of pride after repeated tests show players ignore or resent it.

## In VR

Record the mirrored desktop feed plus microphone audio so you capture exactly where testers look and hesitate without tapping them on the shoulder.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Valve's Approach to Playtesting](https://cdn.akamai.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf) (Mike Ambinder (Valve), 2009). How the makers of Portal and Half-Life 2 test: designs are guesses, playtests are experiments, and every method has its bias.
- [Game Design Workshop: A Playcentric Approach to Creating Innovative Games, 4th ed.](https://www.gamedesignworkshop.com/) (Tracy Fullerton, 2018, Chapter 9, Playtesting). The definitive guide to recruiting testers, observing silently and turning raw notes into fixes.
- [The Design of Everyday Things, Revised ed.](https://en.wikipedia.org/wiki/The_Design_of_Everyday_Things) (Don Norman, 2013, Chapters 1 & 2, Affordances, Signifiers & Conceptual Models). Explains why players misread rooms and buttons when the designer's mental model isn't visible in the world.
- [The Curse of Knowledge in Economic Settings: An Experimental Analysis](https://doi.org/10.1086/261651) (Colin Camerer, George Loewenstein, Martin Weber, 1989, Main findings). Empirical demonstration of why creators cannot accurately simulate a first-time player's confusion.
- [The Art of Game Design: A Book of Lenses, 3rd ed.](https://www.routledge.com/The-Art-of-Game-Design-A-Book-of-Lenses-Third-Edition/Schell/p/book/9781138632059) (Jesse Schell, 2019, Chapter 28, Good Games Are Created through Playtesting). Why you never defend your game during a test, and how to find the cause behind what players say.

Shipped games:

- **The Legend of Zelda: Breath of the Wild**: Nintendo tested the idea in a prototype that looks like the first Zelda but ran on a 3D engine with the new physics and chemistry. The chemistry engine has three rules: elements such as fire, water and wind change materials, elements change each other, and materials never change one another. [Breaking Conventions with The Legend of Zelda: Breath of the Wild](https://www.gdcvault.com/play/1024562/Breaking-Conventions-with-The-Legend)
- **Stardew Valley**: Let skill catch up by redoing early work, and cut what still is not fun after real effort. [Stardew Valley 10-year Anniversary Video (Retrospective & New Spouse Reveal)](https://www.youtube.com/watch?v=geiTg6Z7w3A)
- **Halo 3**: Keep damage and range, which make the weapon what it is, and limit it through its cadence: 0.5 to 0.7 seconds between shots slows both missed follow-ups and spamming up close. [Changing the Time Between Shots for the Sniper Rifle from 0.5 to 0.7 Seconds for Halo 3](https://www.youtube.com/watch?v=8YJ53skc-k4)
- **Slay the Spire**: Aim for every card to have a place, not equal strength; send data from every finished run to your own server, question what inflates it, and ship changes often enough to see their effect. [Slay the Spire: Metrics Driven Design and Balance](https://www.youtube.com/watch?v=7rqfbvnO_H0)
- **Celeste**: Celeste gives each screen a small story and keeps it fixed through revisions. Whatever is not part of that story gets easier, and routes that cannot work are made to look impossible. [Level Design Workshop: Designing Celeste](https://www.youtube.com/watch?v=4RlpMhBKNr0)
- **Titanfall 2**: Before designing the sequel's levels, designers built small playable prototypes, each with a skill test, and showed them weekly, failures included. Levels drew on that library. [Designing Unforgettable Titanfall Single Player Levels with Action Blocks](https://www.youtube.com/watch?v=CkHGuHd9BgU)
- **Sid Meier's Civilization**: Switching to turns drew the player in and gave them time to think ahead. The rest took shape as one designer rebuilt the game and another played each new version daily. [Classic Game Postmortem: Sid Meier's Civilization](https://www.youtube.com/watch?v=AJ-auWfJTts)
- **NBA Jam**: A hidden modifier based on the score difference raised the odds for the trailing side and lowered them for the leader, in shots, steals, blocks, rebounds and more, to keep games close enough to pay for another period. [Classic Game Postmortem: NBA Jam](https://www.youtube.com/watch?v=Dp3Os2kk6V4)
