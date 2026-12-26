# Data-driven design

Also called: ScriptableObject, ScriptableObjects, data assets, UPrimaryDataAsset, Data Tables, DataTable, custom Resources, config files, externalized data, designer-tunable values, JSON config, data-driven content.

Numbers and content live in data files, not in code. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/data-driven-design/

## Symptoms

- every balance change needs a programmer and a rebuild
- the same numbers appear as magic constants in many scripts
- a value tweaked in Play Mode is still changed after stopping (Unity)
- saves break when an item is renamed
- a broken data row is found only when a player reaches that content

## Use it when

Use for anything designers tune or add a lot of: weapons, enemies, items, abilities, loot tables, dialogue, levels, difficulty settings, economy numbers. Keep core rules and algorithms in code. Do not build a scripting language in data unless you truly need one.

## Not when

Don't move values into data files when there are only a few of them, no designer will edit them, and they are tied to code (three enemies, one weapon). A custom schema, importer or spreadsheet pipeline for a jam-sized game costs more than constants in code. Keep rules and algorithms in code; only values and content belong in data. Don't grow the format into a scripting language: if a row needs conditions and loops, write code and reference it by name.

## Targets and checks

Write a validator that loads every definition and fails with the asset name and field for a missing reference, duplicate ID or out-of-range value; run it in CI and prove it by feeding it a deliberately broken file. Hash all definitions before and after a 5-minute play session in the editor to catch runtime writes to shared data. Rename a definition's display name, load an old save and confirm it still resolves through the stable ID. Add a new item by editing data only, with no code change, as the acceptance test. Runnable recipes: [determinism](../../game-verify/determinism.md), [performance](../../game-verify/performance.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Define each content type with a schema (fields, types, ranges, references) as an engine data asset or a typed record imported from a spreadsheet/JSON. Code reads only from these definitions; no tuning numbers in code. Runtime instances hold a reference to their definition plus their own mutable state; never write to shared definitions at runtime. Validate all data on import and in CI (ranges, missing references, duplicate IDs) and fail with the asset name and field. Support hot reload in development. Give every definition a stable ID used by saves and networking.

- **Unity:** ScriptableObjects for definitions, Addressables for loading them; OnValidate and editor tests for validation. Treat ScriptableObjects as read-only at runtime; copy into instance state.
- **Unreal:** UPrimaryDataAsset for definitions (works with the Asset Manager for async loading), Data Tables and Curve Tables from CSV/JSON for tabular numbers; IsDataValid for validation.
- **Godot:** Custom Resource scripts with @export fields, saved as .tres; resource_local_to_scene or duplicate() when an instance must change its copy.

## Traps

Writing to a shared definition at runtime (in Unity, changing a ScriptableObject in Play Mode persists in the editor and leaks between instances). No validation, so a typo in a spreadsheet crashes a build days later. Referencing definitions by display name instead of stable ID, breaking saves when names change. Designing a data format so flexible it becomes an untested programming language. Loading every definition and everything it references at startup, hurting memory and load times.

## In VR

VR builds often need per-platform tuning: lower particle counts or draw distance on Quest/standalone than on PC VR or PSVR2, and comfort defaults (snap turn angles, vignette strength). Keep these in data per platform profile so the same gameplay code ships everywhere and testers can tune in-headset with hot reload instead of rebuilding.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Type Object](https://gameprogrammingpatterns.com/type-object.html) (Robert Nystrom, 2014). One class plus data records per breed; the core pattern behind data-driven content.
- [A Data-Driven Game Object System](https://www.gamedevs.org/uploads/data-driven-game-object-system.pdf) (Scott Bilas, 2002). Dungeon Siege's content defined in data templates, with lessons on tools and validation.
- [ScriptableObject](https://docs.unity3d.com/6000.1/Documentation/Manual/class-ScriptableObject.html) (Unity Technologies, 2025). Unity's data asset type and how changes persist in the editor versus at runtime.
- [Data Driven Gameplay Elements in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/data-driven-gameplay-elements-in-unreal-engine) (Epic Games, 2024). Data Tables and Curve Tables imported from CSV/JSON.
- [Resources](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html) (Godot Engine contributors, 2024). Custom Resource classes as typed, saveable data containers.
- [Unite Austin 2017 - Game Architecture with Scriptable Objects](https://www.youtube.com/watch?v=raQ3iHhE_Kk) (Ryan Hipple (Unity), 2017). Designer-editable variables and data assets in a shipped Unity project.

Shipped games:

- **Cassette Beasts**: Bytten tested editor plugins before choosing Godot. The team explains how custom tools helped two developers produce an open world and where threaded loading needed workarounds. [Godot Showcase — Cassette Beasts](https://godotengine.org/article/godot-showcase-cassette-beasts/)
- **Ultima Online**: Tag objects with resources and let creatures want them; but creature searches, pathfinding and every closed supply of resources have to survive real player counts and hoarding. [Classic Game Postmortem: Ultima Online](https://www.youtube.com/watch?v=lnnsDi7Sxq0)
