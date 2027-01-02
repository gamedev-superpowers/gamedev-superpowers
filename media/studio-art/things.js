// "What looks wrong?": materials, figures, faces, movement and things that share a screen.

// ---------- a small renderer for relief ----------
// at(x, y) in picture units returns null or { n: [nx, ny, nz], base: [L, C, h], rough, metal, ao }. Light comes from the upper left.
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
const KEY = unit([-0.52, -0.66, 0.54]), HALF = unit([KEY[0], KEY[1], KEY[2] + 1]);
function relief(c, at) {
  const s = surface(), x = s.getContext('2d'), im = x.createImageData(s.width, s.height), d = im.data, paints = new Map();
  for (let py = 0; py < s.height; py++) for (let px = 0; px < s.width; px++) {
    const m = at(px / S, py / S); if (!m) continue;
    const id = m.base.map((q) => Math.round(q * 400)).join(); let p = paints.get(id); if (!p) paints.set(id, p = K.rgb(...m.base).map((v) => K.toLinear(v / 255)));
    const { n, rough = 0.6, metal = 0, ao = 1 } = m, l = Math.max(0, n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]), h = Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]);
    const a2 = Math.max(0.0016, rough ** 4), D = a2 / (Math.PI * (h * h * (a2 - 1) + 1) ** 2), spec = Math.min(6, D * 0.25) * l, sky = 0.5 - 0.5 * n[1];
    const up = -2 * n[2] * n[1], room = lerp(0.3, K.smooth(-0.25, 0.25, up) * 0.75 + (up < -0.45 ? 0.16 : 0), 1 - rough * 0.8);
    for (let q = 0; q < 3; q++) {
      const cool = [0.17, 0.2, 0.3][q], key = [1.5, 1.38, 1.15][q], f = metal ? p[q] : 0.045;
      const v = ao * (p[q] * (1 - metal) * (l * key + cool * (0.5 + sky)) + spec * f * key * (metal ? 1.1 : 2.2) + room * f * (metal ? 1.15 : 0.8));
      d[(py * s.width + px) * 4 + q] = K.toGamma(clamp(v / (1 + v * 0.16), 0, 1)) * 255;
    }
    d[(py * s.width + px) * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0); c.drawImage(s, 0, 0, W, H);
}
// A round shield: planks, a leather band, a steel boss and a steel rim with rivets.
function shield(c, o = {}) {
  const { cx = 240, cy = 150, R = 124, same = false, flat = false, wear = true } = o;
  c.save(); c.filter = 'blur(14px)'; c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.ellipse(cx + 9, cy + 13, R, R, 0, 0, 7); c.fill(); c.restore();
  relief(c, (x, y) => {
    const u = (x - cx) / R, v = (y - cy) / R, r = Math.hypot(u, v); if (r > 1) return null;
    const dome = [u * 0.34, v * 0.34], g = (f, s) => (flat ? 0.5 : K.noise(x * f, y * f, s)), ang = Math.atan2(v, u);
    let n, base, rough, metal = 0, ao = 1;
    const ring = (mid, half) => { const t = (r - mid) / half; return [u / (r || 1) * t * 0.9, v / (r || 1) * t * 0.9]; };
    if (r > 0.84) {
      let [a, b] = ring(0.92, 0.08); metal = 1; rough = 0.3; base = [0.72, 0.014, 250];
      const k = Math.round(ang / (Math.PI / 6)) * Math.PI / 6, ru = u - Math.cos(k) * 0.92, rv = v - Math.sin(k) * 0.92, rr = Math.hypot(ru, rv) / 0.045; if (rr < 1) { a = ru / 0.045 * 0.9; b = rv / 0.045 * 0.9; } else if (rr < 1.35) ao = 0.5;
      if (!flat && wear) { const t = K.fbm(x * 0.05, y * 0.05, 3); rough += (t - 0.5) * 0.35; base = [0.66 + t * 0.12, 0.02, 60 + t * 190]; }
      n = unit([a + dome[0], b + dome[1], 0.75]);
    } else if (r < 0.25) {
      const a = u / 0.25, b = v / 0.25; metal = 1; rough = 0.24; base = [0.74, 0.014, 250]; n = unit([a * 0.95, b * 0.95, Math.sqrt(Math.max(0.05, 1 - a * a - b * b)) + 0.12]);
      if (!flat && wear) { const t = K.fbm(x * 0.07, y * 0.07, 9); rough += (t - 0.4) * 0.3; base = [0.66 + t * 0.14, 0.016, 250]; }
    } else {
      const band = Math.abs(u) < 0.13, edge = Math.min(r - 0.25, 0.84 - r);
      ao = clamp(0.35 + edge * 9, 0.35, 1);
      if (band) { const t = u / 0.13; base = [0.36, 0.06, 45]; rough = 0.55; n = unit([dome[0] + t * t * t * 0.7, dome[1] + (g(0.5, 4) - 0.5) * 0.35, 0.9]); const st = Math.abs(Math.abs(t) - 0.72) < 0.06 && (Math.floor(y / 5) % 2 === 0); if (st) base = [0.72, 0.05, 80]; if (!flat) base = [base[0] + (K.fbm(x * 0.06, y * 0.06, 12) - 0.5) * 0.16, base[1], base[2]]; }
      else { const plank = (u + 2) / 0.235, i = Math.floor(plank), f = plank - i, e = Math.min(f, 1 - f); base = [0.52, 0.09, 58]; rough = 0.78; let nx = dome[0];
        if (e < 0.05) { ao *= 0.35; } else if (f < 0.13) nx -= 0.35; else if (f > 0.87) nx += 0.35;
        if (Math.abs(u) < 0.17) ao *= 0.5;
        if (!flat) { const grain = K.fbm(x * 0.34 + i * 9, y * 0.018, i + 2, 3), big = K.fbm(x * 0.02, y * 0.02 + i * 3, 31, 3); base = [0.5 + (K.hash(i, 7) - 0.5) * 0.1 + (grain - 0.5) * 0.16 + (big - 0.5) * 0.24, 0.085 + (big - 0.5) * 0.04, 54 + (K.hash(i, 3) - 0.5) * 16]; nx += (grain - 0.5) * 0.4; }
        n = unit([nx, dome[1], 0.9]); }
    }
    if (same) { metal = 0; rough = 0.2; if (r > 0.84 || r < 0.25) base = [0.6, 0.014, 250]; }
    return { n, base, rough, metal, ao };
  });
}
const backdrop = (c, a, b, x = 200, y = 110) => { c.fillStyle = K.radial(c, x, y, 330, [[0, K.css(a)], [1, K.css(b)]]); c.fillRect(0, 0, W, H); };
pair('plastic-highlight', (c, ok) => { backdrop(c, [0.42, 0.035, 250], [0.2, 0.03, 270]); shield(c, { same: !ok }); });
pair('plastic-even', (c, ok) => { backdrop(c, [0.46, 0.03, 75], [0.22, 0.025, 50]); shield(c, { flat: !ok }); });
// A door of stone blocks with a carved sign.
pair('plastic-bevel', (c, ok) => {
  const bw = 96, bh = 75, soft = ok ? 5.5 : 0;
  const carve = (x, y) => { const u = x - 240, v = y - 150, r = Math.hypot(u, v); return Math.min(Math.abs(r - 78), r < 78 ? Math.abs(u) : 99, r < 78 ? Math.abs(Math.abs(u) * 0.8 + v * 1 - 22) : 99, r < 30 ? Math.abs(r - 22) : 99); };
  relief(c, (x, y) => {
    const row = Math.floor(y / bh), ox = (row % 2) * bw / 2, i = Math.floor((x + ox) / bw), fx = x + ox - i * bw, fy = y - row * bh, t = K.fbm(x * 0.03, y * 0.03, 5), fine = K.noise(x * 0.5, y * 0.5, 8);
    const base = [0.52 + (K.hash(i, row, 4) - 0.5) * 0.07 + (t - 0.5) * 0.12 + (fine - 0.5) * 0.03, 0.022, 80 + K.hash(i, row) * 120];
    let nx = (K.noise(x * 0.2, y * 0.2, 2) - 0.5) * 0.14, ny = (K.noise(x * 0.2, y * 0.2, 3) - 0.5) * 0.14, ao = 1; const gap = 1.6;
    if (fx < gap || fy < gap) return { n: [0, 0, 1], base: [0.1, 0.01, 270], rough: 1, ao: 0.5 };
    if (soft) { const L = fx - gap, T = fy - gap, R = bw - fx, B = bh - fy, e = (q) => clamp(1 - q / soft, 0, 1); nx += e(R) * 1.1 - e(L) * 1.1; ny += e(B) * 1.1 - e(T) * 1.1; }
    const d = carve(x, y); if (d < 5) { ao = 0.3; if (soft) { ao = 0.42; const q = 0.6, gx = (carve(x + q, y) - carve(x - q, y)) / (2 * q), gy = (carve(x, y + q) - carve(x, y - q)) / (2 * q); nx -= gx * 1.1; ny -= gy * 1.1; } } else if (soft && d < 7) { const q = 0.6; nx -= (carve(x + q, y) - carve(x - q, y)) / (2 * q) * 0.7; ny -= (carve(x, y + q) - carve(x, y - q)) / (2 * q) * 0.7; }
    return { n: unit([nx, ny, 1]), base: d < 5 && ok ? [base[0] * 0.8, 0.03, 200] : base, rough: 0.72, ao };
  });
  darkEdges(c, 0.45, 200, 120);
});
// Leaves between the player and the sun.
function leaf(c, x, y, len, turn, through, k) {
  c.save(); c.translate(x, y); c.rotate(turn);
  const w = len * 0.3, shape = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.22, -w * 1.25, len * 0.68, -w * 0.95, len, 0); c.bezierCurveTo(len * 0.68, w * 0.95, len * 0.22, w * 1.25, 0, 0); };
  shape(); c.fillStyle = through ? K.grad(c, 0, 0, len, 0, [[0, K.css([0.5 - k * 0.1, 0.14, 128])], [0.55, K.css([0.72 - k * 0.14, 0.19, 118])], [1, K.css([0.86 - k * 0.18, 0.17, 105])]]) : K.grad(c, 0, 0, len, 0, [[0, K.css([0.27, 0.05, 145])], [1, K.css([0.33, 0.06, 145])]]); c.fill();
  c.save(); shape(); c.clip(); c.strokeStyle = through ? K.css([0.42, 0.12, 130], 0.7) : K.css([0.22, 0.04, 145]); c.lineWidth = len * 0.022; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke(); c.lineWidth = len * 0.011;
  for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(len * i / 8, 0); c.quadraticCurveTo(len * (i / 8 + 0.06), s * w * 0.4, len * (i / 8 + 0.16), s * w); c.stroke(); }
  c.restore(); c.restore();
}
pair('plastic-through', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'dusk', line: 246, layers: false, ground: false, sun: false, seed: 3 }); shine(c, 300, 92, 260, '#fff0b0', 0.9); K.circle(c, 300, 92, 24, '#fffdf0');
  layer(c, 'dusk0', { x: 90, base: 246, mist: '#dcebc0', top: 0.5, low: 0.85 }); layer(c, 'dusk2', { x: 520, base: 246, scale: 0.9, mist: '#a9c9a0', top: 0.3, low: 0.5 }); floor(c, 246); hero(c, 212, 248, 50, { run: 1 });
  const L = [[-20, 40, 190, 0.28], [-10, -14, 210, 0.5], [90, -30, 150, 0.95], [500, 10, 210, 2.65], [500, 70, 180, 2.95], [420, -30, 150, 2.1], [-20, 130, 130, -0.05], [505, 150, 130, 3.2]];
  c.strokeStyle = '#33291f'; c.lineWidth = 7; c.beginPath(); c.moveTo(-10, 150); c.bezierCurveTo(-4, 60, 40, 10, 130, -20); c.stroke(); c.beginPath(); c.moveTo(492, 170); c.bezierCurveTo(470, 70, 450, 30, 400, -20); c.stroke();
  L.forEach(([x, y, l, t], i) => { c.save(); if (ok) c.globalAlpha = 0.95; leaf(c, x, y, l, t, ok, i % 2); c.restore(); });
});

