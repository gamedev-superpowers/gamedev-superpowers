## 全世界を送るか、入力だけを送るか

ユニットが 2,000 体ある戦略ゲームを作るとします。ユニット一体につき、ユニット一体につき位置、速度、体力、向きで 48 バイトです。これを毎秒 30 回送ると、`2,000 × 48 B × 30 = 2.88 MB/s` になります。ビット数にすると毎秒 23 Mbps で、クライアント一台ごとにこの量が必要です。多くの家庭の回線では追いつきません。

==決定論的ロックステップ== では、すべてのマシンが全く同じシミュレーションを実行し、送られるのはプレイヤーの入力だけです。1 ティックあたり 16 から 32 バイト、つまりプレイヤー一人あたり 0.5 から 1 KB/s です。

最も単純な形は、ティックを一つ進める前に、相手プレイヤーの同じティックの入力が届くのを待ちます。60 fps の格闘ゲームで、往復 100 ms（片道 50 ms、つまり 3 フレーム）のネットワークで試してみます：

1. 押すたびに、相手の同じティックの入力が届くまで 3 から 5 フレーム（50 から 83 ms）待たされます。操作が重く感じられます。
2. 一つの遅れたパケットで、すべてのプレイヤーの画面が止まります。
3. ビット一つの違いで、対戦は分裂します。例えば、フレーム 420 の当たり判定が `0.0000001` の丸め誤差で、マシン A では外れ、マシン B では当たるとします。すると 5 秒後には、二人のプレイヤーは別々の試合の中にいます。これは ==デシンク== と呼ばれます。

次の節で説明するロールバックは、一つ目と二つ目の問題を解決します。三つ目の問題には、すべてのマシンでシミュレーションが同じビットを返す必要があります。それが守られているかを確かめるため、マシンは互いの状態のチェックサムを比べ続けます。

---

## 入力の遅延とロールバック

Tony Cannon の GGPO が広めた ==ロールバック== は、相手が何を押したかを推測して先へ進みます。推測が一定のフレーム数（これをウィンドウと呼びます）に達したときだけ待ちます。よく使われる推測は、最後に届いた入力を繰り返すことです。プレイヤーは方向キーやボタンを何フレームも押し続けるので、これはたいてい当たります。自分の操作には、0 から 2 フレームで反応します。

ときどき、本物の入力が `k` フレーム遅れて届き、推測が外れます：

```text
Tick:       100      101      102      103      104 (now)
Local:      [A]─────►[A]─────►[B]─────►[B]─────►[B]
Remote:     [R]  (predicted:  [R]      [R]      [R])
                  ▲
                  └── Packet arrives at tick 104: Remote actually pressed [X] on tick 101!

Rollback inside frame 104 (before rendering):
  1. Restore saved snapshot of Tick 101
  2. Re-simulate ticks 101 -> 102 -> 103 -> 104 using true [X] + local [A, B, B, B]
  3. Render corrected Tick 104
```

これは、一つのティックにかけられる時間に厳しい上限を与えます：

- 60 Hz では一フレームは 16.67 ms です。`k = 7` フレームのウィンドウは片道約 117 ms、往復で約 230 ms をカバーします。一つのフレームで、状態を戻し、8 ティック実行し、描画しなければならないことがあります。
- そのため、サポートする最も遅いマシンで、一ティックは 0.5 から 1.0 ms 以内に収める必要があります。状態の保存と復元は、メモリの単純なコピー一回であるべきです。64 KB の状態は、20 GB/s で 3.3 マイクロ秒でコピーできます。
- 出荷されたゲームのほとんどは両方を組み合わせています。プレイヤー自身の入力を 1 から 3 フレーム（17 から 50 ms）遅らせて小さな遅延を隠し、残りの 5 から 7 フレームをロールバックに使います。

---

## 二台のマシンで計算結果が違う場合

Intel、AMD、Apple の ARM プロセッサは、常に同じ丸め方をするわけではありません。MSVC、Clang、GCC といったコンパイラも同様です。次の表は、ずれが起きやすい場所です：

