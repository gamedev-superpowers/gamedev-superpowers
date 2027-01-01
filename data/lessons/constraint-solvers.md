## Why springs cannot hold up a stack

When two bodies overlap, the simplest repair is a spring that pushes them apart: `F = k · d - c · v_n`. Here `d` is how deep they overlap and `v_n` how fast they separate, while `k` sets the stiffness and `c` the damping. This is called a penalty spring. It takes three lines of code, and ==it only works for soft things==.

Take a stack of ten crates of `100 kg`. Together they have a mass of `1,000 kg`, so `9,810 N` press on the lowest contact. Suppose the lowest crate may sink into the floor by `1 mm` (`0.001 m`) at most:

- The spring needs a stiffness of `k = F / d = 9,810 / 0.001 ≈ 9.81 × 10⁶ N/m`.
- One crate of `100 kg` on that spring swings with `ω = √(k / m) = √(9.81 × 10⁴) ≈ 313 rad/s`.
- Semi-implicit Euler, the usual way to move bodies, only stays stable while `ω · h < 2`. At 60 Hz (`h = 1/60 s`) this value is `313 / 60 ≈ 5.22`, more than 2.6 times the limit, so the spring adds energy in every step until the stack explodes.

To keep that one spring stable, the step has to be shorter than `0.006 s`, which takes at least 3 substeps per frame. For a crate of 10 kg it takes about 3 times as many again. The other way out is a softer spring. With `k ≈ 3 × 10⁵ N/m` the whole stack is stable at 60 Hz, but the lowest crate sinks `3.3 cm` into the floor.

Box2D, Jolt, PhysX and Bullet use a ==constraint solver== for this. No stiffness has to be guessed. The solver looks for the push that each contact or joint needs in this step, so that the bodies no longer move into each other afterwards. That push is an impulse, written `λ`.

---

## How sequential impulses work

Every contact and every joint is a rule, called a constraint. For a contact the rule is `C(x) ≥ 0`: the gap may not go below zero. For a joint it is `C(x) = 0`: the two ends stay together. A rule for speeds follows from it. For a contact this is `J · v ≥ 0`: where the bodies touch, they may not move toward each other. `J`, the Jacobian, holds the direction of the contact and how much a push there turns each body (`r × n`).

With `M` contacts at the same time, one push changes what the others need:

```text
  J · M⁻¹ · Jᵀ · λ  =  -(J · v_free + b)      subject to:  λ_min ≤ λ ≤ λ_max

  Global matrix A = J M⁻¹ Jᵀ is sparse and coupled across touching bodies:

      [ Crate 3 ]
      ─── λ₂ ────   ← impulse λ₂ changes Crate 2's velocity...
      [ Crate 2 ]
      ─── λ₁ ────   ← ...which invalidates Crate 1's velocity at λ₁!
      [ Crate 1 ]
      ─── λ₀ ────
      ═══ Floor ═
```

In the formula, `M⁻¹` stands for the inverse masses and has nothing to do with the number of contacts. `b` is a small correction that is explained below. The limits on `λ` say what a contact can do: it can push and never pull, so its lower limit is 0.

An exact solution of all rules together costs `O(M³)` in the general case, so twice the contacts take eight times as long. ==Sequential impulses== are cheaper. The solver works out the impulse for one contact, applies it to both bodies right away and goes on to the next. It visits all contacts 4 to 10 times per step, and the pushes travel up and down the stack. In mathematics the method is known as projected Gauss-Seidel, or PGS.

Three details make it work in a game:

1. ==Limit the total impulse, and never a single correction==. The first pass may push too hard (`λ = +12`) before a neighbor pushes back. The third pass must be free to take some of that away (`Δλ = -3`, which leaves `λ = +9`), as long as the total does not go below 0. If each correction has to be positive, the extra push stays and the stack shakes.
2. Begin with the last answer, which is called ==warm starting==. Store the final `λ` of each contact and apply it at the start of the next frame. An ID made from the corners and edges that touch tells the solver which contact is which. A resting stack barely changes, so the stored `λ` is almost right. In a test with ten 1 m crates at 60 Hz, 8 passes with stored impulses left 2.6 mm of overlap. Without them, 8 passes left 18 mm and even 40 left 6.6 mm.
3. Repair the overlap that is already there. A rule about speed cannot do that. The simplest repair adds a little speed, `b = -(β / h) · max(d - slop, 0)`. In each step it takes away the share `β` of the overlap, and it ignores overlap up to a small depth, the slop. This is known as Baumgarte stabilization. After a hard hit, the added speed can look like a bounce. Some engines therefore keep it apart and use it only to move the bodies (split impulses). XPBD goes another way and corrects positions directly, with a softness of `α̃ = α / h²` in each substep.

---

## A 3D contact solver with friction

The code below solves contacts between rigid bodies in 3D. It takes rotation into account, uses warm starting and limits the total impulse. Its friction grows with how hard the surfaces are pressed together (Coulomb friction). The contacts themselves come from your collision detection.

