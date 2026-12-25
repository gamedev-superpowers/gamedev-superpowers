# What they say, what to check

**Contents:** Complaints · Symptoms that cross areas · Examples

People describe what they feel, not what causes it, and a request can pair a real symptom with a guessed fix. Find the complaint below, in any language, and go through its whole list against the code: several lines usually apply at once, and the first match is rarely the only cause. Each line names the lessons for that cause as `lessons/<slug>.md`, relative to this file.

A named fix ("add ECS", "raise the buffer", "more solver iterations") is a guess until the cause is known. If it fits the cause, build it. If it does not, fix the cause, say so, and say when the idea would help.

## Complaints

### It lags, stutters or is not smooth

- The game feels different on another device or refresh rate: `lessons/delta-time.md`, `lessons/fixed-timestep.md`
- The world takes longer to load as the map grows: `lessons/chunk-streaming.md`, `lessons/async-asset-loading.md`
- The loading screen is long, or opening the next level takes forever: `lessons/async-asset-loading.md`, `lessons/chunk-streaming.md`
- Only other players stutter, online: `lessons/network-interpolation.md`
- Your own character responds late, online: `lessons/client-prediction.md`
- The frame rate is high but things that move on physics steps jitter: `lessons/fixed-timestep.md`
- The frame rate is high but one object trails another by a frame: `lessons/update-order-and-tick-groups.md`
- One freeze the first time an effect or enemy appears: `lessons/shader-compilation-hitches.md`, `lessons/async-asset-loading.md`
- A freeze every time a menu, shop or screen opens (look for a load() on that path before pooling): `lessons/async-asset-loading.md`
- Short freezes that repeat: `lessons/garbage-collection-hitches.md`, `lessons/object-pooling.md`
- Freezes when entering a new area: `lessons/chunk-streaming.md`
- The frame rate is low all the time: `lessons/profiling-instrumentation.md`, `lessons/frame-budget.md`
- The controls respond late at a steady frame rate: `lessons/feedback-latency.md`

### The controls feel bad, stiff, floaty or slippery

- The jump feels floaty, sluggish or hard to judge mid-air (measure height, time to apex and fall time, and set all three from targets before adding forgiveness timers): `lessons/jump-arcs-from-height-and-time.md`, `lessons/acceleration-and-friction.md`
- Starting, stopping or turning feels icy or abrupt: `lessons/acceleration-and-friction.md`, `lessons/what-is-game-feel.md`
- Presses right after leaving a ledge are ignored (fit for responsive platformers; skip for realistic or exact-edge games): `lessons/coyote-time.md`
- Buttons pressed slightly before landing or recovery are lost: `lessons/input-buffering.md`
- Motion feels rigid or lacks anticipation and snap: `lessons/timing-and-spacing.md`, `lessons/easing.md`
- Everything responds late at a steady frame rate: `lessons/feedback-latency.md`
- Movement changes with the frame rate: `lessons/delta-time.md`, `lessons/fixed-timestep.md`

### Combat feels weak or has no impact

- The hit lands on the frame of the press, or the swing has no wind-up, snap or follow-through (measure the time from press to hit; effects at contact cannot replace it): `lessons/attack-phases-and-cancel-windows.md`, `lessons/timing-and-spacing.md`
- Targets do not visibly recoil, flinch, stagger or react to the direction of force: `lessons/physical-hit-reactions.md`, `lessons/juice-and-feedback-layers.md`
- Impact sound is thin, buried in the mix or sounds identical on every strike: `lessons/sound-variation.md`, `lessons/audio-ducking.md`
- Deliberate heavy blows, parries or finishers need a brief contact pause (skip for fluid, crowd, momentum-based or VR melee): `lessons/hit-stop.md`, `lessons/screen-shake.md`
- Hits miss or land when they should not: `lessons/hitbox-hurtbox.md`
- Attacks and landings look rigid: `lessons/squash-and-stretch.md`, `lessons/easing.md`
- Sounds vanish or turn to mush in big fights: `lessons/voice-limiting.md`

