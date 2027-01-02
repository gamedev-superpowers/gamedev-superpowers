# Texture streaming

Also called: mip streaming, residency budget, texture pool, texture pop-in.

Get the sharp copy to the camera before the player notices. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/texture-streaming/

## Symptoms

- blurry textures for a moment after a camera cut or teleport
- textures stay blurry and never sharpen
- high resolution mips repeatedly evicted
- texture streaming pool over budget

## Use it when

When the textures of a level do not fit in the graphics card's memory at full size, which is common in large 3D worlds. Load ahead in the direction the player moves, and set the budget to what the smallest supported card has free. A small game whose textures all fit does better without it, because every texture is then sharp from the first frame.

## Not when

Keep critical UI resident and avoid streaming tiny assets whose metadata costs dominate.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Pool size: too small and visible textures never sharpen.
- Request time: late requests show blur even with free memory.
- Upload limit: smooth frames against a quick arrival.
- Texture size and format: smaller textures need no streaming at all.
- UV scale and bounds: a wrong texel density or bounding box asks for the wrong level.
- Level of detail bias and quality settings: can cap the resolution below what streaming delivers.
- Disk and decompression: the real limit on slow drives.

## Shipping bar

What a shipped version does that a first working version leaves out: Small mips stay resident, larger ones are added and dropped one at a time and ranked by how many screen pixels each would actually cover, not just by visibility, using coverage precomputed offline for static geometry, with a memory budget, a cap on uploads per frame and debug views that show wanted against loaded mips.

Signs of the first-try version, to look for in a render or a run:
- A surface behind a doorway loads sharp while the wall around it stays blurry
- Textures pop or stay soft after a fast turn or spawn
- Memory keeps growing with content
- No view shows which mip is missing

Measured cost: Titanfall 2: under a millisecond of CPU time in a typical busy scene, about half of it gathering coverage.

From [Efficient Texture Streaming in Titanfall 2](https://www.youtube.com/watch?v=4BuvKotqpWo).

## Targets and checks

Replay a camera cut cold and warm. Record frames to sharpness, peak bytes and repeated uploads. Runnable recipes: [visual](../../game-verify/visual.md).

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use the engine's streamer before writing one. Set a memory budget from the target device, keep the smallest levels of every texture resident, and rank the rest by how many texels the view needs. Limit uploads per frame, cancel requests that are no longer visible and keep a level for a short time before evicting it. Request the textures of the next shot before a camera cut or teleport. Log the wanted level, the resident level and pool use.

- **Unity:** Quality settings: Mipmap Streaming and its Memory Budget, plus Generate Mip Maps and Stream Mipmap Levels on each texture. Compare requestedMipmapLevel with loadedMipmapLevel. Call StreamingController.SetPreloading before a camera cut.
- **Unreal:** `stat streaming` shows wanted and resident memory. r.Streaming.PoolSize sets the pool in MB. Before a cut, prestream the textures of the next shot, or force the levels of a few critical textures to stay resident.
- **Godot:** Recent versions have experimental mip streaming for 3D textures in Forward+ and Mobile: Rendering > Textures > Streaming > Enabled, textures imported as streamed, and an optional Memory Budget (512 MB by default). In older versions load a sharp copy with ResourceLoader.load_threaded_request and swap it in.

## Traps

Raising the memory pool when the real problem is that requests arrive late, or loading early when the pool is already full. To tell them apart, watch the pool. If the same mip is loaded and thrown out again and again, memory is short. If there is free room and a long queue, loading is slow. Work it out first: one 2048² BC1 top level needs 2 MiB, so two of them never fit in 3 MiB, however fast the disk is.

## In VR

Rank by the larger footprint across both eyes.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Texture Streaming Overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/texture-streaming-overview-for-unreal-engine) (Epic Games). Follow the update cycle from wanted resolution to scheduled transfers.
- [The Mipmap Streaming system](https://docs.unity3d.com/6000.0/Documentation/Manual/TextureStreaming.html) (Unity). Set priorities, a memory budget and cameras for preloading.
- [Streaming Virtual Texturing](https://dev.epicgames.com/documentation/en-us/unreal-engine/streaming-virtual-texturing-in-unreal-engine) (Epic Games). Inspect feedback latency, tile borders and the page table.
- [Texture streaming](https://docs.godotengine.org/en/stable/tutorials/rendering/texture_streaming.html) (Godot contributors). The settings, the memory budget and the limits of the engine's own streamer.
- [Efficient Texture Streaming in Titanfall 2](https://www.youtube.com/watch?v=4BuvKotqpWo) (Chad Barb (Respawn Entertainment), 2017, From 6:00 for the priority metric). Respawn precomputes how many screen pixels each material covers, then loads and drops mips by coverage per texel instead of by distance or visibility alone.

Shipped games:

- **Shadow of the Colossus (2018)**: Bluepoint kept the original gameplay code running and built its own engine under it for rendering, memory, files and audio, checking against the old game at every step. [Beyond the Remake of 'Shadow of the Colossus': A Technical Perspective](https://www.youtube.com/watch?v=fcBZEZWGYek)
- **Titanfall 2**: An offline tool renders what can be seen from each column of the map and counts screen pixels per texture level. At run time the game looks up the player's column and ranks what to load or drop. [Efficient Texture Streaming in Titanfall 2](https://www.youtube.com/watch?v=4BuvKotqpWo)
