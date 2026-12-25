# Mod support

Also called: mod support, modding, Steam Workshop, user generated content, Lua sandbox, script sandbox, load order, mod compatibility, level editor, custom content.

Let strangers change your game, safely. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/mod-support/

## Symptoms

- how do I let players mod my game
- a mod crashes the game
- an update broke all the mods
- save will not load after removing a mod
- players in multiplayer have different mods
- Steam Workshop support

## Use it when

Games that are replayed for years and built from repeatable content: sandboxes, strategy, simulation, level-based puzzles. Start with data and a level editor. Skip scripting when you cannot commit to keeping an interface stable, or when competitive integrity depends on every player running the same code.

## Not when

Do not promise mod support for a game whose content is still changing shape every week, or add a script layer only so that developers can tune numbers: data files do that.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What can be changed: data, assets, scripts or native code
- What the sandbox exposes and what budgets it enforces
- Stability promise for IDs and the script interface
- Distribution: folder, in-game browser or store workshop, and whether it auto-updates
- Review and takedown of published mods
- Terms on selling and ownership
- Documentation, examples and tools

## Targets and checks

Load a test mod that tries to read a file, launch a process, load bytecode, loop forever and allocate without limit: the first three fail and the last two are stopped. Remove a mod used by a save and load it: a clear message, no corruption. Rename nothing and add one base item, then confirm old mods still resolve their IDs. Join a server with different mods and check the mismatch is reported.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

First decide the tier and say which one you are building: data and assets only, sandboxed scripts, or native code (which runs with the player's full rights and must be presented that way). Give every piece of content a namespaced string ID, load the base game through the same loader as mods, and resolve order from declared dependencies and version ranges. Validate every file and report errors with the mod's name. For scripts, create a fresh environment per mod containing only allowed functions, reject precompiled bytecode, bound steps and memory, and give no file, network or process access. Do not load engine resource packs or assemblies from untrusted sources as data, since they can carry code. Record the active mods and versions in saves and multiplayer handshakes. Offer a safe start with mods off.

- **Unity:** Ship content as data or asset bundles built by a mod tool; a loaded managed assembly is native-level code with full access, so do not treat it as sandboxed. Embed a script interpreter for untrusted logic.
- **Unreal:** Package content as plugins or paks mounted at run time. Blueprints and native modules from strangers are code: decide whether you accept that, and say so.
- **Godot:** ProjectSettings.load_resource_pack() loads PCK or ZIP mods, and the documentation calls this a security vulnerability for malicious mods because they can contain scripts. For untrusted logic, accept data or a sandboxed interpreter.

## Traps

Loading native code or engine resource packs from strangers as if they were harmless data. Blocking a list of bad functions instead of allowing a list of good ones. Identifying content by array index, so one new item corrupts every mod and save. An error that crashes the game without naming the mod. No way to start with mods disabled.

## In VR

A mod can add something that breaks comfort: a camera that moves by itself, a flashing effect or a heavy model. Keep the camera and frame pacing out of reach of scripts and let players disable a mod from inside the headset.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [GDC Plays Teardown with Dennis Gustafsson](https://www.youtube.com/watch?v=Z8QbY-xmbUQ) (Dennis Gustafsson (Tuxedo Labs), GDC, 2020, Lua and modding from minute 16). A shipped game’s split between C++ simulation and isolated Lua gameplay scripts, and what that left moddable.
- [Steam Workshop Implementation Guide](https://partner.steamgames.com/doc/features/workshop/implementation) (Valve). Creating, updating and subscribing to items from your own tools, and the legal agreement creators accept.
- [SandBoxes](http://lua-users.org/wiki/SandBoxes) (lua-users wiki). Allow lists, the functions that break out, bytecode, and the memory and CPU limits a basic sandbox does not give.
- [Exporting packs, patches, and mods](https://docs.godotengine.org/en/stable/tutorials/export/exporting_pcks.html) (Godot Engine). Loading mods as resource packs, and the plain warning about what that lets in.
- [Friday Facts #248](https://www.factorio.com/blog/post/fff-248) (Wube Software (Factorio)). A studio treating the mod interface as part of each major version, with server mod sync and several installed versions.
- [Steam game disables mods after facing its second Workshop malware outbreak this year](https://www.pcgamer.com/games/sim/steam-game-disables-mods-after-facing-its-second-workshop-malware-outbreak-this-year/) (PC Gamer, 2026). People Playground’s self-replicating mods, and a developer saying its sandbox could not be made safe.
- [Project Zomboid identifies and bans over a dozen Steam Workshop mods containing 'heavily obfuscated code' that was 'creating malicious files'](https://www.pcgamer.com/games/survival-crafting/project-zomboid-identifies-and-bans-over-a-dozen-steam-workshop-mods-containing-heavily-obfuscated-code-that-was-creating-malicious-files) (PC Gamer). What a studio told players after malicious mods, including that uninstalling was not enough.
- [Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines) (Mojang). An example of telling creators what they may sell and what stays the company’s.
