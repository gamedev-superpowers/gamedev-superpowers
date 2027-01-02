# The scripts

Each file starts with how to use it. Run them from the root of the repository.

| When you | Run |
| --- | --- |
| change `data/` | `build.py`, which checks the content and writes what the site is built from, then `build_skills.py`, which writes `skills/` |
| write a lesson and want only the check of the lessons | `check_lessons.py` |
| add a source | `check_refs.py --new`, which opens it. `build.py` stops at a source that nobody opened |
| change English text, or translate it | `translations.py` |
| change a demo | `demo_shot.py <slug> out.png` to look at it, then `posters.py --only <slug>` for the still on the site |
| change a page | `page_shots.py`, after a build of the site |
| finish | `test.py` |

These fetch or make pictures and clips for one part of `data/`:

| File | For |
| --- | --- |
| `consoles.py`, `covers.py`, `paintings.py` | The photos of the machines, the covers of the games and the paintings of the Art page |
| `daily_covers.py`, `daily_clips.py` | The Daily |
| `footage.py` | The loops in the case studies |
| `film.py` | The film in the README and the showcase |

The rest is not for you to run. CI uses `package_plugin.py` with `plugin-readme.md`, and `indexnow.py`. The other scripts import `content.py` and `browser.py`. `demo-test.html` is the page that runs every demo, and `three-build/` makes the copy of Three.js that the demos load.
