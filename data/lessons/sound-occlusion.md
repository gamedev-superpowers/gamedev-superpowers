## What a wall does to a sound

A guard fires a rifle 4 meters away, behind a concrete wall that is 25 cm thick. If the game only lowers the volume by 18 dB, the shot sounds like a rifle in an open field, about 30 meters away. A shot behind concrete sounds different, because a wall ==stops high frequencies far more than low ones==:

- High frequencies (4–16 kHz) have short waves of 2–9 cm. Concrete stops nearly all of them.
- Low frequencies (60–250 Hz) have long waves of 1.4–5.7 m. They pass through thin walls, and they bend around corners. This bending is called diffraction.

A convincing version has four parts:

1. A filter that removes the high frequencies, in steps that sound even to the ear.
2. A path around the wall, through doors and windows, in addition to the ray through the wall.
3. Separate control of the direct sound and of the reverb.
4. A limit on how many sounds are mixed, so that 300 active sounds still fit into the 10.67 ms that the audio thread has for one block.

---

## The low-pass filter

A low-pass filter lets low frequencies through and weakens high ones. The frequency where it starts to do that is its ==cutoff==. The simplest kind takes away 6 dB more with every octave above the cutoff, and one octave is a doubling of the frequency. In books about filters it is written `H(s) = 1 / (1 + s / omega_c)`, with `omega_c = 2 * pi * f_c` and `f_c` as the cutoff.

In a game the filter works on samples, usually `f_s = 48,000` of them per second. `x[n]` is the sample that goes in and `y[n]` is the one that comes out. There are two common ways to calculate `y[n]`:

1. The shortest way moves the output a part of the way toward each new sample:
   `alpha = 1 - exp(-2 * pi * f_c / f_s)`
   `y[n] = y[n-1] + alpha * (x[n] - y[n-1])`
2. The other way is the TPT filter (topology-preserving transform, described by Zavalishin). It keeps its memory in `s`:
   `g = tan(pi * min(f_c, 0.49 * f_s) / f_s)`
   `a = g / (1 + g)`
   `v = (x[n] - s) * a;  y[n] = v + s;  s = y[n] + v;`

The TPT filter needs one more addition per sample. In return, its cutoff is exact almost up to 24 kHz, the highest frequency that 48,000 samples per second can hold. It also stays stable when the cutoff changes quickly, for example while the player runs past a wall. The code below uses it.

The cost is small. A sound that is being played is called a voice, and 64 stereo voices are about 6 million samples per second. With five additions and multiplications for each, that is about 30 million operations per second. One CPU core can do several billion.

### Move the cutoff in octaves

Let `occ` say how much of the sound is blocked, from 0 (open air) to 1 (thick concrete). The obvious idea is to move the cutoff from 20,000 Hz to 400 Hz in even steps: `f_c = 20000 * (1 - occ) + 400 * occ`. But at `occ = 0.5` this gives 10,200 Hz. That is only about one octave below 20,000 Hz, and you hardly hear the difference. Almost half of all the octaves then pass in the last tenth, between 0.90 and 1.00.

People hear pitch in octaves, so the cutoff should move in octaves too:

```text
f_c(occ) = f_max * pow(f_min / f_max, occ)
```

| Occlusion `occ` | Even steps in Hz | Even steps in octaves | What it sounds like |
| --- | --- | --- | --- |
| `0.00` | `20,000 Hz` | `20,000 Hz` | The direct sound, unchanged |
| `0.25` | `15,100 Hz` (no audible change) | `7,521 Hz` | The highest frequencies are a little weaker |
| `0.50` | `10,200 Hz` (hardly muffled) | `2,828 Hz` | Behind a wooden door or a pane of glass |
| `0.75` | `5,300 Hz` | `1,064 Hz` | Behind a thick inner wall, or around a corner |
| `1.00` | `400 Hz` | `400 Hz` | Behind thick concrete, with only the bass left |

