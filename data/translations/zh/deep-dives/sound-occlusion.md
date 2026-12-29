## 墙对声音做了什么

一名守卫在 4 米外、隔着一堵 25 cm 厚的混凝土墙开了一枪。如果游戏只把音量降低 18 dB，这一枪听起来就像空旷田野里 30 米外的步枪声。隔着混凝土的枪声听起来不一样，因为墙对高频的阻挡远大于低频：

- 高频（4–16 kHz）的波长只有 2–9 cm，混凝土几乎把它们全部挡住。
- 低频（60–250 Hz）的波长有 1.4–5.7 m，它们能穿过薄墙，还会绕过拐角。这种绕射叫做衍射（diffraction）。

一个可信的版本包含四个部分：

1. 一个滤波器，用耳朵听不出台阶的方式去掉高频。
2. 除了穿墙的射线之外，还要有一条经由门和窗户绕过墙的路径。
3. 分别控制直达声和混响。
4. 限制同时混合的声音数量，使 300 个活动声音仍能放进音频线程处理一个数据块的 10.67 ms 之内。

---

## 低通滤波器

低通滤波器让低频通过，减弱高频。它开始减弱的频率称为==截止频率==（cutoff）。最简单的一种，每高过截止频率一个倍频程（octave）就衰减 6 dB，一个倍频程就是频率加倍。在滤波器的书中，它写作 `H(s) = 1 / (1 + s / omega_c)`，其中 `omega_c = 2 * pi * f_c`，`f_c` 就是截止频率。

在游戏里，滤波器处理的是采样点，通常每秒 `f_s = 48,000` 个。`x[n]` 是输入的采样点，`y[n]` 是输出的采样点。计算 `y[n]` 有两种常见方法：

1. 最简单的方法，让输出朝着每个新采样点移动一部分距离：
   `alpha = 1 - exp(-2 * pi * f_c / f_s)`
   `y[n] = y[n-1] + alpha * (x[n] - y[n-1])`
2. 另一种是 TPT 滤波器（拓扑保持变换，topology-preserving transform，由 Zavalishin 描述）。它把记忆保存在 `s` 中：
   `g = tan(pi * min(f_c, 0.49 * f_s) / f_s)`
   `a = g / (1 + g)`
   `v = (x[n] - s) * a;  y[n] = v + s;  s = y[n] + v;`

TPT 滤波器每个采样点多做一次加法。作为回报，它的截止频率几乎精确到 24 kHz，也就是 48,000 个采样点每秒所能表示的最高频率。当截止频率快速变化时（例如玩家跑过一堵墙时），它也保持稳定。下面的代码使用的就是它。

开销很小。一个正在播放的声音称为一个语音（voice），64 个立体声语音约为每秒 600 万个采样点。每个采样点做五次加法和乘法，大约是每秒 3000 万次运算。一个 CPU 核心可以做数十亿次。

### 按倍频程移动截止频率

设 `occ` 表示声音被遮挡的程度，从 0（空气畅通）到 1（厚混凝土）。最直观的想法是把截止频率从 20,000 Hz 按等间距线性移动到 400 Hz：`f_c = 20000 * (1 - occ) + 400 * occ`。但在 `occ = 0.5` 时，这给出 10,200 Hz。它只比 20,000 Hz 低了大约一个倍频程，你几乎听不出差别。几乎一半的倍频程都挤在最后十分之一的区间里，也就是 0.90 到 1.00 之间。

人对音高的感知是按倍频程来的，所以截止频率也应该按倍频程移动：

```text
f_c(occ) = f_max * pow(f_min / f_max, occ)
```

| 遮挡程度 `occ` | 线性等间距（Hz） | 按倍频程等间距（Hz） | 听感 |
| --- | --- | --- | --- |
| `0.00` | `20,000 Hz` | `20,000 Hz` | 直达声，不变 |
| `0.25` | `15,100 Hz`（听不出变化） | `7,521 Hz` | 最高频略微变弱 |
| `0.50` | `10,200 Hz`（几乎听不出闷） | `2,828 Hz` | 隔着木门或玻璃窗 |
| `0.75` | `5,300 Hz` | `1,064 Hz` | 隔着厚的内墙，或在拐角后面 |
| `1.00` | `400 Hz` | `400 Hz` | 隔着厚混凝土，只剩低音 |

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
当有东西挡在路上时，让声音变闷。墙挡住高音比挡住低音更多。

1. 根据被遮挡的程度，算出声音能通过的最高音调：路径畅通时是 20,000 Hz，被挡住时是 400 Hz。
2. 逐个采样点地处理声音，削弱高于这个音调的部分。
3. 在整个数据块的采样点上，一点一点地过渡到新的设置。突然变化会产生咔哒声。
```

---

## 穿墙与绕墙

从声源到听者的单条射线，在两种情况下会给出错误的结果：

1. 一根 15 cm 厚的灯柱挡住射线 2 帧。遮挡值从 0 跳到 1 再跳回 0，声音会短暂地发闷。
2. 一名守卫站在拐角后面，离一个敞开的门口 3 米。射线打在混凝土墙上，于是游戏把这个声音当作完全被挡住。实际上声音是从门口传过来的，而且你也正是从那个方向听到它的。

因此，Wwise Spatial Audio 这样的音频引擎会结合两条路径：

- 穿墙：向声源周围略有不同的几个点发出 1–5 条射线，在工作线程上计算，绝不能在音频线程上计算。路径上的每种材料都会削减一些音量。这些数值要靠耳朵来调。一个起点是：玻璃 4 dB，薄内墙（石膏板）12 dB，混凝土 32 dB。结果应在 100–200 ms 内逐渐变化，这样它才不会突然跳动。
- 绕墙：每扇门和窗户都是一个==门户==（portal），即声音可以从一个房间传到下一个房间的点。用 Dijkstra 算法之类的方法，找出从声源经过开放的门户到听者的最短路径。然后把它的长度 `d_path` 与直线距离 `d_direct` 进行比较：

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

绕行的路程越长、拐弯越急，声音就越闷。`kStretch` 是需要你调整的数字，下面的代码取 0.75。声音从最后一个门户的方向播放，并且仿佛它距离为 `d_path`，在这个例子中就是 7 m。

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
找出声音穿过门到达你耳朵的路径。

1. 房间是一张门的地图，每扇门都知道它通向哪些其他的门。
2. 从声源旁边的门开始。每次都从目前路程最短的门继续往下走。关着的门不让任何声音通过，半开的门则相当于更长的路程。
3. 把这条路径与穿过墙壁的直线进行比较。绕行得越远，声音就越闷。
4. 让声音从你面前的最后一扇门传来，因为你就是在那里听到它的。
5. 如果根本没有路径，那就只剩下穿墙的声音。
```

