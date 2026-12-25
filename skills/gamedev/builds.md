# Build it from scratch

Projects that teach a piece of game technology by building it, in learning order. Each guide is a sequence of steps, and each step says what to build, how to check it works, which lessons cover it and which sources teach it best. Use one when the user wants to build or learn a raycaster, rasterizer, ray tracer, physics engine or similar from first principles, not to add a feature to an existing game.

1. **Find where the project is.** Match the existing code to a step instead of starting at step 1.
2. **Build the smallest version that passes the step's check**, run the check, then move on.
3. **Teach when the user is learning.** Explain the idea behind each step in a sentence before the code, and offer to let them write the next step themselves.

## Guides

| Guide | Level | What it is |
| --- | --- | --- |
| [A game loop and a tiny arcade game](builds/game-loop-arcade.md) | beginner | build the loop, input, collision and juice of a Breakout-style game with no engine |
| [A platformer that feels great](builds/platformer-that-feels-great.md) | beginner | tune movement, jump forgiveness and camera until a plain box feels good to control |
| [A Wolfenstein-style raycaster](builds/wolfenstein-raycaster.md) | intermediate | 3D corridors from a 2D grid, one ray per screen column |
| [A software rasterizer](builds/software-rasterizer.md) | intermediate | draw 3D triangles yourself, pixel by pixel, with no graphics API |
| [A ray tracer and path tracer](builds/ray-tracer.md) | intermediate | light bouncing around a scene, by following rays backward from the camera |
| [An SDF raymarcher](builds/sdf-raymarcher.md) | intermediate | a whole 3D scene from one distance function in a fragment shader |
| [A procedural world](builds/procedural-world.md) | intermediate | noise terrain, endless chunks, dungeons and tile-constraint levels from a seed |
| [A 2D physics engine](builds/2d-physics-engine.md) | advanced | integrators, collision, impulses and joints, written from scratch |
| [Networked multiplayer with prediction and rollback](builds/networked-multiplayer.md) | advanced | a game that stays responsive at 150 ms ping, with an optional rollback mode |
| [A GPU particle system and simulation in WebGPU](builds/gpu-particles-webgpu.md) | advanced | a million particles updated by compute shaders, with neighbor search |
| [Capstone: 3D where it shouldn't run](builds/3d-where-it-shouldnt-run.md) | advanced | render a scene offline, squeeze it into a tile budget and play it back on tiny hardware |

## People who teach by building

- [Inigo Quilez](https://iquilezles.org/): Writes short, dense articles on computer graphics maths with working shader code and pictures, and builds the shapes and scenes in the articles. Best for raymarching, signed distance functions, procedural noise, shader art.
- [Sebastian Lague](https://www.youtube.com/@SebastianLague): Builds a technique from an empty project on camera in the 'Coding Adventure' videos, and shows the mistakes along the way. Best for ray tracing and marching, fluid simulation, procedural terrain.
- [Fabien Sanglard](https://fabiensanglard.net/): Reads and explains the source code and hardware of shipped games, and wrote a book on the Wolfenstein 3D engine. Best for how classic engines worked, raycasting, software rendering history.
- [Dmitry Sokolov (tinyrenderer)](https://github.com/ssloy/tinyrenderer): Teaches the graphics pipeline by having you write a renderer in about 500 lines with no libraries. Best for software rasterizers, shaders from first principles.
- [Casey Muratori (Handmade Hero)](https://guide.handmadehero.org/): Wrote a complete game with no libraries in recorded episodes, with an episode guide, and teaches performance-aware programming in a separate course. Best for engine fundamentals, platform layers, performance-aware code.
- [Glenn Fiedler (Gaffer On Games)](https://gafferongames.com/): Writes careful articles with code on game loops, physics integration and network state, each built on the one before. Best for fixed timestep, integrators, networked physics, snapshot interpolation.
- [Amit Patel (Red Blob Games)](https://www.redblobgames.com/): Writes interactive pages where you drag the parameters and see the result, on maps, grids, pathfinding and noise. Best for procedural maps, grids, pathfinding, algorithm intuition.
- [Peter Shirley (Ray Tracing in One Weekend)](https://raytracing.github.io/): A three-book series that builds a path tracer step by step, with each step ending in an image you can compare. Best for path tracing, sampling, learning rendering by building.
- [Matthias Müller (Ten Minute Physics)](https://matthias-research.github.io/pages/tenMinutePhysics/): Short lessons with runnable web demos on simulation, written by a researcher in real-time physics. Best for position-based dynamics, cloth, fluids, soft bodies.
- [Erin Catto (Box2D)](https://box2d.org/): Publishes the slides, articles and source code of the most used 2D physics engine, with the reasoning behind each solver choice. Best for rigid body solvers, constraints, collision, physics engine design.
- [Gabriel Gambetta](https://www.gabrielgambetta.com/): Explains client-server game networking with small interactive demos, one idea per page. Best for client prediction, entity interpolation, lag compensation.
- [Bob Nystrom (Game Programming Patterns)](https://gameprogrammingpatterns.com/): Wrote a free online book on the code patterns that real games use, each with a problem, an example and the cost of the pattern. His other free book builds two programming language interpreters. Best for game architecture, game loop, object pools, state machines, procedural dungeons.
- [Freya Holmér](https://acegikmo.com/): Explains maths for games with custom animations, for example in the videos on Bézier curves and the continuity of splines. Best for curves and splines, vector maths, shader maths.
- [Acerola](https://www.youtube.com/@Acerola_t): A graphics programmer who explains shader and rendering techniques in videos and shows the code, including a video on how a blur runs in microseconds. Best for post-processing, shaders, graphics performance.
- [Masahiro Sakurai (Masahiro Sakurai on Creating Games)](https://www.youtube.com/@sora_sakurai_en): The director of Kirby and Smash Bros. talks about design and development decisions from those games in short, subtitled videos. Best for game design, feel, scope and production.
- [SIGGRAPH: Advances in Real-Time Rendering in Games](https://advances.realtimerendering.com/): A yearly course where studios present the rendering techniques of their shipped games, with slides collected on one site. Best for production rendering techniques, clouds, global illumination, character rendering.
- [GDC Vault](https://gdcvault.com/): An archive of talks from the Game Developers Conference, many of them postmortems and technical deep dives from the developers themselves. Best for postmortems, netcode, animation, AI, tools, design talks.
- [NESdev Wiki](https://www.nesdev.org/wiki/Nesdev_Wiki): A community reference for the NES hardware with pages on the graphics chip, memory, mappers and programming guides. Best for NES and Famicom hardware, retro constraints, tile graphics.
- [WebGPU Fundamentals](https://webgpufundamentals.org/): A free course that teaches WebGPU from first principles with live examples, including compute shaders. Best for WebGPU, WGSL, compute shaders.
- [Scratchapixel](https://www.scratchapixel.com/): A free online book that derives the maths and the code of rasterization and ray tracing from the ground up. Best for rasterization, ray tracing, perspective, interpolation.
