## One frame can decide a round

A fighting game runs at 60 frames per second, so a frame lasts 16.7 ms. Many moves can be punished only within 2 to 4 frames. Now put the two players 80 ms apart on the internet. The opponent's input for a frame reaches you about 5 frames later.

There are two ways to deal with that:

1. Wait. Simulate a frame only when you know the opponent's input for it. This is ==delay-based netcode==.
2. Guess. Simulate now, and repair the past when the guess turns out wrong. This is ==rollback netcode==.

Waiting delays the inputs of both players by the same number of frames, so that both machines simulate the same thing. With 5 frames of delay, every jab comes 83 ms after the press. The delay also changes with the ping, so the timing that a player knows by heart stops working. Rollback shows your own input at once, and ==hides the delay of the opponent==.

---

## Why guessing works

Players do not change their input in every frame. They hold forward for 20 frames, crouch for 30, or press a button once. So ==the simplest guess is right in most frames==: the opponent keeps doing what the last input said. When it is wrong, the game has to redo the frames in which it did not know the real input.

```text
frame:        100 101 102 103 104 105 106
real remote:   →   →   →   ↓   ↓   ↓   ↓      (crouch starts at 103)
predicted:     →   →   →   →   →   →          (last known was →)
arrives at:   105 106 107 108 109 110 111     (5 frames later)

At frame 108 the input for 103 arrives: ↓ ≠ →
  -> load the saved state from frame 103
  -> re-simulate 103..107 with ↓ (real) for 103 and ↓ (new guess) after
  -> continue at 108 as if nothing happened
```

The frames that are simulated again are never shown. Only the corrected present is drawn. If the crouch changed little in 5 frames, the player sees a small correction. If the guess hid a whole attack, the opponent jumps into the middle of it. That is why games with rollback still add 1 to 3 frames of ==input delay==, which makes the rollbacks shorter.

---

## What the simulation has to provide

Rollback only works when the simulation of the game meets these conditions:

| The simulation has to be | Why | What it takes |
| --- | --- | --- |
| Deterministic | The same inputs must give the same result on both machines, or they drift apart after a rollback | A fixed time step, whole numbers or fixed point, random numbers from a known seed, lists that are always read in the same order |
| Cheap to save and load | A snapshot is taken in every frame and loaded in every rollback | Plain arrays and structs. NetherRealm spent one to two person-years on saving and restoring state, and relied on memory copies and swapped buffers instead of repairing pointers |
| Cheap to step | Every drawn frame can need up to *N* extra steps | With a window of 8 frames, one step has about 1/9 of the frame |
| Separate from sound and picture | Sounds and particles must not start again when a frame is simulated again | Effects start from confirmed frames, or each one has an ID and plays only once |

NetherRealm gave a talk about this at GDC 2018. Its title names the budget for Mortal Kombat and Injustice 2: ==8 frames in 16 ms==.

---

## A complete rollback loop

This is a whole rollback core in Python for a game with two players. The simulation is a tiny fighting game that ==uses only whole numbers==, the same one that the demo runs. Inputs are bit masks: 1 is left, 2 is right, 4 is attack.

```python
from dataclasses import dataclass, field

def step(s, a, b):
    """Deterministic integer simulation: s = [x1, cd1, hp1, x2, cd2, hp2, hit1, hit2]."""
    s = s[:]
    for p, inp in ((0, a), (1, b)):
        o = p * 3
        move = (1 if inp & 2 else 0) - (1 if inp & 1 else 0)
        if s[o + 1] < 18:
            s[o] = max(40, min(600, s[o] + move * 3))
        if s[o + 1] > 0:
            s[o + 1] -= 1
        elif inp & 4:
            s[o + 1] = 30
        if s[o + 1] == 0:
            s[6 + p] = 0
    if s[3] - s[0] < 36:                      # keep the fighters apart
        m = (s[0] + s[3]) // 2
        s[0], s[3] = m - 18, m + 18
    for p in (0, 1):
        o, e = p * 3, (1 - p) * 3
        active = 20 <= s[o + 1] <= 24
        if active and not s[6 + p] and s[3] - s[0] < 76:
            s[6 + p] = 1
            s[e + 2] = s[e + 2] - 1 if s[e + 2] > 1 else 10
            s[e] += -14 if p else 14
    return s

@dataclass
class Rollback:
    delay: int                                 # local input delay in frames
    window: int = 8                            # max frames we may roll back
    frame: int = 0
    state: list = field(default_factory=lambda: [220, 0, 10, 420, 0, 10, 0, 0])
    saved: dict = field(default_factory=dict)  # frame -> state at start of frame
    local: dict = field(default_factory=dict)  # frame -> local input (already delayed)
    used: dict = field(default_factory=dict)   # frame -> remote input we simulated with
    remote: dict = field(default_factory=dict) # frame -> confirmed remote input
    last_confirmed: int = -1
    rollbacks: int = 0

    def guess(self, f):
        if f in self.remote:
            return self.remote[f]
        return self.remote.get(self.last_confirmed, 0)   # repeat the last known input

    def receive(self, f, inp):
        """Called when the opponent's input for frame f arrives."""
        self.remote[f] = inp
        while self.last_confirmed + 1 in self.remote:
            self.last_confirmed += 1

    def can_advance(self):
        return self.frame - self.last_confirmed <= self.window   # else stall a frame

    def advance(self, pressed_now):
        self.local[self.frame + self.delay] = pressed_now
        # 1. find the oldest frame whose guess was wrong
        wrong = [f for f, r in self.remote.items()
                 if f < self.frame and f in self.used and self.used[f] != r]
        if wrong:
            start = min(wrong)
            s = self.saved[start]
            for f in range(start, self.frame):            # 2. re-simulate to now
                self.saved[f] = s
                self.used[f] = self.guess(f)
                s = step(s, self.local.get(f, 0), self.used[f])
            self.state = s
            self.rollbacks += 1
        # 3. simulate the new frame
        self.saved[self.frame] = self.state
        self.used[self.frame] = self.guess(self.frame)
        self.state = step(self.state, self.local.get(self.frame, 0), self.used[self.frame])
        self.frame += 1
        # 4. forget what can never be rolled back again
        for f in [f for f in self.saved if f < self.frame - self.window - 2]:
            del self.saved[f]
```
```plain
A small fighting game for two players that does not wait for the network.

1. The rules use only whole numbers, so both computers get the same result.
2. Your own button counts a few frames late. This gives it time to reach the other side.
3. If the button of the other player has not arrived, guess that they still do the same as before, and play on. Keep a copy of each frame.
4. If the real button arrives and the guess was wrong, go back to that frame, and play everything up to now again. The players see only the result.
5. If the other side is more than 8 frames behind, wait. Copies that are too old to go back to are deleted.
```

