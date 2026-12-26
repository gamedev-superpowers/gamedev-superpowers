# What the coin slot asked for

Also called: arcade, score attack, coin-op, difficulty ramp, attack waves, one more go, session length, extra life, high score, Pac-Man, Space Invaders.

One screen, one coin and a ramp that sooner or later ends your game. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/arcade-grammar-and-constraints/

## Symptoms

- runs end in seconds and new players quit
- a good player can play forever and gets bored
- getting harder only means everything moves faster
- there is no moment to breathe
- players do not restart after they die

## Use it when

Use these ideas for any short loop meant to be replayed: score attacks, endless runners, survival rounds, daily challenges. Decide how long a run should last for a new player and for a skilled one, then tune the ramp to hit both. Leave the drain and the sudden spikes out of story or building games, where players are meant to stay for hours.

## Not when

Do not copy coin-op drains (health ticking down, paid continues, sudden spikes) into a game nobody pays per minute to play. Do not tune only from your own runs.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Enemy speed and count: the reaction time demanded
- Fire rate or aggression: how often the player must answer
- Rest between waves: recovery and anticipation
- Duration of safety power-ups: how long the player holds the upper hand
- Extra life thresholds: how far a good run is extended
- Restart time: what failure costs
- The ceiling of the ramp: whether mastery ends the challenge

## Shipping bar

What a shipped version does that a first working version leaves out: Difficulty comes from a per-level table that changes several values together (player speed, ghost speed, how long ghosts stay frightened), timed waves of pursuit and retreat alternate inside a level, and the table stops changing at a known level instead of growing without end.

Signs of the first-try version, to look for in a render or a run:
- one speed multiplier is the whole difficulty curve
- enemies chase without pause from the first second until death
- nobody can say what happens at the highest level

From [The Pac-Man Dossier](https://pacman.holenet.info/).

## Targets and checks

Run a scripted bot or recorded inputs at two skill settings and report run length for several seeds. Compare the new-player median with the target, check that every table row is reachable and that the ramp stops or continues where the design says. Time the gap from death to having control again.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Set a target run length for a new player and for a skilled one before tuning. Build the run as waves of pressure and rest, drive the difficulty values from one table indexed by wave or level, and log how long each run lasts and what ended it. Raise pressure through more than one value, and decide on purpose whether the ramp has a ceiling.

- **Unity:** Put the wave table in a ScriptableObject or in AnimationCurve assets, evaluate it by wave number and append one line per run to a file under Application.persistentDataPath.
- **Unreal:** Keep the table in a Curve Table or Data Table read by wave number, and write one record per run.
- **Godot:** Use a Curve resource (Curve.sample) or an exported array indexed by wave, and append run records with FileAccess under user://.

## Traps

Raising only speed, so every run ends the same way. Leaving no rest between waves. Tuning from your own play, when you are the most practised player the game will ever have. Never deciding whether the ramp has a ceiling: Space Invaders is as hard as it gets by its seventh round, and a player who can handle that can carry on.

## In VR

A ramp that forces faster head or body movement tires players and can make them sick. Ramp target count, timing windows and patterns instead of how fast the player must turn.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [How Tomohiro Nishikado created Space Invaders 46 years ago](https://gamesbeat.com/how-tomohiro-nishikado-created-space-invaders-46-years-ago-exclusive-interview/) (GamesBeat, 2024). Nishikado's two reasons for a game that keeps getting harder, one about the player and one about income.
- [Tomohiro Nishikado: 2000 Developer Interview](https://shmuplations.com/nishikado/) (shmuplations, 2000). What Breakout gave Space Invaders, and what a microprocessor made possible.
- [Space Invaders](https://computerarcheology.com/Arcade/SpaceInvaders/) (Computer Archeology). Reads the machine code: one alien per refresh, faster reloads by score, and where the difficulty stops rising.
- [The Pac-Man Dossier](https://pacman.holenet.info/) (Jamey Pittman). The level tables of speeds, chase and scatter timers and frightened time.
- [Postmortem: Pac-Man, Iwatani's rhapsody in yellow](https://gamedeveloper.com/audio/postmortem-i-pac-man-i-iwatani-s-rhapsody-in-yellow) (Toru Iwatani, 2005). The designer on the audience, attack waves and the automatic difficulty that was never built.
- [New Super Mario Bros.: Volume 1](https://iwataasks.nintendo.com/interviews/wii/nsmb/0/0) (Satoru Iwata, Shigeru Miyamoto). How a board that could not scroll gave Donkey Kong its four screens, and a spare button gave it the jump.
- [Classic Game Postmortem: Gauntlet](https://www.youtube.com/watch?v=YbEw8J4pbC4) (Ed Logg, 2012, money from 3:00 to 13:00; endless play around 44:30). Arcade money as a design input: play time per quarter, four players at once, and patches against endless play.
- [Gauntlet by Design: Creating the Four-Player-at-Once Arcade Game Experience](https://www.museumofplay.org/blog/gauntlet-by-design-creating-the-four-player-at-once-arcade-game-experience/) (The Strong National Museum of Play). The draining health and four coin slots as ways to earn more in the same time.
- [Pac-Man operator manual](https://archive.org/download/ArcadeGameManualPac-man/pac-man_text.pdf) (Midway). The switches an operator set: price per game, lives and bonus score.
- [Space Invaders (IEEE Spectrum, December 1982)](https://spectrum.ieee.org/space-invaders/particle-3) (IEEE Spectrum, 1982). An early account of the game's success, and the source of the claim that the speed-up was accidental.

Shipped games:

- **Ms. Pac-Man**: Small random changes to where the monsters head broke memorized routes without a rewrite of the AI; new mazes and a moving fruit went into the same patched board. [Classic Game Postmortem: Ms. Pac-Man](https://www.youtube.com/watch?v=rhM8NAMW_VQ)