| 原因 | 結果が違う理由 | 対処 |
| --- | --- | --- |
| 掛け算と足し算の結合（`a * b + c`、FMA と呼ばれる） | FMA3 や NEON を持つプロセッサは一度だけ丸めます。SSE2 は二度丸めて `(a * b) + c` になります。結果は、浮動小数点数の最小の刻み幅である 1 ULP 違うことがあります | Clang と GCC では `-ffp-contract=off`、MSVC では `/fp:strict` を付けてシミュレーションをコンパイルするか、整数で計算します |
| C ライブラリの `sin`、`cos`、`atan2`、`pow`、`exp` | IEEE-754 は `+ - * /` と `sqrt` の丸めを定めていますが、これらは定めていません。glibc、MSVCRT、libSystem は 1 から 4 ULP 違います | 多項式、CORDIC、テーブルで自前の関数を作り、シミュレーションの中では `<cmath>` の関数を使わないでください |
| プロセッサの設定 | 古い 32 ビットの x87 のコードは、結果を 80 ビットのレジスタに保持します。オーディオや物理のライブラリは、`MXCSR` レジスタで flush-to-zero（FTZ、DAZ）を有効にすることがあり、極小の数を 0 にしてしまいます | SSE2 か 64 ビットでビルドします。各ティックの前に `MXCSR` を保存し、`FE_TONEAREST` を設定して FTZ を無効にし、終わったら元に戻します |
| リストの順序 | `std::unordered_map`、ポインタの `std::set`、ランダムなシードを使うハッシュマップは、力を別の順序で足し合わせます。すると `(a+b)+c != a+(b+c)` になります | 平らな配列を使い、増えていくだけの `uint32_t EntityId` で添字をつけます |
| 状態内のポインタとパディング | ポインタは実行のたびに違う値になります。構造体のフィールドの間にある未使用のバイトには、チェックサムを変えてしまう前の値が残っています | インデックスを保存します。`memset` で構造体を消去するか、フィールドを一つずつ書き込みます |

PC、コンソール、スマートフォンの結果を揃える必要があるなら、固定小数点数（`Q16.16` や `Q32.32`）を使うと、丸め、FMA、極小の数の問題を一度にすべて取り除けます。固定小数点数は整数なので、`int64_t` の加算、減算、乗算、シフトは、どのプロセッサでも同じビットを返します。

---

## C++ でのロールバックの中核

以下のコードは完全な C++17 です。次のものを含みます：

1. `mul`、`div`、整数の平方根を持つ `Q16.16` の数。範囲は -32,768 から `32,767.9999`、刻み幅は `1/65,536 ≈ 0.000015` です。
2. 直近 32 フレームのリングバッファ。それぞれが平らな `SimState` と両方の入力を持ちます。ゲームの実行中はメモリを確保しません。
3. 状態の FNV-1a チェックサム。フィールドを一つずつ読むので、パディングには決して触れません。両側が確実に知っているフレームについてだけ比較します。推測された状態は、デシンクがなくても違うことがあります。
4. ロールバックのループ。ウィンドウがいっぱいになると止まって待ちます。使うには遅すぎる入力は、それ自体がデシンクを起こすからです。

