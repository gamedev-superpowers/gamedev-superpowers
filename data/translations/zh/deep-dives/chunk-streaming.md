## 为什么大世界会卡顿、抖动

假设你要做一个 20 km × 20 km 的开放世界，却沿用了小关卡的两种做法：

1. 区块在主线程上加载。一个 8 MB、用 zlib 打包的区块，解压后约为 25 MB。一个 CPU 核心每秒大约只能解压 410 MB（见下表），所以光这一步就要约 60 ms。在 60 fps 下，玩家每跨入一个新区块，就会丢掉三到四帧。读文件、构建物理网格、创建对象和上传纹理还要再加上去。
2. 位置存在 `float32` 里。无论数值多大，这种数只有 24 位二进制有效位。离原点越远，大部分位都被整数部分占用，下一个可表示数之间的间隔就越粗。这个间隔叫做 1 ULP，它随 2 的幂次翻倍：`ULP(x) = 2^(floor(log2(|x|)) - 23)`。

| 离原点的距离 | `float32` 的最小步长 | 玩家看到的现象 |
| --- | --- | --- |
| `100 m` | `0.0076 mm` | 没有影响 |
| `1,000 m`（`1 km`） | `0.061 mm` | 没有影响 |
| `10,000 m`（`10 km`） | `0.98 mm`（`~1 mm`） | 阴影闪烁，墙上的薄贴花闪动 |
| `16,384 m`（`16.4 km`） | `1.95 mm`（`~2 mm`） | 第一人称武器抖动，静止的物体也在颤动 |
| `65,536 m`（`65.5 km`） | `7.81 mm`（`~8 mm`） | 角色以小跳跃的方式移动，碰撞出错 |
| `1,000,000 m`（`1,000 km`） | `6.25 cm` | 网格撕裂，没人能玩 |

没有加载界面的开放世界，用三部分来解决这个问题。文件在后台读取并解压，占用的内存是固定的。世界会整体平移，让玩家始终靠近原点。远处地面与近处地面之间的切换也被隐藏起来。

---

## 在后台加载

负责绘制的线程绝不能等待文件，也不能等待 GPU（`vkQueueWaitIdle`）。把加载拆成四个各自独立运行的阶段。每个阶段都有固定的上限，环形缓冲区把工作从一个阶段传给下一个阶段：

```text
主线程              I/O 线程 / DirectStorage          工作线程池（CPU 或 GPU）          传输队列
────────            ──────────────────────────        ────────────────────────       ──────────────
[提交请求] ──►  SPSC 环形缓冲区（64 个槽位）  ──►  异步读取（NVMe 3-7 GB/s）
                                                               │
                                                               ▼
                                                    解压到固定 64 MB 的
                                                    暂存环形缓冲区（LZ4 / GDeflate）
                                                               │
                                                               ▼
[提交切换] ◄──  栅栏已发出信号（<0.1 ms）   ◄──  异步 DMA 复制队列 -> VRAM
```

### 解压比读取慢

选择压缩格式时，既要看它能让文件变多小，也要看它解压有多快。这些数字来自 LZ4 项目自己的基准测试。它们针对单个 CPU 核心，计算的是解压后的字节数：

| 格式 | 压缩比 | 单核解压速度 | 适用场景 |
| --- | --- | --- | --- |
| `zlib` / `deflate`，级别 6 | `3.1×` | 约 `410 MB/s` | 下载和补丁，不适合流式加载 |
| `Zstd`，级别 1 | `2.9×` | 约 `1,570 MB/s` | 折中方案，适合有几个核心空闲时 |
| `LZ4` | `2.1×` | 约 `5,060 MB/s` | 高速硬盘，或 CPU 繁忙时 |

你的数据和你的处理器会给出不同的数字，所以要实际测量。但表格仍然说明了问题：PS5 的硬盘读取速度是 5.5 GB/s，如果这些数据用 Zstd 打包，就需要大约十个核心来解压（5.5 × 2.9 ÷ 1.57）。

用普通的文件读取方式时，区块要从硬盘进入内存，经过 CPU 解压，再进入暂存缓冲区，最后送到 GPU。主机有额外的硬件负责解压。在 Windows 上，DirectStorage 可以在 GPU 上完成解压，使用的格式是 GDeflate。它把文件切成 64 KB 的块，由着色器核心并行解压，CPU 则可以留给游戏。

### 两个线程之间的环形缓冲区

主线程放入请求，I/O 线程取出请求。只有一个线程写、只有一个线程读，所以这个缓冲区不需要锁。这种队列叫做 SPSC，即单生产者单消费者（single producer single consumer）：

