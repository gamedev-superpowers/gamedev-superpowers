# Chunk streaming

Also called: world streaming, open world loading, level streaming, World Partition, streaming sources, additive scenes, infinite world, chunk loading, Minecraft chunks, load radius hysteresis, Data Layers, Level Streaming Volumes.

Load the world around the player. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/chunk-streaming/

## Symptoms

- startup gets slower as the world grows
- hitches when crossing area borders
- memory grows the further the player travels
- load/unload thrashing at a boundary

## Use it when

Use it when the world is too big for memory or takes too long to load in one go. A level that loads in two seconds does not need it. Plan for it early, because saves, AI and quests all have to handle places that are not loaded.

## Not when

Do not stream a world that loads in a couple of seconds or fits in memory on your lowest device: use one scene and a loading screen, because streaming makes saves, AI and quests handle places that are not loaded. Do not hand-write it in Unreal when World Partition covers the case. If the hitch comes from creating hundreds of objects in the frame a chunk arrives, smaller chunks do not fix it; spread the instantiation over frames. A freeze when a big texture or scene first loads is asset loading, so use async loading and preloading for that.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Top speed of the player: sets how long you have to load a chunk.
- Chunk size: small chunks mean more edges and more requests, and large ones mean more data at a time.
- Bytes for each chunk: the easiest place to win time when loading cannot keep up.
- Direction of travel: chunks ahead first, those at the side later.
- What can wait: fine textures and small props can load when the player slows down.
- Distant stand-in: a cheap version of the whole world hides what is not loaded.
- Main-thread time for each frame: creating the objects of a chunk has to be spread over frames.
- Gap between the load radius and the unload radius: too small a gap loads and frees the same chunk over and over.

## Shipping bar

What a shipped version does that a first working version leaves out: Marvel's Spider-Man worked out its budget from the player's speed: about 32 m/s over tiles 128 m wide. About nine tiles stay loaded. A diagonal move can call for five new ones, but only the three ahead are urgent, which leaves about 1.3 seconds for each. The team gave a tile 20 MB up front and moved another 20 MB of finer textures and props to a second load that runs when the player slows down. One low-detail version of the whole city is always in memory.

Signs of the first-try version, to look for in a render or a run:
- The player can outrun the loading at top speed
- A whole chunk is created in one frame
- Beyond the loaded area there is nothing to see
- The size of a chunk was never compared with the disk speed and the player's speed

Measured cost: Creating and removing objects takes 2 to 5 ms of the main thread in each 33 ms frame, spread out on purpose (PS4).

