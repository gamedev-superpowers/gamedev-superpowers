## Why Euler angles break in 3D

Three angles `(yaw, pitch, roll)` are an easy way to store where a character or a camera points. They work until the pitch goes straight up. Then ==one way to turn disappears==.

Take the usual order `R = R_z(psi) * R_y(theta) * R_x(phi)`, with yaw `psi`, pitch `theta` and roll `phi`. When the three angles change over time, the object turns around some axis at some speed. That is its angular velocity `omega`. A matrix `J`, the Jacobian, says how `omega` follows from the speeds of the three angles:

```text
omega = J(theta, psi) * [ dphi/dt, dtheta/dt, dpsi/dt ]^T

        [ cos(psi)*cos(theta)   -sin(psi)   0 ]
J     = [ sin(psi)*cos(theta)    cos(psi)   0 ]
        [     -sin(theta)           0       1 ]

det(J) = cos(theta)
```

Three things go wrong. The first two happen when the pitch `theta` gets close to `±90°`:

1. One axis is lost. At `theta = +90°`, `cos(theta) = 0`, so `det(J) = 0`. Column 1 becomes `[0, 0, -1]^T` and column 3 is `[0, 0, +1]^T`, so roll and yaw now turn around the same axis of the world. Of three ways to turn, two are left. This is ==gimbal lock==.
2. The angles race near the pole. For a smooth turn you need the speeds of the three angles that give a certain `omega`, and working backward divides by `cos(theta)`. At `theta = 89.5°`, `1 / cos(89.5°) = 114.6`. A gentle `1°/s` turn around a horizontal axis can then need `114.6°/s` of both roll and yaw, so cameras and aircraft snap around when they point almost straight up.
3. The path between two orientations bends. Blend the three angles one by one, and the object does not take the shortest way. A turret that turns from one good pose to another dips and rolls in between.

Unit quaternions have no such place where an axis disappears. They use four numbers in place of three, and every orientation becomes a point on the unit sphere in four dimensions, written `S^3`.

---

## Unit quaternions and how they turn a vector

A quaternion `q = w + xi + yj + zk` is stored as `(x, y, z, w)`, or as a number and a vector, `(w, v)` with `v = (x, y, z)`. It stands for a turn by the angle `theta` around an axis `u` of length 1, and ==it stores half of that angle==:

```text
q = [ cos(theta / 2),  u * sin(theta / 2) ]
||q||^2 = w^2 + x^2 + y^2 + z^2 = 1
```

Two quaternions `p = (p_w, p_v)` and `q = (q_w, q_v)` are multiplied with Hamilton's rule:

```text
p * q = ( p_w * q_w - dot(p_v, q_v),
          p_w * q_v + q_w * p_v + cross(p_v, q_v) )
```

To turn a vector `v`, write it as the quaternion `(0, v)`, multiply it by `q` from the left and by the inverse of `q` from the right:

```text
v' = q * (0, v) * q^-1
```

Because `||q|| = 1`, the inverse only flips three signs: `q^-1 = q* = (w, -x, -y, -z)`. There is no division and no matrix to invert. Each of the two multiplications adds half of the angle, so together they turn the vector by the full `theta`. The first number of the result comes out as zero again, which leaves a plain vector.

### A shorter form

Written out, `q * (0, v) * q*` takes two full quaternion multiplications, which is 32 multiplies and 24 adds. With some algebra it shrinks to 15 multiplies and 15 adds. For a single vector, that is less work than building a 3×3 matrix first:

```text
t  = 2 * cross(q.xyz, v)
v' = v + q.w * t + cross(q.xyz, t)
```

| Operation | Multiplies | Adds | Storage | Best for |
| --- | --- | --- | --- | --- |
| Turn 1 vector (shorter form) | 15 | 15 | 16 B (`float4`) | One point per object, one bone or joint |
| Convert to a 3×3 matrix and turn `N` vectors | 15 + 9N | 12 + 6N | 36 B (`mat3`) | Skinning, or batches of `N >= 3` |
| Combine two rotations (quaternion or `mat3`) | 16 or 27 | 12 or 18 | 16 B or 36 B | Skeletons with `50–200` joints |

---

## Two quaternions for every orientation

Because `q` holds half of the angle, changing all four signs does this:

```text
-q = [ -cos(theta / 2), -u * sin(theta / 2) ]
   = [  cos((theta + 2*pi) / 2),  u * sin((theta + 2*pi) / 2) ]
```

