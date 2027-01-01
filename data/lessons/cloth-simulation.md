## A square can lose half its area

Make a square from four 20 cm sticks with loose joints. Push the top edge sideways until a corner closes to 30 degrees. All four sticks are still 20 cm long. The height has fallen to 10 cm and the area has fallen from 400 to 200 cm². A solver that ==only measures the sticks sees no error==.

A diagonal crosses the square in about 28.3 cm. With the corner closed to 30 degrees, the long diagonal measures about 38.6 cm. Now the solver has something to correct.

Turn off **Diagonal threads** in the demo. Watch the yellow diamond under the same wind. The readout keeps measuring the diagonals even when the solver stops correcting them. Turn them back on and compare the two errors.

## A fold can keep every triangle intact

Imagine two 20 cm strips joined end to end. Their outer tips are 40 cm apart when flat. Bend the joint through 90 degrees and the tips are about 28.3 cm apart. ==Both strips still have their original length==.

The banner uses this shortcut across every pair of neighboring horizontal or vertical edges. A weak pull toward the straight span resists sharp folds. It barely notices a shallow crease. A 10-degree bend shortens the 40 cm span by only 1.5 mm. A solver that needs precise control near flat can measure the angle between adjacent triangle normals instead.

## Try one projection by hand

Suppose a thread should measure 20 cm and currently measures 24 cm. Two equally mobile ends each move 2 cm toward the other. Pin one end and the free end moves all 4 cm. This split uses ==inverse mass== as a measure of mobility. A pinned point gets zero.

Here is a complete Python 3 experiment. The middle point acts as the hinge. The first two links are the strips. The optional third link spans both. Watch what changes after 20 passes.

```python
from math import dist

def project(a, b, wa, wb, rest, strength):
    length = dist(a, b)
    if length == 0 or wa + wb == 0:
        return
    scale = strength * (length - rest) / (length * (wa + wb))
    for axis in range(3):
        shift = (b[axis] - a[axis]) * scale
        a[axis] += wa * shift
        b[axis] -= wb * shift

def fold(bend):
    a = [0., 0., 0.]
    b = [20., 0., 0.]
    c = [20., 0., 20.]
    for _ in range(20):
        if bend:
            project(a, c, 0, 1, 40, 0.22)
        project(a, b, 0, 1, 20, 1)
        project(b, c, 1, 1, 20, 1)
    assert a == [0., 0., 0.]
    return [round(dist(x, y), 2) for x, y in [(a, b), (b, c), (a, c)]]

print(fold(False))
print(fold(True))
```
```plain
Three points joined by two links, like a piece of cloth that is folded at a right angle. It shows that links between neighbors do not stop cloth from folding.

1. If a link is too long or too short, move its two ends until the length is right. A pinned point does not move, so the other end moves the whole way.
2. The first run has only the two links. Their length is right already, so nothing happens and the fold stays. The outer points are 28 apart.
3. The second run adds a weak third link between the outer points, which wants them 40 apart, and that means flat. It pushes the fold open, to 39.
```

With two links the span stays at 28.28 cm. With three it grows to 38.64 cm. Look at what happened to the first strip. It grew to 20.2 cm. Correcting the second strip moves the shared point and ==can undo some of the first correction==. This is why the solver revisits the same links. A collapsed pair needs special handling in a game, since a zero-length vector has no direction. This experiment skips that pair.

## Count the work in the banner

The demo stores a current and previous 3D position for each of 21 × 11 points. In a packed implementation using 32-bit floats those two arrays alone would occupy 231 × 6 × 4 = 5,544 bytes. The browser demo uses JavaScript objects, so its actual allocation is larger.

| Link type | Count | Purpose |
| --- | --- | --- |
| Horizontal and vertical | 20 × 11 + 21 × 10 = 430 | Limit stretch |
| One diagonal per cell | 20 × 10 = 200 | Resist shear |
| Two edges apart | 19 × 11 + 21 × 9 = 398 | Resist bending |

At four passes and 120 substeps per second the full grid visits 493,440 links each second. ==Doubling the passes doubles that work== and can make the fabric feel stiffer because the same fractional correction runs more times. Compare settings at a fixed pass count first.

## Read the side view

Set wind to zero and turn the view to 75 degrees. The three pins are closer together than the fabric’s full width, so the sheet has room to gather. Pull the lower edge toward the pins and release it. Look for a change in the spacing of the folds as you toggle bend resistance.

The solver measures each thread in 3D before drawing it. Turning the camera alone ==cannot change a thread’s length==. A fold can also pass through another fold with very little length error. Preventing that needs self-collision tests and contact corrections, which this demo leaves out.
