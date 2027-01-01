## Why distant walls shimmer and flicker

Hang a poster 2 cm in front of a concrete wall, in a scene with `near = 0.1 m` and `far = 1,000 m`. Up close it looks right. Walk back 200 meters, where one depth step spans 2.4 cm, and the poster breaks into jagged bands that crawl as you move. This is z-fighting.

The depth buffer has a fixed number of bits, and ==perspective spreads them very unevenly==. In a standard `[0, 1]` depth buffer (Direct3D, Vulkan), a surface at the distance `z` is stored as `z_ndc`:

```text
z_ndc(z) = (f / (f - n)) * (1 - n / z)
```

With `near = 0.1 m` and `far = 1,000 m` that gives:

- At `z = 0.1 m`, `z_ndc = 0.0000`.
- At `z = 0.2 m`, `z_ndc = 0.5000`. Half of the range is spent on the first 10 cm.
- At `z = 1.0 m`, `z_ndc = 0.9001`. Within 1 meter of the camera, 90% of the range is gone.
- At `z = 100 m`, `z_ndc = 0.9991`.
- At `z = 1,000 m`, `z_ndc = 1.0000`.

Everything between `100 m` and `1,000 m` shares the last `0.09%` of the range. In a 24-bit integer buffer (`D24_UNORM`), these 900 meters get about `15,000` steps. One step is 9.5 cm at `400 m` and 60 cm at `1,000 m`. Two surfaces that lie closer together than one step get the same number, and which of them wins can change from pixel to pixel.

---

## Why a float depth buffer alone does not help

A 32-bit float buffer (`D32_SFLOAT`) looks like an easy fix. With a standard `[0, 1]` depth it changes almost nothing.

The reason is how a `float32` spreads its values, which have the form `(-1)^s * 2^(e - 127) * (1 + m / 2^23)`. The step from one value to the next is called its ==ULP==, short for unit in the last place:

```text
Range on [0, 1]         Exponent e    Representable floats    Step size (ULP)
───────────────────────────────────────────────────────────────────────────────
[0.5,       1.0     )     -1          8,388,608 (2^23)        2^-24 ≈ 5.96e-8
[0.25,      0.5     )     -2          8,388,608 (2^23)        2^-25 ≈ 2.98e-8
[0.125,     0.25    )     -3          8,388,608 (2^23)        2^-26 ≈ 1.49e-8
...
[0.000122,  0.000244)    -13          8,388,608 (2^23)        2^-36 ≈ 1.46e-11
```

Each time you halve the value toward `0`, there are another 8.39 million numbers, packed twice as tightly. The small range `[0.0001, 0.0002)` holds as many `float32` values as the whole upper half `[0.5, 1.0)`.

A standard depth buffer puts these values in the wrong place:

- `z in [0.1 m, 0.2 m]` is stored in `[0.0, 0.5)`. These 10 cm in front of the camera get over 1 billion values.
- `z in [0.2 m, 1,000 m]` is stored in `[0.5, 1.0]`. There the step is `2^-24` everywhere, the same as in `D24_UNORM`.

So 99% of the float values go to the first 10 cm, and in the distance the buffer is as coarse as `D24_UNORM`.

---

## Why turning depth around works

Turn the scale around, so that the near plane is stored as `1.0` and the far plane as `0.0`. With the far plane at infinity, the formula is `z_ndc(z) = n / z`. This is ==Reverse-Z==.

To compare the two, compute the smallest gap in meters that each can still tell apart, `dz_min(z)`. It is the step of the stored number, `ULP(z_ndc)`, divided by how fast that number changes with distance, `|dz_ndc / dz|`.

### 1. Standard `[0, 1]` on `D32_SFLOAT`

For `z >= 2n`, `z_ndc` lies in `[0.5, 1.0]`, so `ULP(z_ndc) = 2^-24` everywhere. Differentiating `z_ndc = (f / (f - n)) * (1 - n / z)` gives:

```text
|dz_ndc / dz| = (n * f) / ((f - n) * z^2)  ≈  n / z^2

dz_min(z) = ULP(z_ndc) / |dz_ndc / dz|  ≈  2^-24 * (z^2 / n)
```

The gap grows with the square of the distance. Twice as far away, it is 4 times as wide.

### 2. Reverse-Z `[1, 0]` on `D32_SFLOAT` (infinite far plane)

With `z_ndc(z) = n / z`, we have `|dz_ndc / dz| = n / z^2`. For any float `v`, `ULP(v)` lies in `[2^-24 * v, 2^-23 * v]`. Each time `z` doubles, `z_ndc` halves, and its step gets finer with it. Put `v = n / z` into that:

```text
ULP(n / z)  ≈  2^-23.5 * (n / z)

dz_min(z) = ULP(n / z) / (n / z^2)
          ≈ (2^-23.5 * n / z) / (n / z^2)
          =  2^-23.5 * z   (n cancels out completely!)
```

Perspective crowds the stored numbers together in the distance, and floats get finer there at the same rate. The two effects cancel. The gap now grows only in step with the distance, at about 1 part in 10 million, and the choice of `near` and `far` hardly changes it.

| Distance `z` (`near = 0.1 m`, `far = 10 km`) | `D24_UNORM` standard | `D32_SFLOAT` standard | `D32_SFLOAT` Reverse-Z (infinite far) |
| --- | --- | --- | --- |
| `1 m` | `0.0006 mm` | `0.0006 mm` | `0.00007 mm` |
| `10 m` | `0.06 mm` | `0.06 mm` | `0.0009 mm` |
| `100 m` | `5.96 mm` | `5.96 mm` | `0.012 mm` |
| `1,000 m` (1 km) | `59.6 cm` | `59.6 cm` | `0.073 mm` (8,200× finer) |
| `10,000 m` (10 km) | `59.6 m` (unusable) | `59.6 m` (unusable) | `0.91 mm` (65,000× finer) |
| `100,000 m` (100 km) | clipped | clipped | `11 mm` |

> [!IMPORTANT] Reverse-Z needs a float buffer and a depth range from 0 to 1
> Turning a `D24_UNORM` buffer around gains nothing, because its steps are the same size everywhere. OpenGL needs one more change. Its default range is `[-1, 1]`, so the fine values around `0` land close to the camera and not at the far plane. Call `glClipControl(GL_LOWER_LEFT, GL_ZERO_TO_ONE)`, available since OpenGL 4.5. Direct3D 12, Vulkan, Metal and WebGPU already use `[0, 1]`.

---

## A Reverse-Z projection matrix without a far plane

With `far` at infinity the matrix gets simpler, distant mountains and planets are no longer cut off, and the depth stays as precise as a float allows.

In a right-handed view space the camera looks along `-Z`. Visible points have `z_view < 0`, and their distance is `d = -z_view`. This matrix maps them to a depth in `[0, 1]` (Vulkan, D3D12, or OpenGL with `ZERO_TO_ONE`):

```text
      [ f / aspect    0        0       0    ]
P  =  [     0         f        0       0    ]     where f = 1 / tan(fovY / 2)
      [     0         0        0      near  ]
      [     0         0       -1       0    ]
```

To check it, divide `z_ndc = z_clip / w_clip`:

- `z_clip = near`
- `w_clip = -z_view = d`
- `z_ndc = near / d`

At `d = near`, `z_ndc = 1.0`. As `d` goes to infinity, `z_ndc` goes to `0.0`. The entry `P[2][2]` is exactly `0.0`, so there is ==no subtraction that could lose precision==.

This C++ code builds the matrix. It also computes the smallest gap for any camera setting, so you can check your own:

```cpp
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>

struct Mat4 {
    float m[16]; // Column-major: element (row r, col c) is m[c * 4 + r].
};

// Right-handed view space (-Z forward), [0, 1] Reverse-Z clip space, infinite far plane.
// Note: For Vulkan Y-down clip space, negate m[5].
Mat4 perspectiveReverseZInfiniteRH(float fovYRadians, float aspect, float nearZ) {
    float f = 1.0f / std::tan(fovYRadians * 0.5f);
    Mat4 out{};
    out.m[0]  = f / aspect;
    out.m[5]  = f;
    out.m[11] = -1.0f;  // row 3, col 2: w_clip = -z_view
    out.m[14] = nearZ;  // row 2, col 3: z_clip = +nearZ
    return out;
}

// Left-handed view space (+Z forward), [0, 1] Reverse-Z clip space, infinite far plane.
Mat4 perspectiveReverseZInfiniteLH(float fovYRadians, float aspect, float nearZ) {
    float f = 1.0f / std::tan(fovYRadians * 0.5f);
    Mat4 out{};
    out.m[0]  = f / aspect;
    out.m[5]  = f;
    out.m[11] = 1.0f;   // w_clip = +z_view
    out.m[14] = nearZ;  // z_clip = +nearZ
    return out;
}

// Exact IEEE-754 float32 ULP at positive value v (distance to next representable float).
float float32ULP(float v) {
    uint32_t bits = 0;
    std::memcpy(&bits, &v, sizeof(bits));
    uint32_t nextBits = bits + 1;
    float nextVal = 0.0f;
    std::memcpy(&nextVal, &nextBits, sizeof(nextVal));
    return nextVal - v;
}

// Computes exact minimum resolvable world-space separation (meters) at distance z.
double resolvableDeltaZ(double z, double nearZ, double farZ, bool reverseZ, bool isFloat32) {
    double ndc = 0.0;
    double dNdcDz = 0.0;

    if (reverseZ) {
        // Infinite far plane: z_ndc = near / z
        ndc = nearZ / z;
        dNdcDz = nearZ / (z * z);
    } else {
        // Standard finite [0, 1]: z_ndc = (far / (far - near)) * (1 - near / z)
        double scale = farZ / (farZ - nearZ);
        ndc = scale * (1.0 - nearZ / z);
        dNdcDz = (nearZ * scale) / (z * z);
    }

    double stepNdc = isFloat32
        ? static_cast<double>(float32ULP(static_cast<float>(ndc)))
        : (1.0 / 16777215.0); // D24_UNORM: 2^24 - 1 steps

    return stepNdc / dNdcDz;
}
```
```plain
Sets up the camera so that distant surfaces do not flicker, and works out how close together two surfaces may be.

1. Depth is stored the other way round: 1 close to the camera, and 0 at infinity. The numbers of a computer are finest near 0, and now this is where the distance is.
2. There are two versions, because some engines count the depth forward and some backward.
3. The last function gives the smallest gap between two surfaces that the depth buffer can still tell apart at a given distance. Surfaces that are closer together flicker.
```

