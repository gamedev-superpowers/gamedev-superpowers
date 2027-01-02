# Shader compilation hitches

Also called: PSO, pipeline state object, PSO precaching, PSO cache, shader stutter, shader compilation stutter, first-time stutter, shader warmup, ShaderVariantCollection, GraphicsStateCollection, ubershaders, pipeline cache.

Compile it during loading, not during the explosion. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/shader-compilation-hitches/

## Symptoms

- a hitch the first time an explosion, spell or new material appears, then smooth afterwards
- first run after install or driver update stutters much more than later runs
- hitches line up with new enemy types or areas, not with load on the CPU or GPU
- stutter reports on PC that QA on a warm machine never sees
- long 'compiling shaders' wait at startup or on the first level load

## Use it when

Any PC or console game on DirectX 12, Vulkan or Metal, and Android: the first time a material, effect or vertex layout is drawn, it can stall for tens to hundreds of milliseconds. Consoles avoid most of it with offline compilation, PC does not.

## Not when

Tell it apart from the other hitches this way: shader compilation happens only the first time a material, effect or vertex layout is drawn, is smooth the second time, and comes back after you clear the shader or driver cache. The capture shows CPU time inside pipeline or shader creation on the render thread (in Unity, a marker such as Shader.CreateGPUProgram), not file reads. If the hitch repeats on every spawn it is garbage collection or instantiation, and if the first use stalls on file reads or texture uploads it is asset loading; a warm-up will fix neither. Skip building a warm-up system on consoles that ship precompiled pipelines, on OpenGL ES or WebGL targets, or in a game with a handful of materials that shows no first-use stall on a cold cache.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- number of shader and state variants: how much there is to compile
- precompiling and caching: what is paid at load and what mid-game
- background compilation: no stall, but something must be drawn meanwhile
- fallback shader: what that something is and what it costs
- driver cache: first run against later runs
- test from an empty cache: whether the hitch is seen at all

## Shipping bar

What a shipped version does that a first working version leaves out: Where the variants cannot all be known ahead, a new one is drawn at once with a general shader compiled at startup while the specialized one compiles in the background, and takes over when ready, so nothing stalls and nothing is skipped.

Signs of the first-try version, to look for in a render or a run:
- A hitch the first time an effect, area or material appears
- Objects missing for a moment
- A test run that is smooth only because the cache is already warm

From [Ubershaders: A Ridiculous Solution to an Impossible Problem](https://dolphin-emu.org/blog/2017/07/30/ubershaders/).

## Targets and checks

Use a clean test environment. Replay the same first-use route cold and warm. Log worst frame time and check for blocking pipeline creation during play. Investigate Unreal PSOPrecache Missed and Too late, Unity Shader.CreateGPUProgram stalls or Godot Draw compilations. Allow background specialization. Confirm every hazard is visible on its first active frame. Runnable recipes: [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Collect every pipeline state the game uses (record during playtests or use the engine's PSO precaching), ship the recorded state descriptions for supported settings, and compile it during loading screens or the first boot with a progress bar. Precache the states for effects that appear for the first time mid-game (first explosion, first boss, weather). Keep material permutations under control, and ensure hazards are ready before play. For other misses, draw with a prewarmed compatible variant until the specialised one is ready instead of stalling the frame.

- **Unity:** Record a GraphicsStateCollection (PSO tracing) in play sessions, ship it, and call WarmUp during loading and complete its returned job handle before relying on the pipelines; ShaderVariantCollection.WarmUp for older pipelines; strip unused variants to keep the list small.
- **Unreal:** r.PSOPrecaching=1 plus a bundled PSO cache recorded with -logPSO and r.ShaderPipelineCache.Enabled; check with `stat PSOPrecache` (r.PSOPrecache.Validation=2). Advanced Shader Delivery on DX12 since UE 5.8.4.
- **Godot:** Godot 4.4+ Forward+ and Mobile can use ubershaders during background specialization. Exercise the required rendering features before loading most meshes. Godot 4.5+ can also bake shaders into the export (export preset > Shader Baker > Enabled), which shortens the first start but does not remove hitches. Profile first draws separately on Compatibility.
- **Web:** Three.js: await renderer.compileAsync(scene, camera) behind the loading screen, with every material and light in the scene that will appear later. It uses KHR_parallel_shader_compile. In plain WebGL, start all compiles and links first, then poll COMPLETION_STATUS_KHR, because asking for COMPILE_STATUS or LINK_STATUS waits until the work is done. Docs: [compileAsync](https://threejs.org/docs/#api/en/renderers/WebGLRenderer.compileAsync), [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).

## Traps

Testing only on dev machines whose driver cache is already warm, so hitches never show. Too many material permutations, so the cache never covers them all. Compiling the cache on the main thread during gameplay. Forgetting effects that only appear late in the game. Clearing the shader cache on every patch without recompiling during loading.

## In VR

A shader hitch in VR is a dropped frame that reprojection has to cover, and a long one can freeze or black out the view. Warm up everything a level can spawn during the loading screen. Consoles (including PSVR2 on PS5) ship shaders precompiled for one GPU, so remaining hitches there are usually loading or GC; on Quest and PC VR, ship and warm a pipeline cache, since drivers and GPUs vary.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Setting up PSO Precaching & Bundled PSOs for Unreal Engine](https://tomlooman.com/unreal-engine-psocaching/) (Tom Looman, 2023). Step-by-step: why PSO hitches happen, enabling `r.PSOPrecaching`, validating with `stat PSOPrecache` and Insights, then recording (-logPSO) and shipping a bundled PSO cache, with automation tips. Updated through UE 5.8.
- [PSO Precaching for Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/pso-precaching-for-unreal-engine) (Epic Games, 2026). Epic's description of how precaching collects PSOs at load time from the components and materials in a level.
- [Warm up PSOs](https://docs.unity3d.com/Manual/shader-prewarm.html) (Unity, 2026). Unity's PSO tracing and warm-up workflow (GraphicsStateCollection) for DX12, Vulkan and Metal.
- [Reducing stutter from shader (pipeline) compilations](https://docs.godotengine.org/en/stable/tutorials/performance/pipeline_compilations.html) (Godot Engine, 2026). Godot 4's approach: ubershaders and background pipeline compilation, plus what the developer still has to do.
- [Ubershaders: A Ridiculous Solution to an Impossible Problem](https://dolphin-emu.org/blog/2017/07/30/ubershaders/) (Dolphin Emulator team, 2017). Clear explanation of the problem and of the ubershader alternative: run one generic shader while the specialized pipeline compiles in the background.
- [Managing Graphics Pipeline State in Direct3D 12](https://learn.microsoft.com/en-us/windows/win32/direct3d12/managing-graphics-pipeline-state-in-direct3d-12) (Microsoft, 2026). The API-level definition of a pipeline state object and why switching to a new one is not free.
- [Reduce Draw Time Hitching with Vulkan Graphics Pipeline Library Extension](https://www.khronos.org/developers/linkto/improving-hitching-with-vk-ext-graphics-pipeline-library) (Chris Glover (Google), with Dan Ginsburg (Valve) and Tobias Hector (AMD), 2022). Slides on compiling pipeline stages ahead, linking them at draw time and optimizing the result in a background job, for when materials and other assets multiply pipelines past what you can build ahead.

Shipped games:

- **DOOM Eternal**: GPU triangle culling, plus merging the survivors of up to 256 meshes into one indirect draw, saved up to 5 ms of GPU time in dense scenes. [Rendering the Hellscape of Doom Eternal](https://advances.realtimerendering.com/s2020/RenderingDoomEternal.pdf)
