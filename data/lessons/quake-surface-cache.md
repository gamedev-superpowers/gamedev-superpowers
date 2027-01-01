## The light stays on the wall when you turn your head

Stop the lamp in the demo. The wall stays lit even when the rebuild count falls to zero. Now move the lamp across the bricks and back. Pay attention to the wall it just left. A patch ==needs work when it loses light== as well as when it gains light.

The trick in Quake’s software renderer was to store lighting in ==surface space==. Paint the light onto the wall’s own texels. A different viewpoint can sample those same colors at new positions. Caching a screen rectangle would fail as soon as the camera moved.

## Reject rooms, then choose a surface

A map compiler can compute a conservative ==potentially visible set== (PVS) for each region. If a region cannot be seen from anywhere in the camera’s current region, called a leaf, its surfaces need no work. Michael Abrash describes the geometry and storage tradeoff in [Inside Quake: Visible-Surface Determination](https://valvedev.info/archives/abrash/chap64.html).

Pick another camera room. The demo uses a strip of five rooms and a small hand-written visibility table. A gray room is outside the candidate set. A candidate still needs a visibility test in a full renderer. A closed door could hide every brick in that room.

Distance also affects which copy of a wall you need. A ==mip level== is a progressively smaller version of the texture. A cached close-up may be a poor match for the work needed across a courtyard. Quake kept separate cache slots for different levels. With the lamp stopped, turn on **Half-size mip**. Each 48 × 48 patch now needs only 24 × 24 texels, a quarter of the work on a miss. Switch back. The full-size patch is still in its own slot, so the counter should show no new builds.

## Light the mortar without storing a second wall

In [Quake’s Lighting Model: Surface Caching](https://valvedev.info/archives/abrash/chap68.html), Abrash describes a light sample every 16 texture pixels in both directions. A ==lightmap== with coarse samples is affordable because much of the change in illumination is slow compared with the sharp detail of a brick.

Take a 32 × 32 patch in this exercise. Two intervals of 16 need three samples along each axis, including the far boundary. That gives nine light values for 1,024 texels. At a point halfway across and halfway down a cell, the four corner values contribute equally. If they are 40, 80, 120 and 160, the interpolated light is 100. A gray texel of 204 becomes 80 after multiplication by 100 and division by 255. Quake used a palette lookup. The arithmetic here makes the test easy to inspect.

## Run a cache that catches a departing lamp

Save the program as `patch.py` and run it with Python 3. It uses grayscale bytes, one wall and a fixed light pattern. The two mip levels share the same world-space light samples. The slow path computes a fresh reference every time to check the optimized path.

```python
from collections import Counter

samples = [[40, 80, 100], [120, 160, 100], [64, 80, 64]]
cache = {}
stats = Counter()

def mix(a, b, t):
    return a + (b - a) * t

def light(x, y):
    i, j = x // 16, y // 16
    u, v = x % 16 / 16, y % 16 / 16
    a = mix(samples[j][i], samples[j][i + 1], u)
    b = mix(samples[j + 1][i], samples[j + 1][i + 1], u)
    return mix(a, b, v)

def build(mip, style, lamp):
    data = bytearray()
    stride = 1 << mip
    for y in range(0, 32, stride):
        for x in range(0, 32, stride):
            base = 96 if x % 8 == 0 or y % 8 == 0 else 204
            extra = 0
            if lamp is not None:
                extra = max(0, 96 - 5 * (abs(x - lamp) + abs(y - 16)))
            level = min(255, light(x, y) * style + extra)
            data.append(int(base * level / 255))
    return bytes(data)

def draw(mip, style, lamp):
    key = (style, lamp)
    old = cache.get(mip)
    if old is None or old[0] != key:
        cache[mip] = (key, build(mip, style, lamp))
        stats["builds"] += 1
    else:
        stats["hits"] += 1
    result = cache[mip][1]
    assert result == build(mip, style, lamp)
    return result

assert light(8, 8) == 100
baseline = draw(0, 1, None)
assert draw(0, 1, None) == baseline
assert draw(0, 1, 12) != baseline
assert draw(0, 1, None) == baseline
assert len(draw(1, 1, None)) == 256
assert draw(0, 1, None) == baseline
assert draw(0, 0.5, None) != baseline
assert stats == {"builds": 5, "hits": 2}
print(stats, sum(len(entry[1]) for entry in cache.values()))
```
```plain
Quake paints light onto a wall once and keeps the result. It does not work it out again for every frame.

1. The light is known only at a few points of the wall, 16 dots apart. In between, it is blended.
2. To build a wall, multiply its pattern by the light. A lamp that passes by adds a bright spot.
3. To draw a wall, check whether there is a finished one with the same light. If so, use it. If not, build a new one.
4. The test turns a lamp on and off, and dims the light. Each change costs one new wall, and each repeat costs nothing.
```

You should get ==five builds and two hits==, with 1,280 bytes of output texels. That last figure counts a 1,024-byte patch plus a 256-byte patch. It excludes Python objects and the reference runs. The smaller patch takes every other sample for simplicity. A production mip chain should filter the original art.

## Find the invalidation rule in the shipped renderer

Read [D_CacheSurface](https://raw.githubusercontent.com/id-Software/Quake/master/WinQuake/d_surf.c). Check what must be true for the function to return a stored patch. There must be a patch in the requested slot. The source texture and light adjustments must still match. If a moving light touches the surface now, or was baked into the stored patch last time, the patch has to be built again.

The exercise puts the lamp coordinate in the ==cache key==. The browser also collapses all lamp positions beyond the radius of a patch into a single unlit state. It can reuse a stationary lamp because the color depends only on that coordinate and the fixed pattern. Quake’s conservative dynamic-light checks avoid having to encode every possible moving light in the key. Delete the lamp from the exercise key and the first illuminated comparison fails. Ignoring the change back to darkness leaves a ghost after the light moves away.

## When reuse loses

Imagine a 1,024-texel patch visible for eight frames. One build and seven hits shade 1,024 texels instead of 8,192. You still pay for drawing every visible screen pixel. If a lamp changes the entire patch each frame, both paths shade 8,192 texels and the cache adds bookkeeping.

A second failure is ==thrashing==. If the walls in view need more storage than there is, drawing one wall can ==throw out the very patch needed next==. Log hits, bytes rebuilt and peak storage along the same camera route. Compare against rebuilding everything with the reference check disabled for timing. On a modern GPU, sampling the base texture and a separate lightmap may cost less than storing a third combined image.
