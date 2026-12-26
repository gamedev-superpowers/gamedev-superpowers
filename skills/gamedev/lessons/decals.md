# Decals

Also called: deferred decals, DBuffer decals, screen-space decals, projected decals, box decals, decal projector, mesh decals, forward decals, clustered decals, tiled decals, Decal Renderer Feature, Decal Actor, bullet holes, blood splatter, decal atlas, Decal node, Runtime Virtual Texture.

Stick a texture onto surfaces that already exist: bullet holes, grime, road paint. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/decals/

## Symptoms

- bullet holes or grime need to go onto any surface, including curved and moving ones
- my decal flickers or z-fights with the wall
- the decal stretches on steep or curved surfaces
- decals look flat and ignore lighting and the normal map
- frame time rises when many decals overlap or one decal covers the screen
- i need to hide the seam between two materials or break up a repeating texture

## Use it when

Use decals for detail that is placed at runtime or reused over many surfaces: bullet holes, blood, scorches, tire tracks, footprints, puddles, grime, painted markings, and for hiding seams between materials or breaking up repeated textures. Choose the type by the receiver: projected box decals (deferred or DBuffer) for arbitrary or moving surfaces; clustered or tiled decals when the renderer is forward; mesh decals for roads, cables and trim on known geometry, because they wrap edges and follow splines. If the detail is static, bake it into the texture or use a trim sheet instead: this avoids a separate projector pass. Do not project decals onto skinned characters or transparent surfaces unless the engine says it supports it; mask them out with layers, stencil or a cull mask.

## Not when

If the detail never changes, bake it into the texture, a trim sheet or a mesh instead; that avoids projecting it every frame. Do not use projected decals on skinned characters, on transparent surfaces or in a mobile tile-based renderer with a tight budget unless you know the engine path supports it. For roads and long strips on known geometry, a mesh decal or spline mesh is cheaper and cleaner than a stack of boxes. For a few bullet holes in a small game, a pooled quad with a depth bias is enough.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Kind of decal: a quad or mesh decal can z-fight and needs an offset; a projected one cannot.
- Sort order: overlapping marks flicker when their order depends on camera distance.
- Box depth and angle fade: stretching, and marks on the wrong side of a wall.
- Channels written, and what the receiving material accepts: a color-only decal looks flat and ignores bumps.
- Pixels covered and overlap: GPU time follows these more than the number of decals.
- Layers or cull mask: which objects can be marked at all.

## Shipping bar

What a shipped version does that a first working version leaves out: Each decal is a thin box that rebuilds the surface position from depth and discards what falls outside, stretched sides are removed by comparing the box direction with the surface normal in the G-buffer (60 degrees worked), and the boxes are kept thin so early depth testing rejects most pixels; artists use them for decoration as well as effects.

Signs of the first-try version, to look for in a render or a run:
- Streaks smear down the sides of steps and pipes
- A decal vanishes when the camera moves inside its box
- Large overlapping marks after explosions drop the frame rate
- Decals appear on only a few surfaces and only as bullet holes

