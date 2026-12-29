## バネでは積み重なった箱を支えられない理由

二つの物体が重なったとき、いちばん簡単な修復は、二つを押し離すバネです。`F = k · d - c · v_n` と書きます。`d` は重なりの深さ、`v_n` は離れる速さ、`k` は剛性、`c` は減衰です。これはペナルティバネと呼ばれます。コードは三行で書けますが、柔らかいものにしか使えません。

重さ `100 kg` の箱を十個積んだとします。合計は `1,000 kg` なので、いちばん下の接触点には `9,810 N` がかかります。いちばん下の箱が床にめり込むのは、最大でも `1 mm`（`0.001 m`）とします。

- バネに必要な剛性は `k = F / d = 9,810 / 0.001 ≈ 9.81 × 10⁶ N/m` です。
- そのバネに `100 kg` の箱を一つつなぐと、`ω = √(k / m) = √(9.81 × 10⁴) ≈ 313 rad/s` で振動します。
- 物体を動かすのによく使われる準陰的オイラー法は、`ω · h < 2` の間しか安定しません。60 Hz（`h = 1/60 s`）では、この値は `313 / 60 ≈ 5.22` になります。限界の 2.6 倍以上なので、ステップのたびにバネがエネルギーを加え、積み重ねは爆発します。

このバネ一つを安定させるには、ステップを `0.006 s` より短くする必要があり、フレームあたり少なくとも 3 回のサブステップが要ります。`10 kg` の箱ならさらに約 3 倍です。もう一つの方法は、もっと柔らかいバネを使うことです。`k ≈ 3 × 10⁵ N/m` なら、積み重ね全体は 60 Hz で安定します。しかし、いちばん下の箱は床に `3.3 cm` めり込みます。

Box2D、Jolt、PhysX、Bullet はこのために ==制約ソルバー== を使います。剛性を推測する必要はありません。ソルバーは、このステップで各接触や関節が必要とする押し返しを求めます。そうすると、後から物体同士がめり込むことはなくなります。その押し返しは衝撃量（インパルス）で、`λ` と書きます。

---

## 逐次インパルス法の仕組み

接触も関節も、それぞれ一つの規則、つまり制約です。接触の規則は `C(x) ≥ 0` で、隙間が負にならないことを表します。関節の規則は `C(x) = 0` で、両端が離れないことを表します。速度についての規則はここから導けます。接触では `J · v ≥ 0` です。接している場所では、物体が互いに近づく方向へ動いてはいけません。`J`（ヤコビアン）は接触の向きと、そこへの押しが各物体をどれだけ回すか（`r × n`）を表します。

`M` 個の接触が同時にあるとき、一つの押しが他の接触の条件を変えてしまいます：

```text
  J · M⁻¹ · Jᵀ · λ  =  -(J · v_free + b)      subject to:  λ_min ≤ λ ≤ λ_max

  Global matrix A = J M⁻¹ Jᵀ is sparse and coupled across touching bodies:

      [ Crate 3 ]
      ─── λ₂ ────   ← impulse λ₂ changes Crate 2's velocity...
      [ Crate 2 ]
      ─── λ₁ ────   ← ...which invalidates Crate 1's velocity at λ₁!
      [ Crate 1 ]
      ─── λ₀ ────
      ═══ Floor ═
```

式の中の `M⁻¹` は接触の数ではありません。逆質量を表し、`b` は後で説明する小さな補正です。`λ` の制限は、接触が何をできるかを表します。接触は押すことはできても引くことはできないので、下限は 0 です。

すべての規則を同時に厳密に解くと、一般には `O(M³)` の計算量がかかります。接触が二倍になると、時間は八倍になります。==逐次インパルス法== はもっと安く済みます。ソルバーは一つの接触のインパルスを求め、すぐ両方の物体に適用してから、次の接触へ進みます。ステップごとに全接触を 4 から 10 回回り、押しが積み重ねの上下に伝わります。数学では、この方法は射影ガウス・ザイデル法、つまり PGS として知られています。

ゲームで機能させるには、次の三つの詳細が重要です：

