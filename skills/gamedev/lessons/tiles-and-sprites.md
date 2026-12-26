# NES tiles and the missing ninth sprite

Also called: NES, PPU, tilemap, hardware sprites, sprite limit, background tiles, nametable, CHR ROM, sprite flicker, 8x8 tiles, Famicom, TileMapLayer.

An enemy can disappear even when most of the screen is empty. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/tiles-and-sprites/

## Symptoms

- Sprites flicker when many share a row
- Sprites vanish on crowded lines
- Make it flicker like an NES game
- Drawing the map tile by tile is slow

## Use it when

Reuse tile patterns for a repeating background. Check per-line occupancy when a target limits overlapping sprites.

## Not when

Don't use a tilemap for free-form, rotated or per-pixel destructible worlds; use sprites, meshes or a pixel simulation. Don't copy the 8-sprites-per-line limit or the flicker unless the person asks for retro authenticity, and then make it a toggle. If the engine has a tilemap component, use it instead of a hand-written array and draw loop.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Sprites per line: eight on the NES, staggering enemies avoids the loss
- Rotation of the order: shares the loss and never raises the limit
- Sorting: in a modern engine there is no limit per line. Two sprites that flicker there have the same sorting order or depth, so give each its own
- Tile drawing: one batched tilemap instead of one object per tile

## Targets and checks

Assert the map holds width x height indices, and that changing one index redraws only that cell. For the sprite limit, put 12 sprites on one scanline: no frame may show more than 8 of them, and over 60 frames with rotating priority every sprite must appear in about two thirds of the frames (8/12), none below half. Check draw calls for a 100 x 100 tile map in the frame debugger or stats overlay; with chunked rendering it should be a handful.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

In a normal project, use the engine's tilemap for the background and sprites for whatever moves. Store the map as tile numbers, keep each pattern once, and change one cell by changing one number. To imitate the NES, use 8 x 8 tiles, 32 x 30 cells and a list of 64 sprites. For each line of the picture, walk the list in order and take the first eight whose height covers that line, wherever they stand and even where their pixels are transparent. Draw only those. Rotate the order once per frame so that the loss moves around, and rotate among the sprites in use. Moving the start through all 64 slots does almost nothing: with twelve sprites on a line, the first eight showed in 94% of the frames and the other four in 12%. Put the limit behind a switch. Log how many sprites lose at least one line.

- **Unity:** Tilemap with a Tile Palette; TilemapRenderer in Chunk mode batches tiles.
- **Unreal:** Paper 2D Tile Set and Tile Map assets.
- **Godot:** TileMapLayer with a TileSet (Godot 4.3+).

## In VR

Flat tilemaps can be used as floors or wall panels in VR; there is no sprite limit to emulate.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [NES Graphics Explained](https://www.youtube.com/watch?v=7Co_8dC2zb8) (NesHacker, 2021). Tiles, palettes, the nametable and the sprite list in one go, put together at the end in a frame of Mega Man.
- [NesPpu.cpp](https://raw.githubusercontent.com/SourMesen/Mesen2/master/Core/NES/NesPpu.cpp) (Mesen 2 contributors, ProcessSpriteEvaluation). Trace the vertical range test and the 32-byte secondary buffer that holds eight four-byte sprite records.
- [NES / Famicom Architecture](https://www.copetti.org/writings/consoles/nes/) (Rodrigo Copetti, Model, memory and graphics). Covers the Famicom launch, work RAM, background tiles and limits on sprites.
- [Nintendo Entertainment System Documentation](https://raw.githubusercontent.com/camsaul/nesasm/master/nes_technical_documentation.txt) (NES documentation contributors, PPU, Name Tables and Attribute Tables). Check the background layout against the sprite storage.
- [NES Sprites, OAM, and the Battle for Priority - Behind the Code](https://www.youtube.com/watch?v=8M2V5Pv6_1A) (Displaced Gamers, 2023). How the chip picks its eight sprites for a line, and where the flicker comes from.

Shipped games:

- **Micro Mages**: Small player sprites stay under the line limit and leave tile space. A boss is split into parts that reuse and flip tiles, taking its top from 16 tiles to 4. Levels are tiles built of smaller tiles, 60 bytes a screen instead of 960, and mirroring halves that to 30. [How we fit an NES game into 40 Kilobytes](https://www.youtube.com/watch?v=ZWQ0591PAxM)
- **Super Mario Bros.**: Arrange the space so that a player who panics still gets the good thing and learns from the result. [Iwata Asks: Letting Everyone Know It Was A Good Mushroom](https://iwataasks.nintendo.com/interviews/wii/nsmb/0/3)
- **Ms. Pac-Man**: Small random changes to where the monsters head broke memorized routes without a rewrite of the AI; new mazes and a moving fruit went into the same patched board. [Classic Game Postmortem: Ms. Pac-Man](https://www.youtube.com/watch?v=rhM8NAMW_VQ)
