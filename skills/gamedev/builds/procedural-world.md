# A procedural world

*noise terrain, endless chunks, dungeons and tile-constraint levels from a seed* · intermediate · a week

Procedural generation fails in specific ways: the same seed gives different results, chunk borders do not meet and generated levels turn out disconnected. Building each generator, with a test that checks the failure, teaches the discipline that makes it shippable.

**You end up with:** A seeded world with a noise terrain, chunks that stream around the player with no visible seams, a dungeon generator whose levels are always connected and a tile-constraint map generator that never breaks its own rules.

**Build first:** [game-loop-arcade](game-loop-arcade.md)

## 1. Seeded noise you can trust

Write a hash-based value or gradient noise from an integer seed, then fractal noise from octaves. Do not use the platform's random number generator inside the noise.

**Check:** Hash the output array of a 256x256 height map. The hash is identical on two runs and in two browsers or platforms. A different seed gives a different hash. The histogram of heights is not flat (a sanity check on octave count).

**Lessons:** [Seeded noise](../lessons/seeded-noise.md)

- [Making maps with noise functions](https://www.redblobgames.com/maps/terrain-from-noise/) (Amit Patel (Red Blob Games), 2022). Noise, octaves, redistribution and island shaping in interactive form.
- [fBM](https://iquilezles.org/articles/fbm/) (Inigo Quilez). The fractal sum and the parameters that matter.

## 2. Turn noise into a map

Map height and a second noise for moisture to biomes, set a water level and draw the map. Add an island mask if you want a bounded map.

**Check:** Choose 30% water: the generated map has 30% water cells within 2 percentage points on 20 different seeds. Draw a map with the same seed twice and compare pixels: 0 differences.

**Lessons:** [Height maps](../lessons/height-maps.md), [Seeded noise](../lessons/seeded-noise.md)

- [Making maps with noise functions](https://www.redblobgames.com/maps/terrain-from-noise/) (Amit Patel (Red Blob Games), 2022). Biomes from elevation and moisture, with a live playground.
- [Procedural Landmass Generation (E01: Introduction)](https://www.youtube.com/watch?v=wbpMiKiSKm8) (Sebastian Lague, 2016). A video build of noise-based terrain meshes in a game engine.

## 3. Stream chunks around the player

Make a chunk a pure function of the seed and its coordinates. Load a radius of chunks around the player, generate over several frames and unload far chunks.

**Check:** Walk 10 km in a straight line: the number of loaded chunks never exceeds (2r+1) squared and memory is flat. Heights on both sides of every chunk border are equal (difference 0). Generating chunks in a different order gives identical bytes.

**Lessons:** [Chunk streaming](../lessons/chunk-streaming.md), [Soft references and async loading](../lessons/async-asset-loading.md), [Time slicing](../lessons/time-slicing.md)

- [Minecraft terrain generation in a nutshell](https://www.youtube.com/watch?v=CSa5O6knuwI) (Henrik Kniberg, 2022). How a voxel game builds terrain from several layered noise maps.
- [Meshing in a Minecraft Game](https://0fps.net/2012/06/30/meshing-in-a-minecraft-game/) (Mikola Lysenko (0 FPS), 2012). Meshing voxel chunks and how many faces each method makes.

## 4. Mesh the chunks cheaply

Turn each chunk into a mesh and merge neighboring faces or add distance rings of lower detail. Cull chunks outside the camera view.

**Check:** On a flat test chunk the merged mesh has at least 5 times fewer triangles than one cube per voxel and the rendered image is identical. Chunk edges show no cracks between detail levels.

**Lessons:** [Level of detail](../lessons/level-of-detail.md), [Frustum culling](../lessons/frustum-culling.md)

- [Meshing in a Minecraft Game](https://0fps.net/2012/06/30/meshing-in-a-minecraft-game/) (Mikola Lysenko (0 FPS), 2012). Compares per-voxel, culled and greedy meshing with face counts.

## 5. Generate a dungeon that is always connected

Place random non-overlapping rooms, fill the space between them with maze corridors and connect regions with doors. Remove dead ends if you want loops.

**Check:** On 1,000 seeds a flood fill from the start reaches 100% of the floor cells every time, and each dungeon generates in under 10 ms.

**Lessons:** [Dungeon and level generation](../lessons/dungeon-generation.md), [A* pathfinding](../lessons/pathfinding.md)

- [Rooms and Mazes: A Procedural Dungeon Generator](https://journal.stuffwithstuff.com/2014/12/21/rooms-and-mazes/) (Bob Nystrom, 2014). A full, readable algorithm with the connectivity step explained.

## 6. Generate tiles with wave function collapse

Define tiles and their allowed neighbors by edge labels. Collapse the cell with the lowest entropy, propagate the constraints and restart on contradiction.

**Check:** A validator checks all four sides of every cell: 0 mismatching edges in 1,000 generated 32x32 maps. Report the contradiction rate; it is below 20% for your tile set, or you change the tile set.

**Lessons:** [Wave function collapse](../lessons/wave-function-collapse.md), [Seeded noise](../lessons/seeded-noise.md)

- [WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) (Maxim Gumin, 2016). The original implementation and the simple-tiled and overlapping models.
- [Wave Function Collapse Explained](https://www.boristhebrave.com/2020/04/13/wave-function-collapse-explained/) (Boris the Brave, 2020). Explains the algorithm, the common bugs and how constraints propagate.
- [The Wavefunction Collapse Algorithm explained very clearly](https://robertheaton.com/2018/12/17/wavefunction-collapse-algorithm/) (Robert Heaton, 2018). A short walk through collapse and propagation with a small example.

## 7. Grow plants and place props

Place trees and rocks with a blue-noise or minimum-distance rule. Grow tree shapes from a small L-system and vary them by seed.

**Check:** No two props are closer than the minimum distance you set across 10,000 placements. A tree generated from the same seed and the same rules is identical (vertex hash).

**Lessons:** [L-systems](../lessons/l-systems.md), [Seeded noise](../lessons/seeded-noise.md), [Object pooling](../lessons/object-pooling.md)

- [Making maps with noise functions](https://www.redblobgames.com/maps/terrain-from-noise/) (Amit Patel (Red Blob Games), 2022). Has a section on placing trees so they are spaced naturally.
- [Mapgen4 Procedural Map Generator](https://www.redblobgames.com/maps/mapgen4/) (Amit Patel (Red Blob Games)). A full interactive map generator to compare your result with.

## Go further

- Add rivers by flowing water downhill from the noise map.
- Save only the player's edits and regenerate the rest from the seed.
- Run generation on a worker thread and measure the main-thread frame time.
- Use your generator as the level source for the platformer or the raycaster.

Background for people: https://gamedevsuperpowers.com/build/procedural-world/
