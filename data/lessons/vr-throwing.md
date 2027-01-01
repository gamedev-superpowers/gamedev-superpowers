## Two errors that pull in opposite directions

A controller reports a position, and speed is the difference between two positions divided by the time between them. At 90 Hz that time is 11.1 ms. If each position is off by 2 mm, the speed is off by about 2 x 1.41 / 0.0111 = 255 mm/s, a quarter of a meter per second. The shorter the time between samples, the worse it gets.

The cure is to use more samples, and that brings the second error. A throwing hand is not moving at one speed. It starts at rest, races through an arc and slows down again, all in a few tenths of a second. Every extra sample comes from an older and slower part of the swing, and it points in an older direction.

So ==a short window is noisy==, and ==a long window is wrong==. Averaging lets you choose how much of each you get. It cannot remove both.

## The finger is late

There is a third error, and it is often the largest. A real ball rolls off the fingers. A virtual one ==waits for a trigger to pass a threshold==. If that happens 30 ms after the fastest moment, the hand in our model has turned by about 20 degrees. The last frame then holds the correct speed and the wrong direction, and the coin flies too low.

Players do feel small errors in timing. In a study at Trinity College Dublin, people watched animated throws whose release was moved by up to 50 ms. A shift of 10 ms went unnoticed. From 20 ms on, people reported a changed throw more often than they did for the original.

Charlie Deck, who made a VR game about throwing, attacks the delay at the source. The release fires when the trigger has eased by a set amount from its highest value since the grab, and not when it is fully open. Do this first. Every millisecond you save here is one the estimator does not have to guess.

## What shipped toolkits do

| Toolkit | Samples it reads | What it returns |
| --- | --- | --- |
| Godot XR Tools | The last 5 | Total distance over total time |
| Unity XR Interaction Toolkit | Up to 0.25 s, at most 20 frames | A weighted average, times 1.5 |
| SteamVR plugin, short estimation | The last 5 | The plain average |
| SteamVR plugin, advanced estimation | The fastest of the last 10 | The average of two frames that end there |

These are defaults, and each can be changed. Unity's weights come from a curve that is flat until you edit it. The scale of 1.5 makes up for some of the speed that a long average loses. It cannot turn the throw back in the right direction.

Deck tried an average first, and testers threw extra hard, as if under water. The peak was fast enough but often pointed the wrong way, because one noisy sample decided it. A straight line through the last few measurements worked best. The method in this lesson joins the last two ideas: ==find the fastest moment, then fit a line there==.

## Test it

This is Python 3 with no packages. It swings a model arm, adds 2 mm of noise, varies each release by 12 ms and counts how many throws land in a chest 0.9 m wide.

