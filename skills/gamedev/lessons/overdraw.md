# Overdraw

Also called: transparency cost, alpha blending cost, fill rate, fillrate, quad overdraw, Shader Complexity, particle overdraw, overdraw heatmap, smoke slow, transparent layers, pixel cost, alpha-tested.

Painting the same pixel again and again. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/overdraw/

## Symptoms

- GPU-bound when smoke or particles fill the screen
- frame drops when close to transparent effects
- fill rate bound on high resolutions

## Use it when

Look for it when the frame rate falls as the camera enters smoke, grass or fire, or when a menu with many layered panels is slow on a phone. Lowering the resolution is a quick test: if the game speeds up a lot, pixels are the problem.

## Not when

Do not spend time on overdraw before confirming you are pixel-bound: set the render scale to 0.5 or lower the window size, and if GPU time does not fall by a clear margin, overdraw is not your problem. It rarely matters for opaque scenes (early depth tests skip hidden pixels) or for a single smoke puff on desktop. It matters on mobile, with full-screen smoke, grass and layered UI. Cutting the particle count while each particle gets bigger usually makes it worse; shrink or trim the quads instead.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- layer count of particles, foliage and interface: the multiplier
- empty texels inside quads: fill spent on nothing
- opaque draw order and depth prepass: hidden pixels shaded
- pixel shader cost per layer: what each layer costs
- resolution of the transparent pass: fill against sharpness
- alpha test and discard: whether early depth still works

## Shipping bar

What a shipped version does that a first working version leaves out: Particle and cloud sprites are drawn as polygons fitted to their visible texels by a tool instead of full quads, with more corners where the fill saved is worth the vertices and atlas neighbors kept out.

Signs of the first-try version, to look for in a render or a run:
- The overdraw view shows solid rectangles around smoke, clouds or leaves
- Frame time climbs when the camera is inside an effect
- Large transparent margins in sprite textures

Measured cost: In Just Cause 2, 4 vertices per sprite for clouds and 8 for particle effects; trimming the cloud atlas more than doubled its performance.

From [Graphics Gems for Games: Findings from Avalanche Studios](https://advances.realtimerendering.com/s2012/Avalanche/Persson_GraphicsGemsForGames.pptx).

## Targets and checks

Turn on the overdraw view (Unity Scene view Overdraw or URP Rendering Debugger, Unreal Quad Overdraw and Shader Complexity, Godot debug draw Overdraw) at the worst-case spot, for example standing inside the biggest smoke cloud. Compare coverage before and after with the same effect and camera. Time the particle and composite passes together and require a net saving at the target quality. Measure GPU ms at that same spot before and after, plus at 50% resolution, to prove pixels were the cost. If you added half-resolution smoke, take a screenshot and check for halos around nearby objects. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Measure it with the engine's overdraw view. Draw solid objects from front to back. For transparent effects, reduce total screen coverage across layers, cut the sprite's shape close to the visible part, and stop drawing fully faded particles near the camera. Draw heavy smoke at half resolution against downsampled opaque depth and composite with depth-aware upsampling.

- **Unity:** Scene view > Overdraw draw mode (URP: Rendering Debugger > Overdraw). Sprite Mesh Type = Tight; Particle Renderer > Max Particle Size.
- **Unreal:** Optimization Viewmodes > Shader Complexity and Quad Overdraw; in the Niagara Sprite Renderer, Cutout > Use Material Cutout Texture (or a Cutout Texture) trims the empty corners.
- **Godot:** 3D viewport menu > Display Overdraw in the editor; at run time set Viewport.debug_draw to Viewport.DEBUG_DRAW_OVERDRAW.

## Traps

Reducing the particle count while making each one larger. Expecting a fully transparent pixel to be free; its shader has usually run already. Using cutout leaves on large planes, with more air than leaf. Counting only draw calls, when one call can paint the whole screen fifty times. Blending the half-resolution smoke back without depth, which leaves a halo around objects.

## In VR

Check GPU pixel cost in VR with two high-resolution views, and a mobile GPU on standalone headsets. Fixed foveated rendering where supported or eye-tracked foveation (PSVR2, Quest Pro, Varjo) helps; still keep large translucent planes and screen-filling particles away from the camera.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [High-Speed, Off-Screen Particles (GPU Gems 3, Ch. 23)](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles) (Iain Cantlay (NVIDIA), 2007). Render translucent effects at half or quarter resolution and composite, cutting fill cost by 4–16x.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, Ch. 18 Pipeline Optimization (locating the bottleneck, fill rate), §5.5 Transparency). How to find whether you are pixel-bound and what overdraw costs.
- [Viewport Modes in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/viewport-modes-in-unreal-engine) (Unreal Engine docs, 2024). Shader Complexity estimates shader instruction cost across overlapping surfaces.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-66.md) (Michael Abrash, 1997, Ch. 66: Quake's Hidden-Surface Removal). How Quake's software renderer avoided drawing pixels twice using sorted spans, a direct look at fighting overdraw.
- [Doom Engine source code review](https://fabiensanglard.net/doomIphone/doomClassicRenderer.php) (Fabien Sanglard, 2010). Step-by-step pictures of DOOM's renderer: walk the BSP front to back, clip wall segs against an occlusion array, then fill floors and ceilings from visplanes.
- [Michael Abrash's Graphics Programming Black Book, Special Edition](https://github.com/jagregory/abrash-black-book) (Michael Abrash, 1997, Ch. 66 Quake's Hidden-Surface Removal; Ch. 67 Sorted Spans in Action). Sorted spans let Quake draw each world pixel once, a software answer to overdraw.
- [Graphics Gems for Games: Findings from Avalanche Studios](https://advances.realtimerendering.com/s2012/Avalanche/Persson_GraphicsGemsForGames.pptx) (Emil Persson (Avalanche Studios), 2012, Particle trimming, the first section). How particle and cloud quads were trimmed to tight polygons for Just Cause 2: a tool that builds the shape from alpha, the area each extra vertex saves, and where it stops paying.

Shipped games:

- **DOOM (1993)**: DOOM walks a BSP tree built offline, so walls come out in front-to-back order. Each wall column it draws is marked as solid, so walls behind it are skipped with no depth buffer. Floors and ceilings are filled afterward from visplanes, and too many of them crashes the game (128 max). [Doom Engine source code review](https://fabiensanglard.net/doomIphone/doomClassicRenderer.php)
- **Quake**: After many runtime approaches failed to keep frame time steady, Quake precomputed which BSP leaves can see each other (the PVS) and draws only those. [Quake's Visible-Surface Determination (Graphics Programming Black Book, Ch. 64)](https://github.com/jagregory/abrash-black-book/blob/master/src/chapter-64.md)
- **COCOON**: Show a small stand-in scene inside the carried object, draw the real second world with another camera only during the jump, and cut that camera down to the pixels the opening can show. [Pondering Orbs: The Rendering and Art Tools of 'COCOON'](https://www.youtube.com/watch?v=_xbGK_5wlfs)
