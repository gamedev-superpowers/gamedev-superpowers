# The content

Everything the site and the plugin say is in this folder. This file says where a fact belongs and how to write it. [AGENTS.md](../AGENTS.md) has the commands to run afterwards.

| File or folder | What it holds |
| --- | --- |
| `chapters.json` | The parts of the course, their chapters and the lessons in each, all in order |
| `paths.json` | The ready paths on the Learn page |
| `chapters/<chapter>/` | The lessons |
| `lessons/<slug>.md` | The long read of a lesson. Optional |
| `sources.json`, `library.json` | Sources that two or more lessons cite, and books |
| `verification.json`, `verification-manual.json` | Which sources could be opened. The second holds those a person checked because the script could not |
| `cases.json`, `cases/` | Case studies: a problem in a shipped game, what the team chose and what it cost. A file in `cases/` tells one of them step by step |
| `launches/` | How an indie game found its players, one file per game |
| `people.json`, `consoles.json` | The people and the machines |
| `builds.json`, `starters/` | The projects to build from scratch, and the file that each one starts from |
| `art/` | The Art section: topics, a weekly plan, words, flaws, pictures to repair, processes and paintings |
| `daily.json`, `daily-games.json` | The days of the Daily, and every game a player can guess |
| `covers.json`, `console-photos.json` | Where each cover and photo comes from |
| `symptoms.json`, `translator.json` | From what somebody sees or says to the lessons that help |
| `skills.json` | Which measuring recipes go with a chapter |
| `roadmap.json` | The plans at [/roadmap/](https://gamedevsuperpowers.com/roadmap/): a title, a sentence and the number of an issue. When the issue closes, take the plan out |
| `gamedev/`, `verify/` | The hand-written pages of the two skills |
| `translations/` | The site in other languages. It has [its own README](translations/README.md) |

## Is it good enough?

After a lesson and its demo, somebody should know why the thing works and be able to use it in a game of their own. [The README](../README.md#what-the-right-way-means-here) says what we promise them. Hold your work against this before you send it:

| | A lesson | A demo |
| --- | --- | --- |
| **True** | You opened the source, and it says this | It runs the real algorithm. Where it can only show a model, `fidelity: 'model'` and `modelNote` say what is simplified |
| **Sourced** | A reader can open the source of every claim, and the original is marked `first` | A number on the screen is computed by the demo or comes from a source |
| **One idea** | You can say it in one sentence. A second idea is another lesson | Ten seconds and one control are enough to see it |
| **The cause is visible** | It says why the problem happens before it says what to do | The visitor changes the cause and sees the result change |
| **A fair comparison** | The alternative is described at its best, with what it does better | Both sides get the same scene and the same input, and differ only in the technique. The other side is what a decent game would do, not a broken one |
| **Says when not to** | It names the cost, and a game that should leave the technique out | It leaves nobody believing that the technique always helps |

A demo does not have to be playable or impressive. It has to teach. When your work misses a row, say so in the pull request.

## A lesson

A new lesson needs its slug in `chapters.json`, an entry in each of the four files of its chapter, and a demo with the same slug. `python tools/check_lessons.py` lists everything that is missing, in seconds. It cannot see whether an answer agrees with its lesson, so read each question next to the lesson once more.

| File | Fields |
| --- | --- |
| `human.json` | `slug`, `num`, `name`, `title`, `level`, `tagline`, `text`, `sections`, `related` (each as `["slug", "Name"]`), and the optional `brain` (why it works on a player, with a source) and `family` (the variants of a technique, compared) |
| `agent.json` | `prompt`, `symptoms`, `engines`, `vr`, `avoid`, `verify`, `terms`, and the optional `levers` and `bar`. `engines` needs `unity`, `unreal` and `godot`, and takes an optional `web` |
| `refs.json` | The sources. One has `"first": true`, the one to open first |
| `questions.json` | A `question`, three `answers` with the right one first, a `why`, and a `practice` list with at least one more. Each describes a situation in a game and asks for a decision, not for a word |

A block of code names its language after the three backticks. Use `text` for a diagram, a table or output, and nothing for pseudocode. In a long read, a `plain` block right after the code says in everyday words what the code does. The site shows it instead of the code to people who ask for plain language, so change it when you change the code.

`title` is what a search engine shows: at most 60 characters, no two alike, in words somebody would type. A slug never changes, because links, bookmarks and saved progress point at it.

### Decide who a sentence is for

A lesson serves a person who wants to understand something and an agent that is working in somebody's project. Each has its own fields.

| Reader | Fields | Write it as |
| --- | --- | --- |
| Person | `tagline`, `text`, `brain`, `questions.json`, `lessons/`, and the sections `Implementation example`, `Why it matters today`, `Timeline`, `Common myths`, `Practice` (an exercise to do by hand) and `With an artist’s eye` | A teacher: the problem, the idea, the cost |
| Both | `family`, `refs.json`, and the sections `When to use it` and `Common mistakes` | Plain and concrete |
| Agent | All of `agent.json`, and a section with any other title | An instruction it can check: what to build, what to measure, when not to |

If `text` reads like a specification ("Integrate the ball every step"), or `prompt` like a lesson ("Imagine you are"), the sentence is in the wrong field.

### Levels

| `level` | The reader | The lesson |
| --- | --- | --- |
| `intro` | Has played games | One idea, and something to see and feel. No mathematics beyond arithmetic |
| `core` | Can write a game loop | The standard technique, its cost, the usual mistakes, notes for the engines |
| `deep` | Wants the internals | Hardware numbers, papers, whole code, how it fails. Usually has a long read |

### A note for the web

Write `engines.web` only where a browser game differs or a library already does the job. Check it against the documentation of the browser or the library, and end it with a link to that page. A lesson without one shows nothing, which is better than a guess.

### Levers and the bar

An agent tends to change the first thing that explains a complaint, and to stop at the first version that runs. These two fields work against that.

- `levers` lists everything that moves the result, each as "lever: what it changes". Include the levers this lesson does not teach, because the cause is often one of those.
- `bar` describes a version good enough to ship. `shipped` says in sentences what it does that a first version leaves out. `tells` lists the signs of a first version, to look for in a run or a picture. `cost` is a measured cost with its hardware. `source` is the exact title of one of the lesson's references. `shipped` and `source` are required.

Take every number in a `bar` from a production source you opened. An invented bar is worse than none, because agents build to it.

## Chapters and paths

The lessons have two orders. A chapter holds one subject, and every lesson is in exactly one. A path answers "I want to make a card game": it takes the lessons for that from any chapter.

A **chapter** opens with `intro` and only climbs: `build.py` stops when it gets easier again. Six to twenty lessons is a good size. When a chapter grows past that, look for the two subjects inside it. A new chapter also needs an icon in `web/src/lib/chapter-icons.ts`. When one goes away, its old address needs a line in `web/public/_redirects` and in `web/src/scripts/lesson-list.ts`.

A **path** has 10 to 15 lessons.

- A lesson needs only the ones before it, or what anybody who plays games knows. The first lessons give something to feel, and the hard ones come late.
- `name` answers "What do you want to make?" or "get good at", `pitch` is one short line, and `description` says what the visitor will be able to do. `terms` are other words people type for it.
- `cover` is the lesson whose demo is the picture, and `frame` the part of it to show: left, top and width on a canvas 640 pixels wide. `python tools/posters.py --paths --only <id>` makes the picture. Look at it.
- `next` names three paths to follow after this one.

The kinds of games are in the plugin too, as `goals.md`.

## Sources

Take the original over a summary, in this order:

1. The paper or the talk: SIGGRAPH and its *Advances in Real-Time Rendering* course, I3D, HPG, EGSR, JCGT, GDC, Digital Dragons, Eurographics.
2. Documents of the makers: engine manuals, NVIDIA and *GPU Gems*, AMD GPUOpen, Intel, Apple, the Khronos and W3C specifications.
3. Source code of a game or an engine that shipped.
4. Postmortems and interviews with the people who built it.
5. Books, by chapter.

Never invent an address, a page number or a quote. `python tools/check_refs.py --new` opens the sources you added, and `build.py` fails while one of them was never opened. When only the script cannot open a page, open it yourself and note it in `verification-manual.json`.

| How often it is cited | Where it goes |
| --- | --- |
| By one lesson | In the lesson's `refs.json`: `kind`, `title`, `by`, `year`, `url` |
| By two or more | Once in `sources.json`. Each lesson writes `{"source": "<id>"}` |
| A book | Once in `library.json`. Each lesson writes `{"book": "<id>"}` |

What a source is worth to this lesson stays in the lesson: `why`, `where` (the page, chapter or minute) and `facts` (what you read there and checked). `brain.source` and the rows of `family` cite in the same way. An id never changes.

## How to write

- Show the problem, then the idea, then its name.
- Give numbers: frames, milliseconds, bytes. "0.3 ms on a Steam Deck" says something, and "fast" does not.
- Use short sentences and everyday words. Many readers learned English as a second language.
- Write your own words. Quote at most a line, and name its author.
- Leave out sentences that announce what follows, such as "In this lesson we will".
- Mark 3 to 6 places in `text` with `==double equals==`, so that somebody who reads only the marks gets the lesson. The site tells two kinds apart by length. A **term** of 1 to 3 words is a name to remember, marked where it first appears: it gets a color, and the quiz asks for it. A **phrase** of 4 to 9 words carries the point of its paragraph. Use both, and never mark code, headings or links.

## Everything else

`build.py` stops with a message when one of these is incomplete. What it cannot check:

- **A case study** (`cases.json`) has the title of its talk. Add a `searchTitle` when that is over 60 characters. An agent reads `problem`, `takeaway` and `tradeoff` without the rest.
- **The story of a case** (`cases/`, named after the address of its page) is what the makers said about their own work. When none of them explained it in public, leave it out. The four sentences of `tldr` say what was wrong, what they did, what it cost and what to copy tomorrow. Then come four to six `steps`, each with something to play or to watch where that helps: `lesson` shows the demo of a lesson, and `watch` a minute of a YouTube source. Look at the still of the demo first. When it only shares the idea, use `read`, which links the lesson without its demo. Fill in `tried`: what a team cut or got wrong is hard to find anywhere else.
- **A marketing story** (`launches/`) needs somebody who made or published the game and told in public what happened, with numbers. `[[id]]` after a claim points at its entry in `sources`. `wishlists.points` holds only totals that somebody published, with their date. Fill in `misses` and `luck` too: what did not work, and what this game had that others may not. Link to a post, and copy neither its text nor its pictures.
- **A console** (`consoles.json`) needs a source besides Wikipedia, such as a manual, a patent, the maker or a museum. Leave out what you have no source for. An add-on is an entry of its own, and `plugsInto` names its console. An arcade board has no `price` and no `generation`. A computer is described as its first model, with later ones under `models`. The Atari 2600 has nearly every field, so copy its shape.
- **A person** (`people.json`) has to match a source, a book or a case study here.
- **A project** (`builds.json`) is a list of steps, and every step ends in a check. Run a starter file before you add it, and say in its `plain` what it does.
- **A day of the Daily** (`daily.json`) is one game and five secrets, each with a lesson and a clip of a demo. Take a secret from a place where the makers say it, and set `weak` on one that only Wikipedia has.
- **A painting** (`art/paintings.json`) is in the public domain everywhere: its maker died before 1957 and it was published before 1931, or its owner released it as CC0. `tools/paintings.py` fetches the picture and says how to add one.
  - `ask` is a question that makes somebody look for ten seconds. People answer on the painting, or with `choices`, two or three short answers, where a place is no answer.
  - `points` are two to four things to see, one at a time, and the first one answers the question. `x` and `y` are the place as parts of the width and the height. `view` is the tool that shows it: `close`, `gray`, `values`, `blur`, `edges`, `mirror` or `grid`. `whole` puts the tool over all of the picture. Look at every point on the page, because a mark beside the thing it talks about is worse than none.
  - `steal` is one thing to do in a game today, and `learn` lists the filters of the wall it belongs to.
- **The pictures of the Art section** (`art/flaws.json`, `fixes.json`, `processes.json`, `plan.json`, `words.json`) are drawn by `media/studio-art/` and saved with `python tools/studio_art.py --only <name>`. A flaw has `<picture>-bad` and `<picture>-good`, and the steps of a repair are `fix-<id>-<number>`.
