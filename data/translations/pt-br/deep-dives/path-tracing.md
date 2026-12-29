## Por que direções aleatórias dão tanto ruído

A equação de renderização soma a luz que sai de um ponto: a luz que ele emite, mais a luz que chega de todas as direções acima da superfície. Cada direção é ponderada pelo quanto a superfície a reflete (o `BRDF`) e por `cos(θ)`, que cai quando a luz chega num ângulo mais raso.

Um path tracer simples estima essa soma com amostras aleatórias. Ele lança um raio da câmera e escolhe uma direção aleatória a cada quique, com as direções perto da normal da superfície mais prováveis (ponderado pelo cosseno). Ele soma luz só quando um raio acerta por acaso algo que brilha.

Considere uma sala com uma lâmpada de teto de `0.2 m × 0.2 m` a `4 m` do chão:

- Vista do chão, a lâmpada cobre um ângulo sólido, uma parte de todas as direções, de `Ω ≈ A / d² = 0.04 / 16 = 0.0025 esterradianos`.
- Um raio com peso de cosseno que sobe reto tem densidade de cerca de `1/π` por esterradiano. Logo abaixo da lâmpada, a chance de acerto é então cerca de `0.0025/π`, ou um raio em 1.257. Com direções uniformes, seria cerca de metade disso.

Então a maioria das amostras não encontra luz direta, e algumas encontram muita. Essa diferença é o ruído. Com caminhos independentes de variância finita, reduzir o ruído a um décimo leva cerca de cem vezes mais amostras.

É melhor mandar alguns raios para a lâmpada de propósito. A ==amostragem por importância múltipla== os combina com os aleatórios, e a roleta russa limita o trabalho em caminhos longos.

---

## Duas formas de achar a luz

Em cada superfície, um path tracer pode procurar luz direta de duas formas:

- Amostragem de luz escolhe um ponto aleatório numa lâmpada e manda um raio de sombra até ele. Também se chama ==next event estimation== (NEE).
- Amostragem de BSDF escolhe uma direção que a superfície provavelmente reflete, e verifica se o raio acerta uma lâmpada. O BSDF é a função que diz como a superfície espalha a luz. O `BRDF` é a parte que reflete.

```text
  Estratégia A: Amostragem de luz (NEE)       Estratégia B: Amostragem de BSDF
  Escolhe um ponto aleatório na luz e         Escolhe uma direção do lóbulo do
  manda um raio de sombra até ele.            BSDF e vê se acerta a luz.

         [Luz pequena]                               [Softbox enorme]
           ▲   ▲   ▲                                  ▲    ▲    ▲
          /    │    \                                  \   │   /
         /  p_light   \                              lóbulo estreito
        /   é alto      \                               do espelho
  ═════●═════════════════                      ═══════════●══════════════
    Piso rugoso: use NEE                         Metal brilhante: use BSDF
```

Cada uma é boa onde a outra é fraca:

- Numa superfície rugosa com uma luz pequena, a amostragem de luz (`p_light`) mira direto na lâmpada, embora outro objeto possa estar no caminho. A amostragem de BSDF (`p_bsdf`) quase sempre erra.
- Numa superfície brilhante com uma luz grande, a amostragem de BSDF segue o reflexo e acerta a lâmpada. A amostragem de luz escolhe pontos por toda a lâmpada, e a maioria cai fora do reflexo estreito.

Somar os dois resultados contaria a luz direta duas vezes. A amostragem por importância múltipla (MIS) de Eric Veach dá a cada amostra um peso. A escolha usual é a heurística de potência, `w_a = p_a² / (p_a² + p_b²)`. Aqui `p_a` é a densidade de probabilidade (PDF) do método que fez a amostra, e `p_b` a densidade com que o outro método a faria.