### Audio crackles, distorts or cuts out

- Crackles, clips or drops sounds during explosions, waves or heavy combat (check the caller scripts for bursts of identical sounds before raising the DSP buffer): `lessons/voice-limiting.md`
- Sounds carry through walls or stay loud when blocked: `lessons/sound-occlusion.md`
- Distant sounds stay too loud or vanish abruptly: `lessons/audio-attenuation.md`

### It is unfair

- Players do not see the attack coming: `lessons/telegraphing.md`
- One touch drains all the health: `lessons/invincibility-frames.md`
- The hit area does not match the picture: `lessons/hitbox-hurtbox.md`
- The jump was pressed but did not happen: `lessons/coyote-time.md`, `lessons/input-buffering.md`
- Hit behind cover, online: `lessons/lag-compensation.md`
- Bad luck streaks: `lessons/loot-tables-and-pity.md`

### It is boring

- The core verb or toy is not fun yet, even in a graybox prototype (fix the core interaction before adding rewards): `lessons/toys-and-goals.md`, `lessons/core-loop-and-verbs.md`, `lessons/rapid-prototyping.md`, `lessons/playtesting-and-kill-your-darlings.md`
- The challenge curve feels flat, punishing or repetitive: `lessons/flow-and-difficulty.md`, `lessons/dynamic-difficulty-adjustment.md`
- Players repeat one obvious best choice with no real tension: `lessons/risk-reward.md`, `lessons/damage-formulas.md`, `lessons/emergent-play-systems.md`
- Fun at first, then runs out of long-term goals or variety: `lessons/progression-curves.md`, `lessons/player-motivation-sdt.md`, `lessons/reward-schedules.md`

### Players are lost or confused

- They do not understand a mechanic or verb without text tutorials: `lessons/teaching-through-level-design.md`, `lessons/core-loop-and-verbs.md`
- They do not see where to go or miss the focal point (check value hierarchy, sightlines and framing): `lessons/value-grouping.md`, `lessons/color-value-hierarchy.md`, `lessons/teaching-through-level-design.md`, `lessons/camera-look-ahead.md`
- They freeze in menus, skill wheels or overly dense choices: `lessons/hicks-law-choice.md`, `lessons/fitts-law.md`
- They cannot tell characters, threats or actions apart at a glance: `lessons/silhouette-readability.md`, `lessons/shape-language.md`, `lessons/telegraphing.md`

### The camera is bad

- It moves with every small step or hides what is ahead: `lessons/camera-deadzone.md`
- It jitters because the target moves on physics steps and the camera on frames: `lessons/fixed-timestep.md`
- It is one frame behind because it updates before the target: `lessons/update-order-and-tick-groups.md`
- Its smoothing changes with the frame rate: `lessons/delta-time.md`
- Rotation flips or takes the long way: `lessons/quaternions.md`
- It makes people sick in VR: `lessons/vr-comfort.md`

### Things pass through walls

- Bodies vibrate on contact or overlap while pushing. Check who moves them and on which tick: `lessons/fixed-timestep.md`, `lessons/update-order-and-tick-groups.md`
- Fast or thin objects: `lessons/tunneling.md`
- Only at low frame rates: `lessons/fixed-timestep.md`, `lessons/tunneling.md`
- VR hands or held objects: `lessons/physics-hands.md`
- The camera sees through, but nothing passes: `lessons/frustum-culling.md`, `lessons/bsp-trees.md`
- Sound, not objects: `lessons/sound-occlusion.md`

### The art feels off, messy or unreadable