// ---------- the jointed robot ----------
// The same skeleton as in web/public/handbook/demos/ragdoll.js: joint angles in radians, 0 = standing straight.
const BONES = [['hips', -1, 0, 0, 0.08], ['chest', 0, 0.08, 0, 0.14], ['head', 1, 0.15, 0, 0.25], ['arm', 1, 0.07, Math.PI, 0.09], ['forearm', 3, 0.09, 0, 0.1], ['arm', 1, 0.07, Math.PI, 0.09], ['forearm', 5, 0.09, 0, 0.1], ['thigh', 0, -0.08, Math.PI, 0.11], ['shin', 7, 0.11, 0, 0.11], ['thigh', 0, -0.08, Math.PI, 0.11], ['shin', 9, 0.11, 0, 0.11]];
const BACK_TO_FRONT = [3, 4, 7, 8, 0, 9, 10, 1, 2, 5, 6], BESIDE = { 3: 0.16, 4: 0.16, 5: -0.17, 6: -0.17, 7: 0.09, 8: 0.09, 9: -0.09, 10: -0.09 };
// th = [lean, chest, head, far arm, far elbow, near arm, near elbow, far hip, far knee, near hip, near knee]. cape = [lift, wave].
function robot(c, x, y, size, th, o = {}) {
  const P = [], [lean] = th;
  BONES.forEach(([, p, ax, ref, hl], j) => { const at = p < 0 ? { x: 0, y: 0, a: lean - Math.PI / 2 } : (() => { const q = P[p], a = q.a + ref + th[j], X = q.x + Math.cos(q.a) * ax, Y = q.y + Math.sin(q.a) * ax; return { x: X + Math.cos(a) * hl, y: Y + Math.sin(a) * hl, a }; })(); P.push(at); });
  const foot = (j) => { const q = P[j], e = [[0.11, 0], [0.13, -0.13]]; return Math.max(...e.map(([a, b]) => q.y + Math.sin(q.a) * a + Math.cos(q.a) * b + 0.08)); };
  const low = o.air != null ? 0.5 : Math.max(foot(8), foot(10)), up = Math.max(0, -Math.sin(P[1].a));
  const X = (q) => x + q * size, Y = (q) => y - (o.air || 0) + (q - low) * size;
  const parts = BACK_TO_FRONT.map((j) => [BONES[j][0], X(P[j].x + (BESIDE[j] || 0) * up), Y(P[j].y), P[j].a + (j < 3 ? Math.PI / 2 : -Math.PI / 2), [3, 4, 7, 8].includes(j)]);
  const n = P[1], neck = [n.x + Math.cos(n.a) * 0.13, n.y + Math.sin(n.a) * 0.13], [lift = 0.2, wave = 0] = o.cape || [], rows = [];
  let cx = neck[0] - 0.1, cy = neck[1] + 0.02, a = n.a + Math.PI - 0.1;
  for (let k = 0; k < 7; k++) { const half = 0.1 + k * 0.022, nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2) * 0.5; rows.push([X(cx - nx * half), Y(cy - ny * half), X(cx + nx * half), Y(cy + ny * half)]); cx += Math.cos(a) * 0.085; cy += Math.sin(a) * 0.085; a += lift * 0.34 * (k < 3 ? 1 : 0.5) + Math.sin(k * 1.3 + wave) * 0.07; }
  const hand = P[6], hx = X(hand.x + Math.cos(hand.a) * 0.12 + BESIDE[6] * up), hy = Y(hand.y + Math.sin(hand.a) * 0.12);
  const sword = () => { if (o.sword != null) U.blade(c, hx, hy, o.sword, size * (o.long || 0.86)); };
  if (o.behind) sword(); U.doll(c, parts, { size, color: o.color || '#7fd0e8', cape: o.cape && rows, ...o.doll }); if (!o.behind) sword();
  return { hx, hy };
}
const POSE = {
  stiff: [0, 0, 0, 0.04, 0, 0.04, 0, 0, 0, 0, 0],
  ready: [0.1, 0.06, -0.14, -0.7, -0.9, -0.35, -1.1, -0.5, 0.55, 0.26, 0.1],
  lunge: [0.42, 0.16, -0.5, 0.62, -0.5, -1.72, -0.1, -1.28, 0.95, 0.62, 0.06],
  raise: [-0.2, -0.18, 0.1, 0.35, -0.7, -2.75, -0.35, -0.5, 0.35, 0.3, 0.1],
  hug: [0.02, 0.02, 0, -0.5, -1.2, -0.5, -1.45, -0.05, 0.04, 0.05, 0.02],
};
const ring = (c, y, place_) => { place(c, place_, { line: y, cam: 130 }); };
pair('stiff-level', (c, ok) => {
  ring(c, 262, 'dawn'); contact(c, 236, 264, 52, 0.45, 4);
  if (ok) robot(c, 226, 264, 150, [0.06, 0.13, -0.26, -0.15, -0.9, 0.34, -1.25, -0.34, 0.62, 0.02, 0], { cape: [0.15, 1], sword: 1.15, long: 0.46 }); else robot(c, 240, 264, 150, POSE.stiff, { cape: [0, 0], sword: 1.57, long: 0.42 });
});
pair('stiff-action', (c, ok) => {
  ring(c, 262, 'desert'); contact(c, 220, 264, 80, 0.4, 4);
  if (!ok) { robot(c, 200, 264, 150, [0, 0, 0, 0.1, -0.3, -1.57, 0, -0.16, 0.1, 0.16, 0], { cape: [0, 0], sword: 0 }); return; }
  robot(c, 170, 264, 150, POSE.lunge, { cape: [1.5, 2], sword: 0.02 });
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.6; c.setLineDash([8, 7]); c.lineCap = 'round'; c.beginPath(); c.moveTo(66, 262); c.bezierCurveTo(120, 190, 190, 120, 372, 146); c.stroke(); c.setLineDash([]);
});
// The leg of a troll in two versions: equal swellings, or a straight side against a curved one.
pair('stiff-sausage', (c, ok) => {
  ring(c, 262, 'dusk'); c.fillStyle = 'rgba(20,40,40,.35)'; c.fillRect(0, 0, W, H);
  const skin = '#7ea36a', shade = '#4d7452', light = '#a9c886', limb = (pts, o = {}) => { K.spline(c, pts, { fill: o.fill || skin, stroke: '#22322e', lw: 3, tension: o.t ?? 0.5 }); };
  const arm = ok
    ? { upper: [[128, 92], [176, 74], [226, 84], [252, 118], [246, 142], [206, 138], [150, 142], [118, 128]], fore: [[226, 112], [262, 96], [316, 104], [352, 134], [350, 158], [296, 158], [238, 150], [222, 134]], t: 0.42 }
    : { upper: [[116, 110], [150, 82], [190, 76], [226, 88], [244, 110], [226, 134], [190, 146], [150, 140]], fore: [[236, 110], [262, 86], [296, 80], [330, 90], [350, 112], [330, 138], [296, 148], [262, 138]], t: 0.55 };
  K.spline(c, [[40, 130], [70, 70], [120, 58], [158, 90], [156, 150], [150, 262], [30, 262]], { fill: skin, stroke: '#22322e', lw: 3 }); K.spline(c, [[40, 150], [90, 130], [136, 150], [148, 262], [30, 262]], { fill: shade });
  limb(arm.upper, arm); limb(arm.fore, arm);
  c.save(); c.globalAlpha = 0.9; if (ok) { K.spline(c, [[140, 98], [180, 84], [222, 92], [236, 108], [180, 106]], { fill: light }); K.spline(c, [[246, 112], [280, 104], [322, 116], [336, 130], [280, 126]], { fill: light }); K.spline(c, [[140, 128], [200, 128], [240, 132], [206, 136], [150, 139]], { fill: shade }); K.spline(c, [[240, 140], [300, 148], [342, 150], [296, 155], [244, 148]], { fill: shade }); } else { K.spline(c, [[150, 100], [180, 90], [214, 98], [180, 110]], { fill: light }); K.spline(c, [[270, 102], [296, 92], [326, 102], [296, 112]], { fill: light }); } c.restore();
  K.spline(c, ok ? [[342, 128], [372, 118], [398, 124], [408, 146], [396, 168], [362, 170], [342, 158]] : [[340, 112], [356, 92], [382, 92], [396, 112], [382, 134], [356, 134]], { fill: skin, stroke: '#22322e', lw: 3 }); for (let i = 0; i < 3; i++) K.line(c, 372 + i * 9, ok ? 134 + i : 104, 374 + i * 9, ok ? 152 + i : 120, '#3a5a44', 2.4);
  c.save(); c.translate(374, ok ? 146 : 112); c.rotate(-0.12); rect(c, -16, -130, 13, 250, '#6b4a33'); K.spline(c, [[-34, -126], [-26, -176], [6, -186], [26, -150], [20, -112], [-12, -100]], { fill: '#8a6547', stroke: '#2e2119', lw: 3 }); for (const [a, b] of [[-30, -150], [22, -160], [18, -124], [-26, -118]]) K.poly(c, [[a - 5, b - 5], [a + (a < 0 ? -15 : 15), b - 2], [a + 2, b + 7]], '#e6dfca', '#2e2119', 2); c.restore();
  K.spline(c, ok ? [[346, 130], [366, 124], [376, 140], [368, 164], [348, 156]] : [[346, 104], [362, 98], [368, 112], [362, 126], [346, 122]], { fill: skin, stroke: '#22322e', lw: 2.4 });
  if (ok) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.4; c.setLineDash([7, 6]); c.beginPath(); c.moveTo(130, 150); c.lineTo(246, 148); c.stroke(); c.beginPath(); c.moveTo(122, 86); c.quadraticCurveTo(190, 48, 256, 108); c.stroke(); c.setLineDash([]); }
});
pair('stiff-hidden', (c, ok) => {
  // The same figure in black, as it is read in a fight.
  rect(c, 0, 0, W, H, down(c, 0, H, '#f2c27a', '#e0814e')); layer(c, 'desert0', { x: 60, base: 262, scale: 1, mist: '#f0ad70', top: 0.5, low: 0.8 }); rect(c, 0, 262, W, 40, '#3a2230');
  const s = sheet(), draw = (k) => (ok ? robot(k, 170, 264, 150, POSE.lunge, { cape: [1.5, 2], sword: 0.02 }) : robot(k, 240, 264, 150, POSE.hug, { cape: [0, 0], sword: -1.5, long: 0.5 }));
  draw(s); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#2a1826'; s.fillRect(0, 0, W, H); lay(c, s);
});

