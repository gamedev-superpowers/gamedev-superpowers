# Mipmaps

Also called: mip maps, mip mapping, mip levels, mip bias, texture streaming, shimmering textures, sparkling distant textures, texture aliasing, Mipmap Streaming, mip chain, texture memory, mipmapping.

Smaller copies for distant surfaces. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mipmaps/

## Symptoms

- distant textures sparkle or shimmer
- moire patterns on fences or tiles
- UI looks blurry (mips on by mistake)

## Use it when

Use them for nearly everything in a 3D scene. Turn them off for interface art, pixel art and lookup tables. Besides looking better, they are faster, because the GPU reads small textures that fit its cache.

## Not when

Do not turn on mipmaps for UI, pixel art, lookup or data textures, or a 2D game with a fixed camera where textures are always seen at 1:1: they cost about a third more memory for nothing. If a road looks blurry at a low angle, turn on anisotropic filtering first rather than removing mipmaps or using a negative bias. Shimmer on geometry edges or specular highlights is aliasing, not a mipmap problem. For cutout leaves and fences, preserve coverage or they thin out with distance.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Mip chain: missing levels sparkle, wrong ones blur.
- Anisotropic filtering: the first fix for a blurry road.
- Mip bias: sharper brings sparkle back, softer hides detail.
- Streaming budget: a texture can stay on a coarse level for lack of memory.
- Texture size and UV scale: too many texels per meter sparkle or waste memory.
- Alpha coverage: cut-out leaves thin out with distance without it.
- Normal and roughness maps: sparkling highlights need wider roughness in small levels.
- Edge aliasing: shimmer on outlines is a job for anti-aliasing.

## Shipping bar

What a shipped version does that a first working version leaves out: Cut-out textures keep their coverage down the mip chain: for each level the alpha is rescaled so the same share of texels passes the alpha test as in the base level, and the same is done where alpha-to-coverage is used.

Signs of the first-try version, to look for in a render or a run:
- Tree crowns, fences and grass cards thin out and turn see-through as they get farther away
- The far forest looks sparser than the near one

From [Computing Alpha Mipmaps](http://the-witness.net/news/2010/09/computing-alpha-mipmaps/).

## Targets and checks

Move the camera slowly along a floor for 2 s, capture frames, and compute the frame-to-frame pixel difference over a distant region: it should drop sharply with mipmaps on compared to off. Print texture memory and assert it grows by about 1.33x with the full chain. Use the engine's mip view (Unity Scene view Mipmaps, Unreal Required Texture Resolution) to see that textures pick sensible levels. For foliage, compare the opaque share of the card (opaque pixels / pixels the card covers) at 1 m and at 100 m and assert the two are within about 10%. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Generate mipmaps for every texture on a 3D surface. Blend between levels with trilinear filtering. Turn on anisotropic filtering, 4x or 8x, for floors, roads and walls seen at an angle. Average color textures in linear light, and renormalize the normal maps at each level.

- **Unity:** Import: Generate Mip Maps, Mip Maps Preserve Coverage for alpha-tested, Aniso Level; Mipmap Streaming to save memory.
- **Unreal:** Mip Gen Settings per texture; Texture Streaming pool (r.Streaming.PoolSize); 'Required Texture Resolution' view mode.
- **Godot:** Import > Mipmaps > Generate; Texture filter *_MIPMAPS_ANISOTROPIC on the material.

## Traps

Blaming mipmaps for a blurry road; turn on anisotropic filtering first. Forcing sharper levels with a negative bias, which brings the sparkle back. Using them on leaves and fences without care: the cutout gets thinner at each level and trees go bald in the distance. Packing an atlas with tight gaps, so neighbors mix at small sizes.

## In VR

Aliasing and shimmer are far more noticeable in a headset because the head never stops moving. Always mip world textures, preserve alpha coverage for foliage, and use a negative mip bias only with temporal AA or supersampling, because MSAA does not filter texture detail.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Introduction to mipmaps](https://docs.unity3d.com/6000.0/Documentation/Manual/texture-mipmaps-introduction.html) (Unity). What the levels are, when they help, when they do not and what they cost in memory.
- [Pyramidal Parametrics](https://doi.org/10.1145/964967.801126) (Lance Williams, 1983). The paper that introduced mipmaps ('multum in parvo') and trilinear interpolation between levels.
- [The Mipmap Streaming system](https://docs.unity3d.com/6000.0/Documentation/Manual/TextureStreaming.html) (Unity). Set priorities, a memory budget and cameras for preloading.
- [Computing Alpha Mipmaps](http://the-witness.net/news/2010/09/computing-alpha-mipmaps/) (Ignacio Castaño, 2010). Why foliage and fences disappear in the distance and how to preserve alpha coverage per mip.
- [Ray Tracing Gems: High-Quality and Real-Time Rendering with DXR and Other APIs](https://link.springer.com/book/10.1007/978-1-4842-4427-2) (Eric Haines, Tomas Akenine-Möller (eds.), 2019, Ch. 20 Texture Level of Detail Strategies for Real-Time Ray Tracing). Ray cones and ray differentials pick a mip level when there are no screen-space derivatives.
- [Ray Tracing Gems II: Next Generation Real-Time Rendering with DXR, Vulkan, and OptiX](https://link.springer.com/book/10.1007/978-1-4842-7185-8) (Adam Marrs, Peter Shirley, Ingo Wald (eds.), 2021, Ch. 7 Texture Coordinate Gradients Estimation for Ray Cones; Ch. 10 Refraction Ray Cones for Texture Level of Detail). Getting texture gradients, and so a mip level, for rays that do not come from the camera.
- [GPU Gems 2: Programming Techniques for High-Performance Graphics and General-Purpose Computation](https://developer.nvidia.com/gpugems/gpugems2/copyright) (Matt Pharr (ed.), 2005, Ch. 28 Mipmap-Level Measurement). A way to measure which mip levels are actually sampled, so you can size textures to what is seen.

Shipped games:

- **Titanfall 2**: An offline tool renders what can be seen from each column of the map and counts screen pixels per texture level. At run time the game looks up the player's column and ranks what to load or drop. [Efficient Texture Streaming in Titanfall 2](https://www.youtube.com/watch?v=4BuvKotqpWo)