From [Marvel's Spider-Man: A Technical Postmortem](https://www.youtube.com/watch?v=KDhKyIZd3O8).

## Targets and checks

Log elapsed time from cold launch to the first controllable frame. Compare medians over five runs at the same spawn before and after, then double the distant content and check startup stays within 10%. Pace back and forth across a chunk border for 30 s and count loads per chunk: with separate load and unload radii each chunk should load once per real crossing, not every pace. Run a scripted straight path at your maximum vehicle speed and log frame time (no frame above 2x the median, and under 2 ms per frame spent adding chunks). Assert the chunk ahead is always loaded before the player reaches it. Run for 10 minutes and check the resident chunk count and memory stay flat. Edit a chunk, unload it, reload it, and assert the edit survived. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Split the world into equal chunks. Each time the player enters a new chunk, request every chunk inside the load radius, nearest first, and release those beyond a radius at least one chunk larger. Read files in the background, then spend at most 1 or 2 ms per frame adding finished chunks to the scene.

- **Unity:** Additive scenes with SceneManager.LoadSceneAsync / UnloadSceneAsync, or Addressables.LoadSceneAsync; set Application.backgroundLoadingPriority. Keep separate load and unload radii.
- **Unreal:** World Partition with streaming sources and per-grid Loading Range; Data Layers; HLOD for what is unloaded. Level Streaming Volumes for older setups.
- **Godot:** ResourceLoader.load_threaded_request() then load_threaded_get(); add/remove chunk scenes as children.

## Traps

Loading in the background, then creating five hundred objects in one frame, which still causes a hitch. Releasing a chunk before its changes are saved. Letting a fast vehicle outrun the loader; load further ahead in the direction of travel. Placing objects far from the origin in single precision, where they start to shake after a few kilometers.

## What survives eviction

Resolve the saved spawn before requesting the first ring. Hold movement until its ground and neighbors are live. Keep changes in a small table outside the scene, keyed by cell and a stable object ID within that cell. Record changes as they happen or capture them before eviction. Restore appearance, collisions and interaction flags before enabling the new instance, without replaying the action or its rewards. A session table works without a new disk format. If inventory persists on disk, save world changes with it to keep them consistent.

Deactivating every visited chunk still retains the world. Release distant instances and their handles. Ignore and release late results for cells no longer wanted. Budget both creation and teardown on the main thread. In Unity, Resources.LoadAsync requests an existing Resources prefab in the background but Instantiate still needs its own budget.

## In VR

A stall during a load is felt as the world freezing to the head. Loads must be fully async and leave headroom in the frame. For big transitions, fade to black or a static loading environment rather than hitching.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Zen of Streaming: Building and Loading 'Ghost of Tsushima'](https://gdcvault.com/play/1027205/Zen-of-Streaming-Building-and) (Adrian Bentley (Sucker Punch Productions), 2021). How Ghost of Tsushima moved to fine-grained world streaming, with the trade-offs in memory, disk use and load time.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 7 Resources and the File System). Background on files and resource management. Choose loading distances and frame budgets from the game's own measurements.
- [Resources.LoadAsync](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Resources.LoadAsync.html) (Unity). Request a Resources asset asynchronously and retrieve it from the completed ResourceRequest.
- [Streaming in Sunset Overdrive's Open World](https://gdcvault.com/play/1022268/Streaming-in-Sunset-Overdrive-s) (Elan Ruskin (Insomniac Games), 2015). A real move from levels to an open world: streaming layout, memory budgets and what went wrong.
- [Half Tile Offset Streaming World Grids](https://blog.demofox.org/2017/09/30/half-tile-offset-streaming-world-grids/) (Alan Wolfe, 2017). A neat trick that reduces how many tiles you must keep loaded around the player.
  - Verified fact: Centering a 2x2 loaded window on the nearest tile corner (half-tile offset) covers at least 0.5 tile radius in every direction with 4 tiles instead of a 3x3 (9-tile) grid.
  - Verified fact: Store mutable world state (chests, doors, cleared camps) in a persistent delta store keyed by stable world/chunk IDs rather than on live chunk instances, and apply deltas on reload.
- [Unreal Engine Game Optimization on a Budget](https://tomlooman.com/unreal-engine-optimization-talk/) (Tom Looman, 2022). The level streaming section argues for planning sublevels early and shows that hidden or unloaded levels cut occlusion cost as well as memory. Mentions `bShouldBeVisible` to keep a level loaded but out of rendering.
- [LZ4: benchmarks](https://github.com/lz4/lz4) (Yann Collet and contributors, 2026). One table with ratio and decompression speed for LZ4, Zstd and zlib on the same data: the trade-off to look at before choosing how to pack chunks.
- [Marvel's Spider-Man: A Technical Postmortem](https://www.youtube.com/watch?v=KDhKyIZd3O8) (Elan Ruskin (Insomniac Games), 2019, Minutes 2 to 4 on the frame, 14 to 22 on streaming, 30 to 34 on distant buildings). The arithmetic from player speed to megabytes for each tile, and what the team moved out of the urgent load.

Shipped games:

- **V Rising**: Adopting ECS early let a small team ship a persistent open world with thousands of interactive objects on PC and PS5. [V Rising: Behind the vampire realm built on 1,600 ECS systems](https://unity.com/resources/stunlock-studios-v-rising)
- **Subnautica**: Unknown Worlds used Addressables to reorganize memory management across two games. Consider which assets a player needs immediately and which can be loaded as they approach a new region. [Five platforms, 6M+ copies: Creating the undersea world of Subnautica](https://create.unity.com/subnautica-case-study)
- **Marvel's Spider-Man**: Fitting a dense Manhattan on disc and streaming it at web-swinging speed required rethinking asset counts, streaming and lighting. ['Marvel's Spider-Man': A Technical Postmortem](https://gdcvault.com/play/1026496)
- **Ghost of Tsushima**: Moving to fine-grained streaming made a seamless open world with fast loads possible, with clear trade-offs in build and runtime complexity. [Zen of Streaming: Building and Loading 'Ghost of Tsushima'](https://gdcvault.com/play/1027205/Zen-of-Streaming-Building-and)
- **Horizon Zero Dawn**: Artist-authored placement rules evaluated on the GPU around the player generate dense, deterministic vegetation and props from streamed 2D maps. [GPU-Based Run-Time Procedural Placement in 'Horizon: Zero Dawn'](https://www.gdcvault.com/play/1024120/GPU-Based-Run-Time-Procedural)
- **Minecraft**: Read several slow noise fields per position, turn them into terrain shape through editable spline points, and let 3D noise add overhangs and caves on top. [Reinventing Minecraft world generation](https://www.youtube.com/watch?v=ob3VwY4JyzE)
