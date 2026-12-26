# HRTF and spatial audio

Also called: HRTF, head-related transfer function, binaural audio, spatial audio, ITD, ILD, Steam Audio, spatializer.

Two ears, one head: how a sound gets a direction. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/hrtf-spatial-audio/

## Symptoms

- cannot tell if a sound is in front or behind
- footsteps hard to locate
- sounds feel inside the head
- VR audio feels flat

## Use it when

In VR, where it is expected, and in first-person or competitive games where locating sounds (footsteps above, a reload behind) is part of play. Not for speaker setups, where the room already supplies the cues and HRTF colors the sound.

## Not when

Do not use HRTF for speaker output, music, UI or 2D sounds. Avoid it on low-end platforms where the convolution budget is better spent on voices.

## Targets and checks

Blind test with headphones: play a click from 12 random azimuths (including mirrored front and back pairs) and have testers point; front/back errors should drop clearly versus panning. Profile the audio thread with the maximum HRTF voice count and keep it under the platform's DSP budget. Confirm the listener transform updates every frame from the camera.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Spatialize 3D sources binaurally with an HRTF when the output is headphones (VR always; flat games as an option) and with panning for speakers. Use the engine's or middleware's spatializer (Steam Audio, Meta XR Audio, platform spatializers) rather than a custom convolution. Limit HRTF processing to the nearest or most important 16–32 voices and fall back to panning for the rest. Offer HRTF profile selection and an on/off switch; never apply HRTF to music or UI.

- **Unity:** Install a spatializer plugin (Steam Audio, Meta XR Audio) and select it in Project Settings > Audio > Spatializer Plugin; enable Spatialize on 3D AudioSources.
- **Unreal:** Enable a binaural spatialization plugin (Steam Audio or the headset maker's), pick it as Spatialization Plugin in Project Settings > Platforms > (platform) > Audio, and set Spatialization Method to Binaural in the Sound Attenuation asset.
- **Godot:** Godot's built-in 3D audio pans across speakers and has no HRTF. For binaural sound use the community extension godot-steam-audio (made for Godot 4.4, Windows and Linux) and test it on your target.

## Traps

Turning HRTF on for speakers. Running HRTF on every voice, including ambient beds and music. Expecting HRTF to work without head tracking or camera-relative listener orientation (in VR the listener must follow the head). Using HRTF but no distance cues (attenuation, air absorption, reverb), so sounds feel close-up and inside the head.

## In VR

Required: the listener must follow the tracked head every frame, and sources must stay world-locked. Even small listener lag breaks the illusion that sounds come from the world.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Spatialization Overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/spatialization-overview-in-unreal-engine) (Epic Games, 2026). Explains in plain words how two ears find a sound (level, delay and the shape of the ear) and how panning, soundfields and binaural audio use that.
- [The CIPIC HRTF Database](https://doi.org/10.1109/ASPAA.2001.969552) (V. Ralph Algazi, Richard O. Duda, Dennis M. Thompson, Carlos Avendano, 2001). Measured HRTFs of 45 subjects, showing how much ears differ.
- [HRTF Measurements of a KEMAR Dummy-Head Microphone](https://sound.media.mit.edu/resources/KEMAR.html) (Gardner, Martin (MIT Media Lab), 1994). A widely used public HRTF set measured on a dummy head.
- [Steam Audio](https://valvesoftware.github.io/steam-audio/) (Valve). HRTF binaural rendering, occlusion and propagation for games.
- [Overwatch: The Elusive Goal: Play by Sound](https://www.gdcvault.com/play/1023010/) (Blizzard Entertainment, GDC 2016). Mixing and spatial cues designed so players can locate threats by ear.
- [PannerNode.panningModel](https://developer.mozilla.org/en-US/docs/Web/API/PannerNode/panningModel) (MDN, Web Audio). The browser's HRTF and equal-power panners used in this lesson's demo.

Shipped games:

- **Overwatch**: The game compares the way around to a sound with the straight line, using path data built for flying AI, and muffles by the length of the detour: 6 m counts as 30% and 20 m as fully occluded. It also ranks every player by threat to the listener and mixes them in buckets, with one enemy in the loudest. For direction on headphones it added Dolby Atmos, so players can pick out an enemy above them. [Overwatch - The Elusive Goal: Play by Sound](https://www.youtube.com/watch?v=zF_jcrTCMsA)
