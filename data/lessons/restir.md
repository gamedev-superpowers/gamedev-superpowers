## A bright sign behind a pillar

At one point on the pavement, four lights would add 1, 2, 5 and 12 units of light. A pillar hides the lamp with five units, so the right answer is 15. Four shadow rays, one to each light, would find it. Suppose you can afford only one.

Pick a light at random, check whether it is visible, and multiply what it adds by four. The possible results are 4, 8, 0 and 48, and their average is 15. So the method is right on average. Two neighboring pixels can still differ by a factor of twelve, even when both picked a light that is visible.

Estimating how bright a light would be without shadows costs little, and it helps you decide where to send the ray. You then have to correct for that choice. ==If you pick the bright sign more often== and still multiply by four, the pavement gets too bright.

## Choose one candidate without storing the list

Call the estimated brightness without shadows the ==target==. Every light you draw is a candidate, and its weight is its target divided by the probability of drawing it. When all four lights are equally likely, the weights are 4, 8, 20 and 48. A ==reservoir== keeps the winner so far, the sum of all weights, and the count M of candidates.

Suppose you draw the sign with 12 units first and then the lamp with two. The sign wins the first draw. The lamp replaces it with a probability of 8 / 56. If you draw the lamp with five units next, it replaces the winner, whichever that is, with a probability of 20 / 76. The sign survives both draws with a probability of (48 / 56) × (56 / 76), which is exactly 48 / 76. You can forget the earlier draws.

Within this list, each candidate wins in proportion to its weight. To turn the winner into an estimate of the light, multiply what it really adds, shadows included, by the ==normalization== W.

```text
W = sum of weights / (M × target of winner)
estimate = W × visible contribution of winner
```

What the winner really adds is either zero or its target. After those three draws, the result is zero or 76 / 3, which is about 25.3 and well above 15. A single short list is noisy. What counts is that the average over many independent lists comes out at 15.

## Reuse the winner of the last frame

The reservoir of the last frame might stand for four draws. ==Four new draws together with that old winner== stand for eight. The old winner enters the new selection with its target under the current light, times its old W, times its old M. If the lighting has not changed, this gives back the old sum of weights.

You can try it in Python 3. The program fills the old reservoir under one set of lamps and shades under another. It compares the average with the exact answer and spends one visibility test per estimate. Each trial starts with a history of its own, so the printed spread is easy to interpret.

```python
from random import Random
from statistics import fmean, pstdev

rng = Random(2020)
old = (12, 2, 5, 1)
now = (1, 2, 5, 12)
visible = (1, 1, 0, 1)

def select(target, fresh, history=None):
    winner, total, count = None, 0.0, 0

    def offer(light, weight, represented):
        nonlocal winner, total, count
        count += represented
        total += weight
        if rng.random() * total < weight:
            winner = light

    for _ in range(fresh):
        light = rng.randrange(len(target))
        offer(light, target[light] * len(target), 1)
    if history is not None:
        light, W, M = history
        offer(light, target[light] * W * M, M)

    # Every lamp has positive target here.
    return winner, total / (count * target[winner]), count

def estimate(fresh, reuse):
    previous = select(old, 4) if reuse else None
    light, W, M = select(now, fresh, previous)
    assert M == fresh + (4 if reuse else 0)
    return now[light] * visible[light] * W

exact = sum(a * b for a, b in zip(now, visible))
for fresh, reuse in [(1, False), (4, False), (4, True)]:
    samples = [estimate(fresh, reuse) for _ in range(50000)]
    mean, sigma = fmean(samples), pstdev(samples)
    print(fresh, reuse, round(mean, 2), round(sigma, 2))
    assert abs(mean - exact) < 5 * sigma / len(samples)**0.5
```
```plain
Picks one lamp out of many at random, prefers bright ones, and also uses the choice of the last frame.

1. Look at a few random lamps, one after another. Each one may replace the current choice, and a bright one has a better chance. So only one lamp has to be remembered.
2. The choice of the last frame joins as one more candidate. It counts as much as all the lamps that it was picked from.
3. Only then check whether the chosen lamp can be seen from here. This is the expensive part.
4. The test repeats this 50,000 times. The average is right in every case. In this test, the lights have changed since the last frame, so the old choice makes single results less steady, not more.
```

## When an old winner adds noise

The last number in each printed line is the standard deviation of a single estimate. The old lighting in this program favors the wrong lamp. Now and then the old reservoir holds the sign that used to be dim and is now twelve times brighter. Its large weight can ==make the result noisier with reuse than without==. Set `old = now` and compare again. Finding the right pixel in the last frame does not help when the light itself has changed.

Check three things when you move from this program to a picture like the one in the demo:

- Every lamp can be chosen. In the program, each useful lamp has a positive target in both frames. If the old sampler could never pick a lamp that has just appeared, the simple merge above gives a wrong result. Throw away history that does not fit. Count draws with a weight of zero, and handle an empty reservoir before you divide.
- The shadow is tested again. Trace toward the final winner from the current surface. If you reuse the visibility of the last frame, the pillar leaves a bright trail. With RGB light, one number can serve as the target, while the final result keeps all three channels.
- The samples depend on each other. Frames that follow each other share winners. M counts the candidates that a winner stands for, and after many rounds of reuse one old observation can have a large influence. The demo limits the count of the history to eight times the number of fresh candidates. Its surfaces do not move, and it shows reuse over time only. Reuse between neighboring pixels also needs a check that their surfaces are similar, and a correction for bias.

Bitterli and colleagues derive these formulas, and compare variants with and without bias, in [Spatiotemporal reservoir resampling for real-time ray tracing with dynamic direct lighting](https://research.nvidia.com/publication/2020-07_spatiotemporal-reservoir-resampling-real-time-ray-tracing-dynamic-direct). The [RTXDI implementation](https://github.com/NVIDIA-RTX/RTXDI) separates candidate generation, reuse and shading.
