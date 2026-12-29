## 声音比命中慢半拍

玩家按下按键，鼓点本该在同一瞬间响起。但在按键和扬声器之间，隔着输入系统、游戏帧、音频混音器、一串 ==音频缓冲区（audio buffers）==，以及设备自身的硬件。Android 官方指南要求设备的输入加输出总延迟控制在 20 ms 以内，并指出音乐人通常需要 10 ms。

游戏能掌控的最大一块，就是缓冲区队列。队列越短，延迟越低，但声音爆音的风险也越高。剩下的延迟去不掉，所以音游必须提前把它算进设计里。

---

## 毫秒都花在了哪里

音频设备不会一次只取一个采样，而是每隔固定时间调用程序的一个函数——音频回调（audio callback），要一整块帧（frame）。一帧包含每个声道各一个采样。单个缓冲区覆盖的时间是：

```text
buffer time = frames per buffer / sample rate

  64 / 48000 = 1.33 ms
 128 / 48000 = 2.67 ms
 256 / 48000 = 5.33 ms
 512 / 48000 = 10.67 ms
1024 / 44100 = 23.2 ms
```

输出端通常不止一个缓冲区：硬件正在播放的一个、下一个待播的，往往还有一个作为安全余量。三个 256 帧的缓冲区，光队列本身就加了 3 × 5.33 ≈ 16 ms。游戏自己也会加延迟，因为声音是在读取输入后的那一帧里触发的：60 fps 下最多 16.7 ms。接着声音还要经过操作系统的混音器、数模转换器，有时还有蓝牙。哪怕在一台不错的机器上，总延迟也很容易达到 40–60 ms。

| 环节 | 常见耗时 | 谁来控制 |
| --- | --- | --- |
| 输入到游戏逻辑 | 0–16.7 ms（一帧） | 游戏 |
| 游戏逻辑到音频线程 | 0–1 个缓冲区 | 游戏和引擎 |
| 输出缓冲区队列 | 2–4 个缓冲区 | 引擎、API、设备 |
| 设备与操作系统路径 | 2–30 ms；蓝牙常见 100–200 ms | 设备 |

蓝牙耳机是最慢的情况。声音会被压缩、无线传输、再次缓冲，这一步花的时间比前面所有环节加起来还长。游戏里怎么调缓冲区都改不了这件事，所以音游都会提供延迟校准界面。

---

## 缓冲区越小，欠载越多

缓冲区越小，音频线程填满下一个缓冲区的时间就越紧。只要回调迟到一次，设备就没东西可播，只能播静音或者重复旧数据，玩家听到的就是一声“咔哒”或噼啪爆音。这叫做 ==欠载（underrun）==，也叫 xrun 或 glitch。

回调迟到要么是因为活干得太久，要么是因为线程在等别的东西。同时避开这两点的代码叫做实时安全（real-time safe），它遵守四条铁律：

- 绝不在回调里分配或释放内存。内存分配器可能会加锁。
- 绝不获取另一个线程可能持有的锁（mutex）。调度器随时可能把那个线程挂起。
- 绝不读文件、连网络、写日志，或做任何可能阻塞的事。
- 让每次回调的工作量大致稳定。比如不要每 10 秒重建一次混响。

游戏线程和音频线程之间通过 ==无锁队列（lock-free queue）== 通信。游戏往里塞命令，比如“在第 48,000,123 个采样以 0.8 音量播放声音 12”，回调在每个缓冲区开头把命令取出来。单生产者（游戏）单消费者（回调）的环形缓冲区就够了：

```cpp
#include <atomic>
#include <cstddef>

template <typename T, size_t N>          // N 必须是 2 的幂
class SpscQueue {
    T items[N];
    std::atomic<size_t> head{0};         // 由消费者（音频线程）写入
    std::atomic<size_t> tail{0};         // 由生产者（游戏线程）写入
public:
    bool push(const T& v) {              // 游戏线程
        size_t t = tail.load(std::memory_order_relaxed);
        if (t - head.load(std::memory_order_acquire) == N) return false;  // 已满
        items[t & (N - 1)] = v;
        tail.store(t + 1, std::memory_order_release);
        return true;
    }
    bool pop(T& out) {                   // 音频线程
        size_t h = head.load(std::memory_order_relaxed);
        if (h == tail.load(std::memory_order_acquire)) return false;      // 为空
        out = items[h & (N - 1)];
        head.store(h + 1, std::memory_order_release);
        return true;
    }
};
```
```plain
游戏线程和音频线程之间的信箱。音频线程绝对不能等，因为缓冲区只要晚到就会爆音，人人都能听见。所以这里不加锁。

1. 信箱是一个固定格数的圆环。游戏只移动写端，音频线程只移动读端，两边绝不改同一个变量。
2. 发送时，游戏先确认有空位，放好消息，最后再移动写端。另一边绝不会读到写了一半的消息。
3. 接收时，音频线程确认有消息，拷贝出来，再移动读端。
4. 满了或空了都立刻返回“不行”，谁也不等。
```

