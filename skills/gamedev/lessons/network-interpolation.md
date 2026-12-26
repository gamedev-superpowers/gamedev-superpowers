# Interpolation and extrapolation (netcode)

Also called: snapshot interpolation, entity interpolation, dead reckoning, extrapolation, jitter buffer, interpolation delay, rollback netcode, GGPO, netcode rollback, NetworkTransform, smoothing remote players, choppy remote players.

Show the past smoothly, guess the present carefully. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/network-interpolation/

## Symptoms

- other players jitter or teleport
- remote players move smoothly but are hard to hit
- characters slide past corners and snap back
- movement is choppy at 20 Hz send rate

## Use it when

Use for remote motion when updates are sparse or uneven. Treat teleports as discontinuities and clear stale samples.

## Not when

Do not interpolate the local player: it makes your own character lag behind input, so use prediction there. Snapshot interpolation does not fit deterministic lockstep or rollback games, where every peer simulates the same state. If updates arrive every frame on a LAN or in a small co-op game, the engine's own smoothing (NetworkTransform interpolation, character movement smoothing) is enough; do not write a buffer unless remote objects visibly stutter. Remote objects that snap at 10-30 Hz updates are the signal to interpolate. Shots that feel late are a lag-compensation problem, not an interpolation one.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Send rate: bandwidth against delay. A higher rate allows a shorter buffer for the same protection.
- Interpolation delay: how many lost packets in a row it hides before motion hitches.
- Jitter allowance on top of the delay.
- Interpolation type: linear, or Hermite using the velocity sent with each snapshot.
- Extrapolation when the buffer runs dry, and its time limit.

## Shipping bar

What a shipped version does that a first working version leaves out: Snapshots wait in an interpolation buffer long enough to lose two packets in a row and still have a later one to interpolate toward: about three send intervals plus a frame or two for jitter, which the article gives as 350 ms at 10 packets per second, 150 ms at 30 and 85 ms at 60. Sending velocity and interpolating with a Hermite spline removes the jitter that linear interpolation shows at low send rates.

Signs of the first-try version, to look for in a render or a run:
- Motion hitches for one send interval every time a packet is lost
- Position jitters at the sample points with linear interpolation at a low send rate
- Extrapolated objects sink through the floor and spring back

From [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/).

## Targets and checks

Run with simulated 150 ms latency, 30 ms jitter and 2% loss at a 20 Hz send rate. Move a remote entity at constant speed, record its position every rendered frame for 10 s and assert the largest frame-to-frame step is under 2x the median step (no snapping). Count frames with an empty buffer (extrapolating) and assert they are under 1%, and that extrapolation never exceeds the cap (250 ms). Assert the render delay equals your configured value within one frame. Teleport an entity and assert nothing is blended across the jump. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Buffer snapshots by server timestamp and draw remote objects at estimated server time minus transit minus an interpolation delay. Start the delay at three send intervals plus 20 to 30 ms for jitter (about 130 ms at 30 Hz, 180 ms at 20 Hz) and shorten it only when measured loss allows it. Each frame find the two snapshots around that render time, blend positions linearly (or with a Hermite spline when velocity is sent) and rotations with a spherical interpolation. If the newer snapshot is missing, extrapolate for at most 250 ms and then hold. Keep the render clock smooth: correct drift by running it slightly faster or slower, never by jumping. Flag teleports and clear the buffer when one arrives.

- **Unity:** Netcode for GameObjects: NetworkTransform interpolation (and its buffer settings); Netcode for Entities: GhostAuthoring interpolated vs predicted ghosts.
- **Unreal:** Character movement smooths simulated proxies (NetworkSmoothingMode = Exponential/Linear); Network Prediction plugin for custom pawns.
- **Godot:** MultiplayerSynchronizer replicates state; interpolate in _process from buffered snapshots (no built-in buffer).

## Traps

Setting the remote transform directly from each packet. An interpolation delay shorter than the send interval plus jitter, so the buffer keeps running dry. Extrapolating forever. Interpolating the local player (it then lags behind the input). Using local receive time instead of server time stamps.

## Variants

Multiplayer synchronization architectures trade input responsiveness, bandwidth, cheat resistance and simulation determinism.

