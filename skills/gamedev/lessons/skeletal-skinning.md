# Skeletal animation and skinning

Also called: linear blend skinning, LBS, smooth skinning, skeletal subspace deformation, dual quaternion skinning, DQS, GPU skinning, compute skinning, skin weights, bone influences, bind pose, inverse bind matrix, candy wrapper effect, SkinnedMeshRenderer, Skeletal Mesh, Skeleton3D, Skin Cache, ACL, Animation Compression Library, keyframe reduction, animation compression.

How a character's skin follows the bones inside it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/skeletal-skinning/

## Symptoms

- character's forearm collapses like a candy wrapper when it twists
- elbows and knees pinch or lose volume when bent
- skinned mesh explodes or shrinks to the origin
- character disappears at the edge of the screen while still in view
- skinned characters are expensive on the cpu or gpu

## Use it when

Use skeletal skinning for anything that must bend: characters, creatures, tentacles, a flag or rope as a bone chain. Default to linear blend skinning with 4 influences, because every engine, modeling program and file format assumes it. Reach for dual quaternion skinning only where the candy wrapper shows (forearms, shoulders, twisting hips) and you control the shader. On engines that only ship linear blend, add twist bones and corrective shapes instead. Do not skin what stays rigid: armor plates, weapons and props parent to one bone and cost almost nothing. For hundreds of distant characters, do not skin each one at full rate: use animation LOD, bake the clips into a vertex animation texture, or switch to impostors.

## Not when

Do not skin what does not bend: armor plates, weapons and props parent to one bone. Do not write dual quaternion skinning just because a forearm looks thin; first check the weights and add twist bones, since most engines ship only linear blend skinning and a custom skinner loses their GPU skin cache, batching and tooling. Do not raise the influence count for everyone: more weights make vertices bigger and skinning slower, so give hero faces and hands 8 and keep crowds at 1 or 2. For hundreds of identical background characters, bake the clips into a vertex animation texture instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Where skinning runs: CPU, vertex shader, compute or baked textures
- Bones per character and influences per vertex
- Animation storage: sample rate and encoding
- Instancing: what differs per character
- Blending between clips and its extra reads
- Which characters update less often by distance

## Shipping bar

What a shipped version does that a first working version leaves out: Spellsouls, on phones, had CPU skinning taking two full cores and mesh uploads every frame with 40 units on screen. It moved to GPU skinning from textures: bones are sampled at intervals and baked as dual quaternions into two textures, an instance carries only its animation time, bilinear filtering does the interpolation, and a sampling rate of 15 per second looked good enough. Blending two animations costs double the texture reads.

Signs of the first-try version, to look for in a render or a run:
- Frame time rises with the number of animated characters and sits on the CPU
- Vertex buffers are uploaded every frame
- Identical characters cannot be drawn instanced
- Each vertex rebuilds and interpolates full matrices with six texture reads per bone

Measured cost: On their mobile target, CPU skinning of a 40-unit endgame took two full cores (slide 29).

