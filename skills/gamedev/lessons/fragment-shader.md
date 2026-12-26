# Fragment shader

Also called: pixel shader, Shader Graph, ShaderLab, HLSL, GLSL, spatial shader, canvas_item, Material Editor, per-pixel shader, Custom node, uniform, Godot shading language.

A small program that colors one pixel at a time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/fragment-shader/

## Symptoms

- effect needs per-pixel animation (dissolve, scrolling, tint)
- GPU time dominated by pixel cost
- effect looks different at other resolutions

## Use it when

Use one when the look can be calculated per pixel: scrolling water, dissolves, outlines, heat haze, damage flashes, gradients. Move the calculation to the vertex shader when the result changes slowly across the surface, because there are usually far fewer vertices than pixels.

## Not when

Don't write a custom fragment shader when a material setting, a texture, a sprite animation or vertex colours give the same look. If the value changes slowly across the surface, compute it in the vertex shader instead. Be careful on mobile, WebGL and VR, where fragment cost grows with resolution and overdraw: a full-screen effect that reads several textures may not fit the budget. If the engine already has a node graph or built-in feature for the effect (Shader Graph, Unreal material nodes, Godot's visual shader or a built-in outline option), start there before hand-written HLSL or GLSL.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Pixels covered: cost grows with the area on screen and the render resolution.
- Overdraw: each transparent layer pays for the same pixel again.
- Texture reads: count and size often matter more than arithmetic.
- Edge width: a fixed step or smoothstep shimmers when the pattern shrinks.
- Where it runs: a slowly changing value is cheaper in the vertex shader or in a texture.
- Pixel or UV units: an effect measured in pixels changes size with resolution.
- Time precision: a clock that grows for hours makes the motion stutter.

## Targets and checks

Render the effect at fixed time values (for example 0 and 1.25) and compare against saved reference screenshots: the same time must give the same pixels. Measure cost with the engine's GPU tools (Unity Frame Debugger and GPU profiler, or RenderDoc; Unreal `stat gpu` and the Shader Complexity view; Godot's Visual Profiler and the Overdraw debug draw) at the lowest target resolution with the effect covering the whole screen, and compare frame time with the shader on and off. Check the time wrap: let the game run past the wrap point and confirm there is no visible jump in the animation. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write the effect as a function of the UV coordinate and a time value. Pass speed, scale and colors in as uniforms so an artist can change them without a recompile. Animate by offsetting the UVs and wrap them with fract or a repeating sampler. Wrap time at a whole cycle. Soften a computed edge with smoothstep(edge - w, edge + w, x) where w = fwidth(x), so it stays one pixel wide at any distance.

- **Unity:** Shader Graph (URP/HDRP) or hand-written HLSL `frag` in a ShaderLab pass. Expose tunables as Material properties.
- **Unreal:** Material Editor (pixel inputs) or a Custom node with HLSL. Use Material Instances to tune parameters without recompiling.
- **Godot:** `shader_type spatial;` or `canvas_item;` with a `fragment()` function; tunables are `uniform` with hints.

## Traps

Judging cost by the number of lines. A short shader that covers the screen and reads eight textures costs more than a long one on a small prop. Letting time grow for hours, until the number is so large that the animation stutters; wrap it at a whole cycle. Branching on a texture value and expecting the side you skip to be free. Leaving out a fallback material for devices where the shader fails to compile.

## In VR

Pixel cost is paid for two eyes at high resolution (panels of 2064×2208 per eye on Quest 3, 2000×2040 on PSVR2, 1440×1600 on Valve Index), on a mobile GPU in standalone headsets. Use fixed foveated rendering (Quest, most PC runtimes) or eye-tracked foveation where available (PSVR2, Quest Pro, Varjo), avoid screen-space UV effects (they don't line up in stereo), and profile on each target device.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [The Book of Shaders](https://thebookofshaders.com/) (Patricio Gonzalez Vivo, Jen Lowe, 2015, Chapters 1–11 (Getting started → Noise)). Best interactive way to learn to think per pixel: shaping functions, color, shapes, patterns, noise.
- [Shade Trees](https://doi.org/10.1145/964965.808602) (Robert L. Cook, 1984). The paper that turned shading into a programmable expression tree, the ancestor of both shader languages and node graphs.
- [Pixel Shader Stage](https://learn.microsoft.com/en-us/windows/win32/direct3d11/pixel-shader-stage) (Microsoft). Check interpolated inputs and the outputs of one pixel shader invocation.
- [An Image Synthesizer](https://doi.org/10.1145/325165.325247) (Ken Perlin, 1985). Introduced per-pixel procedural shading languages and noise as an artistic primitive.
