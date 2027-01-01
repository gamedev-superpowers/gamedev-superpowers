## Why checking every pair stops working

Compare every object with every other one (`for i in 0..N: for j in i+1..N`), and you get `N · (N - 1) / 2` pairs. That number grows with the square of `N`, which is written `O(N²)`. In a frame of `16.67 ms` it looks like this:

- `N = 50` objects: `1,225` distance checks in 9 µs, faster than building any structure.
- `N = 500` objects: `124,750` checks in 0.45 ms. That still works.
- `N = 5,000` objects: `12,497,500` checks in 26 ms. At 60 fps, they alone take longer than the frame.
- `N = 50,000` objects: `1.25 billion` checks, a hundred times as many again.

These were timed in JavaScript with Node 24, on one core of a Ryzen 7 5700X. C++ is faster, but the time grows in the same way.

==Spatial partitioning== ==removes the pairs that are far apart== before the game looks at any exact shape. Two things can go wrong. The structure may not suit the way your objects are spread out. Or every cell has a list of its own, and the program spends its time on allocating memory and on waiting for it.

---

## Which structure suits which game

The structures differ in three things: what it costs to keep them up to date, how they handle objects of different sizes, and how well their data fits into the cache. The cache is the small, fast memory inside the CPU.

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

An AABB (axis-aligned bounding box) is an upright box around an object, and it does not turn with the object. A ==BVH== (bounding volume hierarchy) is a tree of such boxes.

| Structure | Rebuild or update | Search near a point or along a ray | Huge and tiny objects together | Good for |
| --- | --- | --- | --- | --- |
| Plain array, every pair | None | `O(N)` | Yes | Up to a few hundred objects |
| Spatial hash grid | `O(N)` | `O(1)` for a small area, poor for long rays | No, a giant object fills many cells | Objects of one size: flocks, bullets, crowds, fluid particles |
| Sweep and prune (SAP) | `O(N)` when objects move little, `O(N log N)` when they jump around | Finds all pairs quickly, weak for a single point | Partly | Objects that move little per step, except in tall stacks |
| Quadtree or octree | `O(N log N)` | `O(log N)` | Partly, because of objects on a border | Parts of a 2D terrain, voxel worlds with a lot of empty space |
| BVH (AABB tree) | `O(N log N)` to build, `O(log N)` per update | `O(log N)`, the best for rays | Yes | Physics engines and ray tracing (Box2D, Jolt, Bullet) |

Quadtrees and octrees have a weak spot. An object that lies on the line where the first cell is split `(x = 0)` fits into none of the smaller cells. It stays at the root of the tree, and every search in the whole world has to test it. A BVH ==splits up the objects and leaves the space alone==, so each object is in exactly one leaf, wherever it lies.

---

## A hash grid that allocates no memory per frame

A grid over a large world has too many cells to store them all. A ==spatial hash== turns the coordinates of a cell into a number, and that number is its place in a table of a fixed size. Such a place is called a bucket.

When all objects have about the same size, as bullets, particles or people in a crowd do, the version below is hard to beat. It counts the objects in each bucket and then writes them into one array, bucket after bucket (a counting sort). ==Nothing is allocated==, there are no pointers to follow, and memory is read in order:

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
Finds everything near a point without looking at everything. The world is cut into cubes, and each thing goes on the shelf of its cube.

1. Work out the shelf of each thing from its position, and count how many things each shelf gets.
2. These counts say where each shelf begins in one long row.
3. Put each thing in its place in the row. All of this happens anew in every frame.
4. To search, visit only the cubes that the search area touches. Check the exact distance to what lies there.
5. Several cubes can share a shelf. So a thing counts only when you meet it in its own cube. Otherwise it could be found twice.
```

A scene with very different sizes, such as a `50 m` dragon next to `0.1 m` coins, needs a BVH instead, and so do long rays. A CPU always loads a whole cache line of 64 bytes. With nodes of 32 bytes, it gets two of them in one read:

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
One box of the tree takes 32 bytes. A processor loads memory in pieces of 64 bytes, so it gets two boxes at once. One number does two jobs to save space: in a box that holds objects it says where they start, and in a box that holds boxes it says where those are.
```

The right child always comes directly after the left one (`right = left + 1`), so one index is enough for both. They only share a cache line if each pair starts on a 64-byte boundary. Align the array to 64 bytes and leave the slot after the root empty.

---

## Measured times

Every object looks for its neighbors within a radius of 1, about 7 of them, in cells of 2. Same machine as above, best of several runs:

| Objects | Every pair | Map with a list per cell | `FlatSpatialHash` | Its rebuild alone |
| --- | --- | --- | --- | --- |
| 50 | 0.009 ms | 0.073 ms | 0.015 ms | 0.001 ms |
| 500 | 0.45 ms | 0.62 ms | 0.44 ms | 0.007 ms |
| 1,000 | 1.0 ms | 1.4 ms | 0.69 ms | 0.012 ms |
| 5,000 | 26 ms | 7.2 ms | 4.7 ms | 0.09 ms |
| 10,000 | 108 ms | 26 ms | 17 ms | 0.2 ms |

The rebuild is the cheap part, so ==rebuild the grid from scratch on every step==.

- Cell size: start with `cellSize ≈ 2 × queryRadius` (or `2 × maxEntityDiameter`). A search then touches at most `2³ = 8` cells. With cells half as wide as the radius it is up to `5³ = 125`. With much larger cells, each bucket holds many objects that are too far away to matter.
- Small sets: for a few dozen boxes, such as one room or a layer of the interface, a plain loop over an array is faster than a tree. Walking a tree means reading from places all over memory, and branches that the CPU cannot predict.

> [!TIP] When two cells share a bucket
> Two distant cells sometimes get the same number and land in the same bucket. The distance check throws out the objects that are far away. It cannot help when both cells belong to the same search: the object really is close, and it would be reported twice. The cell check in `queryRadius` prevents that. A table with two to four times as many buckets as objects keeps such collisions rare.

---

## Common mistakes, and when not to partition

- Putting a giant object into a fine grid. A trigger volume of `100 m` in a grid of `1 m` writes `100 × 100 × 100 = 1,000,000` entries, and the game freezes. Keep very large volumes in a short list of their own and test them every time.
- Writing `int(x / cellSize)` in place of `std::floor`. C++ then rounds toward zero, so `[-cellSize, 0)` and `[0, +cellSize)` both become cell `0`. Along the axes of the world, that cell holds twice as many objects as the others.
- Sorting along the wrong axis in sweep and prune. If you sort by `X`, all objects in a tower overlap, and you are back at `O(N²)`. In each frame, pick the axis along which the objects are spread out the most.
- Only stretching the boxes of a BVH. When bodies move across the map, the boxes above them grow until every node covers the whole level. Use boxes with a margin (fat AABBs) and rotate parts of the tree as you go. Or keep static and moving objects in two trees and rebuild each when it needs it (a two-level BVH).
- Partitioning when there is little to search. An octree or BVH ==is not worth it== for `20` enemies, `30` hitboxes in the interface or `16` players in an arena shooter. A plain `std::vector<AABB>` fits into the L1 cache, the fastest one in the CPU. A loop over it takes microseconds, and there is nothing to maintain.
