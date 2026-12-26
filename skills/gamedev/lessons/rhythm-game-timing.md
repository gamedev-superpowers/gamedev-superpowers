# Rhythm game timing

Also called: rhythm game, beat sync, timing window, judgment, calibration, audio offset, input offset, dspTime, song position, charting, beatmap, conductor.

Let the song keep time, and measure what the player hears. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/rhythm-game-timing/

## Symptoms

- notes drift away from the music as the song goes on
- note movement stutters although the frame rate is steady
- players report hitting on the beat and being judged late
- hit sounds come after the music they belong to
- the chart is out of sync after pausing or alt-tabbing
- timing is fine on speakers and wrong on wireless headphones

## Use it when

Rhythm and music games, and any action that must land on the beat: rhythm combat, a dance emote, a timed attack in a musical level. If the beat only decorates the scene and nothing is judged, driving animation from the playback position is enough.

## Not when

Do not build sample-accurate sync and calibration for a game where the beat is decoration. Do not widen windows to hide a sync bug: log the errors and remove the offset. Do not change windows silently during play. Do not rely on a calibration screen as the only setting; experienced players want to type a number.

## Levers

Everything that moves this result. A complaint usually involves more than one, so check each against the project before choosing.

- clock source and smoothing: drift and stutter
- offsets: whether on-beat presses read as on-beat
- window widths: difficulty and forgiveness
- approach speed: how early a note can be read
- hit sound scheduling: how immediate a press feels
- chart density and lead-in: whether a beginner can follow

## Targets and checks

Record a five-minute song with a click track mixed in and compare the offset between the game's click and the chart at the start and end. Feed synthetic presses at note time plus 0, plus and minus each window edge and assert the grades. Stall the main thread for 200 ms mid-song and assert song time is still right afterward. Pause, background and change output device. From a playtest, plot the error histogram: its center should be near zero after calibration.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Make the audio clock the only timeline: schedule the music slightly in the future, derive song time from the audio system, smooth it against frame time, clamp it to be monotonic and resync when it disagrees with the source position by more than a threshold. Keep the chart in beats with a tempo list and a first-beat offset, and convert to seconds at load. Judge presses with event timestamps converted to song time, one note per press, windows in milliseconds stored as data. Keep separate audio and input or video offsets, set by a calibration screen and adjustable by hand, saved per output device. Schedule predictable hit sounds ahead of time. On pause or focus loss stop the music and the chart together and resume with a count-in. Log every timing error in development builds.

- **Unity:** AudioSettings.dspTime for the clock (it stops while the app is paused or suspended) and AudioSource.PlayScheduled about 100 to 200 ms or more ahead; Input System event timestamps for presses.
- **Unreal:** Quartz clocks in the Audio Mixer for sample-accurate scheduling and beat events; keep judgment on the Quartz or audio time, not on world delta time.
- **Godot:** AudioStreamPlayer.get_playback_position() + AudioServer.get_time_since_last_mix() - AudioServer.get_output_latency(), keeping the larger of this and the previous value; or a system-clock start with get_time_to_next_mix for songs of a few minutes.

## Traps

Timing the chart with summed frame deltas. Using the raw playback position, which repeats for several frames. Judging on the frame a press was read with no timestamp. Playing the hit sound in response to the press on a slow output. One offset for both sound and picture. Never testing a pause, a lost focus or a change of audio device.

## In VR

Judge hits from the controller's tracked motion at its timestamp, not at the render time. Headset audio and display each add delay, so calibrate inside the headset, and keep notes approaching along depth with a clear hit plane.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Rhythm Quest Devlog 4: Music/Game Synchronization](https://rhythmquestgame.com/devlog/04.html) (DDRKirby(ISQ), 2021). A developer's working sync code in Unity: scheduled start, a smoothed audio clock and a sanity check.
- [Rhythm Quest Devlog 10: Latency Calibration](https://rhythmquestgame.com/devlog/10.html) (DDRKirby(ISQ), 2021). Audio, video and input delay, what a tap test can and cannot separate, and scheduling hit sounds ahead.
- [Rhythm Quest Devlog 80: Calibration Rework](https://rhythmquestgame.com/devlog/80.html) (DDRKirby(ISQ), 2025). What went wrong when people used the old screen, and the flow that replaced it.
- [Rhythm Quest Devlog 14](https://rhythmquestgame.com/devlog/14.html) (DDRKirby(ISQ), 2021). Why a hit-or-miss game keeps its window generous, and what mashing does to it.
- [Sync the gameplay with audio and music](https://docs.godotengine.org/en/stable/tutorials/audio/sync_with_audio.html) (Godot, 2026). Two ways to get song time, with the drift of one and the jitter of the other.
- [AudioSettings.dspTime](https://docs.unity3d.com/ScriptReference/AudioSettings-dspTime.html) (Unity, 2026). The sample-based clock, with a metronome example, and what happens to it on pause.
- [StepMania Player.cpp](https://raw.githubusercontent.com/stepmania/stepmania/5_1-new/src/Player.cpp) (StepMania contributors, 2026, TimingWindowSecondsInit). The default judgment windows of a long-running dance game, with their scale and offset settings.
- [osu! OsuHitWindows.cs](https://raw.githubusercontent.com/ppy/osu/master/osu.Game.Rulesets.Osu/Scoring/OsuHitWindows.cs) (ppy and contributors, 2026). Windows that narrow with chart difficulty, written as ranges.
- [StepMania .sm simfile format](https://github.com/stepmania/stepmania/wiki/sm) (StepMania, 2026). A chart as beats, tempo changes, stops and one offset.

Shipped games:

- **Thumper**: They built one smooth bending track with a vertex shader, made turns something you lean into with a held button, and tuned post-processing to lead the eye to the next cue. [Seven Years in Alpha: The Thumper Postmortem](https://www.youtube.com/watch?v=ckm8_SEIXQM)
