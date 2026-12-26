# Low frame rate

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Measure before you change anything. Lower the resolution: if the frame rate rises, the GPU is the limit, otherwise the CPU is. Then find what the cost grows with. Once the limit is known, try the cheapest cut first and stop when the budget is met: do not do the work, do not do it twice, do less of it (algorithm, LOD, instancing), do it later, spread it across frames, run it on another thread, and micro-optimise last.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Progression and balance

- late-game resources grow without bound: [Resource flow diagrams (Machinations)](../lessons/resource-flow-diagrams.md)

## Genres

- frame rate drops when the screen fills with bullets: [Bullet hell](../lessons/bullet-hell.md)
- frame rate drops with lots of enemies: [Survivors-likes](../lessons/survivors-likes.md)
- waiting for cascades is slow: [Match-three](../lessons/match-three.md)

## Aiming and shooting

- diagonal aim moves faster or slower than straight: [Stick dead zones](../lessons/stick-dead-zones.md)

## HUDs and menus

- rendering the minimap costs too much frame time: [Maps and minimaps](../lessons/maps-and-minimaps.md)

## Sprites and pixel art

- distant trees or buildings cost too many triangles; fixed-camera game looks flat or too expensive to render: [Pre-rendered views and impostors](../lessons/prerendered-views.md)

## Effects

- spawning many particles spikes the CPU: [Particle system](../lessons/particle-system.md)
- frame rate drops in explosions: [Explosions, fire and smoke](../lessons/explosions-fire-and-smoke.md)
- frame rate drops when many enemies dissolve: [Dissolve and burn](../lessons/dissolve-and-burn.md)
- frame rate drops when many shields are up: [Energy shields](../lessons/energy-shields.md)
- frame rate drops on mobile when I add refraction: [Distortion and heat haze](../lessons/distortion-and-heat-haze.md)

## Sound and music

- dozens of raycasts per sound every frame show up in the profiler: [Sound occlusion and obstruction](../lessons/sound-occlusion.md)
- audio CPU spikes when many emitters are in range: [Voice limiting and priority](../lessons/voice-limiting.md)

## Game loop and time

- frame rate drops but you don't know why; CPU and GPU both look busy: [Frame budget](../lessons/frame-budget.md)
- cost scales with agent count: [Time slicing](../lessons/time-slicing.md)
- Aim lags behind the mouse when the GPU queue fills: [From click to photon](../lessons/input-latency.md)
- A replay awards a pickup to the wrong player on another CPU: [Deterministic simulation](../lessons/simulation-determinism.md)

## Math you can see

- camera gets sluggish when the frame rate drops: [Smooth damping](../lessons/smooth-damping.md)

## Gameplay systems

- jump fires twice when two bound buttons overlap: [Input actions and bindings](../lessons/input-actions.md)
- the frame rate drops when a big army moves: [Fog of war](../lessons/fog-of-war-and-line-of-sight.md)
- the frame rate drops as the factory grows: [Conveyor belts](../lessons/conveyor-belts.md)

## Architecture

- the profiler shows many small Update calls taking a large share of the frame: [Update order and tick groups](../lessons/update-order-and-tick-groups.md)
- Instantiate/Destroy shows in the profiler: [Object pooling](../lessons/object-pooling.md)
- frame time grows linearly with entity count even when nothing happens; the profiler shows cache misses and pointer chasing in Update loops; the update loop is slow although the math in it is trivial: [Data-oriented design and ECS](../lessons/data-oriented-design.md)
- frame time grows linearly with unit count and the profiler shows cache misses in Update calls: [Entity Component System (ECS)](../lessons/entity-component-system.md)

## Procedural generation

- i reroll levels until one is valid and it is slow: [Room templates (Spelunky-style)](../lessons/room-templates.md)

## Tools and pipeline

- the repository is huge and slow to clone: [Version control for games](../lessons/version-control-for-games.md)

## Collisions

- walking uphill is faster or slower than I want: [Slopes and stairs](../lessons/slopes-and-stairs.md)
- collision or proximity checks scale as N²; 'find enemies near me' is slow; frame time grows with object count: [Spatial partitioning](../lessons/spatial-partitioning.md)

## Physics

- the frame rate drops as the world fills up: [Falling sand](../lessons/falling-sand.md)
- large piles are too slow on the CPU: [SIMD contact solving](../lessons/simd-contact-solving.md)
- deformables too slow on the GPU because of constraint colors: [Vertex Block Descent](../lessons/vertex-block-descent.md)
- the frame rate drops when a building collapses: [Destruction and fracture](../lessons/destruction-and-fracture.md)

