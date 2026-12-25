# Transparency and draw order

Also called: transparency sorting, draw order, painter's algorithm, depth write, ZWrite, alpha test, alpha cutout, alpha clip, masked material, alpha blending, premultiplied alpha, alpha to coverage, alpha hash, dithered transparency, order-independent transparency, OIT, weighted blended, depth pre-pass, render queue, sorting layer.

Glass, smoke and leaves must be drawn in the right order. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/transparency-and-draw-order/

## Symptoms

- transparent objects draw in the wrong order
- objects flicker in front of and behind each other when i turn the camera
- smoke shows through or pops in front of a window
- i can see the back faces of my glass model through the front
- leaves and fences disappear or thin out in the distance
- dark or white fringe around the edges of cutout textures
- jagged shimmering edges on foliage

## Use it when

Use opaque materials wherever you can, cutout for leaves, fences and hair cards, and blending only for what truly lets light through: glass, smoke, water, ghosts. Order-independent transparency earns its cost when many see-through things overlap and move, as with heavy effects seen through windows. For a few panes and puffs, sort priorities and a mesh split in two are cheaper and look exact.

## Not when

Do not add order-independent transparency to fix a handful of panes; a sort priority or a split mesh is exact and free. Do not use weighted blended OIT for foliage or near-opaque surfaces: it has no real order, so a surface at alpha 1 does not fully cover what is behind it. Do not use alpha blending for hard-edged cutouts, or cutout for soft smoke.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Material type: opaque, cutout or blended decides whether order matters at all.
- Mesh splitting: one object gets one place in the sort, so smaller pieces sort better.
- Sort priority: a hand-set order that beats distance.
- Depth write and pre-pass: hides a model's own back layers, and also whatever comes later behind it.
- Mipmap coverage and cutoff: how full cutouts stay at distance.
- Anti-aliasing method: MSAA enables alpha to coverage; temporal methods smooth dithered alpha.
- Overdraw: the number of blended layers on screen, which sets the cost whatever the order.

## Shipping bar

What a shipped version does that a first working version leaves out: Effects, materials and meshes carry explicit sort orders, emitters can be sorted against each other, and the sorted path stays the fast one; exact per-pixel methods are brought in only where their measured cost is acceptable.

Signs of the first-try version, to look for in a render or a run:
- an effect jumps in front of glass as the camera turns
- trees thin to sticks at the far end of the map
- a character's inner layers show through its own transparent parts

Measured cost: Black Ops 4 shipped a nine-layer A-buffer for exact sorting; Activision later reported it cost over 2.5 times their sorted path, with about 530 MB of buffers at 4K for monochrome transmittance.

