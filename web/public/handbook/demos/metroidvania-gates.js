// A burrow cut out of paper, with locks in its tunnels. The check from the lesson walks every room with every set of
// abilities and marks where a player would be locked in. Move an ability or change a lock and it checks again.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 380, TAU = Math.PI * 2;
  const WINGS = 1, BOMB = 2, GOAL = 5, DROP = 3;
  const INK = '#2b1a2e', KEY = { [WINGS]: '#3fb9b0', [BOMB]: '#f0654f' };
  const ROOMS = [[88, 128, 54, 34], [286, 128, 58, 34], [520, 130, 62, 36], [246, 306, 62, 40], [412, 232, 54, 34], [556, 312, 56, 38], [82, 268, 50, 36]];
  const DOORS = [[0, 1], [0, 6], [1, 2], [1, 3], [3, 4], [4, 2], [4, 5]];
  const FIXES = ['In turn', 'The trap', 'Move the wings', 'Lock the drop', 'Add a ladder'];
  // locks[i] = the ability a door asks for, ladder = the drop can also be climbed, home = the room of each ability
  const layout = (fix) => ({ locks: [0, 0, WINGS, fix === 3 ? WINGS : 0, WINGS, 0, BOMB], ladder: fix === 4, home: { [WINGS]: fix === 2 ? 3 : 6, [BOMB]: 2 } });

  // ---- the check: a state is room * 4 + abilities held
  function moves(map, skip, s) {
    const room = s >> 2, have = s & 3, out = [];
    DOORS.forEach(([a, b], i) => {
      const need = i === DROP && skip ? 0 : map.locks[i];
      if ((need & have) !== need) return;
      if (a === room) out.push(b * 4 + have);
      if (b === room && (i !== DROP || map.ladder)) out.push(a * 4 + have);
    });
    for (const k of [WINGS, BOMB]) if (map.home[k] === room && !(have & k)) out.push(s + k);
    return out;
  }
  function check(map, skip) {
    const from = new Map([[0, -1]]), back = {}, queue = [0];
    for (const s of queue) for (const n of moves(map, skip, s)) { (back[n] ||= []).push(s); if (!from.has(n)) { from.set(n, s); queue.push(n); } }
    const good = new Set(queue.filter((s) => s >> 2 === GOAL)), walk = [...good];
    for (const s of walk) for (const p of back[s] || []) if (!good.has(p)) { good.add(p); walk.push(p); }
    const bad = queue.filter((s) => !good.has(s)), rooms = new Set(bad.map((s) => s >> 2));
    const deep = (s) => { const seen = [s]; for (const q of seen) for (const n of moves(map, skip, q)) if (!seen.includes(n)) seen.push(n); return seen.length; };
    // the trap to show is the one with the fewest places left to go, and then the nearest
    const end = bad.length ? bad.map((s, i) => [deep(s) * 100 + i, s]).sort((a, b) => a[0] - b[0])[0][1] : queue.find((s) => s >> 2 === GOAL);
    const path = []; for (let s = end; s !== -1; s = from.get(s)) path.unshift(s);
    return { bad, rooms, path, count: queue.length, trapped: bad.length > 0 };
  }

  // ---- the picture that never changes, painted once
  let earth;
  const blob = (c, [x, y, rx, ry], grow, seed) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, k = 1 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2), px = Math.abs(Math.cos(a)) ** 0.75 * Math.sign(Math.cos(a)), py = Math.abs(Math.sin(a)) ** 0.75 * Math.sign(Math.sin(a)); c.lineTo(x + px * (rx * k + grow), y + py * (ry * k + grow)); } c.closePath(); };
  function paint() {
    const o = document.createElement('canvas'); o.width = W * 2; o.height = H * 2;
    const c = o.getContext('2d'); c.scale(2, 2); const r = U.rng(4);
    let g = c.createLinearGradient(0, 0, 0, 70); g.addColorStop(0, '#9fd6d2'); g.addColorStop(1, '#f9e7bd'); c.fillStyle = g; c.fillRect(0, 0, W, 80);
    const hill = (color, y, a, f, p) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + a * Math.sin(x * f + p)); c.lineTo(W, H); c.fill(); };
    hill('#a9cf9a', 50, 8, 0.012, 1); hill('#6fae7c', 60, 5, 0.019, 3);
    c.shadowColor = 'rgba(30,10,30,.45)'; c.shadowBlur = 7; c.shadowOffsetY = 3;
    hill('#8b5a52', 72, 3, 0.022, 0); hill('#74474c', 176, 9, 0.011, 2); hill('#5d3846', 262, 8, 0.014, 4); hill('#4a2c40', 348, 6, 0.016, 1);
    c.shadowColor = 'transparent';
    for (let i = 0; i < 90; i++) { const y = 92 + r() * 280; c.fillStyle = r() < 0.5 ? 'rgba(255,220,180,.10)' : 'rgba(30,10,30,.16)'; c.beginPath(); c.ellipse(r() * W, y, 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, TAU); c.fill(); }
    c.strokeStyle = '#4f8f66'; c.lineWidth = 2; for (let x = 4; x < W; x += 7) { const y = 72 + 3 * Math.sin(x * 0.022), h = 4 + r() * 7; c.beginPath(); c.moveTo(x, y + 1); c.quadraticCurveTo(x, y - h / 2, x + (r() - 0.5) * 8, y - h); c.stroke(); }
    c.lineCap = 'round';
    for (const [grow, color] of [[13, '#3a2136'], [7, '#a8644f'], [0, '#f2cf96']]) {
      c.strokeStyle = c.fillStyle = color; c.lineWidth = 30 + grow * 2; c.shadowColor = grow === 7 ? 'rgba(25,8,25,.5)' : 'transparent';
      DOORS.forEach(([a, b]) => { c.beginPath(); c.moveTo(ROOMS[a][0], ROOMS[a][1]); c.lineTo(ROOMS[b][0], ROOMS[b][1]); c.stroke(); });
      ROOMS.forEach((room, i) => { blob(c, room, grow, i * 2); c.fill(); });
    }
    c.shadowColor = 'transparent';
    ROOMS.forEach((room, i) => { c.save(); blob(c, room, 0, i * 2); c.clip(); const [x, y, rx, ry] = room; g = c.createRadialGradient(x, y - 8, 6, x, y, rx * 1.15); g.addColorStop(0, '#fff3cd'); g.addColorStop(1, 'rgba(240,196,134,0)'); c.fillStyle = g; c.fillRect(x - 90, y - 60, 180, 120); c.fillStyle = i === 4 ? '#6fb7c4' : '#d79e67'; c.fillRect(x - 90, y + ry * 0.62, 180, 40); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - 90, y + ry * 0.62, 180, 1.5); c.restore(); });
    return o;
  }

  function icon(c, kind, x, y, r) {
    U.circle(c, x, y + 2, r, 'rgba(40,15,40,.35)'); U.circle(c, x, y, r, KEY[kind]); c.lineWidth = 2; U.circle(c, x, y, r - 2, null, 'rgba(255,255,255,.55)');
    c.save(); c.translate(x, y); c.scale(r / 14, r / 14); c.fillStyle = '#fffaf0';
    if (kind === WINGS) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s, 5); c.quadraticCurveTo(s * 2, -5, s * 9, -6); c.quadraticCurveTo(s * 10, -1, s * 7, 0); c.quadraticCurveTo(s * 7, 3, s * 4, 3.5); c.quadraticCurveTo(s * 3, 6, s, 5); c.fill(); }
    else { U.circle(c, -1, 2, 6, '#fffaf0'); c.fillRect(1, -6, 4, 4); c.strokeStyle = '#fffaf0'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(4, -5); c.quadraticCurveTo(6, -9, 9, -7); c.stroke(); }
    c.restore();
  }
  const gateAt = (i) => { const [a, b] = DOORS[i], p = ROOMS[a], q = ROOMS[b], d = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / d, uy = (q[1] - p[1]) / d, edge = (r) => 1 / Math.hypot(ux / r[2], uy / r[3]), k = (edge(p) + d - edge(q)) / 2; return [p[0] + ux * k, p[1] + uy * k, Math.atan2(uy, ux)]; };
  const GATES = DOORS.map((_, i) => gateAt(i));
  const shelf = (k, room) => [ROOMS[room][0] + (k === WINGS ? -26 : 26), ROOMS[room][1] - 8];

  function load(S, map, skip) { S.map = map; S.skip = skip; S.report = check(map, skip); S.leg = 0; S.u = 0; S.wait = 0; S.have = 0; S.scan = 0; }

  define('metroidvania-gates', {
    h: H,
    hint: 'Tap a lock in a tunnel to change what it asks for, or drag an ability into another room. Red rooms are where somebody could be locked in for good.',
    tip: 'Tap a lock, drag an ability',
    params: [
      { k: 'fix', label: 'Burrow', type: 'select', options: FIXES, v: 'In turn' },
      { k: 'skip', label: 'A trick gets past the lock on the drop', type: 'bool', v: false },
    ],
    init: (P) => { const S = { t: 0, fix: P.fix, turn: 0, own: false, drag: 0, items: {}, face: 1, glow: [0, 0, 0, 0, 0, 0, 0], x: ROOMS[0][0], y: ROOMS[0][1] }; load(S, layout(Math.max(0, FIXES.indexOf(P.fix))), P.skip); for (const k of [WINGS, BOMB]) S.items[k] = shelf(k, S.map.home[k]); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.scan += dt;
      if (P.fix !== S.fix || P.skip !== S.skip) { if (P.fix !== S.fix) { S.own = false; S.turn = 0; S.map = layout(FIXES.indexOf(P.fix)); } S.fix = P.fix; load(S, S.map, P.skip); }
      const m = I.mouse;
      if (m.clicked) {
        const k = [WINGS, BOMB].find((key) => [S.items[key], shelf(key, S.map.home[key])].some(([x, y]) => Math.hypot(m.x - x, m.y - y) < 22));
        if (k) S.drag = k;
        else {
          const i = GATES.findIndex(([x, y]) => Math.hypot(m.x - x, m.y - y) < 27);
          if (i >= 0) { const { map } = S; if (i === DROP) { if (map.ladder) map.ladder = false; else if (map.locks[i]) { map.locks[i] = 0; map.ladder = true; } else map.locks[i] = WINGS; } else map.locks[i] = (map.locks[i] + 1) % 3; S.own = true; load(S, map, P.skip); }
        }
      }
      if (S.drag && !m.down) { const at = S.items[S.drag]; let best = 0, near = 1e9; ROOMS.forEach(([x, y], i) => { const d = Math.hypot(at[0] - x, (at[1] - y) * 1.3); if (d < near) { near = d; best = i; } }); S.map.home[S.drag] = best; S.own = true; S.drag = 0; load(S, S.map, P.skip); }
      const { path, trapped, rooms } = S.report;
      for (const k of [WINGS, BOMB]) {
        const held = S.have & k, [x, y] = S.drag === k ? [m.x, m.y] : held ? [S.x + (k === WINGS ? -11 : 11), S.y - 30] : shelf(k, S.map.home[k]), q = S.drag === k || held ? 1 - Math.exp(-dt * 20) : 1 - Math.exp(-dt * 6);
        S.items[k] = [lerp(S.items[k][0], x, q), lerp(S.items[k][1], y, q)];
      }
      S.glow = S.glow.map((g, i) => lerp(g, rooms.has(i) ? 1 : 0, 1 - Math.exp(-dt * 7)));
      if (S.drag) return;
      if (S.leg >= path.length - 1) {
        S.wait += dt; S.moving = false;
        if (S.wait > (trapped ? 2 : 1.7)) {
          if (!S.own && P.fix === 'In turn') { if (trapped) load(S, layout(2 + S.turn % 3), P.skip); else { S.turn++; load(S, layout(1), P.skip); } if (S.skip && S.report.trapped && S.map.locks[DROP]) S.turn++; }
          else load(S, S.map, P.skip);
        }
        const [x, y] = ROOMS[path[path.length - 1] >> 2]; if (S.leg >= path.length - 1 && S.wait > 0) { S.x = x + (trapped ? Math.sin(S.t * 5) * 14 : 0); S.y = y; if (trapped) S.face = Math.cos(S.t * 5) > 0 ? 1 : -1; }
        return;
      }
      const a = ROOMS[path[S.leg] >> 2], b = ROOMS[path[S.leg + 1] >> 2], picks = a === b;
      S.falls = path[S.leg] >> 2 === 1 && path[S.leg + 1] >> 2 === 3; S.moving = !picks;
      S.u += dt / (picks ? 0.3 : Math.hypot(a[0] - b[0], a[1] - b[1]) / 290);
      const u = clamp(S.u, 0, 1), e = S.falls ? u * u : u; S.x = lerp(a[0], b[0], e); S.y = lerp(a[1], b[1], e); if (!picks && Math.abs(b[0] - a[0]) > 10) S.face = Math.sign(b[0] - a[0]);
      if (S.u >= 1) { S.u = 0; S.leg++; S.have = path[S.leg] & 3; }
    },
    draw(ctx, S) {
      earth ||= paint(); ctx.drawImage(earth, 0, 0, W, H);
      const { map, report } = S, pulse = 0.5 + 0.5 * Math.sin(S.t * 5);
      ROOMS.forEach((room, i) => { if (S.glow[i] < 0.02) return; ctx.globalAlpha = S.glow[i]; blob(ctx, room, 0, i * 2); ctx.fillStyle = 'rgba(226,40,72,.5)'; ctx.fill(); ctx.strokeStyle = '#ff3b5f'; ctx.lineWidth = 3 + pulse * 3; ctx.stroke(); ctx.globalAlpha = 1; });
      // the check sweeps outward from the start each time the burrow changes
      if (S.scan < 0.9) { ctx.globalAlpha = 1 - S.scan / 0.9; ctx.lineWidth = 5; U.circle(ctx, ROOMS[0][0], ROOMS[0][1], S.scan * 720, null, '#fff6d8'); ctx.globalAlpha = 1; }
      // the crown
      { const [x, y] = ROOMS[GOAL], won = !report.trapped && S.wait > 0, cy = y + 8 - (won ? 22 + 4 * Math.sin(S.t * 8) : 0); ctx.save(); ctx.translate(x, cy); ctx.fillStyle = '#9a5b1c'; ctx.fillRect(-15, 3, 30, 7); ctx.fillStyle = '#f7b733'; ctx.beginPath(); ctx.moveTo(-16, 5); ctx.lineTo(-18, -14); ctx.lineTo(-8, -5); ctx.lineTo(0, -18); ctx.lineTo(8, -5); ctx.lineTo(18, -14); ctx.lineTo(16, 5); ctx.fill(); for (const [a, b] of [[-18, -14], [0, -18], [18, -14]]) U.circle(ctx, a, b, 3, '#fff0b8'); ctx.restore();
        if (won) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + S.t, r = 30 + 20 * ((S.wait * 1.3 + i * 0.37) % 1); U.circle(ctx, x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, 2.4, i % 2 ? '#fff3b0' : '#f7b733'); } }
      // the drop, or a ladder in it
      { const [x, y, a] = GATES[DROP]; ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (map.ladder) { ctx.strokeStyle = '#7a4630'; ctx.lineWidth = 3.5; ctx.beginPath(); for (const s of [-9, 9]) { ctx.moveTo(-52, s); ctx.lineTo(56, s); } for (let k = -46; k < 56; k += 13) { ctx.moveTo(k, -9); ctx.lineTo(k, 9); } ctx.stroke(); } else { ctx.strokeStyle = '#a65a3a'; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = 'round'; for (let k = 0; k < 3; k++) { const q = -44 + ((k * 32 + S.t * 34) % 96); ctx.globalAlpha = clamp(Math.min(q + 46, 54 - q) / 14, 0, 1); ctx.beginPath(); ctx.moveTo(q - 5, -7); ctx.lineTo(q + 3, 0); ctx.lineTo(q - 5, 7); ctx.stroke(); } } ctx.restore();
        if (S.skip) { ctx.strokeStyle = '#fff6d8'; ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.lineDashOffset = -S.t * 20; ctx.beginPath(); ctx.moveTo(310, 158); ctx.quadraticCurveTo(338, 216, 274, 272); ctx.stroke(); ctx.setLineDash([]); } }
      GATES.forEach(([x, y, a], i) => {
        const need = map.locks[i], open = (need & S.have) === need;
        if (!need) { if (i !== DROP) { ctx.setLineDash([4, 5]); ctx.lineWidth = 2; U.circle(ctx, x, y, 11, null, 'rgba(120,70,50,.55)'); ctx.setLineDash([]); } return; }
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = 'rgba(40,15,40,.35)';
        const gap = open ? 13 : 0; for (const s of [-1, 1]) { ctx.fillStyle = INK; ctx.fillRect(-8, s < 0 ? -18 - gap * 0.5 : gap, 16, 18 - gap * 0.5); ctx.fillStyle = KEY[need]; ctx.fillRect(-5, s < 0 ? -16 - gap * 0.5 : gap + 2, 10, 14 - gap * 0.5); } ctx.restore();
        if (open) { ctx.globalAlpha = 0.45; icon(ctx, need, x, y - 24, 9); ctx.globalAlpha = 1; } else icon(ctx, need, x, y, 14);
      });
      // the hero stands on the floor of a room and in the middle of a tunnel
      const end = S.leg >= report.path.length - 1, stuck = end && report.trapped, floor = S.moving ? 14 : 20;
      U.hero(ctx, S.x, S.y + floor - (end && !report.trapped ? Math.abs(Math.sin(S.t * 7)) * 9 : 0), { h: 38, color: stuck ? '#ff4d6d' : '#2f9fd0', face: S.face, run: S.moving || stuck ? S.t * 9 : 0, air: S.moving && S.falls });
      for (const k of [WINGS, BOMB]) { const [x, y] = S.items[k], held = S.have & k; if (held && S.drag !== k) { ctx.globalAlpha = 0.3; icon(ctx, k, ...shelf(k, map.home[k]), 13); ctx.globalAlpha = 1; } icon(ctx, k, x, y + (held ? 0 : Math.sin(S.t * 3 + k) * 2), held ? 10 : S.drag === k ? 18 : 14); }
      if (stuck) { const k = clamp(S.wait * 6, 0, 1), y = S.y - 36; ctx.save(); ctx.translate(S.x, y); ctx.scale(k, k); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(-13, -25, 26, 26, 8); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.fill(); U.text(ctx, '!', 0, -5, '#e22848', 20, 'center'); ctx.restore(); }
      const n = report.rooms.size, all = n >= ROOMS.length - 1 || report.rooms.has(0), words = all ? 'No way to the crown' : n ? `${n} room${n > 1 ? 's' : ''} can lock you in` : 'Nobody gets locked in';
      ctx.fillStyle = n ? '#d4274a' : '#1f7a5c'; ctx.beginPath(); ctx.roundRect(W / 2 - 104, 12, 208, 32, 16); ctx.fill(); U.text(ctx, words, W / 2, 33, '#fffaf0', 15, 'center');
      if (!U.phone) U.text(ctx, `${report.count} states checked`, W - 16, 33, '#33584f', 12, 'right');
    },
  });
})();