比较每条路径上损失的声音，使用损失较少的那一条，因为那是你听得最清楚的一条。在薄内墙后面，穿墙的路径可能更好；在混凝土后面，几乎总是敞开的门那条路径更好。

---

## 直达声与共享混响

不要给每个语音各自配一个混响。如果有 64 个语音，每个混响长 2 秒，CPU 就要把同一个房间计算 64 次。相反，混音器把每个语音拆成两部分。干声（dry）部分是直达声，湿声（wet）部分进入一个被许多语音共享的混响：

```text
Voice i (decoded PCM)
  ├──► [Direct Occlusion LPF + Gain] ──► [HRTF / Stereo Panner] ──► Dry Bus ──┐
  │                                                                           ├──► Master Out
  └──► [Obstruction Send Gain] ──► Shared Room Aux Bus (1 of 2–4 FDN Reverbs) ┘
```

在这张图中，PCM 指普通的采样数据，LPF 是低通滤波器。HRTF 是一种在耳机上给声音赋予方向感的滤波器。总线（bus）把送入它的声音加在一起，FDN 是一种常见的混响结构。

一根柱子和一扇关着的门，对这两部分的影响不同：

- 遮挡（obstruction）：声源和听者在同一个房间里，它们之间隔着一根混凝土柱子。干声部分会变小，并损失高频，例如取 `occ = 0.7`。湿声部分仍接近 100%，因为声音仍然会通过天花板和墙壁传到你这里。
- 封闭（occlusion）：声源在另一个房间，隔着一扇关着的门。两部分都会变闷。另一个房间的混响要穿过门才能传到你这里，所以它不会像你自己房间的混响那样包围你。

---

## 该混合多少个语音

在大规模战斗中，同时可能有 250–400 个声音在活动：子弹命中、弹壳落地、火焰、鸟鸣、远处的爆炸，以及语音对白。

音频线程按数据块混合它们。在 48 kHz 下，512 个采样点的数据块持续 10.67 ms，256 个采样点的数据块持续 5.33 ms。下一个数据块必须在当前数据块结束之前准备好。解码 300 个压缩声音并为每个声音定位，可能比这更久，那时玩家就会听到爆音和噼啪声。

所以游戏只混合固定数量的语音，通常是 32–64 个。它们称为物理语音（physical voice）。其他所有声音都成为==虚拟语音==（virtual voice）：游戏记录它们，但不混合它们。

- 每个声音每秒（50–100 次）都会得到一个可听度分数：
  `scoreDb = baseVolumeDb + priorityBiasDb - distanceAttenuationDb - occlusionLossDb`
- 得分最高的 64 个声音是物理语音，它们会被解码、滤波和混合。
- 其余的是虚拟语音。每个只需约 40 字节，不需要解码或滤波。每个数据块，游戏只需把它的播放位置向前推进：`playheadSample += blockSamples`。当玩家回到一个已经变成虚拟的声源附近时，它的声音会从循环中“本应”到达的位置继续。
- 已经是物理语音的，会额外获得 3 dB。没有这一点，两个同样响的声音每秒可能会互相顶替 100 次。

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
声音太多时，只播放最重要的那些，而其他声音不会丢失自己的位置。

1. 按声音的响度和重要性排序。正在播放的声音额外加 3 分贝，这样两个相似的声音就不会一直互相替换。
2. 按上限允许的数量，播放排在前面的那些。太轻而听不见的声音不播放。
3. 退出播放的声音会淡出，新加入的声音会淡入，这样就不会产生咔哒声。
4. 没有播放的声音只记录“现在本应播放到哪里”。它再次出现时，就从正确的位置接着播放。
```

---

## 常见错误

- 在音频线程上发射射线。这个线程必须等到物理系统空闲，就错过了 10.67 ms 的期限，声音就会噼啪作响。应该在工作线程上发射射线、搜索门户，每秒 10–30 次。把结果交给音频线程时不要加锁，例如用原子变量传递。
- 截止频率只在数据块之间变化。从 18 kHz 跳到 500 Hz 会产生一声“啪”。许多小跳变连在一起会听起来像拉链的声音，所以叫拉链噪声（zipper noise）。应像滤波器代码中的 `processBlock` 那样，在每个采样点上让数值略微变化。
- 一个语音中途被截断。另一个声音顶替它时，信号会在相邻两个采样点之间骤降到零，你会听到咔哒声。应先把旧的语音淡出，时长 5–10 ms（256–512 个采样点）。
- 把短促的声音做成虚拟语音。远处一个 0.3 秒的脚步声在还没有人能再听到它之前就已经结束了。这类声音在失去位置时应直接停止，虚拟语音只留给循环声、对白和音乐。
