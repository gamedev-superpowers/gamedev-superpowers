## Why large worlds stutter and shake

Say you build an open world of 20 km × 20 km with two habits from smaller levels:

1. Chunks load on the main thread. A chunk of 8 MB, packed with zlib, unpacks to about 25 MB. One processor core unpacks roughly 410 MB a second (see the table below), so this step alone takes about 60 ms. That is three to four missed frames at 60 fps, each time the player crosses into another chunk. Reading the file, building physics meshes, creating objects and uploading textures come on top.
2. Positions are stored in `float32`. Such a number has 24 binary digits, no matter how large it is. Far from zero, most of them are needed for the large part, so ==the step to the next possible number gets coarser==. This step is called 1 ULP, and it doubles with every power of two: `ULP(x) = 2^(floor(log2(|x|)) - 23)`.

| Distance from the origin | Smallest step of a `float32` | What you see |
| --- | --- | --- |
| `100 m` | `0.0076 mm` | Nothing |
| `1,000 m` (`1 km`) | `0.061 mm` | Nothing |
| `10,000 m` (`10 km`) | `0.98 mm` (`~1 mm`) | Shadows shimmer, and thin decals on walls flicker |
| `16,384 m` (`16.4 km`) | `1.95 mm` (`~2 mm`) | The weapon in first person shakes, and objects that lie still vibrate |
| `65,536 m` (`65.5 km`) | `7.81 mm` (`~8 mm`) | Characters move in small jumps, and collisions go wrong |
| `1,000,000 m` (`1,000 km`) | `6.25 cm` | Meshes tear apart, and nobody can play |

Open worlds without loading screens solve this in three parts. Files are read and unpacked in the background, with a fixed amount of memory. The world is shifted so that the player stays near the origin. And the swap between far land and near land is hidden.

---

## Loading in the background

==The thread that draws must never wait== for a file or for the GPU (`vkQueueWaitIdle`). Split the loading into four stages that run on their own. Each has a fixed limit, and ring buffers pass the work from one to the next:

```text
Main Thread         I/O Thread / DirectStorage        Worker Pool (CPU or GPU)       Transfer Queue
────────────        ──────────────────────────        ────────────────────────       ──────────────
[Enqueue Req] ──►  SPSC Ring Buffer (64 slots)  ──►  Async Read (NVMe 3-7 GB/s)
                                                               │
                                                               ▼
                                                    Decompress into fixed 64 MB
                                                    Staging Ring (LZ4 / GDeflate)
                                                               │
                                                               ▼
[Commit Swap] ◄──  Fence Signaled (<0.1 ms)   ◄──  Async DMA Copy Queue -> VRAM
```

### Unpacking is slower than reading

Choose a compression format by how fast it unpacks, as well as by how small it makes the files. These figures come from the LZ4 project's own benchmark. They are for one processor core and count unpacked bytes:

| Format | Ratio | Unpacking, one core | Good for |
| --- | --- | --- | --- |
| `zlib` / `deflate`, level 6 | `3.1×` | about `410 MB/s` | Downloads and patches, not streaming |
| `Zstd`, level 1 | `2.9×` | about `1,570 MB/s` | A balance, when a few cores are free |
| `LZ4` | `2.1×` | about `5,060 MB/s` | Fast drives, or a busy processor |

Your data and your processor will give other numbers, so measure. The table still shows the problem. The drive of a PS5 reads 5.5 GB/s, and if that data were packed with Zstd, about ten cores would have to unpack it (5.5 × 2.9 ÷ 1.57).

With ordinary file reads, a chunk goes from the drive into memory, through the processor to be unpacked, into a staging buffer and then to the GPU. Consoles have extra hardware for the unpacking. On Windows, DirectStorage can do it on the GPU, with a format called GDeflate. It cuts a file into tiles of 64 KB that the shader cores unpack side by side, and the processor stays free for the game.

### A ring buffer between two threads

The main thread puts requests in, and the I/O thread takes them out. Only one thread writes and only one reads, so the buffer needs no lock. Such a queue is called SPSC, for single producer and single consumer:

```cpp
#include <atomic>
#include <cstdint>

// Holds CapacityPow2 - 1 items: one slot stays empty to tell full from empty.
template <typename T, uint32_t CapacityPow2>
class SpscRingBuffer {
    static_assert((CapacityPow2 & (CapacityPow2 - 1)) == 0, "Capacity must be power of 2");
    static constexpr uint32_t MASK = CapacityPow2 - 1;

    alignas(64) std::atomic<uint32_t> head{0}; // Written by producer (main thread)
    alignas(64) std::atomic<uint32_t> tail{0}; // Written by consumer (I/O thread)
    T slots[CapacityPow2]{};

public:
    bool tryPush(const T& item) {
        uint32_t h = head.load(std::memory_order_relaxed);
        uint32_t next = (h + 1) & MASK;
        if (next == tail.load(std::memory_order_acquire)) return false; // Full
        slots[h] = item;
        head.store(next, std::memory_order_release);
        return true;
    }

    bool tryPop(T& outItem) {
        uint32_t t = tail.load(std::memory_order_relaxed);
        if (t == head.load(std::memory_order_acquire)) return false; // Empty
        outItem = slots[t];
        tail.store((t + 1) & MASK, std::memory_order_release);
        return true;
    }
};
```
```plain
A mailbox in which the main thread leaves requests for the thread that loads pieces of the world. Neither has to wait for the other.

1. The mailbox is a ring. The main thread moves only the writing end, and the loading thread only the reading end.
2. The two ends lie at least 64 bytes apart in memory. If they were neighbors, the processor cores would keep taking the same piece of memory away from each other.
3. To ask, check for room, write the request down, then move the writing end. To take a request, check that there is one, read it, then move the reading end.
4. One place always stays empty. Without it, a full ring and an empty one would look the same.
```

> [!IMPORTANT] Give the staging memory a fixed size
> Allocate the staging buffer once, when the game starts. A usual size is `64–128 MB` of memory that the processor can write and the GPU can read. A player may run into a dense city faster than the GPU can copy. When the buffer is full, wait before you start the next read. If you allocate more memory each time instead, the game can run out of it.

---

## Keeping the player near the origin

Storing everything in `float64` would make the steps small enough. But shaders on consumer GPUs run it 16 to 64 times slower than `float32`, and physics engines usually compute in `float32` for speed. Check first what your engine already does. Unreal 5 stores world positions in 64 bits (Large World Coordinates), Godot can be compiled for double precision, and Jolt has an optional mode for it.

If yours does nothing, store the true position in 64 bits (`double3`, or `int32_t sector + float3 local`), and keep all physics and drawing near `(0, 0, 0)`. This has two parts:

1. ==Floating origin==, for physics and game objects. Keep a `WorldOrigin` in 64 bits. When the player gets too far from the local `(0, 0, 0)`, for example `2,048 m`, shift it with `WorldOrigin += delta`. In the same frame, subtract `delta` from every active body, particle emitter, waypoint and loaded chunk. Up to `2,048 m`, the steps of a `float32` are `0.12 mm` or smaller.
2. ==Camera-relative rendering==, for the GPU. On the processor, compute in `double` where an object is relative to the camera: `relPos = objWorldPos - cameraWorldPos`. Turn only the result into a `float32`. Everything near the camera then has small numbers, and the error stays below a millimeter, even in a solar system 100 million kilometers across.

```cpp
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3f { float x, y, z; };
struct Vec3d { double x, y, z; };

// Sector plus local offset: steps below a tenth of a millimeter, everywhere
struct WorldCoord {
    static constexpr double SECTOR_SIZE = 1024.0;
    int64_t sx = 0, sy = 0, sz = 0; // Sector index
    Vec3f   local{0.0f, 0.0f, 0.0f}; // Always kept near [-512, +512]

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

    // Exact camera-relative float32 vector (safe for GPU uniforms & shaders).
    Vec3f relativeTo(const WorldCoord& origin) const {
        double dx = static_cast<double>(sx - origin.sx) * SECTOR_SIZE + (local.x - origin.local.x);
        double dy = static_cast<double>(sy - origin.sy) * SECTOR_SIZE + (local.y - origin.local.y);
        double dz = static_cast<double>(sz - origin.sz) * SECTOR_SIZE + (local.z - origin.local.z);
        return { static_cast<float>(dx), static_cast<float>(dy), static_cast<float>(dz) };
    }
};

struct ActiveEntity {
    Vec3f localPos; // Float32 coordinate inside current physics/render origin
};

class FloatingOrigin {
public:
    static constexpr float REBASE_THRESHOLD = 2048.0f; // Keeps float32 ULP at or below 0.12 mm
    WorldCoord origin{};

    // Call once per frame before physics step; shifts everything back near (0, 0, 0).
    bool rebaseIfNeeded(Vec3f& playerLocalPos, std::vector<ActiveEntity>& entities) {
        float distSq = playerLocalPos.x * playerLocalPos.x
                     + playerLocalPos.y * playerLocalPos.y
                     + playerLocalPos.z * playerLocalPos.z;
        if (distSq < REBASE_THRESHOLD * REBASE_THRESHOLD) return false;

        // Snap shift to whole meters (or exact sector multiples) to avoid rounding drift.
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
        return true; // The caller must also shift the physics broadphase, particle pools and audio listener
    }
};
```
```plain
Keeps things steady far away from the middle of the map. The numbers a game uses get coarser as they grow. At 100 km, the smallest possible step is 8 mm, and a character starts to shake.

1. Store a place as the number of a block, each 1,024 meters wide, plus the distance inside that block. The distance stays small, so it stays exact.
2. The game itself runs close to zero. When the player gets 2,048 meters away from it, round the player's position to whole meters.
3. Take that amount away from the player and from everything else that is active, and add it to the stored origin. Nothing has moved, but all numbers are small again.
4. Physics, particles and sound have to be shifted too. The code tells its caller when.
```

