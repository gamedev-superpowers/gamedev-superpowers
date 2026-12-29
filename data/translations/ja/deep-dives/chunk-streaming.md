## 大きな世界がカクついて揺れる理由

20 km × 20 km のオープンワールドを作るとして、小さなレベルの二つの習慣を持ち込むとします：

1. チャンクをメインスレッドで読み込む。zlib で圧縮された 8 MB のチャンクは、展開すると約 25 MB になります。プロセッサのコア一つは約 410 MB/s しか展開できない（下の表）ので、この工程だけで約 60 ms かかります。60 fps なら、プレイヤーが別のチャンクへ入るたびに三〜四フレーム落ちる計算です。ファイルの読み込み、物理メッシュの構築、オブジェクトの生成、テクスチャのアップロードが、さらにその上に乗ります。
2. 位置は `float32` で保存されます。この数は、大きさに関係なく 24 ビットの有効桁を持ちます。原点から遠いと、その桁の大半は整数部に使われるので、次に表せる数との間隔が粗くなります。この間隔を 1 ULP と呼び、二の累乗ごとに倍になります：`ULP(x) = 2^(floor(log2(|x|)) - 23)`。

| 原点からの距離 | `float32` の最小の刻み | 見えるもの |
| --- | --- | --- |
| `100 m` | `0.0076 mm` | 何も |
| `1,000 m`（`1 km`） | `0.061 mm` | 何も |
| `10,000 m`（`10 km`） | `0.98 mm`（`~1 mm`） | 影がちらつき、壁の薄いデカールがチカチカする |
| `16,384 m`（`16.4 km`） | `1.95 mm`（`~2 mm`） | 一人称の武器が揺れ、静止しているものが振動する |
| `65,536 m`（`65.5 km`） | `7.81 mm`（`~8 mm`） | キャラクターが小刻みに跳び、衝突が狂う |
| `1,000,000 m`（`1,000 km`） | `6.25 cm` | メッシュが裂け、誰もプレイできない |

ロード画面のないオープンワールドは、これを三つの部分で解決します。ファイルは背景で読まれ展開されます。メモリ量は固定です。プレイヤーが原点の近くに留まるように、世界をずらします。そして、遠い土地と近い土地の入れ替えを隠します。

---

## 背景での読み込み

描画するスレッドは、ファイルや GPU（`vkQueueWaitIdle`）を決して待ってはいけません。読み込みを、それぞれ独立に動く四つの段階に分けます。各段階には固定の上限があり、リングバッファが仕事を次の段階へ渡します：

```text
メインスレッド      I/O スレッド / DirectStorage         ワーカープール（CPU または GPU）     転送キュー
────────────        ──────────────────────────        ────────────────────────       ──────────────
[要求を入れる] ──►  SPSC リングバッファ（64 スロット） ──►  非同期読み込み（NVMe 3-7 GB/s）
                                                               │
                                                               ▼
                                                    固定 64 MB のステージング
                                                    リングへ展開（LZ4 / GDeflate）
                                                               │
                                                               ▼
[コミットして差し替え] ◄──  フェンス完了（<0.1 ms）  ◄──  非同期 DMA コピーキュー -> VRAM
```

### 展開は読み込みより遅い

圧縮形式は、ファイルがどれだけ小さくなるかだけでなく、どれだけ速く展開できるかでも選びます。これらの数字は LZ4 プロジェクト自身のベンチマークによるものです。一つのプロセッサコアで、展開後のバイト数を数えています：

| 形式 | 比率 | 展開（一コア） | 向いている用途 |
| --- | --- | --- | --- |
| `zlib` / `deflate`、レベル 6 | `3.1×` | 約 `410 MB/s` | ダウンロードとパッチ。ストリーミングには不向き |
| `Zstd`、レベル 1 | `2.9×` | 約 `1,570 MB/s` | 数コアが空いているときのバランス |
| `LZ4` | `2.1×` | 約 `5,060 MB/s` | 速いドライブ、または混んだプロセッサ |

データとプロセッサが違えば数字も変わるので、必ず測ってください。それでも表は問題を示しています。PS5 のドライブは 5.5 GB/s で読めますが、そのデータが Zstd で詰められていれば、約十コアが展開しなければなりません（5.5 × 2.9 ÷ 1.57）。

通常のファイル読み込みでは、チャンクはドライブからメモリへ入り、プロセッサを通って展開され、ステージングバッファへ入り、そして GPU へ届きます。コンソールには展開のための追加のハードウェアがあります。Windows では、DirectStorage が GDeflate という形式で、展開を GPU に任せられます。ファイルを 64 KB のタイルに分け、シェーダーコアが並列に展開するので、プロセッサはゲームのために空いたままになります。