- Characters, enemies, hazards or pickups are hard to see or blend into the background (weak figure-ground separation or busy value contrast): `lessons/value-grouping.md`, `lessons/silhouette-readability.md`, `lessons/color-value-hierarchy.md`
- The lighting looks boring, flat or aimless (one even light from the front, no clear light and dark side): `lessons/light-direction.md`, `lessons/key-to-fill-ratio.md`, `lessons/lighting-for-readability-and-mood.md`
- Nothing in the scene leads the eye, or it looks empty or crowded: `lessons/visual-hierarchy.md`, `lessons/composition-and-focal-point.md`, `lessons/negative-space.md`, `lessons/big-medium-small.md`
- Characters or props do not read at a glance or fail to signal their role (weak silhouette or shape language): `lessons/silhouette-readability.md`, `lessons/shape-language.md`
- Colors look muddy, garish or shadows turn dirty gray (darkening values straight to black instead of shifting hue): `lessons/palette-ramps.md`, `lessons/color-value-hierarchy.md`, `lessons/color-harmony-and-saturation-budgets.md`, `lessons/color-grading.md`
- Assets look mismatched in sharpness or scale next to each other (inconsistent texel density or modularity): `lessons/texel-density.md`, `lessons/modular-kits.md`
- Animations feel stiff, floaty or evenly spaced (missing anticipation, ease or follow-through): `lessons/timing-and-spacing.md`, `lessons/squash-and-stretch.md`, `lessons/secondary-motion.md`
- Character joints pinch, collapse or candy-wrapper when limbs bend: `lessons/topology-for-deformation.md`, `lessons/dual-quaternion-skinning.md`
- Pixel art shimmers, mixes pixel sizes or smears when moving: `lessons/pixel-scaling.md`, `lessons/subpixel-animation.md`

### The menu or interface looks ugly or amateur

- Edges in the menu nearly line up, and the gaps are all different: `lessons/grids-and-alignment.md`, `lessons/spacing-systems.md`
- Every text in the menu has the same weight, or there are too many sizes and fonts: `lessons/type-hierarchy.md`, `lessons/choosing-type.md`, `lessons/pairing-type.md`
- Buttons, panels and states of the interface cannot be told apart by color: `lessons/interface-color.md`, `lessons/depth-and-shadows.md`
- Interface icons do not look like one set: `lessons/icon-systems.md`
- The menu is slow to use: too many choices at once, or small targets far apart: `lessons/hicks-law-choice.md`, `lessons/fitts-law.md`

### It looks ugly, flat or cheap

- Colors look washed out or too dark: `lessons/gamma-linear.md`
- Flat lighting indoors or shadows filled with one color: `lessons/image-based-lighting.md`, `lessons/global-illumination.md`, `lessons/shadow-maps.md`
- Materials look like plastic: `lessons/pbr-maps.md`, `lessons/microfacet-brdf.md`, `lessons/reflections.md`
- Models look razor sharp or faceted: `lessons/beveled-edges.md`, `lessons/flat-smooth-shading.md`
- A 2D background has no depth: `lessons/parallax-layers.md`
- Nothing stands out: `lessons/value-grouping.md`, `lessons/silhouette-readability.md`
- Motion looks mechanical: `lessons/easing.md`, `lessons/squash-and-stretch.md`
- Bright lights clip to flat white, or the whole image looks washed out or gray: `lessons/tone-mapping.md`, `lessons/hdr-bloom.md`
- Every scene has the same mood, or colors don't feel designed: `lessons/color-grading.md`
- Metal and glossy objects look dark or dull, as if nothing around them reflects: `lessons/image-based-lighting.md`, `lessons/reflections.md`
- Skin, wax, leaves or ears look like painted plastic: `lessons/subsurface-scattering.md`
- Car paint, cloth or brushed metal all look like one generic material: `lessons/material-lobes.md`
- Big soft lights look like tiny points, or highlights are pinpricks: `lessons/area-lights.md`
- Exposure breaks between indoors and outdoors, or light values are guesses: `lessons/light-units.md`, `lessons/tone-mapping.md`
- Surfaces look brand new, or every prop has the same dirt: `lessons/weathering-masks.md`, `lessons/decals.md`

### It flickers or shimmers

