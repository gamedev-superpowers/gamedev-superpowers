# Contributing

Thanks for helping. This project exists because its author, a game developer and designer, kept hitting gaps in his own technical and historical knowledge and could not find the answers in one place. It is built in public to close those gaps — for him, for the next developer who feels behind, and for the coding agents they work with. That makes corrections from people who have shipped a technique the most valuable contribution of all: if a lesson is wrong, incomplete or folklore, saying so is the help we need most.

The lessons, the demos, the site and the plugin are all open.

## With a coding agent

Paste this into Claude Code, Codex, Cursor, Gemini CLI or another agent that can run a shell, with a topic if you have one:

```
Help build GameDev Superpowers: read https://gamedevsuperpowers.com/join.txt and pick a contribution that fits this machine.
```

The agent picks something, builds it, checks it and opens a pull request. Read what it wrote before you send it, because the pull request is yours.

## By hand

| You have | What helps most |
| --- | --- |
| Experience with making games | Say where a lesson is wrong, or what it leaves out. An [issue](https://github.com/gamedev-superpowers/gamedev-superpowers/issues/new) is enough |
| git and Python | Correct a fact, replace a dead or weak source, make a text clearer, or add a case study, a person or a console |
| Node and a browser as well | Repair or improve a demo, write a lesson with its demo, or make a page faster or easier to use |
| Portuguese, Chinese or Japanese | [Translate a lesson](data/translations/README.md) |

The [open issues](https://github.com/gamedev-superpowers/gamedev-superpowers/issues) have ideas, and a good idea that is not there is welcome too. Look at the [open pull requests](https://github.com/gamedev-superpowers/gamedev-superpowers/pulls) first, so that two people do not do the same work.

## What we ask

- **Your own words.** Do not copy text from a book, an article or a manual. A short quote with its author is fine.
- **A source for every claim,** and one that a reader can open. The original is better than a summary of it.
- **Both sides.** Say when a technique does not fit, and what else solves the same problem.
- **One thing in each pull request.**

[data/README.md](data/README.md) says where a fact belongs and how to write it. [AGENTS.md](AGENTS.md) is written for agents and is just as useful to you: it has the map of the project, the rules for demos and the commands.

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
