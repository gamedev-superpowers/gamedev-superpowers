# Seeded noise

Also called: Perlin noise, simplex noise, value noise, FastNoiseLite, FBM, fractal noise, octaves, Worley noise, cellular noise, random seed, PRNG, world seed.

The same number always builds the same world. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/seeded-noise/

## Symptoms

- the same seed gives a different world
- worlds look blobby or repetitive
- generation differs between platforms

## Use it when

Use it for terrain, caves, clouds, forests, star fields, and for small variation such as rotated rocks. The same trick gives daily challenges, where everyone plays one map. Design the important places by hand, because noise makes ground and not landmarks.

## Not when

Do not use noise for levels, landmarks, quests or anything that must be exactly authored: noise makes ground, so place important things by hand. Do not use an engine's unseeded noise (Mathf.PerlinNoise, FMath::PerlinNoise) when the world must be reproduced from a seed; offset the input or use a seeded generator. If maps are hand-made and nothing is saved by seed, there is no reason to add it. If generation is slow, that is a job for chunking, time slicing or jobs, not a different noise.

## Targets and checks

Generate the world twice with seed 42, including once in a fresh process, and assert the heightmap hashes match; a different seed must give a different hash. Generate chunk (3,5) first and again after generating others, and assert identical hashes (order independence). Keep a golden hash for seed 42 per generator version in the repo so a change without a version bump fails. Fire an unrelated random call (a particle effect) and assert the map hash does not change. Assert samples at integer coordinates are not all zero, and render a heightmap image to check for coastlines with three to five octaves. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build every value from the seed and the coordinates, not from a shared stream of random numbers. Add three to five octaves of 2D noise, doubling the frequency and halving the strength each time, and divide by the total strength. Save the seed and a version number for the generator. Give terrain, trees and loot their own seeds derived from the main one.

- **Unity:** Mathf.PerlinNoise has NO seed (offset the input instead). Prefer Unity.Mathematics noise.snoise/cnoise and Unity.Mathematics.Random(seed); avoid UnityEngine.Random for world gen.
- **Unreal:** FRandomStream(Seed) for deterministic randoms; FMath::PerlinNoise2D/3D (unseeded, offset input).
- **Godot:** FastNoiseLite with .seed, .fractal_octaves; RandomNumberGenerator with .seed (don't use the global randi()).

## Traps

Calling the engine's global random function somewhere in the generator, so one new particle effect changes the map. Changing the generator after release without a version, which moves the mountains under the player's house. Sampling noise only at whole numbers, where many versions return zero. Generating chunks from a running random stream, so the world depends on the direction you walked.

## In VR

No VR-specific concern, but deterministic generation also makes multiplayer and bug reproduction easier.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Math for Game Programmers: Noise-Based RNG](https://gdcvault.com/play/1024365/Math-for-Game-Programmers-Noise) (Squirrel Eiserloh, 2017). Why stateless hash/noise functions beat stateful RNGs for procedural content (random access, order independence, reproducibility).
- [Improving Noise](https://doi.org/10.1145/566654.566636) (Ken Perlin, 2002). The fixed version of Perlin noise (quintic fade, gradient set) that libraries implement today.
- [An Image Synthesizer](https://doi.org/10.1145/325165.325247) (Ken Perlin, 1985). Original noise and the idea of summing octaves (fractal sums).
- [simplexnoise1234.c](https://raw.githubusercontent.com/stegu/perlin-noise/master/src/simplexnoise1234.c) (Stefan Gustavson). Follow lattice selection and gradient contributions in the reference implementation.
- [Making maps with noise functions](https://www.redblobgames.com/maps/terrain-from-noise/) (Amit Patel, 2015). Octaves, redistribution, elevation + moisture biomes, interactive.
- [DOOM source: m_random.c — rndtable](https://github.com/id-Software/DOOM/blob/master/linuxdoom-1.10/m_random.c) (id Software, 1997). A fixed 256-entry random table indexed by a counter, so every machine and every demo playback gets the same 'random' numbers.
- [GPU Gems: Programming Techniques, Tips, and Tricks for Real-Time Graphics](https://developer.nvidia.com/gpugems/gpugems/contributors) (Randima Fernando (ed.), 2004, Ch. 5 Implementing Improved Perlin Noise). Ken Perlin's own chapter on the improved noise function and how to evaluate it on the GPU.
- [GPU Gems 3](https://developer.nvidia.com/gpugems/gpugems3/contributors) (Hubert Nguyen (ed.), 2007, Ch. 1 Generating Complex Procedural Terrains Using the GPU). Building terrain from layered noise octaves in a density function, with the tricks that keep it from looking like noise.
- [Procedural Generation in Game Design](https://www.routledge.com/Procedural-Generation-in-Game-Design/Short-Adams/p/book/9781498799195) (Tanya X. Short, Tarn Adams (eds.), 2017, Part I, Procedural Generation Foundations & Seeded Worlds). Practitioner advice on pairing deterministic seeded noise with designer-authored constraints.

Shipped games:

- **Horizon Zero Dawn**: Artist-authored placement rules evaluated on the GPU around the player generate dense, deterministic vegetation and props from streamed 2D maps. [GPU-Based Run-Time Procedural Placement in 'Horizon: Zero Dawn'](https://www.gdcvault.com/play/1024120/GPU-Based-Run-Time-Procedural)
- **DOOM (1993)**: Every gameplay step runs at a fixed 35 tics per second and depends only on player input and a fixed random table. That makes demos tiny (input only) and lets netplay send just inputs in lockstep. The cost: one out-of-sync machine desyncs the whole game. [Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/)
- **Minecraft**: Read several slow noise fields per position, turn them into terrain shape through editable spline points, and let 3D noise add overhangs and caves on top. [Reinventing Minecraft world generation](https://www.youtube.com/watch?v=ob3VwY4JyzE)