```cpp
#include <algorithm>
#include <cstdint>

// ---- 1. Bit-exact Q16.16 fixed-point math ----
struct Fx16 {
    int32_t raw = 0;

    static constexpr int SHIFT = 16;
    static constexpr Fx16 fromInt(int32_t v) { return { v << SHIFT }; }

    Fx16 operator+(Fx16 o) const { return { raw + o.raw }; }
    Fx16 operator-(Fx16 o) const { return { raw - o.raw }; }

    Fx16 operator*(Fx16 o) const {
        int64_t prod = static_cast<int64_t>(raw) * static_cast<int64_t>(o.raw);
        return { static_cast<int32_t>(prod >> SHIFT) };
    }

    Fx16 operator/(Fx16 o) const {
        int64_t num = static_cast<int64_t>(raw) << SHIFT;
        return { static_cast<int32_t>(num / o.raw) };
    }

    // Exact integer binary square root for non-negative Q16.16 values.
    static Fx16 sqrt(Fx16 v) {
        if (v.raw <= 0) return { 0 };
        uint64_t n = static_cast<uint64_t>(v.raw) << SHIFT;
        uint64_t res = 0;
        uint64_t bit = 1ULL << 62;
        while (bit > n) bit >>= 2;
        while (bit != 0) {
            if (n >= res + bit) {
                n -= res + bit;
                res = (res >> 1) + bit;
            } else {
                res >>= 1;
            }
            bit >>= 2;
        }
        return { static_cast<int32_t>(res) };
    }
};

// ---- 2. Flat, pointer-free deterministic simulation state ----
struct PlayerInput {
    int8_t  moveX = 0;   // -1, 0, +1
    uint8_t buttons = 0; // Bitmask (jump, attack, block, etc.)
};
inline bool operator!=(PlayerInput a, PlayerInput b) {
    return a.moveX != b.moveX || a.buttons != b.buttons;
}

struct Fighter {
    Fx16 x, y, vx, vy;
    int32_t hp;
};

struct SimState {
    uint32_t frame = 0;
    uint32_t prngState = 0x9E3779B9u; // Dedicated sim-only xorshift32 PRNG
    Fighter  p[2];
};

// Canonical FNV-1a 64-bit hash: feeds fields explicitly so compiler padding never leaks in.
inline void hashU32(uint64_t& h, uint32_t v) {
    for (int i = 0; i < 4; ++i) {
        h ^= (v >> (i * 8)) & 0xFFu;
        h *= 1099511628211ULL;
    }
}

uint64_t hashSimState(const SimState& s) {
    uint64_t h = 14695981039346656037ULL;
    hashU32(h, s.frame);
    hashU32(h, s.prngState);
    for (int i = 0; i < 2; ++i) {
        hashU32(h, static_cast<uint32_t>(s.p[i].x.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].y.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].vx.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].vy.raw));
        hashU32(h, static_cast<uint32_t>(s.p[i].hp));
    }
    return h;
}

void stepSimulation(SimState& s, const PlayerInput inputs[2]) {
    const Fx16 moveSpeed = Fx16::fromInt(5);
    const Fx16 gravity   = { -32768 }; // -0.5 units/tick^2
    for (int i = 0; i < 2; ++i) {
        s.p[i].vx = Fx16::fromInt(inputs[i].moveX) * moveSpeed;
        s.p[i].vy = s.p[i].vy + gravity;
        s.p[i].x  = s.p[i].x + s.p[i].vx;
        s.p[i].y  = s.p[i].y + s.p[i].vy;
        if (s.p[i].y.raw < 0) {
            s.p[i].y = { 0 };
            s.p[i].vy = { 0 };
        }
    }
    s.frame++;
}

// ---- 3. Snapshot ring buffer + rollback driver ----
class RollbackSession {
public:
    static constexpr uint32_t MAX_ROLLBACK = 8;
    static constexpr uint32_t RING_SIZE    = 32; // Power of 2, room for old and early frames
    static constexpr uint32_t RING_MASK    = RING_SIZE - 1;

    SimState state{};       // State at the start of state.frame
    uint32_t confirmed = 0; // Every remote input for frames < confirmed has arrived

    explicit RollbackSession(uint32_t localPlayer) : local(localPlayer), remote(1 - localPlayer) {}

    // One remote input. Packets repeat old inputs, so duplicates are normal.
    void onRemoteInput(uint32_t frame, PlayerInput in) {
        if (frame < confirmed || known(frame)) return;
        if (frame >= state.frame + RING_SIZE - MAX_ROLLBACK) return; // Absurdly early: the peer resends it
        Slot& s = slots[frame & RING_MASK];
        const bool wrongGuess = frame < state.frame && s.in[remote] != in;
        s.in[remote] = in;
        s.knownTag = frame + 1;
        while (known(confirmed)) lastRemote = slots[confirmed++ & RING_MASK].in[remote];
        if (wrongGuess) resimulateFrom(frame);
    }

    // Advance one tick. Returns false when the rollback window is full: draw the same
    // frame again and wait, because an input older than the window could not be applied.
    bool tickLocal(PlayerInput localIn) {
        if (state.frame >= confirmed + MAX_ROLLBACK) return false;
        slots[state.frame & RING_MASK].in[local] = localIn;
        simulateOne();
        return true;
    }

    // The newest frame whose start state can no longer change. Send its hash to the peer.
    uint32_t finalFrame() const { return std::min(confirmed, state.frame); }
    uint64_t finalHash() const { return hashAt(finalFrame()); }

    // Compare only frames that are final here too: a guessed state differs without any desync.
    enum class Check { Match, Desync, NotFinalYet, TooOld };
    Check compareHash(uint32_t frame, uint64_t remoteHash) const {
        if (frame > finalFrame()) return Check::NotFinalYet; // Keep it and ask again later
        if (frame + RING_SIZE <= state.frame) return Check::TooOld;
        return hashAt(frame) == remoteHash ? Check::Match : Check::Desync;
    }

private:
    struct Slot {
        SimState    before;       // State at the start of this frame
        PlayerInput in[2];        // Inputs used to simulate it
        uint32_t    knownTag = 0; // frame + 1 once the real remote input is in
    };
    Slot        slots[RING_SIZE]{};
    PlayerInput lastRemote{};     // Input of frame confirmed - 1, used as the guess
    uint32_t    local, remote;

    bool known(uint32_t frame) const { return slots[frame & RING_MASK].knownTag == frame + 1; }
    uint64_t hashAt(uint32_t frame) const {
        return hashSimState(frame == state.frame ? state : slots[frame & RING_MASK].before);
    }

    void simulateOne() {
        Slot& s = slots[state.frame & RING_MASK];
        s.before = state;                                       // Save before stepping
        if (!known(state.frame)) s.in[remote] = lastRemote;     // Guess: they keep holding it
        stepSimulation(state, s.in);
    }

    void resimulateFrom(uint32_t frame) {
        const uint32_t now = state.frame;
        state = slots[frame & RING_MASK].before;                // Flat POD restore
        while (state.frame < now) simulateOne();
    }
};
```
```plain
二人のプレイヤーがそれぞれゲーム全体を動かし、ネットワークを通って送られるのはボタンの押下だけです。これがうまくいくのは、二台のコンピューターが全く同じ計算をする場合だけです。そのため、すべての数は整数で扱います。

1. 小数は、1/65,536 刻みの整数として保存します。どのプロセッサでも、この方法なら同じ結果になります。
2. 相手のボタンは遅れて届きます。相手は前に押していたものを押し続けていると推測し、各フレームの前に状態を保存して先へ進みます。
3. 本物のボタンが届き、推測が外れていたら、そのフレームの保存した状態に戻り、それ以降をすべてやり直します。
4. 相手が 8 フレームより遅れたら、待ちます。
5. 両側が、もう変わらないフレームのチェックサムを比べます。二つが違えば、二つのゲームは食い違っています。
```

