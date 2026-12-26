# Rollback netcode

Also called: rollback netcode, GGPO, input delay, delay-based netcode, resimulation, prediction, fighting game netcode.

Guess the other player's input, and rewrite history when you were wrong. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rollback-netcode/

## Symptoms

- online inputs feel delayed
- opponent teleports during online matches
- desync after rollback
- effects play twice

## Use it when

Two to a few players with tight timing and a small, deterministic state: fighting games, platform fighters, sports and racing games with few cars. It suits peer-to-peer play. It is impractical when the state is huge (large physics worlds, many AI agents) or the simulation is too expensive to run several times per frame.

## Not when

Do not use rollback for many-player games, large physics worlds or anything whose state is too big to save and re-simulate several times per frame; use client/server prediction instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Input delay: length and visibility of rollbacks against how heavy the controls feel.
- Rollback window: the highest latency you support against the CPU cost of the worst frame.
- Time synchronisation between the peers: one player seeing all the rollbacks.
- Save, load and step cost: hitches when a rollback runs.
- Display latency (render queue, vsync): if inputs feel late offline too, netcode is not the cause.

## Shipping bar

What a shipped version does that a first working version leaves out: GGPO hides latency with input delay and rollback together: delay local input by as many frames as the game tolerates and roll back only for the latency beyond that. Its guide says most intermediate fighting game players notice more than 1 frame of delay, while board and puzzle games can take 4 or 5. The game has to save, load and advance one frame without rendering it, and advance from the inputs the library returns, not from the controller.

Signs of the first-try version, to look for in a render or a run:
- An effect or sound that lasts a few frames never reaches the remote player, because the rollback replays past it
- Long rollbacks on every remote input, because input delay is zero
- The game advances from the local controller's values instead of the synchronised inputs

From [GGPO: Good Game, Peace Out Rollback Network SDK](https://github.com/pond3r/ggpo).

## Targets and checks

Run two clients with simulated latency (0–200 ms) and loss, exchange a checksum of the state at every confirmed frame and assert they match for 10 minutes. Log rollback depth and time spent re-simulating per frame; the worst frame must stay inside the frame budget. Record and replay the input logs and check the replay reproduces the final state hash. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make the gameplay simulation deterministic and separable from rendering, with save and load of the full state in under about 0.5 ms. Each frame: apply local input after a small fixed input delay (1–3 frames); predict missing remote input as the last confirmed input; save state; simulate. When a remote input for frame f arrives and differs from the prediction, load the state for f and re-simulate to the current frame. Cap the rollback window (for example 8 frames) and stall instead of exceeding it. Exchange state checksums for confirmed frames to detect desyncs.

- **Unity:** Keep the simulation in plain C# structs stepped by your own fixed tick and render from its state; use a library such as a GGPO port or Photon Quantum, which is built around rollback.
- **Unreal:** Unreal's replication is not rollback-based; run the fight simulation in a deterministic module you step yourself (or use a rollback plugin) and drive actors from its state.
- **Godot:** Run the deterministic simulation in your own fixed-step loop, or start from an addon: netfox has rollback for Godot 4 with a server, and Snopek's Godot Rollback Netcode is peer to peer but its Godot 4 version is still marked alpha. Keep physics engine state out of the rolled-back part.

## Traps

Non-deterministic simulation (floating point differences, unordered iteration, wall-clock reads), which desyncs after a rollback. Triggering sounds and particles during re-simulation, so they play twice. Saving state by deep-copying object graphs that are too slow to save every frame. Zero input delay on bad connections, so every few frames a large rollback visibly teleports the opponent.

## In VR

Rollback suits VR fighting and sports games with few players, but hands and head can never be rolled back visually; predict and correct only the shared simulation.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GGPO: Good Game, Peace Out Rollback Network SDK](https://github.com/pond3r/ggpo) (Tony Cannon and GGPO contributors). The rollback library many fighting games adopted, with its API for save, load and advance.
  - Verified fact: Core rollback contract: deterministic save_game_state(frame), load_game_state(frame), and advance_frame(inputs) with identical step order and checksums per frame.
  - Verified fact: On mispredicted remote input at frame T < current_frame: load snapshot at T, overwrite remote input at T, and resimulate T..current_frame without emitting audio/render side effects until caught up.
- [8 Frames in 16ms: Rollback Networking in 'Mortal Kombat' and 'Injustice 2'](https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback) (Michael Stallone (NetherRealm Studios), 2018). Moving a shipped engine from lockstep to rollback, and fitting re-simulation into one frame.
- [GGPO](https://www.ggpo.net/) (GGPO, site). How rollback hides latency compared with input delay.
- [Netcode [p1]: Fightin' Words](https://words.infil.net/w02-netcode.html) (Infil, 2020). An illustrated comparison of delay-based and rollback netcode in real fighting games.
- [Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/) (Glenn Fiedler, 2014). The determinism rollback depends on, and input-only networking.

Shipped games:

- **Mortal Kombat X and Injustice 2**: The games send only pad input, hold input latency at 3 frames and ride out round trips of up to 333 ms. A 7-frame rollback means simulating 8 frames in 16.66 ms, so cosmetic work such as particles and cloth stopped rerunning on resimulated frames. Gameplay systems should drive what is on screen and never depend on it. [8 Frames in 16ms: Rollback Networking in Mortal Kombat and Injustice 2](https://www.youtube.com/watch?v=7jb0FOcImdg)
- **For Honor**: Let every peer compute the soldiers' inputs inside the same deterministic, rewindable simulation, so they cost no network traffic, and update them only about 3 times a second. [Deterministic vs. Replicated AI: Building the Battlefield of For Honor](https://www.youtube.com/watch?v=4Z0aUEBp_Os)
