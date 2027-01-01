## Why rasterized edges crawl and shimmer

The edge of a triangle is a hard step from one color to the next, and one sample per pixel cannot follow it. Any pattern finer than `0.5 cycles/pixel`, which means less than two pixels for each repeat, comes back as a coarser pattern that is not in the scene. Signal theory calls this limit the Nyquist frequency.

You see it as stairs along outlines, as thin power lines that vanish, and as bright specks that flash on glossy edges. All of it changes whenever the camera moves by a fraction of a pixel.

The direct cure is ==supersampling==. `4× SSAA` shades four times as many pixels. That takes four times the shader work, the texture reads and the memory, so a frame limited by pixel work can take up to four times as long. Games choose between three cheaper methods, and each gives up something different: MSAA, FXAA and TAA.

---

## MSAA: many coverage tests, one color

Multisample anti-aliasing (MSAA) uses one observation. The edges of triangles are hard steps, while the light inside a triangle usually changes slowly. So the hardware ==tests the edges often and computes the light once==.

- The rasterizer tests `4×` or `8×` places in each pixel. They lie on a slightly turned grid, so that an edge that is almost level or almost upright still crosses several of them. Depth and stencil are stored for each of these samples.
- The fragment shader runs once per pixel for each triangle that covers part of it. It runs at the center of the pixel, or at the middle of the covered samples (the centroid), so that texture coordinates stay inside the triangle. Its color is copied to every sample that the triangle covers.
- At the end of the pass, the hardware averages the `N` samples of a pixel into one color. This is called the resolve.

### Why MSAA costs so much in a deferred renderer

A forward renderer lights each object as it draws it. There, `4× MSAA` adds one `4×` color target and one `4×` depth buffer, about 66 MB at 1080p with 4 bytes of color, or about 100 MB with `RGBA16F`. The shading cost stays close to `1×`.

A deferred renderer first stores the surface of every pixel in a set of textures, the ==G-buffer==, and computes the light afterward. With MSAA, that whole G-buffer has to be stored at `4×` as well:

| Render target (1920×1080, 16 B/px G-buffer + 4 B depth) | `1×` (no MSAA) | `4× MSAA` | `4× MSAA` at 4K (3840×2160) |
| --- | --- | --- | --- |
| Memory for G-buffer and depth | `41.5 MB` | `165.9 MB` | `663.6 MB` |
| Read by the lighting pass per frame | `41.5 MB` | `165.9 MB` | `663.6 MB` |
| Runs of the lighting shader | `2.07 M` | `2.07 M` inside triangles, `4×` on edge pixels | `8.29 M` inside triangles, `4×` on edge pixels |

The light is computed in one pass over the screen, so this pass also has to sort the pixels. In a simple pixel all 4 samples come from the same triangle, and it is lit once. A pixel on an edge is lit 4 times.

Even then, MSAA does nothing for flicker that comes from the shader itself. Cutout leaves, thin highlights on normal maps and bright specks still shimmer, because the shader still runs only once per pixel for each triangle.

---

## FXAA: finding edges in the finished picture

Fast approximate anti-aliasing (FXAA) was written by Timothy Lottes at NVIDIA. It is one pass over the finished picture, after tone mapping. It needs no extra G-buffer memory and works the same in forward and deferred renderers. According to NVIDIA, a frame of 1920×1200 took under 1 ms on a GTX 480.

FXAA does not know where the triangles are. It finds edges from the brightness of the pixels, their luma: `luma = dot(rgb, vec3(0.299, 0.587, 0.114))`, computed from the sRGB color and often kept in the alpha channel of the picture.

