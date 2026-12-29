## 台阶是部分遮挡

朝着条纹台阶走过去。你能看到台阶的竖面、低矮门洞的下沿，以及两者后面的墙。一个遇到第一面墙就停止的渲染器会丢掉后面的房间。一个只管一直绘制下去的渲染器，则会让房间盖住台阶。

网格光线投射器可以在每一列遇到第一个不透明的格子时停下来。DOOM 则把每面墙投影到一个列的范围上。拿到整个范围之后，渲染器可以在碰到任何一个纹素之前，就丢弃被遮挡的墙。现代的遮挡测试问的也是同一个问题：更近的几何体是否覆盖了这个对象可能占据的整个区域？

把 **Seg limit** 设为 1，导览就会停住。每向右点击一次，就多放入一段投影后的墙，即==线段（seg）==。红色路径从树的根节点通往当前的房间。地图上对应的边投影成视图上方的红色条。当某个 seg 被标记为 **hidden** 时，这根红条下的每一列都已经被更早的墙封住了，渲染器可以跳过整个 seg。注意图片下方的绿线。只有当一面实心墙封住了视野时，某一列才会变绿。把数值设为零，你就能看到完整的画面，并带有循环高亮。

下面的地图、纹理和数字都是原创的教学示例。历史上的设计来自 [John Carmack 的发布说明](https://github.com/id-Software/DOOM)、[Hall 与 Romero 的复盘](https://www.gdcvault.com/play/1014627/ClassicGame-Postmortem)，以及 [Fabien Sanglard 的《Game Engine Black Book: DOOM》](https://fabiensanglard.net/gebbdoom/)。

## 绘制之前先确定顺序

==扇区（sector）==提供地板和天花板的高度、光照以及表面材质。扇区可以是不规则的形状。把平面图切成凸的小块，就得到了==子扇区（subsector）==。共享边界上的线段，其背后可能是另一个扇区。比较边界两侧的高度，就能知道你能透过这条边界看到多少。

为什么要费心切分？从一条直线分界线这一侧出发的射线，必须先穿过自己这一半地图，才能进入另一半。它不可能再穿回同一条线。在每一半内部重复这个论证，就得到了==二叉空间划分（binary space partition，BSP）==的遍历规则。

浏览器通过在房间之间寻找水平或竖直的切线来构建树。这里的每个房间本来就是凸的。经典的 DOOM 使用预先构建好的节点，还能处理斜的墙壁和被切开的边。可以阅读 [R_RenderBSPNode](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c)，了解它的额外测试：当远侧子节点的包围盒被遮挡时，就可以跳过它。

## 手工计算一列

使用演示中 200 × 140 的图像，焦距为 118 像素，眼睛位于第一层地板以上 1.14 个单位处。一个位于高度 h、前向深度 d 处的点，投影到以向下计数的这一行：

```text
row = 70 + (1.14 - h) × 118 / d
```

站在距离第一级台阶 4 个单位的位置。开口从高度 0.22 开始，到 2.40 结束。它的顶部投影到 32.83，底部投影到 97.14。像素在其中心处取样，所以中心落在开口之内的行是第 33 到第 96 行。把它记作==半开区间（half-open interval）== [33, 97)。之后的墙只能让这个窗口变得更小。

另一种记录 ==solidsegs== 保存被封住的列的水平范围。假设一根实心柱子已经覆盖了列 [3, 6)。一面更远的墙投影到 [1, 10)。先减去柱子，剩下要处理的只有 [1, 3) 和 [6, 10)。只有当一面墙封住了整个开口时，才把它并入列表。关于单独的通过路径和实心路径，请参阅 [r_bsp.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c)；关于垂直裁剪，请参阅 [r_segs.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_segs.c)。

## 运行一个完整的可见性实验

把它保存为 `window.py`，用 Python 3 运行。它以投影后的边作为输入，因此你可以把裁剪与投影分开来观察。分界线位于深度 3 和 6 处。眼睛位于深度 0。一根近处的柱子遮住了部分列，一个台阶使其他的列变窄，然后一面后墙封住了剩余的缝隙。断言会同时捕捉遗漏的像素和意外的重复绘制。

```python
width, height = 12, 8
image = [["."] * width for _ in range(height)]
top, bottom = [0] * width, [height] * width
solid = []
planes = {}

def visit(node, eye):
    if isinstance(node, list):
        yield from node
        return
    split, left, right = node
    near, far = (left, right) if eye < split else (right, left)
    yield from visit(near, eye)
    yield from visit(far, eye)

def exposed(a, b):
    for left, right in solid:
        if left >= b:
            break
        if a < left:
            yield a, left
        a = max(a, right)
    if a < b:
        yield a, b

def seal(a, b):
    merged = []
    for left, right in sorted(solid + [(a, b)]):
        if merged and left <= merged[-1][1]:
            merged[-1] = merged[-1][0], max(right, merged[-1][1])
        else:
            merged.append((left, right))
    solid[:] = merged

def put(x, y, value):
    assert image[y][x] == "."
    image[y][x] = value

# 每条边提供左、右、开口（或 None）以及绘制字符。
pillar = (3, 6, None, "#")
step = (0, width, (2, 6), "+")
back = (0, width, None, "B")
tree = (3, [pillar], (6, [step], [back]))

for a, b, opening, paint in visit(tree, 0):
    for first, stop in exposed(a, b):
        for x in range(first, stop):
            for y in range(top[x], bottom[x]):
                if paint == "+" and y in (0, height - 1):
                    plane = "c" if y == 0 else "f"
                    planes.setdefault((plane, y), set()).add(x)
                elif opening is None or not opening[0] <= y < opening[1]:
                    put(x, y, paint)
            if opening:
                top[x] = max(top[x], opening[0])
                bottom[x] = min(bottom[x], opening[1])
    if opening is None:
        seal(a, b)
    print(paint, solid)

for (paint, y), columns in planes.items():
    start = None
    for x in range(width + 1):
        if x in columns and start is None:
            start = x
        if x not in columns and start is not None:
            for u in range(start, x):
                put(u, y, paint)
            start = None

assert solid == [(0, width)]
assert all("." not in row for row in image)
assert "".join(image[3]) == "BBB###BBBBBB"
for row in image:
    print("".join(row))
```
```plain
DOOM 如何在一块 12 × 8 个字符的小屏幕上绘制一个房间。

1. 从近到远依次遍历关卡。
2. 实心墙会填满它所占的屏幕列并把它们封住。墙后面的东西在这些列上都画不出来。
3. 带开口的墙，比如台阶或窗户，会在它所占的列中留下一道缝隙。后面的东西只能从这道缝隙中露出来。
4. 地板和天花板在途中不绘制。只记下它们可能被看到的位置，最后逐行填充。
5. 检查确保没有任何字符被绘制两次，也没有任何字符留空。
```

柱子在每一行都保留了下来。两行加号框住了远处的 B 像素。如果把封口条件改为永远为真，后墙就会消失。这就是“黑色门洞”bug 的缩小版。

## 把暴露的平面变成跨度

练习中标记了一行天花板和一行地板。浏览器则标记每个平面的每个可见像素。==可见平面（visplane）==把覆盖范围按共享的表面属性归并在一起。示例为每个高度和朝向使用单独的掩码，因为每个朝向只有一种材质和光照设置。原始的[平面代码](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_plane.c)还会根据纹理和光照来区分，并且当列范围发生冲突时，可能分配另一条记录。

从左到右扫描一个已标记的行。在第一个被覆盖的像素处开始一个==跨度（span）==，在遇到第一个空隙时结束。空隙之后再重复这一过程。如果只取第一个和最后一个标记的位置，就会把柱子也盖住。

对于关卡中的相机，把前面的投影公式解出深度，会得到水平平面同一行上的相同结果。一次除法就能得到这一行的深度。每个像素在水平方向上移动的距离，等于深度除以以世界单位计的焦距。地平线处分母为零，所以演示使用偶数高度，并在两侧对像素中心进行取样。

## 把光照与纹理查找分开

演示为每个图案样本保存一个调色板索引。距离决定使用哪个==色表（colormap）==，即把这个索引转换为带明暗的颜色的查找表。关闭距离衰减后，图案保持不变，而远处的墙会变亮。原始的[光照设置](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_main.c)为平面和墙面分别使用不同的距离表和缩放表。

试着穿过一道分界线再转身。近侧的子节点应当发生变化，可见的房间应当保持完整，而完整台阶的画面应当与一次不间断的绘制相同。如果出现黑色细线，请检查相邻的边是否以相同的方式对同一个投影端点取整。如果远处的墙覆盖了台阶，请先检查垂直裁剪，再修改树的结构。
