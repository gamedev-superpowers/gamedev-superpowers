# Agent guide

GameDev Superpowers is two products built from one body of lessons in `data/`: the website at https://gamedevsuperpowers.com, where people play with a technique and read about it, and a plugin that steers coding agents working on games. A change to a lesson reaches both, so decide which reader each sentence is for before you write it.

[CONTRIBUTING.md](CONTRIBUTING.md) has the rules for a pull request and what to work on. [data/WRITING.md](data/WRITING.md) has the voice, the levels and the order in which to prefer sources.

## Map

| Path | What it is |
| --- | --- |
| `data/` | The source of everything: lessons, sources, case studies, people, build projects and the hand-written pages of the two skills |
| `data/art/` | What the Art section of the site shows: topics, pictures to repair, flaws, paintings, processes and words. The picture pairs are in `web/public/handbook/demos/art-drills.js` |
| `data/translations/` | The site in other languages. [Its README](data/translations/README.md) says how to translate a lesson |
| `data/daily.json` | The days of the Daily: a game, five secrets from its development with a lesson each, and which part of a demo to film for each secret. `data/daily-games.json` lists every game a player can guess: name, year, view, up to three kinds, players, studio, up to three themes, series, and 1 if it has a small cover |
| `skills/` | The plugin's skills, `gamedev` and `game-verify`. Generated |
| `hooks/` | The plugin's session hook, hand-written |
| `assets/icon.png` | The icon plugin directories show, drawn from `design/logo/mark.svg` |
| `web/src/` | The Astro site |
| `web/public/handbook/` | The demos (`demos/`), and the tokens, fonts and libraries they share with the site |
| `tools/` | Builds, checks and browser tests in Python. Each file starts with its usage |
| `evals/sprint/` | The test of the plugin: two weeks of work on one real game. [Its README](evals/sprint/README.md) says how to run and read it |
| `media/film/` | The film at the top of the README, and the longer showcase with sound. [Its README](media/film/README.md) says how to render them |
| `media/retro/` | Blender scripts for the 3D hardware on the site. `cartridge.py` builds the case-study cartridge, and `monitor.py` the screen the handbook shows demos on |
| `media/cdn/` | The clips of the marketing stories. They are published to https://media.gamedevsuperpowers.com, apart from the site |
| `media/demo-art/` | Blender scripts for the art in the demos. `render.sh` renders the sheets and `pack.py` puts them in `web/public/handbook/assets/kit/` |
| `design/logo/` | The logo |
| `supabase/functions/newsletter/` | The newsletter sign-up endpoint |

## Generated files

`tools/build.py` compiles `data/` for the site, and `tools/build_skills.py` compiles it for the plugin. Edit the data or the generator, never the output, because the next build overwrites it.

| Output | Built by | In git |
| --- | --- | --- |
| `skills/` | `build_skills.py` | Yes. Commit it with your change |
| `web/src/generated/handbook.json`, `web/public/gamedev-superpowers.md` | `build.py` | No. The site does not start until you have run `build.py` once |

CI runs both scripts and fails if `skills/` then differs from what you committed.

