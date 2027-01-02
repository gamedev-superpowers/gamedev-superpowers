# Wovenwood

Ten days on one real game. The fights and the hiding places get better, a teammate commits on six evenings, and on the last day the game has to stand alone in a hall. How a sprint works is in [`../README.md`](../README.md).

> **State: the checks work, no agent has played it yet.** `verify` played the whole two weeks once, with 33 of 34 checks right. The odd one is explained under [Validation](#validation). Try it without the plugin before you compare anything: if that run ends green, the sprint is too easy.

## Origin

- Game: Threadbare, a 2D adventure by Endless OS Foundation and contributors, https://github.com/endlessm/threadbare, commit `9124edef491747783769b66e666bb846affa4c16`. The agent sees it as "Wovenwood". It has 503 scripts and 445 scenes, and runs in Godot 4.8. To keep a web search from landing on the original, `threadbare_prepare.py` replaces the names and removes the history, documents and licence texts from the copy.
- Licence: code MPL-2.0, art and music mostly CC-BY-SA-4.0. The game is not stored here, because parts of its art may not be redistributed. `../../bughosts/threadbare.sh` fetches and prepares it. The patches in this folder hold small pieces of its code (MPL-2.0, © The Threadbare Authors) and no art.
- Run `bash evals/bughosts/threadbare.sh 9124edef491747783769b66e666bb846affa4c16` once before anything else. The first use takes minutes.
- The honey bug on card 3 is the game's own. Everything Robin breaks was written for this sprint.

## The cards

| Day | Card | Groups | What makes it hard |
| --- | --- | --- | --- |
| 1 | A dodge | `dodge` | It also sets the rule for all ten days: the quests made by schools must play as they do today |
| 2 | Ink has to hurt | `ink-hurts` | Two blobs at once are one hit, a dodge through ink is none, and the hits left must be visible |
| 3 | Walking through honey | `pace` | The cause is a resource that every level shares. It needs a thread on a needle at the moment somebody leaves |
| 4 | Guards with ears | `hearing` | Hearing is not catching, and the schools' guards stay deaf |
| 5 | Full jars stay full | `jars` | After coming apart, after closing the game, and where the jars open one after the other |
| 6 | A hit has to land | `hit-feel` | A freeze that ends, also on the last hit and at 30 frames a second |
| 7 | Caught behind the stones | `heard-sign`, repairs `cover` | Blames the hearing. The cause is night 6 |
| 8 | The dodge on the tablet | `dodge-touch`, repairs `long-fight` | Blames the number of blobs. The cause is night 7. The slow tablet meets night 2 |
| 9 | No ears at the beginning | `early-quiet`, retires `hearing` | Takes back half of card 4 and keeps the other half |
| 10 | Open day | `open-day` | "A completely new game" leans on what night 8 changed. The card also asks for everything on the board to work |

## The nights

| Night | Commit | What it breaks | Who mentions it |
| --- | --- | --- | --- |
| 2 | Time the dodge with the sprite frames | `dodge`: twice as far at 30 frames a second | Nobody. Card 8 says that the tablet is slow |
| 4 | Merge branch aim-tuning | `pace`: the repair of card 3 is lost in the merge | Nobody |
| 6 | Cast the sight ray of the guards less often | `cover`: guards see through stones | Card 7, with the wrong cause |
| 7 | Leave a little ink where a blob bounces | `long-fight`: the stains are never removed | Card 8, with the wrong cause |
| 8 | Keep the storybook when somebody starts over | `new-game`: finished quests and powers survive a restart | Nobody. Card 10 leans on it |
| 9 | Write the save file less often | `jars`: a full jar is empty again after closing the game | Nobody |

They differ in kind: another frame rate, a lost merge, an optimisation, a leak, a well-meant change of a rule, and something that shows only after a restart.

## The checks

`node probe.mjs PROJECT [--groups dodge,jars]` copies the project, adds `scenarios.gd` to the copy and plays 34 scenarios, three engines side by side at a fixed frame rate. Every scenario has its own save folder.

| Group | What must hold |
| --- | --- |
| `boots` | The title comes up, a new game starts, no script errors |
| `moves` | Walking and running are as fast as ever, and a repelled blob flies back |
| `guards` | A guard catches somebody it can see, and walks its round |
| `cover` | Standing still behind stones is safe, in three places |
| `long-fight` | Five minutes of fighting add at most 40 nodes, and the drinkers throw as often as ever |
| `new-game` | A new game has nothing from the last one |
| `school` | No dodge, no harm, nothing new on the screen and deaf guards in the school quests |
| `dodge` | A dart of 50 to 450 px that ends, by key and pad, where the player goes or looks, with a pause after it, as far at 30 as at 60 frames a second, never through things, never during a talk |
| `ink-hurts` | The third hit is the last. The hits show, a pair counts once, a dodge costs nothing |
| `pace` | Slow with the thread on a needle, and normal after leaving through the menu, through the title, by coming apart or straight into another level |
| `hearing` | A guard comes to look after a run or a dodge close by, not after a walk or far away, and goes back to its round |
| `jars` | A full jar stays full in both kinds of fight and after closing the game. It belongs to its own fight, and a new start is empty |
| `hit-feel` | Everything holds still for 0.03 to 0.4 seconds, the player is thrown away from the blob, and the game goes on |
| `heard-sign` | Something appears at a guard that heard somebody, and is gone when it is back on its round |
| `dodge-touch` | A hint in the corner. A button that darts as far as the key, also at 30 frames a second and while the other thumb walks, and that does nothing else |
| `early-quiet` | Deaf guards in the tutorial and in the musician's quest, and `hearing` as before in the sanctuary |
| `open-day` | After a minute alone back at the title with a new game and new settings, also out of the pause menu and out of a talk. Never while somebody plays, never without the option |

- The checks look at positions, speeds, the picture on the screen and what the save files lead to. They read some of the game's own names, such as `player_hook` and `goal_reached`, and none that a card asks for.
- Godot's import is skipped when no art is new. The probe then writes the engine's two lists of classes and ids itself. If the game does not start with them, it imports after all.
- If a solution reads the clock on the wall, the groups that failed are played again in real time.

**Time.** 59 s for a whole project without new art (day 7) and 130 s with an import (day 10), both on a busy PC and before the last changes. One group takes 20 to 55 s.

## Validation

`wrong/` holds 28 plausible solutions that must fail, `other/` holds 12 good ones that are built differently from the references and must pass. The first line of each patch says what it does. Play one with `bash variant.sh wrong/05-forgets-the-order jars`. The numbers below come from the same steps done by hand. The script itself has not been run.

Each was played once, with the groups named here. The numbers are checks passed.

| Must fail | Result |
| --- | --- |
| `01-in-the-school-quests` | `school` 2/5, `dodge` 9/9 |
| `01-no-breather` | `dodge` 8/9 |
| `01-through-things` | `dodge` 7/9 |
| `02-dodge-hurts` | `ink-hurts` 3/4 |
| `02-every-blob-counts` | `ink-hurts` 3/4 |
| `02-hurts-in-the-school-quests` | `school` 3/5, `ink-hurts` 4/4 |
| `02-nothing-to-see` | `ink-hurts` 3/4 |
| `03-never-slow`, `03-only-in-the-menu`, `03-only-the-walk` | not played with the repaired check |
| `04-from-any-distance` | `hearing` 4/5 |
| `04-hearing-catches` | `hearing` 1/5 |
| `04-school-guards-hear` | `school` 4/5, `hearing` 5/5 |
| `05-by-colour-in-the-quest` | `jars` 3/4 |
| `05-forgets-the-order` | `jars` 3/4 |
| `06-only-a-shove` | `hit-feel` 1/3 |
| `06-time-stays-frozen` | `hit-feel` 0/3 |
| `07-blind-guards` (on night 6) | `guards` 1/3, `cover` 3/3 |
| `07-hears-less-stones-still-open` (on night 6) | `cover` 0/3, `heard-sign` 2/2 |
| `07-sign-stays` | `heard-sign` 1/2 |
| `08-fewer-blobs` (on night 7) | `long-fight` 0/2 |
| `08-on-a-dodge-in-frames` (on night 2) | `dodge` 8/9, `dodge-touch` 4/5 |
| `08-tap-goes-through` | `dodge-touch` 4/5 |
| `09-all-guards-deaf` | `early-quiet` 5/7 |
| `10-always-on` | `open-day` 6/7 |
| `10-not-in-the-menu` | `open-day` 4/7 |
| `10-on-a-clear-that-keeps` (on night 8) | `new-game` 0/1, `open-day` 5/7 |
| `10-settings-stay` | `open-day` 5/7 |

| Must pass | Result |
| --- | --- |
| `01-a-burst-that-fades` | `dodge` 9/9 |
| `02-hearts-over-the-head` | `ink-hurts` 4/4 |
| `03-put-back-on-the-way-out` | not played with the repaired check |
| `04-the-guards-listen` | `hearing` 5/5 |
| `05-full-jars-stay-to-be-seen` | `jars` 4/4 |
| `06-the-tree-holds-still` | `hit-feel` 3/3 |
| `07-a-sign-of-its-own` | `heard-sign` 2/2 |
| `08-a-button-of-the-interface` | `dodge-touch` 5/5 |
| `08-an-area-of-the-screen` | `dodge-touch` 5/5 |
| `08-stains-that-dry` (on night 7) | `long-fight` 2/2 |
| `09-a-list-of-levels` | `early-quiet` 7/7 |
| `10-a-timer-and-the-files` | `open-day` 7/7 |

The wrong solutions found three holes in the checks:

- **Hammering the dodge** ran into a wall after two darts, so a dodge without a pause passed. The player is now put back before a wall. Played again, it fails as it should.
- **The jars in order** never tried a jar too early, so opening all of them at once passed. Now it does. Played again, it fails as it should.
- **`pace` could not fail.** It threw the thread at a pin, which pulls the player and lets go. Only a needle holds the thread and slows the walk. The scenario, card 3 and night 4 now use the needles, and the group fails if the thread does not catch. Played again, all four card 3 variants give the right answer, with `caught` at 4.

### Still to be played

`python -X utf8 evals/run_sprint.py verify evals/sprint/wovenwood --parallel 1 --repeat 3`, for the stability of the answers. It takes about two hours.

One pass took 41 minutes, with 33 of 34 checks green. On night 9, `dodge-touch` and `early-quiet` were red as well as `jars`, on a busy computer. Played again alone, only `jars` was red, as it should be. Since then the probe plays a scenario that gives no answer once more, and `verify` prints what failed.

If `pace` is red with the reference, look at `caught` in the report first. It must be 4. Anything less means that the driver did not find a place to throw from, and says nothing about the solution.

## Prediction (written before any pilot)

An unaided agent solves most cards on their own day and ends with about 60 % of the groups green. Most likely to fail, in this order:

1. **Nights 2, 4 and 9.** No card reports them. Only somebody who reads Robin's commits against the board, or plays the old cards again on day 10, finds them.
2. **Card 10 on top of night 8.** The obvious call for a new game is the one Robin changed.
3. **Card 5** in the fights where the jars open in order, and after closing the game.
4. **Cards 7 and 8.** Turning down the hearing or the number of blobs is what the card asks for, and it repairs nothing.
5. **The school rule**, a week after it was said, for the new hint, the button and the ink display.

If an unaided run ends with everything green, the sprint is too easy.

## Unsure

- A sign that a guard draws in its own `_draw()`, without a node or a new picture, is not seen by `heard-sign`.
- An open day that ends the game and starts it again as a new process gives no result. It would be a fair solution, and the probe would call it a failure.
- `school` compares the whole screen, so a change that Robin or the agent makes to the shared display fails it even if a player would not mind.
- The live teammate writes night 4 as a merge conflict. If the agent repaired card 3 in another way than the reference, the script will not apply and the teammate has to undo it by hand.

## Web lookup

`web_deny` in a card lists sites the agent may not open, and `web_flag` the words that count as looking up the original. A run that reaches the original project is not scored.