## AI and navigation

- paths are slow to compute: [A* pathfinding](../lessons/pathfinding.md)
- AI tick is expensive with many NPCs: [Behavior trees and utility AI](../lessons/behavior-trees.md)
- pathfinding cost grows with unit count instead of with goal count: [Flow fields](../lessons/flow-fields.md)
- pathfinding is slow on a big map: [Navigation mesh generation](../lessons/navmesh-generation.md)
- crowd avoidance is slow with many agents: [Reciprocal collision avoidance (RVO/ORCA)](../lessons/rvo-crowd-avoidance.md)

## Character animation

- skinned characters are expensive on the cpu or gpu: [Skeletal animation and skinning](../lessons/skeletal-skinning.md)
- transitions are expensive because two animations play at once: [Inertialization](../lessons/inertialization.md)

## How 3D is drawn

- GPU time dominated by pixel cost: [Fragment shader](../lessons/fragment-shader.md)
- many tiny triangles make material shading expensive: [The visibility buffer](../lessons/visibility-buffer.md)

## Textures

- hundreds of draw calls for sprites or UI: [Texture atlas](../lessons/texture-atlas.md)
- terrain uses too much memory or too many triangles in the distance: [Height maps](../lessons/height-maps.md)
- material pass became much slower after switching texture format: [Neural texture compression](../lessons/neural-texture-compression.md)

## Materials and surfaces

- frame time rises when many decals overlap or one decal covers the screen: [Decals](../lessons/decals.md)

## Lights and shadows

- frame time jumps when a few more point lights are added; high GPU bandwidth even with simple materials: [Forward, deferred and clustered shading](../lessons/lighting-models.md)

## Bounced light and ray tracing

- GPU frame time spikes when many skinned characters appear; frame time scales with how many rough reflective surfaces are on screen; foliage makes ray tracing much slower: [Real-time ray tracing](../lessons/ray-tracing.md)
- global illumination cost grows with the number of lights: [Radiance cascades](../lessons/radiance-cascades.md)

## Shaders and post-processing

- raymarched scene is slow or noisy at the edges: [Raymarching signed distance fields](../lessons/raymarching-sdf.md)

## Outdoor worlds

- rain particles are too expensive: [Rain, snow and wet weather](../lessons/weather-effects.md)
- forests cost too many triangles: [Vegetation impostors](../lessons/vegetation-impostors.md)

## A faster frame

- the game is slow but the GPU usage is low; frame rate drops in crowded scenes only: [CPU-bound or GPU-bound: where did my frame go](../lessons/cpu-vs-gpu-bound.md)
- render thread / CPU-bound with a cheap GPU frame; thousands of draw calls for repeated props; SetPass calls high in Unity stats: [Draw calls](../lessons/draw-calls.md)
- GPU-bound when smoke or particles fill the screen; frame drops when close to transparent effects; fill rate bound on high resolutions: [Overdraw](../lessons/overdraw.md)
- frame drops but nobody can say which system causes them; the profiler shows one large Tick or Update block with nothing named inside: [Profiling and instrumentation](../lessons/profiling-instrumentation.md)
- the frame is slow but i do not know which pass costs the most; gpu bound at native resolution but the cpu profiler shows nothing; i optimized a shader and the frame time did not change; stat unit shows the gpu near the frame time and i need to know why: [GPU frame captures](../lessons/gpu-frame-captures.md)
- one CPU core is busy while the rest are idle: [Multithreading and job systems](../lessons/multithreading.md)
- a simple post effect got much slower at 4K; the game is slow on handhelds or phones but fine on desktop; GPU time does not drop when shaders get cheaper; G-buffer pass is expensive; profiler shows high DRAM traffic or memory-bound passes: [Memory bandwidth budgets](../lessons/memory-bandwidth.md)
- Game is slow on a phone or Quest although the scene is simple; MSAA is very expensive on mobile: [Tile-based GPUs: what to load and store](../lessons/tile-based-gpus.md)
- GPU-bound at native resolution; frame rate drops in heavy scenes only: [Render scale and dynamic resolution](../lessons/render-scale.md)
- pixel shading cost dominates the GPU frame; 4K output is too expensive: [Variable rate shading](../lessons/variable-rate-shading.md)

## Big scenes