### 二つのスレッドのあいだのリングバッファ

メインスレッドが要求を入れ、I/O スレッドが取り出します。書くのは一つのスレッドだけ、読むのも一つだけなので、バッファにロックは要りません。このようなキューは SPSC（単一の生産者、単一の消費者）と呼ばれます：

```cpp
#include <atomic>
#include <cstdint>

// CapacityPow2 - 1 個を保持する。満杯と空を区別するために、一つの場所は空けておく。
template <typename T, uint32_t CapacityPow2>
class SpscRingBuffer {
    static_assert((CapacityPow2 & (CapacityPow2 - 1)) == 0, "Capacity must be power of 2");
    static constexpr uint32_t MASK = CapacityPow2 - 1;

    alignas(64) std::atomic<uint32_t> head{0}; // 生産者（メインスレッド）が書く
    alignas(64) std::atomic<uint32_t> tail{0}; // 消費者（I/O スレッド）が書く
    T slots[CapacityPow2]{};

public:
    bool tryPush(const T& item) {
        uint32_t h = head.load(std::memory_order_relaxed);
        uint32_t next = (h + 1) & MASK;
        if (next == tail.load(std::memory_order_acquire)) return false; // 満杯
        slots[h] = item;
        head.store(next, std::memory_order_release);
        return true;
    }

    bool tryPop(T& outItem) {
        uint32_t t = tail.load(std::memory_order_relaxed);
        if (t == head.load(std::memory_order_acquire)) return false; // 空
        outItem = slots[t];
        tail.store((t + 1) & MASK, std::memory_order_release);
        return true;
    }
};
```
```plain
メインスレッドが、世界の断片を読み込むスレッドへ残す郵便箱です。どちらも相手を待つ必要はありません。

1. 郵便箱はリングです。メインスレッドは書く側の端だけを動かし、読み込みスレッドは読む側の端だけを動かします。
2. 二つの端は、メモリ上で少なくとも 64 バイト離れています。隣り合っていると、プロセッサのコアが互いに同じメモリの部分を奪い合い続けてしまうからです。
3. 頼むときは、空きがあることを確かめ、要求を書き、それから書く側の端を動かします。受け取るときは、要求があることを確かめ、読み、それから読む側の端を動かします。
4. 一つの場所は必ず空けておきます。そうしないと、満杯のリングと空のリングが同じに見えてしまうからです。
```

> [!IMPORTANT] ステージングメモリは固定サイズにする
> ステージングバッファは、ゲームの起動時に一度だけ確保してください。普通は、プロセッサが書けて GPU が読める `64〜128 MB` のメモリです。プレイヤーは、GPU がコピーするより速く密集した都市に入ることがあります。バッファが満杯なら、次の読み込みを始める前に待ってください。代わりに毎回メモリを確保すると、いずれメモリが尽きてしまいます。

---

## プレイヤーを原点の近くに保つ

すべてを `float64` で保存すれば、刻みは十分小さくなります。しかし、コンシューマー向け GPU のシェーダーは `float32` より 16〜64 倍遅く動き、物理エンジンも速さのために通常は `float32` で計算します。まずは、自分のエンジンがすでに何をしているかを確かめてください。Unreal 5 はワールド位置を 64 ビットで保存し（Large World Coordinates）、Godot は倍精度でビルドでき、Jolt にはそのためのオプションモードがあります。

何もしていないなら、真の位置を 64 ビットで保存し（`double3`、または `int32_t sector + float3 local`）、物理と描画はすべて `(0, 0, 0)` の近くに保ってください。これには二つの部分があります：

1. ==フローティングオリジン==（物理とゲームオブジェクト向け）。64 ビットの `WorldOrigin` を保持します。プレイヤーがローカルの `(0, 0, 0)` から離れすぎたら、たとえば `2,048 m` で、`WorldOrigin += delta` でずらします。同じフレームで、アクティブなすべての物理ボディ、パーティクルエミッター、ウェイポイント、読み込み済みのチャンクから `delta` を引きます。`2,048 m` まででは、`float32` の刻みは `0.12 mm` 以下です。
2. ==カメラ相対レンダリング==（GPU 向け）。プロセッサ上では、オブジェクトがカメラに対してどこにあるかを `double` で計算します：`relPos = objWorldPos - cameraWorldPos`。その結果だけを `float32` に変換します。こうすると、カメラの近くのすべては小さな数になり、誤差は一ミリ未満に収まります。たとえ幅が一億キロメートルの太陽系でも。

