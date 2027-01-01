# Grass rendering and interaction

Also called: GPU grass, instanced grass, procedural grass, grass blades, grass shader, interactive grass, grass trample, foliage renderer, Landscape Grass, Terrain details.

Draw a field of blades from tiny instanced data, thin it with distance, bend it with wind and feet. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/grass-rendering/

## Symptoms

- my grass looks flat and fake from the ground
- grass costs too many milliseconds
- grass disappears or turns see-through in the distance
- i want the player to leave a trail in the grass
- grass blades vanish when seen edge-on

## Use it when

Use it for walkable fields where the player sees silhouettes up close: third-person and first-person games, stealth grass, wind-blown meadows. Do not use per-blade grass for isometric, top-down or far-camera games, or on weak mobile GPUs: textured ground plus instanced clump meshes or cross-quad cards looks the same at that distance and costs a fraction. For very short lawns seen at grazing angles, a fragment-shader approach (Habel et al., 2007) avoids geometry entirely. Do not make grass the thing gameplay depends on: if hiding in grass matters, keep a separate low-resolution coverage map for the AI, because culled blades do not exist.

## Not when

Do not draw per-blade grass in a top-down, isometric or far-camera game: ground texture plus instanced clumps looks identical and costs a fraction. On weak mobile GPUs or an integrated GPU, cap yourself to terrain details or cross-quad cards. If grass never moves or the player never walks through it, skip trample and interaction entirely. And do not tie gameplay to blade visibility; keep a coverage map for stealth.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- blade density and draw distance: how full the field reads, against vertex and overdraw cost
- vertices per blade near and far: silhouette smoothness against vertex cost
- clumping: whether height, facing and color vary in patches or evenly
- wind noise scale, speed and per-blade phase: whether gusts travel or everything nods together
- blade shading normal, gloss by distance and base-to-tip color: depth near, glitter far
- far representation: what the ground shows where blades stop
- shadows: what grounds the field without drawing every blade into the shadow map

## Shipping bar

What a shipped version does that a first working version leaves out: Blades are individual curves culled per tile on the GPU and drawn indirectly, with fewer vertices and fewer blades in far tiles and a blend between the two levels. Blades gather in clumps that share height and facing, a scrolled noise field moves gusts across them with a different phase on each blade, edge-on blades are thickened, the color darkens toward the root, and far away the normals move toward the clump's and gloss drops before the ground texture takes over.

Signs of the first-try version, to look for in a render or a run:
- The field looks like an even lawn or golf turf
- Distant grass glitters or breaks into noise
- Blades appear or vanish in a visible line as the camera moves
- The whole field bends in one phase

Measured cost: Ghost of Tsushima on PS4: just over one million blades considered, about 83,000 drawn, about 2.5 ms.

From [Procedural Grass in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=Ibe1JBF5i5Y).

## Targets and checks

Print blades after culling, vertices drawn and draw calls per frame: the draw count should stay in the single digits and blades should fall as the camera rises or looks at the sky. Capture the GPU time for the grass passes at the target resolution and set a budget (start with 1.5 to 3 ms for the whole field on your lowest target); halve the density and the time should drop roughly in proportion, or overdraw is the real cost. Stand still and screenshot twice: the pixel difference with wind off must be zero (no random flicker). Walk a circle in the field, then check the trample texture: the trail should fade over the chosen half-life and not swim when you move. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build blades as instanced ribbons. One blade mesh with 7 vertices, vertex color = (t along blade, side -1/+1). Per blade: position, yaw, height 0.4-0.9 m, width 0.02-0.04 m, bend, hash. Vertex shader evaluates a cubic Bezier from root to tip and offsets by side * width. A compute shader runs per tile: candidate position from a hash of the cell, frustum test, keep if hash01 < densityAtDistance(d) (1.0 up to 10 m falling to 0.1 at 60 m, stable per blade), width *= min(1/density, 4), then append. Trample: a 64 m top-down render texture (512 px, RG16F) centred on the player, snapped to texels, decaying by half every 3 s; the blade bends by trample.xy * t^2. Debug view: blade count, color by LOD, the trample texture.