From [Shading of 'Spellsouls': Achieving AAA Quality on Mobile](https://media.gdcvault.com/gdc2018/presentations/Stetic-Kozic_Srdja_Shading%20of%20Spellsouls.pdf).

## Targets and checks

Test three things. With every bone at its bind transform, skinned vertices must equal the mesh within 1e-5 and each weight set must sum to 1 within 1e-3 (this catches wrong inverse binds and bone order). Twist a forearm bone 180 degrees and print the smallest wrist-vertex distance to the axis: linear blend drops half-weighted vertices to about 0, dual quaternion stays above 95% of the rest radius. Skin the compressed and the raw clip at every frame and assert the largest vertex difference is under 1 mm for hero characters (3 mm for background ones), and log skinning time per 1000 vertices. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a CPU reference skinner with a debug viewer. Data: skeleton as parent-before-child arrays with a local bind pose; per vertex 4 joint indices and 4 weights (sorted, normalized); inverseBind[j] = inverse(modelBind[j]). Each frame: sample the clip to local translation/rotation/scale (lerp, and nlerp with a sign flip when dot < 0), accumulate to model space, skin[j] = model[j] * inverseBind[j], v' = sum(w_i * skin[j_i] * v). Add a toggle for dual quaternion skinning. Add three tests: the bind pose must reproduce the mesh within 1e-5, a 180-degree forearm twist must print the minimum wrist radius for both methods, and a clip-compression test that reports the largest skin-space error. Then port the same math to a vertex shader.

- **Unity:** SkinnedMeshRenderer. Weights per vertex: Project Settings > Quality > Skin Weights is a global cap (1, 2 or 4 Bones, or Unlimited). The component's Quality sets its own cap, and must stay on Auto if you want more than four, and the model importer's Skin Weights decides what the mesh stores. Player Settings > Other Settings > Rendering > GPU Skinning picks CPU, GPU or GPU (Batched) deformation (PlayerSettings.meshDeformation; GPU Batched is the default and needs compute shaders). Clip import > Animation > Anim. Compression offers Off, Keyframe Reduction or Optimal, with rotation (degrees), position and scale (percent) error limits. No built-in dual quaternion skinning. Update When Offscreen is off by default, so check the bounds if a mesh pops at the screen edge.
- **Unreal:** Skeletal Mesh with three render paths: GPUSkinVertexFactory (vertex shader), the Skin Cache (compute shader, Project Settings > Engine > Rendering > Optimizations > Support Compute Skin Cache) and Deformer Graph. The default is 4 or 8 influences per vertex depending on platform. Turn on Unlimited Bone Influences under Project Settings > Engine > Rendering > Skinning (editor restart, then reimport meshes; capped at 12 in practice) and lower it per mesh with the Bone Influence Limit in LOD Build Settings (0 uses the project default). Mobile caps bones per section at 75 by default. Enable the Animation Compression Library plugin; the docs recommend its ACL codec for most projects.
- **Godot:** MeshInstance3D with a Skeleton3D and a Skin resource that holds the bind poses. Meshes carry 4 bone weights per vertex, or 8 when the array format sets ARRAY_FLAG_USE_8_BONE_WEIGHTS. Skeleton3D.show_rest_only previews the rest pose, and SkeletonModifier3D nodes run after the AnimationMixer, so IK and look-at sit on top of the clip. There is no built-in dual quaternion skinning.

## Traps

Blending in the wrong space: blend local rotations (or whole poses), never model-space matrices, and never Euler angles. Skipping the inverse bind matrix or taking it from a different pose than the mesh was modeled in, which makes the mesh explode or collapse around the origin. Letting an importer cap influences at 4 or 8 without renormalizing, so weights no longer sum to one and vertices shrink toward the origin. Interpolating quaternions without the dot-product sign check, so an arm spins the long way round. Using non-uniform bone scale with linear blend (it shears) or with dual quaternions (they carry no scale at all). Culling with bind-pose bounds, so a skinned mesh disappears at the screen edge while its animation reaches outside the box.

## Variants

How a vertex follows the skeleton, from the cheapest and oldest to the newest. Almost every shipped game uses the second row, with the later rows as add-ons or replacements for the joints that need them.

- **Rigid skinning** (1990s): Every vertex follows exactly one bone, like a puppet made of stiff parts. Cost: Cheapest: one matrix per vertex, no weights to store.. Good: Fast, trivial, fine for robots, armor and low-poly or stylized figures.. Watch out: Cracks and kinks at every joint; skin never stretches..
- **Linear blend skinning** (late 1980s): Move each vertex by the weighted average of its bones' matrices (4 weights is the norm). Cost: Cheap: 4 matrix-vector products per vertex, 12 floats per bone.. Good: Simple, supported everywhere, easy to author and compress.. Watch out: Candy-wrapper collapse on twists and lost volume on strong bends..
- **Pose space deformation** (2000): Keep linear blend skinning and add sculpted corrective shapes that fade in as joints reach certain poses. Cost: Medium: extra blend-shape work per frame and authoring time per joint.. Good: Artist-controlled muscle bulges and fixed elbows, shoulders and wrists.. Watch out: Needs authoring per pose; every extra joint adds a shape set..
- **Dual quaternion skinning** (2007): Blend each bone as a unit dual quaternion (a rotation and a translation together), then normalize. Cost: Similar to linear blend: 8 floats per bone instead of 12, a few more instructions per vertex.. Good: No candy wrapper, volume kept on twists, easy to drop into a vertex shader.. Watch out: Bulges near strongly bent joints and cannot carry bone scale or shear..
- **Optimized centers of rotation** (2016): Precompute a center of rotation for each vertex from its weights and blend rotations around it. Cost: One extra float3 per vertex and a slightly heavier shader.. Good: Removes candy wrapper and most bulging while keeping scale and the usual weights.. Watch out: Precompute step, custom shader, little engine support out of the box..

## In VR

Tight frame budgets (11.1 ms at 90 Hz) make skinned vertices count. Vertex-shader skinning repeats for every pass that draws the mesh (depth, shadows, both eyes unless single-pass stereo), while a compute skin cache skins once per frame. Keep the hands you see up close at full quality and cut weights and bones on everything else.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Skinning: Real-time Shape Deformation](https://skinning.org/) (Alec Jacobson, Zhigang Deng, Ladislav Kavan, JP Lewis, 2014). Free course notes and slides. Start with Part I, which builds up skinning from the simplest form. The course covers every family in the table: linear blend, dual quaternion, automatic weights, example-based correctives and skinning decomposition.
- [Skinning with Dual Quaternions](https://users.cs.utah.edu/~ladislav/kavan07skinning/kavan07skinning.html) (Ladislav Kavan, Steven Collins, Jiří Žára, Carol O'Sullivan, 2007). The paper behind dual quaternion skinning. The page has the free PDF and a video that shows the candy-wrapper collapse of linear blend skinning next to the fix.
- [Real-time skeletal skinning with optimized centers of rotation](https://doi.org/10.1145/2897824.2925959) (Binh Huy Le, Jessica K. Hodgins, 2016). A fix for the candy wrapper that keeps the weights and the shader nearly unchanged, with a precomputed center of rotation for each vertex. Useful when dual quaternion bulging bothers you.
- [Understanding Slerp, Then Not Using It](http://number-none.com/product/Understanding%20Slerp,%20Then%20Not%20Using%20It/) (Jonathan Blow, 2004). Why animation systems blend rotations with a normalized lerp (nlerp) instead of slerp: nearly the same path, much cheaper, and what an animation blend actually needs.
- [glTF 2.0 Specification: Skins](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) (Khronos Group, 2021). The cleanest written definition of joints, inverse bind matrices and JOINTS_0 / WEIGHTS_0 vertex attributes, with at most 4 influences per set. Read the Skins section before writing an importer.
- [Animation Compression: Table of Contents](https://nfrechette.github.io/2016/10/21/anim_compression_toc) (Nicholas Frechette, 2016). A free series that explains how animation clips are stored and shrunk: constant tracks, range reduction, quantization, sample reduction, and how to measure the error at the skin instead of the bone.
- [Animation Compression Library (ACL)](https://github.com/nfrechette/acl) (Nicholas Frechette, 2017). Open-source, production-tested clip compression for engines, with a documentation site and benchmarks. Read it to see what a good codec optimizes: error first, then decompression speed, then size.
- [Skeletal Mesh Rendering Paths in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/skeletal-mesh-rendering-paths-in-unreal-engine) (Epic Games, 2026). How a real engine skins: GPU vertex shader, compute Skin Cache, Deformer Graph, bone limits per section, default versus unlimited bone influences.
- [GPU Gems: Programming Techniques, Tips, and Tricks for Real-Time Graphics](https://developer.nvidia.com/gpugems/gpugems/contributors) (Randima Fernando (ed.), 2004, Ch. 4 Animation in the "Dawn" Demo). A complete early GPU skinning walkthrough, including how bone matrices reach the vertex shader and how it combines with blend shapes.
- [Game Engine Architecture, 3rd ed.](https://www.gameenginebook.com/) (Jason Gregory (Naughty Dog), 2018, Ch. 12 Animation Systems). Local versus model space, clip sampling, blending, skinning matrices and compression as one engine pipeline, written by a studio programmer.
- [Shading of 'Spellsouls': Achieving AAA Quality on Mobile](https://media.gdcvault.com/gdc2018/presentations/Stetic-Kozic_Srdja_Shading%20of%20Spellsouls.pdf) (Srdja Stetic-Kozic, 2018). A shipped mobile game moves skinning to the GPU with baked dual quaternion textures and instancing.

Shipped games:

- **Spellsouls: Duel of Legends**: Nordeus baked bone transforms into textures. Interpolating two matrix samples took six texture reads per bone influence. Dual quaternions fit into two textures and let the hardware filter samples recorded at 15 frames per second. [Shading of 'Spellsouls': Achieving AAA Quality on Mobile](https://media.gdcvault.com/gdc2018/presentations/Stetic-Kozic_Srdja_Shading%20of%20Spellsouls.pdf)
