# Light probes and spherical harmonics

Also called: SH9, spherical harmonics, irradiance probes, PRT.

Store the light around a point in a few numbers, and light anything that passes. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/light-probes/

## Symptoms

- moving characters receive flat ambient light
- probe lighting rotates with the camera

## Not when

Keep a filtered environment map for sharp view-dependent reflections.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Probe spacing: detail of the lighting against memory and bake time.
- Basis: spherical harmonics or six axis colors; directions the basis lacks go dark.
- Separating indoor and outdoor data: the main fix for bleeding through walls.
- Placement: automatic grids miss floors, doorways and thin structures.
- Relighting at runtime or baking per time of day: whether the sun can move.
- Sampling position and normal offset: decides which probes a surface reads.

## Shipping bar

What a shipped version does that a first working version leaves out: The Division stores six axis-aligned ambient coefficients per probe, relights the probes on the GPU so sun, weather and time of day can change, copies them into a camera-centered volume texture of 32 by 16 by 32 voxels over 100 by 50 by 100 meters for trilinear sampling, and keeps separate indoor and outdoor volumes, clamping reads to the room to stop sky light bleeding inside.

Signs of the first-try version, to look for in a render or a run:
- Blue sky ambient inside a doorway or along the inner side of a wall
- Streets or floors too dark because no basis direction points straight up or down
- Dark patches on floors or structures where no probe was placed

Measured cost: About 1 ms of async compute to relight on Xbox One and about half a millisecond on a GeForce GTX 760, as reported in the 2016 talk.

From [Global Illumination in Tom Clancy's The Division](https://www.youtube.com/watch?v=04YUZ3bWAyg).

## Targets and checks

Project constant radiance and recover uniform output. Rotate a directional source by 90° and check the lobe follows it. Runnable recipes: [visual](../../game-verify/visual.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Project linear incident radiance onto real orthonormal SH with solid-angle weights. Apply Lambertian band factors π, 2π/3 and π/4 once, then divide by π for unit diffuse reflection. Interpolate matching coefficients in a common frame.

- **Unity:** Check LightProbes.GetInterpolatedProbe against a matte test sphere.
- **Unreal:** Visualize volumetric lightmap samples near doorways.
- **Godot:** Place LightmapProbe nodes along the character path and rebake LightmapGI before comparing.

## In VR

Share world-space coefficients and evaluate per-eye surface normals consistently.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [An Efficient Representation for Irradiance Environment Maps](https://graphics.stanford.edu/papers/envmap/) (Ravi Ramamoorthi, Pat Hanrahan, 2001). Why nine SH coefficients are enough for diffuse light (about 1 percent average error, 9 percent worst case) and the closed form with the constants c1 to c5 that fits in a few lines of shader code.
- [Precomputed Radiance Transfer for Real-Time Rendering in Dynamic, Low-Frequency Lighting Environments](https://www.microsoft.com/en-us/research/publication/precomputed-radiance-transfer-real-time-rendering-dynamic-low-frequency-lighting-environments/) (Sloan, Kautz and Snyder, 2002). See what remains fixed when incident lighting changes.
- [Stupid Spherical Harmonics (SH) Tricks](https://www.ppsloan.org/publications/StupidSH36.pdf) (Peter-Pike Sloan, 2008). What ringing (Gibbs) is, why SH lighting can go negative next to a bright source, and how a windowing function trades ringing against blur.
- [Global Illumination in Tom Clancy's The Division](https://www.youtube.com/watch?v=04YUZ3bWAyg) (Nikolay Stefanov (Ubisoft Massive), 2016). A shipped open world on relit probes: the data layout, the six-axis basis, the leaking between indoors and outdoors and how it was contained.

Shipped games:

- **Tom Clancy's The Division**: Probes store precomputed radiance transfer: which surfaces each one sees and how much sky. Each frame the GPU relights two 64 m sectors of them from the current sun, sky and local lights, in about 1 ms on Xbox One, so lights change with no rebake. [Global Illumination in Tom Clancy's The Division](https://www.youtube.com/watch?v=04YUZ3bWAyg)
- **Assassin's Creed Shadows**: Shadows ships two systems: a sparse baked one with probes packed only where detail matters, and ray-traced GI for quality modes and the player's editable hideout. [Rendering 'Assassin's Creed Shadows'](https://www.youtube.com/watch?v=yj5pYktC3X8)
