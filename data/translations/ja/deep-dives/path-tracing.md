## ランダムな方向のノイズが多い理由

レンダリング方程式は、ある点から出ていく光を足し合わせます。その点が放つ光と、表面の上のあらゆる方向から届く光です。各方向は、表面がそれをどれだけ強く反射するか（`BRDF`）と、光が平らな角度で届くほど小さくなる `cos(θ)` で重みを付けられます。

単純なパストレーサーは、この和をランダムなサンプルで推定します。カメラからレイを飛ばし、跳ね返るたびにランダムな方向を選びます。表面の法線に近い方向ほど選ばれやすくします（コサイン重み付き）。光を足すのは、レイが偶然に光るものに当たったときだけです。

床から `4 m` の高さにある、`0.2 m × 0.2 m` の天井のランプがある部屋を考えます。

- 床から見ると、ランプは立体角、つまりすべての方向のうちの一つの領域を占めます。その大きさは `Ω ≈ A / d² = 0.04 / 16 = 0.0025 steradian` です。
- 真上に向かうコサイン重み付きのレイの密度は、立体角あたり約 `1/π` です。そのため、ランプの真下で当たる確率は約 `0.0025/π`、つまり 1,257 本に 1 本です。方向が一様なら、その約半分になります。

そのため、ほとんどのサンプルは直接光を見つけず、少数が大量の光を見つけます。その差がノイズです。有限の分散を持つ独立したパスでは、ノイズを 10 分の 1 にするには約 100 倍のサンプルが必要です。

意図的にいくつかのレイをランプに向けるほうがよいです。==Multiple importance sampling（多重重点サンプリング）== は、それをランダムなレイと組み合わせます。Russian roulette は、長いパスの仕事量を抑えます。

---

## 光を見つける二つの方法

どの表面でも、パストレーサーは直接光を二通りの方法で探せます。

- ライトサンプリングは、ランプ上のランダムな点を選び、そこへ影のレイを飛ばします。==next event estimation（NEE）== とも呼ばれます。
- BSDF サンプリングは、表面が反射しやすい方向を選び、そのレイがランプに当たるかを確かめます。BSDF は、表面が光をどう散乱させるかを表す関数です。`BRDF` はその反射の部分です。

```text
  戦略 A: ライトサンプリング (NEE)            戦略 B: BSDF サンプリング
  ライト上のランダムな点を選び、              表面の BSDF のローブから方向を選び、
  そこへ影のレイを飛ばす。                    レイがライトに当たるかを確かめる。

         [小さなライト]                               [大きなソフトボックス]
           ▲   ▲   ▲                                  ▲    ▲    ▲
          /    │    \                                  \   │   /
         /  p_light   \                              細い鏡面ローブ
        /   が高い      \                                 \ │ /
  ═════●═════════════════                      ═══════════●══════════════
    ざらついた床: NEE を使う                    光沢のある金属: BSDF を使う
```

どちらも、もう一方が弱い場面で優れています。

- 小さいライトのざらついた表面では、ライトサンプリング（`p_light`）がランプをまっすぐ狙います。ただし、別の物体が間に入ることはあります。BSDF サンプリング（`p_bsdf`）はほぼ必ず外します。
- 大きいライトの光沢のある表面では、BSDF サンプリングが反射の方向をたどり、ランプに当たります。ライトサンプリングはランプ全体に点を選び、そのほとんどは細い反射の外に出ます。

両方の結果を足すと、直接光を二度数えることになります。Eric Veach の多重重点サンプリング（MIS）は、代わりに各サンプルに重みを与えます。よく使われるのは power heuristic で、`w_a = p_a² / (p_a² + p_b²)` です。ここで `p_a` は、そのサンプルを作った方法の確率密度（PDF）、`p_b` は、もう一方の方法がそのサンプルを作る密度です。

