## The sound arrives after the hit

A player presses a button, and the drum should sound at the same moment. Between the press and the speaker sit the input system, the game frame, the audio mixer, a queue of ==audio buffers== and the device's own hardware. Android's guide asks devices to stay at 20 ms or less for the way in and out together, and says that musicians generally need 10 ms.

The largest part that a game controls is the queue of buffers. A short queue means less delay, but also a higher risk that the sound crackles. The rest of the delay cannot be removed, so a rhythm game has to plan for it.

---

## Where the milliseconds come from

An audio device does not take samples one at a time. At regular intervals it calls a function of the program, the audio callback, and asks for a block of frames. A frame is one sample for each channel. The time that one buffer covers is:

```text
buffer time = frames per buffer / sample rate

  64 / 48000 = 1.33 ms
 128 / 48000 = 2.67 ms
 256 / 48000 = 5.33 ms
 512 / 48000 = 10.67 ms
1024 / 44100 = 23.2 ms
```

The output usually ==holds more than one buffer==: the one that the hardware is playing, the next one, and often one more as a safety margin. With three buffers of 256 frames, the queue alone adds 3 × 5.33 ≈ 16 ms. The game adds its own delay, because the sound starts in the game frame after the input is read: up to 16.7 ms at 60 fps. Then the sound goes through the mixer of the operating system, the converters and sometimes Bluetooth. The total is easily 40–60 ms, even on a good machine.

| Part | Typical size | Who controls it |
| --- | --- | --- |
| Input to game logic | 0–16.7 ms (one frame) | game |
| Game logic to audio thread | 0–1 buffer | game and engine |
| Output buffer queue | 2–4 buffers | engine, API, device |
| Device and OS path | 2–30 ms; Bluetooth often 100–200 ms | device |

Bluetooth headphones are the slowest case. The sound is compressed, sent and buffered again, and this takes longer than all the other parts together. No buffer setting in the game can change that, which is why rhythm games offer a calibration screen.

---

## Smaller buffers, more underruns

With a smaller buffer, the audio thread has less time to fill the next one. If the callback is late even once, the device has nothing to play. It plays silence or repeats the old block, and the player hears a click or a crackle. This is an ==underrun==, also called an xrun or a glitch.

The callback is late when its work takes too long, or when its thread has to wait for something. Code that avoids both is called real-time safe. It follows four rules:

- Never allocate or free memory in the callback. The allocator can take a lock.
- Never take a lock (a mutex) that another thread can hold. The scheduler may have paused that thread.
- Never read files, use the network, write logs or do anything else that can block.
- Keep the work per callback about the same. Do not rebuild the reverb every 10 seconds, for example.

The game thread and the audio thread talk through a ==lock-free queue==. The game adds commands such as "play sound 12 at volume 0.8 on sample 48,000,123", and the callback takes them out at the start of each buffer. A ring buffer with a single producer (the game) and a single consumer (the callback) is enough:

```cpp
#include <atomic>
#include <cstddef>

template <typename T, size_t N>          // N must be a power of two
class SpscQueue {
    T items[N];
    std::atomic<size_t> head{0};         // written by the consumer (audio thread)
    std::atomic<size_t> tail{0};         // written by the producer (game thread)
public:
    bool push(const T& v) {              // game thread
        size_t t = tail.load(std::memory_order_relaxed);
        if (t - head.load(std::memory_order_acquire) == N) return false;  // full
        items[t & (N - 1)] = v;
        tail.store(t + 1, std::memory_order_release);
        return true;
    }
    bool pop(T& out) {                   // audio thread
        size_t h = head.load(std::memory_order_relaxed);
        if (h == tail.load(std::memory_order_acquire)) return false;      // empty
        out = items[h & (N - 1)];
        head.store(h + 1, std::memory_order_release);
        return true;
    }
};
```
```plain
A mailbox between the game and the audio thread. The audio thread must never wait, because a late buffer is a click that everybody hears. So there is no lock.

1. The mailbox is a ring with a fixed number of places. The game moves only the writing end, and the audio thread only the reading end, so they never change the same thing.
2. To send, the game checks that there is room, puts the message down, and only then moves its end. The other side cannot see a message that is half written.
3. To receive, the audio thread checks that a message is there, copies it, and moves its own end.
4. If the ring is full or empty, the answer is "no" at once, and nobody waits.
```

When the queue is full, the game drops the command or tries again in the next frame. It never waits. Voices and sample data are allocated ahead of time, so the callback only has to mix.

---

## A model of the trade-off

This Python model shows what happens on a busy machine when you only make the buffers smaller. Each callback needs some time for its work, and now and then the scheduler delays the thread. An underrun happens when the queued sound runs out before the late callback has finished.

```python
import random

def run(frames, buffers, rate=48000, seconds=60, work_ms=1.0, jitter_ms=3.0, spike_every=200, spike_ms=8.0):
    random.seed(1)
    period = frames / rate * 1000.0          # ms of audio per buffer
    latency = period * buffers               # output queue latency
    ahead = latency                          # ms of audio queued in front of the hardware
    underruns = 0
    for i in range(int(seconds * 1000 / period)):
        cost = work_ms + random.random() * jitter_ms
        if i % spike_every == 0:
            cost += spike_ms                 # a page fault, a GC, a busy core
        ahead -= cost                        # the hardware keeps playing while we work
        if ahead < 0:
            underruns += 1
            ahead = 0
        ahead = min(latency, ahead + period) # our new buffer joins the queue
    return latency, underruns

for frames, buffers in [(64, 2), (128, 2), (256, 2), (256, 3), (512, 2)]:
    lat, bad = run(frames, buffers)
    print(f"{frames:4d} frames x {buffers}: {lat:5.1f} ms, {bad:4d} underruns per minute")
```
```plain
Tries out how often the sound would break up with buffers of different sizes. It plays one minute of sound, with a computer that is sometimes late.

1. Work out how much sound one buffer holds, and how much all of them hold together. That sum is the delay that the player hears.
2. For each buffer, the work takes a random time between 1 and 4 ms. Every 200 buffers, a hiccup adds 8 ms.
3. While the computer works, the speakers keep playing from the queue. If the queue runs empty, count one gap.
4. Do this for five sizes, and print the delay next to the number of gaps.
```