```cpp
#include <atomic>
#include <cstdint>

// 只能存放 CapacityPow2 - 1 个元素：留一个空槽，才能区分“满”和“空”。
template <typename T, uint32_t CapacityPow2>
class SpscRingBuffer {
    static_assert((CapacityPow2 & (CapacityPow2 - 1)) == 0, "Capacity must be power of 2");
    static constexpr uint32_t MASK = CapacityPow2 - 1;

    alignas(64) std::atomic<uint32_t> head{0}; // 由生产者（主线程）写入
    alignas(64) std::atomic<uint32_t> tail{0}; // 由消费者（I/O 线程）写入
    T slots[CapacityPow2]{};

public:
    bool tryPush(const T& item) {
        uint32_t h = head.load(std::memory_order_relaxed);
        uint32_t next = (h + 1) & MASK;
        if (next == tail.load(std::memory_order_acquire)) return false; // 已满
        slots[h] = item;
        head.store(next, std::memory_order_release);
        return true;
    }

    bool tryPop(T& outItem) {
        uint32_t t = tail.load(std::memory_order_relaxed);
        if (t == head.load(std::memory_order_acquire)) return false; // 为空
        outItem = slots[t];
        tail.store((t + 1) & MASK, std::memory_order_release);
        return true;
    }
};
```
```plain
一个信箱，主线程把请求留在这里，给加载世界片段的线程。双方都不必等对方。

1. 信箱是一个环。主线程只移动写入端，加载线程只移动读取端。
2. 两端在内存中至少相隔 64 字节。如果它们挨得太近，CPU 核心就会不断抢走彼此正在使用的同一块内存。
3. 提交请求时，先检查是否有空位，写下请求，然后移动写入端。取出请求时，先检查是否有请求，读取它，然后移动读取端。
4. 总有一个位置保持为空。没有它，满的环和空的环看起来就一样了。
```

> [!IMPORTANT] 给暂存内存一个固定大小
> 暂存缓冲区只在游戏启动时分配一次。常见大小是 `64–128 MB`，CPU 可以写、GPU 可以读。玩家可能会很快跑进一座密集的城市，而 GPU 复制数据的速度跟不上。缓冲区满了，就等一等再开始下一次读取。如果改成每次都分配更多内存，游戏迟早会耗尽内存。

---

## 让玩家保持在原点附近

如果一切都用 `float64` 存储，步长就足够小了。但消费级 GPU 上的着色器运行 `float64` 比 `float32` 慢 16 到 64 倍，而物理引擎为了速度通常用 `float32` 计算。先查清你的引擎已经做了什么。Unreal 5 用 64 位存储世界坐标（Large World Coordinates），Godot 可以编译成双精度版本，Jolt 也有可选的双精度模式。

如果你的引擎什么都没做，就用 64 位存储真实位置（`double3`，或者 `int32_t sector + float3 local`），并让所有物理和绘制都保持在 `(0, 0, 0)` 附近。这分两部分：

1. ==浮动原点（floating origin）==，用于物理和游戏对象。用 64 位保存一个 `WorldOrigin`。玩家离本地的 `(0, 0, 0)` 太远时，比如 `2,048 m`，就用 `WorldOrigin += delta` 把它移动回来。在同一帧里，从每个活动刚体、粒子发射器、路径点和已加载的区块中减去 `delta`。在 `2,048 m` 以内，`float32` 的步长是 `0.12 mm` 或更小。
2. ==相机相对渲染（camera-relative rendering）==，用于 GPU。在 CPU 上用 `double` 计算每个物体相对相机的位置：`relPos = objWorldPos - cameraWorldPos`。只把结果转换成 `float32`。这样，相机附近的所有数值都很小，即使在一个跨度达一亿公里的太阳系里，误差也保持在一毫米以下。

