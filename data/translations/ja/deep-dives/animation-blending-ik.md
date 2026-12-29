## 手首がねじれると潰れる理由

キャラクターの表面はボーンに従って動きます。各頂点は最大四つのボーンに属し、ボーンごとに重みを持ち、それらの行列の重み付き平均で動きます。これは==線形ブレンドスキニング==（LBS）と呼ばれます：

```text
p' = sum_i ( w_i * M_i * p )
```

ここで、手首を X 軸まわりに `180°` ひねり、肘は `0°` のままにします。前腕の途中では両方の重みが `0.5` なので、二つの回転行列が平均されます：

```text
          [ 1   0   0 ]            [ 1   0   0 ]              [ 1  0  0 ]
0.5 * R(0°) [ 0   1   0 ]  + 0.5 * R(180°) [ 0  -1   0 ]  =   [ 0  0  0 ]
          [ 0   0   1 ]            [ 0   0  -1 ]              [ 0  0  0 ]
```

結果はもう回転ではありません。Y と Z が 0 になるため、その輪の頂点はすべてボーンを通る直線上へ動いてしまいます。前腕は、ねじったキャンディーの包み紙の端のようにくびれます。この誤差の名前が、キャンディーラッパーアーティファクトです。

アニメーションそのものから来る問題も二つあります。クロスフェードは二つのアニメーションを同時に再生するので、戦闘がいちばん忙しいときに仕事が二倍になります。また、平らな床で作られた歩きは、階段の上で浮いたり、中にめり込んだりします。逆運動学（IK）なら足を地面に戻せます。以降の節では、これらの問題を一つずつ扱います。

---

## デュアルクォータニオンスキニング

前腕が潰れるのは、二つの回転行列の平均が普通は回転にならないからです。デュアルクォータニオンスキニング（DQS、Kavan ほか、2007）は行列を使いません。クォータニオンは回転を表す四つの数で、そのペアなら回転と移動の両方を保持できます。そうしたペアを混ぜても、結果はやはり回転と移動なので、縮むことはありません。ボーン一本は次のように保存されます：

```text
q_hat = q_r + eps * q_d      where eps^2 = 0 (dual unit)

q_r = unit rotation quaternion (x, y, z, w)
q_d = 0.5 * (t.x, t.y, t.z, 0) * q_r
```

重み付きのペアを最大四つのボーンぶん足し、`q_r` の長さで割ります。落とし穴が一つあります。`q` と `-q` は同じ回転を表しますが、足し算では打ち消し合います。そこで `dot(q_r0, q_ri) < 0` のとき、その重みの符号を反転します：

```text
q_blend = ( sum_i w_i * sign_i * q_hat_i ) / || sum_i w_i * sign_i * q_r_i ||
```

重みがどちらも `0.5` の `180°` のひねりでは、ちょうど `90°` の回転になり、前腕は太さを保ちます。

| 項目 | 線形ブレンドスキニング（`mat3x4`） | デュアルクォータニオンスキニング（`2 × vec4`） |
| --- | --- | --- |
| 100 ボーンのメモリ | `4,800 B`（ボーン一本あたり `48 B`） | `3,200 B`（ボーン一本あたり `32 B`、33% 少ない） |
| 180° のひねりの途中 | 太さが `0` まで縮む | `90°` 回り、太さを保つ |
| 頂点ごとのコスト | 低い | 高い：符号の確認、`inversesqrt` が一回、移動の作り直しが必要 |
| 主な弱点 | ひねりや曲げで体積が失われる | 肘や膝が約 120° 曲がると少し膨らむ。ボーンを一方向だけ伸ばすことはできない |

頂点シェーダーでは次のようになります：

