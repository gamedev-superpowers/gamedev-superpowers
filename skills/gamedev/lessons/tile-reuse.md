# Tiles, deduplication and tile budgets

Also called: tile deduplication, tile dedup, tile budget, NES tile limit, tileset compression, tile hashing, Streaming Virtual Textures, virtual texturing, vector quantization, flip-aware tiles, shared tile library.

Cut the picture into 8x8 tiles, keep each distinct tile once, and store the picture as a list of tile numbers. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tile-reuse/

## Symptoms

- tileset or atlas has hundreds of near-identical tiles
- level art does not fit the tile or memory budget
- texture memory is dominated by repeated or flat areas
- pre-rendered or baked images are too big to ship
- want a retro tile-limited look built from a modern image

## Use it when

Use it for tile-based 2D levels, retro or demake builds with a hard tile budget, UI and decals that repeat, and baked looks (pre-rendered views, terrain, dithered shading) where much of the image is flat or repeated. For ordinary textures on a modern GPU, prefer an atlas or virtual texturing: there is no 256-tile limit, exact repeats in painted or photographic art are rare, and lossy merging shows as visible blocks. Start with exact dedup and add merging only when you are over budget. Do NOT merge tiles for a limit the target platform does not have.

## Not when

Subtract already allocated tiles from the total budget. Only deduplicate flips the target can draw. Do not tile-pack content that is mostly unique, such as photographs or hand-painted textures: exact repeats are rare, and lossy merging under a tight budget shows as blocks, so use real texture compression (BC, ASTC) or an atlas instead. Do not match flips on art with baked directional light. If the target engine has no tile limit and only draw calls matter, a texture atlas or an ordinary tilemap node gives the benefit without a custom packer.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Tile size and the levels of grouping above it
- Mirroring, flipping and rotation of pieces
- Palette swaps for variants
- What varies per instance, so repeats do not show
- Whether the limit is memory, draw calls or authoring time
- Decode cost and random access to the map

## Shipping bar

What a shipped version does that a first working version leaves out: Morphcat's Micro Mages builds a screen from 8x8 tiles grouped into metatiles and those into larger metatiles, taking a screen from 960 bytes to 60, then mirrors each half for 30 and uses spare bits to shift the mirror axis row by row, because plain symmetry was dull to play. A boss is split into parts animated apart, keeps one copy of each repeated tile and flips tiles in hardware, and a hard mode changes palettes and a few key tiles for about 7 bytes a screen.

Signs of the first-try version, to look for in a render or a run:
- A screen is stored as one byte per tile
- Large sprites store every animation frame whole, with identical and mirrored tiles repeated
- Mirrored levels read as obviously symmetric
- A second difficulty or variant stores full copies of the maps

Measured cost: 40 KB cartridge: about 30 bytes of level map per screen.

