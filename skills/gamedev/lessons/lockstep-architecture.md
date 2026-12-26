# A simulation built for the network

Also called: lockstep, synchronous simulation, communication turn, command scheduling, speed control, out of sync, desync, sync check, command latency, network metering.

Thousands of units over a modem, if every order waits two turns. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/lockstep-architecture/

## Symptoms

- desync that shows up minutes after its cause
- one slow player makes everyone stutter
- orders respond quickly one moment and late the next
- the replay diverges from the match
- network spikes when players click repeatedly
- adding multiplayer to a single-player RTS touches everything

## Use it when

Choose it at the start of a project with many units and few players, where orders can wait a fraction of a second: real-time strategy, factory and city builders, large tactics games. It reaches into every system, so it is expensive to add later. Skip it when players join and leave freely, when a client must not know hidden state, or when controls need an answer within a frame.

## Not when

Do not use it where a player steers a character directly and expects an answer in one frame. Do not trust it to hide information: every machine holds the whole world, so a map hack only has to read memory.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Turns of delay ahead: safety margin against felt lag
- Turn length: how smooth it stays on a bad link
- Consistency of latency against its average
- Command filtering: bandwidth under frantic clicking
- Sync record detail: debugging time against CPU
- Peer to peer or relay: delay against reachability

## Shipping bar

What a shipped version does that a first working version leaves out: Turn length adapts from each client's frame rate and ping, rises quickly and settles slowly; duplicate orders are filtered; every build carries readable network metering; a mismatch stops the game and leaves traces that point at a system; recorded games replay exactly.

Signs of the first-try version, to look for in a render or a run:
- Fixed turn length chosen on a LAN
- Delay that swings between fast and slow
- A desync report with no way to find the first difference
- Game code calling the simulation's random generator from sound or effects

Measured cost: Age of Empires targeted a 16 MB Pentium 90 on a 28.8k modem at 15 frames per second, with turns typically 200 ms.

From [1500 Archers on a 28.8: Network Programming in Age of Empires and Beyond](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond).

## Targets and checks

Run two clients on different hardware and build types for an hour of AI against AI and compare hashes every turn. Replay the recording and compare the final hash. Throttle one client to half frame rate and add 300 ms to another: turns must lengthen smoothly without stalls. Corrupt one value on purpose and check that the dump names the first differing record. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Design for lockstep by layers: input and UI produce commands (player, execution turn, kind, targets) and never write the world; a turn layer runs turn T only when every player's commands for T are present and schedules new ones for T+2; the simulation is a step function of state and commands with no access to clock, camera, local settings, frame rate or UI; presentation only reads state and has its own random generator. Route settings that change rules and debug console commands through the command stream. Make turn length a value the host adjusts from reported frame time and worst ping, rising fast and falling slowly in small steps. Build sync tools first: hashes per subsystem every N turns, a ring of tagged sync records with file and line that both peers dump on a mismatch, and command recording for replay. Meter bytes and commands per turn in a readout testers can see.

- **Unity:** Keep the simulation in a separate assembly with no UnityEngine.Time, Random or physics references, stepped by your turn layer; MonoBehaviours only display it. Netcode for Entities is snapshot-based, not lockstep.
- **Unreal:** Put the simulation in its own module on plain data and drive actors from it; do not let actor ticks, Chaos or replication change simulation state. Use replication or a socket only to carry commands.
- **Godot:** Step the simulation from your turn layer with plain objects, not from _process; send commands with reliable @rpc calls and use your own RandomNumberGenerator with a shared seed.

## Traps

Letting UI, AI helpers or audio write to the world or draw from its random numbers. Tying turn length to the render rate. Changing turn length in big jumps, which players feel more than a longer steady delay. Keeping a setting that changes rules outside the command stream, so machines run different rules. Removing network metering before the final code is in. Counting on a transport's promise of order and delivery without a test program that checks it. Sending every repeated click: a filter for identical orders cut Ensemble's spikes.

## In VR

Commands can wait; the head and hands cannot. Show selection and pointing locally at once and let only the resulting order go through the turn.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [1500 Archers on a 28.8: Network Programming in Age of Empires and Beyond](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond) (Paul Bettner and Mark Terrano, 2001). The source of this lesson: turns, speed control, latency that players accept, metering and out-of-sync hunting.
- [Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/) (Glenn Fiedler, 2014). The protocol underneath, with inputs resent over UDP and a playout delay buffer.
- [Floating Point Determinism](https://gafferongames.com/post/floating_point_determinism/) (Glenn Fiedler, 2010). What it takes for two machines to compute the same numbers, and why it is harder than it sounds.
- [Cheat-Proof Playout for Centralized and Distributed Online Games](https://www.comp.nus.edu.sg/~bleong/hydra/related/baughman01cheatproof.pdf) (Nathaniel E. Baughman, Brian Neil Levine, 2001). How a player can cheat a lockstep-like exchange by waiting to see others' moves, and a commit-then-reveal answer.
- [GGPO Developer Guide](https://github.com/pond3r/ggpo/blob/master/doc/DeveloperGuide.md) (Tony Cannon and GGPO contributors, 2019). The same separation of state, input and drawing, with a test that finds non-determinism offline.