```cpp
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3f { float x, y, z; };
struct Vec3d { double x, y, z; };

// セクター＋ローカルオフセット：どこでも刻みは 0.1 mm 未満
struct WorldCoord {
    static constexpr double SECTOR_SIZE = 1024.0;
    int64_t sx = 0, sy = 0, sz = 0; // セクターの番号
    Vec3f   local{0.0f, 0.0f, 0.0f}; // 常に [-512, +512] の近くに保つ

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

    // カメラ相対の正確な float32 ベクトル（GPU のユニフォームとシェーダーに安全）。
    Vec3f relativeTo(const WorldCoord& origin) const {
        double dx = static_cast<double>(sx - origin.sx) * SECTOR_SIZE + (local.x - origin.local.x);
        double dy = static_cast<double>(sy - origin.sy) * SECTOR_SIZE + (local.y - origin.local.y);
        double dz = static_cast<double>(sz - origin.sz) * SECTOR_SIZE + (local.z - origin.local.z);
        return { static_cast<float>(dx), static_cast<float>(dy), static_cast<float>(dz) };
    }
};

struct ActiveEntity {
    Vec3f localPos; // 現在の物理／描画の原点の内側の float32 座標
};

class FloatingOrigin {
public:
    static constexpr float REBASE_THRESHOLD = 2048.0f; // float32 の ULP を 0.12 mm 以下に保つ
    WorldCoord origin{};

    // 物理ステップの前に、フレームごとに一度呼ぶ。すべてを (0, 0, 0) の近くへ戻す。
    bool rebaseIfNeeded(Vec3f& playerLocalPos, std::vector<ActiveEntity>& entities) {
        float distSq = playerLocalPos.x * playerLocalPos.x
                     + playerLocalPos.y * playerLocalPos.y
                     + playerLocalPos.z * playerLocalPos.z;
        if (distSq < REBASE_THRESHOLD * REBASE_THRESHOLD) return false;

        // 丸めによるずれを避けるため、ずらす量は整数メートル（または正確なセクターの倍数）に揃える。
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
        return true; // 呼び出し側は、物理のブロードフェーズ、パーティクルのプール、オーディオリスナーもずらさなければならない
    }
};
```
```plain
遠く離れても、マップの真ん中にいるかのように安定させます。ゲームが使う数は、大きくなるほど粗くなります。100 km では、とりうる最小の刻みが 8 mm になり、キャラクターが震え始めます。

1. 場所を、1,024 m 幅のブロックの番号と、そのブロック内の距離として保存する。距離は小さいままなので、正確さを保てる。
2. ゲーム自体は、ゼロの近くで動く。プレイヤーがそこから 2,048 m 離れたら、プレイヤーの位置を整数メートルに丸める。
3. その量をプレイヤーと、アクティブなほかのすべてから引き、保存された原点に足す。何も動いてはいないが、すべての数が再び小さくなる。
4. 物理、パーティクル、音も同様にずらさなければならない。コードは、いつずらすべきかを呼び出し側に伝える。
```

---

## 遠い土地と近い土地の入れ替え

遠くからは、チャンク全体が一つの単純なメッシュとして描かれます。これを HLOD（階層的レベル・オブ・ディテール）と呼びます。プレイヤーが近づくと、完全なチャンクがその場所に入れ替わります。そこではしばしば二つのことが起きます。土地がはっきり飛ぶ、またはプレイヤーが床を突き抜けて落ちる。

### 1. 読み込みの距離と解放の距離は二つ

`if (dist < 600 m) load(); else unload();` のような単一の境界を使うと、`599.9 m` と `600.1 m` のあいだを行き来するプレイヤーは、同じチャンクを何度も読み込んでは解放することになります。解放の距離を `15%〜25%` 大きくします。この隙間は==ヒステリシス==と呼ばれます：

