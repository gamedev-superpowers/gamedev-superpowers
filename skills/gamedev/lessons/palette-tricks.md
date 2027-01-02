# Indexed color and palette tricks

Also called: palette swap, palette cycling, color cycling, indexed palette, CLUT, recolor sprites, 256 colors, palette shader, per-tile palettes, NES palette, limited palette, sprite recolor shader.

Store which color, not what color: one table swaps, cycles or limits the whole picture. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/palette-tricks/

## Symptoms

- need enemy or team variants without drawing new sprites
- recoloring sprites duplicates the whole sprite sheet
- want animated water, sky or fire without frame animation
- want a limited-color retro look
- pixel art colors turn muddy after filtering or compression

## Use it when

Use it when many things share one drawing and differ only in color (enemy tiers, team colors, seasons), for animated water, sky or fire on a still background, or when you want a hard color limit for a retro look. Do NOT use it for photographic or PBR textures, for gradients that must stay smooth in 8 bits, or when a tint is enough: one multiply color or a hue shift in the shader does the same job with no lookup texture. Cycling also needs art drawn for it. Cycling the colors of an ordinary picture just makes it flicker, so draw each animated range as an ordered gradient.

## Not when

Do not build a palette pipeline for a game that only needs a tint or a few recolors: multiply by a color or rotate hue in the shader and keep ordinary full-color textures. Indexed art costs you filtering (you cannot mipmap, compress or smooth the index texture), pushes every color decision through the palette, and cycling needs art drawn for it. If the request is only 'make it look like an NES game', a post-process pass that quantizes to N colors gives the look without converting any asset.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- How colors are ordered: ramps by hue decide what an index shift does
- Which ranges are reserved for swapping, cycling and interface
- The lookup table for light, fog, damage and team colors
- Where the swap happens: hardware palette or a shader on indexed textures
- The art pipeline that keeps every asset on the palette
- Filtering: an index texture must be sampled without blending

## Shipping bar

What a shipped version does that a first working version leaves out: Diablo lights a 256-color screen through the palette. Half of it (128) is for backgrounds and half for everything else, arranged in runs of 16 from dark to light, one run per hue; each map square has a light level, and a lookup table turns a color and a light level into the darker or lighter index. Sprites rendered from 3D models were mapped into the right half of the palette by a conversion step in the art pipeline.

Signs of the first-try version, to look for in a render or a run:
- Darkening by multiplying RGB creates colors that are not in the palette, or turns hues muddy
- Art arrives with arbitrary colors and breaks when a palette is swapped
- One index is used by unrelated things, so changing it recolors both
- Every lit variant of a sprite is stored as a separate image

