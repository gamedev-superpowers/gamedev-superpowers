## Why noise terrain looks fake

Fractal noise gives you mountains in one line of code, and anyone who has hiked can tell they are wrong. Noise is ==statistically the same everywhere==: every slope is as rough as every other, a valley looks like a peak turned upside down, and nothing connects. Real terrain is shaped by water. Rain runs downhill, collects into channels, cuts valleys that branch like trees, and drops what it carried where the slope flattens, so valley floors are smooth and fans of silt spread out at the foot of every gully.

You do not need fluid dynamics to get most of that. You need a few hundred thousand imaginary raindrops, each following the slope for a few dozen steps, picking up soil when it speeds up and putting it down when it slows. That is ==droplet erosion==, the particle method Hans Theobald Beyer described in his 2015 thesis and that Sebastian Lague's widely copied Unity implementation and Henrik Glass's small C program `erodr` both follow.

---

## The model in five rules

Each droplet carries four numbers: a direction, a ==speed==, an amount of ==water== and an amount of ==sediment==. It starts at a random spot with speed 1, water 1 and no sediment, then repeats for up to 30 steps:

1. **Turn downhill.** Read the height gradient at the droplet's position (bilinear, from the four surrounding cells). New direction = old direction × inertia − gradient × (1 − inertia), scaled to length 1. With inertia 0.05 the water mostly follows the slope but does not zigzag on every bump.
2. **Move one cell** in that direction and measure the height change `dh` (negative means downhill).
3. **Work out capacity.** A fast, full droplet going steeply downhill can carry more: `capacity = max(−dh × speed × water × 4, 0.01)`. The small floor keeps a droplet on flat ground from dumping everything at once.
4. **Erode or deposit.** If the droplet carries more than its capacity, or it just went *uphill* into a pit, it deposits: into the pit up to its depth, otherwise 30% of the excess. Otherwise it erodes 30% of the spare capacity, spread over a ==brush== of cells within a radius of 3, and never more than `−dh`, so it cannot dig a hole deeper than the drop it just made.
5. **Update speed and water.** Going downhill converts height into speed: `speed = sqrt(speed² − dh × gravity)`. Then 1% of the water evaporates, which slowly lowers capacity, so old droplets drop their load.

When a droplet has used up its steps, it ==puts down what it still carries== around it, so no soil disappears. That is the whole model. The section on failure modes below measures what happens when a rule is missing or wrong.

---

## The complete program

This runs as is with `node erode.mjs` (no packages). It builds a 256 × 256 fBm height map with heights between roughly 0 and 1, then erodes it in three batches and prints what changed.