1. Skip what is flat. Read the pixel `M` and its 4 neighbors `N, S, E, W`, and compute `range = lumaMax - lumaMin`. If `range < max(0.0312, lumaMax * 0.125)`, there is no edge to see here, and the shader stops after five reads.
2. Find the direction of the edge. Read the 4 corners `NW, NE, SW, SE` and compare how sharply the brightness changes across the rows and across the columns. This tells whether the edge is horizontal or vertical, and on which side of the pixel (`+step` or `-step`) the contrast is strongest.
3. Find the ends of the edge. Walk along it in both directions (`pos` and `neg`), up to 8–12 steps, until the brightness differs by more than `0.25 * gradient`. The two ends give the length of this stair step.
4. Shift the pixel. Compute `pixelOffset = 0.5 - min(distNeg, distPos) / (distNeg + distPos)` and read the picture once more, moved across the edge by that amount. The texture filter blends the two sides.

```glsl
// Core FXAA 3.11 edge-orientation + endpoint-search pass (GLSL 450)
layout(binding = 0) uniform sampler2D uColorLuma; // rgb = sRGB color, a = perceptual luma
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

    // 1. Contrast early-out: skip flat interior pixels.
    if (range < max(0.0312, lMax * 0.125)) {
        outColor = vec4(cM.rgb, 1.0);
        return;
    }

    float lNW = textureOffset(uColorLuma, vUV, ivec2(-1,  1)).a;
    float lNE = textureOffset(uColorLuma, vUV, ivec2( 1,  1)).a;
    float lSW = textureOffset(uColorLuma, vUV, ivec2(-1, -1)).a;
    float lSE = textureOffset(uColorLuma, vUV, ivec2( 1, -1)).a;

    // 2. Determine horizontal vs vertical edge orientation.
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

    // Move half a pixel onto the edge boundary, then search along the tangent.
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

    // Combine with subtle subpixel aliasing blend.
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
Smooths the jagged edges in a finished picture. It knows nothing about the scene and goes by brightness alone. It runs once for every pixel.

1. Compare the pixel with its four neighbors. If they are about equally bright, there is no edge here, so leave the pixel alone.
2. Find out whether the edge runs across or up and down, and on which side of the pixel it lies.
3. A slanted edge looks like a staircase. Walk along it in both directions, up to 8 steps, to find where this stair begins and ends.
4. Close to the end of a stair, mix in more of the neighbor, and in the middle none. The stairs turn into a slope. Single dots and thin lines get a little extra softening.
```

FXAA can only work with ==what is in the picture==. If a thin wire missed the center of a pixel, there is nothing left to smooth. It also softens fine textures, and it cannot stop flicker from one frame to the next.

---

## TAA: spreading the samples over several frames

==Temporal anti-aliasing== (TAA) collects its `8×` or `16×` samples over as many frames. It calms the edges of triangles, cutout leaves and sparkling highlights, and the G-buffer stays at `1×`. It needs two more buffers. The history is the blended picture of the frames before, and the velocity says how far each pixel has moved since the last frame. With a 4-byte history color and an `RG16F` velocity buffer that is about `17 MB` at 1080p, or `25 MB` with an `RGBA16F` history.

A TAA pass in a finished game usually has five steps:

```text
Frame N (jittered projection)
   │
   ├──► Render G-buffer + Lighting + Motion Vectors (unjittered currNDC - prevNDC)
   │
   └──► TAA Resolve Pass:
          1. Closest-depth 3×3 velocity dilation (keeps silhouette edges crisp)
          2. Reproject prevUV = currUV - velocity
          3. 5-tap Catmull-Rom history fetch (prevents bilinear blur buildup)
          4. 3×3 YCoCg variance clipping (clamps stale/occluded history -> kills ghosting)
          5. Tone-mapped (Karis) blend: lerp(historyClipped, current, alpha ≈ 0.05..0.10)
```

### 1. Move the camera by less than a pixel

Each frame shifts the projection matrix by an offset in `[-0.5, +0.5]` pixels. The offsets come from the Halton(2, 3) sequence, which is repeated after 8 or 16 frames. Its points spread evenly over the pixel, while random ones would leave clumps and gaps:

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

