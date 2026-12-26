# Ocean waves: Gerstner and FFT

Also called: Water plugin, Water Body Ocean, Water Waves Asset, HDRP Water System, FFT ocean, Tessendorf waves, Gerstner waves, trochoidal waves, Phillips spectrum, JONSWAP, wave cascades, NVIDIA WaveWorks, ocean shader.

Sum a few sharp trochoidal waves, or run an inverse FFT on a wind spectrum for a real sea state. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/ocean-waves/

## Symptoms

- water looks flat or like a scrolling texture
- waves look like smooth sine hills with no sharp crests
- ocean tiling pattern is visible from far away
- boat floats beside the visible wave crest
- i want a stormy ocean with foam on the crests

## Use it when

Use Gerstner for stylized water, mobile, lakes and bays, and anywhere gameplay needs exact heights on the CPU (boats, buoyancy, networked physics), because the formula is analytic. Use an FFT ocean when the sea state is itself a feature: storms, wind that changes from calm to rough, a horizon full of swell, or a photographic look. Do not build either for a pond, a puddle or a river: scrolling normal maps, or flow maps for rivers, look the same at that scale and cost almost nothing. If you only ever see a few waves from the shore, four Gerstner waves plus a normal map are enough. If your engine ships a water system (HDRP Water, the Unreal Water plugin), start there and replace it only for a missing feature.

## Not when

Do not build an FFT ocean for a pond, a lake seen from the shore, a river (use flow maps) or any camera that sees only a few waves: four Gerstner waves plus a scrolling normal map look the same there and cost almost nothing. Prefer Gerstner over FFT when you need exact CPU heights for floating objects in networked physics, a stylized look, or mobile hardware. Use FFT when the sea state is a feature: storms, wind-driven changes from calm to rough, a horizon full of swell. If the engine already ships water (HDRP Water, the Unreal Water plugin), take it and replace it only for a missing feature.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- wave spectrum and wind: the character of the sea
- number of cascades and FFT size: repetition and detail against cost
- horizontal displacement: sharp crests against rounded swell
- foam from folding: where whitecaps form and how long they stay
- shading, Fresnel, reflection and subsurface: whether it reads as water
- mesh density and level of detail: silhouette near and aliasing far

## Shipping bar

What a shipped version does that a first working version leaves out: Sea of Thieves simulates the surface with the FFT method from Tessendorf. It blends a deep-water colour with a sub-surface colour by view angle, sun direction and a wave-peak mask taken from the FFT choppiness offsets. Foam forms at wave peaks and around objects that cut the surface (found by depth comparison), and the foam buffer is blurred with feedback so the foam disperses.

Signs of the first-try version, to look for in a render or a run:
- One water colour across the whole wave, with no lighter sub-surface colour at the peaks
- Foam that is a fixed texture or sits only at the shore, instead of forming at wave peaks and fading

From [The Technical Art of Sea of Thieves](https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf).

## Targets and checks

For Gerstner, print the sum of Q·k·A (it must be under 1) and the minimum Jacobian over a 1 km patch. Then take 100 random world points, find the surface height there with your CPU buoyancy code, and compare it with the rendered vertex height at that point: the error should be under 1 cm. For FFT, unit-test your transform against a direct DFT on a random 16×16 spectrum (max error under 1e-4) and check that the imaginary part of the height field is under 1e-5. Tile the height texture 3×3 and confirm there is no seam; add the cascades if you can see a repeat in a 100 m flyover. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build two oceans behind one interface, height(x, z, t) and normal(x, z, t). Gerstner: 8 waves, wavelengths from 60 m down to 4 m (ratio about 0.7), amplitude = wavelength / 50, directions within ±35° of the wind, ω = √(g·k), steepness Q spread so that the sum of Q·k·A stays under 1. FFT: three cascades of 256² with patch sizes 400 m, 80 m and 16 m, a Phillips or JONSWAP spectrum with a fixed seed, each cascade limited to its own band of wavelengths so no wave is counted twice, per frame h(k,t) = h0·e^{iωt} + conj(h0(-k))·e^{-iωt}, inverse FFT for height, slope and displacement, displacement D = inverse FFT of -i·k/|k|·h scaled by choppiness λ (start at -1; if troughs are sharp and crests round, flip the sign), foam accumulated where the Jacobian is under 0.2 and decayed over time. Debug views: height texture, 3×3 tiled height, Jacobian, one color per cascade.

