# Gradient noise and fBm

Also called: Perlin noise, simplex noise, fBm, fractal Brownian motion, octaves, lacunarity, gain, persistence, value noise, FastNoiseLite, ridged multifractal.

Smooth random hills, then many octaves of them stacked into terrain. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/gradient-noise-fbm/

## Symptoms

- terrain looks like static
- noise terrain looks blobby and all the same size
- my noise has visible grid lines or creases
- adding octaves makes the terrain too contrasty
- noise never reaches the values i expect

## Use it when

Use fBm of gradient noise for height maps, clouds, fog density, wood and marble, camera shake, wind and any parameter that should wander smoothly. Use simplex or OpenSimplex noise in 3D and 4D, where its cost grows more slowly with dimensions and it has fewer grid artifacts. Use value noise only for cheap effects where the grid does not show. For terrain with sharp ridges, fold the noise (1 − |n|) into ridged multifractal; for valleys and rivers, follow with erosion.

## Not when

Do not use noise when a designer needs a specific shape, such as a hill exactly where the castle sits; paint it or blend noise with a hand-made mask. Do not stack 10+ octaves in a per-pixel shader when a baked texture would do.

## Targets and checks

Histogram 1 million samples of your noise and print min, max and standard deviation; remap thresholds to the measured range (2D, 6 octaves, gain 0.5: expect a spread of about 0.13 to 0.16 and extremes near 0.5 to 0.6, not 1). Render a height map with lighting and check for creases along grid lines (target: none with the quintic fade). Time the generator for your map size and octave count and keep it under budget, or bake. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement 2D gradient noise per Perlin 2002: permutation table of 256 shuffled by the seed (duplicated to 512), 8 gradient directions, fade 6t^5-15t^4+10t^3, bilinear blend of the four corner dot products. fBm: sum octaves k = 0..N-1 with frequency lacunarity^k and amplitude gain^k, offset each octave by a constant so octaves do not align at the origin, and divide by the sum of amplitudes so output stays in [-1, 1]. Clamp octave count so the last octave's wavelength is >= 2 pixels. Expose seed, octaves, lacunarity, gain and base frequency. Debug view: the map, one row split into its octaves, and the noise calls per pixel.

- **Unity:** Mathf.PerlinNoise is 2D Perlin noise in about 0 to 1 with no seed (offset the inputs to vary it); it can step slightly outside that range, and it repeats one value at all whole-number inputs. Unity.Mathematics has noise.cnoise (classic Perlin) and noise.snoise (simplex), both Burst-friendly, based on the GLSL work by Gustavson. Sum octaves yourself.
- **Unreal:** FMath::PerlinNoise2D/3D in C++; the material Noise node offers Perlin, simplex and gradient variants with octave controls; the PCG Framework and Landscape tools have noise nodes. For deterministic terrain, compute in C++ with your own seed offset.
- **Godot:** FastNoiseLite (resource) has Perlin, simplex, cellular and value noise with fractal types fBm, ridged and ping-pong, plus seed, octaves, lacunarity and gain. NoiseTexture2D bakes it into a texture.

## Traps

Expecting noise to fill [−1, 1]: 2D Perlin noise rarely passes ±0.7, so thresholds tuned on 'half the range' miss; measure the real range and remap. Sampling at integer coordinates, where gradient noise is always 0. Forgetting to divide fBm by the sum of amplitudes, so adding octaves raises the contrast. Using a lacunarity of exactly 2 with no offset, so octave grids line up and show axis-aligned seams. Adding octaves smaller than a pixel, which cost time and add only aliasing. Using the old 3t² − 2t³ fade, which leaves creases in normals computed from the height.

## In VR

Noise terrain seen in VR at human scale needs octaves down to roughly 10–50 cm or the ground looks like smooth plastic; add detail with a normal map rather than more geometry octaves.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Making maps with noise functions](https://www.redblobgames.com/maps/terrain-from-noise/) (Amit Patel, 2015). Interactive: octaves, redistribution with a power curve, and biomes from two noise maps.
- [An Image Synthesizer](https://doi.org/10.1145/325165.325247) (Ken Perlin, 1985). The original noise function and the idea of building textures by composing it. Also introduces turbulence (summing |noise| over octaves).
- [Improving Noise](https://doi.org/10.1145/566654.566636) (Ken Perlin, 2002). Two fixes to the 1985 function: the quintic fade curve and a fixed gradient set. Two pages, worth reading whole.
- [Improved Noise reference implementation](https://mrl.cs.nyu.edu/~perlin/noise/) (Ken Perlin, 2002). The Java reference code for the 2002 paper, about 40 lines. The permutation table and gradient hash are copied in most engines.
- [Simplex noise demystified](https://cgvr.cs.uni-bremen.de/teaching/cg_literatur/simplexnoise.pdf) (Stefan Gustavson, 2005). Explains classic and simplex noise step by step with code, and why simplex grows cheaper in higher dimensions.
- [Efficient computational noise in GLSL](https://arxiv.org/abs/1204.1461) (Ian McEwan, David Sheets, Stefan Gustavson, Mark Richardson, 2012). Noise computed in a shader without lookup textures, with timings. Use it when noise must run on the GPU.
- [fBm](https://iquilezles.org/articles/fbm/) (Inigo Quilez). What gain and lacunarity do to the spectrum of fBm, with pictures for each setting.

Shipped games:

- **No Man's Sky**: Hello Games layers several kinds of noise with domain warping and uses the analytical derivative to vary detail with slope, which imitates erosion. Keeping the first octave weak avoids the same mountains repeating. [Building Worlds in No Man's Sky Using Math(s)](https://www.youtube.com/watch?v=C9RyEiEzMiU)
- **Dwarf Fortress**: Model the basic causes, such as rainfall, drainage and liquid on feet, and let the things players name arise from them. [Simulation Principles from Dwarf Fortress](http://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter41_Simulation_Principles_from_Dwarf_Fortress.pdf)
- **Minecraft**: Read several slow noise fields per position, turn them into terrain shape through editable spline points, and let 3D noise add overhangs and caves on top. [Reinventing Minecraft world generation](https://www.youtube.com/watch?v=ob3VwY4JyzE)
