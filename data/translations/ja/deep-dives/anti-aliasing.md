## ラスタライズされたエッジが這ったりちらついたりする理由

三角形の縁は、ある色から次の色への硬い段差です。ピクセルあたりのサンプルが一つでは、それを追いきれません。`0.5 cycles/pixel` より細かい模様、つまり一つの繰り返しが二ピクセル未満になる模様はすべて、シーンにはない粗い模様として戻ってきます。信号理論ではこの限界をナイキスト周波数と呼びます。

これは輪郭に沿った階段状のギザギザ、消えてしまう細い電線、光沢のあるエッジでチカチカ光る光の粒として見えます。カメラがピクセルの何分の一か動くだけで、どれも変わります。

直接の解決策は==スーパーサンプリング==です。`4× SSAA` は四倍のピクセルにシェーディングします。シェーダーの処理、テクスチャの読み出し、メモリもすべて四倍になるので、ピクセル処理に律速されたフレームは最大で四倍の時間がかかります。そこでゲームは、より安い三つの手法から選びます。MSAA、FXAA、TAA です。それぞれ失うものが違います。

---

## MSAA：多くのカバレッジ判定、色は一つ

マルチサンプルアンチエイリアシング（MSAA）は、一つの観察を使います。三角形の縁は硬い段差ですが、三角形の内側の光はたいてい緩やかに変わります。そこでハードウェアは縁を頻繁に判定し、光は一度だけ計算します。

- ラスタライザは、各ピクセル内の `4×` または `8×` の位置を判定します。それらはわずかに傾いた格子の上にあるので、ほぼ水平やほぼ垂直の縁でも、いくつかの位置を横切ります。深度とステンシルは、これらのサンプルごとに保存されます。
- フラグメントシェーダーは、ピクセルの一部を覆う三角形ごとに、ピクセルあたり一回だけ実行されます。ピクセルの中心で、または覆われたサンプルの中央（セントロイド）で実行されるので、テクスチャ座標は三角形の内側に留まります。その色は、三角形が覆うすべてのサンプルにコピーされます。
- パスの終わりに、ハードウェアはピクセルの `N` 個のサンプルを平均して一つの色にします。これをリゾルブと呼びます。

### 遅延レンダラーで MSAA が高くつく理由

フォワードレンダラーは、オブジェクトを描くときに光を当てます。そこでは `4× MSAA` が、`4×` の色ターゲットと `4×` の深度バッファを一つずつ加えます。色が 4 バイトなら 1080p で約 66 MB、`RGBA16F` なら約 100 MB です。シェーディングのコストは `1×` に近いままです。

遅延レンダラーは、まず各ピクセルの表面を複数のテクスチャ（==G バッファ==）に保存し、後から光を計算します。MSAA を使うと、G バッファ全体も `4×` で保存しなければなりません：

| レンダーターゲット（1920×1080、G バッファ 16 B/px + 深度 4 B） | `1×`（MSAA なし） | `4× MSAA` | 4K（3840×2160）の `4× MSAA` |
| --- | --- | --- | --- |
| G バッファと深度のメモリ | `41.5 MB` | `165.9 MB` | `663.6 MB` |
| 毎フレームのライティングパスの読み出し | `41.5 MB` | `165.9 MB` | `663.6 MB` |
| ライティングシェーダーの実行回数 | `2.07 M` | 三角形の内側は `2.07 M`、縁のピクセルは `4×` | 三角形の内側は `8.29 M`、縁のピクセルは `4×` |

光は画面全体を一回のパスで計算するので、このパスはピクセルも並べ替えなければなりません。単純なピクセルでは、四つのサンプルがすべて同じ三角形から来るので、一度だけ光が当たります。縁にあるピクセルは四回光が当たります。

それでも、MSAA はシェーダー自体から来るちらつきには効きません。カットアウトの葉、法線マップの細いハイライト、光の粒は、三角形ごとにピクセルあたり一回しかシェーダーが走らないので、依然としてちらつきます。

