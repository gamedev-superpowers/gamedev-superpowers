# Automated playtest bots

Also called: automated testing, playtest bots, gameplay tests, functional tests, continuous integration, test automation, Gauntlet, Unity Test Framework, smoke test.

Let bots play every level on every build and report what broke. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/automated-playtest-bots/

## Symptoms

- a change broke old levels and nobody noticed
- testers keep finding the same regressions
- we cannot replay every level after every change
- tests fail randomly
- generated levels are sometimes unwinnable

## Use it when

Use unit and gameplay tests as soon as systems have rules that can regress (combat math, progression, save data). Use reachability bots for games with many levels or generated content, and smoke-test bots (load every level, walk around, check for crashes and frame spikes) for any shipped game. Use learned agents (reinforcement learning) only when scripted search cannot cover the space, as in large open worlds.

## Not when

Do not write bots for a short game with a few levels you replay yourself every day. Do not let a flaky test stay in the suite; fix or quarantine it. Do not treat a passing bot run as proof a level is fun or fair.

## Targets and checks

Track per build: tests run, new failures, flaky rate (target: under 1%), suite time. Break something on purpose (lower jump height) and check the bot run turns red and names the affected levels. Make sure every failure links to a seed or replay that reproduces it.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Build a test pyramid: unit tests for pure logic; gameplay tests that load a tiny map, set up a situation, advance a fixed number of ticks headless and assert outcomes; reachability bots that, for every level, search from start to goal using the game's real movement capabilities (jump height/distance from the character settings, not hard-coded) and report unreachable goals and stuck points. Run headless in CI on every commit for unit/gameplay tests and nightly for full-level bots; fail the build on new failures; attach seed, level and the bot's path to the report. Track flaky tests and quarantine them.

- **Unity:** Unity Test Framework (NUnit) for Edit Mode and Play Mode tests, run headless with -batchmode -runTests in CI; use NavMesh.CalculatePath or your own search for reachability bots; ML-Agents for learned exploration.
- **Unreal:** Automation tests (IMPLEMENT_SIMPLE_AUTOMATION_TEST, Functional Test actors placed in test maps) run with the Session Frontend or -ExecCmds="Automation RunTests"; Gauntlet orchestrates packaged-build tests on devices.
- **Godot:** Use GUT or GdUnit4 for unit and scene tests and run Godot headless (--headless) in CI; write reachability bots with NavigationServer queries or grid search.

## Traps

Hard-coding the jump in the bot instead of reading the character's real settings, so the bot keeps passing after the player can no longer finish. Tests that depend on frame rate or real time and fail randomly; run gameplay tests on a fixed tick. Only testing in the editor, never in a packaged build. Long nightly suites nobody reads; report only new failures, with a link to the replay. Treating bots as a replacement for human playtests; they find breakage, not boredom.

## In VR

Bots cannot judge VR comfort, but they can catch VR breakage: walk every level with a scripted head and hand rig at standing and seated heights, check every interactable is within reach, and flag places where the player's head clips geometry.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Automated Testing of Gameplay Features in 'Sea of Thieves'](https://www.gdcvault.com/play/1026366/Automated-Testing-of-Gameplay-Features) (Robert Masella, 2019). How Rare wrote thousands of unit, integration and gameplay tests for a live game, ran them on every check-in and kept them fast and reliable.
- [Augmenting automated game testing with deep reinforcement learning](https://doi.org/10.1109/CoG47356.2020.9231552) (Joakim Bergdahl, Camilo Gordillo, Konrad Tollmar, Linus Gisslén, 2020). EA SEED's agents that explore levels to find unreachable areas, exploits and stuck spots that scripted bots miss.
- [Automation Test Framework in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/automation-test-framework-in-unreal-engine) (Epic Games). Unreal's unit, feature and functional tests, run from the editor or headless on a build machine.
- [Unity Test Framework](https://docs.unity3d.com/Packages/com.unity.test-framework@1.4/manual/index.html) (Unity Technologies, 2024). Edit Mode and Play Mode tests with NUnit, run from the command line in CI.

Shipped games:

- **League of Legends**: Riot built Chronobreak so tournament officials could replay server inputs up to a chosen moment and reconnect players there. To test playback, engineers compared named game fields frame by frame against the live match. [Determinism in League of Legends: Fixing Divergences](https://www.riotgames.com/en/news/determinism-league-legends-fixing-divergences)
- **Darkest Dungeon II**: Cut the world into small tiles that rotate and mirror, ban turns the camera cannot follow, and give artists a tool that shows how often each tile will appear. [Evolving Worlds from Chaos: The Art-Led Approach of 'Darkest Dungeon 2's' Procedural Generation](https://www.youtube.com/watch?v=9j3I3owY8a8)
