# Height maps

Also called: heightmap, terrain heightmap, displacement mapping, parallax occlusion mapping, POM, parallax mapping, tessellation, Landscape, Terrain3D, relief mapping, height field, BumpOffset.

One gray image, a whole landscape. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/height-maps/

## Symptoms

- terrain looks like stair steps or terraces up close
- lighting on terrain is flat or faceted along the triangle grid
- bricks and cobbles look painted on at grazing angles
- parallax surfaces swim or flatten when seen edge-on
- terrain uses too much memory or too many triangles in the distance

## Use it when

Terrain and large outdoor ground, and any time an artist wants to paint shape instead of modeling it. Also rocks, walls and floors seen up close or at a low angle, where the height map adds depth to a flat surface. One way to do that is parallax occlusion mapping (POM), which searches the height map for every pixel. Skip POM on surfaces seen head-on or from far away, where a normal map looks the same for a fraction of the cost.

## Not when

Don't use parallax or POM on surfaces seen head-on or from far away, or when shader cost is tight (mobile, VR): a normal map looks the same and costs far less. Don't use a height-field terrain for caves, overhangs or tunnels; model those as separate meshes or use voxels. Never use an 8-bit height map for terrain. For a small, hand-built level an authored mesh may be simpler than a height field, and tessellation or displacement should wait until you know the engine version's support is stable on your target platforms.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Bit depth: 8 bits give terraces whatever the mesh density.
- Height scale: the same bits over a taller range make bigger steps.
- Grid spacing: decides the smallest feature the ground can hold.
- Normal source: heights or triangles, which decides if the grid shows in the light.
- Level of detail: distance and border stitching decide popping and cracks.
- Parallax step count and depth: too few steps or too much depth makes layers and swimming.
- Import filter: a color flag or 8-bit conversion on import destroys a good 16-bit file.
- Collision resolution: a coarser collider makes feet float or sink.

## Shipping bar

What a shipped version does that a first working version leaves out: One heightfield drives a mesh generated at run time, ground clamping of vegetation and objects, and composited ground textures; it is streamed as quadtree tiles with overlapping borders in priority order, and newly composited texture tiles fade in over the coarser ones.

Signs of the first-try version, to look for in a render or a run:
- Trees and rocks float or sink where the drawn ground differs from the placement data
- Cracks between tiles
- Ground snaps to sharp as tiles arrive
- Terraced steps from too little height precision

Measured cost: Battlefield 3 on PS3: about 2.5 to 3 ms to render the full screen from the composited virtual texture.

From [Terrain in Battlefield 3: A modern, complete and scalable system](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/gdc12-terrain-in-battlefield3.pdf).

## Targets and checks

Import a 16-bit map holding a smooth ramp and count the distinct height values in the resulting terrain: far more than 256 means the data is not 8-bit, and visible terraces mean it is. Sample height at the same world positions from the render mesh and from the collider and assert they differ by less than about 1 cm. For POM, take screenshots at 90°, 45° and 10° view angles with it on and off, watch for swimming, and read the GPU cost at the worst angle. Fly over the terrain and look for cracks at LOD borders. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Store terrain heights as 16-bit (R16 or RAW) at a size the engine accepts (a power of two plus one in Unity, 1009, 2017 or 4033 in Unreal), build the mesh from a grid with distance-based LOD and skirts or stitching between levels, compute normals from the height differences (central differences or Sobel) rather than from the triangles, and use the same height data for collision. For surface detail use a normal map first, add POM only on hero surfaces with 8 samples head-on growing to 32 at grazing angles, and keep its depth small.

- **Unity:** Terrain component + TerrainData (heightmapResolution, SetHeights/GetHeights, Import Raw); URP/HDRP Lit Height Map (parallax; HDRP Pixel/Vertex Displacement).
- **Unreal:** Landscape (import 16-bit PNG/RAW heightmap at a recommended size such as 1009, 2017, 4033 or 8129); material BumpOffset and ParallaxOcclusionMapping nodes; Nanite tessellation displacement in UE 5.3+.
- **Godot:** HeightMapShape3D for terrain collision; StandardMaterial3D Height (heightmap_enabled, heightmap_deep_parallax); terrain meshes via a vertex shader or an addon such as Terrain3D.

## Traps

Using an 8-bit height map for terrain, which gives visible stair steps. Taking normals from the triangle mesh instead of the height field, so lighting shows the grid. Cracks between LOD levels. A fixed POM sample count, which either costs too much head-on or swims at grazing angles. Forgetting that POM does not change the silhouette or the collision.

## Variants

A height map can fake depth in the pixel shader, displace real geometry, or drive a whole terrain. Each step up costs more but holds up at more angles.

