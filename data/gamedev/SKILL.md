---
name: gamedev
description: "Methods and techniques for game development in any engine or language. Use when a request changes how a game plays, feels, looks, sounds, performs or syncs online, even when it reads like a quick tweak or names its own fix (\"the jump feels floaty\", \"it lags\", \"o pulo tá ruim\", \"raise this so that stops\"): such requests have several causes, a measurable target and a solution shipped games already use, so the obvious edit, or the one asked for, often misses the cause. Also use when building a game feature (movement, combat, camera, physics, collision, AI, netcode, rendering, shaders, lighting, animation, audio, procedural generation, optimization) to ship, not just run. Gives a way of working, a quality bar and a search over techniques with their traps, costs and sources. Not for plain edits (rename, typo, formatting, config, file listing) or non-game code."
---

# GameDev Superpowers

A game request is rarely as small as it reads. "It feels floaty" or "it lags" names a sensation that has several causes, a target that can be measured and, nearly always, a solution that shipped years ago. Two failures follow from missing that: making the first plausible edit, which fixes one cause and leaves the rest, and delivering a first version that runs but does not look, feel or perform like a game someone would ship.

Scale what follows to the request. A small fix gets one line for each step and a quick check. A feature where quality is the point gets all of it. A plain edit (rename, typo, formatting, config, non-game code) gets none.

## Workflow

1. **Read the project, then write down what done looks like.** Open the code the request touches and the code that calls it. Before choosing a fix, note:
   - **Outcomes:** what the player will see, feel or hear afterwards, as things that can be measured (a time, a distance, a frame count, a millisecond budget, an image), each next to today's value from the code. A vague or badly worded request still has an outcome: work it out from the complaint and the code, and ask only when two readings would lead to different work.
   - **Causes:** every lever in this code that produces the complaint, not the first one found.
   - **Must not change:** what the user asked to keep, and what works today and shares state with the change, such as other abilities, other frame rates and other objects acting on the same body.
2. **Set the bar when quality is the point.** For something that has to look, feel or run well, find out what the best shipped versions do that a first try leaves out, the tell-tale artefacts of the cheap version, and the cost budget on the target hardware. Choose the approach whose known optimisations fit that budget, because performance added afterwards usually means rewriting it.
3. **Look for what already exists before writing it.** Name the problem in the field's words. Then check, in order: this project, the engine, a maintained library whose licence the project can use, a reference implementation, a paper or talk with the equations. Adapting something proven in five minutes beats an hour reinventing it. [research.md](research.md) is the method: how to turn a symptom into search terms, where game developers publish, what to extract from a source, and how much effort a task deserves, with web tools, with only a shell or offline.
<!-- if lessons -->
4. **Check your list against the lessons.** Open [map.md](map.md) once: one page with the name of every lesson, by area. Go through the request thing by thing (the water, the fog, the camera, the hit) and note the lessons whose name fits each one, because one request usually needs several.
   - Open `lessons/<slug>.md` for what you are about to build. It has the levers, the shipping bar, the signs of a first-try version, the traps and the sources.
   - For a complaint ("combat feels weak", "it lags"), [translator.md](translator.md) lists what it usually means and every cause. Handle each cause or rule it out in step 5.
   - When no name fits, try `python scripts/find.py "<words>"` in English, because it also knows other names for a technique (`--sources` adds references). If that finds nothing about your subject either, there is no lesson. When quality is the point, open one source by people who shipped the subject before you build, and write down what they did that your plan leaves out ([research.md](research.md#when-no-lesson-covers-the-subject)).

   Use a lesson to complete your own list, not to replace it: it is one proven design, and the project, the outcome and a better source overrule it. A small fix with a known cause needs none of this. Use `python3` where there is no `python`. Paths here are relative to this skill's folder, so from the project put that folder in front: `python <this folder>/scripts/find.py`. Without Python, grep [lessons.md](lessons.md).
<!-- end -->
<!-- if no-lessons -->
4. **Check your list against a source.** For a technique you have not built before, or one where a number decides the result, open one primary source before writing it and take the equation, the constants and the failure cases from it. A recalled formula is a guess until a test confirms it.
<!-- end -->
5. **Build to the list.** Meet every outcome, and handle every contributing cause or rule it out with a reason. Fix the place where state first goes wrong: a clamp, a null check or a raised tolerance is a fix only when the state it handles is legitimate. If the user named a fix that does not address the cause, fix the cause, say so, and say when their idea would help.
6. **Run it and compare with the list.** The first working version is a draft, not the delivery. Measure each outcome with its own check, since one passing test proves one behaviour. Look at the result where it is weakest: the worst view, in motion, at the extremes, at the frame rates players use. Open rendered frames at full size and crop in on edges, contacts and light borders, because a sheet of thumbnails hides cut-off sprites, dither patterns and seams. Name the weakest thing against the bar, fix it, measure what it cost and repeat while a pass still finds something that matters. Then push past the promised limit, and rerun what worked before the change. A failure your own check finds is yours to fix or to hand over plainly as unfinished, even when it was there before you started. When you cannot run or see the result, say so and use the nearest proxy you can measure. The machine may be shared with other people or agents: stop only what you started, keep heavy runs short and one at a time, and do not trust a timing taken under someone else's load. [game-verify](../game-verify/SKILL.md) has the recipes and the per-engine commands.
7. **Report** what changed against each outcome, which numbers were measured and which estimated, what you could not check, and where a formula or constant came from when it matters (read in a source, recalled, or derived here).

<!-- if lessons -->
## Files

- [research.md](research.md): finding and reading prior art beyond the lessons.
- [translator.md](translator.md): what a complaint usually means and every cause to check, by phrase. `symptoms/<name>.md` covers a symptom that crosses areas: {{symptoms}}.
- `lessons/<slug>.md`: one page per technique, with its levers, shipping bar, targets, reference design, traps and sources. [map.md](map.md) lists every slug by area. [lessons.md](lessons.md) has one line per lesson, for grep.
- [goals.md](goals.md): where to start for a kind of game. [builds.md](builds.md): building an engine piece from scratch, step by step.
<!-- end -->
<!-- if map -->

## Lesson map

A slug is the file `lessons/<slug>.md`.

{{map}}
<!-- end -->