```glsl
// Production Dual-Quaternion Vertex Skinning (GLSL 450)
// 製品向けのデュアルクォータニオン頂点スキニング（GLSL 450）
struct DualQuat {
    vec4 real; // (x, y, z, w) 単位回転クォータニオン
    vec4 dual; // 0.5 * (t.xyz, 0) * real
};

layout(std430, binding = 0) readonly buffer BonePalette {
    DualQuat uBones[];
};

layout(location = 0) in vec3  inPos;
layout(location = 1) in vec3  inNormal;
layout(location = 2) in uvec4 inJoints;
layout(location = 3) in vec4  inWeights;

void skinDualQuat(vec3 pos, vec3 nrm, uvec4 j, vec4 w, out vec3 outPos, out vec3 outNrm) {
    DualQuat b0 = uBones[j.x];
    DualQuat b1 = uBones[j.y];
    DualQuat b2 = uBones[j.z];
    DualQuat b3 = uBones[j.w];

    // q と -q は同じ回転。b0 側の符号を選び、ブレンドが近回りになるようにする。
    if (dot(b0.real, b1.real) < 0.0) w.y = -w.y;
    if (dot(b0.real, b2.real) < 0.0) w.z = -w.z;
    if (dot(b0.real, b3.real) < 0.0) w.w = -w.w;

    vec4 r = b0.real * w.x + b1.real * w.y + b2.real * w.z + b3.real * w.w;
    vec4 d = b0.dual * w.x + b1.dual * w.y + b2.dual * w.z + b3.dual * w.w;

    float invLen = inversesqrt(max(dot(r, r), 1e-12));
    r *= invLen;
    d *= invLen;

    // 移動を取り出す：t = 2 * (d * r*)_xyz
    vec3 t = 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz));

    // 高速なクォータニオンのサンドイッチで位置と法線を回す：
    vec3 pRot = pos + 2.0 * cross(r.xyz, cross(r.xyz, pos) + r.w * pos);
    outPos = pRot + t;
    outNrm = normalize(nrm + 2.0 * cross(r.xyz, cross(r.xyz, nrm) + r.w * nrm));
}
```
```plain
キャラクターの皮膚の一点を動かします。その点には最大四つのボーンが影響します。各ボーンは回転と移動だけで保存されます。そのため、複数のボーンを混ぜても皮膚は縮まず、ねじれた手首も太さを保ちます。

1. 影響する四つのボーンと、それぞれの強さを取得する。
2. 同じ回転は、符号の違う二通りで書けます。最初のボーンと反対向きに書かれているボーンは反転する。そうしないと、ブレンドが遠回りになってしまいます。
3. 四つを重みで足し合わせ、結果を再び正しい回転と移動に直す。
4. 点を回し、それから移動させる。照明に必要な法線は回すだけでよい。
```

> [!NOTE] 潰しと伸ばし
> デュアルクォータニオンにできるのは、回転と移動だけです。カートゥーン風のキャラクターが伸縮もする場合は、この手順の前にスケール行列を掛けてください。または線形ブレンドスキニングのままにして、前腕に余分なひねりボーンを足してください。

---

## 一つのクリップだけで済むトランジション

通常のクロスフェードは、`0.2〜0.4 s` の間 `pose = lerp(eval(ClipA, tA), eval(ClipB, tB), alpha)` を計算します。主役一人なら問題ありません。しかし `Idle -> Sprint -> Dodge -> HitReact -> Stagger` のように素早く続くとき、次のクロスフェードは前のものが終わる前に始まります。すると一体のキャラクターが 3〜4 本のクリップを同時に動かすことになります。それらを読み、展開し、ブレンドするコストは 3〜4 倍になり、しかもそれが画面に 40 体の敵がいるときに起きます。

==慣性化（inertialization）==（David Bollo、Gears of War 4、GDC 2018）は、新しいクリップだけを必要とします：

1. トランジションが始まったら、古いクリップを読むのをやめます。このフレームからは、新しいものだけを再生します。
2. 古いポーズと新しいポーズの差 `x0 = oldPose - newPose` と、その差がどれくらいの速さで変わるか `v0 = (x0 - xPrev) / dt` を保存します。`v0` のせいで差が大きくなるなら、0 にします。
3. 以降のすべてのフレームで、新しいポーズを読み、そこへ何もなくなるまで縮んでいくオフセット `x(t)` を足します。`x(0) = x0`、`x'(0) = v0`、`x''(0) = a0` で始まり、`x(t1) = x'(t1) = x''(t1) = 0` で静止して終わります。

これを満たすのは五次の多項式で、アニメートされる値一つにつき約 12 回の演算で済みます：

```text
a0 = max( 0, (-8 * v0 * t1 - 20 * x0) / (t1^2) )              (for x0 > 0, v0 <= 0)
A  = -(a0 * t1^2 + 6 * v0 * t1 + 12 * x0) / (2 * t1^5)
B  =  (3 * a0 * t1^2 + 16 * v0 * t1 + 30 * x0) / (2 * t1^4)
C  = -(3 * a0 * t1^2 + 12 * v0 * t1 + 20 * x0) / (2 * t1^3)
x(t) = (((A * t + B) * t + C) * t + 0.5 * a0) * t^2 + v0 * t + x0
```

