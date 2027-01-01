// Hundreds of matches roll down a table as marbles. The rule of each table tilts it: a bonus for the leader makes a ridge,
// help for the loser makes a valley. A flag stands where the side ahead goes on to win nine times out of ten.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 400, FIGHTS = 20, GAMES = 400, EDGE = 9; // a lead is drawn up to EDGE fights
  const RED = '#ff6f59', BLUE = '#3fb6c9';
  const TABLES = [
    { kind: 'snow', label: 'Leader gets more', low: '#7a3f78', high: '#f0a5b4' },
    { kind: 'flat', label: 'No bonus', low: '#4b5a92', high: '#b9c8ec' },
    { kind: 'help', label: 'Loser gets more', low: '#2f6f6a', high: '#a9dfc0' },
  ];
  const logistic = (x) => 1 / (1 + Math.exp(-x));
  // Chance that red, the better side, wins the next fight.
  const chance = (kind, lead, P) => logistic(P.skill * 0.7 + (kind === 'snow' ? 0.3 * P.bonus * lead : kind === 'help' && !P.earned ? -0.3 * P.bonus * lead : 0));
  // What a fight pays. An earned comeback leaves the odds alone and pays more for beating a side that is ahead.
  const pay = (kind, lead, side, P) => (kind === 'help' && P.earned && lead * side < 0 ? 1 + 0.35 * P.bonus * Math.min(6, Math.abs(lead)) : 1);
  const drift = (kind, lead, P) => { const p = chance(kind, lead, P); return p * pay(kind, lead, 1, P) - (1 - p) * pay(kind, lead, -1, P); };

  function play(kind, P, seed) {
    const r = U.rng(seed), games = [];
    for (let g = 0; g < GAMES; g++) {
      const leads = new Float32Array(FIGHTS + 1);
      for (let k = 0; k < FIGHTS; k++) { const side = r() < chance(kind, leads[k], P) ? 1 : -1; leads[k + 1] = leads[k] + side * pay(kind, leads[k], side, P); }
      let end = leads[FIGHTS]; if (Math.abs(end) < 0.01) end = r() < 0.5 ? -0.5 : 0.5; // a level match goes to one more even fight
      games.push({ leads, win: Math.sign(end), sway: r() - 0.5 });
    }
    let decided = FIGHTS + 1;
    for (let k = FIGHTS; k > 0; k--) {
      let ahead = 0, kept = 0;
      for (const g of games) if (Math.abs(g.leads[k]) > 0.01) { ahead++; if (Math.sign(g.leads[k]) === g.win) kept++; }
      if (!ahead || kept / ahead < 0.9) break;
      decided = k;
    }
    const half = FIGHTS / 2, open = games.filter((g) => Math.abs(g.leads[half]) > 0.01);
    return { games, decided, back: open.filter((g) => Math.sign(g.leads[half]) !== g.win).length / Math.max(1, open.length), better: games.filter((g) => g.win > 0).length / GAMES };
  }

  // Height of the table over the lead: the pull of the rule, added up. A marble rolls the way the rule pushes.
  function relief(kind, P) {
    const even = { ...P, skill: 0 }, z = new Float32Array(25); let sum = 0;
    for (let i = 13; i < 25; i++) { const lead = ((i - 12.5) / 12) * EDGE; sum -= drift(kind, lead, even) * (EDGE / 12); z[i] = sum; }
    for (let i = 0; i < 12; i++) z[i] = z[24 - i];
    const lowest = Math.min(...z), highest = Math.max(...z), scale = Math.min(13, 46 / Math.max(0.01, highest - lowest));
    return z.map((v) => (v - (lowest + highest) / 2) * scale);
  }
  const zAt = (z, lead) => { const x = U.clamp((lead / EDGE) * 12 + 12, 0, 24), i = Math.min(23, Math.floor(x)); return U.lerp(z[i], z[i + 1], x - i); };

  function project(w, lead, time, z) { // time 0 = back edge, 1 = front edge
    const near = 0.62 + 0.38 * time;
    return [w / 2 + (U.clamp(lead, -EDGE, EDGE) / EDGE) * (w / 2 - 14) * near, 78 + 206 * (time * 0.72 + time * time * 0.28) - z * near * Math.min(1, 0.35 + time * 2), near];
  }
  function paint(table, z, w, high) {
    const el = document.createElement('canvas'); el.width = w * 2; el.height = high * 2;
    const c = el.getContext('2d'); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, high); sky.addColorStop(0, '#2b2548'); sky.addColorStop(1, '#171529'); c.fillStyle = sky; c.fillRect(0, 0, w, high);
    const glow = c.createRadialGradient(w / 2, 90, 5, w / 2, 90, w * 0.7); glow.addColorStop(0, `${table.high}55`); glow.addColorStop(1, `${table.high}00`); c.fillStyle = glow; c.fillRect(0, 0, w, high);
    const lo = [1, 3, 5].map((k) => parseInt(table.low.slice(k, k + 2), 16)), hi = [1, 3, 5].map((k) => parseInt(table.high.slice(k, k + 2), 16));
    const rows = 40;
    for (let j = 0; j < rows; j++) for (let i = 0; i < 24; i++) {
      const l0 = ((i - 12) / 12) * EDGE, l1 = ((i - 11) / 12) * EDGE;
      const a = project(w, l0, j / rows, z[i]), b = project(w, l1, j / rows, z[i + 1]), d = project(w, l1, (j + 1) / rows, z[i + 1]), e = project(w, l0, (j + 1) / rows, z[i]);
      const lit = U.clamp(0.52 + (z[i + 1] - z[i]) * 0.07 + (z[i] + z[i + 1]) * 0.006 + ((Math.floor(j / 2) + (i >> 1)) % 2 ? 0.05 : -0.02) + j / rows * 0.12, 0, 1);
      c.fillStyle = c.strokeStyle = `rgb(${lo.map((v, k) => Math.round(U.lerp(v, hi[k], lit))).join(',')})`; c.lineWidth = 0.7;
      c.beginPath(); for (const p of [a, b, d, e]) c.lineTo(p[0], p[1]); c.closePath(); c.fill(); c.stroke();
    }
    // The thick front edge of the table.
    c.beginPath(); for (let i = 0; i < 25; i++) { const p = project(w, ((i - 12) / 12) * EDGE, 1, z[i]); c.lineTo(p[0], p[1]); }
    c.lineTo(w - 14, 316); c.lineTo(14, 316); c.closePath(); c.fillStyle = table.low; c.fill(); c.fillStyle = 'rgba(14,10,30,0.3)'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 25; i++) { const p = project(w, ((i - 12) / 12) * EDGE, 1, z[i]); c.lineTo(p[0], p[1]); } c.stroke();
    c.setLineDash([4, 5]); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); for (let j = 0; j <= 10; j++) { const p = project(w, 0, j / 10, z[12]); c.lineTo(p[0], p[1]); } c.stroke();
    return el;
  }
  const keyOf = (P) => `${P.bonus}|${P.skill}|${P.earned}`;
  function build(P) {
    return { key: keyOf(P), tables: TABLES.map((table, i) => ({ ...play(table.kind, P, 11 + i), z: relief(table.kind, P), image: null, balls: [], next: 0, wait: 0 })) };
  }

  define('systemic-feedback', {
    h: H,
    fidelity: 'model', modelNote: 'Each match is 20 fights. Real matches have many more things that help a side. The numbers describe this toy, not any game.',
    hint: 'Each marble is a match rolling from its first fight to its last. The flag marks where the side ahead wins 9 times out of 10. Move the bonus and watch the flag.',
    params: [
      { k: 'bonus', label: 'Size of the bonus', min: 0, max: 1, step: 0.05, v: 0.6 },
      { k: 'skill', label: 'Red is better by', min: 0, max: 1, step: 0.05, v: 0.3 },
      { k: 'earned', label: 'Comebacks must be earned', type: 'bool', v: false },
    ],
    init(P) { const S = { t: 0, ...build(P) }; for (let k = 0; k < 40; k++) this.update(S, 0.05, P); return S; },
    update(S, dt, P) {
      if (S.key !== keyOf(P)) Object.assign(S, build(P));
      S.t += dt;
      for (const T of S.tables) {
        T.wait -= dt;
        if (T.wait <= 0) { T.wait = 0.085; T.balls.push({ g: T.games[T.next], u: 0 }); T.next = (T.next + 1) % GAMES; }
        for (const b of T.balls) b.u += dt / 4.2;
        while (T.balls.length && T.balls[0].u > 1.09) T.balls.shift();
      }
    },
    draw(ctx, S) {
      ctx.fillStyle = '#171529'; ctx.fillRect(0, 0, W, H);
      U.pair(ctx, H, TABLES.map((table, i) => ({ label: table.label, good: null, verdict: S.tables[i].decided > FIGHTS ? 'Open to the last fight' : `Decided at fight ${S.tables[i].decided} of ${FIGHTS}` })), (c, w, top, bottom, i) => {
        const T = S.tables[i];
        T.image ||= paint(TABLES[i], T.z, w, H);
        c.drawImage(T.image, 0, 0, w, H);
        const flagAt = T.decided <= FIGHTS ? T.decided / FIGHTS : null;
        const flag = () => {
          const front = [-1, 1].map((s) => project(w, s * EDGE, flagAt, zAt(T.z, s * EDGE)));
          c.strokeStyle = '#ffe28a'; c.lineWidth = 2.5; c.beginPath(); for (let k = 0; k <= 24; k++) { const p = project(w, ((k - 12) / 12) * EDGE, flagAt, T.z[k]); c.lineTo(p[0], p[1]); } c.stroke();
          const [x, y] = front[1]; c.fillStyle = '#fff6df'; c.fillRect(x - 2, y - 36, 3, 37); c.fillStyle = '#ffc94a'; c.beginPath(); c.moveTo(x - 2, y - 36);
          for (let k = 1; k <= 6; k++) c.lineTo(x - 2 - k * 4, y - 35 + Math.sin(S.t * 5 - k * 0.8) * 1.6); for (let k = 6; k >= 0; k--) c.lineTo(x - 2 - k * 4, y - 20 + Math.sin(S.t * 5 - k * 0.8) * 1.6); c.fill();
        };
        let planted = flagAt == null;
        // The list runs from the oldest marble to the newest, so the far ones are at its end.
        for (let n = T.balls.length - 1; n >= 0; n--) {
          const b = T.balls[n], u = Math.min(1, b.u), f = u * FIGHTS, k = Math.min(FIGHTS - 1, Math.floor(f)), s = f - k;
          if (!planted && u > flagAt) { flag(); planted = true; }
          const lead = U.lerp(b.g.leads[k], b.g.leads[k + 1], s * s * (3 - 2 * s)) + b.g.sway * 0.9;
          const [x, y, near] = project(w, lead, u, zAt(T.z, lead)), r = 5.6 * near, fall = Math.max(0, b.u - 1) * 11;
          const color = b.u >= 1 ? (b.g.win > 0 ? RED : BLUE) : Math.abs(lead) < 0.5 ? '#fff3d8' : lead > 0 ? RED : BLUE;
          c.fillStyle = 'rgba(20,12,40,0.35)'; c.beginPath(); c.ellipse(x + 2, y + 1, r, r * 0.45, 0, 0, 7); if (!fall) c.fill();
          c.globalAlpha = 1 - fall * 0.5; const by = y - r + fall * fall * 30;
          U.circle(c, x, by, r, color); U.circle(c, x + r * 0.15, by + r * 0.2, r * 0.72, 'rgba(255,255,255,0.14)'); U.circle(c, x - r * 0.3, by - r * 0.35, r * 0.28, 'rgba(255,255,255,0.85)'); c.globalAlpha = 1;
        }
        if (!planted) flag();
        c.fillStyle = '#0f0d20'; c.beginPath(); c.roundRect(14, 322, w - 28, 15, 7); c.fill();
        const mid = 16 + (w - 32) * (1 - T.better);
        c.fillStyle = BLUE; c.beginPath(); c.roundRect(16, 324, Math.max(6, mid - 17), 11, 5); c.fill(); c.fillStyle = RED; c.beginPath(); c.roundRect(mid + 1, 324, Math.max(6, w - 17 - mid), 11, 5); c.fill();
        U.text(c, `Red wins ${Math.round(T.better * 100)}%`, w / 2, 357, '#ffb3a4', 13, 'center');
        U.text(c, `Comebacks ${Math.round(T.back * 100)}%`, w / 2, 54, '#dcd6f2', 13, 'center');
      });
    },
  });
})();