```cpp
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct Vec3 {
    float x, y, z;
    Vec3 operator+(Vec3 o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(Vec3 o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    Vec3& operator+=(Vec3 o) { x += o.x; y += o.y; z += o.z; return *this; }
    Vec3& operator-=(Vec3 o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
};

inline float dot(Vec3 a, Vec3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline Vec3 cross(Vec3 a, Vec3 b) {
    return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}

struct Mat3 {
    float m[3][3]; // Row-major world-space inverse inertia tensor
    Vec3 operator*(Vec3 v) const {
        return {
            m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
            m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
            m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z
        };
    }
};

struct Body {
    Vec3 pos, vel, omega;
    float invMass;   // 0.0f for static bodies
    Mat3 invInertia; // Zero matrix for static bodies
};

struct ContactConstraint {
    uint32_t bodyA, bodyB;
    Vec3 rA, rB;           // Contact point relative to body centers of mass
    Vec3 normal;           // Unit normal pointing from A to B
    Vec3 tangent1, tangent2;
    float penetration;     // Positive when overlapping
    float friction;        // Combined Coulomb mu (e.g. sqrt(muA * muB))
    float restitution;     // Bounce [0, 1]

    // Precomputed once per step (invariant across solver iterations)
    float normalMass;
    float tangentMass1, tangentMass2;
    float bias;

    // Warm-start cache persisted across frames by contact feature ID
    float normalImpulse = 0.0f;
    float tangentImpulse1 = 0.0f;
    float tangentImpulse2 = 0.0f;
};

static float computeEffectiveMass(const Body& a, const Body& b, Vec3 rA, Vec3 rB, Vec3 axis) {
    Vec3 rnA = cross(rA, axis);
    Vec3 rnB = cross(rB, axis);
    float k = a.invMass + b.invMass
            + dot(rnA, a.invInertia * rnA)
            + dot(rnB, b.invInertia * rnB);
    return (k > 1e-8f) ? (1.0f / k) : 0.0f;
}

static void applyImpulse(Body& a, Body& b, Vec3 rA, Vec3 rB, Vec3 impulse) {
    a.vel   -= impulse * a.invMass;
    a.omega -= a.invInertia * cross(rA, impulse);
    b.vel   += impulse * b.invMass;
    b.omega += b.invInertia * cross(rB, impulse);
}

void prepareAndWarmStart(std::vector<Body>& bodies,
                         std::vector<ContactConstraint>& contacts,
                         float dt) {
    constexpr float kSlop = 0.005f;       // 5 mm allowed overlap prevents micro-jitter
    constexpr float kBaumgarte = 0.2f;    // Recover 20% of penetration per step
    constexpr float kBounceThresh = 1.0f; // m/s below which resting contacts don't bounce

    // First pass: read the speeds before any cached impulse changes them.
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];

        c.normalMass   = computeEffectiveMass(a, b, c.rA, c.rB, c.normal);
        c.tangentMass1 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent1);
        c.tangentMass2 = computeEffectiveMass(a, b, c.rA, c.rB, c.tangent2);

        Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
        float vn = dot(vRel, c.normal);

        float posBias = (kBaumgarte / dt) * std::max(c.penetration - kSlop, 0.0f);
        float bounce  = (vn < -kBounceThresh) ? (-c.restitution * vn) : 0.0f;
        c.bias = posBias + bounce;
    }

    // Second pass: apply last frame's impulses to start near the solution.
    for (auto& c : contacts) {
        Body& a = bodies[c.bodyA];
        Body& b = bodies[c.bodyB];
        Vec3 warm = c.normal * c.normalImpulse
                  + c.tangent1 * c.tangentImpulse1
                  + c.tangent2 * c.tangentImpulse2;
        applyImpulse(a, b, c.rA, c.rB, warm);
    }
}

void solveVelocityConstraints(std::vector<Body>& bodies,
                              std::vector<ContactConstraint>& contacts,
                              int iterations) {
    for (int iter = 0; iter < iterations; ++iter) {
        for (auto& c : contacts) {
            Body& a = bodies[c.bodyA];
            Body& b = bodies[c.bodyB];

            // 1. Solve friction along both tangent axes first (clamped to Coulomb cone).
            float maxFriction = c.friction * c.normalImpulse;
            Vec3 vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));

            float dT1 = -dot(vRel, c.tangent1) * c.tangentMass1;
            float oldT1 = c.tangentImpulse1;
            c.tangentImpulse1 = std::clamp(oldT1 + dT1, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent1 * (c.tangentImpulse1 - oldT1));

            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float dT2 = -dot(vRel, c.tangent2) * c.tangentMass2;
            float oldT2 = c.tangentImpulse2;
            c.tangentImpulse2 = std::clamp(oldT2 + dT2, -maxFriction, maxFriction);
            applyImpulse(a, b, c.rA, c.rB, c.tangent2 * (c.tangentImpulse2 - oldT2));

            // 2. Solve non-penetration along contact normal (accumulated impulse >= 0).
            vRel = (b.vel + cross(b.omega, c.rB)) - (a.vel + cross(a.omega, c.rA));
            float vn = dot(vRel, c.normal);
            float dN = (-vn + c.bias) * c.normalMass;

            float oldN = c.normalImpulse;
            c.normalImpulse = std::max(oldN + dN, 0.0f);
            applyImpulse(a, b, c.rA, c.rB, c.normal * (c.normalImpulse - oldN));
        }
    }
}
```
```plain
Keeps objects from sinking into each other, and lets them bounce and rub. It runs after the physics has found all the points where two objects touch.

1. For each point, work out how hard it is to move the two objects there. This depends on their weight, and on how easily they turn.
2. Set the goal. The objects should not come closer. If they overlap by more than 5 mm, they should also part a little. If they meet at more than 1 meter per second, they should bounce.
3. Begin with the pushes of the last frame. In a pile that stands still, they are almost right already.
4. Go from point to point and correct the push. Each correction disturbs the neighbors, so go round several times.
5. Friction can hold only as much as the objects are pressed together. And a contact can only push, never pull.
```

