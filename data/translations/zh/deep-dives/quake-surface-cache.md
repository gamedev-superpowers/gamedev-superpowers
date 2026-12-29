## 转动头部时，有多少东西会改变？

把演示中的灯停下来。即使重建次数降到零，墙壁仍然是亮的。现在把灯在砖块上移过去，再移回来。注意一下它刚刚离开的那面墙。一块区域在失去光照时同样需要重新计算，而不仅仅是在得到光照时。

Quake 软件渲染器的诀窍，是把光照存储在==表面空间（surface space）==中。把光直接“画”到墙壁自己的纹素上。不同的视角可以在新的位置采样这些相同的颜色。如果缓存的是屏幕上的一块矩形，相机一移动，缓存就失效了。

## 先排除房间，再选择表面

地图编译器可以为每个区域计算一个保守的==潜在可见集（potentially visible set，PVS）==。如果某个区域从相机当前所在的叶子里任何位置都看不到，那么它的表面就不需要任何工作。Michael Abrash 在 [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html) 中描述了这种几何与存储之间的权衡。

换一个相机所在的房间。演示使用的是一排五个房间，以及一张手写的小型可见性表。灰色的房间在候选集之外。在完整的渲染器中，候选区域仍然需要做可见性测试。一扇关着的门，就可能把那个房间里的每一块砖都挡住。

距离也会影响你需要哪一份墙壁的副本。==mip 级别（mip level）==是纹理逐级缩小后的版本。缓存中的一个近距离特写，可能并不适合穿过院子所需的工作。Quake 为不同级别保留了各自独立的缓存槽位。把灯停下来之后，打开 **Half-size mip**。现在每个 48 × 48 的块只需要 24 × 24 个纹素，未命中时的工作量只有原来的四分之一。再切换回来。全尺寸的块仍然保存在它自己的槽位里，因此计数器应该不会显示任何新的构建。

## 照亮灰浆，而不必存储第二面墙

在 [Quake's Lighting Model: Surface Caching](https://valvedev.info/archives/abrash/chap68.html) 中，Abrash 描述了每隔 16 个纹理像素（两个方向上都是）取一个光照样本。一张采样稀疏的==光照贴图（lightmap）==是负担得起的，因为相对于砖块锐利的细节，光照的大部分变化都很缓慢。

在这个练习中，取一个 32 × 32 的块。两段长度为 16 的间隔，在每个轴上需要三个样本，其中包括远端边界。这样，1,024 个纹素共需要九个光照值。在一个格子中间偏左上、正中央的位置，四个角上的值的贡献相等。如果它们分别是 40、80、120 和 160，插值得到的光照就是 100。一个灰度为 204 的纹素，乘以 100 再除以 255，就变成 80。Quake 使用的是调色板查找。这里的算术则让测试更容易检查。

## 运行一个能捕捉离开的灯的缓存

把程序保存为 `patch.py`，用 Python 3 运行。它使用灰度字节、一面墙，以及一个固定的光照图样。两个 mip 级别共享同样的世界空间光照样本。慢速路径每次都会计算一份新的参考结果，用来检查优化路径的正确性。

```python
from collections import Counter

samples = [[40, 80, 100], [120, 160, 100], [64, 80, 64]]
cache = {}
stats = Counter()

def mix(a, b, t):
    return a + (b - a) * t

def light(x, y):
    i, j = x // 16, y // 16
    u, v = x % 16 / 16, y % 16 / 16
    a = mix(samples[j][i], samples[j][i + 1], u)
    b = mix(samples[j + 1][i], samples[j + 1][i + 1], u)
    return mix(a, b, v)

def build(mip, style, lamp):
    data = bytearray()
    stride = 1 << mip
    for y in range(0, 32, stride):
        for x in range(0, 32, stride):
            base = 96 if x % 8 == 0 or y % 8 == 0 else 204
            extra = 0
            if lamp is not None:
                extra = max(0, 96 - 5 * (abs(x - lamp) + abs(y - 16)))
            level = min(255, light(x, y) * style + extra)
            data.append(int(base * level / 255))
    return bytes(data)

def draw(mip, style, lamp):
    key = (style, lamp)
    old = cache.get(mip)
    if old is None or old[0] != key:
        cache[mip] = (key, build(mip, style, lamp))
        stats["builds"] += 1
    else:
        stats["hits"] += 1
    result = cache[mip][1]
    assert result == build(mip, style, lamp)
    return result

assert light(8, 8) == 100
baseline = draw(0, 1, None)
assert draw(0, 1, None) == baseline
assert draw(0, 1, 12) != baseline
assert draw(0, 1, None) == baseline
assert len(draw(1, 1, None)) == 256
assert draw(0, 1, None) == baseline
assert draw(0, 0.5, None) != baseline
assert stats == {"builds": 5, "hits": 2}
print(stats, sum(len(entry[1]) for entry in cache.values()))
```
```plain
Quake 把光画到墙上一次，并保留结果。它不会在每一帧都重新算一遍。

1. 光照只在墙上的几个点上已知，这些点相距 16 个点。在它们之间，光照是混合出来的。
2. 要构建一面墙，就把它的图样乘以光照。经过的灯会加上一个亮点。
3. 要画一面墙，先检查是否已有光照相同的成品。如果有，就直接使用。如果没有，就构建一份新的。
4. 测试会打开和关闭灯，并调暗光线。每次变化花费一次新的墙面构建，每次重复则不花任何代价。
```

你应该得到五次构建、两次命中，以及 1,280 字节的输出纹素。最后这个数字是 1,024 字节的块加上 256 字节的块。它不包括 Python 对象和参考运行的开销。为简单起见，较小的块每隔一个取样本。正式的 mip 链应当对原始美术素材做滤波。

## 在发布的渲染器中找出失效规则

阅读 [D_CacheSurface](https://raw.githubusercontent.com/id-Software/Quake/master/WinQuake/d_surf.c)。检查函数要返回一个已存储的块，必须满足哪些条件。请求的槽位中必须有一个块。源纹理和光照的调整仍然必须一致。如果当前有动态光照照到这个表面，或者上一次的缓存结果中烘焙进了动态光照，缓存就无法复用。

这个练习把灯的坐标放进了==缓存键（cache key）==。浏览器还会把超出块半径的所有灯的位置，合并成一个未被照亮的状态。它之所以能复用一盏静止的灯，是因为颜色只取决于这个坐标和固定的图样。Quake 保守的动态光照检查，则避免了把每一种可能移动的灯都编码进缓存键。如果从练习的键中去掉灯的坐标，第一次被照亮的对比就会失败。忽略灯又变暗的情况，则会在灯离开之后留下一个残影。

## 复用什么时候会得不偿失

设想一个 1,024 纹素的块在八帧里都可见。一次构建加七次命中，只需着色 1,024 个纹素，而不是 8,192 个。但你仍然要为绘制每一个可见的屏幕像素付出代价。如果一盏灯每一帧都改变整个块，那么两条路径都要着色 8,192 个纹素，而缓存只是多了一些记账的开销。

第二种失败是==抖动（thrashing）==。如果工作集超过了可用的存储空间，重新访问一面墙，就可能把接下来真正需要的那个块挤出去。沿着同一条相机路线，记录命中次数、重建的字节数和存储的峰值。计时时，则与关闭参考检查、把所有内容都重建一遍的做法进行比较。在现代 GPU 上，对基础纹理和一张单独的光照贴图分别采样，其代价可能比存储第三张合并图像更低。
