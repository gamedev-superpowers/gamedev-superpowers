## When eight passes make a spring too stiff

You tune a hanging lantern until its cord stretches 2 cm. Then someone raises the solver budget to keep the nearby bridge together. The lantern snaps almost all the way back to its hook. Why should the bridge change the material of the cord?

Start with a case you can check by hand. A 1 kg lantern hangs from a fixed hook on a 1 m spring. Take gravity as 10 m/s². At rest the spring pulls up with 10 N. A stiffness of 500 N/m gives a stretch of 10 / 500 = 0.02 m. Invert that stiffness to get the ==compliance==, 0.002 m/N. That number tells you how many meters each newton can stretch the spring.

## Predict a position, then correct it

Measure distance down from the hook. Write the ==constraint error== as `C = y - 1`. On the first 60 Hz step gravity adds 0.1667 m/s to the downward speed. The predicted position is 1.002778 m. A rigid projection, which allows no stretch, would erase the entire 2.778 mm gap. For this spring you want some stretch left.

In XPBD, scale compliance by the square of the time step. At 60 Hz the scaled value is `alpha = 0.002 × 60² = 7.2`. For a single mass moving along the spring, the gradient is 1. The hook contributes zero inverse mass. With inverse mass `w`, the correction is

```text
change = (-C - alpha * lambda) / (w + alpha)
y      = y + w * change
lambda = lambda + change
```

The ==multiplier== starts at zero. The first correction moves the lantern up about 0.339 mm, leaving 2.439 mm of stretch. Try a second pass. The term `alpha * lambda` is now about −2.439 mm. It cancels the remaining error exactly in this linear example. Forget the multiplier and ==each extra pass removes more stretch==.

## Run the experiment

This complete Python 3 program runs 12 seconds of motion. The columns give frequency, pass count, final stretch in millimeters, upward spring force in newtons and stretch with the deliberate reset bug. The step itself damps oscillations, so the wait lets the spring settle.

```python
def hang(hz, passes, forget=False):
    h = 1 / hz
    w = 1.0              # inverse mass, 1/kg
    rest = 1.0           # m
    compliance = 0.002   # m/N
    alpha = compliance / (h * h)
    y, v = rest, 0.0
    for _ in range(12 * hz):
        old = y
        v += 10 * h
        y += v * h
        lam = 0.0
        for _ in range(passes):
            if forget:
                lam = 0.0
            change = (-(y - rest) - alpha * lam) / (w + alpha)
            y += w * change
            lam += change
        v = (y - old) / h
    return 1000 * (y - rest), -lam / (h * h)

for hz in (30, 60, 120):
    for passes in (1, 4, 8):
        mm, force = hang(hz, passes)
        broken, _ = hang(hz, passes, True)
        print(hz, passes, round(mm, 3), round(force, 3), round(broken, 3))
        assert abs(mm - 20) < 0.01 and abs(force - 10) < 0.01
```
```plain
Hangs a weight on a stretchy rope, to see whether it stretches the same at every frame rate.

1. In every step, gravity pulls the weight down. Then the rope pulls it back, as far as its softness allows.
2. The pull is repeated 1, 4 or 8 times per step. The rope keeps count of how much it has pulled in this step.
3. With this count, the weight always hangs 20 mm lower. That is right: 10 newtons, on a rope that gives 2 mm per newton.
4. The same run without the count gives a different answer for each number of repeats. At 60 steps per second, the rope gives 20 mm with one repeat, 4 mm with four and 1.5 mm with eight.
```

| Frequency | Passes | Correct stretch | Reset on every pass |
| --- | --- | --- | --- |
| 30 Hz | 4 | 20.000 mm | 2.288 mm |
| 60 Hz | 1 | 20.000 mm | 20.000 mm |
| 60 Hz | 4 | 20.000 mm | 4.071 mm |
| 120 Hz | 4 | 20.000 mm | 4.747 mm |

The sign in the force estimate matters. Down is positive here, so a negative multiplier pulls upward. Dividing its magnitude by `h²` gives the force estimate. If the position looks plausible but this estimate misses 10 N, inspect units and the reset point.

## Put the other links back

A bridge shares particles across constraints. Correcting one edge moves a neighbor’s endpoint and changes that neighbor’s error. ==Keep one multiplier per edge==. Clear them once per ==substep==, revisit the edges for each pass, then reconstruct velocity from the corrected and previous positions. Pinned points have zero inverse mass. Guard against zero-length edges before normalizing a direction.

Compare four passes at 60 Hz with one pass at 240 Hz. Each visits an edge 240 times per second. The second run predicts positions and reconstructs velocity four times as often. Use 1/240 in the compliance term for that run. Measure the peak during the first swing as well as the final stretch. Even a perfect static result leaves time integration and coupling errors to investigate.

## Read the derivation

[Müller and colleagues](https://matthias-research.github.io/pages/publications/posBasedDyn.pdf) show the prediction and projection loop. [Macklin, Müller and Chentanez](https://matthias-research.github.io/pages/publications/XPBD.pdf) derive the compliant update for general constraints. [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf) tests how spending the same projection budget on shorter steps affects coupled systems.
