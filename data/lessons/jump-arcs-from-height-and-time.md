## Why tuning gravity by hand never converges

A jump under constant gravity has two physics numbers: the ==launch speed== v₀ and the ==gravity== g. A designer thinks in two different numbers: how high (in tiles) and how long until the top (in seconds). ==Each physics number changes both design numbers== at once:

- Peak height is h = v₀² / 2g.
- Time to the peak is tₐ = v₀ / g.

Raise gravity by 30% to make the jump "snappier" and the height drops to 77% of what it was. Raise launch speed to fix the height and the time to the top grows back. Every ledge in the level was built for the old height, so the level breaks while the team chases the feel. Kyle Pittman's GDC 2016 talk "Building a Better Jump" ends this loop by turning the equations around.

## The closed form

Take the two equations above and solve for the physics numbers:

```text
from tₐ = v₀ / g:          v₀ = g · tₐ
substitute in h = v₀²/2g:  h = g · tₐ² / 2
so:                        g  = 2h / tₐ²
                           v₀ = 2h / tₐ
```

Now the designer sets ==jump height== h and ==time to apex== tₐ, and the code derives the rest. With 24-pixel tiles, a jump of 3.5 tiles (84 px) that peaks after 0.36 s gives:

| Value | Formula | Result |
| --- | --- | --- |
| Gravity | 2h / tₐ² | 1296 px/s² |
| Launch speed | 2h / tₐ | 467 px/s |

These are the numbers the lesson's demo shows in its header.

### Designing by distance instead of time

Level designers often think in gaps, not seconds. If the character runs at a constant horizontal speed vₓ and the apex should come after a horizontal distance xₕ, then tₐ = xₕ / vₓ, and:

```text
g  = 2h · vₓ² / xₕ²
v₀ = 2h · vₓ / xₕ
```

Pittman's talk uses this form, because it lets a designer say "3 tiles high at 4 tiles across" and get a jump that ==peaks at exactly that point== at full run speed.

## Faster falls: the second gravity

A symmetric parabola rises and falls in the same time, and players read the long descent as floaty. Many platformers use a stronger ==fall gravity== once the velocity points down: g_fall = m · g with m between 1.5 and 3.

The rise is unchanged, so the height and time to apex still hold. The fall from height h takes:

```text
h = (m·g) · t_fall² / 2   →   t_fall = tₐ / √m
```

With m = 1.8, the example jump falls in 0.36 / 1.342 = 0.268 s, and the whole jump on flat ground takes 0.628 s instead of 0.72 s. Landing speed rises by the same factor √m, from 467 to 626 px/s, which is worth knowing before you add a landing shake keyed to impact speed.

Horizontal reach changes too: at a run speed of 190 px/s the flat-ground jump covers 190 × 0.628 ≈ 119 px, just under 5 tiles. Size your gaps from this number, not from the symmetric arc.

## Variable height: the short hop

Players expect a tap to give a small hop and a hold to give the full jump. Two common ways to do it:

1. **Velocity cut.** When the button is released while rising, multiply the upward velocity by a factor c (0.3 to 0.5), once. The remaining rise is (c·v)² / 2g, so a release on the very first frame gives a minimum hop of about c² · h. With c = 0.45 that is 20% of the full height, 17 px in the example.
2. **Extra gravity while not held.** Apply a higher gravity during the rise when the button is up. Pittman covers this version; it gives a smoother curve and the same idea of a minimum height.

==Apply the cut once per jump==: a cut that runs every frame the button is up turns every short hop into a stall in mid-air. The extra gravity is the opposite, and acts on every step of the rise while the button is up.

Celeste adds one more twist: while the button is held near the top of the jump, gravity is halved, giving a little hang time that makes precise landings easier (Maddy Thorson describes it in "Celeste & Forgiveness").

## The integrator decides whether your formula is true

The formulas assume continuous time. Games step time in slices, and ==the order of the two update lines changes the height== you actually reach. Here is a runnable experiment (Node.js):

