## 为什么不能逐个测试所有三角形

没有任何加速结构时，一条光线穿过包含 100,000 个三角形的网格就需要做 100,000 次求交测试。在 1920×1080 分辨率下，每个像素发射一条相机光线、一条阴影光线和一条弹射光线，每帧就有大约 620 万条光线，总计约 6,200 亿次三角形测试。

==层次包围盒（bounding volume hierarchy，BVH）== 把三角形装进盒子里，再把盒子装进更大的盒子里。这些盒子的边平行于 x、y、z 轴，因此称为轴对齐包围盒（AABB）。当光线错过一个盒子时，这一次廉价的测试就能排除里面的所有三角形。如果盒子彼此重叠，光线就得进入好几个盒子；在最坏情况下，它依然会测完所有三角形。

---

## 两种核心测试

### 光线与包围盒求交

平板（slab）是两张平行平面之间的空间，而盒子是三个轴上三个平板重叠的部分。对每个平板，算出光线进入和离开它的位置，然后保留同时落在三个平板内部的那一段光线。如果剩下的区间为空，光线就没打中盒子。与平板平行的光线需要单独处理，因为 0 乘以无穷大会得到 `NaN`（非数字）。

```cpp
struct Vec3 { float x, y, z; };
struct AABB { Vec3 bmin, bmax; };

inline float hitAABB(Vec3 o, Vec3 d, const AABB& box, float tMax) {
    float lo = 0, hi = tMax;
    auto slab = [&](float p, float v, float a, float b) {
        if (v == 0) return p >= a && p <= b;
        float s = (a-p)/v, t = (b-p)/v;
        lo = std::max(lo, std::min(s,t));
        hi = std::min(hi, std::max(s,t));
        return lo <= hi;
    };
    if (!slab(o.x,d.x,box.bmin.x,box.bmax.x) ||
        !slab(o.y,d.y,box.bmin.y,box.bmax.y) ||
        !slab(o.z,d.z,box.bmin.z,box.bmax.z)) return INFINITY;
    return lo < tMax ? lo : INFINITY;
}
```
```plain
检查一条光线是否击中了盒子。

1. 盒子是三对平行墙之间的空间。对每一对墙，算出光线何时进入、何时离开。
2. 只有同时处于三对墙之间时，光线才在盒子里。因此取最晚的进入时间和最早的离开时间；如果离开早于进入，光线就错过了盒子。
3. 沿着某对墙平行的光线永远不会穿过它们，这时只需看光线起点是否夹在两堵墙之间。
```

优先访问更近的子节点。一旦在里面命中，光线就会变短，更远的盒子往往就可以直接跳过。

### 光线与三角形求交（Möller–Trumbore）

这个测试直接求出沿光线的距离 `t`，以及三角形内部的位置 `(u, v)`，也就是重心坐标。它只需要三个顶点，不需要预先计算平面：

```cpp
bool hitTriangle(Vec3 orig, Vec3 dir, Vec3 v0, Vec3 v1, Vec3 v2, float& tOut, float& uOut, float& vOut) {
    Vec3 e1 = v1 - v0;
    Vec3 e2 = v2 - v0;
    Vec3 p  = cross(dir, e2);
    float det = dot(e1, p);
    if (std::fabs(det) < 1e-7f) return false; // 光线与三角形平行

    float invDet = 1.0f / det;
    Vec3 s = orig - v0;
    float u = dot(s, p) * invDet;
    if (u < 0.0f || u > 1.0f) return false;

    Vec3 q = cross(s, e1);
    float v = dot(dir, q) * invDet;
    if (v < 0.0f || u + v > 1.0f) return false;

    float t = dot(e2, q) * invDet;
    if (t <= 1e-4f || t >= tOut) return false; // 在起点后方，或比当前最近命中更远

    tOut = t; uOut = u; vOut = v;
    return true;
}
```
```plain
检查光线是否击中三角形，以及击中在哪里。

1. 与三角形平行的光线不可能击中它。
2. 算出光线穿过第一条边方向上的位置，如果超出范围就停止。
3. 对第二条边做同样的计算；如果两者之和越过了第三条边，也停止。
4. 最后算出距离。落在起点后方，或者比已找到的命中更远的结果都不算数。
```

---

## 在哪里切分包围盒

最简单的构建器会沿着最长轴把三角形排序，左右各放一半。这在真实场景里效果很差：一块巨大的地板三角形旁边可能紧挨着 2,000 个极小的草叶三角形，按数量平分会让两个盒子都变得很大并且严重重叠，光线不得不两个都进。

==表面积启发式（surface area heuristic，SAH）== 用来估算一次切分的代价。当光线击中父盒子 `P` 时，它同时击中子盒子 `L` 或 `R` 的概率，等于子盒子的表面积除以父盒子的表面积：

```text
Cost(split) = C_trav + (Area(L) / Area(P)) * Count(L) * C_tri
                     + (Area(R) / Area(P)) * Count(R) * C_tri
```