The test below plays against a simulated opponent with latency. At every confirmed frame, it compares the state with a simulation that knew all inputs from the start.

```python
import random

def opponent(f):                       # holds each input ~14 frames
    random.seed(f // 14)
    return random.choice([0, 1, 2, 4, 5, 6])

def me(f):
    random.seed(10_000 + f // 20)
    return random.choice([0, 1, 2, 4, 5, 6])

LATENCY, DELAY = 5, 2                  # frames
rb = Rollback(delay=DELAY)
truth = [220, 0, 10, 420, 0, 10, 0, 0]
truth_at = {}
for F in range(3000):
    arrived = F - LATENCY + DELAY      # remote also delays its own input by DELAY
    if arrived >= 0:
        rb.receive(arrived, opponent(arrived))
    truth_at[F] = truth
    rb.advance(me(F))
    truth = step(truth, rb.local.get(F, 0), opponent(F))
    c = rb.last_confirmed
    if c >= 0 and c + 1 in rb.saved and c + 1 in truth_at:
        assert rb.saved[c + 1] == truth_at[c + 1], F
print("rollbacks:", rb.rollbacks, "state matched at every confirmed frame")
```
```plain
A test with 3,000 frames, in which every button of the other player takes 5 frames to arrive. A second copy of the game gets all buttons at once, so it knows the truth. Every frame that can no longer change has to match this copy.
```

With 5 frames of latency and 2 of input delay, only 3 frames are ever guessed. So no rollback goes back more than 3 frames.

---

## Choosing the input delay

Every frame of input delay is ==one frame less to guess==. This is the trade for a latency of 5 frames one way, which is about 83 ms:

| Input delay | Frames guessed | Your own input | Largest correction you can see |
| --- | --- | --- | --- |
| 0 | 5 | at once | the opponent jumps by 5 frames of movement |
| 2 | 3 | after 33 ms, rarely noticed | 3 frames |
| 5 | 0 | after 83 ms, heavy | none (this is delay-based) |

Most games with rollback choose 1 to 3 frames and show players the setting. Some change it with the measured ping. That keeps rollbacks short, but the delay is no longer always the same, and competitive players usually prefer a fixed value.

---

## Common mistakes

- The machines desync after a rollback. A frame that was simulated again gave another result than the first time, because something outside the saved state had changed. That can be a static variable, a stored physics result, a random generator that was not saved, or a hash map read in another order. Exchange a checksum of every confirmed frame, and log the first one that differs.
- Effects play twice. A hit spark started in frame 103, then the rollback simulated frame 103 again and started another one. Start effects from confirmed frames, or give each one an ID (frame and source) and skip the IDs that have already played.
- Rollbacks get too long. On a bad connection, the game has to redo more frames than the processor can simulate in time, and the picture stutters. Limit the window, and freeze for one frame when it is full.
- One machine runs ahead. It then always has to guess more frames than the other. Compare how far ahead each side is, and slow the faster one down by a frame now and then, as GGPO does.
- Floating-point numbers round differently. Even with a fixed time step, another compiler or processor can give another last digit. Fighting games commonly use whole numbers or fixed point for everything that affects the match.

---

## When to use it, and when not to

Use it for fighting games, platform fighters, and sports and racing games with few players. It also suits other games in which two machines are connected directly, ==the inputs are small and the state is compact==.

Do without it when there are many players, a large physics world or thousands of units. Saving all of that and simulating it again in every frame is too expensive. Use prediction with a server that has the last word, or deterministic lockstep with input delay.

---

## Sources

- Tony Cannon, *GGPO: Good Game, Peace Out Rollback Network SDK* (open source): https://github.com/pond3r/ggpo
- Michael Stallone, *8 Frames in 16ms: Rollback Networking in Mortal Kombat and Injustice 2*, GDC 2018: https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback
- Edgegap, a written summary of that talk with its numbers: https://edgegap.com/blog/game-backend-deep-dive-mortal-kombat-x-injustice-2-rollback
- Infil, *Netcode [p1]: Fightin' Words*, 2020: https://words.infil.net/w02-netcode.html
- Glenn Fiedler, *Deterministic Lockstep*: https://gafferongames.com/post/deterministic_lockstep/
- Glenn Fiedler, *Floating Point Determinism*: https://gafferongames.com/post/floating_point_determinism/
