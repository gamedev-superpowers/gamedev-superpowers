## When a map is read as the wrong kind of data

Many PBR shaders have correct math and still look wrong, because their textures are loaded the wrong way.

==One wrong flag is enough.== Colors are stored on a curve called ==sRGB==, and the GPU undoes that curve when it reads a texture marked `sRGB`. A roughness map holds plain numbers, so it has to be marked `Linear` (`UNORM`). If it is marked `sRGB` by mistake, the GPU applies about `x^2.2` to every value. Take a matte wall with a roughness of `0.50` (`128/255`):

- The shader gets `0.50^2.2 ≈ 0.218` and not `0.50`.
- The highlight formula (GGX) squares the roughness (`α = roughness²`), so `α` drops from `0.25` to `0.047`. The highlight gets `5.3×` narrower and `28×` brighter. Every matte brick and fabric in the game looks like wet plastic.

The opposite mistake is to forget `sRGB` on the base color. Dark charcoal (`sRGB 50/255`, about `0.03` in linear light) is then read as `0.20`. It reflects 6× too much light, and the shadows of the scene look washed out.

Memory goes wrong just as easily. Five `RGBA8` maps of `2048 × 2048` without compression take `80 MB` for one material (5 maps × 16 MB). With GPU compression, and with several maps in the channels of one texture (==channel packing==), the same material takes `10 MB`.

---

## What each map means to the shader

==Each map feeds one part of the formula== for the reflected light, the Cook-Torrance BRDF: `f = k_d · albedo / π + (D · F · G) / (4 · N·V · N·L)`. The first half is light that scatters inside the material, and the second half is the highlight:

```text
  Disk Texture           GPU Format    Color Space     Shader Role
  ─────────────────────────────────────────────────────────────────────────────
  BaseColor (RGB)    ──► BC7_SRGB      sRGB -> Linear  Diffuse albedo (dielectric)
                                                       OR specular F0 tint (metal!)
  ORM (R=AO,G=R,B=M) ──► BC1 / BC7     STRICT LINEAR   1 fetch -> 3 physical scalars
  Normal (RG only!)  ──► BC5_UNORM     STRICT LINEAR   Reconstruct Z = sqrt(1 - x² - y²)
                                                             │
                                                             ▼
  [Linear HDR Lighting] ──► (Energy-Conserving BRDF) ──► [ACES / AgX Tone Map] ──► sRGB Display
```

In the packed map, ORM stands for occlusion, roughness and metallic. AO is ==ambient occlusion==, how much of the light from all around is kept out of a gap.

| Map | Read as | Values | GPU format | Common mistake |
| --- | --- | --- | --- | --- |
| Base color | sRGB | Non-metals `0.02` to `0.87` linear (`sRGB 40` to `240`), metals `0.50` to `0.98` | `BC7_SRGB` (1 B/px) | Black at `0.0` or snow at `1.0`, shadows painted into the color |
| Metallic | Linear | `0.0` for non-metal, `1.0` for bare metal, avoid `0.2` to `0.8` | `B` of the ORM map | Middle grays, which make plastic look like dirty chrome |
| Roughness | Linear | `0.045` to `1.0`, never exactly `0.0` | `G` of the ORM map | Marked as sRGB, or `0.0`, which gives `0/0` and `NaN` |
| Normal | Linear | X and Y in `[-1, 1]`, `Z > 0` | `BC5_UNORM` (1 B/px) | Mixing DirectX maps (`-Y` in green) with OpenGL maps (`+Y` in green) |
| AO | Linear | `[0.0, 1.0]` | `R` of the ORM map | Darkening direct sunlight with it. AO belongs to ambient light only |

==Metal and non-metal treat light differently.== Wood, stone, skin and paint reflect about `4%` of it at the surface without tinting it (`F0 = 0.04`), and scatter the rest in the base color. Gold, copper and steel scatter nothing (their diffuse part is `0.0`) and tint the reflection itself (`F0 = BaseColor`). Two formulas cover both cases: `F0 = mix(vec3(0.04), baseColor, metallic)` and `kD = (1.0 - F) * (1.0 - metallic)`.