```js
// Droplet hydraulic erosion (after Hans Theobald Beyer, 2015). Run: node erode.mjs
const N = 256;                       // map is N x N height samples
const P = {
  inertia: 0.05,      // 0 = water follows the slope exactly, 1 = never turns
  capacity: 4,        // sediment a fast, full droplet can carry per unit of drop
  minCapacity: 0.01,  // keeps flat areas from depositing everything at once
  erodeRate: 0.3, depositRate: 0.3,
  evaporate: 0.01, gravity: 4,
  lifetime: 30,       // steps before a droplet gives up
  radius: 3,          // erosion brush radius in cells
};

// --- a seeded PRNG so every run is identical ---
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// --- starting terrain: value-noise fBm, 6 octaves, heights roughly 0..1 ---
function fbm(seed) {
  const r = mulberry32(seed), G = 257, lat = new Float32Array(G * G).map(() => r());
  const val = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const s = (t) => t * t * (3 - 2 * t), a = lat[(yi % G) * G + (xi % G)], b = lat[(yi % G) * G + ((xi + 1) % G)],
      c = lat[((yi + 1) % G) * G + (xi % G)], d = lat[((yi + 1) % G) * G + ((xi + 1) % G)];
    return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy); };
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let f = 4 / N, amp = 0.5, sum = 0;
    for (let o = 0; o < 6; o++) { sum += amp * val(x * f + o * 17, y * f + o * 31); f *= 2; amp *= 0.5; }
    h[y * N + x] = sum;
  }
  return h;
}

// --- erosion brush: weights for every cell within the radius, summing to 1 ---
const brush = [];
{ let total = 0;
  for (let dy = -P.radius; dy <= P.radius; dy++) for (let dx = -P.radius; dx <= P.radius; dx++) {
    const d = Math.hypot(dx, dy); if (d <= P.radius) { const w = 1 - d / P.radius; brush.push([dx, dy, w]); total += w; } }
  brush.forEach((b) => { b[2] /= total; }); }

// height and gradient at a fractional position, by bilinear interpolation of the 4 cells around it
function sample(h, x, y) {
  const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, i = cy * N + cx;
  const nw = h[i], ne = h[i + 1], sw = h[i + N], se = h[i + N + 1];
  return { height: nw * (1 - u) * (1 - v) + ne * u * (1 - v) + sw * (1 - u) * v + se * u * v,
    gx: (ne - nw) * (1 - v) + (se - sw) * v, gy: (sw - nw) * (1 - u) + (se - ne) * u };
}

function erode(h, drops, seed) {
  const r = mulberry32(seed); let moved = 0;
  for (let k = 0; k < drops; k++) {
    let x = r() * (N - 2), y = r() * (N - 2), dx = 0, dy = 0, speed = 1, water = 1, sediment = 0;
    let lastX = Math.floor(x), lastY = Math.floor(y);
    for (let step = 0; step < P.lifetime; step++) {
      const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, cell = cy * N + cx;
      lastX = cx; lastY = cy;
      const s = sample(h, x, y);
      // 1. turn toward downhill, keeping some of the old direction
      dx = dx * P.inertia - s.gx * (1 - P.inertia); dy = dy * P.inertia - s.gy * (1 - P.inertia);
      const len = Math.hypot(dx, dy); if (len < 1e-9) break;
      dx /= len; dy /= len; x += dx; y += dy;            // move exactly one cell
      if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) break;
      // 2. how far did we drop? (negative = downhill)
      const dh = sample(h, x, y).height - s.height;
      // 3. a fast, full droplet going steeply downhill can carry more
      const cap = Math.max(-dh * speed * water * P.capacity, P.minCapacity);
      if (sediment > cap || dh > 0) {
        // deposit: fill the pit we climbed into, or drop the excess, at the old position (bilinear)
        const amt = dh > 0 ? Math.min(dh, sediment) : (sediment - cap) * P.depositRate;
        sediment -= amt;
        h[cell] += amt * (1 - u) * (1 - v); h[cell + 1] += amt * u * (1 - v);
        h[cell + N] += amt * (1 - u) * v; h[cell + N + 1] += amt * u * v;
      } else {
        // erode: never dig deeper than the drop itself, or the droplet carves a hole behind it
        const amt = Math.min((cap - sediment) * P.erodeRate, -dh);
        for (const [bx, by, w] of brush) {
          const tx = cx + bx, ty = cy + by; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
          const j = ty * N + tx, take = Math.min(h[j], amt * w);
          h[j] -= take; sediment += take; moved += take;
        }
      }
      // 4. speed from the drop (energy), water evaporates
      speed = Math.sqrt(Math.max(0, speed * speed - dh * P.gravity));
      water *= 1 - P.evaporate;
    }
    // 5. a dying droplet puts its load down, spread like the brush, so no soil vanishes
    for (const [bx, by, w] of brush) {
      const tx = lastX + bx, ty = lastY + by;
      if (tx >= 0 && ty >= 0 && tx < N && ty < N) h[ty * N + tx] += sediment * w;
    }
  }
  return moved;
}

// --- measure ---
const pits = (h) => { let n = 0; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
  const i = y * N + x, c = h[i]; let pit = true;
  for (const j of [i - 1, i + 1, i - N, i + N, i - N - 1, i - N + 1, i + N - 1, i + N + 1]) if (h[j] <= c) pit = false;
  if (pit) n++; } return n; };
const mean = (h) => h.reduce((s, v) => s + v, 0) / h.length;
const h = fbm(7);
console.log(`start: mean height ${mean(h).toFixed(4)}, ${pits(h)} pits`);
let done = 0;
for (const target of [10000, 40000, 100000]) {
  const t = performance.now(); const moved = erode(h, target - done, target); done = target;
  console.log(`${target} droplets: +${(performance.now() - t).toFixed(0)} ms, eroded ${moved.toFixed(0)} units, mean height ${mean(h).toFixed(4)}, ${pits(h)} pits`);
}
```
```plain
Lets up to 100,000 raindrops run down a random mountain, one after another. Together they carve the valleys.

1. A drop lands somewhere and rolls downhill, one cell at a time, for at most 30 steps.
2. A fast drop on a steep slope can carry a lot of soil. While it has room, it digs up a little from all cells around it.
3. When it slows down or has to go uphill, it carries too much, and puts some down.
4. It gains speed as it falls, and dries up bit by bit.
5. At the end, it leaves what it still carries. So soil moves, but none disappears.
6. The last part measures the mountain after 10,000, 40,000 and 100,000 drops.
```

Output from one run (the numbers depend only on the seeds, so they repeat exactly):

| Droplets so far | Soil eroded in this batch | Mean height | Pits (cells lower than all 8 neighbors) |
| --- | --- | --- | --- |
| 0 | – | 0.5256 | 595 |
| 10,000 | 433 units | 0.5255 | 732 |
| 40,000 | 894 units | 0.5254 | 563 |
| 100,000 | 1,322 units | 0.5252 | 516 |

A "unit" is one cell of height 1, so 100,000 droplets moved about 2,650 cells' worth of soil from slopes into valleys, while ==the mean height stayed within 0.1%== of where it started. On a quiet desktop CPU, single-threaded Node ran the 100,000 droplets in under a second; under load the same run took several seconds, so measure on your own machine.

> [!NOTE] Cost grows with droplets, not map size
> Each droplet does at most 30 steps, and each erosion step touches the 29 cells of the brush. Work is about `droplets × 30 × 29` cell updates, whatever the map size. To keep the same look on a map four times larger, use four times the droplets.