```cpp
#include <algorithm>
#include <cmath>

struct OcclusionLPF {
    float state = 0.0f;         // TPT integrator memory
    float currentCoeff = 0.99f; // Smoothed per-sample to eliminate zipper noise

    static float cutoffFromOcclusion(float occ, float fMin = 400.0f, float fMax = 20000.0f) {
        occ = std::clamp(occ, 0.0f, 1.0f);
        return fMax * std::pow(fMin / fMax, occ);
    }

    // Runs on the real-time audio thread (zero allocations, zero locks).
    void processBlock(float* samples, int numSamples, float targetOcc, float sampleRate) {
        constexpr float kPi = 3.14159265358979f;
        float fc = cutoffFromOcclusion(targetOcc);
        float g = std::tan(kPi * std::min(fc, 0.45f * sampleRate) / sampleRate);
        float targetCoeff = g / (1.0f + g);

        // Linear ramp across the audio block (e.g. 512 samples = 10.67 ms) prevents clicks.
        float step = (targetCoeff - currentCoeff) / static_cast<float>(numSamples);

        for (int i = 0; i < numSamples; ++i) {
            currentCoeff += step;
            float v = (samples[i] - state) * currentCoeff;
            float y = v + state;
            state = y + v;
            samples[i] = y;
        }
    }
};
```
```plain
Makes a sound dull when something stands in the way. A wall holds back high tones more than low ones.

1. From how much is blocked, work out up to which tone the sound gets through: 20,000 Hz with a free path, 400 Hz when it is blocked.
2. Go through the sound sample by sample, and weaken everything above this tone.
3. Move to a new setting bit by bit, over a whole block of samples. A sudden change would click.
```

---

## Through the wall and around it

A single ray from the sound to the listener gives a wrong answer in two situations:

1. A lamp post that is 15 cm thick crosses the ray for 2 frames. The occlusion jumps from 0 to 1 and back to 0, and the sound is muffled for a moment.
2. A guard stands around a corner, 3 meters from an open doorway. The ray hits a concrete wall, so the game treats the sound as fully blocked. In reality the sound comes through the doorway, and that is also the direction from which you hear it.

Audio engines such as Wwise Spatial Audio therefore combine two paths:

- Through the wall: send 1–5 rays to slightly different points around the sound, on a worker thread and never on the audio thread. Every material on the way takes away some volume. You tune these values by ear. A start is 4 dB for glass, 12 dB for a thin inner wall (drywall) and 32 dB for concrete. Let the result change over 100–200 ms, so that it never jumps.
- Around the wall: every door and window is a ==portal==, a point where sound can pass from one room to the next. Find the shortest path from the sound through open portals to the listener, for example with Dijkstra's algorithm. Then compare its length, `d_path`, with the straight line, `d_direct`:

```text
    [Guard] ──── 3 m ────► (Doorway Portal P)
                                   │
                                  4 m
                                   ▼
                               [Player]

  d_direct = 5.0 m (blocked by solid concrete wall)
  d_path   = 3.0 + 4.0 = 7.0 m (bend angle = 90 deg around portal edge)

  Diffraction occlusion = clamp((d_path / d_direct - 1.0) * kStretch + bendAngle / pi, 0, 1)
  Apparent source position = Portal P (placed at distance d_path so attenuation stays accurate)
```

The longer the way around and the sharper the bend, the more the sound is muffled. `kStretch` is a number that you tune, and the code below uses 0.75. The sound is played from the direction of the last portal, as if it were `d_path` away, which is 7 m in this example.

