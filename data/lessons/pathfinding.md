## What a textbook A* costs

Take a map of 512×512 cells (262,144 in all) that is divided into rooms, and look for a route between two random cells. Dijkstra's algorithm spreads in every direction and opens about 120,000 cells before it reaches the goal. In our test that took about 50 ms for a single unit.

A* leans toward the goal and opened about 12,000 cells for the same routes. A textbook version in C++, with `std::priority_queue` and `std::unordered_map<Cell, Node>`, still took about 5 ms per search. Roughly ==two thirds of that time was not the search== itself. It went into allocating memory for each cell, looking cells up in the hash map and removing duplicate entries from the queue. The same searches on the flat arrays below took about 1.7 ms. If 300 units get an order at once, the textbook version freezes the game for a second and a half.

> [!NOTE] Where the timings on this page come from
> We compiled the code below (MSVC, `/O2`) and ran it on one thread of a Ryzen 7 5700X. It searched between random cells that can reach each other, on maps of 32-cell rooms joined by doorways unless the text names another map. Trust the ratios more than the milliseconds, and measure your own map.

Four changes bring the cost down:

1. An estimate that fits the grid.
2. A search that allocates no memory.
3. A search that looks at fewer places.
4. One shared field of directions, when many units have the same goal.

---

## An estimate that is never too high

A* always opens the cell with the lowest `f(n) = g(n) + h(n)`. Here `g(n)` is the exact cost of the path from the start to `n`. The heuristic, `h(n)`, estimates the cost that is left from there to the goal.

Two properties of the estimate decide whether the path is the shortest one, and how much work it takes to find it:

1. It is ==admissible== when it is never above the real remaining cost `h*(n)`, written `h(n) <= h*(n)`. A* then returns a shortest path.
2. It is consistent when one step never lowers it by more than that step costs, written `h(n) <= cost(n, n') + h(n')`. The first time that a cell is taken from the open set (the cells that wait to be opened), its `g(n)` is then already the best one. You never have to open a cell twice.

On a grid with eight directions, a straight step costs `D = 1` and a diagonal step `D2 = sqrt(2)`, or `10` and `14` if you prefer whole numbers. Manhattan distance (`dx + dy`) is too high for diagonals, so it is not admissible. Straight-line distance (`sqrt(dx^2 + dy^2)`) is lower than it has to be, so the search opens extra cells. The estimate that is exact on open ground is octile distance:

```text
dx = |x - goalX|
dy = |y - goalY|
h_octile = D * (dx + dy) + (D2 - 2 * D) * min(dx, dy)
```

> [!TIP] A small push breaks ties on open ground
> On open grids, thousands of paths have exactly the same `f = g + h`. Make the estimate a tiny bit larger, as in `f = g + h * (1.0 + 1e-4)`, and the cell that is closer to the goal wins a tie. On an empty 512×512 grid this cut the cells we opened from about 11,700 to 240. With 2% of the cells blocked, it cut them from about 9,000 to 850. In a map full of rooms it saved only about 3%, because walls already break the ties. The price is that a path may now be up to 0.01% longer than the best one. None of our 800 test paths were.

---

## A search that allocates no memory

Three changes took our searches on the 512×512 map from about 5 ms to about 1.7 ms. On a 256×256 map the same code takes about 0.4 ms. The search loop itself allocates nothing:

1. Allocate one flat `Node` array of `width * height` entries before the first search. A cell takes 24 bytes, so 512×512 cells need about 6 MB.
2. Do not clear the array between two searches. Keep a `uint32_t` counter, `gen`, and raise it by one for each search. A cell whose `node.gen` differs from the counter has not been visited yet. ==A single addition resets all 262,144 cells==, where `memset` would have to clear 6 MB of memory.
3. Keep the open cells in a binary min-heap, an array that always has the smallest value at the front. Store each cell's place in the heap as `heapPos`. When the search finds a shorter way to a cell that is already open, it moves that cell up in place, which is called decrease-key. `std::priority_queue` cannot do this, so the textbook version adds the cell a second time.

