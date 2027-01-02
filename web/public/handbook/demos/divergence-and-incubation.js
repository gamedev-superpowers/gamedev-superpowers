// A new boss for a game that has four already. Two designers make the same number of drawings: one reworks the first
// idea every time, the other draws different ones first and then reworks the best of them.
// needs: lettering
(() => {
  const { U } = ArtKit, { css } = U, { put, box, still, slide, SANS } = Faces, H = 452, TAU = Math.PI * 2;
  const DRAWINGS = 24, GRID = 40, GENES = 12, INK = [0.27, 0.045, 275], PAPER = [0.93, 0.025, 85], RED = css([0.58, 0.2, 28]), SOFT = css([0.47, 0.03, 275]);
  const between = (a, b, t) => a + (b - a) * t;
  // A creature is twelve numbers between 0 and 1. It stands on y = 0 and faces right. Nothing here knows which one is good.
  function beast(c, g, fill, detail) {
    const thick = between(9, 30, g[0]), long = between(16, 58, g[1]), tilt = -between(0, 1.25, g[2]), leg = between(8, 42, g[3]), pairs = 1 + Math.floor(g[4] * 2.99);
    const skull = between(6, 17, g[5]), neck = between(0, 30, g[6]), horn = between(0, 34, g[7] * 1.3 - 0.3), tail = between(0, 52, g[8] * 1.25 - 0.25), arm = between(0, 44, g[9] * 1.5 - 0.5), spike = between(0, 15, g[10] * 1.5 - 0.5), wing = between(0, 62, g[11] * 1.7 - 0.7);
    const hip = [-long * 0.45 * Math.cos(tilt), -leg - thick * 0.5], dir = [Math.cos(tilt), Math.sin(tilt)], side = [dir[1], -dir[0]];
    const on = (along, across) => [hip[0] + dir[0] * along * long + side[0] * across * thick, hip[1] + dir[1] * along * long + side[1] * across * thick];
    const blob = (points, color = fill) => U.spline(c, points, { fill: color, tension: 0.9 }), limb = (x1, y1, x2, y2, x3, y3, a, b) => blob([[x1 - a, y1], [x2 - a * 0.8, y2], [x3 - b, y3], [x3 + b * 1.9, y3], [x2 + a * 0.8, y2], [x1 + a, y1]]);
    if (wing > 4) { const [x, y] = on(0.72, 0.6); U.poly(c, [[x + 5, y + 4], [x - wing * 0.25, y - wing], [x - wing * 0.62, y - wing * 0.66], [x - wing * 0.8, y - wing * 0.82], [x - wing * 0.95, y - wing * 0.25], [x - wing * 0.72, y - wing * 0.3], [x - wing * 0.5, y + 2], [x - 9, y + 8]], fill); }
    if (tail > 4) { const [x, y] = on(0.05, 0); blob([[x + 4, y - thick * 0.42], [x - tail * 0.55, y - thick * 0.1 + 4], [x - tail, y - tail * 0.45], [x - tail * 0.94, y - tail * 0.34], [x - tail * 0.5, y + thick * 0.3 + 5], [x + 4, y + thick * 0.42]]); }
    for (let k = 0; k < pairs; k++) for (const near of [0, 1]) { const u = pairs === 1 ? 0.12 : k / (pairs - 1), [x, y] = on(u * 0.92 + 0.04, -0.2), step = near ? 4 : -5; limb(x + step * 0.4, y, x + step + 3, y * 0.5, x + step, -1.5, between(3.4, 8, g[0]), between(2, 4, g[0])); }
    blob([on(-0.1, 0), on(0.05, 0.55), on(0.5, 0.58), on(0.95, 0.62), on(1.12, 0.05), on(0.9, -0.5), on(0.45, -0.4), on(0.05, -0.5)]);
    for (let k = 0; spike > 2 && k < 6; k++) { const a = on(0.02 + k * 0.17, 0.42), b = on(0.15 + k * 0.17, 0.42); U.poly(c, [a, [(a[0] + b[0]) / 2 + side[0] * spike - dir[0] * 3, (a[1] + b[1]) / 2 + side[1] * spike - dir[1] * 3], b], fill); }
    const top = on(1, 0.22), head = [top[0] + neck * 0.55 + skull * 0.5, top[1] - neck * 0.9 - skull * 0.35];
    blob([on(0.78, 0.5), [head[0] - skull * 0.75, head[1] - 1], [head[0] + skull * 0.2, head[1] + skull * 0.7], on(1.06, -0.3)]);
    blob([[head[0] - skull, head[1] - skull * 0.25], [head[0] - skull * 0.1, head[1] - skull * 0.95], [head[0] + skull * 0.9, head[1] - skull * 0.35], [head[0] + skull * 1.55, head[1] + skull * 0.35], [head[0] + skull * 0.8, head[1] + skull * 0.72], [head[0] - skull * 0.6, head[1] + skull * 0.7]]);
    if (horn > 3) for (const d of [-0.55, 0.1]) { const x = head[0] + d * skull, y = head[1] - skull * 0.55; blob([[x - 3.4, y + 2], [x - horn * 0.1 - 2, y - horn * 0.55], [x + horn * 0.38, y - horn], [x + horn * 0.16 + 2, y - horn * 0.5], [x + 3.4, y + 2]]); }
    if (arm > 4) for (const d of [0, 6]) { const [x, y] = on(0.86, -0.1); limb(x + d, y, x + d + arm * 0.4, y + arm * 0.42, x + d + arm * 0.52, Math.min(-1.5, y + arm), 3.6, 3); }
    if (!detail) return;
    const pale = css([0.86, 0.05, 80], 0.5), eye = [head[0] + skull * 0.38, head[1] - skull * 0.16];
    U.circle(c, ...eye, skull * 0.2, css([0.78, 0.17, 62])); U.circle(c, eye[0] + skull * 0.07, eye[1], skull * 0.08, css(INK)); U.line(c, head[0] + skull * 0.55, head[1] + skull * 0.36, head[0] + skull * 1.42, head[1] + skull * 0.36, pale, 1);
    for (let k = 0; k < 4; k++) { const a = on(0.25 + k * 0.17, 0.05), b = on(0.21 + k * 0.17, -0.32); U.line(c, ...a, ...b, pale, 1.1); }
  }
  // Where a creature lies in its own units, and its shadow on a grid of 40 by 40 after it was scaled to fill that grid.
  const sheet = U.surface(120, 120), small = U.surface(GRID, GRID);
  const pixels = (s) => s.getContext('2d').getImageData(0, 0, s.width, s.height).data;
  function measure(g) {
    const q = sheet.getContext('2d', { willReadFrequently: true }); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, 120, 120); q.setTransform(0.5, 0, 0, 0.5, 60, 110); beast(q, g, '#000');
    const d = pixels(sheet); let x0 = 120, x1 = 0, y0 = 120, y1 = 0;
    for (let y = 0; y < 120; y++) for (let x = 0; x < 120; x++) if (d[(y * 120 + x) * 4 + 3] > 99) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const fit = { x: (x0 + x1 - 120), y: (y0 + y1 - 220), size: Math.max(x1 - x0, y1 - y0) * 2 }, s = small.getContext('2d', { willReadFrequently: true });
    s.setTransform(1, 0, 0, 1, 0, 0); s.clearRect(0, 0, GRID, GRID); s.translate(GRID / 2, GRID / 2); s.scale(GRID / fit.size, GRID / fit.size); s.translate(-fit.x, -fit.y); beast(s, g, '#000');
    const m = pixels(small); return { g, fit, mask: Uint8Array.from({ length: GRID * GRID }, (_, k) => (m[k * 4 + 3] > 99 ? 1 : 0)) };
  }
  // The share of the two shadows that is not common to both.
  const unlike = (a, b) => { let both = 0, any = 0; for (let k = 0; k < a.length; k++) { both += a[k] & b[k]; any += a[k] | b[k]; } return 1 - both / any; };
  const OLD = [[0.5, 0.75, 0.05, 0.3, 0.5, 0.5, 0.2, 0.1, 0.7, 0, 0.2, 0], [0.9, 0.35, 0.95, 0.35, 0.1, 0.35, 0.1, 0.7, 0, 0.9, 0.2, 0], [0.25, 0.6, 0.4, 0.75, 0.1, 0.45, 0.8, 0.1, 0.9, 0.5, 0.6, 0], [0.45, 0.45, 0.6, 0.4, 0.1, 0.5, 0.4, 0.6, 0.6, 0.3, 0.1, 1]];
  let bosses = null;
  function work(seed, ideas) {
    bosses ||= OLD.map(measure);
    const r = U.rng(seed * 977 + 5), draw = (g) => { const m = measure(g); m.score = Math.min(...bosses.map((b) => unlike(m.mask, b.mask))); return m; }, fresh = () => Array.from({ length: GENES }, r), first = draw(fresh());
    return [1, ideas].map((count) => {
      const list = [first]; let best = first;
      while (list.length < DRAWINGS) { const m = draw(list.length < count ? fresh() : best.g.map((v) => U.clamp(v + (r() + r() - 1) * 0.1))); list.push(m); if (m.score > best.score) best = m; }
      return list;
    });
  }
  const stamp = (c, m, x, y, size, fill, detail) => { const k = size / m.fit.size; c.save(); c.translate(x, y); c.scale(k, k); c.translate(-m.fit.x, -m.fit.y); beast(c, m.g, fill, detail); c.restore(); };
  const best = (list, n) => list.slice(0, n).reduce((a, b) => (b.score > a.score ? b : a));
  Demo.define('divergence-and-incubation', {
    h: H, fidelity: 'model', work, best,
    modelNote: 'Here a drawing is good when its outline differs from the four bosses the game has. That part is measured. A real boss has more to prove. The sketches are random, and a rework changes the best one a little.',
    hint: 'Both designers make 24 drawings. The left one improves the first idea every time. The right one draws different ideas first and then improves the best. Set the first ideas to 1 and both work the same way.',
    tip: 'Click for the next boss',
    params: [slide('ideas', 'Different ideas first', 10, 1, 20, 1)],
    init: () => ({ still: {}, seed: 1, t: DRAWINGS, key: '', wins: [0, 0] }),
    update(S, dt, P, I) {
      if (S.ideas !== P.ideas) { S.ideas = P.ideas; S.wins = [0, 0]; }
      const next = I.mouse.clicked || S.t > DRAWINGS + 18;
      if (next) { S.seed += 1; S.t = 1; }
      S.t += dt * 5;
      const key = `${S.seed}|${P.ideas}`;
      if (key !== S.key) { S.key = key; S.work = work(S.seed, P.ideas); S.counted = false; }
      if (!S.counted && S.t >= DRAWINGS) { const [a, b] = S.work.map((list) => best(list, DRAWINGS).score); S.counted = true; S.wins[1] += 1; if (b > a) S.wins[0] += 1; }
    },
    draw(ctx, S, P) {
      if (!S.work) S.work = work(S.seed, P.ideas);
      const n = Math.min(DRAWINGS, Math.floor(S.t)), marks = S.work.map((list) => best(list, n)), percent = marks.map((m) => `${Math.round(m.score * 100)}% new`);
      Demo.U.pair(ctx, H, [
        { label: 'One idea, reworked', good: false, verdict: percent[0], caption: 'Every drawing looks like the first one' },
        { label: P.ideas === 1 ? 'The same' : `${P.ideas} ideas, then rework`, good: true, verdict: percent[1], verdictGood: marks[1].score > marks[0].score, caption: S.wins[1] ? `Further from the old bosses ${S.wins[0]} of ${S.wins[1]} times` : 'Look around first, then choose' },
      ], (c, w, top, bottom, i) => {
        const list = S.work[i], chosen = marks[i], h = bottom - top;
        c.save(); c.translate(0, top);
        still(S.still, `page${w}`, w, h, c, (q) => {
          q.fillStyle = css(PAPER); q.fillRect(0, 0, w, h); const r = U.rng(4);
          for (let k = 0; k < 900; k++) { q.fillStyle = css([r() < 0.5 ? 0.86 : 0.97, 0.03, 80], 0.35); q.fillRect(r() * w, r() * h, 1 + r() * 2.4, 0.8); }
          for (let k = 0; k < 5; k++) U.circle(q, w / 2 + (r() - 0.5) * 120, 186 + (r() - 0.5) * 60, 40 + r() * 50, css([0.8, 0.05, 250], 0.13));
          (bosses ||= OLD.map(measure)).forEach((b, k) => stamp(q, b, 42 + k * ((w - 84) / 3), 54, 50, css([0.63, 0.03, 275])));
          U.line(q, 12, 88, w - 12, 88, css([0.72, 0.03, 80]), 1);
        });
        put(c, 'The game has these', 12, 20, `600 12.5px ${SANS}`, SOFT);
        const tone = U.grad(c, 0, -90, 0, 0, [[0, css([0.24, 0.05, 280])], [1, css([0.4, 0.075, 262])]]);
        c.fillStyle = css([0.72, 0.045, 255], 0.55); c.beginPath(); c.ellipse(w / 2, 266, 92, 7, 0, 0, TAU); c.fill();
        stamp(c, chosen, w / 2, 182, 164, tone, true);
        const cols = 8, cell = (w - 20) / cols, rowH = (h - 280) / 3;
        list.slice(0, n).forEach((m, k) => {
          const x = 10 + cell * (k % cols + 0.5), y = 278 + rowH * (Math.floor(k / cols) + 0.5);
          if (k === 0 || (i && k < P.ideas)) box(c, x - cell / 2 + 1.5, y - rowH / 2 + 1, cell - 3, rowH - 2, 4, css([0.98, 0.012, 85], 0.85));
          stamp(c, m, x, y, Math.min(cell, rowH) - 8, css(m === chosen ? INK : [0.6, 0.035, 275]));
          if (m === chosen) { c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, cell * 0.52, rowH * 0.52, -0.2, 0.3, TAU + 0.55); c.stroke(); }
        });
        c.restore();
      });
    },
  });
})();
