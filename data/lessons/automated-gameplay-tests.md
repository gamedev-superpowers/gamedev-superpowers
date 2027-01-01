## The skeletons that got dumber

A change goes into Sea of Thieves, and skeletons start to forget you the moment something blocks their view. The programmer watched them before submitting, on an open test level with nothing to hide behind. The testers saw nothing odd either. Weeks later, players post that the skeletons seem less aggressive. By then thousands of other changes sit between the bug and its cause.

Robert Masella tells that story in [Rare's GDC 2019 talk](https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf). The first instinct, "we should play more carefully", does not scale: every change would have to be played in every place by someone who remembers how it used to feel. A test remembers. It builds the situation, runs the real game and ==checks the one thing that must stay true==.

## Pick the smallest test that can fail

| Size | What it builds | Good for | At Rare |
| --- | --- | --- | --- |
| ==Unit test== | A function or a class | Damage sums, inventory rules, save round trips | About 0.1 s |
| Actor test | A few game objects, ticked by the test | A shadow skeleton that changes state in the light | Ran the code with real components, without a map |
| ==Integration test== | A small map that plays a feature | Walking to the wheel, using it, the ship turning | About 20 s typical |

Do the arithmetic before you choose. The Sea of Thieves suite shown in the talk had 5,290 unit tests and 1,260 integration tests. At the timings above, the unit tests add up to under 9 minutes of one machine, and the integration tests to 7 hours. Rare aimed to check a change in under an hour, and saw developers queue for half a day when tests grew slow. Their answer was the middle row: test the main path of a feature once in a map, and test the failures and edge cases with actor tests. They ran about 12 actor tests for each integration test.

## A game and its tests

This is a whole platformer in the smallest form that still has a jump, a pit and ==coyote time== (a jump still counts for a moment after the ledge), followed by its tests. Save it as `jumptests.py` and run `python jumptests.py`. It needs Python 3.7 or later and nothing else.

```python
"""A small platformer and its tests. Run: python jumptests.py"""
from dataclasses import dataclass, field

DT = 1 / 60  # fixed step: the same inputs give the same run on any machine


@dataclass
class Tuning:
    run_speed: float = 6.0    # m/s
    jump_speed: float = 9.0   # m/s
    gravity: float = 30.0     # m/s^2
    coyote: float = 0.10      # s after a ledge in which a jump still counts


@dataclass
class Game:
    """Ground up to x = 4, a 2 m pit, ground again from x = 6."""
    tune: Tuning = field(default_factory=Tuning)
    x: float = 0.0
    y: float = 0.0
    vy: float = 0.0
    frame: int = 0
    air_time: float = 0.0
    jumped: bool = False
    was_down: bool = False
    held: set = field(default_factory=set)

    def floor_here(self):
        return self.x < 4.0 or self.x >= 6.0

    @property
    def grounded(self):
        return self.y == 0.0 and self.floor_here()

    @property
    def dead(self):
        return self.y < -3.0

    def step(self):
        old_x, old_y = self.x, self.y
        if "right" in self.held:
            self.x += self.tune.run_speed * DT
        down = "jump" in self.held
        can_jump = not self.jumped and (self.grounded or self.air_time <= self.tune.coyote)
        if down and not self.was_down and can_jump:
            self.vy, self.jumped = self.tune.jump_speed, True
        self.was_down = down
        if not self.grounded or self.vy > 0:
            self.vy -= self.tune.gravity * DT
            self.y += self.vy * DT
        if self.floor_here() and old_y >= 0.0 >= self.y:
            self.y, self.vy, self.jumped = 0.0, 0.0, False
        elif self.floor_here() and self.y < 0.0:
            self.x = old_x  # the far wall of the pit
        self.air_time = 0.0 if self.grounded else self.air_time + DT
        self.frame += 1


# ---- test helpers -------------------------------------------------------

def run_until(game, done, timeout=600):
    """Step until done(game) is true. Never wait a fixed time."""
    for _ in range(timeout):
        if done(game):
            return
        game.step()
    raise AssertionError(f"timed out: frame {game.frame}, x {game.x:.2f}, y {game.y:.2f}")


def run_frames(game, count):
    for _ in range(count):
        game.step()


def landed_or_dead(game):
    return game.dead or (game.grounded and game.x >= 6.0)


def jump_late(tune, late):
    """Run right, leave the ledge, press jump `late` frames afterwards."""
    game = Game(tune)
    game.held = {"right"}
    run_until(game, lambda g: not g.grounded)
    run_frames(game, late)
    game.held = {"right", "jump"}
    run_until(game, landed_or_dead)
    return game


# ---- tests: each one builds its own game --------------------------------

def test_jump_height_fits_the_level(tune):
    game, highest = Game(tune), 0.0
    game.held = {"jump"}
    game.step()
    while not game.grounded:
        highest = max(highest, game.y)
        game.step()
    # the level design promises ledges up to 1.2 m and walls from 1.5 m
    assert 1.2 <= highest <= 1.5, f"jump reaches {highest:.2f} m"


def test_press_just_after_the_ledge_still_jumps(tune):
    game = jump_late(tune, late=4)
    assert not game.dead, f"fell at x {game.x:.2f}"


def test_press_long_after_the_ledge_falls(tune):
    game = jump_late(tune, late=12)
    assert game.dead, "jumped from thin air"


def test_same_inputs_same_run(tune):
    def trace():
        game, seen = Game(tune), []
        # recorded as frame numbers, not times
        script = {0: {"right"}, 36: {"right", "jump"}, 40: {"right"}}
        for frame in range(120):
            game.held = script.get(frame, game.held)
            game.step()
            seen.append((game.x, game.y, game.vy))
        return seen
    assert trace() == trace()


TESTS = [value for name, value in list(globals().items()) if name.startswith("test_")]


def run_all(tune):
    failures = []
    for test in TESTS:
        try:
            test(tune)
        except AssertionError as error:
            failures.append(f"  FAIL {test.__name__}: {error}")
    return failures


if __name__ == "__main__":
    import sys
    failures = run_all(Tuning())
    print(f"shipping values: {len(TESTS) - len(failures)}/{len(TESTS)} pass", *failures, sep="\n")
    # break the game on purpose: every change below must be noticed
    for change in ({"coyote": 0.0}, {"coyote": 0.5}, {"jump_speed": 7.0}, {"jump_speed": 12.0}):
        caught = run_all(Tuning(**change))
        print(f"{change}:", *(caught or ["  NOT CAUGHT"]), sep="\n")
    sys.exit(1 if failures else 0)
```

It prints:

```text
shipping values: 4/4 pass
{'coyote': 0.0}:
  FAIL test_press_just_after_the_ledge_still_jumps: fell at x 6.00
{'coyote': 0.5}:
  FAIL test_press_long_after_the_ledge_falls: jumped from thin air
{'jump_speed': 7.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 0.76 m
{'jump_speed': 12.0}:
  FAIL test_jump_height_fits_the_level: jump reaches 2.30 m
```

The second half of that output is the part people skip. A test that has never failed has not shown that it can. Break the rule, watch the right test go red with a message you can act on, then restore it. When you fix a bug, run the new test on the old code first.

## What makes these tests hold

**They assert outcomes.** "The player is alive on the far side" ==survives a rewrite of the jump code==. "`air_time` is 0.0667 on frame 44" does not. Rare's talk walks through the trap: a test turns a ship's wheel and checks it on the same frame, a refactor applies the turn one frame later, and the test fails although the wheel still works.

**The design number is written in the test.** `1.2 <= highest <= 1.5` comes from what the levels were built for. Computing the expected height from `jump_speed` would agree with any value you typed, and catch nothing.

**Waits end on an event.** `run_until` stops as soon as the thing happens and fails after a generous limit. A fixed wait is either too short on a slow machine or wasted on a fast one. [Riot's League of Legends tests](https://www.riotgames.com/en/news/automated-testing-league-legends) took all sleeps out of their test library after early ones made tests depend on the hardware.

**Time, chance and input are fixed.** A fixed step, a seeded random generator and input stored as frame numbers make a failure happen again. [Retro City Rampage](https://www.gdcvault.com/play/1021826/Automated-Testing-and-Instant-Replays) builds on this: recorded input and a deterministic engine let each build play itself. See the replay and determinism lessons for what breaks it.

**Each test makes its own world.** Shared state turns one failure into ten and makes results depend on order. Watch for static variables, singletons and save files left on disk.

## The same ideas in your engine

| Engine | Tools | Run without a window |
| --- | --- | --- |
| Unity | Test Framework: `[Test]`, `[UnityTest]`, `InputTestFixture` | `Unity.exe -runTests -batchmode -projectPath . -testPlatform PlayMode -testResults results.xml` |
| Unreal | Automation tests, latent commands, Functional Test actors | `UnrealEditor-Cmd.exe MyGame.uproject -ExecCmds="Automation RunTests MyGame; Quit" -unattended -nullrhi` |
| Godot | GUT, gdUnit4 or a probe scene | `godot --headless --path . -s addons/gut/gut_cmdln.gd -gdir=res://test -gexit` |

Three traps cost an afternoon each. In Unity, adding `-quit` to a test run closes the editor before the tests finish. In Godot, `Input.action_press` changes what `Input.is_action_pressed` reports but does not call `_input`, so use `Input.parse_input_event` for code that listens for events. With no rendering, as under `-nullrhi`, you ==cannot test what the screen shows==.

The plugin's `game-verify` skill carries probes for each engine and for web games. A web game can expose its state and a step function on a development build and be driven from Playwright.

## When a test fails at random

A ==flaky test== passes and fails on the same code. It costs more than no test, because people learn that red means "run it again", and the next real failure gets the same treatment.

Rare's build system retried a failed test once. If it failed again, the build went red. A test that kept failing went to quarantine: it still ran, but no longer blocked anyone, and its author was told. If nobody fixed it in time, it was deleted. [Martin Fowler's advice](https://martinfowler.com/articles/nonDeterminism.html) adds a limit on how many tests may sit in quarantine, so it cannot become a place where coverage goes to die.

==A retry hides a flaky test==; it does not fix one. Look for a fixed wait, shared state, a clock or an unseeded random number. Sometimes the game is at fault: a race that fails one run in thirty will also fail for one player in thirty.

## What it costs and what it cannot do

Rare's account is frank about the price. Tests take time to write and infrastructure to run. They slow down work while you are still searching for what is fun, so the team prototyped on separate branches without them. And a suite does not see a bad animation, a muddy sound or a jump that is correct and dull. People do that.

The return they reported: the time to verify a build fell from 10 days on Kinect Sports Rivals to a day and a half on Sea of Thieves, and the full-time test team went from 50 to 17. Those are two different games and a changed way of working, so ==read them as one studio's result== and not a promise.

## Questions to debug with

1. Your test passes alone and fails in the full run. What did an earlier test leave behind?
2. The suite is green and the jump is broken in the real game. Which part did the test skip: the input map, the physics step, the real level?
3. You raise the timeout and the test stops failing. Was it slow, or did it sometimes never happen?
4. A change to one number fails thirty tests. Which one of them states what the design promised?
