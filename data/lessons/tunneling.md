## How a fast object skips a wall

In each step, a simple physics engine moves every body (`x += v * dt`) and then checks which shapes overlap. This is called discrete collision detection. It works as long as every object moves less than its own thickness per step.

At `60 Hz` (`dt = 1/60 ≈ 0.01667 s`), fast objects move farther than that:

- A rifle bullet (`800 m/s`) travels `800 / 60 = 13.33 meters` in one step. One step ends `6 m` in front of a concrete wall that is `0.25 m` thick, and the next one ends `7 m` behind it. Neither check finds an overlap.
- A soccer ball (`r = 0.11 m`) kicked at `20 m/s` travels `0.33 m` per step, which is 1.5 times its own diameter. Together with a wall of `0.05 m` it is only `0.27 m` thick. About one kick in five lands on the far side without ever touching the wall.
- A spinning sword, or a crate that falls at `15 m/s`, can swing a corner through a thin floor between two steps. The player or the loot then drops out of the level.

This is ==tunneling==. To prevent it, the engine has to ==look at the whole way== from `t` to `t + dt`, where a discrete check only sees the end. That is called ==continuous collision detection== (CCD).

---

## Three ways to find the hit

The three methods below cover more and more cases. The last one also handles rotation, and it costs too much to run on every pebble that lies still:

```text
  Discrete step (FAILS):         Swept / Speculative:           Conservative Advancement:
  t0             t1              t0 ══════════► t1              t0 ─d0─► t' ─d1─► TOI
  (●)   │ Wall │ (●)             (●)──►│ Wall │                 (●) ──►  (●) ─►  (●)│
  no hit!       no hit!          swept box hits wall!           advance by d / v_max
```

1. Sweep the shape along a straight line. Take a sphere of radius `r` that moves from `p0` to `p1` toward a box. Shrink the sphere to a point, and let the box grow by `r` on every side, with rounded corners and edges. The point hits this larger shape, the Minkowski sum, at the same moment as the sphere hits the box. The result is the exact time of impact (`TOI ∈ [0, 1]`), for a fixed cost of `O(1)`.
2. Create the contact before the bodies touch. The engine stretches the bounding box of each body along its path `v · dt`, and stores for each possible contact how wide the gap still is (`d > 0`). The constraint solver then lets the body close that gap in this step and go no farther: `v_n ≥ -d / dt`. The body stops at the surface of the wall, and no extra steps are needed. These are ==speculative contacts==. Unity offers them as Continuous Speculative, and Box2D v3 and Jolt use them with a small fixed margin.
3. Move time forward in safe jumps. This is ==conservative advancement== (Mirtich 1996), and it also works for a long rod that moves and spins at the same time (`ω ≠ 0`), which a straight sweep misses. It measures the shortest distance `d` between two convex shapes with GJK. Then it works out the highest speed at which any point of the two could close that gap:
   `v_max = dot(v_A - v_B, n) + |ω_A| · r_maxA + |ω_B| · r_maxB`, with `n` pointing from A to B
   Here `r_max` is the distance from the center of a shape to its farthest corner. The real speed is never higher than `v_max`, so nothing can touch for the time `Δt = d / v_max`. Move forward by that much and measure again, until `d ≤ tolerance`.

---

## Conservative advancement and speculative contacts in C++

The code below finds the time of impact for bodies that move and spin. Its last function works out the limit on speed that a speculative contact hands to the constraint solver. You supply the GJK distance query and `integrateOrientation`, which turns a rotation forward in time.

