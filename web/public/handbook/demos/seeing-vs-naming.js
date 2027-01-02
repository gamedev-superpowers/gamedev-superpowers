// A treasure chest in perspective, and a drawing of it that runs from the idea of a chest to what is there.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const H = 384, PW = 320, PH = H - 56, TOOLS = ['None', 'Angles', 'Gaps', 'Upside down'];
  // ---- the chest: 2 wide, 1.25 deep, 1 high, with half a barrel for a lid ----
  const A = 1, B = 0.64, LOW = 0.95, LID = 0.55, N = 9;
  const cam = { yaw: -0.6, pitch: 0.4, dist: 6.6, f: 545 };
  const see = ([x, y, z]) => { const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), X = x * cy - z * sy, Z = x * sy + z * cy, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), Y = (y - 0.72) * cp + Z * sp, D2 = cam.dist + Z * cp - (y - 0.72) * sp; return [160 + (X * cam.f) / D2, 168 - ((Y) * cam.f) / D2]; };
  const arc = (x, k) => { const a = (k / N) * Math.PI; return [x, LOW + Math.sin(a) * LID, -Math.cos(a) * B]; };
  // Every point of the drawing has two places: where it is, and where the word "chest" puts it.
  const P3 = { a: [-A, 0, -B], b: [A, 0, -B], c: [A, LOW, -B], d: [-A, LOW, -B], e: [A, 0, B], f: [A, LOW, B] };
  const real = Object.fromEntries(Object.entries(P3).map(([k, p]) => [k, see(p)]));
  const idea = { a: [76, 244], b: [226, 244], c: [226, 166], d: [76, 166], e: [226, 244], f: [226, 166] };
  for (let k = 0; k <= N; k++) { const u = k / N, rise = 50 * Math.sin(Math.min(1, u * 1.0) * Math.PI / 2); real[`l${k}`] = see(arc(-A, k)); real[`r${k}`] = see(arc(A, k)); idea[`l${k}`] = [76 + 9 * u, 166 - rise]; idea[`r${k}`] = [226 - 9 * u, 166 - rise]; }
  const band = (x) => { const out = [see([x, 0, -B]), see([x, LOW, -B])]; for (let k = 1; k <= N; k++) out.push(see(arc(x, k))); return out; };
  const bandIdea = (X) => [[X, 244], [X, 166], ...Array.from({ length: N }, (_, k) => [X, 166 - 50 * Math.sin(((k + 1) / N) * Math.PI / 2)])];
  const BANDS = [[-0.62, 104], [0.62, 198]].flatMap(([x, X]) => [[band(x - 0.09), bandIdea(X - 7)], [band(x + 0.09), bandIdea(X + 7)]]);
  const lock = [[-0.15, 0.62], [0.15, 0.62], [0.15, 1.0], [-0.15, 1.0]].map(([x, y]) => see([x, y, -B - 0.02])), lockIdea = [[139, 190], [163, 190], [163, 160], [139, 160]];
  // the sword that leans on it, from the tip on the floor to the pommel
  const sword = [see([1.95, 0, -0.5]), see([0.86, 1.95, -0.1])], swordIdea = [[264, 244], [264, 84]];
  const visible = (k) => see(arc(0, k))[1];
  const TOP = (() => { let best = 0; for (let k = 1; k <= N; k++) if (visible(k) < visible(best)) best = k; return best; })();

  const mixPoint = (t) => (r, i) => [lerp(i[0], r[0], t), lerp(i[1], r[1], t)];
  function shapes(t) {
    const m = mixPoint(t), p = Object.fromEntries(Object.keys(real).map((k) => [k, m(real[k], idea[k])]));
    const line = (s, from, to) => Array.from({ length: to - from + 1 }, (_, k) => p[`${s}${from + k}`]);
    return { p, front: [p.a, p.b, p.c, p.d], side: [p.b, p.e, p.f, p.c], lidFront: [...line('l', 0, TOP), ...line('r', 0, TOP).reverse()], lidBack: [...line('l', TOP, N), ...line('r', TOP, N).reverse()], cheek: [p.c, ...line('r', 0, N), p.f], strips: BANDS.map(([r, i]) => r.map((q, k) => m(q, i[k]))), lock: lock.map((q, k) => m(q, lockIdea[k])), sword: sword.map((q, k) => m(q, swordIdea[k])) };
  }
  // The space between the blade, the chest and the floor: where the blade passes the corner of the lid.
  function gap(s) {
    const [tip, hilt] = s.sword, touch = s.p.r3[0] > s.p.f[0] ? s.p.r3 : s.p.f, u = clamp((touch[1] - tip[1]) / (hilt[1] - tip[1])), on = [lerp(tip[0], hilt[0], u), lerp(tip[1], hilt[1], u)];
    return [tip, on, s.p.f, s.p.e, s.p.b];
  }
  // The edges worth measuring. Degrees against the horizon, as you would read them off a pencil held level.
  const apart = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };
  const angle = (p, q) => { let d = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180 / Math.PI; while (d > 90) d -= 180; while (d <= -90) d += 180; return d; };
  const tilt = (s) => [angle(s.p.a, s.p.b), Math.hypot(s.p.e[0] - s.p.b[0], s.p.e[1] - s.p.b[1]) < 6 ? 0 : angle(s.p.b, s.p.e), angle(...s.sword)];

  function blade(c, [tip, hilt], tone) {
    const a = Math.atan2(hilt[1] - tip[1], hilt[0] - tip[0]), L = Math.hypot(hilt[0] - tip[0], hilt[1] - tip[1]); c.save(); c.translate(...tip); c.rotate(a);
    tone.fill(c, [[0, 0], [14, -5], [L * 0.74, -6], [L * 0.74, 0]], 'steel'); tone.fill(c, [[0, 0], [14, 5], [L * 0.74, 6], [L * 0.74, 0]], 'steelDark'); tone.fill(c, [[L * 0.73, -18], [L * 0.77, -18], [L * 0.77, 18], [L * 0.73, 18]], 'gold'); tone.fill(c, [[L * 0.77, -4], [L * 0.94, -4], [L * 0.94, 4], [L * 0.77, 4]], 'grip'); c.beginPath(); c.arc(L * 0.97, 0, 7, 0, 7); tone.end(c, 'gold'); c.restore();
  }
  const COL = { steel: [0.92, 0.015, 230], steelDark: [0.68, 0.03, 250], gold: [0.79, 0.13, 82], goldDark: [0.58, 0.115, 65], grip: [0.35, 0.06, 20], wood: [0.57, 0.11, 52], lit: [0.69, 0.115, 62], dark: [0.37, 0.085, 38], back: [0.47, 0.1, 45] };
  const paint = { fill(c, pts, k) { U.poly(c, pts, css(COL[k])); }, end(c, k) { c.fillStyle = css(COL[k]); c.fill(); } };
  const pencil = { fill(c, pts) { U.poly(c, pts, '#f6efe0', '#4b4044', 1.8); }, end(c) { c.fillStyle = '#f6efe0'; c.fill(); c.strokeStyle = '#4b4044'; c.lineWidth = 1.8; c.stroke(); } };

  function chest(c, s, tone) {
    const ink = tone === pencil, leaning = s.sword[1][0] < 262;
    if (!leaning) blade(c, s.sword, tone);
    tone.fill(c, s.lidBack, 'back'); tone.fill(c, s.cheek, 'dark'); tone.fill(c, s.lidFront, 'lit'); tone.fill(c, s.side, 'dark'); tone.fill(c, s.front, 'wood');
    if (!ink) {
      c.save(); c.globalAlpha = 0.35; for (const u of [0.34, 0.67]) { U.line(c, lerp(s.p.a[0], s.p.d[0], u), lerp(s.p.a[1], s.p.d[1], u), lerp(s.p.b[0], s.p.c[0], u), lerp(s.p.b[1], s.p.c[1], u), css([0.3, 0.07, 35]), 2); U.line(c, lerp(s.p.b[0], s.p.c[0], u), lerp(s.p.b[1], s.p.c[1], u), lerp(s.p.e[0], s.p.f[0], u), lerp(s.p.e[1], s.p.f[1], u), css([0.2, 0.05, 30]), 2); } for (const k of [1, 2, 3]) if (k < TOP) U.line(c, ...s.p[`l${k}`], ...s.p[`r${k}`], css([0.42, 0.09, 45]), 1.6); c.restore();
    }
    for (const q of [0, 2]) { const strip = [...s.strips[q].slice(0, 2 + TOP), ...s.strips[q + 1].slice(0, 2 + TOP).reverse()]; tone.fill(c, strip, 'gold'); }
    // the rim between chest and lid
    const rim = (p, q, k) => { const g = tone === pencil ? 4 : 6; U.poly(c, [[p[0], p[1] - g], [q[0], q[1] - g], [q[0], q[1] + g], [p[0], p[1] + g]], ink ? '#f6efe0' : css(COL[k]), ink ? '#4b4044' : null, 1.8); };
    if (Math.abs(s.p.f[0] - s.p.c[0]) > 4) rim(s.p.c, s.p.f, 'goldDark'); rim(s.p.d, s.p.c, 'gold');
    tone.fill(c, s.lock, 'gold'); const k = s.lock, cx = (k[0][0] + k[2][0]) / 2, cy = (k[0][1] + k[2][1]) / 2; c.fillStyle = ink ? '#4b4044' : css([0.25, 0.05, 30]); c.beginPath(); c.arc(cx, cy - 3, 3.6, 0, 7); c.fill(); c.fillRect(cx - 1.6, cy - 2, 3.2, 10);
    if (leaning) blade(c, s.sword, tone);
  }
  function measured(c, s, tool, ink, truth) {
    if (tool === 'Gaps') { U.poly(c, gap(s), css([0.66, 0.2, 35], 0.92), ink ? '#4b4044' : '#fff', 2); return; }
    if (tool !== 'Angles') return;
    const t = tilt(s), want = tilt(truth), from = [[s.p.a, s.p.b], [s.p.b, s.p.e], s.sword], col = ink ? [0.52, 0.2, 30] : [0.94, 0.08, 95];
    from.forEach(([p, q], i) => {
      if (i === 1 && Math.hypot(p[0] - q[0], p[1] - q[1]) < 6) return;
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), e = 26 / L; U.line(c, p[0] - dx * e, p[1] - dy * e, q[0] + dx * e, q[1] + dy * e, css(col), 3);
      const at = i === 2 ? [lerp(p[0], q[0], 1) + 6, q[1] - 16] : [lerp(p[0], q[0], 0.5), lerp(p[1], q[1], 0.5) + 24];
      U.tag(c, `${Math.round(Math.abs(t[i]))}°`, at[0], at[1], { align: 'center', max: PW, size: 13, bg: apart(t[i], want[i]) > 6 ? '#8f2f2a' : 'rgba(28,28,28,.88)' });
    });
  }

  let floor = null;
  function room() {
    if (floor) return floor; floor = U.surface(PW * 2, PH * 2); const c = floor.getContext('2d'); c.scale(2, 2);
    c.fillStyle = U.radial(c, 130, 130, 260, [[0, css([0.52, 0.075, 205])], [1, css([0.24, 0.06, 235])]]); c.fillRect(0, 0, PW, PH);
    // the floor and the wall behind it stand in the same perspective as the chest
    const back = 2.6, wall = (x) => see([x, 0, back]), g = U.radial(c, 140, 240, 230, [[0, css([0.64, 0.06, 185])], [0.55, css([0.43, 0.06, 205])], [1, css([0.25, 0.055, 232])]]);
    U.poly(c, [wall(-7), wall(7), [PW + 200, PH + 200], [-200, PH + 200]], g);
    const seam = css([0.24, 0.05, 230], 0.55), run = (p, q) => U.line(c, ...see(p), ...see(q), seam, 1.5);
    for (let k = -7; k <= 7; k++) run([k, 0, -2.6], [k, 0, back]); for (let z = -2.4; z <= back; z += 1) run([-7, 0, z], [7, 0, z]); run([-7, 0, back], [7, 0, back]);
    const s = shapes(1), far = (p, k) => [p[0] + 66 * k, p[1] + 10 * k]; c.save(); c.filter = 'blur(9px)'; U.poly(c, [s.p.a, s.p.b, far(s.p.b, 1), far(s.p.e, 1.5), s.p.e], css([0.14, 0.05, 245], 0.75)); c.restore();
    return floor;
  }

  define('seeing-vs-naming', {
    h: H,
    hint: 'The left side is what stands in front of you, and the right side is the drawing. Start at 0%: every part of a chest is there, and it is still wrong. Read the angles on both sides, or compare the shape of the gap under the sword. Then bring the drawing closer.',
    params: [
      { k: 't', label: 'From the idea of a chest to what is there', min: 0, max: 100, step: 5, v: 0, unit: '%' },
      { k: 'tool', label: 'Measure with', type: 'select', options: TOOLS, v: 'Angles' },
    ],
    init: () => ({ t: 0, k: 0 }),
    update(S, dt, P, I) { S.t += dt; const u = S.t % 10, to = P.t || !I.auto ? P.t / 100 : U.smooth(3, 6, u) * (1 - U.smooth(9, 10, u)); S.k += (to - S.k) * Math.min(1, dt * 8); },
    draw(c, S, P) {
      const truth = shapes(1), s = shapes(S.k), want = tilt(truth), got = tilt(s), off = Math.round(want.reduce((a, w, i) => a + apart(w, got[i]), 0) / 3), flip = P.tool === 'Upside down';
      D.pair(c, H, [
        { label: 'What is there', good: null, verdict: P.tool === 'Gaps' ? 'the gap has a shape of its own' : `bottom edges: ${Math.round(Math.abs(want[0]))}° and ${Math.round(Math.abs(want[1]))}°`, caption: flip ? 'Upside down it stops being a chest, and you look at shapes.' : 'No edge of the chest lies level, and you see a side you would not think of.' },
        { label: 'Your drawing', good: off < 5, verdict: `off by ${off}° on average`, caption: off > 20 ? 'The idea of a chest: one flat front, level lines, a sword that stands up straight. All parts are there.' : off > 4 ? 'Closer. Most first drawings stop here, between knowing and seeing.' : 'The same angles and the same gap. Nobody had to know how a chest is built.' },
      ], (x, w, top, base, i) => {
        x.save(); x.translate(0, top); if (flip) { x.translate(w, PH); x.rotate(Math.PI); }
        if (i) { x.fillStyle = '#efe6d3'; x.fillRect(0, 0, w, PH); x.fillStyle = '#e4d8c0'; for (let k = 0; k < 90; k++) x.fillRect(U.hash(k, 4) * w, U.hash(k, 7) * PH, 2, 1); chest(x, s, pencil); } else { x.drawImage(room(), 0, 0, w, PH); chest(x, truth, paint); }
        measured(x, i ? s : truth, P.tool, i, truth); x.restore();
      });
    },
  });
})();