```cpp
#include <cmath>
#include <cstdint>
#include <vector>
#include <algorithm>

class GridAStar {
public:
    GridAStar(int width, int height)
        : w(width), h(height), nodes(width * height), heap(width * height) {}

    // Returns the cell indices from start to goal. The search loop allocates nothing.
    bool findPath(const uint8_t* blocked, int startIdx, int goalIdx, std::vector<int>& outPath) {
        outPath.clear();
        if (blocked[startIdx] || blocked[goalIdx]) return false;
        if (startIdx == goalIdx) { outPath.push_back(startIdx); return true; }

        // O(1) reset: only memset on uint32 wraparound (~4 billion searches).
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

                // Prevent diagonal corner-cutting between two touching wall tiles.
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
Finds the shortest way through a grid with walls, in eight directions.

1. Keep a list of squares to look at. First comes the one with the smallest sum of two numbers: the way so far, and an estimate of the way that is left. So the search heads for the goal.
2. Take the first square and look at its eight neighbors. Skip walls, and never cut across the corner of a wall.
3. If this is the shortest way to a neighbor so far, note it down, and also where it came from.
4. When the goal comes up, follow these notes back to the start. This is the path.
5. All memory is reserved in advance. Each search has a number, and notes with an old number count as empty, so nothing has to be cleared.
```

---

## Jump point search on a grid

On an open grid where every step costs the same, five steps east and then five steps northeast are exactly as long as any mix of the two. Plain A* spends most of its time on such paths, which differ only in the order of their steps.

==Jump point search== (JPS; Harabor and Grastien, 2011) never puts the cells in between into the queue. From the current cell it looks straight ahead in a direction `(dx, dy)` until one of three things happens:

1. It hits a wall or the edge of the map, and returns nothing.
2. It reaches the goal, and returns the goal.
3. It reaches a cell at the corner of an obstacle, where a shortest path to a neighboring cell has to lead through this one. That neighbor is called forced. The cell at the corner is a jump point, and it alone goes into the queue.

When it looks along a diagonal `(dx, dy)`, each step also looks along the two straight directions `(dx, 0)` and `(0, dy)`. If one of them finds the goal or a forced neighbor, the cell on the diagonal is a jump point too.

On open maps where every step costs the same, JPS puts only a small share of the cells into the queue and still returns a shortest path. In Harabor and Grastien's tests on maps from Baldur's Gate and Dragon Age it finished 25 to 30 times sooner than plain A*.

> [!WARNING] Every step has to cost the same
> JPS skips cells without looking at them, so it goes wrong on ground with different costs, such as roads at `0.5` and swamps at `3.0`. There, use A* on flat arrays, a search that plans over whole areas first (`HPA*`), or a navigation mesh. The rules in the 2011 paper also allow a diagonal step past the corner of a wall. If you forbid that, as the code above does, you need the version of the forced-neighbor rules made for it.

---

## Straight paths on a navigation mesh

In a 3D level with several floors, bridges and curved walls, a grid takes a lot of memory, and units walk in 45° steps. Most 3D engines turn the ground into a navigation mesh instead. It is a set of convex polygons (shapes without dents) that covers everything a unit can walk on. Recast and Detour are two libraries for this.

A* has little to do on these polygons, because an open floor that takes thousands of grid cells becomes a handful of polygons. The result is a ==corridor==: a row of polygons, and the edges `(left_i, right_i)` between them that the unit has to cross. Such an edge is called a portal. A line through the centers of the polygons would zigzag.

To pull the path straight, like a string through the corridor, run the ==funnel algorithm== that Mikko Mononen published as the Simple Stupid Funnel Algorithm. It stands at a point, the apex, which is the start of the path at first. From there it keeps a left and a right limit that each new portal can narrow. When one limit crosses the other, the path has to bend at that corner, which becomes the new apex:

```text
                portalLeft[i]
               /
    apex ─────/─────── (funnel narrows as long as new left/right stay inside)
              \
               \
                portalRight[i]

  If newRight crosses past portalLeft:
    -> emit portalLeft as a path corner
    -> move apex = portalLeft, restart funnel from leftIndex
```

The result is the shortest path inside that corridor. We checked the code below against a brute-force search on 20,000 random corridors, and every length matched. It usually takes one pass over the portals, plus a restart from each corner it adds. When two portals share a corner, the path can hold that corner twice, so skip a point that equals the one before it.

Check the direction of your axes before you use the code. `triArea2(a, b, c) <= 0` means that `c` lies to the right of the line from `a` to `b`, or on it, when X points right and Y points up. If Y points down, as on a screen, swap `left` and `right` when you fill the portals.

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

