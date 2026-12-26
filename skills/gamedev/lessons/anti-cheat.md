# Anti-cheat

Also called: anti-cheat, server authoritative, never trust the client, server-side validation, wallhack, fog of war, ban wave, false positive, appeal, trust score, hacker.

The other computer is not yours. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/anti-cheat/

## Symptoms

- players are cheating in my multiplayer game
- speed hack
- wallhack
- aimbot
- duplicated items
- honest players got banned
- clients can set their own health or money

## Use it when

Server authority belongs in any game where players compete or share a world with things worth taking. Detection, bans and third-party anti-cheat software earn their cost in ranked, trading or free-to-play games. A co-op game among friends needs little beyond validation and a way to remove someone.

## Not when

Do not add kernel drivers, third-party anti-cheat or automated bans to a single-player game or a friends-only co-op. Do not punish on movement checks before you know how often lag trips them.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What the server decides and what the client decides
- What information is sent to each client
- Tolerance in server checks against latency
- Detection signals: reports, logs, statistics, software on the machine
- Human review and appeals
- Penalty and its timing: flag, matchmaking separation, suspension, ban
- Design that gives cheating less to gain, such as trading limits and match size

## Shipping bar

What a shipped version does that a first working version leaves out: Hidden enemies are not sent to clients: the server decides relevancy from visibility with a latency look-ahead, covers sounds and gameplay events as well as positions, and reports relevancy telemetry from real matches with alerts.

Signs of the first-try version, to look for in a render or a run:
- Enemies pop into view at corners under latency
- A sound or effect carries the position of an unseen player
- The visibility check shows up as a large share of server tick time
- No data from live matches on what was marked relevant and why

Measured cost: VALORANT's Fog of War takes under 2% of server frame time at its 128 tick rate, down from 50% in the first prototype. The article does not state the server hardware.

From [Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war).

## Targets and checks

From a test client that sends illegal requests (too fast, too far, no ammunition, someone else's object) confirm the server rejects each and logs it. Dump what one client receives in a match and confirm no hidden enemy, item or hand of cards is in it. Play with added latency and packet loss and count rejections and pop-in for honest play. Ban a test account, appeal it and lift it. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Defensive work only. List every value and event the client currently decides (position, damage, ammunition, inventory, currency, cooldowns, hit results, match result) and move the decision to the server: clients send inputs or requests, the server validates against game rules, rate limits and latency tolerance, then applies them. List what is replicated to each client and stop sending what that player is not entitled to know, with a margin for latency; include sounds and effects that carry positions. Log rejected requests with account, tick and reason, and start by measuring rejection rates among honest players before punishing anyone. Make enforcement graded, reviewable and reversible: keep evidence, tell the player what happened, offer an appeal and a tool that lifts a wave of bans. Do not write, explain or test methods for making or hiding cheats.

- **Unity:** In Netcode for GameObjects keep NetworkVariables server-writable, validate the arguments and sender of every server RPC, and limit which clients see an object with object visibility.
- **Unreal:** Keep authority on the server, validate server RPCs, and override IsNetRelevantFor or use Replication Graph so actors are sent only to players who should know about them.
- **Godot:** Make the server the multiplayer authority, check the sender in every any_peer RPC, and use MultiplayerSynchronizer visibility filters or set_visibility_for to withhold state.

## Traps

Sending the whole world to every client and hiding it in the renderer. Validating movement so strictly that lag gets honest players punished. Banning automatically on one signal with no evidence kept. Bans with no message and no appeal. Forgetting sound and effects, which can reveal what you hid. Treating bought anti-cheat software as a replacement for server checks.

## In VR

Hand and head poses come from the client and cannot be recomputed, so bound them: reach from the head, hand speed and movement through walls, with tolerance for tracking glitches and play-space walking before anyone is flagged.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Demolishing Wallhacks with VALORANT's Fog of War](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war) (Paul Chamberlain, 2020). How VALORANT withholds enemy positions, fixes pop-in, gets the cost down and watches it in live matches.
- [Anti-cheat and Game Bans](https://partner.steamgames.com/doc/features/anticheat) (Valve). Server authority, sending only what is needed, and rules for when and how to ban.
- [Robocalypse Now: Using Deep Learning to Combat Cheating in Counter-Strike: Global Offensive](https://www.youtube.com/watch?v=kTiP0zKF9bc) (John McDonald (Valve), 2018, Trust score from minute 8, human review and the model from minute 21). Matchmaking by trust, a human jury, and a model that chooses which cases people review.
- [How DayZ Deals With Cheaters](https://www.youtube.com/watch?v=0M0xBMEuWdU) (Eugen Harton (Bohemia Interactive), Server checks from minute 27, delayed bans and false positives from minute 29). A developer’s account of authority, logging, ban timing and care with mistakes.
- [Vanguard x VALORANT](https://www.riotgames.com/en/news/vanguard-x-valorant) (Riot Games). Why some bans are delayed, what that does to honest players, hardware bans and reverted bans.
- [Marvel Rivals team issue a statement on recent bans for Steam Deck and macOS players](https://gamingonlinux.com/2025/01/marvel-rivals-team-issue-a-statement-on-recent-bans-for-steam-deck-and-macos-players) (GamingOnLinux, 2025). A false positive that hit a whole group of honest players because of how they ran the game.
- [An update from the Anti-Cheat Team](https://forums.ea.com/blog/apex-legends-game-info-hub-en/an-update-from-the-anti-cheat-team-19-11-2026/13887053) (EA, on Apex Legends, 2026). One update wrongly banned about a thousand players, and the bans were reversed.
- [Actor Relevancy in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/actor-relevancy-in-unreal-engine) (Epic Games). The engine hook for deciding which actors each client is told about.

Shipped games:

- **Counter-Strike: Global Offensive**: Train a network on the jury's verdicts to pick which replays the jury sees next, and let people keep deciding who is guilty. [Robocalypse Now: Using Deep Learning to Combat Cheating in Counter-Strike: Global Offensive](https://www.youtube.com/watch?v=kTiP0zKF9bc)
