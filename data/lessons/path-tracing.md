## Why random directions give so much noise

The rendering equation adds up the light that leaves a point: the light it emits, plus the light that arrives from every direction above the surface. Each direction is weighted by how strongly the surface reflects it (the `BRDF`) and by `cos(θ)`, which falls when the light arrives at a flatter angle.

A simple path tracer estimates this sum with random samples. It shoots a ray from the camera and picks a random direction at every bounce, with directions close to the surface normal more likely (cosine-weighted). It adds light only when a ray happens to hit something that glows.

Take a room with a `0.2 m × 0.2 m` ceiling lamp `4 m` above the floor:

- Seen from the floor, the lamp covers a solid angle, a patch of all directions, of `Ω ≈ A / d² = 0.04 / 16 = 0.0025 steradians`.
- A cosine-weighted ray that goes straight up has a density of about `1/π` per steradian. Directly under the lamp, the chance of a hit is therefore about `0.0025/π`, or one ray in 1,257. With uniform directions it would be about half of that.

So ==most samples find no direct light==, and a few find a lot of it. That difference is the noise. With independent paths of finite variance, a tenth of the noise takes about a hundred times as many samples.

It is better to aim some rays at the lamp on purpose. ==Multiple importance sampling== combines them with the random ones, and Russian roulette limits the work on long paths.

---

## Two ways to find the light

At every surface, a path tracer can look for direct light in two ways:

- Light sampling picks a random point on a lamp and sends a shadow ray toward it. It is also called ==next event estimation== (NEE).
- BSDF sampling picks a direction that the surface is likely to reflect, and checks whether the ray hits a lamp. The BSDF is the function that says how a surface scatters light. The `BRDF` is its reflecting part.

```text
  Strategy A: Light Sampling (NEE)            Strategy B: BSDF Sampling
  Pick random point on light, cast            Pick direction from surface BSDF
  shadow ray toward it.                       lobe, check if ray hits light.

         [Small Light]                               [Huge Softbox]
           ▲   ▲   ▲                                  ▲    ▲    ▲
          /    │    \                                  \   │   /
         /  p_light   \                              narrow mirror lobe
        /   is high    \                                 \ │ /
  ═════●═════════════════                      ═══════════●══════════════
    Rough floor: use NEE                         Glossy metal: use BSDF
```

Each is good where the other is weak:

- On a rough surface with a small light, light sampling (`p_light`) aims straight at the lamp, though another object can stand in the way. BSDF sampling (`p_bsdf`) almost always misses it.
- On a glossy surface with a large light, BSDF sampling follows the reflection and hits the lamp. Light sampling picks points all over the lamp, and most of them lie outside the narrow reflection.

Adding both results would count the direct light twice. Eric Veach's multiple importance sampling (MIS) gives each sample a weight instead. The usual choice is the power heuristic, `w_a = p_a² / (p_a² + p_b²)`. Here `p_a` is the probability density (PDF) of the method that made the sample, and `p_b` the density with which the other method would have made it.

- Both densities must have the same unit, per steradian (`sr⁻¹`). A lamp is usually sampled by area, with `p_A = P(select light) / Area`. For a lamp that shines to one side and faces the surface, the conversion is `p_ω = p_A · dist² / dot(lightNormal, -dirToLight)`. Reject samples where that cosine is zero or negative.
- When one method is much more likely to find the light (`p_a >> p_b`), its weight goes toward `1.0` and the weight of the other toward `0.0`. The two weights add up to one, so the average stays right.

That leaves the length of the paths. A fixed limit on the number of bounces makes glass and white rooms too dark. ==Russian roulette== ends paths at random instead, and dim ones more often. The `throughput` of a path is the share of light that it can still carry to the camera. A path survives with the probability `q = clamp(maxChannel(throughput), 0.05, 0.95)`, and the survivors are divided by `q` (`throughput /= q`), which keeps the average the same.

---

## A path tracer for matte surfaces in C++17

This path tracer uses light sampling, MIS and Russian roulette. You supply the methods of `Scene`. It assumes the following:

- There is at least one area light, chosen uniformly, that shines to one side.
- All surfaces are opaque and matte, with normals of length one, and the sky is black.
- Both light methods return the same density for choosing a lamp and a point on it.

The small offsets suit a scene the size of a room. ==The limit on bounces still cuts off longer paths.==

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
Follows one ray of light backwards, from the camera into the scene, and works out what color it brings. The average of many such rays is the color of a pixel.

1. Follow the ray to the first thing that it hits. If this is a lamp, add its light and stop.
2. Otherwise pick a random point on a lamp, and check whether something stands in between. If not, add the light that comes from there.
3. Then bounce off in a random direction and start again. Each bounce takes on some of the color of the surface.
4. So a lamp can be found in two ways, by luck and by aiming. Each way gets a share, or the lamp would count twice.
5. From the third hit on, some paths are ended at random, and dark ones more often. Those that go on count for more, so the average stays right.
```

> [!IMPORTANT] Compare densities in the same unit
> `p_area` is measured per square meter (`m⁻²`) and `p_bsdf` per steradian (`sr⁻¹`). Passing `p_area` straight into `misPowerWeight(p_area, p_bsdf)` makes the weights depend on the scale of the scene. When both places in the code make the same mistake, the picture only gets noisier. When just one of them does, the weights no longer add up to one and the brightness is wrong.

---

## What it costs in real time

At `1920×1080` (`2.07 million` pixels), take one path per pixel with `2` bounces and `2` shadow rays. Together with the camera ray that is five rays per pixel, or about `10.4 million rays per frame`. At `60 fps` (`16.67 ms` per frame) it is about `620 million rays per second`.

The count assumes that every path makes both bounces. Measure the camera rays, the later rays, the shading and the denoising separately, in the scene you want to ship. After a bounce, ==rays from neighboring pixels go different ways== and hit different materials, which a GPU handles badly. If most of the time goes into materials, try grouping the rays by material, and measure what the sorting costs as well.

---

## What goes wrong, and when to use something else

- Direct light counted twice. If you add `hit.emission` at every hit while NEE also runs, the same light is counted two times and the room comes out twice as bright. Weight the hits on a lamp with MIS, or skip those that the other method already covers.
- Many lights picked at random. With `10,000` streetlamps, the one right overhead is picked with a probability of `1 / 10,000`, and the noise is back. When most picks are too far away to matter, use a tree of lights (a light BVH) or ReSTIR DI, which draws several lamps and keeps a promising one.
- Bright dots cut off everywhere. A hard limit such as `min(L, 10.0)` removes these dots, called ==fireflies==, and it also darkens glossy reflections and small highlights of the sun for good. Improve the sampling first, with MIS and ReSTIR. Keep a gentle limit for diffuse bounces `>= 2`.
- Light that is bent by glass or water. A straight shadow ray cannot reach a lamp through a surface that bends light, so a path tracer like this one finds almost none of the bright ripples on the floor of a pool. These patterns are called caustics, and they need photon mapping, manifold exploration, or a faked projection. The paths are known as specular-diffuse-specular (SDS).
- Games where it does not fit. Full path tracing is a bad choice for competitive games at `240 Hz`, for phones and integrated GPUs without hardware ray tracing, and for stylized games whose look depends on light placed by hand. Compare it with rasterization, baked lighting and probes first.
