## The problem: two clocks and a player between them

A chart says a note lands at beat 33. The game draws frames on one clock, the sound card plays samples on another, and the player hears the result some milliseconds after it was mixed. A rhythm game is fair only if all three agree about when beat 33 happened.

The tempting start is to add the frame time to a timer when the song starts. It works for a verse. Then a stall, a paused window or plain drift between the two clocks pushes the chart away from the music, and nothing brings it back.

---

## The song is the clock

==Read time from the audio system==, and make everything else follow it. A note is not "3.2 seconds after the level began", it is "at this many samples into the song".

```text
songTime = audioClock - scheduledStart - audioOffset
beat     = songTime * bpm / 60            (constant tempo)
```

Two engine details spoil the plain version. The playback position usually advances in blocks, one mixed buffer at a time, so several frames can read the same value. And the value describes what was mixed, not what has reached the speaker.

Godot's guide answers the first by adding the time since the last mix, and the second by subtracting the reported output latency. The developer of Rhythm Quest schedules the music in advance on Unity's audio clock, then fits a line between frame time and audio time over the last 15 readings, so position moves smoothly and never goes backward. It also compares the result against the audio source now and then, because a single start point cannot notice an underrun.

---

## Judge the press, not the frame

A press is read on a frame, but it happened before that. ==Take the event's own timestamp== where the engine provides one, convert it to song time, subtract the input offset, and compare it with the note:

```text
error = pressSongTime - inputOffset - noteTime     // negative is early
judge = first window with abs(error) <= window
```

Then decide the rules that players will argue about:

- Each press takes at most one note: usually the oldest unjudged one in range.
- A note that passes the outer window with no press is a miss.
- A held note needs its own rule for letting go and pressing again.

---

## Windows are numbers, so publish them

StepMania's default windows, from its source, are **22.5, 45, 90, 135 and 180 ms** on each side of the note. osu! scales its three windows with the difficulty of the chart: at the middle setting they are about **50, 100 and 150 ms**, and at the hardest about **20, 60 and 100 ms**. Rhythm Quest has only hit and miss, and its developer says a press can sometimes be 125 ms off and still count.

Tight windows reward mastery and punish every uncorrected millisecond of latency. ==Choose the outer window first==, from how late a beginner can be and still feel they played the note.

---

## Calibration

No formula gives the delay of a player's television or wireless headset. ==Measure it with the player==.

A tap test against a sound measures audio delay plus input delay. A tap test against a flash measures picture delay plus input delay. The difference is the audio and video offset. Rhythm Doctor, as described by the Rhythm Quest developer, first lets you line up picture and sound and then taps for input.

Rhythm Quest's developer reworked the screen several times. Watching people use an early version, they found some ended up further off the beat than if they had skipped it. A later flow shows a drum being hit so a player can first decide whether anything is wrong.

---

## Sounds that answer a press

If the hit sound plays when the press arrives, it is late by the whole output delay. One answer is to ==schedule== the sound at the note's time before the player presses. It lands exactly on the beat, and it also plays when the player misses, which you must accept or hide with a different miss sound over it. Visual effects cannot be predicted this way: a sword swing for a press that never came has to be undone.

---

## The chart

Keep the chart as data ==in beats, with a tempo list==, and one offset in seconds to the first beat. StepMania's simfile does this: measures split into even rows, a list of tempo changes and stops by beat, and an offset from the start of the audio. Times in seconds can then be computed once at load.

---

## Check it

- Play a five-minute song with a click on every beat and record the output: the last click must be as close to the music as the first.
- Drag the window, lock the screen and unplug the headset mid-song.
- Log every error value in a playtest. A cluster centered away from zero is an offset you have not removed. A wide spread is the player, or a clock that moves in blocks.
