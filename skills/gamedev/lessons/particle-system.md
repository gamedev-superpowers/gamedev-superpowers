# Particle system

Also called: particles, emitter, VFX Graph, Niagara, Shuriken, GPUParticles3D, CPUParticles, Cascade, particle effects, fire smoke sparks, VFX, ParticleProcessMaterial.

Many small sprites from one set of rules. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/particle-system/

## Symptoms

- effects allocate every frame
- spawning many particles spikes the CPU
- effects look uniform and fake

## Use it when

Use it for anything loose and short-lived: dust, sparks, smoke, leaves, magic. Run it on the GPU once you need tens of thousands. Use an animated sprite for one explosion that must look the same every time, and real objects for debris the player can touch.

## Not when

Do not write your own particle system when the engine has one; configure it. Use an animated sprite for one explosion that must look identical each time, and real physics objects for debris the player can touch. Do not move to GPU particles (VFX Graph, Niagara GPU) for a few hundred particles: the CPU system is simpler and supports collisions. If an effect is slow because of big transparent sprites, adding or removing particles will not help; that is overdraw, so check the overdraw view and test at 50% resolution before changing counts.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Pixels covered, many times over: large soft particles cost far more than many small ones.
- Shader for each particle: lighting, soft edges and distortion multiply that cost.
- Lifetime and rate: together they decide how many are alive.
- Texture and flipbook: one good sprite can replace dozens of plain ones.
- Curves over life: size, color and opacity carry the timing, and a linear fade looks cheap.
- Layers: flash, core, debris and smoke at different times read as one event.
- Simulation: collision and CPU updates cost by the particle, and the GPU handles more of them.
- First use: the shader or texture of an effect can hitch the first time it appears.

## Shipping bar

What a shipped version does that a first working version leaves out: DOOM (2016) lights its particles with the same code as the world but not at every pixel. Each particle gets a small square in a shared image, 8, 16 or 32 pixels wide depending on its size on the screen, and the lighting is worked out there once. The particle itself is still drawn at full resolution and reads that result through a smooth filter, so the cost of its lighting no longer depends on the screen resolution.

Signs of the first-try version, to look for in a render or a run:
- Smoke stays bright in a dark room
- The frame rate drops when the camera stands inside the effect
- Every particle fades out in a straight line
- Sprites cut a hard line where they meet the floor

Measured cost: Usually about 0.1 ms and up to about 1 ms in the worst cases, from a 4096 by 4096 image. The slide does not name the hardware.

From [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf).

## Targets and checks

Log the live particle count over time and assert the peak stays under the maximum you set. Run at 30 fps and 120 fps for 5 s and assert the number of particles spawned is equal within 2%. Fire 20 effects at once and check p99 frame time stays under budget, with GPU ms at the worst moment compared before and after. Take a screenshot of the effect at 1, 25, 50 and 100% of its life to check the size and opacity curves. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Describe an effect with data: rate, lifetime range, starting speed and angle range, gravity, drag, and curves for size and opacity over life. Keep particles in a fixed array and reuse the dead ones. Carry the fraction of unspawned particles to the next frame, so the rate does not depend on frame rate. Set a maximum count for each effect.

- **Unity:** Particle System (CPU) for small counts and collisions; VFX Graph (GPU, compute) for thousands. Set Max Particles to the real peak.
- **Unreal:** Niagara: CPU or GPU sim per emitter; Fixed Bounds on GPU emitters; Scalability settings per platform. For many short bursts, push events into a Niagara Data Channel instead of spawning a component per effect.
- **Godot:** GPUParticles3D (GPU) or CPUParticles3D; ParticleProcessMaterial curves for size/colour over life.

## Traps

Spawning a fixed number per frame, so the fire is twice as thick at 120 fps. Adding more particles when bigger or better textures would do. Filling the screen with large transparent sprites, which hurts the GPU far more than the simulation does. Giving every particle the same lifetime, so the whole cloud vanishes at once.

## Variants

A particle effect has two separate choices: where the simulation runs and what each particle is drawn as. The rows start with the simulation and then go through the rendering options.