---

## FXAA：完成した画像の中でエッジを探す

高速近似アンチエイリアシング（FXAA）は、NVIDIA の Timothy Lottes が書いたものです。トーンマッピングのあとの、完成した画像に対する一つのパスです。G バッファの追加メモリは要らず、フォワードでも遅延でも同じように動きます。NVIDIA によると、1920×1200 のフレームは GTX 480 で 1 ms 未満でした。

FXAA は三角形がどこにあるかを知りません。エッジを、ピクセルの明るさ、つまりルマから探します。`luma = dot(rgb, vec3(0.299, 0.587, 0.114))` で、sRGB の色から計算し、多くの場合は画像のアルファチャンネルに保持します。

1. 平らな部分を飛ばす。ピクセル `M` と四つの隣接ピクセル `N, S, E, W` を読み、`range = lumaMax - lumaMin` を計算します。`range < max(0.0312, lumaMax * 0.125)` なら、ここには見るべきエッジがないので、シェーダーは五回の読み出しで止まります。
2. エッジの向きを求める。四隅 `NW, NE, SW, SE` を読み、行をまたぐ明るさの変化と列をまたぐ明るさの変化を比べます。これでエッジが水平か垂直か、そしてピクセルのどちら側（`+step` か `-step`）でコントラストがいちばん強いかがわかります。
3. エッジの端を探す。両方向（`pos` と `neg`）に、明るさの差が `0.25 * gradient` を超えるまで、8〜12 歩たどります。二つの端が、この階段の長さを与えます。
4. ピクセルをずらす。`pixelOffset = 0.5 - min(distNeg, distPos) / (distNeg + distPos)` を計算し、そのぶんエッジを横切る方向へずらして、画像をもう一度読みます。テクスチャフィルタが両側を混ぜます。

