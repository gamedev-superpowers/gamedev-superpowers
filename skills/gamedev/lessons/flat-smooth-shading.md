# Flat and smooth shading

Also called: smooth normals, Gouraud shading, Phong shading, faceted look, low poly look, shade smooth, hard edges, vertex normals, smoothing groups, split normals, recalculate normals, faceted vs smooth.

Change how light crosses a mesh without changing its outline. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/flat-smooth-shading/

## Symptoms

- Round mesh looks faceted
- Smooth shading still has angular outline

## Use it when

Smooth for round and soft things, flat for crystals and deliberate facets, and by angle for machines, weapons and furniture.

## Not when

Don't use smooth shading or a normal map to fix an angular silhouette: the outline stays faceted, so add geometry or accept the style. Don't smooth a hard-surface mesh across its whole surface, which gives dark smudges at sharp corners; use an angle threshold (about 30° to 60°), smoothing groups or split normals. For a deliberate low-poly look, keep flat shading and don't smooth it to "clean it up".

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Triangles along the outline: the only thing that makes the outline round.
- Normals: averaged or per face; they decide how round the inside looks.
- Splits at hard edges: too few give dark smudges at corners, too many bring the facets back.
- Duplicate vertices: a mesh whose triangles share no vertices stays faceted however you average; merge them first.
- Normal map: adds small detail to the shading, never to the outline.

## Targets and checks

Render the same mesh with flat and smooth normals under one light, with a wireframe toggle, and confirm the silhouette is identical in both; if the outline is the problem, it needs geometry. Compare vertex counts after import, because splitting normals duplicates vertices, and check the increase against your budget. Rotate a light 360° around the mesh, capture eight frames and look for dark creases where faces meet at less than about 60°. Compare the import settings (import normals against calculated normals) side by side. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Decide per model: facets or a smooth surface. For smooth, average the face normals at each shared position, weighted by face area and corner angle, and split them where the angle between faces is above a threshold (start at 45 to 60 degrees), so a 90 degree corner stays hard. For facets, give every triangle its own three vertices with the face normal, or take the normal in the shader from the screen derivatives of the position. If the outline still looks angular, add segments along the outline and not across the whole surface.

- **Unity:** Model Import Settings: Normals = Import keeps the normals from the file. Calculate makes new ones from Smoothing Angle (0 gives facets, 180 smooths everything).
- **Unreal:** FBX import: Normal Import Method = Import Normals keeps the artist's normals, Compute Normals throws them and the smoothing groups away. Inspect the result with Normals shown in the Static Mesh Editor.
- **Godot:** Imported meshes keep the normals from the file. For meshes made in code, call SurfaceTool.set_smooth_group(-1) before adding vertices for facets (0 or higher for smooth), then generate_normals().

## Traps

Trying to fix an angular silhouette with smooth shading or a normal map.

## In VR

Check the silhouette from several head positions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Shading](https://docs.blender.org/manual/en/latest/modeling/meshes/editing/face/shading.html) (Blender Foundation, Shade Smooth and Shade Flat). See how normals affect shading while geometry stays fixed.
- [Continuous Shading of Curved Surfaces](https://doi.org/10.1109/T-C.1971.223313) (Henri Gouraud, 1971). Interpolating vertex shading across polygons so a faceted mesh looks smooth.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Chapter 5, Shading Basics). Explains why interpolated vertex normals smooth interior lighting while leaving the polygon silhouette unchanged.
- [Foundations of Game Engine Development, Volume 2: Rendering](https://foundationsofgameenginedev.com/) (Eric Lengyel, 2019, Chapter 7, Shaders). How a shader turns the surface normal into matte and shiny light, and how normal maps change it.
- [Illumination for computer generated pictures](https://doi.org/10.1145/360825.360839) (Bui Tuong Phong, 1975). Interpolating normals, not colors, across each polygon.
- [Editing Normals](https://docs.blender.org/manual/en/latest/modeling/meshes/editing/mesh/normals.html) (Blender Foundation). How Blender stores normals, and how to edit them by hand on hard-surface models.
