# Client-side prediction and reconciliation

Also called: prediction and reconciliation, server reconciliation, input prediction, rubber banding, CharacterMovementComponent prediction, Mover plugin, Network Prediction, netfox, resimulation, predicted ghosts, server correction, lag hiding.

Move now, let the server correct you later. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/client-prediction/

## Symptoms

- your own character responds a ping-length after you press a key
- you snap back or rubber-band when the server corrects you
- you shot right at someone but the hit did not count
- movement feels fine on LAN but terrible at 100 ms
- client and server disagree on doors, lifts or physics objects

## Use it when

Any online game where a player controls a character through a server with noticeable latency: shooters, action games, physics-light platformers. Not needed for turn-based games, or for local multiplayer and lockstep RTS, where everyone waits for the same inputs anyway.

## Not when

Don't add prediction and reconciliation to turn-based, lockstep or local-only games, or when latency is so low (about 50 ms or less) that waiting for the server feels fine. If the engine already predicts (Unreal's CharacterMovementComponent, Netcode for Entities predicted ghosts), use it and write your own only for custom movement. Predict only the local player; other players are interpolated. If your movement runs through a physics engine that is not deterministic on a fixed step, prediction will correct constantly.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Shared movement code and fixed step: whether corrections happen at all. Fix this first.
- State in the acknowledgement (velocity, grounded, timers, not only position): whether a replay starts from the truth.
- Repeated inputs in each packet: corrections caused by packet loss.
- A server input buffer of one or two ticks: corrections caused by jitter, at the price of that much latency.
- Correction smoothing time and snap distance: how visible a correction is, not how often it happens.
- Server rewind (lag compensation): 'I shot them and it did not count' is decided there, not in prediction.

## Shipping bar

What a shipped version does that a first working version leaves out: Rocket League steps physics at a fixed 120 Hz and has each client predict everything: its car, the other cars and the ball. The client records each frame; when the server's state for a frame differs, it rewinds the whole physics scene and reruns it, about 24 steps at 200 ms of ping. The server pulls inputs from a small buffer and consumes zero, one or two per step to keep it from running dry or growing, and it does no lag compensation.

Signs of the first-try version, to look for in a render or a run:
- Only the player's own body is predicted, so touching a moving object happens late or rubber-bands
- A correction moves one object while what touches it stays where it was
- Jittery inputs reach the server simulation raw and starve it
- Prediction runs on a variable time step, so replaying the same inputs gives another result
- Correction cost at high ping was never measured

From [It IS Rocket Science! The Physics of Rocket League Detailed](https://www.youtube.com/watch?v=ueEmiDM94IE).

## Targets and checks

Run client and server with simulated latency of 50, 100 and 200 ms and about 2% packet loss, using the transport's network simulator or Unreal's `NetEmulation.PktLag` and `NetEmulation.PktLoss` console commands. Log the difference between predicted and server position at every acknowledgement: with identical code it should be near zero on open ground, and corrections per minute should be rare. Assert the same input sequence gives identical state on client and server. Check the smoothing: no single-frame position jump over about 5 cm at 60 fps, and press-to-motion delay of one frame at every ping. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Predict only the local player (movement, firing, cooldowns), never other players, who are interpolated. Run the movement code as a deterministic function of state and input on a fixed tick, shared by client and server. Keep a ring buffer of unacknowledged inputs with sequence numbers; on each server update, reset to the server state, replay the buffered inputs, and blend any remaining position error out over about 100 ms. For hit detection, rewind other players on the server to the shooter's view time, capped at a maximum rewind (the highest ping you support plus the interpolation delay, about 250 ms).

- **Unity:** Netcode for Entities: set Default Ghost Mode on GhostAuthoringComponent to Owner Predicted for player characters, move them in PredictedSimulationSystemGroup and send input through IInputComponentData; rollback and resimulation are automatic. Netcode for GameObjects has no replay of inputs, only client anticipation (AnticipatedNetworkVariable, AnticipatedNetworkTransform), which suits single actions better than continuous movement.
- **Unreal:** CharacterMovementComponent predicts and corrects already: add your own input or state by extending FSavedMove_Character and its network move data (moves travel in ServerMovePacked and ClientMoveResponsePacked). For custom pawns use the Network Prediction plugin (beta) or the Mover plugin (still marked experimental in 5.9).
- **Godot:** No built-in prediction: buffer numbered inputs, replay on server snapshot from MultiplayerSynchronizer/RPCs, or use a community addon such as netfox.

## Traps

Predicting with different code or a different tick rate than the server, so every update is a correction. Snapping to the corrected position instead of smoothing it. Predicting other players, which makes them teleport. Running the simulation on variable frame time. No cap on lag-compensation rewind, so high-ping players hit people who are already behind cover.

## In VR

The local head and hands are never predicted or corrected by the server; they always follow tracking. Predict only locomotion and held objects, and correct with gentle blending, because a server snap that moves the camera can cause motion sickness.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Client-Side Prediction and Server Reconciliation](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html) (Gabriel Gambetta, 2017). The clearest walk-through with a live demo: predict locally, number your inputs, and replay unacknowledged ones when the server state arrives.
  - Verified fact: Tag every client input with a monotonic sequence number and keep a ring buffer of unacknowledged inputs.
  - Verified fact: On authoritative snapshot ack N: reset local state to server state at N, discard inputs <= N, and replay buffered inputs > N using the exact same deterministic movement step.
