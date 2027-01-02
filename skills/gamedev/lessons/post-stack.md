# The post-processing stack

Also called: post-processing, post stack, post-process volume, uber pass, full-screen pass, Volume override, WorldEnvironment.

The image after the image: what happens to a frame between the renderer and your screen. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/post-stack/

## Symptoms

- the game looks flat and gray compared with screenshots from the engine
- lights clip to flat white blobs
- the UI glows or has grain on it
- post effects cost several milliseconds
- bloom does nothing after tone mapping

## Use it when

Use a stack in any 3D game that renders lighting in HDR: tone mapping alone is mandatory there, and bloom, grading and lens effects are the cheapest way to set a mood. Keep it small on mobile and standalone VR, where every full-screen pass costs bandwidth: tone map and grade in one pass, and drop the rest. A flat 2D game with hand-picked colors may need nothing but a final color grade.

## Not when

Do not add effects to fix lighting or materials that are wrong: a grade cannot repair flat lighting. Do not ship every effect at default strength; each one should earn its cost in milliseconds. Skip the stack for pixel art and flat 2D styles that depend on exact palette colors, except perhaps a final grade.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Scene lighting and exposure: the usual cause of a flat image, and no pass repairs it.
- Buffer format: an 8-bit scene target clips before bloom and the curve see anything.
- Pass order: bloom before the curve, a painted LUT after the sRGB encode, UI last.
- Tone curve: sets contrast for the whole game, so choose it before any grade.
- Effect strength: several mild layers beat one strong one.
- Pass merging: per-pixel steps in one shader save bandwidth.
- Resolution: bloom and blur at half size, the final pass at full size.

## Shipping bar

What a shipped version does that a first working version leaves out: One frame runs temporal anti-aliasing and motion blur from a velocity buffer, builds bloom from a downscaled chain, measures average luminance, then adds bloom and lens effects to the HDR image and applies exposure, filmic tone mapping and grading in one final pass, with the interface drawn to its own premultiplied buffer and blended on last.

Signs of the first-try version, to look for in a render or a run:
- The interface blooms, grades or blurs with the scene
- Bloom is added after tone mapping
- Several full-screen passes each read and write the whole image for one small effect
- Grain or vignette is smeared by the temporal pass

From [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/).

## Targets and checks

Toggle each pass and capture before and after: with a pass disabled the output must match the previous pass exactly. Check in a frame capture (RenderDoc, PIX) that passes run in the order listed and that the UI is drawn after the last post pass. Read GPU timestamps around the whole stack and per pass; compare the total with your budget, and check that it stays the same when the scene gets busier. Confirm the scene target is a float format (RGBA16F or R11G11B10F) by inspecting it in the capture. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build the post stack as an ordered list of full-screen passes on an RGBA16F scene target. Fixed order: (1) temporal anti-aliasing, (2) depth of field and motion blur, (3) bloom on HDR values, (4) exposure, (5) tone mapping and vignette, (6) sRGB encode, then the color grade (LUT), (7) film grain, (8) UI composited after the stack. Run 4 to 7 in one shader; chromatic aberration is an offset on its scene reads. Each pass reads the previous output and writes a new target; ping-pong two targets instead of allocating per pass. Give every pass an enable flag and a debug toggle that shows the frame after that pass. Time each pass with a GPU timestamp query and log the total against a budget you set from the frame time. Do not apply bloom or exposure after tone mapping, and do not draw UI before the stack.