// ---------- faces ----------
// A speaker in a dialogue. o: eyes = how much too high, feel = brows and lids take part, wide = seen from very near, symbol = drawn from memory.
function portrait(c, o = {}) {
  const { eyes = 0, feel = 1, wide = 0, symbol = 0 } = o;
  U.world(c, 0, 0, W, H, { theme: 'dawn', line: 240, seed: 5, layers: false, ground: false }); layer(c, 'dawn2', { x: 200, base: 262, scale: 1.3, mist: '#3a4660', top: 0.4, low: 0.6, blur: 7 }); c.fillStyle = 'rgba(20,22,44,.25)'; c.fillRect(0, 0, W, H);
  const X = 240, skin = '#e0a482', dark = '#b06a58', hair = '#2d2638', hairL = '#5a4868', line = '#4a2b33';
  const bulge = ([x, y]) => { if (!wide) return [x, y]; const dx = x - X, dy = y - 128, r = Math.hypot(dx, dy) / 86, k = lerp(1.34, 0.8, K.smooth(0, 1.15, r)); return [X + dx * k, 128 + dy * lerp(1.18, 0.9, K.smooth(0, 1.2, r))]; };
  const sp = (pts, q) => K.spline(c, pts.map(bulge), q);
  // body, scarf
  K.spline(c, [[120, 320], [134, 252], [196, 226], [284, 226], [346, 252], [360, 320]], { fill: '#3e5468' }); K.spline(c, [[240, 230], [300, 232], [346, 256], [358, 320], [270, 320]], { fill: '#2c3c50' });
  sp([[210, 190], [270, 190], [276, 240], [204, 240]], { fill: dark }); K.spline(c, [[176, 236], [206, 212], [240, 222], [276, 212], [306, 236], [286, 262], [240, 268], [194, 262]], { fill: '#c8503a' }); K.spline(c, [[240, 226], [276, 214], [305, 236], [286, 260], [244, 267]], { fill: '#96342e' });
  // hair behind, head
  sp([[164, 120], [172, 62], [214, 34], [268, 34], [310, 64], [318, 122], [312, 186], [286, 204], [196, 204], [170, 184]], { fill: hair });
  if (!wide) for (const s of [-1, 1]) K.spline(c, [[X + s * 62, 122], [X + s * 74, 116], [X + s * 76, 134], [X + s * 66, 150], [X + s * 60, 146]], { fill: s > 0 ? dark : skin });
  const head = [[178, 110], [186, 70], [214, 48], [266, 48], [294, 70], [302, 110], [296, 152], [274, 184], [240, 200], [206, 184], [184, 152]]; sp(head, { fill: skin });
  c.save(); c.beginPath(); c.rect(0, 0, W, H); sp(head, {}); c.clip(); sp([[262, 40], [320, 60], [320, 200], [240, 212], [262, 186], [276, 156], [270, 130], [258, 120], [262, 92]], { fill: dark }); c.restore();
  const ey = 124 - eyes * 30, at = (x, y) => bulge([x, y]);
  for (const s of [-1, 1]) {
    const [x, y] = at(X + s * 31, ey), k = wide ? 0.95 : 1;
    if (symbol) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 24, y); c.quadraticCurveTo(x, y - 23, x + 24, y); c.quadraticCurveTo(x, y + 23, x - 24, y); c.fill(); c.strokeStyle = line; c.lineWidth = 2.6; c.stroke(); K.circle(c, x, y, 10, '#3f7f9a', line, 1.6); K.circle(c, x, y, 4.4, '#111'); for (let i = -2; i <= 2; i++) K.line(c, x + i * 8, y - 11 + Math.abs(i) * 2.4, x + i * 10.5, y - 20 + Math.abs(i) * 2.6, line, 1.8); c.strokeStyle = hair; c.lineWidth = 4; c.beginPath(); c.arc(x, y + 4, 34, -2.3, -0.84); c.stroke(); continue; }
    const sh = feel ? 2.6 : 0; c.save(); c.translate(x, y); c.scale(k, k);
    c.beginPath(); c.moveTo(-19, 3); c.quadraticCurveTo(-8, -11 + sh, 6, -10 + sh); c.quadraticCurveTo(16, -7 + sh, 19, 1); c.quadraticCurveTo(8, 9, -4, 9); c.quadraticCurveTo(-14, 8, -19, 3); c.save(); c.clip(); c.fillStyle = '#f3e6dc'; c.fillRect(-22, -16, 44, 32); K.circle(c, 1, -1, 9.4, '#2f6a80'); K.circle(c, 1, -1, 4.6, '#131820'); rect(c, -22, -16, 44, 8 + sh, 'rgba(60,30,50,.4)'); c.restore(); K.circle(c, -2.4, -4, 2.1, '#fff');
    c.strokeStyle = '#2a1a26'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, 3); c.quadraticCurveTo(-8, -12 + sh, 6, -11 + sh); c.quadraticCurveTo(16, -8 + sh, 20, 1); c.stroke(); c.strokeStyle = 'rgba(110,50,50,.55)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-13, -11 + sh); c.quadraticCurveTo(2, -19 + sh, 16, -11 + sh); c.stroke();
    c.restore();
    // brows: pulled up and together when she is worried
    const inner = feel ? -32 : -21, outer = feel ? -17 : -19; K.poly(c, [[x - s * 17, y + inner + 4], [x - s * 17, y + inner - 3], [x + s * 4, y + (inner + outer) / 2 - 7], [x + s * 24, y + outer], [x + s * 4, y + (inner + outer) / 2 - 1]], hair);
  }
  if (feel) { const [bx, by] = at(240, ey - 30); K.line(c, bx - 3, by - 4, bx - 2, by + 6, 'rgba(120,60,60,.5)', 1.6); K.line(c, bx + 3, by - 4, bx + 2, by + 6, 'rgba(120,60,60,.5)', 1.6); }
  // nose
  const [nx, ny] = at(240, 152 - eyes * 12), g = wide ? 1.75 : 1;
  if (symbol) { c.strokeStyle = line; c.lineWidth = 2.6; c.beginPath(); c.moveTo(nx - 4, ny - 34); c.lineTo(nx - 11, ny + 1); c.lineTo(nx + 8, ny + 1); c.stroke(); }
  else { K.spline(c, [[nx + 1 * g, ny - 20 * g], [nx + 10 * g, ny - 4 * g], [nx + 11 * g, ny + 3 * g], [nx + 1 * g, ny + 5 * g], [nx - 6 * g, ny + 3 * g], [nx + 1 * g, ny]], { fill: 'rgba(138,62,58,.62)' }); K.circle(c, nx - 3 * g, ny - 2 * g, 3 * g, 'rgba(255,226,200,.6)'); }
  // mouth: the same small fall of the corners in every version
  const [mx, my] = at(240, 174 - eyes * 6); if (symbol) { c.fillStyle = '#c0413f'; c.beginPath(); c.moveTo(mx - 20, my + 6); c.quadraticCurveTo(mx, my - 14, mx + 20, my + 6); c.quadraticCurveTo(mx, my + 2, mx - 20, my + 6); c.fill(); c.strokeStyle = line; c.lineWidth = 2; c.stroke(); } else { K.spline(c, [[mx - 15, my + 4], [mx - 5, my - 3], [mx, my - 1.5], [mx + 5, my - 3], [mx + 15, my + 4], [mx + 5, my + 6], [mx - 5, my + 6]], { fill: '#8f4040' }); K.line(c, mx - 16, my + 4.5, mx - 5, my + 1.4, '#5c2630', 2); K.line(c, mx - 5, my + 1.4, mx + 5, my + 1.4, '#5c2630', 2); K.line(c, mx + 5, my + 1.4, mx + 16, my + 4.5, '#5c2630', 2); K.line(c, mx - 6, my + 12, mx + 6, my + 12, 'rgba(130,60,60,.5)', 2); }
  // fringe
  const f = eyes * -12; sp([[170, 126], [168, 76], [204, 38], [258, 30], [306, 62], [314, 130], [300, 108], [286, 82 + f], [262, 74 + f], [250, 92 + f], [236, 72 + f], [214, 96 + f], [206, 78 + f], [188, 100]], { fill: hair, tension: 0.35 }); sp([[196, 60], [226, 42], [262, 42], [286, 58], [252, 54], [222, 58]], { fill: hairL });
  // the box of the dialogue
  round(c, 24, 232, 432, 56, 8, 'rgba(18,20,34,.94)', '#8f93b0', 1.4); U.text(c, 'Mira', 42, 251, '#ffb98a', 13, 'left'); U.text(c, 'The bridge is gone. We have to go under it.', 42, 274, '#f2efe8', 15.5, 'left');
}
pair('face-eyes', (c, ok) => portrait(c, { eyes: ok ? 0 : 1, feel: 0 }));
pair('face-brows', (c, ok) => portrait(c, { feel: ok ? 1 : 0 }));
pair('face-lens', (c, ok) => portrait(c, { wide: ok ? 0 : 1, feel: 0 }));
pair('face-symbol', (c, ok) => portrait(c, { symbol: ok ? 0 : 1, feel: 0 }));

