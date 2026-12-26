## The deal: one sample now, sixteen samples over time

A 1440p frame has 3.7 million pixels. Anti-aliasing a triangle edge properly needs many samples per pixel, and 8x supersampling would mean shading 29.5 million samples every 16.7 ms. To reduce that cost, many games spread the samples over time instead: each frame shades ==one sample per pixel== at a slightly different position inside the pixel, and a history image remembers the earlier ones.

The idea works only if you can answer one question for every pixel: *where was this surface last frame?* That is ==reprojection==, and the answer is a per-pixel ==motion vector==. Everything in this deep dive, and every temporal effect built on it (TAA, TSR, FSR, DLSS, temporal denoisers, volumetric fog, SSR), lives or dies on that answer and on knowing when the old data is lying.

---

## Step 1: jitter the camera by a sub-pixel offset

If the camera never moves, every frame samples the same spot in every pixel and history adds nothing. So each frame you shift the projection by a different sub-pixel offset. A ==Halton (2,3) sequence== gives offsets that cover the pixel evenly without clumping, and 8 or 16 of them is the common choice (Karis 2014; the INSIDE code uses the same pattern).

```js
// Halton radical inverse: index i in base b, in [0, 1)
function halton(i, b) {
  let f = 1, r = 0;
  for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); }
  return r;
}
// offset in pixels, centered on 0: 16 phases
function jitter(frame, phases = 16) {
  const i = (frame % phases) + 1;            // skip index 0, which is (0, 0)
  return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
}
// apply to the projection matrix (column-major, clip space spans 2 units across the screen)
function jitteredProjection(proj, frame, width, height) {
  const [jx, jy] = jitter(frame);
  const p = proj.slice();
  // Add the offset times clip.w before the divide. UV origin at bottom left.
  for (let col = 0; col < 16; col += 4) {
    p[col]     += (2 * jx / width)  * proj[col + 3];
    p[col + 1] += (2 * jy / height) * proj[col + 3];
  }
  return p;
}
```
```plain
Moves the camera by less than a pixel in every frame, so that each pixel looks at a slightly different point. After 16 frames, it has looked at 16.

1. Take the next of 16 points. They are spread evenly, without clumps and gaps.
2. Move them so that they lie around the middle of the pixel.
3. Add this distance to the camera in such a way that near and far things move by the same amount on the screen.
```

Keep the ==unjittered== matrices too. Motion vectors must describe how the *surface* moved, not how the jitter moved, or a perfectly still scene shows motion and the history wobbles by half a pixel.

Upscalers tie the phase count to the scale factor: FSR 2's guide asks for about 8 × (display width / render width)² phases, so a 2x upscale uses 32.

---

## Step 2: motion vectors

For each pixel you need `uv_now - uv_last_frame`. There are two sources:

- **Camera motion** for static geometry: rebuild the world position from depth with the inverse of the jittered matrix, project it once with this frame's unjittered matrix and once with last frame's, and subtract the two screen positions. One full-screen pass.
- **Object motion** for anything that moves on its own: the vertex shader outputs both the current position and last frame's position (last frame's model matrix, last frame's bone matrices for skinned meshes, last frame's time for vertex animation), and the pixel shader writes the difference into an RG16F target.

```glsl
// vertex shader: object motion vectors
uniform mat4 viewProj, prevViewProj;      // both UNjittered
uniform mat4 model, prevModel;
out vec4 clipNow, clipPrev;
void main() {
  vec4 p = vec4(position, 1.0);
  clipNow  = viewProj * model * p;
  clipPrev = prevViewProj * prevModel * vec4(prevPosition, 1.0); // prevPosition = last frame's skinned position
  gl_Position = jitteredViewProj * model * p;
}
// fragment shader
in vec4 clipNow, clipPrev; out vec2 velocity;
void main() {
  velocity = (clipNow.xy / clipNow.w - clipPrev.xy / clipPrev.w) * 0.5; // in UV units
}
```
```plain
Works out how far each surface has moved on the screen since the last frame.

1. Work out where a point is on the screen now, and where it was in the last frame. The movement of the camera counts, and so do that of the object and that of the character's pose.
2. The tiny shift of the camera is left out here. With it, things that stand still would seem to move. It is used only for drawing.
3. The difference between the two places is the motion.
```

