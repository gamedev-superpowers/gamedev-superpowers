## 屋外では一枚の影マップでは足りない理由

影マップは、光の位置から撮ったレベルの絵です。色は保存せず、最も近い面までの距離だけを保存します。ゲームが視点から描くとき、絵の中の各点を参照します。保存された距離より光源から遠い点は、影の中にあります。

これは小さな部屋ではうまくいきます。`2048 × 2048` の一枚のマップを `500 m × 500 m` の屋外レベルに広げると、三つのことが起きます。

1. 影が粗すぎます。マップの一ピクセル（==テクセル==と呼ばれます）は、地面の `500 / 2048 = 24.4 cm` を覆います。幅 `10 cm` の柵の支柱は、二つのテクセルの中心の間に落ちて、まったく影を作らないかもしれません。カメラの近くでは、影の縁が階段状に見えます。
2. 地面が自分自身に影を落とします。テクセルは、その地面のパッチ全体に対して一つの距離を保存します。地面が光から角度 `θ` だけ傾いていると、そのパッチの半分は、保存された距離より奥に来ます。その差は最大で `Δz ≈ 0.5 · texelSize · tan(θ)` です。その部分が暗くなり、縞模様が見えます。これは==シャドウアクネ==です。
3. 影が体から離れます。比較の許容値を大きくすると（深度バイアス `0.05`）、急な地面の縞は隠れます。しかし平らな地面では、影が影を落とすものから押し離されて、足や壁が浮いて見えます。これは==ピーターパン現象==です。

解決には二つの部分があります。距離の違う複数のマップと、地面の傾きに従うバイアスです。

---

## カスケード、テクセルのスナップ、法線オフセット

カメラの近くにあるものは画面の多くのピクセルを覆い、遠くのものはわずかなピクセルしか覆いません。一枚のマップでは、両方に同じ細かさを与えてしまいます。==カスケード式シャドウマップ==（CSM）は、視野を `3〜4` 個の距離の範囲に切り分け、それぞれに独自の `2048 × 2048` のマップを与えます。カメラに近い範囲は短いので、そのテクセルは小さくなります。次の範囲は長くなり、通常は等間隔の段と、一定の倍率で大きくなる段を組み合わせます（Zhang ほか）:

```text
  カメラ ──►│ C0 (0–12m) │   C1 (12–40m)   │     C2 (40–130m)     │   C3 (130–400m)   │
  テクセルのサイズ:  ~1.5 cm       ~4.8 cm              ~16 cm               ~48 cm
  （2048 のマップ、垂直視野 60°、16:9、外接球への当てはめ）

  傾いた面での法線オフセットと一定の深度バイアスの比較:

     光線 ▼                テクセルの平らな深度段
         │  ───[ テクセル ]───     （斜面の半分がテクセルの深度より下に来る！）
         │        ╱ ↖
         │      ╱     N （法線オフセットが、サンプルを N に沿って
         ▼    ╱         texelSize * filter * sin(θ) だけ外へずらす）
```

図の下半分はバイアスを示しています。参照の前に、各点は表面が向いている方向、つまり法線に沿って少し動かされます。この==法線オフセット==が、点を保存された距離より上へ持ち上げます。その大きさはテクセルのサイズと斜面に応じて増えるので、光に向いている地面はほとんど動かず、その影は足元に付いたままです。

まだ一つ問題が残ります。カメラが動いたり回ったりすると、影の縁がずるずる這ったり、ちらついたりします。原因は二つあります。

- マップの大きさが変わります。視野のうちマップが覆う部分にぴったり合わせると、カメラを回すたびにその当てはめが毎フレーム変わり、テクセルも一緒に大きくなったり小さくなったりします。この部分の視野を包む球に合わせてください。球はどの方向からも同じ半径 `R` をもちます。
- マップがテクセルの一部分だけ動きます。カメラが `0.3` テクセル動くと、グリッド全体が `0.3` テクセル動き、すべての縁がわずかに変わります。マップは整数のステップでだけ動かしてください。その中心 `(cx, cy)` を `worldUnitsPerTexel = (2 * R) / shadowMapRes` の倍数へ丸めます。これをテクセルのスナップと呼びます。

---

