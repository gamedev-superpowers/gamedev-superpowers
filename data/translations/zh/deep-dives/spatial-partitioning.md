## 为什么逐对检查会失效

把每个对象与其他每个对象比较（`for i in 0..N: for j in i+1..N`），就得到 `N · (N - 1) / 2` 对。这个数字随 `N` 的平方增长，记作 `O(N²)`。在一帧 `16.67 ms` 内，情况是这样的：

- `N = 50` 个对象：`1,225` 次距离检查，耗时 9 µs，比建立任何结构都快。
- `N = 500` 个对象：`124,750` 次检查，耗时 0.45 ms。这仍然可行。
- `N = 5,000` 个对象：`12,497,500` 次检查，耗时 26 ms。以 60 fps 计算，仅这一项就超过了一帧的时间。
- `N = 50,000` 个对象：`12.5 亿`次检查，又多了一百倍。

这些时间是在 Node 24 上用 JavaScript 测得的，运行在一颗 Ryzen 7 5700X 的单核上。C++ 更快，但增长方式相同。

==空间划分==（spatial partitioning）在程序检查精确形状之前，就把相距很远的对象对剔除掉。这里可能出两种问题：结构不适合对象的分布方式；或者每个格子都有自己的列表，程序把时间花在分配内存和等待内存上。

---

## 哪种结构适合哪种游戏

这些结构的区别在于三点：维护它们要花多少成本，如何处理大小不同的对象，以及数据能多好地适配缓存。缓存是 CPU 内部小而快的存储器。

```text
  1. Spatial Hash Grid       2. Quadtree / Octree       3. Dynamic BVH (AABB Tree)
  ┌───┬───┬───┬───┐          ┌───────┬───┬───┐          ┌─────────┐
  │• •│   │ • │   │          │   •   │•  │   │          │ [•  •]  │   ┌───────┐
  ├───┼───┼───┼───┤          │       ├───┼───┤          └─────────┘   │ [• •] │
  │   │• •│   │ • │          ├───────┴───┴───┤            ┌──────┐    └───────┘
  └───┴───┴───┴───┘          │   •       •   │            │  [•] │
  Uniform cell size.         Splits space; objects        Wraps objects tightly;
  O(1) lookup, ZERO trees.   on center line straddle!     each object in 1 leaf!
```

AABB（轴对齐包围盒）是包在对象外面的一个正放的盒子，它不会随对象转动。==BVH==（包围体层次结构）则是由这种盒子组成的树。

| 结构 | 重建或更新 | 查找某点附近或沿某条射线 | 巨大与微小对象混在一起 | 适用于 |
| --- | --- | --- | --- | --- |
| 普通数组，逐对检查 | 无 | `O(N)` | 可以 | 几百个对象以内 |
| 空间哈希网格 | `O(N)` | 小范围内 `O(1)`，长射线上效果差 | 不行，一个巨大对象会占满很多格子 | 大小相同的对象：鸟群、子弹、人群、流体粒子 |
| 扫描与剪枝（SAP） | 对象移动很少时 `O(N)`，对象乱跳时 `O(N log N)` | 能快速找出所有成对的对象，查找单点效果差 | 部分可以 | 每步移动很少的对象，高塔式堆叠除外 |
| 四叉树或八叉树 | `O(N log N)` | `O(log N)` | 部分可以，边界上的对象会有问题 | 二维地形的局部，有大量空白的体素世界 |
| BVH（AABB 树） | 构建 `O(N log N)`，每次更新 `O(log N)` | `O(log N)`，对射线最好 | 可以 | 物理引擎和光线追踪（Box2D、Jolt、Bullet） |

四叉树和八叉树有一个弱点。位于第一次切分线（`x = 0`）上的对象，无法完全放进任何一个更小的格子里。它会停留在树的根部，整个世界的每次查找都要测试它。BVH 则是切分对象、不切分空间，所以每个对象恰好位于一个叶子中，无论它处在哪里。

---

## 每帧不分配内存的哈希网格

大世界的网格有太多格子，不可能全部存下来。==空间哈希==（spatial hash）把格子的坐标转换成一个数字，这个数字就是它在一张固定大小的表中的位置。这样的位置叫做桶（bucket）。

当所有对象大小差不多时，比如子弹、粒子或人群中的人，下面这个版本很难被超越。它先统计每个桶中的对象数量，然后把它们一个桶接一个桶地写进同一个数组（计数排序）。过程中不分配任何内存，没有指针需要跟随，内存也是按顺序读取的：

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 { float x, y, z; };