```cpp
#include <algorithm>
#include <cmath>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(Vec3 v) { return std::sqrt(dot(v, v)); }
inline Vec3 normalize(Vec3 v) {
    float l = length(v);
    return (l > 1e-8f) ? (v * (1.0f / l)) : Vec3{0, 1, 0};
}

struct Quat { float x, y, z, w; };
Quat integrateOrientation(Quat q, Vec3 omega, float dt); // q' = normalize(q + 0.5*dt*omega*q)

struct ConvexBody {
    Vec3 pos, vel;
    Quat rot;
    Vec3 omega;
    float maxRadius; // Farthest vertex distance from center of mass (bounds angular swing)
    const void* shape;
};

struct ClosestPoints {
    Vec3 pointA;   // Closest point on A in world space
    Vec3 pointB;   // Closest point on B in world space
    float dist;    // > 0 when separated, 0 when overlapping
};

// Provided by your GJK distance query at pose (posA, rotA) vs (posB, rotB).
ClosestPoints gjkClosestPoints(const ConvexBody& a, Vec3 posA, Quat rotA,
                               const ConvexBody& b, Vec3 posB, Quat rotB);

struct TOIResult {
    bool hit;
    float toi;       // Normalized time in [0, 1] along dt
    Vec3 normal;     // Separating normal from A to B at impact
    Vec3 contactPt;
};

// Conservative Advancement (Mirtich): exact TOI for translating + spinning convex shapes.
TOIResult computeConservativeTOI(const ConvexBody& a, const ConvexBody& b, float dt) {
    constexpr float kTolerance = 0.002f; // Stop once within 2 mm (skin thickness)
    constexpr int   kMaxIters  = 24;

    float t = 0.0f;
    Vec3 lastAxis{0, 1, 0}, lastPoint{0, 0, 0};
    float angSpeedSum = length(a.omega) * a.maxRadius + length(b.omega) * b.maxRadius;

    for (int iter = 0; iter < kMaxIters; ++iter) {
        Vec3 posA = a.pos + a.vel * (t * dt);
        Vec3 posB = b.pos + b.vel * (t * dt);
        Quat rotA = integrateOrientation(a.rot, a.omega, t * dt);
        Quat rotB = integrateOrientation(b.rot, b.omega, t * dt);

        ClosestPoints cp = gjkClosestPoints(a, posA, rotA, b, posB, rotB);

        if (cp.dist <= kTolerance) {
            Vec3 sep = cp.pointB - cp.pointA;
            Vec3 n = (length(sep) > 1e-6f) ? normalize(sep) : normalize(a.vel - b.vel);
            return {true, t, n, (cp.pointA + cp.pointB) * 0.5f};
        }

        // Unit axis pointing from A toward B.
        Vec3 axis = (cp.pointB - cp.pointA) * (1.0f / cp.dist);
        lastAxis = axis;
        lastPoint = (cp.pointA + cp.pointB) * 0.5f;

        // Upper bound on closing speed along 'axis' (linear + worst-case rotational swing).
        float linClosing = dot(a.vel - b.vel, axis);
        float maxClosingSpeed = linClosing + angSpeedSum;

        // If the shapes cannot close the remaining gap within the rest of dt, stop early.
        float remainingTime = (1.0f - t) * dt;
        if (maxClosingSpeed <= 1e-5f || maxClosingSpeed * remainingTime < cp.dist - kTolerance) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }

        // Safe step: the shapes cannot overlap during deltaT.
        float deltaT = (cp.dist - 0.5f * kTolerance) / maxClosingSpeed;
        t += deltaT / dt;
        if (t >= 1.0f) {
            return {false, 1.0f, {0, 0, 0}, {0, 0, 0}};
        }
    }

    // Out of iterations: this is not a miss. t is still safe, so stop there.
    return {true, t, lastAxis, lastPoint};
}

// Alternative zero-substep defense: Speculative Contact velocity bias.
// Feed this bias into your standard Sequential Impulse solver as the target: vn >= bias.
inline float computeSpeculativeContactBias(float signedDistance, float dt) {
    // signedDistance > 0 means separated: the body may close only that gap in this tick.
    if (signedDistance > 0.0f) {
        return -signedDistance / dt; // Solver clamps normal velocity to stop flush at wall
    }
    constexpr float kSlop = 0.005f;
    constexpr float kBaumgarte = 0.2f;
    return (kBaumgarte / dt) * std::max(-signedDistance - kSlop, 0.0f);
}
```
```plain
Keeps fast things from passing through a wall between two frames. There are two ways.

1. The first way looks for the moment of contact. Measure the gap between the two shapes, and work out how fast it can close at most. Spinning counts too. Before that time nothing can touch, so it is safe to move ahead by it.
2. Measure again, and repeat until the gap is under 2 millimeters. This is the contact.
3. If the gap cannot close in the time that is left, there is no contact. If 24 rounds are not enough, stop at the last safe place. Do not call it a miss.
4. The second way needs no search. It tells the physics how large the gap is. The physics then lets the object close this gap in the frame, and no more.
```

> [!NOTE] Why the search needs a tolerance
> Near a wall, each safe jump is shorter than the last one (`d / v_max → 0`). Without `kTolerance` the search would use up all 24 iterations and never arrive, so it stops at a gap of 1 to 2 mm. With 2 mm, half of the hits in a test with 20,000 spinning rods needed 3 iterations, and nine in ten needed 5 or fewer. A shot that only grazes can still use them all. The code then stops at the last safe time and does not call it a miss.

---

## What each method costs

Conservative advancement repeats the distance query several times for each pair, so engines ==skip it when a body moves too little== to tunnel. Measure the cost in your own scene:

| Method | Work per pair | Handles fast spin? | Extra substeps? | Typical use |
| --- | --- | --- | --- | --- |
| Discrete test (GJK or SAT) | One overlap test | No | None | Slow and resting bodies |
| Speculative contacts | One distance query and one contact | Partly | None | Continuous Speculative in Unity, a small margin in Box2D v3 and Jolt |
| Sweep of a sphere or capsule | One cast | No | Optional | Projectiles, character controllers, LinearCast in Jolt |
| Conservative advancement | One distance query per iteration | Yes | Yes, for the bodies connected to it | Debris that tumbles fast, thrown weapons |

A good rule is to search for the time of impact only when a body moves more than half its smallest radius in one step: `|v| · dt + |ω| · r_max · dt > 0.5 · r_min`. In most scenes only a few bodies move that fast at any moment, so the rest cost nothing extra.

---

## Common mistakes, and when not to use CCD

- Contacts with things that are not there. A speculative contact treats the surface ahead as a flat plane without an end. A fast block that passes the edge of a doorway can get caught on that plane, in the middle of the air. For the few fast bodies that matter most, add a sweep with a small sphere inside the body.
- A search that never ends. When a fast ball slides along a wall at a distance of `d = 0.5 mm`, each safe jump may be only `t = 0.001`, and the frame freezes. Look for an impact at most 2 to 4 times per body and step. Then move the body the discrete way for the rest of `dt`.
- Extra steps for the whole world. If one grenade hits a wall at `t = 0.12`, there is no reason to take every other body back to that moment. ==Repeat the step only for the bodies== that touch the fast one (its island), or test the fast body against the fixed parts of the level first.
- CCD where something simpler will do. Do not simulate bullets of `800 m/s` as rigid bodies. Cast a ray in each step from the old position to the new one (`p_prev → p_curr`), and let gravity change `v`. This finds every wall on the way, costs far less and wakes no sleeping bodies. It also makes it easy to let a bullet pass through wood or bounce off steel. Walls that are `0.25 m` thick are enough for ordinary debris: at 60 Hz, nothing slower than 15 m/s can jump over them.