```js
// Jump tuned by height and time to apex (y points up). Run: node jump.js
function jumpFrom(height, timeToApex) {
  return { gravity: (2 * height) / (timeToApex * timeToApex), launch: (2 * height) / timeToApex };
}

// one fixed step; method: 'euler' (position first), 'semi' (velocity first), 'exact'
function step(body, dt, J, method, fallMultiplier = 1) {
  const g = body.vy > 0 ? J.gravity : J.gravity * fallMultiplier;
  if (method === 'euler') { body.y += body.vy * dt; body.vy -= g * dt; }
  else if (method === 'semi') { body.vy -= g * dt; body.y += body.vy * dt; }
  else { body.y += body.vy * dt - 0.5 * g * dt * dt; body.vy -= g * dt; }
}

function measureApex(J, hz, method) {
  const dt = 1 / hz, body = { y: 0, vy: J.launch };
  let top = 0;
  for (;;) {
    step(body, dt, J, method);
    top = Math.max(top, body.y);
    if (body.vy < 0 && body.y < top) return top;
  }
}

const J = jumpFrom(84, 0.36); // 3.5 tiles of 24 px, 360 ms to the top
for (const method of ['euler', 'semi', 'exact'])
  console.log(method.padEnd(6), [30, 60, 144].map((hz) => `${hz} Hz: ${measureApex(J, hz, method).toFixed(2)} px`).join('   '));
```
```plain
Turns two wishes of a designer into gravity and launch speed: how high the jump goes, and how long it takes to get there. Then it tests three ways to move the player.

1. The jump should be 84 pixels high and take 0.36 seconds to the top. Two short formulas give gravity and launch speed.
2. Move the player in small steps, in three ways: position first, speed first, or with the exact formula for a falling body.
3. Measure the top of the jump at 30, 60 and 144 steps per second. The first two ways give a different height each time. The exact one is never more than 0.03 pixels off.
```

Output:

```text
euler  30 Hz: 91.89 px   60 Hz: 87.93 px   144 Hz: 85.62 px
semi   30 Hz: 76.34 px   60 Hz: 80.15 px   144 Hz: 82.38 px
exact  30 Hz: 83.97 px   60 Hz: 83.97 px   144 Hz: 84.00 px
```

The error has a closed form too. With ==semi-implicit Euler== (velocity first, the most common game integrator), after n steps of size dt the height is lower than the true curve by g·dt·t/2. At the apex that is

```text
error = g · dt · tₐ / 2 = h · dt / tₐ
```

so the relative error is dt / tₐ: 4.6% at 60 Hz for a 0.36 s rise, 9.3% at 30 Hz. The measured numbers above sit a little closer to 84 px because the highest sample falls just past the true apex. Explicit Euler (position first) overshoots by the same amount. A 4-pixel miss is enough to make a jump fail to clear a ledge the designer built from the formula.

Two fixes, use both:

1. **Integrate constant acceleration exactly**: y += v·dt − ½·g·dt², then v −= g·dt. For constant gravity this has no error at all; the small 0.03 px left in the output is only the apex falling between two samples.
2. **Step physics at a fixed rate** (see the fixed timestep lesson), so the jump is the same on every machine. If you must use Euler, compensate by deriving g and v₀ for the discrete integrator, but the exact update is simpler.

## Failure modes checklist

| Symptom | Cause | Fix |
| --- | --- | --- |
| Jump height differs at 30 and 144 fps | Euler integration at a variable timestep | Exact constant-acceleration update on a fixed step |
| Designer changes "snappiness" and ledges break | Gravity and launch speed tuned separately | Expose h and tₐ, derive g and v₀ |
| Short hop floats in the air | Velocity cut applied every frame the button is up | Apply the cut once per jump |
| Jump feels floaty even with fast rise | Same gravity going down | Fall multiplier 1.5 to 3 |
| Long jumps fall short of gaps after adding fall gravity | Gaps sized for the symmetric arc | Recompute reach with t_fall = tₐ / √m |
| Coyote jump reaches a different height | Coyote jump starts with a downward velocity left over | Set vy = v₀ on jump, never add to it |

## Sources

- Kyle Pittman, "Math for Game Programmers: Building a Better Jump", GDC 2016: https://www.gdcvault.com/play/1023148/Math-for-Game-Programmers-Building
- Maddy Thorson, "Celeste & Forgiveness", 2020: https://maddymakesgames.com/articles/celeste_and_forgiveness/index.html
- Mark Brown, Platformer Toolkit (playable jump tuning), 2022: https://gmtk.itch.io/platformer-toolkit
- Steve Swink, *Game Feel* (2008), case study of Super Mario Brothers' rising and falling gravity.
