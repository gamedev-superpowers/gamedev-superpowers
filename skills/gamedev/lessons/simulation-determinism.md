# Deterministic simulation

Also called: state hash, replay divergence, stable ordering.

Give the same runner the coin, whichever job finishes first. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/simulation-determinism/

## Symptoms

- my replay goes out of sync after a while
- the same seed gives different results
- players drift apart in lockstep multiplayer
- A replay diverges only when jobs complete in reverse order
- A replay awards a pickup to the wrong player on another CPU

## Use it when

Use a repeatability test for input replays, synchronized simulations and bugs that depend on job completion order.

## Not when

Do not promise equality across platforms after testing one build. If only the picture has to match, as in a kill camera, record the poses instead: a replay made from inputs breaks with every change to the game code.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Random numbers: who draws from the stream, and how often
- Order: of jobs, callbacks, containers and object creation
- Time: a frame's own dt or a wall clock inside the simulation
- Inputs: recorded at the tick that used them, not when they arrived
- Floating point: compiler, CPU and math functions, once more than one build has to agree

## Targets and checks

Compare the original run with playbacks at different display rates, worker counts and entity storage orders. Assert identical winners and per-tick state in stable ID order. Log the first differing field, including random stream positions. Runnable recipes: [feel](../../game-verify/feel.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

State the supported builds and platforms. Step with a fixed dt, never the frame's own time. Record the initial state and the inputs by tick number. Draw all random numbers that affect play from one seeded stream that effects and sounds never touch. Resolve simultaneous claims in a defined order using persistent IDs, and never let a pointer, a hash map or the order in which jobs finish decide. Compare post-tick gameplay state in canonical order against the original run. On mismatch, report the sampled tick and compare per-tick field traces to locate the first differing value.

- **Unity:** Run gameplay in FixedUpdate and sort claims by an ID you assign, not by GetInstanceID or by the order of callbacks. Give gameplay its own Unity.Mathematics.Random, because every script shares UnityEngine.Random. Enable Enhanced Determinism (Physics settings) keeps results the same when unrelated bodies are added, as long as bodies are created in the same order.
- **Unreal:** Collect claims during the tick and let one manager resolve them in TG_PostPhysics, sorted by an ID you assign. Use an FRandomStream with a saved seed. Do not loop over a TMap or TSet keyed by pointers to decide anything. Physics needs Tick Physics Async for a fixed step.
- **Godot:** Collect claims in _physics_process and resolve them at the end of the tick, sorted by an ID you assign. Use a RandomNumberGenerator with its own seed and save its state; randi() is shared by the whole project.

## Traps

Sorting scores after awarding the wrong player only makes the report easier to read. Resolve the tie before changing state. Avoid using memory addresses or worker completion order as identifiers. A matching hash can hide a collision or a missing field.

## In VR

Record sampled controller input per tick for repeatable tests.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Determinism](https://box2d.org/posts/2024/08/determinism/) (Erin Catto). See why parallel creation order and floating-point contraction affect repeatability.
- [Floating Point Determinism](https://gafferongames.com/post/floating_point_determinism/) (Glenn Fiedler, 2010). What decides whether a fixed step and a clean integrator give the same result on two machines: compilers, instruction sets and operation order. Read it before promising determinism.
- [DOOM source: g_game.c](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/g_game.c) (id Software, 1997, Demo record and playback). Demos store only each tic's player input (ticcmd); playback feeds those inputs back into the same deterministic game loop.
- [Determinism in League of Legends: Fixing Divergences](https://www.riotgames.com/en/news/determinism-league-legends-fixing-divergences) (Rick Hoskinson, 2018). Compare original and replay logs by frame and by field. See how Riot limits the cost of detailed logging.
- [Determinism in League of Legends: Implementation](https://www.riotgames.com/en/news/determinism-league-legends-implementation) (Riot Games, 2017). How a finished game was made repeatable: a list of every input, one controlled random stream and one clock.
- [Cross-Platform Determinism in Warhammer Age of Sigmar: Realms of Ruin](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Pollard_Bradley_CrossPlatformDeterminism+2024-03-26+09.34.19.pdf) (Bradley Pollard (Frontier Developments), 2024, Slides 12 to 39). How a strategy game stayed in step across PC, two consoles and a Linux server: floats banned at compile time, traps in argument order, padding bytes and type sizes, and a tool that diffs state dumps to find a desync.
- [The pitfalls of verifying floating-point computations](https://arxiv.org/abs/cs/0701192) (David Monniaux, 2008). Concrete examples of the same source code giving different floating-point results because of what the compiler and the processor do. Read it before trusting floats to match across builds.

Shipped games:

- **Factorio**: A value that is cached but not saved can break determinism. Each unit group stored its top speed and recalculated it on load, so a game loaded while a unit was walking on slow ground no longer matched the others. [Friday Facts #340: Deep Desyncs](https://factorio.com/blog/post/fff-340)
- **League of Legends**: Riot built Chronobreak so tournament officials could replay server inputs up to a chosen moment and reconnect players there. To test playback, engineers compared named game fields frame by frame against the live match. [Determinism in League of Legends: Fixing Divergences](https://www.riotgames.com/en/news/determinism-league-legends-fixing-divergences)
- **Teardown**: Make every object its own small voxel volume, draw it by marching rays inside its box, and keep a one-bit copy of the world for shadows. [GDC Plays Teardown with Dennis Gustafsson](https://www.youtube.com/watch?v=Z8QbY-xmbUQ)
- **Assassin's Creed Unity**: Draw the far crowd as very cheap animated meshes with no game entity, swap in characters from a pre-spawned pool as the player comes close, and run full AI only within 12 m, on 40 at most. [Massive Crowd on Assassin's Creed Unity: AI Recycling](https://www.youtube.com/watch?v=Rz2cNWVLncI)
