# Floating origin

Also called: floating origin, origin shifting, origin rebasing, large world coordinates, double precision, floating point precision, camera-relative rendering, jitter far from origin, world origin, planet-sized world, space game scale.

Keep the numbers small, so far places stay still. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/floating-origin/

## Symptoms

- objects jitter or shake far from the start of the map
- the character's hands vibrate when we are far away
- physics goes wrong only in distant parts of the world
- my spaceship teleports when flying far
- shadows and textures swim at large distances
- things snap to a grid far from the origin
- after shifting the world particles jump

## Use it when

Do nothing if the player can never be more than a few kilometers from the origin, or if the world is split into levels that each start at zero. Shift the origin for a large single-player world in an engine with single precision. Use the engine's double precision for space, planets or many players spread far apart.

## Not when

Do not add a floating origin to a game with a small or level-based world. Do not switch to double precision only to fix a flicker that is really depth precision (z-fighting), which a larger near plane or reversed depth fixes. Do not shift a multiplayer server's single world per player.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- World layout: placing the playable area around zero, or splitting it into levels.
- Coordinate type: single, double, or cell plus offset.
- Rendering: camera-relative math removes visual shake without touching game logic.
- Shift threshold: smaller is more precise and shifts more often.
- Simulation space: local frames for vehicles or ships keep their physics stable anywhere.
- Depth buffer setup: many distance artifacts are depth precision, a different fix.

## Shipping bar

What a shipped version does that a first working version leaves out: Nothing visible or physical changes with distance, the shift cannot be noticed, and saves and network messages use absolute positions.

Signs of the first-try version, to look for in a render or a run:
- hands trembling in a distant zone
- particles or AI left behind after a shift
- a save that loads the player into empty space

Measured cost: Godot's guide suggests single precision up to about 4 km for first person and 8 km for third person, and says doubles usually become required past about 32 km (documentation, 2026).

From [Large world coordinates](https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html).

## Targets and checks

Teleport to the farthest reachable point and record a clip of a slowly moving character up close: no vibration in hands, feet or camera. Shoot, stand on a small object and run a stacked-boxes test there. Then force a shift every few seconds during combat and particle effects and look for jumps, lost trails and AI walking to old places. Save far away, reload and compare positions. In multiplayer, put two clients far apart and check each sees the other in the right place. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First measure the largest distance from the world origin that play can reach, find the engine's precision mode, and check whether the game is networked or saved. If everything stays within a few kilometers, change nothing but the level's placement. Otherwise choose one: the engine's large world coordinates, if it has them and the platforms can pay; or origin shifting. For shifting, pick a threshold and a grid-snapped offset, move every root object, camera, physics body, particle, trail, decal, navigation data and cached world point in one step between physics ticks, and keep the accumulated offset in doubles. Save, network and seed procedural content in absolute coordinates (cell index plus local position, or doubles), never in local ones. With several players, keep absolute coordinates on the server and give each client its own origin; one server simulating far-apart players needs separate spaces or double precision.

- **Unity:** Positions are single precision. HDRP renders camera-relative by default, which fixes drawing only; for physics shift the origin yourself (move root transforms, call Physics.SyncTransforms if needed, move particle simulation space).
- **Unreal:** Unreal 5 uses double-precision world coordinates by default. Watch for code or Blueprint interfaces that cast to float, and for custom shaders that use absolute world position; Niagara stores a grid cell plus a float position.
- **Godot:** Double precision needs the engine and export templates built with precision=double; rendering then emulates doubles for model-view math, but triplanar materials, world_vertex_coords shaders and GPUParticles3D with Local Coords off do not benefit. Otherwise shift the origin in script.

## Traps

Moving the visible objects and forgetting what remembers old positions: particle systems, trails, AI destinations, physics caches and saved points. Saving positions relative to whatever the origin was that day. Shifting one machine's world in a network game and sending local coordinates to the others. Storing elapsed time in a float, which loses precision the same way.

## In VR

Jitter shows first in the tracked hands and in near geometry, so shift earlier than on a flat screen, and do it without moving anything relative to the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Large world coordinates](https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html) (Godot Engine, 2026). A table of float step sizes by distance, limits by camera type, the cost of double precision and what rendering still gets wrong.
- [The Continuous World of Dungeon Siege](https://www.gamedevs.org/uploads/the-continuous-world-of-dungeon-siege.pdf) (Scott Bilas (Gas Powered Games), 2003). Why a shipped game gave up on one world space, what took its place and the bugs that followed, with multiplayer.
- [Emulating Double Precision on the GPU to Render Large Worlds](https://godotengine.org/article/emulating-double-precision-gpu-render-large-worlds/) (Godot Engine, 2022). Why doubles on the CPU alone do not stop the shaking, and how the renderer solves it without doubles in shaders.
- [Large World Coordinates in Unreal Engine 5](https://dev.epicgames.com/documentation/en-us/unreal-engine/large-world-coordinates-in-unreal-engine-5) (Epic Games, 2026). What became double in Unreal 5, and where code and effects still need care.
- [Camera-relative rendering](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/Camera-Relative-Rendering.html) (Unity Technologies, 2025). The rendering half of the fix, as built into HDRP.
- [Continuous World Generation in 'No Man's Sky'](https://www.youtube.com/watch?v=sCRzxEEcO2Y) (Innes McKendrick (Hello Games), 2017, 12:00 to 18:00). Precision, space and gravity problems of playable planets, and why simulating on the sphere complicated the whole codebase.
- [Don't Store That in a Float](https://randomascii.wordpress.com/2012/02/13/dont-store-that-in-a-float/) (Bruce Dawson, 2012). The same loss of precision in game time, with the step size after a minute, an hour and a day.

Shipped games:

- **Kerbal Space Program**: Keep the ship near the origin and near zero velocity, hold the true values in doubles, and compute unpowered orbits from time instead of integrating them. [Unite 2013 - Building a new universe in Kerbal Space Program](https://www.youtube.com/watch?v=mXTxQko-JH0)
