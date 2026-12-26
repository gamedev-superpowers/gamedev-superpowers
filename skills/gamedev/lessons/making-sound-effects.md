# Making sound effects

Also called: sound design, foley, layering, synthesis, sfxr, transient, tail, placeholder audio, sound effects, sfx, swoosh, whoosh, punch sound, explosion sound, footstep sound, noise, sound pack.

A sound that does not exist yet, built to fit one action. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/making-sound-effects/

## Symptoms

- the game sounds like stock assets
- a sound arrives late although it is triggered on the right frame
- effects turn into mud when many play together
- a sound is fine alone and disappears in the game
- the same object sounds like it is in two different rooms
- nobody can say where a sound file came from
- the game has no sounds yet
- make a punch, whoosh, jump or explosion sound
- where do I get sounds for my game
- record my own sounds at home
- the hits sound weak or cheap

## Use it when

Use it for the sounds the player causes or must react to: their own actions, hits, pickups and warnings. These are heard most and are what makes a game sound like itself. Buy or take from a library what you cannot record well, such as animals or large vehicles, and read the license of each file before it goes in.

## Not when

Do not ship a sample whose license you cannot show, do not normalize every effect to the same loudness and call it mixed, and do not record effects in a reverberant room that the game will play elsewhere.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- source material: the real object, a substitute, a synthesizer or a library file
- layers: what each one is for, and how their starts line up
- length against the animation, and silence before the attack
- pitch and filtering: size and weight
- the room: baked into the file or added by the engine
- number of variations and how one is picked
- level in the mix and what else is masking it

## Shipping bar

What a shipped version does that a first working version leaves out: The player's own actions have their own sounds with several variations, trimmed tight to the animation, recorded or edited so they sit in any room of the game, and checked in play.

Signs of the first-try version, to look for in a render or a run:
- one file per action
- a recognizable library sound on a core action
- silence before the attack
- a room you can hear in a sound played outdoors

From ['Unpacking': The Fun Behind the Foley](https://www.youtube.com/watch?v=mA4nZQA2wrs).

## Targets and checks

Trigger each effect in the running game beside its animation, with music and ambience on. Look at the waveform for silence before the attack. Play the action twenty times in a row. Check the list of third-party files against the files in the build.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

For each sound a game needs, write first what the player must learn from it (which action, what material, how heavy, whose) and how long the animation gives it. Build it from layers that each have one job (attack, body, tail, low end), from recordings, synthesis or licensed samples, and keep the layered source file apart from the exported one. Export short effects as mono WAV with no silence before the attack, in several variations, without baked room reverb when the engine adds reverb itself. Keep a list of every third-party file with its source and license. When no audio tools or recordings are available, say so, synthesize clearly labeled placeholder sounds (a tool such as sfxr, or code), and list what a person still has to record.

- **Unity:** Import short effects as WAV, set Load Type and Compression Format per clip in the Audio Importer, enable Force To Mono for positional sounds and route them to Audio Mixer groups.
- **Unreal:** Import WAV as Sound Wave assets and combine layers and random choice in a MetaSound Source, so that layers can change per play.
- **Godot:** Use WAV for short repeated effects and Ogg Vorbis for long ones. Use the Trim and Force > Mono import options, put reverb on an audio bus, and randomize with AudioStreamRandomizer.

## Traps

Recording in a live room, then adding reverb on top of the room already in the file. Judging each sound alone and finding the mix is mud. Leaving silence at the start. Making every effect big, so that none of them stands out. Using a file without knowing its license.

## In VR

Positional effects should be mono sources spatialized by the engine. Sounds for objects held in the hand are heard very close, so clicks and cut tails are obvious.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- ['Unpacking': The Fun Behind the Foley](https://www.youtube.com/watch?v=mA4nZQA2wrs) (Jeff van Dyck, 2022, 13:00-15:00 the room in the recording; 27:00-30:00 tight pickups and shared materials). A shipped game built almost entirely from recorded objects, with the mistakes: room sound in the first takes and a file count nobody expected.
- [Tuning Canabalt Part 2: Audio](https://gamedeveloper.com/audio/tuning-canabalt-part-2-audio) (Adam Saltsman). The maker of Canabalt on recording with a laptop and household objects, reshaping stock sounds in a free editor and choosing footsteps at random.
- [Sound Design for Video Games: A Primer](https://gamedeveloper.com/audio/sound-design-for-video-games-a-primer) (Mitch Foster). A sound designer takes a roar and a rail gun apart, layer by layer.
- [Rise & Shine : Audio post-mortem.](https://gamedeveloper.com/audio/rise-shine-audio-post-mortem-) (Damián Sánchez). One person made the music and effects: which sound had to win, and what got turned down for it.
- [sfxr](https://www.drpetter.se/project_sfxr.html) (DrPetter, 2007). The free, MIT-licensed generator for quick synthesized effects, written for a game jam, with its source.
- [Importing audio samples](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_audio_samples.html) (Godot Engine contributors). File formats and their sizes, trimming the silence that adds delay, and forcing effects to mono.

Shipped games:

- **TUNIC**: Regamey designed a musical cipher, where each arpeggio usually stands for a syllable, wrote hidden words into the soundtrack and sound effects, and never has the game acknowledge it. [The 'TUNIC' Audio Talk](https://www.youtube.com/watch?v=sCIK78OHrIY)
