# State is lost, duplicated or stale

Open this page when the symptom could come from several areas and the checks in translator.md did not settle it.

**Check first:** Find who owns the value. Then check what happens to it when an object is destroyed, a scene loads, a save is read or a player reconnects.

Then match what the user sees to the lines below. More than one can apply. Skip areas the project does not have (no network code, no VR, no physics engine).

## Progression and balance

- removing an item leaves part of its bonus behind: [Stat systems and modifiers](../lessons/stat-modifiers.md)

## Genres

- items are being duplicated: [Extraction loops](../lessons/extraction-loops.md)

## Sprites and pixel art

- recoloring sprites duplicates the whole sprite sheet: [Indexed color and palette tricks](../lessons/palette-tricks.md)

## Sound and music

- looping sounds restart from the beginning when you return to them: [Voice limiting and priority](../lessons/voice-limiting.md)

## Gameplay systems

- jump fires twice when two bound buttons overlap: [Input actions and bindings](../lessons/input-actions.md)
- items duplicate or vanish when dragging and dropping: [Inventories](../lessons/inventories.md)
- patch broke quests in existing saves: [Quests and objectives](../lessons/quests-and-objectives.md)
- opened chests or killed bosses reset after loading; a patch breaks existing saves; loading a save shows the default state for a frame before the saved state pops in; a crash or power loss during save corrupts the file: [Save games](../lessons/save-games.md)
- renaming a field wiped it from existing saves: [Save formats and migrations](../lessons/save-migrations.md)

## Architecture

- a value tweaked in Play Mode is still changed after stopping (Unity); saves break when an item is renamed: [Data-driven design](../lessons/data-driven-design.md)
- null reference errors from callbacks on objects that were already destroyed; a sound or achievement fires twice, or not at all, depending on load order: [Event bus and observer](../lessons/event-bus.md)
- undo leaves objects slightly off from where they started: [Command pattern](../lessons/command-pattern.md)
- NullReferenceException on Instance because a scene loaded in a different order; state from the previous level leaks through a static manager: [Service locator and dependency injection](../lessons/service-locator-and-dependency-injection.md)
- null reference after the target dies: [Stable handles](../lessons/stable-handles.md)
- stale handle bugs: a dead enemy's ID now controls a newly spawned one: [Entity Component System (ECS)](../lessons/entity-component-system.md)

## Tools and pipeline

- a value changed in play mode is still changed (or lost) after stopping: [Hot reload and live tuning](../lessons/hot-reload.md)

## Physics

- the multithreaded version duplicates or loses pixels: [Falling sand](../lessons/falling-sand.md)

## GPU programming

- compute queue work flickers or corrupts on one vendor: [Async compute](../lessons/async-compute.md)

## Multiplayer

- items duplicated between players: [Authority models](../lessons/authority-models.md)
- gate stays closed for late joiners; RPC arrived before the state; reconnecting loses a switch: [RPCs & replicated state](../lessons/rpc-replication.md)
- link is saturated but half the objects are stale: [State sync with a priority accumulator](../lessons/state-sync-priority.md)
- server handoff duplicates inventory: [Server transfer](../lessons/server-transfer.md)
- progress rolls back after disconnect; two hosts after reconnect: [Host migration](../lessons/host-migration.md)
- duplicated items: [Anti-cheat](../lessons/anti-cheat.md)

## VR

- stale or reprojected frames: [VR frame budgets](../lessons/vr-frame-budget.md)