```python
from math import cos, sin, pi, hypot, sqrt
from random import Random

HZ, G = 90, 9.81
REACH, SHOULDER, SWEEP, SWING = 0.6, 1.25, 2.4, 0.38
RIM, HALF = 0.4, 0.45                 # the chest: height of its rim, half its width

def hand(t):
    u = min(1, max(0, t / SWING))
    a = 112 * pi / 180 + SWEEP / 2 - SWEEP * u**3 * (10 - 15 * u + 6 * u * u)
    return REACH * cos(a), SHOULDER + REACH * sin(a)

def slope(s):
    """Least-squares line through (t, x, y) samples. Two samples give their difference."""
    mid = sum(p[0] for p in s) / len(s)
    tt = sum((p[0] - mid) ** 2 for p in s)
    return [sum((p[0] - mid) * p[k] for p in s) / tt for k in (1, 2)]

def last_frame(s):
    return slope(s[-2:])

def average(s, frames):
    a, b = s[-1 - frames], s[-1]
    return [(b[k] - a[k]) / (b[0] - a[0]) for k in (1, 2)]

def peak_fit(s, fit=5, back=8):
    lines = [slope(s[end - fit:end]) for end in range(len(s) - back, len(s) + 1)]
    top = max(lines, key=lambda v: hypot(*v))
    now = slope(s[-4:])
    return now if hypot(*now) < 0.35 * hypot(*top) else top   # the hand had stopped

def landing(p, v):
    return p[0] + v[0] * (v[1] + sqrt(max(0, v[1]**2 + 2 * G * (p[1] - RIM)))) / G

def true_velocity(t, e=1e-5):
    a, b = hand(t - e), hand(t + e)
    return [(b[k] - a[k]) / (2 * e) for k in (0, 1)]

CHEST = landing(hand(SWING / 2), true_velocity(SWING / 2))
WAYS = {
    "last frame": last_frame,
    "average, 5 frames": lambda s: average(s, 5),
    "average, 0.25 s": lambda s: average(s, 22),
    "same, times 1.5": lambda s: [1.5 * c for c in average(s, 22)],
    "peak, then line": peak_fit,
}

def test(way, late_ms, noise_mm=2, throws=4000):
    r, hits, total = Random(1), 0, 0
    for _ in range(throws):
        release = SWING / 2 + r.gauss(late_ms, 12) / 1000
        t, s = -0.3 + r.random() / HZ, []
        while t <= release:
            x, y = hand(t)
            s.append((t, x + r.gauss(0, noise_mm) / 1000, y + r.gauss(0, noise_mm) / 1000))
            t += 1 / HZ
        v = way(s)
        hits += abs(landing(s[-1][1:], v) - CHEST) < HALF
        total += hypot(*v)
    return f"{100 * hits / throws:4.0f}% {total / throws:4.1f} m/s"

print(f"{'release is late by':20}" + "".join(f"{ms:>9} ms   " for ms in (0, 30, 60)))
for name, way in WAYS.items():
    print(f"{name:20}" + "  ".join(test(way, ms) for ms in (0, 30, 60)))
```

It prints:

```text
release is late by          0 ms          30 ms          60 ms   
last frame            68%  7.0 m/s    22%  6.9 m/s     0%  6.2 m/s
average, 5 frames     57%  6.4 m/s    84%  6.8 m/s    10%  6.6 m/s
average, 0.25 s        0%  2.6 m/s     0%  3.3 m/s     0%  3.8 m/s
same, times 1.5        0%  4.0 m/s     0%  5.0 m/s    22%  5.8 m/s
peak, then line       75%  6.6 m/s    86%  7.0 m/s    69%  7.0 m/s
```

Read the second row first. The short average looks excellent at 30 ms. Its samples are 28 ms old on average, so its lag cancels the finger's delay by luck. Another player, or another trigger, has another delay, and at 60 ms the same code hits one throw in ten. The last row does not win everywhere by much. It wins by ==staying usable in all three columns==.

Our swing is short and even, which is hard on the 0.25 s average. A slow underarm toss loses less. Use the shape of the table and measure your own numbers: record real throws in a headset with their times, and run every estimator on the same recording.

## Measure the hand, not the hammer

A rigid object turns as well as moves. A point at distance r from the hand has the hand's velocity plus the turn rate times r. A wrist can turn at 10 radians per second without effort. An object held 30 cm away then moves at 3 m/s while the hand stands still.

That is correct physics, and it feels wrong. The player's muscles know the weight of the controller, not of the hammer on the screen. For that reason Deck measures at the controller's own ==center of mass==. If your game wants heavy tools to swing like real ones, use the object's center on purpose, and tell the player with sound and haptics.

## From the room to the world

OpenXR returns a velocity in the space you ask for, which is normally the play area. The game may have turned and moved that area since. ==Rotate the velocity by the rig==, then add the rig's own velocity if the player is walking or riding. Angular velocity needs the same rotation. OpenXR also sets a flag for each of the two when it is valid. If a flag is missing, use your own history instead of a zero.

## When it goes wrong

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Every throw is short | The window reaches into the slow start | Look back for the peak; read fewer samples |
| Throws go too low or into the floor | The release is detected late | Raise the trigger threshold; look back |
| Same motion, different distances | Two noisy samples decide the speed | Fit a line through about five |
| A flick sends things across the room | The velocity is measured at the object | Measure at the controller |
| Things fly off when put down | The look back finds an earlier quick move | Compare with the speed at release |
| The object drops straight down | The body was still kinematic, or the last two samples were the same pose | Make it dynamic first; skip repeated poses |
| Throws turn with the player | Tracking space was used as world space | Rotate by the rig |
