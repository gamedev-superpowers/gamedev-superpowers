# Autotiling

Also called: autotile, auto tiling, bitmask tiling, blob tileset, 47 tile, marching squares, dual grid, rule tile, terrain tiles, Wang tiles, tile variants.

Each cell reads its neighbors and picks its own art. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/autotiling/

## Symptoms

- the wrong tile shows at inside corners
- there are holes when terrain touches only diagonally
- after digging one block the blocks around it keep their old edges
- a coastline is drawn all around the edge of the map
- the grass looks like a repeating grid
- tile decorations change every time the chunk reloads
- the artist cannot draw 47 tiles for every pair of terrains
- three terrains meeting in one spot look broken
- the player walks on water at the shore

## Use it when

Terrain, walls, paths, water, roofs and fences on a grid, above all on maps that change while the game runs through digging, building or generation. Use 16 corner tiles on a half-offset grid for soft natural ground, or the 47 blob set when art and data should share one grid. A handful of rooms that never change can be placed by hand. Curves that ignore the grid want splines or meshes.

## Not when

Do not autotile a few fixed screens that an artist can place once. Do not force free-angle walls or long smooth curves through a square mask: use splines or meshes. Do not write a custom rule system when the engine's terrain tool already covers one or two terrains. Do not promise transitions between every pair of many terrains before counting the art.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- neighbors read (4 sides, 4 corners or 8): how many tiles exist and which corners can be drawn
- which grid draws: borders fall on tile edges or through tile middles
- whole tiles or quarter tiles: how much art is needed and how large a curve can be
- terrain layering: whether each pair of terrains needs its own transitions
- variant weights: whether a field looks like wallpaper or like static
- larger 2x2 and 4x4 pieces: hides the period of the small tile
- contrast inside a tile: a loud detail repeats visibly whatever the rules do
- map edge rule: whether the border grows a shoreline
- update area after an edit: correctness against cost when terrain changes fast
- atlas padding and filtering: seams that look like a rule bug and are not one

## Shipping bar

What a shipped version does that a first working version leaves out: Hides the square repeat on large surfaces with pieces of several sizes or a large material under small detail tiles, and shares transition masks between terrains instead of drawing each pair.

Signs of the first-try version, to look for in a render or a run:
- A visible grid across a large paved or grassy area
- A hard, artificial line where two materials meet

From [Friday Facts #214 - Concrete rendering](https://factorio.com/blog/post/fff-214).

## Targets and checks

Paint a test map holding every case (all 256 neighborhoods for a blob set, all 16 for a corner set) and assert that no lookup misses. Make many random paint and erase edits, then compare the result with a full rebuild: they must match. Reload a chunk and assert identical variants. Zoom out and look for stripes, seams and repeated landmarks. Walk the shoreline with collision shapes drawn. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Keep terrain as data, one value per cell, and derive the art from it; never treat the chosen tiles as the truth. Pick the scheme first: 16 tiles (4 sides, or 4 corners on a display grid offset by half a cell) or 47 blob tiles (8 neighbors, clearing each diagonal bit unless both adjacent sides match). Build the mask with N=1, NE=2, E=4, SE=8, S=16, SW=32, W=64, NW=128 and a lookup table. On every edit, retile the changed cell and its 8 neighbors (or the 4 display tiles around it), once per frame for batched edits. Treat cells beyond the map edge as equal to the border cell. Choose variants by a hash of (x, y, seed), starting with the plain tile at 90%. Add a debug map that shows every neighborhood.

- **Unity:** Tilemap with the 2D Tilemap Extras package: AutoTile takes a 2x2 mask (16 sprites) or a 3x3 mask (47 sprites), and Rule Tile has rules per neighbor and a Random output that picks by Perlin noise. For a half-offset grid, keep the data in code and write to a second Tilemap shifted by half a cell.
- **Unreal:** Paper2D Tile Sets and Tile Maps are painted by hand, and the manual describes no neighbor rules: keep your own terrain array, compute the mask, and call Set Tile on a PaperTileMapComponent that owns its tile map, then RebuildCollision once after the edits of a frame.
- **Godot:** TileSet terrain sets in Match Corners and Sides, Match Corners or Match Sides mode; TileMapLayer.set_cells_terrain_connect repaints cells and their transitions, and needs tiles for every required combination. TileData.probability weights random tiles; when a variant must be the same after every reload, choose it from your own hash and place it with set_cell.

## Traps

Counting a diagonal whose two sides are empty, so the lookup finds no tile. Retiling only the cell that changed and leaving its neighbors stale. Treating everything outside the map as empty, which draws a shore around the border. Rolling a new random variant every time a chunk redraws. Giving the loud variant the same odds as plain ground. Painting all the art before the rules have been tested with flat colored placeholders. Letting the drawn edge and the collision edge disagree.

## In VR

Pad the atlas and use mipmaps with anisotropic filtering, because a floor is mostly seen at a shallow angle, and check for seams in the headset. Walls within arm's reach want real geometry chosen by the same masks, not a flat picture.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quarter-Tile Autotiling](https://www.boristhebrave.com/2023/05/31/quarter-tile-autotiling/) (Boris the Brave, 2023). Compares half-offset 16 tile sets with quarter tiles, with rules, tile counts and what each one cannot draw.
- [Blob Tileset](https://www.boristhebrave.com/permanent/24/06/cr31/stagecast/wang/blob.html) (cr31). The 47 tiles laid out with their bit weights and two ways to reduce 256 cases to them.
- [SGC21 - Oskar Stålberg - Beyond Townscapers](https://www.youtube.com/watch?v=Uxeo9c-PX-w) (Oskar Stålberg, 2021, Minutes 5 to 9). The maker of Townscaper draws where to cut terrain into tiles, and why half a cell of offset gives transitions more room.
- [Classic Tutorial: How Autotiles Work](https://rpgmakerweb.com/blog/classic-tutorial-how-autotiles-work) (Touchfuzzy, 2020). Takes one RPG Maker autotile apart into its quarter pieces and shows which may meet which.
- [Friday Facts #199 - The story of tile transitions](https://factorio.com/blog/post/fff-199) (Wube Software, 2017, Water - land transition study). A shipped game finds shapes its shoreline art cannot draw and weighs three ways out.
- [Friday Facts #214 - Concrete rendering](https://factorio.com/blog/post/fff-214) (Wube Software, 2017). How Factorio hides the tile grid on huge paved areas with a material layer, detail tiles and shared masks.
- [Pixelblog - 20 - Top Down Tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles) (Raymond Schlitter, 2019, Grass Tiles). A pixel artist's way to make a field of one small tile size stop looking repeated.
- [Using TileSets](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html) (Godot, 2026, Creating terrain sets). The built-in version: terrain sets, their three matching modes and the bits painted on each tile.
- [AutoTile](https://docs.unity3d.com/Packages/com.unity.2d.tilemap.extras@4.3/manual/AutoTile.html) (Unity, 2026). The 16 and 47 sprite masks as an engine tool, including what a corner requires.

Shipped games:

- **Townscaper**: Let the player build on an irregular grid whose dual is made only of four-sided cells, fill those with skewed corner pieces, and let a constraint solver pick pieces that fit together. Give rare pieces a high priority and strict edges. [How Townscaper Works: A Story Four Games in the Making](https://www.gamedeveloper.com/game-platforms/how-townscaper-works-a-story-four-games-in-the-making)
