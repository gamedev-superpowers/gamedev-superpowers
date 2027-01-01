## A stair is a partial obstruction

Walk toward the striped steps. You can see the riser, the underside of the low doorway and a wall beyond both. A renderer that stops at its first wall loses the room behind it. One that simply keeps painting lets the room cover the stair.

A grid raycaster could stop at the first opaque tile in each column. DOOM projected each wall across a range of columns. With a whole range in hand the renderer could discard a hidden wall before touching a single texel. Modern occlusion tests ask the same question: does closer geometry ==cover the entire area this object could occupy==?

Set **Seg limit** to 1. The tour stops. Each click to the right admits another projected wall segment, or ==seg==. The red path leads from the root of the tree to the current room. The matching edge on the map projects to the red bar above the view. When a seg is marked **hidden**, every column under that bar was sealed earlier, so the renderer can skip it.

Watch the green line below the picture. A column only turns green when a solid wall seals the view. At zero you see the complete frame with a cycling highlight.

The map, textures and numbers below are original teaching examples. The historical design comes from [John Carmack’s release notes](https://github.com/id-Software/DOOM), [Hall and Romero’s postmortem](https://www.gdcvault.com/play/1014627/ClassicGame-Postmortem) and [Fabien Sanglard’s Game Engine Black Book: DOOM](https://fabiensanglard.net/gebbdoom/).

## Establish an order before painting

A ==sector== supplies floor and ceiling heights, lighting and surface materials. A sector can be irregular. Cutting the plan into convex pieces gives us ==subsectors==. A segment on a shared boundary can have another sector behind it. Compare the heights on the two sides to find out how much of that boundary you can see through.

The cuts give an order. A ray starting on your side of a straight dividing line must travel through your half of the map before it can enter the other half. It cannot return across that same line. Repeat the argument inside each half and you have the traversal rule for a ==binary space partition== (BSP).

The browser builds a tree by finding horizontal or vertical cuts between the rooms. Each room here is already convex. Classic DOOM used prebuilt nodes and could handle angled walls and split edges. Look at [R_RenderBSPNode](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c) for the extra test that can skip the far child when its bounding box is hidden.

## Work one column by hand

Use the demo’s 200 × 140 image, a focal length of 118 pixels and an eye 1.14 units above the first floor. A point at height h and forward depth d projects to this row, measured downward.

```text
row = 70 + (1.14 - h) × 118 / d
```

Stand 4 units from the first step. The opening starts at height 0.22 and ends at 2.40. Its top projects to 32.83 and its bottom to 97.14. A pixel is sampled at its center, so the rows with centers inside the opening are 33 through 96. Store this as the ==half-open interval== [33, 97). ==The next wall can only shrink that window.==

A different record, ==solidsegs==, keeps horizontal ranges of sealed columns. Suppose a solid pillar has covered columns [3, 6). A farther wall projects to [1, 10). Subtract the pillar first and the only work left is [1, 3) and [6, 10). Merge a wall into the list only if it blocks the whole opening. See the separate pass and solid paths in [r_bsp.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_bsp.c) and the vertical clips in [r_segs.c](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_segs.c).

## Run a complete visibility experiment

Save this as `window.py` and run it with Python 3. It takes projected edges as input so you can isolate clipping from projection. The partitions are at depths 3 and 6. The eye sits at depth 0. A near pillar blocks some columns, a step narrows the others, then a back wall closes the remaining gaps. The assertions catch both missing pixels and accidental overdraw.

```python
width, height = 12, 8
image = [["."] * width for _ in range(height)]
top, bottom = [0] * width, [height] * width
solid = []
planes = {}

def visit(node, eye):
    if isinstance(node, list):
        yield from node
        return
    split, left, right = node
    near, far = (left, right) if eye < split else (right, left)
    yield from visit(near, eye)
    yield from visit(far, eye)

def exposed(a, b):
    for left, right in solid:
        if left >= b:
            break
        if a < left:
            yield a, left
        a = max(a, right)
    if a < b:
        yield a, b

def seal(a, b):
    merged = []
    for left, right in sorted(solid + [(a, b)]):
        if merged and left <= merged[-1][1]:
            merged[-1] = merged[-1][0], max(right, merged[-1][1])
        else:
            merged.append((left, right))
    solid[:] = merged

def put(x, y, value):
    assert image[y][x] == "."
    image[y][x] = value

# Each edge supplies left, right, opening or None, and paint.
pillar = (3, 6, None, "#")
step = (0, width, (2, 6), "+")
back = (0, width, None, "B")
tree = (3, [pillar], (6, [step], [back]))

for a, b, opening, paint in visit(tree, 0):
    for first, stop in exposed(a, b):
        for x in range(first, stop):
            for y in range(top[x], bottom[x]):
                if paint == "+" and y in (0, height - 1):
                    plane = "c" if y == 0 else "f"
                    planes.setdefault((plane, y), set()).add(x)
                elif opening is None or not opening[0] <= y < opening[1]:
                    put(x, y, paint)
            if opening:
                top[x] = max(top[x], opening[0])
                bottom[x] = min(bottom[x], opening[1])
    if opening is None:
        seal(a, b)
    print(paint, solid)

for (paint, y), columns in planes.items():
    start = None
    for x in range(width + 1):
        if x in columns and start is None:
            start = x
        if x not in columns and start is not None:
            for u in range(start, x):
                put(u, y, paint)
            start = None

assert solid == [(0, width)]
assert all("." not in row for row in image)
assert "".join(image[3]) == "BBB###BBBBBB"
for row in image:
    print("".join(row))
```
```plain
How DOOM draws a room, on a tiny screen of 12 × 8 letters.

1. Go through the level from near to far.
2. A solid wall fills its columns of the screen and closes them. Nothing behind it can be drawn there.
3. A wall with an opening, such as a step or a window, leaves a gap in its columns. Things behind it can show only in this gap.
4. Floor and ceiling are not drawn on the way. Note where they can be seen, and fill them in at the end, row by row.
5. The checks make sure that no letter is drawn twice and none stays empty.
```

The pillar survives on every row. The two rows of plus signs frame the distant B pixels. If the step sealed its columns too, ==the back wall would disappear==. That is the black-doorway bug in miniature: change the seal condition to always true to see it.

## Turn exposed flats into spans

The exercise marks a ceiling row and a floor row. The browser marks every visible pixel of each flat. A ==visplane== groups coverage with shared surface properties. The example uses a separate mask per height and orientation because each orientation has a single material and light setting. The original [plane code](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_plane.c) also keys on texture and light and can allocate another record when column ranges conflict.

Scan a marked row from left to right. Start a ==span== at the first covered pixel and stop at the first gap. Repeat after the gap. Taking just the first and last marked positions would paint over the pillar.

For a level camera, solving the earlier projection for depth gives the same answer across a row of a horizontal plane. One division gives depth for the row. Each pixel moves sideways by depth divided by focal length in world units. The horizon has a zero denominator, so the demo uses an even height and samples pixel centers on either side.

## Separate illumination from texture lookup

The demo stores a palette index for each pattern sample. Distance picks a ==colormap==, a table translating that index to a shaded color. Switch off distance dimming. The patterns stay fixed while distant walls brighten. The original [lighting setup](https://raw.githubusercontent.com/id-Software/DOOM/master/linuxdoom-1.10/r_main.c) uses separate distance and scale tables for planes and walls.

Try crossing a partition and turning around. The near child should change, the visible room should stay intact and the fully stepped picture should match an uninterrupted draw. If a black hairline appears, check that adjacent edges round the same projected endpoint the same way. If the far wall overwrites the step, inspect the vertical clips before changing the tree.
