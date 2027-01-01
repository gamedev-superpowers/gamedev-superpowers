// A picnic cloth, a trail of sugar and ants on their way to the cake. Three table tools stand where you put them, and
// the trail glows where they did their damage, so a wave that got through shows what was wrong with the plan.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 360, TAU = Math.PI * 2, TILE = 50, BIN = 0.25;
  // Everything in the game is in tiles and seconds.
  const ROAD = [[-0.6, 1.55], [9.5, 1.55], [9.5, 3.65], [3.2, 3.65], [3.2, 5.75], [11.2, 5.75]];
  const LEGS = ROAD.slice(1).map(([x, y], i) => ({ x: ROAD[i][0], y: ROAD[i][1], dx: Math.sign(x - ROAD[i][0]), dy: Math.sign(y - ROAD[i][1]), len: Math.hypot(x - ROAD[i][0], y - ROAD[i][1]) }));
  const LONG = LEGS.reduce((a, l) => a + l.len, 0), CAKE = [11.85, 5.75];
  const at = (d) => { for (const l of LEGS) { if (d <= l.len || l === LEGS[LEGS.length - 1]) return [l.x + l.dx * d, l.y + l.dy * d, Math.atan2(l.dy, l.dx)]; d -= l.len; } };
  const offRoad = (x, y) => Math.min(...LEGS.map((l) => { const k = clamp((x - l.x) * l.dx + (y - l.y) * l.dy, 0, l.len); return Math.hypot(x - l.x - l.dx * k, y - l.y - l.dy * k); }));
  const KINDS = [
    { name: 'Toothpicks', color: '#3d7ddb', dark: '#234f96', every: 0.5, damage: 10, splash: 0 },
    { name: 'Mustard', color: '#f2b51d', dark: '#b27608', every: 1.3, damage: 9, splash: 0.9 },
    { name: 'Ice', color: '#6fd0e6', dark: '#2f93b0', every: 1.1, damage: 2, splash: 0.9, slow: 1.6 },
  ];
  const HEALTH = 30, PACE = 1.9, APART = 0.55;
  const POOR = [[1.3, 2.7], [11.2, 2.3], [6.2, 0.55]], FINE = [[8.35, 2.6], [4.45, 4.7], [7.1, 2.6]];
  const dist = (t, a) => Math.hypot(t.x - a.x, t.y - a.y);

  function wave(S) { S.ants = []; S.shots = []; S.sent = 0; S.next = 0.2; S.lost = 0; S.killed = 0; S.heat.fill(0); S.rest = 0; S.towers.forEach((t) => { t.wait = 0; t.done = 0; }); }
  function hurt(S, a, damage, t) { if (a.hp <= 0) return; const real = Math.min(a.hp, damage); a.hp -= real; a.hit = 0.12; t.done += real; S.heat[clamp(Math.floor(a.d / BIN), 0, S.heat.length - 1)] += real; if (a.hp <= 0) { S.killed++; U.fx.add(S.bits, a.x * TILE, a.y * TILE, 9, { color: '#3b2230', speed: 90, life: 0.5, r: 2.2, g: 60 }); } }
  function tick(S, dt, P) {
    S.next -= dt; if (S.next <= 0 && S.sent < P.ants) { S.ants.push({ d: 0, hp: HEALTH, slow: 0, hit: 0, x: ROAD[0][0], y: ROAD[0][1], a: 0, step: S.sent, side: ((S.sent * 5) % 3 - 1) * 0.13 }); S.sent++; S.next = APART; }
    for (const a of S.ants) { a.slow -= dt; a.hit -= dt; const v = PACE * (a.slow > 0 ? 0.5 : 1); a.d += v * dt; a.step += v * dt; [a.x, a.y, a.a] = at(a.d); a.x += Math.sin(a.a) * a.side; a.y += Math.cos(a.a) * a.side; if (a.d >= LONG) { S.lost++; a.hp = 0; S.bite = 1; } }
    for (const t of S.towers) {
      t.wait -= dt; t.kick = Math.max(0, t.kick - dt * 4); let aim = null;
      for (const a of S.ants) if (a.hp > 0 && dist(t, a) <= P.range && (!aim || a.d > aim.d)) aim = a;
      if (aim) t.a = Math.atan2(aim.y - t.y, aim.x - t.x);
      if (aim && t.wait <= 0) { t.wait = KINDS[t.kind].every; t.kick = 1; S.shots.push({ t, aim, age: 0, last: 0.1 + dist(t, aim) * 0.09 }); }
    }
    for (const s of S.shots) {
      s.age += dt; if (s.age < s.last) continue; const k = KINDS[s.t.kind], { aim } = s;
      for (const a of S.ants) if (a === aim || (k.splash && dist(a, aim) <= k.splash)) { hurt(S, a, k.damage, s.t); if (k.slow) a.slow = k.slow; }
      if (k.splash) S.rings.push({ x: aim.x, y: aim.y, r: k.splash, color: k.color, life: 1 });
    }
    S.shots = S.shots.filter((s) => s.age < s.last); S.ants = S.ants.filter((a) => a.hp > 0);
  }
  const free = (S, t, x, y) => x > 0.45 && x < W / TILE - 0.45 && y > 0.45 && y < H / TILE - 0.45 && offRoad(x, y) > 0.78 && Math.hypot(x - CAKE[0], y - CAKE[1]) > 1.25 && S.towers.every((o) => o === t || Math.hypot(o.x - x, o.y - y) > 0.95);
  function settle(S, t) { for (let r = 0; r < 4; r += 0.1) for (let k = 0; k < 24; k++) { const x = t.x + Math.cos(k / 24 * TAU) * r, y = t.y + Math.sin(k / 24 * TAU) * r; if (free(S, t, x, y)) { t.x = x; t.y = y; return; } } }

  let cloth;
  const trail = (c) => { c.beginPath(); ROAD.forEach(([x, y], i) => (i ? c.lineTo(x * TILE, y * TILE) : c.moveTo(x * TILE, y * TILE))); c.stroke(); };
  function paint() {
    const o = document.createElement('canvas'); o.width = W * 2; o.height = H * 2; const c = o.getContext('2d'), r = U.rng(8); c.scale(2, 2);
    c.fillStyle = '#eef3e2'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(104,178,150,.38)';
    for (let x = 0; x < W; x += 50) c.fillRect(x, 0, 25, H); for (let y = 0; y < H; y += 50) c.fillRect(0, y, W, 25);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1); c.fillStyle = 'rgba(40,90,80,.05)'; for (let x = 0; x < W; x += 3) c.fillRect(x, 0, 1, H);
    c.lineJoin = c.lineCap = 'round'; c.strokeStyle = 'rgba(50,80,70,.22)'; c.lineWidth = 42; c.save(); c.translate(0, 3); trail(c); c.restore();
    c.strokeStyle = '#e9d3a8'; c.lineWidth = 39; trail(c); c.strokeStyle = '#fbf0d6'; c.lineWidth = 33; trail(c);
    for (let i = 0; i < 620; i++) { const [x, y] = at(r() * LONG), s = 1 + r() * 1.8; c.fillStyle = r() < 0.5 ? '#ffffff' : '#dcbf8b'; c.fillRect(x * TILE + (r() - 0.5) * 34, y * TILE + (r() - 0.5) * 34, s, s); }
    const g = c.createRadialGradient(W * 0.4, H * 0.3, 120, W / 2, H / 2, 420); g.addColorStop(0, 'rgba(255,246,205,.25)'); g.addColorStop(1, 'rgba(36,70,80,.25)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    return o;
  }

  function ant(c, a, k) {
    c.save(); c.translate(a.x * TILE, a.y * TILE + Math.sin(a.step * 9) * 1.2); c.rotate(a.a); c.scale(1.25, 1.25);
    c.fillStyle = 'rgba(70,40,40,.22)'; c.beginPath(); c.ellipse(-1, 4, 14, 6, 0, 0, TAU); c.fill();
    c.strokeStyle = '#33202c'; c.lineWidth = 1.6; c.beginPath(); for (const s of [-1, 1]) for (let i = -1; i < 2; i++) { const w = Math.sin(a.step * 16 + i * 2 + s) * 3; c.moveTo(i * 3, 0); c.lineTo(i * 5 + w, s * 9); } for (const s of [-1, 1]) { c.moveTo(9, s * 2); c.lineTo(15, s * 5); } c.stroke();
    c.fillStyle = a.hit > 0 ? '#fff' : a.slow > 0 ? '#4a86ad' : '#4a2a36'; for (const [x, rx, ry] of [[-8, 6.5, 5], [0, 4, 3.4], [7, 4.6, 4.2]]) { c.beginPath(); c.ellipse(x, 0, rx, ry, 0, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-9, -2, 2.6, 1.3, 0, 0, TAU); c.fill(); c.restore();
    if (k < 1) { const x = a.x * TILE - 12, y = a.y * TILE - 19; c.fillStyle = '#4a2a36'; c.fillRect(x - 1, y - 1, 26, 6); c.fillStyle = k > 0.5 ? '#58b368' : '#ee5a4a'; c.fillRect(x, y, 24 * k, 4); }
  }
  function tool(c, t, lift) {
    const k = KINDS[t.kind], back = t.kick * 4; c.save(); c.translate(t.x * TILE, t.y * TILE);
    c.fillStyle = 'rgba(40,60,60,.28)'; c.beginPath(); c.ellipse(3, 5 + lift * 8, 22, 20, 0, 0, TAU); c.fill(); c.translate(0, -lift * 6); c.scale(1 + lift * 0.1, 1 + lift * 0.1);
    U.circle(c, 0, 0, 21, k.dark); U.circle(c, 0, -2, 20, '#fffdf4'); U.circle(c, 0, -2, 16, k.color); c.lineWidth = 2; U.circle(c, 0, -2, 16, null, 'rgba(255,255,255,.6)');
    c.translate(0, -2); c.rotate(t.a); c.translate(-back, 0); c.lineJoin = 'round';
    if (t.kind === 0) { c.fillStyle = k.dark; c.fillRect(-11, -8, 15, 16); c.strokeStyle = '#f6dfae'; c.lineWidth = 2.6; c.lineCap = 'round'; for (const y of [-5, 0, 5]) { c.beginPath(); c.moveTo(-2, y); c.lineTo(20 - Math.abs(y) * 0.5, y * 0.8); c.stroke(); } }
    else if (t.kind === 1) { c.fillStyle = '#fff3c4'; c.beginPath(); c.roundRect(-13, -9, 19, 18, 6); c.fill(); c.fillStyle = '#d4402f'; c.beginPath(); c.moveTo(6, -8); c.lineTo(23, -2.5); c.lineTo(23, 2.5); c.lineTo(6, 8); c.fill(); c.fillStyle = k.dark; c.fillRect(-7, -4, 8, 8); }
    else { c.fillStyle = '#e9fbff'; c.beginPath(); c.roundRect(-11, -11, 22, 22, 4); c.fill(); c.fillStyle = '#9fe2f0'; c.beginPath(); c.roundRect(-7, -7, 14, 14, 3); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; c.moveTo(-Math.cos(a) * 6, -Math.sin(a) * 6); c.lineTo(Math.cos(a) * 6, Math.sin(a) * 6); } c.stroke(); }
    c.restore();
  }
  function cake(c, part, shake) {
    const [x, y] = [CAKE[0] * TILE, CAKE[1] * TILE]; c.save(); c.translate(x + Math.sin(shake * 30) * shake * 3, y);
    c.fillStyle = 'rgba(40,60,60,.28)'; c.beginPath(); c.ellipse(3, 6, 37, 35, 0, 0, TAU); c.fill(); U.circle(c, 0, 0, 36, '#ffffff'); c.lineWidth = 2; U.circle(c, 0, 0, 31, null, '#d6e3df');
    if (part > 0) { const a = -Math.PI + (1 - part) * Math.PI, b = Math.PI - (1 - part) * Math.PI; c.fillStyle = '#b5563f'; c.beginPath(); c.moveTo(0, 3); c.arc(0, 3, 27, a + Math.PI, b + Math.PI); c.fill(); c.fillStyle = '#ffb3c4'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 27, a + Math.PI, b + Math.PI); c.fill(); for (let i = 0; i < 8; i++) { const q = (i + 0.5) / 8; if (Math.abs(q - 0.5) * 2 > part) continue; const g = q * TAU; U.circle(c, Math.cos(g) * 19, Math.sin(g) * 19, 4.4, '#e2334d'); U.circle(c, Math.cos(g) * 19 - 1.3, Math.sin(g) * 19 - 1.5, 1.3, '#ffd5dc'); } }
    c.restore();
  }

  define('tower-defense', {
    h: H,
    hint: 'Drag the three tools. The circle shows their reach, and the trail glows where the last wave was hurt. Inside a bend, one tool covers the trail twice.',
    play: { controls: 'drag a tool across the cloth', tap: 'steer' },
    params: [
      { k: 'range', label: 'Reach', min: 1.2, max: 4, step: 0.1, v: 2, unit: 'tiles' },
      { k: 'ants', label: 'Ants in a wave', min: 4, max: 24, step: 1, v: 10, unit: '' },
      { k: 'speed', label: 'Game speed', min: 1, max: 6, step: 0.5, v: 4, unit: 'x' },
      { k: 'heat', label: 'Show where the damage was done', type: 'bool', v: true },
    ],
    init() { const S = { t: 0, towers: POOR.map(([x, y], kind) => ({ x, y, kind, a: 0, wait: 0, kick: 0, done: 0 })), heat: new Float32Array(Math.ceil(LONG / BIN) + 1), bits: [], rings: [], bite: 0, drag: null, lift: [0, 0, 0], fine: false, own: false, pick: 0, left: 0 }; wave(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.bite = Math.max(0, S.bite - dt * 3); U.fx.step(S.bits, dt); for (const r of S.rings) r.life -= dt * 3.5; S.rings = S.rings.filter((r) => r.life > 0);
      const m = I.mouse, mx = m.x / TILE, my = m.y / TILE;
      if (m.clicked) { const near = S.towers.map((t) => [Math.hypot(t.x - mx, t.y - my), t]).sort((a, b) => a[0] - b[0])[0]; if (near[0] < 0.75) { S.drag = near[1]; S.pick = near[1].kind; S.own = true; } }
      S.towers.forEach((t, i) => { S.lift[i] = lerp(S.lift[i], S.drag === t ? 1 : 0, 1 - Math.exp(-dt * 16)); });
      if (S.drag) { S.drag.x = clamp(mx, 0.45, W / TILE - 0.45); S.drag.y = clamp(my, 0.45, H / TILE - 0.45); if (!m.down) { settle(S, S.drag); S.drag = null; wave(S); } return; }
      if (S.sent >= P.ants && !S.ants.length) {
        S.rest += dt;
        if (!S.own && S.rest > 1.3) { const goal = S.fine ? POOR : FINE, q = 1 - Math.exp(-dt * 9); S.towers.forEach((t, i) => { t.x = lerp(t.x, goal[i][0], q); t.y = lerp(t.y, goal[i][1], q); S.lift[i] = S.rest < 1.9 ? 1 : 0; }); }
        if (S.rest > (S.own ? 1.8 : 2.1)) { if (!S.own) S.fine = !S.fine; wave(S); }
        return;
      }
      // small steps, so a fast game gives the same result as a slow one
      S.left += Math.min(dt, 0.05) * P.speed; while (S.left >= 1 / 60) { tick(S, 1 / 60, P); S.left -= 1 / 60; }
    },
    draw(ctx, S, P) {
      cloth ||= paint(); ctx.drawImage(cloth, 0, 0, W, H);
      // each hit is spread over its neighbors on the trail, so single hits read as one glow
      if (P.heat) for (let i = 0; i < S.heat.length; i++) {
        let sum = 0; for (let k = -3; k <= 3; k++) sum += (S.heat[i + k] || 0) * (4 - Math.abs(k)) / 16;
        const k = clamp(sum / 16, 0, 1); if (k < 0.02) continue; const [x, y] = at(Math.min(LONG, (i + 0.5) * BIN));
        U.circle(ctx, x * TILE, y * TILE, 15, `rgba(${255 - 25 * k},${165 - 125 * k},50,${0.08 + 0.34 * k})`);
      }
      S.towers.forEach((t, i) => { const big = S.drag === t || S.lift[i] > 0.3, k = KINDS[t.kind]; ctx.globalAlpha = big ? 0.3 : 0.12; U.circle(ctx, t.x * TILE, t.y * TILE, P.range * TILE, k.color); ctx.globalAlpha = big ? 1 : 0.55; ctx.lineWidth = big ? 3 : 1.5; ctx.setLineDash([7, 6]); U.circle(ctx, t.x * TILE, t.y * TILE, P.range * TILE, null, k.dark); ctx.setLineDash([]); ctx.globalAlpha = 1; });
      for (const r of S.rings) { ctx.globalAlpha = r.life * 0.6; U.circle(ctx, r.x * TILE, r.y * TILE, r.r * TILE * (1.1 - r.life * 0.6), r.color); ctx.globalAlpha = 1; }
      cake(ctx, clamp(1 - S.lost / P.ants, 0, 1), S.bite);
      for (const a of S.ants) ant(ctx, a, a.hp / HEALTH);
      S.towers.forEach((t, i) => tool(ctx, t, S.lift[i]));
      for (const s of S.shots) { const u = s.age / s.last, k = KINDS[s.t.kind], x = lerp(s.t.x, s.aim.x, u) * TILE, y = lerp(s.t.y, s.aim.y, u) * TILE; if (s.t.kind) { U.circle(ctx, x, y - Math.sin(u * Math.PI) * 10, 5.5, k.dark); U.circle(ctx, x, y - Math.sin(u * Math.PI) * 10, 4.2, s.t.kind === 1 ? '#ffd24a' : '#eafcff'); } else { const a = Math.atan2(s.aim.y - s.t.y, s.aim.x - s.t.x); ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 15, y - Math.sin(a) * 15); ctx.stroke(); } }
      for (const b of S.bits) { ctx.globalAlpha = b.life / b.max; U.circle(ctx, b.x, b.y, b.r, b.color); } ctx.globalAlpha = 1;
      if (S.rest > 0.1) S.towers.forEach((t) => { const x = t.x * TILE, y = t.y * TILE + (t.y < 1 ? 36 : -28); ctx.fillStyle = KINDS[t.kind].dark; ctx.beginPath(); ctx.roundRect(x - 23, y - 13, 46, 19, 9); ctx.fill(); U.text(ctx, String(Math.round(t.done)), x, y + 1, '#fff', 13, 'center'); });
      const words = S.lost ? `${S.lost} of ${P.ants} got through` : S.rest ? 'The cake is safe' : `${S.killed} of ${P.ants} stopped`;
      ctx.fillStyle = S.lost ? '#c92f45' : '#23735c'; ctx.beginPath(); ctx.roundRect(W - 190, 10, 178, 30, 15); ctx.fill(); U.text(ctx, words, W - 101, 30, '#fffdf4', 14, 'center');
    },
  });
})();
