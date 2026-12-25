# Conveyor belts

Also called: conveyor belt, transport belt, belt optimization, transport line, factory game, automation game, inserter, splitter, item transport, logistics.

Store the gaps between items, not where each one is. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/conveyor-belts/

## Symptoms

- the frame rate drops as the factory grows
- items overlap or pass through each other on belts
- items jump at the joint between two belt tiles
- items disappear or double when a belt is edited
- inserters stop picking up for no reason
- the splitter favors one output
- multiplayer desyncs after building belts
- belts behave differently after loading a save
- long conveyors use too much server bandwidth

## Use it when

Factory and automation games, sorting and assembly puzzles, anything with hundreds or thousands of items on fixed tracks. With a few dozen items, or items that players push, throw and pile up, give each one its own position and use a path follower or physics. The bookkeeping would not pay for itself.

## Not when

Do not build gap compression for a few dozen items or for items that physics moves freely. Do not mix float positions into a lockstep simulation. Do not thread the belt update before profiling it. Do not hand items between lines inside parallel jobs without a fixed merge order.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- line length: cost of hand-offs against cost of finding an item
- item spacing: throughput and how full a belt looks
- integer distance units: determinism and exact packing
- tick rate and drawing interpolation: smoothness at high belt speed
- splitter and side-load priority: what players can build with them
- sleeping inserters and machines: the cost of an idle factory
- threads over independent groups: speed against ordering bugs
- drawing with instances, detail levels and culling: cost of items on screen
- network model, lockstep inputs or server deltas: bandwidth and join time
- items stacked per slot: more throughput without more moving things

## Shipping bar

What a shipped version does that a first working version leaves out: Adjacent tiles merge into long lines, a blocked line remembers where its open gap is, idle inserters sleep until an item arrives, and threaded belt work runs in groups that cannot affect each other, with wake-ups applied in a fixed order.

Signs of the first-try version, to look for in a render or a run:
- Tick time grows with every item on a belt, even on belts that just flow
- A splitter or merge behaves differently after a reload
- Zooming out drops the frame rate

Measured cost: Factorio reported belt update time falling from 4 ms to 1.6 ms on belt-heavy bases producing 10k science per minute, after running independent groups on threads.

From [Friday Facts #364 - 1.1 stable](https://factorio.com/blog/post/fff-364).

## Targets and checks

Count items entering, on and leaving a closed loop over many ticks: the total must not change. Compare the gap version with a naive per-item version on random layouts, position by position. Time one tick with 20,000 items, flowing and blocked. Run the same inputs twice and compare a hash of the state every few hundred ticks. Save, load and compare again. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Model each belt lane as a transport line that spans as many tiles as possible and holds its items in order with integer gaps between them. Each tick, shrink the first non-zero gap by the belt speed, pass any distance it could not use on to the next open gap, grow the gap at the entrance by the total and cache the index. Break lines only at splitters, side loads and a maximum length. Resolve splitters and merges in a fixed order by stable ids, with splitters alternating outputs. Let inserters and machines register on a line and sleep until something arrives. Use integers and a fixed iteration order so replays and peers match. Draw only visible lines by walking their gaps, interpolating between ticks. Add a debug view of line ids, gaps and sleeping entities.

- **Unity:** Simulate lines in plain arrays on the fixed update, apart from GameObjects, and draw the visible items with Graphics.RenderMeshInstanced, in batches, because one call takes 511 instances by default.
- **Unreal:** Keep lines in your own structs and draw items as instances of an Instanced Static Mesh Component, not as one actor per item.
- **Godot:** Run the lines in _physics_process over packed arrays and draw items with MultiMeshInstance2D or MultiMeshInstance3D; move hot loops to C# or GDExtension if the profiler says so.

## Traps

Making every item an object with its own collider. Dropping the rest of a tick's movement when the front item closes its gap, so the items behind lag. Storing positions as floats that drift apart between machines. Searching a packed line from the front on every tick. Breaking a line at every tile, so most of the time goes into hand-offs. Updating two belts that feed one in whatever order they were built, so a loaded save behaves differently. Letting worker threads wake machines directly. Drawing every item while the camera is zoomed far out.

## In VR

If players can reach a belt, turn a grabbed item into a real object, take it out of its line and merge the gaps. Instance the meshes and use simpler ones far away, since both eyes draw every item.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Friday Facts #176 - Belts optimization for 0.15](https://factorio.com/blog/post/fff-176) (Wube Software, 2017). The gap representation explained with pictures, including blocked belts, inserters and merged lines.
- [Friday Facts #364 - 1.1 stable](https://factorio.com/blog/post/fff-364) (Wube Software, The part on multithreading transport belts). Putting belts on threads without desyncs, and the sleeping inserter that got in the way.
- [Friday Facts #82](https://factorio.com/blog/post/fff-82) (Wube Software, The part on optimizing transport belts). The step before: items stop being entities with collision boxes and ride on rails.
- [Friday Facts #199 - The story of tile transitions](https://factorio.com/blog/post/fff-199) (Wube Software, 2017, Transport belt optimisations). What the gap rewrite measured once it was merged.
- [Friday Facts #231 - Belt compression & Crash log uploading](https://factorio.com/blog/post/fff-231) (Wube Software, Belt compression). A design call that sits on top of the data: who may squeeze an item into a belt.
- [shapez.io: belt_path.js](https://raw.githubusercontent.com/tobspr-games/shapez.io/master/src/js/game/belt_path.js) (Tobias Springer). A shipped factory game's belt as one list of items and distances, readable in full.
- [Satisfactory: Network Optimizations](https://gamedeveloper.com/programming/satisfactory-network-optimizations) (Coffee Stain developer). The other network choice, and how conveyor updates were cut to a few bytes.
