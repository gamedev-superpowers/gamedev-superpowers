## Why the order of two lines matters

At the start of a step, the engine knows where a body is (`x`) and how fast it moves (`v`). It has to work out both again for a short time `h` later.

The obvious way is to move the body with the velocity it has, and then to change the velocity with the force. This is ==explicit Euler==, also called forward Euler:

```cpp
// Explicit Euler: unstable at every step size on an undamped spring or an orbit
x += v * h;
v += a(x) * h;
```

Here `a(x)` is the acceleration at the position `x`. Try it on a spring without friction, which pulls harder the farther the body is from the middle: `a = -ω² * x`. The number `ω` says how quickly the spring swings. The energy is that of the movement plus that stored in the spring, `E = ½v² + ½ω²x²`. Put the two lines of code into this formula, and you get the energy after one step (`n` is the old step, `n+1` the new one):

```text
x_{n+1} = x_n + v_n * h
v_{n+1} = v_n - ω² * x_n * h

E_{n+1} = 0.5 * (v_n - ω² x_n h)² + 0.5 * ω² * (x_n + v_n h)²
        = (1 + ω² h²) * E_n
```

The factor `1 + ω²h²` is larger than 1 for every step size. So explicit Euler ==adds energy to every spring, pendulum and orbit==, in every step.

Take a spring that swings once per second (`ω = 2π ≈ 6.283`) at 60 steps per second (`h = 1/60`):

- Each step multiplies the energy by `1 + (2π / 60)² ≈ 1.010966`, which adds 1.1%.
- After 10 seconds, or 600 steps, that makes `1.010966⁶⁰⁰ ≈ 695` times the energy at the start.

Now swap the two lines. The velocity changes first, and the body moves with the new one. This is ==semi-implicit Euler==, also called symplectic Euler:

```cpp
// Semi-implicit (symplectic) Euler: what Box2D, PhysX, Bullet and Jolt use
v += a(x) * h;   // 1. new velocity
x += v * h;      // 2. move with the new velocity
```

It takes the same amount of work and memory. The energy now goes up and down a little within each swing and always comes back. Methods that keep the energy close to its true value in this way are called ==symplectic==. This one does so only while `ω * h` stays below 2, which is about three steps per swing. With a stiffer spring or a longer step, it explodes too.

---

## Four integrators side by side

The code that moves a body forward by one step is called an integrator. Below are the two from above and two that make smaller errors:

- Velocity Verlet also uses the acceleration to move the body, and then changes the velocity with the average of the old and the new acceleration.
- RK4, short for fourth-order Runge-Kutta, works out the velocity and the acceleration four times within the step and mixes the results.

The `O(...)` in the comments says ==how the error shrinks with the step==. With `O(h)`, half the step leaves half the error. With `O(h²)` it leaves a quarter, and with `O(h⁴)` a sixteenth.

```cpp
struct Body { float x, v, a; };

// 1. Explicit Euler: O(h), adds energy in every step, so do not use it for physics
void stepExplicitEuler(Body& b, float h, auto accel) {
    float a = accel(b.x);
    b.x += b.v * h;
    b.v += a * h;
}

// 2. Semi-implicit (Symplectic) Euler: O(h), symplectic, 1 force eval/step
void stepSemiImplicitEuler(Body& b, float h, auto accel) {
    b.v += accel(b.x) * h;
    b.x += b.v * h;
}

// 3. Velocity Verlet: O(h²), symplectic, 1 force eval/step (reuses previous a)
void stepVelocityVerlet(Body& b, float h, auto accel) {
    b.x += b.v * h + 0.5f * b.a * h * h;
    float aNew = accel(b.x);
    b.v += 0.5f * (b.a + aNew) * h;
    b.a = aNew;
}

// 4. RK4: O(h⁴), 4 force evals/step, not symplectic (loses energy at large h)
void stepRK4(Body& b, float h, auto accel) {
    float k1x = b.v,                 k1v = accel(b.x);
    float k2x = b.v + 0.5f * h * k1v, k2v = accel(b.x + 0.5f * h * k1x);
    float k3x = b.v + 0.5f * h * k2v, k3v = accel(b.x + 0.5f * h * k2x);
    float k4x = b.v + h * k3v,        k4v = accel(b.x + h * k3x);
    b.x += (h / 6.0f) * (k1x + 2.0f * k2x + 2.0f * k3x + k4x);
    b.v += (h / 6.0f) * (k1v + 2.0f * k2v + 2.0f * k3v + k4v);
}
```
```plain
Four ways to move an object forward by one step of time.

1. Move with the old speed, then update the speed. The object gains a little energy in every step, so a spring swings wider and wider.
2. Update the speed first, then move with the new speed. It is the same work, but the energy stays in bounds.
3. Move with the speed and half of the acceleration. Then update the speed with the average of the old force and the new one. This is more exact, for the same cost.
4. Look at the force at four places along the step, and take a weighted average. This is very exact, but it takes four times the work, and large steps still lose some energy.
```

| Integrator | Error | Force calculations per step | Energy of a spring without friction (10 s at 60 Hz) | Best for |
| --- | --- | --- | --- | --- |
| Explicit Euler | `O(h)` | 1 | About 695 times the start | Never use it for physics |
| Semi-implicit Euler | `O(h)` | 1 | Goes up and down by about 5%, no drift | Rigid-body engines, character controllers |
| Velocity Verlet | `O(h²)` | 1 | Goes up and down by up to 0.3% | Orbits, cloth, rope, particle toys |
| RK4 | `O(h⁴)` | 4 | Falls slightly when steps are long | Smooth paths without contacts, such as aircraft and spacecraft |

---

## Why physics engines do not use RK4

On paper RK4 is the best of the four, because its error over a whole run shrinks with `h⁴`. In a game engine it is almost always the wrong choice, for three reasons:

1. Contacts are sudden. RK4 expects forces that change smoothly during the step. When a body hits a wall in the middle of it, the engine would have to go back, or look for collisions in all four calculations.
2. It needs the forces four times per step, and that includes the search for contacts. For the same work, semi-implicit Euler can take four shorter steps. Those also make the collision tests and the constraints better.
3. ==Games need stability more than precision==. Nobody notices a crate that tumbles 0.2% off its path. Everybody notices a ragdoll that explodes.

> [!TIP] Try shorter steps before another integrator
> A stiff spring or suspension becomes unstable when `ω * h` reaches 2. Do not switch to RK4. Cut `h` in half with substeps, or use an implicit spring solver. Shorter steps help the integrator and the collision and constraint solver alike.

---

## Common mistakes

- Hiding explicit Euler behind drag. With `v *= 0.99` in every step, the spring above ends with 1.6 times its energy after 10 seconds at 60 Hz, where it had 695 times before. At 30 Hz the same drag works only half as often, and the spring ends up about 18,700 times too strong. Swap the two lines instead.
- Using a step that changes length. One slow frame can push `ω * dt` to 2 or more, and then semi-implicit Euler explodes as well. ==Use it with a fixed time step==.
- Checking the energy at a single moment. With semi-implicit Euler it changes within each swing: it is right at the ends and in the middle, and furthest off halfway between them. Compare it over whole swings.
- Moving a classic Verlet body from outside. That method (`x_new = 2*x - x_old + a*h*h`) stores no velocity. The velocity is hidden in the difference `x - x_old`, so if you change `x` and leave `x_old` as it was, the body gets a new speed too.