- As duas densidades precisam estar na mesma unidade, por esterradiano (`sr⁻¹`). Uma lâmpada costuma ser amostrada por área, com `p_A = P(escolher a luz) / Área`. Para uma lâmpada que brilha para um lado e está de frente para a superfície, a conversão é `p_ω = p_A · dist² / dot(lightNormal, -dirToLight)`. Descarte as amostras em que esse cosseno é zero ou negativo.
- Quando um método é muito mais provável de achar a luz (`p_a >> p_b`), o peso dele vai para `1.0` e o do outro para `0.0`. Os dois pesos somam um, então a média continua certa.

Resta o comprimento dos caminhos. Um limite fixo de quiques deixa vidro e salas brancas escuros demais. A ==roleta russa== encerra os caminhos ao acaso, e mais vezes os que estão escuros. O `throughput` de um caminho é a parte da luz que ele ainda consegue levar até a câmera. Um caminho sobrevive com probabilidade `q = clamp(maxChannel(throughput), 0.05, 0.95)`, e os sobreviventes são divididos por `q` (`throughput /= q`), o que mantém a média igual.

---

## Um path tracer para superfícies foscas em C++17

Este path tracer usa amostragem de luz, MIS e roleta russa. Você fornece os métodos de `Scene`. Ele assume o seguinte:

- Há pelo menos uma luz de área, escolhida uniformemente, que brilha para um lado.
- Todas as superfícies são opacas e foscas, com normais de comprimento um, e o céu é preto.
- Os dois métodos de luz devolvem a mesma densidade para escolher uma lâmpada e um ponto nela.

Os pequenos offsets servem para uma cena do tamanho de uma sala. O limite de quiques ainda corta caminhos mais longos.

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

// Fast PCG hash RNG for per-pixel sampling.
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
    float lightArea;   // > 0 if hit surface is an emissive area light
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

// Veach power heuristic (beta = 2).
inline float misPowerWeight(float pdfA, float pdfB) {
    double a2 = double(pdfA) * pdfA;
    double b2 = double(pdfB) * pdfB;
    return a2 > 0 ? float(a2 / (a2 + b2)) : 0.0f;
}

// Duff et al. (2017) branchless orthonormal basis from unit normal n.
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

        // 1. Account for hitting an emissive surface (BSDF-sampled light hit).
        if (hit.emission.x > 0.0f || hit.emission.y > 0.0f || hit.emission.z > 0.0f) {
            if (dot(hit.normal, ray.dir) >= 0.0f) break;
            if (bounce == 0) {
                radiance += throughput * hit.emission;
            } else {
                // Convert light area PDF to solid-angle PDF for MIS against prevBsdfPdf.
                float cosLight = std::max(dot(hit.normal, ray.dir * -1.0f), 0.0f);
                if (cosLight > 0.0f) {
                    float lightPdfOmega = scene.lightPdfArea(hit) * (hit.t * hit.t) / cosLight;
                    float wBsdf = misPowerWeight(prevBsdfPdf, lightPdfOmega);
                    radiance += throughput * hit.emission * wBsdf;
                }
            }
            break; // Emissive light terminates path (or continue if light also reflects)
        }

        if (bounce == maxBounces) break;

        // Offset origin slightly along normal to prevent self-intersection acne.
        Vec3 safeOrigin = hit.pos + hit.normal * 1e-4f;

        // 2. Next Event Estimation (explicit shadow ray toward a sampled light).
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
                    float bsdfPdf       = cosSurface * INV_PI; // Lambertian cosine PDF
                    Vec3  brdf          = hit.albedo * INV_PI;

                    float wLight = misPowerWeight(lightPdfOmega, bsdfPdf);
                    radiance += throughput * brdf * ls.emission * (cosSurface * wLight / lightPdfOmega);
                }
            }
        }

        // 3. Sample next bounce direction from surface BSDF.
        float bsdfPdf = 0.0f;
        Vec3 nextDir = sampleCosineHemisphere(hit.normal, rng, bsdfPdf);
        if (bsdfPdf <= 0.0f) break;

        // For cosine-weighted Lambertian: (albedo/pi) * cos(theta) / (cos(theta)/pi) = albedo.
        throughput = throughput * hit.albedo;
        prevBsdfPdf = bsdfPdf;
        ray = {safeOrigin, nextDir};

        // 4. Unbiased Russian Roulette termination after bounce 2.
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
Segue um raio de luz de trás para frente, da câmera para dentro da cena, e descobre que cor ele traz. A média de muitos desses raios é a cor de um pixel.

