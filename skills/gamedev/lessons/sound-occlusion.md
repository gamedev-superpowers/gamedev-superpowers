# Sound occlusion and obstruction

Also called: obstruction, audio occlusion, muffled sound behind walls, low pass filter walls, sound through walls, Steam Audio, Wwise Spatial Audio, reverb zones, Audio Gameplay Volumes, sound propagation, AudioLowPassFilter, audio raycast.

Walls should muffle, not just mute. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/sound-occlusion/

## Symptoms

- you hear enemies clearly through solid walls
- a sound behind a pillar is as loud as one in plain view
- audio jumps abruptly when walking around a corner
- sounds in another room seem to come through the wall instead of the doorway
- dozens of raycasts per sound every frame show up in the profiler

## Use it when

Any 3D game where sounds come from behind walls: shooters (footsteps through floors), stealth, horror and VR, where sound position is a big part of presence. Not needed for 2D or for sounds that are already non-diegetic.

## Not when

Don't add ray-based occlusion to 2D games, to non-diegetic sound (music, UI), or to open outdoor levels with few walls: distance attenuation is enough. In a small game with a few rooms, authored reverb zones and trigger volumes that apply a low-pass can be simpler than raycasts per voice. Only cast for voices that are audible and close enough to matter. If the project already uses Wwise or FMOD with a spatial audio package, use its occlusion rather than writing your own.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- Blocked test: rays, rooms and portals, or the length of the path around
- Range of the value: a yes or no, or a smooth amount
- Curve per sound category: volume and filter cutoff for steps, voices and weapons
- Sends: how much reverb and echo an occluded sound keeps
- Smoothing and update rate of the value
- Distance attenuation, which stacks with occlusion and may already hide the sound
- What else is in the mix: a masked sound cannot tell the player anything

## Shipping bar

What a shipped version does that a first working version leaves out: Overwatch found ray occlusion too close to on or off to say who was dangerous, so it measures how much longer the walkable path to a sound is than the straight line, using the voxel paths its flying AI already had: a short detour muffles a little and about 20 m of detour is fully occluded. Each sound category has its own curve, so footsteps behind a wall drop away much harder than gunfire, and the value drives volume, filters and the sends to reverb and delay.

Signs of the first-try version, to look for in a render or a run:
- A source snaps between clear and muffled as a ray crosses a corner
- An enemy a floor above, a few meters away but far to reach, sounds as close as one in the room
- Every kind of sound is muffled by the same curve
- An occluded sound gets quieter and darker but keeps its full reverb and echo sends