// Spatial hash grid, rebuilt every frame with a counting sort and one flat array.
// 1.4 to 5 times as fast as a map with a list per cell in the test below.
class FlatSpatialHash {
public:
    FlatSpatialHash(float cellSize, uint32_t tableSizePow2)
        : invCellSize_(1.0f / cellSize),
          tableMask_(tableSizePow2 - 1),
          cellStart_(tableSizePow2 + 1, 0),
          cellCursor_(tableSizePow2, 0) {}

    // O(N) rebuild without heap allocations once capacity is reserved.
    void build(const std::vector<Vec3>& positions) {
        const uint32_t n = static_cast<uint32_t>(positions.size());
        itemHashes_.resize(n);
        sortedIndices_.resize(n);
        std::fill(cellStart_.begin(), cellStart_.end(), 0u);

        // Pass 1: Hash each entity and count items per bucket.
        for (uint32_t i = 0; i < n; ++i) {
            uint32_t h = hashPos(positions[i]);
            itemHashes_[i] = h;
            ++cellStart_[h];
        }

        // Pass 2: Exclusive prefix sum turns counts into starting offsets.
        uint32_t running = 0;
        for (uint32_t b = 0; b <= tableMask_; ++b) {
            uint32_t count = cellStart_[b];
            cellStart_[b] = running;
            cellCursor_[b] = running;
            running += count;
        }
        cellStart_[tableMask_ + 1] = running; // Sentinel end offset

        // Pass 3: Scatter entity indices into contiguous per-bucket slices.
        for (uint32_t i = 0; i < n; ++i) {
            uint32_t h = itemHashes_[i];
            sortedIndices_[cellCursor_[h]++] = i;
        }
    }

    // Visit every item within the sphere (center, radius). Checks the exact distance.
    template <typename Callback>
    void queryRadius(const std::vector<Vec3>& positions, Vec3 center, float radius, Callback&& fn) const {
        const float r2 = radius * radius;
        const int minX = cellCoord(center.x - radius);
        const int maxX = cellCoord(center.x + radius);
        const int minY = cellCoord(center.y - radius);
        const int maxY = cellCoord(center.y + radius);
        const int minZ = cellCoord(center.z - radius);
        const int maxZ = cellCoord(center.z + radius);

        for (int z = minZ; z <= maxZ; ++z) {
            for (int y = minY; y <= maxY; ++y) {
                for (int x = minX; x <= maxX; ++x) {
                    uint32_t b = hashCell(x, y, z);
                    uint32_t begin = cellStart_[b];
                    uint32_t end   = cellStart_[b + 1];
                    for (uint32_t k = begin; k < end; ++k) {
                        uint32_t idx = sortedIndices_[k];
                        Vec3 p = positions[idx];
                        float dx = p.x - center.x;
                        float dy = p.y - center.y;
                        float dz = p.z - center.z;
                        if (dx * dx + dy * dy + dz * dz > r2) continue;
                        // Two cells of this query can share a bucket. Take each item
                        // only from its own cell, or it would be reported twice.
                        if (cellCoord(p.x) != x || cellCoord(p.y) != y || cellCoord(p.z) != z) continue;
                        fn(idx);
                    }
                }
            }
        }
    }

private:
    int cellCoord(float v) const { return static_cast<int>(std::floor(v * invCellSize_)); }

    // Teschner et al. (2003) large-prime spatial hash.
    uint32_t hashCell(int x, int y, int z) const {
        uint32_t h = (static_cast<uint32_t>(x) * 73856093u)
                   ^ (static_cast<uint32_t>(y) * 19349663u)
                   ^ (static_cast<uint32_t>(z) * 83492791u);
        return h & tableMask_;
    }

    uint32_t hashPos(Vec3 p) const {
        return hashCell(cellCoord(p.x), cellCoord(p.y), cellCoord(p.z));
    }

    float invCellSize_;
    uint32_t tableMask_;
    std::vector<uint32_t> cellStart_;     // Size = tableSize + 1
    std::vector<uint32_t> cellCursor_;    // Scratch write cursors
    std::vector<uint32_t> itemHashes_;    // Cached hashes so we don't re-hash in Pass 3
    std::vector<uint32_t> sortedIndices_; // Contiguous indices grouped by hash bucket
};
```
```plain
用不着逐个看所有东西，就能找到某点附近的内容。世界被切成许多立方体，每件东西都放到它所在立方体的架子上。

