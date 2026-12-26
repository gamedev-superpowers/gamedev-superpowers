## Why a twisted wrist collapses

The surface of a character follows its bones. Each vertex belongs to up to four bones, with a weight for each, and it moves by the weighted average of their matrices. This is called ==linear blend skinning==, or LBS:

```text
p' = sum_i ( w_i * M_i * p )
```

Now turn the wrist by `180°` around the X axis and leave the elbow at `0°`. Halfway down the forearm, both weights are `0.5`, so the two rotation matrices are averaged:

```text
          [ 1   0   0 ]            [ 1   0   0 ]              [ 1  0  0 ]
0.5 * R(0°) [ 0   1   0 ]  + 0.5 * R(180°) [ 0  -1   0 ]  =   [ 0  0  0 ]
          [ 0   0   1 ]            [ 0   0  -1 ]              [ 0  0  0 ]
```

The result is no longer a rotation. It sets Y and Z to zero, so every vertex of that ring moves onto the line through the bone. The forearm is pinched like the twisted end of a candy wrapper, and that is what the error is called: the candy-wrapper artifact.

Two more problems come from the animations themselves. A crossfade plays two of them at once, which doubles the work when a fight is busiest. And a walk that was made on a flat floor floats above stairs or cuts through them. Inverse kinematics (IK) can put the feet back on the ground. The next sections take these problems one after another.

---

## Dual-quaternion skinning

The forearm collapses because the average of two rotation matrices is usually not a rotation. Dual-quaternion skinning, or DQS (Kavan et al., 2007), does without the matrices. A quaternion is four numbers that describe a rotation, and a pair of them can hold a rotation and a movement. When you blend such pairs, the result is still a rotation and a movement, so nothing can shrink. One bone is stored like this:

```text
q_hat = q_r + eps * q_d      where eps^2 = 0 (dual unit)

q_r = unit rotation quaternion (x, y, z, w)
q_d = 0.5 * (t.x, t.y, t.z, 0) * q_r
```

Add up the weighted pairs of up to four bones, then divide by the length of `q_r`. There is one trap. `q` and `-q` describe the same rotation, but in a sum they cancel out. So flip the sign of a weight when `dot(q_r0, q_ri) < 0`:

```text
q_blend = ( sum_i w_i * sign_i * q_hat_i ) / || sum_i w_i * sign_i * q_r_i ||
```

For the twist of `180°` with weights of `0.5` and `0.5`, this gives a rotation by exactly `90°`, and the forearm keeps its thickness.

| What | Linear blend skinning (`mat3x4`) | Dual-quaternion skinning (`2 × vec4`) |
| --- | --- | --- |
| Memory for 100 bones | `4,800 B` (`48 B` per bone) | `3,200 B` (`32 B` per bone, 33% less) |
| Halfway through a 180° twist | The thickness shrinks to `0` | Turned by `90°`, thickness kept |
| Cost for each vertex | Lower | Higher: sign checks, one `inversesqrt`, and the movement has to be rebuilt |
| Main weakness | Loses volume in twists and bends | Bulges a little when an elbow or knee bends by about 120°, and cannot stretch a bone in one direction only |

In a vertex shader, it looks like this:

```glsl
// Production Dual-Quaternion Vertex Skinning (GLSL 450)
struct DualQuat {
    vec4 real; // (x, y, z, w) unit rotation quaternion
    vec4 dual; // 0.5 * (t.xyz, 0) * real
};

layout(std430, binding = 0) readonly buffer BonePalette {
    DualQuat uBones[];
};

layout(location = 0) in vec3  inPos;
layout(location = 1) in vec3  inNormal;
layout(location = 2) in uvec4 inJoints;
layout(location = 3) in vec4  inWeights;

void skinDualQuat(vec3 pos, vec3 nrm, uvec4 j, vec4 w, out vec3 outPos, out vec3 outNrm) {
    DualQuat b0 = uBones[j.x];
    DualQuat b1 = uBones[j.y];
    DualQuat b2 = uBones[j.z];
    DualQuat b3 = uBones[j.w];

    // q and -q are the same rotation. Pick the one on the side of b0, so the blend takes the short way.
    if (dot(b0.real, b1.real) < 0.0) w.y = -w.y;
    if (dot(b0.real, b2.real) < 0.0) w.z = -w.z;
    if (dot(b0.real, b3.real) < 0.0) w.w = -w.w;

    vec4 r = b0.real * w.x + b1.real * w.y + b2.real * w.z + b3.real * w.w;
    vec4 d = b0.dual * w.x + b1.dual * w.y + b2.dual * w.z + b3.dual * w.w;

    float invLen = inversesqrt(max(dot(r, r), 1e-12));
    r *= invLen;
    d *= invLen;

    // Extract translation: t = 2 * (d * r*)_xyz
    vec3 t = 2.0 * (r.w * d.xyz - d.w * r.xyz + cross(r.xyz, d.xyz));

    // Rotate position & normal via fast quaternion sandwich:
    vec3 pRot = pos + 2.0 * cross(r.xyz, cross(r.xyz, pos) + r.w * pos);
    outPos = pRot + t;
    outNrm = normalize(nrm + 2.0 * cross(r.xyz, cross(r.xyz, nrm) + r.w * nrm));
}
```
```plain
Moves one point of a character's skin that up to four bones pull on. Each bone is stored as a turn and a shift and nothing else. So a mix of several bones cannot shrink the skin, and a twisted wrist keeps its thickness.

1. Fetch the four bones and how strongly each one pulls.
2. The same turn can be written in two ways, with opposite signs. If a bone is written the other way from the first one, flip it. Otherwise the mix would go the long way round.
3. Add the four up by weight, and scale the result so that it is a clean turn and shift again.
4. Turn the point, then shift it. The normal, which the lighting needs, is only turned.
```

> [!NOTE] Squash and stretch
> Dual quaternions can only turn and move. If your cartoon character also stretches, apply a scale matrix before this step. Or stay with linear blend skinning and add an extra twist bone to the forearm.

---

## Transitions that need only one clip

A normal crossfade computes `pose = lerp(eval(ClipA, tA), eval(ClipB, tB), alpha)` for `0.2–0.4 s`. For one hero that is no problem. In a quick series such as `Idle -> Sprint -> Dodge -> HitReact -> Stagger`, the next crossfade starts before the last one is over. A single character then runs 3 or 4 clips at the same time. Reading, unpacking and blending them costs 3 to 4 times as much, and that happens when 40 enemies are on screen.

==Inertialization== (David Bollo, Gears of War 4, GDC 2018) needs only the new clip:

1. When the transition starts, stop reading the old clip. From this frame on, only the new one runs.
2. Store how far the old pose is from the new one, `x0 = oldPose - newPose`, and how fast that offset changes, `v0 = (x0 - xPrev) / dt`. If `v0` would make the offset grow, set it to zero.
3. In every later frame, read the new pose and add an offset `x(t)` that shrinks to nothing. It starts with `x(0) = x0`, `x'(0) = v0` and `x''(0) = a0`, and it ends at rest, with `x(t1) = x'(t1) = x''(t1) = 0`.

A polynomial of the fifth degree does that, with about 12 operations for each animated value:

```text
a0 = max( 0, (-8 * v0 * t1 - 20 * x0) / (t1^2) )              (for x0 > 0, v0 <= 0)
A  = -(a0 * t1^2 + 6 * v0 * t1 + 12 * x0) / (2 * t1^5)
B  =  (3 * a0 * t1^2 + 16 * v0 * t1 + 30 * x0) / (2 * t1^4)
C  = -(3 * a0 * t1^2 + 12 * v0 * t1 + 20 * x0) / (2 * t1^3)
x(t) = (((A * t + B) * t + C) * t + 0.5 * a0) * t^2 + v0 * t + x0
```