- Two surfaces overlap: `lessons/z-fighting.md`
- Distant textures sparkle: `lessons/mipmaps.md`
- Edges crawl when the camera moves: `lessons/anti-aliasing.md`
- Striped or crawling shadows: `lessons/shadow-maps.md`
- Pixel art: `lessons/pixel-scaling.md`
- Objects vanish at the screen edge: `lessons/frustum-culling.md`
- Smooth gradients show bands (sky, fog, dark scenes): `lessons/ordered-dithering.md`
- Highlights on shiny or bumpy surfaces sparkle and crawl: `lessons/microfacet-brdf.md`

### It is blurry

- Pixel art or textures: `lessons/texture-filtering.md`, `lessons/pixel-scaling.md`
- Text or icons up close: `lessons/signed-distance-fields.md`
- The whole image, after lowering resolution: `lessons/render-scale.md`, `lessons/upscaling.md`
- Trails behind moving objects: `lessons/temporal-reprojection.md`, `lessons/anti-aliasing.md`, `lessons/upscaling.md`, `lessons/denoising.md`

### The frame rate is low

- Moving CPU work to workers, threads or jobs: `lessons/multithreading.md`, `lessons/profiling-instrumentation.md`
- The update compares every object with every other object: `lessons/spatial-partitioning.md`
- Nobody has measured it yet: `lessons/profiling-instrumentation.md`, `lessons/frame-budget.md`
- CPU bound by rendering: `lessons/draw-calls.md`, `lessons/frustum-culling.md`, `lessons/occlusion-culling.md`
- CPU bound by game logic: `lessons/time-slicing.md`, `lessons/spatial-partitioning.md`
- GPU bound by transparent effects: `lessons/overdraw.md`
- GPU bound by resolution: `lessons/render-scale.md`, `lessons/upscaling.md`
- GPU bound by lights or shadows: `lessons/lighting-models.md`, `lessons/shadow-maps.md`
- Too many triangles in the distance: `lessons/level-of-detail.md`
- Thousands of objects or particles and the CPU, not the GPU, is the limit: `lessons/gpu-driven-rendering.md`, `lessons/compute-shaders.md`
- The GPU is the limit but nobody knows which pass costs the time: `lessons/gpu-frame-captures.md`

### The enemies are dumb or get stuck

- They cannot find a route: `lessons/pathfinding.md`
- They have a route but move badly or clump: `lessons/steering-behaviors.md`
- They flip between actions or pick bad ones: `lessons/behavior-trees.md`
- Simple enemies with tangled flags: `lessons/state-machine.md`
- Hundreds of units share one goal: `lessons/flow-fields.md`

### The code is a mess or every feature breaks another

- Boolean flags contradict each other: `lessons/state-machine.md`
- Huge classes or deep inheritance: `lessons/component-composition.md`
- Every system calls every other: `lessons/event-bus.md`, `lessons/service-locator-and-dependency-injection.md`
- Every ability is a special case: `lessons/gameplay-ability-system.md`
- Balance numbers are buried in code: `lessons/data-driven-design.md`

### The balance is off

- A boss or fight is impossible to beat, or a wall of difficulty appears from nowhere: `lessons/flow-and-difficulty.md`, `lessons/telegraphing.md`, `lessons/encounter-design.md`, `lessons/dynamic-difficulty-adjustment.md`
- Upgrades and better weapons make the rest of the game too easy: `lessons/progression-curves.md`, `lessons/damage-formulas.md`, `lessons/feedback-loops.md`
- Leveling is too fast or too slow: `lessons/progression-curves.md`
- Money is worthless or too scarce: `lessons/economy-sinks-and-faucets.md`
- Armor or damage has extreme results: `lessons/damage-formulas.md`
- Buffs stack or leave leftovers: `lessons/stat-modifiers.md`
- Nobody knows which option is strongest: `lessons/balancing-with-simulation.md`

### Multiplayer is out of sync

