## 为什么噪声地形看起来很假

分形噪声（fractal noise）一行代码就能给你变出群山，但只要爬过山的人一眼就能看出不对劲。噪声在==统计意义上处处相同==：每面山坡都一样粗糙，山峰和山谷倒过来长得一模一样，而且彼此之间毫无关联。真实的地形是水塑造成的。雨水顺坡而下，汇成沟渠，冲刷出像树枝一样分叉的河谷，并在坡度变缓的地方放下携带的泥沙——因此谷底平滑，每条沟壑的脚下都铺开一片冲积扇。

你不需要完整的流体力学就能做出大部分这种效果。只需要几十万颗假想的雨滴，每颗顺着坡度走几十步，加速时卷走泥土，减速时放下泥土。这就是==雨滴侵蚀==（droplet erosion），也就是 Hans Theobald Beyer 在 2015 年论文中描述的粒子方法，Sebastian Lague 广为流传的 Unity 实现以及 Henrik Glass 的小型 C 程序 `erodr` 都遵循这一思路。

---

## 五条规则构成的模型

每颗雨滴携带四个数值：方向、==速度==、==水量==和==泥沙量==。它从随机位置出发，初始速度为 1、水量为 1、泥沙量为 0，然后最多重复 30 步：

1. **转向低处。** 读取雨滴位置的高度梯度（由周围四个格子双线性插值得到）。新方向 = 旧方向 × inertia − 梯度 × (1 − inertia)，再归一化。inertia 为 0.05 意味着水流大体顺着坡度走，但不会在每个小凸起上走之字形。
2. **沿该方向移动一格**，并测量高度变化 `dh`（负值表示下坡）。
3. **计算携带能力。** 水量充足、速度又快、坡度又陡的雨滴能带走更多泥沙：`capacity = max(−dh × speed × water × 4, 0.01)`。这个小小的下限可以防止雨滴在平地上一下子把所有泥沙全倒光。
4. **侵蚀或沉积。** 如果雨滴携带的泥沙超过携带能力，或者它刚刚*上坡*走进了一个坑里，它就沉积：遇到坑就填平到坑深为止，否则沉积超出部分的 30%。否则它就侵蚀剩余携带能力的 30%，分摊到半径为 3 的==笔刷==覆盖的格子上，且侵蚀量绝不超过 `−dh`，这样它就不会挖出比刚才落差还深的坑。
5. **更新速度和水量。** 下坡把高度转化为速度：`speed = sqrt(speed² − dh × gravity)`。然后 1% 的水分蒸发，携带能力随之慢慢下降，老雨滴就会逐渐放下负载。

整个模型就是这样。每一条规则都是为了消除某种特定的瑕疵，下面的失效模式会逐一量化。

---

## 完整程序

这段代码可以直接用 `node erode.mjs` 运行（无需任何依赖包）。它会生成一张 256 × 256 的 fBm 高度图，高度大致在 0 到 1 之间，然后分三批进行侵蚀并打印变化结果。