---

## A complete shader in GLSL

This fragment shader reads a packed ORM map and a normal map with 2 channels (BC5). It adds two things to the basic formula. Where the normal changes a lot within one pixel, ==it raises the roughness==, so that distant edges do not sparkle (filtering by Kaplanyan and Hill). And it uses the height-correlated Smith GGX term for visibility, which says how much light the tiny bumps of the surface block. There `4 · N·V · N·L` cancels out, so nothing is divided by zero.

```glsl
#version 450

layout(binding = 0) uniform sampler2D texBaseColor; // VK_FORMAT_BC7_SRGB_BLOCK (the GPU converts it to linear)
layout(binding = 1) uniform sampler2D texORM;       // VK_FORMAT_BC7_UNORM_BLOCK (R=AO, G=Rough, B=Metal)
layout(binding = 2) uniform sampler2D texNormalXY;  // VK_FORMAT_BC5_UNORM_BLOCK (2-channel XY only)

const float PI = 3.14159265359;

// Reconstruct unit tangent-space normal from 2-channel BC5 map and transform by MikkTSpace TBN.
vec3 decodeWorldNormal(vec2 uv, vec3 geomN, vec4 geomT) {
    vec2 xy = texture(texNormalXY, uv).rg * 2.0 - 1.0;
    // Flip xy.y here if the normal map was made for DirectX (-Y) and the pipeline is OpenGL (+Y).
    float z = sqrt(max(1.0 - dot(xy, xy), 0.0));
    vec3 nTS = vec3(xy, z);

    vec3 N = normalize(geomN);
    vec3 T = normalize(geomT.xyz - N * dot(geomT.xyz, N)); // Gram-Schmidt re-orthogonalize
    vec3 B = cross(N, T) * geomT.w;                        // geomT.w = handedness (+1 or -1)
    return normalize(T * nTS.x + B * nTS.y + N * nTS.z);
}

// Geometric Specular Anti-Aliasing (Vlachos / Kaplanyan): widens roughness on sub-pixel curves
// using screen-space normal derivatives to stop shimmering specular sparkles in motion.
float filterRoughnessAA(vec3 worldNormal, float perceptualRoughness) {
    vec3 dndu = dFdx(worldNormal);
    vec3 dndv = dFdy(worldNormal);
    float variance = 0.25 * (dot(dndu, dndu) + dot(dndv, dndv));
    float kernelRoughness2 = min(2.0 * variance, 0.18);
    float alpha = perceptualRoughness * perceptualRoughness;
    float filteredAlpha2 = clamp(alpha * alpha + kernelRoughness2, 4.1e-6, 1.0); // 0.045^4
    return sqrt(sqrt(filteredAlpha2));
}

// Trowbridge-Reitz GGX Normal Distribution Function (D).
float distributionGGX(float NoH, float alpha) {
    float a2 = alpha * alpha;
    float denom = NoH * NoH * (a2 - 1.0) + 1.0;
    return a2 / (PI * denom * denom);
}

// Height-Correlated Smith GGX Visibility term V = G / (4 * NoV * NoL).
// Canceling 4*NoV*NoL avoids NaN at grazing angles.
float visibilitySmithGGXCorrelated(float NoV, float NoL, float alpha) {
    float a2 = alpha * alpha;
    float lambdaV = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
    float lambdaL = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
    return 0.5 / max(lambdaV + lambdaL, 1e-5);
}

// Schlick Fresnel approximation.
vec3 fresnelSchlick(float VoH, vec3 F0) {
    float f = pow(clamp(1.0 - VoH, 0.0, 1.0), 5.0);
    return F0 + (1.0 - F0) * f;
}

vec3 evaluateDirectPBR(vec2 uv, vec3 geomN, vec4 geomT,
                       vec3 V, vec3 L, vec3 lightRadiance, vec3 ambientIrradiance) {
    vec3  baseColor = texture(texBaseColor, uv).rgb; // Already linear, thanks to the *_SRGB format.
    vec3  orm       = texture(texORM, uv).rgb;
    float ao        = orm.r;
    float roughRaw  = max(orm.g, 0.045);             // Floor for 32-bit math. Use 0.089 in half precision.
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

    // AO applies to ambient light only, never to direct light.
    vec3 direct  = (diffuse + specular) * lightRadiance * NoL;
    // ambientIrradiance is already divided by PI, as most irradiance maps store it.
    // Add the environment reflection here too, or metal stays black away from the lights.
    vec3 ambient = kD * baseColor * ambientIrradiance * ao;
    return direct + ambient;
}
```
```plain
Works out the color of one point of a surface, from its textures and one light.

1. Read the textures. They say which color the surface has, which way it faces, how rough it is, whether it is metal, and how much light its cracks lose.
2. If the surface curves a lot within one pixel, make it a little rougher. Otherwise tiny bright dots would flicker as soon as something moves.
3. The shine has three parts: how many tiny facets mirror the light toward the eye, how many of them block each other, and how much more a surface mirrors when you look along it.
4. The light that is not mirrored takes on the color of the surface. Metal has no such part.
5. Add the light that comes from all around. The cracks darken only this part, because the light from the lamp has shadows of its own.
```