// ---------- The assets don't belong together ----------
const SIX = [['chest', 50, '#d9a441'], ['flask', 50, '#6fd3cf'], ['key', 26, '#e8c86a'], ['shield', 50, '#6fd3cf'], ['barrel', 52, '#ffffff'], ['coin', 44, '#ffffff']];
const LOOT = (i) => [92 + (i % 3) * 148, 132 + Math.floor(i / 3) * 132];
function shelf(c) { rect(c, 0, 0, W, H, '#22243a'); for (let i = 0; i < 6; i++) { const [x, y] = LOOT(i); round(c, x - 62, y - 104, 124, 122, 10, '#33365a', '#4c5078', 1.5); } }
const loot = (c, i, x, y, h = 1) => prop(c, SIX[i][0], x, y, SIX[i][1] * 1.5 * h, { color: SIX[i][2] });
pair('assets-rules', (c, ok) => {
  shelf(c); art.enter('lab'); for (let i = 0; i < 6; i++) { const [x, y] = LOOT(i); if (ok || i === 0 || i === 4) { contact(c, x, y - 3, 34, 0.5, 4); loot(c, i, x, y - 3); } }
  if (ok) return;
  let [x, y] = LOOT(1); round(c, x - 26, y - 58, 52, 54, 24, '#4bd06a', '#111', 5); rect(c, x - 9, y - 86, 18, 30, '#4bd06a'); c.strokeStyle = '#111'; c.lineWidth = 5; c.strokeRect(x - 9, y - 86, 18, 30); K.circle(c, x - 9, y - 38, 6, '#fff');
  [x, y] = LOOT(2); K.circle(c, x - 22, y - 44, 17, null, '#ffd23a', 9); rect(c, x - 6, y - 48, 48, 8, '#ffd23a'); rect(c, x + 24, y - 42, 7, 13, '#ffd23a'); rect(c, x + 36, y - 42, 6, 10, '#ffd23a');
  [x, y] = LOOT(3); const g = K.grad(c, x - 30, y - 90, x + 30, y, [[0, '#ff9ae8'], [0.5, '#8a3aff'], [1, '#2a0a8a']]); K.poly(c, [[x - 36, y - 88], [x, y - 98], [x + 36, y - 88], [x + 32, y - 38], [x, y - 4], [x - 32, y - 38]], g); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x - 6, y - 76, 24, 14, -0.2, 0, 7); c.fill();
  [x, y] = LOOT(5); const px = ['..####..', '.#yyyy#.', '#yYYyyo#', '#yYyyyo#', '#yyyyoo#', '#yyyooo#', '.#oooo#.', '..####..'], q = { '#': '#3a1e10', y: '#ffc83a', Y: '#fff2a8', o: '#d8801e' }; px.forEach((r, j) => [...r].forEach((k, i) => { if (q[k]) rect(c, x - 40 + i * 10, y - 88 + j * 10, 10.3, 10.3, q[k]); }));
});
pair('assets-light', (c, ok) => {
  shelf(c); for (let i = 0; i < 6; i++) { const [x, y] = LOOT(i), flip = !ok && [1, 2, 4].includes(i); cast(c, (s) => loot(s, i, x, y - 4), x, y - 4, flip ? -0.5 : 0.5, 0.16, 'rgba(8,8,24,.6)', 1); art.enter('dawn'); lit(c, (s) => loot(s, i, x, y - 4), (s) => { const bright = 'rgba(255,226,160,.5)', dark = 'rgba(10,8,44,.72)'; s.fillStyle = K.grad(s, x - 40, 0, x + 40, 0, [[0, flip ? dark : bright], [0.5, 'rgba(60,40,80,.08)'], [1, flip ? bright : dark]]); s.fillRect(0, 0, W, H); }); }
});
pair('assets-detail', (c, ok) => {
  // Things drawn on a coarse grid beside things drawn on a fine one
  place(c, 'night', { line: 236, cam: 260 }); const draw = (grid, fn) => { const s = surface(W / grid, H / grid), x = s.getContext('2d'); x.scale(1 / grid, 1 / grid); art.sharpen(1 / grid); art.enter('night'); fn(x); art.sharpen(S); c.save(); c.imageSmoothingEnabled = false; c.drawImage(s, 0, 0, s.width * grid, s.height * grid); c.restore(); };
  const g = ok ? [2, 2, 2, 2] : [1, 7, 4, 0.5];
  draw(g[0], (x) => U.hero(x, 130, 238, { h: 76, color: '#7fd0e8', run: 1 })); draw(g[1], (x) => U.prop(x, 'chest', 232, 238, 54)); draw(g[2], (x) => U.prop(x, 'flag', 322, 238, 82, { color: '#e0533d' })); draw(g[3], (x) => U.hero(x, 408, 238, { h: 84, kind: 'brute', color: '#8d7ad6', face: -1 }));
});
pair('assets-palette', (c, ok) => {
  shelf(c); art.enter('lab'); for (let i = 0; i < 6; i++) { const [x, y] = LOOT(i); contact(c, x, y - 3, 34, 0.5, 4); loot(c, i, x, y - 3); }
  const tone = [[330, 0.14, 1.5], [150, 0.15, 1.2], [200, 0.13, 1.1], [30, 0.16, 1.4], [285, 0.13, 1.1], [115, 0.17, 1.2]];
  grade(c, (L, a, b, x, y) => { const i = Math.floor(x / 160) + 3 * Math.floor(y / 150), [lx, ly] = LOOT(clamp(i, 0, 5)), inside = Math.abs(x - lx) < 56 && y > ly - 98 && y < ly + 8, frame = Math.abs(L - 0.345) < 0.03 && b < -0.03; if (!inside || frame) return [L, a, b]; if (!ok) { const [h, C] = tone[clamp(i, 0, 5)], k = C * (1 - Math.abs(L - 0.6)) * 1.25; return [L, k * Math.cos(h * Math.PI / 180), k * Math.sin(h * Math.PI / 180)]; } const t = clamp((L - 0.3) / 0.55, 0, 1), h = lerp(290, 420, t), C = 0.075 * (1 - Math.abs(t - 0.55)); return [L, lerp(a, C * Math.cos(h * Math.PI / 180), 0.72), lerp(b, C * Math.sin(h * Math.PI / 180), 0.72)]; });
});