---

## Swapping far land for near land

From far away, a whole chunk is drawn as one simple mesh. This is called HLOD, for hierarchical level of detail. When the player comes closer, the full chunk takes its place. Two things often go wrong there: the land visibly pops, or the player falls through the floor.

### 1. Two distances, one to load and one to unload

Take a single limit, `if (dist < 600 m) load(); else unload();`. A player who moves between `599.9 m` and `600.1 m` then loads and unloads the same chunk again and again. Make the distance for unloading `15%–25%` larger. This gap is called ==hysteresis==:

```cpp
enum class ChunkState : uint8_t { Unloaded, LoadingIO, Decompressing, UploadingGPU, Ready };

struct ChunkRecord {
    int32_t    cx, cz;
    ChunkState state = ChunkState::Unloaded;
    float      fadeAlpha = 0.0f; // 0 = HLOD proxy visible, 1 = full chunk visible
    bool       hasPhysicsCollider = false;
};

// Hysteresis state machine: load at 600 m, unload only past 740 m.
void updateChunkStreaming(ChunkRecord& chunk, float distToPlayer, float dt) {
    constexpr float LOAD_RADIUS   = 600.0f;
    constexpr float UNLOAD_RADIUS = 740.0f; // 140 m hysteresis band stops thrashing

    if (chunk.state == ChunkState::Unloaded && distToPlayer < LOAD_RADIUS) {
        chunk.state = ChunkState::LoadingIO; // Enqueue into SpscRingBuffer
    } else if (chunk.state == ChunkState::Ready && distToPlayer > UNLOAD_RADIUS) {
        // Only unload after fading out; release GPU buffers + physics BVH safely.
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
Decides when a piece of the world is loaded, and when it goes.

1. A piece that is not there is requested when the player comes within 600 meters.
2. It goes only when the player is more than 740 meters away. Without this difference, somebody who walks back and forth across the line would load and drop the same piece again and again.
3. A new piece fades in over a third of a second, in place of the simple version for the distance.
4. A piece that has to go fades out first. Only then does it lose its collision and its memory.
```

### 2. Hiding the swap

Do not switch from one mesh to the other in a single frame.

- Draw both for `0.3 s`, the far mesh with `alpha = 1 - fadeAlpha` and the new chunk with `alpha = fadeAlpha`. Real transparency would have to be sorted, so leave out single pixels instead: `if (fadeAlpha < bayer4x4(gl_FragCoord.xy)) discard;`. This is called dithering, and the pattern can be a Bayer 4×4 matrix or interleaved gradient noise. Temporal anti-aliasing (TAA) blends several frames, which turns the pattern into a soft fade.
- On terrain, neighboring chunks can have different numbers of vertices along their shared edge, and cracks show between them. Move the vertices of the finer edge onto the coarser one in the vertex shader, which is called geomorphing. Or let a strip of triangles hang down from every edge, a skirt.

### 3. Never without a floor

A sports car at `70 m/s` (`252 km/h`) crosses a chunk of `128 m` in `1.8 seconds`. If the collision arrives later than the picture, the car falls through the ground.

- Load collision before anything else. Keep a ring of about `250 m` around the player, and make it reach farther in the direction of travel. The search tree for collisions, a BVH, should be built together with the game, so that loading it is little more than a copy.
- Add the new collider first, check that everything still touches the ground, and only then remove the coarse one.
- When the drive is far too slow, for example a hard disk after a teleport, freeze moving objects at the edge of the land that is not there yet. A short fade or a slowdown works too. All of them are better than a fall through the world.

---

## Common mistakes

- Things far away stay in local `float32` positions. Every shift of the origin pushes them farther out, and their positions lose digits for good. Store everything that is not loaded as a `WorldCoord`, and convert it when it comes back.
- Only the meshes are shifted. Trails, cloth and the broadphase of the physics (its first, rough search for contacts) are easy to forget. With the old origin, a ribbon stretches 2 km across the sky for one frame, and the physics finds contacts that do not exist. Send one `onOriginRebased(shift)` event to every system that stores positions, in the same frame.
- Collision is built while the game runs. The player's machine then repeats work that you could do once in the build. Save the finished trees next to the meshes, and loading them is little more than a copy.
- Shaders use `float64`. With `dvec3` positions, vertex work runs 16 to 64 times slower on consumer GPUs. Subtract `cameraPos` in `double` on the processor, and send `float32` matrices relative to the camera.
- GPU memory is freed too early. When a chunk crosses `UNLOAD_RADIUS`, the GPU may still be drawing it for the last one or two frames. Freeing its buffers then crashes the GPU (`VK_ERROR_DEVICE_LOST`). Put them into a list, and free them after `MAX_FRAMES_IN_FLIGHT`, typically 2 to 3 frames.