From [Adaptive Voxel-Based Order Independent Transparency](https://www.activision.com/cdn/research/AVBOIT_SIG2025_MDROBOT-final.pdf).

## Targets and checks

Build a test view with two overlapping panes of different colors, a particle puff behind and in front of one, two intersecting blended quads and a cutout tree. Orbit the camera in 5 degree steps and record a clip: no surface may jump layers between frames. Log the draw order of the blended pass and check it is farthest first. View the tree from 2 m, 20 m and 200 m and count its covered pixels against screen area; a sharp fall means lost coverage. Look at cutout edges against a light and a dark background for fringes. Read the GPU time of the transparent pass at the worst view before and after any change. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First list every see-through material in the scene and put each in one of three groups: opaque (alpha always 1, or a pane that can be a solid with a reflection), cutout (alpha is 0 or 1 apart from edges: leaves, fences, grates, hair cards) and blended (glass, smoke, water, fades). Render opaque, then cutout, both with depth test and depth write on; then blended, back to front by view depth, with depth test on and depth write off, using premultiplied alpha. Split meshes so glass is its own material and object. Where two blended things still flip, give them explicit sort priorities (smoke inside a room behind its window, say) before reaching for anything heavier. For cutouts, turn on coverage-preserving mipmaps and, with MSAA, alpha to coverage. For distance fades, dither or hash the alpha so the surface stays in the opaque pass. Use order-independent transparency only after naming the overlap that sorting cannot solve, and measure its GPU time and memory on the target hardware.

- **Unity:** Render queues run Geometry (2000), AlphaTest (2450), Transparent (3000); queues above 2500 are sorted by distance. Set order with Renderer.sortingOrder, sorting layers or the material's Render Queue; change the sort mode with Camera.transparencySortMode. Use Alpha Clipping for cutouts, `AlphaToMask On` in ShaderLab for alpha to coverage, and Preserve Coverage in the texture's mipmap import settings.
- **Unreal:** Masked blend mode for cutouts; Translucent for glass. Set Translucency Sort Priority on the component. For order independence, AVBOIT is r.OIT.Method=1 (add r.AVBOIT.NonNanite=1 for particles and ordinary meshes); it needs Shader Model 6, is not on mobile and turns off with MSAA. The sorted-pixels method is a separate experimental project setting that needs raster ordered views.
- **Godot:** StandardMaterial3D Transparency: Alpha Scissor or Alpha Hash for cutouts, Depth Pre-Pass where a mostly solid surface needs soft parts. Sorting is by node position; adjust with the material's Render Priority or the node's Sorting Offset. Set Alpha Antialiasing with MSAA 3D at 2x or more, and turn on Preserve Alpha Test Coverage in the texture import. There is no built-in order-independent transparency.

## Traps

Setting a whole model to transparent because one part of it is glass, which drags its solid parts into the sorting problem. Turning depth writes on for a blended material to stop flicker, which makes holes where one layer hides another. Judging foliage up close and never at the far end of the level, where cutouts thin out.

## In VR

Alpha-tested edges shimmer more in a headset and differ between the eyes. Prefer MSAA with alpha to coverage for foliage and grilles, and keep blended layers few, since both eyes pay for each.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Adaptive Voxel-Based Order Independent Transparency](https://www.activision.com/cdn/research/AVBOIT_SIG2025_MDROBOT-final.pdf) (Michal Drobot (Activision), 2025). How Call of Duty sorted transparency over several games, what an exact A-buffer cost in Black Ops 4, and why weighted methods were not enough.
- [Anti-aliased Alpha Test: The Esoteric Alpha To Coverage](https://bgolus.medium.com/anti-aliased-alpha-test-the-esoteric-alpha-to-coverage-8b177335ae4f) (Ben Golus, 2017). Shows in pictures why blending a bush looks inside out, why raw alpha to coverage looks bad, and the one-line sharpening that fixes it.
- [Instancing and Order Independent Transparency in Total War: THREE KINGDOMS](https://www.gdcvault.com/play/1026177/Instancing-and-Order-Independent-Transparency) (Tamas Rabel (Creative Assembly), 2019). A shipped game that stopped sorting its particles and moved to order-independent transparency. The summary is public.
- [Computing Alpha Mipmaps](http://the-witness.net/news/2010/09/computing-alpha-mipmaps/) (Ignacio Castaño, 2010). Why cutout trees fade with distance and how The Witness kept their coverage in each mip level.
- [Weighted Blended Order-Independent Transparency](https://www.jcgt.org/published/0002/02/09/paper.pdf) (Morgan McGuire, Louis Bavoil, 2013). The approximate method that needs no sorting and runs on ordinary hardware, with code and the cases it gets wrong.
- [Weighted Blended Order-Independent Transparency (a trial in a game engine)](https://therealmjp.github.io/posts/weighted-blended-oit) (Matt Pettineo, 2014). A game graphics programmer tries it and shows where it fails: high opacity and foliage. Also why artists end up setting sort priorities.
- [GPUs prefer premultiplication](https://www.realtimerendering.com/blog/gpus-prefer-premultiplication/) (Eric Haines, 2016). Where the dark fringe around cutouts comes from and why premultiplied color removes it.
- [3D rendering limitations: transparency sorting](https://docs.godotengine.org/en/stable/tutorials/3d/3d_rendering_limitations.html) (Godot Engine, 2026). How one engine sorts, what that gets wrong and the ways around it.
- [Adaptive Voxel-Based Order Independent Transparency in Unreal Engine](https://dev.epicgames.com/documentation/unreal-engine/adaptive-voxelbased-order-independent-transparency-in-unreal-engine) (Epic Games, 2026). How Unreal's two order-independent methods are switched on and where each does not work.