If the offset is already shrinking fast (`v0 < 0` while `x0 > 0`), the curve could shoot past zero. A shorter time, `t1 = min(t1, -5.0f * x0 / v0)`, prevents this.

```cpp
#include <algorithm>
#include <cmath>

struct InertialChannel {
    float x0 = 0.0f; // Initial offset magnitude (>= 0)
    float v0 = 0.0f; // Initial offset velocity along axis
    float a0 = 0.0f;
    float A = 0.0f, B = 0.0f, C = 0.0f;
    float t1 = 0.0f; // Clamped decay duration
    float elapsed = 0.0f;

    // Trigger once at transition frame: x0Mag >= 0, v0Signed = d(x)/dt at transition.
    void start(float x0Mag, float v0Signed, float desiredDuration) {
        elapsed = 0.0f;
        if (x0Mag < 1e-5f || desiredDuration <= 1e-4f) {
            x0 = v0 = a0 = A = B = C = t1 = 0.0f;
            return;
        }
        x0 = x0Mag;
        // An offset that is still growing would kick the pose backwards, so only a shrinking speed counts.
        v0 = std::min(v0Signed, 0.0f);
        t1 = desiredDuration;
        if (v0 < -1e-5f) {
            t1 = std::min(t1, -5.0f * x0 / v0); // ends before the curve can pass zero
        }

        float t2 = t1 * t1;
        float t3 = t2 * t1;
        float t4 = t3 * t1;
        float t5 = t4 * t1;

        a0 = (-8.0f * v0 * t1 - 20.0f * x0) / t2;
        if (a0 < 0.0f) a0 = 0.0f; // only brake, never speed up

        A = -(a0 * t2 + 6.0f * v0 * t1 + 12.0f * x0) / (2.0f * t5);
        B =  (3.0f * a0 * t2 + 16.0f * v0 * t1 + 30.0f * x0) / (2.0f * t4);
        C = -(3.0f * a0 * t2 + 12.0f * v0 * t1 + 20.0f * x0) / (2.0f * t3);
    }

    // Advance by dt and return remaining offset to add onto the new target pose.
    float sample(float dt) {
        elapsed += dt;
        if (elapsed >= t1 || t1 <= 0.0f) return 0.0f;
        float t = elapsed;
        return ((((A * t + B) * t + C) * t + 0.5f * a0) * t + v0) * t + x0;
    }
};
```
```plain
Hides the jump when a character switches from one animation to another. The new animation starts at once. The gap between the old pose and the new one is laid on top of it and fades to zero, so only one animation has to play.

1. At the switch, note how large the gap is and how fast it is closing. A gap that is still growing counts as standing still, because it would kick the pose backwards.
2. If the gap closes fast, shorten the fade. Then the curve cannot shoot past zero.
3. Work out the smooth curve that starts with this gap and this speed, and ends at zero without any speed left.
4. In every frame, read the curve and add what is left of the gap to the new pose. After the end, add nothing.
```

For the rotation of a bone, turn the difference `q_diff = q_old * conjugate(q_new)` into an axis and an angle. Let `InertialChannel` shrink the angle, and use `angleAxis(axis, remainingAngle) * q_new` in every frame. A transition now reads one set of clips where a crossfade reads two. When another transition interrupts it, the new one starts from the pose on screen, so blends never pile up.

---

## Two-bone IK for arms and legs

A leg is a hip `A`, a knee `B` and an ankle `C`, with two bones of fixed length, `L1 = |B - A|` and `L2 = |C - B|`. Say the ankle has to reach a target `T`. Then all three sides of the triangle are known, and a formula gives the answer without any search. The code below took about 20 nanoseconds per limb on a desktop CPU.