```glsl
// FXAA 3.11 の中核：エッジの向きと端点の探索パス（GLSL 450）
layout(binding = 0) uniform sampler2D uColorLuma; // rgb = sRGB の色、a = 知覚ルマ
layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outColor;

void main() {
    vec2 invRes = 1.0 / vec2(textureSize(uColorLuma, 0));
    vec4 cM = texture(uColorLuma, vUV);
    float lM = cM.a;
    float lN = textureOffset(uColorLuma, vUV, ivec2( 0,  1)).a;
    float lS = textureOffset(uColorLuma, vUV, ivec2( 0, -1)).a;
    float lE = textureOffset(uColorLuma, vUV, ivec2( 1,  0)).a;
    float lW = textureOffset(uColorLuma, vUV, ivec2(-1,  0)).a;

    float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
    float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
    float range = lMax - lMin;

    // 1. コントラストによる早期終了：平らな内側のピクセルは飛ばす。
    if (range < max(0.0312, lMax * 0.125)) {
        outColor = vec4(cM.rgb, 1.0);
        return;
    }

    float lNW = textureOffset(uColorLuma, vUV, ivec2(-1,  1)).a;
    float lNE = textureOffset(uColorLuma, vUV, ivec2( 1,  1)).a;
    float lSW = textureOffset(uColorLuma, vUV, ivec2(-1, -1)).a;
    float lSE = textureOffset(uColorLuma, vUV, ivec2( 1, -1)).a;

    // 2. 水平か垂直かのエッジの向きを決める。
    float edgeH = abs(lNW - 2.0 * lN + lNE) + 2.0 * abs(lW - 2.0 * lM + lE) + abs(lSW - 2.0 * lS + lSE);
    float edgeV = abs(lNW - 2.0 * lW + lSW) + 2.0 * abs(lN - 2.0 * lM + lS) + abs(lNE - 2.0 * lE + lSE);
    bool isHorizontal = (edgeH >= edgeV);

    float lNeg = isHorizontal ? lS : lW;
    float lPos = isHorizontal ? lN : lE;
    float gradNeg = abs(lNeg - lM);
    float gradPos = abs(lPos - lM);
    bool steepNeg = (gradNeg >= gradPos);

    float stepLen = isHorizontal ? invRes.y : invRes.x;
    if (steepNeg) stepLen = -stepLen;

    float lEdgeAvg = 0.5 * (lM + (steepNeg ? lNeg : lPos));
    float gradScaled = 0.25 * max(gradNeg, gradPos);

    // 半ピクセル分エッジの境界へ動かし、接線方向を探す。
    vec2 edgeUV = vUV;
    vec2 tangent = isHorizontal ? vec2(invRes.x, 0.0) : vec2(0.0, invRes.y);
    if (isHorizontal) edgeUV.y += stepLen * 0.5;
    else              edgeUV.x += stepLen * 0.5;

    vec2 uvNeg = edgeUV - tangent;
    vec2 uvPos = edgeUV + tangent;
    float endNeg = 0.0, endPos = 0.0;
    bool doneNeg = false, donePos = false;

    for (int i = 0; i < 8; ++i) {
        if (!doneNeg) endNeg = texture(uColorLuma, uvNeg).a - lEdgeAvg;
        if (!donePos) endPos = texture(uColorLuma, uvPos).a - lEdgeAvg;
        doneNeg = doneNeg || (abs(endNeg) >= gradScaled);
        donePos = donePos || (abs(endPos) >= gradScaled);
        if (doneNeg && donePos) break;
        if (!doneNeg) uvNeg -= tangent;
        if (!donePos) uvPos += tangent;
    }

    float distNeg = isHorizontal ? (vUV.x - uvNeg.x) : (vUV.y - uvNeg.y);
    float distPos = isHorizontal ? (uvPos.x - vUV.x) : (uvPos.y - vUV.y);
    bool closerNeg = (distNeg < distPos);
    bool goodSpan = ((closerNeg ? endNeg : endPos) < 0.0) != ((lM - lEdgeAvg) < 0.0);

    float edgeOffset = goodSpan ? (0.5 - min(distNeg, distPos) / (distNeg + distPos)) : 0.0;

    // 控えめなサブピクセルのエイリアシングのブレンドと組み合わせる。
    float lAvg = (2.0 * (lN + lS + lE + lW) + (lNW + lNE + lSW + lSE)) / 12.0;
    float subpix = clamp(abs(lAvg - lM) / range, 0.0, 1.0);
    subpix = smoothstep(0.0, 1.0, subpix);
    float finalOffset = max(edgeOffset, subpix * subpix * 0.75);

    vec2 finalUV = vUV;
    if (isHorizontal) finalUV.y += finalOffset * stepLen;
    else              finalUV.x += finalOffset * stepLen;

    outColor = vec4(texture(uColorLuma, finalUV).rgb, 1.0);
}
```
```plain
完成した画像のギザギザなエッジをなめらかにします。シーンのことは知らず、明るさだけで判断します。すべてのピクセルについて一度ずつ走ります。

1. ピクセルを四つの隣と比べる。どれもだいたい同じ明るさなら、ここにエッジはないので、ピクセルはそのままにする。
2. エッジが横切っているのか、上下に走っているのか、そしてピクセルのどちら側にあるのかを調べる。
3. 斜めのエッジは階段に見えます。両方向へ八歩までたどり、この階段がどこで始まりどこで終わるかを見つける。
4. 階段の端に近いほど隣の色を多く混ぜ、中央では混ぜない。階段は斜面になる。単独の点や細い線は、少しだけ余分にぼかされる。
```

FXAA は画像に写っているものしか扱えません。細い電線がピクセルの中心を外れていれば、なめらかにすべきものは残っていません。また細かいテクスチャもぼかしてしまい、フレームからフレームへのちらつきは止められません。

---

## TAA：サンプルを複数のフレームに広げる

