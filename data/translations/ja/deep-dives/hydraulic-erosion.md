## ノイズの地形がにせものに見える理由

フラクタルノイズは、一行のコードで山を作ります。ハイキングをしたことがある人なら、それが違うとすぐにわかります。ノイズは ==統計的にはどこでも同じ== です。どの斜面も同じくらいごつごつしていて、山と谷は上下を逆にしただけの同じ形で、互いに何もつながっていません。本物の地形は水によって形作られます。雨は坂を流れ下り、水路に集まり、木の枝のように分かれる谷を削ります。運んでいた土は、斜面が平らになるところに落とします。そのため谷底は滑らかになり、どの沢の麓にも土砂の扇状地が広がります。

そのほとんどを得るのに、流体力学は要りません。必要なのは、数十万個の仮想の雨粒です。それぞれが数十ステップのあいだ斜面に従って進み、速くなるときには土を拾い、遅くなるときにはそれを置きます。これは ==雨粒の侵食== で、Hans Theobald Beyer が 2015 年の論文で説明した粒子法です。Sebastian Lague の広く真似された Unity 実装も、Henrik Glass の小さな C プログラム `erodr` も、この方法に従っています。

---

## 五つの規則でできたモデル

各雨粒は四つの数を持ちます。向き、==速さ==、==水== の量、==土砂== の量です。雨粒は、ランダムな場所で速さ 1、水 1、土砂 0 から始まり、最大 30 ステップまで次を繰り返します：

1. **下り坂へ向きを変える。** 雨粒の位置での高さの勾配を読みます（周囲の四つのセルからの双線形補間）。新しい向き＝古い向き × 慣性 − 勾配 × (1 − 慣性)、そして正規化します。慣性 0.05 は、水がほとんど斜面に従い、どの小さな凹凸でもジグザグに動かないことを意味します。
2. **その向きへ一セル動き、** 高さの変化 `dh` を測ります（負なら下り坂です）。
3. **運べる量（容量）を求めます。** 速く、満杯の雨粒が急な下り坂にあると、より多くを運べます：`capacity = max(−dh × speed × water × 4, 0.01)`。小さな下限は、平らな地面の雨粒が一度にすべてを落としてしまうのを防ぎます。
4. **侵食するか、堆積させます。** 雨粒が容量より多くを運んでいるか、あるいは今まさに窪みへ *上り坂* で入ったなら、堆積させます。窪みを深さまで埋め、そうでなければ余分な分の 30% を落とします。それ以外では、余っている容量の 30% を侵食します。その分は半径 3 のセルの ==ブラシ== に広げ、`−dh` を超えることはありません。そのため、雨粒が今まさに作った落差より深い穴を掘ることはありません。
5. **速さと水を更新します。** 下り坂では、高さが速さに変わります：`speed = sqrt(speed² − dh × gravity)`。その後、水の 1% が蒸発します。これでゆっくりと容量が減り、古い雨粒は積んでいた荷を下ろします。

これがモデルのすべてです。各規則は、特定の不自然さを止めるために存在します。下の失敗の場合は、それを計測したものです。

---

## 完全なプログラム

これは `node erode.mjs` でそのまま動きます（パッケージは不要です）。だいたい 0 から 1 の高さを持つ 256 × 256 の fBm の高さマップを作り、それを三回のまとまりで侵食し、何が変わったかを表示します。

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
最大 100,000 個の雨粒を、ランダムな山の上から次々と流します。それらが一緒になって谷を削ります。

