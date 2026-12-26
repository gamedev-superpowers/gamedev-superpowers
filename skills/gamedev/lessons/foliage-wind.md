# Foliage wind animation

Also called: vertex wind, WPO wind, World Position Offset wind, Pivot Painter, Pivot Painter 2, SpeedTree wind, main bending, detail bending, vegetation animation, tree sway, leaf flutter, Wind Zone.

Bend trunk, branches and leaves in the vertex shader, one layer at a time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/foliage-wind/

## Symptoms

- trees look stiff and dead
- all the trees sway in sync
- branches stretch or leaves detach when the wind is strong
- the shadows of the trees do not move with the leaves
- foliage smears or ghosts with temporal anti-aliasing

## Use it when

Use it for trees, bushes, vines, banners and grass: any plant repeated hundreds of times. It costs a handful of vertex instructions and works with instancing. Do not run all three layers on distant or low-poly trees. Past roughly 50 to 80 m (a starting value) leaf flutter is sub-pixel noise, so drop it, and at the billboard switch use one sine lean or none. Do not use shader wind when the wind must push the player, a rope or a physics object, because the CPU never sees the result; keep a CPU wind field for gameplay and feed the shader from it, as Ghost of Tsushima does with wind volumes. On Nanite meshes in Unreal, WPO wind forces conservative culling bounds, so use Nanite skinning or budget for it.

## Not when

Do not build a three-layer wind system for a game whose trees are few, far away or low-poly: one sine lean about the root with a per-instance phase is enough and nobody will miss the rest. Do not use vertex wind where the wind has to touch gameplay, ropes or physics; keep a CPU wind field and sample it. For hero trees, use SpeedTree or Pivot Painter data instead of hand-painting weights. If you are on Nanite meshes in Unreal, WPO wind has a real culling cost, so look at Nanite skinning first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- wind direction and strength over time: whether gusts are visible crossing the scene
- trunk, branch and leaf amplitudes: which scale of motion dominates
- per-plant and per-branch phase: whether neighbors move in lockstep
- bend axis and length preservation: whether plants rotate from their pivots or stretch
- interaction displacement: whether characters push grass and branches
- coverage: which plants, LODs and impostors move at all
- shadow and motion vector passes: whether they use the same displaced position

## Shipping bar

What a shipped version does that a first working version leaves out: Grass, bushes, trees and most tree impostors read one wind, whose strength varies with scrolling noise so that gusts can be seen travelling. Trees bend on a three-level branch hierarchy in the vertex shader with a phase hashed from position, and a displacement buffer around the camera lets the player push grass and branches aside.

Signs of the first-try version, to look for in a render or a run:
- Every plant sways in the same phase
- Grass moves while trees or distant trees stand still
- The player walks through branches that do not react
- Leaves wobble while the branch under them stays rigid

From [Blowing from the West: Simulating Wind in 'Ghost of Tsushima'](https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating).

## Targets and checks

With only the trunk layer on, print the distance of every vertex from the root before and after bending for wind strengths from 0 to the maximum: the ratio must stay within 1 percent of 1.0, and the trunk base must not move at all. With only the branch layer on, do the same for the distance to each branch's pivot. With both on, the gap between a branch's first vertices and the trunk must stay closed. Place 100 instances in one wind and log the top-vertex offsets: their standard deviation must be well above zero, or the trees are in sync. Turn on the motion-vector buffer and the shadow map: leaves must show non-zero vectors and the shadow must move with them, with no ghost trail behind the leaves under temporal anti-aliasing. Fly the camera to the screen edge with the wind at maximum and confirm no tree pops out of view. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write one vertex function with three layers and read the weights from the mesh: vertex color R = height weight (0 at the root, 1 at the top), G = per-leaf phase, B = leaf weight; UV1 or a baked texture = branch pivot. Apply them in this order. Branch: rotate about its rest pivot by sin(time*1.1 + phase + branchPhase) * 0.25 rad * strength. Trunk: add windDir * strength * h^2 * 0.5 m to every vertex, branches included, then rescale the vertex to the distance from the root it had before this step. Leaf: add normal * sin(time*4 + leafPhase) * 0.03 m * leafWeight. Phase = hash of the instance origin. Strength (0 to 1) = global wind * a gust texture at worldXZ*0.02 - windDir*time*0.05. Evaluate the same function in the shadow pass, and with last frame's time and wind in the motion-vector pass. Debug view: layer weights as RGB.