> [!TIP] Substeps help more than extra passes
> All passes of a step work with the lever arms `rA` and `rB` from its start. Substeps work them out again. Gravity also moves a body much less in a short step: the distance shrinks with the square of `dt`. In the paper that named the idea, a cloth took 12.4 ms per frame with 30 iterations and 13.5 ms with 30 substeps of one iteration, and the second stretched far less. Box2D v3 and XPBD use substeps for this reason. See [Small Steps in Physics Simulation](https://mmacklin.com/smallsteps.pdf).

---

## What each solver costs

One contact takes 108 bytes in the code above, so `1,000` contact points need about 108 KB and fit in the L2 cache of a desktop CPU. For a measured time, the author of Box2D ran a pyramid of 5,050 boxes with 14,950 touching pairs on an AMD 7950X with four worker threads. A step took 0.90 ms with AVX2, instructions that work on eight numbers at once, and 1.91 ms without them. See [SIMD Matters](https://box2d.org/posts/2024/08/simd-matters/).

In the table, `M` is the number of contacts, `N` the number of bodies, `k` the number of passes and `s` the number of substeps. The mass ratio compares a heavy body with the light one it rests on.

| Solver family | Cost per step | Mass-ratio limit | Typical settings | Used in |
| --- | --- | --- | --- | --- |
| Penalty springs | `O(M)` | Set by the step, not by the solver | Many substeps, more for stiffer springs | Soft cushions, wheels |
| Sequential impulses (PGS) | `O(k · M)` | Good up to about 10:1 | 6 position and 1 velocity iteration in Unity, 10 velocity and 2 position steps in Godot's Jolt | Box2D v2, Bullet, Jolt, PhysX |
| PGS with substeps, TGS, XPBD | `O(s · k · M)` | Better than PGS at the same cost, still not unlimited | 4 substeps in Box2D v3 | Box2D v3, PhysX TGS |
| Direct solvers, Featherstone (ABA) | `O(N)` for bodies linked in a tree, `O(M³)` in general | Exact, so no limit from the solver | One pass | Robots, ragdolls, vehicles |

To see the mass ratio at work, a 5 kg crate was put under a heavier one at 60 Hz. Under 50 kg, 8 iterations left 2.4 mm of overlap and 4 substeps of 2 iterations left 0.8 mm. Under 100 kg it was 4.1 mm and 1.7 mm. Under 500 kg both failed: the light crate was crushed or thrown out.

==How the data lies in memory matters more here== than the arithmetic. The inner loop reads `bodies[c.bodyA]` and `bodies[c.bodyB]` all the time. A `Body` that also holds transforms, mesh pointers and collision flags takes `256+ bytes`, and most of what the CPU loads is not needed. Before the loop, copy only `{vel, omega, invMass, invInertia}` into an array of `SolverBody`, which takes `64 bytes`, or one cache line, per body. Groups of bodies that do not touch each other are called islands. Each one can be solved on its own worker thread without locks.

---

## Common mistakes, and when to use something else

- Limiting each correction (`dN = max(dN, 0)`) and not the total. The solver can no longer take back a push that was too strong, so stacks shake and bounce off the floor.
- A heavy body on a light one, such as a `1,000 kg` tank on a `5 kg` crate. Each pass moves only a small part of the load, so 8 iterations end long before the crate can hold it, and the tank sinks through. Use substeps, or bring the two masses closer together in the solver. For ragdolls and cranes there are solvers that treat all linked bodies as one system, such as Featherstone's.
- Repairing overlap too quickly. With a `kBaumgarte` above `0.3` and no split impulses, bodies that overlap deeply are shot apart. Keep it between `0.1` and `0.2` with a slop of 2 to 5 mm. Split impulses, or a separate pass that corrects positions (NGS), avoid the problem.
- Reusing an impulse for the wrong contact. When two bodies have slid apart or touch with other corners, last frame's `normalImpulse` gives them a kick. Match stored impulses by the ID of the touching corners and edges, and drop those that no longer fit.
- Using a solver where it is not needed. Move the player's character with ==a sweep that slides along walls==, because it is easier to control. The arc of a projectile, a simple door and an elevator have formulas that are exact and far cheaper.
