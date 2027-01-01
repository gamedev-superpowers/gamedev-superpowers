# Potentially visible sets (PVS)

Also called: PVS, precomputed visibility, Precomputed Visibility Volumes, visibility cells, Quake vis, portal flooding, Teller and Sequin, baked visibility, visibility sets, Occlusion Areas, offline visibility.

Work out offline which rooms can ever see which, then skip the rest with a lookup. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/potentially-visible-sets/

## Symptoms

- the frame cost barely drops when walking into a small closed room
- objects pop in at doorways or around corners
- everything vanishes when the camera leaves the playable area
- bake times grow to hours on large levels
- a newly added wall does not hide anything until the next bake

## Use it when

Indoor or occluder-heavy static levels where the CPU or GPU cannot afford runtime occlusion queries: mobile, standalone VR, older consoles, corridor shooters. Skip it for open worlds, procedural or destructible levels, and scenes where most occluders move.

## Not when

Don't bake a PVS for open worlds, procedural or destructible levels, or levels with moving walls, and don't bother when the engine's runtime occlusion already keeps frame time in budget. Desktop and console targets with GPU occlusion culling rarely need it; it matters for mobile, standalone VR and old hardware. First measure how much hidden geometry you actually draw. Never use a PVS as exact line of sight for gameplay.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- cell size and placement: set tightness against memory
- sealing and portals in the level: what the builder can prove hidden
- compression: storage per level
- bake time: how often it is rebuilt during work
- runtime tests after the set: overdraw that remains
- dynamic objects and doors: what a static set cannot know

## Shipping bar

What a shipped version does that a first working version leaves out: Visibility from each leaf is computed offline and stored as compressed bit vectors, levels are sealed and split with leaf count in mind to keep the sets small, and at run time only the leaves in the set of the camera's leaf are considered before frustum culling.

Signs of the first-try version, to look for in a render or a run:
- Frame time swings widely between open and closed views
- Data grows with the square of the room count
- Rooms vanish or appear at cell borders
- Geometry outside the sealed level is still processed

From [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html).

## Targets and checks

Log draw calls and triangle counts at 20 fixed camera positions with the PVS on and off: they should drop clearly at indoor positions and stay about the same in open spots. At each position compare a render with culling on against one with culling off; any object present only in the unculled image is a leak. Put the camera outside every cell (noclip, cutscene) and check it falls back to drawing everything. Record bake time and data size and compare them with your budget. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a conservative PVS for convex cells. Include the source cell and assume doors open. Clip possible sightlines from the entire source cell through portal chains. Reject only proven impossibilities. A missed ray sample proves nothing. Track cycles per path and keep alternative paths. Store compressed bit rows. At runtime keep an object if any cell its bounds touch is visible. Fall back to frustum tests outside coverage or with stale data. Rebuild after geometry edits and tint candidate cells for debugging.

- **Unity:** Unity's PVS is baked occlusion culling (Window > Rendering > Occlusion Culling): mark static occluders and occludees, limit the cells with Occlusion Areas, bake and check the visualization. It is deprecated since Unity 6.7 and hidden in new projects, so plan new work on GPU occlusion culling: enable the GPU Resident Drawer (Forward+ or Deferred+), then GPU Occlusion in the Universal Renderer; HDRP has a similar option.
- **Unreal:** Enable Precomputed Visibility in World Settings. Place Precomputed Visibility Volumes over playable space and build lighting; mainly worth it on low-end targets. Desktop and console rely on runtime occlusion queries by default.
- **Godot:** No baked PVS in Godot 4; it uses OccluderInstance3D occluders rasterised on the CPU with Embree at runtime. Godot 3.x had a Rooms and Portals system that filled a similar role.

## Traps

Letting the bake 'see' through tiny gaps and holes in level geometry, so whole areas stay visible. Cells that are too small, which blows up bake time and memory, or too big, which makes the set useless. Forgetting the camera can be in no cell (noclip, cutscenes, spectator) and drawing nothing. Treating the PVS as exact and using it for gameplay line of sight. Not rebaking after moving walls, so geometry pops in late.

## In VR

A baked PVS is one of the cheapest culling tools on standalone headsets like Quest, where runtime GPU queries cost frame time you do not have. Bake with the head height range and room-scale walking area in mind, and take the union of the rows for both eye positions, so both eyes cull the same objects. On PC VR and PSVR2 it still saves CPU draw-call time.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Visibility preprocessing for interactive walkthroughs](https://doi.org/10.1145/127719.122725) (Seth J. Teller, Carlo H. Séquin, 1991). Splits a building model into cells joined by portals and works out offline which cells can ever see which; the basis of PVS in Quake-era engines.
- [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html) (Michael Abrash, 1997). Why Quake moved from runtime clipping to a precomputed potentially visible set per BSP leaf, and the dead ends on the way there.
- [Quake Source Code Review: rendition](https://fabiensanglard.net/quakeSource/quakeSourceRendition.php) (Fabien Sanglard, 2009). Shows the PVS as a per-leaf bit vector, and why it is run-length compressed to fit 1996 PC memory.
- [PVS](https://developer.valvesoftware.com/wiki/PVS) (Valve, 2026). Defines the PVS in Source as a pre-compiled, approximate list of visleaves that might be visible from a location, with the console commands to inspect it.
- [Occlusion culling](https://docs.unity3d.com/6000.0/Documentation/Manual/OcclusionCulling.html) (Unity Technologies, 2024). Unity's baked occlusion culling: the scene is divided into cells, visibility between cells is baked, and cameras query it at runtime. Also says that it is deprecated since 6.7 and points to GPU occlusion culling.
- [Precomputed Visibility Volumes in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/precomputed-visibility-volumes-in-unreal-engine) (Epic Games, 2025). Unreal's precomputed visibility: volumes that cull actors by camera position using data built with the lighting bake.
- [Visibility and Occlusion Culling](https://dev.epicgames.com/documentation/en-us/unreal-engine/visibility-and-occlusion-culling-in-unreal-engine) (Epic Games, 2024). Where baked visibility sits among the other ways to cull.
  - Verified fact: The methods run in order of cost: distance, view frustum, precomputed visibility, dynamic occlusion.

Shipped games:

- **Quake**: After many runtime approaches failed to keep frame time steady, Quake precomputed which BSP leaves can see each other (the PVS) and draws only those. [Quake's Visible-Surface Determination (Graphics Programming Black Book, Ch. 64)](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-64.md)
- **Forza Motorsport 7**: Turn 10 ranked screen areas by where drivers look, put detail on corners and a few key views, kept texture values in a realistic range and dropped objects the track camera never saw or that were only a few pixels wide. [Art Direct for 100 MPH: Balancing Visuals with Performance for Forza Motorsport](https://www.youtube.com/watch?v=COqSiGFnK50)
- **Titanfall 2**: An offline tool renders what can be seen from each column of the map and counts screen pixels per texture level. At run time the game looks up the player's column and ranks what to load or drop. [Efficient Texture Streaming in Titanfall 2](https://www.youtube.com/watch?v=4BuvKotqpWo)