==テンポラルアンチエイリアシング==（TAA）は、`8×` または `16×` のサンプルを、同じ数のフレームにわたって集めます。三角形の縁、カットアウトの葉、きらめくハイライトを落ち着かせ、G バッファは `1×` のままです。二つのバッファが追加で要ります。履歴は前のフレームまでの混ぜ合わせた画像で、速度は各ピクセルが前のフレームからどれだけ動いたかを表します。4 バイトの履歴色と `RG16F` の速度バッファなら、1080p で約 `17 MB`、履歴が `RGBA16F` なら `25 MB` です。

完成したゲームの TAA パスは、通常五つのステップからなります：

```text
フレーム N（ジッターを加えた投影）
   │
   ├──► G バッファ + ライティング + モーションベクトルを描く（ジッターなしの currNDC - prevNDC）
   │
   └──► TAA リゾルブパス：
          1. 最も近い深度の 3×3 速度の膨張（シルエットの縁をくっきり保つ）
          2. prevUV = currUV - velocity でリプロジェクション
          3. 5 タップの Catmull-Rom で履歴を取得（バイリニアによるぼけの蓄積を防ぐ）
          4. 3×3 の YCoCg 分散クリッピング（古い・遮蔽された履歴を挟む → ゴーストを消す）
          5. トーンマップ（Karis）してからブレンド：lerp(historyClipped, current, alpha ≈ 0.05..0.10)
```

### 1. カメラを一ピクセル未満動かす

各フレームで、投影行列を `[-0.5, +0.5]` ピクセルのオフセットだけずらします。オフセットは Halton(2, 3) 数列から取り、8 または 16 フレームごとに繰り返します。その点はピクセル全体に均等に広がります。ランダムな点だと、固まりや隙間ができてしまうからです：

```cpp
float halton(uint32_t index, uint32_t base) {
    float f = 1.0f;
    float r = 0.0f;
    while (index > 0) {
        f /= static_cast<float>(base);
        r += f * static_cast<float>(index % base);
        index /= base;
    }
    return r;
}

// 列優先の投影行列 P に適用（インデックス 8, 9 = 列 2、行 0..1）：
void applyTAAJitter(float P[16], uint32_t frameIdx, uint32_t width, uint32_t height,
                    float& outJitterX, float& outJitterY) {
    uint32_t sampleIdx = (frameIdx % 16) + 1; // 1 始まりにして、サンプル 0 が (0, 0) にならないようにする
    float jx = halton(sampleIdx, 2) - 0.5f;   // [-0.5, +0.5] ピクセル
    float jy = halton(sampleIdx, 3) - 0.5f;
    outJitterX = jx * (2.0f / static_cast<float>(width));   // NDC のオフセット
    outJitterY = jy * (2.0f / static_cast<float>(height));
    P[8] += outJitterX;
    P[9] += outJitterY;
}
```
```plain
毎フレーム、カメラを一ピクセル未満ずらします。16 フレームのあいだに、各ピクセルは少しずつ違う 16 か所を見ることになり、次のステップがそれらを平均します。

1. Halton 数列から次の 16 点のうちの一つを取る。ランダムな点だと固まりや隙間ができるが、この点は均等に広がる。
2. 点をピクセルの中央あたりに移す。各方向へ最大半ピクセルまで。
3. この距離をカメラの単位へ換算し、投影に足す。
```

G バッファを描くあいだ、テクスチャには `-0.5` から `-1.0` の負のミップバイアスも掛けます。アップスケーラを使う場合は、`-log2(upscaleFactor)` を使います。こうするとテクスチャはわずかに鋭く読まれ、数フレームにわたる平均が正しくなります。バイアスがないと、ぼやけて見えます。

### 2. 各ピクセルが前のフレームのどこにあったかを探す

