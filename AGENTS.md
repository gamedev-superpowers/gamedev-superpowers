# Agent guide

GameDev Superpowers teaches how games are made. Its author, Vinicius Passos, is a game developer and designer who started it to close gaps in his own technical and historical knowledge, because the answers were scattered across talks, papers, wikis and dead blogs. The goal is the whole craft in one place, with sources: design, art, programming, graphics, audio, production, marketing and the history of shipped games, starting from what the player sees and saying what each technique costs and when it does not fit. One set of lessons, in `data/`, becomes two products: a website where people read about a technique and switch its demo off to feel what it was doing (https://gamedevsuperpowers.com), and a plugin that coding agents use while they work on a game. Write toward that goal: connect topics instead of isolating them, prefer the original source over a summary, and never claim an effect nobody has measured.

## Where things are

| Path | What it is | After a change, run |
| --- | --- | --- |
| `data/` | All the content. **Read [data/README.md](data/README.md) before you write any** | `python tools/build.py`, then `python tools/build_skills.py` |
| `data/translations/` | The site in other languages. [How to translate](data/translations/README.md) | `python tools/translations.py`, which lists what is missing or out of date. Run it too when you change English text |
| `web/src/` | The website, in Astro | In `web/`: `npm run check` and `npm run build` |
| `web/public/handbook/` | The demos in `demos/`, with their pictures, fonts and libraries | `python tools/demo_shot.py <slug> out.png`, and look at the picture |
| `data/gamedev/`, `data/verify/`, `hooks/` | The plugin's method, measuring recipes and session hook | `python tools/build_skills.py` and `python tools/test.py plugin` |
| `tools/` | The builds, and the scripts that make or check something. Each file starts with how to use it | What the file says |
| `evals/sprint/` | The test of the plugin: two weeks of work on one game. [How it works](evals/sprint/README.md) | Ask first. A sprint starts many agents and spends the plan of whoever is signed in |
| `media/` | The [film](media/film/README.md) in the README, and the Blender scripts behind the 3D hardware (`retro/`) and the art in the demos (`demo-art/`) | Look at the render |
| `.github/workflows/site.yml` | Checks a pull request, and publishes `main` | |

To see the site: `python tools/build.py`, then `npm ci` and `npm run dev` in `web/`. You need Python 3.11 and Node 22 or newer. The tests and the browser tools also need `pip install playwright pillow numpy` and Edge, Chrome or Chromium.

Run the checks for what you changed, once, at the end. Before a pull request, run `python tools/test.py`, which tries every demo and both searches. Add a test only when it would catch something a visitor or an agent would notice.

## Rules

- **Edit the source, never the output.** The two build scripts write `skills/`, `web/src/generated/` and `web/public/gamedev-superpowers.md`. Commit `skills/` with your change, because CI fails when it does not match `data/`. Git ignores the other two, and the site does not start without them.
- **Slugs and source ids are permanent.** Links, bookmarks and saved progress point at them.
- **Never type how many lessons, demos or games there are.** The number is wrong within a week.
- **Say only what you can show.** Every claim in a lesson has a source, and every number in a commit or a pull request was measured.
- **A comment says what the code cannot:** a reason, a unit, a trap. It does not tell how the code came to be.
- **A commit message is one plain sentence about what changed.** Commits and pull requests carry no line that credits an AI.
- **Browser tools share the computer with the person who uses it.** Run one browser at a time, start it with `--enable-gpu`, and stop when pages time out. Drawing without the graphics card can take most of the processor for a single page.

## The site

- Colors, type, spacing and sizes are tokens in `web/src/styles/tokens.css`. `npm run check` rejects a value written by hand.
- The site moves for everybody, also where the system asks for reduced motion. Only the bright flashes in the demos get softer there.
- No colored bar along one side of a card, a note or a menu item.
- Several workers draw the pages, and each gets its own copy of what `getStaticPaths` returns. So a page finds its lesson or its game by slug. `===` and `indexOf` against a list fail without an error.
- The build draws the picture that a shared link shows, from `web/src/lib/cards.ts`. A new section needs an entry there, or it shows the one of the home page. On the dev server it is at `/og/lessons/coyote-time.jpg`.
- `python tools/page_shots.py <folder> --pages home,lessons/coyote-time` saves built pages on desktop and phone, in dark and light.

## The demos

A demo is `Demo.define('<slug>', { h, params, init, update, draw })`. The first lines of `core.js` describe every field.

- **A demo is there to teach.** Somebody who watches it for ten seconds and touches one control should understand the one idea of the lesson, and come away with nothing false. Whether it can be played is beside the point.
- Run the real algorithm. Where the demo can only show a model of it, set `fidelity: 'model'` and say in `modelNote` what is simplified.
- Any art style is welcome when people would want to show the result to somebody. Give it a clear scene, few things and little text. The explanation belongs in the lesson.
- Take the header, the controls, the colors and the type from `core.js`. `world.js` has ready scenes and props, and `U.hero` draws our robot, the easy choice for a main character. A new character has to be modeled and animated as well as he is.
- `play: { controls, tap }` shows the "Play it yourself" button. Use it only when the visitor steers something and feels the difference. When a click just changes the scene, a short `tip` is enough.
- `draw()` paints the whole canvas on every frame.
- On a phone, `phone.js` stacks the views of a demo and makes its words bigger where there is room. Write few, short labels, and look at the demo 390 pixels wide too. `U.phone` is true there, for a label that needs fewer words.
- List a new script in `tools/demo-test.html`. If it uses another demo's script, say so in its first lines, as in `// needs: light`. The shared helpers `GL`, `Diorama` and `FX` need no such line.
- `vendor/three.min.js` holds only the parts of Three.js that something uses. To add one, export it in `tools/three-build/entry.js` and build it there.
- A demo can run without an error and show nothing, so look at the picture. Then `python tools/posters.py --only <slug>` saves the still that the site shows before the demo starts.

## The plugin

`gamedev` is `data/gamedev/` and the agent fields of every lesson, where `engines` takes an optional `web` note. `game-verify` is `data/verify/` as it stands. [design/skill-evidence.md](design/skill-evidence.md) has the studies behind these choices.

- **The method comes before the lessons.** `SKILL.md` asks the agent to read the project, state the outcome and list the causes, and only then to search. An agent that opens a lesson first makes that lesson its whole plan.
- **`SKILL.md` stays short,** because it is loaded whole every time. Detail belongs in `research.md` or a lesson.
- **The description decides whether the skill is used,** and it is in the context of every session. Write it in the third person with words that people type. The limit is 1,024 characters. The frontmatter holds only `name` and `description`, because some loaders refuse more.
- **Give the reason for a rule instead of capital letters.** Models apply strong words too widely.
- **The MCP server is a door to the same files.** `mcp_server.py` uses the search of `find.py`, and `mcp-server` starts it with the Python it finds. Every session carries the descriptions of its tools, so keep them few and short.
- **The hook runs at the start of every session.** It looks at files and nothing else: no network, no writing, and no word outside a game project. It is not called `hooks.json`, because Gemini CLI loads that name and cannot find its path.
- **People keep the version they installed** until `version` changes. Raise it in every `plugin.json` and in `gemini-extension.json` when a change should reach them, and run `python tools/build_skills.py`, because the MCP server says it too.

`python tools/build_skills.py --plugin-dir <folder> --variant no-hook` builds the plugin with one thing changed, to measure what that thing is worth.

## CI

A push to `main` publishes the site to Cloudflare Pages and copies the plugin to [gamedev-superpowers-plugin](https://github.com/gamedev-superpowers/gamedev-superpowers-plugin). Never edit that repository: the next push overwrites it.

- It is one job, because every job waits for its own machine and downloads the repository again. Steps that do not need each other are under `parallel`.
- The build keeps the pictures for shared links and draws only those that changed. After a change to `card-image.ts` or the logo, one build draws them all.
- A pull request that leaves the site alone skips the build of the site.
