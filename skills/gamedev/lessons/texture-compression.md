# Texture block compression

Also called: BC1, BC5, BC7, DXT1, ASTC, block compression.

Pack a picture into small blocks the graphics card can read. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/texture-compression/

## Symptoms

- four by four color blocks in gradients
- normal map looks worse after compression
- interface icons have dirty edges
- textures use too much memory
- build is too large

## Use it when

For almost every texture in a 3D game. Pick the format by content: BC7 or ASTC for color, BC5 for normal maps, BC4 for a single gray channel, BC1 where memory counts more than clean edges. Leave pixel art, small interface icons and lookup tables uncompressed, because a changed pixel shows or breaks the data.

## Not when

Keep pixel art, small lookup tables and signed distance fields uncompressed: a small color error there breaks an edge or a value. Do not use BC1 for normal maps. Do not count on JPEG or PNG size: it affects the download, not the memory on the GPU.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Format: how many bits each texel gets and how channels share them.
- Texture size: half the width and height saves four times the memory with less visible damage than a bad format.
- Encoder quality: slow settings pick better endpoints at the same size.
- Channel layout: unrelated data in red, green and blue fights for one line.
- Color flag: a wrong one looks like bad compression.
- Mip level: a blurry texture may be a coarse level and not a bad encode.
- Fallback: an unsupported format is stored uncompressed on the device.
- Block alignment: art padded to multiples of the block keeps edges in separate blocks.

## Targets and checks

Count ceil(width/blockWidth) × ceil(height/blockHeight) blocks per level and inspect worst-error crops. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Choose a format per texture and platform. Desktop and consoles: BC7 for color, BC1 for opaque color where memory is tight, BC5 for normal maps, BC4 for one channel, BC6H for HDR. Mobile: ASTC 4x4 for normal maps and small text, 6x6 for most color, 8x8 for soft or distant textures, with ETC2 as the fallback for old devices. Leave pixel art and data tables uncompressed. Compare each important texture with its source at the same mip, and log the bytes of every level.

- **Unity:** Texture Import Settings, one override per platform: DXT1 for opaque color, BC7 for color with alpha, ASTC on mobile. The Normal map type picks its own format. Check the format of the built texture in the Memory Profiler.
- **Unreal:** Compression Settings: Default for color, BC7 for clean gradients or alpha, Normalmap for normals, Masks for packed data, UserInterface2D for icons. Check the cooked format and resident size on the target device.
- **Godot:** Import as VRAM Compressed, which becomes S3TC, BPTC or ETC2 by platform; turn on High Quality for BPTC or ASTC. Turn on Import ETC2 ASTC in the project settings before a mobile export. Use Lossless for pixel art.
- **Web:** A PNG or JPG is small to download and full size in graphics memory. Ship KTX2 files with Basis Universal: KTX2Loader in Three.js turns them into a format that the device supports. Call setTranscoderPath and detectSupport(renderer) before you load. In plain WebGL, ask for each WEBGL_compressed_texture extension, since desktop and phone support different ones. Docs: [KTX2Loader](https://threejs.org/docs/#examples/en/loaders/KTX2Loader), [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).

## In VR

Check high-contrast icons and normal highlights in both eyes at headset resolution.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Block Compression](https://learn.microsoft.com/en-us/windows/win32/direct3d10/d3d10-graphics-programming-guide-resources-block-compression) (Microsoft). Choose a block layout for color, alpha or two independent signals.
- [ASTC Format Overview](https://github.com/ARM-software/astc-encoder/blob/main/Docs/FormatOverview.md) (Arm). Compare footprints, weights and partitions in one 128-bit block.
- [Block compression](https://learn.microsoft.com/en-us/windows/win32/direct2d/block-compression) (Microsoft). Work through endpoints and selectors in a BC1 block.
- [Adaptive Scalable Texture Compression](https://diglib.eg.org/handle/10.2312/EGGH.HPG12.105-114) (Jørn Nystad, Anders Lassen, Andy Pomianowski, Sean Ellis, Tom Olson, 2012). The paper behind ASTC: how sparse weights and a procedural partition function let one format step from 8 bits per pixel to under 1.
- [id Tech 5 Challenges: From Texture Virtualization to Massive Parallelization](https://notkyon.moe/vt/05-JP_id_Tech_5_Challenges.pdf) (J.M.P. van Waveren). Slide 20: Rage unpacks a smaller format and packs it again as DXT blocks while the game runs.
