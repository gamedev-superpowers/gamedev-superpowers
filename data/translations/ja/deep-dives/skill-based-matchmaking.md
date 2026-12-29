## スキルレーティングの計算

マッチメーカーは、試合が行われる前に誰が勝つかを知りたいと考えます。マッチメーカーが見るのは実力ではなく結果だけなので、どのレーティングシステムも、修正されていく推測にすぎません。このページでは三つのシステムで修正の仕組みを順に追い、そのあと一つを、実力が既知のプレイヤーに対して試します。シミュレーションでは、実力を知ることができるからです。

以下の数字はすべて、末尾のスクリプトから出てきたものです。

### Elo: 意外さの分だけ動く

Elo はプレイヤーごとに一つの数を保持します。試合の前に、差を 0 から 1 の間の==期待スコア==に変換します。

```
E = 1 / (1 + 10^((opponent - own) / 400))
new = own + K * (score - E)          // score: 勝ち 1、引き分け 0.5、負け 0
```

1500 のプレイヤーが 1600 のプレイヤーと対戦します。期待スコアは 1 / (1 + 10^0.25) = 0.360 です。K = 20 とすると:

| 結果 | 変化 | 新しいレーティング |
| --- | --- | --- |
| 勝ち | 20 × (1 − 0.360) = +12.8 | 1512.8 |
| 負け | 20 × (0 − 0.360) = −7.2 | 1492.8 |

強い相手に勝つと得られる分は、その相手に負けたときの損失より大きくなります。K は速さを決めます。K が大きいと、上達中のプレイヤーに追従し、K が小さいと、調子の悪い夜を無視します。FIDE は、新規のプレイヤーに 30 試合を終えるまで 40 を使い、レーティングが 2400 未満では 20、達すると 10 を使います。

一つの数字では、自分自身をどれだけ信頼してよいかを表せません。3 試合後の 1500 と、3,000 試合後の 1500 は同じに見えますが、K は経験則で選ばなければなりません。

### Glicko-2: 不確かさを二つ目の数字として保つ

Glicko-2 は、レーティング、==レーティングの偏差==（RD、システムがどれくらい不確かか）、そしてボラティリティ（結果がどれくらい不規則だったか）を保存します。レーティング期間ごとに一度だけ更新し、その期間のすべての試合を使います。新規のプレイヤーは 1500、RD 350、ボラティリティ 0.06 から始まり、本当の実力は約 95% の確率で、レーティングの plus or minus 2 RD の範囲に入るはずです。

Glickman 自身の例です。1500（RD 200）のプレイヤーが 1400（RD 30）に勝ち、その後 1550（RD 100）と 1700（RD 300）に負けます。

| 相手 | 重み g（相手のレーティングが不確かなほど小さい） | 期待スコア | 実際 |
| --- | --- | --- | --- |
| 1400、RD 30 | 0.9955 | 0.639 | 1 |
| 1550、RD 100 | 0.9531 | 0.432 | 0 |
| 1700、RD 300 | 0.7242 | 0.303 | 0 |

新しいレーティングは 1464.06 になり、RD は 200 から 151.52 に下がり、ボラティリティは 0.05999 に動きます。スクリプトは 1464.05 を得ます。論文が途中で丸めるからです。注目すべき点は二つあります。不確かな 1700 のプレイヤーに対する結果は、より小さく数えられます。そして、三試合が証拠として働くので、RD は下がりました。試合から離れたプレイヤーは RD が戻るので、復帰したときにシステムはより速く動かします。

### TrueSkill: プレイヤーごとの釣り鐘曲線

TrueSkill は、各プレイヤーの実力を、平均 μ と幅 σ をもつ釣り鐘曲線として扱います。一試合では、プレイヤーは実力に幅 β の運を足したものとして振る舞い、よりよい結果を出したほうが勝ちます。既定値は μ = 25、σ = 25/3、β = σ/2 で、さらに各試合の前に小さな τ = σ/100 を加えて、σ が凍りつかないようにします。

勝者一人と敗者一人、引き分けなしの場合:

```
c² = 2β² + σw² + σl²               // この試合にあるすべての不確かさ
t  = (μw − μl) / c                 // 勝利がどれだけ予想されていたか
v  = pdf(t) / cdf(t)               // 番狂わせなら大きく、確実な勝ちならほぼ 0
w  = v (v + t)                     // 結果がどれだけ不確かさを取り除くか
μw += (σw² / c) v
μl −= (σl² / c) v
σ² *= 1 − (σ² / c²) w              // 各プレイヤーが自分の σ をもつ
```

