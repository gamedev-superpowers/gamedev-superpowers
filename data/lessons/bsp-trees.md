## Why sorting walls by distance fails

Before graphics cards had a depth buffer, the processor had to work out which wall hides which.

The simplest way is the ==painter's algorithm==. Sort the walls by the distance to their midpoints and draw them from far to near, so that near walls cover far ones. It goes wrong in two ways:

1. A long wall defeats the sorting. Its midpoint can be 20 meters away while one end of it passes right in front of a short pillar 5 meters away. The wall counts as the farther of the two, so it is painted first, and the pillar is painted on top of the wall that should hide it.
2. Most of the painting is wasted. DOOM drew 320×200 pixels on a 486 processor in 1993, which is 64,000 pixels. With four layers of walls behind one another, the painter's algorithm writes 256,000 textured pixels to fill those 64,000.

A ==binary space partition==, or BSP tree, solves both by doing the sorting before the game ships.

---

## Cutting space in two

Every line on a flat map, and every plane in 3D, cuts space into two halves. The sign of one dot product says in which half a point lies:

```text
                Front:  dot(n, p) - d > 0
      ─────────────────────────────────────────  plane (n, d)
                Back:   dot(n, p) - d < 0
```

Pick one wall as the splitter. The plane it lies in divides the level, and every other wall is compared with it:

- A wall entirely in front goes into the `front` subtree.
- A wall entirely behind goes into the `back` subtree.
- A wall that crosses the plane is cut in two at that point, and each piece goes to its own side.

Repeat this in each half. The areas that are left at the end are the leaves of the tree. Every leaf is convex, so no wall in it can hide another.

When the game runs, the tree gives the order for any camera position `cam`. At each node, evaluate `side = dot(node.n, cam) - node.d` to see on which side the camera stands:

- Everything in the near subtree lies in front of everything in the far subtree, along every ray from `cam`.
- Visit the near subtree, then the walls on the plane itself, then the far subtree, and you get every wall in exact order from front to back. ==Nothing is sorted while the game runs==, and no depth buffer is needed.

---

## Building the tree offline

A bad splitter multiplies the walls. If its line runs through the middle of the map, every wall it crosses is cut in two, and later splitters cut the pieces again.

So map compilers such as `bsp` and `qbsp` give every candidate a score, and a split ==costs much more than an uneven tree==:

```cpp
struct Vec2 { float x, y; };
struct Seg  { Vec2 a, b; int id; };

static constexpr float EPS = 1e-4f;

// Signed distance from point p to directed line a -> b.
float sideOf(const Seg& plane, Vec2 p) {
    float dx = plane.b.x - plane.a.x;
    float dy = plane.b.y - plane.a.y;
    float cross = dx * (p.y - plane.a.y) - dy * (p.x - plane.a.x);
    return cross / std::sqrt(dx * dx + dy * dy); // without this, EPS would depend on wall length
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
        // Splits create permanent geometry; imbalance only adds a few pointer hops.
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
Picks the wall that divides the level in two. A wall whose line cuts through other walls is a bad choice, because each of those has to be split into two pieces.

1. Take one wall after another, and imagine that it goes on forever in both directions.
2. Count how many other walls lie in front of this line, how many behind it, and how many it would cut.
3. Give 8 points for each cut, and 1 point for each wall that one side has more than the other. A cut counts more, because it adds a wall for good.
4. The wall with the fewest points wins.
```

> [!NOTE] Use the same tolerance everywhere
> Every `classify` and `split` call has to use the same tolerance, `[-EPS, +EPS]`. If one pass calls a corner that almost touches the plane `FRONT` and the next calls it `ON_PLANE`, thin cracks open between walls, or the game draws the wrong rooms. In DOOM these cracks are known as "slime trails".

---

## Walking the tree from near to far

Drawing from front to back has a second advantage: ==you can stop early==. The painter's algorithm cannot, because its nearest walls come last.

DOOM kept a list of the screen columns that were already covered by a wall, called `solidsegs` (in `r_bsp.c`). It works like this:

1. Before going into the far side of a node, project the box around that side onto the screen columns `[x0, x1]`.
2. If all of those columns are covered already, skip the whole subtree (`R_CheckBBox`).
3. To draw a solid wall, clip it against `solidsegs`, draw only the columns that are still free, and add them to the list.
4. When every column from 0 to `screenWidth - 1` is covered, stop.

```cpp
void renderBSP(const BSPNode* node, const Camera& cam, SolidSegs& occ) {
    if (!node || occ.isScreenFull()) return;

    const bool camInFront = sideOf(node->splitter, cam.pos) >= 0.0f;
    const BSPNode* nearChild = camInFront ? node->front : node->back;
    const BSPNode* farChild  = camInFront ? node->back  : node->front;

    // 1. Always visit the near side first: it fills the screen with occluders.
    renderBSP(nearChild, cam, occ);
    if (occ.isScreenFull()) return;

    // 2. Draw walls lying on this partition plane, clipped to uncovered columns.
    for (const Seg& wall : node->onPlane) {
        drawWallClipped(wall, cam, occ);
    }

    // 3. Only descend into the far side if its bounding box peeks past existing walls.
    if (farChild && occ.isBoxVisible(farChild->bbox, cam)) {
        renderBSP(farChild, cam, occ);
    }
}
```
```plain
Draws a level from near to far, and stops when nothing more can be seen.

1. Each wall of the tree divides the level into two halves. Find out which half the player stands in, and draw that one first.
2. Then draw the walls on the dividing line, but only in the columns of the screen that are still empty.
3. Go into the far half only if a part of it can still be seen past the walls drawn so far.
4. When the whole screen is covered, stop. All the rest is hidden.
```

Every pixel of a solid wall is written at most once, and no memory goes to a depth buffer.

---

## Why engines moved from BSPs to BVHs

Quake (1996) took BSP trees to full 3D. Each leaf got a potentially visible set (PVS), a list made in advance of the leaves that can be seen from it. Players and monsters collided with extra trees in which every wall was thicker by the size of the body. The Source engine and early versions of Unreal kept BSP brushes, simple convex blocks, for the walls of a level.

Then the hardware and the levels changed:

| Factor | 1993–1999 (DOOM, Quake) | GPUs since about 2005 |
| --- | --- | --- |
| Depth test | None for walls. Quake tested only its models and particles | Depth buffer in hardware, with early rejection (Hi-Z) |
| World geometry | 500–5,000 flat walls or brushes | Millions of sculpted triangles |
| Moving parts | Doors and lifts as special cases | Moving meshes, destruction, streaming |
| Search structure | BSP tree, minutes to compile | BVH, built in about 0.3 ms for 12,486 objects on a GTX 690 |

Cutting a sculpted rock of 50,000 triangles along arbitrary planes multiplies its triangles, and it ruins the order in which the GPU reuses their corners. Engines now use a ==bounding volume hierarchy== (BVH), a tree of boxes around objects, to find what a ray or a body hits. To avoid shading hidden pixels, they draw the depth first and skip what lies behind it (a depth pre-pass and Hi-Z occlusion culling).

---

## Where BSP trees are still used

- Level editors that build rooms from simple blocks, such as TrenchBroom, Hammer and Unreal's Geometry Brushes. Adding and subtracting convex solids (CSG) fits a space that is divided by planes.
- Software renderers and old hardware without a depth buffer.
- Questions such as which room or sound zone a point is in. One walk down the tree answers that with `O(log N)` dot products, and the rooms never overlap.

## Common failure modes

- Choosing splitters only for a balanced tree. That ignores how many walls are cut, and can triple the number of segments on an indoor map.
- Putting moving objects into the tree. Building a BSP again while the game runs stalls the frame. Keep moving things in a separate grid or BVH.
- Using different tolerances in `classify` and `split`. Thin slivers then fall on both sides or on neither. They leave cracks one pixel wide that show old frames, the "hall of mirrors" effect.
- Expecting a BSP to stop overdraw on a GPU. The order alone does not help. The GPU also has to reject hidden pixels before it shades them (early-Z), and you still have to cull what is hidden or out of view.