That is a turn by `theta + 360°`, which ends in the same orientation. The two minus signs cancel when you turn a vector: `(-q) * v * (-q)* = (-1)^2 * (q * v * q*) = q * v * q*`. So every orientation has two quaternions, `q` and `-q`, on opposite sides of the sphere. This is called the ==double cover==.

For a single pose, either one will do. For a blend, ==the sign decides which way the object turns==. Say keyframe `A` is at `0°` (`q_a = [1, 0, 0, 0]`) and keyframe `B` is at `10°`, but the exporter stored `B` on the other side, as `-q_b ≈ [-0.996, -0.087, 0, 0]`.

- Their dot product is `dot(q_a, -q_b) = -0.996 < 0`.
- The way from `q_a` to `-q_b` is `175°` long on the sphere, and the bone turns twice as far. It goes `350°` the long way around where `10°` would do.

> [!WARNING] Check the sign before every blend
> Before a SLERP, an NLERP or a weighted sum of several poses, test `dot(q0, q1) < 0.0f`. If it is negative, negate all four components of `q1`. When you blend more than two, compare each one with the first, or with the one that has the most weight.

---

## SLERP and NLERP: speed and cost

Once `q0` and `q1` are on the same side (`cosTheta = dot(q0, q1) >= 0`), there are two usual ways to blend them with a `t` in `[0, 1]`:

1. ==SLERP==, spherical linear interpolation, follows the arc between them at a constant turning speed:
   `slerp(q0, q1, t) = (sin((1 - t) * omega) * q0 + sin(t * omega) * q1) / sin(omega)`, where `omega = acos(cosTheta)`.
2. NLERP, normalized linear interpolation, takes the straight line between them and then sets the length back to 1:
   `nlerp(q0, q1, t) = normalize((1 - t) * q0 + t * q1)`.

Both ==turn the object along the same path==. Only the speed differs. NLERP is a little faster near `t = 0.5` and a little slower at both ends.

| Turn between `q0` and `q1` | Largest error of NLERP |
| --- | --- |
| `10°` (`omega = 5°` on `S^3`) | `0.001°` |
| `30°` (`omega = 15°` on `S^3`) | `0.03°` |
| `60°` (`omega = 30°` on `S^3`) | `0.27°` |
| `120°` (`omega = 60°` on `S^3`) | `2.2°` |
| `170°` (`omega = 85°` on `S^3`) | `6.8°` |

SLERP needs an `acos`, three `sin` calls and a division. NLERP needs one square root and a division. Which one to use depends on how far apart the two poses are:

- Animation with 30–60 keys per second. Neighboring keys rarely differ by more than `15°–30°`, where NLERP is off by less than `0.1°`. Nobody sees that. When you add up several poses and normalize once at the end, the order does not matter (`A + B + C`), which is not true for a chain of SLERPs.
- Camera rails and turns of more than `60°`. Use SLERP, or a polynomial that comes close to it, when the points lie far apart or a change of speed would show.

---

## Quaternion math in C++

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>

struct Vec3 {
    float x, y, z;
};

struct Quat {
    float x, y, z, w; // Scalar last: matches SIMD (SSE/NEON) and GLSL vec4 layout.
};

inline Vec3 cross(Vec3 a, Vec3 b) {
    return { a.y * b.z - a.z * b.y,
             a.z * b.x - a.x * b.z,
             a.x * b.y - a.y * b.x };
}

inline float dot(Quat a, Quat b) {
    return a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
}

inline Quat normalize(Quat q) {
    float lenSq = dot(q, q);
    if (lenSq <= 1e-12f) return { 0.0f, 0.0f, 0.0f, 1.0f };
    float invLen = 1.0f / std::sqrt(lenSq);
    return { q.x * invLen, q.y * invLen, q.z * invLen, q.w * invLen };
}

// Hamilton product: applies b first, then a.
inline Quat mul(Quat a, Quat b) {
    return {
        a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
    };
}

// Fast sandwich product: v' = q * (0, v) * q* (15 muls, 15 adds).
inline Vec3 rotateVec(Quat q, Vec3 v) {
    Vec3 qv{ q.x, q.y, q.z };
    Vec3 c1 = cross(qv, v);
    Vec3 t{ 2.0f * c1.x, 2.0f * c1.y, 2.0f * c1.z };
    Vec3 c2 = cross(qv, t);
    return {
        v.x + q.w * t.x + c2.x,
        v.y + q.w * t.y + c2.y,
        v.z + q.w * t.z + c2.z
    };
}

