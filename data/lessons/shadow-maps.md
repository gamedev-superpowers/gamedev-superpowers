## Why one shadow map is not enough outdoors

A shadow map is a picture of the level taken from the light. It stores no colors, only how far away the nearest surface is. When the game then draws your view, it looks up every point in that picture. A point that is farther from the light than the stored distance lies in shadow.

That works in a small room. Stretch one map of `2048 × 2048` over an outdoor level of `500 m × 500 m`, and three things go wrong:

1. The shadows are too coarse. One pixel of the map, called a ==texel==, covers `500 / 2048 = 24.4 cm` of ground. A fence post `10 cm` wide can fall between the centers of two texels and throw no shadow at all. Near the camera, the edges of shadows look like stairs.
2. The ground shadows itself. A texel stores one distance for its whole patch of ground. Where the ground is tilted away from the light by an angle `θ`, half of that patch lies behind the stored distance, by up to `Δz ≈ 0.5 · texelSize · tan(θ)`. Those parts turn dark, and you see stripes. This is shadow acne.
3. The shadows come loose. A large tolerance in the comparison (a depth bias of `0.05`) hides the stripes on steep ground. On flat ground it pushes the shadow away from whatever throws it, and feet and walls seem to float. This is peter-panning.

The cure has two parts: several maps for different distances, and a bias that follows the slope of the ground.

---

## Cascades, texel snapping and normal offset

Things near the camera cover many pixels of your screen, and things far away cover few. A single map gives both the same detail. ==Cascaded shadow maps== (CSM) cut the view into `3–4` ranges of distance and give each range a `2048 × 2048` map of its own. The range near the camera is short, so its texels are small. The next ones get longer and longer, usually by a mix of even steps and steps that grow by a fixed factor (Zhang et al.):

```text
  Camera ──►│ C0 (0–12m) │   C1 (12–40m)   │     C2 (40–130m)     │   C3 (130–400m)   │
  Texel size:   ~1.5 cm        ~4.8 cm              ~16 cm               ~48 cm
  (2048 map, 60° vertical field of view, 16:9, bounding-sphere fit)

  Normal-offset bias vs constant depth bias on a sloped surface:

     Light ray ▼                Texel flat depth step
         │  ───[ texel ]───     (half the slope sits below the texel depth!)
         │        ╱ ↖
         │      ╱     N (normal offset shifts sample OUT along N by texelSize * filter * sin(θ))
         ▼    ╱
```

The lower part of the drawing shows the bias. Before the lookup, each point is moved a little along its normal, the direction in which the surface faces. This ==normal offset== lifts the point above the stored distance. It grows with the size of a texel and with the slope, so ground that faces the light hardly moves and its shadows stay attached.

One problem is left. When the camera moves or turns, the edges of the shadows crawl and shimmer. There are two causes:

- The map changes its size. If it is fitted tightly around the part of the view it covers, turning the camera changes that fit in every frame, and all the texels grow or shrink with it. Fit the map around a sphere that holds this part of the view. A sphere has the same radius `R` from every side.
- The map moves by part of a texel. When the camera moves by `0.3` texels, the whole grid shifts by `0.3` texels, and every edge changes a little. Move the map in whole steps only. Round its center `(cx, cy)` to multiples of `worldUnitsPerTexel = (2 * R) / shadowMapRes`. This is called texel snapping.

---

## The code: cascades in C++ and the lookup in GLSL

The C++ code builds the matrix for one cascade, with a size that never changes and a center that is snapped. Depth is `[0, 1]`, from 0 near the light to 1 far from it:

```cpp
#include <algorithm>
#include <array>
#include <cmath>

struct Vec3 { float x, y, z; };
struct Vec4 { float x, y, z, w; };
struct Mat4 { float m[16]; }; // Column-major

// Helpers assumed from your math library:
Mat4 inverse(const Mat4& a);
Mat4 lookAt(Vec3 eye, Vec3 target, Vec3 up);
Mat4 orthoZO(float l, float r, float b, float t, float zNear, float zFar);
Mat4 mul(const Mat4& a, const Mat4& b);
Vec3 transformPoint(const Mat4& m, Vec3 p);

struct Cascade {
    Mat4 lightViewProj;
    float splitDepth;        // Far clip of this cascade in positive view-space Z
    float worldUnitsPerTexel;
};

// Practical split scheme (Zhang et al. 2006): blend log and linear splits.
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
    // 1. Unproject the 8 NDC corners of this frustum slice into world space.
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

    // 2. Compute rotation-invariant bounding sphere (stops shimmer on camera rotation).
    Vec3 center{0, 0, 0};
    for (Vec3 c : corners) { center.x += c.x; center.y += c.y; center.z += c.z; }
    center.x *= 0.125f; center.y *= 0.125f; center.z *= 0.125f;

    float radius = 0.0f;
    for (Vec3 c : corners) {
        float dx = c.x - center.x, dy = c.y - center.y, dz = c.z - center.z;
        radius = std::max(radius, std::sqrt(dx * dx + dy * dy + dz * dz));
    }
    // Round radius up to a fixed step so sub-millimeter float drift never resizes texels.
    radius = std::ceil(radius * 16.0f) / 16.0f;

    // 3. Build the light view matrix and snap the origin to whole shadow texels.
    Vec3 up = (std::abs(lightDirUnit.y) > 0.99f) ? Vec3{0, 0, 1} : Vec3{0, 1, 0};
    Mat4 lightView = lookAt({0, 0, 0}, lightDirUnit, up);

    Vec3 centerLS = transformPoint(lightView, center);
    float worldUnitsPerTexel = (2.0f * radius) / float(shadowRes);
    centerLS.x = std::floor(centerLS.x / worldUnitsPerTexel) * worldUnitsPerTexel;
    centerLS.y = std::floor(centerLS.y / worldUnitsPerTexel) * worldUnitsPerTexel;

    // Pull the near plane back, so that tall buildings or mountains behind the camera still cast shadows.
    float zNear = -centerLS.z - radius - casterPullback;
    float zFar  = -centerLS.z + radius;
    Mat4 lightProj = orthoZO(
        centerLS.x - radius, centerLS.x + radius,
        centerLS.y - radius, centerLS.y + radius,
        zNear, zFar
    );

    // The caller sets splitDepth from computeCascadeSplits().
    return {mul(lightProj, lightView), 0.0f, worldUnitsPerTexel};
}
```
```plain
Sets up the shadows of the sun for a large world. One shadow picture cannot be sharp both at your feet and at the horizon. So the view is cut into slices, and each slice gets its own picture.

1. Decide where to cut. The slices close to the camera are thin, because that is where you see the detail.
2. Put a ball around each slice. A ball keeps its size when the camera turns, so the shadows do not shimmer.
3. Move the picture only by whole dots. Otherwise the edges of the shadows would crawl when you walk.
4. Start the picture farther back toward the sun. Then a tower behind the camera still throws its shadow into the view.
```

The shader picks the cascade for each point and moves the point along its normal by an amount that depends on `worldUnitsPerTexel`. Then it reads the map 16 times around that place and averages the answers, which gives a soft edge. This is called ==percentage-closer filtering== (PCF). The 16 places lie on a spiral, a Vogel disk, that is turned differently for every pixel so that no pattern shows:

```glsl
#version 450

layout(binding = 0) uniform sampler2DArrayShadow shadowCascades;

layout(std140, binding = 1) uniform ShadowUniforms {
    mat4  lightVP[4];
    vec4  splitDepths;        // View-space far Z of cascades 0..3
    vec4  texelWorldSize;     // worldUnitsPerTexel of cascades 0..3
    vec4  lightDir;           // Unit vector from the surface to the light
    float shadowMapInvRes;    // 1.0 / 2048.0
} sh;

// Interleaved gradient noise (Jimenez 2014) rotates the PCF taps per pixel.
float ign(vec2 pixelPos) {
    return fract(52.9829189 * fract(dot(pixelPos, vec2(0.06711056, 0.00583715))));
}

float sampleCascadeShadow(vec3 worldPos, vec3 geomNormal, float viewDepth, vec2 fragCoord) {
    // 1. Pick cascade index from positive linear view depth.
    int c = 3;
    if (viewDepth < sh.splitDepths.x)      c = 0;
    else if (viewDepth < sh.splitDepths.y) c = 1;
    else if (viewDepth < sh.splitDepths.z) c = 2;

    // 2. Normal-offset bias: half a texel facing the light, more at grazing angles.
    //    It grows with the filter radius, because outer taps reach farther down the slope.
    const float FILTER_TEXELS = 2.0;
    float ndl = clamp(dot(geomNormal, sh.lightDir.xyz), 0.0, 1.0);
    float sinTheta = sqrt(max(1.0 - ndl * ndl, 0.0));
    vec3 biasedPos = worldPos + geomNormal * (sh.texelWorldSize[c] * (0.5 + (FILTER_TEXELS + 0.5) * sinTheta));

    vec4 clip = sh.lightVP[c] * vec4(biasedPos, 1.0);
    vec3 ndc  = clip.xyz / clip.w;
    vec2 uv   = ndc.xy * 0.5 + 0.5;
    float refDepth = ndc.z - 2.0 / 65535.0; // two steps of a 16-bit map

    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 || refDepth > 1.0) {
        return 1.0;
    }

    // 3. 16-tap rotated Vogel-disk PCF (hardware bilinear 2x2 compare per tap).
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
Finds out whether a point lies in shadow, and softens the edge.

1. Pick the slice in which the point lies, by its distance from the camera.
2. Move the point a little away from its surface. One dot of the shadow picture covers a whole patch, so without this step a slope would cast stripes of shadow on itself.
3. Ask the shadow picture at 16 places close together whether something is nearer to the sun, and take the average. This gives a soft edge.
4. Turn the pattern of 16 places by a different angle for each pixel. The eye then sees fine grain, and no bands.
```

---

## What each setting costs

The cost grows with the number of cascades and with their resolution:

| Configuration | Memory | Texels to clear and fill | Size of a texel if a map covers 100 m |
| --- | --- | --- | --- |
| 4 × `1024²` `D16_UNORM` | `8 MB` | `4.2 million` | `9.8 cm` |
| 4 × `2048²` `D16_UNORM` | `32 MB` | `16.8 million` | `4.9 cm` |
| 4 × `2048²` `D32_FLOAT` | `64 MB` | `16.8 million` | `4.9 cm` |
| 4 × `4096²` `D32_FLOAT` | `256 MB` | `67.1 million` | `2.4 cm` |

`D16_UNORM` stores a distance in 2 bytes and `D32_FLOAT` in 4.

The resolution does not change how much geometry is drawn. Everything that throws a shadow is ==drawn again for each cascade it touches==. So time the shadow pass in your own scene before and after you change the number of objects, the distance and the resolution.

Two ways to spend less, and one mistake to avoid:

- Use `D16_UNORM` for the sun. Its maps are drawn without perspective, so all depth steps have the same size. Over `200 m`, `16-bit` depth gives steps of `200 / 65535 ≈ 3 mm`, with half the memory traffic of `D32_FLOAT`. Spotlights do have perspective, which leaves few steps for the distance. They need `D32_FLOAT` with Reverse-Z.
- Update distant cascades less often. Cascade 0, near the camera, is drawn in every frame at 60 Hz. Cascade 3, from `130` to `400 m`, can be drawn every 4th frame, or only when the sun moves.
- Take the normal for the offset from the geometry, never from a normal map. The bumps of a brick wall would push points sideways into the next wall, and light would leak through.

---

## Common failure modes, and when to use something else

- A near plane that fits too tightly. The map has to reach back behind the camera (`casterPullback` in the code). Otherwise a skyscraper `80 m` behind the camera is cut out of the map, and its shadow vanishes from the street in front of you.
- Hiding acne by drawing only back faces into the map. That works for thick, closed objects. It fails for leaves, thin metal walls and open ground, and light leaks in along the walls.
- A visible line between two cascades. Where cascade 0 ends and cascade 1 begins, the shadows suddenly get softer, and that line slides over the ground with the camera. Blend the two over the outer `10%` of each cascade.
- Many moving lights, or shadows that must be sharp at any distance. Cascades are made for one sun. For 50 or more moving local lights, or for shadows that are exact to the millimeter far away, use ==virtual shadow maps==, which store only the tiles that the view needs, or ray-traced shadows. Ray tracing has no texels, so there are no lines between cascades and far less acne. It needs the hardware and a filter against noise.