- **Unity:** Imported SpeedTree assets (.st, .st9) and Terrain trees bend with a Wind Zone component (Directional mode for global wind, Main for strength, Turbulence for random variation); Spherical mode is for local effects. URP ships SpeedTree shaders, and Shader Graph has SpeedTree 8 sub graphs. For your own foliage build the sway in Shader Graph's Vertex Position and set wind from one script with a Global-scope property (Shader.SetGlobalVector, SetGlobalTexture). Give the material motion vectors via Additional Motion Vectors; Time-Based only works if the animation uses parameters that do not change between frames, so a gust parameter that changes every frame needs the Custom option.
- **Unreal:** In the material, drive World Position Offset. Pivot Painter 2.0 (a 3ds Max script, export textures with no mipmaps, sRGB off, Nearest) feeds the PivotPainter2FoliageShader material function, which exposes four Wind Settings, one per hierarchy depth; share one master material instance so only the needed levels run. Set Max WPO Displacement or the foliage is culled wrongly. A Material Parameter Collection is the usual place for global wind direction and strength. For Nanite foliage, the Nanite Foliage project setting, Nanite Skinning and the experimental Dynamic Wind plugin replace WPO; Epic marks both as Experimental in 5.9 and warns about shipping with them.
- **Godot:** No built-in foliage wind. Write a spatial shader: in vertex() read the painted weights from COLOR, UV2 or a texture and move VERTEX; use NODE_POSITION_WORLD (or INSTANCE_CUSTOM for MultiMesh) for the per-instance phase. Declare wind as global uniforms (Project Settings > Shader Globals) and change them with RenderingServer.global_shader_parameter_set so every material updates at once. The shadow pass runs the same vertex() function, so shadows follow the motion. Set GeometryInstance3D.custom_aabb larger than the mesh so swaying leaves are not culled early.

## Traps

Using the same world-time sine for every instance, so the whole forest pulses in sync like a carpet; derive the phase from the instance origin, not from the vertex. Displacing along the wind without a limit or a length fix, so the top of the tree stretches like rubber (Crysis rescales the bent position back to the original length). Letting the importer damage baked data: vertex colors, pivot textures and bounds must be linear, uncompressed, nearest-filtered and without mipmaps, as the Pivot Painter docs require. Animating the main pass only, so shadows stay still and temporal anti-aliasing smears leaves; run the same function in the shadow caster and motion-vector passes. Forgetting the bounds: swaying vertices leave the mesh's bounding box and the tree pops at the screen edge, so pad the bounds (Unreal Max WPO Displacement). Bending a billboard or LOD1 mesh with different code, so the tree jumps at the switch.

## Variants

Ways to move foliage in the wind, from the cheapest to the most authored.

- **Whole-object sway** (classic): One sine lean of the entire instance about its root, with a per-instance phase. Cost: A few instructions per vertex.. Good: Dirt cheap and enough for distant trees, prototypes and low-poly styles.. Watch out: Everything moves as one rigid piece; leaves never flutter..
- **Painted vertex-color layers** (2007): Main bending from height and a wind vector plus detail bending from weights painted in vertex colors (edge stiffness, per-leaf phase, leaf stiffness). Cost: Tens of vertex instructions, no extra textures.. Good: Layered motion with only the mesh as data, and it runs on instancing.. Watch out: Weights must be painted per asset; branches cannot rotate about a real joint..
- **Authored wind packages (SpeedTree)** (2000s): Wind weights, noise offsets and gust state authored in the modeler and exported with the tree; a noise texture gives rolling wind. Cost: Moderate vertex shader plus a small CPU state update.. Good: Artist-tunable per tree and used in many shipped games.. Watch out: Tied to the SpeedTree export and its shaders..
- **Baked pivot hierarchy (Pivot Painter)** (2010s): Each branch and leaf piece stores its pivot, axis and hierarchy depth in textures, so every level rotates about its true joint. Cost: A few texture fetches and one pass per hierarchy level, up to four.. Good: Believable branch motion on any modeled tree; thousands of sub-objects.. Watch out: Needs the 3ds Max export and exact import settings; costly with every level on..
- **Skinned wind (Nanite Skinning)** (UE 5.x): Wind drives a bone hierarchy and the foliage is skinned, so culling bounds come from the skinning matrices instead of a worst-case WPO bound. Cost: Epic quotes about 0.1 ms on the GPU for 100,000 bones.. Good: Keeps Nanite's tight culling and fixed-function rasterizer.. Watch out: Unreal-only, needs bone data per mesh, and parts of the Nanite Foliage stack are experimental..

