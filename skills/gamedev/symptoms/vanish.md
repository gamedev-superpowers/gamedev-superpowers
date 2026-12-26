# Things pop, vanish or are cut off

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Does it depend on the camera, on distance or on time? The camera points to culling and screen-space effects, distance to detail levels, relevance or audio range, and time to loading.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Genres

- bullets disappear into the background: [Bullet hell](../lessons/bullet-hell.md)

## Story and dialogue

- character pops after the cutscene: [Cutscenes](../lessons/cutscenes.md)

## Moving a character

- the feet pop or slide on landing: [Landings](../lessons/landing-and-footing.md)

## HUDs and menus

- HUD is cut off on my TV: [HUD design](../lessons/hud-design.md)
- the tooltip disappears before I can reach it: [Tooltips](../lessons/tooltips.md)
- focus disappears after closing a popup or buying an item: [Menus with a controller](../lessons/controller-menus.md)
- the tips disappear before I can read them: [Loading screens](../lessons/loading-screens.md)
- the HUD is cut off on the TV: [Scaling interfaces](../lessons/scaling-interfaces.md)

## Train your eye

- make it pop: [Contrast and affinity](../lessons/contrast-and-affinity.md)

## Characters and figures

- Arms disappear against the body: [Silhouette readability](../lessons/silhouette-readability.md)

## Sprites and pixel art

- LOD switch pops and needs a cross-fade without blending: [Dithering: ordered, error diffusion and blue noise](../lessons/ordered-dithering.md)
- objects pop when switching from mesh to billboard: [Pre-rendered views and impostors](../lessons/prerendered-views.md)

## Effects

- trail disappears all at once: [Trails and ribbons](../lessons/trails-and-ribbons.md)
- the beam vanishes from some angles: [Lightning and beams](../lessons/lightning-and-beams.md)
- particles inside the shield disappear; smoke behind the shield vanishes when i add distortion: [Energy shields](../lessons/energy-shields.md)
- smoke disappears behind the refraction shader: [Distortion and heat haze](../lessons/distortion-and-heat-haze.md)
- the reveal skips and pops after loading: [Screen transitions](../lessons/screen-transitions.md)
- the object disappears when the camera turns: [Vertex animation textures](../lessons/vertex-animation-textures.md)

## Sound and music

- far sounds are too loud then cut off suddenly: [Audio attenuation](../lessons/audio-attenuation.md)
- a sound is fine alone and disappears in the game: [Making sound effects](../lessons/making-sound-effects.md)
- sounds randomly drop out in big fights: [Voice limiting and priority](../lessons/voice-limiting.md)
- audio crackles or pops: [Audio latency and buffer size](../lessons/audio-latency.md)

## Math you can see

- object disappears and its position becomes NaN: [Vectors](../lessons/vectors.md)
- character position becomes NaN and disappears: [Floating-point errors](../lessons/floating-point-errors.md)

## Gameplay systems

- items duplicate or vanish when dragging and dropping: [Inventories](../lessons/inventories.md)
- loading a save shows the default state for a frame before the saved state pops in: [Save games](../lessons/save-games.md)
- enemies pop into view late around corners online: [Fog of war](../lessons/fog-of-war-and-line-of-sight.md)
- items disappear or double when a belt is edited: [Conveyor belts](../lessons/conveyor-belts.md)

## Tools and pipeline

- someone's scene changes disappeared after a merge: [Version control for games](../lessons/version-control-for-games.md)

## Collisions

- Two touching crates disappear from the broad phase on an axis change: [Sweep and prune](../lessons/sweep-and-prune.md)

## Character animation

- character disappears at the edge of the screen while still in view: [Skeletal animation and skinning](../lessons/skeletal-skinning.md)
- character pops to a different pose when it turns into a ragdoll: [Ragdolls and physical animation](../lessons/ragdolls.md)
- get-up animation pops or faces the wrong way: [Balance and recovery](../lessons/balance-and-recovery.md)
- character pops when an attack is cancelled into a dodge; second transition pops when it interrupts the first: [Inertialization](../lessons/inertialization.md)
- character pops or slides when starting, stopping and turning: [Motion matching](../lessons/motion-matching.md)

## How 3D is drawn

- mesh disappears at the edge of the screen while part of it should still show: [From triangle to pixel](../lessons/triangle-to-pixel.md)
- smoke shows through or pops in front of a window; leaves and fences disappear or thin out in the distance: [Transparency and draw order](../lessons/transparency-and-draw-order.md)

