## 为什么按距离给墙排序会失败

在显卡有深度缓冲之前，处理器必须自己算出哪面墙挡住了哪面墙。

最简单的办法是==画家算法==。按每面墙中点到相机的距离排序，然后从远到近画，让近处的墙盖住远处的墙。它会在两个方面出错：

1. 长墙会让排序失效。它的中点可能在 20 米外，而它的一端恰好从 5 米外的一根短柱子前面经过。这面墙被算作较远的那一个，于是先被画，而本该遮挡它的柱子反而画在了墙的上面。
2. 大部分绘制都被浪费了。1993 年，DOOM 在一颗 486 处理器上绘制 320×200 像素，即 64,000 个像素。若墙体前后叠了四层，画家算法就要写入 256,000 个带纹理的像素，才能填满这 64,000 个像素。

==二叉空间分割==（binary space partition，即 BSP 树）通过在游戏发布之前就完成排序，同时解决了这两个问题。

---

## 把空间切成两半

平面地图上的每一条线，以及三维中的每一个平面，都会把空间切成两半。一个点与法线的点积的正负，就说明它位于哪一半：

```text
                前方：dot(n, p) - d > 0
      ─────────────────────────────────────────  平面 (n, d)
                后方：dot(n, p) - d < 0
```

选一面墙作为分割面。它所在的平面把关卡一分为二，其他每面墙都与它比较：

- 完全位于前方的墙，进入 `front` 子树。
- 完全位于后方的墙，进入 `back` 子树。
- 跨越平面的墙，在交点处切成两段，每一段进入它所在的那一侧。

在每一半里重复这个过程。最后剩下的区域就是树的叶子。每个叶子都是凸的，所以其中没有任何一面墙能遮挡另一面。

游戏运行时，树会根据任意相机位置 `cam` 给出绘制顺序。在每个节点上，计算 `side = dot(node.n, cam) - node.d`，判断相机站在哪一侧：

- 沿着 `cam` 出发的每一条射线，近侧子树中的所有东西都位于远侧子树中所有东西的前方。
- 先访问近侧子树，然后是平面上的墙，最后是远侧子树，就能得到每一面墙从前到后的精确顺序。游戏运行时不需要排序，也不需要深度缓冲。

---

## 离线构建树

糟糕的分割面会让墙成倍增加。如果它的线穿过地图中央，它所切到的每一面墙都会被切成两半，之后的分割面又会继续切碎这些碎片。

所以 `bsp` 和 `qbsp` 这类地图编译器会为每个候选打分，而且一次切割的代价远高于树的不平衡：

```cpp
struct Vec2 { float x, y; };
struct Seg  { Vec2 a, b; int id; };

static constexpr float EPS = 1e-4f;

// 点 p 到有向直线 a -> b 的带符号距离。
float sideOf(const Seg& plane, Vec2 p) {
    float dx = plane.b.x - plane.a.x;
    float dy = plane.b.y - plane.a.y;
    float cross = dx * (p.y - plane.a.y) - dy * (p.x - plane.a.x);
    return cross / std::sqrt(dx * dx + dy * dy); // 不除以长度的话，EPS 就会随墙的长度而变
}

int chooseSplitter(const std::vector<Seg>& segs) {
    int bestIdx = 0;
    int bestScore = INT_MAX;

    for (int i = 0; i < (int)segs.size(); ++i) {
        int front = 0, back = 0, splits = 0;
        for (int j = 0; j < (int)segs.size(); ++j) {
            if (i == j) continue;
            float sa = sideOf(segs[i], segs[j].a);
            float sb = sideOf(segs[i], segs[j].b);
            if (sa > EPS && sb > EPS)       ++front;
            else if (sa < -EPS && sb < -EPS) ++back;
            else if ((sa > EPS && sb < -EPS) || (sa < -EPS && sb > EPS)) ++splits;
        }
        // 分割会永久产生新几何；树不平衡只会多跳几次指针。
        int score = splits * 8 + std::abs(front - back);
        if (score < bestScore) {
            bestScore = score;
            bestIdx = i;
        }
    }
    return bestIdx;
}
```
```plain
挑选能把关卡一分为二的墙。如果一面墙的直线穿过了其他墙，它就是个糟糕的选择，因为那些墙都必须被切成两段。

1. 逐一取出每面墙，想象它向两个方向无限延伸。
2. 数一数在这条直线前方有多少面其他墙、后方有多少面、被它切到的又有多少面。
3. 每次切割记 8 分，两侧数量之差每多 1 面记 1 分。切割的分数更高，因为它会永久地增加一面墙。
4. 得分最低的墙胜出。
```

> [!NOTE] 所有地方都使用同一个容差
> 每一次 `classify` 和 `split` 调用都必须使用同一个容差 `[-EPS, +EPS]`。如果某一遍把一个几乎碰到平面的角点判为 `FRONT`，而下一遍判为 `ON_PLANE`，墙与墙之间就会裂开细缝，或者游戏画出错误的房间。在 DOOM 中，这类裂缝被称为 slime trails（“史莱姆痕迹”）。

---

## 从近到远遍历树

