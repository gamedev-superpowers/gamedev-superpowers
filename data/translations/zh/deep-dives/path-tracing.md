## 为什么随机方向会带来这么多噪点

渲染方程把一个点射出的光全部加起来：它自身发出的光，加上从表面上方每个方向射来的光。每个方向都按表面对它的反射强度（`BRDF`）加权，并乘以 `cos(θ)`，光线以越平的角度射到表面上时，这个值越小。

一个简单的路径追踪器用随机样本来估计这个和。它从相机发出一条光线，在每次弹射时随机选取一个方向，并且越接近表面法线的方向越可能被选中（余弦加权）。只有当光线碰巧击中一个发光的物体时，它才会加入光。

以一个房间为例：天花板上的灯是 `0.2 m × 0.2 m`，离地面 `4 m`：

- 从地面看，这盏灯所占的立体角，即所有方向中的一块区域，为 `Ω ≈ A / d² = 0.04 / 16 = 0.0025 球面度`。
- 余弦加权的光线若直接朝上射出，其每球面度的概率密度约为 `1/π`。因此正好在灯下，击中的概率约为 `0.0025/π`，即约一千二百五十七分之一。若使用均匀方向，概率约为它的一半。

因此，大多数样本找不到直接光，只有少数样本能找到很多光。这种差异就是噪点。对于方差有限的独立路径，要把噪点降低到十分之一，大约需要一百倍的样本。

更好的办法是有意把一部分光线射向灯。==多重重要性采样（multiple importance sampling）==把这些光线与随机光线结合起来，而俄罗斯轮盘赌（Russian roulette）则限制长路径的计算量。

---

## 找到光的两种方法

在每个表面上，路径追踪器可以用两种方式寻找直接光：

- 光源采样在灯上随机取一点，并向它发出一条阴影光线。它也称为==下一事件估计（next event estimation，NEE）==。
- BSDF 采样选取一个表面很可能反射的方向，并检查光线是否击中灯。BSDF 是描述表面如何散射光的函数，其中负责反射的部分就是 `BRDF`。

```text
  策略 A：光源采样（NEE）                    策略 B：BSDF 采样
  在光源上随机取一点，向它                   从表面 BSDF 的
  发射阴影光线。                             瓣中选取一个方向，
                                             检查光线是否击中光源。

         [小光源]                                    [巨大的柔光箱]
           ▲   ▲   ▲                                  ▲    ▲    ▲
          /    │    \                                  \   │   /
         /  p_light   \                              狭窄的镜面瓣
        /   很高        \                                 \ │ /
  ═════●═════════════════                      ═══════════●══════════════
    粗糙地面：使用 NEE                            有光泽的金属：使用 BSDF
```

两种方法各自在对方薄弱的地方表现出色：

- 在粗糙表面上照着一盏小灯时，光源采样（`p_light`）直接瞄准灯，尽管途中可能有别的物体挡住。BSDF 采样（`p_bsdf`）几乎总是打不中它。
- 在有光泽的表面上照着一盏大灯时，BSDF 采样沿着反射方向前进，并击中灯。光源采样则在整盏灯上随机取点，其中大多数落在狭窄的反射范围之外。

把两者的结果都加上，会把直接光计算两次。Eric Veach 的多重重要性采样（MIS）则为每个样本分配一个权重。常用的选择是幂启发式（power heuristic）：`w_a = p_a² / (p_a² + p_b²)`。这里 `p_a` 是生成该样本的方法的概率密度函数（PDF），`p_b` 则是另一种方法生成同一样本时的密度。

- 两个密度必须使用相同的单位，即每球面度（`sr⁻¹`）。灯通常按面积采样，即 `p_A = P(选中该光源) / 面积`。对于只朝一侧发光、并且正对着表面的灯，换算关系是 `p_ω = p_A · dist² / dot(lightNormal, -dirToLight)`。这个余弦为零或为负时，应丢弃该样本。
- 当一种方法更有可能找到光（`p_a >> p_b`）时，它的权重趋向 `1.0`，另一种方法的权重趋向 `0.0`。两个权重之和为一，因此平均值保持正确。

