# A GPU particle system and simulation in WebGPU

*a million particles updated by compute shaders, with neighbor search* · advanced · a week

Compute shaders move the work and the data to the GPU and change how you think about loops, memory and synchronisation. A particle system is the best first target: it is parallel by nature, easy to check on the CPU and it grows into flocking and fluids.

**You end up with:** A WebGPU page that simulates and draws one million particles with emission, forces and collisions with a distance field, plus a neighbor-grid flocking mode with per-pass GPU timings.

**Build first:** [sdf-raymarcher](sdf-raymarcher.md), [2d-physics-engine](2d-physics-engine.md)

## 1. Get a WebGPU device and a triangle

Request an adapter and device, configure a canvas and draw a colored triangle with a render pipeline written in WGSL.

**Check:** The triangle shows at 60 fps and the console shows no validation errors. Print the adapter limits you will rely on (storage buffer size, workgroup size).

**Lessons:** [WebGPU for games](../lessons/webgpu.md), [Fragment shader](../lessons/fragment-shader.md)

- [WebGPU Fundamentals](https://webgpufundamentals.org/webgpu/lessons/webgpu-fundamentals.html) (Gregg Tavares and contributors). Builds the first WebGPU program and explains every object.
- [Your first WebGPU app](https://codelabs.developers.google.com/your-first-webgpu-app) (Google Codelabs). A guided build of a GPU-driven grid simulation.
- [Tour of WGSL](https://google.github.io/tour-of-wgsl/) (Google). A short tour of the shading language.

## 2. Draw many particles from a storage buffer

Store positions in a storage buffer and draw 10,000 instanced quads that read their position by instance index.

**Check:** 10,000 quads draw in a single draw call (check the call count) at 60 fps. Changing one position in the buffer moves exactly one quad.

**Lessons:** [WebGPU for games](../lessons/webgpu.md), [Draw calls](../lessons/draw-calls.md)

- [WebGPU Storage Buffers](https://webgpufundamentals.org/webgpu/lessons/webgpu-storage-buffers.html) (Gregg Tavares and contributors). Storage buffers and how a shader reads per-instance data.

## 3. Move them with a compute shader

Write a compute pass that integrates position and velocity with gravity and double-buffer or update in place. Raise the count to one million.

**Check:** Read back 100 particles after 100 steps and compare with a CPU reference: the difference is under 1e-4. One million particles run at 60 fps on a discrete GPU (write your GPU name).

**Lessons:** [Compute shaders](../lessons/compute-shaders.md), [Numerical integration](../lessons/integrators.md)

- [WebGPU Compute Shader Basics](https://webgpufundamentals.org/webgpu/lessons/webgpu-compute-shaders.html) (Gregg Tavares and contributors). Workgroups, dispatch sizes and reading results back.
- [WebGPU Samples: particles](https://webgpu.github.io/webgpu-samples/?sample=particles) (WebGPU Samples contributors). A sample that simulates and draws many particles on the GPU.

## 4. Emit, kill and recycle

Give each particle a lifetime. Respawn dead particles at an emitter with a per-particle random seed, or keep a free list using an atomic counter.

**Check:** The live count stays within 1% of your target emission rate over 60 s. The particle ages in a readback sample show a uniform spread between 0 and the lifetime.

**Lessons:** [Particle system](../lessons/particle-system.md), [Object pooling](../lessons/object-pooling.md), [Compute shaders](../lessons/compute-shaders.md)

- [WebGPU Compute Shaders: Image Histogram](https://webgpufundamentals.org/webgpu/lessons/webgpu-compute-shaders-histogram.html) (Gregg Tavares and contributors). Atomics and shared memory in a compute pass, the same tools a free list needs.
- [WebGPU Shading Language](https://www.w3.org/TR/WGSL/) (W3C GPU for the Web Working Group). The reference for atomic types and memory scopes.

## 5. Collide with a distance field

Sample an analytic distance function of the scene (the same one from your raymarcher), push particles out of it and reflect their velocity.

**Check:** In a readback of 10,000 particles after 10 s, none is inside the shape (the smallest distance is at least 0). The visual shows particles sliding over the shape instead of passing through.

**Lessons:** [Signed distance fields](../lessons/signed-distance-fields.md), [Tunneling](../lessons/tunneling.md)

- [Distance functions](https://iquilezles.org/articles/distfunctions/) (Inigo Quilez, 2013). Distance functions to reuse as the collision shape.

## 6. Find neighbors with a grid

Bin particles into a uniform grid with counting and a prefix sum, then let each particle read only nearby cells. Use it for boids first, then try fluid pressure.

**Check:** 20,000 boids run at 60 fps. The grid search finds the same neighbor counts as an O(n squared) check on a 2,000 particle test and is at least 10 times faster at 20,000.

**Lessons:** [Spatial partitioning](../lessons/spatial-partitioning.md), [Steering behaviors](../lessons/steering-behaviors.md), [Compute shaders](../lessons/compute-shaders.md)

- [WebGPU Samples: computeBoids](https://webgpu.github.io/webgpu-samples/?sample=computeBoids) (WebGPU Samples contributors). A compute flocking sample to read and compare.
- [Fast N-Body Simulation with CUDA (GPU Gems 3, chapter 31)](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-31-fast-n-body-simulation-cuda) (Lars Nyland, Mark Harris, Jan Prins, 2007). How to tile an all-pairs force computation through shared memory.
- [Coding Adventure: Simulating Fluids](https://www.youtube.com/watch?v=rSKMYc1CQHE) (Sebastian Lague, 2023). Grid-based neighbor search in a particle fluid with a clear walk through.

## 7. Measure and polish

Time each pass with timestamp queries if the device supports them. Add additive blending and a tone mapped bloom. Check the draw order and overdraw.

**Check:** A table lists GPU milliseconds for each pass and the sum is within a frame budget of 16.6 ms at 1080p. Turning off blending cuts the draw pass time, and you can read that in your table.

**Lessons:** [Frame budget](../lessons/frame-budget.md), [Overdraw](../lessons/overdraw.md), [HDR rendering and bloom](../lessons/hdr-bloom.md), [Tone mapping and exposure](../lessons/tone-mapping.md), [GPU-driven rendering](../lessons/gpu-driven-rendering.md)

- [WebGPU Samples: particles](https://webgpu.github.io/webgpu-samples/?sample=particles) (WebGPU Samples contributors). A reference for how a sample organises its passes.
- [WebGPU Timing Performance](https://webgpufundamentals.org/webgpu/lessons/webgpu-timing.html) (Gregg Tavares and contributors). How to request and read timestamp queries, which is an optional device feature.

## Go further

- Draw indirectly so the GPU decides how many particles to render.
- Add a smoothed-particle fluid with pressure and viscosity.
- Make the particles react to a depth buffer from your renderer.
- Run the same simulation on a phone and compare the budget.

Background for people: https://gamedevsuperpowers.com/build/gpu-particles-webgpu/