```text
  64 frames x 2:   2.7 ms, 39628 underruns per minute
 128 frames x 2:   5.3 ms, 2053 underruns per minute
 256 frames x 2:  10.7 ms,   26 underruns per minute
 256 frames x 3:  16.0 ms,    0 underruns per minute
 512 frames x 2:  21.3 ms,    0 underruns per minute
```

The costs in this model are made up, so a real machine gives other numbers. The pattern stays the same: below a certain size the number of underruns rises steeply, and a third buffer often adds less delay than larger buffers do. Here, three buffers of 256 frames take 16.0 ms and two buffers of 512 frames take 21.3 ms, both without an underrun.

Measure the longest time that the real callback takes, because the average hides the late ones. Then choose ==the smallest queue that still has a margin== in that case.

---

## Platform notes

- Android: the device reports its native sample rate and its burst size, which is the number of frames it takes at a time (often 96–512). A stream at the native rate needs no resampling. With a buffer size that is an exact multiple of the burst, the callbacks come at regular intervals. Google's Oboe library opens a low-latency AAudio stream where the device has one, and the game can adjust the buffer at run time by watching the number of underruns.
- iOS: `AVAudioSession.setPreferredIOBufferDuration` asks for a buffer length, for example 0.005 s. The system may give you another value, so read `ioBufferDuration` afterwards.
- Web: an `AudioContext` created with `latencyHint: "interactive"` asks for the smallest safe buffer. `baseLatency` reports the processing delay of the context itself, and `outputLatency` estimates the delay to the speakers. Not every browser supports both.
- Desktop: WASAPI exclusive mode, ASIO and CoreAudio reach a few milliseconds. A game usually runs in shared mode beside other apps, so the buffer of the system mixer is added.

---

## Scheduling on the audio clock

Some delay always stays. A rhythm game keeps it constant and subtracts it, and two rules do most of the work:

1. Schedule sounds on the audio clock and not on the game clock. The audio clock is the position of the device in samples, and it is ==the only clock that the player hears==. With `source.start(when)` in Web Audio, or the sample offset in most engine APIs, a sound starts at an exact sample in the future. It plays on the beat even if the game frame was late.
2. Judge each press on the audio clock too, and take out the measured delay. The player hears a note later than the game scheduled it, so the game adds the delay of the output and of the input to the time of the note. Then it compares the press with that time.

```js
const ctx = new AudioContext({ latencyHint: "interactive" });
const beat = 60 / 120;                       // 120 BPM
let next = ctx.currentTime + 0.1;
function schedule() {                         // call from a timer every ~25 ms
  while (next < ctx.currentTime + 0.1) {      // keep 100 ms scheduled ahead
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.start(next);
    osc.stop(next + 0.03);
    next += beat;
  }
}
const offset = () => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
function judge(pressTime, noteTime, calibration) {
  return pressTime - (noteTime + offset() + calibration);  // seconds early (<0) or late (>0)
}
```
```plain
A metronome in the browser, and a fair judge for a rhythm game.

1. Timers in a browser are not exact, so the timer does not play the clicks. Every 25 ms or so, it hands over the clicks of the next tenth of a second, each with its exact time. The audio system plays them by its own clock.
2. The player hears a click later than the program started it, because sound needs time to leave the device. The browser can say how much.
3. To judge a key press, compare it with the moment when the player heard the note: its time, plus that delay, plus the correction that the player has set.
```

The calibration screen plays clicks and asks the player to tap along. The average error is the delay that the reported numbers missed. This also works for Bluetooth.

---

## What goes wrong

- The sound crackles only in release builds, or only on one phone. The callback is close to its deadline, and a background app or a lower CPU clock pushes it over. Log the number of underruns and the longest callback time on real devices.
- Sounds come a little early or a little late. They start with the next buffer and not at an exact sample, so their timing varies by up to one buffer. Schedule them with a sample offset.
- The sound is fine for minutes and then clicks once. Something in the callback writes a log, allocates memory or waits. Remove everything that can block, and check again with a tool such as Perfetto or Instruments.
- All devices get the same buffer size. Different hardware needs different sizes. Start small, and make the buffer larger while there are underruns, as the examples of Oboe do.

---

## When to use it, and when not to

- Use small buffers and the audio clock in rhythm games, music games and instruments. Fighting and action games need them where a hit must sound on contact, and VR needs them because the sound must match the movement of the head.
- Keep larger buffers in games with mostly background sound, in cutscenes, and on weak hardware where a crackle is worse than 20 ms of delay. Players forgive a late explosion more easily than a crackle.

---

## Sources

- Android Open Source Project, *Contributors to audio latency*: https://source.android.com/docs/core/audio/latency/contrib
- Android Developers, *Audio latency*: https://developer.android.com/ndk/guides/audio/audio-latency
- Google, *Oboe*: https://github.com/google/oboe
- Apple, *preferredIOBufferDuration*: https://developer.apple.com/documentation/avfaudio/avaudiosession/preferredioBufferDuration
- MDN, *AudioContext.outputLatency*: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency
- Ross Bencina, *Real-time audio programming 101: time waits for nothing*: http://www.rossbencina.com/code/real-time-audio-programming-101-time-waits-for-nothing
