# Contributing

Thanks for helping. You can contribute by hand or through a coding agent. To use an agent, paste this into Claude Code, Codex, Cursor, Gemini CLI or any agent that can run a shell:

```
Help build GameDev Superpowers: read https://gamedevsuperpowers.com/join.txt and pick a contribution that fits this machine.
```

The agent reads [`join.txt`](web/public/join.txt), checks which tools the machine has, follows any direction you give it (or uses its own judgment to pick or invent a high-impact improvement), verifies its work, and opens a pull request. Agents working in a clone follow [`AGENTS.md`](AGENTS.md).

## Rules

- **Original, MIT-safe writing.** Write original prose (human or agent)—do not copy-paste passages verbatim from copyrighted books, articles, docs, or other sites. Short attributed quotes are fine.
- **Real sources.** Every claim needs a talk, paper, engine doc or source file that a reader can open. Prefer the original source over a summary of it.
- **Plain language & craft lingua.** Write for a developer who has not seen the technique before. Put the idea first and the real craft vocabulary after it.
- **Trade-offs, not dogma.** For design, feel, combat, and art topics, explain when a technique does *not* fit a genre or aesthetic and name the competing levers that solve the same problem.
- **Focused pull requests.** Keep each one to one lesson, one demo, or one cohesive code, performance, or architecture change.
- **Stable slugs.** Bookmarks and links depend on them, so do not rename them.

## What to work on