- **Unity:** URP: tick Post Processing on the camera and add a Global Volume with a profile; each override (Bloom, Tonemapping, Color Adjustments, Vignette, Film Grain) is one layer. URP runs most of them in a single uber pass after bloom, in this order: vignette, color grading with tone mapping, film grain, dithering. HDRP has the same Volume system with more overrides and a fixed order you cannot change, plus Custom Post Process injection points (Before TAA, Before Post Process, After Post Process Blurs, After Post Process).
- **Unreal:** Post Process Volume (set Infinite Extent for a global one) holds every layer: Bloom, Exposure, Chromatic Aberration, Film (tone mapper), Color Grading, Vignette, Film Grain. Order is fixed by the renderer: the Color Grading wheels run before the tone mapper and a Color Grading LUT after it. Custom passes are post-process materials with a Blendable Location (Before Tonemapping, After Tonemapping, Before Translucency; names differ between 5.x versions). Use `ShowFlag.PostProcessing 0` to see the raw frame.
- **Godot:** WorldEnvironment > Environment: Glow, Tonemap, Adjustments (with a color correction texture) in that order; Camera Attributes hold exposure and depth of field. Custom passes are CompositorEffect resources (Godot 4.3+) at a callback point; the last one, post-transparent, still runs before all built-in post effects.
- **Web:** Three.js with WebGLRenderer: EffectComposer runs its passes in the order you add them. Start with RenderPass, end with OutputPass, which does the tone mapping and the conversion to sRGB, and put FXAA after it because it needs sRGB. Call composer.render() instead of renderer.render(). With WebGPURenderer, use RenderPipeline. Docs: [EffectComposer](https://threejs.org/docs/#examples/en/postprocessing/EffectComposer), [OutputPass](https://threejs.org/docs/#examples/en/postprocessing/OutputPass).

## Traps

Running bloom or exposure after the tone mapper, where bright values are already gone. Drawing the UI first, so it gets bloomed, graded and grained. One pass per effect with a new full-resolution target each time, when several (exposure, tone map, grade, vignette, grain) fit in a single uber pass. Leaving every effect at full strength because each one looked good alone.

## In VR

Every full-screen pass runs once per eye at a resolution higher than the panel, and on standalone headsets each pass is a round trip to main memory. Merge tone mapping, grading and vignette into one pass, skip motion blur and depth of field entirely (they cause discomfort in a headset), and keep bloom to a few low-resolution mips.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/) (Adrian Courrèges, 2016). A frame of a shipped game taken apart pass by pass, ending with TAA, motion blur, bloom, tone mapping and the UI, so you can see what each pass adds.
- [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare) (Jorge Jimenez (Activision), 2014). A complete shipped post pipeline from one AAA game: bloom, depth of field, motion blur and their order, with timings on console.
- [Filmic Tonemapping Operators](http://filmicworlds.com/blog/filmic-tonemapping-operators/) (John Hable, 2010). Side-by-side images of the same HDR frame with no tone mapping, Reinhard and the Uncharted 2 filmic curve: the clearest demonstration of why the raw frame looks wrong.
- [Add post-processing in URP](https://docs.unity3d.com/Packages/com.unity.render-pipelines.universal@17.0/manual/integration-with-post-processing.html) (Unity Technologies, 2025). How URP runs its Volume overrides as one stack on the camera, and which effects run in the single uber pass.
- [Environment and post-processing](https://docs.godotengine.org/en/stable/tutorials/3d/environment_and_post_processing.html) (Godot Engine). Godot's fixed post order in the Environment resource: glow (bloom) before tonemap, then adjustments and the color correction LUT.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 12 Image-Space Effects). The textbook overview of image-space passes and why they run in this order.

Shipped games:

- **Call of Duty: Advanced Warfare**: Each effect got its own small slice of the frame. On Xbox One, bloom cost 0.35 ms, motion blur 0.52 ms while running, and depth of field 1.27 ms in a portrait shot. Bloom shrinks the image with a 13-tap filter, which stopped the pulsing of simpler averages, and grows it back one mip level at a time. On the first shrink, very bright pixels are weighted down in blocks of four to calm flicker. [Next Generation Post Processing in Call of Duty: Advanced Warfare](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare)
- **Thumper**: They built one smooth bending track with a vertex shader, made turns something you lean into with a held button, and tuned post-processing to lead the eye to the next cue. [Seven Years in Alpha: The Thumper Postmortem](https://www.youtube.com/watch?v=ckm8_SEIXQM)
