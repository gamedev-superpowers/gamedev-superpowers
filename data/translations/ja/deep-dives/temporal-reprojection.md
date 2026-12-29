## 取引: 今は一サンプル、時間をかけて十六サンプル

1440p のフレームには 370 万ピクセルがあります。三角形の辺を正しくアンチエイリアスするには、ピクセルごとに多くのサンプルが必要で、8x のスーパーサンプリングなら、16.7 ms ごとに 2,950 万サンプルをシェーディングすることになります。その費用を減らすため、多くのゲームはサンプルを時間に分散させます。各フレームは、ピクセル内のわずかに異なる位置で==ピクセルあたり一サンプル==をシェーディングし、ヒストリー画像が以前のサンプルを覚えています。

この考えは、すべてのピクセルについて一つの問いに答えられるときにだけ機能します。*この表面は前のフレームでどこにあったか？* これが==再投影==で、その答えはピクセルごとの==モーションベクトル==です。この深掘りの内容と、その上に作られたすべての時間的エフェクト（TAA、TSR、FSR、DLSS、時間的ノイズ除去、ボリュメトリックフォグ、SSR）は、その答えと、古いデータがいつ嘘をつくかを知っているかどうかで成否が決まります。

---

## ステップ 1: カメラをサブピクセルのオフセットで揺らす

カメラが決して動かなければ、すべてのフレームはすべてのピクセルで同じ点をサンプルし、ヒストリーは何も加えません。そこで各フレームで、射影をそれぞれ異なるサブピクセルのオフセットずらします。==Halton (2,3) 列==は、塊にならずにピクセルを均等に覆うオフセットを与えます。その八個か十六個が、一般的な選択です（Karis 2014。INSIDE のコードも同じパターンを使います）。

```js
// Halton の基数逆数: 基数 b での添字 i、範囲 [0, 1)
function halton(i, b) {
  let f = 1, r = 0;
  for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); }
  return r;
}
// ピクセル単位のオフセット、0 を中心とする: 16 位相
function jitter(frame, phases = 16) {
  const i = (frame % phases) + 1;            // 添字 0 は (0, 0) なので飛ばす
  return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
}
// 射影行列に適用する（列優先、クリップ空間は画面の横幅を 2 単位とする）
function jitteredProjection(proj, frame, width, height) {
  const [jx, jy] = jitter(frame);
  const p = proj.slice();
  // 割り算の前に、オフセットに clip.w を掛けて加える。UV の原点は左下。
  for (let col = 0; col < 16; col += 4) {
    p[col]     += (2 * jx / width)  * proj[col + 3];
    p[col + 1] += (2 * jy / height) * proj[col + 3];
  }
  return p;
}
```
```plain
各フレームで、カメラを一ピクセル未満だけ動かし、各ピクセルがわずかに異なる点を見るようにします。16 フレームたつと、16 点を見たことになります。

1. 16 点のうち次の一つを取る。点は塊にも隙間にもならず、均等に散らばっている。
2. ピクセルの中心の周りに来るよう、点を動かす。
3. この距離を、近いものと遠いものが画面上で同じだけ動くようにカメラへ加える。
```

ジッターのない行列も保持してください。モーションベクトルは、ジッターがどれだけ動いたかではなく、*表面*がどれだけ動いたかを表さなければなりません。さもないと、完全に静止したシーンでも動きが見え、ヒストリーが半ピクセル揺れます。

アップスケーラーは、位相の数を拡大率に合わせます。FSR 2 のガイドは、およそ 8 ×（表示の幅 / 描画の幅）² の位相を求めます。だから 2 倍のアップスケールでは 32 を使います。

---

## ステップ 2: モーションベクトル

各ピクセルには `uv_now - uv_last_frame` が必要です。その出どころは二つあります。

- 静的なジオメトリのための**カメラの動き**: 深度からワールド位置を、ジッターされた行列の逆で再構成し、それを今フレームのジッターなし行列で一度、前フレームのもので一度射影して、二つの画面位置の差を取ります。全画面のパスが一回です。
- 自分で動くものの**オブジェクトの動き**: 頂点シェーダーが、現在の位置と前フレームの位置の両方を出力します（前フレームのモデル行列、スキニングされたメッシュなら前フレームのボーン行列、頂点アニメーションなら前フレームの時刻）。ピクセルシェーダーが、その差を RG16F のターゲットに書き込みます。

