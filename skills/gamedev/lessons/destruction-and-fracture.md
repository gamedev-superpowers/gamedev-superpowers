# Destruction and fracture

Also called: destruction, destructible environment, fracture, pre-fractured, Voronoi fracture, runtime fracture, support graph, structural integrity, debris, Chaos Destruction, geometry collection, NVIDIA Blast, voxel destruction, breakable wall.

Break walls in ways the machine and the level can survive. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/destruction-and-fracture/

## Symptoms

- the frame rate drops when a building collapses
- pieces of a broken wall float in the air
- debris blocks the player or gets stuck in doorways
- enemies still walk around a wall that is gone
- destruction looks different on each player's screen
- broken objects explode violently apart
- a whole building stands on one tiny piece

## Use it when

Use destruction when it changes what the player can do: a new line of sight, a new route, cover that wears away. If it is only spectacle, swap in a pre-fractured model or play a recorded simulation, which looks as good and never surprises you. In a multiplayer game decide how it is synchronized before building it.

## Not when

Do not build runtime fracture or structural stress for destruction that never changes a decision. Do not add full destruction to a game whose challenge depends on walls. Do not synchronize every debris transform in multiplayer.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Method: swapped model, pre-cut chunks, surface cutting or voxels.
- Chunk size and hierarchy: how many bodies one hit can create.
- Anchors and bond strength: what stays up, and how readable collapse is.
- Debris budget: lifetime, sleep, recycling and what collides with what.
- Frame scheduling: run cutting off the main thread, or slice it over frames.
- Level design: which surfaces can never break.
- Feedback: dust, sound and decals that hide the swap and cheapen the pieces needed.

## Shipping bar

What a shipped version does that a first working version leaves out: Breaking work does not stall the frame, debris is pooled and recycled under a cap, unsupported parts fall, and every system that cared about the wall is told. In multiplayer all machines end with the same holes.

Signs of the first-try version, to look for in a render or a run:
- a freeze on the frame of the explosion
- chunks hovering with nothing under them
- debris that piles up until the frame rate falls

Measured cost: Teardown's multiplayer keeps object state within about 1 Mbit per client and sends destruction as ordered deterministic commands rather than voxel data (2026).

From [The unlikely story of Teardown Multiplayer](https://blog.voxagon.se/2026/03/13/teardown-multiplayer.html).

## Targets and checks

Destroy the largest structure in one hit and record the worst frame, the physics time and the body count, then do it ten times in a row and check the count returns under the cap. Cut every support and look for floating pieces. Walk every required route after maximum damage. Check that AI paths, sight checks and sound react within a second. In multiplayer, break the same things on two machines at 150 ms latency and compare the final state, and join late. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First write down what destruction changes for the player (route, sight, cover, score or only looks), which objects break, and whether the game is networked or saved. Choose the cheapest method that gives that: a swap to pre-fractured pieces for looks; a support graph of pre-fractured chunks with anchors for structures; runtime cutting of planar surfaces or voxels only when where you hit must matter. On damage, break bonds, flood fill from anchored pieces, and turn each unsupported group into one body. Cap live bodies, pool and recycle debris, replace small chips with particles, let debris ignore debris where nobody will notice, and remove or freeze it after it sleeps, off screen if possible. Keep gameplay-critical paths clear with indestructible frames or debris that does not block the player. Raise one event per break so navigation, sight, audio and save state update. For multiplayer, send the ordered damage commands and replicate only what matters to play.

- **Unity:** No built-in fracture tool: swap an intact object for a prefab of Rigidbody pieces, or use a library such as NVIDIA Blast or a store asset. Pool the pieces, lower solver cost, and use layer collision settings so debris ignores debris.
- **Unreal:** Chaos Destruction: fracture a mesh into a Geometry Collection in Fracture Mode, set cluster levels, damage thresholds and anchors, and break it with impacts or physics fields. The Chaos cache records a simulation for cheap replay.
- **Godot:** No built-in fracture: replace the body with a scene of pre-cut RigidBody3D pieces. Use `freeze` for pieces that should not move yet, `can_sleep`, and collision layers so debris ignores debris.

## Traps

Letting every chip become a simulated body. Leaving debris that blocks a doorway the game needs open. Forgetting what else believed the wall was there: navigation, line of sight, sound, lighting and saves. Sending the pieces over the network instead of the hit that made them.

## In VR

Large pieces falling past the head and strong camera shake cause discomfort. Keep shake off the headset view and keep debris from appearing inside the player.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Art of Destruction in 'Rainbow Six: Siege'](https://www.youtube.com/watch?v=SjkQxowsL0I) (Julien L'Heureux (Ubisoft Montreal), 2016, Surface cutting from 14:40, debris 22:15, running it off the frame 25:00, network from 35:00). A shipped procedural destruction system: the graph of fragments, debris shortcuts, scheduling, determinism and what it asked of artists and designers.
- [The unlikely story of Teardown Multiplayer](https://blog.voxagon.se/2026/03/13/teardown-multiplayer.html) (Dennis Gustafsson, 2026). Why sending changed voxels failed, how destruction became deterministic commands, what is state-synced and how late joins work.
- [GDC Plays Teardown with Dennis Gustafsson](https://www.youtube.com/watch?v=Z8QbY-xmbUQ) (Dennis Gustafsson (Tuxedo Labs), GDC, 2020, 5:30 on level design, 7:00 on stress). The creator on why buildings can stand on a sliver and what full destruction does to level design.
- [GDC 2009 - Day 5.4 - Those who seek Destruction, find Luke](https://www.gamedeveloper.com/design/gdc-2009---day-5-4---those-who-seek-destruction-find-luke) (Game Developer (reporting a talk by Luke Schneider, Volition), 2009). Notes on Red Faction: Guerrilla: stress, sound and camera shake, AI reactions and what multiplayer had to limit.
- [Destructible Environments in 'Control': Lessons in Procedural Destruction](https://gdcvault.com/play/1030643/Destructible-Environments-in-Control-Lessons) (Johannes Richter (Remedy), 2020). The content pipeline for a game full of breakable office. The summary is public.
- [Destruction Overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/destruction-overview) (Epic Games, 2026). Geometry collections, clusters, the connection graph and caching in Chaos.
- [Blast SDK Documentation](https://nvidia-omniverse.github.io/PhysX/blast/index.html) (NVIDIA, 2026). An open source library for chunk hierarchies, bonds and damage, with no tie to one physics engine.

Shipped games:

- **Teardown**: Make every object its own small voxel volume, draw it by marching rays inside its box, and keep a one-bit copy of the world for shadows. [GDC Plays Teardown with Dennis Gustafsson](https://www.youtube.com/watch?v=Z8QbY-xmbUQ)
- **Returnal**: Let each GPU particle run its own code and read its parent, then build tubes, voxel fog and breakable pieces out of the same particles. [Can We Do It with Particles?: VFX Learnings from 'Returnal'](https://www.youtube.com/watch?v=qbkb8ap7vts)
- **Rainbow Six Siege**: Send the small inputs that caused the damage, run a deterministic destruction system on each machine, and let the host put the damage that adds up into one order. [The Art of Destruction in Rainbow Six: Siege](https://www.youtube.com/watch?v=SjkQxowsL0I)
- **Control**: Tag every asset with what it is made of, let material rules in Houdini pre-break it into levels of chunks, and fill the smaller scales with particles and decals. [Destructible Environments in Control: Lessons in Procedural Destruction](https://www.youtube.com/watch?v=kODJsQGXanU)