## コード: C++ のカスケードと GLSL の参照

C++ のコードは、一つのカスケードの行列を、大きさが変わらず中心がスナップされるように組み立てます。深度は `[0, 1]` で、光に近いと 0、遠いと 1 です。

```cpp
#include <algorithm>
#include <array>
#include <cmath>

struct Vec3 { float x, y, z; };
struct Vec4 { float x, y, z, w; };
struct Mat4 { float m[16]; }; // 列優先

// 数学ライブラリから得る前提の補助関数:
Mat4 inverse(const Mat4& a);
Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up);
Mat4 orthoZO(float l, float r, float b, float t, float zNear, float zFar);
Mat4 mul(const Mat4& a, const Mat4& b);
Vec3 transformPoint(const Mat4& m, Vec3 p);

struct Cascade {
    Mat4 lightViewProj;
    float splitDepth;        // このカスケードの遠側のクリップ（ビュー空間の正の Z）
    float worldUnitsPerTexel;
};

// 実用的な分割方式（Zhang ほか 2006）: 対数分割と線形分割を混ぜる。
void computeCascadeSplits(float camNear, float camFar, float lambda,
                          int count, float* outSplits) {
    float ratio = camFar / camNear;
    float range = camFar - camNear;
    for (int i = 0; i < count; ++i) {
        float p = float(i + 1) / float(count);
        float zLog = camNear * std::pow(ratio, p);
        float zLin = camNear + range * p;
        outSplits[i] = lambda * zLog + (1.0f - lambda) * zLin;
    }
}

Cascade buildStabilizedCascade(const Mat4& invCamViewProj,
                               float sliceNear01, float sliceFar01,
                               Vec3 lightDirUnit,
                               int shadowRes,
                               float casterPullback) {
    // 1. この錐台の区間の NDC の 8 隅をワールド空間へ逆投影する。
    std::array<Vec3, 8> corners{};
    int idx = 0;
    for (int z = 0; z < 2; ++z) {
        float ndcZ = (z == 0) ? sliceNear01 : sliceFar01;
        for (int y = 0; y < 2; ++y) {
            for (int x = 0; x < 2; ++x) {
                Vec3 ndc{x ? 1.0f : -1.0f, y ? 1.0f : -1.0f, ndcZ};
                corners[idx++] = transformPoint(invCamViewProj, ndc);
            }
        }
    }

    // 2. 回転に依存しない外接球を計算する（カメラを回したときのちらつきを止める）。
    Vec3 center{0, 0, 0};
    for (Vec3 c : corners) { center.x += c.x; center.y += c.y; center.z += c.z; }
    center.x *= 0.125f; center.y *= 0.125f; center.z *= 0.125f;

    float radius = 0.0f;
    for (Vec3 c : corners) {
        float dx = c.x - center.x, dy = c.y - center.y, dz = c.z - center.z;
        radius = std::max(radius, std::sqrt(dx * dx + dy * dy + dz * dz));
    }
    // 半径を固定の刻みへ切り上げ、ミリ未満の浮動小数点のずれでテクセルの大きさが変わらないようにする。
    radius = std::ceil(radius * 16.0f) / 16.0f;

    // 3. 光源からのビュー行列を作り、原点を影のテクセルの整数倍へスナップする。
    Vec3 up = (std::abs(lightDirUnit.y) > 0.99f) ? Vec3{0, 0, 1} : Vec3{0, 1, 0};
    Mat4 lightView = lookAt({0, 0, 0}, lightDirUnit, up);

    Vec3 centerLS = transformPoint(lightView, center);
    float worldUnitsPerTexel = (2.0f * radius) / float(shadowRes);
    centerLS.x = std::floor(centerLS.x / worldUnitsPerTexel) * worldUnitsPerTexel;
    centerLS.y = std::floor(centerLS.y / worldUnitsPerTexel) * worldUnitsPerTexel;

    // ニアプレーンを後ろへ引き、カメラの後ろにある高い建物や山も影を落とせるようにする。
    float zNear = -centerLS.z - radius - casterPullback;
    float zFar  = -centerLS.z + radius;
    Mat4 lightProj = orthoZO(
        centerLS.x - radius, centerLS.x + radius,
        centerLS.y - radius, centerLS.y + radius,
        zNear, zFar
    );

    // splitDepth は呼び出し側が computeCascadeSplits() から設定する。
    return {mul(lightProj, lightView), 0.0f, worldUnitsPerTexel};
}
```
```plain
大きな世界で、太陽の影を設定します。一枚の影の絵では、足元と地平線の両方を鮮明にはできません。そこで視野を区間に切り、区間ごとに独自の絵を与えます。

1. 切る場所を決める。カメラに近い区間は薄くします。細部が見えるのはそこだからです。
2. 各区間に球をかぶせる。球はカメラが回ってもその大きさを保つので、影はちらつきません。
3. 絵は整数のドット単位でだけ動かす。そうしないと、歩くときに影の縁が這ってしまいます。
4. 絵の開始位置を、太陽の方向へ後ろに下げる。そうすれば、カメラの後ろにある塔も視野へ影を落とせます。
```