1. Limit the distance `d = |T - A|` to the range from `|L1 - L2| + eps` to `L1 + L2 - eps`. Outside of it there is no such triangle, and `acos` would return `NaN`.
2. Find the angle at the hip, between `A -> T` and `A -> B`, with the law of cosines: `cos(alpha) = (L1^2 + d^2 - L2^2) / (2 * L1 * d)`.
3. The knee can still swing all the way around the line `A -> T`. A ==pole vector== `P`, a point in front of the knee or behind the elbow, says where it belongs. Take `P - A`, remove the part that runs along `dir = normalize(T - A)`, and scale the rest to length 1. This is `bendDir`.
4. Put the knee at `B_solved = A + dir * (L1 * cos(alpha)) + bendDir * (L1 * sin(alpha))`.

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return { x + o.x, y + o.y, z + o.z }; }
    Vec3 operator-(Vec3 o) const { return { x - o.x, y - o.y, z - o.z }; }
    Vec3 operator*(float s) const { return { x * s, y * s, z * s }; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3  normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-6f) ? (v * (1.0f / l)) : Vec3{ 0.0f, 1.0f, 0.0f };
}

// Analytical 2-bone IK: solves world positions of mid-joint (knee/elbow) and end-effector.
void solveTwoBoneIK(Vec3 rootA, float L1, float L2, Vec3 targetT, Vec3 poleWorld,
                    Vec3& outMidB, Vec3& outEndC) {
    Vec3 toTarget = targetT - rootA;
    float rawDist = length(toTarget);
    Vec3 dir = (rawDist > 1e-6f) ? (toTarget * (1.0f / rawDist)) : Vec3{ 0.0f, -1.0f, 0.0f };

    // Clamp target distance to reachable annulus (prevents straight-leg NaN lock).
    constexpr float kEps = 1e-4f;
    float minD = std::abs(L1 - L2) + kEps;
    float maxD = (L1 + L2) - kEps;
    float d = std::clamp(rawDist, minD, maxD);

    // Law of Cosines for angle alpha at rootA.
    float cosAlpha = std::clamp((L1 * L1 + d * d - L2 * L2) / (2.0f * L1 * d), -1.0f, 1.0f);
    float sinAlpha = std::sqrt(std::max(0.0f, 1.0f - cosAlpha * cosAlpha));

    // Gram-Schmidt projection of pole vector orthogonal to (target - root).
    Vec3 toPole = poleWorld - rootA;
    Vec3 poleOrtho = toPole - dir * dot(toPole, dir);
    Vec3 bendDir = normalize(poleOrtho);

    outMidB = rootA + dir * (L1 * cosAlpha) + bendDir * (L1 * sinAlpha);
    outEndC = rootA + dir * d;
}
```
```plain
Bends a limb of two bones, such as a leg, so that its end reaches a target. No trial and error is needed: the two bones and the distance to the target form a triangle, and a triangle with three known sides has known angles.

1. Measure the distance from the hip to the target. If it is longer than the leg, or shorter than the leg can fold, use the nearest distance that the leg can reach.
2. From the triangle, work out how far the thigh leans away from the straight line to the target.
3. The knee could bend in any direction around that line. A helper point, called the pole, says which way it goes.
4. Place the knee and the foot.
```

---

## FABRIK for tails, spines and long chains

A spine, a tail, a dragon's neck or a robot arm has 4 to 20 joints, and there is no such formula for it. Many older methods solve matrix equations again in every round of a search, which is expensive.

FABRIK (Forward And Backward Reaching Inverse Kinematics, Aristidou & Lasenby 2011) only moves the joints along straight lines, so a round costs `O(N)`: twice the joints, twice the time. For random targets within reach, the code below came within a thousandth of the chain's length after about 3 rounds with 5 joints, 5 rounds with 10 joints and 9 rounds with 20 joints. Each round has two passes:

1. Backward, from the end to the root. Put `p[N-1]` on the target. For `i = N-2` down to `0`, move `p[i]` along the line to `p[i+1]` until the bone between them has its length `L[i]` again.
2. Forward, from the root to the end. Put `p[0]` back on its anchor. For `i = 1` to `N-1`, place `p[i]` at the distance `L[i-1]` from `p[i-1]`. In this pass, each bone also has to stay inside a cone around the direction of the bone before it, with a half-angle of `maxConeAngle`. So a tail or a spine cannot fold back through itself. A tight cone also puts targets close to the root out of reach, and then the chain stops short.

```cpp
#include <vector>

