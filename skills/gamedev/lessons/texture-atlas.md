# Texture atlas

Also called: sprite atlas, texture packing, texture packer, AtlasTexture, batching sprites, atlas bleeding, Texture2DArray, texture arrays, texture switching, packed textures, TexturePacker.

Pack many small pictures into one. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/texture-atlas/

## Symptoms

- hundreds of draw calls for sprites or UI
- batches break between sprites
- edges bleed neighboring sprites

## Use it when

Use it for interface icons, 2D sprites, fonts, tiles and small props. Group by when things are on screen, for example one atlas per biome, not one for the whole game. A texture array is better for tiling ground textures, which cannot repeat inside an atlas.

## Not when

Do not build an atlas until the capture shows texture switches or batches are the cost; with a few dozen sprites it adds a build step for nothing. Do not pack the whole game into one atlas: group by when things are on screen (one per biome or screen), or one icon keeps everything in memory. Do not atlas 3D tiling textures, which cannot repeat inside an atlas; use a texture array. Remember that a different shader or blend mode between two sprites still breaks the batch.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Sheet grouping: sprites drawn together must share a page to share a batch.
- Draw order: a different sprite, shader or text between two icons splits the batch.
- Material and blend mode: every variant is its own batch.
- Gutter: too narrow for the smallest mip and neighbors bleed in.
- Alpha: transparent black next to a straight-alpha edge gives a dark rim. Premultiplied alpha or repeated edge colors fix it.
- UV precision: sampling exactly on the border reads half of the next sprite.
- Texture arrays: keep separate mip chains and allow tiling.

## Targets and checks

Count batches at one fixed scene before and after (Unity Frame Debugger events or Stats > Batches, Godot Monitors > Draw Calls) and assert the drop you expect, for example three texture files becoming one batch. Take screenshots at 1x, 0.5x and a fractional scale and check there is no line from a neighbouring sprite on any edge. Print the atlas size (assert 2048 or 4096 at most) and the share of used pixels. Leave the screen and assert texture memory returns to the earlier level. Check each saved rectangle against the original sprite size. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Pack sprites that appear together within the target texture limit. Save each rectangle and original size. Repeat the edge texels into a gutter around each sprite: 2 texels without mipmaps, and 2^n texels on each side if level n is the smallest you sample. Limit the sampled levels to match, and check every one for bleeding. Batch compatible draws without changing transparent order. Count overflows and extra pages.

- **Unity:** Sprite Atlas asset (V2); check batches in the Frame Debugger. Texture2DArray for 3D tiling textures.
- **Unreal:** Paper2D Sprite Sheets / atlas groups; for 3D, Texture2DArray or virtual textures.
- **Godot:** AtlasTexture, or import a sprite sheet and use Sprite2D region; TileSet atlases for tiles.
- **Web:** Phaser: this.load.atlas(key, image, json), then name the frame when you add a sprite. PixiJS: load a spritesheet through Assets. It batches sprites from up to 16 textures, depending on the hardware, so a few atlases are as good as one. An atlas also saves requests. Docs: [Phaser atlas loader](https://docs.phaser.io/api-documentation/class/loader-loaderplugin#atlas), [PixiJS performance tips](https://pixijs.com/8.x/guides/concepts/performance-tips).

## Traps

Leaving no padding, so a thin line of the neighbor shows along the edge when the sprite scales. Placing sprites from different screens in one atlas, which keeps it all in memory for a single icon. Expecting one draw call when a different shader or a piece of text sits between the sprites in draw order. Editing the packed image by hand, so the next build erases the change.

## In VR

Atlases are fine; prefer texture arrays for tiling 3D materials because atlas padding still bleeds at the low mips that distant VR surfaces use.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Improve Batching Using Texture Atlases](https://download.nvidia.com/developer/NVTextureSuite/Atlas_Tools/Texture_Atlas_Whitepaper.pdf) (NVIDIA, 2004). Why atlases cut state changes, plus the mip-bleed and wrap-mode pitfalls and how padding solves them.
- [Streaming Virtual Texturing](https://dev.epicgames.com/documentation/en-us/unreal-engine/streaming-virtual-texturing-in-unreal-engine) (Epic Games). Inspect feedback latency, tile borders and the page table.
- [A Thousand Ways to Pack the Bin — A Practical Approach to Two-Dimensional Rectangle Bin Packing](https://github.com/juj/RectangleBinPack/blob/master/RectangleBinPack.pdf) (Jukka Jylänki, 2010). Benchmarks of packing heuristics (MaxRects, Skyline, Guillotine); the algorithms behind TexturePacker-style tools.
- [The devil is in the details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf) (Tiago Sousa, Jean Geffroy, 2016). The shader code that reads a decal out of the atlas in DOOM (2016).

Shipped games:

- **DOOM (2016)**: A pass-by-pass breakdown of one PC frame: clustered forward lighting with two thin G-buffers, a cached shadow atlas, streamed texture tiles, and reflections and TAA that reuse the previous frame. [DOOM (2016) - Graphics Study](https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/)
- **DOOM (2016)**: A clustered forward renderer gives each cell its own list of lights, decals and probes. Decals come from one atlas without draw calls, particle light is computed in small fixed-size tiles, and dynamic resolution absorbs GPU load. [The Devil is in the Details: idTech 666](https://advances.realtimerendering.com/s2016/Siggraph2016_idTech6.pdf)
- **God of War Ragnarök**: Santa Monica rebuilt most of the UI code, set a minimum body font size, built dynamic layouts for text scaling and translation, moved icons into one custom font and reworked menus where playtests showed players lost. ['God of War Ragnarök': Building the UI for a AAA Sequel](https://www.youtube.com/watch?v=C5gfkeFXDq8)
