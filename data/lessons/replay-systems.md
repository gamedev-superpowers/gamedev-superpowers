## The shot you can’t see in a replay

A ten-second run at 60 ticks per second lasts 600 ticks. Save one command per picture on a 30 Hz screen and you get only 300 commands. Which of the two ticks under picture 69 fired the shot?

An ==input replay== records what the simulation consumed. If the shot fired on tick 137, the command belongs in slot 136 of a zero-based array. The input can come from a human, a network packet or a test bot. Playback reads that slot even if the display skips a picture.

Try this in the demo. Set step variation to zero and leave the bounce seed alone. Both replays should match. Change only the seed. At the first floor bounce, the ball lands at the recorded position but leaves with a different horizontal velocity. You can catch the error before the paths separate.

## Pick what you need to recover

A racing ghost needs a convincing path. A tester investigating a missed shot needs the gun, its cooldown and every decision that led up to the shot. Those are different recording budgets.

| Recording for ten seconds | Layout | Payload |
| --- | --- | --- |
| One player’s commands | 600 ticks × 1 byte | 600 bytes |
| One ghost at 20 samples/s | 200 samples × 3 coordinates × 4 bytes | 2,400 bytes |
| Position tracks for 100 actors | 100 × 2,400 bytes | 240,000 bytes |

These counts assume fixed sample spacing and exclude headers, rotations and compression. A ==snapshot== can carry as much state as the use case needs. For a ghost, interpolate between samples and mark teleports as cuts. To **resume play**, you also need everything that can affect the next tick, including timers, pending events and the current state of each gameplay random stream.

## Record a run and break one command

Run this with Python 3. The player moves one unit on each tick with the right button held. A shot spends one round. There are no other actors or random draws, so ==position and ammunition are the entire world==.

The 20-byte header stores a four-byte format tag, two 16-bit numbers for build and tick rate, a 32-bit command count and two signed 32-bit starting values. The 600 command bytes follow in tick order. The separate diagnostic trace lets us compare the replay against the original run.

```python
from struct import Struct

HEADER = Struct("<4sHHIii")
RIGHT, FIRE = 1, 2
BUILD, HZ = 7, 60

def step(state, command):
    x, ammo = state
    if command & RIGHT:
        x += 1
    if command & FIRE and ammo:
        ammo -= 1
    return x, ammo

def record(start, commands):
    header = HEADER.pack(b"RPL1", BUILD, HZ, len(commands), *start)
    trace = []
    state = start
    for command in commands:
        state = step(state, command)
        trace.append(state)
    return header + commands, trace

def compare(blob, trace, interval):
    tag, build, hz, count, x, ammo = HEADER.unpack_from(blob)
    if (tag, build, hz) != (b"RPL1", BUILD, HZ):
        raise ValueError("Incompatible replay")
    if len(blob) != HEADER.size + count or len(trace) != count:
        raise ValueError("Wrong number of ticks")
    state = x, ammo
    for tick, command in enumerate(blob[HEADER.size:], 1):
        state = step(state, command)
        if tick % interval and tick != count:
            continue
        for name, expected, actual in zip(("x", "ammo"), trace[tick - 1], state):
            if expected != actual:
                return tick, name, expected, actual
    return None

commands = bytearray([RIGHT] * 600)
commands[136] |= FIRE
blob, trace = record((40, 3), bytes(commands))
assert len(blob) == 620
assert compare(blob, trace, 1) is None

broken = bytearray(blob)
broken[HEADER.size + 136] &= ~FIRE
print(compare(broken, trace, 60))
print(compare(broken, trace, 1))
```
```plain
Records a game as button presses and nothing else, and finds the moment where a replay goes wrong.

1. The recording starts with the version of the game and the state at the start. Then comes one byte per tick for the buttons. 600 ticks take 620 bytes.
2. To play it back, start from the same state and feed in the same buttons. The same rules lead to the same game.
3. To check it, compare the state with the recorded one.
4. The test removes one shot at tick 137. A check every 60 ticks reports it at tick 180, and a check at every tick reports the right one.
```

The first line prints `(180, 'ammo', 2, 3)`. The second prints `(137, 'ammo', 2, 3)`. Both runs end at x = 640. A perfect position track would have hidden the missing shot.

## How far back do you need to look?

At tick 120 the sampled fields matched. At tick 180 they differed. At least one change happened in ticks 121 through 180. An earlier difference could also have appeared and disappeared between samples. Try adding a refill at tick 150 to both simulations. The once-per-second comparison will ==miss the lost shot altogether==.

For a long match, compare compact checks at intervals. Keep a detailed trace around a reproducible failure or capture one when you reproduce it. A ==checksum== alone cannot tell you the expected ammunition count. Two playbacks can even repeat the same mistake, which is why the original run is such a useful reference.

## Seek without starting over

Save a restorable ==checkpoint== after every 120th tick, including the start at tick zero. To inspect tick 137, load the state **after** tick 120 and apply commands 121 through 137. That costs 17 steps. Starting at command 120 would apply it twice.

With that spacing, a seek needs at most 119 steps. If each checkpoint occupies 64 KiB, a ten-second log with checkpoints at 0, 120, 240, 360, 480 and 600 costs another 384 KiB. Try doubling the spacing when storage is tight, then measure how long the worst seek takes.
