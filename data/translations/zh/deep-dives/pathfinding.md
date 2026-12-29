## 教科书式 A* 的代价

取一张 512×512 的地图（共 262,144 个格子），它被划分成若干个房间，然后在其中两个随机格子之间寻找路线。Dijkstra 算法会向各个方向扩散，在到达目标之前要展开大约 120,000 个格子。在我们的测试中，单个单位的这次搜索大约花了 50 ms。

A* 会朝目标方向倾斜，对于同样的路线只展开了大约 12,000 个格子。用 `std::priority_queue` 和 `std::unordered_map<Cell, Node>` 写成的 C++ 教科书版本，每次搜索仍然要约 5 ms。这段时间里大约有三分之二并不是在搜索本身，而是花在了为每个格子分配内存、在哈希表中查找格子，以及从队列里去掉重复项上。在下面的平面数组上做同样的搜索，大约需要 1.7 ms。如果 300 个单位同时接到命令，教科书版本会让游戏冻结一秒半。

> [!NOTE] 本页计时数据的来源
> 我们用 MSVC（`/O2`）编译了下面的代码，并在一颗 Ryzen 7 5700X 的单个线程上运行。搜索的是彼此可达的随机格子，地图由通过门口相连的 32 格房间组成，除非正文另有说明。应更相信比值而不是毫秒数，并在你自己的地图上测量。

有四项改动可以降低这笔开销：

1. 一个与网格相匹配的估计函数。
2. 一个搜索过程中不分配内存的实现。
3. 一个检查位置更少的搜索。
4. 当许多单位有相同目标时，共用一个方向场。

---

## 一个从不高估的估计值

A* 总是展开 `f(n) = g(n) + h(n)` 最小的格子。这里 `g(n)` 是从起点到 `n` 的路径的精确代价。启发函数 `h(n)` 则估计从 `n` 到目标还剩下的代价。

估计值的两个性质决定了找到的路径是否最短，以及找到它需要多少工作量：

1. 当它从不超过真实的剩余代价 `h*(n)` 时，它是==可采纳的（admissible）==，写作 `h(n) <= h*(n)`。此时 A* 返回的是最短路径。
2. 当一步不会把它降低超过这一步的代价时，它是==一致的（consistent）==，写作 `h(n) <= cost(n, n') + h(n')`。这时，一个格子第一次从开放集（即等待被展开的格子）中取出时，它的 `g(n)` 就已经是最优的。你永远不必展开同一个格子两次。

在八方向网格上，直线一步的代价是 `D = 1`，斜线一步的代价是 `D2 = sqrt(2)`；如果你更喜欢整数，则分别是 `10` 和 `14`。曼哈顿距离（`dx + dy`）对于斜线来说估计过高，因此它不是可采纳的。直线距离（`sqrt(dx^2 + dy^2)`）又比它应当的值低，因此搜索会多展开一些格子。在开阔地面上恰好精确的估计是八分距离（octile distance）：

```text
dx = |x - goalX|
dy = |y - goalY|
h_octile = D * (dx + dy) + (D2 - 2 * D) * min(dx, dy)
```

> [!TIP] 一点小小的推动可以在开阔地面上打破平局
> 在开阔的网格上，成千上万条路径的 `f = g + h` 完全相同。把估计值稍微放大一点，例如 `f = g + h * (1.0 + 1e-4)`，那么离目标更近的格子就会在平局中胜出。在一张空白的 512×512 网格上，这把展开的格子数从大约 11,700 降到了 240。当 2% 的格子被阻挡时，它把数量从大约 9,000 降到了 850。在一张满是房间的地图上，它只节省了大约 3%，因为墙壁本来就已经打破了平局。代价是路径可能比最优的那条长出至多 0.01%。我们的 800 条测试路径中，没有一条因此变长。

---

## 一个不分配内存的搜索

三项改动把我们在 512×512 地图上的搜索从大约 5 ms 降到了大约 1.7 ms。在 256×256 的地图上，同样的代码大约需要 0.4 ms。搜索循环本身不分配任何内存：

