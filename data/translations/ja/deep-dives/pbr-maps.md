## マップが間違った種類のデータとして読まれるとき

多くの PBR のシェーダーは、数学は正しいのに、テクスチャの読み込み方が間違っているせいで、見た目が狂っています。

一つの間違ったフラグで十分です。色は ==sRGB== と呼ばれる曲線で保存されていて、`sRGB` とマークされたテクスチャを読むと、GPU はその曲線を元に戻します。ラフネスのマップには素の数値が入っているので、`Linear`（`UNORM`）とマークしなければなりません。誤って `sRGB` とマークすると、GPU はすべての値に約 `x^2.2` を適用します。ラフネス `0.50`（`128/255`）の艶消しの壁を取ってみます。

- シェーダーは `0.50` ではなく `0.50^2.2 ≈ 0.218` を受け取ります。
- ハイライトの式（GGX）はラフネスを二乗する（`α = roughness²`）ので、`α` は `0.25` から `0.047` に下がります。ハイライトは `5.3×` 細くなり、`28×` 明るくなります。ゲーム中のすべての艶消しのレンガと布が、濡れたプラスチックに見えます。

逆の間違いは、ベースカラーで `sRGB` を忘れることです。濃い炭色（`sRGB 50/255`、リニアな光で約 `0.03`）は、`0.20` として読まれます。光を 6 倍反射しすぎ、シーンの影が色あせて見えます。

メモリでも同じくらい簡単に間違えます。圧縮していない `2048 × 2048` の `RGBA8` マップが五枚あると、一つのマテリアルに `80 MB` かかります（5 枚 × 16 MB）。GPU の圧縮を使い、一つのテクスチャのチャンネルに複数のマップを入れる（==チャンネルのパッキング==）と、同じマテリアルは `10 MB` になります。

---

## 各マップがシェーダーにとって何を意味するか

各マップは、反射光の式の一部に入ります。それは Cook-Torrance の BRDF で、`f = k_d · albedo / π + (D · F · G) / (4 · N·V · N·L)` です。前半は、材質の内部で散乱される光で、後半はハイライトです。

```text
  ディスク上のテクスチャ    GPU フォーマット  色空間          シェーダーでの役割
  ─────────────────────────────────────────────────────────────────────────────
  BaseColor (RGB)    ──► BC7_SRGB      sRGB -> Linear  拡散アルベド（非金属）
                                                       または鏡面の F0 の色味（金属！）
  ORM (R=AO,G=R,B=M) ──► BC1 / BC7     厳密にリニア    1 回の読み取りで 3 つの物理スカラー
  Normal (RG のみ！) ──► BC5_UNORM     厳密にリニア    Z = sqrt(1 - x² - y²) を復元
                                                             │
                                                             ▼
  [リニア HDR ライティング] ──► （エネルギー保存の BRDF）──► [ACES / AgX のトーンマップ] ──► sRGB ディスプレイ
```

パッキングされた ORM マップの ORM は、occlusion（遮蔽）、roughness（ラフネス）、metallic（メタリック）を表します。AO は ==ambient occlusion（環境光遮蔽）== で、周りからの光のうちどれだけが隙間に届かないかを表します。

| マップ | 読み方 | 値 | GPU フォーマット | よくある間違い |
| --- | --- | --- | --- | --- |
| ベースカラー | sRGB | 非金属はリニアで `0.02–0.87`（`sRGB 40–240`）、金属は `0.50–0.98` | `BC7_SRGB`（1 B/px） | `0.0` の黒や `1.0` の雪のような白、色に影を描き込む |
| メタリック | リニア | 非金属は `0.0`、むき出しの金属は `1.0`、`0.2–0.8` は避ける | ORM マップの `B` | 中間のグレーは、プラスチックを汚れたクロムに見せる |
| ラフネス | リニア | `0.045–1.0`、正確に `0.0` にはしない | ORM マップの `G` | sRGB とマークする、または `0.0` にする（`0/0` で `NaN` になる） |
| 法線 | リニア | X と Y は `[-1, 1]`、`Z > 0` | `BC5_UNORM`（1 B/px） | DirectX のマップ（緑の `-Y`）と OpenGL のマップ（緑の `+Y`）を混ぜる |
| AO | リニア | `[0.0, 1.0]` | ORM マップの `R` | 直射日光を暗くするために使う。AO は環境光だけに属する |

金属と非金属は、光の扱いが違います。木、石、肌、塗料は、表面で光の約 `4%` を色を付けずに反射し（`F0 = 0.04`）、残りはベースカラーの中で散乱させます。金、銅、鉄は何も散乱させず（拡散の部分は `0.0`）、反射そのものに色を付けます（`F0 = BaseColor`）。両方の場合は、二つの式でまかなえます。`F0 = mix(vec3(0.04), baseColor, metallic)` と `kD = (1.0 - F) * (1.0 - metallic)` です。

---

## GLSL の完全なシェーダー