> [!IMPORTANT] Why the shader clamps roughness
> Some GPUs run the shader in half precision (`float16`), where the smallest value that keeps its precision is `6.1 × 10⁻⁵`. GGX works with `α² = roughness⁴`, so a roughness of `0.02` gives `α² = 1.6 × 10⁻⁷`, which such a GPU can turn into `0.0`. Then `D = 0 / 0 = NaN`, and bloom spreads it into large black squares. With `roughness >= 0.045`, `α² ≈ 4.1 × 10⁻⁶` is safe in 32-bit floats. In half precision use `roughness >= 0.089`.

---

## What the maps cost

Compare five separate `RGBA8` maps (`2048 × 2048` with all mip levels, `× 1.33`) with the same material packed and compressed:

| Layout | Texture reads per pixel | Memory per `2K` material | Read for one full 4K screen (8.3M px) |
| --- | --- | --- | --- |
| 5 uncompressed `RGBA8` maps | `5` (`20 B/px`) | `~106.7 MB` | `~166 MB` |
| 3 packed maps (`BC7`, `BC5` and `BC1` for ORM) | `3` (`2.5 B/px`) | `~13.3 MB`, `8×` less | `~20.7 MB`, `8×` less |

==The order of the packed channels has a reason.== `BC1` stores 5 bits for red, 6 for green and 5 for blue. Roughness usually has the finest gradients of the three, so it goes into `G`, with AO in `R` and metallic in `B`.

---

## Common failure modes, and when to skip PBR

- A normal map with the wrong green channel. Substance and Unreal use DirectX maps by default (`-Y` in green). Blender, Godot and glTF use OpenGL maps (`+Y` in green). With the wrong one, rivets look like dents and scratches stand out. To test it, light a normal map of a half sphere from above.
- A dark rim between metal and non-metal. When a metal buckle and dark leather share a texture, filtering and mipmaps blend `metallic = 0.0` and `1.0` into `0.5` along the seam, and a greasy halo appears. Leave at least `8` to `16 px` between the pieces of the unwrapped mesh (UV islands) at 2K, or make the edge a little rougher.
- Normal maps in `BC1`. `BC1` puts all colors of a 4×4 block on one line, so X, Y and Z can no longer change on their own, and highlights on curved metal break into steps. Store normals in `BC5`, which gives X and Y their own 8-bit endpoints, and compute `Z` in the shader.
- PBR where the style does not need it. Cel-shaded art, unlit interface and effects, and 2D games on cheap phones gain little from GGX and 3 maps in every pixel. It costs time and battery, and ==it works against the look you want==.