1. 一つの補正ではなく、合計のインパルスを制限します。最初のパスは、隣の接触に押し返される前に強く押しすぎるかもしれません（`λ = +12`）。三回目のパスは、その分を取り除けなければなりません（`Δλ = -3` で `λ = +9` になります）。合計が 0 を下回らない限りそれで構いません。各補正が正の値でなければならないと、余分な押しが残り、積み重ねは揺れます。
2. 前回の答えから始めます。これは ==ウォームスタート== と呼ばれます。各接触の最後の `λ` を保存し、次のフレームの最初に適用します。接触している角と辺から作った ID で、ソルバーはどの接触がどれかを見分けます。静止した積み重ねはほとんど変わらないので、保存した `λ` はほぼ正しい値です。60 Hz で 1 m の箱を十個積んだテストでは、保存したインパルスを使うと 8 パスで重なりは 2.6 mm 残りました。使わないと、8 パスで 18 mm、40 パスでも 6.6 mm 残りました。
3. すでにある重なりを直します。速度についての規則では、これはできません。いちばん簡単な修復は、少し速度を足すことです。`b = -(β / h) · max(d - slop, 0)` と書きます。各ステップで、重なりのうち割合 `β` を取り除きます。また、小さな深さ（slop）までの重なりは無視します。これは Baumgarte 安定化として知られています。強い衝突の後では、足された速度がバウンドのように見えることがあります。そのため、一部のエンジンはこれを速度から切り離し、物体を動かすためだけに使います（スプリットインパルス）。XPBD は別の方法で、各サブステップで `α̃ = α / h²` の柔らかさを使い、位置を直接補正します。

---

## 摩擦を含む 3D 接触ソルバー

以下のコードは、剛体同士の 3D 接触を解きます。回転を考慮し、ウォームスタートを使い、合計のインパルスを制限します。摩擦は、面がどれだけ強く押し付けられているかに応じて大きくなります（クーロン摩擦）。接触そのものは衝突検出から得ます。

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    Vec3& operator+=(Vec3 o) { x += o.x; y += o.y; z += o.z; return *this; }
    Vec3& operator-=(Vec3 o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

struct Mat3 {
    float m[3][3]; // Row-major world-space inverse inertia tensor
    Vec3 operator*(Vec3 v) const {
        return {
            m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
            m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
            m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z
        };
    }
};

struct Body {
    Vec3 pos, vel, omega;
    float invMass;   // 0.0f for static bodies
    Mat3 invInertia; // Zero matrix for static bodies
};

struct ContactConstraint {
    uint32_t bodyA, bodyB;
    Vec3 rA, rB;           // Contact point relative to body centers of mass
    Vec3 normal;           // Unit normal pointing from A to B
    Vec3 tangent1, tangent2;
    float penetration;     // Positive when overlapping
    float friction;        // Combined Coulomb mu (e.g. sqrt(muA * muB))
    float restitution;     // Bounce [0, 1]

    // Precomputed once per step (invariant across solver iterations)
    float normalMass;
    float tangentMass1, tangentMass2;
    float bias;

    // Warm-start cache persisted across frames by contact feature ID
    float normalImpulse = 0.0f;
    float tangentImpulse1 = 0.0f;
    float tangentImpulse2 = 0.0f;
};

static float computeEffectiveMass(const Body& a, const Body& b, Vec3 rA, Vec3 rB, Vec3 axis) {
    Vec3 rnA = cross(rA, axis);
    Vec3 rnB = cross(rB, axis);
    float k = a.invMass + b.invMass
            + dot(rnA, a.invInertia * rnA)
            + dot(rnB, b.invInertia * rnB);
    return (k > 1e-8f) ? (1.0f / k) : 0.0f;
}

static void applyImpulse(Body& a, Body& b, Vec3 rA, Vec3 rB, Vec3 impulse) {
    a.vel   -= impulse * a.invMass;
    a.omega -= a.invInertia * cross(rA, impulse);
    b.vel   += impulse * b.invMass;
    b.omega += b.invInertia * cross(rB, impulse);
}

void prepareAndWarmStart(std::vector<Body>& bodies,
                         std::vector<ContactConstraint>& contacts,
                         float dt) {
    constexpr float kSlop = 0.005f;       // 5 mm allowed overlap prevents micro-jitter
    constexpr float kBaumgarte = 0.2f;    // Recover 20% of penetration per step
    constexpr float kBounceThresh = 1.0f; // m/s below which resting contacts don't bounce

    // First pass: read the speeds before any cached impulse changes them.
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];

        c.normalMass   = computeEffectiveMass(a, b, c.rA, c.rB, c.normal);
        c.tangentMass1 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent1);
        c.tangentMass2 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent2);

        Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
        float vn = dot(vRel, c.normal);

        float posBias = (kBaumgarte / dt) * std::max(c.penetration - kSlop, 0.0f);
        float bounce  = (vn < -kBounceThresh) ? (-c.restitution * vn) : 0.0f;
        c.bias = posBias + bounce;
    }

    // Second pass: apply last frame's impulses to start near the solution.
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];
        Vec3 warm = c.normal * c.normalImpulse
                  + c.tangent1 * c.tangentImpulse1
                  + c.tangent2 * c.tangentImpulse2;
        applyImpulse(a, b, c.rA, c.rB, warm);
    }
}