ここで σw² と σl² には、すでに τ² が含まれています。新規のプレイヤー二人を、一段ずつ追います。

| 量 | 値 |
| --- | --- |
| σ² + τ²、各 | 69.451 |
| β² | 17.361 |
| c = √(2 × 17.361 + 2 × 69.451) | 13.177 |
| t（平均が等しい） | 0 |
| v = 0.3989 / 0.5 | 0.798 |
| w = 0.798 × 0.798 | 0.637 |
| 勝者の μ: 25 + (69.451 / 13.177) × 0.798 | 29.205 |
| 敗者の μ | 20.795 |
| 両者の σ: √(69.451 × (1 − 69.451 / 173.625 × 0.637)) | 7.195 |

試合の 10% が引き分けになるなら、勝ちは一定の幅を超えなければならないので、勝者はもう少し多く評価されます。勝者は 29.396、σ は 7.171 になります。これは Python の `trueskill` パッケージが出力する値と同じです。

更新は意外さに従います。どちらも σ 3 の、落ち着いた二人のプレイヤー、μ 30 と μ 20 を取ります。一人目が勝つ確率は 0.916 と予想されます。その通りに勝つと、それぞれの平均は 0.21 動きます。負けると、それぞれが 2.28 動きます。約 11 倍です。

### 慎重な数字を見せる

平均は最善の推測であって、約束ではありません。TrueSkill のリーダーボードは ==μ − 3σ== で順位を付けます。これは、プレイヤーがほぼ確実にその上にいるレベルです。新しいアカウントは 25 − 3 × 8.33 = 0 から始まり、証拠が集まるにつれて上昇するので、三回のまぐれ勝ちでベテランを追い越すことはありません。多くのゲームは、さらに進めて、マッチメイキングの数字を隠し、表示用には別のランクを使います。

### 正しい実力を見つけられるか？

スクリプトは、開始の曲線から引いた本当の実力をもつ 200 人のプレイヤーを作り、各ラウンドで、実力に雑音を足したものを実際のパフォーマンスとして試合を行い、TrueSkill で評価します。最初はランダムに組み合わせ、次に現在のレーティングが近い者同士を組み合わせます。「近い」は、両者の実際の勝率が 30% から 70% の間にある試合を数えます。

| 各自の試合数 | μ の誤差、ランダム | μ の誤差、レーティング順 | 接戦の試合、ランダム | 接戦の試合、レーティング順 |
| --- | --- | --- | --- | --- |
| 5 | 5.12 | 5.05 | 18% | 42% |
| 10 | 3.89 | 3.16 | 15% | 46% |
| 20 | 2.86 | 2.12 | 22% | 72% |
| 40 | 2.22 | 1.54 | 27% | 90% |

誤差は、μ と本当の実力との間の二乗平均平方根の距離です。接戦の列は 100 試合の一ラウンドなので、少し跳ねます。すべての実行で、本当の実力が 2σ の内側に収まったプレイヤーは 93% から 96% で、σ は自分の不確かさについて正直だと言えます。

レーティング順に組むと、二つの点で役立ちます。試合が接戦になり、接戦は一方的な試合よりシステムに多くを教えます。

この表は最良の場合として読んでください。シミュレーションのプレイヤーは、モデルに正確に従い、上達せず、やめず、待ち行列で待つこともありません。

### 実際のゲームで壊れる場所

- **チーム。** TrueSkill はチームの実力を足し合わせます。Halo 2 のベータでは、一つのモード、つまり主にキャプチャー・ザ・フラッグの少人数チームで、Elo より接戦の予測が下手でした。作者たちは、そこでは足し算が誤ったモデルだったのではないかと疑っています。
- **パーティーと途中離脱。** TrueSkill 2 は、組まれたグループのためのオフセットを加え、途中離脱を負けとして数え、キルとデスを使います。Halo 5 では、予測の正確さは 68% で、元の TrueSkill の 52% を上回りました。
- **上達。** 新規のプレイヤーは速く上達します。TrueSkill 2 は最初の試合の上で期待される伸びを加えます。そうしないと、システムは彼らに遅れてしまいます。
- **数字を守る。** 最初の TrueSkill の論文は、一部のプレイヤーが、レーティングを保つために遊ぶのをやめたり、相手を選んだり、不正をしたりすることを指摘しています。
- **Weng と Lin の更新。** 因子グラフは大げさすぎるという場合、彼らの閉じた形の規則（OpenSkill ライブラリで使われています）が、数行でチームと乱戦を扱い、精度も近いものになります。

### レーティングはマッチメイキングではない