// Portals must include {start, start} as portals[0] and {goal, goal} as portals.back().
// Left/right are ordered looking forward from start toward goal (+X right, +Y up).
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

        // 1. Try tightening the right side of the funnel (triArea2 >= 0 means tighter/inward).
        if (triArea2(apex, portalRight, right) >= 0.0f) {
            if (vequal(apex, portalRight) || triArea2(apex, portalLeft, right) < 0.0f) {
                portalRight = right;
                rightIdx = i;
            } else {
                // Right crossed over left, so portalLeft is a corner of the path.
                path.push_back(portalLeft);
                apex = portalLeft;
                apexIdx = leftIdx;
                portalLeft = apex;
                portalRight = apex;
                leftIdx = apexIdx;
                rightIdx = apexIdx;
                i = apexIdx; // Restart scan from the corner portal
                continue;
            }
        }

        // 2. Try tightening the left side of the funnel (triArea2 <= 0 means tighter/inward).
        if (triArea2(apex, portalLeft, left) <= 0.0f) {
            if (vequal(apex, portalLeft) || triArea2(apex, portalRight, left) > 0.0f) {
                portalLeft = left;
                leftIdx = i;
            } else {
                // Left crossed over right, so portalRight is a corner of the path.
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
Pulls a path tight, like a string through a row of doorways.

1. The search gave a row of doorways from the start to the goal. Each one has a left and a right post.
2. Stand at the start, and look through the next doorway. The view between its posts is a funnel. Each doorway behind it can make the funnel narrower, but never wider.
3. If a doorway lies completely to one side of the funnel, the string has to bend around a post. This post is a corner of the path, and everything starts again from there.
4. At the end, add the goal.
```

---

## One flow field for many units

When 500 zombies chase the player, or 400 tanks drive to the same gate, a separate A* search for each of them does nearly the same work hundreds of times.

A ==flow field== turns the search around:

1. Run one Dijkstra search backward, from the goal over the whole grid. In `dist[cell]`, store what it costs to get from that cell to the goal. This happens once, however many units there are.
2. For each cell, store an arrow `flow[cell]` that points to the neighbor with the lowest `dist`. For smoother steering, use the slope of `dist` instead: `(dist[x-1,y] - dist[x+1,y], dist[x,y-1] - dist[x,y+1])`.
3. Every unit reads `flow[agentCell]`, which is one array lookup.

### How many units it takes

Let `C_astar` be the average cost of one A* search on flat arrays on a 256×256 map, about 0.4 ms in our rooms. Let `C_ff` be the cost of one flow field for the whole map. That is Dijkstra with a binary heap over 65,536 cells and then the arrows, about 5 ms. Reading an arrow costs next to nothing:

```text
Total A* cost(N)   = N * C_astar = N * 0.4 ms
Total FlowField(N) = C_ff        = 5 ms

Break-even N* = C_ff / C_astar = 5 / 0.4 ≈ 13 agents sharing one goal
```

| Units with one goal (256×256 grid) | A* for each unit | One shared flow field | Faster |
| --- | --- | --- | --- |
| 5 | 2 ms | 5 ms | A*, 2.5 times as fast |
| 13 | 5 ms | 5 ms | About equal |
| 100 | 40 ms | 5 ms | The field, 8 times as fast |
| 500 | 200 ms | 5 ms | The field, 40 times as fast |

At 60 frames a second a frame lasts 16.7 ms, so 100 separate searches take more than two whole frames.

The break-even point moves with the map. On an empty 256×256 grid one A* search took only 0.02 ms, so the field would need about 250 units to pay for itself. If every step costs the same, a plain breadth-first search in four directions builds the field in about 1 ms, and three units are enough.

A field of 256×256 cells stores `int8_t dx, dy`, 2 bytes per cell, which makes 128 KB. The fields of the last 16 goals fit in 2 MB.

---

## What goes wrong

- Diagonal steps that cut corners. Before a step to `(cx + 1, cy + 1)`, always test both cells beside the diagonal, `(cx + 1, cy)` and `(cx, cy + 1)`. If you allow the step while one of them is blocked, ==units walk through the corner of a wall==, and even between two walls that touch.
- Left and right swapped at a portal. One swapped portal flips the sign of the `triArea2` test, and the unit walks back to the wall or misses the doorway. Test every portal while you build the list, from the center of the polygon that the unit leaves: `triArea2(center, right, left) >= 0`.
- A weight on the estimate that nobody chose on purpose, such as `h * 2.0`. A* then opens fewer cells, but a path can cost up to twice the best one, and units take odd detours around U-shaped walls. Use a weight only where a longer path is acceptable.
- A flow field that is rebuilt on every frame. When the player moves 20 cm, the goal is usually still in the same cell, and the field stays the same. Rebuild it when the goal enters another cell, or 5 to 10 times a second. Add local steering, so that units keep out of each other's way.
