## 狙いどおりに撃っても外れる理由

シューターで、サーバーがすべての命中を判定するなら、どのクライアントも命中を偽造できません。いちばん単純なサーバーは、届いた弾を、標的が今いる場所と照合します。

プレイヤーが横方向に `6.0 m/s` で全力疾走しているとし、ネットワークは一般的な数値とします：

- 撃ったプレイヤーの往復時間（RTT）は `100 ms` です。ゲームの映像が届くのに `50 ms`、弾が戻るのに `50 ms` かかります。
- クライアントは、ほかのすべてのプレイヤーを、さらに `50 ms` 遅れて描きます。スナップショットは均等には届かないので、`64 Hz` でおよそ三つ分の ==補間バッファ== が必要です。Source のゲームは、既定で `100 ms` を使います。
- 弾がサーバーに届くとき、撃った人が狙った映像は `100 ms + 50 ms = 150 ms` 前のものです。Source の既定値では `200 ms` 前になります。
- `150 ms` の間に、標的は `6.0 m/s × 0.15 s = 0.90 メートル` 動いています。

胴体は幅約 `0.45 m`、頭は約 `0.20 m` です。撃つ人は頭の真ん中を狙いますが、サーバー上では標的はほぼ一メートル先にいます。==ラグ補償== がなければ、プレイヤーは走っているすべての相手より先を狙わなければならず、どれだけ先を狙うかは ping によって変わります。

---

## 撃った人が見ていたものへ巻き戻す

どの弾についても、三つの時点が重要です。サーバー上の現在、撃った人が最後に受け取った最新のスナップショット、そして撃った人が見ている映像です。

```text
  Time (ms)    0         50        100       150       200       250
               ├─────────┼─────────┼─────────┼─────────┼─────────┤
  Server       [S0]      [S1]      [S2]      [S3]      [S4]      [S5]  ◄── live = 250 ms
                                    ▲         │
  Shooter                           │         └─ 50 ms down ─► newest snapshot at 200 ms is S3
                                    │   drawn 50 ms behind it, the target stands where it was at S2
                                    │   clicks fire at 200 ms ─ 50 ms up ─► server gets it at 250 ms
                                    │
  Server REWINDS the target to 100 ms, runs the raycast,
  then RESTORES the live hitboxes of 250 ms. 250 - 100 = 150 ms = RTT + interpolation.
```

プレイヤーが撃つと、クライアントは `UserCmd` パケットに、画面に映っていた時点を書き込みます。通常は描いていたティック（`viewTick`）と、次のティックへどれだけ混ぜられていたか（`interpAlpha`）です。サーバーも自分で求められます。`rewindTime = serverTime - RTT - clientInterpDelay` です。

サーバーは次の四つの手順を踏みます：

1. 記録する。各ティックの終わりに、すべてのプレイヤーの姿勢と当たり判定を、直近 `200〜500 ms` を保持するリングバッファに保存します。ティックは `64 Hz` で `15.625 ms`、`128 Hz` で `7.8125 ms` です。
2. 制限する。巻き戻すのは最大でも `MAX_REWIND_MS` まで、通常は `150〜250 ms` です。そうしないと、遅延が `600 ms` のクライアントが、プレイヤーが遮蔽物に入ってから半秒後に、そのプレイヤーを倒せてしまいます。
3. 巻き戻す。`rewindTime` の前後にある二つのスナップショットを見つけ、すべての標的の当たり判定をその間で混ぜ、その結果を生きている判定の代わりに置きます。
4. 判定して戻す。ほかのどこでも使うのと同じ命中判定を行い、命中を記録します。そしてティックが進む前に、必ず生きている当たり判定を戻します。

これは、バグのないゲームで「角から撃たれる」ことが起きる理由でもあります。被害者の画面では、被害者はしばらく前に壁の後ろへ入っています。撃った人は `t = 100 ms` の映像を見て `t = 200 ms` にクリックし、そのとき被害者はまだ開けた戸口に立っています。サーバーは撃った人のために判定するので、誰もが自分の照準を信頼できます。

代償は、被害者が遮蔽物に入った後も、最大で `RTT_shooter + RTT_victim + T_interp` の間は倒れうることです。ここで `T_interp` は撃った人の補間バッファです。被害者の動きがサーバーに届くまでに、被害者自身の往復時間の半分がかかり、命中の知らせが戻るのに残りの半分がかかります。

---

## コード：当たり判定のリングバッファ