### What else has to change

With a new matrix alone, the scene is drawn inside out. Four more things have to follow:

1. Clear the depth buffer to `0.0f`, which now means far away, and no longer to `1.0f`.
2. Compare with `GREATER_OR_EQUAL` (or `GREATER`) in place of `LESS_OR_EQUAL` (or `LESS`).
3. Draw the sky at `gl_Position.z = 0.0` in place of `gl_Position.w`, and compare with `GREATER_OR_EQUAL`.
4. Shaders that turn a stored depth `d` back into a distance now need a single division: `float linearZ = nearZ / max(d, 1e-7);`.

---

## Polygon offset and its problems

Reverse-Z cannot help surfaces that lie in exactly the same place (`dz = 0.0`), such as road markings, bullet holes or a wireframe drawn over the terrain. Their triangles have different corners, so the rasterizer computes slightly different `z` values for them, and they still fight.

The hardware can move one of them a little toward the camera. This is ==polygon offset==, `glPolygonOffset(factor, units)` in OpenGL, and `DepthBias` with `SlopeScaledDepthBias` in Direct3D:

```text
z_biased = z_ndc + factor * max(|dz/dx|, |dz/dy|) + units * r
```

Here `r` is the smallest step of the depth buffer. The offset brings problems of its own:

1. The sign flips with Reverse-Z. Closer to the camera now means a larger `z_ndc`, so a decal needs a positive bias, where standard `[0, 1]` needs a negative one. With the wrong sign, every decal sinks into the ground.
2. `r` is not the same everywhere in `D32_SFLOAT`. Direct3D scales the constant bias by the exponent of the largest depth in the primitive. The same `units` value therefore moves a near triangle and a far one by different amounts, and a value tuned on `D24_UNORM` does not carry over.
3. The bias grows at low angles. `SlopeScaledDepthBias` is multiplied by `max(|dz/dx|, |dz/dy|)`. On a road seen at a shallow `5°` angle, `|dz/dy|` is very large, and a road marking is pushed through the tires and curbs that stand on it.
4. Decals often do better without it. Many engines draw them as projected boxes. The shader rebuilds the position of each pixel from the depth buffer and writes color and roughness straight into the G-buffer. There is no second surface, so nothing can fight. For wireframes in an editor, a tiny change to the projection matrix is enough (`P[2][3] = nearZ * (1.0f + 1e-4f)`).

---

## Common failure modes

- Using Reverse-Z in OpenGL without `glClipControl`. The default range `[-1, 1]` puts `0.0` at `z = 2 * near` and not at the far plane. The fine float values are spent near the camera, and the distance gains nothing.
- Keeping `D24_UNORM_S8_UINT` because you need a stencil. Switch to `D32_SFLOAT_S8_UINT`. It takes 64 bits per pixel (5 bytes used, 3 empty), about 8 MB more at 1080p, and makes distant depth thousands of times finer.
- Setting `near = 0.001 m` to be on the safe side. In an integer buffer, every step is then 100 times wider than with `near = 0.1 m`. Reverse-Z with float depth hides the loss until some effect copies the depth into a smaller format. Keep `near` between `0.05 m` and `0.2 m` in games at human scale, or draw the first-person hands and weapon in a depth range of their own (`[0.9, 1.0]`).
- Turning depth into distance without a guard for `d == 0.0`. The sky holds `0.0`, so `nearZ / d` gives `+inf`. Multiplied by `0` later on, it becomes `NaN` and spreads through ambient occlusion, fog and depth of field.