各ピクセルについて、画面上でどれだけ動いたかを計算します（`vel = currNDC.xy - prevNDC.xy`、UV 空間へ換算）。位置はジッターを含まないものを使います。動いたり曲がったりするメッシュは両方の姿勢が必要なので、その頂点は `currBoneMat` と `prevBoneMat` の両方を通します。

動く輪郭には特別な注意が要ります。オブジェクトは速く動きますが、なめらかにした縁のすぐ隣の背景ピクセルは、まったく動きません。そのピクセルが自分の速度を使うと、古い背景を動く縁へ引きずり込み、尾を引くハローが残ります。そこで、その周囲の 3×3 ピクセルを見て、カメラに最も近いもの（Reverse-Z では深度が最大のもの）を見つけ、その速度を使います。

### 3. もう合わなくなった古い色を棄却する

キャラクターが動いて壁が露わになると、履歴にはそこにキャラクターの色が残っています。`履歴 90% + 現在 10%` のブレンドは、その後約 20 フレームのあいだ、動くものすべての後ろに暗いゴーストを引きずります。

最初の答えは、履歴を、その周囲 3×3 ピクセルに見つかる赤・緑・青の範囲へ制限することでした。しかしその箱はたいてい大きすぎます。実際の色は箱の中を通る対角線に沿って並ぶので、角は空っぽのままで、ゴーストがすり抜けます。分散クリッピング（Marco Salvi、GDC 2016）は、より締まった箱を作ります。3×3 ピクセルを、明るさと色を分ける `YCoCg` に変換し、その平均 `mu` と標準偏差 `sigma` を計算します。箱は `[mu - gamma * sigma, mu + gamma * sigma]` で、`gamma` は約 `1.0〜1.25` です。箱の外にある履歴の色は、箱に触れるまで `mu` の方へ引き寄せられます。