1. 根据每件东西的位置算出它的架子，并统计每个架子上有多少件东西。
2. 这些数量告诉我们，每个架子从一长排中的哪里开始。
3. 把每件东西放到这一长排中属于它的位置上。这些都在每一帧里重新进行。
4. 搜索时，只访问搜索范围所触及的立方体。检查这些立方体里东西的精确距离。
5. 有几个立方体可能共用一个架子。所以一件东西只有在它自己的立方体中遇到时才计数，否则它可能会被找到两次。
```

如果场景中的对象大小相差很大，比如 `50 m` 的巨龙旁边有 `0.1 m` 的硬币，就需要改用 BVH，长射线也是如此。CPU 每次总会读取一整条 64 字节的缓存行。如果节点是 32 字节，一次读取就能得到两个节点：

```cpp
struct alignas(32) BVHNode {
    float minX, minY, minZ;
    uint32_t leftOrFirst;   // left child if primCount is 0, else the first primitive
    float maxX, maxY, maxZ;
    uint32_t primCount;     // 0 = inner node, and its right child is leftOrFirst + 1
};
static_assert(sizeof(BVHNode) == 32, "Pack 2 BVH nodes per 64-byte cache line");
```
```plain
树中的一个盒子占 32 字节。处理器每次读取 64 字节，所以一次能拿到两个盒子。一个数字承担两种作用，以节省空间：在存放对象的盒子里，它表示对象从哪里开始；在存放盒子的盒子里，它表示这些子盒子在哪里。
```

右子节点总是紧跟在左子节点之后（`right = left + 1`），所以一个索引就足够表示两者。只有每一对节点都从 64 字节边界开始，它们才会位于同一条缓存行中。因此要把数组对齐到 64 字节，并把根节点之后的那个位置留空。

---

## 实测时间

每个对象都在半径为 1 的范围内寻找邻居，大约有 7 个，格子边长为 2。机器与上文相同，取多次运行中的最佳值：

| 对象数 | 逐对检查 | 每个格子一个列表的映射 | `FlatSpatialHash` | 仅重建的时间 |
| --- | --- | --- | --- | --- |
| 50 | 0.009 ms | 0.073 ms | 0.015 ms | 0.001 ms |
| 500 | 0.45 ms | 0.62 ms | 0.44 ms | 0.007 ms |
| 1,000 | 1.0 ms | 1.4 ms | 0.69 ms | 0.012 ms |
| 5,000 | 26 ms | 7.2 ms | 4.7 ms | 0.09 ms |
| 10,000 | 108 ms | 26 ms | 17 ms | 0.2 ms |

重建本身很便宜，所以每一步都从头重建网格。

- 格子大小：从 `cellSize ≈ 2 × queryRadius`（或 `2 × maxEntityDiameter`）开始。这样一次搜索最多触及 `2³ = 8` 个格子。如果格子只有半径的一半宽，最多会触及 `5³ = 125` 个。如果格子大得多，每个桶里就会装着许多离得太远、根本不影响结果的对象。
- 小规模的集合：对于几十个盒子，比如一个房间或界面的一层，遍历数组比使用树更快。遍历树意味着要读取内存中各处的数据，还要处理 CPU 无法预测的分支。

> [!TIP] 两个格子共用一个桶的情况
> 两个相距很远的格子有时会得到相同的数字，落进同一个桶。距离检查会把远处的对象剔除掉。但如果两个格子属于同一次搜索，这就帮不上忙了：对象确实很近，会被报告两次。`queryRadius` 中的格子检查正是为了防止这种情况。桶的数量为对象数的两到四倍，这样的碰撞就很少发生。

---

## 常见错误，以及什么时候不该划分

- 把巨大的对象放进精细的网格。一个 `100 m` 的触发体积放进 `1 m` 的网格，会写入 `100 × 100 × 100 = 1,000,000` 条记录，游戏就会卡死。非常大的体积应该单独放在一个短列表里，并且每次都要单独检测。
- 写成 `int(x / cellSize)` 而不是 `std::floor`。C++ 会向零取整，于是 `[-cellSize, 0)` 和 `[0, +cellSize)` 都变成格子 `0`。沿世界的坐标轴，这个格子里的对象会比其他格子多一倍。
- 扫描与剪枝中沿错误的轴排序。如果你按 `X` 排序，高塔中的所有对象都会互相重叠，又退回到 `O(N²)`。每一帧都应选择对象分布最分散的那个轴。
- 只拉伸 BVH 的盒子。当物体在地图上四处移动时，上层的盒子会不断变大，直到每个节点都覆盖整个关卡。应使用带边距的盒子（胖 AABB），并随着移动旋转树的各个部分。或者把静态对象和动态对象分别放进两棵树里，并在需要时重建各自的树（两级 BVH）。
- 在搜索的东西很少时仍然划分。对于 `20` 个敌人、界面中的 `30` 个判定框，或者竞技射击游戏中的 `16` 名玩家，八叉树或 BVH 都不值得。一个普通的 `std::vector<AABB>` 就能装进 L1 缓存，也就是 CPU 中最快的一级缓存。循环遍历它只需几微秒，而且没有什么需要维护。
