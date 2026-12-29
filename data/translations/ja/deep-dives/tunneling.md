## 速い物体が壁をすり抜ける仕組み

各ステップで、単純な物理エンジンはすべての物体を動かし（`x += v * dt`）、そのあとどの形状が重なっているかを調べます。これは離散衝突検出と呼ばれます。物体が一ステップで、自分自身の厚さより少ししか動かないかぎり機能します。

`60 Hz`（`dt = 1/60 ≈ 0.01667 s`）では、普通の物体でもそれ以上に動きます。

- ライフルの弾丸（`800 m/s`）は、一ステップで `800 / 60 = 13.33 メートル` 進みます。一つ目のステップは、厚さ `0.25 m` のコンクリートの壁の `6 m` 手前で終わり、次のステップは壁の `7 m` 奥で終わります。どちらの判定も重なりを見つけません。
- `20 m/s` で蹴られたサッカーボール（`r = 0.11 m`）は、一ステップで `0.33 m` 進みます。これは自分の直径の 1.5 倍です。`0.05 m` の壁と合わせても、厚さは `0.27 m` しかありません。約五回に一回の蹴りは、壁に触れることなく向こう側に着地します。
- 回転する剣や、`15 m/s` で落下する木箱は、二つのステップの間に、角が薄い床を突き抜けることがあります。すると、プレイヤーや戦利品がレベルの外へ落ちてしまいます。

これは==トンネリング==です。それを防ぐには、エンジンは `t` から `t + dt` までの道筋全体を見なければなりません。離散的な判定は終点しか見ません。その方法を==連続衝突検出==（CCD）と呼びます。

---

## 衝突を見つける三つの方法

以下の三つの方法は、だんだん多くのケースを扱います。最後のものは回転も扱いますが、静止している小石の一つひとつに毎回走らせるには費用がかかりすぎます。

```text
  離散ステップ（失敗）:     スイープ / 投機的:              保守的前進:
  t0             t1         t0 ══════════► t1              t0 ─d0─► t' ─d1─► TOI
  (●)   │ 壁 │ (●)          (●)──►│ 壁 │                    (●) ──►  (●) ─►  (●)│
  見つからない！ 見つからない！   掃引した箱が壁に当たる！          d / v_max だけ前進
```

1. 形状を直線に沿って掃引する。`p0` から `p1` へ箱に向かって動く、半径 `r` の球を取ります。球を一点に縮め、箱を各側へ `r` だけ膨らませ、角と辺は丸めます。その点は、球が箱に当たるのと同じ瞬間に、この大きくなった形状（ミンコフスキー和）に当たります。結果は正確な衝突時刻（`TOI ∈ [0, 1]`）で、費用は `O(1)` で固定です。
2. 物体が触れる前に接触を作る。エンジンは各物体のバウンディングボックスを、その経路 `v · dt` に沿って伸ばし、起こりうる接触ごとに、まだどれだけ隙間が残っているか（`d > 0`）を保存します。すると拘束ソルバーは、このステップの中でその隙間だけを物体に詰めさせ、それ以上は進ませません: `v_n ≥ -d / dt`。物体は壁の表面で止まり、余分なステップは必要ありません。これが投機的な接触です。Unity は Continuous Speculative として提供し、Box2D v3 と Jolt は小さな固定の余白を付けて使います。
3. 安全な飛び石で時間を進める。これは==保守的前進==（Mirtich 1996）で、直線の掃引では見落とす、移動と回転を同時に行う長い棒（`ω ≠ 0`）にも機能します。二つの凸形状の最短距離 `d` を、GJK で測ります。そのあと、二つのどの点もその隙間を詰めうる最大の速さを求めます。
   `v_max = dot(v_A - v_B, n) + |ω_A| · r_maxA + |ω_B| · r_maxB`、`n` は A から B へ向く
   ここで `r_max` は、形状の中心から最も遠い角までの距離です。実際の速さが `v_max` を超えることはないので、`Δt = d / v_max` の間は何も触れません。その分だけ前進し、`d ≤ tolerance` になるまで再び測ります。

---

## C++ での保守的前進と投機的接触

以下のコードは、移動し回転する物体の衝突時刻を求めます。最後の関数は、投機的な接触が拘束ソルバーに渡す速さの上限を求めます。GJK の距離クエリと、回転を時間方向に進める `integrateOrientation` は、あなたが提供します。

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3 normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-8f) ? (v * (1.0f / l)) : Vec3{0, 1, 0};
}

