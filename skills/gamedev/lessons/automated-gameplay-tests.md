# Automated gameplay tests

Also called: unit test, integration test, functional test, smoke test, flaky test, quarantine, headless, regression test, continuous integration.

Change the jump and see what notices. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/automated-gameplay-tests/

## Symptoms

- how do I write tests for my game
- the same bug keeps coming back
- my game tests are flaky
- tests take too long to run
- something breaks every time I change the code
- run game tests in CI

## Use it when

Test the rules that break quietly and cost the most: damage, saves, inventory, quest state, movement numbers, anything two systems share. Add a test when you fix a bug that could come back. Hold off while you are still looking for the fun, because tests for code that changes every hour are thrown away; Rare's team prototyped on a separate branch without them. Looks, sound and feel still need a person.

## Not when

Do not chase a coverage number. Do not add a new test framework or rewrite input or simulation code in a project that did not ask for it; test through what exists and say what you could not reach. Do not delete, skip or loosen a failing test to get a green run.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Test size: a test that builds two objects is fast and steady, one that loads a level is neither
- Waiting: polling with a timeout removes most timing failures
- Determinism: a fixed step, seed and scripted input make a failure repeat
- Isolation: state shared between tests makes results depend on their order
- What is asserted: outcomes survive refactoring, internal steps do not
- When it runs: before each merge, a failure points at one change
- Flaky policy: retry once, track, quarantine, then fix or delete

## Shipping bar

What a shipped version does that a first working version leaves out: Tests run on every change and a failure blocks it; waits poll for a condition with a timeout; a failing test is retried once, tracked, and quarantined with its author told if it keeps failing; most tests build only the actors they need and a few load a map.

Signs of the first-try version, to look for in a render or a run:
- Fixed sleeps or frame counts where the test means 'wait until it happens'
- Every test loads a full level
- A test that sometimes fails is run by hand until it passes
- The suite runs only when someone remembers

Measured cost: At Rare a unit test took about 0.1 s and a typical integration test about 20 s; the Sea of Thieves suite shown in 2019 held 23,212 tests, about 5% of them integration tests.

From [Automated Testing of Gameplay Features in 'Sea of Thieves'](https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf).

## Targets and checks

Break the rule on purpose: its test fails and says what went wrong. Run the suite 20 times in a row, shuffled where the framework allows it: no test changes its result. Run it with the frame rate capped low: no test fails from timing. The run prints its duration.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add automated tests that drive the real game, using the test framework the project already has. Start from outcomes a player would notice and size each test to the outcome: a rule in plain code gets a unit test; a rule that needs actors, physics or components gets a small test that builds only those and advances frames itself; a whole feature gets one test of its main path in a small level. Use a fixed timestep and seed, feed input as actions on numbered frames, and wait by checking a condition every frame with a timeout, never by sleeping. Each test builds its own state and removes it. Run each new test without your change and watch it fail. Give one command that runs every test headless, exits non-zero on failure and prints how long it took. The game-verify skill has the headless commands and probes for each engine.

- **Unity:** Unity Test Framework: [Test] for plain code, [UnityTest] coroutines in PlayMode for frames, yield return new WaitForFixedUpdate() to advance physics, InputTestFixture to press virtual devices, Time.captureDeltaTime for a fixed frame step. Run with -runTests -batchmode -testPlatform PlayMode -testResults results.xml, without -quit.
- **Unreal:** IMPLEMENT_SIMPLE_AUTOMATION_TEST for code, latent commands to wait across frames, Functional Test actors in small test maps for features. Run with UnrealEditor-Cmd <project> -ExecCmds="Automation RunTests <filter>; Quit" -unattended -nullrhi -ReportExportPath=<dir>.
- **Godot:** GUT, gdUnit4 or a plain probe scene. Run with godot --headless --path . --fixed-fps 60, advance with await get_tree().physics_frame, and press actions with Input.action_press, or Input.parse_input_event when the code reads _input().

## Traps

Waiting a fixed two seconds instead of waiting for the thing to happen, so the test fails on a slow machine and wastes time on a fast one. Checking how the code works instead of what the game does, so a harmless cleanup breaks it. Loading a full level for every check. Leaving a random failure in place until people stop reading the results. Keeping a test for a fix that was never seen to fail without the fix.

## In VR

Drive head and hand poses from a recorded or scripted track and test grab, snap and teleport rules with no headset attached. Comfort and reach still need a person wearing one.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Automated Testing of Gameplay Features in 'Sea of Thieves'](https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf) (Robert Masella (Rare), 2019). Test sizes, timings, flaky test handling and counts from a shipped online game, with speaker notes.
- [Automated Testing for League of Legends](https://www.riotgames.com/en/news/automated-testing-league-legends) (Jim Merrill (Riot Games), 2016). Tests that drive a whole game, why sleeps were banned, and how new tests earn a place in the blocking set.
- [Friday Facts #366 - The only way to go fast, is to go well!](https://factorio.com/blog/post/fff-366) (kovarex (Wube Software), 2021). Factorio's tests, down to clicking through its interface with simulated input.
- [Automated Testing and Instant Replays in Retro City Rampage](https://www.gdcvault.com/play/1021826/Automated-Testing-and-Instant-Replays) (Brian Provinciano (VBlank Entertainment), 2015). A solo developer's recorded input replayed against a deterministic engine as a whole-game test.
- [Eradicating Non-Determinism in Tests](https://martinfowler.com/articles/nonDeterminism.html) (Martin Fowler, 2011). The causes of flaky tests and the cure for each: isolation, polling, clocks, and quarantine with a limit.
- [Automation Test Framework in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/automation-test-framework-in-unreal-engine) (Epic Games). Unreal's test types and its rules for tests that do not depend on each other.
- [Running tests from the command line (Unity Test Framework)](https://docs.unity3d.com/Packages/com.unity.test-framework@1.4/manual/reference-command-line.html) (Unity Technologies, 2026). The arguments for running Unity tests in CI, including filters, random order and retries.
- [GUT Command Line Interface](https://gut.readthedocs.io/en/latest/Command-Line.html) (GUT contributors, 2026). Running Godot tests from the command line with a test folder and an exit at the end.

Shipped games:

- **Sea of Thieves**: Run most gameplay checks as tiny actor tests in an almost empty world, and keep the slow map tests for the successful path of each feature. [Automated Testing of Gameplay Features in 'Sea of Thieves'](https://www.youtube.com/watch?v=X673tOi8pU8)
