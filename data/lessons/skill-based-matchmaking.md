## The arithmetic behind a skill rating

A matchmaker wants to know who will win before the match is played. It never sees skill, only results, so every rating system is ==a guess that gets corrected==. This page works through the correction in three of them and then tests one against players whose real skill is known, because in a simulation you can know it.

Every number below comes out of the script at the end.

### Elo: move by the surprise

Elo keeps one number per player. Before a match it turns the gap into an ==expected score==, between 0 and 1:

```
E = 1 / (1 + 10^((opponent - own) / 400))
new = own + K * (score - E)          // score: 1 win, 0.5 draw, 0 loss
```

A 1500 player meets a 1600 player. The expected score is 1 / (1 + 10^0.25) = 0.360. With K = 20:

| Result | Change | New rating |
| --- | --- | --- |
| Win | 20 × (1 − 0.360) = +12.8 | 1512.8 |
| Loss | 20 × (0 − 0.360) = −7.2 | 1492.8 |

Beating a stronger player pays more than losing to them costs. K sets the speed: a large K follows a player who is improving, a small K ignores a bad evening. FIDE uses 40 for new players until they have played 30 games, 20 below a rating of 2400 and 10 once a player has reached it.

One number cannot say how much to trust itself. A 1500 after three games and a 1500 after three thousand look the same, and K has to be picked by rule of thumb.

### Glicko-2: keep the doubt as a second number

Glicko-2 stores a rating, a ==rating deviation== (RD, how unsure the system is) and a volatility (how erratic the results have been). It updates once per rating period, using all the games in it. New players start at 1500, RD 350, volatility 0.06, and about 95% of the time the real strength should lie within the rating plus or minus two RD.

Glickman's own example: a player at 1500 with RD 200 beats a 1400 (RD 30), then loses to a 1550 (RD 100) and a 1700 (RD 300).

| Opponent | Weight g (smaller when their rating is unsure) | Expected score | Actual |
| --- | --- | --- | --- |
| 1400, RD 30 | 0.9955 | 0.639 | 1 |
| 1550, RD 100 | 0.9531 | 0.432 | 0 |
| 1700, RD 300 | 0.7242 | 0.303 | 0 |

The new rating is 1464.06, the RD falls from 200 to 151.52 and the volatility moves to 0.05999. The script gets 1464.05 because the paper rounds on the way. Two things to notice: the result against the unsure 1700 player counts for less, and the RD dropped because three games are evidence. A player who stays away gets their RD back up, so the system moves them faster when they return.

### TrueSkill: a bell curve per player

TrueSkill treats each player's skill as a ==bell curve== with a mean μ and a width σ. In one match a player performs at their skill plus some luck of width β, and the better performance wins. The defaults are μ = 25, σ = 25/3, β = σ/2, plus a small τ = σ/100 added before each match so that σ never freezes.

For one winner and one loser, with no draws:

```
c² = 2β² + σw² + σl²               // all the doubt in this match
t  = (μw − μl) / c                 // how expected the win was
v  = pdf(t) / cdf(t)               // large for an upset, near zero for a sure thing
w  = v (v + t)                     // how much doubt the result removes
μw += (σw² / c) v
μl −= (σl² / c) v
σ² *= 1 − (σ² / c²) w              // each player with their own σ
```

Here σw² and σl² already include τ². Two new players, step by step:

| Quantity | Value |
| --- | --- |
| σ² + τ², each | 69.451 |
| β² | 17.361 |
| c = √(2 × 17.361 + 2 × 69.451) | 13.177 |
| t (equal means) | 0 |
| v = 0.3989 / 0.5 | 0.798 |
| w = 0.798 × 0.798 | 0.637 |
| Winner μ: 25 + (69.451 / 13.177) × 0.798 | 29.205 |
| Loser μ | 20.795 |
| σ of both: √(69.451 × (1 − 69.451 / 173.625 × 0.637)) | 7.195 |

If 10% of matches are drawn, a win has to clear a margin, so it says a little more: the winner lands on 29.396 with σ 7.171, the same figures the Python `trueskill` package prints.

The update follows surprise: ==an upset moves both players much further==. Take two settled players, μ 30 and μ 20, both with σ 3. The first is expected to win with probability 0.916. If they win, each mean moves by 0.21. If they lose, each moves by 2.28, about eleven times more.

### Show a careful number

The mean is the best guess, not a promise. TrueSkill's leaderboard ranks by ==μ − 3σ==, a level the player is very likely above. A new account starts at 25 − 3 × 8.33 = 0 and climbs as evidence arrives, so three lucky wins do not put it over a veteran. Many games go further and keep the matchmaking number hidden, with a separate rank for display.

### Checking it against known skill

The script creates 200 players with a real skill drawn from the starting curve, plays rounds of matches in which performance is real skill plus noise, and rates them with TrueSkill. It pairs them at random, then pairs neighbors in current rating. "Close" counts the matches in which the real chance of each side was between 30% and 70%.

| Games each | Error of μ, random | Error of μ, paired by rating | Close matches, random | Close matches, paired by rating |
| --- | --- | --- | --- | --- |
| 5 | 5.12 | 5.05 | 18% | 42% |
| 10 | 3.89 | 3.16 | 15% | 46% |
| 20 | 2.86 | 2.12 | 22% | 72% |
| 40 | 2.22 | 1.54 | 27% | 90% |

Error is the root mean square distance between μ and real skill. The close column is one round of 100 matches, so it jumps a little. In all the runs the real skill stayed within 2σ for 93% to 96% of players, so σ is telling the truth about its own doubt.

Pairing by rating helps twice: matches get close, and ==close matches teach the system more== than one-sided ones.

Read the table as the best case. The simulated players follow the model exactly, never improve, never quit and never wait in a queue.

### Where real games break it

- **Teams.** TrueSkill adds up the skills in a team. In the Halo 2 beta it predicted tight matches worse than Elo in one mode, small teams, mostly Capture the Flag, and the authors suspect that addition was the wrong model there.
- **Squads and quitting.** TrueSkill 2 adds an offset for premade groups, counts a quit as a loss and uses kills and deaths. On Halo 5 it predicted match outcomes with 68% accuracy against 52% for the original.
- **Improvement.** ==New players get better fast==. TrueSkill 2 adds an expected gain over the first matches, or the system lags behind them.
- **Protecting the number.** The first TrueSkill paper notes that some players stop playing, pick their opponents or cheat to keep a rating.
- **Weng and Lin's updates.** If the factor graph is too much machinery, their closed-form rules (used by the OpenSkill library) handle teams and free-for-all in a few lines, with similar accuracy.

### Rating is not matchmaking

The matcher also has to choose ==how long to wait and how far away== a server may be. Activision reports that connection and time to match come first. When they loosened the skill part of matching in Modern Warfare III for half of the North American players in early 2024, 90% of players came back less in the following two weeks, quits rose for 80% and only the best 10% gained. The same report notes that even between equal teams, about 3% of players will lose five games in a row by chance, so some complaints about rigged matches are arithmetic.

### The script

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