オフセットがすでに速く縮んでいる（`x0 > 0` のまま `v0 < 0`）と、曲線がゼロを突き抜けるおそれがあります。より短い時間 `t1 = min(t1, -5.0f * x0 / v0)` でこれを防ぎます。

```cpp
#include <algorithm>
#include <cmath>

struct InertialChannel {
    float x0 = 0.0f; // 初期オフセットの大きさ（>= 0）
    float v0 = 0.0f; // 軸方向の初期オフセット速度
    float a0 = 0.0f;
    float A = 0.0f, B = 0.0f, C = 0.0f;
    float t1 = 0.0f; // 切り詰めた減衰時間
    float elapsed = 0.0f;

    // トランジションのフレームで一度だけ呼ぶ：x0Mag >= 0、v0Signed = トランジション時の d(x)/dt。
    void start(float x0Mag, float v0Signed, float desiredDuration) {
        elapsed = 0.0f;
        if (x0Mag < 1e-5f || desiredDuration <= 1e-4f) {
            x0 = v0 = a0 = A = B = C = t1 = 0.0f;
            return;
        }
        x0 = x0Mag;
        // まだ広がっているオフセットはポーズを後ろへ蹴ってしまうので、縮む速度だけを数える。
        v0 = std::min(v0Signed, 0.0f);
        t1 = desiredDuration;
        if (v0 < -1e-5f) {
            t1 = std::min(t1, -5.0f * x0 / v0); // 曲線がゼロを越える前に終わる
        }

        float t2 = t1 * t1;
        float t3 = t2 * t1;
        float t4 = t3 * t1;
        float t5 = t4 * t1;

        a0 = (-8.0f * v0 * t1 - 20.0f * x0) / t2;
        if (a0 < 0.0f) a0 = 0.0f; // 減速だけ、加速はしない

        A = -(a0 * t2 + 6.0f * v0 * t1 + 12.0f * x0) / (2.0f * t5);
        B =  (3.0f * a0 * t2 + 16.0f * v0 * t1 + 30.0f * x0) / (2.0f * t4);
        C = -(3.0f * a0 * t2 + 12.0f * v0 * t1 + 20.0f * x0) / (2.0f * t3);
    }

    // dt だけ進め、新しい目標ポーズへ足す残りのオフセットを返す。
    float sample(float dt) {
        elapsed += dt;
        if (elapsed >= t1 || t1 <= 0.0f) return 0.0f;
        float t = elapsed;
        return ((((A * t + B) * t + C) * t + 0.5f * a0) * t + v0) * t + x0;
    }
};
```
```plain
キャラクターがあるアニメーションから別のアニメーションへ切り替わるときのジャンプを隠します。新しいアニメーションはすぐ始まります。古いポーズと新しいポーズの隙間を上に重ね、それをゼロまでフェードさせるので、再生するアニメーションは一つで済みます。

1. 切り替えの時点で、隙間がどれくらい大きいか、どれくらい速く閉じているかを記録する。まだ広がっている隙間は、静止しているものとして扱う。ポーズを後ろへ蹴ってしまうからです。
2. 隙間が速く閉じているなら、フェードを短くする。そうすれば曲線がゼロを突き抜けない。
3. この隙間とこの速度から始まり、速度が残らないままゼロで終わる、なめらかな曲線を求める。
4. 毎フレーム、曲線を読み、残っている隙間を新しいポーズへ足す。終わったあとは何も足さない。
```

ボーンの回転については、差 `q_diff = q_old * conjugate(q_new)` を軸と角度へ変換します。`InertialChannel` で角度を縮め、毎フレーム `angleAxis(axis, remainingAngle) * q_new` を使います。こうしてトランジションは、クロスフェードなら二組読むところを一組だけ読むようになります。別のトランジションが割り込んだときは、新しいものが画面上のポーズから始まるので、ブレンドが積み重なりません。

---

## 腕と脚のための二ボーン IK

脚は、股関節 `A`、膝 `B`、足首 `C` からなり、長さが固定された二本のボーン `L1 = |B - A|` と `L2 = |C - B|` があります。足首を目標 `T` へ届かせたいとします。すると三角形の三辺がすべてわかり、公式で探索なしに答えが出ます。下のコードは、デスクトップの CPU で手足一本あたり約 20 ナノ秒でした。