```cpp
#include <algorithm>
#include <cmath>
#include <limits>
#include <vector>

struct Vec3 { float x, y, z; };
inline float dist3(Vec3 a, Vec3 b) {
    float dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return std::sqrt(dx * dx + dy * dy + dz * dz);
}

struct PortalNode {
    Vec3  pos;
    float openness; // 0.0 = closed door, 1.0 = wide open
    std::vector<int> neighbors; // Connected portals in shared rooms
};

struct DiffractionResult {
    float pathLength;
    float occlusion;      // [0, 1]
    Vec3  apparentSource; // Last portal before listener (guides stereo/HRTF panning)
};

// Finds shortest open-portal diffraction path on a small indoor portal graph (50-300 nodes).
DiffractionResult computePortalDiffraction(const std::vector<PortalNode>& portals,
                                           Vec3 emitter, int emitterPortalStart,
                                           Vec3 listener, int listenerPortalEnd) {
    const int n = static_cast<int>(portals.size());
    constexpr float INF = std::numeric_limits<float>::infinity();
    std::vector<float> dist(n, INF);
    std::vector<int>   parent(n, -1);
    std::vector<bool>  visited(n, false);

    // Seed with portals visible in emitter's room (simplified to one seed here).
    if (portals[emitterPortalStart].openness >= 0.05f)   // a closed first door lets nothing out
        dist[emitterPortalStart] = dist3(emitter, portals[emitterPortalStart].pos);

    for (int iter = 0; iter < n; ++iter) {
        int u = -1;
        float best = INF;
        for (int i = 0; i < n; ++i) {
            if (!visited[i] && dist[i] < best) { best = dist[i]; u = i; }
        }
        if (u == -1 || u == listenerPortalEnd) break;
        visited[u] = true;

        for (int v : portals[u].neighbors) {
            if (portals[v].openness < 0.05f) continue; // Closed door blocks diffraction
            float closedPenalty = (1.0f - portals[v].openness) * 6.0f;
            float alt = dist[u] + dist3(portals[u].pos, portals[v].pos) + closedPenalty;
            if (alt < dist[v]) {
                dist[v] = alt;
                parent[v] = u;
            }
        }
    }

    float dDirect = std::max(dist3(emitter, listener), 0.1f);
    if (!std::isfinite(dist[listenerPortalEnd])) {
        return { INF, 1.0f, emitter }; // Sealed off: fall back to wall transmission only
    }

    float dPath = dist[listenerPortalEnd] + dist3(portals[listenerPortalEnd].pos, listener);
    float ratio = std::max(0.0f, (dPath / dDirect) - 1.0f);
    float occ = std::min(1.0f, ratio * 0.75f);           // kStretch = 0.75; add bendAngle / pi if you know it
    return { dPath, occ, portals[listenerPortalEnd].pos };
}
```
```plain
Finds the way that a sound takes through the doors to your ear.

1. The rooms are a map of doors, and each door knows which others it leads to.
2. Start at the door next to the sound. Always go on from the door with the shortest way so far. A closed door lets nothing through, and a half-open one counts as a longer way.
3. Compare this way with the straight line through the walls. The longer the detour, the duller the sound.
4. Let the sound come from the last door before you, because that is where you would hear it.
5. If there is no way at all, only the sound that goes through the walls is left.
```

Compare how much sound is lost on each path, and use the path that loses less, because that is the one you hear best. Behind a thin inner wall it can be the way through the wall. Behind concrete it is nearly always the open door.

---

## Direct sound and shared reverb

==Do not give every voice its own reverb==. With 64 voices and a reverb of 2 seconds each, the CPU would calculate the same room 64 times. Instead, the mixer splits every voice into two parts. The dry part is the direct sound. The wet part goes into a reverb that many voices share:

```text
Voice i (decoded PCM)
  ├──► [Direct Occlusion LPF + Gain] ──► [HRTF / Stereo Panner] ──► Dry Bus ──┐
  │                                                                           ├──► Master Out
  └──► [Obstruction Send Gain] ──► Shared Room Aux Bus (1 of 2–4 FDN Reverbs) ┘
```

In this diagram, PCM means plain samples and LPF is the low-pass filter. An HRTF is a filter that gives a sound its direction on headphones. A bus adds up the sounds that go into it, and FDN is a common kind of reverb.

A pillar and a closed door change these two parts in different ways:

- Obstruction: the sound and the listener are in the same room, with a concrete pillar between them. The dry part gets quieter and loses high frequencies, for example with `occ = 0.7`. The wet part stays near 100%, because the sound still reaches you by way of the ceiling and the walls.
- Occlusion: the sound is in another room, behind a closed door. Both parts are muffled. The reverb of the other room comes to you through the door, so it does not surround you as the reverb of your own room does.

---

## How many voices to mix

In a big fight, 250–400 sounds can be active at the same time: bullet hits, shell casings, fire, birds, distant explosions and speech.

The audio thread mixes them in blocks. At 48 kHz a block of 512 samples lasts 10.67 ms, and a block of 256 samples lasts 5.33 ms. The next block has to be ready before the current one ends. Decoding 300 compressed sounds and placing each of them in space can take longer than that, and then the player hears clicks and crackles.

So the game mixes a fixed number of voices, usually 32–64. These are called physical voices. All other sounds become ==virtual voices==: the game keeps track of them, but it does not mix them.