队列满时，游戏直接丢弃命令或下一帧再试，绝不阻塞等待。声部（voice）和采样数据都提前分配好，回调里只管混音。

---

## 权衡关系的模型

下面这段 Python 模型展示了在繁忙机器上盲目缩小缓冲区会发生什么。每次回调都需要一点处理时间，调度器偶尔还会把线程拖慢。只要排队的声音在迟到的回调完成前播完，就会发生一次欠载。

```python
import random

def run(frames, buffers, rate=48000, seconds=60, work_ms=1.0, jitter_ms=3.0, spike_every=200, spike_ms=8.0):
    random.seed(1)
    period = frames / rate * 1000.0          # 每个缓冲区包含的音频毫秒数
    latency = period * buffers               # 输出队列延迟
    ahead = latency                          # 排在硬件前面的音频毫秒数
    underruns = 0
    for i in range(int(seconds * 1000 / period)):
        cost = work_ms + random.random() * jitter_ms
        if i % spike_every == 0:
            cost += spike_ms                 # 缺页异常、GC 或核心繁忙
        ahead -= cost                        # 我们干活时硬件仍在继续播放
        if ahead < 0:
            underruns += 1
            ahead = 0
        ahead = min(latency, ahead + period) # 新填好的缓冲区加入队列
    return latency, underruns

for frames, buffers in [(64, 2), (128, 2), (256, 2), (256, 3), (512, 2)]:
    lat, bad = run(frames, buffers)
    print(f"{frames:4d} frames x {buffers}: {lat:5.1f} ms, {bad:4d} underruns per minute")
```
```plain
测试不同大小的缓冲区会让声音断多少次。它模拟播放一分钟音频，电脑偶尔会卡一下。

1. 算出单个缓冲区能装多少声音，以及全部加起来有多少。总和就是玩家听到的延迟。
2. 每个缓冲区随机花 1 到 4 ms 处理。每 200 个缓冲区遇到一次卡顿，多花 8 ms。
3. 电脑干活的时候，扬声器一直在消耗队列。队列见底就记一次断音。
4. 跑完五种规格，把延迟和断音次数并排打出来。
```

```text
  64 frames x 2:   2.7 ms, 39628 underruns per minute
 128 frames x 2:   5.3 ms, 2053 underruns per minute
 256 frames x 2:  10.7 ms,   26 underruns per minute
 256 frames x 3:  16.0 ms,    0 underruns per minute
 512 frames x 2:  21.3 ms,    0 underruns per minute
```

模型里的耗时是编的，真机数字会不同，但规律一致：低于某个尺寸后欠载会陡增，而多加第三个缓冲区带来的延迟往往比把缓冲区翻倍更小。这里 3 个 256 帧缓冲区是 16.0 ms，2 个 512 帧缓冲区是 21.3 ms，两者都没有欠载。

要测真实回调的**最长**耗时，因为平均值会把迟到的那几次藏起来。然后选在最坏情况下仍有余量的最小队列。

---

## 各平台注意事项

- Android：设备会报告原生采样率和 burst size（硬件一次取走的帧数，常见 96–512）。用原生采样率可以免去重采样；把缓冲区大小设为 burst 的整数倍，回调就会按规律到达。Google 的 Oboe 库会在支持的设备上打开低延迟 AAudio 流，游戏还可以在运行时监控欠载次数来动态调整缓冲区。
- iOS：`AVAudioSession.setPreferredIOBufferDuration` 可以请求缓冲区时长，例如 0.005 s。系统可能会给别的值，之后要读 `ioBufferDuration` 确认。
- Web：用 `latencyHint: "interactive"` 创建 `AudioContext` 会请求最小的安全缓冲区。`baseLatency` 报告上下文自身的处理延迟，`outputLatency` 估算到扬声器的延迟，但并非所有浏览器都同时支持两者。
- 桌面端：WASAPI 独占模式、ASIO 和 CoreAudio 可以做到几毫秒。但游戏通常与其他应用共享输出模式，因此会叠加系统混音器的缓冲。

