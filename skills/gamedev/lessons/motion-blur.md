# Motion blur

Also called: motion blur, velocity buffer, motion vectors, shutter angle, per-object motion blur, camera motion blur, TileMax, NeighborMax, reconstruction filter.

Smear each pixel along its motion, past the object's own edge. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/motion-blur/

## Symptoms

- motion blur stops at the edge of moving objects
- the whole screen smears for one frame after a camera cut
- characters blur when they walk on the spot
- spinning wheels look like strobing spokes
- the weapon or HUD is blurred

## Use it when

Use camera and object motion blur in games running at 30 fps or below and in racing games, where speed must read on screen. Use per-object blur for fast spinning things (wheels, rotors, sword swings). Lower it or turn it off at 120 fps and above, where the display already shows smooth motion, and in competitive shooters.

## Not when

Turn it off by default at high frame rates and in competitive games, and always provide an off switch: a sizeable share of players dislike it. Do not use it to cover a frame rate problem; it does not reduce input latency.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Velocity buffer: wrong or missing motion for skinned meshes looks like a bad filter.
- Frame rate: strobing at 30 fps goes away at 60 without any blur.
- Shutter angle: how long the streak is.
- Length limit: smears on camera cuts and quick turns.
- Tile dilation: whether the blur leaves the outline.
- Tap count and jitter: ghost copies against noise.
- Camera and objects apart: many players dislike only the camera part.
- Order: before bloom and the curve, so bright lights streak brightly.

## Shipping bar

What a shipped version does that a first working version leaves out: Call of Duty: Advanced Warfare takes the largest velocity in 20x20 pixel tiles and in each tile's 3x3 neighborhood, blurs along it, weights every sample by depth order and by whether its blur reaches the pixel, rebuilds the background revealed inside a moving silhouette from mirrored samples, and runs a plain color average in tiles whose velocities barely differ.

Signs of the first-try version, to look for in a render or a run:
- A moving object keeps a sharp edge at its silhouette because the blur length comes from the pixel's own velocity
- A visible step between the blur outside the silhouette and the blur inside it
- Detailed background behind a moving object breaks into patches or ghost copies

Measured cost: 0.52 ms on Xbox One for a running scene, as reported in the 2014 talk.

From [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare).

## Targets and checks

Spin an object in front of a static background and check the blur extends past its silhouette onto the background. Walk a character on the spot and check the body does not blur while the limbs do. Cut the camera and check no frame shows a full-screen smear. Read the velocity buffer in a capture: a static scene must be zero everywhere. Move a bar 20 px per frame at a 180 degree shutter: the blur must reach 5 px past each edge. Time TileMax, NeighborMax and reconstruction against your budget. For scale: 0.52 ms on Xbox One while running in Call of Duty: Advanced Warfare (2014). Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write per-pixel screen velocity (current minus previous projected position, in pixels) for all opaque geometry, using last frame's view-projection and last frame's object transforms; skinned and animated objects need their previous positions too. Scale velocity by shutter angle / 360 (start at 180) and halve it, because the taps run from -v to +v. TileMax pass: max-magnitude velocity per K x K tile (K = max blur radius, 16-20 px at 1080p). NeighborMax pass: max over the 3 x 3 tile neighborhood. Reconstruction: if NeighborMax is under 0.5 px output the color unchanged; otherwise take 15-25 jittered samples along NeighborMax, weighting each with McGuire's cone/cylinder terms and a soft depth comparison (foreground over background). Clamp blur length to K. Run before bloom and tone mapping, after TAA. Exclude first-person weapons and the UI. Expose shutter angle, max length and an off switch.

- **Unity:** URP Motion Blur override: Mode Camera Only or Camera and Objects (needs motion vectors), Quality, Intensity, Clamp. HDRP Motion Blur: Intensity, Maximum Velocity, Sample Count, and Camera Clamp Mode with separate Rotation and Translation clamps. Skinned meshes need Skinned Motion Vectors enabled.
- **Unreal:** Post Process Volume > Image Effects > Motion Blur: Amount (0.5 is about a 180 degree shutter), Max (percent of the screen width), Per Object Size, Target FPS (0 follows the real frame rate). Velocity is written by the base or velocity pass; `r.MotionBlurQuality` sets sample count. Show > Visualize > Motion Blur shows the velocity. Keep weapons sharp by drawing them after the effect or giving them zero velocity.
- **Godot:** No built-in motion blur; implement it as a CompositorEffect reading the motion vector buffer (available when TAA or FSR2 is on, or via the Compositor's needs_motion_vectors).

## Traps

Blurring along each pixel's own velocity only, so moving objects never smear over the background. Computing velocity from the camera only, so animated characters stay sharp. Forgetting previous-frame skinning, so the whole character blurs from the root motion alone. Blurring the first-person weapon and HUD. No cap on length, so a camera cut produces a full-screen smear for one frame: reset previous matrices on cuts.

## In VR

Never use camera motion blur in VR: the head moves the camera, and blur that does not match head motion causes nausea. Per-object blur on very fast props is acceptable but rarely worth the cost.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Per-Object Motion Blur](http://john-chapman-graphics.blogspot.com/2013/01/per-object-motion-blur.html) (John Chapman, 2013). The velocity buffer and the simple blur along it, with code and pictures. It stops at the silhouette, which is where the reconstruction filter starts.
- [A Reconstruction Filter for Plausible Motion Blur](https://casual-effects.com/research/McGuire2012Blur/index.html) (Morgan McGuire, Padraic Hennessy, Michael Bukowski, Brian Osman, 2012). The TileMax and NeighborMax passes and the cone, cylinder and depth weights that let blur spread past an object's silhouette. Paper, code and video.
- [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare) (Jorge Jimenez (Activision), 2014). The Call of Duty refinement of McGuire's filter: exact sample weights, a background mirrored across the outline, better sampling patterns, and 0.52 ms on Xbox One.
- [Motion Blur as a Post-Processing Effect, GPU Gems 3 chapter 27](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect) (Gilberto Rosado (Rainbow Studios), 2007). Camera-only motion blur reconstructed from the depth buffer and the previous view-projection matrix: the simplest version, and where it breaks.
- [Post Process Effects in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/post-process-effects-in-unreal-engine) (Epic Games, 2025). The Motion Blur section: Amount, Max, Target FPS and Per Object Size, and the view that shows the velocity.
- [Motion Blur Volume Override reference for URP](https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.0/manual/Post-Processing-Motion-Blur.html) (Unity Technologies, 2025). Camera-only and camera-and-objects modes, quality, intensity and clamp in URP.

Shipped games:

- **Call of Duty: Advanced Warfare**: Each effect got its own small slice of the frame. On Xbox One, bloom cost 0.35 ms, motion blur 0.52 ms while running, and depth of field 1.27 ms in a portrait shot. Bloom shrinks the image with a 13-tap filter, which stopped the pulsing of simpler averages, and grows it back one mip level at a time. On the first shrink, very bright pixels are weighted down in blocks of four to calm flicker. [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare)