Any object that skips this pass (a skinned mesh writing the same pose twice, a shader that scrolls UVs, a particle) may retain only camera motion. With a fixed camera that means reading the same screen location, which may have held a different surface: that is the classic ==ghost trail==.

---

## Step 3: the resolve

The resolve pass reads the current frame, finds the history pixel, decides how much to trust it, and blends:

```glsl
// Conventional depth (near 0), clamp-to-edge samplers, single mip.
// Mark history invalid on frame one and cuts. Supply a rejection mask
// for newly revealed surfaces and invalid previous projections.
uniform bool historyValid;
uniform sampler2D current, history, velocityTex, depthTex, rejectTex;
uniform vec2 texel;            // 1 / resolution
uniform float alpha;           // weight of the new frame, e.g. 0.1
in vec2 uv; out vec4 outColor;

vec3 toYCoCg(vec3 c) { return vec3( c.r/4. + c.g/2. + c.b/4.,  c.r/2. - c.b/2.,  -c.r/4. + c.g/2. - c.b/4.); }
vec3 toRGB(vec3 c)   { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }

void main() {
  // 1. velocity dilation: use the motion of the closest surface in the 3x3, so edges move with the object
  vec2 best = vec2(0); float bestZ = texture(depthTex, uv).r;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y) * texel; float z = texture(depthTex, uv + o).r;
    if (z < bestZ) { bestZ = z; best = o; }
  }
  vec2 vel = texture(velocityTex, uv + best).xy;
  vec2 prevUV = uv - vel;

  // 2. neighborhood statistics of the current frame, in YCoCg
  vec3 m1 = vec3(0), m2 = vec3(0), cur = toYCoCg(texture(current, uv).rgb);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 c = toYCoCg(texture(current, uv + vec2(x, y) * texel).rgb);
    m1 += c; m2 += c * c;
  }
  vec3 mu = m1 / 9.0, sigma = sqrt(max(m2 / 9.0 - mu * mu, 0.0));
  vec3 lo = mu - 1.0 * sigma, hi = mu + 1.0 * sigma;     // variance clipping box, gamma = 1

  if (!historyValid || texture(rejectTex, uv).r > 0.5 ||
      any(lessThan(prevUV, vec2(0))) || any(greaterThanEqual(prevUV, vec2(1)))) {
    outColor = vec4(toRGB(cur), 1.0);
    return;
  }

  // 3. rectify the history: clip it toward the box center (not a plain clamp, which shifts hue)
  vec3 hist = toYCoCg(textureLod(history, prevUV, 0.0).rgb);
  vec3 c = 0.5 * (hi + lo), e = 0.5 * (hi - lo) + 1e-4, v = hist - c;
  vec3 a = abs(v / e); float k = max(a.x, max(a.y, a.z));
  if (k > 1.0) hist = c + v / k;

  outColor = vec4(toRGB(mix(hist, cur, alpha)), 1.0);
}
```
```plain
Mixes the new frame with the result of the frames before it.

1. Among the 3 × 3 pixels around this one, find the nearest surface and take its motion. So edges move along with their object.
2. Follow the motion back to where the point was. Take the new color alone if this place is outside the screen, if it was hidden until now, or after a cut.
3. Look which colors the 3 × 3 pixels have now. If the old color does not fit in, pull it toward their middle until it does. This removes ghosts.
4. Mix a small part of the new color into the old one, for example a tenth.
```

Three choices in that code carry most of the quality:

- **Velocity dilation** (closest depth in 3x3) makes the anti-aliased edge of a moving object, which is half background, follow the object instead of the background.
- **YCoCg** separates brightness from color, so the clipping box is tight around the luminance range and narrow on channels that barely vary.
- **Variance clipping** (Salvi 2016) builds the box from the mean and standard deviation of the 3x3 instead of its min and max. A single bright outlier pixel has less influence than it does on the maximum, so ghosts are rejected harder.