剩下的是路径长度的问题。固定的弹射次数上限会让玻璃和白色房间显得太暗。==俄罗斯轮盘赌（Russian roulette）==则改为随机终止路径，而且更频繁地终止较暗的路径。路径的 `throughput` 是它仍能带回相机的光的比例。路径以概率 `q = clamp(maxChannel(throughput), 0.05, 0.95)` 存活下来，存活下来的路径再除以 `q`（`throughput /= q`），这样平均值保持不变。

---

## C++17 中用于哑光表面的路径追踪器

这个路径追踪器使用光源采样、MIS 和俄罗斯轮盘赌。你需要提供 `Scene` 的各个方法。它的前提假设如下：

- 至少有一个面光源，被均匀地选中，且只朝一侧发光。
- 所有表面都是不透明的哑光表面，法线长度为一，天空是黑色的。
- 两种光照方法在选择灯以及灯上的一点时，返回相同的密度。

较小的偏移量适合房间大小的场景。弹射次数的上限仍然会截断更长的路径。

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

// 用于逐像素采样的快速 PCG 哈希随机数生成器。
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
    float lightArea;   // 若命中的表面是发光的面光源，则 > 0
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

// Veach 幂启发式（beta = 2）。
inline float misPowerWeight(float pdfA, float pdfB) {
    double a2 = double(pdfA) * pdfA;
    double b2 = double(pdfB) * pdfB;
    return a2 > 0 ? float(a2 / (a2 + b2)) : 0.0f;
}

// Duff 等人（2017）的无分支正交基，由单位法线 n 构造。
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

        // 1. 计入击中发光表面的贡献（即 BSDF 采样命中了光源）。
        if (hit.emission.x > 0.0f || hit.emission.y > 0.0f || hit.emission.z > 0.0f) {
            if (dot(hit.normal, ray.dir) >= 0.0f) break;
            if (bounce == 0) {
                radiance += throughput * hit.emission;
            } else {
                // 将光源面积的 PDF 转换为立体角 PDF，以便与 prevBsdfPdf 做 MIS。
                float cosLight = std::max(dot(hit.normal, ray.dir * -1.0f), 0.0f);
                if (cosLight > 0.0f) {
                    float lightPdfOmega = scene.lightPdfArea(hit) * (hit.t * hit.t) / cosLight;
                    float wBsdf = misPowerWeight(prevBsdfPdf, lightPdfOmega);
                    radiance += throughput * hit.emission * wBsdf;
                }
            }
            break; // 发光体会终止路径（如果它同时也反射光，则可以继续）
        }

        if (bounce == maxBounces) break;

        // 沿法线方向将原点略微偏移，以防止自相交产生的条纹（shadow acne）。
        Vec3 safeOrigin = hit.pos + hit.normal * 1e-4f;

        // 2. 下一事件估计（向采样到的光源发出显式阴影光线）。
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
                    float bsdfPdf       = cosSurface * INV_PI; // Lambertian 余弦 PDF
                    Vec3  brdf          = hit.albedo * INV_PI;

                    float wLight = misPowerWeight(lightPdfOmega, bsdfPdf);
                    radiance += throughput * brdf * ls.emission * (cosSurface * wLight / lightPdfOmega);
                }
            }
        }

        // 3. 从表面的 BSDF 采样下一次弹射的方向。
        float bsdfPdf = 0.0f;
        Vec3 nextDir = sampleCosineHemisphere(hit.normal, rng, bsdfPdf);
        if (bsdfPdf <= 0.0f) break;

        // 对于余弦加权的 Lambertian：(albedo/pi) * cos(theta) / (cos(theta)/pi) = albedo。
        throughput = throughput * hit.albedo;
        prevBsdfPdf = bsdfPdf;
        ray = {safeOrigin, nextDir};

        // 4. 第 2 次弹射之后的无偏俄罗斯轮盘赌终止。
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
从相机出发，沿光线的路径倒着追踪一条光线进入场景，算出它带来的颜色。许多这样的光线的平均值，就是一个像素的颜色。