- 両方の密度は同じ単位、つまり立体角あたり（`sr⁻¹`）でなければなりません。ランプは通常、面積で選ばれるので、`p_A = P(select light) / Area` です。片側だけに光り、表面を向いているランプでは、変換は `p_ω = p_A · dist² / dot(lightNormal, -dirToLight)` です。その余弦が 0 または負なら、そのサンプルは捨ててください。
- 一方の方法がはるかに光を見つけやすい（`p_a >> p_b`）ときは、その重みは `1.0` に近づき、もう一方の重みは `0.0` に近づきます。二つの重みの和は 1 になるので、平均は正しいままです。

残るのは、パスの長さです。跳ね返りの回数を固定で制限すると、ガラスや白い部屋は暗くなりすぎます。==Russian roulette== は、代わりにパスをランダムに終わらせ、暗いものほど頻繁に終わらせます。パスの `throughput` は、そのパスがまだカメラへ運べる光の割合です。パスは確率 `q = clamp(maxChannel(throughput), 0.05, 0.95)` で生き残り、生き残ったものは `q` で割られ（`throughput /= q`）、平均は同じに保たれます。

---

## 艶消しの表面のための C++17 のパストレーサー

このパストレーサーは、ライトサンプリング、MIS、Russian roulette を使います。`Scene` のメソッドは自分で用意してください。次のことを前提にしています。

- 一様に選ばれる、少なくとも一つの面光源があり、それは片側だけに光ります。
- すべての表面は不透明で艶消しです。法線の長さは 1 で、空は黒です。
- 両方の光の方法が、ランプを選ぶ密度とランプ上の点の密度を同じ値で返します。

小さなオフセットは、部屋の大きさのシーンに合っています。跳ね返りの回数の制限は、長いパスを切り捨てます。

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>

static constexpr float PI = 3.14159265359f;
static constexpr float INV_PI = 0.31830988618f;

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    Vec3 operator*(Vec3 o) const { return {x * o.x, y * o.y, z * o.z}; }
    Vec3 operator/(float s) const { return {x / s, y / s, z / s}; }
    Vec3& operator+=(Vec3 o) { x += o.x; y += o.y; z += o.z; return *this; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}
inline Vec3 normalize(Vec3 v) {
    float len = std::sqrt(dot(v, v));
    return (len > 1e-8f) ? (v / len) : Vec3{0, 1, 0};
}

// ピクセルごとのサンプリングに使う、高速な PCG ハッシュの乱数生成器。
struct RNG {
    uint32_t state;
    float nextFloat() {
        state = state * 747796405u + 2891336453u;
        uint32_t word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
        return float(((word >> 22u) ^ word) >> 8u) * (1.0f / 16777216.0f);
    }
};

struct Ray { Vec3 origin, dir; };

struct Hit {
    bool valid;
    float t;
    Vec3 pos, normal;
    Vec3 albedo, emission;
    float lightArea;   // 当たった面が発光する面光源なら > 0
};

struct AreaLightSample {
    Vec3 pos, normal, emission;
    float pdfArea;     // 1 / (lightCount * lightArea)
};

struct Scene {
    Hit trace(Ray r) const;
    bool occluded(Vec3 p, Vec3 dir, float maxDist) const;
    AreaLightSample sampleUniformLight(RNG& rng) const;
    float lightPdfArea(const Hit& lightHit) const;
};

// Veach の power heuristic（beta = 2）。
inline float misPowerWeight(float pdfA, float pdfB) {
    double a2 = double(pdfA) * pdfA;
    double b2 = double(pdfB) * pdfB;
    return a2 > 0 ? float(a2 / (a2 + b2)) : 0.0f;
}

// Duff ら（2017）の分岐のない正規直交基底。単位法線 n から作る。
inline void buildONB(Vec3 n, Vec3& t, Vec3& b) {
    float sign = std::copysign(1.0f, n.z);
    float a = -1.0f / (sign + n.z);
    float d = n.x * n.y * a;
    t = {1.0f + sign * n.x * n.x * a, sign * d, -sign * n.x};
    b = {d, sign + n.y * n.y * a, -n.y};
}