```glsl
// 製品向け TAA リゾルブシェーダー（GLSL 450、Reverse-Z 深度、HDR リニア入力）
layout(binding = 0) uniform sampler2D uCurrentColor;
layout(binding = 1) uniform sampler2D uHistoryColor;
layout(binding = 2) uniform sampler2D uVelocity; // UV の差分：currUV - prevUV
layout(binding = 3) uniform sampler2D uDepth;    // Reverse-Z：1 = 近い、0 = 遠い

layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outColor;

vec3 rgbToYCoCg(vec3 c) {
    return vec3(
         0.25 * c.r + 0.5 * c.g + 0.25 * c.b,
         0.5  * c.r             - 0.5  * c.b,
        -0.25 * c.r + 0.5 * c.g - 0.25 * c.b
    );
}

vec3 yCoCgToRgb(vec3 y) {
    float tmp = y.x - y.z;
    return max(vec3(tmp + y.y, y.x + y.z, tmp - y.y), vec3(0.0));
}

// 最も明るいチャンネルに対する可逆なトーンカーブで、鏡面のファイアフライが支配しないようにする。
vec3 tonemap(vec3 c)    { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 invTonemap(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }

// 5 タップの最適化された Catmull-Rom フィルター（バイリニアで履歴がぼけるのを避ける）。
vec3 sampleHistoryCatmullRom(sampler2D tex, vec2 uv, vec2 texSize) {
    vec2 pos = uv * texSize;
    vec2 center = floor(pos - 0.5) + 0.5;
    vec2 f = pos - center;
    vec2 f2 = f * f;
    vec2 f3 = f2 * f;

    vec2 w0 = f2 - 0.5 * (f3 + f);
    vec2 w1 = 1.5 * f3 - 2.5 * f2 + 1.0;
    vec2 w3 = 0.5 * (f3 - f2);
    vec2 w2 = 1.0 - w0 - w1 - w3;

    vec2 w12 = w1 + w2;
    vec2 tc0  = (center - 1.0) / texSize;
    vec2 tc12 = (center + w2 / w12) / texSize;
    vec2 tc3  = (center + 2.0) / texSize;

    vec3 sum = vec3(0.0);
    sum += texture(tex, vec2(tc12.x, tc0.y )).rgb * (w12.x * w0.y );
    sum += texture(tex, vec2(tc0.x,  tc12.y)).rgb * (w0.x  * w12.y);
    sum += texture(tex, vec2(tc12.x, tc12.y)).rgb * (w12.x * w12.y);
    sum += texture(tex, vec2(tc3.x,  tc12.y)).rgb * (w3.x  * w12.y);
    sum += texture(tex, vec2(tc12.x, tc3.y )).rgb * (w12.x * w3.y );
    float weightSum = (w12.x * w0.y) + (w0.x * w12.y) + (w12.x * w12.y)
                    + (w3.x * w12.y) + (w12.x * w3.y);
    return max(sum / weightSum, vec3(0.0));
}

// 履歴は箱の角へ丸めず、箱の中心へ向けてクリップする。
vec3 clipAABB(vec3 boxMin, vec3 boxMax, vec3 center, vec3 history) {
    vec3 dir = history - center;
    vec3 halfExt = max(0.5 * (boxMax - boxMin), vec3(1e-5));
    vec3 unit = abs(dir / halfExt);
    float maxComp = max(unit.x, max(unit.y, unit.z));
    return (maxComp > 1.0) ? (center + dir / maxComp) : history;
}

void main() {
    vec2 texSize = vec2(textureSize(uCurrentColor, 0));
    vec2 invSize = 1.0 / texSize;

    // 1. 最も近い深度の 3x3 速度の膨張 + YCoCg の一次・二次モーメント。
    float bestDepth = -1.0; // Reverse-Z：深度が最大のものが最も近い
    ivec2 bestOffset = ivec2(0);
    vec3 m1 = vec3(0.0);
    vec3 m2 = vec3(0.0);
    vec3 currCenter = vec3(0.0);

    for (int y = -1; y <= 1; ++y) {
        for (int x = -1; x <= 1; ++x) {
            vec2 sampleUV = vUV + vec2(x, y) * invSize;
            float d = texture(uDepth, sampleUV).r;
            if (d > bestDepth) {
                bestDepth = d;
                bestOffset = ivec2(x, y);
            }
            vec3 c = tonemap(texture(uCurrentColor, sampleUV).rgb);
            vec3 ycocg = rgbToYCoCg(c);
            m1 += ycocg;
            m2 += ycocg * ycocg;
            if (x == 0 && y == 0) currCenter = c;
        }
    }

    vec2 velocity = texture(uVelocity, vUV + vec2(bestOffset) * invSize).rg;
    vec2 prevUV = vUV - velocity;

    // 2. 画面外へのリプロジェクションを棄却（新しく現れた画面端）。
    if (any(lessThan(prevUV, vec2(0.0))) || any(greaterThan(prevUV, vec2(1.0)))) {
        outColor = vec4(invTonemap(currCenter), 1.0);
        return;
    }

    // 3. YCoCg 空間の分散クリップの箱（gamma = 1.0..1.25 でゴーストとちらつきを調整）。
    vec3 mu = m1 / 9.0;
    vec3 sigma = sqrt(max(m2 / 9.0 - mu * mu, vec3(0.0)));
    float gamma = 1.15;
    vec3 boxMin = mu - gamma * sigma;
    vec3 boxMax = mu + gamma * sigma;

    vec3 histRGB = tonemap(sampleHistoryCatmullRom(uHistoryColor, prevUV, texSize));
    vec3 histYCoCg = rgbToYCoCg(histRGB);
    vec3 clippedHistory = yCoCgToRgb(clipAABB(boxMin, boxMax, mu, histYCoCg));

    // 4. 固定ブレンド。反応性のあるピクセルでは重みを上げ、カメラのカットでは 1.0 にする。
    float blendAlpha = 0.08;
    vec3 resolved = mix(clippedHistory, currCenter, blendAlpha);
    outColor = vec4(invTonemap(resolved), 1.0);
}
```
```plain
新しいフレームを、それ以前のフレームと混ぜます。各ピクセルが、少しずつずれた多くの見え方の平均になるようにするためです。難しいのは、そこにもう属していない古い色です。動くものの後ろにゴーストとして現れます。

1. このピクセルの周囲 3 × 3 ピクセルを見て、その中で最も近い表面の動きを取る。そうすると、オブジェクトの縁はオブジェクトと一緒に動く。
2. この動きをたどって、一フレーム前にその点がどこにあったかを求める。それが画面の外なら、再利用するものはないので、新しい色だけで立つ。
3. 古い色を、いつもより鋭いフィルターで読む。毎フレーム繰り返される小さなぼけは、積み重なってしまうからです。
4. 今の 3 × 3 ピクセルの色と比べる。その範囲からはっきり外れていれば、範囲の縁まで引き戻す。
5. 古い色 92% と新しい色 8% を混ぜる。非常に明るい色は、混ぜる前に圧縮して、あとで元に戻す。そうすれば、一つの熱いピクセルが全体を乗っ取らない。
```