```glsl
// 頂点シェーダー: オブジェクトのモーションベクトル
uniform mat4 viewProj, prevViewProj;      // どちらもジッターなし
uniform mat4 model, prevModel;
out vec4 clipNow, clipPrev;
void main() {
  vec4 p = vec4(position, 1.0);
  clipNow  = viewProj * model * p;
  clipPrev = prevViewProj * prevModel * vec4(prevPosition, 1.0); // prevPosition = 前フレームのスキニング後の位置
  gl_Position = jitteredViewProj * model * p;
}
// フラグメントシェーダー
in vec4 clipNow, clipPrev; out vec2 velocity;
void main() {
  velocity = (clipNow.xy / clipNow.w - clipPrev.xy / clipPrev.w) * 0.5; // UV 単位
}
```
```plain
各表面が、前のフレームから画面上でどれだけ動いたかを求めます。

1. ある点が今どこにあり、前のフレームではどこにあったかを求める。カメラの動きも、オブジェクトの動きも、キャラクターのポーズの動きも数える。
2. カメラの細かなずれは、ここでは除く。含めると、静止しているものまで動いて見えてしまう。それは描画にだけ使う。
3. 二つの位置の差が、動きである。
```

このパスを飛ばすもの（同じポーズを二度書くスキニングされたメッシュ、UV をスクロールするシェーダー、パーティクル）は、カメラの動きだけを保持しているかもしれません。カメラが静止していれば、それは同じ画面の場所を読むことを意味し、そこには別の表面が入っていたかもしれません。これが典型的な==ゴーストの尾==です。

---

## ステップ 3: リゾルブ

リゾルブのパスは、現在のフレームを読み、ヒストリーのピクセルを見つけ、それをどれだけ信頼するかを決めて、混ぜ合わせます。

```glsl
// 通常の深度（ニアが 0）、端で固定するサンプラー、単一のミップ。
// 最初のフレームと切れ目ではヒストリーを無効にする。新しく見えた表面と、
// 無効な前の投影のための棄却マスクを与える。
uniform bool historyValid;
uniform sampler2D current, history, velocityTex, depthTex, rejectTex;
uniform vec2 texel;            // 1 / 解像度
uniform float alpha;           // 新しいフレームの重み。例: 0.1
in vec2 uv; out vec4 outColor;

vec3 toYCoCg(vec3 c) { return vec3( c.r/4. + c.g/2. + c.b/4.,  c.r/2. - c.b/2.,  -c.r/4. + c.g/2. - c.b/4.); }
vec3 toRGB(vec3 c)   { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }

void main() {
  // 1. 速度の拡張: 3x3 の中で最も近い表面の動きを使い、エッジがオブジェクトと一緒に動くようにする
  vec2 best = vec2(0); float bestZ = texture(depthTex, uv).r;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y) * texel; float z = texture(depthTex, uv + o).r;
    if (z < bestZ) { bestZ = z; best = o; }
  }
  vec2 vel = texture(velocityTex, uv + best).xy;
  vec2 prevUV = uv - vel;

  // 2. 現在のフレームの近傍の統計を、YCoCg で求める
  vec3 m1 = vec3(0), m2 = vec3(0), cur = toYCoCg(texture(current, uv).rgb);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = toYCoCg(texture(current, uv + vec2(x, y) * texel).rgb);
    m1 += c; m2 += c * c;
  }
  vec3 mu = m1 / 9.0, sigma = sqrt(max(m2 / 9.0 - mu * mu, 0.0));
  vec3 lo = mu - 1.0 * sigma, hi = mu + 1.0 * sigma;     // 分散クリッピングの箱、gamma = 1

  if (!historyValid || texture(rejectTex, uv).r > 0.5 ||
      any(lessThan(prevUV, vec2(0))) || any(greaterThanEqual(prevUV, vec2(1)))) {
    outColor = vec4(toRGB(cur), 1.0);
    return;
  }

  // 3. ヒストリーを補正する: 箱の中心へ向けてクリップする（色相がずれる単純なクランプではない）
  vec3 hist = toYCoCg(textureLod(history, prevUV, 0.0).rgb);
  vec3 c = 0.5 * (hi + lo), e = 0.5 * (hi - lo) + 1e-4, v = hist - c;
  vec3 a = abs(v / e); float k = max(a.x, max(a.y, a.z));
  if (k > 1.0) hist = c + v / k;

  outColor = vec4(toRGB(mix(hist, cur, alpha)), 1.0);
}
```
```plain
新しいフレームを、それ以前のフレームの結果と混ぜ合わせます。

1. このピクセルの周りの 3 × 3 のピクセルの中から最も近い表面を見つけ、その動きを取る。そうすればエッジはオブジェクトと一緒に動く。
2. 動きをたどって、その点がどこにあったかを求める。その場所が画面の外にある、それまで隠れていた、あるいは切れ目の後である、というときは、新しい色だけを取る。
3. 3 × 3 のピクセルが今どんな色かを見る。古い色がその中に収まらなければ、収まるまでその中央へ引き寄せる。これでゴーストが消える。
4. 新しい色の小さな一部を、古い色に混ぜる。たとえば十分の一。
```

そのコードのうち、品質の大部分を担う選択は三つあります。

- **速度の拡張**（3x3 の中で最も近い深度）は、半分が背景である動くオブジェクトのアンチエイリアスされたエッジを、背景ではなくオブジェクトに追従させます。
- **YCoCg** は明るさと色を分けるので、クリッピングの箱は輝度の範囲にぴったり沿い、ほとんど変化しないチャンネルでは狭くなります。
- **分散クリッピング**（Salvi 2016）は、箱を 3x3 の最小値と最大値ではなく、平均と標準偏差から作ります。一つの明るい外れ値のピクセルは、最大値に対するほどの影響を持たないので、ゴーストをより強く棄却できます。