- Your character snaps back: `lessons/client-prediction.md`
- Others teleport or jitter: `lessons/network-interpolation.md`
- Shots on screen do not count: `lessons/lag-compensation.md`
- Each player sees a different game: `lessons/deterministic-lockstep.md`
- It breaks when the host leaves: `lessons/host-migration.md`

### Physics explodes, jitters or stretches

- Orbits, springs or pendulums gain energy and blow up over time: `lessons/integrators.md`
- Bodies vibrate when pushed or overlap walls during movement: `lessons/fixed-timestep.md`, `lessons/update-order-and-tick-groups.md`
- Stacks wobble, chains stretch or joints come apart: `lessons/constraint-solvers.md`
- It behaves differently at different frame rates: `lessons/fixed-timestep.md`, `lessons/delta-time.md`
- Ragdolls jitter, stretch or bend knees backward: `lessons/ragdolls.md`

### The car feels bad, floaty, glued down or fake

- It handles the same while braking, turning or speeding up: `lessons/car-weight-transfer.md`
- It never lets go, or slides all the time: `lessons/tire-grip.md`
- It bounces, jumps on small bumps or shakes when parked: `lessons/car-suspension.md`, `lessons/tire-grip.md`
- It pulls the same at every speed or keeps changing gear: `lessons/car-drivetrain.md`
- The engine sounds like a toy or ignores the gas: `lessons/engine-sound.md`
- The body looks like plastic or its reflections wobble: `lessons/car-body-modeling.md`, `lessons/material-lobes.md`
- Every car looks new, or the rust looks painted on: `lessons/rust-growth.md`
- Traffic crashes, moves like a train or never queues: `lessons/traffic-following.md`

### The story falls flat, or players ignore it

- The HUD buries the screen, or players miss what a diegetic display shows: `lessons/diegetic-and-non-diegetic.md`
- Rooms say nothing about what happened in them: `lessons/environmental-storytelling.md`
- Choices seem not to matter, or branches multiply past what you can write: `lessons/branching-structures.md`, `lessons/storylets.md`
- Every new line or condition needs a programmer: `lessons/dialogue-scripting.md`
- The story says one thing and play rewards another: `lessons/ludonarrative-alignment.md`
- Story plays over fights, or every stretch has the same intensity: `lessons/narrative-pacing-and-framing.md`
- Characters repeat lines or ignore what is happening: `lessons/dynamic-dialogue-rules.md`

### Generated levels or worlds look bad or samey

- Rooms are disconnected, unreachable or have no purpose: `lessons/dungeon-generation.md`
- Tiles don't fit their neighbors or need hand fixing: `lessons/wave-function-collapse.md`
- Plants or trees look artificial: `lessons/l-systems.md`
- Every seed looks the same, or the same seed gives a different world: `lessons/seeded-noise.md`
- Scattered trees and rocks clump, leave bald patches, or change when tiles load in another order: `lessons/procedural-scattering.md`
- Generated roads, rails or rivers loop, kink or move at uneven speed: `lessons/splines.md`

### Iteration is slow, or I can't see what is going on

- Every change needs a restart or a long rebuild: `lessons/hot-reload.md`
- Imports or builds take minutes, or assets break only in the build: `lessons/asset-pipeline.md`
- You can't tell what the AI, physics or game state is doing: `lessons/debug-visualization.md`

### Textures look stretched, tiled or repeating

- The same pattern repeats across a big floor or terrain: `lessons/anti-tiling.md`
- Textures smear down cliffs and steep faces: `lessons/triplanar-mapping.md`
- Two ground materials meet in a muddy cross-fade: `lessons/height-blending.md`
- Bullet holes or stickers stretch at corners or show through walls: `lessons/decals.md`

### Characters move unnaturally