---

## The numbers behind the blend

The blend `mix(history, current, alpha)` is an exponential moving average. With `alpha = 0.1`, a frame's weight after `n` more frames is `0.1 × 0.9^n`:

| Frames ago | Weight of that frame | Total weight of everything older |
| --- | --- | --- |
| 0 | 0.100 | 0.900 |
| 4 | 0.066 | 0.590 |
| 10 | 0.035 | 0.314 |
| 22 | 0.010 | 0.089 |

For independent samples with equal variance and no clipping, the blend has an ==effective sample count== of about `(2 − alpha) / alpha ≈ 19` samples. Repeated jitter phases and correlated frames can reduce that benefit. It is also why a ghost fades over roughly 20 frames, a third of a second at 60 fps, when rejection fails. Raising alpha to 0.2 reduces the old signal faster and brings the effective count down to nine: more flicker. Most engines keep 90 to 95 percent history and vary alpha per pixel (higher where the history was clipped hard or the pixel just became visible).

---

## Failure modes, and which knob each one turns

| What you see | Cause | Fix |
| --- | --- | --- |
| Trail behind a waving arm while the camera is still | Skinned mesh writes zero velocity (same pose for previous and current) | Keep last frame's bone matrices and output `prevPosition` |
| Whole image wobbles half a pixel | Jitter left inside the motion vectors | Build velocity from unjittered matrices |
| Particles and smoke smear | Transparent effects write no velocity and get clipped wrongly | Draw them after TAA, or give the upscaler a reactive mask |
| Edges of a moving car ghost the background | No velocity dilation | Closest-depth 3x3 velocity |
| Thin wires and fences flicker or vanish | Box too tight: sub-pixel detail is outside the neighborhood range most frames | Wider box (gamma 1.25), or anti-flicker luminance weighting (Karis 2014) |
| Soft image even when still | Bilinear history fetch blurs every frame | Catmull-Rom (5-tap) history fetch plus a mild sharpen; negative mip bias `log2(renderWidth / displayWidth)` when upscaling |
| Smear after a camera cut | Valid-looking but unrelated history | Reset history on cuts (`alpha = 1` for one frame) |
| Scrolling texture or UV-animated water ghosts | Motion is in the material, not the geometry | Convert texture motion to screen motion or mark the pixels reactive |

---

## When the loop is the wrong tool

Temporal accumulation assumes the image changes slowly relative to the frame rate. Fast, unpredictable content such as sparks, muzzle flashes, rain streaks and UI should be drawn after the resolve. Pixel-art and flat 2D games gain little and pay with softness; FXAA or SMAA, or simply rendering at native resolution, is the better choice there. A trail lasting the same number of frames persists twice as long at 30 fps as at 60 fps.

---

## Sources

- Brian Karis, *High Quality Temporal Supersampling*, SIGGRAPH 2014 Advances in Real-Time Rendering: https://advances.realtimerendering.com/s2014/epic/TemporalAA.pptx
- Marco Salvi, *An Excursion in Temporal Supersampling*, GDC 2016: https://developer.download.nvidia.com/gameworks/events/GDC2016/msalvi_temporal_supersampling.pdf
- Lasse Jon Fuglsang Pedersen, *Temporal Reprojection Anti-Aliasing in INSIDE*, GDC 2016, and the code: https://github.com/playdeadgames/temporal
- Lei Yang, Shiqiu Liu, Marco Salvi, *A Survey of Temporal Antialiasing Techniques*, Eurographics 2020 STAR, doi:10.1111/cgf.14018
- AMD, *FidelityFX Super Resolution 2 technique guide* (jitter phase count, reactive mask, mip bias): https://gpuopen.com/manuals/fidelityfx_sdk/techniques/super-resolution-temporal/
- Emilio Lopez, *Temporal AA and the Quest for the Holy Trail*, 2022: https://www.elopezr.com/temporal-aa-and-the-quest-for-the-holy-trail/
