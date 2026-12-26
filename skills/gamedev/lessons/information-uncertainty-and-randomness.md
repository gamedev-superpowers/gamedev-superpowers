# Information and randomness

Also called: input randomness, output randomness, perfect information, imperfect information, hidden information, fog of war, uncertainty, hit chance, RNG, luck vs skill, wallhack, telegraphed intent.

What the player can know, and whether the dice fall before or after the decision. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/information-uncertainty-and-randomness/

## Symptoms

- players say the dice are rigged
- a 90% shot misses and the player quits
- good plans lose to one unlucky roll
- the opening is the same every game
- players can't tell why they lost
- cheaters see through walls or read the opponent's cards

## Use it when

Use it when players call a game rigged or solved, when you decide what to show on screen, and before adding a hit chance, a critical hit or fog. Push-your-luck and dice games live on output rolls; a tight tactics or puzzle game may want none.

## Not when

Don't strip output rolls from a game whose tension is the gamble (push-your-luck, dice and party games), and don't add fog or chance to a puzzle meant to be reasoned out. Never tilt odds secretly where players wager or pay.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- timing of the draw: before the decision or between it and the result
- variance: how far results spread around the average
- visibility: which state and which odds each player sees
- recovery: what a bad result costs and how it can be made up
- number of draws per match: whether luck averages out
- other sources: complexity, execution and opponents keep outcomes open without dice

## Shipping bar

What a shipped version does that a first working version leaves out: For hidden positions in a competitive server game, VALORANT's Fog of War stops the server from sending an enemy a player cannot see, sends it just ahead of time by expanding the check along the enemy's movement by more than the expected ping, and answers visibility from precomputed sets instead of many raycasts.

Signs of the first-try version, to look for in a render or a run:
- The client holds positions or cards its player is not allowed to see
- Enemies pop into view late around corners
- Visibility checks take a large share of server frame time

Measured cost: Riot reports under 2% of server frame time, down from 50% in the first prototype, on servers meant to run at 128 ticks; the article names no hardware.

From [Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war).

## Targets and checks

Sample each shown probability many thousands of times and check that the rolled frequency matches, or write down the intended difference. Replay one seed with the same inputs and assert identical outcomes. With a second client, log what is replicated and assert that hidden state never arrives.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each piece of state write who can see it and when; for each random draw write whether it happens before the decision (shown, then planned around) or between the decision and its result. Move a draw ahead of the decision when players can't plan or call outcomes unfair; keep an output roll where the tension is wanted, show the chance actually used, and give a way to reduce or recover from a miss. Draw gameplay randomness from its own seeded generator, and in multiplayer send each client only the hidden state it is allowed to know.

- **Unity:** Keep a separate generator, or a saved UnityEngine.Random.state, per gameplay system; with Netcode for GameObjects limit who receives an object with NetworkObject.CheckObjectVisibility, NetworkShow and NetworkHide.
- **Unreal:** Use a Random Stream (FRandomStream) with its own seed per system, and limit what reaches a client through network relevancy by overriding AActor::IsNetRelevantFor.
- **Godot:** Give each system its own RandomNumberGenerator and save its state with the game; in multiplayer limit sync with MultiplayerSynchronizer.set_visibility_for or add_visibility_filter.

## Traps

Showing a number that is not the one rolled without having decided to. Hiding information the player needs and has no way to find. Letting one roll end a long run. Sharing one random stream between gameplay and effects, so that a cosmetic change alters outcomes. Ignoring reloads: Civilization III saved its random seed so combat could not be rerolled, some players felt cheated, and it became an option.

## In VR

Looking is physical, so hidden state can leak through it: check that a player can't lean through a wall, peek under a card or read a reflection to learn what the rules hide.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Randomness and Game Design](https://www.gamedeveloper.com/design/randomness-and-game-design) (Keith Burgun, 2014). Defines input and output randomness and argues against the second in strategy games, answering the usual objections.
- [Sources of Uncertainty](https://gamedeveloper.com/design/sources-of-uncertainty) (Fabian Fischer, 2015). Complexity, execution, hidden information, opponents and both kinds of randomness, building on Greg Costikyan's Uncertainty in Games.
- [Game Theory](https://plato.stanford.edu/entries/game-theory/) (Don Ross, 2023). The precise meaning of perfect and imperfect information, and why simultaneous moves count as the second.
- [Jake Solomon explains the careful use of randomness in XCOM 2](https://www.gamedeveloper.com/design/jake-solomon-explains-the-careful-use-of-randomness-in-i-xcom-2-i-) (Game Developer, 2016). How players read a percentage, how lower difficulties tilt it, and why trimming the worst surprises trims the best ones too.
- [GDC: Sid Meier's Lessons On Gamer Psychology](https://www.gamedeveloper.com/game-platforms/gdc-sid-meier-s-lessons-on-gamer-psychology) (Kris Graft, 2010). Meier on the suspicion that random events raise and the care they need.
- [Road to the IGF: Subset Games' Into the Breach](https://www.gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-) (Joel Couture, with Justin Ma, 2018). Why the team cut chance and showed enemy attacks, and what that did to balance.
- [Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war) (Paul Chamberlain, 2020). Enforcing hidden information on a server: relevancy, look-ahead for latency, precomputed visibility and the cost.
- [Game Developer Column 17: Water Finds a Crack](https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/) (Soren Johnson, 2011). Civilization III's saved random seed against reloading, and how players took it.

Shipped games:

- **Into the Breach**: Let one rule dictate the rest: enemies attack buildings that cannot move, pushing matters more than killing, weapons are only those the screen can explain, and upgrade systems that the combat cannot carry are cut. [Into the Breach Design Postmortem](https://www.youtube.com/watch?v=s_I07Iq_2XM)
- **Sid Meier's Civilization**: Switching to turns drew the player in and gave them time to think ahead. The rest took shape as one designer rebuilt the game and another played each new version daily. [Classic Game Postmortem: Sid Meier's Civilization](https://www.youtube.com/watch?v=AJ-auWfJTts)
- **Ms. Pac-Man**: Small random changes to where the monsters head broke memorized routes without a rewrite of the AI; new mazes and a moving fruit went into the same patched board. [Classic Game Postmortem: Ms. Pac-Man](https://www.youtube.com/watch?v=rhM8NAMW_VQ)
