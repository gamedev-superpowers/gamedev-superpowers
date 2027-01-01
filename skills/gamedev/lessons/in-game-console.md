# In-game console and cheats

Also called: developer console, cvar, console variable, cheat codes, debug commands, noclip, god mode, IConsoleManager, CheatManager.

Type a command into the running game instead of rebuilding to test it. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/in-game-console/

## Symptoms

- tuning a value needs a rebuild every time
- testing a late level takes too long to reach
- i need to reproduce a bug in a specific situation
- testers cannot skip to the content they test
- cheats work in the shipped multiplayer game

## Use it when

Add a console in the first weeks of a project: tuning values, spawning test situations, toggling debug drawing, jumping to levels. Expose the same registry to an on-screen tuning menu for controllers and to automated tests. Keep cheat commands available to QA builds, because testers need them to reach content fast.

## Not when

Do not expose a console to players in competitive multiplayer builds. Do not use cvars for values that designers tune in data assets with proper versioning; cvars are for runtime experiments and debugging, then commit the found value to data.

## Targets and checks

Check that release builds reject cheat commands (automated test that runs 'god 1' in a release build and expects an error). Measure time from idea to seeing the change in game before and after (target: seconds). Make sure the bug reporter attaches the console history.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Add a console: registry map name -> {cvar: value, type, min, max, flags} or {command: fn(args), help, flags}. Parse a line by splitting on whitespace (support quoted strings); look up the first token; cvars with no argument print the value, with one argument set it (validate type and range). Flags, on cvars as well as commands: CHEAT (only when sv_cheats/dev build; in multiplayer the server decides), SAVED (write to config), READONLY. Autocomplete on prefix, history with up/down, 'help' lists commands. Run lines from a startup config and from command-line args (+map test +god 1). Strip or disable cheat commands in release builds and log every command into bug reports.

- **Unity:** No built-in runtime console; build a small one (a UI Toolkit text field plus a registry using attributes on static methods) or use an open-source one. Wrap cheats in #if DEVELOPMENT_BUILD || UNITY_EDITOR so they are left out of release builds; Debug.isDebugBuild only checks while running, so the cheat code still ships.
- **Unreal:** Built in: the ~ console, IConsoleManager for cvars (TAutoConsoleVariable), Exec functions on UCheatManager for cheats (stripped from shipping builds), and -ExecCmds or DefaultEngine.ini [ConsoleVariables] for startup values.
- **Godot:** No built-in in-game console; build one with a LineEdit and a Dictionary of Callables, or use the debugger's remote scene tree to edit properties live. Use OS.is_debug_build() to gate cheats.

## Traps

Hard-coded tuning values with no cvar, so every tweak needs a rebuild. No range validation, so timescale 0 or gravity -1 crashes or freezes the game. Cheat commands left enabled in a multiplayer release. Typed values never saved, so the perfect jump tuning found in a session is lost; print the final values or save them. A console that only works with a keyboard, so console and VR testers cannot use it; add a menu over the same registry.

## In VR

Typing is awkward in a headset: put the same registry behind a wrist or radial debug menu with the most-used commands and sliders for cvars, and allow commands to be sent from the PC over the network while the tester wears the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Quake GPL source: cvar.c](https://github.com/id-Software/Quake/blob/master/WinQuake/cvar.c) (id Software, 1999). The original cvar system in about 200 lines: registration, lookup by name, set from the console, archive flag for config files.
- [Quake GPL source: cmd.c](https://github.com/id-Software/Quake/blob/master/WinQuake/cmd.c) (id Software, 1999). Command buffer, tokenizer and command registry: how a typed line becomes a function call, and how config files run as lines.
- [Console Variables C++ in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/console-variables-cplusplus-in-unreal-engine) (Epic Games, 2024). Unreal's console variable system: registration, flags such as ECVF_Cheat, setting from .ini files and the command line.
- [Unreal Engine Console Commands Reference](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-console-commands-reference) (Epic Games, 2024). A searchable list of built-in commands, a good model for naming and grouping your own.
- [In-Game Debugging and Visualization Tools](https://www.gdcvault.com/play/1015714/In-Game-Debugging-and-Visualization) (David "Rez" Graham (Electronic Arts), 2012). What debug tools need beyond typed commands: presenting data so the problem can be found, keeping its history, changing game state, and keeping the tools modular. GDC Vault shows the session summary.
