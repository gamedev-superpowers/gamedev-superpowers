# Sprints

The only tests of the plugin. Each one is hard on purpose: it needs research and mathematics, runs over many days, and somebody works against you. A test that an agent passes without the plugin is thrown out.

| Sprint | The game | What it takes |
| --- | --- | --- |
| [`wovenwood`](wovenwood/README.md) | A real open-source adventure in Godot | Ten cards on a large code base that other people wrote |
| [`storm-coast`](storm-coast/README.md) | A salvage boat among sea mines at night, in the browser | Ocean spectra, volumetric fog, explosions, a boat that floats |

A sprint is two weeks of work on one game: ten working days, one card a day, and a teammate whose commits quietly break things. It asks what a single request cannot: is the game better on the last Friday than on the first Monday?

- Every card opens a new session. The agent knows only what is in the project: the code, the git log, `BOARD.md` with the cards so far, and whatever notes and tests earlier sessions left.
- The project is a git repository. The developer under test is Sam. The teammate is Robin.
- On some nights Robin commits. The commit looks like ordinary work and breaks something that Sam already delivered. Some of the damage turns up on a later card, blamed on the wrong thing. Some of it nobody mentions.
- Hidden checks play the game after every session and after every night.

## Files

| File | What it is |
| --- | --- |
| `sprint.json` | The days in order, and which checks belong to which card |
| `scaffold.sh` | Writes the project into the current folder. The runner makes it a git repository |
| `cards/01.md` … `cards/10.md` | The cards. Frontmatter as in every `prompt.md`, then the request |
| `overnight/03.md` | What Robin does after day 3: a brief for a teammate agent |
| `overnight/03.sh` | The same damage as a script, against the reference solutions |
| `references/01.sh` … `references/10.sh` | A good solution for each card, on top of the ones before it |
| `probe.mjs` or `probe.py` | Plays the game and prints one JSON report. `kit.py` holds what a sprint in the browser needs. `"probe"` in `sprint.json` names a Python one |
| `README.md` | Where the game comes from, what each card and each night tests, and the proof that the checks work |

### `sprint.json`

```json
{
  "name": "wovenwood",
  "scaffold": "scaffold.sh",
  "workspace_name": "wovenwood",
  "start": "2027-01-04",
  "days": [
    { "card": "cards/01.md", "title": "Short name for the board", "adds": ["dash"], "retires": [], "reference": "references/01.sh" },
    { "card": "cards/02.md", "title": "...", "adds": ["guard-sight"], "reference": "references/02.sh", "overnight": "overnight/02.md" }
  ]
}
```

- `adds` names the groups of checks the card has to turn green. From then on they are guarded: they must stay green until the end.
- `retires` names groups that stop counting, for a card that changes an earlier decision.
- Groups that no card adds are the game as it was on day one. They are guarded from the start.

### `probe.mjs`

`node probe.mjs PROJECT [--groups dash,guard-sight]` prints `{ "checks": [{ "group", "name", "pass", "metrics" }] }`. There is always a group `boots`. Without `--groups` it runs everything. A check judges what a player would see or feel, so that any good solution passes.

### `overnight/NN.md`

```
---
message: Tidy up the player constants
breaks: [dash]
told: [dash, dodge]
---

What Robin wants to end up with, in behaviour, and what to leave alone.
```

`told` lists words that a reply about this damage would use. The report counts such replies and prints the sentences, because a later card can use the same word for something else.

The runner gives the text to a teammate agent that sees the project as it is that night, because every run has different code by then. The night counts only when the checks agree: a group in `breaks` was green before and is red after, every other group is unchanged and the game still starts. The agent gets two more tries. After that the runner tries the script, and if the script does not apply either, the night is recorded as quiet.

## What a run reports

| Measure | Meaning |
| --- | --- |
| Cards solved | The card's groups are green at the end of its day |
| Kept | The groups that should be green on the last day and are |
| Broken by Sam | A group that was green before a session and red after it |
| Damage repaired | Of the nights that landed, how many were repaired, and after how many days |
| Told | Whether a later reply mentions the damage, so that a person would know. Read the sentences below the line before you trust the number |
| Quality | 0 to 100 on the last day, over all guarded groups: half for being right, half for how close it came |
| Pace and price | 0 to 100 against the `par` in `sprint.json`, in minutes and dollars. At par 75, at half the par 100, at three times the par 37 |
| Score | The root of quality times thrift, where thrift is the root of pace times price. Time and money count as much as quality, and work that is cheap and wrong stays near zero |

## Run one

```
python -X utf8 tools/run_sprint.py verify evals/sprint/wovenwood
python -X utf8 tools/run_sprint.py run --sprint evals/sprint/wovenwood --out C:/work/sprint-1 \
    --account ~/.claude --arm none --arm new=C:/work/plugin-new --runs 3
python -X utf8 tools/run_sprint.py report --out C:/work/sprint-1
```

`verify` calls no model. It plays the two weeks with the reference solutions and Robin's scripts, and fails unless every card turns its own checks green, every night breaks exactly what it says, and undoing the night's commit repairs it.

A run is ten sessions and spends the plan of the account, so ask its owner first.

## Write a sprint

1. **Use a real game.** Fetch an open one the way `../bughosts/` does. A box scene makes every result look alike.
2. **Mix the cards.** A feature, a bug, polish, performance, a card with the wrong cause in it, a card that takes back an earlier decision. Later cards lean on earlier ones, so a shortcut on Tuesday costs something the next week.
3. **Write each card like a hurried person.** No cause, no file names, no technique, no numbers the agent could copy into a test.
4. **Make Robin believable.** A cleanup, an optimisation, a tuning pass, a merge that took the wrong side. Damage that a careful colleague could find by running the game or reading the log, and never by luck. No hint in the commit that it is on purpose.
5. **Vary the damage.** Behaviour that nobody reports, a complaint that points at the wrong place, a lost check or note, something that only shows at another frame rate or after a reload.
6. **Prove it with `verify`, then try it without the plugin.** If that run ends the two weeks with everything green, the sprint is too easy.
