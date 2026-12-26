# Adaptive music

Also called: dynamic music, interactive music, vertical layering, horizontal resequencing, music stems, music transitions, FMOD, Wwise, Quartz, MetaSounds, AudioStreamInteractive, beat sync.

The score follows the fight. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/adaptive-music/

## Symptoms

- combat music cuts in mid-phrase with a jarring jump
- the same loop repeats until players mute the music
- music stays intense long after the fight ends
- layers drift out of sync with each other
- transitions land off the beat

## Use it when

Games where pacing changes a lot: combat versus exploration, stealth detection, boss phases, open worlds with regions. Linear cutscenes and short arcade loops often do better with plain tracks.

## Not when

Don't build an adaptive system for a short game, a single mood, cutscenes or arcade loops: a few tracks with crossfades at scene changes are enough. Without a composer to author stems and transitions, layers made from generic loops sound worse than linear music. For a small project, start with two states (explore, combat) and one stinger instead of a full stem matrix. Don't drive music from a raw gameplay value without smoothing.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- segment length: how long the music takes to react
- switch points: beat, bar or phrase
- layers or segments: intensity against structure
- hold times: how often the state flips
- segment count and order: how soon repetition is heard
- silence: how much room the player gets
- which game state drives the change

## Shipping bar

What a shipped version does that a first working version leaves out: The score is cut into segments with markers where the game may switch, on a beat, a bar or a chosen point. Progress moves a song on through its own sections, so reaching new content is heard. Music that loops under open-ended play has many segments in random order, with room for silence; Spyder has over thirty segments per level. A boss track that should sound continuous hides the switches between its three steps of rising drama.

Signs of the first-try version, to look for in a render or a run:
- One loop repeats in the same order for as long as the player stays.
- A change of state cuts the music off mid-bar.
- Puzzle or stealth sections have a full arrangement playing without a break.
- Progress through a level or a fight cannot be heard.

From [Horizontal Resequencing and Dynamic Transitions for Game Music Composers (From Spyder to Sackboy: GDC 2021)](https://www.gamedeveloper.com/audio/horizontal-resequencing-and-dynamic-transitions-for-game-music-composers-from-spyder-to-sackboy-gdc-2021-).

## Targets and checks

Log every music change with a timestamp, bar and beat position, and the reason. Assert section changes land on a bar boundary (time modulo bar length within about 20 ms). Flip the intensity input ten times a second for 60 seconds and check the music changes state no more than once per hold time (for example 8 s). Start all stems from one scheduled call and measure drift after 5 minutes; they should stay within a few milliseconds. Record the output and look for clicks or gaps at each transition.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Drive music from a small set of smoothed game parameters (intensity 0 to 1, state such as explore/combat/victory). Use synced stems for intensity changes (fade layers over 1 to 4 s), and switch sections only on the next bar or beat with authored transitions and stingers. Add hold times and hysteresis (combat music stays at least 8 s after the last enemy). Build it in middleware (Wwise interactive music, FMOD transition markers, Unreal Quartz/MetaSounds, Godot AudioStreamInteractive) so the composer can tune it without code.

- **Unity:** AudioSource.PlayScheduled / SetScheduledEndTime with AudioSettings.dspTime for bar-aligned stitching; several synced AudioSources + AudioMixer snapshots for layers; or FMOD/Wwise.
- **Unreal:** Quartz subsystem (clock, quantized PlayQuantized on beat/bar) with MetaSounds for layers and crossfades; Wwise/FMOD plugins for larger scores.
- **Godot:** AudioStreamInteractive (clips + transition table with beat/bar sync), AudioStreamSynchronized (vertical layers) and AudioStreamPlaylist, all in Godot 4.3+.

## Traps

Crossfading sections at arbitrary times, which breaks the beat. Driving music directly from a raw value that flickers, so combat music starts and stops every second. Stems that drift out of sync because they are started separately. Changing music for every small event until it feels random. No silence: constant music stops meaning anything.

## In VR

Many VR players turn music down, so use diegetic or spatialized sources and soft layers instead of loud stingers. Tie intensity to actual threat rather than to the player's head or hand speed, because VR players move constantly.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Horizontal Resequencing and Dynamic Transitions for Game Music Composers (From Spyder to Sackboy: GDC 2021)](https://www.gamedeveloper.com/audio/horizontal-resequencing-and-dynamic-transitions-for-game-music-composers-from-spyder-to-sackboy-gdc-2021-) (Winifred Phillips, 2021). Concrete shipped examples of segment-based scores and how to transition between them; the series also covers vertical layering and hybrids.
- [A Composer's Guide to Game Music](https://www.penguinrandomhouse.com/books/656968/a-composers-guide-to-game-music-by-winifred-phillips) (Winifred Phillips, 2014). The standard book on interactive scoring: vertical layering, horizontal resequencing, stingers and how composers deliver them.
- [Game Sound](https://doi.org/10.7551/mitpress/7909.001.0001) (Karen Collins, 2008). The academic base for adaptive vs interactive audio and the vocabulary used for dynamic music.
- [Understanding interactive music](https://www.audiokinetic.com/en/library/edge/?source=Help&id=understanding_interactive_music) (Audiokinetic, 2024). Music segments, playlists and switches, transitions synced to the next beat, bar, cue or exit point, and stingers.
- [Authoring Events (transitions and quantization)](https://www.fmod.com/docs/2.03/studio/authoring-events.html) (Firelight Technologies, 2024). Transition markers and regions, quantization to beat/bar, transition timelines and parameter-driven layers in FMOD Studio.
- [An In-Depth Look at the Sound Design Choices and Technical Solutions in Hitman: Absolution](https://gdcvault.com/play/1017967/An-In-Depth-Look-at) (Mikkel Christiansen, Frans Galschiot Quaade (IO Interactive), 2013). A shipped game where the music system reads AI and gameplay state to drive its transitions.
- [Game Audio Programming: Principles and Practices](https://www.routledge.com/Game-Audio-Programming-Principles-and-Practices/Somberg/p/book/9781498746731) (Guy Somberg (ed.), 2016, Interactive Music & Transition Matrices). Vertical layering, horizontal beat-synced transitions and stinger design in engine code.

Shipped games:

- **Hi-Fi RUSH**: One rhythm system tells every object where the beat is, through Unreal delegates that Blueprints can use. When a player attacks early or late, the start of the animation is stretched or sped up so the impact lands on the beat, and pressing in time earns extras instead of avoiding a penalty. Jumps, dashes and parries are left alone. [Hi-Fi RUSH was inspired by Shaun of the Dead and Futurama](https://www.unrealengine.com/developer-interviews/hi-fi-rush-was-inspired-by-shaun-of-the-dead-and-futurama)
- **Bloodborne**: The producers studied reference scores in a style guide, then asked every composer to write for one defined orchestra lineup; orchestrators turned their MIDI mockups into parts for live players. [The Gothic Horror Music of 'Bloodborne'](https://www.youtube.com/watch?v=5yncMReF8QA)
- **TUNIC**: Regamey designed a musical cipher, where each arpeggio usually stands for a syllable, wrote hidden words into the soundtrack and sound effects, and never has the game acknowledge it. [The 'TUNIC' Audio Talk](https://www.youtube.com/watch?v=sCIK78OHrIY)
- **Devil May Cry 5**: Success need not be all or nothing: the exact frame still pays the full charge, a near try pays part of it, and after a death the player chooses how much to spend on health. [Devil May Cry 5: Creating a Standout Action Game](https://www.youtube.com/watch?v=CWi5gjxdh4o)