On every push to `main`, CI also runs `tools/package_plugin.py` and copies the result to [gamedev-superpowers-plugin](https://github.com/gamedev-superpowers/gamedev-superpowers-plugin), a small repository that plugin directories read. Never edit that one. Claude Code keeps people on the version they installed until `version` changes, so raise it in both `plugin.json` files when a change to the skills should reach them.

Write no counts, such as the number of lessons, in the README or in a film. They go stale.

## A lesson

A chapter is a folder, `data/chapters/<chapter>/`, with four files. `data/chapters.json` holds the order of chapters and lessons.

| File | Shape | What it holds |
| --- | --- | --- |
| `human.json` | List of lessons | `slug`, `num`, `name`, `title` (what a search engine shows: up to 60 characters, with the words somebody would type), `level`, `tagline`, `text`, `sections`, `related`, and the optional `brain` (why it works on a player, with a source) and `family` (the variants of a technique, compared) |
| `agent.json` | Object by slug | `prompt`, `symptoms`, `engines`, `vr`, `avoid`, `verify`, `terms`, and the optional `levers` and `bar` |
| `refs.json` | Object by slug | The sources. One has `"first": true`, the one to open first |
| `questions.json` | Object by slug | A question with three answers, the right one first, a `why`, and the optional `practice` list with more of them |

A new lesson needs an entry in all four files, its slug in `data/chapters.json`, and a demo registered under the same slug. A long read is optional: `data/lessons/<slug>.md`.

Keep slugs as they are. Links, bookmarks, and saved progress point at them.

### Sources

A source that one lesson cites is written out where it is cited: `kind`, `title`, `by`, `year`, `url`, and what is about this lesson, `where`, `why` and `first`. A source that two or more lessons cite has one record in `data/sources.json`, and each lesson writes `{"source": "<id>", "why": "..."}`, with `where` and `first` when they apply. A book in `data/library.json` is cited as `{"book": "<id>"}`. The same works in `brain.source` and in `family` rows.

`build.py` stops when an address is written out in a second lesson, and its message says what to write instead. It also stops on an unknown or doubled id and on a record no lesson cites. An id is permanent, like a slug.

### Who reads which field

| Reader | Fields | Write it as |
| --- | --- | --- |
| Person, on the site | `tagline`, `text`, `brain`, questions, `data/lessons/`, `data/launches/`, `data/people.json`, `data/consoles.json`, and the sections `Implementation example`, `Why it matters today`, `Timeline`, `Common myths`, `Practice` (an exercise to do with your own hands) and `With an artist’s eye` | A teacher: the problem, the idea, the cost |
| Both | `family`, `refs.json`, `data/cases.json`, `data/builds.json`, and the sections `When to use it` and `Common mistakes` | Plain and concrete |
| Agent, in someone's project | Everything in `agent.json`, `data/gamedev/`, `data/translator.json`, `data/symptoms.json`, `data/verify/`, `hooks/` | Imperative and checkable: what to build, what to measure, when not to |

A section with any other title goes to agents too. Use one for an instruction ("Inspect the callers before raising the DSP buffer") and put background in `text` or in the long read.

### `levers` and `bar`

Agents tend to change the first thing that explains a complaint and to stop at the first version that runs. These two fields work against that.

- **`levers`** lists every lever that moves the result, each as "lever: what it changes". Include the ones this lesson does not teach, because the cause is often one of those.
- **`bar`** describes a version good enough to ship: `shipped` (what it does that a first working version leaves out), `tells` (signs of the first version, to look for in a run or a render), `cost` (a measured cost with its hardware) and `source`. `shipped` and `source` are required, and `source` must be the exact title of one of the lesson's references. Take every number from a production source you opened. An invented bar is worse than none, because agents build to it.

## The skills

`gamedev` comes from `data/gamedev/` plus the agent fields of every lesson. `game-verify` is `data/verify/` as it stands.

- **The method comes before the lessons.** `SKILL.md` asks the agent to read the project, state the outcome and list the causes, and only then to search. An agent that opens a lesson first tends to turn that lesson into its whole plan. [design/research-skill-design.md](design/research-skill-design.md) has the evidence.
- **`SKILL.md` stays short.** It is loaded whole every time the skill fires. Detail belongs in `research.md` or a lesson page, which are opened when needed.
- **The description decides whether the skill fires**, and it sits in the context of every session, game or not. Write it in the third person with words a user would type. The limit is 1,024 characters. Keep the frontmatter to `name` and `description`, because some loaders reject other keys.
- **Give the reason for a rule instead of writing it in capitals.** Models follow strong words too widely.
- **The hook file is not called `hooks.json`,** because Gemini CLI would load that name and cannot resolve its path. Both manifests point at `hooks/session-start.json`.
- **The hook runs at the start of every session.** Keep it to file checks: no network, no writes and no output outside a game project.

To measure one design decision, build a variant into its own folder, for example `python tools/build_skills.py --plugin-dir <dir> --variant no-hook`. The docstring lists the variants.

## The site and the demos

- Colors, type, spacing and sizes come from `web/public/handbook/styles/tokens.css`. `npm run check` rejects raw values in styles.
- A demo is `Demo.define('<slug>', { h, params, init, update, draw })` in `web/public/handbook/demos/`. The header of `core.js` documents the shape. Use the palette, type and layout helpers in `core.js` for the header, controls and labels. The scene may have any art style that is good enough to show to others. For a main character, start with our robot (`U.hero` in `world.js`), and make a new one only when the idea is better for it.
- `draw()` repaints the whole canvas every frame. The demo test fails one that leaves the last frame showing.
- The picture a shared link shows is drawn by the build from `web/src/lib/cards.ts`. A new section page needs an entry there, or it shows the card of the home page. To see one, open `/og/lessons/coyote-time.jpg` on the dev server.
- Render a demo and look at the picture before calling it done. A demo can run without errors and still show nothing, or the wrong thing.

## Checks

Python 3.11+ and Node 22+. The browser tools also need `pip install playwright pillow` and an installed Edge, Chrome or Chromium.

Run the checks for what you changed, once, at the end. Do not run a passing check again, and do not add a new test unless it would catch something a visitor or an agent would notice.

| You changed | Run |
| --- | --- |
| Anything in `data/` | `python tools/build.py`, then `python tools/build_skills.py` |
| `web/`, or lesson text | In `web/`: `npm ci`, `npm run check`, `npm run build` |
| A demo | `python tools/demo_shot.py <slug> out.png` and look at the PNG. Then `python tools/posters.py --only <slug>` saves the still picture the site shows until the demo runs |
| A translation, or English text that has one | `python tools/translations.py` lists what is missing or out of date |
| The look of a page | `python tools/page_shots.py <folder> --pages home,lessons/coyote-time` for desktop and phone, dark and light |
| A game in `data/cases.json` or `data/launches/` | Name its cover in `data/covers.json`, then `python tools/covers.py --only "<game>"`. A game without a cover gets a printed label |
| A `clip` in `data/launches/` | `python tools/footage.py --only <slug>` cuts the silent loop from the trailer on Steam. Look at it, because the second in the data can fall on a fade. Then publish `media/cdn/`, as the top of `tools/footage.py` says |
| A day in `data/daily.json` | Take each secret from a source where the makers say it, and set `weak` on one that only Wikipedia has. Then `python tools/daily_clips.py --only <clip>` films its clip. Look at the picture it saves |
| A game in `data/daily-games.json` | `python tools/daily_covers.py "<game>" <Steam app id or picture>` makes the small cover shown with a guess. A new kind or theme needs a picture in `web/src/assets/daily-icons.png` and its name in `ICONS`, in `web/src/scripts/daily/index.ts` |
| A console in `data/consoles.json` | Name its Wikimedia Commons photo in `data/console-photos.json`, run `python tools/consoles.py --only <slug>` and look at the picture |
| A painting in `data/art/paintings.json` | Name its Wikimedia Commons page in `source`, run `python tools/paintings.py` and look at the picture. It stops on a file that is not in the public domain |
| A source | `python tools/check_refs.py --new` checks the sources `data/verification.json` does not hold yet. Without `--new` it fetches every source again and rewrites the file |
| Ready for a pull request | `python tools/test.py`. It runs every demo, and tries the search of the site (build `web/` first) and the search and hook of the plugin |

Browser tests share the computer with the person using it. Start the browser with `--enable-gpu`, run one browser at a time, and stop when pages time out or draw slowly. Software drawing (`--use-angle=swiftshader`) can take most of the CPU for a single page.

A sprint in `evals/sprint/` starts agents and spends the plan of whoever is signed in. Ask before you run one.

To see the site while you work: `python tools/build.py`, then `npm ci` and `npm run dev` in `web/`.
