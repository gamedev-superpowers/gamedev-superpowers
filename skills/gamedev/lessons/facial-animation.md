# Blend shapes and facial animation

Also called: morph targets, blend shapes, blendshapes, shape keys, FACS, action units, ARKit blendshapes, ARKit 52, Live Link Face, MetaHuman Animator, MetaHuman, RigLogic, DNA file, visemes, lip sync, Oculus Lipsync, Meta Lipsync, Rhubarb Lip Sync, JALI, Preston Blair mouth shapes, corrective shapes, combination shapes, pose space deformation, saccades, eye look-at, XRFaceModifier3D, facial rig.

Sliders that open the jaw, raise a brow and make a mouth talk. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/facial-animation/

## Symptoms

- mouth does not match the voice lines
- face looks dead or the eyes just stare
- smile and jaw open together look broken
- facial animation uses too much memory
- iphone face capture drives the wrong eye

## Use it when

Use blend shapes for the detail of the face (lips, brows, cheeks, eyelids) and whenever the same weights should come from capture, lip sync and sliders. Use face bones when memory or skinning budgets are tight (mobile, crowds, VR avatars) or the head must scale, stretch or be stylised. Compress shapes into bones for the lowest tier. Use a hybrid of bones, blend shapes and wrinkle maps for hero characters. Do not build a 52-shape face for a character who is small on screen or drawn in 2D: swap 6 to 9 mouth sprites (Rhubarb outputs exactly that) and add a blink. Do not rely on audio-driven lip sync alone for hero cutscenes; use it as a base layer under hand or capture passes.

## Not when

Do not build 52 blend shapes for a face that is a few dozen pixels tall, for pixel-art or 2D characters (swap mouth sprites) or for a crowd (use face bones or a texture-based face). Do not use runtime audio lip sync as the only source for a hero close-up; layer it under hand-made or captured brows, eyes and head motion. If you only need talking, a single jawOpen driven by the audio volume is better than a badly mapped viseme set.

## Targets and checks

Set all 52 weights to 0 and check the mesh equals the neutral shape within 1e-5. Set each weight to 1 alone and compare with the sculpt (worst vertex error under 0.1 mm). Sweep jawOpen from 0 to 1 with mouthClose at the same value: the lips must stay sealed without crossing. Then set mouthClose alone and check that the clamp holds it at jawOpen. For lip sync, feed a recording of 'ba ba ba' and plot the closed-lips viseme (PP) against the waveform: the closure weight should pass 0.9 within about 50 ms of each 'b'. Count blinks over 60 s of idle (about 12 to 20) and saccades. Print blend shape memory per character and keep it under a budget, for example 10 to 20 MB for a hero and under 1 MB for a crowd member. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a face driver. A mesh has a neutral shape and 52 named shapes (ARKit names). A FaceRig holds one weight per name (0 to 1), smooths it and applies it. Inputs: a slider panel; a viseme track of (time, viseme, weight) mapped onto the ARKit shapes (jawOpen, mouthClose, mouthFunnel, mouthPucker, mouthSmile...), sampled about 50 ms ahead of the audio and smoothed with a half-life of about 40 ms, except m, b and p, which must close the lips fully and need about 15 ms; and an eye controller: look-at target, eyes lead the head by about 50 ms, a saccade to a nearby point every 0.5 to 2 s, a blink every 3 to 5 s lasting 0.15 s, closing faster than opening. Add corrective shapes driven by the product of two weights. Debug view: weight bars, eye target, current viseme name. Print blend shape memory at load.

