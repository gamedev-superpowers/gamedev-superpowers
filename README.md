<a href="https://gamedevsuperpowers.com">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/readme.webp">
    <source type="image/avif" srcset="media/readme.avif">
    <img src="media/readme.webp" width="1280" alt="GameDev Superpowers: how games actually work. A small robot with a red cape flies over a forest at night. Then it misses a jump, the film rewinds, and with coyote time it makes the same jump. Rain falls through a roof, a punch ruins a walk, a body drops out of the air and a magic sword does not glow, each before and after its technique. At the end, a wall of running demos: free and open source.">
  </picture>
</a>

# GameDev Superpowers

**How games actually work — the whole craft in one place, with sources. For you, and for your coding agent.**

I'm Vinicius Passos, a game developer and game designer. I could ship games, but there was a lot I could not explain: why a jump feels fair, how rollback netcode hides lag, what a renderer is really doing, how the games I grew up with were made at all. The answers existed — scattered across GDC talks, papers, wikis, engine docs and dead blogs. Nothing had it in one place, in an order that builds up.

So I started collecting it to teach myself. Every technique became a lesson with a demo you can switch off, so you feel what it was doing, then read when to use it, what it costs, and the talks and papers behind it. Hundreds of lessons later, from coyote time and hit-stop to rollback netcode and path tracing, it is the reference I wanted when I started.

The same lessons also ship as a plugin for coding agents, because an agent that has never felt a floaty jump guesses at game feel the same way I used to. Everything is free and open source.

