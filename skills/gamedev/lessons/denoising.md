# Ray tracing denoisers

Also called: denoiser, NRD, NVIDIA Real-Time Denoisers, SVGF, ReBLUR, OptiX denoiser, OIDN, Open Image Denoise, DLSS Ray Reconstruction, ray reconstruction, temporal accumulation, noisy ray tracing.

Turn one noisy sample per pixel into a calm picture. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/denoising/

## Symptoms

- ghost trails behind moving characters in reflections or GI
- a light switches off but the room fades to dark over a second
- noisy halos appear around objects as they move (disocclusion)
- blotchy, crawling patterns on flat walls
- textures look smeared on surfaces with ray-traced lighting

## Use it when

Any time you trace fewer than a few rays per pixel: RT shadows, AO, reflections, GI, path tracing. Use vendor libraries (NRD, DLSS RR, FidelityFX) when available; write your own only for simple signals like shadows or AO.

## Not when

Don't denoise images that already have plenty of samples (offline renders, baked lighting), and don't hand-write a denoiser when the engine or a vendor library (NRD, DLSS Ray Reconstruction, OIDN) is available; write your own only for simple signals such as shadows or AO. In VR, temporal denoising causes ghosting and eye differences, so prefer low-noise sources. Don't run TAA or an upscaler on the noisy image before the denoiser.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Rays per pixel and how they are distributed: the noise the filter starts from.
- Edge weights on depth and normal: detail kept against noise left.
- Filter radius from distance, variance and occlusion.
- History length: stability against ghosting and lag.
- Demodulating albedo, so the filter does not blur textures.
- Resolution of the traced signal and of the filter.

## Shipping bar

What a shipped version does that a first working version leaves out: Metro Exodus denoises with a spatial and a temporal part: a wide kernel gathered in world space, rotated per frame, weighted by distance from the tangent plane and by a linear normal term, with a radius that shrinks for low variance, strong direct light and occluded corners, over temporally accumulated history.

Signs of the first-try version, to look for in a render or a run:
- Thin objects and surfaces seen at grazing angles stay noisy because the kernel is a fixed circle on screen
- Rounded objects keep their noise while flat walls come out clean
- Contact shadows and corners are blurred as widely as open floor