From [Overwatch: The Elusive Goal: Play by Sound](https://www.youtube.com/watch?v=zF_jcrTCMsA).

## Targets and checks

Place a source behind a wall, walk the listener from open sight to behind the wall, and log the occlusion value over time. It should change smoothly over about 100 to 200 ms with no flicker as a ray grazes a corner. Record the output and check that at full occlusion the energy above about 1 kHz drops and the level falls by the amount you set (for example 10 to 20 dB). With 100 voices, check in the profiler that ray casts per frame stay low because each voice casts a few times a second. Test a pillar: the direct sound should be muffled while the reverb stays.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each audible 3D voice, cast a few rays (center plus offsets) from listener to source a few times a second, turn the fraction blocked into an occlusion value, smooth it over about 100 to 200 ms, and map it to volume and low-pass cutoff on a logarithmic scale (for example 20000 * (1000 / 20000)^occlusion Hz). Cast at 5 to 10 Hz but smooth every frame. Treat obstruction separately: muffle only the direct path and keep the reverb send. Use the middleware's occlusion parameter (Wwise, FMOD, MetaSounds) and per-material absorption, and route through door portals for room-to-room sound.

- **Unity:** No built-in occlusion: Physics.Raycast/Linecast toward the listener driving AudioLowPassFilter.cutoffFrequency and volume, or the Steam Audio / FMOD / Wwise integrations.
- **Unreal:** Sound Attenuation > Occlusion (Enable Occlusion, Occlusion Trace Channel, Low Pass Filter Frequency, Volume Attenuation, Interpolation Time); Audio Gameplay Volumes; Wwise Spatial Audio or Steam Audio plugins.
- **Godot:** AudioStreamPlayer3D attenuation_filter_cutoff_hz / attenuation_filter_db driven by RayCast3D or PhysicsDirectSpaceState3D.intersect_ray; Area3D reverb_bus for rooms.

## Traps

Only lowering the volume, which sounds like distance instead of a wall. Snapping occlusion on and off as the ray grazes a corner. One ray per voice, which flickers at edges. Raycasting every voice every frame. Treating occlusion and obstruction the same, so a pillar kills the room's reverb.

## In VR

Head tracking makes players lean around corners and expect sound to follow, so smooth occlusion changes over 50–100 ms and use propagation through doorways rather than through walls. Spatializers (HRTF on Quest, PSVR2 3D audio, Steam Audio on PC) work best fed with direction and occlusion values that come from propagation.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Wwise Spatial Audio: Acoustics (Rooms and Portals, diffraction, obstruction and occlusion)](https://www.audiokinetic.com/en/library/edge/?source=SDK&id=spatial_audio.html) (Audiokinetic, 2024). The standard middleware model: rooms and portals for propagation, diffraction around edges, and how obstruction and occlusion map to volume and low-pass.
- [Steam Audio](https://valvesoftware.github.io/steam-audio/) (Valve). Free, open-source raycast occlusion, transmission through materials, reflections and pathing, with Unity, Unreal, FMOD and Wwise plugins.
- ['Gears of War 4', Project Triton: Pre-Computed Environmental Wave Acoustics](https://www.gdcvault.com/play/1024008/) (Nikunj Raghuvanshi, John Tennant (Microsoft Research, Microsoft), 2017). Shipped baked wave acoustics: sound bends around corners and through doorways instead of cutting off on a raycast hit.
- [Parametric wave field coding for precomputed sound propagation](https://doi.org/10.1145/2601097.2601184) (Nikunj Raghuvanshi, John Snyder, 2014). The research behind Triton: shows how to compress a baked wave simulation into a few parameters per position (occlusion, reverb, decay) that a game can use.
- [Sound Propagation in Hitman](https://www.gdcvault.com/play/1022774/Sound-Propagation-in-Hitman) (Stepan Boev (IO Interactive), 2016). A shipped portal-based propagation system that routes sounds through openings across large sandbox levels.
- [Aural Immersion: Audio Technology in The Last of Us](https://www.gdcvault.com/play/1020444/Aural-Immersion-Audio-Technology-in) (Jonathan Lanier (Naughty Dog), 2014). How obstruction and occlusion were handled while keeping important dialogue audible, plus a mix that changes with game state.
- [Game Audio Programming: Principles and Practices](https://www.routledge.com/Game-Audio-Programming-Principles-and-Practices/Somberg/p/book/9781498746731) (Guy Somberg (ed.), 2016, Chapters on Geometry Occlusion & Obstruction). Practical C++ raycast, portal and low-pass filtering setups for shipped 3D audio engines.
- [Overwatch: The Elusive Goal: Play by Sound](https://www.youtube.com/watch?v=zF_jcrTCMsA) (Scott Lawlor, Tomas Neumann (Blizzard Entertainment), 2016). A shipped shooter's answer to on-off ray occlusion: muffle by how much longer the walkable path is, with a curve per sound category.

Shipped games:

- **The Last of Us**: The talk's summary names four problems: leading the player to or from important places by ear, keeping important dialogue audible, changing the mix with the game state, and obstruction and occlusion. In interviews, Lanier and audio lead Phil Kovats give the answers: sound comes in through doorways, the mix follows the tension of the scene, and an obstructed voice keeps a clear, tight echo so the words can be followed. [Aural Immersion: Audio Technology in The Last of Us](https://www.gdcvault.com/play/1020444/Aural-Immersion-Audio-Technology-in)
- **Hitman (2016)**: Each level gets simple room and portal shapes for sound. A breadth-first search from the listener's room adds up what each portal swallows and gives every room one muffling value, which eases off as you step in front of the opening, so a voice seems to come through the door. A cone of rays handles crates and other objects. [Sound Propagation in Hitman](https://www.gdcvault.com/play/1022774/Sound-Propagation-in-Hitman)
- **Overwatch**: The game compares the way around to a sound with the straight line, using path data built for flying AI, and muffles by the length of the detour: 6 m counts as 30% and 20 m as fully occluded. It also ranks every player by threat to the listener and mixes them in buckets, with one enemy in the loudest. For direction on headphones it added Dolby Atmos, so players can pick out an enemy above them. [Overwatch - The Elusive Goal: Play by Sound](https://www.youtube.com/watch?v=zF_jcrTCMsA)
- **Gears of War 4**: Triton simulates waves offline from probes on the navigation mesh and stores four numbers per source and listener pair, two loudnesses and two decay times, which drive a small set of ordinary reverbs. Sound designers can then reshape those numbers. [Gears of War 4, Project Triton: Pre-Computed Environmental Wave Acoustics](https://www.youtube.com/watch?v=qCUEGvIgco8)