- **Unity:** Terrain detail painting is the built-in path: Add Detail Mesh with Use GPU Instancing is the recommended mode and works in every render pipeline; Grass mesh and Grass Texture modes get Wind Settings for Grass (Speed, Size, Bending) from Terrain Settings, plus Detail Distance and Detail Density Scale. For per-blade grass use a compute shader and Graphics.RenderPrimitivesIndirect (or the older Graphics.DrawProceduralIndirect that Rademan's repo uses) with an append buffer; the GPU Resident Drawer (Forward+ or Deferred+ in URP) instances ordinary GameObjects but is not a blade generator. Trample: an orthographic camera or a renderer feature writes the push texture.
- **Unreal:** Landscape Grass Type assets with Grass Varieties, fed by the Landscape Grass Output node in the landscape material, generate hierarchical instances per landscape component. Use the PerInstanceFadeAmount material node together with the variety's start and end cull distances, and the Grass Density setting for scalability. Interaction: a SceneCapture top-down or a Niagara system writing into a render target, sampled by the grass material's World Position Offset (the Kodeco tutorial shows the vector field). For millions of blades with custom culling, a Niagara GPU system or the PCG framework with Runtime Generation is the modern route.
- **Godot:** No built-in grass. Use one MultiMeshInstance3D per tile (positions from the CPU, or computed in the vertex shader from INSTANCE_ID) so tiles are culled and LOD-switched as a unit; set visible_instance_count for density and GeometryInstance3D visibility_range_begin, visibility_range_end and visibility_range_fade_mode for distance fade. Wind and trample come from global uniforms and a texture from a top-down SubViewport. For blade-level culling on the GPU, create the MultiMesh with RenderingServer.multimesh_allocate_data(..., use_indirect = true), fill its buffer from a RenderingDevice compute pass (multimesh_get_buffer_rd_rid) and write the surviving count into the command buffer (multimesh_get_command_buffer_rd_rid). Without that, expect per-tile culling only.

## Traps

Choosing survivors with a fresh random number every frame, so the field shimmers; use a hash of the blade so the same blades stay. Thinning blades with distance without widening the rest, so the far field turns see-through. Storing every blade in memory: Rademan's struct is about 72 bytes per blade, so a million naive blades is 72 MB; generate them per frame and pack the data. Giving grass full shadow casting, which the Godot port reports as a very high performance cost; fake the shadow with darker roots and a terrain-color blend instead. Leaving glossy specular on thin moving blades, which shimmers; blend the blade normal toward the terrain normal with distance. Centering the trample texture on the player without snapping to texels, so trails swim as the player moves.

## Variants

Ways to draw grass, from the cheapest to the most detailed.

- **Textured ground and cross-quad cards** (classic): Grass is a texture on the terrain plus patches of alpha-tested quads, often crossed or billboarded. Cost: Very low geometry, but overdraw grows with density.. Good: Runs on anything; fine when seen from a distance.. Watch out: Flat from the side, popping when cards turn, hard alpha edges..
- **Fragment-shader slices** (2007): Implicit billboards ray-traced front to back in a fragment shader, with texture-driven wind and turbulence. Cost: Depends on pixels covered, not on grass density or terrain size.. Good: Parallax and occlusion for short dense lawns, easy to add as a material.. Watch out: Suits short grass at grazing angles; tall individual blades are out of reach..
- **Tessellated geometry blades** (2013): Each blade is real geometry; the tessellation shader adds detail and LOD. Cost: Hardware tessellation cost, plus instancing for patches.. Good: Whole fields as geometry with correct parallax.. Watch out: Tessellation is a poor fit on many modern GPUs and platforms..
- **Blades with physics and culling** (2017): Blades on any 3D surface with a spring-like model for wind, gravity, recovery and collision spheres; culling by orientation, distance and occlusion. Cost: Physical model under 1 ms in the paper's scenes; the culling removes roughly three quarters of the blades.. Good: Real interaction and natural density at the same time.. Watch out: More moving parts: patches, indirect draws, a physics pass..
- **GPU-generated procedural blades** (2021): A compute shader generates and culls the blades each frame; a vertex shader bends a Bezier ribbon; clumps and normal tricks make it read as a field. Cost: Only the blades in view are built each frame, so time and memory follow the screen and not the size of the field.. Good: The look of Ghost of Tsushima: lit, animated individual blades.. Watch out: Needs compute and indirect draws; shadows and edge-on aliasing take care..

## In VR

Per-blade geometry is drawn for both eyes, so halve your near density budget and fade in the full-detail ring over a shorter radius. Grass shimmer and edge-on thinning are more visible in a headset, so lean on cheap anti-aliasing (alpha-to-coverage or MSAA-friendly solid blades) and avoid high-contrast specular.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Procedural Grass in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=Ibe1JBF5i5Y) (Eric Wohllaib (Sucker Punch), 2021). The original 26-minute talk: how acres of grass fit in memory and time, how single blades are rendered and animated, and how thousands of blades are made to look like a natural field.
- [Modern Foliage Rendering](https://www.youtube.com/watch?v=jw00MbIJcrk) (Acerola, 2021). An 11-minute walk through instanced grass: why geometry grass is affordable, compute-shader generation, frustum and distance culling. The code is on GitHub (GarrettGunnell/Grass, MIT).
- [Unity-Grass](https://cainrademan.github.io/Unity-Grass/) (Cain Rademan, 2022). A Unity implementation of the Tsushima approach with the tricks written out: cubic Bezier blades of 15 vertices, Voronoi clumps, more vertices toward the tip, curved normals, normal blending at distance and view-space thickening.
- [GodotGrass](https://github.com/2Retr0/GodotGrass) (2Retr0, 2024). The same approach in Godot with MultiMeshInstance3D: tile-based LOD, clumping from cellular noise, scrolling-noise wind, and honest notes on what costs the most (shadows) and what pops (tile LOD).
- [Responsive Real-Time Grass Rendering for General 3D Scenes](https://cg.tuwien.ac.at/research/publications/2017/JAHRMANN-2017-RRTG) (Klemens Jahrmann, Michael Wimmer, 2017). Grass blades with a spring-like physical model (recovery, gravity, wind, collision spheres), indirect draws, and per-blade orientation, distance and occlusion culling that removed about three quarters of the blades without a visible loss in density.
- [Shader Graph Grass](https://nedmakesgames.github.io/blog/shader-graph-grass) (NedMakesGames, 2021). A URP Shader Graph grass series; part 2 adds trampling through a renderer feature that writes a top-down push texture.
- [Creating Interactive Grass in Unreal Engine 4](https://www.kodeco.com/6314-creating-interactive-grass-in-unreal-engine-4?page=1) (Tommy Tran, 2018). Interaction in Unreal: a scene capture and particles build a vector field that bends the grass away from the player.
- [Grass and other details (Terrain)](https://docs.unity3d.com/6000.0/Documentation/Manual/terrain-Grass.html) (Unity Technologies, 2026). The built-in route: Instanced Mesh detail mode, Grass mesh and Grass Texture modes, noise seed and spread, and the density and distance settings.
- [Grass Quick Start in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/grass-quick-start-in-unreal-engine) (Epic Games, 2026). Landscape Grass Types, Grass Varieties and the Landscape Grass Output node that spawns instances from landscape layers.
- [MultiMeshInstance3D](https://docs.godotengine.org/en/stable/classes/class_multimeshinstance3d.html) (Godot Engine contributors, 2026). The Godot instancing node: instance_count, visible_instance_count, per-instance custom data and the transform format.

Shipped games:

- **Ghost of Tsushima**: A compute shader writes data for each blade, and each blade is a Bézier curve with 15 vertices near the camera and 7 farther away. One example scene considers just over a million blades and draws about 83,000 in about 2.5 ms. Blades are grouped into Voronoi clumps: without them the fields looked like a golf course, and more randomness per blade only looked random. [Procedural Grass in 'Ghost of Tsushima'](https://www.youtube.com/watch?v=Ibe1JBF5i5Y)
- **God of War (2018)**: A small 3D grid of wind vectors follows the camera, weapons and effects push into it, and each plant sways toward that wind on a damped spring. A plain ambient wind supplies the large, far-reaching flow. [Interactive Wind and Vegetation in 'God of War'](https://www.youtube.com/watch?v=MKX45_riWQA)