```js
// 雨滴水力侵蚀（基于 Hans Theobald Beyer, 2015）。运行：node erode.mjs
const N = 256;                       // 地图为 N x N 个高度采样点
const P = {
  inertia: 0.05,      // 0 = 水流严格顺坡走，1 = 永不转向
  capacity: 4,        // 满水高速雨滴每单位落差能携带的泥沙量
  minCapacity: 0.01,  // 防止平地一次性倾倒所有泥沙
  erodeRate: 0.3, depositRate: 0.3,
  evaporate: 0.01, gravity: 4,
  lifetime: 30,       // 雨滴停止前的最大步数
  radius: 3,          // 侵蚀笔刷半径（格）
};

// --- 带种子的伪随机数生成器，保证每次运行结果完全一致 ---
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// --- 初始地形：值噪声 fBm，6 个倍频，高度大致在 0..1 ---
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

// --- 侵蚀笔刷：半径内每个格子的权重，总和为 1 ---
const brush = [];
{ let total = 0;
  for (let dy = -P.radius; dy <= P.radius; dy++) for (let dx = -P.radius; dx <= P.radius; dx++) {
    const d = Math.hypot(dx, dy); if (d <= P.radius) { const w = 1 - d / P.radius; brush.push([dx, dy, w]); total += w; } }
  brush.forEach((b) => { b[2] /= total; }); }

// 通过周围 4 个格子的双线性插值计算小数位置的高度与梯度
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
      // 1. 转向低处，同时保留一部分旧方向
      dx = dx * P.inertia - s.gx * (1 - P.inertia); dy = dy * P.inertia - s.gy * (1 - P.inertia);
      const len = Math.hypot(dx, dy); if (len < 1e-9) break;
      dx /= len; dy /= len; x += dx; y += dy;            // 精确移动一格
      if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) break;
      // 2. 下降了多少？（负值表示下坡）
      const dh = sample(h, x, y).height - s.height;
      // 3. 满水、高速、陡坡的雨滴能携带更多泥沙
      const cap = Math.max(-dh * speed * water * P.capacity, P.minCapacity);
      if (sediment > cap || dh > 0) {
        // 沉积：填平爬进的坑，或在旧位置双线性放下多余泥沙
        const amt = dh > 0 ? Math.min(dh, sediment) : (sediment - cap) * P.depositRate;
        sediment -= amt;
        h[cell] += amt * (1 - u) * (1 - v); h[cell + 1] += amt * u * (1 - v);
        h[cell + N] += amt * (1 - u) * v; h[cell + N + 1] += amt * u * v;
      } else {
        // 侵蚀：绝不挖得比落差本身更深，否则雨滴会在身后挖出坑
        const amt = Math.min((cap - sediment) * P.erodeRate, -dh);
        for (const [bx, by, w] of brush) {
          const tx = cx + bx, ty = cy + by; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
          const j = ty * N + tx, take = Math.min(h[j], amt * w);
          h[j] -= take; sediment += take; moved += take;
        }
      }
      // 4. 落差转化为速度（能量），水分蒸发
      speed = Math.sqrt(Math.max(0, speed * speed - dh * P.gravity));
      water *= 1 - P.evaporate;
    }
    // 5. 消亡的雨滴用笔刷把剩余泥沙铺开，防止泥土凭空消失
    for (const [bx, by, w] of brush) {
      const tx = lastX + bx, ty = lastY + by;
      if (tx >= 0 && ty >= 0 && tx < N && ty < N) h[ty * N + tx] += sediment * w;
    }
  }
  return moved;
}

// --- 测量 ---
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
让多达 100,000 颗雨滴接连顺着一座随机山峰流下，共同冲刷出河谷。

1. 雨滴落在某处并顺坡滚动，每次走一格，最多走 30 步。
2. 陡坡上的高速雨滴能带走很多泥土。只要还有余量，它就从周围所有格子里挖走一点。
3. 当它减速或不得不上坡时，携带的泥沙就超标了，于是放下一部分。
4. 下落时它不断加速，水分也一点点蒸发。
5. 最后，它把剩下的泥沙全留在原地，这样泥土只是搬了家，没有凭空消失。
6. 最后一部分在 10,000、40,000 和 100,000 颗雨滴后分别测量山峰的数据。
```

一次运行的输出（数值只取决于种子，因此完全可复现）：

| 累计雨滴数 | 本批侵蚀泥土量 | 平均高度 | 凹坑数（比周围 8 格都低的格子） |
| --- | --- | --- | --- |
| 0 | – | 0.5256 | 595 |
| 10,000 | 433 单位 | 0.5255 | 732 |
| 40,000 | 894 单位 | 0.5254 | 563 |
| 100,000 | 1,322 单位 | 0.5252 | 516 |

1 个“单位”相当于一个高度为 1 的格子，也就是说 100,000 颗雨滴把大约 2,650 格泥土从山坡搬进了河谷，而平均高度与初始值的偏差不到 0.1%。在空闲的桌面 CPU 上，单线程 Node 跑完 100,000 颗雨滴不到一秒；高负载下同样的运行需要几秒，所以请在自己的机器上实测。

> [!NOTE] 开销随雨滴数增长，而非地图尺寸
> 每颗雨滴最多走 30 步，每次侵蚀步骤触及笔刷里的 29 个格子。无论地图多大，工作量大约都是 `droplets × 30 × 29` 次格子更新。想在四倍大的地图上保持同样观感，就用四倍的雨滴数。

---

## 实测失效模式

每一行只改动上面程序中的一条规则，然后用相同的种子重跑 100,000 颗雨滴。

| 变体 | 侵蚀总量 | 结束后平均高度 | 结束后凹坑数 | 看到的现象 |
| --- | --- | --- | --- | --- |
| 上面的程序 | 2,649 | 0.5252 | 516 | 分叉的沟渠，平滑的谷底 |
| 雨滴带着泥沙消亡（去掉规则 5） | 2,827 | **0.5020** | 148 | 整张地图下沉 4.5%，泥土凭空离开世界 |
| 消亡雨滴把泥沙全倒进单个格子 | 6,514 | 0.5256 | **3,162** | 质量守恒了，但地图布满尖刺和凹坑 |
| 速度符号写反（`speed² + dh × gravity`） | 2,249 | 0.5253 | 488 | 雨滴下坡反而减速；侵蚀减少 15%，沟渠变浅 |

（侵蚀总量是三批之和。）