---

## ブレンドの裏にある数字

ブレンド `mix(history, current, alpha)` は指数移動平均です。`alpha = 0.1` のとき、そのフレームは、さらに `n` フレームたつと、重みが `0.1 × 0.9^n` になります。

| 何フレーム前 | そのフレームの重み | それより古いものすべての合計の重み |
| --- | --- | --- |
| 0 | 0.100 | 0.900 |
| 4 | 0.066 | 0.590 |
| 10 | 0.035 | 0.314 |
| 22 | 0.010 | 0.089 |

分散が等しく、クリッピングがない独立したサンプルについては、このブレンドの==有効サンプル数==は約 `(2 − alpha) / alpha ≈ 19` です。同じジッターの位相が繰り返されたり、フレームが相関していたりすると、その利益は減ることがあります。これはまた、棄却が失敗したときにゴーストが約 20 フレーム、60 fps では三分の一秒かけて薄れる理由でもあります。alpha を 0.2 に上げると、古い信号はより速く減りますが、有効数は 9 に下がり、ちらつきが増えます。多くのエンジンは、ヒストリーを 90〜95 パーセント保ち、alpha をピクセルごとに変えます（ヒストリーが強くクリップされた所や、ピクセルが見えるようになったばかりの所では高くします）。

---

## 失敗のパターンと、それぞれがどのつまみを回すか

| 見えるもの | 原因 | 対処 |
| --- | --- | --- |
| カメラが静止しているのに、揺れる腕の後ろに尾が残る | スキニングされたメッシュが速度ゼロを書く（前と今で同じポーズ） | 前フレームのボーン行列を保持し、`prevPosition` を出力する |
| 画像全体が半ピクセル揺れる | モーションベクトルの中にジッターが残っている | ジッターなしの行列から速度を作る |
| パーティクルや煙がにじむ | 透明なエフェクトが速度を書かず、誤ってクリップされる | TAA の後で描く。またはアップスケーラーに反応マスクを与える |
| 動く車のエッジが背景にゴーストを作る | 速度の拡張がない | 最も近い深度の 3x3 の速度を使う |
| 細い電線やフェンスがちらつく、または消える | 箱が狭すぎ、サブピクセルの細部がほとんどのフレームで近傍の範囲の外にある | 箱を広げる（gamma 1.25）、または輝度の重み付けでちらつきを抑える（Karis 2014） |
| 静止していても画像が柔らかい | バイリニアのヒストリーの取得が毎フレームぼかす | Catmull-Rom（5 タップ）のヒストリー取得と軽いシャープ化。アップスケール時は負のミップバイアス `log2(renderWidth / displayWidth)` |
| カメラの切り替えの後に尾を引く | 有効に見えるが無関係なヒストリー | 切れ目でヒストリーをリセットする（一フレームだけ `alpha = 1`） |
| スクロールするテクスチャや UV アニメーションの水面がゴーストを作る | 動きがジオメトリではなくマテリアルにある | テクスチャの動きを画面上の動きに変換する、またはピクセルを反応するものとして印を付ける |

---

## ループが間違った道具になるとき

時間的な蓄積は、画像がフレームレートに対してゆっくりと変化することを前提とします。火花、マズルフラッシュ、雨の筋、UI のような速く予測しにくいものは、リゾルブの後に描くべきです。ピクセルアートやフラットな 2D のゲームはほとんど得るものがなく、柔らかさを失うだけです。そこでは FXAA や SMAA、あるいは単にネイティブの解像度で描くほうがよい選択です。同じフレーム数続く尾は、30 fps では 60 fps の二倍の時間残ります。

---

## 出典

- Brian Karis, *High Quality Temporal Supersampling*, SIGGRAPH 2014 Advances in Real-Time Rendering: https://advances.realtimerendering.com/s2014/epic/TemporalAA.pptx
- Marco Salvi, *An Excursion in Temporal Supersampling*, GDC 2016: https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf
- Lasse Jon Fuglsang Pedersen, *Temporal Reprojection Anti-Aliasing in INSIDE*, GDC 2016、およびコード: https://github.com/playdeadgames/temporal
- Lei Yang, Shiqiu Liu, Marco Salvi, *A Survey of Temporal Antialiasing Techniques*, Eurographics 2020 STAR, doi:10.1111/cgf.14018
- AMD, *FidelityFX Super Resolution 2 technique guide*（ジッターの位相数、反応マスク、ミップバイアス）: https://gpuopen.com/manuals/fidelityfx_sdk/techniques/super-resolution-temporal/
- Emilio Lopez, *Temporal AA and the Quest for the Holy Trail*, 2022: https://www.elopezr.com/temporal-aa-and-the-quest-for-the-holy-trail/
