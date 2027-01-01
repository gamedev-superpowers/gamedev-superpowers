// A paper village tied together with yarn: a stick becomes things, things serve activities, and each activity ends in a wish.
// Cut one thread and the pull stops upstream of it, so the work before it loses its point.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 384, INK = '#4b3626', DULL = '#b9b1a3';
  const channels = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mixed = new Map();
  function mix(color, a, dull = DULL) {
    const step = Math.round(U.clamp(a, 0, 1) * 12), key = color + step + dull;
    if (!mixed.has(key)) { const to = channels(dull); mixed.set(key, `rgb(${channels(color).map((v, k) => Math.round(U.lerp(to[k], v, step / 12))).join(',')})`); }
    return mixed.get(key);
  }
  const ROWS = [78, 198, 316], R = 34;
  const NODES = [
    { id: 'stick', x: 82, y: 198, name: 'Stick', color: '#e8b06a', row: -1 },
    { id: 'lamp', x: 242, y: ROWS[0], name: 'Lamp', color: '#f6cf5c', row: 0 },
    { id: 'rod', x: 242, y: ROWS[1], name: 'Fishing rod', color: '#7fc4d8', row: 1 },
    { id: 'fence', x: 242, y: ROWS[2], name: 'Fence', color: '#a9cf74', row: 2 },
    { id: 'home', x: 402, y: ROWS[0], name: 'Cozy home', color: '#f3a35f', row: 0 },
    { id: 'feast', x: 402, y: ROWS[1], name: 'Supper', color: '#64b3c9', row: 1 },
    { id: 'garden', x: 402, y: ROWS[2], name: 'Garden', color: '#86bd5b', row: 2 },
    { id: 'style', x: 564, y: ROWS[0], name: 'My own style', color: '#ee6f5e', row: 0, wish: true },
    { id: 'friends', x: 564, y: ROWS[1], name: 'Friends', color: '#ee6f5e', row: 1, wish: true },
    { id: 'calm', x: 564, y: ROWS[2], name: 'Calm', color: '#ee6f5e', row: 2, wish: true },
  ];
  const at = Object.fromEntries(NODES.map((n, i) => [n.id, i]));
  const LINKS = [['stick', 'lamp'], ['stick', 'rod'], ['stick', 'fence'], ['lamp', 'home'], ['lamp', 'feast'], ['rod', 'feast'], ['fence', 'garden'], ['home', 'style'], ['feast', 'friends'], ['garden', 'calm']]
    .map(([a, b]) => ({ a: at[a], b: at[b] }));
  // What the hands do when nobody is there: seconds in the loop, the link, cut or tie.
  const SCRIPT = [[1.3, 7], [4.6, 4], [7.4, 8], [8.8, 9]], LOOP = 14, TIE = 12;

  function point(l, u) {
    const a = NODES[l.a], b = NODES[l.b], x0 = a.x + R - 2, x1 = b.x - R + 2;
    return [U.lerp(x0, x1, u), U.lerp(a.y, b.y, u * u * (3 - 2 * u)) + Math.sin(u * Math.PI) * 9];
  }

  let paper = null;
  function backdrop() {
    if (paper) return paper;
    paper = document.createElement('canvas'); paper.width = W * 2; paper.height = H * 2;
    const c = paper.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#f7ead0'; c.fillRect(0, 0, W, H);
    const hills = [['#efdcb6', 60, 16, 1], ['#e5dba6', 138, 20, 2], ['#d3d796', 222, 15, 3], ['#bfcc83', 300, 13, 4]];
    for (const [color, y, high, seed] of hills) {
      c.save(); c.shadowColor = 'rgba(94,70,34,0.28)'; c.shadowBlur = 9; c.shadowOffsetY = -2;
      c.beginPath(); c.moveTo(-10, H + 20);
      for (let x = -10; x <= W + 10; x += 8) c.lineTo(x, y + U.noise1(x / 150, seed) * high * 2);
      c.lineTo(W + 10, H + 20); c.fillStyle = color; c.fill(); c.restore();
    }
    const r = U.rng(5);
    for (let k = 0; k < 2600; k++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(110,80,40,0.07)'; c.fillRect(r() * W, r() * H, 1 + r() * 2, 0.8); }
    for (let k = 0; k < 26; k++) { const x = r() * W, y = 150 + r() * 230; c.fillStyle = ['#fff6df', '#f2b8a0', '#f6d873'][k % 3]; for (let j = 0; j < 5; j++) { c.beginPath(); c.arc(x + Math.cos(j * 1.256) * 2.4, y + Math.sin(j * 1.256) * 2.4, 1.7, 0, 7); c.fill(); } }
    return paper;
  }

  // Small paper pictures, centered on 0,0 and about 40 units wide.
  const ART = {
    stick(c, m) { c.lineCap = 'round'; c.strokeStyle = m('#7d4f2c'); c.lineWidth = 6; line(c, [-14, 11, 14, -11]); c.lineWidth = 4; line(c, [2, -2, 3, -13]); c.strokeStyle = m('#a87243'); c.lineWidth = 2; line(c, [-13, 9, 12, -10]); c.fillStyle = m('#7fa64b'); leaf(c, 5, -15, 0.5); },
    lamp(c, m) { c.fillStyle = m('#7d4f2c'); c.fillRect(-2, -2, 4, 18); c.fillRect(-9, 14, 18, 4); c.fillStyle = m('#fff3b8'); poly(c, [-7, -17, 7, -17, 14, 1, -14, 1]); c.fillStyle = m('#ee8a4a'); poly(c, [-14, 1, 14, 1, 13, -3, -13, -3]); },
    rod(c, m) { c.lineCap = 'round'; c.strokeStyle = m('#7d4f2c'); c.lineWidth = 4; line(c, [-14, 15, 9, -15]); c.strokeStyle = m('#fdfaf0'); c.lineWidth = 1.5; line(c, [9, -15, 13, 6]); c.fillStyle = m('#e4574a'); disc(c, 13, 8, 4); c.fillStyle = m('#fdfaf0'); c.fillRect(9.5, 8, 7, 1.6); },
    fence(c, m) { c.fillStyle = m('#8a5a34'); c.fillRect(-18, -4, 36, 4); c.fillRect(-18, 6, 36, 4); c.fillStyle = m('#c98f57'); for (const x of [-15, -4, 7]) poly(c, [x, 15, x, -9, x + 4, -14, x + 8, -9, x + 8, 15]); },
    home(c, m) { c.fillStyle = m('#fff1d2'); c.fillRect(-13, -3, 26, 19); c.fillStyle = m('#c8503f'); poly(c, [-19, -1, 0, -18, 19, -1]); c.fillStyle = m('#7d4f2c'); c.fillRect(-9, 4, 8, 12); c.fillStyle = m('#ffd75e'); c.fillRect(3, 3, 7, 7); },
    feast(c, m) { c.fillStyle = m('#fdfaf0'); oval(c, 0, 5, 20, 9); c.fillStyle = m('#dfe9e6'); oval(c, 0, 4, 14, 6); c.fillStyle = m('#ef8b62'); oval(c, -1, 0, 11, 6); poly(c, [7, 0, 15, -6, 15, 6]); c.fillStyle = m(INK); disc(c, -7, -1, 1.5); },
    garden(c, m) { c.fillStyle = m('#8a5a34'); oval(c, 0, 13, 18, 5); for (const [x, h, col] of [[-10, 16, '#ee6f5e'], [0, 24, '#f6cf5c'], [10, 15, '#b98ad0']]) { c.strokeStyle = m('#4d7a38'); c.lineWidth = 2.5; line(c, [x, 12, x, 12 - h]); c.fillStyle = m(col); for (let j = 0; j < 5; j++) disc(c, x + Math.cos(j * 1.256) * 4, 12 - h + Math.sin(j * 1.256) * 4, 3.2); c.fillStyle = m('#fff3b8'); disc(c, x, 12 - h, 2.4); } },
  };
  function line(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[2], p[3]); c.stroke(); }
  function poly(c, p) { c.beginPath(); for (let k = 0; k < p.length; k += 2) c.lineTo(p[k], p[k + 1]); c.fill(); }
  function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  function oval(c, x, y, a, b) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }
  function leaf(c, x, y, t) { c.beginPath(); c.ellipse(x, y, 7, 3.4, t, 0, 7); c.fill(); }
  function heart(c, s) { c.beginPath(); c.moveTo(0, s * 0.95); c.bezierCurveTo(-s * 1.7, -s * 0.15, -s * 0.85, -s * 1.25, 0, -s * 0.45); c.bezierCurveTo(s * 0.85, -s * 1.25, s * 1.7, -s * 0.15, 0, s * 0.95); c.fill(); }

  const exists = (P, n) => n.row < 0 || n.row < P.uses;
  const open = (S, P, k) => !S.cut[k] && exists(P, NODES[LINKS[k].a]) && exists(P, NODES[LINKS[k].b]);

  function villager(c, x, y, n, t, k) {
    const m = (col) => mix(col, n.a), busy = n.a > 0.5, hop = busy ? Math.abs(Math.sin(t * 5 + k)) * 4 : 0;
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(70,50,24,0.22)'; oval(c, 0, 1, 9, 3);
    c.translate(0, -hop); if (!busy) { c.translate(0, 2); c.rotate(0.16); }
    c.fillStyle = m(['#3f7fa0', '#c8503f', '#5f8f45', '#9a62a8'][k % 4]); poly(c, [-7, 0, -4, -13, 4, -13, 7, 0]);
    c.fillStyle = m('#f4cfa4'); disc(c, 0, -17, 5.6);
    c.fillStyle = m(['#6b3f22', '#3a2a22', '#d78a3c'][k % 3]); c.beginPath(); c.arc(0, -18.2, 5.8, Math.PI, 0); c.fill();
    c.strokeStyle = m(INK); c.lineWidth = 1.2;
    if (busy) { c.fillStyle = m(INK); disc(c, 1, -16, 0.9); disc(c, 4, -16, 0.9); } else { line(c, [-0.5, -16, 1.8, -16]); line(c, [3, -16, 5, -16]); }
    c.restore();
    if (!busy) for (let j = 0; j < 2; j++) { const u = (t * 0.45 + j * 0.5 + k * 0.13) % 1; c.globalAlpha = Math.sin(u * Math.PI) * 0.8; U.text(c, 'z', x + 8 + u * 7, y - 20 - u * 16, INK, 11 + u * 3); c.globalAlpha = 1; }
  }

  define('value-chains', {
    h: H,
    fidelity: 'model', modelNote: 'A toy village. Every step takes the same time, one thing of each kind is enough, and a wish never fills up.',
    tip: 'Tap a thread to cut it or tie it',
    hint: 'Tap a thread to cut it. Everything that loses its way to a heart turns gray, and things pile up unused. Tap again to tie it back.',
    params: [
      { k: 'uses', label: 'Uses for a stick', min: 0, max: 3, step: 1, v: 3 },
      { k: 'want', label: 'Players want the hearts', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, loop: 0, cut: LINKS.map(() => 0), snip: LINKS.map(() => 9), nodes: NODES.map((n) => ({ a: 1, pull: 1, fed: 1, stock: n.wish ? 0 : 1, work: 0, turn: 0, beat: 0 })), goods: [], fx: [], last: -1, was: null }),
    update(S, dt, P, I) {
      S.t += dt; S.touched = !I.auto;
      const flip = (k, cut) => { if (S.cut[k] === cut) return; S.cut[k] = cut; S.snip[k] = 0; const [x, y] = point(LINKS[k], 0.5); U.fx.add(S.fx, x, y, 9, { color: cut ? '#d8493b' : '#fff6df', speed: 90, g: 160, life: 0.6, r: 2 }); };
      if (I.auto) {
        const before = S.loop; S.loop = (S.loop + dt) % LOOP;
        for (const [when, k] of SCRIPT) if (before < when && S.loop >= when) flip(k, 1);
        if (before < TIE && S.loop >= TIE) S.cut.forEach((_, k) => flip(k, 0));
      } else if (I.mouse.clicked || (I.mouse.down && S.was)) {
        let best = -1, near = I.mouse.clicked ? 27 : 8;
        LINKS.forEach((l, k) => { if (!exists(P, NODES[l.a]) || !exists(P, NODES[l.b])) return; for (let u = 0.08; u < 0.95; u += 0.06) { const [x, y] = point(l, u), d = Math.hypot(x - I.mouse.x, y - I.mouse.y); if (d < near) { near = d; best = k; } } });
        if (I.mouse.clicked) { S.last = best; if (best >= 0) flip(best, S.cut[best] ? 0 : 1); S.was = true; }
        else if (best >= 0 && best !== S.last) { flip(best, 1); S.last = best; }
      }
      if (!I.mouse.down) S.was = null;
      S.cut.forEach((_, k) => { S.snip[k] += dt; });
      // The pull walks one thread at a time from the hearts back to the stick, the supply walks forward.
      const pull = NODES.map((n) => (n.wish && P.want && exists(P, n) ? 1 : 0)), fed = NODES.map((n) => (n.row < 0 ? 1 : 0));
      LINKS.forEach((l, k) => { if (!open(S, P, k)) return; pull[l.a] = Math.max(pull[l.a], S.nodes[l.b].pull > 0.6 ? 1 : 0); fed[l.b] = Math.max(fed[l.b], S.nodes[l.a].fed > 0.6 ? 1 : 0); });
      S.nodes.forEach((n, i) => {
        const ease = 1 - Math.exp(-dt * 6);
        n.pull += (pull[i] - n.pull) * ease; n.fed += (fed[i] - n.fed) * ease;
        n.a = Math.min(n.pull, n.fed); n.beat = Math.max(0, n.beat - dt * 3);
        if (!exists(P, NODES[i])) { n.stock = 0; return; }
        if (NODES[i].wish) return;
        if (!i) { n.work += dt; if (n.work > 0.42) { n.work = 0; if (n.stock < 9) { n.stock++; n.beat = 1; } } }
        // A finished thing leaves along the next thread whose far end still has room for it.
        n.turn -= dt;
        if (n.stock > 0 && n.turn <= 0) {
          const outs = LINKS.map((l, k) => k).filter((k) => LINKS[k].a === i && open(S, P, k) && S.nodes[LINKS[k].b].stock < 4 && (!NODES[LINKS[k].b].wish || P.want));
          if (outs.length) { n.next = ((n.next || 0) + 1) % outs.length; S.goods.push({ k: outs[n.next], u: 0, kind: NODES[i].id }); n.stock--; n.turn = i ? 0.55 : 0.4; }
        }
      });
      for (const g of S.goods) {
        g.u += dt / 1.1;
        if (S.cut[g.k] && g.u > 0.1 && g.u < 0.9) { const [x, y] = point(LINKS[g.k], g.u); U.fx.add(S.fx, x, y, 3, { color: '#8a5a34', speed: 50, life: 0.5 }); g.u = 2; g.lost = true; }
        if (g.u >= 1 && !g.lost) { const n = S.nodes[LINKS[g.k].b]; n.beat = 1; if (!NODES[LINKS[g.k].b].wish) n.stock = Math.min(5, n.stock + 1); }
      }
      S.goods = S.goods.filter((g) => g.u < 1);
      U.fx.step(S.fx, dt);
    },
    draw(ctx, S, P) {
      ctx.drawImage(backdrop(), 0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // The tree that gives the sticks.
      const shake = S.nodes[0].beat * Math.sin(S.t * 40) * 1.5;
      ctx.save(); ctx.translate(40 + shake, 128); ctx.fillStyle = 'rgba(70,50,24,0.2)'; oval(ctx, 0, 30, 26, 6); ctx.fillStyle = '#8a5a34'; poly(ctx, [-6, 30, -4, -10, 4, -10, 7, 30]);
      for (const [x, y, r, col] of [[0, -26, 31, '#5f8f45'], [-13, -18, 20, '#729f4d'], [12, -32, 18, '#86b35a']]) { ctx.fillStyle = col; disc(ctx, x, y, r); }
      ctx.restore();
      LINKS.forEach((l, k) => {
        if (!exists(P, NODES[l.a]) || !exists(P, NODES[l.b])) return;
        const live = Math.min(S.nodes[l.a].fed, S.nodes[l.b].pull), cut = S.cut[k];
        const span = (from, to, drop) => { ctx.beginPath(); for (let j = 0; j <= 10; j++) { const v = j / 10, u = U.lerp(from, to, v), [x, y] = point(l, u); ctx.lineTo(x, y + drop * v * v); } ctx.stroke(); };
        const drop = cut ? U.clamp(S.snip[k] * 5, 0, 1) * (20 + 5 * Math.exp(-S.snip[k] * 2) * Math.sin(S.snip[k] * 14)) : 0;
        for (const pass of [0, 1, 2]) {
          ctx.save(); if (!pass) ctx.translate(1, 4);
          ctx.strokeStyle = pass ? mix(pass > 1 ? '#f49a86' : '#d8493b', cut ? 0.15 : live) : 'rgba(70,50,24,0.22)'; ctx.lineWidth = pass > 1 ? 1.4 : 4.6;
          if (pass > 1) ctx.setLineDash([3, 5]);
          if (cut) { span(0, 0.38, drop); span(1, 0.62, drop); } else span(0, 1, 0);
          ctx.restore();
        }
        const [mx, my] = point(l, 0.5);
        if (!cut) { ctx.fillStyle = 'rgba(70,50,24,0.25)'; disc(ctx, mx + 1, my + 3, 7); ctx.fillStyle = '#fff6df'; disc(ctx, mx, my, 7); ctx.fillStyle = mix('#d8493b', live); disc(ctx, mx, my, 3); }
      });
      const fire = (color) => color;
      for (const g of S.goods) { const [x, y] = point(LINKS[g.k], g.u); ctx.save(); ctx.translate(x, y - 7 - Math.abs(Math.sin(g.u * 12)) * 4); ctx.scale(0.62, 0.62); ART[g.kind](ctx, fire); ctx.restore(); }
      NODES.forEach((d, i) => {
        const n = S.nodes[i], m = (col) => mix(col, n.a), there = exists(P, d);
        ctx.save(); ctx.translate(d.x, d.y);
        if (!there) { ctx.setLineDash([5, 6]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(75,54,38,0.3)'; ctx.beginPath(); ctx.arc(0, 0, R - 4, 0, 7); ctx.stroke(); ctx.restore(); return; }
        const pop = 1 + n.beat * 0.07; ctx.scale(pop, pop);
        if (d.wish) {
          const beat = n.a > 0.5 ? 1 + Math.sin(S.t * 5 + i) * 0.035 : 0.94; ctx.scale(beat, beat);
          ctx.fillStyle = 'rgba(70,50,24,0.25)'; ctx.translate(2, 5); heart(ctx, 33); ctx.translate(-2, -5);
          ctx.fillStyle = '#fff6df'; heart(ctx, 35); ctx.fillStyle = m(d.color); heart(ctx, 29); ctx.fillStyle = m('#f9a796'); oval(ctx, -13, -11, 6, 4);
        } else {
          ctx.fillStyle = 'rgba(70,50,24,0.25)'; disc(ctx, 2, 5, R); ctx.fillStyle = '#fff6df'; disc(ctx, 0, 0, R); ctx.fillStyle = m(d.color); disc(ctx, 0, 0, R - 5);
          ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(0, 0, R - 5, Math.PI, 0); ctx.fill();
          ART[d.id](ctx, (col) => mix(col, 0.12 + 0.88 * n.a, '#938b7e'));
        }
        ctx.restore();
        // Unused things pile up under a step that no longer leads anywhere.
        if (!d.wish && n.fed > 0.5 && n.pull < 0.5) for (let k = 0; k < Math.min(n.stock, 9); k++) { ctx.save(); ctx.translate(d.x - 32 + (k % 5) * 13 + (k > 4 ? 6 : 0), d.y + R + 24 - (k > 4 ? 9 : 0)); ctx.scale(0.5, 0.5); ART[d.id](ctx, fire); ctx.restore(); }
        else U.text(ctx, d.name, d.x, d.y + R + 17, INK, 13, 'center');
        if (!d.wish) villager(ctx, d.x + R + 1, d.y + R + 1, n, S.t, i);
      });
      for (const p of S.fx) { ctx.globalAlpha = U.clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); } ctx.globalAlpha = 1;
      // How many hearts the stick still reaches.
      const seen = new Set([0]); let reach = 0;
      LINKS.forEach((l, k) => { if (seen.has(l.a) && open(S, P, k)) seen.add(l.b); });
      for (const i of seen) if (NODES[i].wish && P.want) reach++;
      ctx.fillStyle = 'rgba(70,50,24,0.22)'; ctx.beginPath(); ctx.roundRect(14, 288, 140, 64, 8); ctx.fill();
      ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.roundRect(12, 284, 140, 64, 8); ctx.fill();
      U.text(ctx, reach ? 'A stick leads to' : 'No point to a stick', 82, 304, INK, 12, 'center');
      for (let k = 0; k < 3; k++) { ctx.save(); ctx.translate(48 + k * 34, 326); ctx.fillStyle = k < reach ? '#ee6f5e' : '#e2d8c2'; heart(ctx, k < reach ? 12 : 10); ctx.restore(); }
      if (S.loop) for (const [when, k] of SCRIPT) {
        const u = S.loop - when; if (u < -0.9 || u > 0.45 || S.touched) continue;
        if (!exists(P, NODES[LINKS[k].b])) continue;
        const [x, y] = point(LINKS[k], 0.5), far = Math.max(0, -u) * 60, bite = u < 0 ? 0.5 : 0.5 * Math.max(0, 1 - u * 8);
        ctx.save(); ctx.globalAlpha = u > 0 ? 1 - u / 0.45 : U.clamp((u + 0.9) * 4, 0, 1); ctx.translate(x + far * 0.5, y + 4 + far); ctx.rotate(-Math.PI / 2);
        for (const side of [1, -1]) { ctx.save(); ctx.rotate(bite * side); ctx.fillStyle = '#8fa0a6'; poly(ctx, [-4, 2 * side, 26, 0, -4, -3 * side]); ctx.strokeStyle = '#3f7fa0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-14, -7 * side, 7, 0, 7); ctx.stroke(); ctx.restore(); }
        ctx.restore();
      }
    },
  });
})();
