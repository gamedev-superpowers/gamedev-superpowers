## 技术评级的算术

匹配系统想在比赛开始之前知道谁会赢。它从来看不到技能，只能看到结果，所以每个评级系统都是一个不断被修正的猜测。本页用三种系统演示这种修正，然后用真实技能已知的玩家来测试其中一种。因为在模拟中，你可以知道他们的真实技能。

下面的每个数字都来自末尾的脚本。

### Elo：按意外程度移动

Elo 为每名玩家保留一个数字。比赛前，它把分差换算成==期望得分==，取值在 0 到 1 之间：

```
E = 1 / (1 + 10^((opponent - own) / 400))
new = own + K * (score - E)          // score: 1 win, 0.5 draw, 0 loss
```

一名 1500 分的玩家遇到一名 1600 分的玩家。期望得分是 1 / (1 + 10^0.25) = 0.360。取 K = 20：

| 结果 | 变化 | 新评分 |
| --- | --- | --- |
| 胜 | 20 × (1 − 0.360) = +12.8 | 1512.8 |
| 负 | 20 × (0 − 0.360) = −7.2 | 1492.8 |

赢过更强的对手得到的分，比输给他失去的分更多。K 决定更新的速度：K 大时会跟上进步中的玩家，K 小时则会忽略一次状态不佳的夜晚。FIDE 对新手使用 40，直到他们打满 30 局；评分在 2400 以下使用 20；达到 2400 之后使用 10。

一个数字无法说明它自己有多可信。打了 3 局后得到的 1500 和打了 3000 局后得到的 1500 看起来一模一样，而 K 只能凭经验来选。

### Glicko-2：把不确定性保留成第二个数字

Glicko-2 保存三个值：评分、==评分偏差==（RD，表示系统对这个评分有多不确定），以及波动率（表示成绩起伏有多大）。它以评分周期为单位更新一次，使用该周期内的所有比赛。新玩家从 1500、RD 350、波动率 0.06 开始。真实实力约有 95% 的概率落在评分加减两倍 RD 的范围内。

Glickman 自己的例子：一名 1500 分、RD 为 200 的玩家先赢了一名 1400 分（RD 30）的对手，然后输给了一名 1550 分（RD 100）和一名 1700 分（RD 300）的对手。

| 对手 | 权重 g（对手评分越不确定，权重越小） | 期望得分 | 实际得分 |
| --- | --- | --- | --- |
| 1400，RD 30 | 0.9955 | 0.639 | 1 |
| 1550，RD 100 | 0.9531 | 0.432 | 0 |
| 1700，RD 300 | 0.7242 | 0.303 | 0 |

新评分为 1464.06，RD 从 200 降到 151.52，波动率变为 0.05999。脚本算出的是 1464.05，因为论文在中间过程中做了取舍。有两点值得注意：对阵不确定的 1700 分对手的那一局，作用较小；而且 RD 下降了，因为这三局就是证据。一名长期不上线的玩家，其 RD 会重新升高，所以他回归时系统会更快地调整他的评分。

### TrueSkill：每名玩家一条钟形曲线

TrueSkill 把每名玩家的技能看作一条钟形曲线，由均值 μ 和宽度 σ 描述。在一场比赛中，玩家的表现等于技能加上宽度为 β 的运气，表现更好的一方获胜。默认值是 μ = 25、σ = 25/3、β = σ/2，另外每场比赛前还会加上一个很小的 τ = σ/100，使 σ 不会冻结在某个值上。

对于一胜一负且无平局的情况：

```
c² = 2β² + σw² + σl²               // all the doubt in this match
t  = (μw − μl) / c                 // how expected the win was
v  = pdf(t) / cdf(t)               // large for an upset, near zero for a sure thing
w  = v (v + t)                     // how much doubt the result removes
μw += (σw² / c) v
μl −= (σl² / c) v
σ² *= 1 − (σ² / c²) w              // each player with their own σ
```

