# Memory grows or garbage builds up

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Compare two memory snapshots a few minutes apart. Objects that should be gone point to references and events. Many short-lived objects point to allocation in the frame loop.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Sprites and pixel art

- level art does not fit the tile or memory budget; texture memory is dominated by repeated or flat areas: [Tiles, deduplication and tile budgets](../lessons/tile-reuse.md)

## 3D modeling

- texture memory over budget: [Texel density](../lessons/texel-density.md)
- texture memory over budget: [Trim sheets](../lessons/trim-sheets.md)

## Effects

- effects allocate every frame: [Particle system](../lessons/particle-system.md)
- VFX textures use too much memory: [Flipbooks and motion vectors](../lessons/flipbooks-and-motion-vectors.md)

## Gameplay systems

- rewinding uses too much memory: [Rewinding time](../lessons/rewinding-time.md)

## Architecture

- memory keeps growing across level loads: [Event bus and observer](../lessons/event-bus.md)
- GC spikes when many things spawn: [Object pooling](../lessons/object-pooling.md)
- allocation fails even though memory is free; garbage collector spikes every few seconds; memory fragmentation after long play sessions: [Memory arenas and pools](../lessons/memory-arenas-and-pools.md)

## Procedural generation

- voxel terrain uses too much memory: [Voxel meshing](../lessons/voxel-meshing.md)

## Tools and pipeline

- rewind mechanic uses too much memory: [Replay systems](../lessons/replay-systems.md)

## Character animation

- facial animation uses too much memory: [Blend shapes and facial animation](../lessons/facial-animation.md)
- animation files are too big or eat too much memory: [Animation compression](../lessons/animation-compression.md)
- motion matching database takes too much memory: [Learned motion matching](../lessons/learned-motion-matching.md)

## Textures

- terrain uses too much memory or too many triangles in the distance: [Height maps](../lessons/height-maps.md)
- textures use too much memory: [Texture block compression](../lessons/texture-compression.md)
- one huge unique texture does not fit in memory: [Virtual texturing](../lessons/virtual-texturing.md)
- material textures dominate download size or video memory: [Neural texture compression](../lessons/neural-texture-compression.md)

## Outdoor worlds

- voxel cloud memory explodes with resolution: [Voxel clouds: Nubis³](../lessons/nubis-cubed.md)

## A faster frame

- memory grows over a session and there is no per-system breakdown: [Profiling and instrumentation](../lessons/profiling-instrumentation.md)
- the profiler shows GC or CollectGarbage spikes; heavy per-frame allocations from string building, LINQ or temporary arrays; spawning and destroying many short-lived objects such as projectiles or effects: [Garbage collection hitches](../lessons/garbage-collection-hitches.md)
- profiler shows high DRAM traffic or memory-bound passes: [Memory bandwidth budgets](../lessons/memory-bandwidth.md)

## Big scenes

- memory use is far higher than what is on screen: [Soft references and async loading](../lessons/async-asset-loading.md)
- memory grows the further the player travels: [Chunk streaming](../lessons/chunk-streaming.md)

## GPU programming

- profiler reports low occupancy or memory stalls: [How a GPU runs your code](../lessons/gpu-architecture.md)
- compute shader gives right results with some item counts and garbage with others: [Compute shaders](../lessons/compute-shaders.md)
- GPU scan is limited by memory bandwidth and reads the data twice: [Single-pass scan with decoupled look-back](../lessons/decoupled-lookback-scan.md)

## The first games and machines

- Game runs out of memory when loading the next level; A texture pack fits on disk but exceeds the device memory budget; How many textures fit in memory?: [What fits in a console?](../lessons/hardware-generations.md)
- the download or memory use is too big: [When limits shape the design](../lessons/hardware-limits-as-creative-catalysts.md)