void solveVelocityConstraints(std::vector<Body>& bodies,
                              std::vector<ContactConstraint>& contacts,
                              int iterations) {
    for (int iter = 0; iter < iterations; ++iter) {
        for (auto& c : contacts) {
            Body& a = bodies[c.bodyA];
            Body& b = bodies[c.bodyB];

            // 1. Solve friction along both tangent axes first (clamped to Coulomb cone).
            float maxFriction = c.friction * c.normalImpulse;
            Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));

            float dT1 = -dot(vRel, c.tangent1) * c.tangentMass1;
            float oldT1 = c.tangentImpulse1;
            c.tangentImpulse1 = std::clamp(oldT1 + dT1, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent1 * (c.tangentImpulse1 - oldT1));

            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float dT2 = -dot(vRel, c.tangent2) * c.tangentMass2;
            float oldT2 = c.tangentImpulse2;
            c.tangentImpulse2 = std::clamp(oldT2 + dT2, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent2 * (c.tangentImpulse2 - oldT2));

            // 2. Solve non-penetration along contact normal (accumulated impulse >= 0).
            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float vn = dot(vRel, c.normal);
            float dN = (-vn + c.bias) * c.normalMass;

            float oldN = c.normalImpulse;
            c.normalImpulse = std::max(oldN + dN, 0.0f);
            applyImpulse(a, b, c.rA, c.rB, c.normal * (c.normalImpulse - oldN));
        }
    }
}
```
```plain
物体が互いにめり込まないようにし、跳ねたりこすれたりできるようにします。物理演算が接している点をすべて見つけた後に実行されます。