シェーダーは、各点のカスケードを選び、`worldUnitsPerTexel` に応じた量だけ法線に沿って点を動かします。そのあと、その場所の周りの 16 か所でマップを読み、答えを平均して柔らかい縁を作ります。これを、距離による比較の割合フィルタリング（PCF）と呼びます。16 か所は渦巻き状の Vogel ディスクに並び、ピクセルごとに違う角度に回転して、模様が見えないようにします。

```glsl
#version 450

layout(binding = 0) uniform sampler2DArrayShadow shadowCascades;

layout(std140, binding = 1) uniform ShadowUniforms {
    mat4  lightVP[4];
    vec4  splitDepths;        // カスケード 0〜3 のビュー空間の遠側の Z
    vec4  texelWorldSize;     // カスケード 0〜3 の worldUnitsPerTexel
    vec4  lightDir;           // 表面から光へ向かう単位ベクトル
    float shadowMapInvRes;    // 1.0 / 2048.0
} sh;

// インターリーブド勾配ノイズ（Jimenez 2014）が、PCF のタップをピクセルごとに回転させる。
float ign(vec2 pixelPos) {
    return fract(52.9829189 * fract(dot(pixelPos, vec2(0.06711056, 0.00583715))));
}

float sampleCascadeShadow(vec3 worldPos, vec3 geomNormal, float viewDepth, vec2 fragCoord) {
    // 1. 正のビュー深度（線形）からカスケードの番号を選ぶ。
    int c = 3;
    if (viewDepth < sh.splitDepths.x)      c = 0;
    else if (viewDepth < sh.splitDepths.y) c = 1;
    else if (viewDepth < sh.splitDepths.z) c = 2;

    // 2. 法線オフセットのバイアス: 光に向いた面では半テクセル、斜めの角度ではそれ以上。
    //    フィルター半径とともに大きくなる。外側のタップほど斜面の下へ遠くまで届くからだ。
    const float FILTER_TEXELS = 2.0;
    float ndl = clamp(dot(geomNormal, sh.lightDir.xyz), 0.0, 1.0);
    float sinTheta = sqrt(max(1.0 - ndl * ndl, 0.0));
    vec3 biasedPos = worldPos + geomNormal * (sh.texelWorldSize[c] * (0.5 + (FILTER_TEXELS + 0.5) * sinTheta));

    vec4 clip = sh.lightVP[c] * vec4(biasedPos, 1.0);
    vec3 ndc  = clip.xyz / clip.w;
    vec2 uv   = ndc.xy * 0.5 + 0.5;
    float refDepth = ndc.z - 2.0 / 65535.0; // 16 ビットのマップの二段ぶん

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || refDepth > 1.0) {
        return 1.0;
    }

    // 3. 16 タップの回転した Vogel ディスク PCF（タップごとにハードウェアのバイリニア 2x2 比較）。
    const int TAPS = 16;
    const float GOLDEN_ANGLE = 2.39996323;
    float angleOffset = ign(fragCoord) * 6.2831853;
    float filterRadiusUV = FILTER_TEXELS * sh.shadowMapInvRes;

    float lit = 0.0;
    for (int i = 0; i < TAPS; ++i) {
        float r = sqrt((float(i) + 0.5) / float(TAPS)) * filterRadiusUV;
        float theta = float(i) * GOLDEN_ANGLE + angleOffset;
        vec2 offset = vec2(cos(theta), sin(theta)) * r;
        lit += texture(shadowCascades, vec4(uv + offset, float(c), refDepth));
    }
    return lit / float(TAPS);
}
```
```plain
ある点が影の中にあるかを調べ、その縁を柔らかくします。

1. 点がカメラからどれくらい離れているかで、その点がある区間を選ぶ。
2. 点を表面から少し離す。影の絵の一つのドットは、パッチ全体を覆うので、この段階がないと斜面は自分自身に縞模様の影を落とします。
3. 互いに近い 16 か所で、影の絵に太陽に近いものがあるかを尋ね、平均を取る。これで柔らかい縁ができる。
4. 16 か所の模様を、ピクセルごとに違う角度で回す。すると目には細かい粒状に見え、縞は見えない。
```