| You want to learn how games work | You want your coding agent to be better at games |
| :--- | :--- |
| Play with a technique, see what changes, then read when to use it and what it costs. | Say "the jump feels floaty" and the plugin points your agent at the causes, the traps and the checks before it edits. |
| **[Open the site →](https://gamedevsuperpowers.com)** | **[Install the plugin ↓](#install-the-plugin)** |

## Find your way in

- **Something in your game is wrong.** [Symptoms](https://gamedevsuperpowers.com/symptoms/) starts from what you see, such as a stutter, a flicker or a hit with no weight, and leads to the lessons that fix it.
- **You want to make a game.** [Learn](https://gamedevsuperpowers.com/learn/) asks which kind, such as a platformer, a card game or a horror game, and gives you the lessons it needs in the right order. You can also build your own path, or open [all lessons](https://gamedevsuperpowers.com/lessons/) on one page.
- **You understand things by making them.** Pick one of the [projects to build from scratch](https://gamedevsuperpowers.com/build/), such as a raycaster, a physics engine or rollback multiplayer. Every step ends in a check.
- **You want to know who shipped it.** Read the [case studies](https://gamedevsuperpowers.com/case-studies/), each with the problem, the trade-off and the source.
- **You have five minutes.** [GameDev Daily](https://gamedevsuperpowers.com/daily/) hides a famous game behind five secrets of how it was made. Name it in six guesses.

Three good first lessons: [coyote time](https://gamedevsuperpowers.com/lessons/coyote-time/), [hit-stop](https://gamedevsuperpowers.com/lessons/hit-stop/) and [wave function collapse](https://gamedevsuperpowers.com/lessons/wave-function-collapse/).

## Why this exists

- **One place.** Design, art, programming, graphics, audio, production, marketing and the history of how shipped games were made — connected, instead of scattered across a hundred sites.
- **Start from what you see.** A stutter, a floaty jump, a hit with no weight: the symptom leads to the cause, not the other way around.
- **Sources, not folklore.** Every claim links to the talk, paper or doc behind it, and every technique says when it does not fit and what it costs.
- **For humans and agents.** One set of lessons becomes the website and the plugin, so a fix reaches both. We make no claim we have not measured.
- **Free, open, translated.** MIT licensed, no account, and being translated so the next developer who feels behind can start in their own language.

It is not an engine tutorial and it does not replace engine documentation. It teaches the craft underneath the engines: the part that stays true when you switch tools.

## Install the plugin

Run the lines for your agent in a terminal, then start a new session.

**Claude Code**

```
claude plugin install gamedev-superpowers --marketplace gamedev-superpowers/gamedev-superpowers
```

**Codex**

```
codex plugin marketplace add gamedev-superpowers/gamedev-superpowers
codex plugin add gamedev-superpowers@gamedev-superpowers
```

**Gemini CLI**

```
gemini extensions install https://github.com/gamedev-superpowers/gamedev-superpowers
```

**Antigravity**

```
agy plugin install https://github.com/gamedev-superpowers/gamedev-superpowers
```

**Cursor, Copilot and other agents that read skills**

```
npx skills add gamedev-superpowers/gamedev-superpowers
```

Then ask the way you always do: "make the combat feel better", "bullets go through thin walls", "it stutters on my friend's laptop". If your agent does not pick the plugin up by itself, add "use the gamedev skill".

### What your agent gets

"The jump feels floaty" can have several causes at once, and it is easy to fix the first and miss the rest. The plugin gives your agent two skills:

- **`gamedev`** is a way of working on a game request: read the code, write down what the player should notice as something you can measure, list every cause, look for a solution that already exists, build it, run it and look at the result. It comes with a search over every lesson, rewritten for agents: when not to use a technique, how to check it, and notes for Unity, Unreal and Godot.
- **`game-verify`** has recipes for measuring game feel, images, frame time, networking and determinism, with commands for Godot, Unity, Unreal and browser games.

Here is one of the results the search gives for that jump, shortened:

```
$ python scripts/find.py "the jump feels floaty"

Jump arcs from height and time: lessons/jump-arcs-from-height-and-time.md
   Levers: Time to apex; Fall time (or falling gravity); Apex height; Apex shaping; Release cut or
   hold window; Maximum fall speed; Air control (horizontal acceleration in the air); Forgiveness
   windows (coyote time, input buffering)
   First-try signs: The same gravity at the peak as everywhere else, so the top of the jump gives
   no time to adjust the landing | A jump that clips a ceiling corner stops dead | …
```

The skills are text files and a few small Python 3 scripts that run on your machine: one searches the lessons, the others measure screenshots. Without Python, the agent searches the text files itself, with no ranking. The plugin also has a [session hook](hooks/game-project.sh): when a session starts in a game project, it reminds the agent that the skills exist. It reads file names and a few project files, writes nothing and uses no network. On Windows it needs Git Bash. `npx skills` installs the skills without the hook.

### Apps without skills

The lessons also come as a local [MCP](https://modelcontextprotocol.io) server with three tools: `search_lessons`, `read_lesson` and `measuring_recipes`. It needs Python 3.9 or newer, reads the files of the plugin, writes nothing and uses no network. The plugin starts it by itself in Claude Code and Codex, and has the setting for Gemini CLI and Cursor, where nobody has tried it yet. Without Python the server shows as failed and the skills still work.

For any other app, clone [the plugin](https://github.com/gamedev-superpowers/gamedev-superpowers-plugin) and add this to the app's MCP settings, with your path. On Windows the command is usually `python`.

```json
{
  "mcpServers": {
    "gamedev": {
      "command": "python3",
      "args": ["/path/to/gamedev-superpowers-plugin/skills/gamedev/scripts/mcp_server.py"]
    }
  }
}
```

### Does it work?

Nobody has measured it yet, so we make no claim. The [test](evals/sprint/README.md) is ready: an agent works on one game for two weeks, with and without the plugin, while a teammate's commits quietly break things. You can run it yourself.

## Contribute

Paste this into a coding agent that can run a shell:

```
Help build GameDev Superpowers: read https://gamedevsuperpowers.com/join.txt and pick a contribution that fits this machine.
```

Give it a topic if you have one in mind. To work by hand, read [CONTRIBUTING.md](CONTRIBUTING.md). The [roadmap](https://gamedevsuperpowers.com/roadmap/) lists what is missing, and [issues](https://github.com/gamedev-superpowers/gamedev-superpowers/issues) are open for a wrong fact, a dead link or a demo that misleads.

The site and the plugin are both built from the lessons in [`data/`](data), so one fix reaches both.

Built by [Vinicius Passos](https://vxnx04.github.io), game developer and designer in São Paulo, Brazil — in public, with contributors and their coding agents.

## License and credit

[MIT](LICENSE). The fonts keep their own open licenses, which sit next to the font files. The game covers in `web/public/covers/` and `web/public/daily/games/` belong to their publishers, identify the game a case study or a guess in the Daily is about, and are not covered by the MIT license. The console photos in `web/src/assets/consoles/` come from Wikimedia Commons and keep their own licenses, listed with their authors in `data/console-photos.json`. The plugin format follows [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent; this is an independent project and is not affiliated with it.