// Apply to column-major projection matrix P (indices 8, 9 = col 2, rows 0..1):
void applyTAAJitter(float P[16], uint32_t frameIdx, uint32_t width, uint32_t height,
                    float& outJitterX, float& outJitterY) {
    uint32_t sampleIdx = (frameIdx % 16) + 1; // 1-based so sample 0 isn't (0, 0)
    float jx = halton(sampleIdx, 2) - 0.5f;   // [-0.5, +0.5] pixels
    float jy = halton(sampleIdx, 3) - 0.5f;
    outJitterX = jx * (2.0f / static_cast<float>(width));   // NDC offset
    outJitterY = jy * (2.0f / static_cast<float>(height));
    P[8] += outJitterX;
    P[9] += outJitterY;
}
```
```plain
Shifts the camera by less than a pixel in every frame. Over 16 frames, each pixel looks at 16 slightly different places, and the next step averages them.

1. Take the next of 16 points from the Halton sequence. It spreads points evenly, where random ones would leave clumps and gaps.
2. Move the points so that they lie around the middle of the pixel, at most half a pixel to each side.
3. Convert this distance to the units of the camera, and add it to the projection.
```

Also give the textures a negative mip bias while the G-buffer is drawn, from `-0.5` to `-1.0`, or `-log2(upscaleFactor)` with an upscaler. The textures are then read a little too sharp, and the average over several frames comes out right. Without the bias it looks smeared.

### 2. Find where each pixel was in the last frame

For every pixel, compute how far it moved on the screen (`vel = currNDC.xy - prevNDC.xy`, scaled to UV space). Use the positions without the jitter. A mesh that moves or bends needs both of its poses, so its vertices go through `currBoneMat` and through `prevBoneMat`.

Moving outlines need extra care. The object moves fast, and the background pixel next to its smoothed edge does not move at all. If that pixel uses its own velocity, it drags old background onto the moving edge and leaves a smeared halo. So look at the 3×3 pixels around it, find the one closest to the camera (the largest depth with Reverse-Z), and use its velocity.

### 3. Reject old colors that no longer fit

When a character moves and uncovers a wall, the history still holds the character's color there. A blend of `90% history + 10% current` then drags a dark ghost behind every moving object for about 20 frames.

The first answer was to limit the history to the range of red, green and blue found in the 3×3 pixels around it. That box is often too large. Real colors lie along a diagonal through it, the corners stay empty, and ghosts slip through. Variance clipping (Marco Salvi, GDC 2016) makes a tighter box. It converts the 3×3 pixels to `YCoCg`, which separates brightness from color, and computes their mean `mu` and standard deviation `sigma`. The box is `[mu - gamma * sigma, mu + gamma * sigma]`, with a `gamma` of about `1.0` to `1.25`. A history color outside it is pulled toward `mu` until it touches the box.

```glsl
// Production TAA Resolve Shader (GLSL 450, Reverse-Z depth, HDR linear input)
layout(binding = 0) uniform sampler2D uCurrentColor;
layout(binding = 1) uniform sampler2D uHistoryColor;
layout(binding = 2) uniform sampler2D uVelocity; // UV delta: currUV - prevUV
layout(binding = 3) uniform sampler2D uDepth;    // Reverse-Z: 1 = near, 0 = far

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

// Reversible tone curve on the brightest channel keeps specular fireflies from dominating.
vec3 tonemap(vec3 c)    { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 invTonemap(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-4); }

// 5-tap optimized Catmull-Rom filter (avoids blurry bilinear history accumulation).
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