1. Siga o raio até a primeira coisa que ele atinge. Se for uma lâmpada, some a luz dela e pare.
2. Caso contrário, escolha um ponto aleatório numa lâmpada e veja se algo está no meio. Se não estiver, some a luz que vem de lá.
3. Depois salte numa direção aleatória e recomece. Cada quique absorve um pouco da cor da superfície.
4. Assim, uma lâmpada pode ser achada de duas formas: por sorte e por mira. Cada forma leva uma parte, ou a lâmpada contaria duas vezes.
5. A partir do terceiro impacto, alguns caminhos são encerrados ao acaso, e os escuros com mais frequência. Os que continuam contam mais, então a média continua certa.
```

> [!IMPORTANT] Compare densidades na mesma unidade
> `p_area` é medido por metro quadrado (`m⁻²`) e `p_bsdf` por esterradiano (`sr⁻¹`). Passar `p_area` direto para `misPowerWeight(p_area, p_bsdf)` faz os pesos dependerem da escala da cena. Quando os dois pontos do código cometem o mesmo erro, a imagem só fica mais ruidosa. Quando só um comete, os pesos deixam de somar um e o brilho fica errado.

---

## Quanto custa em tempo real

Em `1920×1080` (`2.07 milhões` de pixels), tome um caminho por pixel com `2` quiques e `2` raios de sombra. Somado ao raio da câmera, são cinco raios por pixel, ou cerca de `10.4 milhões de raios por frame`. A `60 fps` (`16.67 ms` por frame), são cerca de `620 milhões de raios por segundo`.

A conta supõe que todo caminho faz os dois quiques. Meça separadamente os raios da câmera, os raios seguintes, o sombreamento e a remoção de ruído, na cena que você quer enviar. Depois de um quique, os raios de pixels vizinhos seguem direções diferentes e acertam materiais diferentes, o que a GPU lida mal. Se a maior parte do tempo vai para os materiais, tente agrupar os raios por material, e meça também quanto custa a ordenação.

---

## O que dá errado, e quando usar outra coisa

- Luz direta contada duas vezes. Se você soma `hit.emission` em cada impacto enquanto o NEE também roda, a mesma luz é contada duas vezes e a sala fica duas vezes mais clara. Pondere os impactos numa lâmpada com MIS, ou pule os que o outro método já cobre.
- Muitas luzes escolhidas ao acaso. Com `10.000` postes de rua, o que fica bem em cima de você é escolhido com probabilidade de `1 / 10.000`, e o ruído volta. Quando a maioria das escolhas está longe demais para importar, use uma árvore de luzes (uma light BVH) ou ReSTIR DI, que sorteia várias lâmpadas e mantém uma promissora.
- Pontos brilhantes cortados em todo lugar. Um limite rígido como `min(L, 10.0)` remove esses pontos, chamados de fireflies, mas também escurece para sempre reflexos brilhantes e pequenos realces do sol. Melhore a amostragem primeiro, com MIS e ReSTIR. Mantenha um limite suave para quiques difusos `>= 2`.
- Luz entortada por vidro ou água. Um raio de sombra reto não alcança uma lâmpada através de uma superfície que dobra a luz, então um path tracer como este quase não acha os reflexos brilhantes no fundo de uma piscina. Esses padrões se chamam cáusticas, e precisam de photon mapping, de manifold exploration ou de uma projeção falsificada. Os caminhos são conhecidos como specular-diffuse-specular (SDS).
- Jogos em que não cabe. Path tracing completo é uma escolha ruim para jogos competitivos a `240 Hz`, para celulares e GPUs integradas sem ray tracing por hardware, e para jogos estilizados cuja aparência depende de luz posicionada à mão. Compare antes com rasterização, iluminação pré-calculada e probes.
