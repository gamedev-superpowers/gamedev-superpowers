# Networked multiplayer with prediction and rollback

*a game that stays responsive at 150 ms ping, with an optional rollback mode* · advanced · a month

Netcode is a stack of tricks that each hide one kind of latency, and each trick breaks if the one below it is wrong. Building the stack in order with a fake bad network lets you see what each layer fixes, so you can diagnose the lag that real players report.

**You end up with:** An authoritative server and browser clients with a lag simulator, snapshot interpolation, client prediction with reconciliation, server-side lag compensation and a deterministic two-player rollback mode, with a soak test.

**Build first:** [platformer-that-feels-great](platformer-that-feels-great.md)

## 1. Authoritative server and a bad-network simulator

Run the simulation on a server and send only inputs from clients. Add a proxy that delays, jitters and drops packets by settings you choose.

**Check:** At 100 ms round trip the first version shows your own movement about 100 ms late (measure it). Two clients end at the same positions as the server within 0.01 units after 60 s of scripted input.

**Lessons:** [RPCs & replicated state](../lessons/rpc-replication.md), [Feedback latency](../lessons/feedback-latency.md)

- [Client-Server Game Architecture](https://www.gabrielgambetta.com/client-server-game-architecture.html) (Gabriel Gambetta). Why the server is authoritative and the cost it adds in latency.
- [What Every Programmer Needs To Know About Game Networking](https://gafferongames.com/post/what_every_programmer_needs_to_know_about_game_networking/) (Glenn Fiedler, 2010). Choosing UDP-like and TCP-like behavior and what real networks do to packets.

## 2. Send snapshots at a fixed rate

Tick the server at 60 Hz and send snapshots at 20 Hz. Send quantized positions and deltas against the last acknowledged snapshot.

**Check:** Measure bytes per second per client with 8 players: under 4 KB/s. A client that drops 10% of packets still recovers the full state from the next snapshot.

**Lessons:** [Interest management](../lessons/interest-management.md), [Interpolation and extrapolation (netcode)](../lessons/network-interpolation.md)

- [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) (Glenn Fiedler, 2014). Snapshot format, buffering and the interpolation window.
- [State Synchronization](https://gafferongames.com/post/state_synchronization/) (Glenn Fiedler, 2015). Delta compression and priority for state sync.

## 3. Interpolate remote players

Render other players about 100 ms in the past between two snapshots. Buffer enough snapshots to cover jitter and extrapolate only for a short time.

**Check:** With 20 Hz snapshots, 5% loss and 30 ms jitter the largest jump of a remote player's drawn position in one frame is at most 1.5 times its speed times the frame time. No teleports appear in a 10 minute log.

**Lessons:** [Interpolation and extrapolation (netcode)](../lessons/network-interpolation.md)

- [Entity Interpolation](https://www.gabrielgambetta.com/entity-interpolation.html) (Gabriel Gambetta). Entity interpolation with the time offset reasoning.
- [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) (Glenn Fiedler, 2014). The same technique with buffering and clock handling.

## 4. Predict your own movement and reconcile

Apply your inputs immediately on the client, tag each input with a sequence number, keep the unacknowledged ones and replay them on top of every server state.

**Check:** At 150 ms round trip your own character moves on the frame after the key press (under 17 ms). With no loss and the same simulation code the number of corrections over 60 s is 0. When you inject a server push of 1 unit the error is gone in under 200 ms.

**Lessons:** [Client-side prediction and reconciliation](../lessons/client-prediction.md), [Fixed timestep](../lessons/fixed-timestep.md), [Command pattern](../lessons/command-pattern.md)

- [Client-Side Prediction and Server Reconciliation](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html) (Gabriel Gambetta). The prediction and reconciliation loop with a live explanation.
- [Overwatch Gameplay Architecture and Netcode](https://www.youtube.com/watch?v=W3aieHjyNvw) (Timothy Ford (Blizzard), 2017). How a shipped shooter structured its prediction and tick rate.

## 5. Compensate lag for shooting

Keep a history of hitboxes on the server. When a shot arrives, rewind targets to the time the shooter saw them, test the hit and return to the present.

**Check:** A scripted bot fires 100 shots at a moving target that is on its crosshair on screen at 150 ms ping: at least 95 are hits with rewind and the count is clearly lower without it (record both). A shot behind a wall that closed before it was fired is not a hit.

**Lessons:** [Lag compensation (server rewind)](../lessons/lag-compensation.md), [Hitbox and hurtbox](../lessons/hitbox-hurtbox.md)

- [Lag Compensation](https://www.gabrielgambetta.com/lag-compensation.html) (Gabriel Gambetta). Server rewind explained with the fairness trade-off.
- [Overwatch Gameplay Architecture and Netcode](https://www.youtube.com/watch?v=W3aieHjyNvw) (Timothy Ford (Blizzard), 2017). Shows how a shipped shooter handles prediction and hit registration under latency.

## 6. Optional: rollback for two players

Make the simulation deterministic. Send only inputs between two peers, predict the remote input as 'same as last frame', roll back and resimulate when the real input differs.

**Check:** With 100 ms round trip and 3 frames of local input delay the state hashes of both peers are equal at every confirmed frame for 10 minutes. A rollback of 7 frames resimulates in under 4 ms.

**Lessons:** [Deterministic lockstep and input replays](../lessons/deterministic-lockstep.md), [Fixed-point math](../lessons/fixed-point-math.md), [Frame budget](../lessons/frame-budget.md)

- [GGPO: Rollback Networking SDK for Peer-to-Peer Games](https://www.ggpo.net/) (Tony Cannon). The idea and API of the rollback library for fighting games.
- [Netcode [p1]: delay-based and rollback netcode](https://words.infil.net/w02-netcode.html) (Infil, 2019). Explains delay-based against rollback netcode with examples.
- [8 Frames in 16ms: Rollback Networking in Mortal Kombat and Injustice 2](https://www.youtube.com/watch?v=7jb0FOcImdg) (Michael Stallone (NetherRealm Studios), 2018). How a large game fit rollback in a 16 ms frame.

## 7. Soak and break it

Run 8 bots for 10 minutes with 200 ms, 10% loss and 50 ms jitter. Add a visual debug overlay of server state, predicted state and corrections.

**Check:** No desync, crash or stuck player in the soak run. The overlay shows each correction as a line and you can explain at least one of them.

**Lessons:** [Debug drawing and in-game tools](../lessons/debug-visualization.md), [Profiling and instrumentation](../lessons/profiling-instrumentation.md)

- [Introduction to Networked Physics](https://gafferongames.com/post/introduction_to_networked_physics/) (Glenn Fiedler, 2014). An overview of the three ways to network a physics simulation and why each works or fails.
- [Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/) (Glenn Fiedler, 2014). Where determinism breaks across machines.

## Go further

- Add interest management so far players are sent less often.
- Add client-side hit confirmation that the server can override.
- Run the server on a cheap VPS and play with a friend across a continent.
- Add a replay system from the recorded inputs.

Background for people: https://gamedevsuperpowers.com/build/networked-multiplayer/