// Clip history toward box center rather than clamping to box corners.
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

    // 1. Closest-depth 3x3 velocity dilation + YCoCg first/second moments.
    float bestDepth = -1.0; // Reverse-Z: largest depth is closest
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

    // 2. Reject out-of-bounds reprojection (newly revealed screen edge).
    if (any(lessThan(prevUV, vec2(0.0))) || any(greaterThan(prevUV, vec2(1.0)))) {
        outColor = vec4(invTonemap(currCenter), 1.0);
        return;
    }

    // 3. Variance clipping box in YCoCg space (gamma = 1.0..1.25 tunes ghosting vs flicker).
    vec3 mu = m1 / 9.0;
    vec3 sigma = sqrt(max(m2 / 9.0 - mu * mu, vec3(0.0)));
    float gamma = 1.15;
    vec3 boxMin = mu - gamma * sigma;
    vec3 boxMax = mu + gamma * sigma;

    vec3 histRGB = tonemap(sampleHistoryCatmullRom(uHistoryColor, prevUV, texSize));
    vec3 histYCoCg = rgbToYCoCg(histRGB);
    vec3 clippedHistory = yCoCgToRgb(clipAABB(boxMin, boxMax, mu, histYCoCg));

    // 4. Fixed blend. Raise the weight for reactive pixels and set it to 1.0 on a camera cut.
    float blendAlpha = 0.08;
    vec3 resolved = mix(clippedHistory, currCenter, blendAlpha);
    outColor = vec4(invTonemap(resolved), 1.0);
}
```
```plain
Mixes the new frame with the frames before it, so that each pixel becomes the average of many slightly shifted looks. The hard part is old color that no longer belongs there. It shows as a ghost behind things that move.

1. Look at the 3 × 3 pixels around this one, and take the motion of the nearest surface among them. So the edge of an object moves along with the object.
2. Follow this motion back to where the point was in the last frame. If that is outside the screen, there is nothing to reuse, and the new color stands alone.
3. Read the old color with a sharper filter than usual. A small blur that is repeated in every frame would add up.
4. Compare it with the colors of the 3 × 3 pixels now. If it lies far outside their range, pull it back to the edge of the range.
5. Mix 92% old color with 8% new. Very bright colors are squeezed before the mixing and restored afterwards, so that one hot pixel cannot take over.
```

### Ghosting against shimmer

| Setting | Raising it | Lowering it |
| --- | --- | --- |
| Variance box `gamma` (`0.75` to `1.5`) | Thin lines flicker less | Less ghosting where something was uncovered, a little more shimmer |
| Blend factor `alpha` (`0.05` to `0.20`) | Reacts faster, hardly any ghosting | Smoother edges when nothing moves, slower to settle after a cut |
| Reactive mask (particles, scrolling textures, glass) | Forces a high `alpha` (`0.5–1.0`), so effects without motion vectors leave no trails | Sparks and moving screens leave smeared trails |

---

## Choosing a method

| Method | Extra memory (1080p) | Published cost | Triangle edges | Highlights and shader detail | Main drawback |
| --- | --- | --- | --- | --- | --- |
| `4× MSAA` (forward) | `~66 MB` | `2.3 ms` at 1080p on a GTX 470 | Very good | No | Expensive in a deferred renderer, no help against shader flicker |
| `FXAA` | `0 MB` | under `1 ms` at 1920×1200 on a GTX 480 | Good | No | Softens fine textures, still flickers in motion |
| `TAA` | `~17 MB` | measure it in your frame | Very good | Very good | Needs correct motion vectors, can ghost or blur |

The MSAA figure comes from the SMAA paper and the FXAA figure from NVIDIA's white paper. Both cards are old, so ==use the numbers to compare the methods==, and time your own pass.

---

## Common failure modes

- Computing velocity from the jittered matrices. The jitter then ends up in `currClip - prevClip` as a movement that is not there, and the whole still world wobbles and blurs. Use the matrices without jitter.
- Reading the history with plain bilinear filtering. Each frame blurs it a little more while the camera moves by parts of a pixel. A slow drift of 0.2 px per frame is enough to smear sharp brickwork. Use the Catmull-Rom filter from the code above.
- Keeping the history after a camera cut. The previous room shows through the new one for a moment. Set `blendAlpha = 1.0` for 1 frame after a cut.
- Moving vertices without motion vectors. Grass that sways in the vertex shader, or a billboard with a scrolling texture, smears into streaks under TAA. Write motion vectors for them, or mark them in a reactive mask.