当たり判定は、ワールド空間のカプセルです。固定サイズのリングバッファに記録するので、記録のためにメモリを確保しません。`sampleAt` は、求める時刻の前後にある二つのスナップショットの間で混ぜます。`RewindScope` は巻き戻しを制限し、そのデストラクタが生きている当たり判定を戻すので、それらが過去のままになることは決してありません。

```cpp
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 lerp(Vec3 a, Vec3 b, float t) { return a + (b - a) * t; }

struct Capsule {
    Vec3 a, b;       // World-space segment endpoints
    float radius;
    uint8_t hitGroup; // 0 = torso, 1 = head, 2 = limb
};

static constexpr size_t MAX_HITBOXES = 12;
static constexpr size_t HISTORY_CAPACITY = 32; // 32 ticks @ 64 Hz = 500 ms

struct PlayerSnapshot {
    double serverTime = -1.0;
    Vec3 boundsMin{}, boundsMax{};
    uint8_t capsuleCount = 0;
    std::array<Capsule, MAX_HITBOXES> capsules{};
};

struct PlayerState {
    uint32_t id;
    bool alive;
    PlayerSnapshot live;
    std::array<PlayerSnapshot, HISTORY_CAPACITY> history{};
    size_t writeIndex = 0;
    size_t count = 0;

    void recordSnapshot(double now) {
        live.serverTime = now;
        history[writeIndex] = live;
        writeIndex = (writeIndex + 1) % HISTORY_CAPACITY;
        if (count < HISTORY_CAPACITY) ++count;
    }

    // Reconstructs interpolated hitboxes at targetTime. Returns false if no history.
    bool sampleAt(double targetTime, PlayerSnapshot& out) const {
        if (count == 0) return false;

        // Walk newest -> oldest to locate bracketing snapshots [older, newer].
        size_t newestIdx = (writeIndex + HISTORY_CAPACITY - 1) % HISTORY_CAPACITY;
        const PlayerSnapshot* newer = &history[newestIdx];
        if (targetTime >= newer->serverTime) {
            out = *newer;
            return true;
        }

        for (size_t step = 1; step < count; ++step) {
            size_t idx = (newestIdx + HISTORY_CAPACITY - step) % HISTORY_CAPACITY;
            const PlayerSnapshot* older = &history[idx];
            if (older->serverTime <= targetTime) {
                double span = newer->serverTime - older->serverTime;
                float alpha = (span > 1e-6)
                    ? float(std::clamp((targetTime - older->serverTime) / span, 0.0, 1.0))
                    : 0.0f;

                out.serverTime = targetTime;
                out.boundsMin = lerp(older->boundsMin, newer->boundsMin, alpha);
                out.boundsMax = lerp(older->boundsMax, newer->boundsMax, alpha);
                out.capsuleCount = std::min(older->capsuleCount, newer->capsuleCount);
                for (uint8_t i = 0; i < out.capsuleCount; ++i) {
                    out.capsules[i].a = lerp(older->capsules[i].a, newer->capsules[i].a, alpha);
                    out.capsules[i].b = lerp(older->capsules[i].b, newer->capsules[i].b, alpha);
                    out.capsules[i].radius = older->capsules[i].radius;
                    out.capsules[i].hitGroup = older->capsules[i].hitGroup;
                }
                return true;
            }
            newer = older;
        }

        out = *newer; // Clamped to oldest recorded snapshot
        return true;
    }
};

// Exact ray-vs-capsule distance test (returns hit distance t >= 0, or -1 on miss).
float intersectRayCapsule(Vec3 ro, Vec3 rd, const Capsule& c, float maxDist) {
    Vec3 ba = c.b - c.a;
    Vec3 oa = ro - c.a;
    float baba = dot(ba, ba);
    float bard = dot(ba, rd);
    float baoa = dot(ba, oa);
    float rdoa = dot(rd, oa);
    float oaoa = dot(oa, oa);

    float a = baba - bard * bard;
    float b = baba * rdoa - baoa * bard;
    float k = baba * oaoa - baoa * baoa - c.radius * c.radius * baba;
    float h = b * b - a * k;
    if (h < 0.0f) return -1.0f;

    float t = (-b - std::sqrt(h)) / std::max(a, 1e-8f);
    float y = baoa + t * bard;
    if (y >= 0.0f && y <= baba) {
        return (t >= 0.0f && t <= maxDist) ? t : -1.0f; // Cylinder body hit
    }

    // Check spherical endcap closest to the ray intersection.
    Vec3 oc = (y < 0.0f) ? oa : (ro - c.b);
    float bCap = dot(rd, oc);
    float cCap = dot(oc, oc) - c.radius * c.radius;
    float hCap = bCap * bCap - cCap;
    if (hCap < 0.0f) return -1.0f;
    t = -bCap - std::sqrt(hCap);
    return (t >= 0.0f && t <= maxDist) ? t : -1.0f;
}

// RAII scope guarantees live server positions are always restored after the raycast.
struct RewindScope {
    std::vector<PlayerState>& players;
    std::vector<PlayerSnapshot> backups;
    uint32_t shooterId;

    RewindScope(std::vector<PlayerState>& p, uint32_t shooter, double now, double clientViewTime)
        : players(p), shooterId(shooter) {
        constexpr double MAX_REWIND_SEC = 0.200; // Hard 200 ms anti-exploit ceiling
        double clampedTime = std::clamp(clientViewTime, now - MAX_REWIND_SEC, now);

        backups.resize(players.size());
        for (size_t i = 0; i < players.size(); ++i) {
            backups[i] = players[i].live;
            if (players[i].id == shooterId || !players[i].alive) continue;
            PlayerSnapshot rewound;
            if (players[i].sampleAt(clampedTime, rewound)) {
                players[i].live = rewound;
            }
        }
    }

    ~RewindScope() {
        for (size_t i = 0; i < players.size(); ++i) {
            players[i].live = backups[i];
        }
    }
};
```
```plain
サーバーが、撃った人の見ていたものに弾が命中したかどうかを判定します。映像が届くまで時間がかかるので、少し過去のものです。

1. すべてのティックで、サーバーは各プレイヤーの体がどこにあるかを記録します。直近の半秒を保持します。
2. 弾が届いたら、撃った人がどの時点を見ていたかを求めます。それは最大で 200 ms 前までです。遠い過去へ撃ったと主張する人が出ないようにするためです。
3. ほかのプレイヤーすべてを、その時点にいた場所へ戻します。二つの記録の間なら、その中間の点を使います。
4. 弾の線を、それぞれの体と照合します。体は、丸い端を持つ管でできています。
5. 全員を、今いる場所へ戻します。これはブロックの終わりで自動的に行われるので、誰も戻し忘れることがありません。
```