---

## 設定ごとのコスト

コストはカスケードの数と解像度とともに増えます。

| 構成 | メモリ | 消去と書き込みのテクセル数 | マップが 100 m を覆うときのテクセルのサイズ |
| --- | --- | --- | --- |
| 4 × `1024²` `D16_UNORM` | `8 MB` | `420 万` | `9.8 cm` |
| 4 × `2048²` `D16_UNORM` | `32 MB` | `1,680 万` | `4.9 cm` |
| 4 × `2048²` `D32_FLOAT` | `64 MB` | `1,680 万` | `4.9 cm` |
| 4 × `4096²` `D32_FLOAT` | `256 MB` | `6,710 万` | `2.4 cm` |

`D16_UNORM` は距離を 2 バイトで、`D32_FLOAT` は 4 バイトで保存します。

解像度を上げても、描かれるジオメトリの量は変わりません。影を落とすすべてのものは、触れるカスケードごとに描き直されます。そのため、オブジェクトの数、距離、解像度を変える前後で、自分のシーンの影パスの時間を計ってください。

コストを下げる方法は二つあり、避けるべき間違いが一つあります。

- 太陽には `D16_UNORM` を使う。そのマップは遠近法なしで描かれるので、深度の段はすべて同じ大きさになります。`200 m` にわたって、16 ビットの深度は `200 / 65535 ≈ 3 mm` の段になり、メモリの転送量は `D32_FLOAT` の半分です。スポットライトには遠近法があるため、距離に対して段の数が少なくなります。それには Reverse-Z の `D32_FLOAT` が必要です。
- 遠いカスケードの更新は少なくする。カメラに近いカスケード 0 は、60 Hz のすべてのフレームで描きます。`130` から `400 m` のカスケード 3 は、4 フレームに 1 回、または太陽が動いたときだけ描けばよいのです。
- オフセットに使う法線はジオメトリから取り、法線マップからは取らない。レンガの壁の凹凸は点を横へ押して次の壁に入れてしまい、光が漏れます。

---

## よくある失敗と、ほかの手法を使うとき

- 近いプレーンが、きつく合いすぎている。マップはカメラの後ろまで届かなければなりません（コードの `casterPullback`）。さもないと、カメラの後ろ `80 m` にある超高層ビルがマップから切り取られ、その影が目の前の通りから消えてしまいます。
- マップに裏面だけを描いてアクネを隠す。厚く閉じたものには効きます。しかし葉、薄い金属の壁、開いた地面には効かず、壁沿いに光が漏れ込みます。
- 二つのカスケードの間に見える線が出る。カスケード 0 が終わり、カスケード 1 が始まるところで、影が急に柔らかくなり、その線がカメラとともに地面を滑ります。それぞれのカスケードの外側の `10%` で二つをブレンドしてください。
- 動く光源が多い場合、または遠くでもどの距離でも鮮明な影が必要な場合。カスケードは一つの太陽のために作られています。50 個以上の動くローカルライトや、遠くでもミリ単位で正確な影が必要な場合は、視野が必要とするタイルだけを保存する仮想シャドウマップか、レイトレースの影を使ってください。レイトレースにはテクセルがないので、カスケード間の線がなく、アクネもはるかに少なくなります。ハードウェアと、ノイズを抑えるフィルターが必要です。
