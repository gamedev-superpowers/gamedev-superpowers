## When one extra column costs a whole block

A 64 × 64 inventory icon uses 16,384 bytes as RGBA8. The demo encodes it in 2,048 bytes. Move the star by a single texel and the error changes even though the byte count stays fixed. The reason is easier to see in one square of sixteen texels.

## Rebuild an eight-byte block

Opaque ==BC1== stores two 16-bit colors and sixteen two-bit selectors. Each endpoint uses five bits for red, six for green and five for blue. The decoder expands the endpoints and fills in two more colors one third and two thirds of the way between them.

Imagine red and blue endpoints. The other choices are reddish purple and bluish purple. There is no green anywhere on that line. One bright green texel in the block must change color, or the encoder has to choose different endpoints and make the red and blue worse. The demo picks the most distant pair as a starting point. A slower encoder can search for a line that fits more of the texels.

This Python 3 program decodes a block you can inspect by hand. The four selectors repeat in every row. Change one selector bit and check which texel changes. The same program counts storage across the mip chain.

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

The 64-wide BC1 chain is **2,744 bytes**. Its last three levels, 4 × 4, 2 × 2 and 1 × 1, each take eight bytes. At width 65, each of the sixteen block rows needs one more block. That adds 128 bytes, all at the top level. The next width rounds down to 32 in both cases.

A 6 × 6 ==ASTC== footprint already needs eleven columns for 64 texels. The eleventh column has room for texels 60 through 65, so width 65 costs nothing extra. The 64 × 64 top level takes 11 × 11 × 16 = 1,936 bytes. The nominal rate of 128 / 36 bits per texel understates the storage for this particular image.

These totals count encoded payload. Upload row alignment, allocation granularity, metadata and platform-specific mip layouts can all change the memory figure in a capture.

## Find the source of a bad edge

1. Compare the same mip at the same zoom in raw and compressed form. A halo already present in the raw mip suggests filtering or atlas padding.
2. Shift the source by one texel, encode again and undo the shift when comparing. If the bad patch moves with the block boundary, inspect that block's palette.
3. Test the target device's cooked format. A fallback to uncompressed pixels can erase a budget saving. For tangent normals, measure angular error after reconstructing and normalizing the vector. A small RGB error can still move a glossy reflection.

The [Direct3D block compression guide](https://learn.microsoft.com/en-us/windows/win32/direct3d10/d3d10-graphics-programming-guide-resources-block-compression) covers BC1 endpoint ordering and the alternative three-color mode. Arm's [ASTC format overview](https://github.com/ARM-software/astc-encoder/blob/main/Docs/FormatOverview.md) explains how partitions and interpolation weights spend a fixed block budget.