1. 在第一次搜索之前，分配一个包含 `width * height` 项的平面 `Node` 数组。每个格子占 24 字节，因此 512×512 个格子大约需要 6 MB。
2. 两次搜索之间不清空这个数组。保留一个 `uint32_t` 计数器 `gen`，每次搜索加一。`node.gen` 与计数器不同的格子，说明还没有被访问过。一次加法就能重置全部 262,144 个格子，而 `memset` 则必须清零 6 MB 的内存。
3. 把开放的格子保存在一个二叉最小堆中，即一个总是把最小值放在最前面的数组。把每个格子在堆中的位置记为 `heapPos`。当搜索发现通往一个已经打开的格子有更短的路径时，它会就地把这个格子往上调整，这称为 decrease-key 操作。`std::priority_queue` 做不到这一点，所以教科书版本会把这个格子再加入一次。

```cpp
#include <cmath>
#include <cstdint>
#include <vector>
#include <algorithm>

class GridAStar {
public:
    GridAStar(int width, int height)
        : w(width), h(height), nodes(width * height), heap(width * height) {}

    // 返回从起点到终点的格子索引。搜索循环不分配任何内存。
    bool findPath(const uint8_t* blocked, int startIdx, int goalIdx, std::vector<int>& outPath) {
        outPath.clear();
        if (blocked[startIdx] || blocked[goalIdx]) return false;
        if (startIdx == goalIdx) { outPath.push_back(startIdx); return true; }

        // O(1) 重置：只有在 uint32 回绕时（约 40 亿次搜索）才会 memset。
        if (++gen == 0) {
            for (auto& n : nodes) n.gen = 0;
            gen = 1;
        }
        heapSize = 0;

        int gx = goalIdx % w, gy = goalIdx / w;
        auto octile = [&](int idx) -> float {
            float dx = static_cast<float>(std::abs((idx % w) - gx));
            float dy = static_cast<float>(std::abs((idx / w) - gy));
            constexpr float D2_MINUS_2D = 1.41421356f - 2.0f;
            return (dx + dy + D2_MINUS_2D * std::min(dx, dy)) * 1.0001f;
        };

        auto& start = nodes[startIdx];
        start.gen = gen;
        start.g = 0.0f;
        start.f = octile(startIdx);
        start.parent = -1;
        start.closed = 0;
        start.heapPos = -1;
        heapPush(startIdx);

        static constexpr int DX[8] = { 1, -1,  0,  0,  1,  1, -1, -1 };
        static constexpr int DY[8] = { 0,  0,  1, -1,  1, -1,  1, -1 };
        static constexpr float COST[8] = {
            1.0f, 1.0f, 1.0f, 1.0f,
            1.41421356f, 1.41421356f, 1.41421356f, 1.41421356f
        };

        while (heapSize > 0) {
            int cur = heapPop();
            if (cur == goalIdx) {
                for (int c = goalIdx; c != -1; c = nodes[c].parent) outPath.push_back(c);
                std::reverse(outPath.begin(), outPath.end());
                return true;
            }
            nodes[cur].closed = 1;
            int cx = cur % w, cy = cur / w;

            for (int d = 0; d < 8; ++d) {
                int nx = cx + DX[d], ny = cy + DY[d];
                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                int next = ny * w + nx;
                if (blocked[next]) continue;

                // 防止斜向穿过两块相接的墙角。
                if (d >= 4 && (blocked[cy * w + nx] || blocked[ny * w + cx])) continue;

                auto& nn = nodes[next];
                float newG = nodes[cur].g + COST[d];

                if (nn.gen != gen) {
                    nn.gen = gen;
                    nn.g = newG;
                    nn.f = newG + octile(next);
                    nn.parent = cur;
                    nn.closed = 0;
                    nn.heapPos = -1;
                    heapPush(next);
                } else if (!nn.closed && newG < nn.g) {
                    nn.g = newG;
                    nn.f = newG + octile(next);
                    nn.parent = cur;
                    siftUp(nn.heapPos);
                }
            }
        }
        return false;
    }

private:
    struct Node {
        float    g = 0.0f;
        float    f = 0.0f;
        int32_t  parent = -1;
        int32_t  heapPos = -1;
        uint32_t gen = 0;
        uint8_t  closed = 0;
    };

    int w, h;
    uint32_t gen = 0;
    int heapSize = 0;
    std::vector<Node> nodes;
    std::vector<int>  heap;

    void heapPush(int cell) {
        int pos = heapSize++;
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
        siftUp(pos);
    }

    int heapPop() {
        int top = heap[0];
        nodes[top].heapPos = -1;
        int last = heap[--heapSize];
        if (heapSize > 0) {
            heap[0] = last;
            nodes[last].heapPos = 0;
            siftDown(0);
        }
        return top;
    }

    void siftUp(int pos) {
        int cell = heap[pos];
        float f = nodes[cell].f;
        while (pos > 0) {
            int parentPos = (pos - 1) >> 1;
            int parentCell = heap[parentPos];
            if (nodes[parentCell].f <= f) break;
            heap[pos] = parentCell;
            nodes[parentCell].heapPos = pos;
            pos = parentPos;
        }
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
    }

    void siftDown(int pos) {
        int cell = heap[pos];
        float f = nodes[cell].f;
        while (true) {
            int left = (pos << 1) + 1;
            if (left >= heapSize) break;
            int smallest = left;
            int right = left + 1;
            if (right < heapSize && nodes[heap[right]].f < nodes[heap[left]].f) {
                smallest = right;
            }
            if (f <= nodes[heap[smallest]].f) break;
            heap[pos] = heap[smallest];
            nodes[heap[pos]].heapPos = pos;
            pos = smallest;
        }
        heap[pos] = cell;
        nodes[cell].heapPos = pos;
    }
};
```
```plain
在一张有墙的网格上，沿八个方向找出最短的路线。

1. 保留一个待查看的方块列表。排在最前面的，是两个数之和最小的方块：一个是到目前为止走过的路，另一个是剩下路程的估计。于是搜索会朝着目标前进。
2. 取出第一个方块，查看它的八个邻居。跳过墙壁，并且绝不斜着切过墙角。
3. 如果这是目前通往某个邻居的最短路，就记下它，以及它是从哪里来的。
4. 目标出现时，沿着这些记录一路回溯到起点。这就是路径。
5. 所有内存都是预先保留的。每次搜索都有一个编号，编号旧的记录被视为空，因此什么都不用清空。
```