inline Vec3 sampleCosineHemisphere(Vec3 n, RNG& rng, float& outPdf) {
    float u1 = rng.nextFloat();
    float u2 = rng.nextFloat();
    float r = std::sqrt(u1);
    float phi = 2.0f * PI * u2;
    Vec3 local{r * std::cos(phi), r * std::sin(phi), std::sqrt(std::max(0.0f, 1.0f - u1))};
    Vec3 t, b;
    buildONB(n, t, b);
    outPdf = local.z * INV_PI;
    return normalize(t * local.x + b * local.y + n * local.z);
}

Vec3 tracePath(const Scene& scene, Ray ray, RNG& rng, int maxBounces) {
    Vec3 radiance{0, 0, 0};
    Vec3 throughput{1, 1, 1};
    float prevBsdfPdf = 0.0f;

    for (int bounce = 0; bounce <= maxBounces; ++bounce) {
        Hit hit = scene.trace(ray);
        if (!hit.valid) break;

        // 1. 発光する面に当たったことを数える（BSDF でサンプルされたライトに当たった）。
        if (hit.emission.x > 0.0f || hit.emission.y > 0.0f || hit.emission.z > 0.0f) {
            if (dot(hit.normal, ray.dir) >= 0.0f) break;
            if (bounce == 0) {
                radiance += throughput * hit.emission;
            } else {
                // 面積の PDF を、prevBsdfPdf との MIS のために立体角の PDF に変換する。
                float cosLight = std::max(dot(hit.normal, ray.dir * -1.0f), 0.0f);
                if (cosLight > 0.0f) {
                    float lightPdfOmega = scene.lightPdfArea(hit) * (hit.t * hit.t) / cosLight;
                    float wBsdf = misPowerWeight(prevBsdfPdf, lightPdfOmega);
                    radiance += throughput * hit.emission * wBsdf;
                }
            }
            break; // 発光するライトでパスは終わる（ライトが反射もするなら続ける）
        }

        if (bounce == maxBounces) break;

        // 自己交差によるアクネを防ぐため、原点を法線に沿ってわずかにずらす。
        Vec3 safeOrigin = hit.pos + hit.normal * 1e-4f;

        // 2. Next Event Estimation（サンプルしたライトへ向かう明示的な影のレイ）。
        {
            AreaLightSample ls = scene.sampleUniformLight(rng);
            Vec3 toLight = ls.pos - safeOrigin;
            float dist2 = dot(toLight, toLight);
            float dist = std::sqrt(dist2);
            Vec3 wi = (dist > 0) ? toLight / dist : Vec3{};

            float cosSurface = dot(hit.normal, wi);
            float cosLight   = dot(ls.normal, wi * -1.0f);

            if (cosSurface > 0 && cosLight > 0 && ls.pdfArea > 0) {
                if (!scene.occluded(safeOrigin, wi, dist - 2e-4f)) {
                    float lightPdfOmega = ls.pdfArea * dist2 / cosLight;
                    float bsdfPdf       = cosSurface * INV_PI; // Lambert のコサインの PDF
                    Vec3  brdf          = hit.albedo * INV_PI;

                    float wLight = misPowerWeight(lightPdfOmega, bsdfPdf);
                    radiance += throughput * brdf * ls.emission * (cosSurface * wLight / lightPdfOmega);
                }
            }
        }

        // 3. 表面の BSDF から次の跳ね返りの方向をサンプルする。
        float bsdfPdf = 0.0f;
        Vec3 nextDir = sampleCosineHemisphere(hit.normal, rng, bsdfPdf);
        if (bsdfPdf <= 0.0f) break;

        // コサイン重み付きの Lambert では (albedo/pi) * cos(theta) / (cos(theta)/pi) = albedo。
        throughput = throughput * hit.albedo;
        prevBsdfPdf = bsdfPdf;
        ray = {safeOrigin, nextDir};

        // 4. 2 回目の跳ね返りの後は、偏りのない Russian roulette で終わらせる。
        if (bounce >= 2) {
            float maxT = std::max({throughput.x, throughput.y, throughput.z});
            float survive = std::clamp(maxT, 0.05f, 0.95f);
            if (rng.nextFloat() >= survive) break;
            throughput = throughput / survive;
        }
    }
    return radiance;
}
```
```plain
カメラから、シーンの中へ向かって、光の一本のレイを逆にたどり、それがどんな色を運んでくるかを求めます。そのようなレイの多くの平均が、ピクセルの色になります。

