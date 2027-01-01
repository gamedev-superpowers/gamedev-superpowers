# Audio latency and buffer size

Also called: audio latency, buffer size, underrun, audio callback, DSP buffer, Oboe, AAudio, real-time audio thread.

Small buffers answer fast and click; big ones are safe and late. Background for people (explanation and interactive demo): https://gamedevsuperpowers.com/lessons/audio-latency/

## Symptoms

- audio crackles or pops
- sound lags behind input
- rhythm timing feels off
- clicks on some phones only

## Use it when

For any game where sound must answer input: rhythm and music games, fighting games, instruments, shooters, UI. Also when players report crackles on some devices, which usually means the buffer is too small for the worst case of the audio thread.

## Not when

Do not chase the smallest buffer for games where sound does not answer input (ambient, story games, background music apps); a larger buffer saves battery and avoids crackles.

## Targets and checks

Log callback durations and count underruns for 10 minutes of heavy gameplay on the slowest device; underruns must be zero. Measure input-to-sound latency with a microphone recording a tap and its sound (or a loopback test) and compare to the computed buffers × period plus device latency.

## Reference design

One proven design with starting values, not a list to copy. Where it gives a formula, take the numbers from the outcome this game needs. Handle every cause of the complaint, including causes this design does not cover, and let the project's conventions and engine overrule it.

Query the platform's native sample rate and buffer size and use them (Android AudioManager properties or Oboe/AAudio, iOS preferredIOBufferDuration, WASAPI shared-mode period). Target 128–256 frames at 48 kHz for interactive sound, larger for background playback. Keep the audio callback real-time safe: no allocation, no locks, no I/O, no logging. Measure underruns and the callback's worst-case duration on the slowest target device. Schedule sounds against the audio clock and compensate input timing by the reported output latency in rhythm games.

- **Unity:** Set Project Settings > Audio > DSP Buffer Size (Best latency, Good latency, Best performance) and test on each device; schedule music with AudioSettings.dspTime.
- **Unreal:** Adjust the platform's audio callback buffer size in Project Settings > Platforms > (platform) > Audio, and use Quartz for sample-accurate scheduling.
- **Godot:** Set audio/driver/output_latency in Project Settings and read AudioServer.get_output_latency() to compensate timing.
- **Web:** A page stays silent until the player acts: an AudioContext made earlier is suspended, so call resume() in the first click or key press. Phaser does this by itself, and sound.locked says whether it still waits. Keep latencyHint at interactive, the default, and read baseLatency and outputLatency for the real delay. Decode sounds while loading, and schedule with start(time) on the clock of currentTime. Docs: [Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices), [AudioContext](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext).

## Traps

Lowering the buffer size to fix latency while the audio thread still allocates or waits on a lock, so it crackles. Hard-coding a buffer size instead of asking the device. Measuring average callback time instead of the worst case. Timing rhythm judgments against frame time instead of the audio clock and the device's output latency.

## In VR

Audio latency adds to motion-to-sound delay; keep it low so hits and footsteps line up with what the player sees and feels in the controllers.

## Sources

This page is a summary. Open a source when a number, a limit or a failure case decides the work and the page does not settle it. Lines marked "Verified fact" were read in the source when the lesson was written. Start with the first.

- [Contributors to audio latency](https://source.android.com/docs/core/audio/latency/contrib) (Android Open Source Project, docs). Buffer count, buffer size and scheduling as sources of latency, and why buffers grow to hide underruns.
- [Audio latency](https://developer.android.com/ndk/guides/audio/audio-latency) (Android Developers, NDK guide). Using the device-reported buffer size and sample rate; common sizes from 96 to 512 frames.
- [Oboe](https://github.com/google/oboe) (Google, GitHub). A C++ library for low-latency audio on Android, built on AAudio.
- [preferredIOBufferDuration](https://developer.apple.com/documentation/avfaudio/avaudiosession/preferredioBufferDuration) (Apple, AVFAudio). Requesting a buffer duration on iOS.
- [AudioContext.outputLatency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency) (MDN, Web Audio). Reading the output latency in the browser, as this lesson's demo does.
- [Real-time audio programming 101: time waits for nothing](http://www.rossbencina.com/code/real-time-audio-programming-101-time-waits-for-nothing) (Ross Bencina, 2011). The rules for a real-time-safe audio callback: no locks, allocation or I/O, and why.