From ['Diablo': A Classic Game Postmortem](https://www.youtube.com/watch?v=VscdPA6sUkc).

## Targets and checks

Render one sprite with two palettes and assert the index image is byte-identical (hash it) while the outputs differ. For cycling, render frame 0 and frame N where N is one full cycle length and assert the two frames match exactly. Print the count of distinct palette entries used per frame and assert it stays under your limit (256, or for an NES-style scene 13 in the background and 25 with sprites). On the GPU path, dump the index texture to PNG and diff it with the source: any difference means filtering or compression touched it. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build an indexed-color renderer. Store the picture as a W x H array of byte indices and a palette of up to 256 RGB entries; output = palette[index]. Add three operations that only touch the palette: swap (render the same indices with palette B), cycle(first, last, speed) that rotates a range each frame with fractional steps blended between neighbours, and a color-limit check (max colors per 16x16 area). For the GPU version keep the index in a nearest-filtered R8 texture and the palette in a 256x1 RGBA texture, sampled at (index + 0.5) / 256. Add a debug view that shows the raw indices as grayscale and tints the ranges that are cycling.

- **Unity:** No built-in palette swap. In Shader Graph (URP or HDRP) sample the index texture with Filter Mode Point, Compression None and sRGB off, then use Sample Texture 2D on the palette at ((index * 255) + 0.5) / 256. Pass the palette row per sprite with SpriteRenderer.SetShaderUserValue (Unity 6.5 and later; MeshRenderer has it since 6.3) and read unity_RendererUserValue in the shader, or put it in the sprite's vertex color. Do not use a MaterialPropertyBlock: it takes the object out of the SRP Batcher. The URP Color Lookup volume override is a screen-wide palette snap, not per-sprite.
- **Unreal:** Build a Material with a Texture Sample for the index (Filter Nearest, Mip Gen Settings NoMipmaps, an uncompressed Compression Settings such as UserInterface2D, sRGB off) whose red channel feeds the UV of a second Texture Sample on the palette. Drive the palette row with a Scalar Parameter on a Material Instance Dynamic, or with Custom Primitive Data so instances stay batched.
- **Godot:** Write a canvas_item shader with `uniform sampler2D palette : filter_nearest;` and read the index from COLOR.r, then `texture(palette, vec2((idx * 255.0 + 0.5) / 256.0, row))`. Set the sprite texture filter to Nearest and import the index image without compression or mipmaps. Pack the palettes as rows of one texture, declare `instance uniform float row;` and set it per sprite with set_instance_shader_parameter("row", value), so all sprites share one ShaderMaterial.

## Traps

Filtering the index texture: linear filtering, mipmaps or texture compression blend index values, so a pixel between slot 3 and slot 9 picks the color of slot 6. Use point filtering, no mips, no compression and sRGB off for the index texture. Sampling the palette at index / 255 instead of (index + 0.5) / width, which lands between texels and picks a neighbor. Putting the animated colors in no particular order, so cycling looks like random flashing instead of flow. Reusing one slot for unrelated things, such as water and sky, so one cycle moves both. Coloring per pixel when imitating the NES, which colors per 16x16 area, then wondering why the real hardware grid breaks the art. Creating a new material for every palette, which can break batching; keep all palettes as rows of one texture and pass the row number per sprite.

## Variants

Palette tricks, oldest or cheapest first.

- **Palette swap** (1980s): Draw the same indices with a different palette to make a variant. Cost: One extra palette, a few bytes. Good: Many enemy and team variants for free. Watch out: Every variant shares the same shapes and shading.
- **Per-area palettes (NES)** (1983): Each 16x16 pixel block picks one of 4 background palettes of 4 colors. Cost: 2 bits per block. Good: Many colors on screen from a tiny attribute table. Watch out: Art must be drawn to the 16x16 grid or colors clash at the edges.
- **Palette cycling** (1980s-1990s): Rotate a range of palette entries each frame so painted gradients appear to move. Cost: A few bytes written per frame. Good: Water, fire and clouds with no frame animation. Watch out: Needs art planned for it; one palette for the whole picture.
- **Per-tile palettes (MMC5)** (1990): Every 8x8 tile carries its own palette choice in extra memory. Cost: 1 byte per tile of extra RAM. Good: Smooth shading and far fewer palette clashes. Watch out: Needs the mapper chip.
- **Palette lookup shader** (today): Index in a nearest-filtered texture, colors in a small palette texture. Cost: One extra texture read. Good: Runtime recolors, grading and color limits on any GPU. Watch out: No filtering, mips or compression on the index texture.

## In VR

A palette lookup costs almost nothing in a fragment shader, but a nearest-filtered index texture aliases in a headset where the image is always moving. Use it on flat panels or in deliberately stylized worlds, and keep cycling on large smooth ranges so it does not shimmer.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [8 Bit & '8 Bitish' Graphics-Outside the Box](https://www.youtube.com/watch?v=aMcJ1Jvtef0) (Mark Ferrari, 2016). The artist who made color cycling a craft shows how he drew waterfalls, rain and clouds as one still image with one palette, and how to plan the cycled ranges.
- [Old School Color Cycling with HTML5](https://www.effectgames.com/effect/article-Old_School_Color_Cycling_with_HTML5.html) (Joseph Huckaby, 2010). A full 8-bit cycling engine in a browser canvas, with Ferrari's scenes, and the BlendShift trick that fades colors between steps for smoother motion.
- [canvascycle](https://github.com/jhuckaby/canvascycle) (Joseph Huckaby, 2010). The source of the engine: shows how to keep the indexed image and re-render only the pixels that belong to a cycling range.
- [PPU palettes](https://www.nesdev.org/wiki/PPU_palettes) (NESdev Wiki contributors, Whole page). Palette RAM layout: 4 background and 4 sprite palettes of 4 colors each, one shared backdrop color, and how the 6-bit entries pick from 64 output colors.
- [PPU attribute tables](https://www.nesdev.org/wiki/PPU_attribute_tables) (NESdev Wiki contributors, Whole page). Why the NES colors the background in 16x16 pixel blocks: one 2-bit palette choice per quadrant, packed 4 to a byte for each 32x32 area.
- [MMC5](https://www.nesdev.org/wiki/MMC5) (NESdev Wiki contributors, Extended attribute mode (ExRAM mode 1)). The mapper BX3D relies on: in extended attribute mode every 8x8 background tile carries its own palette choice and its own 4 KB CHR bank number.
- [Palette Swapping With Shaders](https://pvigier.github.io/2019/10/06/palette-swapping-with-shaders.html) (Pierre Vigier, 2019). A working shader version: prepare a grayscale index image, store palettes as rows of a texture and swap them at runtime.
- [BX3D Engine for NES](https://www.bxfoundry.com/bx3d/) (Benj Edwards, 2026, How BX3D draws River Fork). A 3D island on an unmodified NES: 32 pre-rendered views, one shared library of dithered 8x8 tiles, MMC5 per-tile palettes, and a sprite stored in 16 sizes.
- ['Diablo': A Classic Game Postmortem](https://www.youtube.com/watch?v=VscdPA6sUkc) (David Brevik, 2016). A shipped game that lights its world with palette lookups: ramps by hue and a light level per tile.
- [Breaking the NES for Shovel Knight](https://www.gamedeveloper.com/design/breaking-the-nes-for-shovel-knight) (David D'Angelo (Yacht Club Games), 2014). How a modern game keeps sprites as numbers, and cycles their colors in a pixel shader when an enemy is hit.

Shipped games:

- **Diablo**: Render the models into sprite sheets and map them onto a fixed palette: 128 colors for backgrounds and 128 for everything else, arranged in 16-color ramps from dark to light. Lighting becomes a byte lookup, with up to 16 light levels and the upper half of a color's index giving its hue. ['Diablo': A Classic Game Postmortem](https://www.youtube.com/watch?v=VscdPA6sUkc)
- **Another World**: Draw with polygons, which cover much of the screen with little data, and treat the palette as design work: the first one took a full week, colors serve both scenery and characters (the hero's skin tone is also the sunset), and a special transparency color produces light effects. [Classic Game Postmortem - Another World](https://www.youtube.com/watch?v=JFaOYYSxSEA)
- **RollerCoaster Tycoon**: Draw what you can in advance, write the busy code tightly, and let a cheap guest behavior pass for a human flaw. [Interview with RollerCoaster Tycoon's Creator, Chris Sawyer](https://medium.com/atari-club/interview-with-rollercoaster-tycoons-creator-chris-sawyer-684a0efb0f13)