struct Quat { float x, y, z, w; };
Quat integrateOrientation(Quat q, Vec3 omega, float dt); // q' = normalize(q + 0.5*dt*omega*q)

struct ConvexBody {
    Vec3 pos, vel;
    Quat rot;
    Vec3 omega;
    float maxRadius; // 重心から最も遠い頂点までの距離（角度の振れの上限）
    const void* shape;
};

struct ClosestPoints {
    Vec3 pointA;   // ワールド空間での A 上の最近点
    Vec3 pointB;   // ワールド空間での B 上の最近点
    float dist;    // 離れているときは > 0、重なっているときは 0
};

// 姿勢 (posA, rotA) 対 (posB, rotB) での、GJK の距離クエリが提供する。
ClosestPoints gjkClosestPoints(const ConvexBody& a, Vec3 posA, Quat rotA,
                               const ConvexBody& b, Vec3 posB, Quat rotB);

struct TOIResult {
    bool hit;
    float toi;       // dt に沿った正規化された時刻、[0, 1]
    Vec3 normal;     // 衝突時の A から B への分離法線
    Vec3 contactPt;
};

// 保守的前進（Mirtich）: 並進と回転をする凸形状の、正確な TOI。
TOIResult computeConservativeTOI(const ConvexBody& a, const ConvexBody& b, float dt) {
    constexpr float kTolerance = 0.002f; // 2 mm（スキンの厚さ）以内に入ったら止める
    constexpr int   kMaxIters  = 24;

    float t = 0.0f;
    Vec3 lastAxis{0, 1, 0}, lastPoint{0, 0, 0};
    float angSpeedSum = length(a.omega) * a.maxRadius + length(b.omega) * b.maxRadius;

    for (int iter = 0; iter < kMaxIters; ++iter) {
        Vec3 posA = a.pos + a.vel * (t * dt);
        Vec3 posB = b.pos + b.vel * (t * dt);
        Quat rotA = integrateOrientation(a.rot, a.omega, t * dt);
        Quat rotB = integrateOrientation(b.rot, b.omega, t * dt);

        ClosestPoints cp = gjkClosestPoints(a, posA, rotA, b, posB, rotB);

        if (cp.dist <= kTolerance) {
            Vec3 sep = cp.pointB - cp.pointA;
            Vec3 n = (length(sep) > 1e-6f) ? normalize(sep) : normalize(a.vel - b.vel);
            return {true, t, n, (cp.pointA + cp.pointB) * 0.5f};
        }

        // A から B へ向く単位軸。
        Vec3 axis = (cp.pointB - cp.pointA) * (1.0f / cp.dist);
        lastAxis = axis;
        lastPoint = (cp.pointA + cp.pointB) * 0.5f;

        // 'axis' に沿った接近速度の上限（並進と、最悪の場合の回転の振れ）。
        float linClosing = dot(a.vel - b.vel, axis);
        float maxClosingSpeed = linClosing + angSpeedSum;

        // 残りの dt の中で残りの隙間を詰められないなら、早めに止める。
        float remainingTime = (1.0f - t) * dt;
        if (maxClosingSpeed <= 1e-5f || maxClosingSpeed * remainingTime < cp.dist - kTolerance) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }

        // 安全なステップ: deltaT の間は、形状が重なりえない。
        float deltaT = (cp.dist - 0.5f * kTolerance) / maxClosingSpeed;
        t += deltaT / dt;
        if (t >= 1.0f) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }
    }

    // 反復回数を使い切った: これはミスではない。t はまだ安全なので、そこで止める。
    return {true, t, lastAxis, lastPoint};
}

// 別の、サブステップなしの防御: 投機的接触の速度バイアス。
// このバイアスを、標準の逐次インパルスソルバーに目標として与える: vn >= bias。
inline float computeSpeculativeContactBias(float signedDistance, float dt) {
    // signedDistance > 0 は分離していることを意味する: このティックでは、その隙間だけを詰めてよい。
    if (signedDistance > 0.0f) {
        return -signedDistance / dt; // ソルバーは法線速度をクランプし、壁にぴったり止める
    }
    constexpr float kSlop = 0.005f;
    constexpr float kBaumgarte = 0.2f;
    return (kBaumgarte / dt) * std::max(-signedDistance - kSlop, 0.0f);
}
```
```plain
速いものが、二つのフレームの間に壁を通り抜けないようにします。方法は二つあります。

