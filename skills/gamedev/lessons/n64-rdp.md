# Nintendo 64 and its 4 KB of texture memory

Also called: Nintendo 64, RDP, RCP, TMEM, three-point filtering, texture cache, color-indexed texture, perspective correction.

Smooth, correct textures, as long as every one of them fits through a 4 KB window. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/n64-rdp/

## Symptoms

- Make my game look like a Nintendo 64 game
- Retro 3D textures look too sharp or too modern
- N64 homebrew texture does not fit or draws wrong
- Three-point filtering shader

## Use it when

Use these limits when you want the console's look or are writing for it. In a modern game the lesson to take is the habit: know the size of your fastest memory and arrange draws so that data is loaded once and used many times.

## Not when

Do not apply the 4 KB budget to a modern game as a performance rule. Do not reproduce the video output's blur over the interface, where text must stay readable.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Texel format: bits per texel decide how large an image fits
- Palette textures: more texels, fewer colors, half the memory taken
- Mipmaps: less aliasing at the cost of the largest size
- Vertex colors: smooth variation with no texture at all
- Draw order: each texture change is a new load from main memory
- Filter: three texels, four or one change the look and the pattern

## Targets and checks

Magnify a 2 x 2 texture and compare with bilinear: three-point blending shows a diagonal crease. Check that a list of the game's textures against the budget matches a hand calculation for one of them. Compare load counts before and after sorting by texture.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Imitate the look with a switchable material and a budget tool. Sampling: point-sample the four texels around the coordinate, then blend only three, the two on the diagonal plus the one on the same side of it as the sample: with f = fract(uv * size - 0.5), if f.x + f.y < 1 use t00 + f.x * (t10 - t00) + f.y * (t01 - t00), else t11 + (1 - f.x) * (t01 - t11) + (1 - f.y) * (t10 - t11). Offer bilinear beside it. Budget: for each texture compute width * height * bits / 8, allow 4096 bytes, or 2048 for palette textures, add the mip chain when mipmaps are on, and list what does not fit. Count texture loads per frame as material changes in draw order, then sort draws by texture and count again. Render at 320 x 240 with perspective-correct coordinates and a depth buffer.

- **Unity:** Import the texture with FilterMode.Point and do the three-texel blend in a custom shader.
- **Unreal:** Set the texture's Filter to Nearest and build the three samples in a Custom node.
- **Godot:** Declare the sampler with filter_nearest in a spatial shader and do the three-texel blend in fragment().

## In VR

Use it on world materials only, and check for shimmer in the headset: small textures without mipmaps crawl more when the head never stops.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Nintendo 64 Architecture | A Practical Analysis](https://www.copetti.org/writings/consoles/nintendo-64/) (Rodrigo Copetti, Graphics and Texture memory). The chips, the three-point filter and what 4 KB did to the games.
- [N64 Programming Manual, 13.8 Texture Memory](https://ultra64.ca/files/documentation/online-manuals/man/pro-man/pro13/13-08.html) (Nintendo, 1999, Memory organization and maximum tile sizes). Nintendo's advice to treat the memory as a cache, with the size limit for every texel format.
- [N64 Programming Manual, 13.1 Texture Mapping](https://ultra64.ca/files/documentation/online-manuals/man/pro-man/pro13/13-01.html) (Nintendo, 1999, Overview). The eight tiles, the split of large images and perspective correction.
- [N64 Programming Manual, 12.4 Texture Engine](https://ultra64.ca/files/documentation/online-manuals/man/pro-man/pro12/12-04.html) (Nintendo, 1999, Texture tiles and color-indexed textures). Why palettes must sit in the upper half of the texture memory.
- [Colour and image format types for the N64](https://n64squid.com/homebrew/n64-sdk/textures/image-formats/) (N64 Squid, Reference table). A homebrew table of the largest sizes that fit for each format.

Shipped games:

- **GoldenEye 007**: Rare's team spent about a year adding small movements, sounds and reactions, one layer on another, until the game seemed to listen to the player. [Classic Postmortem: GoldenEye 007](https://www.youtube.com/watch?v=Z1Fx18cppZk)