// Shortest-path NLERP: fast, commutative, safe for multi-bone animation blends.
inline Quat nlerp(Quat a, Quat b, float t) {
    if (dot(a, b) < 0.0f) {
        b = { -b.x, -b.y, -b.z, -b.w };
    }
    float s = 1.0f - t;
    return normalize({
        s * a.x + t * b.x,
        s * a.y + t * b.y,
        s * a.z + t * b.z,
        s * a.w + t * b.w
    });
}

// Shortest-path SLERP: constant angular velocity with small-angle NLERP fallback.
inline Quat slerp(Quat a, Quat b, float t) {
    float cosTheta = dot(a, b);
    if (cosTheta < 0.0f) {
        b = { -b.x, -b.y, -b.z, -b.w };
        cosTheta = -cosTheta;
    }

    // Clamp to [0, 1] to prevent acos(1.0000001f) -> NaN, and fall back to NLERP
    // near zero angle where 1 / sin(omega) loses precision.
    if (cosTheta > 0.9995f) {
        return nlerp(a, b, t);
    }

    cosTheta = std::clamp(cosTheta, 0.0f, 1.0f);
    float omega = std::acos(cosTheta);
    float invSin = 1.0f / std::sin(omega);
    float wa = std::sin((1.0f - t) * omega) * invSin;
    float wb = std::sin(t * omega) * invSin;

    return {
        wa * a.x + wb * b.x,
        wa * a.y + wb * b.y,
        wa * a.z + wb * b.z,
        wa * a.w + wb * b.w
    };
}
```
```plain
The basic tools for turning things with four numbers instead of three angles.

1. Keep the four numbers at length one. Small rounding errors add up, and after many steps a turn would also change the size of things.
2. Multiplying two of them gives one turn that does both, one after the other.
3. A point is turned with a short formula that needs only two cross products.
4. There are two ways to go from one turn to another. The quick one blends the numbers and corrects the length, and moves a little faster in the middle. The exact one keeps an even speed.
5. The same turn can be written in two ways. Both functions flip one of the two if needed, so that the movement takes the short way round.
```

---

## Packing a tangent frame into 8 bytes

A normal map needs three directions at every vertex: the normal, the tangent and the bitangent. Three `float3` take 36 bytes per vertex. A normal (`float3`) and a tangent with a sign (`float4`) take 28 bytes. In a scene with 5 million vertices, that is 140–180 MB to read in every pass that uses normals.

The three directions stand at right angles to each other, so together they are a rotation, and ==a rotation fits into one quaternion==. Where the UVs of a mesh are mirrored, the frame is mirrored too, and a sign called the handedness (`+1` or `-1`) records that. So convert `[T, handedness * B, N]` to a unit quaternion and store it as `int16_t[4]` (`SNORM16`). That takes 8 bytes per vertex, 3.5 to 4.5 times less.

The handedness still needs one bit, and the double cover has one to spare:

1. Build a right-handed matrix (`det = +1`). If `dot(cross(N, T), B) < 0`, flip `B`.
2. Convert it to a unit quaternion `q` with `q.w >= 0`.
3. Keep `q.w` at least one step above zero (`bias = 1.0f / 32767.0f`) and scale `(x, y, z)` to match, so that `q.w` is still positive after it is rounded to 16 bits.
4. If the original frame was left-handed (`handedness < 0`), store `-q`. Both `q` and `-q` unpack to the same rotation, so the sign of `q.w` is free to carry the handedness.

```cpp
#include <array>

struct PackedTBN {
    int16_t x, y, z, w; // 8 bytes total (VK_FORMAT_R16G16B16A16_SNORM)
};

