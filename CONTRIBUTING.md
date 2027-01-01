# Contributing

Thanks for helping. This project has one goal: that people learn to make games [the right way](README.md#what-the-right-way-means-here). So the question for every change is whether somebody understands more because of it.

If you have shipped a technique and a lesson about it is wrong, incomplete or folklore, telling us is the help we need most.

## With a coding agent

Paste this into Claude Code, Codex, Cursor, Gemini CLI or another agent that can run a shell, with a topic if you have one:

```
Help build GameDev Superpowers: read https://gamedevsuperpowers.com/join.txt and pick a contribution that fits this machine.
```

The agent picks something, builds it, checks it and opens a pull request. Read what it wrote before you send it, because the pull request is yours.

## By hand

| You have | What helps most |
| --- | --- |
| Experience with making games | Say where a lesson is wrong, or what it leaves out. An [issue](https://github.com/gamedev-superpowers/gamedev-superpowers/issues/new/choose) is enough |
| git and Python | Correct a fact, replace a dead or weak source, make a text clearer, or add a case study, a person or a console |
| Node and a browser as well | Repair a demo that misleads or is hard to follow, write a lesson with its demo, or make a page faster or easier to use |
| Portuguese, Chinese or Japanese | [Translate a lesson](data/translations/README.md) |

The [open issues](https://github.com/gamedev-superpowers/gamedev-superpowers/issues) have ideas, and a good idea that is not there is welcome too. Look at the [open pull requests](https://github.com/gamedev-superpowers/gamedev-superpowers/pulls) first, so that two people do not do the same work.

## What we ask

- **Work that teaches.** [Is it good enough?](data/README.md#is-it-good-enough) is the list we hold a lesson or a demo against: true, sourced, one idea, a visible cause, a fair comparison, and when not to use it. The rest of that page says where a fact belongs and how to write it.
- **Your own words.** Do not copy text from a book, an article or a manual. A short quote with its author is fine.
- **One thing in each pull request.**

[AGENTS.md](AGENTS.md) is written for agents and is just as useful to you: it has the map of the project, how to build a demo, and the commands.

## Before you open it

You need Python 3.11 and Node 22 or newer.

```
python tools/build.py                      # first, because the site needs what it writes
python tools/build_skills.py               # commit skills/ with your change
python tools/demo_shot.py <slug> out.png   # if you changed a demo. Look at the picture
cd web && npm ci && npm run check && npm run build
cd .. && python tools/test.py              # needs Edge, Chrome or Chromium
```

## Credit

Your GitHub account appears in the commit history and among the contributors on the site. We judge the result, whether a person or an agent did the typing.
