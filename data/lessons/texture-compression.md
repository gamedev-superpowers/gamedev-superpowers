## When one extra column costs a whole block

A picture of 64 × 64 texels uses 16,384 bytes at four bytes each. The demo packs it into 2,048 bytes. Move the star by a single texel and ==the error changes while the size stays fixed==. To see why, look at one block of sixteen texels.

## Rebuild an eight-byte block

Opaque ==BC1== stores two colors, called the ==endpoints==, and a two-bit number for each of the sixteen texels, called its selector. An endpoint takes 16 bits: five for red, six for green and five for blue. The decoder mixes two more colors, one third and two thirds of the way between the endpoints. The selector says which of the four colors a texel gets.

Imagine red and blue endpoints. The other choices are reddish purple and bluish purple. ==There is no green anywhere on that line==. One bright green texel in the block must change color, or the encoder has to choose different endpoints and make the red and blue worse. The demo picks the most distant pair as a starting point. A slower encoder can search for a line that fits more of the texels.

This Python 3 program decodes a block you can inspect by hand. The four selectors repeat in every row. Change one selector bit and check which texel changes. The same program counts the memory of the texture with all its mip levels.

```python
from struct import pack, unpack

def rgb565(word):
    r, g, b = word >> 11, (word >> 5) & 63, word & 31
    return ((r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2))

def opaque_block(data):
    a, b, bits = unpack("<HHI", data)
    if a <= b:
        raise ValueError("This example needs BC1 four-color mode")
    first, last = rgb565(a), rgb565(b)
    palette = [first, last]
    for t in (1, 2):
        palette.append(tuple(((3-t)*x + t*y + 1) // 3
                             for x, y in zip(first, last)))
    return [palette[(bits >> (2*i)) & 3] for i in range(16)]

def levels(w, h, side, size):
    while True:
        columns = (w + side - 1) // side
        rows = (h + side - 1) // side
        yield columns * rows * size
        if w == h == 1:
            return
        w, h = max(1, w // 2), max(1, h // 2)

block = pack("<HHI", 0xf800, 0x001f, 0xe4e4e4e4)
pixels = opaque_block(block)
print(pixels[:4])
assert pixels[:4] == [(255, 0, 0), (0, 0, 255), (170, 0, 85), (85, 0, 170)]
for width in (64, 65):
    for name, side, size in [("BC1", 4, 8), ("ASTC 6x6", 6, 16)]:
        chain = list(levels(width, 64, side, size))
        print(width, name, chain, sum(chain))
```
```plain
Unpacks 16 pixels from 8 bytes, as a graphics card does.

1. The first 4 bytes hold two colors. Two more are mixed from them, a third and two thirds of the way. This gives a palette of four.
2. The other 4 bytes hold two bits for each of the 16 pixels. They say which of the four colors it gets.
3. The rest counts the memory of a texture with all its smaller copies, in two formats. In BC1, a picture that is 65 pixels wide needs a whole extra column of blocks compared with one of 64.
```

## Where the money goes

With all its mip levels, the texture 64 texels wide takes **2,744 bytes** in BC1. Its last three levels, 4 × 4, 2 × 2 and 1 × 1, each take eight bytes, because ==even one texel needs a whole block==. At width 65, each of the sixteen block rows needs one more block. That adds 128 bytes, all at the top level. The next width rounds down to 32 in both cases.

In ==ASTC== with blocks of 6 × 6, the picture already needs eleven columns for 64 texels. The eleventh column has room for texels 60 through 65, so width 65 costs nothing extra. The 64 × 64 top level takes 11 × 11 × 16 = 1,936 bytes. That is more than the usual figure of 128 / 36 bits per texel suggests, because the last column and the last row of blocks are partly empty.

These totals count only the packed blocks. A graphics card also rounds sizes up and adds data of its own, so a memory profiler can show a larger number.

## Find the source of a bad edge

1. Compare the same mip at the same zoom in raw and compressed form. If the raw mip already has a halo, look at the filtering or the padding of the atlas.
2. Shift the source by one texel, encode again and undo the shift when comparing. If ==the bad patch moves with the block boundary==, look at the four colors of that block.
3. Test the format that the game really uses on the target device. If the device does not support it, the texture may be unpacked to plain pixels, and the saving is gone.
4. For normal maps, rebuild the direction, bring it back to length 1 and measure the error as an angle. A small error in the colors can still move a reflection on a glossy surface.

The [Direct3D block compression guide](https://learn.microsoft.com/en-us/windows/win32/direct3d10/d3d10-graphics-programming-guide-resources-block-compression) explains how the order of the two endpoints switches BC1 to another mode with three colors. Arm's [ASTC format overview](https://github.com/ARM-software/astc-encoder/blob/main/Docs/FormatOverview.md) explains how ASTC divides the 128 bits of a block.