---

## 网格上的跳点搜索

在一张开阔的网格上，如果每一步的代价都相同，那么先向东走五步再向东北走五步，长度与这两种步的任意组合完全相同。普通的 A* 大部分时间都花在这类路径上，而它们之间只是步的顺序不同。

==跳点搜索（Jump point search，JPS；Harabor 和 Grastien，2011）==从不把中间的格子放进队列。从当前格子出发，它沿方向 `(dx, dy)` 直线向前看，直到出现以下三种情况之一：

1. 撞上墙壁或地图边缘，于是什么也不返回。
2. 到达目标，于是返回目标。
3. 到达一个障碍物的墙角格子，而通往某个相邻格子的最短路径必须经过这里。那个相邻格子称为强制邻居（forced）。这个墙角格子就是一个跳点，只有它会被放进队列。

当它沿着对角线 `(dx, dy)` 查看时，每一步还会沿两个直线方向 `(dx, 0)` 和 `(0, dy)` 查看。如果其中任何一个方向找到了目标或某个强制邻居，那么对角线上的这个格子也是跳点。

在每一步代价都相同的开阔地图上，JPS 只把很小一部分格子放进队列，却仍然能返回最短路径。在 Harabor 和 Grastien 对《Baldur's Gate》和《Dragon Age》地图的测试中，它比普通的 A* 快了 25 到 30 倍。

> [!WARNING] 每一步的代价必须相同
> JPS 会跳过一些格子而不去查看它们，因此在代价不同的地面上会出错，例如代价为 `0.5` 的道路和代价为 `3.0` 的沼泽。在这种情况下，应使用平面数组上的 A*、先在整个区域上做规划的搜索（`HPA*`），或者导航网格。2011 年论文中的规则还允许斜着越过墙角。如果像上面的代码那样禁止这样做，就需要为此而写的强制邻居规则版本。

---

## 导航网格上的直线路径

在一个有多层楼、桥梁和弯曲墙壁的三维关卡中，网格会占用大量内存，而且单位只能按 45° 的步子行走。因此，大多数三维引擎会把地面转换为导航网格。它是一组凸多边形（没有凹陷的形状），覆盖了单位能够行走的所有地方。Recast 和 Detour 是完成这件事的两个库。