### 実行：上のコードのテスト

上のコードの下に貼り付け、C++17 でコンパイルしてください。MSVC `/W4` でビルドされ、`-DNDEBUG` の有無のどちらでも通ります。このテストは、横方向に `6 m/s` で動く標的の 1.5 秒分の記録を作り、撃った人が `150 ms` 前に見た位置へ撃ちます。そして四つのことを確かめます。巻き戻しなしでは弾が外れること、`RewindScope` の中では命中すること、その後に生きている位置が元どおりであること、そして 600 ms 前だと偽った時刻は 200 ms に切り詰められることです。

```cpp
#include <cstdio>
#include <cstdlib>

// Self-check that still runs under -DNDEBUG (assert() would vanish).
static void check(bool ok, const char* what) {
    std::printf("%s: %s\n", ok ? "ok  " : "FAIL", what);
    if (!ok) std::exit(1);
}

int main() {
    constexpr double kTick = 1.0 / 64.0;  // server tick
    constexpr float  kSpeed = 6.0f;       // target strafes along +y at 6 m/s
    const auto bodyAt = [&](double t) {   // standing capsule, 0.3 m radius
        const float y = float(kSpeed * t);
        return Capsule{{20.0f, y, 0.3f}, {20.0f, y, 1.5f}, 0.3f, 0};
    };

    std::vector<PlayerState> players(2);
    players[0].id = 0; players[0].alive = true;   // shooter
    players[1].id = 1; players[1].alive = true;   // target
    for (int tick = 0; tick <= 96; ++tick) {      // 1.5 s of history (the ring keeps the last 32 ticks)
        players[1].live.capsuleCount = 1;
        players[1].live.capsules[0] = bodyAt(tick * kTick);
        players[1].recordSnapshot(tick * kTick);
    }

    const double now = 96 * kTick;
    const double viewTime = now - 0.150;          // 100 ms round trip + 50 ms interpolation
    const Vec3 muzzle{0.0f, bodyAt(viewTime).a.y, 1.0f};  // crosshair is on the target's seen position
    const Vec3 forward{1.0f, 0.0f, 0.0f};

    check(intersectRayCapsule(muzzle, forward, players[1].live.capsules[0], 100.0f) < 0.0f,
          "without rewind the shot misses (target is 0.9 m away from the crosshair)");
    {
        RewindScope rewind(players, 0, now, viewTime);
        check(intersectRayCapsule(muzzle, forward, players[1].live.capsules[0], 100.0f) >= 0.0f,
              "inside RewindScope the shot hits");
    }
    check(std::fabs(players[1].live.capsules[0].a.y - bodyAt(now).a.y) < 1e-4f,
          "live position is restored afterwards");
    {
        RewindScope rewind(players, 0, now, now - 0.600);   // forged view time, 600 ms in the past
        check(std::fabs(players[1].live.capsules[0].a.y - bodyAt(now - 0.200).a.y) < 1e-3f,
              "a forged 600 ms view time is clamped to 200 ms");
    }
}
```
```plain
上のコードに対する四つの確認です。標的は毎秒 6 メートルで横に動き、撃つ人はそれを 150 ms 遅れて見ています。

1. 時間を戻さなければ、弾は外れます。標的はすでに 0.9 メートル先にいるからです。
2. 時間を戻せば、弾は命中します。
3. その後、標的は今いる場所に戻ります。
4. 600 ms 前を見ていたと主張する不正行為者は、200 ms しか受け取れません。
```