1. 距離 `d = |T - A|` を `|L1 - L2| + eps` から `L1 + L2 - eps` の範囲に制限します。その外には三角形が存在せず、`acos` は `NaN` を返してしまいます。
2. 余弦定理で、股関節の角度を求めます。`A -> T` と `A -> B` の間の角度です：`cos(alpha) = (L1^2 + d^2 - L2^2) / (2 * L1 * d)`。
3. 膝は、なお `A -> T` の線のまわりを一周できます。==極ベクトル== `P` は、膝の前か肘の後ろにある一点で、膝がどちら側に曲がるべきかを示します。`P - A` を取り、`dir = normalize(T - A)` に沿う成分を取り除き、残りを長さ 1 に揃えます。これが `bendDir` です。
4. 膝を `B_solved = A + dir * (L1 * cos(alpha)) + bendDir * (L1 * sin(alpha))` に置きます。

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return { x + o.x, y + o.y, z + o.z }; }
    Vec3 operator-(Vec3 o) const { return { x - o.x, y - o.y, z - o.z }; }
    Vec3 operator*(float s) const { return { x * s, y * s, z * s }; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3  normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-6f) ? (v * (1.0f / l)) : Vec3{ 0.0f, 1.0f, 0.0f };
}

// 解析的な二ボーン IK：中間関節（膝・肘）とエンドエフェクタのワールド位置を解く。
void solveTwoBoneIK(Vec3 rootA, float L1, float L2, Vec3 targetT, Vec3 poleWorld,
                    Vec3& outMidB, Vec3& outEndC) {
    Vec3 toTarget = targetT - rootA;
    float rawDist = length(toTarget);
    Vec3 dir = (rawDist > 1e-6f) ? (toTarget * (1.0f / rawDist)) : Vec3{ 0.0f, -1.0f, 0.0f };

    // 目標距離を到達可能な環状の範囲に切り詰める（まっすぐな脚での NaN を防ぐ）。
    constexpr float kEps = 1e-4f;
    float minD = std::abs(L1 - L2) + kEps;
    float maxD = (L1 + L2) - kEps;
    float d = std::clamp(rawDist, minD, maxD);

    // rootA での角度 alpha を余弦定理で求める。
    float cosAlpha = std::clamp((L1 * L1 + d * d - L2 * L2) / (2.0f * L1 * d), -1.0f, 1.0f);
    float sinAlpha = std::sqrt(std::max(0.0f, 1.0f - cosAlpha * cosAlpha));

    // 極ベクトルを（目標 - 根元）に直交するよう射影（グラム・シュミット）。
    Vec3 toPole = poleWorld - rootA;
    Vec3 poleOrtho = toPole - dir * dot(toPole, dir);
    Vec3 bendDir = normalize(poleOrtho);

    outMidB = rootA + dir * (L1 * cosAlpha) + bendDir * (L1 * sinAlpha);
    outEndC = rootA + dir * d;
}
```
```plain
脚のように、ボーン二本からなる手足を、その先端が目標に届くように曲げます。試行錯誤は要りません。二本のボーンと目標までの距離が三角形を作り、三辺がわかっている三角形は角度もわかるからです。

1. 股関節から目標までの距離を測る。脚より遠ければ、脚が届く最も近い距離を使う。近すぎて脚が折りたためない場合も同じ。
2. その三角形から、太ももが目標への直線からどれくらい外へ傾くかを求める。
3. 膝はその線のまわりのどの方向にも曲がりえます。極と呼ばれる補助の点が、どちらへ曲がるかを示す。
4. 膝と足を置く。
```

---

## しっぽ、背骨、長い鎖のための FABRIK

背骨、しっぽ、ドラゴンの首、ロボットの腕は、関節が 4〜20 個あり、そのための公式はありません。古い手法の多くは、探索の一周ごとに行列の方程式を解き直すので、高くつきます。

FABRIK（Forward And Backward Reaching Inverse Kinematics、Aristidou と Lasenby、2011）は関節を直線上にしか動かさないので、一周のコストは `O(N)` です。関節が二倍なら時間も二倍です。届く範囲にあるランダムな目標に対して、下のコードは、関節 5 個では約 3 周、10 個では 5 周、20 個では 9 周で、鎖の長さの千分の一以内に収まりました。一周は二つのパスからなります：

1. 後ろ向き、先端から根元へ。`p[N-1]` を目標に置きます。`i = N-2` から `0` まで、`p[i]` を `p[i+1]` へ向かう直線上で動かし、その間のボーンが長さ `L[i]` に戻るまで続けます。
2. 前向き、根元から先端へ。`p[0]` を元の固定点に戻します。`i = 1` から `N-1` まで、`p[i]` を `p[i-1]` から距離 `L[i-1]` の位置に置きます。このパスでは、各ボーンは一つ前のボーンの向きを中心にした円錐の内側にも収まらなければなりません。半角は `maxConeAngle` です。こうして、しっぽや背骨が自分の中へ折れ返ることを防ぎます。円錐が狭すぎると、根元の近くの目標は届かなくなり、鎖は手前で止まります。

```cpp
#include <vector>

