# Virtual texturing

Also called: sparse virtual textures, MegaTexture, page table, tile residency.

Bring in just the tiles under the camera. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/virtual-texturing/

## Symptoms

- one huge unique texture does not fit in memory
- terrain pages flash old data
- virtual texture cache thrashes after a teleport
- blurry squares sharpen one by one

## Use it when

For terrain with unique paint across the whole map, and for very large surfaces where the player sees only a small part up close. Keep ordinary textures and ordinary streaming for materials that repeat, for small props and for the interface. Test a fast camera turn on the slowest disk you support, because that is when missing pages show.

## Not when

Use ordinary mip streaming when most of each texture is visible at once, when textures repeat, or on hardware where a second dependent read is too expensive. For blended terrain, try fewer layers or an array first.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Cache size: too small and pages swap in and out while nothing moves.
- Feedback delay: how many frames a missing page stays coarse.
- Mip bias of the feedback: raise it when the working set does not fit.
- Page size and border: large pages waste memory, thin borders show seams.
- Upload limit per frame: detail against hitches.
- Texel density: more detail than the screen can show fills the cache for nothing.
- Repeating textures: detail maps on a plain texture often replace unique texels.

## Shipping bar

What a shipped version does that a first working version leaves out: Pages carry borders wide enough for filtering, anisotropy included, a missing page is filled at once by upsampling a coarser one and the finer data is blended in when it arrives, and the feedback level bias is raised until the working set fits the physical cache.

Signs of the first-try version, to look for in a render or a run:
- Seams or bleeding lines at page borders
- Surfaces snap from blurry to sharp
- Holes or flat colors while pages load
- The same pages load and drop over and over when the view is complex

From [id Tech 5 Challenges: From Texture Virtualization to Massive Parallelization](https://notkyon.moe/vt/05-JP_id_Tech_5_Challenges.pdf).

## Targets and checks

Teleport across the map. Verify zero invalid reads, bounded cache size and fallback coverage during every miss. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a tiled mip pyramid with pages of 128 x 128 texels, a border of 4 texels (enough for 4x anisotropic filtering) and a root page that never leaves memory. Deduplicate feedback, prioritize visible parents, upload within budget and publish mappings only after their data is ready. Invalidate old mappings before reusing slots.

- **Unity:** Streaming Virtual Texturing works in HDRP Shader Graphs and is marked experimental, so compare it with ordinary mipmap streaming and prefer that for a release.
- **Unreal:** Turn on Virtual Texture Support in the project, then convert the large textures. Runtime Virtual Textures cache blended landscape materials. `r.VT.Borders 1` draws the tile grid and `stat virtualtexturing` shows the cache.
- **Godot:** No built-in virtual texturing. Use mip streaming or split the surface into several textures first. A prototype needs an indirection texture and a physical atlas in a spatial shader.

## In VR

Combine requests from both eyes before choosing evictions.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Sparse Virtual Textures](https://silverspaceship.com/src/svt/) (Sean Barrett, 2008). Follow a sparse lookup through an indirection texture and a physical cache.
- [id Tech 5 Challenges: From Texture Virtualization to Massive Parallelization](https://notkyon.moe/vt/05-JP_id_Tech_5_Challenges.pdf) (J.M.P. van Waveren). Study the page feedback and streaming pipeline for a world with unique texture detail.
- [Streaming Virtual Texturing](https://dev.epicgames.com/documentation/en-us/unreal-engine/streaming-virtual-texturing-in-unreal-engine) (Epic Games). Inspect feedback latency, tile borders and the page table.
- [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/) (Adrian Courrèges, 2016). The same idea seen in one frame of DOOM (2016): the feedback buffer, and the tiles copied in at the start.

Shipped games:

- **DOOM (2016)**: A pass-by-pass breakdown of one PC frame: clustered forward lighting with two thin G-buffers, a cached shadow atlas, streamed texture tiles, and reflections and TAA that reuse the previous frame. [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/)
