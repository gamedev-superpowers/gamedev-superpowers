## Why one big step changes a jump

Your character launches at 10 m/s. Gravity takes away 20 m/s of upward speed every second. On paper the jump peaks at 2.5 m after half a second. Your game updates velocity first, then moves using the new velocity. That choice is called ==semi-implicit Euler==.

At 60 Hz you lose about 0.333 m/s before each move. At 30 Hz you lose twice as much before the first move. A ledge at 2.38 m catches one jump and stops the other.

| Simulation rate | Step duration | Highest sampled position | Difference from 60 Hz |
| --- | --- | --- | --- |
| 144 Hz | 6.94 ms | 2.465 m | +4.9 cm |
| 60 Hz | 16.67 ms | 2.417 m | 0 cm |
| 30 Hz | 33.33 ms | 2.333 m | −8.3 cm |
| 15 Hz | 66.67 ms | 2.178 m | −23.9 cm |

You can check the table with `y(n) = 10nh − 10h²n(n + 1)`, where h is the step in seconds and n counts completed steps. This sums the velocities after each gravity update. At 15 Hz, half a second falls between steps 7 and 8. Evaluate the integer steps and you’ll find the highest sample at step 7.

## Carry the time you have left

==Give physics a fixed step== and let the display run at its own rate. The ==accumulator== is the account of time that has not been spent yet. A 40 ms frame with an empty accumulator buys two 60 Hz ticks. The remaining 6.67 ms counts toward the next tick. On a fast display a frame might buy zero ticks.

The same rule applies to a button tap. A press that arrives on a zero-tick frame has to survive until a tick consumes it. If one frame runs three ticks, a single press should launch just one jump.

## Run the same jump on three displays

Run this Python 3 example. Each display supplies one second of frame times. We count time in integer nanoseconds multiplied by the physics rate, so one tick always costs exactly one billion units. This avoids rounding a 60 Hz tick down to 16 ms.

```python
SECOND = 1_000_000_000
HZ = 60
H = 1 / HZ

class Jump:
    def __init__(self):
        self.credit = self.ticks = self.dropped = 0
        self.y = self.previous = self.speed = self.peak = 0.0
        self.pending = False

    def frame(self, elapsed_ns, pressed=False):
        self.pending |= pressed
        self.credit += elapsed_ns * HZ
        steps = 0
        while self.credit >= SECOND and steps < 5:
            self.previous = self.y
            if self.pending:
                self.speed = 10.0
                self.pending = False
            self.speed -= 20 * H
            self.y += self.speed * H
            self.peak = max(self.peak, self.y)
            self.credit -= SECOND
            self.ticks += 1
            steps += 1

        # Local slow-motion policy. Keep the fraction for interpolation.
        skipped, self.credit = divmod(self.credit, SECOND)
        self.dropped += skipped
        alpha = self.credit / SECOND
        return self.previous + alpha * (self.y - self.previous)

for fps in (30, 60, 144):
    game = Jump()
    last = 0
    for frame in range(1, fps + 1):
        now = frame * SECOND // fps
        picture = game.frame(now - last, pressed=(frame == 1))
        last = now
    assert game.ticks == 60 and game.dropped == 0
    assert abs(game.peak - 145 / 60) < 1e-9
    print(fps, game.ticks, round(game.peak, 3))

hitch = Jump()
hitch.frame(110_000_000)
assert (hitch.ticks, hitch.dropped, hitch.credit) == (5, 1, 600_000_000)
```
```plain
The same jump at 30, 60 and 144 frames per second. It reaches the same height every time, because the game counts in steps of its own.

1. Each frame adds the time that has passed to an account.
2. While the account holds a sixtieth of a second, spend it on one step of the game. The time is counted in whole nanoseconds, so nothing is lost to rounding.
3. After a long hitch, take at most five steps and drop the rest. Otherwise the game would have more to catch up on with every frame.
4. What is left in the account is less than one step. It says how far to draw the player between the last two positions.
5. The test checks that all three frame rates give 60 steps and the same height.
```

All three runs print 60 ticks and a peak of 2.417 m. At 144 Hz the first picture arrives before the first tick. At 60 Hz it does too, by less than a nanosecond, because 1/60 of a second does not fit into whole nanoseconds. Move the line that clears `pending` outside the loop so it runs at the end of every frame. The 30 Hz test still passes, while ==the 60 and 144 Hz tests lose the jump==.

## What the player sees between ticks

At 144 pictures per second, 60 poses have to cover the whole second. Showing the newest pose directly holds some poses for two pictures and others for three. The returned `picture` ==blends the two latest poses== using the fraction left over.

At a fraction of 0.4, you see a pose 40% of the way from the previous tick to the latest one. That is 0.6 ticks behind the latest **completed** tick, or one full tick behind **elapsed time** when no time has been discarded. Use the blended pose for drawing. Feeding it into the next collision step would make physics depend on display timing again.

## When the step budget runs out

A tick that takes 18 ms to compute cannot keep pace with a 16.67 ms clock. Catch-up work delays the next picture and creates more work. This feedback loop is the ==spiral of death==.

The example limits each frame to five steps. A 110 ms hitch supplies 6.6 ticks. The example runs five, drops one whole tick of elapsed time and carries 0.6 forward. This slows the local game. In a network match, dropping a numbered command could change the winner. Keep the command sequence intact and use the game’s catch-up or resynchronization policy.

## What else can change the outcome?

The test gives every run the same command on the same tick. A single pending bit merges multiple presses before a tick. Queue timestamped events if their number or order matters. When an engine already owns the fixed update, use that callback and its timing rules.

Two machines can still disagree on the order of simultaneous contacts or on arithmetic rounding. Box2D’s determinism tests exercise different compilers and CPU architectures. If you promise replay compatibility, ==test the same recording on every target== you support.