其中 `C_trav` 是沿树向下一层的代价，`C_tri` 是一次三角形求交的代价。

在每个三角形处都尝试切分需要 `O(N log N)` 时间，因为得先排序。大多数构建器改用分桶（binning）：把每条轴分成 8 到 16 个桶，把每个三角形的中心丢进对应的桶里。16 个桶在每条轴上有 15 个切分点，一共 `3 × 15 = 45` 个候选位置。从左往右和从右往左各扫一遍，就能在 `O(N)` 时间内算出所有候选的代价。挑出最便宜的切分，再和“不切分、直接做成叶节点”的代价比较。

---

## 用栈遍历 BVH

GPU 对递归支持不好，所以代码会自己维护一个小栈：在寄存器或局部内存里放 32 到 64 个节点编号（`uint32_t`）。当光线同时击中两个子节点时，把远的那个压栈，继续走近的那个：

```cpp
bool traceBVH(const BVH& bvh, Vec3 orig, Vec3 dir, float& tBest, int& hitTri) {
    // 要求 BVH 非空、兄弟节点相邻存放，且 tBest 初始化为光线最大距离。
    hitTri = -1;
    // 构建器必须把深度限制在 64 以内，或提供溢出存储。
    uint32_t stack[64];
    int sp = 0;
    uint32_t nodeIdx = 0; // 根节点

    while (true) {
        const BVHNode& node = bvh.nodes[nodeIdx];
        if (node.triCount > 0) { // 叶节点
            for (uint32_t i = 0; i < node.triCount; ++i) {
                int tri = bvh.triIndices[node.firstTri + i];
                float u, v;
                if (hitTriangle(orig, dir, triV0(tri), triV1(tri), triV2(tri), tBest, u, v)) {
                    hitTri = tri;
                }
            }
            if (sp == 0) break;
            nodeIdx = stack[--sp];
            continue;
        }

        uint32_t left = node.leftChild, right = left + 1;
        float distL = hitAABB(orig, dir, bvh.nodes[left].box,  tBest);
        float distR = hitAABB(orig, dir, bvh.nodes[right].box, tBest);

        // 交换，保证 left 始终是更近的子节点
        if (distL > distR) { std::swap(distL, distR); std::swap(left, right); }

        if (distL == INFINITY) {
            if (sp == 0) break;
            nodeIdx = stack[--sp];
        } else {
            nodeIdx = left;
            if (distR < INFINITY) stack[sp++] = right; // 把较远的子节点压栈备用
        }
    }
    return hitTri >= 0;
}
```
```plain
找出光线最先击中的物体，而不用测完所有三角形。三角形装在盒子里，盒子又装在更大的盒子里。

1. 从包住所有东西的大盒子开始。
2. 如果盒子里有两个小盒子，两个都测。先进入更近的那个，把另一个记下来待会再看。
3. 如果盒子里装的是三角形，就逐个测试，并记住最近的命中。
4. 然后从记下来的列表里取出下一个盒子。任何比当前最近命中更远的盒子都会被跳过。
```

---

## 会动的场景

光线追踪硬件通过 DXR、Vulkan Ray Tracing 或 Metal 编程，它们都使用两层树结构：

- 底层加速结构（BLAS，bottom-level acceleration structure）为每个网格在其自身局部空间中保存一棵 BVH。加载时构建一次，对于会弯曲变形的角色则做重拟合。
- 顶层加速结构（TLAS）是一棵覆盖场景中所有已放置网格的小 BVH。网格移动时更新或重建它，并单独测量这部分耗时。

==重拟合（Refitting）== 保留原有树结构，自底向上把每个盒子重新调整到贴合移动后的内容，耗时 `O(N)`。这对小幅度变化（比如角色动画）很有效；但当网格碎片四散飞开时效果会很差，盒子会变大并相互重叠，光线变慢，直到你重建整棵树。

## 常见问题

- 表面自己遮挡自己，即阴影痤疮（shadow acne）。直接从命中点 `P` 发射的阴影光线或弹射光线，常会在 `t ≈ 1e-6` 处再次打中同一个三角形。把起点沿几何法线稍微偏移一点（`P + N * eps`，大世界里按距离缩放），并检查 `t > 0`。
- 按数量切分盒子。当小道具紧挨着大块地板或墙面三角形时，均分数量会产生重叠的大盒子。SAH 可以避免这一点。
- 阴影光线搜得太久。阴影光线不需要找最近的命中，只要在 `0` 到 `distToLight` 之间碰到第一个物体就能立刻停下。
- 节点没对齐缓存行。一个 BVH 节点可以正好塞进 32 字节：`bmin` 12 B、`leftOrFirst` 4 B、`bmax` 12 B、`triCount` 4 B。这样两个节点刚好填满一条 64 字节的缓存行，能显著减少内存带宽消耗。
