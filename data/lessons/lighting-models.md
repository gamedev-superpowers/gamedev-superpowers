## Pixels times lights

Take a screen of `1920 × 1080`, which is about `2.07 million` pixels, and a scene with `200` dynamic point lights.

Plain forward shading evaluates every light for every pixel of every mesh. That is `2.07M × 200 ≈ 415 million` light evaluations per frame, and more with overdraw, where a pixel is drawn several times. Most of those 200 lights may be 80 meters away and add exactly `0.0` to the pixel.

Three methods avoid ==multiplying all pixels by all lights==: deferred shading, tiled shading and clustered shading.

---

## Three ways to check fewer lights

### Deferred shading

The frame is drawn in two passes:

1. The geometry pass draws every opaque mesh once and writes the properties of its surface into a set of images, the ==G-buffer==. There are usually 3 or 4 of them, for the base color (albedo), the normal, roughness and metallic, and emitted light, plus the depth.
2. The lighting pass draws a sphere or a cone for each light. Only the pixels inside it read the G-buffer and add that light.

The price is memory traffic. At `1920×1080`, a G-buffer with 24 bytes per pixel is about `50 MB`, which is written in the first pass and read in the second. At 4K it is about `200 MB` per pass. A phone can keep one screen tile at a time in fast memory on the chip. On a desktop GPU everything goes through video memory. There are two more limits:

- Transparent surfaces cannot use the G-buffer, because each pixel has room for the depth and the normal of only one surface. They need a separate forward pass.
- Hardware MSAA smooths edges by storing several samples per pixel, and that makes the G-buffer much larger. Four samples can take four times the raw storage, although compression and caches change the real traffic. That is why deferred engines rely on TAA, which smooths edges with the help of earlier frames.

### Tiled shading

Tiled shading cuts the screen into squares, typically `16×16` pixels. At 1080p that makes `120 × 68 = 8,160` tiles. With forward shading it is called Forward+, and with a G-buffer tiled deferred.

1. A first pass draws only the depth of the opaque surfaces. It is quick, because nothing is shaded.
2. A compute shader goes through the tiles. For each one it finds the smallest and the largest depth of its 256 pixels (`minDepth` and `maxDepth`) and builds a narrow 3D volume between them. It tests all lights against that volume and writes a short list of lights.
3. In the shading pass, each pixel looks up its tile (`floor(gl_FragCoord.xy / 16.0)`) and loops over the lights in that list only.

The weak spot is a tile that holds something near and something far. With a gun barrel at 0.5 m and the sky at 500 m, `minDepth..maxDepth` covers the whole level, so every light along those 500 m lands in the list.

### Clustered shading

Clustered shading also cuts the tiles in depth, which gives a 3D grid of cells called ==froxels==, or clusters. The slices follow a logarithm: thin near the camera and deep far away.

```text
Logarithmic slices for positive view depth z, with 0 < zNear < zFar:
slice = clamp(floor(log(max(z, zNear) / zNear) / log(zFar / zNear) * numSlices), 0, numSlices - 1)

Example (DOOM 2016): 16 × 8 × 24 = 3,072 clusters
  - No depth pre-pass required just to cull lights
  - Works identically for opaque and transparent geometry
  - A jump in depth no longer fills the list of the whole tile
```

| Method | Light checks per pixel | G-buffer | MSAA | Transparent surfaces | Main weakness |
| --- | --- | --- | --- | --- | --- |
| Forward | N (all lights) | None | Native | Native | Work grows with every light |
| Deferred | Overlapping lights | Large (16–32 bytes per pixel) | Costly | Need a forward pass | Memory traffic, number of materials, MSAA |
| Tiled forward (Forward+) | List of the tile | None (first pass for depth) | Native | Need a list that ignores the depth of the opaque surfaces | Jumps in depth make the lists long |
| Clustered | List of the froxel | None (optional) | Native | Native | Memory for the lists, and a compute pass |