- Every sound gets a score for how well it can be heard, 50–100 times per second:
  `scoreDb = baseVolumeDb + priorityBiasDb - distanceAttenuationDb - occlusionLossDb`
- The 64 sounds with the highest scores are physical voices. They are decoded, filtered and mixed.
- The others are virtual. Each of them needs about 40 bytes, and no decoding or filtering. For every block, the game only moves its position forward: `playheadSample += blockSamples`. When the player comes back to a generator that has become virtual, its sound continues at the point of the loop where it would be by now.
- A voice that is already physical gets 3 dB extra. Without this, two equally loud sounds could take each other's place 100 times per second.

```cpp
#include <algorithm>
#include <cstdint>
#include <vector>

struct SoundVoice {
    uint32_t id;
    float    scoreDb;        // baseGain + priorityBias - distAtten - occLoss
    uint64_t playheadSample;
    uint64_t totalSamples;
    bool     looping;
    bool     isPhysical;     // True = real DSP/decode slot; False = virtual time-tracker
    float    fadeGain;       // Current gain; the mixer moves it toward fadeTarget over 10 ms
    float    fadeTarget;     // 1 = fade in, 0 = fade out, then the mixer releases the slot
};

void updateVoiceVirtualization(std::vector<SoundVoice>& voices, size_t maxPhysicalVoices,
                               uint32_t blockSamples) {
    constexpr float kHysteresisDb = 3.0f; // Favor currently physical voices against thrashing

    // 1. Sort descending by effective score (physical voices get +3 dB stickiness).
    std::vector<size_t> order(voices.size());
    for (size_t i = 0; i < voices.size(); ++i) order[i] = i;

    std::sort(order.begin(), order.end(), [&](size_t a, size_t b) {
        float sa = voices[a].scoreDb + (voices[a].isPhysical ? kHysteresisDb : 0.0f);
        float sb = voices[b].scoreDb + (voices[b].isPhysical ? kHysteresisDb : 0.0f);
        return sa > sb;
    });

    // 2. Promote top N to physical; demote the rest to zero-DSP virtual tracking.
    for (size_t rank = 0; rank < order.size(); ++rank) {
        SoundVoice& v = voices[order[rank]];
        bool shouldBePhysical = (rank < maxPhysicalVoices) && (v.scoreDb > -72.0f);

        if (shouldBePhysical && !v.isPhysical) {
            v.isPhysical = true;
            v.fadeGain = 0.0f;
            v.fadeTarget = 1.0f; // Ramp up over the next 10 ms
        } else if (!shouldBePhysical && v.isPhysical) {
            v.isPhysical = false;
            v.fadeTarget = 0.0f; // Fade out first, then release the decoder and DSP slot
        }

        // A virtual voice costs 1 integer add per block and keeps its exact position while silent.
        if (!v.isPhysical) {
            v.playheadSample += blockSamples;
            if (v.looping && v.totalSamples > 0) {
                v.playheadSample %= v.totalSamples;
            }
        }
    }
}
```
```plain
Plays only the most important sounds when there are too many, without the others losing their place.

1. Sort the sounds by how loud and important they are. One that is already playing gets 3 decibels extra, so that two similar sounds do not swap all the time.
2. Play the first ones in the list, as many as the limit allows. Sounds that are too quiet to hear are left out.
3. A sound that drops out fades away, and a new one fades in, so that nothing clicks.
4. A sound that is not played only counts on where it would be now. When it comes back, it goes on from the right place.
```

---

## Common mistakes

- Rays on the audio thread. The thread has to wait until the physics system is free, misses its 10.67 ms, and the sound crackles. Send the rays and search the portals on a worker thread, 10–30 times per second. Hand the results to the audio thread without a lock, for example in atomic variables.
- A cutoff that changes only between blocks. A jump from 18 kHz to 500 Hz makes a pop. Many small jumps in a row sound like a zipper, so this is called zipper noise. Change the value a little with every sample, as `processBlock` in the filter code does.
- A voice that stops in the middle. When another sound takes its place, the signal falls to zero from one sample to the next, and you hear a click. Fade the old voice out first, over 5–10 ms (256–512 samples).
- Short sounds as virtual voices. A distant footstep of 0.3 s is over before anybody could hear it again. Stop such sounds when they lose their place, and keep virtual voices for loops, speech and music.