// Encodes orthonormal (T, B, N) into 8 bytes; sign of w stores bitangent handedness.
PackedTBN packTangentFrame(Vec3 T, Vec3 B, Vec3 N) {
    // 1. Detect handedness and force a proper right-handed rotation matrix (det = +1).
    Vec3 expectedB = cross(N, T);
    float handedness = (expectedB.x * B.x + expectedB.y * B.y + expectedB.z * B.z) < 0.0f
                           ? -1.0f
                           : 1.0f;
    Vec3 B_rh = { B.x * handedness, B.y * handedness, B.z * handedness };

    // Columns of M are [T, B_rh, N]: m[row][col].
    float m00 = T.x, m01 = B_rh.x, m02 = N.x;
    float m10 = T.y, m11 = B_rh.y, m12 = N.y;
    float m20 = T.z, m21 = B_rh.z, m22 = N.z;

    // 2. Shepperd's method: choose largest diagonal branch to avoid division by ~0.
    Quat q;
    float trace = m00 + m11 + m22;
    if (trace > 0.0f) {
        float s = std::sqrt(trace + 1.0f) * 2.0f;
        q = { (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25f * s };
    } else if (m00 > m11 && m00 > m22) {
        float s = std::sqrt(1.0f + m00 - m11 - m22) * 2.0f;
        q = { 0.25f * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s };
    } else if (m11 > m22) {
        float s = std::sqrt(1.0f + m11 - m00 - m22) * 2.0f;
        q = { (m01 + m10) / s, 0.25f * s, (m12 + m21) / s, (m02 - m20) / s };
    } else {
        float s = std::sqrt(1.0f + m22 - m00 - m11) * 2.0f;
        q = { (m02 + m20) / s, (m12 + m21) / s, 0.25f * s, (m10 - m01) / s };
    }
    q = normalize(q);

    // 3. Canonicalize w >= 0, then enforce |w| >= 1 LSB so sign bit never quantizes to 0.
    if (q.w < 0.0f) q = { -q.x, -q.y, -q.z, -q.w };
    constexpr float kBias = 1.0f / 32767.0f;
    if (q.w < kBias) {
        float scale = std::sqrt(1.0f - kBias * kBias);
        q.x *= scale;
        q.y *= scale;
        q.z *= scale;
        q.w = kBias;
    }

    // 4. Encode reflection via double-cover negation.
    if (handedness < 0.0f) {
        q = { -q.x, -q.y, -q.z, -q.w };
    }

    auto toSnorm16 = [](float v) -> int16_t {
        return static_cast<int16_t>(std::round(std::clamp(v, -1.0f, 1.0f) * 32767.0f));
    };
    return { toSnorm16(q.x), toSnorm16(q.y), toSnorm16(q.z), toSnorm16(q.w) };
}
```
```plain
Stores how a point of a surface is turned in 8 bytes instead of 36.

1. A point has three arrows at right angles: along the texture, across it, and straight out of the surface. Together they are one turn, and four numbers are enough for that.
2. In a mirrored texture, one arrow points the other way. Note this, and turn the arrow round before you go on.
3. Convert the arrows to a turn. There are four formulas for it. Take the one that does not divide by a number close to zero.
4. A turn stays the same when all its signs are flipped. So the sign is free to say whether the texture was mirrored.
5. Round each number to 16 bits. The last one must not become zero, because zero has no sign.
```

The vertex shader unpacks `N`, `T` and `B` with a few multiplications and additions:

```glsl
void unpackTangentFrame(vec4 q, out vec3 T, out vec3 B, out vec3 N) {
    // q arrives normalized from R16G16B16A16_SNORM; renormalize after vertex interpolation if needed.
    float handedness = (q.w < 0.0) ? -1.0 : 1.0;

    // Column 0 (Tangent) and Column 2 (Normal) of the rotation matrix from q:
    T = vec3(
        1.0 - 2.0 * (q.y * q.y + q.z * q.z),
        2.0 * (q.x * q.y + q.w * q.z),
        2.0 * (q.x * q.z - q.w * q.y)
    );
    N = vec3(
        2.0 * (q.x * q.z + q.w * q.y),
        2.0 * (q.y * q.z - q.w * q.x),
        1.0 - 2.0 * (q.x * q.x + q.y * q.y)
    );
    B = cross(N, T) * handedness;
}
```
```plain
The way back, in the shader: four numbers become three arrows again. The first arrow and the third follow from the turn, and the second stands at right angles to both. The sign of the last number says whether it has to be turned round, for a mirrored texture.
```

> [!TIP] Split the vertices along mirrored UV seams
> Never let one triangle mix corners with a positive and a negative `q.w`, because the values between them mean nothing. Split the vertices along mirrored UV seams, as you already do for the tangents of a normal map. Then `sign(q.w)` is the same in every corner.

---

## Common failure modes

- Never normalizing. Each `q = dq * q` rounds a little, and `||q||` drifts away from `1.0`. `q * v * q*` scales vectors by `||q||^2`. In a float32 test that was off by 0.1 to 0.2% after 60,000 updates and still growing. Normalize after every update.
- Calling `acos(dot)` without a clamp. Two equal unit quaternions can give `dot(a, b) = 1.0000001f` after rounding. `std::acos(1.0000001f)` returns `NaN`, and within one frame it spreads to the whole skeleton.
- Converting every matrix with the same formula. Dividing by `sqrt(1 + trace)` fails when the turn comes close to `180°` (`trace -> -1`), and the tangents become `NaN`. Shepperd's method, used in the code above, picks the largest of four values to divide by.
- Expecting a quaternion to store scale or shear. A unit quaternion ==holds a rotation and nothing else==. Split a transform into `(translation, rotation, scale)` before you convert it.