这里 σw² 和 σl² 已经包含了 τ²。下面是两名新玩家的逐步计算：

| 量 | 数值 |
| --- | --- |
| σ² + τ²，每人 | 69.451 |
| β² | 17.361 |
| c = √(2 × 17.361 + 2 × 69.451) | 13.177 |
| t（均值相等） | 0 |
| v = 0.3989 / 0.5 | 0.798 |
| w = 0.798 × 0.798 | 0.637 |
| 获胜者 μ：25 + (69.451 / 13.177) × 0.798 | 29.205 |
| 失败者 μ | 20.795 |
| 双方的 σ：√(69.451 × (1 − 69.451 / 173.625 × 0.637)) | 7.195 |

如果 10% 的比赛以平局结束，获胜就必须超过一个差距，因此它的说服力会大一些：获胜者会升到 29.396，σ 为 7.171，与 Python `trueskill` 包输出的数值一致。

更新的幅度取决于意外程度。假设两名已经稳定的玩家，μ 分别为 30 和 20，σ 都是 3。前者获胜的概率预计为 0.916。如果他赢了，双方的均值各移动 0.21；如果他输了，双方的均值各移动 2.28，大约是前者的十一倍。

### 显示保守的数字

均值只是最佳估计，并不是承诺。TrueSkill 的排行榜按 ==μ − 3σ== 排名，这是玩家很可能已经超过的水平。新账号的初始值是 25 − 3 × 8.33 = 0，随着证据积累逐渐上升，所以三场幸运的胜利不会让它超过一名老手。许多游戏更进一步，把用于匹配的数字隐藏起来，另外用一个单独的段位来显示。

### 它能找到正确的技能吗？

脚本创建了 200 名玩家，其真实技能从初始曲线中抽取，然后让他们进行多轮比赛，每场比赛中的表现是真实技能加上噪声，再用 TrueSkill 为他们评分。先随机配对，然后改为把当前评分相近的人配对。"接近"指的是真实胜率在 30% 到 70% 之间的比赛场数。

| 每人场次 | μ 的误差，随机配对 | μ 的误差，按评分配对 | 接近的比赛，随机配对 | 接近的比赛，按评分配对 |
| --- | --- | --- | --- | --- |
| 5 | 5.12 | 5.05 | 18% | 42% |
| 10 | 3.89 | 3.16 | 15% | 46% |
| 20 | 2.86 | 2.12 | 22% | 72% |
| 40 | 2.22 | 1.54 | 27% | 90% |

误差是 μ 与真实技能之间距离的均方根。"接近"那一列来自一轮 100 场比赛，所以数字会有一点跳动。在所有运行中，93% 到 96% 的玩家真实技能都落在 2σ 之内，因此 σ 对自身的不确定性是诚实的。

按评分配对有两方面的好处：比赛会更接近，而接近的比赛比一边倒的比赛更能让系统学到东西。

请把这张表当作最好的情况来看。模拟中的玩家完全遵循模型，从不进步，从不退出，也从不在队列里等待。

### 真实游戏会在哪里失效

- **团队。** TrueSkill 会把一个队伍里所有人的技能相加。在 Halo 2 的测试版中，在一种模式（小队人数、以夺旗为主）下，它对势均力敌的比赛的预测比 Elo 还差。作者怀疑，在那里这种相加本身就是错误的模型。
- **小队与退出。** TrueSkill 2 为预组队的玩家加入了偏移量，把中途退出计为失败，并使用击杀和死亡数据。在 Halo 5 上，它预测比赛结果的准确率为 68%，而原版只有 52%。
- **进步。** 新玩家进步很快。TrueSkill 2 为最初的几场比赛加入了预期增长，否则系统会跟不上他们。
- **保护这个数字。** TrueSkill 的第一篇论文提到，有些玩家会停止游戏、挑选对手，或者作弊来保住自己的评分。
- **Weng 和 Lin 的更新规则。** 如果因子图对你来说太复杂，他们的闭式规则（OpenSkill 库使用的就是它）只用几行代码就能处理团队和混战，准确度相近。

