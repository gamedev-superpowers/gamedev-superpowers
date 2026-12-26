# Capstone: 3D where it shouldn't run

**Contents:** 1. Write the budget before the code · 2. Render N views offline with Three.js · 3. Quantize to a legal palette · 4. Dither with an ordered pattern · 5. Cut into tiles and deduplicate within the budget · 6. Write the web canvas runtime · 7. Add a scaled sprite with occlusion · 8. Optional: run it as a ROM · Go further

*render a scene offline, squeeze it into a tile budget and play it back on tiny hardware* · advanced · a month

BX3D shows that a hard limit can become a design tool: pre-render the views, share one small library of tiles between them and let a tiny runtime pick tiles by camera angle. Building a copy of the pipeline ties together palettes, dithering, tile reuse, rendering and a budget, and shows that 3D is a set of tricks that you choose, not one technique.

**You end up with:** A pipeline that renders N views of a 3D scene with Three.js, quantizes and dithers them to a small palette, cuts them into 8x8 tiles and deduplicates them into a fixed tile budget. A web canvas runtime then picks tiles by camera angle and composites a scaled sprite with occlusion, and optionally the same data runs as a ROM on an emulated NES.

**Build first:** [software-rasterizer](software-rasterizer.md), [wolfenstein-raycaster](wolfenstein-raycaster.md)

## 1. Write the budget before the code

Read the BX3D page and the NES memory pages and write a script or sheet that prints your budget: screen size in tiles, bytes per tile, tiles in the library, views, palette limits and sprite limits. Pick your own numbers for views and library size.

**Check:** Your script prints the checkable facts from the sources: 32 x 30 = 960 background tiles on screen, 16 bytes per tile, 4 background palettes with 3 colors each plus one shared backdrop color, 8 sprites per scanline. A 1,024-tile library is 16,384 bytes and 32 uncompressed 960-entry tile maps are 30,720 bytes. Decide N views and a library size and write them down.

**Lessons:** [NES tiles and the missing ninth sprite](../lessons/tiles-and-sprites.md), [What fits in a console?](../lessons/hardware-generations.md), [Creative constraints](../lessons/creative-constraints.md)

- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026). The target to copy: 32 views, one shared tile library, per-tile palettes on the MMC5 mapper and a sprite in 16 sizes.
- [PPU pattern tables](https://www.nesdev.org/wiki/PPU_pattern_tables) (NESdev Wiki). Tile format: 16 bytes per tile in two bit planes, and the two 256-tile pattern tables.
- [PPU palettes](https://www.nesdev.org/wiki/PPU_palettes) (NESdev Wiki). Palette layout: four background and four sprite palettes, 64 system colors.
- [PPU attribute tables](https://www.nesdev.org/wiki/PPU_attribute_tables) (NESdev Wiki). How a plain NES assigns palettes by 16x16 pixel areas and how the MMC5 can go finer.
- [CHR ROM vs. CHR RAM](https://www.nesdev.org/wiki/CHR_ROM_vs._CHR_RAM) (NESdev Wiki). CHR ROM against CHR RAM and the 8 KiB visible at once.
- [MMC5](https://www.nesdev.org/wiki/MMC5) (NESdev Wiki). The extended attribute mode that gives each tile its own palette and bank.

## 2. Render N views offline with Three.js

Build a small scene (an island, a room or a character on a hill). Put a camera on a circle around a target at N equal angles with fixed lighting and render each view to a 256x240 PNG from a browser page. Keep a depth image of each view for later.

**Check:** You have exactly N PNGs of 256x240. View 0 and a render at 360 degrees are identical (difference 0). The difference between neighboring views is smaller than between opposite views.

**Lessons:** [Pre-rendered views and impostors](../lessons/prerendered-views.md), [Asset pipelines and baking](../lessons/asset-pipeline.md), [Normals](../lessons/normals.md)

- [three.js documentation](https://threejs.org/docs/) (three.js authors). The renderer, camera and render target classes you need to produce the frames and the depth.
- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026). Shows the target look: shaded hills seen from a fixed set of angles.
- [Breathing Earth: an action RPG prototype for the NES](https://www.bxfoundry.com/breathing-earth-nes/) (Benj Edwards (BX Foundry), 2026). An earlier project of the same author that uses the same pre-rendered tile idea.
- [Light Field Rendering](https://graphics.stanford.edu/papers/light/) (Marc Levoy and Pat Hanrahan, 1996). The research idea that a scene can be stored as a set of pre-rendered views and looked up at run time.

## 3. Quantize to a legal palette

Choose a small set of NES-style palettes with a clustering method such as median cut or k-means. Assign each 8x8 tile one palette of 3 colors plus the backdrop and map every pixel to the nearest allowed color.

**Check:** A validator reports 0 violations: every 8x8 tile has at most 4 colors, all from one of your 4 palettes, and every color is on the system color list. Print the mean color error before and after.

**Lessons:** [Indexed color and palette tricks](../lessons/palette-tricks.md), [Gamma and linear color](../lessons/gamma-linear.md)

- [Color quantization](https://en.wikipedia.org/wiki/Color_quantization) (Wikipedia contributors). Describes median cut, octrees and k-means and why quantization is paired with dithering.
- [PPU palettes](https://www.nesdev.org/wiki/PPU_palettes) (NESdev Wiki). The palette structure to respect and the system colors to choose from.
- [PPU attribute tables](https://www.nesdev.org/wiki/PPU_attribute_tables) (NESdev Wiki). Why plain hardware shares a palette over 16x16 pixels, which matters if you do not use the MMC5.

## 4. Dither with an ordered pattern

Add a Bayer threshold matrix to each pixel before choosing the nearest palette color. Anchor the pattern to screen position so it does not move between views.

**Check:** A horizontal gray ramp shows at least 8 distinct apparent levels between two palette colors with a 4x4 matrix. In regions where two neighboring views have the same source pixels, the dithered output is identical (0 differing pixels).

**Lessons:** [Dithering: ordered, error diffusion and blue noise](../lessons/ordered-dithering.md), [Indexed color and palette tricks](../lessons/palette-tricks.md)

- [Ditherpunk: the article I wish I had about monochrome image dithering](https://surma.dev/things/ditherpunk/) (Surma, 2021). Walks through threshold and Bayer dithering with working code and pictures.
- [Ordered dithering](https://en.wikipedia.org/wiki/Ordered_dithering) (Wikipedia contributors). States the matrix construction and why ordered dithering is stable across frames.

## 5. Cut into tiles and deduplicate within the budget

Cut every view into 8x8 tiles, merge identical ones and then merge similar ones with the smallest error first until the shared library fits your budget. Store each view as a map of tile indices. Do not count flipped matches as reuse, because background tiles on a standard NES cannot be flipped.

**Check:** Make a table of library size (256, 512, 1,024 tiles) against mean pixel error and the total bytes of library plus maps. Pick the budget at the knee of the curve. Rebuild every view from library and maps alone: no missing tile index and the error equals your table.

**Lessons:** [Tiles, deduplication and tile budgets](../lessons/tile-reuse.md), [Texture atlas](../lessons/texture-atlas.md)

- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026). All views share one library of 8x8 tiles, and light and dark pixel patterns give the gradients.
- [nes3d: displays 3D shapes on the NES](https://github.com/vidstige/nes3d) (Samuel Carlsson (vidstige), 2018). An earlier project that merges similar tiles and reduces colors to code 3D shapes on the NES.
- [CHR ROM vs. CHR RAM](https://www.nesdev.org/wiki/CHR_ROM_vs._CHR_RAM) (NESdev Wiki). What the CHR memory limits mean for the library you can show at once.
- [MMC5](https://www.nesdev.org/wiki/MMC5) (NESdev Wiki). How bank selection per tile lets a mapper show more than 256 distinct tiles on screen.

## 6. Write the web canvas runtime

Load only the library and the maps, not the PNGs. Turn the camera angle into a view index, turn the player position into a window in that view's map and draw the tiles to a small canvas scaled up by an integer factor.

**Check:** The runtime output is pixel-identical (difference 0) to your offline rebuild for all N views. Turning the camera through 360 degrees visits every view with no gap. It runs at 60 fps and prints the payload size in bytes.

**Lessons:** [Fixed timestep](../lessons/fixed-timestep.md), [Tiles, deduplication and tile budgets](../lessons/tile-reuse.md), [Integer pixel scaling](../lessons/pixel-scaling.md), [Chunk streaming](../lessons/chunk-streaming.md)

- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026). Explains what the console tracks per frame: position, ground height and camera direction, and how they select tiles.
- [nes3d: displays 3D shapes on the NES](https://github.com/vidstige/nes3d) (Samuel Carlsson (vidstige), 2018). A working reference for decoding tile data into a displayed 3D shape.

## 7. Add a scaled sprite with occlusion

Pre-render a character in 16 sizes. Pick the size from the distance to the camera. Use the depth image you saved to hide the parts of the sprite that sit behind the scenery.

**Check:** At three positions in each of 8 views, the hidden part of the sprite matches a per-pixel depth test against the original render: fewer than 1% of the sprite's pixels differ. Walking behind a hill hides the sprite gradually from the bottom up.

**Lessons:** [Billboarding](../lessons/billboarding.md), [NES tiles and the missing ninth sprite](../lessons/tiles-and-sprites.md), [Debug drawing and in-game tools](../lessons/debug-visualization.md)

- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026). The character is a sprite in 16 sizes and the part behind a hill is hidden.
- [PPU OAM](https://www.nesdev.org/wiki/PPU_OAM) (NESdev Wiki). The sprite limits (64 sprites, 8x8 or 8x16, 8 per scanline) your compositing has to live within.

## 8. Optional: run it as a ROM

Write the runtime in C with the cc65 tools. Start with one view and a fixed palette in an emulator, then switch views by the controller and add the camera angle. Use a mapper with per-tile palettes only after the plain version runs.

**Check:** The ROM boots in Mesen and shows view 0 matching your web screenshot (pixel difference limited to the palette mapping). Over 600 frames in the emulator the frame counter increments exactly once per frame while cycling through all N views.

**Lessons:** [Racing the Atari 2600 beam](../lessons/racing-the-beam.md), [NES tiles and the missing ninth sprite](../lessons/tiles-and-sprites.md), [Fixed-point math](../lessons/fixed-point-math.md)

- [Programming guide](https://www.nesdev.org/wiki/Programming_guide) (NESdev Wiki). The index to the pages for setup, the PPU, scrolling, mappers and tools.
- [How to Program an NES game in C](https://nesdoug.com/) (Doug Fraker). A step-by-step course for writing NES games in C with the cc65 tools.
- [cc65 documentation](https://cc65.github.io/doc/) (cc65 contributors). How the compiler, assembler and linker work and which memory configurations exist.
- [NMI](https://www.nesdev.org/wiki/NMI) (NESdev Wiki). What the vertical blank interrupt does and the time budget inside it.
- [Mesen documentation](https://www.mesen.ca/docs/) (Sour (Mesen)). Documentation of the emulator and its debugging tools.

## Go further

- Add vertical camera angles so the scene can be viewed from above and from below.
- Build a shared gradient library that can render any object, as the BX3D page describes for its later demos.
- Add animated water or clouds by swapping a few tile indices per frame.
- Compare your tile count and error with the approach in the nes3d project on the same scene.
- Make the pipeline an agent skill that takes any Three.js scene and outputs a ROM.

Background for people: https://gamedevsuperpowers.com/build/3d-where-it-shouldnt-run/