---

## A tiled shader in GLSL

This fragment shader reads lists that were built earlier. Each tile stores the full number of lights that touch it, but ==only as many indices as fit==. When there are more lights than that, the shader uses all lights of the scene.

```glsl
struct Light {
    vec4 posRadius; // xyz = world/view pos, w = radius
    vec4 colorInt;  // rgb = color,          w = intensity
};

layout(std430, binding = 0) readonly buffer Lights      { Light lights[]; };
layout(std430, binding = 1) readonly buffer TileCounts  { uint  tileCount[]; };
layout(std430, binding = 2) readonly buffer TileIndices { uint  tileLightIdx[]; };

uniform uint uTileCols;
uniform uint uMaxLightsPerTile;
uniform uint uTotalLights;

vec3 evalPointLight(Light L, vec3 P, vec3 N, vec3 albedo) {
    vec3 toL = L.posRadius.xyz - P;
    float d2 = dot(toL, toL);
    float r  = L.posRadius.w;
    if (d2 == 0.0 || d2 >= r * r) return vec3(0.0);

    float d = sqrt(d2);
    float ndotl = max(dot(N, toL / d), 0.0);
    // Smooth windowing attenuation (Karis / UE4) reaches exact 0 at r
    float ratio = d / r;
    float win = clamp(1.0 - ratio * ratio * ratio * ratio, 0.0, 1.0);
    float atten = (win * win) / (d2 + 1.0);
    return albedo * L.colorInt.rgb * L.colorInt.w * ndotl * atten;
}

vec3 shadeTiled(vec3 P, vec3 N, vec3 albedo) {
    uvec2 tile = uvec2(gl_FragCoord.xy) / 16u;
    uint tileId = tile.y * uTileCols + tile.x;
    uint count  = tileCount[tileId];
    bool overflow = count > uMaxLightsPerTile;
    if (overflow) count = uTotalLights;
    uint base   = tileId * uMaxLightsPerTile;

    vec3 sum = vec3(0.0);
    for (uint i = 0u; i < count; ++i) {
        uint idx = overflow ? i : tileLightIdx[base + i];
        sum += evalPointLight(lights[idx], P, N, albedo);
    }
    return sum;
}
```
```plain
Lights one pixel with only the lamps that can reach this part of the screen.

1. The screen is cut into tiles of 16 × 16 pixels. An earlier step has made a list of lamps for each tile. Find the tile of this pixel, and its list.
2. Add up the light of the lamps in the list. It depends on the distance, and on how directly the light falls on the surface.
3. The light of a lamp ends exactly at its reach, so that you never see an edge.
4. If a tile has more lamps than its list can hold, go through all lamps instead. This is slow, but correct.
```

> [!IMPORTANT] Let every light fade to zero at its radius
> `1 / d²` never reaches zero. If a light still adds 2% at the edge of its culling sphere, you see a hard step along the borders of the tiles. Multiply by a smooth window such as `saturate(1 - (d/r)^4)^2`.

---

## What goes wrong

- A list that is too short. With `uMaxLightsPerTile = 32`, an explosion that adds 60 lights to one room does not fit. ==The extra lights go missing==, and they flicker as the camera turns. Keep one shared list with an offset and a count for each tile, or use the fallback above, and record every overflow.
- Pixels that wait for each other. A GPU shades a group of pixels in step, and in the same round of the loop they can read different lights. Pixels with a short list then wait for those with a long one. Do not hand one light index to the whole group when the lists differ, or some pixels are shaded with the wrong light.
- Transparent surfaces in a deferred renderer. Water, glass and particles cannot write into the G-buffer. If the deferred path is the only one, they stay unlit or miss the dynamic lights.
- Tuning without a debug view. Before you change the size of the tiles or the number of clusters, draw an overlay that colors each tile by `count / maxLights`. It shows where jumps in depth make the lists long.