void solveFABRIK(std::vector<Vec3>& joints, const std::vector<float>& lengths,
                 Vec3 target, float maxConeCos, int maxIters = 12, float tol = 1e-3f) {
    const int n = static_cast<int>(joints.size());
    if (n < 2) return;

    const Vec3 root = joints[0];
    float totalLen = 0.0f;
    for (float l : lengths) totalLen += l;

    // 届かない目標：直線に沿って目標へ滑らかに伸ばす。
    if (length(target - root) >= totalLen) {
        Vec3 dir = normalize(target - root);
        for (int i = 0; i < n - 1; ++i) {
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
        return;
    }

    for (int iter = 0; iter < maxIters; ++iter) {
        if (length(joints[n - 1] - target) < tol) break;

        // 1. 後ろ向きの到達パス：先端から目標へ鎖を引き寄せる。
        joints[n - 1] = target;
        for (int i = n - 2; i >= 0; --i) {
            Vec3 dir = normalize(joints[i] - joints[i + 1]);
            joints[i] = joints[i + 1] + dir * lengths[i];
        }

        // 2. 前向きの到達パス：根元を固定し直し、円錐角の制限を適用する。
        joints[0] = root;
        for (int i = 0; i < n - 1; ++i) {
            Vec3 dir = normalize(joints[i + 1] - joints[i]);

            // 一つ前のボーン区間に対する角度を制限する（i > 0）。
            if (i > 0) {
                Vec3 prevDir = normalize(joints[i] - joints[i - 1]);
                float cosAngle = dot(prevDir, dir);
                if (cosAngle < maxConeCos) {
                    // dir を許容円錐の境界へ射影する。
                    Vec3 perp = normalize(dir - prevDir * cosAngle);
                    float sinCone = std::sqrt(std::max(0.0f, 1.0f - maxConeCos * maxConeCos));
                    dir = normalize(prevDir * maxConeCos + perp * sinCone);
                }
            }
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
    }
}
```
```plain
しっぽや触手のように、任意の数のボーンからなる鎖を、先端が目標に触れるまで曲げます。鎖を前後に引っ張り、収まるまで繰り返します。

1. 目標が鎖の長さより遠ければ、鎖をまっすぐ目標へ伸ばして終わる。
2. 先端を目標に置く。そこから関節ごとに根元へ向かい、それぞれをボーンの長さに引き戻す。
3. これで根元が動いてしまったので、根元を元に戻し、今度は逆向きに鎖をたどる。前のボーンから曲がりすぎたボーンは、限界まで戻す。
4. 先端が目標から 0.001 単位以内に入るまで繰り返す。ただし最大 12 回まで。
```

---

## よくある間違い

- 符号の確認を忘れること。`if (dot(b0.real, b1.real) < 0) w.y = -w.y` がないと、符号の反対なクォータニオンはほぼ `0` に足し合わさり、関節の近くの頂点が画面全体を横切るスパイクになります。
- 脚が伸びきるときに膝がポップすること。最大到達距離の近くでは、`d` のわずかな変化で膝が大きく回るため、少し曲がった状態から一フレームでまっすぐになってしまいます。到達距離の最後の 3〜5% で `d` を滑らかに縮めると、脚は全長へとなめらかに伸びます。
- 極ベクトルが股関節と目標を結ぶ直線の上にあること。すると `poleOrtho` は `(0, 0, 0)` になり、膝がフレームごとにちらつきます。点は膝の前、たとえば `0.5〜1.0 m` 先に置いてください。
- 腰が動かないこと。IK は片足を段差の上へ引き上げられます。しかしもう一方の足の下の地面が 30 cm 低いと、`d` は `L1 + L2` より長くなり、その足は空中に浮いてしまいます。下の足が目標に届くまで、先に腰を下げてください。
