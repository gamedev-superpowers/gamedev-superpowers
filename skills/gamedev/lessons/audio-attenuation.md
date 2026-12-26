# Audio attenuation

Also called: distance falloff, rolloff, inverse distance, 3D audio, spatial audio, spatial blend, Sound Attenuation, min max distance, HRTF, AudioStreamPlayer3D, inverse square law, 6 dB per doubling.

Quieter with distance, the right way. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/audio-attenuation/

## Symptoms

- far sounds are too loud then cut off suddenly
- cannot tell how far away an enemy is by sound
- sounds behind walls sound like they are in the room
- too many sounds play at once and the mix turns to mush

## Use it when

For every 3D sound. UI, music and the player's own voice-over stay 2D.

## Not when

Keep UI, music, narration and the player's own voice 2D; do not give them distance curves. Do not build custom curves and raycast occlusion for a small 2D game, where a pan and a distance volume are enough, or when the engine default already sounds right. Occlusion raycasts cost per sound: do them only for audible sounds and at 5 to 10 Hz, not every frame for every voice.

## Targets and checks

Play a constant tone from a source, record the listener bus level at 1, 2, 4 and 8 m, and assert roughly -6 dB per doubling beyond the minimum distance (within 1.5 dB), full volume inside it and silence at the maximum distance. Check that high-frequency content falls with distance. Put a wall in the way and assert the level falls (for example 6 dB or more) with high frequencies reduced but not muted. Spawn 100 sounds and assert active voices stay at or below your limit with the loudest kept. In third person, orbit the camera around a standing character: the volume of a fixed sound must stay the same, and a sound on the right of the screen must stay in the right channel.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Use inverse-distance (logarithmic) rolloff with a per-sound minimum distance matching its size (1 m footsteps, 5–10 m explosions) and a max distance where it is culled after a fade to zero over the last 20%, add a distance-driven low-pass (from ~20 kHz near to ~2–5 kHz at max distance) and an occlusion low-pass when geometry blocks the line to the listener, use HRTF spatialisation in VR, and limit voices with priority by audibility. In third person take panning from the camera but distance from the character (Wwise: a distance probe; elsewhere: place the listener at the character with the camera's rotation).

- **Unity:** AudioSource: Volume Rolloff = Logarithmic, Min/Max Distance, Spatial Blend = 1; AudioLowPassFilter driven by distance or occlusion; Steam Audio / Meta XR Audio for HRTF.
- **Unreal:** Sound Attenuation assets (Natural Sound falloff, Attenuation Shape, Focus, Low Pass by distance, Occlusion); MetaSounds for custom curves.
- **Godot:** AudioStreamPlayer3D: attenuation_model = Inverse Distance, unit_size, max_distance, attenuation_filter_cutoff_hz (distance low-pass).

## Traps

Linear rolloff for everything. One min/max distance for all sounds. Measuring distance from the camera in third person, so things near the character sound far away and get louder when the camera swings. Let the camera decide left and right, and measure distance from the character. No voice limit, so 50 quiet sounds eat the mix. Occlusion done with a hard mute.

## In VR

Use HRTF spatialisation (Meta XR Audio, Steam Audio, PS5 Tempest 3D audio); put the listener on the head, and make close sounds near-field so a whisper at the ear sounds close.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Steam Audio Unity integration](https://valvesoftware.github.io/steam-audio/doc/unity/index.html) (Valve, 2024). Physically based distance attenuation, air absorption and occlusion in a cross-engine spatialiser.
- [Sound Attenuation](https://dev.epicgames.com/documentation/en-us/unreal-engine/sound-attenuation-in-unreal-engine) (Epic Games, 2024). Attenuation shapes, falloff functions, low-pass by distance and occlusion settings.
- [Audio Source (3D Sound Settings)](https://docs.unity3d.com/Manual/class-AudioSource.html) (Unity, 2024). Logarithmic vs linear rolloff, min/max distance and spread.
- [The CIPIC HRTF Database](https://doi.org/10.1109/ASPAA.2001.969552) (V. Ralph Algazi, Richard O. Duda, Dennis M. Thompson, Carlos Avendano, 2001). The measured head-related transfer functions behind many spatialisers, and why HRTFs vary per listener.

Shipped games:

- **The Last of Us**: The talk's summary names four problems: leading the player to or from important places by ear, keeping important dialogue audible, changing the mix with the game state, and obstruction and occlusion. In interviews, Lanier and audio lead Phil Kovats give the answers: sound comes in through doorways, the mix follows the tension of the scene, and an obstructed voice keeps a clear, tight echo so the words can be followed. [Aural Immersion: Audio Technology in The Last of Us](https://www.gdcvault.com/play/1020444/Aural-Immersion-Audio-Technology-in)
- **Hitman (2016)**: Each level gets simple room and portal shapes for sound. A breadth-first search from the listener's room adds up what each portal swallows and gives every room one muffling value, which eases off as you step in front of the opening, so a voice seems to come through the door. A cone of rays handles crates and other objects. [Sound Propagation in Hitman](https://www.gdcvault.com/play/1022774/Sound-Propagation-in-Hitman)
- **The Legend of Zelda: Tears of the Kingdom**: Drive every object with the same physics, give players parts with real joints, and let sound follow the motion. [Tunes of the Kingdom: Evolving Physics and Sounds for 'The Legend of Zelda: Tears of the Kingdom'](https://www.youtube.com/watch?v=N-dPDsLTrTE)
