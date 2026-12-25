# Baking normal maps

Also called: normal map baking, high poly to low poly, cage, tangent space, MikkTSpace, OpenGL vs DirectX normal map.

Keep the detail of a million-triangle sculpt on a model that ships with a few thousand. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/normal-map-baking/

## Symptoms

- baked normal map has seams
- bumps look inverted
- black spots or smears in the bake
- faint creases on smooth surfaces

## Use it when

For any asset that needs surface detail beyond its polygon budget: hard-surface props with bevels and bolts, characters with wrinkles and fabric, rocks and terrain features. Not for silhouette detail, which a normal map cannot change.

## Not when

Do not bake detail that changes the silhouette or that animates (open mouths, moving parts). Skip baking for very small or distant assets, where a plain material reads the same at a fraction of the work.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Low-poly shading before the bake: strong gradients here end up in the map.
- Hard edges and UV cuts: every hard edge needs a cut, and each cut adds vertices.
- Cage or ray distance: too small misses the detail, too large hits the neighbouring part.
- Tangent space: the baker and the engine must use the same one.
- Texture settings in the engine: linear, normal map type and the direction of green.
- Bit depth: baking in 8 bits leaves steps on smooth surfaces.
- Padding and resolution: seams appear in distant mip levels when islands are too close.
- Geometry: a bevel or a few more triangles can be cheaper than fixing the bake.

## Shipping bar

What a shipped version does that a first working version leaves out: Warframe's guide for artists who make items for the game asks for hard edges on every UV border, mirrored parts moved one unit over with their shared edge softened, and a bake through a cage at 16 bits. Corners sharper than 90 degrees, such as the thin edge of a blade, get a UV cut and a hard edge. A flat area with strong gradients in the map is a sign that the low poly needs more cuts, because gradients cause compression artifacts at any bit depth.

Signs of the first-try version, to look for in a render or a run:
- A flat panel shows a gradient in the map
- Smooth surfaces show steps, and the 8-bit bake was only converted to 16
- A seam runs down the middle of a mirrored model
- Detail is skewed near corners because the rays followed hard normals

From [Normal Map Baking (Warframe TennoGen)](https://www.warframe.com/en/steamworkshop/normal-map-baking).

## Targets and checks

Render the low poly with the baked map next to the high poly under the same rotating light and compare; differences should be limited to the silhouette. Check every hard edge for a UV split. Load the map in the engine and confirm bumps point outward (no inverted green). Inspect at mip 0 for black or magenta miss texels. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Bake from high to low poly with a cage (or explicit ray distance) that fully encloses the high poly with minimal margin. Use averaged (smoothed) normals for ray directions, and split UVs wherever the low poly has a hard edge. Bake in the same tangent space the engine uses (MikkTSpace for Unity, Unreal, Godot and Blender), export with the engine's normal-map green channel convention (OpenGL Y+ or DirectX Y−), add padding of at least 8 px at 2K, and check the result under a moving light.

- **Unity:** Import the map as Normal map; Unity uses MikkTSpace and the OpenGL (Y+) convention. Import mesh normals and tangents from the file or let Unity compute MikkTSpace tangents.
- **Unreal:** Unreal expects DirectX (Y−) normal maps by default (flip green when importing OpenGL maps) and computes MikkTSpace tangents unless the mesh supplies them.
- **Godot:** Godot expects OpenGL (Y+) normal maps and uses MikkTSpace tangents; enable Normal Map in the import settings so it is compressed as one.

## Traps

A cage that cuts into the high poly, giving holes and smears. Hard edges on the low poly without a UV split, which bakes a visible gradient seam. Baking in one tangent space and rendering in another. Flipped green channel, which inverts every bump. Expecting a normal map to fix a blocky silhouette.

## In VR

Close-up inspection in VR exposes bake errors and missing parallax; combine normal maps with real geometry for anything the player can hold or touch.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Toolbag Baking Tutorial](https://marmoset.co/posts/toolbag-baking-tutorial/) (Marmoset, tutorial). The best place to start: cages, skew, hard edges and UV splits, with pictures of every fault.
- [Appearance-Preserving Simplification](https://doi.org/10.1145/280814.280832) (Jonathan Cohen, Marc Olano, Dinesh Manocha, 1998). The original idea of storing a detailed surface's normals in a map on a simplified mesh.
- [MikkTSpace](http://www.mikktspace.com/) (Morten S. Mikkelsen, site). The tangent space standard that bakers and engines share to avoid shading seams.
- [Render Baking](https://docs.blender.org/manual/en/latest/render/cycles/baking.html) (Blender, manual). Selected-to-active baking with cage and extrusion settings.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Section 6.7, Bump Mapping). How tangent-space normal maps are sampled and lit at runtime.
- [Normal Map Baking (Warframe TennoGen)](https://www.warframe.com/en/steamworkshop/normal-map-baking) (Digital Extremes). A shipped game's own checklist for bakes made by outside artists, with the usual causes of a bad one.