### 1. 凭空消失的泥沙
雨滴走完 30 步或走出边界时，身上还带着泥沙。如果直接丢弃，每颗雨滴都会从世界里带走一点土。100,000 颗雨滴后，平均高度从 0.5256 掉到了 0.5020。长时间烘焙会把整张地图削平，还会让湖泊干涸。应该用笔刷把剩余泥沙铺开（代码中的规则 5）。

### 2. 单点沉积造成的尖刺
把剩余泥沙全塞进一个格子里虽然保住了质量，但会造出一根细尖刺，后面的雨滴绕着它侵蚀，留下满地凹坑：凹坑数从 516 飙升到 3,162。任何加到地图上的东西都应该像挖走时一样，分摊到一个区域内。

### 3. 速度更新里的符号写反
下坡时 `dh` 是负的。如果写成 `speed² + dh × gravity`，雨滴下坡会减速、爬坑反而加速，完全反了。它不会崩溃，地图看起来也依然像被侵蚀过，所以很容易混进正式版本：那份广为流传的 Unity 版本就是算了 `deltaHeight = newHeight − oldHeight`，然后写 `speed = Sqrt(speed² + deltaHeight × gravity)`（撰写本文时在 `Erosion.cs` 第 124 行）。根号里面的值也要钳制到不小于 0，否则雨滴爬出深坑时会算出 NaN，污染它碰到的每一个格子。检查方法很简单：打印一颗雨滴在直坡上的速度，它必须不断上升。

### 4. 挖得比落差还深
如果规则 4 里没有 `min(…, −dh)` 钳制，缓坡上的雨滴可能会挖走比它刚才下降高度还多的泥土，在身后留下一个洞，下一颗雨滴就会掉进去。用半径为 3 的笔刷时这个钳制很少触发（去掉它只会让这里的侵蚀总量增加约 3%，从 2,649 变成 2,732），但用 1 格笔刷时，正是它防止了地图布满孔洞。留着它，开销只是一次 `min`。

### 5. 边界与并行化
在边缘附近出发的雨滴会走出地图，所以最外圈几个格子侵蚀得较少。烘焙时留一圈余量再裁掉即可。在 GPU 上，成千上万颗雨滴并行运行，两颗雨滴可能在同一个 pass 里写同一个格子。要么对整型高度缓冲区使用原子加（atomic add），要么把丢失的更新当成一点额外噪声，并检查平均高度是否依然稳定。

---

## 用雨滴还是用网格？

雨滴侵蚀实现简单，能冲出锐利、分叉的沟渠，但每颗雨滴都是串行的，结果依赖雨滴顺序。另一类方法把水和泥沙存在==网格==（grid）上，求解相邻格子之间的浅水流动：Mei、Decaudin 和 Hu 在 2007 年提出的 GPU 方法是常见起点。它天然适合并行，能模拟静水和河流，形成的河谷更宽更平缓，代价是更高的内存开销和更多参数。在游戏里，常见的分工是离线世界烘焙用网格侵蚀，运行时玩家改造地形时再跑几千颗雨滴。

不管用哪一种，侵蚀都是==烘焙活，不是每帧跑的活==：在编辑器里或世界生成时跑完，把结果存下来，除非地面真的发生了变化，否则绝不要放进游戏主循环。

---

## 什么时候该用它

- 任何玩家会从高处俯瞰或徒步穿过的噪声高度图都适合用它：河谷和冲积扇能立刻带来“真实感”。
- 在每格 1 到 4 m 的分辨率下运行。再细，沟渠看起来像划痕；再粗，沟渠会糊掉。
- 如果风格化世界依赖干净利落的形状来保证可读性，或者地图小到可以直接手工雕刻，就跳过它。

## 参考来源

- Hans Theobald Beyer, [*Implementation of a method for hydraulic erosion*](https://ardordeosis.github.io/implementation-of-a-method-for-hydraulic-erosion/thesis-beyer.pdf), 2015 thesis: the droplet model above.
- Henrik Glass, [erodr](https://github.com/henrikglass/erodr): a small C implementation of Beyer's algorithm.
- Sebastian Lague, [Hydraulic-Erosion](https://github.com/SebLague/Hydraulic-Erosion), 2019: a Unity C# version with the same default parameters used above (inertia 0.05, capacity 4, erode and deposit 0.3, evaporation 0.01, gravity 4, 30 steps, radius 3).
- F. Kenton Musgrave, Craig E. Kolb and Robert S. Mace, *The synthesis and rendering of eroded fractal terrains*, SIGGRAPH 1989, [doi:10.1145/74333.74337](https://doi.org/10.1145/74333.74337): the first erosion of fractal terrain in graphics.
- Xing Mei, Philippe Decaudin and Bao-Gang Hu, [Fast Hydraulic Erosion Simulation and Visualization on GPU](https://inria.hal.science/inria-00402079), Pacific Graphics 2007: the grid alternative.
