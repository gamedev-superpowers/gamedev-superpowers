# GameDev Superpowers, the plugin

Game development skills for coding agents. Your agent gets a way of working on a game request, a search over game development techniques, and recipes for checking the result in Godot, Unity, Unreal and the browser.

**[Website](https://gamedevsuperpowers.com)** · **[Source and issues](https://github.com/gamedev-superpowers/gamedev-superpowers)**

## Install

**Claude Code**

```
claude plugin install gamedev-superpowers --marketplace gamedev-superpowers/gamedev-superpowers-plugin
```

**Codex**

```
codex plugin marketplace add gamedev-superpowers/gamedev-superpowers-plugin
codex plugin add gamedev-superpowers@gamedev-superpowers
```

**Gemini CLI**

```
gemini extensions install https://github.com/gamedev-superpowers/gamedev-superpowers-plugin
```

For Cursor, Copilot and other agents, see [the main repository](https://github.com/gamedev-superpowers/gamedev-superpowers#install-the-plugin).

Start a new session and ask the way you always do: "make the combat feel better", "bullets go through thin walls", "it stutters on my friend's laptop". If your agent does not pick the plugin up by itself, add "use the gamedev skill".

## What is in it

- **`gamedev`** is a way of working on a game request: read the code, write down what the player should notice as something you can measure, list every cause, look for a solution that already exists, build it, run it and look at the result. Its search covers game feel, rendering, physics, AI, multiplayer, audio, art and design, with sources.
- **`game-verify`** has recipes for measuring game feel, images, frame time, networking and determinism.
- **A session hook**, in Claude Code and Codex, reminds the agent that the skills exist when a session starts in a game project. It reads file names and a few project files, writes nothing and uses no network. On Windows it needs Git Bash.

The skills are text files and a few small Python 3 scripts that run on your machine: one searches the lessons, one gives them to apps without skills, the others measure screenshots. Nothing is sent anywhere.

## Apps without skills

The lessons also come as a local [MCP](https://modelcontextprotocol.io) server with three tools: `search_lessons`, `read_lesson` and `measuring_recipes`. It needs Python 3.9 or newer, reads the files of the plugin, writes nothing and uses no network. The plugin starts it by itself in Claude Code and Codex, and has the setting for Gemini CLI and Cursor, where nobody has tried it yet. Without Python the server shows as failed and the skills still work.

For any other app, clone this repository and add this to the app's MCP settings, with your path. On Windows the command is usually `python`.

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

## Change something

This repository is a copy that gets overwritten. Open issues and pull requests in [gamedev-superpowers](https://github.com/gamedev-superpowers/gamedev-superpowers), where the lessons are written.

[MIT](LICENSE)