マッチャーは、どれくらい待つか、サーバーがどれくらい遠くてもよいかも決めなければなりません。Activision の報告では、接続と待ち時間が最も重要です。2024 年の初めに、Modern Warfare III で北米のプレイヤーの半分に対して、マッチングのスキル部分を緩めたところ、その後の二週間で 90% のプレイヤーが遊ぶ時間を減らし、80% のプレイヤーで途中離脱が増え、利益を得たのは上位 10% だけでした。同じ報告は、同等のチーム同士でも、約 3% のプレイヤーは偶然によって 5 試合連続で負けることを指摘しています。したがって、マッチが不正だという苦情の一部は、単なる計算です。

### スクリプト

```js
// Elo、Glicko-2、TrueSkill（二人、引き分けなし）。実行: node ratings.js
const erf = x => {                       // Abramowitz & Stegun 7.1.26、誤差 < 1.5e-7
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
};
const pdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
const cdf = x => 0.5 * (1 + erf(x / Math.SQRT2));

// ---- Elo -------------------------------------------------------------------
const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
const elo = (a, b, score, k = 20) => a + k * (score - expected(a, b));

// ---- Glicko-2、Glickman の例の八つのステップ -------------------------------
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
  let A = a, B;                                   // ステップ 5: Illinois 法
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

// ---- TrueSkill、勝者一人と敗者一人 -----------------------------------------
const MU = 25, SIGMA = MU / 3, BETA = SIGMA / 2, TAU = SIGMA / 100;
function trueskill(win, lose, drawMargin = 0) {
  const sw2 = win.sigma ** 2 + TAU ** 2, sl2 = lose.sigma ** 2 + TAU ** 2;
  const c = Math.sqrt(2 * BETA ** 2 + sw2 + sl2);
  const t = (win.mu - lose.mu) / c;
  const e = drawMargin / c;
  const v = pdf(t - e) / cdf(t - e);              // この勝利がどれだけ意外だったか
  const w = v * (v + t - e);                          // この結果がどれだけ確信を買うか
  return [
    { mu: win.mu + sw2 / c * v, sigma: Math.sqrt(sw2 * (1 - sw2 / c ** 2 * w)) },
    { mu: lose.mu - sl2 / c * v, sigma: Math.sqrt(sl2 * (1 - sl2 / c ** 2 * w)) },
  ];
}
const winProbability = (a, b) => cdf((a.mu - b.mu) / Math.sqrt(2 * BETA ** 2 + a.sigma ** 2 + b.sigma ** 2));
const conservative = p => p.mu - 3 * p.sigma;

// ---- 確認 ------------------------------------------------------------------
console.log('Elo 1500 vs 1600, expected', expected(1500, 1600).toFixed(3),
  '-> win', elo(1500, 1600, 1).toFixed(1), 'loss', elo(1500, 1600, 0).toFixed(1));

const out = glicko2({ r: 1500, rd: 200, vol: 0.06 }, [
  { r: 1400, rd: 30, score: 1 }, { r: 1550, rd: 100, score: 0 }, { r: 1700, rd: 300, score: 0 },
]);
console.log('Glicko-2', out.r.toFixed(2), out.rd.toFixed(2), out.vol.toFixed(6), '(paper, rounded midway: 1464.06 151.52 0.05999)');

const fresh = () => ({ mu: MU, sigma: SIGMA });
const [w, l] = trueskill(fresh(), fresh());
console.log('TrueSkill new vs new: winner', w.mu.toFixed(3), w.sigma.toFixed(3), 'loser', l.mu.toFixed(3), l.sigma.toFixed(3));

// 引き分けが 10% あると、勝ちの条件はこの幅だけ広がる（ppf(0.55) = 0.125661）。
const margin = 0.125661 * Math.SQRT2 * BETA;
const [dw, dl] = trueskill(fresh(), fresh(), margin);
console.log('TrueSkill with 10% draws', dw.mu.toFixed(3), dw.sigma.toFixed(3), '(trueskill.org: 29.396 7.171)');

const strong = { mu: 30, sigma: 3 }, weak = { mu: 20, sigma: 3 };
console.log('P(30 beats 20)', winProbability(strong, weak).toFixed(3));
for (const [a, b, name] of [[strong, weak, 'expected win'], [weak, strong, 'upset']]) {
  const [x, y] = trueskill(a, b);
  console.log(name, 'winner', (x.mu - a.mu).toFixed(2), 'loser', (y.mu - b.mu).toFixed(2));
}

// 更新は既知の実力を見つけられるか？ 200 人、事前分布からの真の実力、ランダムな組み合わせ。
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
