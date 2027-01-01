# Generate a project-local verify skill

Generic engine commands only get an agent halfway. Every real game has its own engine binary path, title screen or autoloads that stall headless runs, real input action names, and output paths. When a project has no repeatable way to drive itself and prove changes, generate a project-local skill (`verify-<game>`) that the next agent can read cold mid-task and run with no setup conversation.

Put it where the project's agent reads local skills (for example `.claude/skills/verify-<game>/SKILL.md`, `.cursor/skills/verify-<game>/SKILL.md`, or `.agents/skills/verify-<game>/SKILL.md` — match whatever convention the repo already uses).

## 1. Interview the repo, not the user

Answer every item below from the codebase first. Ask the user only what the repo cannot answer (such as where a non-PATH engine binary lives).

- **Engine and surface:** Godot, Unity, Unreal, or browser (Canvas, WebGL, WebGPU, Three.js, Phaser, PixiJS), or Roblox. Check the matching engine page for the exact files to read: [Godot](engines/godot.md), [Unity](engines/unity.md), [Unreal](engines/unreal.md), [web](engines/web.md), or [Roblox](engines/roblox.md).
- **Run:** exact command to boot the game (headless for logic/physics/CSV numbers, rendered or offscreen for screenshots/GPU numbers). Note how to skip title screens, intro cutscenes, splash prompts, and autoload menus so the run never stalls waiting for a human click.
- **Drive:** real input actions, test scenes, debug hooks (`window.__game`, console commands, `InputTestFixture`, `Input.action_press`), and fixed-step/seed switches already in the repo.
- **Observe:** where CSVs, screenshots, logs, and profiler captures are written, and how to confirm the game did not error or skip work.
- **Isolate:** whether two instances can run side by side (ports, `user://` or temp data dirs, single-instance locks). If not, state that explicitly so an agent never corrupts a running editor or player session.

If the checkout does not build or boot as-is, fix or report that first. A verify skill written against a broken base teaches broken commands.

## 2. Write `verify-<game>/SKILL.md`

Include YAML frontmatter (`name: verify-<game>` and a third-person `description` naming the game, engine, and when to use it) so agents register it, then write these sections grounded in what the repo actually has (no placeholders left):

- **Launch:** the exact command that boots the game into a repeatable state from a clean run, what ready signal means it is usable (not just that a process started), and which flags switch between headless logic probes and rendered screenshots.
- **Doctor:** one read-only check that answers "is this setup runnable right now?" — engine binary found and version matches the project, target scene or dev server reachable, expected output folder writable, no stale process holding the port or lock. Run this first whenever a probe behaves strangely.
- **Drive:** concrete commands using this project's real scene paths, input action names, and hooks — not generic examples. Prefer deterministic fixed-step and fixed-seed runs ([determinism.md](determinism.md)) over wall-clock sleeps and pixel coordinates.
- **Evidence:** exact paths for CSV logs and screenshots, plus what counts as proof: exercise the real gameplay path rather than calling a private setter, capture before and after under identical seed/camera/step settings, check error logs alongside the metric, and confirm the timed/measured work actually ran.
- **Cleanup:** how to stop processes and remove scratch probe scenes or temporary save files. Kill only the PIDs this run started (never kill every editor/browser process by name). Cleanup must remove scratch state without deleting the captured evidence: proof files survive teardown at the named path.
- **Helpers:** if the skill ships helper scripts (for example a probe launcher or CSV summarizer), mark them executable and show the exact command in `SKILL.md`. A helper the reader has to reverse-engineer is not a helper.

## 3. Seed a mechanic map (`scenarios/` or `mechanics/`)

Create a short index (`scenarios/README.md`) plus one concise file for each core loop or risky mechanic (start with the top 3–5, such as movement/jump, combat/hit-stop, camera, save/load, or a heavy stress scene). Each file has four headings:

1. **What it checks:** the player-visible behavior and the numbers or pixels that prove it.
2. **How to reach it:** exact scene, save state, or URL query to enter the scenario without playing through menus.
3. **Driving it:** exact command, input sequence, seed, frame rate(s), and pass condition.
4. **Gotchas:** known preconditions, autoloads to bypass, headless limitations, or flaky surfaces. If a precondition is missing, report the failure and record it under Gotchas instead of weakening the check.

## 4. Prove the skill before handing it over

A generated verify skill that was never executed is a draft, not a deliverable. Before finishing:

1. Run **Doctor**, then **Launch**, then drive **at least one** mapped scenario end to end and capture its evidence.
2. Confirm the check can **fail** (for example against the unfixed bug, or a tiny scratch break that you revert immediately) — a probe you have never seen fail proves nothing.
3. Run **Cleanup**, then verify both that no spawned process was left behind and that the proof artifacts still exist at their documented path.
4. If you could only prove part of the setup on this machine (for example headless logic ran, but no GPU was available for screenshots), list every unverified step explicitly in the handoff.

## 5. Keep it honest as the game changes

When scenes, input maps, or engine versions change, audit the verify skill in its own focused pass:

- Check each scenario file against current source paths and input bindings, then run a live pass across the scenarios.
- Fix doc drift or broken harness commands inside the verify skill's folder only — never edit game code to hide a failing check, and never soften a scenario to paper over a real gameplay regression. Report product regressions separately.