```cpp
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3f { float x, y, z; };
struct Vec3d { double x, y, z; };

// 扇区加局部偏移：处处的步长都小于十分之一毫米
struct WorldCoord {
    static constexpr double SECTOR_SIZE = 1024.0;
    int64_t sx = 0, sy = 0, sz = 0; // 扇区索引
    Vec3f   local{0.0f, 0.0f, 0.0f}; // 始终保持在 [-512, +512] 附近

    void normalize() {
        auto fixAxis = [](int64_t& s, float& l) {
            double shift = std::floor((static_cast<double>(l) + SECTOR_SIZE * 0.5) / SECTOR_SIZE);
            if (shift != 0.0) {
                s += static_cast<int64_t>(shift);
                l -= static_cast<float>(shift * SECTOR_SIZE);
            }
        };
        fixAxis(sx, local.x);
        fixAxis(sy, local.y);
        fixAxis(sz, local.z);
    }

    // 精确的、相对相机的 float32 向量（可安全用于 GPU uniform 和着色器）。
    Vec3f relativeTo(const WorldCoord& origin) const {
        double dx = static_cast<double>(sx - origin.sx) * SECTOR_SIZE + (local.x - origin.local.x);
        double dy = static_cast<double>(sy - origin.sy) * SECTOR_SIZE + (local.y - origin.local.y);
        double dz = static_cast<double>(sz - origin.sz) * SECTOR_SIZE + (local.z - origin.local.z);
        return { static_cast<float>(dx), static_cast<float>(dy), static_cast<float>(dz) };
    }
};

struct ActiveEntity {
    Vec3f localPos; // 当前物理/渲染原点内的 float32 坐标
};

class FloatingOrigin {
public:
    static constexpr float REBASE_THRESHOLD = 2048.0f; // 让 float32 的 ULP 保持在 0.12 mm 或以下
    WorldCoord origin{};

    // 每帧在物理步进之前调用一次；把一切移回 (0, 0, 0) 附近。
    bool rebaseIfNeeded(Vec3f& playerLocalPos, std::vector<ActiveEntity>& entities) {
        float distSq = playerLocalPos.x * playerLocalPos.x
                     + playerLocalPos.y * playerLocalPos.y
                     + playerLocalPos.z * playerLocalPos.z;
        if (distSq < REBASE_THRESHOLD * REBASE_THRESHOLD) return false;

        // 把平移量取为整米（或精确的扇区倍数），避免舍入误差累积。
        Vec3f shift{
            std::round(playerLocalPos.x),
            std::round(playerLocalPos.y),
            std::round(playerLocalPos.z)
        };

        origin.local.x += shift.x;
        origin.local.y += shift.y;
        origin.local.z += shift.z;
        origin.normalize();

        playerLocalPos.x -= shift.x;
        playerLocalPos.y -= shift.y;
        playerLocalPos.z -= shift.z;

        for (auto& e : entities) {
            e.localPos.x -= shift.x;
            e.localPos.y -= shift.y;
            e.localPos.z -= shift.z;
        }
        return true; // 调用者还必须平移物理宽相（broadphase）、粒子池和音频监听器
    }
};
```
```plain
让远离地图中心的东西保持稳定。随着数值变大，可表示的精度会变粗。在 100 km 处，最小步长是 8 mm，角色就开始抖动。

1. 把一个位置存成块编号加上块内的距离。每块宽 1,024 米。距离本身很小，所以能保持精确。
2. 游戏本身在零点附近运行。玩家离它 2,048 米时，把玩家的位置取整到整米。
3. 从玩家和其他所有活动对象的位置中减去这个量，并把它加到保存的原点上。什么都没有真正移动，但所有数字又变小了。
4. 物理、粒子和声音也必须跟着平移。代码会告诉调用者什么时候需要这样做。
```

---

## 用近处的地面替换远处的地面

从远处看，整个区块被画成一个简单的网格。这叫做 HLOD，即分层细节层级（hierarchical level of detail）。玩家走近时，完整的区块会取代它。这里常出两个问题：地面明显地突变，或者玩家穿过地板掉下去。

### 1. 两个距离：一个用来加载，一个用来卸载

如果只用一个限制，写成 `if (dist < 600 m) load(); else unload();`，那么玩家在 `599.9 m` 和 `600.1 m` 之间来回走动时，同一个区块就会被反复加载和卸载。把卸载的距离放大 `15%–25%`。这段间隔叫做 ==滞回（hysteresis）==：

