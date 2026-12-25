# A smaller download

Also called: build size, download size, install size, APK too big, patch size, asset packs, on-demand download, code stripping, size report, Play Asset Delivery, game is too large, reduce file size.

Measure what fills the build, then strip it, pack it or send it later. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/smaller-downloads/

## Symptoms

- the download or install size is much bigger than expected
- a store rejects the build or warns that it is too large
- a small patch makes players download gigabytes
- mobile or web players leave before the download finishes
- nobody knows what takes up the space in the build

## Use it when

Before a store has a limit you are close to, before a mobile or web release, and whenever a patch is far bigger than the change in it. Leave it alone if the build is already small for its platform and nobody waits for it: an afternoon spent saving 20 MB of a PC game is better spent elsewhere.

## Not when

Do not compress what is already compressed, such as video or encoded audio, and expect a saving. Do not compress across asset boundaries in an archive that players patch, because one change then alters much of the file. Do not trade load time or a smooth frame for a few percent: decompression costs CPU on the slowest target. Do not remove engine modules on a guess, since features loaded by name or from scripts can be missed by static detection and fail only in the release build.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- texture resolution: the largest share in most builds, and visible on big screens first
- texture format per platform: size on disk and in memory, at some quality
- audio codec, sample rate and mono: size against audible loss and decode cost
- duplicated assets: content stored once per level or pack
- stripped code and engine modules: binary size, with a risk of removing something used
- archive compression: download and install size against CPU time while loading
- asset order and grouping in archives: how much a patch downloads
- on-demand or later delivery: the first download only, not the installed total
- video files: often a few very large items, re-encode or render in engine

## Shipping bar

What a shipped version does that a first working version leaves out: Almost all game data goes through a lossless compressor that unpacks fast enough for the slowest target, and resources shared between levels or titles are stored once instead of once per package.

Signs of the first-try version, to look for in a render or a run:
- The same texture or sound appears in several packs
- Large files in the report are stored uncompressed
- No size report is kept from one release to the next

Measured cost: IO Interactive expected the Hitman trilogy at about 60 to 70 GB with these measures, against 149 GB for Hitman 2 with the first game's levels, at the price of more CPU time spent decompressing.

From [How Hitman 3's devs shrank the entire trilogy install size by over 80GB](https://pcgamer.com/how-hitman-3s-devs-shrank-the-entire-trilogys-install-size-by-over-80gb).

## Targets and checks

Compare the size report before and after for the same commit plus your change, giving compressed, installed and update sizes. Install the release build on a clean device and play through every place that loads deferred or stripped content, with the network off and then slow. Screenshot the same views before and after texture changes at the largest target resolution, and listen to changed audio on headphones. For patches, upload or diff two builds that differ by one asset and read how much is new.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Do not delete or recompress anything before you have a size report from a release build. Get it from the engine (Unity Editor log after a build, Unreal size map or the staged build folder, Godot the exported .pck contents) or by listing the packaged files by size. Record the baseline as compressed download size, installed size and, if the game has shipped, the size of a typical update, because the three move separately. Then work down the largest items: remove what nothing references and find why it was included; lower texture resolution to what the largest target screen can show; set a GPU block format per platform; encode music and speech lossy and check by ear on headphones; keep one copy of shared assets; strip unused engine modules; split content the first session does not need into on-demand packs, only where the platform offers delivery for them and the game can show progress and recover from a failed download. Change one category at a time and rebuild, so each saving has a number.

- **Unity:** Editor log after a build lists assets by size. Texture and Audio Clip import overrides per platform; Managed Stripping Level; disable unused built-in packages; keep Resources small; Addressables for content fetched later; on Android, Split APKs by target architecture and Split Application Binary (asset packs).
- **Unreal:** Size Map on an asset or folder shows what it drags in through references. Cook only the maps you ship, split content into chunks with Primary Asset rules, and check compression settings on the pak or IoStore containers. Disable unused plugins.
- **Godot:** Export presets choose which resources ship; export packs separately with --export-pack for later download. For the engine binary, build custom export templates with strip, lto=full, optimize=size and a build profile that drops unused modules.

## Traps

Optimizing the source folder, when the engine converts every asset on import and a smaller PSD changes nothing. Leaving test content in a folder the engine always ships, such as Unity's Resources. Shipping every language, every texture format and every processor build to every device. Compressing until you can hear or see it, and checking only on a big monitor or laptop speakers. Judging a patch by the size of the change instead of by what the store makes players download.

## In VR

Standalone headsets are phones: apply the mobile store's size limits and on-demand delivery rules, and judge texture downscaling inside the headset, where near surfaces fill much of the view.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Reducing the file size of a build](https://docs.unity3d.com/Manual/ReducingFilesize.html) (Unity Manual). Where to read what is in a build, which kinds of asset are usually largest, and why the source file format does not matter.
- [Optimizing controls, memory, and build size for Greak: Memories of Azur’s Android port](https://unity.com/blog/optimizing-controls-memory-and-build-size-for-greak-memories-of-azur-android-port) (Adam Axler, with the Navegante team). A shipped port whose build shrank by almost half from texture resolution and format choices.
- [How Hitman 3's devs shrank the entire trilogy install size by over 80GB](https://pcgamer.com/how-hitman-3s-devs-shrank-the-entire-trilogys-install-size-by-over-80gb) (Wes Fenlon, interviewing IO Interactive). IO's technology chief on compression, shared content, and why duplicated data was once worth keeping.
- [CD Projekt RED reduces update size by 90% and increases update rates by 10% with Play Asset Delivery](https://developer.android.com/stories/games/cdpr) (Android Developers, with CD Projekt RED). Gwent on Android: splitting content into packs took updates from over 2 GB to a couple hundred MB.
- [Uploading to Steam](https://partner.steamgames.com/doc/sdk/uploading) (Valve, Game Content Structure). How Steam patches in chunks of about 1 MB, and the packing habits that make updates huge.
- [Play Asset Delivery](https://developer.android.com/guide/playcore/asset-delivery) (Android Developers). The three delivery modes: with the install, right after it, or when the game asks.
- [Optimizing a build for size](https://docs.godotengine.org/en/stable/engine_details/development/compiling/optimizing_for_size.html) (Godot Engine documentation). Stripping the engine itself, listed from the largest saving to the smallest, with the risks.
- [Audio Clip Import Settings reference](https://docs.unity3d.com/Manual/class-AudioClip.html) (Unity Manual). What each audio format and load type costs in size, memory and CPU.
- [Optimize your app’s size and stay within Google Play app size limits](https://support.google.com/googleplay/android-developer/answer/9859372) (Google, Play Console Help). The current limits, which are measured on the compressed download.
