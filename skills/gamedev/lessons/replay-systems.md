# Replay systems

Also called: replay system, input recording, kill cam, ghost, deterministic replay, snapshot replay, rewind, desync detection.

Find the first tick where a recording and its replay disagree. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/replay-systems/

## Symptoms

- i cannot reproduce a bug a tester saw
- replay diverges after a few seconds
- players want kill cams or ghosts
- the replay plays a different match after an update
- rewind mechanic uses too much memory

## Use it when

Use input playback to reproduce decisions on supported builds. Use snapshots for spectators, kill cams or ghosts when a visible path is enough. Add restorable checkpoints for fast seeks or resuming play.

## Not when

Avoid input replay when physics or gameplay decisions vary across supported targets. Skip full-world recording when a transform track can show the ghost.

## Targets and checks

Record 600 ticks at 60 Hz. Play at 30 and 144 display frames per second and compare all 600 post-tick states against the recording. Perturb a command at tick 137 and check the first changed field. Reject incompatible builds. For snapshots, seek across a keyframe and check spawns, despawns and teleports. Report bytes per second.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose an input log for repeatable simulation or sampled state for visual playback. Version the format, build and content. For input logs, restore the initial world and random streams, record the command consumed by each player on every fixed tick, and ignore live controls during playback. Compare post-tick state with the original run, including velocity and timers. Report the first failed sample and use per-tick field traces to isolate divergence. Seek from a complete checkpoint and apply only subsequent commands. For visual tracks, preserve spawn, despawn and teleport boundaries.

- **Unity:** Unity physics is not guaranteed deterministic across machines; record snapshots (transforms, Animator state) for kill cams, or keep gameplay in your own fixed-step deterministic code for input replays. Step the game in FixedUpdate and draw from Unity.Mathematics.Random or your own small generator, because System.Random may give other numbers after a .NET update and break old recordings.
- **Unreal:** The DemoNetDriver replay system (DemoRec / DemoPlay, UGameInstance::StartRecordingReplay) records replicated state, so it works without determinism; Chaos physics needs explicit settings for deterministic resimulation.
- **Godot:** Run gameplay in _physics_process with a fixed tick and a seeded RandomNumberGenerator, record inputs per tick, and replay them; Godot may change its random algorithm between versions, so store the engine version in the file or write your own generator. For snapshots, record transforms into a ring buffer and interpolate between the two samples around the playback time.

## Traps

Counting display frames instead of ticks, which loses commands when one frame runs several ticks. Using a state hash as a save: it shows that two worlds differ and cannot bring one back. Checking so rarely that a short error comes and goes unseen. Comparing two playbacks only with each other, which misses a mistake that both make.

## In VR

Inspect timestamped head and hand poses in a desktop replay. Keep frame timing alongside the poses because replaying the path alone cannot reproduce headset latency.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Determinism in League of Legends: Fixing Divergences](https://www.riotgames.com/en/news/determinism-league-legends-fixing-divergences) (Rick Hoskinson, 2018). Compare original and replay logs by frame and by field. See how Riot limits the cost of detailed logging.
- [The Implementation of Rewind in Braid](https://www.gdcvault.com/play/1012210/The-Implementation-of-Rewind-in) (Jonathan Blow, 2010). Study the memory budget for 30 to 60 minutes of accurate rewind on consoles. Check how much history fits before choosing a recording format.
- [Determinism in League of Legends: Introduction](https://technology.riotgames.com/news/determinism-league-legends-introduction) (Rick Hoskinson, 2017). Follow a tournament recovery from saved match settings and inputs to a replacement server that players can rejoin.
- [Developing Your Own Replay System](https://www.gamedeveloper.com/programming/developing-your-own-replay-system) (Cyrille Wagner, 2004). A practical overview of input versus state recording, file formats and pitfalls.
- [Replay System in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/replay-system-in-unreal-engine) (Epic Games, 2024). Unreal's built-in replays record the network stream (a snapshot approach) and play it back through the replication system.
- ['Overwatch' Gameplay Architecture and Netcode](https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and) (Timothy Ford (Blizzard), 2017). Systems tick in a listed order and components hold only data. For the kill cam, the client feeds recorded network data into a second copy of the game world, so no system knows it is a replay.

Shipped games:

- **League of Legends**: Riot built Chronobreak so tournament officials could replay server inputs up to a chosen moment and reconnect players there. To test playback, engineers compared named game fields frame by frame against the live match. [Determinism in League of Legends: Fixing Divergences](https://www.riotgames.com/en/news/determinism-league-legends-fixing-divergences)
- **Braid**: Braid needed enough history to rewind 30 to 60 minutes of play within a 40 MB console budget. At the hour target that leaves about 11 kB per second on average. [The Implementation of Rewind in Braid](https://www.gdcvault.com/play/1012210/The-Implementation-of-Rewind-in)
- **Counter-Strike: Global Offensive**: Train a network on the jury's verdicts to pick which replays the jury sees next, and let people keep deciding who is guilty. [Robocalypse Now: Using Deep Learning to Combat Cheating in Counter-Strike: Global Offensive](https://www.youtube.com/watch?v=kTiP0zKF9bc)
