# Save games

Also called: save system, save and load, serialization, savegame, PlayerPrefs, persistence, atomic save, save file corruption, save versioning, USaveGame, persistentDataPath, autosave.

What to store, and how to survive a power cut in the middle. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/save-games/

## Symptoms

- opened chests or killed bosses reset after loading
- a patch breaks existing saves
- loading a save shows the default state for a frame before the saved state pops in
- saving causes a visible hitch
- a crash or power loss during save corrupts the file

## Use it when

Any game with progress. Console certification requires handling failed and interrupted saves, and live games that patch need version migration from day one.

## Not when

Do not build versioned migrations, slots, checksums and stable-ID registries for a game with no lasting progress (arcade, single session, jam game): a high score and settings go in PlayerPrefs, ConfigFile or one small JSON file. Do not serialize the live scene or engine objects to avoid writing a data structure; any code change breaks old saves. Add each extra only when the game needs it: a version number from day one, atomic write (temp file then rename) once the save holds more than a few values, stable IDs once the world has objects that change.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What is saved: only the state that cannot be worked out again.
- When it is saved: checkpoints, leaving, suspending and before a risky moment.
- How it is written: temporary file and rename, or two slots, decide whether a crash loses progress.
- Version and migrations: whether an old save opens after an update.
- Identifiers: stable names for items and world objects survive a reordered list.
- Cost of a save: gathering the state on the main thread hitches, and the write can run in the background.
- Storage: free space, cloud conflicts and which user is signed in.
- What the player sees: when it last saved, and what happens if a file cannot be read.

## Shipping bar

What a shipped version does that a first working version leaves out: Xbox certification installs an update over an existing save and requires the updated game to load it. In the other direction, the original version either loads a save made by the updated game, hides it, or explains why it cannot open it. Settings survive closing and restarting the game, and saves move between the consoles of one generation.

Signs of the first-try version, to look for in a render or a run:
- A save from the previous build fails to load or loads with missing items
- A newer save crashes an older build
- Settings reset when the game restarts
- A damaged file starts a new game with no message

From [Certification tested Xbox requirements for Xbox games](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/certification-requirements).

## Targets and checks

Round trip test: save, load, save again and assert both files are byte-identical (or the same hash). Keep a fixture save file from each shipped version in the repo and assert the current build loads and migrates every one. Simulate a crash by truncating the temp file mid-write and assert the previous save still loads, and corrupt one byte and assert the checksum rejects it. Time the save on the main thread: it should stay below one frame (16 ms) or run async with no frame above 2x the median. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Save an explicit, versioned data structure (not a dump of live objects): a version number, then only the state that matters, with stable IDs for world objects. Write to a temporary file and rename it over the old one (or keep two slots) so a crash or power loss mid-write never destroys the last good save; add a checksum. On load, migrate old versions step by step. Save asynchronously, and use the platform's save API on consoles.

- **Unity:** Plain C# save-data classes serialized with JsonUtility (or a JSON library) to Application.persistentDataPath; PlayerPrefs only for small settings. Write slot.tmp, call Flush(true) on the FileStream, then File.Replace(tmp, sav, bak), which swaps the file and keeps the old one as a backup (File.Move for the very first save). On consoles use the platform save-data API.
- **Unreal:** USaveGame subclass with UGameplayStatics::AsyncSaveGameToSlot / AsyncLoadGameFromSlot; on desktop this writes straight over the slot's file, so alternate between two slot names and load the newest one that is valid; mark actor properties with the SaveGame specifier and serialize them with FMemoryWriter plus FObjectAndNameAsStringProxyArchive (ArIsSaveGame = true).
- **Godot:** Group persistent nodes, have each return a Dictionary, write with FileAccess as JSON or with store_var for binary; ResourceSaver for Resource-based saves, but never load a Resource from an untrusted place, because it can carry scripts. Write user://slot.tmp, close it, then DirAccess.rename over the old file.
- **Web:** localStorage holds 5 MiB for each site and throws QuotaExceededError when it is full, so catch that and keep it for settings. Put saves in IndexedDB. Browsers may delete stored data when space runs out, and Safari also does it for sites that are not used regularly: ask for navigator.storage.persist() and offer an export to a file. Private windows usually lose the save when they close. Docs: [Storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

## Traps

Serializing engine objects directly, so any code change breaks old saves. No version number, so migration is impossible. Overwriting the only save in place. Saving on the main thread, which hitches. Saving object pointers or spawn indices instead of stable IDs. Never testing loading a save from an old build.

## In VR

Autosave at natural pauses rather than during action, and use async writes to avoid save hitches. Save the player's position and facing so loading does not drop them inside geometry or facing a wall. Each store has its own save service and rules (Steam Cloud on PC, Meta's cloud backup on Quest, the save-data library on PS5); test restoring a save on a second device.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Unreal Engine C++ Save System](https://tomlooman.com/unreal-engine-cpp-save-system/) (Tom Looman, 2021). Full design and code for saving world and player state in Unreal: SaveGame-marked properties serialized to a byte array per actor, identifying actors by name, and loading before BeginPlay. Updated 2026.
- [Saving and Loading Your Game in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/saving-and-loading-your-game-in-unreal-engine) (Epic Games, 2026). The USaveGame object and the sync and async save/load functions.
- [Saving games](https://docs.godotengine.org/en/stable/tutorials/io/saving_games.html) (Godot Engine, 2026). Engine-neutral walk-through: a 'persist' group, each node serializes itself to a dictionary, JSON versus binary.
- [JSON serialization](https://docs.unity3d.com/Manual/JSONSerialization.html) (Unity, 2026). JsonUtility for turning save-data classes into JSON and back, with its limits.
- [Evolution](https://flatbuffers.dev/evolution/) (FlatBuffers). Compare appending, deprecating and assigning stable field IDs.
- [All File Systems Are Not Created Equal: On the Complexity of Crafting Crash-Consistent Applications](https://www.usenix.org/system/files/conference/osdi14/osdi14-paper-pillai.pdf) (Thanumalayan Sankaranarayana Pillai, Vijay Chidambaram, Ramnatthan Alagappan, Samer Al-Kiswany, Andrea C. Arpaci-Dusseau, Remzi H. Arpaci-Dusseau, 2014). Why a write that looks safe can lose data in a crash: the authors found 60 vulnerabilities in the update steps of 11 widely used programs, and the steps that are safe depend on the file system.
- [Certification tested Xbox requirements for Xbox games](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/certification-requirements) (Microsoft, 2026, Title stability, content updates and save game roaming). Test steps for old saves in new versions, and new saves in old ones, that a console game must pass.