在这些多边形上，A* 要做的事情很少，因为一块需要数千个网格格子的开阔地面，在这里只是少数几个多边形。结果是一条走廊：一排多边形，以及它们之间单位必须穿越的边 `(left_i, right_i)`。这样的边称为门户（portal）。如果把路线连接各多边形的中心，就会得到锯齿形的折线。

要把路径拉直，就像把一根绳子拉过走廊一样，就需要运行 Mikko Mononen 发表的 Simple Stupid Funnel Algorithm（简单漏斗算法）。它站在一个点上，即顶点（apex），起初就是路径的起点。从这里开始，它保持一个左边界和一个右边界，每一个新的门户都可能使它们收窄。当一条边界越过另一条边界时，路径必须在那个拐角处转弯，而这个拐角就成为新的顶点：

```text
                portalLeft[i]
               /
    apex ─────/─────── （只要新的左右边界仍在范围之内，漏斗就会收窄）
              \
               \
                portalRight[i]

  如果 newRight 越过了 portalLeft：
    -> 将 portalLeft 作为路径拐角输出
    -> 令 apex = portalLeft，从 leftIndex 重新开始漏斗
```

结果就是这条走廊内部的最短路径。我们把下面的代码与在 20,000 条随机走廊上的暴力搜索做了对比，每一条的长度都一致。它通常只需要遍历一遍门户，并且在每个新增的拐角处重新开始。当两个门户共享一个角时，路径可能会包含这个角两次，因此应跳过与前一个点相同的点。

在使用代码之前，请检查你的坐标轴方向。当 X 指向右、Y 指向上时，`triArea2(a, b, c) <= 0` 表示 `c` 位于从 `a` 到 `b` 的直线右侧，或者正好在线上。如果 Y 朝下（如屏幕坐标），在填充门户时就要交换 `left` 与 `right`。

```cpp
#include <vector>
#include <cmath>

struct Vec2 { float x, y; };
struct Portal { Vec2 left, right; };

inline float triArea2(Vec2 a, Vec2 b, Vec2 c) {
    return (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
}

inline bool vequal(Vec2 a, Vec2 b) {
    float dx = a.x - b.x, dy = a.y - b.y;
    return (dx * dx + dy * dy) < 1e-10f;
}

// portals[0] 必须是 {start, start}，portals.back() 必须是 {goal, goal}。
// left/right 是从 start 朝 goal 向前看时的左右（+X 指向右，+Y 指向上）。
std::vector<Vec2> stringPull(const std::vector<Portal>& portals) {
    std::vector<Vec2> path;
    if (portals.empty()) return path;

    Vec2 apex        = portals[0].left;
    Vec2 portalLeft  = portals[0].left;
    Vec2 portalRight = portals[0].right;
    int  apexIdx = 0, leftIdx = 0, rightIdx = 0;

    path.push_back(apex);

    for (int i = 1; i < static_cast<int>(portals.size()); ++i) {
        Vec2 left  = portals[i].left;
        Vec2 right = portals[i].right;

        // 1. 尝试收紧漏斗的右边（triArea2 >= 0 表示更紧、向内收）。
        if (triArea2(apex, portalRight, right) >= 0.0f) {
            if (vequal(apex, portalRight) || triArea2(apex, portalLeft, right) < 0.0f) {
                portalRight = right;
                rightIdx = i;
            } else {
                // 右边越过了左边，所以 portalLeft 是路径的一个拐角。
                path.push_back(portalLeft);
                apex = portalLeft;
                apexIdx = leftIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx; // 从拐角门户处重新开始扫描
                continue;
            }
        }

        // 2. 尝试收紧漏斗的左边（triArea2 <= 0 表示更紧、向内收）。
        if (triArea2(apex, portalLeft, left) <= 0.0f) {
            if (vequal(apex, portalLeft) || triArea2(apex, portalRight, left) > 0.0f) {
                portalLeft = left;
                leftIdx = i;
            } else {
                // 左边越过了右边，所以 portalRight 是路径的一个拐角。
                path.push_back(portalRight);
                apex = portalRight;
                apexIdx = rightIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx;
                continue;
            }
        }
    }

    if (!vequal(path.back(), portals.back().left)) {
        path.push_back(portals.back().left);
    }
    return path;
}
```
```plain
把路径拉紧，就像把一根绳子穿过一排门口。

1. 搜索给出了从起点到终点的一排门口。每个门口都有左门柱和右门柱。
2. 站在起点，透过下一个门口看过去。两根门柱之间的视野就是一个漏斗。身后的每个门口都可能让漏斗变窄，但永远不会变宽。
3. 如果某个门口完全位于漏斗的一侧，绳子就必须绕过一根门柱。这根门柱就是路径的一个拐角，然后一切从那里重新开始。
4. 最后，加上终点。
```

