---
name: game-verify
description: "Proves a game change by measuring the running game. Use after changing how a game plays, feels, looks, performs or syncs online, when choosing what to measure, taking before and after numbers or screenshots, or running, driving or profiling a game from the command line. Has recipes for jump arcs, input latency, camera jitter, frame time, screenshot diffs, network divergence and determinism, headless commands for Godot, Unity, Unreal and browser games, a page for Roblox, and a way to write a project-local verify skill. Not for plain code edits whose result is plain to read."
---

# Game verify

You can edit a game, but you cannot see it or feel it. A jump that "feels floaty", a camera that "jitters" or water that "looks fake" is invisible to you until it becomes a number or an image. A change can compile, pass every test and still make the game worse, and reading your own code again tends to confirm it. What settles it is evidence from outside your reasoning: a run, a measurement, a render.

Open this when you want proof that a change worked. Skip it when the edit is plain code with a plain result.

## The loop

Turn each outcome into a number or an image, take it before the change, take it again after, and compare.

- **Number:** apex height, frame time, packets dropped, pixels changed. Write it to a CSV from inside the game, then summarise it with a few lines of Python.
- **Image:** a screenshot or a short sequence from a fixed camera. Compare it with the one from before, and with a reference of what good looks like when there is one.
- **Repeatable:** fix the random seed, the time step and the input, so two runs of the same build give the same result. If they do not, the comparison means nothing. See [determinism](determinism.md).

