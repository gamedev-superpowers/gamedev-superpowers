// Two world maps made of the very same things. On the left they lie anywhere, on the right each kind keeps together.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const H = 384, PW = 320, PH = H - 56, CX = 158, CY = 164;
  const SHORE = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, r = 1 + 0.34 * (U.fbm(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5 + 4, 9, 3) - 0.5) * 2; return [CX + Math.cos(a) * 134 * r, CY + Math.sin(a) * 124 * r]; });
  const grown = (k) => SHORE.map(([x, y]) => [CX + (x - CX) * k, CY + (y - CY) * k]);
  const inside = (x, y, k) => { let odd = false; for (let i = 0, j = 47; i < 48; j = i++) { const [ax, ay] = SHORE[i], [bx, by] = SHORE[j], X = CX + (x - CX) / k, Y = CY + (y - CY) / k; if (ay > Y !== by > Y && X < ((bx - ax) * (Y - ay)) / (by - ay) + ax) odd = !odd; } return odd; };

  // near = how close two things of a kind have to be to read as one group
  const KINDS = { peak: 34, tree: 17, house: 24, field: 30, boat: 32 };
  // The one list both maps use. home = its place on the sorted map, loose = its place on the other.
  const THINGS = (() => {
    const R = U.rng(41), all = [];
    const wild = (sea) => { for (;;) { const x = R() * PW, y = R() * PH; if (sea ? !inside(x, y, 1.1) && x > 14 && x < PW - 14 && y > 16 && y < PH - 8 : inside(x, y, 0.84)) return [x, y]; } };
    const add = (kind, home, size) => all.push({ kind, home, size, loose: wild(kind === 'boat'), turn: R() });
    for (let i = 0; i < 11; i++) { const u = i / 10; add('peak', [66 + u * 150, 124 - Math.sin(u * 2.6) * 42 + (i % 2) * 13], 0.8 + 0.5 * Math.sin(u * 3)); }
    for (let i = 0; i < 52; i++) { const a = i * 2.4, r = Math.sqrt(i / 52); add('tree', [92 + Math.cos(a) * r * 47, 206 + Math.sin(a) * r * 37], 0.85 + R() * 0.35); }
    for (let i = 0; i < 15; i++) { const ring = i < 6 ? 0 : 1, a = (i - ring * 6) * (Math.PI * 2 / (ring ? 9 : 6)) + 0.3; add('house', [204 + Math.cos(a) * (27 + ring * 19), 158 + Math.sin(a) * (17 + ring * 12)], 1); }
    for (let i = 0; i < 9; i++) add('field', [172 + (i % 3) * 25, 224 + Math.floor(i / 3) * 15], 1);
    for (let i = 0; i < 7; i++) add('boat', [258 + (i % 3) * 20 + (i > 2 ? 4 : 0) - (i > 5 ? -18 : 0), 278 + Math.floor(i / 3) * 17], 1);
    // in the order they join the map: a few of every kind from the start
    return all.map((t, i) => ({ ...t, rank: R() + (['peak', 'house', 'boat'].includes(t.kind) ? -0.15 : 0), id: i })).sort((a, b) => a.rank - b.rank);
  })();
  const KEEP = { home: [204, 158], loose: [112, 232] };

  const at = (t, o) => [lerp(t.loose[0], t.home[0], o), lerp(t.loose[1], t.home[1], o)];
  function groups(list, o) {
    const p = list.map((t) => at(t, o)), root = list.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
    for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) if (list[i].kind === list[j].kind && Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < KINDS[list[i].kind]) root[find(i)] = find(j);
    return new Set(list.map((_, i) => find(i))).size + 1;
  }

  const oval = (c, x, y, rx, ry, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  const SHADE = css([0.36, 0.06, 165], 0.45);
  const DRAW = {
    peak(c, s) { const w = 19 * s, h = 33 * s; oval(c, 4, 1, w * 1.05, 4.5, SHADE); U.poly(c, [[-w, 0], [-w * 0.1, -h], [w * 0.16, -h * 0.55], [w * 0.05, 0]], css([0.6, 0.05, 320])); U.poly(c, [[-w * 0.1, -h], [w, 0], [w * 0.05, 0], [w * 0.16, -h * 0.5]], css([0.42, 0.07, 310])); U.poly(c, [[-w * 0.1, -h], [-w * 0.42, -h * 0.64], [-w * 0.2, -h * 0.7], [-w * 0.05, -h * 0.56], [w * 0.1, -h * 0.68], [w * 0.3, -h * 0.63]], css([0.97, 0.015, 90])); },
    tree(c, s) { const h = 15 * s; oval(c, 2, 0.5, 5.5, 2.2, SHADE); U.poly(c, [[-5 * s, -2], [0, -h], [0, -2]], css([0.56, 0.1, 158])); U.poly(c, [[0, -2], [0, -h], [5 * s, -2]], css([0.41, 0.085, 168])); },
    house(c) { oval(c, 3, 0.5, 9, 3, SHADE); c.fillStyle = css([0.95, 0.03, 85]); c.fillRect(-6, -8, 7, 8); c.fillStyle = css([0.82, 0.05, 70]); c.fillRect(1, -8, 5, 8); U.poly(c, [[-7.5, -7.5], [-3, -14], [4, -14], [7.5, -7.5]], css([0.62, 0.17, 35])); c.fillStyle = css([0.4, 0.06, 40]); c.fillRect(-3.5, -5, 2.6, 5); },
    field(c, s, t) { c.fillStyle = css([0.84, 0.13, 92]); c.beginPath(); c.roundRect(-11, -6, 22, 12, 2); c.fill(); c.fillStyle = css([0.74, 0.13, 80]); for (let i = 0; i < 4; i++) c.fillRect(-10 + i * 5.5, -5, 1.8, 10); void t; },
    boat(c) { c.fillStyle = css([0.95, 0.03, 200], 0.35); c.beginPath(); c.ellipse(-3, 2, 11, 2.2, 0, 0, 7); c.fill(); U.poly(c, [[-8, -2], [8, -2], [5, 3], [-5, 3]], css([0.45, 0.09, 40])); U.poly(c, [[-0.5, -16], [-0.5, -3.5], [7.5, -3.5]], css([0.97, 0.02, 90])); U.poly(c, [[-1.8, -13], [-1.8, -3.5], [-6.5, -3.5]], css([0.86, 0.05, 70])); },
    keep(c) { oval(c, 5, 1, 21, 6, SHADE); c.fillStyle = css([0.93, 0.02, 80]); c.fillRect(-15, -19, 30, 19); c.fillStyle = css([0.8, 0.035, 60]); c.fillRect(3, -19, 12, 19); for (const [x, h] of [[-17, 29], [10, 29], [-4.5, 40]]) { c.fillStyle = css([0.95, 0.02, 85]); c.fillRect(x, -h, 9, h); c.fillStyle = css([0.8, 0.035, 60]); c.fillRect(x + 5, -h, 4, h); U.poly(c, [[x - 1.5, -h], [x + 4.5, -h - 13], [x + 10.5, -h]], css([0.55, 0.18, 25])); } c.fillStyle = css([0.32, 0.05, 40]); c.beginPath(); c.roundRect(-4, -10, 8, 10, [4, 4, 0, 0]); c.fill(); U.line(c, 0, -53, 0, -62, css([0.35, 0.04, 40]), 1.3); U.poly(c, [[0, -62], [10, -59], [0, -56]], css([0.8, 0.15, 85])); },
  };

  let sea = null;
  function ground() {
    if (sea) return sea;
    sea = U.surface(PW * 2, PH * 2); const c = sea.getContext('2d'); c.scale(2, 2);
    c.fillStyle = U.radial(c, CX, CY, 230, [[0, css([0.66, 0.085, 200])], [0.62, css([0.53, 0.09, 215])], [1, css([0.4, 0.085, 235])]]); c.fillRect(0, 0, PW, PH);
    const R = U.rng(3); for (let i = 0; i < 70; i++) { const x = R() * PW, y = R() * PH, s = 4 + R() * 6; if (inside(x, y, 1.22)) continue; c.strokeStyle = css([0.8, 0.06, 205], 0.35); c.lineWidth = 1; c.beginPath(); c.arc(x, y, s, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); }
    U.spline(c, grown(1.15), { fill: css([0.72, 0.085, 195], 0.55) }); U.spline(c, grown(1.07), { fill: css([0.81, 0.07, 190], 0.7) });
    c.save(); c.shadowColor = css([0.25, 0.06, 240], 0.6); c.shadowBlur = 14; c.shadowOffsetY = 8; U.spline(c, SHORE, { fill: css([0.9, 0.07, 88]) }); c.restore();
    U.spline(c, grown(0.93), { fill: U.grad(c, 60, 40, 260, 290, [[0, css([0.82, 0.11, 125])], [1, css([0.69, 0.115, 145])]]) });
    c.save(); U.spline(c, grown(0.93), {}); c.clip(); for (let i = 0; i < 60; i++) { c.fillStyle = css([i % 2 ? 0.85 : 0.65, 0.11, 132], 0.1); c.beginPath(); c.ellipse(R() * PW, R() * PH, 8 + R() * 30, 4 + R() * 10, 0, 0, 7); c.fill(); } c.restore();
    return sea;
  }
  function map(c, list, o, time) {
    c.drawImage(ground(), 0, 0, PW, PH);
    const put = [...list.map((t) => ({ t, p: at(t, o) })), { t: { kind: 'keep', size: 1 }, p: at(KEEP, o) }];
    put.sort((a, b) => (b.t.kind === 'field') - (a.t.kind === 'field') || a.p[1] - b.p[1]);
    for (const { t, p } of put) { c.save(); c.translate(p[0], p[1] + (t.kind === 'boat' ? Math.sin(time * 1.6 + t.turn * 9) * 1.6 : 0)); DRAW[t.kind](c, t.size, t); c.restore(); }
  }

  define('why-we-like-it', {
    h: H,
    hint: 'Find the castle on each map, and then say where the woods are. Both maps hold the same things. Add more things and watch which map turns into work. Then lower the order on the right until you stop enjoying it.',
    params: [
      { k: 'n', label: 'Things on both maps', min: 6, max: THINGS.length, step: 1, v: 78 },
      { k: 'o', label: 'Order on the right', min: 0, max: 100, step: 5, v: 100, unit: '%' },
    ],
    init: () => ({ t: 0, o: 0 }),
    update(S, dt, P) { S.t += dt; S.o += (P.o / 100 - S.o) * Math.min(1, dt * 4); if (Math.abs(S.o - P.o / 100) < 0.004) S.o = P.o / 100; },
    draw(c, S, P) {
      const list = THINGS.slice(0, P.n), n = [0, clamp(S.o)].map((o) => groups(list, o)), calm = n[1] < n[0] * 0.5;
      D.pair(c, H, [
        { label: 'Anywhere', good: P.n < 16 ? null : false, verdict: `${P.n + 1} things, ${n[0]} groups`, caption: P.n < 16 ? 'Few things are easy in any order, and soon there is nothing left to find.' : 'Every thing stands alone, so you have to read them one by one.' },
        { label: 'Each kind together', good: P.n < 16 ? null : calm, verdict: `${P.n + 1} things, ${n[1]} groups`, caption: P.n < 16 ? 'With this little on it, order cannot add much.' : calm ? 'You get the whole island at once, and there is still a lot to look at.' : 'The groups fall apart, and the work comes back.' },
      ], (x, w, top, base, i) => { x.save(); x.translate(0, top); map(x, list, i ? S.o : 0, S.t); x.restore(); });
    },
  });
})();
