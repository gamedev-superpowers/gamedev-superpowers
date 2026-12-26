<a href="https://gamedevsuperpowers.com">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/readme.webp">
    <source type="image/avif" srcset="media/readme.avif">
    <img src="media/readme.webp" width="1280" alt="GameDev Superpowers: how games actually work. A small robot with a red cape flies over a forest at night. Then it misses a jump, the film rewinds, and with coyote time it makes the same jump. Rain falls through a roof, a punch ruins a walk, a body drops out of the air and a magic sword does not glow, each before and after its technique. At the end, a wall of running demos: free and open source.">
  </picture>
</a>

# GameDev Superpowers

**How games actually work: lessons you can play, and a plugin that teaches the same craft to your coding agent.**

It covers hundreds of game development techniques, from coyote time and hit-stop to rollback netcode and path tracing. Most have a demo that runs in your browser, and every one links to the talks, papers and docs behind it. Everything is free and open source.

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

**Cursor, Gemini CLI, Copilot and other agents that read skills**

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

**Does it work?** Nobody has measured it yet, so we make no claim. The [test](evals/sprint/README.md) is ready: an agent works on one game for two weeks, with and without the plugin, while a teammate's commits quietly break things. You can run it yourself.

## Contribute

Paste this into a coding agent that can run a shell:

```
Help build GameDev Superpowers: read https://gamedevsuperpowers.com/join.txt and pick a contribution that fits this machine.
```

Give it a topic if you have one in mind. To work by hand, read [CONTRIBUTING.md](CONTRIBUTING.md). The [roadmap](https://gamedevsuperpowers.com/roadmap/) lists what is missing, and [issues](https://github.com/gamedev-superpowers/gamedev-superpowers/issues) are open for a wrong fact, a dead link or a demo that misleads.

The site and the plugin are both built from the lessons in [`data/`](data), so one fix reaches both.

## License and credit

[MIT](LICENSE). The fonts keep their own open licenses, which sit next to the font files. The game covers in `web/public/covers/` and `web/public/daily/games/` belong to their publishers, identify the game a case study or a guess in the Daily is about, and are not covered by the MIT license. The console photos in `web/src/assets/consoles/` come from Wikimedia Commons and keep their own licenses, listed with their authors in `data/console-photos.json`. The icons of the Daily are pixel versions of [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft, under the MIT license. The plugin format follows [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent; this is an independent project and is not affiliated with it.