- **Normal map from height** (1978 → (bump mapping)): Turn height differences into normals and only change the lighting; the surface stays flat. Cost: lowest. Good: cheap, works everywhere. Watch out: no parallax: silhouettes and grazing angles give it away.
- **Parallax mapping** (2001): Shift the texture lookup once along the view direction by the height at that pixel. Cost: low. Good: one extra texture read, convincing at steep viewing angles. Watch out: swims and smears at grazing angles; no self-occlusion.
- **Parallax occlusion mapping (POM)** (2006, ATI): Ray-march through layers of the height field until the ray dips under the surface; bumps hide each other, and a second march gives soft self-shadows. Cost: medium (scales with steps). Good: self-occlusion and shadows from a flat quad. Watch out: flat silhouettes; stair-stepping with too few steps; costly at high step counts.
- **Relief mapping** (2005): Linear search to find the first step under the surface, then a binary search to refine the hit. Cost: medium. Good: sharper intersections than plain layer stepping. Watch out: linear search can still skip thin features.
- **Cone step mapping** (2006, relaxed cones in 2007): Precompute, per texel, the widest empty cone above it; the ray can jump that far safely in one step. Cost: low–medium per pixel, plus an offline bake. Good: far fewer steps for the same quality. Watch out: needs a preprocessing pass and an extra texture channel.
- **Tessellation / displacement** (2009 → (Direct3D 11)): Subdivide the mesh on the GPU and move the new vertices by the height: real geometry with real silhouettes. Cost: high triangle counts. Good: correct silhouettes, shadows and collisions can match. Watch out: small triangles are inefficient on GPUs; needs careful LOD.
- **Terrain height fields** (2004 → (geometry clipmaps)): A grid mesh displaced by a 16-bit height map, with rings of detail around the camera streamed and refined as it moves. Cost: scales with view distance. Good: huge worlds from compact data; cheap collision against the same grid. Watch out: no caves or overhangs without extra meshes; 8-bit maps terrace.

## In VR

POM gives depth in stereo if each eye uses its own view direction, but up close the flat outline and the stepping show, so use real displaced geometry within arm's reach. Ray marching per pixel at VR resolution is expensive: keep POM to a few surfaces at middle distance.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Terrain Rendering in 'Far Cry 5'](https://gdcvault.com/play/1025480/Terrain-Rendering-in-Far-Cry) (Jeremy Moore (Ubisoft), 2018). A shipped GPU pipeline for height-field terrain: quadtree LOD, culling, stitching, and procedural cliffs and displacement.
- [Dynamic parallax occlusion mapping with approximate soft shadows](https://doi.org/10.1145/1111411.1111423) (Natalya Tatarchuk, 2006). The standard POM technique: ray-march the height field per pixel, add self-shadowing, and pick the sample count from the view angle.
- [Real-time relief mapping on arbitrary polygonal surfaces](https://doi.org/10.1145/1053427.1053453) (Fábio Policarpo, Manuel M. Oliveira, João L. D. Comba, 2005). Linear-then-binary search through a height map: the base that most relief and POM shaders still use.
- [Relaxed Cone Stepping for Relief Mapping](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-18-relaxed-cone-stepping-relief-mapping) (Fábio Policarpo, Manuel M. Oliveira, 2007, Chapter 18). Precomputes cone maps so the height-field ray march takes far fewer steps without missing thin features.
- [Terrain in Battlefield 3: A modern, complete and scalable system](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/gdc12-terrain-in-battlefield3.pdf) (Mattias Widmark (DICE), 2012). Height-map hierarchies, streaming, in-game editing and procedural virtual texturing for big Frostbite terrains.
- [Parallax Mapping](https://learnopengl.com/Advanced-Lighting/Parallax-Mapping) (Joey de Vries, 2015). Builds up from simple parallax to steep parallax and parallax occlusion mapping with working shader code and the artifacts of each.
- [Large Scale Terrain Rendering in Call of Duty](https://advances.realtimerendering.com/s2023/Etienne%28ATVI%29-Large%20Scale%20Terrain%20Rendering%20with%20notes%20%28Advances%202023%29.pdf) (Stephane Etienne, 2023). Terrain from height maps in a shipped game: one map for the whole level, loaded in pages, with a cut-out map for caves and buildings.

Shipped games:

- **Horizon Zero Dawn**: Artist-authored placement rules evaluated on the GPU around the player generate dense, deterministic vegetation and props from streamed 2D maps. [GPU-Based Run-Time Procedural Placement in 'Horizon: Zero Dawn'](https://www.gdcvault.com/play/1024120/GPU-Based-Run-Time-Procedural)