このフラグメントシェーダーは、パッキングされた ORM マップと、二チャンネル（BC5）の法線マップを読みます。基本の式に二つのことを加えています。一ピクセルの中で法線が大きく変わるところでは、ラフネスを上げます。そうすると、遠くのエッジがきらめきません（Kaplanyan と Hill のフィルタリング）。そして、視認性に高さ相関の Smith GGX の項を使います。これは、表面の細かい凹凸がどれだけ光を遮るかを表します。そこでは `4 · N·V · N·L` が打ち消し合うので、何もゼロで割られません。

```glsl
#version 450

layout(binding = 0) uniform sampler2D texBaseColor; // VK_FORMAT_BC7_SRGB_BLOCK（GPU がリニアに変換する）
layout(binding = 1) uniform sampler2D texORM;       // VK_FORMAT_BC7_UNORM_BLOCK（R=AO, G=Rough, B=Metal）
layout(binding = 2) uniform sampler2D texNormalXY;  // VK_FORMAT_BC5_UNORM_BLOCK（XY の二チャンネルのみ）

const float PI = 3.14159265359;

// 二チャンネルの BC5 マップから単位の接空間法線を復元し、MikkTSpace の TBN で変換する。
vec3 decodeWorldNormal(vec2 uv, vec3 geomN, vec4 geomT) {
    vec2 xy = texture(texNormalXY, uv).rg * 2.0 - 1.0;
    // 法線マップが DirectX（-Y）向けに作られ、パイプラインが OpenGL（+Y）なら、ここで xy.y を反転する。
    float z = sqrt(max(1.0 - dot(xy, xy), 0.0));
    vec3 nTS = vec3(xy, z);

    vec3 N = normalize(geomN);
    vec3 T = normalize(geomT.xyz - N * dot(geomT.xyz, N)); // Gram-Schmidt で直交化し直す
    vec3 B = cross(N, T) * geomT.w;                        // geomT.w = 手系（+1 または -1）
    return normalize(T * nTS.x + B * nTS.y + N * nTS.z);
}

// Geometric Specular Anti-Aliasing（Vlachos / Kaplanyan）: 画面空間の法線の微分を使い、
// ピクセルより細かい曲線のラフネスを広げて、動いているときの鏡面のきらめきを抑える。
float filterRoughnessAA(vec3 worldNormal, float perceptualRoughness) {
    vec3 dndu = dFdx(worldNormal);
    vec3 dndv = dFdy(worldNormal);
    float variance = 0.25 * (dot(dndu, dndu) + dot(dndv, dndv));
    float kernelRoughness2 = min(2.0 * variance, 0.18);
    float alpha = perceptualRoughness * perceptualRoughness;
    float filteredAlpha2 = clamp(alpha * alpha + kernelRoughness2, 4.1e-6, 1.0); // 0.045^4
    return sqrt(sqrt(filteredAlpha2));
}

// Trowbridge-Reitz GGX の法線分布関数（D）。
float distributionGGX(float NoH, float alpha) {
    float a2 = alpha * alpha;
    float denom = NoH * NoH * (a2 - 1.0) + 1.0;
    return a2 / (PI * denom * denom);
}

// 高さ相関の Smith GGX の視認性項 V = G / (4 * NoV * NoL)。
// 4*NoV*NoL を打ち消すことで、斜めの角度でも NaN を避ける。
float visibilitySmithGGXCorrelated(float NoV, float NoL, float alpha) {
    float a2 = alpha * alpha;
    float lambdaV = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
    float lambdaL = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
    return 0.5 / max(lambdaV + lambdaL, 1e-5);
}

// Schlick のフレネルの近似。
vec3 fresnelSchlick(float VoH, vec3 F0) {
    float f = pow(clamp(1.0 - VoH, 0.0, 1.0), 5.0);
    return F0 + (1.0 - F0) * f;
}

vec3 evaluateDirectPBR(vec2 uv, vec3 geomN, vec4 geomT,
                       vec3 V, vec3 L, vec3 lightRadiance, vec3 ambientIrradiance) {
    vec3  baseColor = texture(texBaseColor, uv).rgb; // *_SRGB フォーマットのおかげで、すでにリニア。
    vec3  orm       = texture(texORM, uv).rgb;
    float ao        = orm.r;
    float roughRaw  = max(orm.g, 0.045);             // 32 ビット計算の下限。半精度では 0.089 を使う。
    float metallic  = orm.b;

    vec3 N = decodeWorldNormal(uv, geomN, geomT);
    float roughness = filterRoughnessAA(N, roughRaw);
    float alpha     = roughness * roughness;

    vec3 H = normalize(V + L);
    float NoV = max(dot(N, V), 1e-4);
    float NoL = clamp(dot(N, L), 0.0, 1.0);
    float NoH = clamp(dot(N, H), 0.0, 1.0);
    float VoH = clamp(dot(V, H), 0.0, 1.0);

    vec3 F0 = mix(vec3(0.04), baseColor, metallic);
    float D = distributionGGX(NoH, alpha);
    float Gv = visibilitySmithGGXCorrelated(NoV, NoL, alpha);
    vec3  F = fresnelSchlick(VoH, F0);

    vec3 specular = (D * Gv) * F;
    vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
    vec3 diffuse  = kD * (baseColor / PI);

    // AO は環境光だけに掛け、直接光には決して掛けない。
    vec3 direct  = (diffuse + specular) * lightRadiance * NoL;
    // ambientIrradiance は、多くの照度マップがそうであるように、すでに PI で割られている。
    // ここに環境の反射も加える。そうしないと、ライトから離れた金属が真っ黒になる。
    vec3 ambient = kD * baseColor * ambientIrradiance * ao;
    return direct + ambient;
}
```
```plain
テクスチャと一つのライトから、表面の一点の色を求めます。

1. テクスチャを読みます。表面がどんな色か、どちらを向いているか、どれだけざらついているか、金属かどうか、ひび割れで光がどれだけ失われるかを示します。
2. 表面が一ピクセルの中で大きく曲がっているなら、少しざらつかせます。そうしないと、何かが動いたとたんに小さな明るい点がちらつきます。
3. 光沢は三つの部分からなります。目へ光を反射する細かい面がどれだけあるか、それらがどれだけ互いを遮るか、そして表面を斜めから見たときにどれだけ強く反射するか、です。
4. 反射されなかった光は、表面の色を帯びます。金属にはこの部分がありません。
5. 周りからすべて届く光を足します。ひび割れはこの部分だけを暗くします。ランプからの光は、それ自身の影を持っているからです。
```

