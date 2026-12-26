# Vertex animation textures

Also called: VAT, vertex animation texture, animation texture, baked vertex animation, GPU crowd animation, bone animation texture, Houdini VAT, World Position Offset animation, morph texture, boneless animation.

Bake the motion into a picture and let the vertex shader replay it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/vertex-animation-textures/

## Symptoms

- my vertex animation texture makes the mesh explode
- vertices jitter or swim on slow movements
- lighting stays stuck in the first pose
- the object disappears when the camera turns
- shadows do not move with the animation
- the crowd all moves in sync
- one clip flickers into another at the end
- hundreds of animated characters kill the frame rate
- rotating debris shrinks or bends between frames

## Use it when

For motion that is expensive to compute and the same each time: collapses, cloth flags, splashes, goo, creatures made of simulation, and large crowds of simple characters. For a few characters up close that blend many animations or plant their feet, keep skeletal animation. For a large crowd with many long clips, storing bone transforms in the texture and skinning on the GPU takes far less memory than storing every vertex. For pieces the player can push, use real physics bodies, or swap to them when the bake ends.

## Not when

Do not use it where motion must answer gameplay: ragdolls, aimed limbs, feet on uneven ground, pieces that block the player. Do not store every vertex of a detailed character with many long clips; bake bones or use skeletal meshes with animation sharing. Do not use it for two or three objects that the normal animation system already handles.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- vertex count: texture width and vertex shader cost
- baked frame rate and clip length: texture height
- bit depth and bounds size: the step between storable positions
- normal storage: separate texture, packed, or left stale
- row interpolation: smoothness against extra fetches
- bake type: per vertex, per rigid piece, per bone or remeshed
- level of detail: far copies with fewer vertices
- per-instance time offset and clip choice: whether the crowd marches in step
- clip blending: a second set of fetches, and straight-line shortcuts through rotations
- shadow casting: the vertex work repeats for every shadow pass
- mesh bounds: culling errors

## Targets and checks

Play the bake at one tenth speed and compare silhouettes with the source at the first, middle and last frame. Look at slow motion up close for jitter. Rotate the camera so the rest pose leaves the screen while the animated parts do not, and check nothing pops out. Check shadows. Report texture memory per clip and vertex shader milliseconds with the largest crowd on the target device. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Bake the motion offline into a texture with one column per vertex and one row per frame, storing offsets from the rest mesh, plus a second texture for normals. Put each vertex's column in a spare UV set or use the vertex index. Sample with point filtering, no mipmaps, no compression, linear color, and interpolate two rows in the shader. Start at 30 baked frames per second and 16-bit float textures; drop to 8 bits only after checking precision on the target device. Expand the mesh bounds to cover the whole motion. Give each instance its own time and clip offset. Apply the same offset in shadow and depth passes. For rigid debris store a position and quaternion per piece with its pivot, and interpolate rotation as a quaternion.

- **Unity:** Sample Texture 2D LOD node in the vertex stage, with the Vertex ID node or a spare UV set for the column. Texture in RGBAHalf or RGBAFloat, sRGB off, Point filter, no mipmaps, no compression. In URP and HDRP, GPU instancing works with a custom shader only when the SRP Batcher is off or the shader is not compatible with it. SideFX Labs has a Unity package for URP that reads its bakes.
- **Unreal:** Sample the textures into World Position Offset on a Static Mesh, and feed the baked normals to the material's Normal input, in the space that input expects. Culling keeps using the original bounds, so raise the mesh's Scale Bounds property. Instanced Static Mesh component for copies, with Per Instance Custom Data for the time offset. SideFX Labs has a content plugin that reads its bakes. Epic's own Vertex Animation Tool is a 3ds Max script, limited to 8,192 vertices in one texture.
- **Godot:** Spatial shader vertex() with texelFetch, or textureLod with filter_nearest on the sampler, and VERTEX_ID for the column. MultiMeshInstance3D for crowds, with use_custom_data on and INSTANCE_CUSTOM read in the shader, and a custom_aabb that covers the motion.

## Traps

Importing the textures as color images, with sRGB or block compression on. Sampling on the edge between two texels, so a vertex borrows its neighbor's position. Trusting the vertex index after an importer has split or reordered the vertices. Reading the rows from the wrong end, so the clip runs backwards. Letting bilinear filtering blend the last frame of one clip into the first of the next: repeat the end frame as padding, or blend rows yourself. Keeping the rest pose bounding box, so the object vanishes while part of it is still on screen. Updating positions and forgetting normals, which leaves lighting frozen in the first pose. Changing playback speed by multiplying the global clock, which makes the animation jump; advance a per-object time instead.

## In VR

Baked geometry holds up in stereo where flat cards do not, so it suits close debris and creatures. Watch vertex cost, which is paid once per eye unless single-pass rendering is on.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Labs Vertex Animation Textures 3.0](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.0.html) (SideFX, docs). The four kinds of bake and every choice about precision, normals, rotation and level of detail, with what each one costs.
- [Vertex Animation Texture (VAT)](https://stoyan3d.wordpress.com/2021/07/23/vertex-animation-texture-vat/) (Stoyan Dimitrov (Space Ape Games), 2021). A mobile crowd from bake to shader, with the measured limit before and after and the bugs met on the way.
- [Technical Artist Bootcamp: Introduction to Proceduralism](https://www.youtube.com/watch?v=-LHj7-kROoo) (Luiz Kruel (SideFX), 2017, Minutes 38 to 44). Cloth, debris, fluid and sprites explained one after another, with what each stores.
- [Using Vertex Animation Texture for Complex Visual Effects](https://www.gamedeveloper.com/art/using-vertex-animation-texture-for-complex-visual-effects) (Game Developer, article). Which combat effects in the game Gord needed baked geometry, and why a skeleton could not do them.
- [Animated Crowd Rendering](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering) (Bryan Dudash, 2007). The alternative for big crowds with many clips: put bone matrices in the texture and add levels of detail.
- [Vertex Animation Tool in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/vertex-animation-tool-in-unreal-engine) (Epic Games, docs). The vertex limit that comes from the largest texture size, and what the built-in script cannot bake.
- [Spatial shaders](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/spatial_shader.html) (Godot Engine contributors, Vertex built-ins). The vertex index and the other inputs a Godot version needs.