| You have | Good contributions |
| --- | --- |
| git and Python | Fact-check a lesson, replace a weak or dead source, clarify confusing text, upgrade quiz questions into real debugging/trade-off checks, add a case study (`data/cases.json`, or `data/launches/` for how a game was marketed) or practitioner profile (`data/people.json`), or improve Python build/skill/validation tooling and data architecture (`tools/`) |
| Node and a browser as well | Fix or polish a demo, write a new lesson with its demo (see [open issues](https://github.com/gamedev-superpowers/gamedev-superpowers/issues/23) and [roadmap](https://gamedevsuperpowers.com/roadmap/) for priority tracks like History & Play, Base Game Logic, Diegesis & Narrative, and Art Direction), or improve site code, architecture, page-load performance, UX, accessibility, and the Canvas/WebGL demo runtime (`web/`) |

Check [open pull requests](https://github.com/gamedev-superpowers/gamedev-superpowers/pulls) first so we do not duplicate work. Any architecture, performance, code, demo, or lesson improvement is welcome—if you (or your agent) have a strong idea outside the roadmap, go ahead and build it and explain the motivation in the PR description.

## Where things live

Everything is generated from `data/`. Do not edit `skills/`, `web/src/generated/handbook.json` or `web/public/gamedev-superpowers.md` by hand. The agent skills use only the agent-facing fields of a lesson; [`AGENTS.md`](AGENTS.md) lists which fields those are.

| File | What it holds |
| --- | --- |
| `data/chapters.json` | The chapter order, descriptions, and lesson membership |
| `data/chapters/<chapter>/human.json` | Human-facing lesson content: `slug`, `name`, `title` (what a search engine shows, up to 60 characters), `level`, `tagline`, `text`, `sections`, `related`, optional `brain` and `family` |
| `data/chapters/<chapter>/agent.json` | Agent-facing spec per lesson: `prompt`, `symptoms`, `engines` (Unity, Unreal, Godot), `vr`, `avoid`, `verify`, `terms`, and the optional `levers` and `bar` (see [`AGENTS.md`](AGENTS.md)) |
| `data/chapters/<chapter>/refs.json` | Primary sources cited by each lesson in the chapter |
| `data/sources.json` | One record for each source that two or more lessons cite. A lesson cites it as `{"source": "<id>"}` (see [`AGENTS.md`](AGENTS.md)) |
| `data/chapters/<chapter>/questions.json` | Mastery & practice scenario questions per lesson (three answers and a `why`) |
| `data/lessons/<slug>.md` | First-principles deep-dive human essays |
| `data/people.json` | Curated practitioner profiles linked across lessons, sources, books, and case studies |
| `data/gamedev/` | The hand-written pages of the `gamedev` skill: `SKILL.md` (the method), `research.md` and the search script `find.py` |
| `data/translator.json` | The phrases, goals and examples behind `translator.md` and `goals.md` in the `gamedev` skill |
| `data/symptoms.json` | The symptom pages of the `gamedev` skill and the website. `match` and `skip` are patterns that pick lesson symptoms, and `check` says what to look at first |
| `data/skills.json` | Which `data/verify` recipe pages check the lessons of each chapter |
| `data/cases.json` | Case studies from shipped games, linked to lessons. `title` is the title of the talk. When it is over 60 characters, add a `searchTitle` for search engines; `data/launches/` takes one too |
| `data/launches/` | How an indie game found its players, one file and one page per game. A game belongs here when it passed 100,000 Steam wishlists and somebody who made or published it told the story in public. In `story`, `[[id]]` after a claim points at the entry in `sources` it came from, and `wishlists.points` holds only totals somebody published, with their date. Fill in `misses` and `luck` too: what did not work, and what the game had that others may not. Link to a post, and never copy its text or pictures |
| `data/consoles.json` | The machines on `/consoles/`: maker, release dates, hardware, later models, lessons and sources. Leave out a fact you have no source for. An arcade board (`kind` `arcade`) and a home computer (`kind` `computer`) have no `generation`, and a board has no `price`. A computer is described as its first model, with later versions under `models`. Each machine needs a source besides Wikipedia: a manual, a patent, the maker or a museum. An add-on is an entry of its own, with `kind` `addon` and `plugsInto`, the slug of its console. `specs.controls` names its buttons, sticks, touch, motion and rumble. `controller` is for a controller that changed design: `text`, `lessons`, `refs`. `games` lists games that showed what the machine could do: `game`, `year`, one sentence in `text`, its `source`, and optionally `lesson` or `case` (a title in `cases.json`). `limits` holds `around`, `memory` (rows of `at` and `holds`), `bus`, `tools`, `claims` (what documents promised against what games reached) and `refs`, from the maker's manuals or developers' accounts where possible |
| `data/console-photos.json` | The Wikimedia Commons photo of each console. `tools/consoles.py` fetches it and fills in the author and license |
| `data/library.json` | Curated books that lessons cite |
| `data/builds.json` | The from-scratch projects on `/build/` and in the `gamedev` skill: steps, each with a check, lessons and sources |
| `data/verify/` | The `game-verify` skill as it ships: measurement recipes (`*.md`) and the per-engine pages under `data/verify/engines/` |
| `hooks/` | The session hook shipped with the plugin (`session-start.json` and `game-project.sh`) |
| `web/public/handbook/demos/*.js` | Demos, registered with `define('<slug>', { ... })` |

A new lesson needs an entry in `data/chapters.json`, each of its chapter's four files (`human.json`, `agent.json`, `refs.json`, `questions.json`), and a demo with the same slug. If you add a new demo script, register it in `tools/demo-test.html`. Lesson pages find a demo's script on their own. If the script reuses another demo script, other than the shared 3D (`GL`, `Diorama`) and post-effect (`FX`) helpers, name it in a header line such as `// needs: light`.

## Demos

A demo may have any art style, as long as it is good enough that people want to show it to somebody. Give it a clear scene, few elements and little text on the canvas. Put the name and result in the header strip, and put the explanation in the lesson text.

Our small blue robot with the red cape is ready to use, so he is the easy choice for a main character: `U.hero` in `world.js` draws him, and his model is in `media/demo-art/`. Make a new character only when the idea is better for it, because each one has to be modeled and animated as well as he is.

`core.js` has the palette, type and layout helpers. Use them for the header, controls and labels in every style, instead of literal colors or fonts. `world.js` draws ready-made scenes, characters and props from the pictures in `web/public/handbook/assets/kit/`, and the scripts that render those are in `media/demo-art/`.

Add `play: { controls, tap }` only when the visitor controls a character or a camera and feels the difference. It shows the "Play it yourself" button. If moving the mouse or clicking just changes the scene, add a short `tip` instead, such as `tip: 'Click to add a wall'`. If neither helps, leave both out.

Look at your demo before you submit it:

```
python tools/demo_shot.py <slug> out.png --at 0.5,2,5   # film strip, plus errors at every slider extreme
```

Compare it with a demo you like, such as `coyote-time` or `tiles-and-sprites`. Agents can run the same command and look at the PNG.

## Checks

Requires Python 3.11+ and Node 22+.

```
python tools/build.py
python tools/build_skills.py
python tools/check_refs.py             # when you change a source
cd web && npm ci && npm run check && npm run build
cd .. && python tools/test.py          # needs Edge, Chrome or Chromium
```

Run `build.py` first: it creates two files the website needs (`web/src/generated/handbook.json` and `gamedev-superpowers.md`), which git ignores. Commit `skills/` together with your change. CI fails if it does not match `data/`.

## Credit

Credit goes to whoever opens the pull request. Your GitHub account shows up in the commit history and in the contributor list on the site. Whether you wrote a PR by hand or with an agent, we review it on quality alone: verified sources, clear prose, honest demos, and passing checks.