- **Unity:** HDRP: enable Water in the HDRP asset's Quality settings and in the Frame Settings (camera, realtime and baked reflection), add a Water Rendering override to a Volume, then GameObject > Water Surface > Ocean, Sea or Lake. It simulates three bands (two swells and ripples), driven by Distant Wind Speed (swell) and Local Wind Speed (ripples), with Chaos (0 follows the wind completely, 1 ignores it) and a Patch size per band. The docs do not name the algorithm; patches per band behave like FFT cascades. Cost knobs are Simulation Resolution (Quality > HDRP), Triangle Size, tessellation and each band's Fade Range. For buoyancy call WaterSurface.ProjectPointOnWaterSurface; accurate results need CPU Simulation in the HDRP asset, which repeats the GPU simulation on the CPU. Limits: no baked lighting on water, MSAA is incompatible, TAA and DLSS ghost because there are no motion vectors, and no breaking waves on shorelines. URP has no built-in water (checked in Unity 6.7); write Gerstner in Shader Graph or use a third-party package such as Crest.
- **Unreal:** Enable the Water plugin (Edit > Plugins) and place a Water Body Ocean, Lake or River (spline-based, designed to work with a Landscape). Waves come from a Water Waves Asset; the built-in model is Gerstner, with Num Waves, Seed, Randomness, min and max wavelength and amplitude with falloffs, Dominant Wind Angle and Angular Spread, and Small and Large Wave Steepness. The docs advise macro waves on the mesh and micro detail from normal maps in the material, since mesh tessellation is limited. Other models, FFT included, can be added as a wave generator in Blueprint or C++. r.Water.WaterMesh.ShowWireframe 1 shows the water mesh LODs. Sea of Thieves implemented its own FFT ocean inside Unreal Engine.
- **Godot:** Godot 4 has no ocean node. Gerstner: a spatial shader that offsets VERTEX in vertex() and writes NORMAL from the analytic sum, on a subdivided PlaneMesh (or a clipmap), with wave parameters as uniforms; evaluate the same function in GDScript or C# for boats. FFT: compute shaders through RenderingDevice, so Forward+ or Mobile only (the Compatibility renderer has no compute); 2Retr0's GodotOceanWaves (Godot 4.3) is a worked example with cascades, Jacobian foam and spray.

## Traps

Summing steepness without a limit, so the crests loop and the normals flip; keep the sum of Q·k·A below 1 and print it. Reading the height for a boat at (x, z) by evaluating the wave at (x, z), when the surface point that ends up there started somewhere else: horizontal displacement means you must invert it (a few fixed-point iterations) or the boat floats beside the wave. Using the wrong sign for the choppiness in an FFT ocean, so the troughs sharpen and the crests round off; the sign depends on your FFT convention, so look at a profile and flip it. Letting the tile show: a single patch repeats every few hundred meters and foam makes it obvious, so add cascades with sizes that are not multiples of each other. Evenly spaced wavelengths and nearly equal directions, which make a visible moire pattern; use ratios like 0.7, random phases and spread the directions around the wind. Computing normals from the displaced mesh by finite differences with a coarse grid, so lighting pops when the LOD changes; use the analytic normal or the FFT slopes, and fade the small waves out with distance.

## Variants

Ways to move a water surface, cheapest first.

- **Scrolling normal maps** (classic): Keep the mesh flat and slide one or two normal maps across it in different directions. Cost: One or two texture fetches.. Good: Works everywhere; right for ponds, puddles and distant sea.. Watch out: The silhouette stays flat; no big waves; the tiling shows..
- **Sum of sines** (2004): Add a handful of sine waves in the vertex shader and take the normal from their derivatives. Cost: A few sin and cos per vertex per wave.. Good: Cheap, analytic, readable on the CPU.. Watch out: Round crests; looks like pond ripples at storm scale..
- **Gerstner waves** (2004): Move each point in a circle: up and down plus toward the crest, with a steepness control; sum 4 to 16. Cost: The same sum plus a horizontal term; needs a subdivided or tessellated mesh.. Good: Sharp crests, analytic normals and foam test, exact buoyancy; shipped as the default Unreal Water model.. Watch out: Hand-tuned and regular; loops if the steepness sums above 1..
- **FFT ocean** (2001): Generate a random wave spectrum from the wind and run an inverse FFT each frame for height, slope and choppy displacement. Cost: Several 2D inverse FFTs per frame (height, slopes, displacement); grids of 128 to 512 per side are typical.. Good: Wind and sea state drive the look; natural variety; Jacobian foam.. Watch out: Tiles; needs compute; reading heights back on the CPU is awkward..
- **Cascaded FFT with empirical spectra** (2015): Sum several FFT patches of different sizes, using JONSWAP or TMA spectra with directional spread. Cost: One FFT set per cascade; an update-rate control can run the cascades below frame rate.. Good: No visible tiling at a distance; calm to storm from wind, fetch and depth.. Watch out: More memory and tuning; cascades must be sized so their waves do not interfere..