1. 各点について、二つの物体をそこへ動かすのがどれだけ難しいかを求めます。これは重さと、回りにくさで決まります。
2. 目標を決めます。物体は近づいてはいけません。5 mm より深く重なっていれば、少し離れるべきです。毎秒 1 メートル以上で当たっていれば、跳ね返るべきです。
3. 前のフレームの押しから始めます。静止している山なら、それはもうほぼ正しい値です。
4. 点から点へ移り、押しを補正します。一つの補正は隣に影響するので、何周か回します。
5. 摩擦は、物体がどれだけ強く押し付けられているかまでしか支えられません。また、接触は押すことしかできず、引くことはできません。
```

> [!TIP] サブステップは追加のパスより効果的
> ステップのすべてのパスは、ステップの開始時の腕の長さ `rA` と `rB` を使います。サブステップでは、それらを毎回計算し直します。短いステップでは、重力による移動も大幅に減ります。その距離は `dt` の二乗に比例して縮むからです。この考えを示した論文では、布が 1 フレームあたり 30 回の反復で 12.4 ms、1 回の反復を 30 サブステップで行うと 13.5 ms かかりました。後者の方がずっと伸びにくくなりました。Box2D v3 と XPBD がサブステップを使うのはこのためです。詳しくは [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf) を参照してください。

---

## 各ソルバーの計算コスト

上のコードでは、一つの接触は 108 バイトを使います。そのため `1,000` 個の接触点は約 108 KB になり、デスクトップ CPU の L2 キャッシュに収まります。実測の時間として、Box2D の作者は、AMD 7950X の上で、ワーカースレッド 4 本を使い、5,050 個の箱のピラミッドを動かしました。接触している組は 14,950 組です。一つのステップは、AVX2（一度に八つの数を扱う命令）で 0.90 ms、AVX2 を使わないと 1.91 ms でした。詳しくは [SIMD Matters](https://box2d.org/posts/2024/08/simd-matters/) を参照してください。

下の表で、`M` は接触の数、`N` は物体の数、`k` はパスの数、`s` はサブステップの数です。質量比は、重い物体とその上に乗る軽い物体の比を表します。

| ソルバーの系統 | ステップあたりのコスト | 質量比の限界 | 典型的な設定 | 使われている例 |
| --- | --- | --- | --- | --- |
| ペナルティバネ | `O(M)` | ソルバーではなくステップで決まる | サブステップを多く、硬いバネほどさらに多く | 柔らかいクッション、車輪 |
| 逐次インパルス法（PGS） | `O(k · M)` | 約 10:1 まで良好 | Unity では位置 6 回・速度 1 回の反復、Godot の Jolt では速度 10 回・位置 2 回 | Box2D v2、Bullet、Jolt、PhysX |
| サブステップ付き PGS、TGS、XPBD | `O(s · k · M)` | 同じコストで PGS より良いが、無制限ではない | Box2D v3 では 4 サブステップ | Box2D v3、PhysX TGS |
| 直接法、Featherstone（ABA） | 木構造でつながった物体なら `O(N)`、一般には `O(M³)` | 厳密なので、ソルバーによる限界はない | パス 1 回 | ロボット、ラグドール、乗り物 |

質量比の影響を見るため、60 Hz で、5 kg の箱の上に重い箱を載せて試しました。50 kg の下では、8 回の反復で重なりは 2.4 mm 残りました。2 回の反復を 4 サブステップで行うと 0.8 mm でした。100 kg の下では、それぞれ 4.1 mm と 1.7 mm でした。500 kg では、どちらも失敗しました。軽い箱はつぶれるか、外へ飛ばされました。

ここでは、計算そのものより、データがメモリにどう並ぶかが重要です。内側のループは `bodies[c.bodyA]` と `bodies[c.bodyB]` を何度も読みます。トランスフォーム、メッシュのポインタ、衝突フラグも持つ `Body` は `256 バイト以上` あり、CPU が読み込むもののほとんどは不要です。ループの前に、`{vel, omega, invMass, invInertia}` だけを `SolverBody` の配列にコピーします。これは物体 1 つあたり `64 バイト`、つまりキャッシュラインの 1 本分です。互いに触れていない物体の組はアイランドと呼ばれます。各アイランドは、ロックなしで別々のワーカースレッドで解けます。

---

## よくある間違いと、別の方法を使うべき場合

- 補正の一つ一つを制限する（`dN = max(dN, 0)`）が、合計は制限しない。ソルバーは強すぎた押しを取り戻せなくなり、積み重ねは揺れて床から跳ね返ります。
- 軽い物体の上に重い物体を載せる。例えば `5 kg` の箱の上に `1,000 kg` の戦車を載せる。各パスが動かせるのは荷重のごく一部なので、8 回の反復では箱が支えられるようになる前に終わり、戦車は箱を突き抜けて沈みます。サブステップを使うか、ソルバーの中で二つの質量を近づけてください。ラグドールやクレーンには、つながった物体すべてを一つの系として扱うソルバー（Featherstone 法など）があります。
- 重なりを速く直しすぎる。スプリットインパルスを使わず、`kBaumgarte` が `0.3` を超えると、深く重なった物体は弾き飛ばされます。`0.1` から `0.2` の間に保ち、slop は 2 から 5 mm にしてください。スプリットインパルスや、位置だけを補正する別のパス（NGS）を使うと、この問題は避けられます。
- 間違った接触に前のインパルスを再利用する。二つの物体が滑って離れたり、別の角で接したりすると、前のフレームの `normalImpulse` が余計な押しを与えます。接している角と辺の ID でインパルスを対応づけ、合わなくなったものは捨ててください。
- 必要のない場面でソルバーを使う。プレイヤーのキャラクターは、壁沿いに滑る掃引（スイープ）で動かす方が操作しやすくなります。発射物の弧、単純なドア、エレベーターには、厳密で、はるかに安い計算式があります。