// ---------- The movement feels weightless ----------
// MOVES[id] = { seconds, draw: [wrong(c, t), fixed(c, t)] } with t from 0 to 1.
const MOVES = {}, io = (t) => t * t * (3 - 2 * t), blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const keys = (list) => (t) => { let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const [a, A, e] = list[i], [b, B] = list[i + 1], u = clamp((t - a) / (b - a), 0, 1); return Array.isArray(A) ? blend(A, B, (e || io)(u)) : lerp(A, B, (e || io)(u)); };
const out = (u) => 1 - (1 - u) ** 3, into = (u) => u ** 3, steady = (u) => u;
const gym = (c, name = 'dawn', line = 252) => place(c, name, { line, cam: 130, tone: () => ({ blur: 3 }) });
const ghosts = (c, pts, col) => pts.forEach(([x, y], i) => K.circle(c, x, y, 3.2, `${col}${Math.round(60 + 190 * i / pts.length).toString(16).padStart(2, '0')}`));
const DOWN = [0.34, 0.2, -0.3, 0.5, -0.4, -0.5, -0.15, -0.75, 0.6, 0.45, 0.1], UP = [-0.14, -0.12, 0.05, 0.3, -0.8, -2.5, -0.9, -0.35, 0.3, 0.3, 0.12], REST = [0.05, 0.04, -0.1, -0.2, -0.7, -0.35, -0.8, -0.3, 0.35, 0.2, 0.06];
const swing = (even) => (c, t) => {
  gym(c, 'castle'); const pose = keys(even ? [[0, UP, steady], [0.45, DOWN, steady], [0.9, UP, steady], [1, UP]] : [[0, REST], [0.3, UP, out], [0.42, UP], [0.52, DOWN, into], [0.72, DOWN], [1, REST]]);
  const arm = keys(even ? [[0, -2.5, steady], [0.45, 0.5, steady], [0.9, -2.5, steady], [1, -2.5]] : [[0, -0.9], [0.3, -2.7, out], [0.42, -2.75], [0.52, 0.62, into], [0.72, 0.55], [1, -0.9]]);
  const tip = (u) => { const s = sheet(); void s; return arm(u); }; void tip;
  contact(c, 210, 254, 60, 0.45, 4); robot(c, 196, 254, 140, pose(t), { cape: [0.4, t * 12], sword: arm(t) });
  for (let i = 0; i < 24; i++) { const a = arm(i / 24 * (even ? 0.45 : 0.52)), r = 128; K.circle(c, 232 + Math.cos(a) * r, 160 + Math.sin(a) * r * 0.86, 2.6, i / 24 * (even ? 0.45 : 0.52) <= t ? '#ffb347' : 'rgba(255,255,255,.35)'); }
};
MOVES['move-speed'] = { seconds: 1.7, draw: [swing(true), swing(false)] };
const CROUCH = [0.55, 0.3, -0.6, 0.7, -0.4, 0.75, -0.4, -1.45, 1.7, -0.9, 1.5], FLY = [-0.05, -0.1, -0.1, -2.3, -0.5, -2.5, -0.4, -0.7, 0.9, 0.25, 0.7];
const jump = (wind) => (c, t) => {
  gym(c, 'snow'); const pose = keys(wind ? [[0, REST], [0.3, CROUCH, out], [0.36, CROUCH], [0.44, FLY, out], [0.72, FLY], [0.8, CROUCH, out], [1, REST]] : [[0, REST], [0.36, REST], [0.4, FLY], [0.72, FLY], [0.76, REST], [1, REST]])(t);
  const u = clamp((t - 0.37) / 0.37, 0, 1), air = 4 * u * (1 - u) * 60; contact(c, 236, 254, 40 - air * 0.2, 0.5 - air * 0.003, 4); robot(c, 232, 254, 96, pose, { cape: [0.2 + (u > 0 && u < 1 ? (u - 0.35) * 2.4 : 0), t * 9], ...(air > 0 ? { air: air + 48 } : {}) });
};
MOVES['move-windup'] = { seconds: 2, draw: [jump(false), jump(true)] };
const toss = (curved) => (c, t) => {
  gym(c, 'desert'); const u = clamp((t - 0.18) / 0.62, 0, 1), A = [122, 150], B = [396, 226], f = (k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k) - (curved ? 4 * k * (1 - k) * 96 : 0)];
  robot(c, 96, 254, 112, keys([[0, REST], [0.14, [-0.1, -0.1, 0, 0.3, -0.6, 0.5, -1.4, -0.3, 0.3, 0.3, 0.1]], [0.2, [0.2, 0.1, -0.2, 0.4, -0.5, -1.7, -0.1, -0.6, 0.5, 0.4, 0.1], out], [0.5, [0.15, 0.1, -0.2, 0.4, -0.5, -1.2, -0.1, -0.5, 0.5, 0.3, 0.1]], [1, REST]])(t), { cape: [0.3, t * 9] });
  prop(c, 'crate', 404, 254, 34); for (let i = 0; i <= 14; i++) K.circle(c, ...f(i / 14), 2.4, i / 14 <= u ? '#ff7a3a' : 'rgba(60,30,30,.35)'); if (t > 0.17 && u < 1) { const [x, y] = f(u); c.save(); c.translate(x, y); c.rotate(u * 9); prop(c, 'flask', 0, 13, 26, { color: '#ff7a3a' }); c.restore(); } else if (u >= 1) { const k = clamp((t - 0.8) / 0.2, 0, 1); shine(c, 396, 226, 30 + 40 * out(k), '#ffb04a', 1 - k); }
};
MOVES['move-arc'] = { seconds: 1.8, draw: [toss(false), toss(true)] };
const halt = (soft) => (c, t) => {
  gym(c, 'dusk'); const stop = 0.55, u = Math.min(t / stop, 1), x = lerp(70, 268, u), f = Math.min(t, stop) * 2 * 2 * Math.PI * 1.55, moving = t < stop, s = Math.max(0, t - stop) * 1.9;
  const walk = [0.16, 0.06, -0.08, 0.7 * Math.sin(f), -0.8, 0.7 * Math.sin(f + Math.PI), -0.8, -0.12 - 0.7 * Math.sin(f), 0.15 + 1.1 * Math.max(0, Math.cos(f)), -0.12 - 0.7 * Math.sin(f + Math.PI), 0.15 + 1.1 * Math.max(0, Math.cos(f + Math.PI))], still = [0.02, 0.02, -0.04, 0.05, -0.3, 0.05, -0.3, -0.12, 0.08, 0.12, 0.02];
  const sway = soft ? Math.exp(-s * 3.4) * Math.cos(s * 11) : 0, pose = moving ? walk : blend(walk, still, soft ? io(Math.min(1, s * 4)) : 1).map((v, i) => (i === 0 ? v + sway * 0.16 : i === 2 ? v + 0.26 * Math.exp(-s * 3) * Math.sin(s * 10) * (soft ? 1 : 0) : v));
  contact(c, x, 254, 40, 0.45, 4); robot(c, x, 254, 124, pose, { cape: [moving ? 1.5 : soft ? 0.05 - 1.5 * -Math.exp(-s * 2.2) * Math.cos(s * 8) : 0.05, moving ? t * 20 : soft ? s * 9 : 0] });
};
MOVES['move-settle'] = { seconds: 2.2, draw: [halt(false), halt(true)] };