- **Unity:** SkinnedMeshRenderer.SetBlendShapeWeight(index, weight) uses a 0 to 100 scale (0 no influence, 100 full), unlike ARKit's 0 to 1, so scale on the way in. Export from your DCC with blend shapes enabled (FBX: Enable exporting blend shapes for deformed models); runtime meshes use Mesh.AddBlendShapeFrame with delta arrays the size of the vertex count for positions, normals and tangents (normals and tangents may be null). Mesh deformation can run on the GPU: PlayerSettings.meshDeformation offers CPU, GPU and GPUBatched, which groups many meshes and blend shapes into fewer compute dispatches and suits high-end hardware. Phone capture arrives through AR Foundation's ARKit face tracking. For eyes use the Animator's look-at IK or the Animation Rigging package's Multi-Aim Constraint.
- **Unreal:** Morph targets are driven by animation curves that share the morph target's name, or by the Set Morph Target node. MetaHuman faces combine joints, blend shapes and animated wrinkle maps, evaluated from a DNA file: its Behavior layer computes corrective expressions, joint transforms, blend shape channel weights and animated map weights at runtime. MetaHuman Animator solves facial animation from real-time mono video, a webcam, a phone running Live Link Face, or audio, and offline from iPhone TrueDepth or stereo head-camera depth data, mono video or audio. Epic's MetaHuman DNA Calibration repository states that it is not updated for characters created in UE 5.6 and stays compatible with 5.5 or earlier.
- **Godot:** MeshInstance3D.set_blend_shape_value(index, value) and find_blend_shape_by_name(name) drive shapes; imported glTF morph targets arrive as blend shapes, and ArrayMesh.blend_shape_mode defaults to relative. XRFaceModifier3D (marked experimental) drives a face mesh from an XRFaceTracker by blend shape name, supporting Unified Expressions, ARKit and SRanipal names; XRFaceTracker itself stores 143 Unified Expressions entries. Aim eyes with LookAtModifier3D. There is no built-in lip sync, so feed visemes (for example Rhubarb's output) to the weights yourself.

## Traps

Letting weights run unclamped, or raising mouthClose without jawOpen. In ARKit's set mouthClose seals the lips over an open jaw, so on its own it pushes them through each other. Clamp every weight, keep mouthClose at or below jawOpen, and add correctives. Mixing up left and right: ARKit's names are relative to the face, not to the viewer, and the camera image is mirrored, so test with a one-eye wink. Feeding raw audio visemes straight to the mouth with no smoothing, so it flickers; smooth the weights and let the shape start slightly before the sound. Keeping every shape at every level of detail: far heads should drop shapes or switch to bones, and the GPU cost scales with the shapes that are active, so skip weights at zero. Giving the eyes no saccades or blinks, which makes a dead stare. Letting lip sync and capture write all 52 channels, so the sync wipes out the brows; split upper face and lower face between sources.

## Variants

Ways to deform a face, from the long-standing basics to the full hybrids of today.

- **Face bones (joints)** (classic): Joints around the mouth, brows and eyelids move groups of vertices by skinning. Cost: a few dozen to a few hundred joints. Good: Tiny memory, fast, and works with any animation system and with scaling.. Watch out: Hard to get fine, sculpted shapes; needs careful skin weights..
- **Delta blend shapes** (classic): Store the offset of the changed vertices for each pose and add the weighted sum to the neutral mesh. Cost: memory grows with shapes x vertices; GPU time with active shapes. Good: Exactly the sculpted shape; weights are easy to capture, mix and retarget.. Watch out: Linear: combinations look wrong without correctives..
- **Corrective and combination shapes** (2000): Extra shapes that switch on near a pose or when several weights are high together. Cost: dozens to hundreds of extra shapes. Good: Fixes the overlaps of linear blending.. Watch out: Authoring effort grows fast with combinations..
- **Blend shapes compressed to bones** (2013): Fit the scanned blendshape animation to a small bone rig, and keep the fine detail in blended wrinkle maps. Cost: about 70 bones and a 3,000-point mesh for Digital Ira. Good: Fits a game budget and keeps the scanned look.. Watch out: An offline solve; loses what the bones cannot express..
- **Audio-driven visemes (JALI)** (2016): Generate jaw and lip animation from the audio and a transcript on a FACS-based rig. Cost: an offline or real-time solve per line. Good: Lip sync for every language and every line with little animator work.. Watch out: Reads as generic without a pass for eyes, brows and head..
- **FACS-style capture set (ARKit 52)** (2017): A fixed set of 52 named coefficients that a phone camera reports each frame. Cost: a phone with a depth camera; one weight per shape. Good: One standard that capture, lip sync and many avatar formats share.. Watch out: 52 shapes are coarse for hero faces; left and right are relative to the face..
- **Hybrid joints, shapes and maps (MetaHuman)** (2021): A rig description that evaluates correctives, joint transforms, blend shape weights and animated map weights from a few controls. Cost: a runtime rig evaluation per face. Good: Hero quality with solved capture from a phone or a head camera.. Watch out: Heavy; tied to Epic's tools and license..

## In VR

Headsets with face tracking expose weights that map straight onto blend shapes (Godot's XRFaceTracker, OpenXR face tracking extensions). Meta's Movement SDK can deliver the 15 visemes from audio alone through the XR_META_face_tracking_visemes extension, according to Meta's Unreal page. Faces are seen at arm's length in mirrors, so spend the budget on the eyes and mouth corners and give crowd avatars a bone-only or few-shape face.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Practice and Theory of Blendshape Facial Models](https://scribblethink.org/Work/Pdfs/blendshapes_MAIN.pdf) (J.P. Lewis, Ken Anjyo, Taehyun Rhee, Mengjie Zhang, Fred Pighin, Zhigang Deng, 2014). The survey of the whole technique: delta blendshapes, FACS-based targets, combination (corrective) shapes, local control, and why hundreds of targets are mostly combinations. Gollum's face had 675 targets. This is an author-hosted adapted copy; the published record is DOI 10.2312/egst.20141042.
- [ARFaceAnchor.BlendShapeLocation](https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapelocation) (Apple, 2026). The reference list of the 52 ARKit coefficients (eyes 14, mouth and jaw 27, brows, cheeks and nose 10, tongue 1), each 0.0 neutral to 1.0 maximum, with left and right relative to the face. The de facto standard set for capture and lip sync.
- [Facial Action Coding System](https://www.paulekman.com/facial-action-coding-system/) (Paul Ekman Group, 2002). What FACS is: an anatomical system that breaks visible facial movement into action units. Animators and computer scientists use it as the vocabulary for shapes and capture. The manual itself is first published 1978 and revised 2002.
- [Pose Space Deformation: A Unified Approach to Shape Interpolation and Skeleton-Driven Deformation](https://doi.org/10.1145/344779.344862) (J.P. Lewis, Matt Cordner, Nickson Fong, 2000). The origin of corrective shapes driven by pose: extra sculpted shapes that switch on near a given pose or weight combination, used for joints and for faces.
- [JALI: An Animator-Centric Viseme Model for Expressive Lip Synchronization](https://www.dgp.toronto.edu/~elf/JALISIG16.pdf) (Pif Edwards, Chris Landreth, Eugene Fiume, Karan Singh, 2016). Lip sync from an audio track and a transcript by modelling jaw and lip as two separate controls on a FACS-based rig, so the same phoneme can look different when whispered or shouted. The paper behind most modern procedural lip sync.
- [Cyberpunk 2077: a new look at JALI tech for facial animation](https://80.lv/articles/cyberpunk-2077-a-new-look-at-jali-tech-for-facial-animation) (Arti Sergeev (80.lv), 2020). A shipped-game account of audio-driven facial animation: it quotes the Cyberpunk 2077 team on using JALI to animate dialogue. The SIGGRAPH 2020 talk 'JALI-Driven Expressive Facial Animation and Multilingual Speech in Cyberpunk 2077' (DOI 10.1145/3388767.3407339) has the detail.
- [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) (Daniel S. Wolf, 2015). Command-line lip sync for 2D and simple 3D: a WAV or Ogg file in, a timed list of 6 to 9 mouth shapes (A to H, X) out as TSV, XML or JSON. English by default; a phonetic recogniser works for other languages.
- [Digital Ira and Beyond: Creating Photoreal Real-Time Digital Characters](https://vgl.ict.usc.edu/Publications/2014/Digital%20Ira%20and%20Beyond%20Creating%20Photoreal%20Real-Time%20Digital%20Characters.pdf) (Javier von der Pahlen, Jorge Jimenez, Etienne Danvoye, Paul Debevec, Graham Fyffe, Oleg Alexander, 2014). How a scanned blendshape face was compressed for a game: the blendshape animation fitted to about 70 bones and a 3,000-point mesh, with stress-driven maps for wrinkles on top. A model for trading shapes for bones.
- [MetaHuman Animator](https://dev.epicgames.com/documentation/metahuman/metahuman-animator-in-unreal-engine) (Epic Games, 2026). Epic's capture-to-face workflows: real time from mono video, webcam, a phone running Live Link Face, or audio; offline from iPhone TrueDepth or stereo head-camera depth, mono video or audio. Results arrive as animation curves on an Animation Sequence or Level Sequence.

Shipped games:

- **Cyberpunk 2077**: CD Projekt Red used JALI to automate facial animation. A useful test is to compare the same conversation in two languages and watch whether the mouth follows the new recording. [Cyberpunk 2077: A New Look at JALI Tech for Facial Animation](https://80.lv/articles/cyberpunk-2077-a-new-look-at-jali-tech-for-facial-animation)