## In VR

Ocean normals and foam are seen at eye level from every angle, so keep high-frequency detail in the normal map and fade it with distance to avoid shimmer on the horizon. Run the simulation once per frame and share the textures between both eyes. If the player stands on a deck that rides the waves, damp the vertical and roll motion of the camera, or the heave becomes a comfort problem.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Simulating Ocean Water](https://people.computing.clemson.edu/~jtessen/reports/papers_files/coursenotes2004.pdf) (Jerry Tessendorf, 2001). The source of the FFT ocean: Gerstner waves first, then the Phillips spectrum, the dispersion relation, grid sizes (128 to 512 usually enough; 2048 for film), the choppy displacement and the Jacobian test for folded crests.
- [Effective Water Simulation from Physical Models (GPU Gems, ch. 1)](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) (Mark Finch, 2004). Sum of sines and Gerstner waves on the GPU: the Q steepness parameter (0 is a sine, 1/(wA) is a sharp crest), the artist-friendly Q/(wA × numWaves), analytic normals and tangents, and how many waves to spend.
- [Waves (Flow, part 3)](https://catlikecoding.com/unity/tutorials/flow/waves/) (Jasper Flick (Catlike Coding), 2018). A readable Unity build of sine, then Gerstner waves: why each point also moves sideways, direction control, combining several waves, and recomputing normals.
- [The Technical Art of Sea of Thieves](https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf) (Nigel Ang, Andrew Catling, Francesco Cifariello Ciardi, Valentine Kozin, 2018). A shipped game on Tessendorf's FFT: water color from view angle, sun and a wave-peak mask from the FFT chop, foam at peaks and where objects cut the surface, calm, normal and stormy foam settings, and Snell's window from below.
- [Empirical Directional Wave Spectra for Computer Graphics](https://doi.org/10.1145/2791261.2791267) (Christopher J. Horvath, 2015). The spectra that replaced Phillips in modern ocean shaders: JONSWAP and TMA with wind, fetch and depth, plus directional spread and swell. The ACM site blocks bots, so open it in a browser.
- [Wakes, Explosions and Lighting: Interactive Water Simulation in Atlas](https://www.youtube.com/watch?v=Dqld965-Vv0) (Mark Mihelich (Grapeshot Games), Tim Tcheblokov (NVIDIA), 2019). A game FFT ocean combined with interactive wakes and a physically based water BSDF; the Godot ocean below follows its lighting model.
- [Ocean waves simulation with Fast Fourier transform](https://www.youtube.com/watch?v=kGEqaX4Y4bQ) (Jump Trajectory, 2020). A clear Unity walk-through of the GPU FFT ocean: spectrum, dispersion, butterfly passes, cascades and foam. The code is on GitHub as gasgiant/FFT-Ocean.
- [GodotOceanWaves](https://github.com/2Retr0/GodotOceanWaves) (2Retr0, 2024). A complete Godot 4 FFT ocean in compute shaders: JONSWAP and TMA spectra, directional spread and swell, Stockham FFT, cascades with an update-rate control, Jacobian foam and spray particles. The README explains each choice.
- [Water system simulation (HDRP)](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/water-water-system-simulation.html) (Unity Technologies, 2025). Swell and ripple bands, distant and local wind, Chaos as the inverse of directionality, Patch versus Grid, and scripting queries for buoyancy.
- [Simulating Waves Using the Water Waves Asset](https://dev.epicgames.com/documentation/en-us/unreal-engine/simulating-waves-using-the-water-waves-asset-in-unreal-engine) (Epic Games, 2025). The Gerstner model in the Water plugin: Num Waves, wavelength and amplitude ranges with falloff, wind angle and spread, small and large wave steepness, and where to add your own wave model.

Shipped games:

- **Atlas**: An FFT ocean that depends only on time and the wave spectrum gives every machine the same surface. Four frequency bands use small FFTs, and the large waves distort the small tiles enough to hide their repeats. [Wakes, Explosions and Lighting: Interactive Water Simulation in 'Atlas'](https://www.youtube.com/watch?v=Dqld965-Vv0)
- **Sea of Thieves**: Write a few art rules early (painted surfaces without fine noise, a world that never stops moving, nothing that looks new) and hold every new material and object against them. [Visual Adventures on Sea of Thieves](https://www.youtube.com/watch?v=BzppoQTG3m0)
