<a href="https://gamedevsuperpowers.com">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/readme.webp">
    <source type="image/avif" srcset="media/readme.avif">
    <img src="media/readme.webp" width="1280" alt="GameDev Superpowers: how games actually work. A small robot with a red cape flies over a forest at night. Then it misses a jump, the film rewinds, and with coyote time it makes the same jump. Rain falls through a roof, a punch ruins a walk, a body drops out of the air and a magic sword does not glow, each before and after its technique. At the end, a wall of running demos: free and open source.">
  </picture>
</a>

# GameDev Superpowers

**Learn how games are made, and why each part works.** Free lessons on design, art, code, graphics, sound, production and selling a game. Each one has a demo you can change to see the cause for yourself, says when the technique does not fit, and names its sources.

It is for people who have never made a game, for developers with gaps to fill, and for artists. The same lessons are also [a plugin](#install-the-plugin) for coding agents.

| If you… | Open first |
| :--- | :--- |
| have never made a game | [How a game is made](https://gamedevsuperpowers.com/learn/), the first course |
| know what you want to make | [Courses](https://gamedevsuperpowers.com/learn/platformer/): pick a platformer, a card game or a horror game and get its lessons in order |
| have a problem in your game | [Fix a bug](https://gamedevsuperpowers.com/symptoms/): start from what you see, such as a stutter or a hit with no weight |
| want to look up one technique | [The handbook](https://gamedevsuperpowers.com/handbook/), with every lesson as an article |
| draw, or have to judge a picture | [The art studio](https://gamedevsuperpowers.com/art/): two pictures, one flaw, and why it matters |
| learn by building | [Projects from scratch](https://gamedevsuperpowers.com/build/), such as a raycaster or a physics engine |

Only five minutes? Try [coyote time](https://gamedevsuperpowers.com/lessons/coyote-time/), the reason a late jump can still feel fair.

## Why I made it

I'm Vinicius Passos, a game developer and game designer. I could ship games, but there was a lot I could not explain: why a jump feels fair, how rollback netcode hides lag, what a renderer is really doing. The answers were scattered across talks, papers, wikis and dead blogs, so I started collecting them to teach myself. I am still learning from it.

## What "the right way" means here

What I care about is that you learn to make games the right way. Open any lesson and hold it against this list. Where it falls short, [tell us](https://github.com/gamedev-superpowers/gamedev-superpowers/issues/new/choose).

1. **The cause before the recipe.** A lesson starts with the problem and why it happens, then gives the fix. A recipe fits one game. The cause helps you with yours.
2. **The original source.** The talk, paper or documentation, with one marked to read first, so you can check us and go further.
3. **The cost, and when not to use it.** Every technique takes something, and some games are better without it.
4. **A demo that shows the cause.** Change one thing and see what it did. A demo that simplifies is labeled as a model. We judge demos by what they teach, not by whether they are fun to play.
5. **Checking yourself.** A lesson ends with questions about a situation in a game, and every step of a project ends in something you can test.

What it does not do yet:

- Nobody has measured whether people learn better with it.
- A lesson lists its sources together. It does not always say which sentence came from which one.
- A lesson does not say whether somebody who shipped the technique has reviewed it. If you have shipped it, please do.
- The Portuguese, Chinese and Japanese lessons can be behind the English ones.

It does not replace the documentation of your engine.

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

The most useful thing you can do is tell us where a lesson is wrong: open an [issue](https://github.com/gamedev-superpowers/gamedev-superpowers/issues/new/choose), no code needed. [CONTRIBUTING.md](CONTRIBUTING.md) says what else helps and how to check your work, and the [roadmap](https://gamedevsuperpowers.com/roadmap/) lists what is missing.

With a coding agent that can run a shell, paste this, with a topic if you have one:

```
Help build GameDev Superpowers: read https://gamedevsuperpowers.com/join.txt and pick a contribution that fits this machine.
```

The site and the plugin are both built from [`data/`](data), so one fix reaches both.

Built in public by [Vinicius Passos](https://vxnx04.github.io), game developer and designer in São Paulo, Brazil, with contributors and their coding agents.

## License and credit

[MIT](LICENSE). The fonts keep their own open licenses, which sit next to the font files. The game covers in `web/public/covers/` and `web/public/daily/games/` belong to their publishers, identify the game a case study or a guess in the Daily is about, and are not covered by the MIT license. The console photos in `web/src/assets/consoles/` come from Wikimedia Commons and keep their own licenses, listed with their authors in `data/console-photos.json`. The plugin format follows [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent; this is an independent project and is not affiliated with it.
