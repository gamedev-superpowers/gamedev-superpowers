# Verify Roblox games

**Nobody has run the commands on this page.** They were copied from the documentation of Roblox and Rojo in January 2027. Run each once before you build on it, and report a command that fails as a fault of this page.

The pages below all drive an open Roblox Studio. None of them describes a run without a window, so plan for a machine where Studio can open.

## Workflow

1. **Build what is on disk.** With [Rojo](https://rojo.space/docs/v7/getting-started/new-game/), `rojo build -o build.rbxlx` turns the project into a place file. It proves that the project file and its paths are right, and nothing about the game.
2. **Reproduce the problem in a playtest first.** Log numbers with `print` and read them in the Output window, where each line says whether the client or the server wrote it.
3. **Know which side you are on.** A playtest runs a client and a server simulation with separate state. Measure input, camera and frame time on the client, and hits, saves and purchases on the server.
4. **Change one thing and run the same playtest again,** with a second client and added latency when other players are involved.
5. **Report the proof:** the number before and after, which side it came from, and that it was measured in Studio and not on a player's device.

## Quick commands

| Goal | Starting point | Source |
| --- | --- | --- |
| Place file from a Rojo project | `rojo build -o build.rbxlx` (`.rbxl` for a binary file) | [Rojo](https://rojo.space/docs/v7/getting-started/new-game/) |
| Files on disk into an open Studio | `rojo serve`, then Connect in the Rojo plugin | [Rojo](https://rojo.space/docs/v7/getting-started/new-game/) |
| Run one script and get its output in the shell | `run-in-roblox --place build.rbxlx --script probe.lua` opens Studio, runs the script and exits | [run-in-roblox](https://github.com/rojo-rbx/run-in-roblox) |
| Drive Studio as an agent | The MCP server inside Studio: `start_stop_play`, `execute_luau`, `user_keyboard_input`, `get_console_output`, `screen_capture` | [Studio MCP](https://create.roblox.com/docs/studio/mcp) |
| Several players, by hand | The **Server & Clients** playtest, up to eight clients | [Testing modes](https://create.roblox.com/docs/studio/testing-modes) |
| Several players, from a plugin | `StudioTestService:ExecuteMultiplayerTestAsync(2, args)`. The server ends it with `EndTest(result)` | [StudioTestService](https://create.roblox.com/docs/reference/engine/classes/StudioTestService) |
| Latency, jitter and packet loss | **Network Simulator**, a beta feature, for playtests only. Inbound and outbound delay add up in the ping | [Network Simulator](https://create.roblox.com/docs/studio/network-simulator) |

The Studio MCP server has to be turned on by the user: **Assistant**, **…**, **Manage MCP Servers**, **Enable Studio as MCP server**. It can change any place that the user can open, so name the Studio you mean in every call and do not save a place unless asked.

## Measure a frame

- **On the client:** `game:GetService("Stats").FrameTime` is the last frame in seconds. Log it from `RunService.Heartbeat`, which fires once per frame, and take the median and the 99th percentile ([performance](../performance.md)). `RenderCPUFrameTime`, `RenderGPUFrameTime` and `SceneDrawcallCount` on the same service say where it goes ([Stats](https://create.roblox.com/docs/reference/engine/classes/Stats)).
- **Against the cap:** the client runs at 60 frames a second by default, and players can raise that to 240 on Windows. The server heartbeat stops at 60 ([identify problems](https://create.roblox.com/docs/performance-optimization/identify)). A steady 60 says nothing about how much time is left.
- **One slow function:** wrap it in `debug.profilebegin("Name")` and `debug.profileend()`, then open the MicroProfiler with Ctrl+F6 (⌘F6 on a Mac). Its **Dump** menu writes an HTML file to `%LOCALAPPDATA%\Roblox\logs` on Windows and `~/Library/Logs/Roblox` on a Mac ([MicroProfiler](https://create.roblox.com/docs/performance-optimization/microprofiler)).
- **The server:** the Developer Console has a MicroProfiler section that records up to 60 frames of it.

## Take a picture

`screen_capture` of the Studio MCP server returns the viewport and takes a camera position and a target, so before and after can have the same view. It can also record a playtest, for a flicker or a stutter. A plugin can use [StudioCaptureService](https://create.roblox.com/docs/reference/engine/classes/StudioCaptureService), after the user allows it. Compare the pictures with [visual](../visual.md).

## Lessons that do not apply as written

Roblox decides part of what the lessons teach you to build. Look for the setting before you write the system.

| The lesson | What Roblox does |
| --- | --- |
| `fixed-timestep`, `integrators`, `constraint-solvers` | The engine steps physics at 240 Hz by default, or at 60 to 240 Hz for each group of parts with [adaptive timestepping](https://create.roblox.com/docs/physics/adaptive-timestepping). `RunService:BindToSimulation` runs your code at a fixed rate when `Workspace.UseFixedSimulation` is on |
| `rpc-replication`, `snapshot-delta-compression`, `state-sync-priority` | The engine [replicates](https://create.roblox.com/docs/projects/client-server) the data model and physics. You choose what goes through remote events |
| `authority-models`, `client-prediction`, `rollback-netcode` | By default a client [owns the physics](https://create.roblox.com/docs/physics/network-ownership) of loose parts near its character, which feels quick and trusts the client. With the [server authority model](https://create.roblox.com/docs/projects/server-authority), the engine predicts, rolls back and simulates again. Choose between the two instead of writing your own |
| `draw-calls` | The engine [draws copies together](https://create.roblox.com/docs/performance-optimization/improve) when they share the mesh and its texture settings, so reuse one mesh instead of uploading it twice |
| `chunk-streaming`, `interest-management` | [Instance streaming](https://create.roblox.com/docs/workspace/streaming) loads the world around the player and is on in new places. Client code has to cope with a part that is not there yet |

Lessons on feel, level design, interface, economy, sound and marketing apply as they are. Of the lessons on drawing, take the idea and the signs to look for, and leave out the steps that need a render pass of your own.

## Set up a project-local `verify-<game>` skill

Follow [project-skill.md](../project-skill.md), and read these first instead of asking:

- `default.project.json`: which folders become which services, and whether Rojo manages the whole place or only the code. With only the code, a built file has no map, so a probe needs the real place.
- `rokit.toml`: the tools of the project and their versions. `rokit install` gets them.
- The scripts under `ServerScriptService` and `StarterPlayer`: where state lives, and which side owns it.
- **Doctor check:** `rojo build` exits without an error, Studio has the place open, and the probe prints one line that you can read back.
