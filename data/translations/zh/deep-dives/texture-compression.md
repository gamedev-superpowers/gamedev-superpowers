## 多一列，就要多付出一整个块的代价

一个 64 × 64 的物品栏图标，用 RGBA8 存储需要 16,384 字节。演示把它编码成 2,048 字节。把星形图案移动一个纹素，误差就会改变，尽管字节数保持不变。在一个十六纹素的方块中，这个原因更容易看清楚。

## 重建一个八字节的块

不透明的 ==BC1== 存储两个 16 位颜色和十六个 2 位选择码。每个端点的红色占 5 位，绿色占 6 位，蓝色占 5 位。解码器会展开两个端点，并在它们之间分别取三分之一和三分之二的位置，再算出两个额外的颜色。

想象红色和蓝色两个端点。其他可选的颜色是偏红的紫色和偏蓝的紫色。这条线上完全没有绿色。块中只要有一个明亮的绿色纹素，它的颜色就一定会改变，否则编码器就必须选择不同的端点，从而让红色和蓝色变差。演示以最远的一对颜色作为起点。更慢的编码器可以搜索一条能拟合更多纹素的直线。

这个 Python 3 程序解码一个可以手工检查的块。四个选择码在每一行中重复出现。改变一个选择位，然后检查哪个纹素会随之变化。同一个程序还能统计 mip 链的存储量。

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
像显卡那样，从 8 个字节中解出 16 个像素。

1. 前 4 个字节保存两种颜色。另外两种颜色由它们混合得到，位置在三分之一和三分之二处。这样就得到一个由四种颜色组成的调色板。
2. 后 4 个字节为 16 个像素各保存两位，指明它取四种颜色中的哪一种。
3. 其余部分计算一张带所有较小副本的纹理在两种格式下的内存占用。在 BC1 中，宽 65 像素的图片，比宽 64 像素的图片多需要整整一列块。
```

## 钱花在哪里

宽 64 的 BC1 链是 **2,744 字节**。它的最后三级，即 4 × 4、2 × 2 和 1 × 1，每一级都占 8 字节。宽度为 65 时，十六个块行中的每一行都要多一个块，额外增加 128 字节，全部发生在顶层。下一个宽度在两种情况下都会向下取到 32。

6 × 6 的 ==ASTC== 足迹，对 64 个纹素来说已经需要 11 列。第 11 列能容纳纹素 60 到 65，所以宽度 65 不会增加任何额外成本。64 × 64 的顶层占 11 × 11 × 16 = 1,936 字节。标称的 128 / 36 位每纹素，低估了这张特定图像的实际存储量。

这些总数只计算了编码后的有效载荷。上传时的行对齐、分配粒度、元数据以及各平台特有的 mip 布局，都可能改变抓帧中看到的内存数字。

## 找出糟糕边缘的来源

1. 在相同的缩放下，比较同一级 mip 的原始形式和压缩形式。如果原始 mip 中已经存在光晕，说明问题出在过滤或图集的填充上。
2. 把源图像平移一个纹素，重新编码，比较时再把位移撤销。如果糟糕的区块随着块的边界一起移动，就检查那个块的调色板。
3. 测试目标设备的烘焙格式。回退到未压缩的像素，可能会抵消掉预算节省下的空间。对于切线法线，要在重建并归一化向量之后测量角度误差。即使 RGB 误差很小，也可能使光泽的反射发生偏移。

[Direct3D 块压缩指南](https://learn.microsoft.com/en-us/windows/win32/direct3d10/d3d10-graphics-programming-guide-resources-block-compression)介绍了 BC1 端点的顺序以及备选的三色模式。Arm 的 [ASTC 格式概述](https://github.com/ARM-software/astc-encoder/blob/main/Docs/FormatOverview.md)解释了分区和插值权重如何在固定的块预算中分配空间。
