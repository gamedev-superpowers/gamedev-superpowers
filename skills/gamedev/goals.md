# What they want to build

Where to start reading. These are starting points, not a checklist: open what the request needs now. A slug is the file `lessons/<slug>.md`.

## A kind of game

A row starts with what to build first.

| Game | Lessons |
| --- | --- |
| A platformer (metroidvania, side-scroller, jump and run) | `acceleration-and-friction`, `jump-arcs-from-height-and-time`, `coyote-time`, `input-buffering`, `air-control`, `tile-collisions`, `one-way-platforms`, `moving-platforms`, `camera-deadzone`, `camera-look-ahead`, `wall-jumps`, `juice-and-feedback-layers`, `teaching-through-level-design`, `checkpoints-and-respawning` |
| An action game (hack and slash, soulslike, beat 'em up, melee combat) | `hitbox-hurtbox`, `telegraphing`, `attack-phases-and-cancel-windows`, `invincibility-frames`, `dash-and-dodge-roll`, `hit-stop`, `knockback-and-launch`, `combat-lethality`, `lock-on-targeting`, `melee-enemy-behaviour`, `parry-and-stamina`, `encounter-design`, `boss-fights` |
| A shooter (FPS, first-person shooter, third-person shooter) | `raycasting`, `mouse-look`, `stick-dead-zones`, `crosshairs`, `recoil-and-spread`, `projectiles-and-ballistics`, `weapon-viewmodels`, `damage-numbers-and-hit-markers`, `aim-assist`, `combat-lethality`, `perception-and-stealth`, `encounter-design`, `multiplayer-maps` |
| A roguelite (roguelike, dungeon crawler, survivors-like, bullet heaven) | `designed-randomness`, `roguelite-runs`, `dungeon-generation`, `room-templates`, `loot-tables-and-pity`, `survivors-likes`, `object-pooling`, `spatial-partitioning`, `pathfinding`, `flow-fields`, `progression-curves`, `stat-modifiers`, `metrics-driven-balance`, `balancing-with-simulation` |
| A card game (deckbuilder, collectible card game, board game) | `information-uncertainty-and-randomness`, `deckbuilders`, `showing-enemy-intent`, `turn-order`, `data-driven-design`, `command-pattern`, `tooltips`, `menu-motion`, `roguelite-runs`, `loot-tables-and-pity`, `metrics-driven-balance`, `balancing-with-simulation`, `mcts` |
| A puzzle game (match-three, sokoban, escape room) | `affordances-signifiers-and-mental-models`, `teaching-through-level-design`, `puzzle-design`, `onboarding-tutorials`, `grid-and-hex-movement`, `command-pattern`, `rewinding-time`, `match-three`, `flow-and-difficulty`, `guiding-with-shape-and-light`, `running-a-playtest`, `constraint-level-gen` |
| A strategy game (RTS, turn-based tactics, tower defense, 4X) | `time-space-and-game-logic`, `feedback-loops`, `grid-and-hex-movement`, `turn-order`, `showing-enemy-intent`, `tactics-games`, `fog-of-war-and-line-of-sight`, `pathfinding`, `unit-selection-and-orders`, `flow-fields`, `tower-defense`, `influence-maps`, `utility-ai`, `damage-formulas` |
| A factory or colony game (automation, city builder, colony sim, management game) | `resource-flow-diagrams`, `crafting-systems`, `automation-games`, `data-driven-design`, `building-placement`, `conveyor-belts`, `value-chains`, `colony-sims`, `pathfinding`, `utility-ai`, `time-slicing`, `save-games` |
| A role-playing game (RPG, JRPG, action RPG, looter) | `progression-curves`, `skill-trees`, `gameplay-ability-system`, `damage-formulas`, `stat-modifiers`, `inventories`, `loot-tables-and-pity`, `economy-sinks-and-faucets`, `branching-structures`, `dialogue-scripting`, `quests-and-objectives`, `maps-and-minimaps`, `save-games` |
| A horror game (survival horror) | `environmental-storytelling`, `horror-and-dread`, `lighting-for-readability-and-mood`, `volumetric-fog`, `sound-variation`, `sound-occlusion`, `perception-and-stealth`, `ai-director`, `adaptive-music`, `diegetic-and-non-diegetic`, `lens-effects`, `checkpoints-and-respawning` |
| A racing game (driving, kart racer, car game) | `car-weight-transfer`, `arcade-racers`, `tire-grip`, `car-suspension`, `car-drivetrain`, `engine-sound`, `splines`, `camera-look-ahead`, `dynamic-difficulty-adjustment`, `split-screen`, `car-body-modeling`, `level-of-detail`, `motion-blur` |
| An open world (survival game, sandbox, exploration) | `height-maps`, `gradient-noise-fbm`, `procedural-scattering`, `grass-rendering`, `level-of-detail`, `chunk-streaming`, `floating-origin`, `weather-effects`, `day-night-cycle`, `maps-and-minimaps`, `survival-needs`, `crafting-systems`, `save-games` |
| A cozy game (farming game, life sim) | `player-motivation-sdt`, `cozy-games`, `onboarding-tutorials`, `shape-language`, `palette-building`, `foliage-wind`, `autotiling`, `inventories`, `crafting-systems`, `storylets`, `dialogue-scripting`, `weather-effects`, `day-night-cycle`, `composing-game-music` |
| A fighting game (versus fighter, 2D fighter) | `hitbox-hurtbox`, `attack-phases-and-cancel-windows`, `fighting-games`, `input-buffering`, `hit-stop`, `knockback-and-launch`, `frame-data-balance`, `xrd-2d-look-3d`, `fixed-timestep`, `simulation-determinism`, `using-ggpo`, `rollback-netcode` |
| A phone game (mobile game, casual game, idle game) | `onboarding-tutorials`, `touch-controls`, `readable-text`, `scaling-interfaces`, `match-three`, `idle-and-offline-progress`, `reward-schedules`, `dark-patterns`, `free-to-play-and-live-service`, `tile-based-gpus`, `mobile-heat-and-battery`, `texture-compression`, `smaller-downloads` |
| A game for friends (co-op, party game, online with friends) | `emergent-play-systems`, `co-op-design`, `social-deduction`, `split-screen`, `ragdolls`, `authority-models`, `rpc-replication`, `network-interpolation`, `client-prediction`, `lobbies-and-invites`, `nat-traversal`, `host-migration`, `who-shot-first` |

## A look, a feature or a machine

| Goal | Lessons |
| --- | --- |
| Generated worlds | `seeded-noise`, `dungeon-generation`, `wave-function-collapse`, `data-driven-design` |
| Online action game | `client-prediction`, `network-interpolation`, `lag-compensation`, `fixed-timestep` |
| Online strategy or fighting game | `deterministic-lockstep`, `fixed-timestep`, `command-pattern` |
| VR game | `vr-comfort`, `world-scale-ipd`, `physics-hands`, `reprojection` |
| Retro or pixel art game | `pixel-scaling`, `sprite-sheet-animation`, `tiles-and-sprites`, `palette-tricks`, `ordered-dithering` |
| Game jam or a new idea | `creative-constraints`, `rapid-prototyping`, `combinatorial-ideation` |
| 3D on hardware that should not run it (NES, Game Boy, a tiny budget, like BX3D) | `prerendered-views`, `tile-reuse`, `ordered-dithering`, `palette-tricks`, `creative-constraints` |
| Stylized, anime or painterly look | `value-grouping`, `color-value-hierarchy`, `color-harmony-and-saturation-budgets`, `shape-language`, `toon-shading`, `outline-rendering`, `color-grading` |
| Physics toys, ragdolls, ropes or vehicles | `integrators`, `constraint-solvers`, `ragdolls`, `fixed-timestep`, `tunneling` |
| Huge crowds, swarms or particle counts | `draw-calls`, `spatial-partitioning`, `gpu-driven-rendering`, `compute-shaders` |
| Browser game with 3D or heavy effects | `webgpu`, `compute-shaders`, `frame-budget`, `async-asset-loading` |
| Atmospheric outdoor or horror scenes | `atmospheric-scattering`, `volumetric-fog`, `hdr-bloom`, `tone-mapping` |
| Realistic 3D environments | `microfacet-brdf`, `image-based-lighting`, `light-units`, `volumetric-clouds`, `procedural-scattering` |
| Third-person character action | `root-motion`, `motion-matching`, `procedural-animation`, `secondary-motion` |
| Ocean, sailing or island game | `ocean-waves`, `water-shading`, `flow-maps`, `weather-effects` |
| Story-driven or narrative game | `environmental-storytelling`, `branching-structures`, `dialogue-scripting`, `narrative-pacing-and-framing` |