- Feet slide on the ground: `lessons/root-motion.md`, `lessons/retargeting.md`
- Feet float or sink on stairs and slopes: `lessons/procedural-animation.md`
- Elbows, shoulders or wrists pinch or collapse when they twist: `lessons/skeletal-skinning.md`
- Turns and stops pop, or lag behind the stick: `lessons/motion-matching.md`
- Hair, tails or capes are stiff, or swing differently at different frame rates: `lessons/secondary-motion.md`
- Bodies jitter, stretch or fold the wrong way when they go limp: `lessons/ragdolls.md`
- Faces look dead, or mouths break when expressions combine: `lessons/facial-animation.md`
- An animation looks wrong on a taller or shorter character: `lessons/retargeting.md`

### The outdoors look fake or empty

- Water is a flat colored plane: `lessons/water-shading.md`, `lessons/ocean-waves.md`
- The sea looks like one moving tile: `lessons/ocean-waves.md`
- Rivers flow straight through rocks, or the surface snaps back: `lessons/flow-maps.md`
- Clouds are flat painted cards: `lessons/volumetric-clouds.md`
- Trees and grass stand frozen, or all sway together: `lessons/foliage-wind.md`
- Grass looks sparse, ends in a hard line, or costs too much: `lessons/grass-rendering.md`
- Rain falls indoors, or the world never gets wet: `lessons/weather-effects.md`
- Placed trees and rocks clump, leave bald patches or stand on roads: `lessons/procedural-scattering.md`

## Symptoms that cross areas

If the lists above do not settle it, or the first fix did not work, open the page for the symptom. Each one says what to check first and lists every area that can cause it.

- [Stutter, jitter or choppy motion](symptoms/jitter.md)
- [Freezes and hitches](symptoms/hitch.md)
- [Low frame rate](symptoms/slow.md)
- [Late, lost or ignored input](symptoms/late-input.md)
- [Flicker, shimmer and noise](symptoms/flicker.md)
- [Blur, smearing and ghosting](symptoms/blur.md)
- [Things pop, vanish or are cut off](symptoms/vanish.md)
- [Things pass through walls or leak](symptoms/pass-through.md)
- [Wrong brightness, color or lighting](symptoms/lighting.md)
- [Looks off, flat, fake or unreadable](symptoms/flat-look.md)
- [Motion feels stiff, floaty or weightless](symptoms/weightless.md)
- [Hits and damage feel wrong or unfair](symptoms/hits.md)
- [Results differ between runs, machines or players](symptoms/differs.md)
- [State is lost, duplicated or stale](symptoms/lost-state.md)
- [Memory grows or garbage builds up](symptoms/memory.md)
- [Characters or units get stuck or act oddly](symptoms/stuck-units.md)
- [Players quit, get bored or get lost](symptoms/players-leave.md)
- [The code is hard to change](symptoms/hard-to-change.md)

## Examples

| They said | It meant | Lessons |
| --- | --- | --- |
| "the jump sucks" | The controller has a strict ground check and no input timer, so presses near ledges and landings are lost. | `lessons/coyote-time.md`, `lessons/input-buffering.md` |
| "my game lags when the boss spawns" | One freeze on first appearance, not a low frame rate. Either its shaders compile or its assets load on that frame. | `lessons/shader-compilation-hitches.md`, `lessons/async-asset-loading.md` |
| "make the enemies smarter" | Could be routes, movement or decisions. The code has a path but picks its target at random, so it is decisions. | `lessons/behavior-trees.md` |
| "the water looks fake" | The water is one flat tint: no absorption that deepens with depth, no refraction of the bed, no Fresnel reflection, no foam at the shore. | `lessons/water-shading.md` |
| "my character skates around" | Code moves the capsule at a fixed speed while the walk clip strides at another, so planted feet slide. Let the clip drive travel, or match the speeds. | `lessons/root-motion.md` |
| "the art feels off" | Vague visual discomfort usually comes from figure-ground separation, value contrast or silhouette—not shaders. Desaturate to grayscale first: if the player blends into the background or shapes fail to read in silhouette, fix value grouping, shape language and hue-shifted palette ramps before tweaking post-processing. | `lessons/value-grouping.md`, `lessons/silhouette-readability.md`, `lessons/color-value-hierarchy.md` |
