# An SDF raymarcher

*a whole 3D scene from one distance function in a fragment shader* · intermediate · a weekend

A raymarcher has no meshes, no vertex buffers and almost no API. You describe a shape as a function that returns the distance to it and a few lines of shader turn it into pictures with smooth blends, soft shadows and fog. It is the fastest way to learn how shaders think about space and why distance fields show up everywhere in games.

**You end up with:** A WebGL2 page that renders a lit scene of blended shapes with soft shadows, ambient occlusion, a fractal-noise landscape and fog, with a debug view of the marching step count.

**Build first:** [ray-tracer](ray-tracer.md)

## 1. Run a full-screen fragment shader

Create a WebGL2 page (or use an online shader editor of your choice) with one full-screen triangle and a fragment shader that receives the resolution and time. Reload the shader whenever the file is saved, and draw the UV coordinates as color.

**Check:** The red channel runs from 0 on the left to 1 on the right and the green channel from 0 at the bottom to 1 at the top (read the corner pixels). Resizing the window keeps the picture undistorted. Saving the file with a typo shows the compile error and keeps the last good picture on screen.

**Lessons:** [Fragment shader](../lessons/fragment-shader.md), [Raymarching signed distance fields](../lessons/raymarching-sdf.md), [Hot reload and live tuning](../lessons/hot-reload.md)

- [The Book of Shaders](https://thebookofshaders.com/) (Patricio Gonzalez Vivo and Jen Lowe, 2015). Teaches shader coordinates, color and shaping functions from zero.
- [Ray Marching for Dummies!](https://www.youtube.com/watch?v=PGtv-dBi2wE) (The Art of Code, 2018). Starts from a blank shader and builds a raymarcher on top of it.

## 2. March a ray to a sphere

Write the distance to a sphere, then loop: move along the ray by the distance and stop when it is below a small epsilon or the ray is too far. Color hits white.

**Check:** A unit sphere at distance 3 from the camera is hit at t = 2.000 (within 0.001) in the center pixel, which you can print by drawing t as a color. The loop count at the center is under 10.

**Lessons:** [Raymarching signed distance fields](../lessons/raymarching-sdf.md), [Signed distance fields](../lessons/signed-distance-fields.md)

- [Raymarching distance fields](https://iquilezles.org/articles/raymarchingdf/) (Inigo Quilez). The reasoning and bounds behind marching distance fields.
- [Ray Marching and Signed Distance Functions](https://jamie-wong.com/2016/07/15/ray-marching-signed-distance-functions/) (Jamie Wong, 2016). Builds the sphere-tracing loop and normals step by step with code.
- [Coding Adventure: Ray Marching](https://www.youtube.com/watch?v=Cp5WWtMoeKg) (Sebastian Lague, 2019). A video build from an empty scene, useful to see the ideas run live.

## 3. Compute normals and light the scene

Estimate the normal from differences of the distance function and add a directional light with a Lambert term and a sky color.

**Check:** At the center hit of the unit sphere the normal is (0, 0, 1) within 0.001. The normal-as-color picture of the sphere is smooth with no banding.

**Lessons:** [Normals](../lessons/normals.md), [Gamma and linear color](../lessons/gamma-linear.md)

- [Normals for an SDF](https://iquilezles.org/articles/normalsSDF/) (Inigo Quilez). Compares the gradient methods and their cost.
- [Ray Marching and Signed Distance Functions](https://jamie-wong.com/2016/07/15/ray-marching-signed-distance-functions/) (Jamie Wong, 2016). Phong lighting on the marched hit point.

## 4. Model with primitives and blends

Add a plane, a box and a rounded shape from a function library. Combine them with union, subtraction and a smooth minimum. Repeat space to make a field of objects and twist one shape.

**Check:** Render a scene of five shapes with one smooth blend where the blend radius changes the neck width as you drag it. The step-count debug view (heat map) never reaches the loop limit inside the visible shapes.

**Lessons:** [Signed distance fields](../lessons/signed-distance-fields.md), [Debug drawing and in-game tools](../lessons/debug-visualization.md)

- [Distance functions](https://iquilezles.org/articles/distfunctions/) (Inigo Quilez, 2013). A catalog of the distance functions and the operators that combine them.
- [Smooth minimum](https://iquilezles.org/articles/smin/) (Inigo Quilez). Smooth blending of two shapes and the variants that exist.

## 5. Add soft shadows and ambient occlusion

March a second ray toward the light and keep the smallest ratio of distance to traveled length for a penumbra. Add ambient occlusion by sampling the distance field along the normal.

**Check:** The shadow of a pole is sharp at its base and widens with distance from the pole. Moving the sharpness constant from 8 to 64 narrows the penumbra. Creases between shapes become darker with occlusion on and not with it off.

**Lessons:** [Shadow maps](../lessons/shadow-maps.md), [Ambient occlusion](../lessons/ambient-occlusion.md)

- [Soft shadows in raymarched SDFs](https://iquilezles.org/articles/rmshadows/) (Inigo Quilez, 2010). The soft shadow trick and its artifacts, with the improved formula.

## 6. Make a landscape with noise and fog

Add a height field from fractal noise as the ground distance (an approximate one), tint it by height and slope, and blend the color toward the sky with distance by an exponential fog.

**Check:** In a constant-density test the fog factor at the distance 1 divided by density is about 0.37 (e to the power minus 1). The same seed gives the same terrain on a second run.

**Lessons:** [Seeded noise](../lessons/seeded-noise.md), [Height maps](../lessons/height-maps.md), [Volumetric fog and light shafts](../lessons/volumetric-fog.md), [Sky and atmospheric scattering](../lessons/atmospheric-scattering.md)

- [fBM](https://iquilezles.org/articles/fbm/) (Inigo Quilez). Fractal noise: why octaves, lacunarity and gain give natural shapes.
- [Terrain raymarching](https://iquilezles.org/articles/terrainmarching/) (Inigo Quilez). Marching and shading a procedural terrain in a shader.

## 7. Measure and bound the cost

Show the step count as a heat map, add a bounding sphere around complex objects, raise the epsilon with distance and measure the time.

**Check:** At 1080p the scene runs at 60 fps on the machine you test (write the GPU name). The bounding sphere cuts the average step count in the busy area by at least 30%, shown in the heat map.

**Lessons:** [Frame budget](../lessons/frame-budget.md), [Debug drawing and in-game tools](../lessons/debug-visualization.md), [Overdraw](../lessons/overdraw.md)

- [Raymarching distance fields](https://iquilezles.org/articles/raymarchingdf/) (Inigo Quilez). The reasoning behind the distance bound, which is why step counts rise near surfaces at grazing angles.

## Go further

- Add reflections and a second bounce with a fixed loop limit.
- Render text or a logo as a distance field and blend it into the scene.
- Add a camera path with easing and record a loop.
- Port the same scene to a WebGPU compute shader and compare the time.

Background for people: https://gamedevsuperpowers.com/build/sdf-raymarcher/
