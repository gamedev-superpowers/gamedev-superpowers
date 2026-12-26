# Composing game music

Also called: loop, theme, leitmotif, stem, sting, loop point, work made for hire, assignment, buyout, soundtrack, background music, song, OST, composer, battle music, boss music, menu music.

Music that survives the hundredth time. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/composing-game-music/

## Symptoms

- players turn the music off
- the loop is obvious after a few minutes
- every part of the game is equally loud and intense
- the music fights the sound effects or the dialogue
- a gap or click at the loop point
- a streamer's video is claimed for music the game licensed
- the game needs a soundtrack
- how do I make music for my game
- find or hire someone to write the music
- what music fits a battle, a town or a menu
- the song gets annoying

## Use it when

Use it when you are choosing what music a game needs, briefing a composer or writing it yourself. For music that changes while it plays, read the lesson on adaptive music after this one. A short game, or one carried by its ambience, may need very little.

## Not when

Do not loop a short melodic track for a stay of many minutes, do not add combat music to every skirmish without asking whether effects already carry it, and do not use a commercial or licensed track beyond what its license covers, trailers and streams included.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- length of the music against time spent in the state
- melody: how memorable and how often it plays
- silence and ambience between plays
- percussion and high frequencies competing with effects
- how many states have their own music
- variation: versions, order, instruments muted
- when music changes, and on what musical boundary

## Targets and checks

Play each state for as long as a slow player would, with effects and speech on. Listen across the loop point several times on headphones. Check that there is a separate music volume control and a license or assignment on file for every track.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Before choosing or writing music, list the states of play with how long a player typically stays in each, what each must communicate and what ends it, and mark where silence or ambience is the answer. Give recurring characters or places a short motif that can return rearranged. Make each looping file seamless, set its loop point and tempo in the engine, and for long stays add variation or a rest instead of repeating one short loop. Leave room for effects and speech. When a composer is involved, write a brief with each piece's purpose, length, looping, references with what to take from them, formats and stems, revisions, dates and rights. Do not present generated or library music as original, and record the license of every track.

- **Unity:** Stream long music by setting the clip's Load Type to Streaming, loop it on an AudioSource, schedule joins with AudioSource.PlayScheduled and route music to its own Audio Mixer group.
- **Unreal:** Loop music with a looping Sound Wave or a MetaSound Source, put it in its own Sound Class for the volume setting, and use Quartz when a change must land on a bar.
- **Godot:** Use Ogg Vorbis, enable Loop and set Loop Offset so an intro plays once, fill in BPM and Beat Count for interactive music, and give music its own audio bus.

## Traps

Judging a loop after one listen. Giving every state full, loud music, so the big moment has nowhere to go. Writing music without the sound effects playing. A loop whose end is a fill that announces the restart. Waiting until the last month to hire. Assuming that a paid invoice gave you the rights.

## In VR

Music is usually not positioned in the world. Keep it from masking the spatial cues that tell the player where things are.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Behind the music: Crafting the score for Ori and the Will of the Wisps - Part 1](https://gamedeveloper.com/audio/behind-the-music-crafting-the-score-for-ori-and-the-will-of-the-wisps---part-1) (Gareth Coker, 2020). The composer of a shipped score on writing to gameplay video, reusing themes, sparing combat music and muting an orchestra when less worked.
- [Behind the music: an interview with Super Meat Boy composer Danny Baranowsky](https://www.pcgamer.com/uk/behind-the-music-interview-with-super-meat-boy-composer-danny-baranowsky/) (Evan Lahti). How short game loops have to score whatever happens, and cutting high frequencies so that effects come through.
- [Rise & Shine : Audio post-mortem.](https://gamedeveloper.com/audio/rise-shine-audio-post-mortem-) (Damián Sánchez). A composer who also did the effects: a music brief to stay in the background, themes for story moments and layers for combat.
- [Rethinking the audio loop in games](https://gamedeveloper.com/audio/rethinking-the-audio-loop-in-games) (Marcelo Martins, 2012). Ways to stretch a small budget: compare loop length with play time, mute the melody, add silence, reorder parts.
- [How to Commission Music for Your Game](https://www.gamedeveloper.com/game-platforms/how-to-commission-music-for-your-game) (Winston Nguyen). What a developer with no music training can put in a brief.
- [Video game music licensing, copyright, and rights explained](https://legalmoveslawfirm.com/video-game-music-licensing/) (Zachary Strebeck, 2026). A US lawyer on who owns commissioned music, stems, trailers, streams and soundtracks.
- [Importing audio samples](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_audio_samples.html) (Godot Engine contributors). Loop points, loop offset and tempo settings for imported music.

Shipped games:

- **Bloodborne**: The producers studied reference scores in a style guide, then asked every composer to write for one defined orchestra lineup; orchestrators turned their MIDI mockups into parts for live players. [The Gothic Horror Music of 'Bloodborne'](https://www.youtube.com/watch?v=5yncMReF8QA)
- **TUNIC**: Regamey designed a musical cipher, where each arpeggio usually stands for a syllable, wrote hidden words into the soundtrack and sound effects, and never has the game acknowledge it. [The 'TUNIC' Audio Talk](https://www.youtube.com/watch?v=sCIK78OHrIY)