---

## 在音频时钟上排程

总有一部分延迟去不掉。音游的做法是让它保持恒定，再把它减掉，主要靠两条规则：

1. 用音频时钟排程声音，不要用游戏时钟。音频时钟是硬件当前的采样位置，也是玩家唯一能听到的时钟。在 Web Audio 里用 `source.start(when)`，或在引擎 API 里指定采样偏移，就能让声音在未来的精确采样点起播。哪怕游戏帧卡了一下，节拍依然准。
2. 判定按键同样用音频时钟，并扣掉测出的延迟。玩家听到音符比游戏排程的时间晚，所以游戏把输出延迟和输入延迟加到音符时间上，再拿玩家按下的时刻和它比。

```js
const ctx = new AudioContext({ latencyHint: "interactive" });
const beat = 60 / 120;                       // 120 BPM
let next = ctx.currentTime + 0.1;
function schedule() {                         // 用定时器每 ~25 ms 调一次
  while (next < ctx.currentTime + 0.1) {      // 始终提前排好未来 100 ms
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.start(next);
    osc.stop(next + 0.03);
    next += beat;
  }
}
const offset = () => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
function judge(pressTime, noteTime, calibration) {
  return pressTime - (noteTime + offset() + calibration);  // 负数偏早，正数偏晚（秒）
}
```
```plain
浏览器里的节拍器，外加一个公平的音游判定器。

1. 浏览器的定时器不准，所以定时器不直接发声。每 25 ms 左右，它把未来十分之一秒里的节拍连同精确时间交给音频系统，由音频系统按自己的时钟播放。
2. 声音离开设备需要时间，所以玩家听到节拍比程序触发得晚。浏览器可以告诉你晚了多少。
3. 判定按键时，拿它和玩家真正听到音符的时刻对比：音符时间 + 系统延迟 + 玩家手动校准的偏移。
```

校准界面播放节拍声，让玩家跟着敲。平均误差就是系统没报出来的那部分延迟，对蓝牙耳机同样有效。

---

## 容易出什么问题

- 只有发行版或者某一台手机上爆音。回调本来就贴着死线跑，后台应用或 CPU 降频把它推过了界。在真机上记录欠载次数和最长回调耗时。
- 声音忽早忽晚。它们都在下一个缓冲区开头才响，而不是在精确采样点响，时间误差最多差一整个缓冲区。用采样偏移来排程。
- 播几分钟都正常，突然“咔”一声。回调里肯定有地方在写日志、分配内存或者等待。把所有可能阻塞的操作清干净，再用 Perfetto 或 Instruments 复查。
- 所有设备用同一个缓冲区大小。不同硬件需要的大小不同。像 Oboe 的示例那样，从小开始，遇到欠载就逐步放大。

---

## 什么时候该用，什么时候不该用

- 音游、音乐游戏和乐器应用要用小缓冲区和音频时钟；格斗和动作游戏在“命中瞬间必须出声”时也需要；VR 同样需要，因为声音必须紧跟头部转动。
- 以背景音效为主的游戏、过场动画，以及弱性能设备上，保持更大的缓冲区更稳妥。玩家更容易原谅晚了 20 ms 的爆炸声，却很难忍受爆音。

---

## 参考资料

- Android Open Source Project, *Contributors to audio latency*: https://source.android.com/docs/core/audio/latency/contrib
- Android Developers, *Audio latency*: https://developer.android.com/ndk/guides/audio/audio-latency
- Google, *Oboe*: https://github.com/google/oboe
- Apple, *preferredIOBufferDuration*: https://developer.apple.com/documentation/avfaudio/avaudiosession/preferredioBufferDuration
- MDN, *AudioContext.outputLatency*: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency
- Ross Bencina, *Real-time audio programming 101: time waits for nothing*: http://www.rossbencina.com/code/real-time-audio-programming-101-time-waits-for-nothing