```cpp
enum class ChunkState : uint8_t { Unloaded, LoadingIO, Decompressing, UploadingGPU, Ready };

struct ChunkRecord {
    int32_t    cx, cz;
    ChunkState state = ChunkState::Unloaded;
    float      fadeAlpha = 0.0f; // 0 = HLOD の代理が見える、1 = 完全なチャンクが見える
    bool       hasPhysicsCollider = false;
};

// ヒステリシスの状態機械：600 m で読み込み、740 m を超えたときだけ解放する。
void updateChunkStreaming(ChunkRecord& chunk, float distToPlayer, float dt) {
    constexpr float LOAD_RADIUS   = 600.0f;
    constexpr float UNLOAD_RADIUS = 740.0f; // 140 m のヒステリシス帯が、行き来による再読み込みを止める

    if (chunk.state == ChunkState::Unloaded && distToPlayer < LOAD_RADIUS) {
        chunk.state = ChunkState::LoadingIO; // SpscRingBuffer へ入れる
    } else if (chunk.state == ChunkState::Ready && distToPlayer > UNLOAD_RADIUS) {
        // フェードアウトしてからだけ解放する。GPU のバッファと物理の BVH を安全に解放する。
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
世界の一部をいつ読み込み、いつ消すかを決めます。

1. 存在しない部分は、プレイヤーが 600 メートル以内に来たときに要求される。
2. 消えるのは、プレイヤーが 740 メートルより遠くにいるときだけ。この差がないと、境界線を行き来する人は同じ部分を何度も読み込んでは落とすことになる。
3. 新しい部分は、距離だけの単純な版の代わりに、三分の一秒かけてフェードインする。
4. 消える部分は、まずフェードアウトする。その後にだけ、衝突判定とメモリを手放す。
```

### 2. 入れ替えを隠す

一フレームで一方のメッシュから他方へ切り替えないでください。

- 両方を `0.3 s` のあいだ描きます。遠いメッシュは `alpha = 1 - fadeAlpha`、新しいチャンクは `alpha = fadeAlpha` です。本物の透明度は並べ替えが必要なので、代わりに個々のピクセルを抜きます：`if (fadeAlpha < bayer4x4(gl_FragCoord.xy)) discard;`。これはディザリングと呼ばれ、パターンは Bayer 4×4 行列でも、インターリーブド勾配ノイズでもかまいません。テンポラルアンチエイリアシング（TAA）は複数のフレームを混ぜるので、パターンはやわらかいフェードになります。
- 地形では、隣り合うチャンクは共有する縁に沿った頂点の数が違うことがあり、その間にひびが見えます。細かい側の縁の頂点を、頂点シェーダーで粗い側へ移します。これをジオモーフィングと呼びます。または、各縁から三角形の帯を垂らします。スカートと呼ばれます。

### 3. 床のない状態を決して作らない

`70 m/s`（`252 km/h`）のスポーツカーは、`128 m` のチャンクを `1.8 秒` で横切ります。衝突判定が絵より遅く届くと、車は地面を突き抜けて落ちます。

- 衝突判定を何より先に読み込みます。プレイヤーの周りに約 `250 m` のリングを保ち、進行方向にはもっと遠くまで届くようにします。衝突の探索ツリーである BVH は、ゲームのビルドと一緒に作っておき、読み込みを単なるコピーに近いものにします。
- 新しい衝突判定を先に追加し、すべてがまだ地面に触れていることを確かめてから、粗いものを外します。
- ドライブがあまりに遅いとき、たとえばテレポートの後のハードディスクでは、まだない土地の端で動くオブジェクトを止めます。短いフェードや減速でもかまいません。どれも、世界を突き抜けて落ちるよりはずっとよい。

---

## よくある間違い

- 遠くのものが、ローカルの `float32` の位置のまま残ること。原点をずらすたびに、それらは遠くへ押し出され、位置の桁が永久に失われます。読み込まれていないものはすべて `WorldCoord` として保存し、戻ってきたときに変換してください。
- メッシュだけをずらすこと。トレイル、布、物理のブロードフェーズ（接触を探す最初の大まかな探索）は忘れやすいものです。古い原点のままだと、リボンが一フレームのあいだ空を 2 km 横切って伸び、物理は存在しない接触を見つけてしまいます。位置を保存するすべてのシステムに、同じフレームで一つの `onOriginRebased(shift)` イベントを送ってください。
- ゲームの実行中に衝突判定を作ること。すると、プレイヤーのマシンは、ビルドの時点で一度だけやっておけた仕事を繰り返すことになります。完成したツリーをメッシュの隣に保存しておけば、読み込みは単なるコピーに近くなります。
- シェーダーで `float64` を使うこと。`dvec3` の位置では、頂点の処理がコンシューマー向け GPU で 16〜64 倍遅くなります。プロセッサ上で `double` を使って `cameraPos` を引き、カメラに対する `float32` の行列を送ってください。
- GPU のメモリを早すぎて解放すること。チャンクが `UNLOAD_RADIUS` を越えたとき、GPU は最後の一、二フレームでまだそれを描いているかもしれません。その時点でバッファを解放すると、GPU がクラッシュします（`VK_ERROR_DEVICE_LOST`）。リストに入れ、`MAX_FRAMES_IN_FLIGHT`（通常 2〜3 フレーム）が経ってから解放してください。