### 実行してみる：悪いネットワークでの二人のピア

上のコードの下に貼り付け、C++17 でコンパイルしてください。二つのセッションが互いに 3,000 ステップ対戦し、パケットの 5% が失われます。遅延が 5 フレームなら、止まることはなく、比較したチェックサムはすべて一致します。遅延が 12 フレームだと、ウィンドウを超えるので、ゲームは止まりますが、それでもデシンクは起きません。シミュレーションされたのに送られなかった入力は、デシンクとして報告されます。

```cpp
#include <cstdio>
#include <cstdlib>

// Self-check that still runs under -DNDEBUG (assert() would vanish).
static void check(bool ok, const char* what) {
    std::printf("%s: %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) std::exit(1);
}

// A player who changes direction every 7 frames, always the same way for the same frame.
static PlayerInput press(uint32_t player, uint32_t frame) {
    uint32_t h = (frame / 7 + 1) * 2654435761u ^ (player * 97u + 13u);
    h ^= h >> 13;
    return { int8_t(int(h % 3) - 1), 0 };
}

// Two peers, `latency` frames apart, 5% packet loss. From `cheatAt` on, one simulates an input it never sent.
static void play(uint32_t latency, uint32_t cheatAt, uint32_t& stalls, uint32_t& matches, uint32_t& desyncs) {
    RollbackSession peer[2] = { RollbackSession(0), RollbackSession(1) };
    static uint32_t sent[2][3000];                       // sent[p][t]: inputs p had made by step t
    uint32_t seed = 1;
    stalls = matches = desyncs = 0;
    for (uint32_t t = 0; t < 3000; ++t) {
        for (uint32_t p = 0; p < 2; ++p) {
            seed = seed * 1664525u + 1013904223u;
            const bool lost = (seed >> 24) < 13;
            if (t >= latency && !lost)                   // A packet repeats every unacknowledged input
                for (uint32_t f = peer[p].confirmed; f < sent[1 - p][t - latency]; ++f)
                    peer[p].onRemoteInput(f, press(1 - p, f));
            PlayerInput in = press(p, peer[p].state.frame);
            if (p == 1 && t == cheatAt) in.moveX = int8_t(in.moveX == 1 ? -1 : 1);
            if (!peer[p].tickLocal(in)) ++stalls;
            sent[p][t] = peer[p].state.frame;
        }
        const auto c = peer[0].compareHash(peer[1].finalFrame(), peer[1].finalHash());
        matches += c == RollbackSession::Check::Match;
        desyncs += c == RollbackSession::Check::Desync;
    }
}

int main() {
    uint32_t stalls, matches, desyncs;
    play(5, ~0u, stalls, matches, desyncs);
    check(stalls == 0 && desyncs == 0 && matches > 2000, "5 frames of latency: no stall, no desync");
    play(12, ~0u, stalls, matches, desyncs);
    check(stalls > 0 && desyncs == 0 && matches > 1000, "12 frames: the window fills, it stalls, still no desync");
    play(5, 1500, stalls, matches, desyncs);
    check(desyncs > 0, "an input that was never sent is reported as a desync");
}
```

