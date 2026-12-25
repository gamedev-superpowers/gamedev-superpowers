# Terrain clipmaps

Also called: geometry clipmaps, terrain LOD, clipmap, CDLOD, nested grids, T-junction, Terrain3D, terrain rendering.

Nested rings of the same grid, each twice as coarse, that follow the camera. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/terrain-clipmaps/

## Symptoms

- thin cracks appear between terrain LOD levels
- terrain pops when the camera moves
- terrain triangle count explodes with view distance
- distant mountains are too low-poly or too dense
- terrain LOD rings visible as bands

## Use it when

Use clipmaps for large height-field terrain seen from the ground or low flight: open worlds, flight and driving games. Use them when the camera moves continuously and you want a fixed vertex budget. For small maps a few static LOD chunks are simpler, and for terrain with caves and overhangs use meshes or voxels instead.

## Not when

Do not use clipmaps for small levels, for terrain with caves or overhangs, or where terrain is built from authored meshes. They also assume the camera is near the ground; for space-to-ground planets use a quadtree on a cube sphere.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- level count and window size: view distance and memory
- vertex spacing: the smallest shape the ground can hold
- blend between levels: seams and popping
- triangle placement by height error: detail on cliffs, waste on flats
- streaming and update order: stalls and late tiles when moving fast
- normals and shading maps: whether distant relief still reads
- holes and overlays: caves, roads and structures the heightfield cannot express

## Shipping bar

What a shipped version does that a first working version leaves out: Height, material control and color live in streamed clipmaps around the camera, normals, height error and terrain shadows are generated from them at run time, tessellation puts triangles where the height error asks for them, and tiles can have holes for cave meshes.

Signs of the first-try version, to look for in a render or a run:
- Cracks or steps at level boundaries
- Flat fields as densely triangulated as cliffs, or cliffs that turn faceted
- Shadows on distant terrain shimmer or vanish
- A hitch or a late patch of low detail when the camera moves fast

From [Landscape creation and rendering in REDengine 3](https://media.gdcvault.com/GDC2014/Presentations/Gollent_Marcin_Landscape_Creation_and.pdf).

## Targets and checks

Tint each level a different color and fly across the terrain: rings must move in steps of two of their own cells. Turn the transition blend off and on: with it on, no cracks or pops should show at seams (check with a wireframe or by rendering on a bright background). Log vertex count per frame: it must stay constant as you fly. Time the height texture update; it should touch only the newly exposed strips, not the whole texture. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Render heightmap terrain with geometry clipmaps: L levels (6-10) of an n x n vertex grid (n = 2^k - 1, e.g. 255), spacing doubling per level. Center each level on the camera, rounded to the nearest multiple of twice its own spacing so its outline lies on the next coarser level's vertices; draw the finest level whole and each coarser level as a ring that skips the area covered by the level inside (build from a few reusable blocks: m x m footprints, fix-up strips and the L-shaped interior trim, drawn instanced). Sample height in the vertex shader from a per-level toroidal heightmap texture updated incrementally as the level moves. Blend heights and normals toward the coarse level over a transition width of n/10 at each ring's outer edge: alpha = clamp((max(|dx|,|dz|) - ((n-1)/2 - w - 1)) / w, 0, 1), with dx and dz in cells of this level. Check that alpha is exactly 1 on the whole outer edge. Frustum cull the blocks. Expose a debug view that tints each level.

- **Unity:** Unity Terrain uses a quadtree LOD, not clipmaps: Pixel Error sets how coarse distant patches may get, Draw Instanced renders patches with GPU instancing. For true clipmaps write a custom renderer with Graphics.RenderMeshInstanced and a height RenderTexture.
- **Unreal:** Landscape uses components with LOD per section and morphing between LODs (LOD Distribution, LOD 0 Screen Size). For very large worlds use World Partition streaming; Landscape Nanite builds a Nanite mesh of the landscape for far detail.
- **Godot:** No built-in terrain in Godot (checked in 4.8); the Terrain3D plugin implements geometry clipmaps with a shader-based height map, and HTerrain uses a chunked quadtree.

## Traps

Snapping each ring to its own spacing instead of twice it, so its edges fall between coarse vertices and cracks open. No transition blend, so rings pop and T-junction cracks flicker at their seams. Rebuilding the whole height texture when the camera moves instead of updating only the new strip. Using clipmaps for small maps where a handful of static LOD chunks would do.

## In VR

Clipmap terrain suits VR well because its vertex cost is fixed; render both eyes with single-pass instancing. Keep the transition region wide enough that morphing is invisible in stereo, where popping is more noticeable.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Geometry clipmaps: terrain rendering using nested regular grids](https://hhoppe.com/proj/geomclipmap/) (Frank Losasso, Hugues Hoppe, 2004). The original paper: nested grids centered on the viewer, incremental updates, transition regions and compression of the height pyramid.
- [Terrain Rendering Using GPU-Based Geometry Clipmaps, GPU Gems 2 chapter 2](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry) (Arul Asirvatham, Hugues Hoppe, 2005). The GPU version: vertex texture fetch, toroidal height textures, the block, fix-up and trim layout, and the transition blend of width n/10.
- [CDLOD: Continuous Distance-Dependent Level of Detail for Rendering Heightmaps](https://github.com/fstrugar/CDLOD) (Filip Strugar, 2009). The quadtree alternative with the same vertex morphing idea, with paper and full source.
- [Terrain3D](https://github.com/TokisanGames/Terrain3D) (Tokisan Games and contributors, 2024). An open-source Godot 4 terrain built on geometry clipmaps, so you can read a production implementation.
- [Terrain Settings reference](https://docs.unity3d.com/Manual/terrain-OtherSettings.html) (Unity Technologies, 2025). Pixel Error, Basemap Distance and Draw Instanced: the knobs of Unity's quadtree terrain LOD.
- [Landscape creation and rendering in REDengine 3](https://media.gdcvault.com/GDC2014/Presentations/Gollent_Marcin_Landscape_Creation_and.pdf) (Marcin Gollent, 2014). How The Witcher 3 built its terrain on clipmaps, with tessellation driven by height error, terrain shadows and holes for caves.

Shipped games:

- **The Witcher 3: Wild Hunt**: Height, control and color data stream into clipmaps held as texture arrays. In 2014, before release, the working setup for Novigrad covered about 74 km² with five levels of 1024×1024 windows, and took about 53 MB plus the material textures. [Landscape creation and rendering in REDengine 3](https://media.gdcvault.com/GDC2014/Presentations/Gollent_Marcin_Landscape_Creation_and.pdf)
