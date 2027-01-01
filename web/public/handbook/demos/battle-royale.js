// A toy island seen from above: fifty pawns land, loot, run from the storm and meet. The strip below counts where the deaths fall
// in the match, so the wait, the speed and the place of the circle can be read as a rhythm.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 404, MAP = 346, K = 0.36; // K: canvas units for a meter, so the first circle of 500 m is 180
  const COUNT = 50, FIRST = 500, FAST = 32; // seconds of the match in one real second
  const LAND = [300, 148]; // half sizes of the island
  const PHASES = [[240, 180, 0.5, 0.4], [120, 90, 0.25, 1], [90, 60, 0.12, 3], [60, 45, 0.05, 5], [30, 60, 0, 8]]; // wait s, shrink s, share of the first radius, damage a second
  const TOWNS = [[150, 104, 6], [262, 80, 4], [410, 92, 7], [530, 140, 4], [95, 190, 3], [214, 186, 7], [338, 176, 5], [456, 214, 6], [150, 262, 4], [300, 272, 6], [395, 292, 3], [556, 238, 3]];
  const HATS = ['#ff6b57', '#ffd35c', '#5cc8ff', '#ff9ed0', '#ffffff', '#ff9f45', '#a7f070', '#c9a6ff'];
  const shore = (x, y) => { const a = Math.hypot((x - W / 2) / LAND[0], (y - MAP / 2) / LAND[1]); return a + (U.vnoise(x / 46, y / 46, 4) - 0.5) * 0.34 + (U.vnoise(x / 15, y / 15, 9) - 0.5) * 0.08; };
  const HOUSES = (() => { const r = U.rng(5), out = []; TOWNS.forEach(([x, y, n], t) => { for (let k = 0; k < n; k++) { const a = k * 2.4, d = 7 + 7.5 * Math.sqrt(k) * 1.15; out.push({ x: x + Math.cos(a) * d * 1.2, y: y + Math.sin(a) * d * 0.85, t, w: 9 + r() * 4, c: ['#e2603f', '#f0a13c', '#4f86c6', '#d9486e'][Math.floor(r() * 4)] }); } }); return out; })();

  let island = null;
  function paint() {
    const small = document.createElement('canvas'); small.width = W; small.height = MAP;
    const s = small.getContext('2d'), img = s.createImageData(W, MAP), d = img.data;
    const hill = (x, y) => U.vnoise(x / 60, y / 60, 2) + U.vnoise(x / 24, y / 24, 3) * 0.35;
    for (let y = 0; y < MAP; y++) for (let x = 0; x < W; x++) {
      const e = shore(x, y), i = (y * W + x) * 4; let c;
      if (e > 1.16) c = [38, 128, 158]; else if (e > 1.06) c = [58, 158, 176]; else if (e > 1) c = [112, 200, 196]; else if (e > 0.93) c = [244, 222, 160];
      else {
        const h = hill(x, y), slope = (h - hill(x + 2, y + 2)) * 9; c = h > 0.92 ? [122, 176, 92] : h > 0.62 ? [142, 196, 98] : [164, 212, 108];
        const g = 1 + U.clamp(-slope, -0.16, 0.16); c = [c[0] * g, c[1] * g, c[2] * g];
      }
      const n = (U.hash(x, y, 7) - 0.5) * 7; d[i] = c[0] + n; d[i + 1] = c[1] + n; d[i + 2] = c[2] + n; d[i + 3] = 255;
    }
    s.putImageData(img, 0, 0);
    island = document.createElement('canvas'); island.width = W * 2; island.height = MAP * 2;
    const c = island.getContext('2d'); c.scale(2, 2); c.drawImage(small, 0, 0);
    c.strokeStyle = '#ecd9a0'; c.lineWidth = 3; c.lineCap = 'round'; c.setLineDash([]);
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [8, 9], [9, 10], [0, 5], [6, 9], [7, 11], [2, 7], [1, 6]]) { const p = TOWNS[a], q = TOWNS[b]; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo((p[0] + q[0]) / 2 + (q[1] - p[1]) * 0.16, (p[1] + q[1]) / 2 - (q[0] - p[0]) * 0.1, q[0], q[1]); c.stroke(); }
    const r = U.rng(11), trees = [];
    for (let k = 0; k < 420; k++) { const x = r() * W, y = r() * MAP; if (shore(x, y) < 0.9 && U.vnoise(x / 40, y / 40, 21) > 0.52 && TOWNS.every((t) => Math.hypot(t[0] - x, t[1] - y) > 31)) trees.push([x, y, 3.4 + r() * 2.4]); }
    trees.sort((a, b) => a[1] - b[1]);
    for (const [x, y, q] of trees) { U.circle(c, x + 2, y + 2.4, q, 'rgba(30,70,50,.3)'); U.circle(c, x, y, q, '#3f8a55'); U.circle(c, x - q * 0.25, y - q * 0.3, q * 0.6, '#62ad62'); }
    for (const h of HOUSES) {
      c.fillStyle = 'rgba(40,60,40,.32)'; c.fillRect(h.x - h.w / 2 + 2, h.y - 4 + 2.5, h.w, 9);
      c.fillStyle = h.c; c.fillRect(h.x - h.w / 2, h.y - 4.5, h.w, 9); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(h.x - h.w / 2, h.y - 4.5, h.w, 4); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(h.x - h.w / 2, h.y - 0.6, h.w, 1.2);
    }
  }

  const phase = (k, P) => { const [wait, shrink, share, dps] = PHASES[k]; return { wait: wait * P.wait, shrink: shrink / P.speed, r: FIRST * K * share, dps }; };
  const total = (P) => PHASES.reduce((sum, p) => sum + p[0] * P.wait + p[1] / P.speed, 0);

  function next(S, P) {
    const c = S.ring, q = phase(S.k, P), room = Math.max(0, c.r - q.r), a = S.rand() * Math.PI * 2;
    const d = P.place === 'Same middle' ? 0 : P.place === 'At the edge' ? room : Math.sqrt(S.rand()) * room;
    let x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
    for (let n = 0; n < 12 && shore(x, y) > 0.85; n++) { const b = a + n * 0.55; x = c.x + Math.cos(b) * d; y = c.y + Math.sin(b) * d; }
    S.from = { ...c }; S.to = { x, y, r: q.r }; S.at = 0;
  }
  function start(seed, P, ahead) {
    const rand = U.rng(seed), S = { seed, rand, t: 0, k: 0, at: 0, ring: { x: W / 2 + (rand() - 0.5) * 130, y: MAP / 2 + (rand() - 0.5) * 24, r: FIRST * K }, men: [], shots: [], graves: [], deaths: [], over: 0, left: COUNT, real: 0, line: [] };
    for (let n = 0; n < COUNT; n++) {
      const h = HOUSES[Math.floor(rand() * HOUSES.length)];
      S.men.push({ x: h.x + (rand() - 0.5) * 26, y: h.y + (rand() - 0.5) * 22, hp: 100, gear: 0, out: 0, foe: null, cool: 0, goal: null, busy: 0, late: rand(), bold: 0.3 + rand() * 0.7, hat: HATS[n % HATS.length], hit: 0, hop: rand() * 6, drop: rand() * 14, seen: new Set() });
    }
    next(S, P); for (let t = 0; t < ahead; t += 0.5) step(S, 0.5, P);
    return S;
  }

  function kill(S, m) { m.hp = 0; S.left--; S.deaths.push(S.t); S.graves.push({ x: m.x, y: m.y, c: m.hat, age: 0 }); }
  function step(S, h, P) {
    S.t += h; const ring = S.ring, q = S.k < PHASES.length ? phase(S.k, P) : null, run = 5 * K * h;
    if (P.on && q) {
      S.at += h; const f = U.clamp((S.at - q.wait) / q.shrink, 0, 1);
      ring.x = U.lerp(S.from.x, S.to.x, f); ring.y = U.lerp(S.from.y, S.to.y, f); ring.r = U.lerp(S.from.r, S.to.r, f);
      if (f >= 1) { S.k++; if (S.k < PHASES.length) next(S, P); }
    }
    const dps = q ? q.dps : 8, alive = S.men.filter((m) => m.hp > 0);
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j], d = Math.hypot(a.x - b.x, a.y - b.y) / K; if (d > 75 || (a.foe && b.foe)) continue;
      // at close range both always notice. Farther away it depends on who dares to shoot.
      const dare = (d < 14 ? 0.0055 : 0.0012) * (a.bold * (0.25 + a.gear) + b.bold * (0.25 + b.gear)) * (S.t > 40 ? 1 : 0);
      if (S.rand() < dare * h) { a.foe = a.foe || b; b.foe = b.foe || a; }
    }
    for (const m of alive) {
      if (m.hp <= 0) continue; m.hit = Math.max(0, m.hit - h / 8);
      if (S.t < m.drop) continue;
      const far = Math.hypot(m.x - ring.x, m.y - ring.y);
      if (P.on && far > ring.r) { m.out += h; m.hp -= dps * (1 + m.out / 30) * h; if (m.hp <= 0) { kill(S, m); continue; } } else m.out = Math.max(0, m.out - h);
      if (m.foe && (m.foe.hp <= 0 || Math.hypot(m.foe.x - m.x, m.foe.y - m.y) / K > 110)) { if (m.foe.hp <= 0) { m.gear = Math.min(1, m.gear + 0.25); m.hp = Math.min(100, m.hp + 25); } m.foe = null; }
      const to = S.to, away = P.on && q ? Math.hypot(m.x - to.x, m.y - to.y) - to.r : -1, need = away / (5 * K), spare = q ? q.wait + q.shrink * 0.55 - S.at : 0;
      const flee = away > 0 && need * 1.15 + 12 + m.late * 70 > spare;
      if (flee && (!m.goal || !m.goal.safe || Math.hypot(m.goal.x - to.x, m.goal.y - to.y) > to.r + 1)) { const a = Math.atan2(m.y - to.y, m.x - to.x) + (S.rand() - 0.5) * 1.1, d = to.r * (0.25 + S.rand() * 0.6); m.goal = { x: to.x + Math.cos(a) * d, y: to.y + Math.sin(a) * d, safe: true }; m.busy = 0; }
      if (m.foe) {
        const b = m.foe, a = Math.atan2(b.y - m.y, b.x - m.x); m.cool -= h;
        if (!flee) { m.x += Math.cos(a + 1.5 * Math.sign(Math.sin(S.t / 5 + m.hop))) * run * 0.45; m.y += Math.sin(a + 1.5 * Math.sign(Math.sin(S.t / 5 + m.hop))) * run * 0.45; }
        if (m.cool <= 0) { m.cool = 2.4 + S.rand() * 1.5; const hit = S.rand() < 0.3 + 0.35 * m.gear; S.shots.push({ x: m.x, y: m.y, tx: b.x + (hit ? 0 : (S.rand() - 0.5) * 16), ty: b.y + (hit ? 0 : (S.rand() - 0.5) * 16), age: 0 }); if (hit) { b.hp -= 16 + 22 * m.gear; b.hit = 1; if (b.hp <= 0) kill(S, b); } }
        if (!flee) continue;
      }
      if (m.busy > 0) { m.busy -= h; if (m.busy <= 0) m.gear = Math.min(1, m.gear + 0.2); continue; }
      if (!m.goal) {
        if (m.gear > 0.75) continue; // geared up and safe, so it hides and waits
        let best = null, score = 1e9; HOUSES.forEach((o, n) => { if (m.seen.has(n) || (P.on && Math.hypot(o.x - to.x, o.y - to.y) > to.r && S.k > 0)) return; const d = Math.hypot(o.x - m.x, o.y - m.y) + S.rand() * 30; if (d < score) { score = d; best = n; } });
        if (best == null) continue; m.seen.add(best); m.goal = { x: HOUSES[best].x + (S.rand() - 0.5) * 8, y: HOUSES[best].y + 6, loot: true };
      }
      const dx = m.goal.x - m.x, dy = m.goal.y - m.y, d = Math.hypot(dx, dy);
      if (d < run * 1.2) { if (m.goal.loot) m.busy = 14 + S.rand() * 14; m.goal = null; } else { m.x += dx / d * run; m.y += dy / d * run; m.hop += h * 0.5; }
    }
  }

  define('battle-royale', {
    h: H, tip: 'Tap the island to place the next circle',
    hint: 'The white ring is where the storm will stop next. Tap the island to put it somewhere else. Then switch the storm off and see how many are still hiding at the end.',
    fidelity: 'model', modelNote: 'The fifty players follow simple rules: loot the nearest house, leave when the time gets short, shoot at somebody near. One real second is 32 seconds of the match, and the waits, speeds and damage are those of the example in the lesson.',
    params: [
      { k: 'on', label: 'Storm closes in', type: 'bool', v: true },
      { k: 'wait', label: 'Waiting time', min: 0.25, max: 2, step: 0.25, v: 1, unit: 'x' },
      { k: 'speed', label: 'Storm speed', min: 0.5, max: 4, step: 0.5, v: 1, unit: 'x' },
      { k: 'place', label: 'Next circle', type: 'select', options: ['Random', 'Same middle', 'At the edge'], v: 'Random' },
    ],
    init: (P) => start(3, P, 165),
    update(S, dt, P, I) {
      S.real += dt;
      if (P.place !== S.place) { if (S.place && S.k < PHASES.length) { const at = S.at; next(S, P); if (at < phase(S.k, P).wait) S.at = at; } S.place = P.place; }
      if (I.mouse.clicked && I.mouse.y < MAP && P.on && S.k < PHASES.length && !S.over) {
        const r = S.to.r, room = Math.max(0, S.ring.r - r), dx = I.mouse.x - S.ring.x, dy = I.mouse.y - S.ring.y, d = Math.hypot(dx, dy), f = d > room ? room / (d || 1) : 1, wait = phase(S.k, P).wait;
        S.from = { ...S.ring }; S.to = { x: S.ring.x + dx * f, y: S.ring.y + dy * f, r }; S.at = Math.min(S.at, wait); S.tap = 1;
      }
      S.tap = Math.max(0, (S.tap || 0) - dt * 2);
      for (const s of S.shots) s.age += dt; while (S.shots.length && S.shots[0].age > 0.45) S.shots.shift();
      for (const g of S.graves) g.age += dt;
      if (S.over) { S.over += dt; if (S.over > 3.2) Object.assign(S, start(S.seed + 1, P, 0), { place: P.place }); return; }
      const n = Math.ceil(dt * FAST / 0.5); for (let k = 0; k < n && !S.over; k++) { step(S, dt * FAST / n, P); if (S.left <= 1 || S.t > Math.max(975, total(P)) + 60) S.over = 0.001; }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H, '#1d2440'); if (!island) paint();
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, MAP); ctx.clip(); ctx.drawImage(island, 0, 0, W, MAP);
      for (const g of S.graves) { const s = Math.min(1, g.age * 5); ctx.fillStyle = 'rgba(40,50,60,.35)'; ctx.beginPath(); ctx.ellipse(g.x + 1, g.y + 1, 5, 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#5c6478'; ctx.fillRect(g.x - 1.2, g.y - 9 * s, 2.4, 9 * s); ctx.fillRect(g.x - 3.6, g.y - 7 * s, 7.2, 2.2); }
      const ring = S.ring;
      if (P.on) {
        // storm outside the ring
        const storm = new Path2D(); storm.rect(0, 0, W, MAP); storm.moveTo(ring.x + Math.max(0.1, ring.r), ring.y); storm.arc(ring.x, ring.y, Math.max(0.1, ring.r), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(104,44,176,.56)'; ctx.fill(storm, 'evenodd'); ctx.save(); ctx.clip(storm, 'evenodd');
        ctx.strokeStyle = 'rgba(226,196,255,.2)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let k = 0; k < 9; k++) { const r = ring.r + 16 + k * 34 + Math.sin(S.real + k) * 5; for (let j = 0; j < 4; j++) { const a = S.real * (0.35 - k * 0.02) + k * 1.9 + j * 1.57; ctx.beginPath(); ctx.arc(ring.x, ring.y, r, a, a + 0.75); ctx.stroke(); } }
        ctx.restore();
        ctx.lineWidth = 7; U.circle(ctx, ring.x, ring.y, Math.max(0.1, ring.r), null, 'rgba(190,130,255,.45)'); ctx.lineWidth = 2.5; U.circle(ctx, ring.x, ring.y, Math.max(0.1, ring.r), null, '#eadbff');
        if (S.k < PHASES.length) { ctx.save(); ctx.setLineDash([9, 6]); ctx.lineDashOffset = -S.real * 14; ctx.lineWidth = 2.5 + S.tap * 4; U.circle(ctx, S.to.x, S.to.y, Math.max(3, S.to.r), null, '#fff'); ctx.restore(); }
      }
      for (const s of S.shots) { const f = s.age / 0.45; ctx.lineWidth = 1.5; U.circle(ctx, s.x, s.y, 4 + f * 26, null, `rgba(255,255,255,${0.55 * (1 - f)})`); if (f < 0.35) { ctx.strokeStyle = '#fff3a6'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(s.x, s.y - 5); ctx.lineTo(s.tx, s.ty - 4); ctx.stroke(); } }
      const men = S.men.filter((m) => m.hp > 0).sort((a, b) => a.y - b.y);
      for (const m of men) {
        const air = U.clamp((m.drop - S.t) / 14, 0, 1), y = m.y - air * 120 - Math.abs(Math.sin(m.hop * 2)) * (m.goal ? 2.2 : 0), x = m.x + air * 30;
        ctx.globalAlpha = S.t < m.drop ? 1 - air * 0.7 : 1; ctx.fillStyle = 'rgba(20,40,40,.35)'; ctx.beginPath(); ctx.ellipse(m.x + 1.5, m.y + 1, 5, 2.4, 0, 0, 7); ctx.fill();
        if (air > 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y - 15, 8, Math.PI, 0); ctx.fill(); }
        ctx.fillStyle = m.hit > 0.3 ? '#fff' : '#27304a'; ctx.beginPath(); ctx.moveTo(x - 4.6, y); ctx.lineTo(x - 2.2, y - 8); ctx.lineTo(x + 2.2, y - 8); ctx.lineTo(x + 4.6, y); ctx.closePath(); ctx.fill();
        U.circle(ctx, x, y - 10, 4.3, '#27304a'); U.circle(ctx, x, y - 10, 3.3, m.hat); ctx.globalAlpha = 1;
      }
      if (S.over && S.left === 1 && men[0]) { const m = men[0]; for (let k = 0; k < 16; k++) { const a = k * 0.393, d = 12 + Math.min(1, S.over) * 34; U.circle(ctx, m.x + Math.cos(a) * d, m.y - 8 + Math.sin(a) * d + S.over * S.over * 4, 3, HATS[k % 8]); } }
      // how many are left
      ctx.fillStyle = 'rgba(24,30,54,.86)'; ctx.beginPath(); ctx.roundRect(10, 10, U.phone ? 124 : 104, 36, 10); ctx.fill(); U.text(ctx, `${S.left} left`, 22, 35, '#fff', 20);
      const q = S.k < PHASES.length ? phase(S.k, P) : null;
      const say = S.over ? (S.left < 2 ? 'Winner!' : 'Time is up. Still hiding') : !P.on ? 'No storm' : q && S.at < q.wait ? `Storm in ${Math.ceil(q.wait - S.at)} s` : 'Storm is moving';
      ctx.font = U.font(15, 600); const w = ctx.measureText(say).width * (U.phone ? 1.5 : 1.07) + 24; ctx.fillStyle = 'rgba(24,30,54,.86)'; ctx.beginPath(); ctx.roundRect(W - 10 - w, 10, w, 32, 10); ctx.fill(); U.text(ctx, say, W - 22, 31, S.over ? '#ffe08a' : q && S.at >= q.wait && P.on ? '#dcbcff' : '#fff', 15, 'right');
      ctx.restore();
      // the match as a rhythm: size of the circle behind, deaths in front
      const end = Math.max(P.on ? total(P) : 975, S.t), x0 = 14, x1 = W - 14, X = (t) => x0 + (x1 - x0) * Math.min(1, t / end), base = H - 7, high = 42;
      ctx.beginPath(); ctx.moveTo(x0, base); let t = 0, r = 1;
      if (P.on) { ctx.lineTo(x0, base - high); for (const p of PHASES) { t += p[0] * P.wait; ctx.lineTo(X(t), base - high * r); t += p[1] / P.speed; r = p[2]; ctx.lineTo(X(t), base - high * r); } } else { ctx.lineTo(x0, base - high); ctx.lineTo(x1, base - high); ctx.lineTo(x1, base); }
      ctx.closePath(); ctx.fillStyle = '#4b3d86'; ctx.fill();
      const BINS = 44, bins = S.bins || (S.bins = new Uint8Array(BINS)); bins.fill(0); for (const d of S.deaths) bins[Math.min(BINS - 1, Math.floor(d / end * BINS))]++;
      const bw = (x1 - x0) / BINS; for (let k = 0; k < BINS; k++) for (let n = 0; n < Math.min(bins[k], 8); n++) { ctx.fillStyle = '#ffd35c'; ctx.beginPath(); ctx.roundRect(x0 + k * bw + 2, base - 5.2 * (n + 1), bw - 4, 4.2, 1.5); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.fillRect(X(S.t) - 1, base - high - 2, 2, high + 4);
      U.text(ctx, 'Deaths', x1, H - 38, '#ffd35c', 12, 'right');
    },
  });
})();
