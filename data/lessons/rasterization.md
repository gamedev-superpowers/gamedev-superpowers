## Why a seam turns white

Paint a translucent sail with two triangles. Each fragment adds 0.3 to a black background. Along the diagonal both triangles drew the same pixels, and that line reads 0.6. Make both triangles reject samples exactly on an edge and the line reads zero instead. You need ==one owner for every sample== along the shared diagonal.

Start with a 4 × 4 square. Its corners lie at integer coordinates, and the upper left pixel has its center at (0.5, 0.5). A diagonal from (0, 0) to (4, 4) passes through four centers. Counting the fragments before blending isolates the ==coverage== decision from the rest of the shader.

| Edge policy | Missing centers | Double hits | Fragments |
| --- | --- | --- | --- |
| Both accept zero | 0 | 4 | 20 |
| Both reject zero | 4 | 0 | 12 |
| Top-left | 0 | 0 | 16 |

## Which edge owns a sample?

Walk from A to B. The signed area of the parallelogram formed by AB and AP gives the ==edge function== at P. In coordinates with Y increasing downward, clockwise triangles have positive area with this formula.

```text
E(A,B,P) = (Bx − Ax)(Py − Ay) − (By − Ay)(Px − Ax)
```

Moving right by one pixel subtracts the edge's Y span from E. Moving down adds its X span. A software rasterizer can evaluate three edges once at the start of a row and advance with additions.

Two neighbors with consistent winding walk the shared edge in opposite directions. The ==top-left rule== here accepts a tie on an upward edge or a horizontal edge going right. Exactly one direction qualifies. Changing the Y axis or the winding changes which sign you want.

## Run the coverage test

This Python 3 program doubles the screen coordinates. Integer corners become even and sample centers become odd. The edge tests then use exact integer arithmetic. Both diagonals of the square must pass, and ==reversing the input winding must leave coverage unchanged==.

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

# A point on the shared edge. The first triangle owns the tie.
lam = weights((a, b, c), (3, 3), "top-left")
clip_w = (1, 1, 4)
u = (0, 0, 1)
q = [l / w for l, w in zip(lam, clip_w)]
print("screen", sum(l * v for l, v in zip(lam, u)))
print("surface", sum(t * v for t, v in zip(q, u)) / sum(q))
```
```plain
Decides which triangle a pixel belongs to when two triangles share an edge.

1. For each edge, work out on which side of it the pixel lies. A pixel on the inner side of all three belongs to the triangle.
2. A pixel exactly on the shared edge is the hard case. If both triangles take it, it is painted twice. If neither does, there is a hole.
3. The rule: a triangle keeps the pixels on its top and left edges, and gives up the others. So exactly one of the two takes the pixel.
4. The test paints a square of two triangles with three rules. Taking all edges paints 4 pixels twice, taking none leaves 4 holes, and the rule leaves neither.
5. At the end, a value is blended across the triangle, once on the flat screen and once with the depth taken into account. The results are 0.375 and 0.13, and only the second is right.
```

## Why the stripe still slides

Every pixel now has one owner, but a stripe in the texture can still bend where the two triangles meet.

At (1.5, 1.5) in the original grid the ==barycentric coordinates== are (0.625, 0, 0.375). Each weight is the opposite edge value divided by the full area. The distant corner C contributes 37.5% of a screen-linear ramp.

Now move C farther away, so that it has a clip W of 4, its depth before the divide, and the other corners have W of 1. A texture coordinate belongs to the surface. Divide the weights by their respective W values and normalize. C now contributes 0.09375 / 0.71875, or about **13.04%**. Apply this correction to the UVs. The projected depth Z/W is already linear across the screen triangle.

## Where the test stops working

- ==Clip before dividing by W==. A triangle crossing the camera can otherwise project to a huge box or change winding.
- Share snapped endpoints. Two slightly different diagonals leave a crack that no rule for exact ties can close. Extra fractional bits help with moving geometry but increase the range needed for products.
- Keep the original edge values for interpolation. Subtracting one from an exclusive integer edge is a convenient coverage test, but it also changes the weight if you reuse that value.
- For MSAA, count ownership at each sample position. One pixel can legitimately hold samples from both triangles.

Microsoft documents the [Direct3D coverage rules](https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-rasterizer-stage-rules). Fabian Giesen walks through [integer ranges and subpixel precision](https://fgiesen.wordpress.com/2013/02/08/triangle-rasterization-in-practice/). Burns and Hunt use the winning primitive to [recover attributes in a later pass](https://jcgt.org/published/0002/02/04/paper.pdf).