### ゴーストとちらつきのあいだ

| 設定 | 上げると | 下げると |
| --- | --- | --- |
| 分散の箱の `gamma`（`0.75` から `1.5`） | 細い線のちらつきが減る | 何かが露わになった場所のゴーストは減るが、ちらつきが少し増える |
| ブレンド係数 `alpha`（`0.05` から `0.20`） | 反応が速くなり、ゴーストはほぼ出ない | 何も動いていないときの縁はなめらかになるが、カットのあとの落ち着きが遅くなる |
| 反応性マスク（パーティクル、スクロールするテクスチャ、ガラス） | 高い `alpha`（`0.5〜1.0`）を強制し、モーションベクトルを持たない効果が尾を引かない | 火花や動く画面が尾を引いたように残る |

---

## 手法の選び方

| 手法 | 追加メモリ（1080p） | 公表されているコスト | 三角形の縁 | ハイライトとシェーダーの細部 | 主な欠点 |
| --- | --- | --- | --- | --- | --- |
| `4× MSAA`（フォワード） | `~66 MB` | GTX 470 で 1080p に `2.3 ms` | とても良い | 効かない | 遅延レンダラーでは高くつき、シェーダーのちらつきには効かない |
| `FXAA` | `0 MB` | GTX 480 で 1920×1200 に 1 ms 未満 | 良い | 効かない | 細かいテクスチャをぼかし、動きの中でもちらつく |
| `TAA` | `~17 MB` | 自分のフレームで測る | とても良い | とても良い | 正しいモーションベクトルが必要で、ゴーストやぼけが出うる |

MSAA の数値は SMAA の論文から、FXAA の数値は NVIDIA のホワイトペーパーからです。どちらのカードも古いので、数値は手法同士を比べるためだけに使い、自分のパスは自分で計測してください。

---

## よくある失敗

- ジッターを加えた行列から速度を計算すること。ジッターが `currClip - prevClip` に、存在しない動きとして入り込み、静止した世界全体がぐらついてぼやけます。ジッターのない行列を使ってください。
- 履歴をバイリニアの普通のフィルターで読むこと。カメラがピクセルの一部ずつ動くたびに、フレームごとに少しずつぼけが増えます。フレームあたり 0.2 px のゆっくりした流れでも、くっきりしたレンガ壁は潰れてしまいます。上のコードの Catmull-Rom フィルターを使ってください。
- カメラのカットのあとも履歴を残すこと。前の部屋が、一瞬、新しい部屋に透けて見えます。カットのあと 1 フレームのあいだ `blendAlpha = 1.0` にしてください。
- モーションベクトルなしで頂点を動かすこと。頂点シェーダーで揺れる草や、スクロールするテクスチャのビルボードは、TAA のもとで筋状に尾を引きます。それらにモーションベクトルを書くか、反応性マスクで印を付けてください。
