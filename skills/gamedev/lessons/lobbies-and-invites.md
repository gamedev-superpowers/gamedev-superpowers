# Lobbies, parties and invites

Also called: lobby, party system, game invite, join friend, ready check, rejoin, reconnect, leaver penalty, AFK, joinable session, join in progress, connect_lobby, Multiplayer Activity.

Get four friends into one match and keep them there. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lobbies-and-invites/

## Symptoms

- invite does nothing
- joining from an invite only works if the game is already open
- friends end up in different matches
- lobby stuck on waiting for players
- disconnected player cannot rejoin
- party breaks up after each match

## Use it when

Any game where friends play together online, from two-player co-op to large matches. A drop-in game with no setup can skip the lobby screen and keep only invite and join. A solo game with leaderboards needs none of it.

## Not when

Do not build a lobby browser, ready checks and a party system for a game joined through one friend code with no setup. Do not add leaver penalties to co-op or casual modes before you can tell a dropped connection from a quit.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Whether a party persists between matches
- How people find each other: platform invite, join code, browser or matchmaking
- Join policy: public, friends, invite only
- Whether people can join a match in progress
- How long a dropped player's slot is held, and who fills it meanwhile
- What starts a match: all ready, a countdown or the leader
- Leaver penalties and how they separate quits from lost connections

## Targets and checks

On two real accounts per platform, accept an invite with the game closed, at each boot screen, in a menu, in a match and while suspended. Each ends in the right lobby or a readable reason. Then join a full lobby, a finished one and one on an older build. Pull the network cable of a member and of the owner during ready check, loading and play, reconnect within and after the window, and check the slot, the party and the ready flags on every machine. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Model the party and the match as separate objects: the party persists across matches and owns who is grouped, a lobby or session is created when needed and destroyed after. Write the lobby as a state machine (forming, ready check, launching, in match, returning) with one authority for shared settings; members own only their own settings and ready flag. Capture a join request at any time (command line at launch, platform callback while running, in-game invite), store it, and consume it at the next safe point after sign-in and profile load, asking before discarding unsaved progress. Every join attempt ends in success or a named reason: full, different version, already started, lobby gone, blocked, missing content. Clear ready flags when settings or membership change. Check build and content version before launch. Distinguish leaving, kicked and disconnected; reserve a disconnected member's slot for a set window and restore their state on return. Use the platform's invite and joinability APIs and respect its block lists.

- **Unity:** Unity's Multiplayer Services SDK wraps Lobby, Matchmaker and Relay as sessions. Platform invites still come from each store's SDK and have to be handed to your join flow.
- **Unreal:** The Online Services Lobbies interface creates, joins and restores lobbies, sends invitations, has public, unadvertised and invitation-only join policies and reports whether a member left, was kicked or disconnected. OnUILobbyJoinRequested carries joins started in the platform's interface.
- **Godot:** There is no built-in lobby or invite service. Build the room state on the high-level multiplayer API, or use a store SDK binding (for example a Steam plugin) for lobbies and invites.

## Traps

Handling an invite only from the main menu, so one that arrives at boot or in a match is lost. A join that fails with a spinner and no reason. Ready flags that survive a map change. A party that dissolves after every match. Treating a lost connection like a deliberate quit. A lobby owner whose departure closes the room.

## In VR

Accepting an invite may happen from a system overlay with the headset on: show the join state inside the headset, never only on a desktop window, and do not move the player to a new place without a fade and a cue.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Steam Matchmaking & Lobbies](https://partner.steamgames.com/doc/features/multiplayer/matchmaking) (Valve, Steamworks, Inviting friends and joining from a link). The whole path of an invite, for a game that is closed and for one that is running, plus how lobby data and ownership work.
- [Certification Tested XBOX Requirements for XBOX Games](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/console-certification-requirements-and-tests) (Microsoft, version 16.10, 2026, XR-064, Joinable Game Sessions and Online Play). What Xbox tests: joining from the system friends list with the game closed, invitations, and a clear message when a join fails.
- [Lobbies Interface](https://dev.epicgames.com/documentation/unreal-engine/lobbies-interface-in-unreal-engine) (Epic Games, Unreal Engine). A worked lobby model with join policies, attributes, invitations, restoring and the reasons a member leaves.
- [Recreating the LAN Party Online: The Networking and Social Infrastructure of Halo 2](https://gamedeveloper.com/game-platforms/feature-gdctv-the-networking-and-social-infrastructure-of-i-halo-2-i-) (Chris Butcher (Bungie), 2005). The session summary states the goal of keeping friends together across matches when players host the games.
- [Developing Destiny 2's Crossplay - Game Backend Deep Dive](https://edgegap.com/blog/game-backend-deep-dive-destiny-2-crossplay) (Edgegap, on Jon Chu’s (Bungie) GDC 2022 talk, 2022). What cross-play drags in with it: identity, friends lists, invites, blocks across platforms and certification conflicts.
- [/dev: Tackling AFKs](https://www.leagueoflegends.com/en-us/news/dev/dev-tackling-afks/) (Riot Games). How League of Legends escalates penalties for leaving, and why connection trouble has to be weighed.