From [How we fit an NES game into 40 Kilobytes](https://www.youtube.com/watch?v=ZWQ0591PAxM).

## Targets and checks

After packing print four counts: tiles before dedup, unique after exact dedup, after flip dedup, and after the budget merge, and assert the final library is at or under the budget (for example 256). Rebuild the image from tilemap plus library and print PSNR against the input; as a rough guide for flat art, 35 dB or more is hard to tell apart and under 28 dB shows blocks, so look at the difference image too. Save the difference image. Print total bytes (library plus map) against the raw bitmap to prove the saving is real. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Write a tile packer. Input is an RGBA image, a tile size T (default 8) and a budget B (default 256). Quantize to the target palette first. Cut into T x T tiles. For each tile, test the flips the target can draw (4 on many machines, only the tile itself for NES backgrounds) against a hash map of the library; on a hit store {index, flipX, flipY}, otherwise append it to the library. While the library is larger than B, merge the two most similar tiles (sum of squared pixel difference, weighted by how often each is used) into the more frequent one and remap the tilemap. Output the tilemap, the library, and a debug image that colors tiles by use count and outlines merged ones. Print tiles before dedup, after exact dedup, after flips, after merging, and PSNR against the input.

- **Unity:** Tilemap with a Tile Palette stores a grid of Tile assets, and a Sprite Atlas packs their sprites; Tilemap Renderer in Chunk mode batches them. There is no built-in tile deduper: write an editor import step that writes the library texture and the Tile assets. Streaming Virtual Texturing for large textures is still marked experimental in Unity 6.7, so do not build on it for a release.
- **Unreal:** Paper2D Tile Set and Tile Map assets store tiles once and a grid of indices; flips are per-cell flags. For large 3D textures use Streaming Virtual Textures (enable virtual texture support in Project Settings > Rendering > Virtual Textures, then tick Virtual Texture Streaming on the texture) or Runtime Virtual Textures.
- **Godot:** TileMapLayer with a TileSet (Godot 4.3 and later) already stores each tile once in an atlas source and each cell as a reference; per-cell flip and transpose flags are the alternative tile flags (TileSetAtlasSource.TRANSFORM_FLIP_H, TRANSFORM_FLIP_V, TRANSFORM_TRANSPOSE). Godot has no virtual texturing, so very large textures need manual chunking.

## Traps

Hashing before quantizing: two tiles that look identical but differ by one low bit never match, so quantize to the final palette first. Dithering with a pattern tied to screen position, so a flat gray area produces a different tile at every position; anchor the pattern to tile coordinates or use an 8x8 ordered map. Ignoring the palette: on the NES the attribute is per 16x16 area (per tile only with MMC5), so tiles with identical indices but different palettes are different tiles, and the key must include it. Merging by pixel error alone, which keeps big flat tiles and throws away a one-pixel highlight that matters; weight by use count and protect outlines and text. Flip-matching tiles with baked directional lighting, so shaded sides end up lit from the wrong direction. Counting only the library and forgetting the map: 32 views of 960 two-byte indices cost 61,440 bytes.

## Variants

Ways to reuse tiles, from exact to lossy.

- **Exact dedup** (1980s): Hash each tile and store each distinct one once. Cost: One hash per tile. Good: Lossless, trivial to verify. Watch out: Finds little in noisy or painted art.
- **Flip-aware dedup** (1980s): Treat a tile and its mirror as one library entry plus flip flags. Cost: 4 hash tests per tile. Good: Up to 4 times fewer tiles for symmetric art. Watch out: Wrong for baked directional light.
- **Budget merge (vector quantization)** (1990s): Merge the most similar tiles until the library fits the budget. Cost: Quadratic similarity search, offline. Good: Hits a hard budget with controlled error. Watch out: Lossy; blocks appear if the budget is too tight.
- **Shared library across views** (2026): Many images share one tile library so repeats across images cost nothing. Cost: Offline codec and a large tile pool. Good: 32 views of a 3D scene in one cartridge. Watch out: Needs per-tile banks or palettes to exceed 256 tiles.
- **Virtual texture pages** (2008): Split a huge texture into pages and keep only the visible ones resident, found through a page table. Cost: Indirection read plus streaming. Good: Enormous unique textures in small memory. Watch out: Streaming latency and a more complex pipeline.

## In VR

Stereo depth makes repeated tiles obvious on large nearby surfaces. Break repetition with a macro variation texture or decals, and prefer texture arrays or atlases with padding, since tile edges bleed at the low mips distant VR surfaces use.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026, How BX3D draws River Fork). A 3D island on an unmodified NES: 32 pre-rendered views, one shared library of dithered 8x8 tiles, MMC5 per-tile palettes, and a sprite stored in 16 sizes.
- [PPU nametables](https://www.nesdev.org/wiki/PPU_nametables) (NESdev Wiki contributors, Whole page). A screen is 960 tile numbers (32 x 30) plus a 64-byte attribute table: the tilemap that every tile-reuse trick starts from.
- [PPU pattern tables](https://www.nesdev.org/wiki/PPU_pattern_tables) (NESdev Wiki contributors, Whole page). How a tile is stored (16 bytes, 2 bits per pixel) and why one table holds exactly 256 of them, which is the budget retro artists fit to.
- [MMC5](https://www.nesdev.org/wiki/MMC5) (NESdev Wiki contributors, Extended attribute mode (ExRAM mode 1)). The mapper BX3D relies on: in extended attribute mode every 8x8 background tile carries its own palette choice and its own 4 KB CHR bank number.
- [nes3d: displays 3D shapes on the NES](https://github.com/vidstige/nes3d) (Samuel Carlsson (vidstige), 2025). A smaller open example of the same idea: render frames offline, tile them, find and merge similar tiles, adjust them to fit, then let the NES arrange the tiles per frame.
- [Tile compression](https://www.nesdev.org/wiki/Tile_compression) (NESdev Wiki contributors, Whole page). How real NES games compressed tile data (run-length, LZ and others), and why CHR ROM cannot be compressed but CHR RAM can.
- [Cinepak](https://en.wikipedia.org/wiki/Cinepak) (Wikipedia contributors, Technology). The 1990s video codec BX3D credits as inspiration: it stores small blocks as indices into a codebook of up to 256 entries, which is tile merging under a budget.
- [Sparse Virtual Textures](https://silverspaceship.com/src/svt/) (Sean Barrett, 2008). The modern descendant: a huge texture is split into pages, a page table maps the view to the pages actually resident, and a shader does the lookup.
- [Virtual Texturing in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/virtual-texturing-in-unreal-engine) (Epic Games, 2025). How Streaming and Runtime Virtual Textures are enabled and used in a shipping engine.
- [How we fit an NES game into 40 Kilobytes](https://www.youtube.com/watch?v=ZWQ0591PAxM) (Morphcat Games, 2018). A shipped NES game shows every level of its tile reuse with byte counts.

Shipped games:

- **Micro Mages**: Small player sprites stay under the line limit and leave tile space. A boss is split into parts that reuse and flip tiles, taking its top from 16 tiles to 4. Levels are tiles built of smaller tiles, 60 bytes a screen instead of 960, and mirroring halves that to 30. [How we fit an NES game into 40 Kilobytes](https://www.youtube.com/watch?v=ZWQ0591PAxM)
- **Sonic the Hedgehog**: Make the jump the attack: the character rolls into a ball in the air, so one button does both. The animal was then picked to fit that move. [Classic Game Postmortem: Sonic the Hedgehog](https://www.youtube.com/watch?v=DYO1ZmRuZ_U)
