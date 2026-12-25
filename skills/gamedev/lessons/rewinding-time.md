# Rewinding time

Also called: rewind, time rewind, rewind mechanic, reverse time, undo time, Braid rewind, state recording, keyframe history, flashback, time manipulation.

Keep the past so the player can walk back into it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rewinding-time/

## Symptoms

- after rewinding I am slightly off and can skip part of a puzzle
- rewinding uses too much memory
- enemies come back in the wrong pose
- a door stays open after rewinding past the switch
- sounds and particles keep playing forward during rewind
- playing again after a rewind gives a different result
- achievements or autosaves trigger twice
- the game hitches when rewind starts
- physics explodes when control comes back

## Use it when

Games where a mistake should cost seconds and not a checkpoint: precision platformers, puzzles built on time, racing and driving sims. For only watching what happened, such as a kill cam or a ghost, record what is seen (see Replay systems). Skip it where the tension comes from living with the result, as in permadeath survival.

## Not when

Do not add rewind where the tension comes from living with a mistake. Do not rewind by replaying inputs in an engine that is not deterministic. Do not interpolate sparse snapshots where exact positions can be exploited. Do not copy whole engine objects each frame.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- what counts as state: what comes back correctly
- recorded rate: smooth reverse against memory
- keyframe interval: size of the differences against number of keyframes
- memory budget: how far back the player can go
- rewind speed and ramp: how long a retry takes
- limited or unlimited use: how much risk players take
- immune objects: new puzzles, and new cases to test
- effects rebuilt from seeds: memory saved
- sound and picture during rewind: whether it reads as time going back
- release behavior: whether the player gets a moment before the world moves

## Shipping bar

What a shipped version does that a first working version leaves out: Every frame is stored exactly, unchanging things are stored once, sounds and particles go backwards with the world, and the oldest history is dropped in whole blocks when the budget is full.

Signs of the first-try version, to look for in a render or a run:
- A retry lands in a slightly different place
- Particles and sounds run forward while the world goes back
- Memory grows without limit in a long session

Measured cost: In Braid about 40 MB held 30 to 60 minutes of play on most levels on Xbox 360, at 60 frames per second.

From [The Implementation of Rewind in Braid](https://www.gdcvault.com/play/1012210/The-Implementation-of-Rewind-in).

## Targets and checks

Store a hash of the state on each tick, rewind and compare it on every tick. Rewind 10 seconds, release, feed the same inputs and check the same result. Rewind past spawns, deaths, doors and pickups. Measure bytes per minute in the busiest level and the time of the worst seek. Check that no event, save or achievement fires twice. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Record state, not inputs, unless the simulation is already proven deterministic. On a fixed tick, write every field that affects play (position, velocity, animation time, timers, AI state, random stream positions) for the things that change. Store a keyframe every 2 seconds as differences from a new object and, in between, only the fields that differ from that keyframe. Each record lists the objects alive on that tick, so spawns and deaths reverse too. Keep static things once. Cap memory with a ring of whole keyframe blocks. While rewinding, stop simulation and gameplay events and apply recorded state; on release, discard the future. Derive particles and sounds from state, with timers on the game clock. Add a debug readout of bytes per second and seconds of history.

- **Unity:** Record your own structs in FixedUpdate. While rewinding, set each Rigidbody to isKinematic and write transforms; on release turn it off and set the recorded linearVelocity and angularVelocity.
- **Unreal:** Record in your own component on a fixed tick. While rewinding, turn Set Simulate Physics off and apply the stored transforms, then turn it on again and restore velocities.
- **Godot:** Record in _physics_process. While rewinding, set RigidBody2D.freeze and write positions, on release restore linear_velocity and angular_velocity, and drive AnimationPlayer with seek(time, true).

## Traps

Trying to run physics and AI in reverse, which collisions do not allow. Storing changed fields but not which objects existed, so the dead stay dead. Forgetting state outside the objects: timers, spawners, random streams, AI memory. Recording transforms but not velocities, so things freeze or jump on release. Playing sounds by direct calls, which nothing can take back. Letting an achievement, a save or a network message fire again when time is crossed twice. Keeping the old future after the player takes over.

## In VR

Rewind the world, never the player's head: keep the camera under head tracking, and if the body has to move back, fade out and in. Seeing yourself move while your body stands still can make you sick.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Implementation of Rewind in Braid](https://www.gdcvault.com/play/1012210/The-Implementation-of-Rewind-in) (Jonathan Blow, 2010, Minutes 2 to 26). Braid's maker walks through the rejected options, then keyframes, differences, memory, particles and sound.
- [Jonathan Blow: The Path to Braid](https://gamedeveloper.com/design/jonathan-blow-the-path-to-i-braid-i-) (Gamasutra). Where rewind as a design came from, what Blow thought earlier games left unused, and rewind with exceptions.
- [How Jonathan Blow Designs a Puzzle](https://www.youtube.com/watch?v=2zK8ItePe3Y) (Game Maker's Toolkit). How objects that ignore rewind turned one mechanic into a family of puzzles.
- [Prince of Persia: Creating the Sands of Time Trilogy](https://news.ubisoft.com/en-us/article/3oAqiLg5k7GazIw5OWYTO2/prince-of-persia-creating-the-sands-of-time-trilogy) (Ubisoft). Its makers on how the rewind came first and shaped the characters and the acrobatics.
- [Racing Evolution: Forza 3 And The Changing Driving Sim](https://www.gamedeveloper.com/business/racing-evolution-i-forza-3-i-and-the-changing-driving-sim) (Dan Greenawalt, interviewed by Gamasutra, The questions about the rewind feature). A racing director on the fear that rewind ruins a sim, and what the team saw players do.