## In VR

Both eyes must see the same wind, so use one shared clock and global parameters, never per-eye time. High-frequency leaf flutter shimmers and aliases more in a headset: fade the leaf layer out earlier (try 20 to 30 m) and keep the motion slow and low in amplitude.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Chapter 16. Vegetation Procedural Animation and Shading in Crysis](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis) (Tiago Sousa (Crytek), 2007). The clearest short account of layered vertex wind: main bending from height and a wind vector, detail bending from painted vertex colors, triangle-wave approximations of sine, and the length-preserving rescale. Includes the shader listings.
- [Pivot Painter Tool 2.0 in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/pivot-painter-tool-2-0-in-unreal-engine) (Epic Games, 2026). How per-branch pivots, axes and hierarchy depth are baked into textures, the import settings that keep the data intact (no mipmaps, sRGB off, nearest filter), the four wind levels in the foliage material function, and the optimization advice.
- [Nanite Foliage](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-foliage) (Epic Games, 2026). Why WPO wind is a poor match for Nanite (conservative cluster bounds, extra programmable raster bins) and the alternative: wind through a bone hierarchy with Nanite Skinning and the experimental Dynamic Wind plugin.
- [Wind overview (SpeedTree Runtime SDK)](https://docs.unity3d.com/speedtree-runtime-sdk/manual/wind-overview.html) (SpeedTree (Unity Technologies), 2026). How a shipping middleware does it: per-vertex wind weights and noise offsets, a rolling-wind noise texture, and a small CPU state machine that uploads a few control variables to a constant buffer.
- [Games wind (SpeedTree Modeler)](https://docs.unity3d.com/speedtree-modeler/manual/wind-games.html) (SpeedTree (Unity Technologies), 2026). The wind controls artists tune: constant strength, gust frequency, and the rule that shared motion should be slower than branch motion, which should be slower than leaf motion.
- [Blowing from the West: Simulating Wind in 'Ghost of Tsushima'](https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating) (Bill Rockenbeck (Sucker Punch), 2021). A wind field that drives cloth, particles and millions of grass blades at game scale. Only the abstract is public; the Game Developer write-up below summarizes the wind-volume idea.
- [Using vorticles to simulate wind in Ghost of Tsushima](https://gamedeveloper.com/design/using-vorticles-to-simulate-wind-in-i-ghost-of-tsushima-i-) (Game Developer staff, 2021). A readable summary of the talk: heuristics over fluid dynamics, a single authored wind vector outside the Guiding Wind, and small wind volumes (circular vortices and linear gusts) for local swirl.
- [Built-in shader support for motion vectors in URP](https://docs.unity3d.com/Manual/urp/features/motion-vectors-shader-support.html) (Unity Technologies, 2026). Shader Graph vertex animation gets motion vectors only through the Additional Motion Vectors setting (Time-Based or Custom), and Time-Based breaks if the animation depends on parameters that change between frames.
- [Shading language: global uniforms](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/shading_language.html#global-uniforms) (Godot Engine contributors, 2026). Global uniforms let one script set the wind direction and strength for every material; the reference also lists the spatial vertex built-ins you read the painted weights from.

Shipped games:

- **Ghost of Tsushima**: The wind is mostly one vector toward the goal, its strength varied by Perlin noise, with no fluid simulation. The vertex shader bends each tree on three levels of branches, using branch end points stored in the vertices and a phase taken from each branch's position so neighbors do not sway in step. [Blowing from the West: Simulating Wind in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=d61_o4CGQd8)
- **Sea of Thieves**: Write a few art rules early (painted surfaces without fine noise, a world that never stops moving, nothing that looks new) and hold every new material and object against them. [Visual Adventures on Sea of Thieves](https://www.youtube.com/watch?v=BzppoQTG3m0)
- **God of War (2018)**: A small 3D grid of wind vectors follows the camera, weapons and effects push into it, and each plant sways toward that wind on a damped spring. A plain ambient wind supplies the large, far-reaching flow. [Interactive Wind and Vegetation in 'God of War'](https://www.youtube.com/watch?v=MKX45_riWQA)