```cpp
enum class ChunkState : uint8_t { Unloaded, LoadingIO, Decompressing, UploadingGPU, Ready };

struct ChunkRecord {
    int32_t    cx, cz;
    ChunkState state = ChunkState::Unloaded;
    float      fadeAlpha = 0.0f; // 0 = 只显示 HLOD 代理，1 = 只显示完整区块
    bool       hasPhysicsCollider = false;
};

// 滞回状态机：600 m 处加载，超过 740 m 才卸载。
void updateChunkStreaming(ChunkRecord& chunk, float distToPlayer, float dt) {
    constexpr float LOAD_RADIUS   = 600.0f;
    constexpr float UNLOAD_RADIUS = 740.0f; // 140 m 的滞回带可以防止反复抖动

    if (chunk.state == ChunkState::Unloaded && distToPlayer < LOAD_RADIUS) {
        chunk.state = ChunkState::LoadingIO; // 放入 SpscRingBuffer
    } else if (chunk.state == ChunkState::Ready && distToPlayer > UNLOAD_RADIUS) {
        // 只有淡出之后才卸载；安全地释放 GPU 缓冲区和物理 BVH。
        chunk.fadeAlpha = std::max(0.0f, chunk.fadeAlpha - dt * 3.0f);
        if (chunk.fadeAlpha <= 0.0f) {
            chunk.state = ChunkState::Unloaded;
            chunk.hasPhysicsCollider = false;
        }
    } else if (chunk.state == ChunkState::Ready && chunk.fadeAlpha < 1.0f) {
        chunk.fadeAlpha = std::min(1.0f, chunk.fadeAlpha + dt * 3.0f);
    }
}
```
```plain
决定世界的一块何时加载，何时离开。

1. 还不存在的一块，在玩家进入 600 米范围内时就会被请求。
2. 只有玩家超过 740 米远时，它才会离开。没有这段差距的话，一个在分界线上来回走动的人，会把同一块反复加载、再卸载。
3. 新加载的一块在三分之一秒内淡入，代替单纯按距离切换的简单做法。
4. 要离开的一块先淡出。只有这时，它才失去碰撞和占用的内存。
```

### 2. 隐藏切换过程

不要在单帧之内从一个网格切换到另一个。

- 两者同时绘制 `0.3 s`：远处的网格使用 `alpha = 1 - fadeAlpha`，新区块使用 `alpha = fadeAlpha`。真正的透明需要排序，所以改为丢弃单个像素：`if (fadeAlpha < bayer4x4(gl_FragCoord.xy)) discard;`。这种做法叫做抖动（dithering），图案可以用 Bayer 4×4 矩阵，也可以用交错梯度噪声（interleaved gradient noise）。时间性抗锯齿（TAA）会混合多帧，把图案变成柔和的渐变。
- 在地形上，相邻区块沿共享边缘的顶点数可能不同，它们之间会出现裂缝。在顶点着色器里，把较细一侧边缘的顶点移到较粗一侧的位置，这叫做几何变形（geomorphing）。或者从每条边缘垂下一条三角形带，也就是裙边（skirt）。

### 3. 绝不能没有地面

以 `70 m/s`（`252 km/h`）行驶的跑车，要在 `1.8 秒` 内穿过一个 `128 m` 的区块。如果碰撞数据比画面来得晚，车就会穿过地面掉下去。

- 先加载碰撞数据，然后再加载其他内容。在玩家周围保留一圈约 `250 m` 的范围，并在行进方向上延伸得更远。碰撞的搜索树（BVH）应当随游戏一起构建，这样加载它几乎只是复制。
- 先添加新的碰撞体，确认一切仍然贴着地面，然后才移除粗略的那个。
- 当硬盘太慢时，比如传送之后，就在尚未加载的地面边缘冻结移动中的对象。短暂的淡出或减速也可以。所有这些做法都比穿过世界掉下去要好。

---

## 常见错误

- 远处的东西仍然保存在局部的 `float32` 位置中。每次原点平移都会把它们推得更远，它们的位置就会永久丢失有效位。凡是未加载的东西都应存成 `WorldCoord`，重新加载时再转换回来。
- 只平移了网格。拖尾、布料和物理宽相（它是粗略的第一轮接触搜索）很容易被忘掉。使用旧原点时，一条带子会在一帧里横跨天空 2 km，物理还会找到根本不存在的接触。应在同一帧内，向每个存储位置的系统发送一个 `onOriginRebased(shift)` 事件。
- 碰撞数据在游戏运行时才构建。玩家的机器于是重复做本可以在构建时完成的工作。应把算好的树与网格一起保存，加载时几乎只是复制。
- 着色器使用 `float64`。如果位置是 `dvec3`，顶点计算在消费级 GPU 上会慢 16 到 64 倍。应在 CPU 上用 `double` 减去 `cameraPos`，然后把相对相机的 `float32` 矩阵发给 GPU。
- GPU 内存释放得太早。区块越过 `UNLOAD_RADIUS` 时，GPU 可能还在绘制它最后一两帧。此时释放它的缓冲区会导致 GPU 崩溃（`VK_ERROR_DEVICE_LOST`）。应把它们放进一个列表，等过了 `MAX_FRAMES_IN_FLIGHT`（通常为 2 到 3 帧）后再释放。
