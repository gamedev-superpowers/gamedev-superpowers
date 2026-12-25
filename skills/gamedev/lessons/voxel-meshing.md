# Voxel meshing

Also called: voxel, voxel meshing, greedy meshing, face culling, binary greedy meshing, marching cubes, dual contouring, surface nets, transvoxel, isosurface, chunk mesh, remeshing, LOD seams, destructible terrain, Minecraft-like.

Turn a grid of cells into triangles you can draw and dig. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/voxel-meshing/

## Symptoms

- my voxel world runs slowly
- the game freezes when i break or place a block
- there are holes or cracks between terrain chunks
- i can see seams between levels of detail
- my smooth terrain rounds off every corner
- ambient occlusion on voxels looks lopsided
- voxel terrain uses too much memory

## Use it when

Mesh voxels when players change the world, or when it has caves and overhangs that a heightmap cannot hold. For terrain that only goes up and down, a heightmap is far smaller and faster, and for a world that never changes, an artist's mesh is better than any mesher.

## Not when

Do not use voxels for terrain a heightmap covers. Do not write greedy merging before face culling is measured and found too heavy: texture coordinates, atlases and per-vertex light all become harder with merged quads. Do not use dual contouring where marching cubes or surface nets look acceptable; placing vertices from surface normals needs clamping and more data.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Chunk size: small chunks remesh quickly and cost more draw calls and memory overhead.
- Face culling: removes buried faces, usually the largest single gain.
- Merge key: the more data differs per face, the less any merger can merge.
- Mesher: greedy, runs, marching cubes or dual, trading build time, triangles and shape.
- Scheduling: thread count, priority by distance and uploads per frame decide whether edits hitch.
- Level of detail: how far the full resolution reaches and how seams are hidden.
- Voxel storage: compression of empty and uniform chunks sets the memory.

## Shipping bar

What a shipped version does that a first working version leaves out: Edits remesh only dirty chunks away from the frame's main work, far terrain uses coarser levels with no visible seams, and collision exists wherever something can stand.

Signs of the first-try version, to look for in a render or a run:
- a hitch on every block broken
- walls visible inside the ground from below
- slivers of sky along the boundary between near and far terrain

Measured cost: No Man's Sky's regions of 32 m are polygonized with overlap, about 36 voxels on a side, at about 6 bytes a voxel (GDC 2017).

From [Continuous World Generation in 'No Man's Sky'](https://www.youtube.com/watch?v=sCRzxEEcO2Y).

## Targets and checks

Test with a checkerboard chunk (worst case), flat ground and real terrain; record quads and build time for each. Dig across a chunk corner and check for holes and inner walls from below the ground. Fly to every LOD boundary with a bright sky behind it and look for gaps. Set off the largest edit the game allows and record the worst frame and the time until every affected chunk is shown. Walk a character over freshly edited ground and check it never falls through while collision is rebuilding. Runnable recipes: [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First establish whether the world is blocky or smooth, how much of it can change and how fast, and the chunk size. Store voxels in fixed chunks with access to one layer of each neighbor. Blocky: emit faces only between solid and empty (transparent blocks in their own mesh), then merge greedily or in runs, keyed on everything that changes the look of a face (material, light, corner occlusion); flip the quad's diagonal when corner occlusion is uneven. Smooth: store density, mesh with marching cubes, or with surface nets or dual contouring when edges must stay sharp, and hide LOD seams with skirts or transition cells. Remesh only dirty chunks and the neighbors whose boundary layer changed, on worker threads, nearest to the player first, with a cap on uploads per frame, and keep the old mesh until the new one is ready. Build collision only for chunks something can touch. Measure mesh time, triangles and edit-to-visible delay before choosing a cleverer mesher.

- **Unity:** Build into Mesh.AllocateWritableMeshData from jobs, set Mesh.indexFormat to UInt32 above 65,535 vertices, and prepare colliders off the main thread with Physics.BakeMesh. Unity has no built-in voxel terrain.
- **Unreal:** UProceduralMeshComponent or the Dynamic Mesh component of Geometry Framework hold generated meshes; build vertex data on tasks and hand it to the component on the game thread. Unreal has no built-in voxel terrain.
- **Godot:** ArrayMesh.add_surface_from_arrays builds the mesh and ConcavePolygonShape3D takes the faces for static collision; do the meshing with WorkerThreadPool. There is no built-in voxel terrain.

## Traps

Treating the edge of a chunk as empty, which builds walls inside the ground and doubles the work of the neighbor. Remeshing every touched chunk inside the frame of the explosion. Merging faces with different lighting or corner shading, which smears them. Comparing meshers on triangle count alone when edits make build time the thing the player feels.

## In VR

Headsets leave less time per frame and drawing is paid twice, so keep uploads per frame small and prefer a hitch-free late chunk to a fast complete one.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Meshing in a Minecraft Game](https://0fps.net/2012/06/30/meshing-in-a-minecraft-game/) (Mikola Lysenko, 2012). Cube per block, culled faces and greedy meshing compared, with pictures and the bound on how far greedy can be from the best.
- [Ambient occlusion for Minecraft-like worlds](https://0fps.net/2013/07/03/ambient-occlusion-for-minecraft-like-worlds/) (Mikola Lysenko, 2013). Corner shading, why merged faces must share it, and when to flip a quad.
- [Voxel mesh generation from Sector's Edge](https://github.com/Vercidium/voxel-mesh-generation) (Vercidium, 2020). The run-merging mesher of a shipped destructible shooter, with timings and its trade against greedy meshing.
- [Continuous World Generation in 'No Man's Sky'](https://www.youtube.com/watch?v=sCRzxEEcO2Y) (Innes McKendrick (Hello Games), 2017, 22:00 to 25:00 for regions and memory, 39:40 for the move to dual contouring). A shipped smooth voxel world: region size, overlap, bytes per voxel and why marching cubes was replaced.
- [Large Voxel Landscapes on Mobile](https://zeux.io/data/siggraph2020.pdf) (Arseny Kapoulkine (Roblox), 2020). Voxel terrain on phones: sparse chunks, a dual mesher on the CPU, skirts against LOD cracks and one draw call per chunk.
- [Dual Contouring of Hermite Data](https://www.cs.rice.edu/~jwarren/papers/dualcontour.pdf) (Tao Ju, Frank Losasso, Scott Schaefer, Joe Warren, 2002). The method that keeps sharp edges, using where the surface crosses each grid edge and which way it faces there.
- [The Transvoxel Algorithm](https://transvoxel.org/) (Eric Lengyel, 2009). Tables and a description for stitching marching cubes meshes of two resolutions, from the C4 Engine.
- [Generating Complex Procedural Terrains Using the GPU (GPU Gems 3, ch. 1)](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-1-generating-complex-procedural-terrains-using-gpu) (Ryan Geiss (NVIDIA), 2007). Density functions and marching cubes explained from the start.
