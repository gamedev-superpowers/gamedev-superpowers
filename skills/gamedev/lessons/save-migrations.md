# Save formats and migrations

Also called: schema evolution, serialization, save version.

Carry a player’s inventory across a patch. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/save-migrations/

## Symptoms

- after the update items in the inventory turned into other items
- old saves load but some values are zero or missing
- renaming a field wiped it from existing saves
- players lost progress after a patch
- an older build overwrote a save from a newer one

## Use it when

From the first public build, demo and early access included, because that is when saves you cannot recall start to exist. Write a migration whenever the meaning of stored data changes: a renamed field, a new unit, another kind of ID, a split or merged value. A change that only affects how things look needs none. If a save holds a handful of settings, a missing value with a sensible default is enough.

## Not when

Avoid a migration for a purely visual change with identical stored meaning.

## Targets and checks

Keep one real save per released version in the repository and load each one in an automated test, comparing the result with a stored expected copy. Run the loader on its own output and assert nothing changes. Reorder today's catalog and assert the old fixtures still give the same items. Remove a field from a fixture and assert the default is used and reported. Load a save with version = current + 1 and assert an error and an unchanged file. Kill the game during the first save after a migration and assert the backup still loads. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Give every save an integer version from the first public build. Parse into plain data, never into live objects. Keep one small pure function per step (1 to 2, 2 to 3) and run them in order until the data is current; never edit a step that has shipped. When a step has to translate old numeric IDs, use a frozen copy of the catalog of that version, not today's. A missing value is not the same as zero: set the default in the step that adds the field. Validate the finished result (known IDs, counts in range, references that exist) before gameplay sees it, and write the new version only at the next normal save, after copying the original file to a backup. Refuse a save from a newer version with a clear message and leave its bytes alone. Give items, quests and enemies text keys from now on, so that later catalogs can be reordered.

- **Unity:** Keep save classes apart from MonoBehaviours and ScriptableObjects. JsonUtility gives a missing field its C# initializer value and cannot tell you it was missing, so read the version first with a class that holds only that field, then pick the matching class. A JSON library with a document model makes steps easier to write.
- **Unreal:** Store your own int32 version in the USaveGame subclass and migrate right after LoadGameFromSlot, before actors read it. Unreal skips properties it no longer knows without an error, so keep the old property, marked deprecated, until its step has copied it. For custom binary data use FArchive::UsingCustomVersion.
- **Godot:** Work on the Dictionary that JSON.parse_string returns, before building nodes. JSON turns every number into a float, so convert IDs and counts back to int. Use has() to tell a missing key from a zero.

## Traps

Treating a missing value and a saved zero as the same thing. Overwriting a save that comes from a newer version or fails a check: keep its original bytes.

## In VR

Migrate gameplay preferences separately from device calibration.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Evolution](https://flatbuffers.dev/evolution/) (FlatBuffers). Compare appending, deprecating and assigning stable field IDs.
- [Language Guide (proto 3)](https://protobuf.dev/programming-guides/proto3/) (Protocol Buffers). Review field number reuse and wire-compatible schema changes.
- [Saving games](https://docs.godotengine.org/en/stable/tutorials/io/saving_games.html) (Godot Engine, 2026). Engine-neutral walk-through: a 'persist' group, each node serializes itself to a dictionary, JSON versus binary.
- [Cambria: Schema Evolution in Distributed Systems with Edit Lenses](https://dspace.mit.edu/handle/1721.1/145983) (Geoffrey Litt, Peter van Hardenberg, Orion Henry, 2021). Small two-way translation rules in a layer of their own, in place of compatibility code spread through the program, so that old and new versions can share data. It is also frank that some changes lose information.
