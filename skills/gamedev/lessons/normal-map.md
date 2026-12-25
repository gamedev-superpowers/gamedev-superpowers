# Normal map

Also called: normal mapping, bump mapping, tangent space, DirectX vs OpenGL normal, green channel flip, Flip Green Channel, bump map, fake surface detail, tangent space normal, normal map compression, lighting detail on flat surfaces.

A picture of directions that makes a flat wall look carved. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/normal-map/

## Symptoms

- bumps look inverted
- seams visible on mirrored UVs
- lighting looks wrong after baking
- surface looks like wet plastic
- normal map has no visible effect

## Use it when

Use it for brick, fabric, skin, scratches and panel lines, and to put the detail of a sculpt with millions of triangles on a game model with a few thousand. Use real geometry when the shape shows against the sky, or when the player gets very close at a low angle.

## Not when

Do not use a normal map for detail that shows in the silhouette against the sky, or for surfaces the player sees very close at a low angle; use real geometry there. Skip it on flat, unlit or pixel-art styles, on 2D sprites without dynamic lights, and on tiny or distant props where the detail is below a pixel. If the lighting looks wrong after adding one, check the import (linear, normal map type) and the green channel direction before repainting the map.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Import type: a map loaded as color bends every direction.
- Green channel: the wrong convention turns bumps into dents.
- Tangent basis: the baker and the engine must build the same one, or seams show.
- Handedness: mirrored islands need the exported sign.
- Strength: scales the tilt; high values look like wet plastic.
- Compression: a color format leaves blocks in the highlights. Use a two-channel format.
- Mesh normals: wrong smoothing shades badly before any map is applied.
- Roughness: a very rough surface hides the relief.

## Targets and checks

Print the import settings and assert texture type Normal map, sRGB off. Render with a flat normal map (128, 128, 255) and compare to no map; on a matte surface the images should match within 2 levels out of 255. Move a light in a circle, take four screenshots, and check that bumps are lit on the side facing the lamp; dents where bumps should be mean the green channel is flipped. Check the seams of the model with the real UVs for hard edges. Compare texture memory against your budget. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Match the tangent basis used for baking. Decode normal channels as linear data and reconstruct missing Z if needed. Apply the tangent handedness when building the bitangent. Normalize after transforming. Start at a strength of 1, the baked value. Test a mirrored seam under a rotating light before changing the green-channel convention.

- **Unity:** Texture Type = Normal map (sets linear and the right packing). Unity expects OpenGL-style (Y+, green up).
- **Unreal:** Compression = Normalmap. Unreal expects DirectX-style (Y−); tick 'Flip Green Channel' for Y+ maps.
- **Godot:** Imports as normal map automatically when used in normal_texture; expects OpenGL-style (Y+).

## Traps

Loading it as a color texture, which bends every arrow and leaves strange, soft light. Seeing dents where there should be bumps and repainting the map; flip the green channel. Adding so much strength that the surface looks like wet plastic. Baking with one tangent method and rendering with another, which shows seams. Rotating the UVs of a finished map, when the arrows do not turn with it.

## In VR

Normal maps look flat up close in stereo because the parallax is missing. Use real geometry or parallax occlusion for big depth on things the player can approach; keep normal maps for fine detail.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Normal Mapping](https://learnopengl.com/Advanced-Lighting/Normal-Mapping) (Joey de Vries). Builds tangent space step by step, with pictures of a brick wall before and after and the shader that does it.
- [MikkTSpace](https://github.com/mmikk/MikkTSpace) (Morten S. Mikkelsen). Compare the tangent and orientation sign produced by the reference implementation with the basis used by the baker.
- [Simulation of Wrinkled Surfaces](https://doi.org/10.1145/965139.507101) (James F. Blinn, 1978). Bump mapping: perturbing the normal to fake detail without geometry.
- [Appearance-Preserving Simplification](https://doi.org/10.1145/280814.280832) (Jonathan Cohen, Marc Olano, Dinesh Manocha, 1998). Baking a high-poly model's normals into a map for a low-poly mesh, the workflow every game uses.
- [Shading in Valve's Source Engine](https://cdn.fastly.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_ShadingInValvesSourceEngine.pdf) (Jason L. Mitchell, Gary McTaggart, Chris Green, 2006). Radiosity normal mapping (baked light stored in three basis directions so normal maps still respond to it), the ambient cube for characters, HDR and color correction.
- [Half-Life 2 / Valve Source Shading](https://cdn.fastly.steamstatic.com/apps/valve/2004/GDC2004_Half-Life2_Shading.pdf) (Gary McTaggart, 2004). The original slides for radiosity normal mapping, the lighting equation for models, shader permutations and water reflection/refraction.
- [Foundations of Game Engine Development, Volume 2: Rendering](https://foundationsofgameenginedev.com/) (Eric Lengyel, 2019, §7.5 Tangent Space; §7.6 Bump Mapping). Building the tangent frame and using it to apply normal maps.

Shipped games:

- **Half-Life 2 (2004)**: HL2 bakes radiosity lighting into three lightmaps, one per basis direction, so normal-mapped surfaces still react to the baked light. Moving characters get light from an 'ambient cube' (six colors) sampled from the baked lighting, so they match the room. [Shading in Valve's Source Engine](https://cdn.fastly.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_ShadingInValvesSourceEngine.pdf)
