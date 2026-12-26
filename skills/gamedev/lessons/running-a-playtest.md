# Running a playtest

Also called: playtest, think aloud, observation, usability test, user research, RITE, session script.

Say nothing, watch what they do, and check one guess at a time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/running-a-playtest/

## Symptoms

- how do I playtest my game
- players get stuck and I do not know why
- testers say it is fine but stop playing
- nobody finds the mechanic
- I only get vague feedback

## Use it when

Playtest as soon as something can be played, a paper version or a gray box included, and again after any change to what a player has to understand. A round of about five people is enough to find places where players get stuck; then fix and run another round. That number comes from usability research. It is about finding problems, not about proving that the game is fun or balanced, which takes many more players or logged data. Skip the watched session when the only question is whether the code works. That is a test, not a playtest.

## Not when

Do not mix a playtest with a bug hunt, a balance survey or a marketing focus group; each needs different people and questions. Do not build an analytics service for a round of five players. A text log and a screen recording are enough. Do not count a success after a hint as a pass.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Who plays: strangers from the target audience show problems that friends and teammates no longer see
- What you say before and during: every hint hides a problem
- Task wording: a goal in the player's words shows whether the game explains itself
- Round size: small rounds with a fix in between find more than one large round
- Recording: video shows why, event logs show how often
- Timing: a gray box is cheap to change, a finished level is not

## Shipping bar

What a shipped version does that a first working version leaves out: Each round records video and logs where players are at short intervals (every five seconds in Halo 3's tests), so a complaint can be traced to a place and watched, and each fix is checked in a later round.

Signs of the first-try version, to look for in a render or a run:
- The only evidence is what players said afterwards
- Someone explains the game during the session
- No record says where players died or got lost

From [Halo 3: How Microsoft Labs Invented a New Science of Play](https://www.wired.com/2007/08/ff-halo-2/).

## Targets and checks

Open the log of one full session and answer from it alone where the player died most, how long each section took and where they quit. Read the session sheet for any task that names a control or a solution. Every proposed change cites at least one observation with its time. For each guess, report the measured value for every player beside the limit. After a change, run new players through the same task and compare.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before building anything, state the one or two questions the playtest must answer and what behavior would answer each. Give the build a playtest mode: a build id on screen, a fresh-save option and an event log written to a file, one line per death, retry, checkpoint, menu opened, hint shown and quit, each with time, level and position. Put it behind a flag and tell testers what is recorded. Write the session sheet: an opening script, tasks in the player's words with no control names or solutions, an observation table (time, what happened, quote) and neutral follow-up questions. After the sessions, group observations into problems, count how many players hit each, and propose the smallest change for the worst ones. Your own run through the game is a test of the code; never report it as a playtest. Turn each question into a guess with a measure and a limit, such as time from the closed door to the lever under 10 seconds. Mark any moment where someone helped.

- **Unity:** Write the log with File.AppendAllText under Application.persistentDataPath and put Application.version in the first line. Unity Recorder records video only in Play mode in the Editor, so record a player build with a screen capture tool.
- **Unreal:** Record sessions with the Replay System (console commands demorec, demostop and demoplay) so a designer can watch a stuck moment again. Write the event log too, because a replay counts nothing for you.
- **Godot:** Write events with FileAccess to user:// and put the ProjectSettings value application/config/version in the first line. Movie Maker mode renders offline and is not meant for recording a person playing; use a screen capture tool.

## Traps

Explaining the game while the player plays, or rescuing them at the first hesitation, so you never learn where the game fails to explain itself. Testing only with friends, teammates and people who watched it grow. Asking "did you like it?" or "would you like a map?", which invite polite or made-up answers. Writing down the player's suggested fix instead of the problem that made them suggest it. Waiting until the game looks finished, when changing the level that confused everyone costs too much. Redesigning after one loud opinion that no other player shares.

## In VR

Watch the mirror view and the player's body together: reaching, leaning and stopping show what the screen does not. Stay close enough to keep them from hitting anything, ask about discomfort during the session and stop at the first sign of sickness.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Valve's Approach to Playtesting: The Application of Empiricism](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ValvesApproachToPlaytesting.pdf) (Mike Ambinder (Valve), 2009). Treats every design decision as a hypothesis and compares watching, think aloud, interviews, surveys and logged data, with what each gets wrong.
- [Halo 3: How Microsoft Labs Invented a New Science of Play](https://www.wired.com/2007/08/ff-halo-2/) (Clive Thompson, 2007). Shows a playtest lab at work: video, position maps, and the fixes for lost players, wasted ammunition and tank self-kills.
- [Thinking Aloud: The #1 Usability Tool](https://www.nngroup.com/articles/thinking-aloud-the-1-usability-tool/) (Jakob Nielsen, 2012). How to run a think aloud session, and how prompting a user spoils it.
- [Why You Only Need to Test with 5 Users](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/) (Jakob Nielsen, 2000). The argument for several small rounds over one large one, and what that number does not cover.
- [RITE Method](https://en.wikipedia.org/wiki/RITE_Method) (Wikipedia contributors, 2026). The Microsoft practice of fixing a problem as soon as it and its solution are clear, then testing the fix on the next participant.
- [Steam Playtest](https://partner.steamgames.com/doc/features/playtest) (Valve). How to hand a separate playtest build to strangers through Steam, and what it does not provide.
- [Playtesting 'God of War'](https://www.gdcvault.com/play/1025978/Playtesting-God-of-War) (Ed Dearien (Santa Monica Studio), 2019). A large studio's account of how playtests shaped a shipped game.
- [The Cabal: Valve's Design Process For Creating Half-Life](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-) (Ken Birdwell, 1999). Silent observers, two-hour sessions with about 100 things to change each, and more than 200 sessions in total.
- [Best Practices: Five Tips for Better Playtesting](https://www.gamedeveloper.com/design/best-practices-five-tips-for-better-playtesting) (Vin St. John, 2013). Whom to invite, how to put them at ease, how to word a survey, and why to look at all players together.

Shipped games:

- **Half-Life 2 (2004)**: Small groups of designers and programmers built 15 minutes of rough play at a time in plain orange maps, watched outside testers without helping them, and let each playtest set the next week's work. Art came after a level had tested well. [Valve's Design Process for Creating Half-Life 2](https://cdn.fastly.steamstatic.com/apps/valve/2006/GDC2006_HL2DesignProcess.pdf)
