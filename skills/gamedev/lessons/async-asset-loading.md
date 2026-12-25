# Soft references and async loading

Also called: Addressables, soft references, TSoftObjectPtr, hard references, AssetReference, LoadAsync, FStreamableManager, load_threaded_request, background loading, asset manager, hard reference chain, loading screen.

Load it before you need it, off the main thread. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/async-asset-loading/

## Symptoms

- opening one menu or spawning one item freezes the game for a moment
- memory use is far higher than what is on screen
- the load screen gets longer every time content is added
- an asset pops in late or appears untextured after being requested
- deleting an unused asset breaks references in unrelated levels

## Use it when

Any game larger than a prototype: open worlds, level transitions, character customisation, ability VFX and anything spawned on demand. Small games that fit in memory can load everything up front.

## Not when

Do not turn a small game into soft references and handle management if everything fits in memory and the load screen is under a few seconds: load it all up front. Keep hard references for what is always resident (player, core UI). Check that the freeze really is loading before building this: it stalls on first use only, and the capture shows Resources.Load, LoadObject, a synchronous scene or texture load or a texture upload on the main thread. If the stall comes back on every use it is garbage collection or instantiation, and if the assets are already loaded but the first draw of a new material still stalls it is shader compilation. Neither is fixed by async loading.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- What is referenced: one hard reference can pull in a whole chain of assets.
- When the request starts: a trigger, a menu hover or a camera cut that is known in advance.
- Order: what the camera sees first, then what it may see next.
- What shows until it arrives: a small version kept in memory is better than a gap.
- Work on the main thread after the read: creating objects can hitch even when the file was read in the background.
- Size and compression on disk: less to read shortens every load.
- Memory budget: what is thrown away, and whether it is needed again a moment later.
- Shader and pipeline compilation: looks like a loading hitch and needs its own warm-up.

## Shipping bar

What a shipped version does that a first working version leaves out: Ghost of Tsushima always keeps the smallest versions of its textures, so everything can be drawn blurry at once and sharpen as data arrives. Camera cuts and characters about to appear are requested in advance, because a face that sharpens on screen is the kind of pop the team could not accept. Textures have a budget of about 1 GB. When requests go over it, quality drops everywhere a little more each frame until they fit. Reloads after a death became so short that the loading tips are held for a minimum time so that people can read them.

Signs of the first-try version, to look for in a render or a run:
- An object is missing until its full version arrives
- A character's face sharpens after the camera cuts to it
- The file is read in the background but creating the object still hitches
- Going over the memory budget crashes the game or drops random assets

Measured cost: In a development test that jumps about 200 m, the important content near the camera arrived in about 3 seconds. A cold start took about 44 seconds. Both are figures from the PS4 game's team, the first on development hardware.

From [Zen of Streaming: Building and Loading 'Ghost of Tsushima'](https://gdcvault.com/play/1027205/Zen-of-Streaming-Building-and).

## Targets and checks

Log elapsed time from cold launch to the first controllable frame. Compare medians over five runs at the same spawn before and after, then double the distant content and check startup stays within 10%. Log the time of the load call and the frame times around it: with async loading no frame during the load should be above 2x the median, and the log should show request time, ready time and the frame it was used. Log resident memory before and after entering and leaving an area; it should return to within about 5% of the baseline, which proves handles are released. In Unreal, check the Size Map of the player class stays under your memory budget. Test with the slowest storage you ship on (or throttle the disk) and confirm the placeholder or delay still covers the wait. Runnable recipes: [performance](../../game-verify/performance.md), [determinism](../../game-verify/determinism.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Reference big or optional assets (meshes, textures, sounds, ability VFX, other levels) with soft references or addressable keys, never hard ones from always-loaded objects. Request them asynchronously ahead of need (on entering a trigger, on menu hover, when an enemy type is about to spawn), show a placeholder or delay the feature until the handle completes, and release handles when done. Audit the dependency chain of your core classes with the engine's size map or reference viewer.

- **Unity:** Addressables (LoadAssetAsync / Release, reference-counted) or AssetReference fields; Resources.LoadAsync for small projects; SceneManager.LoadSceneAsync for scenes.
- **Unreal:** TSoftObjectPtr / TSoftClassPtr plus UAssetManager::LoadPrimaryAsset or FStreamableManager::RequestAsyncLoad; keep the returned FStreamableHandle alive while in use; Asset Bundles, and the Size Map / Reference Viewer to audit hard references.
- **Godot:** ResourceLoader.load_threaded_request() then load_threaded_get_status() / load_threaded_get(); export a path string instead of a preload() when the resource is optional.

## Traps

Hard references from the player or game mode that pull most of the game into memory. Loading synchronously on demand (LoadObject / Resources.Load) in gameplay, which hitches. Requesting the asset at the moment it is needed instead of ahead. Never releasing handles, so memory only grows. Not testing on the slowest storage you ship on.

## When the whole map loads at startup

Use chunk streaming if the load grows with the world. Resolve the spawn first, load its neighbors before enabling movement, then request nearby cells asynchronously and release cells beyond a wider radius. Drain both creation and destruction queues under a frame budget. Keep changes outside the instances by cell and stable object ID and restore them on return. Disabling every visited cell grows memory without bound.

## In VR

Never load synchronously during gameplay in VR: the freeze becomes a frozen or reprojected view. Preload during fades or loading screens and keep a head-locked loading indicator responsive while background loads run.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Asset Manager for Data Assets & Async Loading](https://tomlooman.com/unreal-engine-asset-manager-async-loading/) (Tom Looman, 2020). Practical guide to Primary Data Assets, soft references, async loading in C++ and Blueprint, Asset Bundles (load only the UI part of an item) and preloading. Updated 2026.
- [Resources.LoadAsync](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Resources.LoadAsync.html) (Unity). Request a Resources asset asynchronously and retrieve it from the completed ResourceRequest.
- [Asynchronous Asset Loading in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/asynchronous-asset-loading-in-unreal-engine) (Epic Games, 2026). Soft object pointers, FStreamableManager and the async load API.
- [Addressables package](https://docs.unity3d.com/Packages/com.unity.addressables@2.3/manual/index.html) (Unity, 2026). Unity's address-based async loading with reference counting and remote content.
- [Background loading](https://docs.godotengine.org/en/stable/tutorials/io/background_loading.html) (Godot Engine, 2026). ResourceLoader.load_threaded_request and polling for completion.
- [Asset Dependency Chains: The Hidden Danger](https://www.youtube.com/watch?v=4-oRyDLfo7M) (Mark Craig, 2022). How hard references chain together until loading one asset loads half the game, and how to find and break those chains.
- [Zen of Streaming: Building and Loading 'Ghost of Tsushima'](https://gdcvault.com/play/1027205/Zen-of-Streaming-Building-and) (Adrian Bentley (Sucker Punch Productions), 2021, Minutes 37 to 51 of the recording). How a shipped open world draws something at once, asks early for what a cut will show and stays inside a memory budget.

Shipped games:

- **Cassette Beasts**: Bytten tested editor plugins before choosing Godot. The team explains how custom tools helped two developers produce an open world and where threaded loading needed workarounds. [Godot Showcase — Cassette Beasts](https://godotengine.org/article/godot-showcase-cassette-beasts/)
- **Subnautica**: Unknown Worlds used Addressables to reorganize memory management across two games. Consider which assets a player needs immediately and which can be loaded as they approach a new region. [Five platforms, 6M+ copies: Creating the undersea world of Subnautica](https://create.unity.com/subnautica-case-study)
