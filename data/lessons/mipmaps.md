## Why textures flicker in the distance

Stand on a checkerboard floor and move the camera slowly forward. Without mipmaps, the far end of the floor turns into flickering noise.

The reason is how much of the texture one pixel on the screen covers. A pixel of the texture is called a ==texel==:

- Close to the camera, 1 screen pixel covers less than 1 texel.
- Far down the floor, 1 screen pixel covers 20×20 = 400 texels.
- An ordinary lookup (bilinear) reads only 4 of those 400. The pixel shows whatever these 4 happen to be, black or white. When the camera moves a little, they land on the next square, and the whole pixel flips.

To stay calm, a pixel that covers 400 texels has to show the average of all 400. Adding them up in the shader would take far too long. So the averages are computed in advance and stored in smaller copies of the texture.

---

## The levels and what they cost

Each copy is called a ==mip level==. It is half as wide and half as high as the one before, down to `1×1`:

```text
Level 0: 1024 × 1024  (1.0000× pixels)
Level 1:  512 ×  512  (0.2500× pixels)
Level 2:  256 ×  256  (0.0625× pixels)
Level 3:  128 ×  128  (0.0156× pixels)
...
Level 10:   1 ×    1

Total memory = 1 + 1/4 + 1/16 + 1/64 + ... = 4/3  (+33.3% memory)
```

So the copies need a third more memory. They usually make drawing faster as well. When a distant object reads a level of `64×64` and not the full `4096×4096` texture, neighboring pixels need texels that lie close together in memory. The GPU then has them ready in its cache, a small and fast memory, and does not have to fetch megabytes of detail that nobody can see.

---

## How the GPU picks the level

GPUs always run a fragment shader, the program that colors a pixel, for squares of 2×2 pixels. By subtracting the texture coordinates of two neighbors, they learn how far the texture moves from one pixel to the next. In a shader these differences are called `dFdx(uv)` and `dFdy(uv)`:

```glsl
// How hardware computes the mip LOD (simplified isotropic formula)
vec2 texSize = vec2(textureSize(uAlbedo, 0));
vec2 dx = dFdx(vUV) * texSize; // texels spanned across 1 horizontal screen pixel
vec2 dy = dFdy(vUV) * texSize; // texels spanned across 1 vertical screen pixel

float footprint = max(dot(dx, dx), dot(dy, dy));
float lod = 0.5 * log2(max(footprint, 1.0)); // log2(sqrt(footprint))
```
```plain
How the graphics card picks the size of a texture.

1. Look how far the texture moves from this pixel to the next one, to the side and up, counted in dots of the texture.
2. Take the larger of the two. One dot per pixel means the full size. Two dots mean half the size, four mean a quarter, and so on.
```

The result `lod` is rarely a whole number. There are two ways to use it:

- Take the nearest level, `round(lod)`. Where level 2 changes to level 3, you see a hard line across the floor.
- Read both `floor(lod)` and `ceil(lod)` and blend them by `fract(lod)`. This is trilinear filtering (`GL_LINEAR_MIPMAP_LINEAR`). The change is smooth, and each lookup reads 8 texels.

---

## Why floors look blurry, and anisotropic filtering

Look along a road or a hallway at a low angle. The patch of floor behind one square pixel is then long and narrow:

```text
Pixel footprint on a floor viewed at about 7°:
  Horizontal span (dx):  2 texels wide
  Vertical span   (dy): 16 texels deep!

Trilinear uses max(dx, dy) = 16 -> picks Mip 4 (16×16 box average) -> blurry horizontally!
Anisotropic 8× uses min(dx, dy) = 2 -> picks Mip 1 (2×2), then takes 8 taps along the 16-texel major axis!
```

Trilinear filtering can only average over a square. It has to use the long side of the patch, so the floor gets blurry sideways as well. ==Anisotropic filtering== takes a sharper level and reads it several times along the patch.

| Filter mode | Reads per pixel | Flicker in the distance | Floor seen at a low angle |
| --- | --- | --- | --- |
| No mipmaps (bilinear) | 4 texels | Strong, and the cache does not help | Sharp but noisy |
| Trilinear | 8 texels | None | Blurry |
| Anisotropic 4×–16× | Up to 4–16 samples of 8 texels, only where the patch is long | None | Sharp into the distance |

The extra samples are only taken when `max(dx, dy) / min(dx, dy) > 1`, so a flat wall that faces the camera costs nothing extra. A floor does cost more. Compare `8×` with `16×` in a view that is mostly floor.

---

## Common failure modes

- Averaging sRGB values. Pictures store brightness on a curve called sRGB. The average of black (`0.0`) and white (`1.0`) on that curve is `0.5`, and the screen shows it at `0.5^2.2 = 21.8%` of the light of white, where `50%` would be right. Leaves, bricks and metal get darker with distance. Convert from sRGB to linear light, shrink the picture, then convert it back.
- Bumps that turn smooth in the distance. A normal map stores the direction of every bump. Averaged, those directions point almost straight out, `(0, 0, 1)`, so a rough surface far away shines like plastic or starts to sparkle. Make up for the lost bumps with more roughness in the smaller levels. Two known methods are Toksvig and LEAN mapping.
- Neighbors that mix in a texture atlas. From about level 2 on, the pictures on the sheet run into each other. Leave a strip of edge color around each one, or use a `Texture2DArray`, where every picture has its own mip levels.
- Leaves that vanish. A leaf is cut out where its alpha is above `0.5`. Averaging thin leaves pulls the alpha below that, and trees look bald 30 meters away. Scale the alpha of each level until the same share of texels passes the test as in level 0.
- Calling `texture()` inside an `if` that differs from pixel to pixel. `dFdx` and `dFdy` need all four pixels of the 2×2 square. When some of them skip the branch, the GPU picks a wrong level, and you see colored outlines 1 pixel wide. Compute the derivatives before the branch and pass them to `textureGrad()`.