- **CPU particles** (1983 →): Each frame the CPU spawns, ages and moves particles in a pool, then uploads their positions to draw as billboards. Cost: low for hundreds to a few thousand; CPU time and upload grow with the count. Good: full control: collision with the game world, events and gameplay hooks, easy to debug. Watch out: the count is capped by CPU time and the per-frame upload.
- **GPU particles** (2014 (compute)): Keep particle state in GPU buffers. A compute shader spawns, integrates and collides particles against the depth buffer, sorts them with a bitonic sort, and draws them with indirect arguments. Cost: low CPU cost; GPU time grows with the count, into tens of thousands and beyond. Good: very large counts with almost no CPU work, and depth-buffer collision. Watch out: the CPU cannot easily read the state back for gameplay; the world is only seen through depth; sorting for blending costs.
- **Soft particles** (2007): In the sprite's pixel shader, read the scene depth and fade alpha by the gap between the sprite and the surface behind it, so the quad does not cut a hard line through the floor. Cost: low; one depth read per particle pixel. Good: smoke and fog meet walls and floors without visible quad edges. Watch out: needs readable scene depth (often a copy); does not reduce overdraw; large sprites that intersect each other still show lines.
- **Flipbook with motion-vector blending** (2010s →): Play a sprite sheet of a baked simulation. Between two frames, warp each one along stored motion vectors and cross-fade, so a sheet with few frames still moves smoothly. In Unity's VFX Graph this is the Flipbook Motion Blend UV mode. Cost: low; a few texture samples per pixel and memory for the sheet and the vectors. Good: film-quality fire, smoke and explosions at low runtime cost, smooth with fewer frames. Watch out: a fixed look that does not react to wind, lights or gameplay; needs a bake pipeline for the vectors.
- **Mesh particles** (2010s →): Each particle draws a small 3D mesh (debris, shards, leaves, rocks) instead of a billboard, instanced from the same particle data. Cost: medium; triangles multiplied by the particle count. Good: correct perspective, rotation, depth and shadows; reads as solid objects. Watch out: much heavier than sprites per particle; needs its own LOD or a low count.
- **Lit particles (six-way lighting)** (2023, Unity VFX Graph): Bake smoke lighting from six directions into textures. At runtime, weight them by the scene's light directions, so a flat sprite shades like a volume under moving lights. Cost: low to medium; extra texture samples per pixel and a baking step. Good: smoke, dust and clouds react to lights from any side without simulating a volume. Watch out: diffuse only (reflection probes do not affect it); a bake per effect; not real shadowing.

## In VR

Particles are flat quads; stereo makes that obvious when they are close. Use soft particles, mesh particles near the camera, and keep big translucent particles out of the player's face (fill cost x2).

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Particle Systems — A Technique for Modeling a Class of Fuzzy Objects](https://doi.org/10.1145/357318.357320) (William T. Reeves, 1983). The original paper (Star Trek II Genesis effect): emitters, randomized initial attributes, lifetime, and the vocabulary every engine still uses.
- [High-Speed, Off-Screen Particles (GPU Gems 3, Ch. 23)](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles) (Iain Cantlay (NVIDIA), 2007). Rendering particles at reduced resolution to cut fill cost, and how to upsample without halos.
- [Real-Time Rendering, 4th ed.](https://www.realtimerendering.com/) (Akenine-Möller, Haines, Hoffman, Pesce, Iwanicki, Hillaire, 2018, §13.8 Particle Systems). Sorting, soft particles, lighting particles, GPU simulation.
- [Niagara Data Channels for Projectile Impacts](https://tomlooman.com/unreal-engine-niagara-data-channels/) (Tom Looman, 2026). Uses Niagara Data Channels so one or a few Niagara components render thousands of burst effects (impacts, decals) instead of one component per effect. Code from Project Orion.
- [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf) (Tiago Sousa, Jean Geffroy, 2016, Slides 28 to 31). How a shipped shooter lit large numbers of particles without paying for every pixel.

Shipped games:

- **DOOM (2016)**: A clustered forward renderer gives each cell its own list of lights, decals and probes. Decals come from one atlas without draw calls, particle light is computed in small fixed-size tiles, and dynamic resolution absorbs GPU load. [The Devil is in the Details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf)
- **God of War (2018)**: Hide the mesh pixel by pixel with an alpha test, and one frame before a pixel disappears, spawn a particle there with its position and color read from the screen buffers. Draw depth first, so overlapping triangles do not spawn twice. [Disintegrating Meshes with Particles in 'God of War'](https://www.youtube.com/watch?v=ajNSrTprWsg)