### 评分不等于匹配

匹配器还必须决定等待多久、服务器可以远到什么程度。Activision 报告称，连接质量和排队时间是首要因素。2024 年初，他们在《现代战争 III》中为北美一半的玩家放宽了技能匹配，结果在随后两周内，90% 的玩家游戏时间减少了，80% 的玩家退出率上升，只有最好的 10% 的玩家有所收益。同一份报告还指出，即使在势均力敌的队伍之间，也会有约 3% 的玩家因为运气而连输五场，所以一些关于匹配被操纵的抱怨，其实只是算术的结果。

### 脚本

```js
// Elo, Glicko-2 and TrueSkill (two players, no draws). Run: node ratings.js
const erf = x => {                       // Abramowitz & Stegun 7.1.26, error < 1.5e-7
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
};
const pdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
const cdf = x => 0.5 * (1 + erf(x / Math.SQRT2));

// ---- Elo -------------------------------------------------------------------
const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
const elo = (a, b, score, k = 20) => a + k * (score - expected(a, b));

// ---- Glicko-2, the eight steps of Glickman's example -------------------------
const SCALE = 173.7178;
function glicko2(player, games, tau = 0.5) {
  const mu = (player.r - 1500) / SCALE, phi = player.rd / SCALE, sigma = player.vol;
  const g = p => 1 / Math.sqrt(1 + 3 * p * p / Math.PI ** 2);
  let inv = 0, sum = 0;
  for (const o of games) {
    const muj = (o.r - 1500) / SCALE, phij = o.rd / SCALE;
    const E = 1 / (1 + Math.exp(-g(phij) * (mu - muj)));
    inv += g(phij) ** 2 * E * (1 - E);
    sum += g(phij) * (o.score - E);
  }
  const v = 1 / inv, delta = v * sum;
  const a = Math.log(sigma * sigma);
  const f = x => {
    const ex = Math.exp(x);
    return ex * (delta * delta - phi * phi - v - ex) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (tau * tau);
  };
  let A = a, B;                                   // step 5: the Illinois method
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else { let k = 1; while (f(a - k * tau) < 0) k++; B = a - k * tau; }
  let fA = f(A), fB = f(B);
  while (Math.abs(B - A) > 1e-6) {
    const C = A + (A - B) * fA / (fB - fA), fC = f(C);
    if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
    B = C; fB = fC;
  }
  const vol = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + vol * vol);
  const phiNew = 1 / Math.sqrt(1 / phiStar ** 2 + 1 / v);
  const muNew = mu + phiNew * phiNew * sum;
  return { r: SCALE * muNew + 1500, rd: SCALE * phiNew, vol };
}

// ---- TrueSkill, one winner and one loser -------------------------------------
const MU = 25, SIGMA = MU / 3, BETA = SIGMA / 2, TAU = SIGMA / 100;
function trueskill(win, lose, drawMargin = 0) {
  const sw2 = win.sigma ** 2 + TAU ** 2, sl2 = lose.sigma ** 2 + TAU ** 2;
  const c = Math.sqrt(2 * BETA ** 2 + sw2 + sl2);
  const t = (win.mu - lose.mu) / c;
  const e = drawMargin / c;
  const v = pdf(t - e) / cdf(t - e);              // how surprising the win was
  const w = v * (v + t - e);                          // how much certainty it buys
  return [
    { mu: win.mu + sw2 / c * v, sigma: Math.sqrt(sw2 * (1 - sw2 / c ** 2 * w)) },
    { mu: lose.mu - sl2 / c * v, sigma: Math.sqrt(sl2 * (1 - sl2 / c ** 2 * w)) },
  ];
}
const winProbability = (a, b) => cdf((a.mu - b.mu) / Math.sqrt(2 * BETA ** 2 + a.sigma ** 2 + b.sigma ** 2));
const conservative = p => p.mu - 3 * p.sigma;

// ---- Checks ------------------------------------------------------------------
console.log('Elo 1500 vs 1600, expected', expected(1500, 1600).toFixed(3),
  '-> win', elo(1500, 1600, 1).toFixed(1), 'loss', elo(1500, 1600, 0).toFixed(1));

const out = glicko2({ r: 1500, rd: 200, vol: 0.06 }, [
  { r: 1400, rd: 30, score: 1 }, { r: 1550, rd: 100, score: 0 }, { r: 1700, rd: 300, score: 0 },
]);
console.log('Glicko-2', out.r.toFixed(2), out.rd.toFixed(2), out.vol.toFixed(6), '(paper, rounded midway: 1464.06 151.52 0.05999)');

const fresh = () => ({ mu: MU, sigma: SIGMA });
const [w, l] = trueskill(fresh(), fresh());
console.log('TrueSkill new vs new: winner', w.mu.toFixed(3), w.sigma.toFixed(3), 'loser', l.mu.toFixed(3), l.sigma.toFixed(3));

// A 10% draw rate widens the win condition by this margin (ppf(0.55) = 0.125661).
const margin = 0.125661 * Math.SQRT2 * BETA;
const [dw, dl] = trueskill(fresh(), fresh(), margin);
console.log('TrueSkill with 10% draws', dw.mu.toFixed(3), dw.sigma.toFixed(3), '(trueskill.org: 29.396 7.171)');

const strong = { mu: 30, sigma: 3 }, weak = { mu: 20, sigma: 3 };
console.log('P(30 beats 20)', winProbability(strong, weak).toFixed(3));
for (const [a, b, name] of [[strong, weak, 'expected win'], [weak, strong, 'upset']]) {
  const [x, y] = trueskill(a, b);
  console.log(name, 'winner', (x.mu - a.mu).toFixed(2), 'loser', (y.mu - b.mu).toFixed(2));
}

// Can the update find a known skill? 200 players, true skills from the prior, random pairs.
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function trial(matchmade, rounds) {
  seed = 7;
  const players = Array.from({ length: 200 }, () => ({ true: MU + SIGMA * gauss(), ...fresh() }));
  const rows = [];
  for (let round = 1; round <= rounds; round++) {
    const order = matchmade
      ? [...players].sort((a, b) => a.mu - b.mu)
      : [...players].map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    let close = 0;
    for (let i = 0; i < order.length; i += 2) {
      const a = order[i], b = order[i + 1];
      const pa = a.true + BETA * gauss(), pb = b.true + BETA * gauss();
      const trueP = cdf((a.true - b.true) / (Math.SQRT2 * BETA));
      if (trueP > 0.3 && trueP < 0.7) close++;
      const [win, lose] = pa > pb ? [a, b] : [b, a];
      const [nw, nl] = trueskill(win, lose);
      Object.assign(win, nw); Object.assign(lose, nl);
    }
    if ([5, 10, 20, 40].includes(round)) {
      const rmse = Math.sqrt(players.reduce((s, p) => s + (p.mu - p.true) ** 2, 0) / players.length);
      const inside = players.filter(p => Math.abs(p.mu - p.true) < 2 * p.sigma).length / players.length;
      const sig = players.reduce((s, p) => s + p.sigma, 0) / players.length;
      rows.push({ games: round, rmse: rmse.toFixed(2), meanSigma: sig.toFixed(2), within2sigma: (inside * 100).toFixed(0) + '%', closeMatches: (close / 100 * 100).toFixed(0) + '%' });
    }
  }
  return rows;
}
console.log('random pairing'); console.table(trial(false, 40));
console.log('pairing by rating'); console.table(trial(true, 40));
```