---

## Failure modes, measured

Each row ==changes one rule of the program== above and reruns the same 100,000 droplets with the same seeds.

| Variant | Soil eroded | Mean height after | Pits after | What you see |
| --- | --- | --- | --- | --- |
| The program above | 2,649 | 0.5252 | 516 | Branching channels, smooth valley floors |
| Droplets die still carrying sediment (no step 5 in the code) | 2,827 | **0.5020** | 148 | The whole map sinks 4.5%; soil leaves the world |
| Dying droplet drops its load into one cell | 6,514 | 0.5256 | **3,162** | Mass is kept but the map is covered in spikes and pits |
| Speed sign flipped (`speed² + dh × gravity`) | 2,249 | 0.5253 | 488 | Droplets slow down going downhill; 15% less erosion, shallower channels |

(The eroded totals are the three batches added up.)

### 1. Sediment that vanishes
A droplet that reaches its 30-step limit, or walks off the edge, still carries sediment. Throw it away and every droplet removes a little soil from the world. With 100,000 droplets the mean height fell from 0.5256 to 0.5020. Over a long bake this flattens the whole map and makes lakes drain. Spread the leftover with the brush (step 5 in the code).

### 2. Spikes from point deposits
Putting all the leftover into one cell keeps the mass but creates a thin spike, and the next droplets erode around it and leave pits: 3,162 pits instead of 516. Anything you add to the map should be spread over a footprint, just like anything you take away.

### 3. A sign slip in the speed update
`dh` is negative downhill. Writing `speed² + dh × gravity` means droplets lose speed going down and gain it climbing out of pits, which is backwards. It does not crash and the map still looks eroded, so it is easy to ship: the widely copied Unity version computes `deltaHeight = newHeight − oldHeight` and then `speed = Sqrt(speed² + deltaHeight × gravity)` (`Erosion.cs`, line 124 at the time of writing). Clamp the value under the square root at 0 as well, or a droplet climbing out of a deep pit produces NaN and poisons every cell it touches. Check by logging a droplet's speed on a straight slope: it must rise.

### 4. Digging deeper than the drop
Without the `min(…, −dh)` clamp in rule 4, a droplet on a gentle slope can take more soil than the height it just lost and leave a hole behind it, which the next droplet then falls into. With a radius-3 brush the clamp rarely triggers (removing it raised the eroded total by about 3% here, 2,732 against 2,649), but with a 1-cell brush it is what keeps the map from filling with holes. Keep it; it costs one `min`.

### 5. Edges and parallelism
Droplets that start near an edge walk off it, so the outer few cells erode less. Bake a margin and crop it. On the GPU, thousands of droplets run in parallel and two of them may write the same cell in the same pass. Either use atomic adds on an integer height buffer, or accept the lost updates as a little extra noise and check that the mean height still holds.

---

## Droplets or a grid?

Droplet erosion is simple and makes sharp, branching channels, but every droplet is sequential and the result depends on droplet order. The other family stores water and sediment on a ==grid== and solves shallow-water flow between neighboring cells: Mei, Decaudin and Hu's 2007 GPU method is the usual starting point. It runs well in parallel, simulates standing water and rivers, and gives smoother, wider valleys, at the cost of more memory and more parameters. A game can also use both: grid erosion when the world is baked, and a few thousand droplets at run time when a player deforms the terrain.

Either way, erosion is ==a bake, not a frame==: run it in the editor or at world generation, store the result, and never in the game loop unless the ground actually changes.

---

## When to use it

- Use it on any noise heightmap that players will see from above or walk across: ==valleys and silt fans make it look real==.
- Try it at a few cell sizes. When the cells are very small, the channels look like scratches, and when they are very large, the channels vanish.
- Skip it for stylized worlds whose readability depends on clean shapes, and for maps small enough to sculpt by hand.

## Sources

- Hans Theobald Beyer, [*Implementation of a method for hydraulic erosion*](https://ardordeosis.github.io/implementation-of-a-method-for-hydraulic-erosion/thesis-beyer.pdf), 2015 thesis: the droplet model above.
- Henrik Glass, [erodr](https://github.com/henrikglass/erodr): a small C implementation of Beyer's algorithm.
- Sebastian Lague, [Hydraulic-Erosion](https://github.com/SebLague/Hydraulic-Erosion), 2019: a Unity C# version with the same default parameters used above (inertia 0.05, capacity 4, erode and deposit 0.3, evaporation 0.01, gravity 4, 30 steps, radius 3).
- F. Kenton Musgrave, Craig E. Kolb and Robert S. Mace, *The synthesis and rendering of eroded fractal terrains*, SIGGRAPH 1989, [doi:10.1145/74333.74337](https://doi.org/10.1145/74333.74337): the first erosion of fractal terrain in graphics.
- Xing Mei, Philippe Decaudin and Bao-Gang Hu, [Fast Hydraulic Erosion Simulation and Visualization on GPU](https://inria.hal.science/inria-00402079), Pacific Graphics 2007: the grid alternative.