- [Lag Compensation](https://www.gabrielgambetta.com/lag-compensation.html) (Gabriel Gambetta, 2017). Why the server rewinds other players to what the shooter saw, and the 'shot behind cover' trade-off that comes with it.
- ['Overwatch' Gameplay Architecture and Netcode](https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and) (Timothy Ford (Blizzard), 2017). Deterministic fixed-tick simulation, input prediction, rollback and resimulation in a shipped competitive shooter.
- [I Shot You First: Networking the Gameplay of HALO: REACH](https://gdcvault.com/play/1014345/I-Shot-You-First-Networking) (David Aldridge (Bungie), 2011). How a console shooter decides what to predict, what to make authoritative and how to prioritize replication on limited bandwidth.
- [What Every Programmer Needs To Know About Game Networking](https://gafferongames.com/post/what_every_programmer_needs_to_know_about_game_networking/) (Glenn Fiedler, 2010). The history from peer-to-peer lockstep to client/server with prediction, and why each model was adopted.
- [Latency Compensating Methods in Client/Server In-game Protocol Design and Optimization](https://developer.valvesoftware.com/wiki/Latency_Compensating_Methods_in_Client/Server_In-game_Protocol_Design_and_Optimization) (Yahn W. Bernier (Valve), 2001). The classic Half-Life netcode paper: client-side prediction of your own movement plus server-side lag compensation that rewinds other players when you shoot.
- [Source Multiplayer Networking](https://developer.valvesoftware.com/wiki/Source_Multiplayer_Networking) (Valve). How Source sends snapshots at a tick rate, interpolates entities about 100 ms in the past, predicts the local player, and rewinds for hit checks.
- [Quake Source Code Review: network](https://fabiensanglard.net/quakeSource/quakeSourceNetWork.php) (Fabien Sanglard, 2009). Quake's client/server split and its prediction section, the lineage Half-Life's netcode came from.
- [Multiplayer Game Programming: Architecting Networked Games](https://www.informit.com/store/multiplayer-game-programming-architecting-networked-9780134034300) (Joshua Glazer, Sanjay Madhav, 2015, Ch. 8 Improved Latency Handling: Client Side Prediction; Server Side Rewind). Predicting the local player, reconciling with the server, and rewinding to judge hits.
- [8 Frames in 16ms: Rollback Networking in 'Mortal Kombat' and 'Injustice 2'](https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback) (Michael Stallone (NetherRealm Studios), 2018). Moving a shipped engine from lockstep to rollback: what had to change to resimulate up to 8 frames inside one 16 ms frame.
  - Verified fact: Decouple simulation state from rendering/audio so resimulating N rollback frames skips draw/audio submission until the final confirmed frame.
  - Verified fact: Keep a fixed-size ring buffer of full serializable simulation snapshots (at least max_rollback_frames + 1) and deterministic integer/fixed-point or identical-order stepping with per-frame state checksums.
- [It IS Rocket Science! The Physics of Rocket League Detailed](https://www.youtube.com/watch?v=ueEmiDM94IE) (Jared Cone (Psyonix), 2018). A shipped physics game predicts every car and the ball on the client, buffers input on the server and reruns the whole scene on correction.

Shipped games:

- **Overwatch**: An entity component system on a fixed tick made prediction and resimulation manageable: components hold state and no behavior, systems hold behavior and no state, and systems run in a set order. One-off state moved into singleton components. Large side effects such as impact effects are queued and created in one place later in the frame. ['Overwatch' Gameplay Architecture and Netcode](https://gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and)
- **Rocket League**: A fixed 120 Hz physics tick with client prediction and server corrections keeps a physics-driven car game playable online. [It IS Rocket Science! The Physics of 'Rocket League' Detailed](https://gdcvault.com/play/1024972/It-IS-Rocket-Science-The)
- **Halo: Reach**: Deciding per feature what to predict, what to keep authoritative and how to prioritize replication made 16-player console matches feel fair. [I Shot You First: Networking the Gameplay of HALO: REACH](https://gdcvault.com/play/1014345/I-Shot-You-First-Networking)
- **Half-Life (1998)**: Half-Life's client predicts the local player's movement right away so input feels instant, then corrects to the server. When you fire, the server rewinds other players to where you saw them, so you hit what you aimed at even with lag. [Latency Compensating Methods in Client/Server In-game Protocol Design and Optimization](https://developer.valvesoftware.com/wiki/Latency_Compensating_Methods_in_Client/Server_In-game_Protocol_Design_and_Optimization)
- **Quake III Arena**: The server sends delta-compressed snapshots against the last one the client acknowledged over plain UDP, so lost packets never need resending. [Quake 3 Source Code Review: Network Model](https://fabiensanglard.net/quake3/network.php)
- **Rainbow Six Siege**: Send the small inputs that caused the damage, run a deterministic destruction system on each machine, and let the host put the damage that adds up into one order. [The Art of Destruction in Rainbow Six: Siege](https://www.youtube.com/watch?v=SjkQxowsL0I)