---

## サーバーにかかるコスト

単純なスナップショットなので、これは安く済みます。時間は上のコードで計測しました（MSVC `/O2`、Ryzen 7 5700X の一つのコア）。撃つたびに、すべてのプレイヤーを巻き戻し、それぞれの 12 個のカプセルすべてを判定しました：

| 内容 | 16 人、64 Hz、履歴 250 ms | 64 人、64 Hz、250 ms | 128 人、30 Hz、300 ms |
| --- | --- | --- | --- |
| 一人のスナップショット一つ（12 個のカプセル、境界、時刻） | `424 バイト` | `424 バイト` | `424 バイト` |
| 履歴全体のメモリ | `約 109 KB` | `約 434 KB` | `約 488 KB` |
| 一回の射撃：巻き戻し、判定、復元 | `約 3 µs` | `約 12 µs` | `約 25 µs` |
| すべての `UserCmd` に追加される余分なバイト | `4〜6 バイト`（`viewTick` と `interpMs`） | `4〜6 バイト` | `4〜6 バイト` |

64 人の試合で、一つのティックに 100 発撃つと約 `1.2 ms` かかります。`64 Hz` のティックは `15.6 ms` です。それでも重すぎるなら、まず各プレイヤーの周りの箱を判定し、弾が触れないプレイヤーの 12 個のカプセルは飛ばしてください。

> [!WARNING] クライアントの時刻を信用しない
> 不正行為者は、`10 ms` の ping でも、どの弾にも `clientViewTime = serverTime - 200ms` を送り、200 ms 前に敵がいた場所に命中させられます。これは巻き戻しの不正行為と呼ばれます。サーバーは往復時間を自分で計測するので、何が期待されるかを知っています。`expected = serverTime - rtt - clientInterp` です。およそ `±30 ms` の差は受け入れてください。

---

## よくある間違いと、使わないほうがよい場合

- プレイヤーは巻き戻されるが、世界は巻き戻されない。100 ms 前に爆発扉が閉まっていたのに、遅延のあるプレイヤーはそこを突き抜けて撃ってしまいます。同様に、電車に乗っている人に弾が外れることもあります。動く扉や足場は、同じ履歴に入れるか、その一つが邪魔をしているときは巻き戻さないでください。
- クライアントとサーバーのアニメーションが違う。例えば、クライアントはしゃがみへ `120 ms` かけて移行するのに、サーバーは当たり判定を即座に動かすとします。すると、撃った人の画面の頭は、サーバーが判定する位置にありません。姿勢を動かす値をスナップショットと一緒に送り、両側が同じものを組み立てるようにしてください。
- 巻き戻しに上限がない。`500〜1000 ms` だと、ping の高いプレイヤーが有利になり、ほかのプレイヤーは遮蔽物に入ってからずっと後に倒れてしまいます。`150〜250 ms` に制限し、ping が非常に高いプレイヤーには、さらに短くしてください。

これがなくてもうまくいくゲームもあります。一対一の格闘ゲームはロールバックを使い、ガードとパリィをフレーム単位で正確に保ちます。速い車同士が衝突するとき、どちらかを巻き戻すと、全員にとって衝突の結果が変わってしまいます。また、速い弾はわずかに先の時刻から始められます（「前方のラグ補償」）。命中したときに標的を巻き戻すより、そのほうが自然に感じられることがあります。