- **Deterministic lockstep** (1990s → (RTS)): Send only player inputs; every peer runs an identical fixed-point simulation at the same tick. Cost: tiny bandwidth, input delay = RTT. Good: scales to thousands of RTS units with kilobytes per second. Watch out: one slow peer stalls everyone; floating-point desync bugs are ruthless.
- **Rollback netcode (GGPO)** (2006 → (fighting games)): Predict remote inputs locally with zero delay; if a real input disagrees, rewind state and fast-forward. Cost: extra CPU resimulation. Good: crisp local feel in frame-tight 1v1 fighting and action games. Watch out: requires fast, deterministic snapshot save/restore; heavy for large player counts.
- **Server-authoritative snapshots + interpolation** (1999 → (Quake III, Source)): Server simulates truth and broadcasts world snapshots; clients render remote entities ~100 ms in the past. Cost: moderate bandwidth, smooth remote motion. Good: cheat-resistant, hides ordinary packet jitter for remote actors. Watch out: local player feels sluggish unless paired with client-side prediction.
- **Client-side prediction + lag compensation** (1996 → (QuakeWorld), with hit rewind since Half-Life): Predict own movement immediately, reconcile against server snapshots, and rewind server hitboxes on shots. Cost: server history buffers + shared move code. Good: responsive FPS/action controls even at 80–120 ms ping. Watch out: high-ping shooters can hit targets who already ducked behind cover locally.

## In VR

Remote players' heads and hands are interpolated the same way; send hand poses at a steady rate and smooth them, since jittery remote hands are very visible in VR.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) (Glenn Fiedler, 2014). Buffering snapshots and rendering in the past: how much delay you need for a given send rate and packet loss.
  - Verified fact: Rule of thumb from the article: hold enough delay to lose two packets in a row. Three times the send interval worked best at 2 to 5% loss, plus one or two 60 fps frames for jitter: 350 ms at 10 packets per second, 150 ms at 30 and 85 ms at 60.
- [Source Multiplayer Networking](https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking) (Valve). Interpolation delay (cl_interp), extrapolation limits, prediction and lag compensation as shipped in the Source engine.
- [Entity Interpolation](https://www.gabrielgambetta.com/entity-interpolation.html) (Gabriel Gambetta, 2017). A clear, interactive explanation of interpolation versus prediction and why remote entities are shown in the past.
- ['Overwatch' Gameplay Architecture and Netcode](https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and) (Timothy Ford (Blizzard), 2017). Prediction, interpolation and rollback in a shipped competitive shooter.
- [Lag Compensation](https://developer.valvesoftware.com/wiki/Lag_Compensation) (Valve). The server-side rewind of player hitboxes in Source, with the coding side of it.
- [Quake 3 Source Code Review: Network Model](https://fabiensanglard.net/quake3/network.php) (Fabien Sanglard, 2012). Snapshots delta-compressed against the last acknowledged state, a clean contrast to DOOM's input-only lockstep.
- [Multiplayer Game Programming: Architecting Networked Games](https://www.informit.com/store/multiplayer-game-programming-architecting-networked-9780134034300) (Joshua Glazer, Sanjay Madhav, 2015, Ch. 8 Improved Latency Handling: Client Side Interpolation). Rendering remote objects slightly in the past to hide jitter.

Shipped games:

- **Overwatch**: An entity component system on a fixed tick made prediction and resimulation manageable: components hold state and no behavior, systems hold behavior and no state, and systems run in a set order. One-off state moved into singleton components. Large side effects such as impact effects are queued and created in one place later in the frame. ['Overwatch' Gameplay Architecture and Netcode](https://gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and)
- **Rocket League**: A fixed 120 Hz physics tick with client prediction and server corrections keeps a physics-driven car game playable online. [It IS Rocket Science! The Physics of 'Rocket League' Detailed](https://gdcvault.com/play/1024972/It-IS-Rocket-Science-The)
- **Halo: Reach**: Deciding per feature what to predict, what to keep authoritative and how to prioritize replication made 16-player console matches feel fair. [I Shot You First: Networking the Gameplay of HALO: REACH](https://gdcvault.com/play/1014345/I-Shot-You-First-Networking)
- **Half-Life (1998)**: Half-Life's client predicts the local player's movement right away so input feels instant, then corrects to the server. When you fire, the server rewinds other players to where you saw them, so you hit what you aimed at even with lag. [Latency Compensating Methods in Client/Server In-game Protocol Design and Optimization](https://developer.valvesoftware.com/wiki/Latency_Compensating_Methods_in_Client/Server_In-game_Protocol_Design_and_Optimization)
- **Quake III Arena**: The server sends delta-compressed snapshots against the last one the client acknowledged over plain UDP, so lost packets never need resending. [Quake 3 Source Code Review: Network Model](https://fabiensanglard.net/quake3/network.php)
- **Watch Dogs 2**: Dead reckon the other cars, but when one touches something let local physics have it for a moment and then blend back, and extrapolate further when a crash is about to happen. [Replicating Chaos: Vehicle Replication in Watch Dogs 2](https://www.youtube.com/watch?v=_8A2gzRrWLk)