1. 沿着光线追到它击中的第一个物体。如果这是一盏灯，就加上它的光并停止。
2. 否则，在一盏灯上随机取一点，并检查中间是否有东西挡着。如果没有，就加上从那一点来的光。
3. 然后朝一个随机方向弹射，再重新开始。每次弹射都会沾上一部分表面的颜色。
4. 所以找到灯有两种方式：靠运气，或者靠瞄准。两种方式各占一份，否则这盏灯会被计算两次。
5. 从第三次击中开始，有些路径会被随机终止，而较暗的路径更常被终止。留下来的路径权重更大，因此平均值仍然正确。
```

> [!IMPORTANT] 在同一单位下比较密度
> `p_area` 是以每平方米（`m⁻²`）计量的，而 `p_bsdf` 是以每球面度（`sr⁻¹`）计量的。把 `p_area` 直接传给 `misPowerWeight(p_area, p_bsdf)`，会让权重依赖于场景的尺度。如果代码两处都犯了同样的错误，画面只会更嘈杂。如果只有一处犯错，权重之和就不再等于一，亮度也就错了。

---

## 实时情况下的开销

在 `1920×1080`（`207 万`像素）下，每个像素取一条路径，弹射 `2` 次，并发射 `2` 条阴影光线。加上相机光线，每个像素共五条光线，即每帧约 `1040 万条光线`。在 `60 fps`（每帧 `16.67 ms`）下，大约是每秒 `6.2 亿条光线`。

这个计算假设每条路径都完成了两次弹射。应当在你打算发布的场景中，分别测量相机光线、之后的光线、着色和降噪各自的耗时。经过一次弹射之后，相邻像素的光线会朝不同方向前进，并击中不同的材质，而 GPU 对此处理得并不好。如果大部分时间都花在材质上，可以尝试按材质给光线分组，同时也要测量排序本身的开销。

---

## 可能出什么问题，以及什么时候应该换用别的方法

- 直接光被计算了两次。如果 NEE 在运行的同时，又在每次击中时加上 `hit.emission`，同一盏光就被计算了两遍，房间就会亮一倍。应该用 MIS 给击中灯的样本加权，或者跳过那些另一种方法已经覆盖的样本。
- 随机选灯。如果有 `10,000` 盏路灯，正上方那盏被选中的概率只有 `1 / 10,000`，噪点又回来了。当大多数被选中的灯都远到无关紧要时，应使用灯光树（光源 BVH）或 ReSTIR DI。它会同时抽取几盏灯，并保留其中最有希望的一盏。
- 到处都是亮点。像 `min(L, 10.0)` 这样的硬上限能去掉这些被称为萤火虫（fireflies）的亮点，但它也会永久地压暗光泽反射和太阳的小高光。应先用 MIS 和 ReSTIR 改进采样。对于 `>= 2` 次的漫反射弹射，可以保留一个温和的上限。
- 被玻璃或水折射的光。直线阴影光线无法穿过会弯折光线的表面到达灯，因此像这里的路径追踪器几乎找不到水池底部那些明亮的波纹。这类图案称为焦散（caustics），需要光子映射、流形探索，或者伪造的投影。这类路径称为镜面-漫反射-镜面（SDS）路径。
- 不适合的游戏。完整的路径追踪对于 `240 Hz` 的竞技游戏、没有硬件光线追踪的手机和集成显卡，以及画面风格依赖于手工摆放光源的风格化游戏，都是糟糕的选择。应先与光栅化、烘焙光照和探针进行比较。