1. レイが最初に当たるものまでたどります。それがランプなら、その光を足して終わります。
2. そうでなければ、ランプ上のランダムな点を選び、間に何かが立っていないかを確かめます。なければ、そこから来る光を足します。
3. そのあと、ランダムな方向へ跳ね返り、また最初からやり直します。跳ね返るたびに、表面の色を少しずつ受け取ります。
4. つまり、ランプは二通りの方法で見つかります。偶然と、狙いです。それぞれに分担を与えないと、ランプが二回数えられてしまいます。
5. 三回目の当たりからは、一部のパスがランダムに終わります。暗いものほど頻繁に終わります。続いたものは大きく数えられるので、平均は正しいままです。
```

> [!IMPORTANT] 密度は同じ単位で比べる
> `p_area` は平方メートルあたり（`m⁻²`）、`p_bsdf` は立体角あたり（`sr⁻¹`）で測られます。`p_area` をそのまま `misPowerWeight(p_area, p_bsdf)` に渡すと、重みはシーンの大きさに依存してしまいます。コードの両方がそれを同じように間違えていると、絵が余計にざらつくだけです。片方だけが間違えると、重みの和が 1 にならず、明るさが狂います。

---

## リアルタイムでのコスト

`1920×1080`（`207 万` ピクセル）で、ピクセルごとに一つのパスを取り、跳ね返りを `2` 回、影のレイを `2` 本とします。カメラのレイを合わせると、ピクセルあたり 5 本のレイになり、フレームあたり約 `1,040 万本` です。`60 fps`（フレームあたり `16.67 ms`）では、毎秒約 `6 億 2,000 万本` になります。

この数は、すべてのパスが両方の跳ね返りをすることを前提にしています。出荷したいシーンで、カメラのレイ、後の跳ね返りのレイ、シェーディング、ノイズ除去を、別々に計測してください。跳ね返りの後では、隣のピクセルのレイが別の方向へ進み、別のマテリアルに当たります。GPU はこれをうまく扱えません。時間の大半がマテリアルに使われているなら、レイをマテリアルごとにまとめることを試し、そのソートのコストも計測してください。

---

## うまくいかない場合と、別の手段を使うとき

- 直接光の二重計上。NEE も動いているのに、すべての当たりで `hit.emission` を足すと、同じ光が二回数えられ、部屋は二倍明るくなります。ランプに当たったものは MIS で重み付けするか、もう一方の方法がすでに扱っているものを飛ばしてください。
- ランダムに選ばれる多くのライト。`10,000` 本の街灯があると、真上の一本が選ばれる確率は `1 / 10,000` になり、ノイズが戻ってきます。ほとんどの選択が遠すぎて効かないときは、ライトの木（ライト BVH）か ReSTIR DI を使ってください。ReSTIR DI は、複数のランプを抽出し、有望なものを残します。
- 至る所で切り捨てられる明るい点。`min(L, 10.0)` のような硬い上限は、ファイアフライと呼ばれるこれらの点を消しますが、光沢のある反射や太陽の小さなハイライトも永久に暗くしてしまいます。まず、MIS と ReSTIR でサンプリングを改善してください。拡散する跳ね返りの `>= 2` には、穏やかな上限を残してください。
- ガラスや水で曲げられた光。まっすぐな影のレイは、光を曲げる表面を通ってライトに届くことができないので、このようなパストレーサーは、プールの底に映る明るい波紋のほとんどを見つけられません。こうした模様はコースティクスと呼ばれ、フォトンマッピング、多様体の探索、または偽の投影が必要です。このパスは、specular-diffuse-specular（SDS）と呼ばれます。
- 合わないゲーム。フルのパストレーシングは、`240 Hz` の対戦ゲーム、ハードウェアのレイトレーシングがないスマートフォンや内蔵 GPU、そして手で置いたライトに見た目が依存するスタイライズされたゲームには、よくない選択です。まずラスタライズ、ベイクされたライティング、プローブと比べてください。