1. 雨粒はどこかに落ち、最大 30 ステップまで、一度に一セルずつ下り坂を転がります。
2. 急な斜面の速い雨粒は、多くの土を運べます。余裕があるあいだは、周りのすべてのセルから少しずつ掘り起こします。
3. 速度が落ちたり、上り坂に進んだりすると、運びすぎているので一部を置きます。
4. 落ちるにつれて速さを得て、少しずつ乾いていきます。
5. 最後には、まだ運んでいるものを残します。そのため土は動きますが、消えることはありません。
6. 最後の部分は、10,000、40,000、100,000 個の雨粒の後に山を計測します。
```

一回の実行の出力です（数値はシードだけで決まるので、正確に繰り返されます）：

| これまでの雨粒 | このまとまりで侵食された土 | 平均の高さ | 窪み（八方向のすべてより低いセル） |
| --- | --- | --- | --- |
| 0 | – | 0.5256 | 595 |
| 10,000 | 433 単位 | 0.5255 | 732 |
| 40,000 | 894 単位 | 0.5254 | 563 |
| 100,000 | 1,322 単位 | 0.5252 | 516 |

「単位」は高さ 1 のセル一つ分です。つまり 100,000 個の雨粒は、約 2,650 セル分の土を斜面から谷へ動かし、その間も平均の高さは出発点から 0.1% 以内に収まりました。静かなデスクトップ CPU では、シングルスレッドの Node で 100,000 個の雨粒が一秒未満で終わりました。負荷がかかると、同じ実行に数秒かかりました。自分のマシンで計測してください。

> [!NOTE] コストは雨粒の数で増え、マップの大きさでは増えない
> 雨粒は最大 30 ステップで、侵食の各ステップはブラシの 29 セルに触れます。仕事量は、マップの大きさに関係なく、おおよそ `雨粒の数 × 30 × 29` 回のセルの更新です。四倍のマップで同じ見た目を保つには、雨粒を四倍にしてください。

---

## 失敗の場合の計測

各行は、上のプログラムの規則を一つだけ変え、同じシードで同じ 100,000 個の雨粒を再実行したものです。

| 変種 | 侵食された土 | その後の平均の高さ | その後の窪み | 見えるもの |
| --- | --- | --- | --- | --- |
| 上のプログラム | 2,649 | 0.5252 | 516 | 枝分かれした水路、滑らかな谷底 |
| 雨粒が土砂を運んだまま死ぬ（規則 5 なし） | 2,827 | **0.5020** | 148 | マップ全体が 4.5% 沈む。土が世界から消える |
| 死んだ雨粒が荷を一つのセルに落とす | 6,514 | 0.5256 | **3,162** | 量は保たれるが、マップがとげと窪みで覆われる |
| 速度の符号を反転（`speed² + dh × gravity`） | 2,249 | 0.5253 | 488 | 雨粒が下り坂で遅くなる。侵食が 15% 少なく、水路が浅い |

（侵食の合計は、三つのまとまりを足したものです。）

### 1. 消えてしまう土砂

30 ステップの上限に達した雨粒や、縁から外に出てしまった雨粒も、まだ土砂を運んでいます。それを捨てると、雨粒が一つ現れるたびに、世界から少しずつ土が取り除かれます。10 万個の雨粒で、平均の高さは 0.5256 から 0.5020 へ下がりました。長い焼き込みでは、マップ全体が平らになり、湖が干上がってしまいます。残りはブラシで広げてください（コードの規則 5）。

### 2. 一点への堆積によるとげ

残りをすべて一つのセルに置くと、量は保たれますが、細いとげができます。次の雨粒がその周りを侵食して窪みを残します。窪みは 516 ではなく 3,162 になります。マップに加えるものは、取り除くものと同じく、広がった範囲に分けて置いてください。

### 3. 速度の更新での符号の誤り

`dh` は下り坂で負です。`speed² + dh × gravity` と書くと、雨粒は下るときに速さを失い、窪みから上るときに速さを得てしまいます。これは逆です。クラッシュはせず、マップも侵食されたように見えるので、出荷しやすいのが厄介です。よく真似される Unity 版は、`deltaHeight = newHeight − oldHeight` を計算し、その後 `speed = Sqrt(speed² + deltaHeight × gravity)` としています（`Erosion.cs`、執筆時点で 124 行目）。平方根の中の値も 0 で下限を設けてください。そうしないと、深い窪みから上る雨粒が NaN を生み、触れたすべてのセルを壊します。直線の斜面で雨粒の速さを記録して確かめてください。速さは上がらなければなりません。

### 4. 落差より深く掘る

規則 4 の `min(…, −dh)` の制限がないと、緩やかな斜面の雨粒は、失った高さより多くの土を取ってしまい、後ろに穴を残します。次の雨粒がその穴に落ちます。半径 3 のブラシでは、この制限が働くことはめったにありません（取り除くと、侵食の合計が約 3% 増えました。2,649 に対して 2,732 です）。しかし、1 セルのブラシでは、この制限がマップを穴だらけにするのを防ぎます。残してください。コストは `min` が一つだけです。

### 5. 縁と並列化

縁の近くから始まる雨粒は縁から外へ出てしまうので、外側の数セルは侵食が少なくなります。余白を焼き込んでから切り取ってください。GPU では、何千もの雨粒が並列に動き、同じパスで二つの雨粒が同じセルに書き込むことがあります。整数の高さバッファへのアトミック加算を使うか、失われた更新を少しの余分なノイズとして受け入れ、平均の高さが保たれているか確かめてください。

---

## 雨粒か、グリッドか

雨粒による侵食は単純で、鋭く枝分かれした水路を作りますが、雨粒の一つ一つは順番に処理されるので、結果は雨粒の順序に依存します。もう一つの系統は、水と土砂をグリッドに保存し、隣り合うセルの間で浅い水の流れを解きます。Mei、Decaudin、Hu の 2007 年の GPU 手法が、ふつうの出発点です。これは完全に並列化でき、たまりの水や川もシミュレーションでき、より滑らかで幅の広い谷を生みます。その代わり、メモリとパラメータが増えます。ゲームでは、オフラインの世界の焼き込みにはグリッドの侵食を使い、プレイヤーが地形を変えるときの実行時には数千個の雨粒を使う、という分け方がよく使われます。

どちらの方法でも、侵食は ==フレームではなく、焼き込み== です。エディターか世界の生成で実行し、結果を保存してください。地面が実際に変わるのでない限り、ゲームのループの中では決して実行しないでください。

---

## 使うとき

- プレイヤーが上から見たり、歩いたりする、ノイズの高さマップには、どれにでも使ってください。谷と土砂の扇状地は、すぐに「本物らしく」見えます。
- セルあたり 1 から 4 m の解像度で実行してください。それより細かいと水路が引っかき傷のように見えます。粗いと、水路が消えてしまいます。
- 見やすさが整った形に依存する様式化された世界や、手で彫れるほど小さなマップでは、使わないでください。

## 出典

- Hans Theobald Beyer、[*Implementation of a method for hydraulic erosion*](https://ardordeosis.github.io/implementation-of-a-method-for-hydraulic-erosion/thesis-beyer.pdf)、2015 年の論文：上の雨粒のモデル。
- Henrik Glass、[erodr](https://github.com/henrikglass/erodr)：Beyer のアルゴリズムの小さな C 実装。
- Sebastian Lague、[Hydraulic-Erosion](https://github.com/SebLague/Hydraulic-Erosion)、2019 年：上で使った既定のパラメータ（慣性 0.05、容量 4、侵食と堆積 0.3、蒸発 0.01、重力 4、30 ステップ、半径 3）と同じ、Unity の C# 版。
- F. Kenton Musgrave、Craig E. Kolb、Robert S. Mace、*The synthesis and rendering of eroded fractal terrains*、SIGGRAPH 1989、[doi:10.1145/74333.74337](https://doi.org/10.1145/74333.74337)：コンピューターグラフィックスで初めて、フラクタルな地形を侵食させた論文。
- Xing Mei、Philippe Decaudin、Bao-Gang Hu、[Fast Hydraulic Erosion Simulation and Visualization on GPU](https://inria.hal.science/inria-00402079)、Pacific Graphics 2007：グリッドによる代替手法。