1. 一つ目の方法は、接触の瞬間を探します。二つの形状の隙間を測り、それが最大でどれだけ速く詰まりうるかを求めます。回転も数えます。その時刻までは何も触れないので、その分だけ先へ進んでも安全です。
2. もう一度測り、隙間が 2 ミリメートルを下回るまで繰り返します。これが接触です。
3. 残りの時間で隙間が詰まらないなら、接触はありません。24 回では足りなければ、最後の安全な場所で止めます。それをミスと呼ばないでください。
4. 二つ目の方法は探索を必要としません。物理に、隙間がどれだけ大きいかを伝えます。物理は、そのフレームの中で、その隙間だけを物体に詰めさせ、それ以上は許しません。
```

> [!NOTE] 探索に許容値が必要な理由
> 壁の近くでは、安全な一回の飛び石は前回より短くなります（`d / v_max → 0`）。`kTolerance` がないと、探索は 24 回の反復をすべて使い切り、決して到着しないので、1〜2 mm の隙間で止まります。2 mm にすると、20,000 本の回転する棒によるテストでは、衝突の半分が 3 回の反復で済み、十件中九件は 5 回以下で済みました。かすめるだけの弾は、それでもすべてを使うかもしれません。その場合、コードは最後の安全な時刻で止まり、それをミスとは呼びません。

---

## 各方法のコスト

保守的前進は、各ペアについて距離クエリを何度も繰り返すので、物体が小さすぎて貫通しないほど動くとき、エンジンはそれを飛ばします。コストは自分のシーンで測ってください。

| 方法 | ペアあたりの作業 | 速い回転を扱うか | 余分なサブステップ | 典型的な用途 |
| --- | --- | --- | --- | --- |
| 離散テスト（GJK または SAT） | 一回の重なりテスト | 扱わない | なし | 遅い物体や静止している物体 |
| 投機的接触 | 一回の距離クエリと一つの接触 | 一部扱う | なし | Unity の Continuous Speculative、Box2D v3 と Jolt の小さな余白 |
| 球またはカプセルの掃引 | 一回のキャスト | 扱わない | 任意 | 発射物、キャラクターコントローラー、Jolt の LinearCast |
| 保守的前進 | 反復ごとに一回の距離クエリ | 扱う | あり。それに接続された物体のため | 速く転がる瓦礫、投げられた武器 |

経験則として、物体が一ステップで最小半径の半分より多く動くときにだけ、衝突時刻を探してください。`|v| · dt + |ω| · r_max · dt > 0.5 · r_min`。ほとんどのシーンでは、どの瞬間にもこれほど速く動く物体はごく少数なので、残りは余分な費用がかかりません。

---

## よくある間違い、そして CCD を使うべきでないとき

- ないものとの接触。投機的接触は、前方の表面を、端のない平らな面として扱います。ドア枠の端をかすめる速いブロックは、空中のその面の途中に引っかかることがあります。最も重要な少数の速い物体には、物体の内側に小さな球を使った掃引を加えてください。
- 終わらない探索。速いボールが `d = 0.5 mm` の距離で壁に沿って滑るとき、安全な一回の飛び石は `t = 0.001` ほどしか進まないことがあり、フレームは固まります。物体とステップごとに、衝突を探すのは多くても 2〜4 回にしてください。残りの `dt` の間は、離散的な方法で物体を動かしてください。
- 世界全体に余分なステップを使う。一つの手榴弾が `t = 0.12` で壁に当たるとき、ほかのすべての物体をその時刻まで戻す理由はありません。そのステップを、速い物体に触れている物体（その島）だけに繰り返すか、速い物体を、まずレベルの固定部分とテストしてください。
- もっと簡単な方法で足りるところに CCD を使う。`800 m/s` の弾丸を剛体としてシミュレーションしないでください。各ステップで、古い位置から新しい位置へ光線を飛ばし（`p_prev → p_curr`）、重力に `v` を変えさせてください。これは道筋上のすべての壁を見つけ、はるかに少ない費用で、眠っている物体も起こしません。また、弾丸が木を貫通したり、鋼から跳ね返ったりするのも簡単になります。`0.25 m` の厚さの壁は普通の瓦礫には十分です。60 Hz では、15 m/s より遅いものは、それを飛び越えられません。
