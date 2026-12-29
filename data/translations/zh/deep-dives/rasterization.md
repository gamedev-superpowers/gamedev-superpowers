## 为什么接缝会发白

用两个三角形画一张半透明的帆。每个片元（fragment）往黑色背景上叠加 0.3。帆中间出现一条 0.6 的亮线。如果让两个三角形都拒绝正好落在边上的采样点，这条线又会变成 0。共享对角线上的每一个采样点，都必须有且仅有一个归属者。

从一个 4 × 4 的正方形开始。它的四个角在整数坐标上，左上角像素的中心在 (0.5, 0.5)。从 (0, 0) 到 (4, 4) 的对角线正好穿过四个像素中心。在混合（blending）之前统计片元数量，可以把 ==覆盖率（coverage）== 判定与着色器的其余部分隔离开来。

| 边界策略 | 漏掉的中心 | 重复命中 | 片元数 |
| --- | --- | --- | --- |
| 两边都接受 0 | 0 | 4 | 20 |
| 两边都拒绝 0 | 4 | 0 | 12 |
| 左上规则（Top-left） | 0 | 0 | 16 |

## 哪条边拥有这个采样点？

从 A 走到 B。由 AB 和 AP 构成的平行四边形的有符号面积，就是点 P 处的 ==边函数（edge function）==。在 Y 轴向下递增的坐标系里，按这个公式，顺时针三角形的面积为正。

```text
E(A,B,P) = (Bx − Ax)(Py − Ay) − (By − Ay)(Px − Ax)
```

向右移动一个像素，E 减去这条边的 Y 跨度；向下移动一个像素，E 加上它的 X 跨度。软件光栅化器（software rasterizer）可以在每一行开头算一次三条边的值，后面只靠加法推进。

绕序一致的两个相邻三角形，会沿相反方向走过共享边。这里的 ==左上规则（top-left rule）== 在向上的边或向右的水平边上接受平局（值为 0）。两个方向中恰好只有一个满足条件。改变 Y 轴方向或绕序，所需的符号也会跟着变。

## 运行覆盖率测试

下面这段 Python 3 程序把屏幕坐标放大了两倍。整数顶点变成偶数，采样中心变成奇数，于是边测试可以用精确的整数运算完成。正方形的两条对角线都必须通过测试，而且反转输入绕序后覆盖率必须保持不变。

```python
def edge(a, b, p):
    return ((b[0] - a[0]) * (p[1] - a[1])
            - (b[1] - a[1]) * (p[0] - a[0]))

def owns(a, b):
    return a[1] > b[1] or (a[1] == b[1] and a[0] < b[0])

def weights(triangle, p, policy):
    a, b, c = triangle
    area = edge(a, b, c)
    if area == 0:
        return None
    if area < 0:
        result = weights((a, c, b), p, policy)
        return None if result is None else (result[0], result[2], result[1])
    values = []
    for start, end in ((b, c), (c, a), (a, b)):
        e = edge(start, end, p)
        allow = policy == "closed" or (policy == "top-left" and owns(start, end))
        if e < 0 or (e == 0 and not allow):
            return None
        values.append(e / area)
    return tuple(values)

def count(mesh, policy):
    hits = []
    for y in range(1, 8, 2):
        for x in range(1, 8, 2):
            hits.append(sum(weights(t, (x, y), policy) is not None for t in mesh))
    return hits.count(0), hits.count(2), sum(hits)

a, b, c, d = (0, 0), (8, 0), (8, 8), (0, 8)
for mesh in (((a, b, c), (a, c, d)), ((a, b, d), (b, c, d))):
    for policy in ("closed", "open", "top-left"):
        print(policy, count(mesh, policy))
    assert count(mesh, "top-left") == (0, 0, 16)
    assert count([t[::-1] for t in mesh], "top-left") == (0, 0, 16)

# 共享边上的一个点。第一个三角形赢得平局。
lam = weights((a, b, c), (3, 3), "top-left")
clip_w = (1, 1, 4)
u = (0, 0, 1)
q = [l / w for l, w in zip(lam, clip_w)]
print("screen", sum(l * v for l, v in zip(lam, u)))
print("surface", sum(t * v for t, v in zip(q, u)) / sum(q))
```
```plain
当两个三角形共享一条边时，决定一个像素属于哪一个三角形。

1. 对每一条边，算出像素在它的哪一侧。落在三条边内侧的像素属于这个三角形。
2. 正好落在共享边上的像素是难点。如果两个三角形都要它，就会画两遍；如果都不要，就会留下裂缝。
3. 规则：三角形保留落在上边和左边上的像素，放弃其他边。这样两个三角形里恰好只有一个会拿走这个像素。
4. 测试用三种规则绘制由两个三角形组成的正方形。全都要会重复画 4 个像素，全都不要会漏掉 4 个洞，而左上规则两者都没有。
5. 最后，在三角形上插值一个数值：一次按平面屏幕算，一次把深度考虑进去。结果分别是 0.375 和 0.13，只有第二个是对的。
```

## 为什么条纹还是会滑动

在原始网格的 (1.5, 1.5) 处，==重心坐标（barycentric coordinates）== 是 (0.625, 0, 0.375)。每个权重等于对边的值除以总面积。较远的顶点 C 在屏幕线性渐变中占了 37.5%。

现在让 C 的裁剪空间 W 为 4，其余两个顶点的 W 为 1。纹理坐标属于表面本身。把各个权重分别除以对应的 W，再归一化。此时 C 的贡献变成 0.09375 / 0.71875，大约 **13.04%**。对 UV 应用这种透视校正；投影后的深度 Z/W 在屏幕三角形上本来就是线性的。

## 测试失效的边界情况

- 在除以 W 之前先裁剪。否则穿过相机的三角形可能会投影成一个巨大的包围框，或者反转绕序。
- 共享对齐后的端点。两条略有不同的对角线会留下裂缝，任何针对精确平局的规则都补不上。增加亚像素小数位有助于处理运动中的几何体，但也会增大乘法所需的整数范围。
- 插值时保留原始边函数值。为了方便覆盖率测试，有时会给不包含的整数边减 1，但如果直接复用这个值做插值，权重就会出错。
- 对于 MSAA，要在每个采样点位置分别判断归属。一个像素完全可以合法地同时包含来自两个三角形的采样点。

Microsoft 文档记录了 [Direct3D coverage rules](https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-rasterizer-stage-rules)。Fabian Giesen 详细讲解了 [integer ranges and subpixel precision](https://fgiesen.wordpress.com/2013/02/08/triangle-rasterization-in-practice/)。Burns 和 Hunt 则利用胜出的图元在后续 pass 中 [recover attributes in a later pass](https://jcgt.org/published/0002/02/04/paper.pdf)。