From [Exploring Raytraced Future in Metro Exodus](https://developer.download.nvidia.com/video/gputechconf/gtc/2019/presentation/s9985-exploring-ray-traced-future-in-metro-exodus.pdf).

## Targets and checks

Render a 1-sample frame, the same frame denoised, and a 1024-sample reference. Against the reference, look for lower RMSE or higher SSIM after denoising. Keep exposure and framing fixed. Move a light at constant speed and count the frames until a pixel's brightness is within 10% of its target, to measure lag and trails. Check texture detail is unchanged (compare sharpness in a textured area before and after) and measure the pass against the target GPU budget. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Denoise ray-traced diffuse GI per frame: demodulate albedo, reproject history with motion vectors, reject history against expected previous linear depth and normals in a common frame, clamp valid history to the current neighborhood before blending, accumulate with alpha = max(1/historyLength, 0.05) and track history length per pixel; estimate variance from temporal luminance moments (spatially for pixels with fewer than 4 frames of history); run 5 à-trous iterations with depth, normal and variance-scaled luminance edge-stopping. Then remodulate albedo. Feed separate signals (diffuse, specular, shadow) to separate denoisers.

- **Unity:** Check the denoising options on the supported HDRP ray-traced effect and compare with an accumulated Path Tracing reference. Confirm the installed integration supports Ray Reconstruction before relying on it.
- **Unreal:** Lumen and ray-traced effects have built-in denoisers; the NVIDIA DLSS plugin adds Ray Reconstruction, and the NRD/RTXDI branches and plugins expose NVIDIA's denoisers.
- **Godot:** No ray-traced denoiser is needed for its built-in GI; SDFGI and VoxelGI use temporal and spatial filtering internally, and TAA/FSR2 handle general temporal noise.

## Traps

Denoising lighting multiplied by albedo, so textures get blurred. Missing or wrong motion vectors on animated, skinned or particle geometry, which causes ghost trails. One history length for everything, so moving lights leave glowing trails. Running TAA or the upscaler on noisy input before the denoiser. Feeding the denoiser jittered or inconsistent random numbers between frames, which shows up as crawling blotches.

## Variants

A ray tracer gives about one noisy sample per pixel. The denoisers differ in what they trust to fill the gap: neighbors, the previous frame, or a trained network.

- **Spatial bilateral / à-trous** (2010): Blur the noisy lighting with a filter that stops at edges in depth, normal and color. The à-trous trick doubles the spacing between taps on each pass, so a few passes cover a wide area cheaply. Cost: low to medium; about five full-screen passes. Good: stateless: no motion vectors, no history, so no ghosting. Watch out: blurs detail and contact shadows; blotchy at one sample per pixel; blurs textures if the albedo is not separated.
- **SVGF** (2017): Accumulate over time with motion vectors, estimate per-pixel variance from the history, then run à-trous passes that blur more where variance is high. Cost: medium; a temporal pass plus about five spatial passes. Good: clean diffuse light and soft shadows from about one sample per pixel, and the filter adapts to the noise level. Watch out: ghosting and lag when lights or objects move; blurs sharp specular; blotchy right after disocclusion.
- **A-SVGF** (2018): Estimate temporal gradients by re-shading a few pixels with the previous frame's random numbers. Where lighting has changed, shorten the history. Cost: medium; SVGF plus a gradient estimation pass. Good: much less lag and ghosting when lights move, while static areas stay stable. Watch out: the renderer must cooperate by controlling its random numbers and re-shading samples; more complex than SVGF.
- **ReLAX / ReBLUR (NVIDIA NRD)** (2020s, NVIDIA): Production denoisers. ReLAX is à-trous based and was designed for RTXDI signals, ReBLUR is a recurrent blur, and SIGMA handles shadows. They take normals, roughness, motion and hit distance, and denoise each signal on its own. Cost: medium; several passes per signal. Good: ready to drop in, with variants for diffuse, specular, occlusion and shadow signals. Watch out: each signal needs its own packed inputs and tuning; fine detail can smear under motion.
- **Neural denoisers (OIDN)** (2010s →): A trained network filters the noisy image, guided by albedo and normal buffers. It handles anything from one sample per pixel to nearly converged. Intel's Open Image Denoise is the common library. Cost: high; a full network per frame, with a fast quality mode for previews. Good: the cleanest result from very few samples, with no hand-tuned filters and no vendor lock. Watch out: usually too heavy for a game frame; it filters a single frame, so temporal stability is up to you.
- **DLSS Ray Reconstruction** (2023, NVIDIA): One neural network replaces the hand-tuned denoisers and does the upscaling in the same step, trained on more data than DLSS 3. Cost: tensor-core time on RTX GPUs. Good: NVIDIA reports higher-quality ray-traced lighting than hand-tuned denoisers, with one component to integrate. Watch out: NVIDIA RTX only and a closed network you cannot tune; it still needs clean motion vectors, depth, normals and the noisy inputs.

## In VR

Temporal denoisers are dangerous in VR: head motion causes constant disocclusion, ghosting is very visible, and differences between the two eyes' denoised results break stereo. If you trace anything in VR, denoise both eyes consistently, keep history short and prefer signals that are already low-noise (baked or probe-based).

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Spatiotemporal variance-guided filtering: real-time reconstruction for path-traced global illumination](https://doi.org/10.1145/3105762.3105770) (Christoph Schied, Anton Kaplanyan, Chris Wyman, Anjul Patney, Chakravarty R. Alla Chaitanya, John Burgess, Shiqiu Liu, Carsten Dachsbacher, Aaron Lefohn, Marco Salvi, 2017). SVGF: temporal accumulation, variance estimation and an edge-aware à-trous filter. The template most game denoisers still follow.
- [Gradient Estimation for Real-time Adaptive Temporal Filtering](https://cg.ivd.kit.edu/publications/2018/adaptive_temporal_filtering/adaptive_temporal_filtering.pdf) (Christoph Schied, Christoph Peters, Carsten Dachsbacher, 2018). A-SVGF: detects where lighting changed and drops history there, fixing the lag and ghosting of plain temporal accumulation.
- [NVIDIA Real-time Denoising (NRD) library](https://github.com/NVIDIA-RTX/NRD) (NVIDIA, 2024). Production denoisers: REBLUR (recurrent blur), RELAX (à-trous, designed for RTXDI) and SIGMA (shadows), with integration notes on inputs and motion vectors.
- [Generate Groundbreaking Ray-Traced Images with Next-Generation NVIDIA DLSS](https://developer.nvidia.com/blog/?p=69920) (NVIDIA, 2023). DLSS 3.5 Ray Reconstruction: a single network replacing hand-tuned denoisers, and what inputs it needs.
- [Q2RTX](https://github.com/NVIDIA/Q2RTX) (NVIDIA, 2019). NVIDIA's Quake II RTX source: path tracing plus denoising in a complete, playable game.
- [Exploring Raytraced Future in Metro Exodus](https://developer.download.nvidia.com/video/gputechconf/gtc/2019/presentation/s9985-exploring-ray-traced-future-in-metro-exodus.pdf) (Oles Shyshkovtsov, Sergei Karmalsky, Benjamin Archard (4A Games) and Dmitry Zhdan (NVIDIA), 2019). A shipped game's hand-built denoiser, choice by choice: sample weights, radius and temporal accumulation.

Shipped games:

- **Metro Exodus**: Accumulate over time before filtering, then run two spatial passes whose radius is scaled with distance and shrinks where variance is low and in dark corners. The wider first pass ignores normals and the second uses them, and each output is mixed with its noisy input to keep small details. [Exploring Raytraced Future in Metro Exodus](https://developer.download.nvidia.com/video/gputechconf/gtc/2019/presentation/s9985-exploring-ray-traced-future-in-metro-exodus.pdf)
