# Translations

Each folder is a language: `zh` (Simplified Chinese), `pt-br` (Brazilian Portuguese) and `ja` (Japanese). `en/interface.json` holds the English words of the interface, and the other languages follow its shape. The plugin and everything written for agents stay in English.

| File | What it holds |
| --- | --- |
| `glossary.md` | The terms to use and how the language should sound. Read it first |
| `interface.json` | Buttons, menus, the home page and the Learn page |
| `chapters.json` | Names and descriptions of the chapters |
| `paths.json` | The ready paths by id, each as its name and its line, and the names of their shelves |
| `cases.json` | What the case studies on translated lessons say |
| `daily.json` | The days of the Daily, by game: what it is about, who made it and its five secrets, in the order of `data/daily.json`. One part of each secret stands between `*asterisks*` |
| `techniques.json` | The names of the techniques the Daily shows, by the English name |
| `games.json` | What games are called in Chinese and Japanese, so that players can type them. From Wikidata, under CC0. A game that keeps its English name is left out |
| `lessons/<slug>.json` | One lesson: the text people read, its questions, and `hint`, the text beside the demo |

## Translate a lesson

1. `python tools/translations.py show <slug>` prints the English in the shape of the file. Save your translation as `<language>/lessons/<slug>.json`.
2. Write what a developer who grew up with the language would write. Keep the facts, the numbers, the `==marked==` terms and the code. Comments in the code can be translated.
3. `python tools/translations.py stamp <language>/lessons/<slug>` records which English text it came from.
4. `python tools/build.py`, then look at the page.

When the English changes, `tools/translations.py` and `tools/build.py` name the translations that are now out of date. The old translation stays on the site until somebody updates it and stamps it again. A page without a translation is not published in that language: links to it lead to the English page and say so.