1. **Reproduce first.** Write the probe and run it on the current build. It should show the problem (the late jump is rejected, the frame spikes). A check that already passes before the fix proves nothing.
2. **One check for each outcome.** A request with three outcomes needs three measurements. One passing test proves one behaviour, and a fix aimed at a single test tends to be partial.
3. **Change one thing**, then run the same probes again. If two fixes that share an assumption fail the same probe, stop tweaking: write down that premise and test it directly before trying a third.
4. **Look where it is weakest.** For anything judged by eye or by feel, capture the worst case and not the flattering one: the grazing angle, the horizon, fast motion, the lowest frame rate players use, the largest crowd. Compare it with the bar you set (a reference image, a shipped game's numbers, the list of first-try signs in the lesson) and name the weakest thing you see. Fix that, measure what the fix cost, and repeat while a pass still finds something that matters.
5. **Try something that should fail.** Push past the edge the fix promises: a press just outside the window, the next frame rate up, twice the objects. The fix should hold up to its limit and stop there.
6. **Rerun what worked before.** Run the checks for behaviour that shares state with the change: other abilities, other frame rates, other objects acting on the same body. Changes break neighbours more often than they break their own target.
7. **Act on what the check finds.** A failure in your own output is yours to fix or to report plainly as unfinished, including one that was there before you started. Do not deliver over a red check without saying so.
8. **Show the output.** Put the numbers, or the before and after image, in the reply with the command that produced them and a clear verdict (pass, fail or inconclusive).

Unit tests can all pass while the game is broken, so measure the running game, not just the functions.

When you cannot run or see the game, say so. Use the nearest thing you can measure (step the simulation in a test, compute the curve from the constants, count the draw calls in the code) and say which outcome that leaves unproved.

Guessing is cheap and often right. Measuring is for when a wrong guess costs a round trip with the user, or when "better" has to be shown.

## What to measure

| Symptom | Measure | Recipe |
| --- | --- | --- |
| Jump feels floaty, heavy or short | Apex height, time to apex, air time, hang time | [feel](feel.md) |
| Controls feel late or mushy | Frames from input to first visible response | [feel](feel.md) |
| Jumps at ledges or just before landing are lost | Does a press N ms off the edge still jump, at 30, 60 and 144 fps? | [feel](feel.md) |
| Camera jitters or lags | Camera jerk, velocity sign flips, step spread | [feel](feel.md) |
| Hits feel weightless | Frames the world stands still at contact | [feel](feel.md) |
| It lags or is slow | Median and p99 frame time, CPU time against GPU time, vetted across alternating runs | [performance](performance.md) |
| Freezes or stutters now and then | Frames over 2× the median, GC bytes per frame, first run against second run | [performance](performance.md) |
| Slow only with many objects | Median frame time at 100, 200, 400, 800 objects | [performance](performance.md) |
| Flicker, shimmer, z-fighting | Pixels that change between frames of a still camera | [visual](visual.md) |
| Looks wrong after a rendering change | Before and after screenshot diff; overdraw, wireframe or normals view | [visual](visual.md) |
| Looks flat, muddy, busy or cheap, or you are about to call a render done | Ordered look at one frame: small, gray, focus, color, crops; value spread, cut edges, text contrast | [visual](visual.md) |
| Banding in a gradient | Longest flat run along a ramp | [visual](visual.md) |
| Rubber banding, snapping, desync online | Position difference between server and client; snaps per minute; KB/s | [network](network.md) |
| Different result every run, or at another frame rate | First frame where two state hashes differ | [determinism](determinism.md) |

## Run the game

Open the page for the project's engine to run probes, capture screenshots or write a reusable project-local verify skill:

| Engine | Page | One-line start |
| --- | --- | --- |
| Godot 4 | [engines/godot.md](engines/godot.md) | `godot --headless --path . --scene res://tests/probe.tscn --fixed-fps 60 --quit-after 300` |
| Unity 6 | [engines/unity.md](engines/unity.md) | `Unity.exe -batchmode -nographics -projectPath P -executeMethod Ns.Class.Method -quit` |
| Unreal 5 | [engines/unreal.md](engines/unreal.md) | `UnrealEditor-Cmd.exe Proj.uproject -unattended -nullrhi -ExecCmds="Automation RunTests Name; Quit"` |
| Browser | [engines/web.md](engines/web.md) | Playwright script opening the page and reading `window.__game.state()` |
| Roblox | [engines/roblox.md](engines/roblox.md) | `rojo build -o build.rbxlx`, then a playtest in Studio. Copied from the documentation, not run |

Headless means no pixels. If you need screenshots or GPU frame times, run with a renderer (or a virtual display) and leave out the headless switch.

## The machine may be shared

Other people, editors or agents may be using the same computer while you run, profile or render.

- Stop only what you started, by the exact process id you launched. Stopping by name can end someone else's editor or build.
- Stay out of projects, engine installs, caches and temp folders that are not yours, and give your run its own output and data folder.
- Avoid work that can hang the GPU or fill its memory: prefer a small window, a short run and a capped frame count, and run heavy jobs one at a time. A headless browser may draw 3D on the CPU and fill it, so [ask for the graphics card](engines/web.md) first.
- A timing taken while something else uses the machine is not a result. Check the load, alternate runs, and report `inconclusive` when the spread is larger than the difference.

## Write a project-local verify skill

When a project has no scripted way to boot, drive inputs and prove behaviour, open [project-skill.md](project-skill.md) together with the engine page above to interview the repo and write a committed `verify-<game>` skill (Launch, Doctor, Drive, Evidence, Cleanup and a scenario map), proved end to end once before handing it off.

## Habits that keep a check honest

- Same machine, same scene, same build type (editor numbers are not player numbers).
- Skip the first seconds so shaders and caches settle, and alternate before and after runs (`A, B, A, B`) when reporting a speedup.
- Confirm the work actually ran without errors (nothing culled off-screen, no failed shader or skipped tick).
- Report the numbers, run count, spread and verdict in a line. Say `inconclusive` when noise exceeds the difference or you cannot name the limit, and say what you could not check and why.
- Keep the probe small. A 30-line scene or script that logs a CSV beats a framework.
- A flag you are unsure of is not an error. Each engine page cites its sources. Run the command once before building on it.

If you do not yet know what the symptom is or what good looks like, start with [gamedev](../gamedev/SKILL.md), then come back here to measure it.