---

## 多个单位共用一个流场

当 500 个僵尸追逐玩家，或 400 辆坦克开往同一扇门时，为每个单位各自做一次 A* 搜索，几乎是在重复做同一件工作几百次。

==流场（flow field）==把搜索反过来做：

1. 从目标出发，在整张网格上做一次反向的 Dijkstra 搜索。在 `dist[cell]` 中，保存从该格子走到目标的代价。无论有多少单位，这一步只做一次。
2. 对每个格子，保存一个箭头 `flow[cell]`，指向 `dist` 最小的邻居。若想让转向更平滑，可以改用 `dist` 的斜率：`(dist[x-1,y] - dist[x+1,y], dist[x,y-1] - dist[x,y+1])`。
3. 每个单位读取 `flow[agentCell]`，这只是一次数组查找。

### 需要多少个单位

设 `C_astar` 为在 256×256 的平面数组地图上，一次 A* 搜索的平均代价，在我们的房间地图上大约是 0.4 ms。设 `C_ff` 为为整张地图构建一次流场的代价，即在 65,536 个格子上用二叉堆做 Dijkstra，再加上箭头，大约 5 ms。读取一个箭头的代价几乎为零：

```text
A* 总代价(N)     = N * C_astar = N * 0.4 ms
流场总代价(N)    = C_ff        = 5 ms

盈亏平衡点 N* = C_ff / C_astar = 5 / 0.4 ≈ 13 个共享同一目标的单位
```

| 同一目标的单位数（256×256 网格） | 每个单位一次 A* | 一个共享流场 | 更快的方法 |
| --- | --- | --- | --- |
| 5 | 2 ms | 5 ms | A*，快 2.5 倍 |
| 13 | 5 ms | 5 ms | 基本持平 |
| 100 | 40 ms | 5 ms | 流场，快 8 倍 |
| 500 | 200 ms | 5 ms | 流场，快 40 倍 |

每秒 60 帧时，一帧持续 16.7 ms，因此 100 次单独搜索要占用两帧多的时间。

盈亏平衡点会随地图而变。在一张空的 256×256 网格上，一次 A* 搜索只需 0.02 ms，因此流场需要大约 250 个单位才能收回成本。如果每一步的代价都相同，那么一个四方向的普通广度优先搜索大约 1 ms 就能建好流场，三个单位就足够了。

一个 256×256 的流场用 `int8_t dx, dy` 存储，每个格子 2 字节，总共 128 KB。最近 16 个目标的流场可以装进 2 MB。

---

## 可能出什么问题

- 斜向移动时切角。在向 `(cx + 1, cy + 1)` 移动之前，一定要检查对角线两侧的两个格子 `(cx + 1, cy)` 和 `(cx, cy + 1)`。如果允许在其中一个被阻挡时移动，单位就会穿过墙角，甚至穿过两堵相接的墙之间的缝隙。
- 门口的左右搞反。一个搞反的门口会让 `triArea2` 测试的符号翻转，单位会走回墙边，或者错过门口。应在构建列表时检验每个门口，从单位离开的那个多边形的中心出发：`triArea2(center, right, left) >= 0`。
- 估计值上有人没有刻意选择的权重，比如 `h * 2.0`。这样 A* 确实会展开更少的格子，但路径的代价可能达到最优解的两倍，单位也会绕 U 形墙走奇怪的弯路。只有在可以接受更长路径的地方才使用权重。
- 每一帧都重建流场。玩家移动 20 cm 时，目标通常仍在同一个格子里，流场也保持不变。应在目标进入另一个格子时重建，或者每秒重建 5 到 10 次。再加上局部转向，让单位彼此避开。