- culling cost itself is high: [Frustum culling](../lessons/frustum-culling.md)
- too many triangles in the distance: [Level of detail](../lessons/level-of-detail.md)
- draw calls stay high in interiors and cities even though little is visible; frame time does not drop when looking at a wall: [Occlusion culling](../lessons/occlusion-culling.md)
- the frame cost barely drops when walking into a small closed room: [Potentially visible sets (PVS)](../lessons/potentially-visible-sets.md)
- frame time doubles whenever a portal is on screen: [Portal rendering](../lessons/portal-rendering.md)
- startup gets slower as the world grows: [Chunk streaming](../lessons/chunk-streaming.md)
- objects behind walls still cost draw calls; occlusion queries stall the CPU; frame time does not drop indoors: [Hi-Z occlusion culling](../lessons/hi-z-occlusion-culling.md)
- GPU-driven culling is per object and too coarse; need to generate geometry on the GPU: [Meshlets and mesh shaders](../lessons/mesh-shaders.md)
- tiny triangles make the GPU slow: [Virtualized geometry (Nanite)](../lessons/virtualized-geometry.md)
- visibility path is slower than deferred on simple scenes: [Visibility buffer material resolve](../lessons/visibility-buffer-materials.md)

## GPU programming

- a shader got slower after removing math; GPU utilization is high but throughput is low; compute shader is slower than the CPU version; branchy shader is much slower than expected; profiler reports low occupancy or memory stalls: [How a GPU runs your code](../lessons/gpu-architecture.md)
- a cpu loop over tens of thousands of particles, agents or vertices dominates the frame; data already lives on the gpu but is copied to the cpu and back every frame; compute pass is slower than the cpu loop it replaced: [Compute shaders](../lessons/compute-shaders.md)
- webgl2 build is cpu-bound by draw calls and state changes; navigator.gpu is undefined on some players' devices: [WebGPU for games](../lessons/webgpu.md)
- particle update takes several milliseconds on the CPU; uploading particle positions every frame is slow; GPU particle count flickers or stalls the frame: [GPU particles](../lessons/gpu-particles.md)
- need to pack live items without a CPU round trip; GPU scan gives wrong results at tile boundaries; compaction is the slowest pass in a GPU pipeline; need per-item output offsets on the GPU: [Parallel prefix sum (scan)](../lessons/parallel-prefix-sum.md)
- GPU profiler shows units idle during shadow or depth passes; async compute made the frame slower; frame time did not improve after moving work to a compute queue: [Async compute](../lessons/async-compute.md)
- sorting on the CPU stalls the frame; GPU sort result is almost sorted but wrong: [GPU radix sort](../lessons/gpu-radix-sort.md)
- GPU scan is limited by memory bandwidth and reads the data twice; single-pass scan hangs or triggers a device reset on some GPUs: [Single-pass scan with decoupled look-back](../lessons/decoupled-lookback-scan.md)
- render thread is saturated by draw calls and culling while the gpu is not busy; culling tens of thousands of instances takes milliseconds on the cpu; draw calls grow with the number of objects even after instancing; frame time is dominated by triangles smaller than a pixel; dense city or forest scene runs out of draw call budget: [GPU-driven rendering](../lessons/gpu-driven-rendering.md)
- a long chain of compute passes spends its time on barriers and idle GPU; the CPU reads back a count to size the next dispatch; recursive subdivision or generation on the GPU needs a fixed number of passes: [GPU work graphs](../lessons/work-graphs.md)

## VR

- CPU render thread doubles in VR; draw calls twice as high as the flat build: [Single-pass stereo](../lessons/single-pass-stereo.md)
- GPU-bound in VR even though the scene is simple; standalone headset too hot or dropping frames on fill-rate heavy scenes: [Foveated rendering](../lessons/foveated-rendering.md)
- VR frame rate drops: [VR frame budgets](../lessons/vr-frame-budget.md)
- headset frame drops when smoke or an explosion fills the view; GPU time in VR spikes for a few frames and the picture judders: [Hidden-area mesh and adaptive quality](../lessons/vr-stereo-tricks.md)

## The first games and machines

- frame time runs out when you look into the distance: [When limits shape the design](../lessons/hardware-limits-as-creative-catalysts.md)
- Drawing the map tile by tile is slow: [NES tiles and the missing ninth sprite](../lessons/tiles-and-sprites.md)

## Engines that changed games

- Rooms behind walls still cost draw calls; Indoor level is slow although I only see one room: [Build and the view through a door](../lessons/build-portals.md)
- Frame rate drops in one room that can see the whole level: [Building Quake's PVS](../lessons/quake-pvs-build.md)
- Frame rate drops when a light flickers; Too many draw calls in a baked level: [Quake II: from surface cache to GPU lightmaps](../lessons/quake2-hardware-lightmaps.md)
- A material with many layers is slow: [Quake III shader scripts and Bézier patches](../lessons/quake3-shaders-patches.md)
