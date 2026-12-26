# Deterministic lockstep and input replays

Also called: lockstep, input replay, replays, RTS netcode, deterministic simulation, desync, out of sync, determinism, input delay netcode, Age of Empires networking, Photon Quantum, peer-to-peer lockstep.

Send only the buttons, and every machine computes the same game. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/deterministic-lockstep/

## Symptoms

- players see different outcomes of the same battle
- a replay plays back correctly at first, then units walk into walls
- the whole game stutters when one player's connection hiccups
- desyncs only between PC builds from different compilers or CPUs
- input feels delayed by a fixed amount even on a LAN

## Use it when

RTS and other games with many units and few players, fighting games (with rollback), physics puzzles and anything needing compact replays or spectating. Not a good fit for games with many players and join-in-progress, untrusted clients that must not see hidden state, or engines whose physics you cannot make deterministic.

## Not when

Don't use lockstep for games with many players, join-in-progress, hidden information that clients must not see, or physics and animation you can't make deterministic (built-in PhysX, Chaos, Unity's Animator). With few players and moderate state, server-authoritative sync plus client prediction is much easier. Don't use floats in the simulation and hope for the best: use fixed-point or restrict to one build and one CPU type. Adding determinism to an existing game with a built-in physics engine is a rewrite, not a patch.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Input delay: turns ahead and turn length, fixed or adapted
- How fast the delay rises and falls
- What goes over the wire: commands only, plus how they are resent
- Determinism: math, random streams, iteration order, anything local read by the simulation
- Divergence detection: what is hashed and how often
- Local response to a click before the command executes

## Shipping bar

What a shipped version does that a first working version leaves out: Age of Empires sends only commands and schedules each two communication turns ahead, typically 200 ms per turn, so the game keeps simulating while messages travel. The turn length follows the slowest machine and the longest ping, rising quickly on a spike and settling back slowly, because players accepted a steady delay far better than one that jumped: they did not notice 250 ms of command latency in an RTS, found 250 to 500 ms very playable, and a constant 500 ms felt better than one swinging between 80 and 500. Checksums over world, objects, pathfinding and targeting caught divergence, which ends the game.

Signs of the first-try version, to look for in a render or a run:
- The game stops and starts while it waits for each turn's messages
- Command delay swings from short to long from one click to the next
- No checksum is compared, so two machines drift apart unnoticed
- A single extra random call for a sound or an effect changes the simulation on one machine
- One slow machine or one lost packet freezes everyone with no adjustment of the turn

From [1500 Archers on a 28.8: Network Programming in Age of Empires and Beyond](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond).

## Targets and checks

Run two instances with the same seed and inputs, checksum the full game state every tick (or every 10 ticks), and stop on the first mismatching tick with a state dump. Run it for 100,000 ticks, then across debug and release builds, different machines and different CPUs. Replay a recorded input log in a fresh process and compare the final hash with the live run. Fuzz it: random inputs with random frame stalls on one client must still give matching hashes. Search the simulation code for banned APIs: delta time, system time, unseeded random, hash-map iteration, float maths. Runnable recipes: [network](../../game-verify/network.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make the simulation deterministic and network it by inputs: fixed tick (e.g. 30 Hz) separate from rendering, one seeded PRNG owned by the simulation, no wall-clock or frame-time reads, stable iteration order (sorted ids, no hash-map order), and integer or fixed-point maths for anything that affects state. Each tick, gather local input, send it scheduled for tick + D (input delay 2-6 ticks, adapted to measured RTT), and step only when all players' inputs for that tick are present. Every N ticks hash the full game state and exchange hashes; on mismatch, stop and dump both states. Record the input log as the replay format.

- **Unity:** No built-in lockstep. Built-in physics (PhysX) and Animator are not guaranteed to match across machines, so run your own deterministic simulation (fixed-point or tightly controlled floats) in a fixed tick and use Unity GameObjects for presentation only.
- **Unreal:** Unreal's networking is server-authoritative replication, not lockstep. For lockstep, keep gameplay state in your own deterministic module ticked at a fixed rate and do not let Chaos physics or CharacterMovement change that state.
- **Godot:** No built-in lockstep. Step your simulation from _physics_process at a fixed tick with your own seeded RNG and integer or fixed-point maths; use nodes only to display the result.

## Traps

Reading delta time, system time or an unseeded random function inside the simulation. Iterating a hash map or set whose order differs between machines. Letting UI, audio or particles call the gameplay RNG and shift its sequence. Trusting floats to match across compilers, CPU instruction sets or optimization flags. Running physics or animation that feeds back into gameplay outside the locked step. Checking for desyncs too rarely to find where they began.

## In VR

Lockstep's input delay is felt more in VR, but head and hand tracking should never wait for it: render and move the player's own head and hands locally every frame and only send gameplay commands through the lockstep. Tracked poses are noisy floats, so quantize them before they enter the deterministic state. This applies to Quest, PC VR and PSVR2 alike, and cross-play between them is exactly where float determinism breaks.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [1500 Archers on a 28.8: Network Programming in Age of Empires and Beyond](https://www.gamedeveloper.com/programming/1500-archers-on-a-28-8-network-programming-in-age-of-empires-and-beyond) (Paul Bettner and Mark Terrano, 2001). How Ensemble Studios synced large armies over modems by sending only commands, scheduling them two communication turns ahead, chasing desyncs with checksums, and stopping the game when a client went out of sync.
- [DOOM source: d_net.c — lockstep netplay](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/d_net.c) (id Software, 1997). Peers swap only ticcmds kept in a BACKUPTICS ring buffer; no game tic runs until every player's input for it has arrived.
- [DOOM source: g_game.c](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/g_game.c) (id Software, 1997, Demos and the consistency check). Demos record each tic's ticcmd; in netgames each command carries a consistancy value (player x position or the random index) and a mismatch stops the game with 'consistency failure'.
- [Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/) (Fabien Sanglard, 2018). Book-length walkthrough of DOOM's engine and the early-90s PC it had to run on, including the 35 Hz tic loop and input-only netplay.
- [Deterministic Lockstep](https://gafferongames.com/post/deterministic_lockstep/) (Glenn Fiedler, 2014). Networks a physics simulation by sending only inputs, with a playout delay buffer to hide jitter; shows why it only works if the simulation is exactly deterministic.
- [Floating Point Determinism](https://gafferongames.com/post/floating_point_determinism/) (Glenn Fiedler, 2010). Collects what developers report about getting identical float results across machines: same compiler, same instruction set and controlled FPU settings, or switch to fixed point.
- [GGPO: Good Game, Peace Out Rollback Network SDK](https://github.com/pond3r/ggpo) (Tony Cannon and GGPO contributors). Rollback on top of a deterministic simulation: predict remote inputs, run ahead, and re-simulate when the real inputs arrive.
- [Cheat-Proof Playout for Centralized and Distributed Online Games](https://www.comp.nus.edu.sg/~bleong/hydra/related/baughman01cheatproof.pdf) (Nathaniel E. Baughman, Brian Neil Levine, 2001). What a peer can cheat at when everyone waits for everyone's moves, and protocols with provable guarantees against it, with their cost in speed.

Shipped games:

- **DOOM (1993)**: Every gameplay step runs at a fixed 35 tics per second and depends only on player input and a fixed random table. That makes demos tiny (input only) and lets netplay send just inputs in lockstep. The cost: one out-of-sync machine desyncs the whole game. [Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/)
- **Rainbow Six Siege**: Send the small inputs that caused the damage, run a deterministic destruction system on each machine, and let the host put the damage that adds up into one order. [The Art of Destruction in Rainbow Six: Siege](https://www.youtube.com/watch?v=SjkQxowsL0I)
- **For Honor**: Let every peer compute the soldiers' inputs inside the same deterministic, rewindable simulation, so they cost no network traffic, and update them only about 3 times a second. [Deterministic vs. Replicated AI: Building the Battlefield of For Honor](https://www.youtube.com/watch?v=4Z0aUEBp_Os)