From [Screen Space Decals in Warhammer 40,000: Space Marine](https://www.slideshare.net/slideshow/screen-space-decals-in-warhammer-40000-space-marine-14699854/14699854).

## Targets and checks

Draw the decal boxes in wireframe and an overdraw heat map. Check that a decal that touches no surface produces zero pixels, and that moving the box by 1 meter moves the mark without a seam. Print the number of active decals per frame (should be at or under the cap) and the screen fraction covered by the largest box; under about 25 percent is a good starting target. Put a decal on a wall that meets a floor at 90 degrees and confirm the angle fade removes the stretched part on the floor. Capture GPU time with 0, 64 and 256 decals; expect it to grow roughly with covered pixels, not with the count. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Implement box-projected decals. A decal is an oriented box (world-to-local matrix), an atlas rect, opacity and a sort order. For a rigid moving receiver store the box relative to its transform and update it before drawing. Mask unrelated receivers. Draw the box's back faces with the depth test off or reversed, so the mark stays when the camera is inside the box. In the pixel shader, rebuild world position from depth, transform to local space, discard if any abs(local) > 0.5, uv = local.xy + 0.5 mapped into the atlas rect. Sample with explicit gradients, because ddx and ddy of a uv rebuilt from depth jump at depth edges. Fade by angle with smoothstep(cos 70 degrees, cos 50 degrees, dot(surfaceNormal, -decalForward)) and by distance. Blend albedo, normal and roughness by the decal alpha. Cap the active decals (start 128), spawn bullet holes from a ring buffer, and fade the oldest. Debug views: box wireframe, decal overdraw heat map, angle-fade mask.

- **Unity:** URP: add the Decal Renderer Feature to the Renderer asset, then put Decal Projector components in the scene with a Shader Graph material of the Decal type. Technique is Automatic, DBuffer or Screen Space. DBuffer writes Albedo, Albedo Normal or Albedo Normal MAOS (it can also change metallic, smoothness and occlusion), needs a depth-normal prepass and does not work on OpenGL ES or on particles and terrain details. Screen Space reconstructs normals from depth (Normal Blend Low, Medium, High = 1, 3 or 5 depth samples) and is recommended for tile-based mobile GPUs. Decals do not project onto transparent surfaces, and the SRP Batcher is not used, so use one atlas and GPU instancing. HDRP adds Decal Layers, Angle Fade (needs Decal Layers) and Affects Transparent (its textures share one atlas).
- **Unreal:** A Decal Actor with a material whose Material Domain is Deferred Decal (Blend Mode Translucent or Alpha Composite). Set Decal Response on the receiving material to choose which of Color, Normal and Roughness it accepts; DBuffer decals write into small buffers before the base pass, need the depth prepass and are not supported on mobile. The Decal Actor has Fade Screen Size, Fade Start Delay, Fade Duration and Sort Order (higher renders on top). Mesh decals apply a decal material to a static or skeletal mesh with no projection, so they follow splines and wrap edges, but they sort by depth with no artist sort order. For roads and landscape detail consider Runtime Virtual Texturing, which caches the result instead of drawing it every frame. Substrate’s Adaptive GBuffer requires DBuffer decals. Its Blendable GBuffer also supports blendable decals.
- **Godot:** Decal node (Godot 4). Albedo, Normal, ORM and Emission textures; keep the albedo texture for its alpha mask and set Albedo Mix to 0 for normal and ORM-only decals such as footsteps or wet puddles; Normal Fade (0.0 to 0.999) against stretching, Upper and Lower Fade, Distance Fade, Cull Mask, and Sorting Offset for overlapping order. Decals cannot change height or use custom shaders. Forward+ clusters decals together with lights and probes (default limit 512 clustered elements, Max Clustered Elements). Mobile and Compatibility allow 8 decals per mesh; Compatibility allows 64 per view (Max Decals). Rendering > Textures > Decals > Filter controls decal filtering.

## Traps

Projecting onto everything inside the box, including characters and props that should not be marked; use layers, a stencil bit or a cull mask. Making the box far deeper than the surface, which hits the wrong geometry behind a wall and also costs overdraw; keep the projection depth short. Stretching on steep or curved surfaces; reject or fade where the surface normal is far from the decal direction (Pope Kim's team did this for side stretching). Blending normal maps by plain averaging, which flattens detail; use a proper method such as reoriented normal mapping, and remember that a G-buffer with highly accurate normal encoding may not allow blending at all. Letting overlapping decals flicker because their order depends on camera distance; set an explicit sort order or sorting offset. Using ddx and ddy of a UV rebuilt from depth, which creates wrong mip lines at depth edges.

## Variants

Ways to put detail onto existing surfaces, oldest first.

- **Mesh decals** (classic): Extra triangles laid just above the surface (or cut from it), drawn with blending. In Unreal they use a decal material on real meshes. Cost: One draw and the pixels of its triangles per decal; extra geometry to build.. Good: Exact fit, wraps edges and follows splines, works in any renderer and gets full lighting.. Watch out: Z-fighting without an offset, built per surface, awkward on moving or skinned geometry..
- **Deferred (screen-space) box decals** (2012): Rasterize a box, rebuild the position from the depth buffer, reject pixels outside the box and write into the G-buffer before lighting. Cost: Box overdraw plus a depth read per covered pixel; light once per pixel no matter how many decals.. Good: Any receiver geometry, no mesh work, one lighting pass.. Watch out: Needs a deferred renderer or depth and normals; packed G-buffers make normal and specular blending hard; stretches on steep surfaces; skinned characters need masking..
- **DBuffer decals** (2010s): Decals render into a small decal buffer before the opaque pass; opaque materials blend it in while shading. Cost: A depth prepass, the decal buffer's memory and bandwidth, and box overdraw.. Good: Works with forward and deferred, affects normals, roughness and occlusion cleanly.. Watch out: Not on OpenGL ES or mobile in some engines; less efficient on tile-based GPUs..
- **Clustered or tiled forward decals** (2016): Decals are put in per-cluster lists, kept in an atlas, and each pixel loops over its decals while shading the material. Cost: A per-pixel loop in every material shader; id Tech 6 allows up to 256 decals per cluster.. Good: One pass, no box overdraw, MSAA friendly, works for forward renderers.. Watch out: Branching and register pressure in the material shader; hard limits per cluster..
- **Virtual texture decals** (2020s): Roads, splines and decal-like materials are written once into a cached landscape texture instead of drawn every frame. Cost: A page cache in memory and the render cost of each page when it is updated.. Good: Runtime cost does not depend on decal count; fits landscapes.. Watch out: Limited by texture resolution and by landscape coverage; setup is heavier..

## In VR

Projected decals reconstruct from the depth buffer, so with single-pass stereo each eye must read its own depth. Keep decal counts and screen coverage low because the cost is per eye. Close up in VR a flat decal on a curved surface or one without a normal map is obvious, so give hero decals normals and angle fade.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Screen Space Decals in Warhammer 40,000: Space Marine](https://www.slideshare.net/slideshow/screen-space-decals-in-warhammer-40000-space-marine-14699854/14699854) (Pope Kim (Relic Entertainment), 2012). The shipped-game version of deferred box decals: the depth-rebuild steps, and the problems they hit (blending normals and specular power in the G-buffer, dynamic objects, side stretching, clipped decals, performance).
- [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf) (Tiago Sousa, Jean Geffroy, 2016). The engine team's own slides. See the Detailing the World section (decals sampled from an atlas with explicit gradients) and the lighting pseudocode that loops over each decal and then each light in a cluster.
- [Blending in Detail](https://blog.selfshadow.com/publications/blending-in-detail/) (Colin Barré-Brisebois and Stephen Hill, 2012). Why adding normal maps linearly fails and the few lines of reoriented normal mapping that do it right. Use it for the normal part of any decal.
- [Decal Renderer Feature reference (URP)](https://docs.unity3d.com/6000.0/Documentation/Manual/urp/renderer-feature-decal-reference.html) (Unity Technologies, 2026). Technique Automatic, DBuffer or Screen Space, which surface data each writes (Albedo, Albedo Normal, Albedo Normal MAOS), and their limits (no OpenGL ES for DBuffer, a depth-normal prepass that hurts tile-based GPUs).
- [Decal Projector reference (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/decal-projector-reference.html) (Unity Technologies, 2026). Decal Layers, Angle Fade (needs Decal Layers), Start Fade and Draw Distance, Affects Transparent and its shared atlas, and the limits for emissive decals.
- [Using decals](https://docs.godotengine.org/en/stable/tutorials/3d/using_decals.html) (Godot Engine contributors, 2026). Every Decal node parameter (Normal Fade, Upper and Lower Fade, Distance Fade, Cull Mask, Sorting Offset), per-renderer limits, and performance advice.
- [Decal Materials in Unreal Engine](https://dev.epicgames.com/documentation/unreal-engine/decal-materials-in-unreal-engine) (Epic Games, 2026). The Deferred Decal material domain, Decal Response options, DBuffer textures, and the cost notes (depth prepass, no DBuffer on mobile).
- [Using Mesh Decals in Unreal Engine](https://dev.epicgames.com/documentation/unreal-engine/using-mesh-decals-in-unreal-engine) (Epic Games, 2026). Decal materials applied to real meshes, so they wrap edges and follow splines; sorted by depth, with no artist sort order.

Shipped games:

- **Warhammer 40,000: Space Marine**: Relic draws a box instead. The shader reads the scene depth, rebuilds the position under each pixel and clips what falls outside the box, so artists can drop a decal on any geometry. They used it all over the game, not only for effects. [Screen Space Decals in Warhammer 40,000: Space Marine](https://www.slideshare.net/slideshow/screen-space-decals-in-warhammer-40000-space-marine-14699854/14699854)
- **Control**: Tag every asset with what it is made of, let material rules in Houdini pre-break it into levels of chunks, and fill the smaller scales with particles and decals. [Destructible Environments in Control: Lessons in Procedural Destruction](https://www.youtube.com/watch?v=kODJsQGXanU)