---

## パケットのサイズと失われたパケット

入力は TCP で送らないでください。TCP はすべてを順番どおりに届けるので、一つのパケットが失われると、後ろのパケットすべてが 1 から 2 往復分（100 から 200 ms）止められます。損失が 1% あるだけで、ゲームは凍り続けます。

代わりに、毎ティック UDP パケットを送り、相手がまだ確認していない自分の入力をすべて詰め込みます：

| パケットの部分 | バイト数 | 理由 |
| --- | --- | --- |
| ヘッダー（ゲームの目印、シーケンス番号、最新フレーム、確定フレーム） | `12 B` | パケットを特定し、届いた内容を確認する |
| まだ確認されていない自分の入力すべて。通常は最大 `8`（`4 B` × 8） | `32 B` | パケットが一つ失われても、次のパケットが同じ入力を運ぶので損失はない |
| 状態のチェックサム。4 フレームか 8 フレームごと | `8 B` | 少ないバイト数でデシンクを早く見つける |
| IPv4 と UDP のヘッダー | `28 B` | ネットワークが追加する |
| パケットごとの合計 | `80 B` | 60 Hz では `80 B × 60 = 4.8 KB/s`、つまり 38.4 kbps |

すべての入力を最大 8 回まで送り、チェックサムもパケットに入れても、これは 5 KB/s を下回ります。2,000 ユニットの状態を送ると、約 600 倍の量になります。

> [!TIP] 二つのクロックは同じ速さでは進まない
> マシン A が 60.02 Hz、マシン B が 59.98 Hz で動くなら、100 秒後には A が 4 フレーム先に進んでいます。そうなると、A は B の入力を多く推測しなければならず、ロールバックを頻繁に行います。一方 B は A の入力を既に持っているので、ロールバックはしません。これは片側だけのロールバックと呼ばれます。どれだけ先に進んでいるかを相手に伝えてください。片側が 1 から 2 フレーム以上先にいる間は、その側のフレームを 0.5 から 1.0 ms 長くします。

---

## よくある間違い

- 音やエフェクトが繰り返される。パンチのフレームが再シミュレーションされるたびに、その音も鳴り直します。すべての音とパーティクルに `(frame, entityId, eventId)` からなる ID を付け、一度だけ再生してください。または、ロールバックが終わるまで止めて、そこから再開します。
- エフェクトがシミュレーションの乱数を使う。カメラの揺れや火花が、クリティカルヒットと同じ乱数生成器から値を取ると、どちらかのプレイヤーが別の方向を見たり、低い画質設定で遊んだりした時点で二人のゲームがデシンクします。`SimState::prngState` は、ゲームのルールだけに使ってください。
- 保存した状態に何かが欠けている。位置は戻りますが、クールダウン、アニメーションの状態、物理オブジェクトのスリープフラグは戻りません。そうすると、二台のマシンはロールバックの後になってからずれ始め、原因を見つけにくくなります。シミュレーションの全体を一つのメモリブロックにまとめてください。
- ロールバックがフレームより長くかかる。8 ティックに 18 ms かかり、フレームの持ち時間が 16.67 ms しかなければ、マシンは遅れが積み重なり、次のロールバックはさらに深くなります。`MAX_ROLLBACK` を 7 か 8 フレームに制限し、それでも足りないときは相手を待ってください。