> [!IMPORTANT] シェーダーがラフネスを下限で切る理由
> 一部の GPU は、シェーダーを半精度（`float16`）で動かします。その精度を保てる最小の値は `6.1 × 10⁻⁵` です。GGX は `α² = roughness⁴` で動くので、ラフネス `0.02` は `α² = 1.6 × 10⁻⁷` になり、`0.0` に丸められます。すると `D = 0 / 0 = NaN` になり、ブルームがそれを大きな黒い四角に広げます。32 ビットの浮動小数点数では、`roughness >= 0.045` なら `α² ≈ 4.1 × 10⁻⁶` で安全です。半精度では `roughness >= 0.089` を使ってください。

---

## マップのコスト

すべてのミップレベル（`× 1.33`）を持つ `2048 × 2048` の `RGBA8` の五枚のマップを、同じマテリアルをパッキングして圧縮したものと比べます。

| レイアウト | ピクセルあたりのテクスチャ読み取り | `2K` マテリアル一つのメモリ | 4K の画面一枚（830 万ピクセル）の読み取り |
| --- | --- | --- | --- |
| 圧縮していない `RGBA8` の五枚 | `5`（`20 B/px`） | `約 106.7 MB` | `約 166 MB` |
| パッキングされた三枚（`BC7`、`BC5`、ORM に `BC1`） | `3`（`2.5 B/px`） | `約 13.3 MB`、`8×` 少ない | `約 20.7 MB`、`8×` 少ない |

パッキングされたチャンネルの順番には理由があります。`BC1` は、赤に 5 ビット、緑に 6 ビット、青に 5 ビットを保存します。ラフネスは三つの中で最も細かい階調を持つことが多いので、`G` に入れ、AO は `R`、メタリックは `B` に入れます。

---

## よくある失敗と、PBR を省くとき

- 緑チャンネルが間違った法線マップ。Substance と Unreal は、既定で DirectX のマップを使います（緑の `-Y`）。Blender、Godot、glTF は OpenGL のマップを使います（緑の `+Y`）。間違った方を使うと、リベットがくぼみに見え、傷が目立ちます。確かめるには、半球の法線マップを上から照らしてください。
- 金属と非金属の間の暗い縁。金属のバックルと暗い革が一つのテクスチャを共有すると、フィルタリングとミップマップが境目に沿って `metallic = 0.0` と `1.0` を `0.5` に混ぜ、脂っぽいハロが現れます。2K では、展開したメッシュのピース（UV アイランド）の間を、少なくとも `8–16 px` 空けるか、その縁をほんの少しざらつかせてください。
- `BC1` の法線マップ。`BC1` は 4×4 のブロックのすべての色を一本の線上に置くので、X、Y、Z が互いに独立には変わらなくなり、曲面の金属のハイライトが段々に割れます。法線は `BC5` に保存してください。これは X と Y に、それぞれ独自の 8 ビットの端点を与え、`Z` はシェーダーで計算します。
- スタイルがそれを必要としない場所の PBR。セル調のアート、ライティングのない UI やエフェクト、安いスマートフォンの 2D ゲームは、すべてのピクセルで GGX と三枚のマップを使っても、得るものはほとんどありません。時間とバッテリーを使い、目指す見た目とも食い違います。
