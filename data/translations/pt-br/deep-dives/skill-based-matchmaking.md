## A aritmética por trás de um rating de habilidade

O matchmaker quer saber quem vai vencer antes de a partida acontecer. O sistema nunca vê a habilidade, só os resultados, então todo sistema de rating é um palpite que vai sendo corrigido. Esta página percorre a correção em três deles e depois testa um contra jogadores cuja habilidade real é conhecida, porque em uma simulação dá para saber.

Todo número abaixo sai do script no final.

### Elo: mova pela surpresa

O Elo guarda um número por jogador. Antes de uma partida, ele transforma a diferença em um ==placar esperado==, entre 0 e 1:

```
E = 1 / (1 + 10^((opponent - own) / 400))
new = own + K * (score - E)          // score: 1 vitória, 0.5 empate, 0 derrota
```

Um jogador de 1500 enfrenta um de 1600. O placar esperado é 1 / (1 + 10^0.25) = 0.360. Com K = 20:

| Resultado | Variação | Novo rating |
| --- | --- | --- |
| Vitória | 20 × (1 − 0.360) = +12.8 | 1512.8 |
| Derrota | 20 × (0 − 0.360) = −7.2 | 1492.8 |

Vencer um jogador mais forte rende mais do que perder para ele custa. O K define a velocidade: um K grande acompanha quem está melhorando, um K pequeno ignora uma noite ruim. A FIDE usa 40 para jogadores novos até que joguem 30 partidas, 20 abaixo de 2400 de rating, e 10 depois que o jogador chega lá.

Um número só não consegue dizer quanto confiar em si mesmo. Um 1500 depois de três partidas e um 1500 depois de três mil parecem iguais, e o K precisa ser escolhido por regra de bolso.

### Glicko-2: guarde a dúvida como um segundo número

O Glicko-2 guarda um rating, um ==rating deviation== (RD, quão incerto o sistema está) e uma volatilidade (quão erráticos têm sido os resultados). Ele atualiza uma vez por período de rating, usando todas as partidas dele. Jogadores novos começam em 1500, RD 350, volatilidade 0.06, e em cerca de 95% das vezes a força real deve estar dentro do rating mais ou menos dois RD.

O exemplo do próprio Glickman: um jogador de 1500 com RD 200 vence um de 1400 (RD 30), depois perde para um de 1550 (RD 100) e um de 1700 (RD 300).

| Adversário | Peso g (menor quando o rating dele é incerto) | Placar esperado | Real |
| --- | --- | --- | --- |
| 1400, RD 30 | 0.9955 | 0.639 | 1 |
| 1550, RD 100 | 0.9531 | 0.432 | 0 |
| 1700, RD 300 | 0.7242 | 0.303 | 0 |

O novo rating é 1464.06, o RD cai de 200 para 151.52 e a volatilidade vai para 0.05999. O script chega a 1464.05 porque o artigo arredonda pelo caminho. Duas coisas para notar: o resultado contra o jogador incerto de 1700 conta menos, e o RD caiu porque três partidas são evidência. Quem fica afastado tem o RD aumentado de volta: o RD volta a subir, então o sistema move o jogador mais rápido quando ele retorna.

### TrueSkill: uma curva de sino por jogador

O TrueSkill trata a habilidade de cada jogador como uma curva de sino, com média μ e largura σ. Em uma partida, o jogador rende a sua habilidade mais uma sorte de largura β, e o melhor desempenho vence. Os padrões são μ = 25, σ = 25/3, β = σ/2, mais um pequeno τ = σ/100 somado antes de cada partida, para que σ nunca congele.

Para um vencedor e um perdedor, sem empates:

```
c² = 2β² + σw² + σl²               // toda a dúvida desta partida
t  = (μw − μl) / c                 // quão esperada foi a vitória
v  = pdf(t) / cdf(t)               // grande para uma zebra, perto de zero para algo certo
w  = v (v + t)                     // quanta dúvida o resultado remove
μw += (σw² / c) v
μl −= (σl² / c) v
σ² *= 1 − (σ² / c²) w              // cada jogador com o seu próprio σ
```

Aqui σw² e σl² já incluem τ². Dois jogadores novos, passo a passo:

| Grandeza | Valor |
| --- | --- |
| σ² + τ², cada um | 69.451 |
| β² | 17.361 |
| c = √(2 × 17.361 + 2 × 69.451) | 13.177 |
| t (médias iguais) | 0 |
| v = 0.3989 / 0.5 | 0.798 |
| w = 0.798 × 0.798 | 0.637 |
| μ do vencedor: 25 + (69.451 / 13.177) × 0.798 | 29.205 |
| μ do perdedor | 20.795 |
| σ de ambos: √(69.451 × (1 − 69.451 / 173.625 × 0.637)) | 7.195 |

Se 10% das partidas terminam empatadas, uma vitória precisa passar de uma margem, então ela diz um pouco mais: o vencedor fica em 29.396, com σ 7.171, os mesmos números que o pacote Python `trueskill` imprime.

A atualização segue a surpresa. Pegue dois jogadores estabelecidos, μ 30 e μ 20, ambos com σ 3. O primeiro deve vencer com probabilidade 0,916. Se vencer, a média de cada um se move 0,21. Se perder, cada uma se move 2,28, cerca de onze vezes mais.

### Mostre um número cuidadoso

A média é o melhor palpite, não uma promessa. O ranking do TrueSkill ordena por ==μ − 3σ==, um nível que o jogador quase certamente supera. Uma conta nova começa em 25 − 3 × 8.33 = 0 e sobe conforme as evidências chegam, então três vitórias de sorte não a colocam acima de um veterano. Muitos jogos vão além e mantêm o número do matchmaking escondido, com uma classificação separada para exibir.

### Ele acha a habilidade certa?

O script cria 200 jogadores com habilidade real sorteada da curva inicial, faz rodadas de partidas em que o desempenho é a habilidade real mais ruído, e os avalia com TrueSkill. Ele os pareia ao acaso e depois pareia vizinhos pelo rating atual. "Equilibrada" conta as partidas em que a chance real de cada lado ficou entre 30% e 70%.

| Partidas cada | Erro de μ, ao acaso | Erro de μ, pareado por rating | Partidas equilibradas, ao acaso | Partidas equilibradas, pareado por rating |
| --- | --- | --- | --- | --- |
| 5 | 5.12 | 5.05 | 18% | 42% |
| 10 | 3.89 | 3.16 | 15% | 46% |
| 20 | 2.86 | 2.12 | 22% | 72% |
| 40 | 2.22 | 1.54 | 27% | 90% |

O erro é a raiz do erro quadrático médio entre μ e a habilidade real. A coluna de equilibradas é uma rodada de 100 partidas, por isso oscila um pouco. Em todas as execuções, a habilidade real ficou dentro de 2σ para 93% a 96% dos jogadores, então o σ diz a verdade sobre a própria dúvida.

Parear por rating ajuda duas vezes: as partidas ficam equilibradas, e partidas equilibradas ensinam mais ao sistema do que partidas desequilibradas.

Leia a tabela como o melhor caso. Os jogadores simulados seguem o modelo exatamente, nunca melhoram, nunca desistem e nunca esperam em uma fila.

### Onde jogos reais o quebram

- **Equipes.** O TrueSkill soma as habilidades de uma equipe. Na beta do Halo 2, ele previu partidas apertadas pior do que o Elo em um modo, equipes pequenas, principalmente Capture the Flag, e os autores suspeitam que essa soma era o modelo errado ali.
- **Esquadrões e desistências.** O TrueSkill 2 adiciona um deslocamento para grupos pré-montados, conta uma desistência como derrota e usa abates e mortes. No Halo 5, ele previu o resultado das partidas com 68% de acerto, contra 52% do original.
- **Evolução.** Jogadores novos melhoram rápido. O TrueSkill 2 adiciona um ganho esperado nas primeiras partidas, ou o sistema fica atrás deles.
- **Proteger o número.** O primeiro artigo do TrueSkill observa que alguns jogadores param de jogar, escolhem os adversários ou trapaceiam para manter um rating.
- **As atualizações de Weng e Lin.** Se o grafo de fatores é máquina demais, as regras em forma fechada deles (usadas pela biblioteca OpenSkill) tratam equipes e todos contra todos (free-for-all) em poucas linhas, com precisão parecida.

### Rating não é matchmaking