## Textures

- glints and surface detail disappear on distant normal-mapped surfaces: [Stochastic texture filtering](../lessons/stochastic-texture-filtering.md)

## Materials and surfaces

- the highlight on a very smooth surface is a single hot pixel or vanishes: [Microfacet BRDF: GGX, Fresnel and energy](../lessons/microfacet-brdf.md)

## Lights and shadows

- corner darkening appears and disappears as the camera turns: [Ambient occlusion](../lessons/ambient-occlusion.md)
- reflections in puddles disappear when looking down; reflections cut off at the edge of the screen: [Reflections](../lessons/reflections.md)
- lights pop on and off as objects move between them: [Forward, deferred and clustered shading](../lessons/lighting-models.md)
- bright lamps disappear or flicker in dense areas when the camera turns: [Clustered shading](../lessons/clustered-shading.md)

## Shaders and post-processing

- bloom looks like a hard-edged halo or pops on and off: [HDR rendering and bloom](../lessons/hdr-bloom.md)
- reflections disappear when looking down; reflections cut off at the screen edge: [Screen-space reflections](../lessons/screen-space-reflections.md)

## Outdoor worlds

- trails disappear behind the player: [Deformable snow and mud](../lessons/deformable-snow.md)
- grass disappears or turns see-through in the distance; grass blades vanish when seen edge-on: [Grass rendering and interaction](../lessons/grass-rendering.md)
- visible popping ring where trees switch LOD: [Vegetation impostors](../lessons/vegetation-impostors.md)
- god rays disappear when the sun leaves the screen: [Volumetric fog and light shafts](../lessons/volumetric-fog.md)
- the lighting pops when the time changes: [Day and night cycle](../lessons/day-night-cycle.md)
- terrain pops when the camera moves: [Terrain clipmaps](../lessons/terrain-clipmaps.md)

## Big scenes

- skinned or procedural objects pop out at screen edges: [Frustum culling](../lessons/frustum-culling.md)
- visible popping between LODs: [Level of detail](../lessons/level-of-detail.md)
- objects pop in when a door opens: [Occlusion culling](../lessons/occlusion-culling.md)
- objects pop in at doorways or around corners; everything vanishes when the camera leaves the playable area: [Potentially visible sets (PVS)](../lessons/potentially-visible-sets.md)
- an asset pops in late or appears untextured after being requested: [Soft references and async loading](../lessons/async-asset-loading.md)
- objects pop in a frame late after a fast camera turn: [Hi-Z occlusion culling](../lessons/hi-z-occlusion-culling.md)
- LOD switches pop visibly: [Virtualized geometry (Nanite)](../lessons/virtualized-geometry.md)

## Multiplayer

- players pop in near a boundary: [Interest management](../lessons/interest-management.md)

## VR

- a custom shader only shows in one eye; post effect is offset or missing in the right eye: [Single-pass stereo](../lessons/single-pass-stereo.md)

## Accessibility and translation

- HUD text disappears against the sky: [Text people can read](../lessons/readable-text.md)
- text is cut off in other languages: [Pseudolocalization](../lessons/pseudolocalization.md)

## The first games and machines

- things pop in at the far edge: [When limits shape the design](../lessons/hardware-limits-as-creative-catalysts.md)
- Sprites vanish on crowded lines: [NES tiles and the missing ninth sprite](../lessons/tiles-and-sprites.md)
- A new column pops in at the screen edge: [Smooth scrolling on EGA PCs](../lessons/ega-smooth-scrolling.md)

## Where engines come from

- buildings and textures pop in late: [RAGE: the engine Rockstar built](../lessons/rage-engine-history.md)

## Engines that changed games

- Walls vanish when the camera stands against a corner: [Before Wolfenstein: Hovertank and Catacomb 3-D](../lessons/first-raycasters.md)
- A room disappears at the edge of a doorway: [Build and the view through a door](../lessons/build-portals.md)
- Polygons pop through each other: [Why PlayStation textures wobble](../lessons/playstation-polygons.md)
- Rooms vanish when seen through two doorways; An object disappears as it crosses between rooms: [Descent's six-axis portal engine](../lessons/descent-portals.md)
- Walls disappear at one spot after baking: [Building Quake's PVS](../lessons/quake-pvs-build.md)
