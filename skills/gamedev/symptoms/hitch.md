# Freezes and hitches

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Is it only the first time, on a regular beat, or at a place or event? First time points to shaders and loading, a regular beat to garbage collection, and a place or event to streaming, saving or spawning.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## What a game is made of

- the game freezes while it waits for input: [Turns, real time and hybrids](../lessons/time-space-and-game-logic.md)

## Progression and balance

- progress stalls with no way to earn: [Resource flow diagrams (Machinations)](../lessons/resource-flow-diagrams.md)

## Genres

- the game freezes when two cards trigger each other: [Deckbuilders](../lessons/deckbuilders.md)

## Aiming and shooting

- frame spikes when firing automatic weapons: [Projectiles and ballistics](../lessons/projectiles-and-ballistics.md)

## Effects

- spawning many particles spikes the CPU: [Particle system](../lessons/particle-system.md)
- the transition freezes when the game is paused: [Screen transitions](../lessons/screen-transitions.md)

## Sound and music

- audio CPU spikes when many emitters are in range: [Voice limiting and priority](../lessons/voice-limiting.md)

## Game loop and time

- spikes when many AI agents think on the same frame; pathfinding requests cause hitches: [Time slicing](../lessons/time-slicing.md)

## Gameplay systems

- saving causes a visible hitch: [Save games](../lessons/save-games.md)
- the game hitches when rewind starts: [Rewinding time](../lessons/rewinding-time.md)
- the game hitches when a large group gets a move order: [Unit selection and orders](../lessons/unit-selection-and-orders.md)

## Architecture

- GC spikes when many things spawn; frame hitches during combat: [Object pooling](../lessons/object-pooling.md)
- hitches when many entities change type at once (adding/removing components): [Entity Component System (ECS)](../lessons/entity-component-system.md)
- one script with an endless loop freezes the game: [A tiny scripting VM](../lessons/script-vm.md)

## Procedural generation

- the game freezes when i break or place a block: [Voxel meshing](../lessons/voxel-meshing.md)

## Tools and pipeline

- the game freezes or falls behind after switching tabs: [Web builds](../lessons/web-builds.md)

## Physics

- A pendulum freezes at the top of its arc: [Sleeping and simulation islands](../lessons/simulation-islands.md)
- frame spikes when a level streams in; raycasts stall waiting for the physics thread: [Multicore physics](../lessons/multicore-physics.md)

## AI and navigation

- ai causes frame spikes when many enemies think: [Sense, think, act](../lessons/sense-think-act.md)
- hundreds of units each running A* stall the frame: [Flow fields](../lessons/flow-fields.md)

## Character animation

- looped animation hitches every time it restarts: [From keyframes to poses](../lessons/keyframe-animation.md)

## Bounced light and ray tracing

- GPU frame time spikes when many skinned characters appear: [Real-time ray tracing](../lessons/ray-tracing.md)

## A faster frame

- a regular hitch every 30-60 seconds with no visible cause; a short freeze every few seconds, more often when a fight fills the screen with shots and effects; hitches get worse the longer a session lasts or the more enemies die; the profiler shows GC or CollectGarbage spikes: [Garbage collection hitches](../lessons/garbage-collection-hitches.md)
- a hitch the first time an explosion, spell or new material appears, then smooth afterwards; first run after install or driver update stutters much more than later runs; hitches line up with new enemy types or areas, not with load on the CPU or GPU; stutter reports on PC that QA on a warm machine never sees; long 'compiling shaders' wait at startup or on the first level load: [Shader compilation hitches](../lessons/shader-compilation-hitches.md)

## Big scenes

- facing portals freeze the game or show garbage at the deepest level: [Portal rendering](../lessons/portal-rendering.md)
- opening one menu or spawning one item freezes the game for a moment: [Soft references and async loading](../lessons/async-asset-loading.md)
- hitches when crossing area borders: [Chunk streaming](../lessons/chunk-streaming.md)
- occlusion queries stall the CPU: [Hi-Z occlusion culling](../lessons/hi-z-occlusion-culling.md)

## GPU programming

- profiler reports low occupancy or memory stalls: [How a GPU runs your code](../lessons/gpu-architecture.md)
- game hitches on the frame a compute result is read back: [Compute shaders](../lessons/compute-shaders.md)
- GPU particle count flickers or stalls the frame: [GPU particles](../lessons/gpu-particles.md)
- sorting on the CPU stalls the frame: [GPU radix sort](../lessons/gpu-radix-sort.md)

## Multiplayer

- the game stalls when the opponent's connection dips: [Using a rollback library: GGPO](../lessons/using-ggpo.md)
- network spikes when players click repeatedly: [A simulation built for the network](../lessons/lockstep-architecture.md)
- freeze at zone border; seamless travel stalls: [Server transfer](../lessons/server-transfer.md)

## Testing

- telemetry causes frame hitches: [Telemetry and heatmaps](../lessons/telemetry-heatmaps.md)

## Engines that changed games

- A muzzle flash stalls the frame: [Quake II: from surface cache to GPU lightmaps](../lessons/quake2-hardware-lightmaps.md)