O matcher também precisa escolher quanto tempo esperar e quão longe um servidor pode estar. A Activision relata que conexão e tempo até a partida vêm primeiro. Quando afrouxaram a parte de habilidade do matchmaking em Modern Warfare III, para metade dos jogadores da América do Norte no início de 2024, 90% dos jogadores passaram a voltar menos nas duas semanas seguintes, as desistências subiram para 80%, e só os 10% melhores ganharam. O mesmo relatório observa que, mesmo entre equipes iguais, cerca de 3% dos jogadores vão perder cinco partidas seguidas por acaso, então algumas reclamações sobre partidas manipuladas são aritmética.

### O script

```js
// Elo, Glicko-2 e TrueSkill (dois jogadores, sem empates). Rodar: node ratings.js
const erf = x => {                       // Abramowitz & Stegun 7.1.26, erro < 1.5e-7
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x < 0 ? -y : y;
};
const pdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
const cdf = x => 0.5 * (1 + erf(x / Math.SQRT2));

// ---- Elo -------------------------------------------------------------------
const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
const elo = (a, b, score, k = 20) => a + k * (score - expected(a, b));

// ---- Glicko-2, os oito passos do exemplo de Glickman -------------------------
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
  let A = a, B;                                   // passo 5: o método de Illinois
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

// ---- TrueSkill, um vencedor e um perdedor -------------------------------------
const MU = 25, SIGMA = MU / 3, BETA = SIGMA / 2, TAU = SIGMA / 100;
function trueskill(win, lose, drawMargin = 0) {
  const sw2 = win.sigma ** 2 + TAU ** 2, sl2 = lose.sigma ** 2 + TAU ** 2;
  const c = Math.sqrt(2 * BETA ** 2 + sw2 + sl2);
  const t = (win.mu - lose.mu) / c;
  const e = drawMargin / c;
  const v = pdf(t - e) / cdf(t - e);              // quão surpreendente foi a vitória
  const w = v * (v + t - e);                          // quanta certeza ela compra
  return [
    { mu: win.mu + sw2 / c * v, sigma: Math.sqrt(sw2 * (1 - sw2 / c ** 2 * w)) },
    { mu: lose.mu - sl2 / c * v, sigma: Math.sqrt(sl2 * (1 - sl2 / c ** 2 * w)) },
  ];
}
const winProbability = (a, b) => cdf((a.mu - b.mu) / Math.sqrt(2 * BETA ** 2 + a.sigma ** 2 + b.sigma ** 2));
const conservative = p => p.mu - 3 * p.sigma;

// ---- Verificações ------------------------------------------------------------------
console.log('Elo 1500 vs 1600, expected', expected(1500, 1600).toFixed(3),
  '-> win', elo(1500, 1600, 1).toFixed(1), 'loss', elo(1500, 1600, 0).toFixed(1));

const out = glicko2({ r: 1500, rd: 200, vol: 0.06 }, [
  { r: 1400, rd: 30, score: 1 }, { r: 1550, rd: 100, score: 0 }, { r: 1700, rd: 300, score: 0 },
]);
console.log('Glicko-2', out.r.toFixed(2), out.rd.toFixed(2), out.vol.toFixed(6), '(paper, rounded midway: 1464.06 151.52 0.05999)');

const fresh = () => ({ mu: MU, sigma: SIGMA });
const [w, l] = trueskill(fresh(), fresh());
console.log('TrueSkill new vs new: winner', w.mu.toFixed(3), w.sigma.toFixed(3), 'loser', l.mu.toFixed(3), l.sigma.toFixed(3));

// Uma taxa de 10% de empates amplia a condição de vitória por esta margem (ppf(0.55) = 0.125661).
const margin = 0.125661 * Math.SQRT2 * BETA;
const [dw, dl] = trueskill(fresh(), fresh(), margin);
console.log('TrueSkill with 10% draws', dw.mu.toFixed(3), dw.sigma.toFixed(3), '(trueskill.org: 29.396 7.171)');

const strong = { mu: 30, sigma: 3 }, weak = { mu: 20, sigma: 3 };
console.log('P(30 beats 20)', winProbability(strong, weak).toFixed(3));
for (const [a, b, name] of [[strong, weak, 'expected win'], [weak, strong, 'upset']]) {
  const [x, y] = trueskill(a, b);
  console.log(name, 'winner', (x.mu - a.mu).toFixed(2), 'loser', (y.mu - b.mu).toFixed(2));
}

// A atualização consegue achar uma habilidade conhecida? 200 jogadores, habilidades reais do prior, pares aleatórios.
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
