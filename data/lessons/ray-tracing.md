## Why you cannot test every triangle

Without any help, one ray through a mesh of 100,000 triangles takes 100,000 tests. At 1920×1080, with one camera ray, one shadow ray and one bounce ray per pixel, there are about 6.2 million rays per frame. That makes about 620 billion triangle tests per frame.

A ==bounding volume hierarchy== (BVH) packs the triangles into boxes, and the boxes into larger boxes. The sides of the boxes run along the x, y and z axes, so they are called axis-aligned bounding boxes (AABBs). When a ray misses a box, ==that one cheap test rules out every triangle== inside it. Where boxes overlap, a ray has to enter several of them. In the worst case it still tests every triangle.

---

## The two tests

### Ray against box

A slab is the space between two parallel planes, and a box is the part where three slabs overlap, one for each axis. For each slab, find where the ray enters and leaves it, and keep the part of the ray that lies inside all three. If nothing is left, the ray misses the box. A ray that runs parallel to a slab needs a case of its own, because zero times infinity gives `NaN` (not a number).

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
Checks whether a ray hits a box.

1. A box is the space between three pairs of parallel walls. For each pair, work out when the ray goes in and when it comes out.
2. The ray is in the box while it is between all three pairs. So take the latest entry and the earliest exit. If the exit comes first, the ray misses the box.
3. A ray that runs along a pair of walls never crosses them. For this pair, it only matters whether the ray starts between them.
```

==Visit the nearer child first.== A hit in there shortens the ray, and then more distant boxes can often be skipped.

### Ray against triangle (Möller–Trumbore)

This test finds the distance `t` along the ray and the position `(u, v)` inside the triangle, its barycentric coordinates. It needs only the three corners, and no plane that was computed in advance:

```cpp
bool hitTriangle(Vec3 orig, Vec3 dir, Vec3 v0, Vec3 v1, Vec3 v2, float& tOut, float& uOut, float& vOut) {
    Vec3 e1 = v1 - v0;
    Vec3 e2 = v2 - v0;
    Vec3 p  = cross(dir, e2);
    float det = dot(e1, p);
    if (std::fabs(det) < 1e-7f) return false; // ray parallel to triangle

    float invDet = 1.0f / det;
    Vec3 s = orig - v0;
    float u = dot(s, p) * invDet;
    if (u < 0.0f || u > 1.0f) return false;

    Vec3 q = cross(s, e1);
    float v = dot(dir, q) * invDet;
    if (v < 0.0f || u + v > 1.0f) return false;

    float t = dot(e2, q) * invDet;
    if (t <= 1e-4f || t >= tOut) return false; // behind origin or farther than best hit

    tOut = t; uOut = u; vOut = v;
    return true;
}
```
```plain
Checks whether a ray hits a triangle, and where.

1. A ray that runs along the triangle cannot hit it.
2. Work out how far along the first side the ray comes through. If this is outside, stop.
3. Do the same for the second side. If the two together go past the third side, stop as well.
4. Then work out the distance. A hit behind the start of the ray, or farther away than one already found, does not count.
```

---

## Where to split the boxes

A simple builder sorts the triangles along the longest axis and puts half of them into each box. That works badly in real scenes, where one huge floor triangle lies next to 2,000 tiny triangles of grass. Both boxes can become huge and overlap, and then a ray has to go into both.

The ==surface area heuristic== (SAH) estimates what a split will cost. When a ray hits the parent box `P`, the chance that it also hits the child box `L` or `R` is the surface area of that child divided by the surface area of the parent:

```text
Cost(split) = C_trav + (Area(L) / Area(P)) * Count(L) * C_tri
                     + (Area(R) / Area(P)) * Count(R) * C_tri
```

`C_trav` is the cost of one step down the tree, and `C_tri` the cost of one triangle test.

Trying a split at every triangle takes `O(N log N)` time, because the triangles have to be sorted. Most builders use bins instead. They divide each axis into 8 to 16 bins and drop the center of each triangle into one of them. With 16 bins there are 15 places to split on each axis, so `3 × 15 = 45` candidates in all. One sweep over the bins from the left and one from the right give the cost of all of them in `O(N)` time. Take the cheapest split, and compare it with the cost of not splitting at all, which leaves a leaf.

---

## Walking through the tree with a stack

GPUs handle recursion badly, so the code keeps a small stack of its own: 32 to 64 node numbers (`uint32_t`) in registers or local memory. When a ray hits both children, it ==puts the far one on the stack== and goes on with the near one:

```cpp
bool traceBVH(const BVH& bvh, Vec3 orig, Vec3 dir, float& tBest, int& hitTri) {
    // Start with a nonempty BVH, adjacent siblings and tBest set to the ray limit.
    hitTri = -1;
    // Builder must cap depth at 64, or provide overflow storage.
    uint32_t stack[64];
    int sp = 0;
    uint32_t nodeIdx = 0; // root

    while (true) {
        const BVHNode& node = bvh.nodes[nodeIdx];
        if (node.triCount > 0) { // leaf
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

        // Swap so left is always the nearer child
        if (distL > distR) { std::swap(distL, distR); std::swap(left, right); }

        if (distL == INFINITY) {
            if (sp == 0) break;
            nodeIdx = stack[--sp];
        } else {
            nodeIdx = left;
            if (distR < INFINITY) stack[sp++] = right; // push far child for later
        }
    }
    return hitTri >= 0;
}
```
```plain
Finds the first thing that a ray hits, without testing every triangle. The triangles are packed into boxes, and the boxes into larger boxes.

1. Start with the box that holds everything.
2. If a box holds two smaller ones, test both. Go into the nearer one, and note the other for later.
3. If a box holds triangles, test them, and remember the nearest hit.
4. Then take the next box from the notes. Anything farther away than the best hit is skipped.
```

---

## Scenes that move

Ray tracing hardware is programmed through DXR, Vulkan Ray Tracing or Metal, and all of them use two levels of trees:

- The bottom level (BLAS, for bottom-level acceleration structure) holds one BVH per mesh, in the mesh's own space. It is built once at load time, or refitted for characters that bend.
- The top level (TLAS) is a small BVH over all the meshes that are placed in the scene. Update or rebuild it when one of them moves, and measure that time separately.

==Refitting== keeps the tree and makes every box fit its moved contents again, from the bottom up, in `O(N)` time. That works well for small changes, such as the animation of a character. It works badly when the pieces of a mesh fly apart. The boxes then grow and overlap, and rays get slower until you rebuild the tree.

## What goes wrong

- A surface that shadows itself, known as ==shadow acne==. A shadow ray or bounce ray that starts exactly at the hit point `P` often hits the same triangle again at `t ≈ 1e-6`. Move its start a little along the geometric normal (`P + N * eps`, scaled by distance in large worlds) and check `t > 0`.
- Boxes split by count. When small props sit next to large floor or wall triangles, equal halves can give boxes that overlap. SAH avoids that.
- Shadow rays that search too long. A shadow ray does not need the nearest hit. It can stop at the first object between `0` and `distToLight`.
- Nodes that do not fit the cache. A BVH node can be packed into exactly 32 bytes: `bmin` 12 B, `leftOrFirst` 4 B, `bmax` 12 B and `triCount` 4 B. Two of them then fill one 64-byte cache line, which reduces memory traffic.
