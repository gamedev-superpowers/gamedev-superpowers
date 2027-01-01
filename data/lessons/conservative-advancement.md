## How far a puck can safely travel

In one tick a puck moves from (0, 0.8) to (10, 0.8) meters. A post sits at (5, 0). The puck has radius 0.2 m and the post radius 0.8 m. Both endpoints are clear. A ray through the puck’s center only grazes the post, yet the disk hits it before the halfway point.

Grow the post by the puck’s radius and follow the center as a point. Contact with this ==expanded obstacle== happens at a center distance of 1 m. At height 0.8 m the horizontal distance to the post at first contact is `sqrt(1² − 0.8²) = 0.6` m. The center travels 4.4 m, so the exact ==time of impact== is 44% of the tick.

This circle formula gives an exact answer to check the search against. Most shapes have no such formula. ==All you have is a distance query==, which measures the gap at one moment.

## Spend only the gap

Let time run from 0 to 1 during the tick. The point moves 10 m per unit of this clock. At the start its clearance is `sqrt(5² + 0.8²) − 1`, about 4.064 m. Even if every centimeter of motion closed the gap, ==the point could travel that distance safely==. Advance to about 0.4064 and measure again.

The new clearance is about 0.231 m. The second advance is only about 0.0231 of the tick. Each step uses a ==speed bound== valid for the entire advance. The closest feature can change along the way. For straight translation against a fixed obstacle, total speed still bounds how quickly distance can fall.

## Test a near miss and a graze

Run this with Python 3. The output gives the shot height, analytic hit time if any, solver status, fraction reached and number of distance queries. The 0.1 mm ==distance tolerance== lets the solver accept a very small positive gap.

```python
from math import hypot, sqrt

def cast(y, limit=24, tolerance=0.0001):
    t = 0.0
    for i in range(1, limit + 1):
        gap = hypot(10 * t - 5, y) - 1
        if gap <= tolerance:
            return "contact", t, i
        safe = gap / 10
        if safe > 1 - t:
            return "clear", 1.0, i
        t += safe
    return "unresolved", t, limit

for y in (0.0, 0.8, 0.999, 1.0, 1.2):
    exact = (5 - sqrt(1 - y*y)) / 10 if y <= 1 else None
    status, t, samples = cast(y)
    print(y, exact, status, round(t, 6), samples)
    if exact is not None:
        assert status != "clear" and t <= exact + 1e-12

assert cast(0.8)[0] == "contact"
assert cast(1.0)[0] == "unresolved"
assert cast(1.2)[0] == "clear"
```
```plain
Moves a point toward a circle without ever jumping through it.

1. Measure the gap to the circle. The point cannot touch the circle before it has moved that far, in whatever direction it goes. So this much is safe.
2. Move that far, measure again and repeat. The steps get shorter as the gap closes.
3. A gap under 0.0001 counts as contact. If the next safe step goes past the end of the path, the way is clear. After 24 steps without an answer, say so instead of guessing.
4. Try five paths, from a hit in the middle to a clear miss, and compare them with the exact answer from geometry. The paths that only graze the circle run out of steps.
```

| Height | Analytic first hit | Result after at most 24 samples |
| --- | --- | --- |
| 0 m | 0.4 | Contact at 0.4 after 2 samples |
| 0.8 m | 0.44 | Contact at 0.439985 after 10 samples |
| 0.999 m | 0.495529 | Unresolved at 0.491851 |
| 1 m | 0.5 | Unresolved at 0.492728 |
| 1.2 m | None | Clear after 11 samples |

At a tangent the puck is almost sliding along the expanded circle. Each new gap is tiny compared with the distance left along the path. A small spatial tolerance can therefore hide ==a much larger error in impact time==. A near miss inside the tolerance may even count as contact. Choose the tolerance with the size of the smallest relevant feature in mind.

## What to do when the loop stops

A clear result requires proof that the remaining travel cannot close the gap. The strict greater-than test leaves an exact endpoint hit available for inspection. An ==unresolved== result gives you a safe fraction. You can stop there, subdivide the interval or fall back to the analytic cast for circles. Treating it as clear ==lets the most difficult shots pass through==.

If both shapes translate, use the magnitude of their relative velocity. For rotation, a point at radius 2 m on a bar spinning at 3 radians per second can move at 6 m/s even when its center is stationary. Add an angular speed times maximum radius term for each spinning body. Keep the units consistent. A bound in meters per second needs an interval in seconds. If the bound is zero, test initial overlap before returning clear.

[Erin Catto’s Continuous Collision](https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf) discusses the choices behind practical time-of-impact searches. Read [Box2D’s distance and shape-cast code](https://raw.githubusercontent.com/erincatto/box2d/main/src/distance.c) to see how a convex solver tracks separating features and handles termination.