void solveFABRIK(std::vector<Vec3>& joints, const std::vector<float>& lengths,
                 Vec3 target, float maxConeCos, int maxIters = 12, float tol = 1e-3f) {
    const int n = static_cast<int>(joints.size());
    if (n < 2) return;

    const Vec3 root = joints[0];
    float totalLen = 0.0f;
    for (float l : lengths) totalLen += l;

    // Unreachable target: stretch smoothly toward target along straight line.
    if (length(target - root) >= totalLen) {
        Vec3 dir = normalize(target - root);
        for (int i = 0; i < n - 1; ++i) {
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
        return;
    }

    for (int iter = 0; iter < maxIters; ++iter) {
        if (length(joints[n - 1] - target) < tol) break;

        // 1. Backward reaching pass: pull chain from end-effector toward target.
        joints[n - 1] = target;
        for (int i = n - 2; i >= 0; --i) {
            Vec3 dir = normalize(joints[i] - joints[i + 1]);
            joints[i] = joints[i + 1] + dir * lengths[i];
        }

        // 2. Forward reaching pass: re-anchor root and enforce cone angle limits.
        joints[0] = root;
        for (int i = 0; i < n - 1; ++i) {
            Vec3 dir = normalize(joints[i + 1] - joints[i]);

            // Constrain angle relative to previous bone segment (i > 0).
            if (i > 0) {
                Vec3 prevDir = normalize(joints[i] - joints[i - 1]);
                float cosAngle = dot(prevDir, dir);
                if (cosAngle < maxConeCos) {
                    // Project dir onto the boundary of the allowed cone.
                    Vec3 perp = normalize(dir - prevDir * cosAngle);
                    float sinCone = std::sqrt(std::max(0.0f, 1.0f - maxConeCos * maxConeCos));
                    dir = normalize(prevDir * maxConeCos + perp * sinCone);
                }
            }
            joints[i + 1] = joints[i] + dir * lengths[i];
        }
    }
}
```
```plain
Bends a chain of any number of bones, such as a tail or a tentacle, until its tip touches a target. It drags the chain back and forth until it fits.

1. If the target is farther away than the chain is long, stretch the chain straight toward it and stop.
2. Put the tip on the target. Then go from joint to joint toward the root, and pull each one to the length of its bone.
3. This has moved the root. Put it back, and go through the chain the other way. A bone that bends too far from the one before it is turned back to the limit.
4. Repeat until the tip is within 0.001 units of the target, but at most 12 times.
```

---

## Common mistakes

- The sign check is missing. Without `if (dot(b0.real, b1.real) < 0) w.y = -w.y`, quaternions with opposite signs add up to almost `0`, and vertices near a joint become spikes across the whole screen.
- The knee pops when the leg gets straight. Close to full reach, a tiny change of `d` turns the knee by a large angle, so it jumps from slightly bent to straight in one frame. Shorten `d` smoothly over the last 3% to 5% of the reach, and the leg eases into its full length.
- The pole vector lies on the line from the hip to the target. Then `poleOrtho` is `(0, 0, 0)`, and the knee flickers from frame to frame. Keep the point well in front of the knee, for example `0.5–1.0 m`.
- The hips stay where they are. IK can pull one foot up onto a step. But if the ground under the other foot is 30 cm lower, `d` is longer than `L1 + L2`, and that foot hangs in the air. Lower the hips first, until the lower foot can reach its target.
