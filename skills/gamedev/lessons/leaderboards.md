# Leaderboards

Also called: leaderboard, high score, scoreboard, ranking, fake score, score validation, replay verification, friends leaderboard, daily challenge, season reset, tie break, histogram.

A list of numbers people believe. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/leaderboards/

## Symptoms

- impossible scores at the top of the leaderboard
- leaderboard hacked
- tied scores change order
- nobody can reach the old records
- my rank says 48,000 and I do not care
- replays desync on the server

## Use it when

Score attack, time trials, puzzles with something to optimize and daily challenges. Skip it where scores are not comparable: games with adjustable difficulty or heavy randomness and no shared seed, or games where competing would spoil the mood.

## Not when

Do not build replay verification for a jam game or for boards shown only to friends with nothing at stake: bounds checks and a way to delete entries are enough. Do not add competitive boards to a game with dynamic difficulty unless those runs are excluded.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What must match for two entries to be comparable
- Who writes the score: client, trusted server or re-simulation
- Who the player is shown against: world, around them, friends, a bucket or a histogram
- Attempts allowed: unlimited or one per seed
- How long a board lives before it resets
- The tiebreak
- Moderation: hiding entries, bans and recomputing

## Targets and checks

Submit by hand, outside the game, a score above the maximum, a negative time, an old build, another player's ID and a replay with one input changed: each is rejected. Re-simulate a set of real replays from every supported platform and assert identical results. Submit two equal scores and check the order is the same on every read. Reset a test board and check old entries stay readable and late submissions to it fail. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define each board as a key of everything that must match to be comparable: level or seed, mode, difficulty, ruleset or balance version, and input type if it matters. Never let a shipped client hold a secret that can write any score: submit to a server, or use the platform's client upload only for boards where a fake costs nothing. Server side: check authentication, accepted build, rate limits and physical bounds; where the game is deterministic, submit seed and input log, re-simulate headlessly, and compare with server-measured elapsed time. Rank by (score, tiebreak) with an explicit tiebreak stored with the entry, such as the server receive time. Serve the entries around the player and the friends list, not only the top. Keep an admin path to hide an entry or account and to rebuild a board from stored replays. Version boards on reset and keep old seasons read-only; reject submissions that name a closed board.

- **Unity:** Unity Leaderboards has best, latest and total score strategies, buckets, tiers, scheduled resets with read-only archives, and a version ID that stops an outdated client writing to a newer board.
- **Unreal:** Use the platform's leaderboard through the online services or the store SDK. For verification, run a headless build of the game as the judge; do not rely on the engine's replay system being deterministic.
- **Godot:** There is no built-in leaderboard service. Use a store SDK binding or your own server. A headless export of the project can re-simulate submitted runs if the simulation is deterministic.

## Traps

A publisher key or score secret inside the game build. One board across patches, platforms or difficulty settings that are not comparable. Ties left in whatever order the store returns. Only a global top 100. No way to remove an entry or a player. A histogram built from the top entries only, which puts most players off its edge.

## In VR

Keep separate boards where the play space, controllers or locomotion setting change what score is possible, and show the board on a surface the player can read comfortably instead of a full-view overlay.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Steam Leaderboards](https://partner.steamgames.com/doc/features/leaderboards) (Valve, Steamworks). Entries, score details, attached data, friends and around-me reads, and the trusted setting that stops clients writing scores.
- [Automated Testing and Instant Replays in Retro City Rampage](https://www.youtube.com/watch?v=W20t1zCZv8M) (Brian Provinciano (Vblank Entertainment), 2015, Replays on leaderboards from minute 4, keeping them in sync from minute 9). A shipped game that stores replays of a few kilobytes as leaderboard attachments, with no server of its own.
- [Ahead of the Curve: The SpaceChem Postmortem](https://www.youtube.com/watch?v=lH7gL3ivgFA) (Zach Barth (Zachtronics), From minute 7). Why SpaceChem shows a distribution instead of a ranked list, and which kind of game that suits.
- [How to prevent illegal score transmission with the game score ranking system](https://gigazine.net/gsc_news/en/20211110-open-hexagon-against-cheet) (GIGAZINE, on Vittorio Romeo’s Open Hexagon, 2021). Server-side re-simulation of replays in a released game, and why the server has to time the run itself.
- [After cheaters broke Steam's most popular roguelike's leaderboards, its dev issued a fix and a warning](https://www.pcgamer.com/games/roguelike/after-cheaters-broke-steams-most-popular-roguelikes-leaderboards-its-dev-issued-a-fix-and-a-warning-cheaters-you-better-watch-your-ass-or-im-clapping-your-cheeks-back-to-the-shadow-realm-where-you-belong) (PC Gamer). What an unprotected board looks like after a hit release: wiped, patched and cheaters banned.
- [Spelunky's new Daily Challenge destined to infuriate, engage players](https://gamedeveloper.com/business/-i-spelunky-i-s-new-daily-challenge-destined-to-infuriate-engage-players) (Game Developer, 2013). Mossmouth’s rules for the daily run: the same new adventure for everyone and one attempt.
- [Solving the Histogram Bug](https://2020wmarvil.github.io/posts/SolvingTheHistogramBug.html) (Aestronauts). A histogram built from the top hundred entries is wrong; sampling every nth entry fixes it without downloading the board.
- [Leaderboards archives](https://docs.unity.com/en-us/leaderboards/concepts/archives) (Unity Technologies, Unity Gaming Services). Seasons as resets with read-only versions, and a version ID that keeps old clients off the new board.
- [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/) (Redis, latest). The usual store behind a ranking, including how it orders equal scores unless you say otherwise.