从前往后绘制还有第二个好处：可以提前结束。画家算法做不到这一点，因为它最近的墙最后才画。

DOOM 保存了一份列表，记录已经被墙覆盖的屏幕列，称为 `solidsegs`（在 `r_bsp.c` 中）。它的工作方式如下：

1. 在进入某个节点的远侧之前，把该侧周围的包围盒投影到屏幕列 `[x0, x1]` 上。
2. 如果这些列都已经被覆盖，就跳过整个子树（`R_CheckBBox`）。
3. 要绘制一面实心墙，就用 `solidsegs` 对它裁剪，只绘制仍然空闲的列，并把它们加入列表。
4. 当从 0 到 `screenWidth - 1` 的每一列都被覆盖时，停止。

```cpp
void renderBSP(const BSPNode* node, const Camera& cam, SolidSegs& occ) {
    if (!node || occ.isScreenFull()) return;

    const bool camInFront = sideOf(node->splitter, cam.pos) >= 0.0f;
    const BSPNode* nearChild = camInFront ? node->front : node->back;
    const BSPNode* farChild  = camInFront ? node->back  : node->front;

    // 1. 始终先访问近侧：它会用遮挡物填满屏幕。
    renderBSP(nearChild, cam, occ);
    if (occ.isScreenFull()) return;

    // 2. 绘制位于该分割平面上的墙，并裁剪到尚未覆盖的列。
    for (const Seg& wall : node->onPlane) {
        drawWallClipped(wall, cam, occ);
    }

    // 3. 只有当远侧的包围盒越过已有墙体露出一角时，才进入远侧。
    if (farChild && occ.isBoxVisible(farChild->bbox, cam)) {
        renderBSP(farChild, cam, occ);
    }
}
```
```plain
从近到远绘制关卡，并在再也看不到任何东西时停止。

1. 树中的每面墙都把关卡分成两半。找出玩家站在哪一半，并先绘制那一半。
2. 然后绘制位于分割线上的墙，但只绘制屏幕中仍然空着的列。
3. 只有远侧仍有一部分能越过已经绘制的墙被看到时，才进入远侧。
4. 当整个屏幕都被覆盖时，停止。其余部分都被遮住了。
```

每个实心墙的像素最多只写入一次，而且不需要为深度缓冲分配任何内存。

---

## 为什么引擎从 BSP 转向 BVH

Quake（1996）把 BSP 树扩展到了完整的三维。每个叶子都有一个潜在可见集合（PVS），这是预先计算好的列表，记录从该叶子能看到哪些叶子。玩家和怪物的碰撞使用额外的树，其中每面墙都按身体的大小加厚。Source 引擎和早期版本的 Unreal 仍然用 BSP 刷子（简单的凸块）来构建关卡的墙体。

然后硬件和关卡都发生了变化：

| 因素 | 1993–1999（DOOM、Quake） | 约 2005 年以后的 GPU |
| --- | --- | --- |
| 深度测试 | 墙体不做深度测试；Quake 只测试其模型和粒子 | 硬件深度缓冲，并带有提前剔除（Hi-Z） |
| 世界几何 | 500–5,000 面平墙或刷子 | 数百万个雕刻出的三角形 |
| 运动部件 | 门和升降梯属于特殊情况 | 运动网格、破坏、流式加载 |
| 搜索结构 | BSP 树，编译需要数分钟 | BVH，在 GTX 690 上为 12,486 个物体构建只需约 0.3 毫秒 |

沿任意平面切割一块有 50,000 个三角形的雕刻岩石，会使它的三角形数量成倍增加，还会打乱 GPU 复用顶点的顺序。如今引擎改用==包围体层次结构==（BVH，即围绕物体的盒子组成的树）来找出射线或物体碰撞到了什么。为了避免对被遮挡的像素着色，它们会先绘制深度，再跳过位于其后的内容（深度预通道与 Hi-Z 遮挡剔除）。

---

## BSP 树仍在哪里使用

- 用简单块体搭建房间的关卡编辑器，例如 TrenchBroom、Hammer 以及 Unreal 的 Geometry Brushes。凸体的加减运算（CSG）适合被平面划分的空间。
- 软件渲染器，以及没有深度缓冲的旧硬件。
- 诸如“某个点位于哪个房间或声音区域”之类的问题。沿着树走一遍，只需 `O(log N)` 次点积就能得到答案，而且房间之间不会重叠。

## 常见的失败模式

- 只为了让树保持平衡而选择分割面。这忽略了被切割的墙有多少，可能会让室内地图的线段数量增加两倍。
- 把运动物体放进树里。游戏运行时重新构建 BSP 会让帧卡住。应把运动的东西放在单独的网格或 BVH 中。
- 在 `classify` 和 `split` 中使用不同的容差。于是细长的薄片会同时落在两侧，或者两侧都不落。它们会留下一像素宽的裂缝，露出旧画面，也就是“镜厅”效应。
- 指望 BSP 在 GPU 上消除过度绘制。只有顺序本身没有帮助。GPU 还必须在着色之前就剔除被遮挡的像素（early-Z），而且你仍然需要剔除被遮挡或在视野之外的东西。
