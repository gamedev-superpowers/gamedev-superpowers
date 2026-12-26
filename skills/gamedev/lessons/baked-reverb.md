# Room acoustics and baked reverb

Also called: room acoustics, reverb, impulse response, convolution reverb, baked reverb, acoustic probes, decay time, RT60, wet dry, Steam Audio, reverb zone.

Let the geometry say how a room sounds, and do the hard work before the game runs. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/baked-reverb/

## Symptoms

- every room sounds the same
- a huge hall sounds dry
- reverb jumps when crossing a doorway
- a sound from another room has the listener's room on it
- designers cannot keep up with drawing reverb zones
- a wall blown open still sounds closed
- convolution reverb makes the audio thread crackle

## Use it when

Use baking when levels are large or many, mostly static, and the difference between spaces matters to play or mood. A dozen hand-placed zones are cheaper for a small game, and a stylized game may want presets that ignore geometry. Destructible or player-built spaces need a run-time estimate, such as a few rays that measure the space around the listener, or baked variants that swap.

## Not when

Do not simulate rays every frame when the level does not move. Do not add reverb to interface sounds, and do not let it cover a cue the player needs, such as footsteps or speech.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Decay time: how large and hard the space feels
- Wet to dry ratio: how far away the source seems
- Probe spacing: memory and bake time against detail
- Acoustic materials: often a bigger change than the ray count
- Number of reverb buses: cost against how many spaces can coexist
- Pre-delay and early reflections: the size of the room before the tail
- Mix priority: speech and cues against realism
- Occlusion: whether the direct sound gets through at all

## Shipping bar

What a shipped version does that a first working version leaves out: Reverb follows both the source and the listener, comes from the level's geometry and materials, moves smoothly through doorways and between indoors and outdoors, and designers can override any space that needs to feel different.

Signs of the first-try version, to look for in a render or a run:
- One preset per box with audible switching at the edge
- The listener's room applied to distant sounds
- A physically correct tail that buries dialog
- No override for the space that sounds wrong

Measured cost: Gears of War 4 shipped Triton with most maps at 100 to 110 MB of acoustic data, baked in about four hours on 100 machines.

From [Gears of War 4, Project Triton: Pre-Computed Environmental Wave Acoustics](https://www.youtube.com/watch?v=qCUEGvIgco8).

## Targets and checks

Walk a fixed route from a small room through a doorway to a large hall with a repeating click and record the output: the decay time must change smoothly and no step may exceed what you can hear as a jump. Put a source in the hall and the listener outside: the tail must still be long. Compare baked decay times with the room sizes and materials. Check the audio thread has no dropouts with every bus active.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Decide first what must change with the space: decay time, wet level, both at the source and the listener. For a small static game, place reverb volumes with presets and blend them. Otherwise bake: tag only geometry that shapes the sound, give it acoustic materials, place probes where the listener can stand (for example from the navmesh), simulate offline and store either impulse responses per room or a few parameters per probe. At run time look up and blend probes, never across walls, and drive a small fixed set of shared reverb buses by send levels in place of one reverb per source. Give designers per-space overrides. Put the bake in the build and fail or warn when geometry changed after it. Log the memory of the acoustic data and the audio thread time.

- **Unity:** AudioReverbZone blends a preset between a min and max distance. Steam Audio adds geometry and material tagging, probe batches and baked reverb, with a mixer effect named Steam Audio Reverb.
- **Unreal:** Convolution reverb is a submix effect fed by an impulse response asset (SubmixEffectConvolutionReverbPreset); route sends to a reverb submix. Long responses cost more, so share a few submixes.
- **Godot:** Area3D has reverb_bus_enabled, reverb_bus_name, reverb_bus_amount and reverb_bus_uniformity, sending audio in the area to a bus with AudioEffectReverb (room_size, damping, wet, dry). There is no built-in acoustic baking.

## Traps

One reverb chosen from the listener's room, so a gunshot inside a church sounds dry to someone standing outside its door. Blending probes through a wall. Snapping between presets at a threshold. Baking with materials left at their defaults, or with every small prop as geometry. Using real decay times and loudness ranges in a mix that has to keep speech clear. Saving a full impulse response per probe without first working out the memory.

## In VR

Headphones expose a wrong room quickly. Reverb that arrives from a direction and stays put while the head turns matters more than a longer tail, so test with head movement and budget the audio thread for it.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Gears of War 4, Project Triton: Pre-Computed Environmental Wave Acoustics](https://www.youtube.com/watch?v=qCUEGvIgco8) (Nikunj Raghuvanshi and John Tennant, 2017). Baking to perceptual numbers, the bake and memory cost, and from minute 23 how a sound designer turned them into a mix.
- [Finding Space For Sound: Environmental Acoustics in Tom Clancy's The Division 2](https://www.youtube.com/watch?v=mN56EauPhPQ) (Robert Bantin, 2020). Measuring the space with rays at run time, and from minute 26 a generated impulse response for each of thousands of rooms.
- [Steam Audio C API: Programmer's Guide](https://valvesoftware.github.io/steam-audio/doc/capi/guide.html) (Valve, 2025). Probes, the reflection bake with its ray and bounce counts, convolution effects and pathing, in code.
- [Steam Audio Unity Integration: User's Guide](https://valvesoftware.github.io/steam-audio/doc/unity/guide.html) (Valve, 2025). The same pipeline in an editor: geometry, materials, probe batches, baked reverb and what stays dynamic.
- [Convolution Reverb in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/convolution-reverb-in-unreal-engine) (Epic Games, UE 5). What convolution is, why it is costly, and how to run an impulse response on a submix.
- [Reverb Zones](https://docs.unity3d.com/Manual/class-AudioReverbZone.html) (Unity Technologies, 2025). The hand-placed baseline to compare against.
- [Area3D](https://docs.godotengine.org/en/stable/classes/class_area3d.html) (Godot Engine contributors, Godot 4). Godot's per-area reverb send.

Shipped games:

- **Gears of War 4**: Triton simulates waves offline from probes on the navigation mesh and stores four numbers per source and listener pair, two loudnesses and two decay times, which drive a small set of ordinary reverbs. Sound designers can then reshape those numbers. [Gears of War 4, Project Triton: Pre-Computed Environmental Wave Acoustics](https://www.youtube.com/watch?v=qCUEGvIgco8)
