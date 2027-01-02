// "Step by step" and the twelve weeks: what the picture looks like after each step. data/art/processes.json and plan.json name them.

// A page from a notebook, for the steps that are words.
function note(c, lines, o = {}) {
  rect(c, 0, 0, W, H, '#2b2d38'); c.save(); c.translate(240, 150); c.rotate(-0.015); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 20 * S; c.shadowOffsetY = 6 * S; rect(c, -196, -122, 392, 244, '#f3eee0'); c.restore();
  c.save(); c.translate(240, 150); c.rotate(-0.015); for (let y = -74; y < 116; y += 30) rect(c, -196, y, 392, 0.8, 'rgba(90,110,150,.28)'); rect(c, -164, -122, 1, 244, 'rgba(220,80,70,.4)');
  lines.forEach((l, i) => { const { s, size = 19, w = 500, col = '#2b2733', x = -148, strike } = typeof l === 'string' ? { s: l } : l, y = -82 + i * 30 + (o.dy || 0), n = say(c, s, x, y, { size, w, col }); if (strike) rect(c, x - 2, y - size * 0.33, n + 4, 2, '#d0452f'); }); c.restore();
}
const numbered = (c, x, y, n) => { K.circle(c, x, y, 13, '#ff6a3d', '#fff', 2); say(c, String(n), x, y + 5.4, { size: 15, w: 800, align: 'center', col: '#fff' }); };
const mono = (c, k = 1) => grade(c, (L, a, b) => [L, a * (1 - k), b * (1 - k)]);
const three = (c, px = 2, lo = 0.3, hi = 0.52) => { soften(c, px); grade(c, (L) => [L < lo ? 0.16 : L < hi ? 0.5 : 0.93, 0, 0]); };

// ---------- look at a picture properly ----------
rows('step-look', 8, (c, n) => {
  if (n === 6) { const keep = beast; void keep; room(c, 'castle', { line: 240, camera: 74 }); rect(c, 0, 0, W, 240, 'rgba(18,17,36,.5)'); torch(c, 168, 186, 1.5); U.glow(c, 168, 150, 110, '#ffa85a', 0.4); hero(c, 78, 241, 50, { run: 1 }); darkEdges(c, 0.5, 260, 150); return; }
  boss(c, 7); const box = (x, y, w, h, s) => { c.strokeStyle = '#fff'; c.lineWidth = 1.8; c.setLineDash([6, 5]); c.strokeRect(x, y, w, h); c.setLineDash([]); const t = c.measureText(s); void t; round(c, x, y - 20, s.length * 6.7 + 12, 18, 4, 'rgba(12,12,26,.86)'); say(c, s, x + 6, y - 6.5, { size: 12.5, w: 600 }); };
  if (n === 1) { box(252, 24, 196, 214, 'large, dark, on the right'); box(56, 188, 46, 54, 'small, pale'); box(152, 140, 32, 48, 'the one flame'); }
  if (n === 2) soften(c, 9);
  if (n === 3) { c.strokeStyle = '#ff6a3d'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(318, 92); c.quadraticCurveTo(230, 110, 168, 158); c.quadraticCurveTo(110, 170, 80, 208); c.stroke(); numbered(c, 318, 84, 1); numbered(c, 168, 150, 2); numbered(c, 80, 208, 3); }
  if (n === 4) { K.arrow(c, 184, 152, 268, 128, '#ffd27a', 4); K.arrow(c, 184, 162, 262, 190, '#ffd27a', 4); K.arrow(c, 150, 162, 104, 196, '#ffd27a', 4); say(c, 'a small, warm flame between them', 24, 34, { size: 15, w: 700 }); }
  if (n === 5) { rect(c, 0, 234, W, 66, '#14141f'); let x = 24; for (const [w, q] of [[258, '#22223a'], [112, '#4a4569'], [44, '#c9713f'], [18, '#ffd75a']]) { rect(c, x, 248, w, 38, q); x += w; } }
  if (n === 7) { c.fillStyle = 'rgba(10,10,24,.45)'; c.fillRect(0, 0, W, H); say(c, 'It feels hopeless', 28, 60, { size: 26, w: 700 }); say(c, 'because the robot is small, and the way out', 28, 88, { size: 16 }); say(c, 'is behind the monster.', 28, 109, { size: 16 }); }
});

// ---------- a picture from idea to finish ----------
// k: 0 forms only, 1 lit, 2 detail at the subject, 3 finished
function keyart(c, k, o = {}) {
  const line = 262; if (k === 0) { rect(c, 0, 0, W, H, '#b9bcc4'); thing(c, 'mesaW', 120, 262, 1.5, { tint: '#9a9eab', much: 1 }); rect(c, 0, 262, W, 40, '#6e7280'); const s = sheet(); beast(s, 348, 300, 300); hero(s, 104, 264, 52); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#3b3e4c'; s.fillRect(0, 0, W, H); lay(c, s); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(352, 168, 106, 116, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(240, 92); c.quadraticCurveTo(226, 40, 262, 26); c.moveTo(430, 76); c.quadraticCurveTo(462, 40, 440, 20); c.stroke(); c.strokeRect(88, 226, 34, 38); c.strokeRect(85, 204, 40, 26); return; }
  place(c, 'dawn', { line, cam: 60, tone: (i) => (k >= 2 ? {} : { mist: ['#8a7388', '#4d5a70', '#2a3c50'][i], top: 0.6, low: 0.9 }) }); shine(c, 372, 110, 200, '#ffb070', k >= 1 ? 0.55 : 0);
  if (k >= 2) { prop(c, 'flag', 176, 264, 44, { color: '#b8553c' }); thing(c, 'pine', 26, 268, 0.8, { bright: 0.6 }); }
  lit(c, (s) => beast(s, 348, 300, 300, { color: o.beast || '#6a5aa8' }), (s) => { s.fillStyle = K.grad(s, 210, 0, 440, 0, [[0, 'rgba(18,16,40,.18)'], [1, 'rgba(18,16,40,.7)']]); s.fillRect(0, 0, W, H); });
  cast(c, (s) => hero(s, 104, 264, 52), 104, 264, -0.7, 0.14, 'rgba(12,12,30,.5)', 1); hero(c, 104, 264, 52, { run: 1 });
  if (k >= 3) { for (const x of [300, 352]) { shine(c, x, 106, 18, '#ffdf7a', 0.9); K.circle(c, x, 106, 4.4, '#fff6c8'); K.circle(c, x - 1, 106, 1.8, '#2a0d08'); } darkEdges(c, 0.5, 230, 180); }
}
const tiny = (c, draw, x, y, w, edge = '#f3eee0') => { const s = sheet(); draw(s); rect(c, x - 3, y - 3, w + 6, w * H / W + 6, edge); c.imageSmoothingQuality = 'high'; c.drawImage(s.canvas, x, y, w, w * H / W); };
rows('step-picture', 11, (c, n) => {
  if (n === 0) return note(c, ['A small robot walks home,', 'and something large', 'lives above the road.', '', { s: 'Feeling: watched', w: 700 }]);
  if (n === 1) { rect(c, 0, 0, W, H, '#8a6f55'); const R = K.rng(4); for (let i = 0; i < 700; i++) rect(c, R() * W, R() * H, 1.6, 1.6, `rgba(50,30,20,${R() * 0.25})`); [[24, 24, 'dawn', 60, 'light'], [172, 40, 'snow', 260, 'shape'], [322, 20, 'night', 200, 'color'], [70, 164, 'desert', 20, 'scale'], [262, 160, 'castle', 40, 'mood']].forEach(([x, y, p, cam, s], i) => { c.save(); c.translate(x + 64, y + 46); c.rotate([-0.05, 0.03, 0.06, 0.04, -0.03][i]); c.translate(-64, -46); rect(c, -5, -5, 138, 106, '#f6f2e8'); tiny(c, (q) => (art.scenes[p].fill ? room(q, p, { camera: cam }) : place(q, p, { cam })), 0, 0, 128, '#f6f2e8'); say(c, s, 64, 95, { size: 12, w: 600, align: 'center', col: '#4a4048' }); K.circle(c, 64, 0, 4, '#d0452f'); c.restore(); }); return; }
  if (n === 2 || n === 3) { rect(c, 0, 0, W, H, '#35363c'); const w = 102, h = 64, g = 12, X = (W - 4 * w - 3 * g) / 2; for (let i = 0; i < 12; i++) { const x = X + (i % 4) * (w + g), y = 30 + Math.floor(i / 4) * (h + 18); rect(c, x - 2, y - 2, w + 4, h + 4, '#f2efe8'); if (i === 6) tiny(c, (q) => { keyart(q, 1); three(q, 7, 0.34, 0.6); }, x, y, w, '#f2efe8'); else plan(c, x, y, w, h, i + 5); if (n === 3 && i !== 6) rect(c, x - 2, y - 2, w + 4, h + 4, 'rgba(53,54,60,.66)'); } if (n === 3) { c.strokeStyle = '#4fd08a'; c.lineWidth = 4; c.strokeRect(X + 2 * (w + g) - 4, 30 + (h + 18) - 4, w + 8, h + 8); } return; }
  if (n === 4) { keyart(c, 1); return three(c, 7, 0.34, 0.6); }
  if (n === 5) { rect(c, 0, 0, W, H, '#35363c'); [[24, 84, 0, 1], [170, 84, 205, 0.9], [316, 84, 300, 0.9]].forEach(([x, y, turn, k]) => tiny(c, (q) => { keyart(q, 1); if (turn) { const t = turn * Math.PI / 180; grade(q, (L, a, b) => [L, (a * Math.cos(t) - b * Math.sin(t)) * k, (a * Math.sin(t) + b * Math.cos(t)) * k]); } }, x, y, 140, '#f2efe8')); return; }
  if (n === 6) return keyart(c, 0); if (n === 7) return keyart(c, 1); if (n === 8) return keyart(c, 2);
  if (n === 9) { const s = sheet(); keyart(s, 2); c.translate(W, 0); c.scale(-1, 1); return lay(c, s); }
  keyart(c, 3);
});

// ---------- a screen ----------
const WARES = [['sword', 'Oak sword', '40'], ['flask', 'Red potion', '15'], ['shield', 'Iron shield', '120'], ['key', 'Old key', '300']];
// k: 2 boxes, 3 spacing, 4 type, 5 gray and blurred, 6 accent, 7 contrast, 8 depth, 9 on a handheld
function shop(c, k) {
  const color = k >= 6, ink = color ? '#f3efe6' : '#f0f0f0', dim = color ? '#b3b0c8' : '#b4b4b4', win = color ? '#1e2036' : '#2c2c2c', cell = color ? '#2c3052' : '#4a4a4a';
  if (k >= 8) behind(c, 'night', 90); else rect(c, 0, 0, W, H, color ? '#3a4258' : '#6e6e6e');
  if (k >= 8) { c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 24 * S; c.shadowOffsetY = 9 * S; round(c, 56, 20, 368, 260, 12, win); c.restore(); } else round(c, 56, 20, 368, 260, k >= 3 ? 12 : 0, win);
  const L = k >= 3 ? 80 : 62, T = k >= 3 ? 38 : 24, g = k >= 3 ? 16 : 5, cw = (424 - (L - 56) - L - g) / 2, ch = k >= 3 ? 57 : 74;
  if (k >= 4) { say(c, 'Potter & Son', L, T + 18, { size: 23, w: 700, col: ink }); say(c, '185 coins', 424 - (L - 56), T + 17, { size: 15, w: 700, align: 'right', col: color ? '#ffc76a' : ink }); } else { rect(c, L, T, 130, 20, '#d9d9d9'); rect(c, 424 - (L - 56) - 64, T + 3, 64, 14, '#a8a8a8'); }
  WARES.forEach(([id, name, price], i) => { const x = L + (i % 2) * (cw + g), y = T + (k >= 3 ? 40 : 28) + Math.floor(i / 2) * (ch + g), on = i === 2; round(c, x, y, cw, ch, k >= 3 ? 7 : 0, cell, on && k >= 6 ? '#ffb347' : on && k >= 4 ? '#fff' : null, 2); if (k >= 4) { art.enter('lab'); if (id === 'sword') U.blade(c, x + 10, y + 43, -0.7, 48, {}); else prop(c, id, x + 29, y + (id === 'key' ? 37 : 47), id === 'key' ? 20 : 38, { color: color ? { flask: '#e8554a', shield: '#8fb0d0' }[id] || '#ffffff' : '#bdbdbd' }); say(c, name, x + 58, y + 25, { size: 14, w: 600, col: ink }); say(c, price, x + 58, y + 44, { size: 13, col: dim }); } else { rect(c, x + 10, y + ch / 2 - 18, 36, 36, '#8a8a8a'); rect(c, x + 58, y + ch / 2 - 13, 64, 10, '#c4c4c4'); rect(c, x + 58, y + ch / 2 + 5, 30, 8, '#9a9a9a'); } });
  const by = 280 - (k >= 3 ? 22 : 6) - 34; round(c, L, by, 138, 34, k >= 3 ? 7 : 0, color ? '#ffb347' : '#e4e4e4'); if (k >= 4) { say(c, 'Buy for 120', L + 69, by + 22.5, { size: 15, w: 700, align: 'center', col: color ? '#33200a' : '#1c1c1c' }); say(c, 'Blocks one arrow.', L + 154, by + 22, { size: 13.5, col: dim }); } else rect(c, L + 154, by + 10, 120, 12, '#a0a0a0');
  if (k === 3) { c.fillStyle = 'rgba(255,106,61,.55)'; rect(c, 56, 20, 24, 260, 'rgba(255,106,61,.4)'); rect(c, L + cw, T + 40, g, ch * 2 + g, 'rgba(255,106,61,.4)'); rect(c, L, T + 40 + ch, cw * 2 + g, g, 'rgba(255,106,61,.4)'); for (const [s, x, y] of [['24', 68, 160], ['16', L + cw + g / 2, 98], ['16', L + 40, T + 40 + ch + 12]]) say(c, s, x, y, { size: 11.5, w: 800, align: 'center' }); }
  if (k === 5) { mono(c); soften(c, 4); }
  if (k === 7) for (const [s, x, y] of [['13.9 to 1', 240, 56], ['6 to 1', 166, 122], ['8.7 to 1', 120, 274]]) { round(c, x - 2, y - 13, 58, 18, 9, '#4fd08a'); say(c, s, x + 27, y + 0.5, { size: 11.5, w: 800, align: 'center', col: '#0d2a1a' }); }
}
rows('step-screen', 10, (c, n) => {
  if (n === 0) return note(c, [{ s: 'The shop', w: 700 }, 'What is for sale, and for how much', 'What I can pay', 'What the thing does', 'A way to buy it']);
  if (n === 1) return note(c, [{ s: '1  The thing I picked', w: 800, size: 24 }, { s: '2  Its price, and my coins', w: 600, size: 20 }, { s: '3  The rest of the goods', size: 17 }, { s: '4  What it does', size: 17 }, { s: '5  The name of the shop', size: 14, col: '#7a7280' }]);
  if (n < 9) return shop(c, n);
  rect(c, 0, 0, W, H, down(c, 0, H, '#c9b79c', '#8f7b62')); c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 20 * S; round(c, 94, 74, 292, 148, 34, '#23242c'); c.restore(); const s = sheet(); shop(s, 8); c.drawImage(s.canvas, 148, 92, 184, 112); K.circle(c, 121, 124, 12, '#3b3d48'); K.circle(c, 359, 166, 12, '#3b3d48'); for (const [x, y] of [[359, 112], [371, 124], [347, 124], [359, 136]]) K.circle(c, x, y, 5, '#4a4c58'); rect(c, 117, 156, 8, 24, '#4a4c58'); rect(c, 109, 164, 24, 8, '#4a4c58');
});

// ---------- a character ----------
// A forest guard: p = { w, head, legs, horn, belly, arms }. mode 'black' or a set of colors.
function guard(c, x, y, h, p = {}, mode = 'black', o = {}) {
  const { w = 0.62, head = 0.3, legs = 0.2, horn = 1, shape = 'round', arms = 0.5 } = p, q = (v) => v * h, flat = mode === 'black', m = flat ? { body: '#1d1b28', dark: '#1d1b28', face: '#1d1b28', horn: '#1d1b28', scarf: '#1d1b28' } : mode, lean = o.lean || 0;
  c.save(); c.translate(x, y); c.transform(1, 0, -lean, 1, 0, 0); const top = -q(1 - 0.02), by = -q(legs), ty = top + q(head) * 0.72, bw = q(w) / 2;
  for (const s of [-1, 1]) { c.fillStyle = m.dark; c.beginPath(); c.roundRect(s * bw * 0.5 - q(0.08), by - q(0.06), q(0.16), q(legs + 0.06), q(0.05)); c.fill(); }
  const body = shape === 'square' ? [[-bw, ty + q(0.06)], [-bw * 0.9, ty - q(0.02)], [bw * 0.9, ty - q(0.02)], [bw, ty + q(0.06)], [bw * 0.94, by], [-bw * 0.94, by]] : shape === 'sharp' ? [[-bw * 1.1, ty + q(0.02)], [0, ty - q(0.08)], [bw * 1.1, ty + q(0.02)], [bw * 0.3, by + q(0.02)], [-bw * 0.3, by + q(0.02)]] : [[-bw * 0.72, ty + q(0.02)], [0, ty - q(0.05)], [bw * 0.72, ty + q(0.02)], [bw, (ty + by) / 2 + q(0.06)], [bw * 0.7, by + q(0.02)], [-bw * 0.7, by + q(0.02)], [-bw, (ty + by) / 2 + q(0.06)]];
  for (const s of [-1, 1]) { const ax = s * bw * (shape === 'sharp' ? 1.02 : 0.86), up = o.wave && s > 0; K.spline(c, up ? [[ax - s * q(0.05), ty + q(0.06)], [ax + s * q(0.14), ty - q(0.1)], [ax + s * q(0.2), ty - q(0.3)], [ax + s * q(0.3), ty - q(0.28)], [ax + s * q(0.26), ty - q(0.04)], [ax + s * q(0.04), ty + q(0.18)]] : [[ax - s * q(0.06), ty + q(0.04)], [ax + s * q(0.07), ty + q(0.1)], [ax + s * q(0.1), ty + q(arms)], [ax + s * q(0.02), ty + q(arms + 0.06)], [ax - s * q(0.06), ty + q(arms - 0.04)]], { fill: m.dark }); }
  if (shape === 'round') K.spline(c, body, { fill: m.body }); else K.poly(c, body, m.body, m.body, q(0.03));
  if (!flat && m.belly) K.spline(c, [[-bw * 0.4, ty + q(0.16)], [0, ty + q(0.1)], [bw * 0.4, ty + q(0.16)], [bw * 0.5, by - q(0.08)], [0, by - q(0.02)], [-bw * 0.5, by - q(0.08)]], { fill: m.belly });
  const hw = q(head) * (shape === 'sharp' ? 0.42 : 0.56), hy = top + q(head) * 0.5; for (const s of [-1, 1]) K.spline(c, [[s * hw * 0.5, hy - hw * 0.6], [s * hw * 1.05, hy - hw * (0.9 + horn * 0.2)], [s * hw * (1.1 + horn * 0.35), hy - hw * (1 + horn * 0.9)], [s * hw * 1.32, hy - hw * 0.5], [s * hw * 0.8, hy - hw * 0.1]], { fill: m.horn });
  if (shape === 'square') round(c, -hw, hy - hw * 0.86, hw * 2, hw * 1.76, hw * 0.24, m.face); else if (shape === 'sharp') K.poly(c, [[-hw, hy - hw * 0.8], [hw, hy - hw * 0.8], [hw * 0.5, hy + hw * 0.5], [0, hy + hw * 1.25], [-hw * 0.5, hy + hw * 0.5]], m.face); else { c.fillStyle = m.face; c.beginPath(); c.ellipse(0, hy, hw, hw * 0.92, 0, 0, 7); c.fill(); }
  if (!flat) { K.spline(c, [[-hw * 1.05, hy + hw * 0.72], [0, hy + hw * 1.02], [hw * 1.05, hy + hw * 0.72], [hw * 0.95, hy + hw * 1.25], [0, hy + hw * 1.5], [-hw * 0.95, hy + hw * 1.25]], { fill: m.scarf }); const e = { brow: 0, in: 0, open: 1, mouth: 0, ...o.face }; for (const s of [-1, 1]) { const ex = s * hw * 0.42, ey = hy - hw * 0.08; c.fillStyle = '#fff7e4'; c.beginPath(); c.ellipse(ex, ey, hw * 0.24, hw * 0.25 * Math.max(0.12, e.open), 0, 0, 7); c.fill(); if (e.open > 0.3) K.circle(c, ex - s * hw * 0.03, ey + hw * 0.02, hw * 0.11, '#201824'); K.poly(c, [[ex - s * hw * 0.3, ey - hw * (0.36 + e.in)], [ex + s * hw * 0.3, ey - hw * (0.36 + e.brow)], [ex + s * hw * 0.3, ey - hw * (0.5 + e.brow)], [ex - s * hw * 0.3, ey - hw * (0.52 + e.in)]], m.brow || '#2a1f33'); } c.strokeStyle = '#2a1f33'; c.lineWidth = hw * 0.1; c.lineCap = 'round'; c.beginPath(); if (e.gape) { c.fillStyle = '#2a1f33'; c.ellipse(0, hy + hw * 0.5, hw * 0.17, hw * 0.2, 0, 0, 7); c.fill(); } else { c.moveTo(-hw * 0.3, hy + hw * (0.48 - e.mouth * 0.12)); c.quadraticCurveTo(0, hy + hw * (0.48 + e.mouth * 0.28), hw * 0.3, hy + hw * (0.48 - e.mouth * 0.12)); c.stroke(); } }
  c.restore();
}
const GRAY = { body: '#5a5a5e', dark: '#333338', face: '#dcdcd8', horn: '#8c8c8c', scarf: '#46464a', belly: '#77777a', brow: '#222' }, MOSS = { body: '#4d6b57', dark: '#2b3f3d', face: '#e9d9b4', horn: '#a98d6a', scarf: '#d9572f', belly: '#6f8a67', brow: '#2b2530' }, BIG = { w: 0.86, head: 0.24, legs: 0.16, arms: 0.52, horn: 1.3 };
rows('step-character', 9, (c, n) => {
  const paper = () => rect(c, 0, 0, W, H, '#eee8da');
  if (n === 0) return note(c, ['Guards the only bridge', 'Collects lost buttons', 'Has not slept since spring', { s: 'but: afraid of birds', w: 700, col: '#c8452f' }]);
  if (n === 1) { paper(); [['round', 'kind'], ['square', 'steady'], ['sharp', 'dangerous']].forEach(([shape, s], i) => { const x = 92 + i * 148; guard(c, x, 240, 168, { ...BIG, shape, w: 0.74 }); say(c, s, x, 272, { size: 17, w: 600, align: 'center', col: '#3a3440' }); }); return; }
  if (n === 2) { paper(); const R = K.rng(12); for (let i = 0; i < 20; i++) { const pick = [3, 8, 16].includes(i), x = 54 + (i % 7) * 62, y = 98 + Math.floor(i / 7) * 92; guard(c, x, y, 52 + R() * 24, { shape: ['round', 'square', 'sharp'][Math.floor(R() * 3)], w: 0.36 + R() * 0.66, head: 0.18 + R() * 0.3, legs: 0.08 + R() * 0.28, horn: R() * 2.2, arms: 0.3 + R() * 0.34 }); if (pick) { c.strokeStyle = '#ff6a3d'; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y - 34, 32, 46, 0, 0, 7); c.stroke(); } } return; }
  if (n === 3) { paper(); [[{ w: 0.5, head: 0.3, legs: 0.24, horn: 0.6 }, 150], [{ w: 0.7, head: 0.26, legs: 0.2, horn: 1 }, 190], [BIG, 236]].forEach(([p, h], i) => guard(c, 84 + i * 142, 270, h, p)); return; }
  const scene = (o = {}) => { if (n >= 6) { place(c, 'night', { line: 252, cam: 330 }); } else paper(); contact(c, 240, 262, 90, 0.4, 5); guard(c, 236, 264, 226, BIG, n >= 6 ? MOSS : n === 5 ? GRAY : 'black', { lean: -0.13, wave: true, ...o }); };
  if (n === 4) { scene(); c.strokeStyle = '#ff6a3d'; c.lineWidth = 3.4; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(214, 268); c.quadraticCurveTo(206, 150, 330, 20); c.stroke(); return; }
  if (n === 5 || n === 6) return scene();
  if (n === 7) { rect(c, 0, 0, W, H, '#26303a'); [['calm', {}], ['glad', { brow: 0.08, in: 0.08, mouth: 1.1 }], ['angry', { brow: 0.24, in: -0.2, open: 0.72, mouth: -0.6 }], ['afraid', { brow: -0.06, in: 0.3, open: 1.3, gape: 1 }], ['tired', { brow: -0.08, in: 0.04, open: 0.38, mouth: -0.2 }], ['proud', { brow: 0.16, in: 0, open: 0.5, mouth: 0.7 }]].forEach(([s, face], i) => { const x = 84 + (i % 3) * 156, y = 20 + Math.floor(i / 3) * 142; c.save(); c.beginPath(); c.roundRect(x - 66, y, 132, 116, 8); c.clip(); rect(c, x - 66, y, 132, 116, '#3a4854'); guard(c, x, y + 330, 300, { ...BIG, w: 0.9 }, MOSS, { face }); c.restore(); say(c, s, x, y + 133, { size: 13.5, w: 600, align: 'center' }); }); return; }
  place(c, 'night', { line: 240, cam: 330 }); [[90, 128], [212, 72], [300, 40], [362, 24], [402, 14]].forEach(([x, h]) => { contact(c, x, 241, h * 0.36, 0.5, 2); guard(c, x, 242, h, BIG, MOSS, { lean: -0.13, wave: true }); say(c, `${h} px`, x, 272, { size: 13, w: 600, align: 'center' }); });
});

// ---------- a palette ----------
const TEAL = (shift, k = 6) => Array.from({ length: k }, (_, i) => { const t = i / (k - 1); return [lerp(0.2, 0.92, t), 0.085 * (1 - Math.abs(t - 0.45) * 0.9), 205 + (shift ? lerp(62, -92, t) : 0)]; });
const inTeal = (c, accent) => grade(c, (L, a, b, x, y) => { const warm = accent && a > 0.045 && L > 0.3, r = TEAL(true, 6), t = clamp((L - 0.14) / 0.78, 0, 1) * 5, i = Math.min(4, Math.floor(t)), q = K.mix(r[i], r[i + 1], t - i), [A, B] = warm ? vec(0.17, 42) : vec(q[1], q[2]); return [lerp(L, q[0], 0.5), A, B]; void x; void y; });
rows('step-palette', 8, (c, n) => {
  const back = () => rect(c, 0, 0, W, H, '#26272d'), bar = (r, y, h) => r.forEach((q, i) => rect(c, 30 + i * 70, y, 70.5, h, K.css(q)));
  if (n === 0) return note(c, [{ s: 'cold', size: 34, w: 700 }, '', { s: 'hopeful', size: 34, w: 700 }, '', { s: 'quiet', size: 34, w: 700 }]);
  if (n === 1) { back(); rect(c, 30, 30, 420, 240, K.css([0.52, 0.085, 205])); return; }
  if (n === 2) { back(); return bar(TEAL(false), 90, 120); }
  if (n === 3) { back(); bar(TEAL(false), 52, 70); return bar(TEAL(true), 150, 100); }
  if (n === 4) { back(); const s = surface(), x = s.getContext('2d'), im = x.createImageData(s.width, s.height), d = im.data; for (let i = 0; i < s.width * s.height; i++) { const px = (i % s.width) / S - 240, py = Math.floor(i / s.width) / S - 150, r = Math.hypot(px, py) / 126; if (r > 1) continue; const h = Math.atan2(-py, px) * 180 / Math.PI, [R, G, B] = K.rgb(0.7, r * 0.17, h), tri = [[-105, 38], [30, 62], [22, -66]].map(([a, b]) => [a, b]), side = (p, q) => (q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0]), v = [side(tri[0], tri[1]), side(tri[1], tri[2]), side(tri[2], tri[0])], inside = v.every((z) => z <= 0) || v.every((z) => z >= 0), k = inside ? 1 : 0.24; d.set([R * k + (1 - k) * 38, G * k + (1 - k) * 39, B * k + (1 - k) * 45, 255], i * 4); } x.putImageData(im, 0, 0); c.drawImage(s, 0, 0, W, H); K.poly(c, [[135, 188], [270, 212], [262, 84]], null, '#fff', 2.4); return; }
  if (n === 5) { back(); bar(TEAL(true), 60, 180); rect(c, 394, 204, 56, 36, K.css([0.68, 0.18, 42])); return; }
  const scene = (q) => { place(q, 'snow', { line: 240, cam: 250 }); hero(q, 232, 242, 54, { run: 1 }); inTeal(q, true); shine(q, 120, 226, 0.1, '#ff9a4a', 0); };
  if (n === 6) return scene(c);
  const s = sheet(); scene(s); const blind = sheet(); lay(blind, s); mono(s); // left: gray. right: what a person without the green cones sees (Viénot, Brettel and Mollon, 1999)
  const im = blind.getImageData(0, 0, blind.canvas.width, blind.canvas.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]], rg = 0.29275 * r + 0.70725 * g, bb = clamp(-0.02234 * r + 0.02234 * g + b, 0, 1); d[i] = d[i + 1] = K.toGamma(rg) * 255; d[i + 2] = K.toGamma(bb) * 255; } blind.putImageData(im, 0, 0);
  c.drawImage(s.canvas, 200, 0, 560, 600, 0, 0, 238, H); c.drawImage(blind.canvas, 200, 0, 560, 600, 242, 0, 238, H); rect(c, 238, 0, 4, H, '#15161a');
});

// ---------- light ----------
// n: 0 dark, 1 key, 2 its size, 3 fill, 4 temperature, 5 bounce and contact, 6 rim, 7 gray, 8 grade
rows('step-light', 9, (c, n) => {
  const line = 240; art.enter('none'); room(c, 'castle', { line, camera: 150, sun: false }); grade(c, (L, a, b) => [L * (n >= 3 ? 0.62 : 0.34), n >= 4 ? a : 0, n >= 4 ? b * 1.25 : 0]);
  const warm = n >= 4 ? '#ff9a4a' : '#d8d8d8', lx = 62, ly = 96;
  if (n >= 1) { shine(c, lx + 60, ly + 40, 230, warm, 0.5); rect(c, lx - 14, ly - 34, 28, 68, '#1a1620'); rect(c, lx - 10, ly - 30, 20, 60, n >= 4 ? '#ffdba0' : '#f4f4f4'); shine(c, lx, ly, 60, warm, 0.8); rect(c, 0, line, W, 62, 'rgba(0,0,0,0)'); }
  art.enter('none'); const things = (s) => { beast(s, 318, line + 3, 176, { color: n >= 4 ? '#8d7ad6' : '#b4b4b4' }); hero(s, 176, line + 1, 62, { color: n >= 4 ? '#7fd0e8' : '#c8c8c8' }); };
  if (n >= 1) for (const [d, x] of [[(s) => beast(s, 318, line + 3, 176), 318], [(s) => hero(s, 176, line + 1, 62), 176]]) cast(c, d, x, line + 2, -0.9, 0.16, n >= 4 ? 'rgba(14,10,34,.62)' : 'rgba(0,0,0,.66)', n >= 2 ? 3 : 0.3);
  if (n >= 5) { contact(c, 318, line + 3, 70, 0.8, 5); contact(c, 176, line + 1, 22, 0.75, 2.6); }
  lit(c, things, (s) => { if (n === 0) { s.fillStyle = 'rgba(6,6,10,.93)'; s.fillRect(0, 0, W, H); return; } if (n < 4) mono(s);
    const depth = n >= 3 ? 0.66 : 0.9, soft = n >= 2 ? 0.34 : 0.04, cold = n >= 4 ? '16,16,48' : '8,8,10'; for (const [x0, x1, end] of [[150, 208, 214], [246, 398, 440]]) { const m = lerp(x0, x1, 0.46), w = (x1 - x0) * soft; s.fillStyle = K.grad(s, m - w, 0, m + w, 0, [[0, `rgba(${cold},.04)`], [1, `rgba(${cold},${depth})`]]); s.fillRect(x0 - 26, 0, end - x0 + 26, H); } if (n >= 4) { s.globalCompositeOperation = 'source-atop'; s.fillStyle = K.grad(s, 150, 0, 400, 0, [[0, 'rgba(255,160,80,.3)'], [1, 'rgba(70,80,190,.24)']]); s.fillRect(0, 0, W, H); } if (n >= 5) { s.fillStyle = down(s, line - 50, line, 'rgba(255,150,90,0)', 'rgba(255,150,90,.3)'); s.fillRect(0, 0, W, H); } });
  if (n >= 6) { const s = sheet(), t = sheet(); things(s); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#9fc4ff'; s.fillRect(0, 0, W, H); lay(t, s); t.globalCompositeOperation = 'destination-out'; t.drawImage(s.canvas, -3.4, 1.4, W, H); t.globalCompositeOperation = 'destination-in'; t.fillStyle = K.grad(t, 180, 0, 400, 0, [[0, 'rgba(0,0,0,.25)'], [0.7, 'rgba(0,0,0,.9)']]); t.fillRect(0, 0, W, H); lay(c, t, { op: 'lighter', alpha: 0.85 }); }
  if (n === 7) mono(c); if (n === 8) { grade(c, (L, a, b) => [L < 0.5 ? L * 0.96 : L * 1.03, a * 1.06 + (L < 0.4 ? -0.006 : 0.008), b * 1.06 + (L < 0.4 ? -0.016 : 0.012)]); darkEdges(c, 0.45, 210, 160); }
});

// ---------- directing an image generator ----------
rows('step-ai', 4, (c, n) => {
  if (n === 0) return note(c, ['The last robot crosses a pass', 'that nobody else came back from.', '', { s: 'Feeling: stubborn', w: 700 }]);
  if (n === 1) { rect(c, 0, 0, W, H, '#f3eee0'); c.lineWidth = 3; rect(c, 60, 40, 360, 222, '#d9d4c6'); K.poly(c, [[60, 150], [130, 70], [200, 130], [280, 60], [350, 120], [420, 90], [420, 262], [60, 262]], '#b3aea2'); rect(c, 60, 206, 360, 56, '#e9e5d8'); K.poly(c, [[60, 262], [60, 60], [130, 262]], '#3a3740'); rect(c, 306, 176, 15, 32, '#3a3740'); rect(c, 302, 160, 23, 17, '#3a3740'); for (let i = 0; i < 9; i++) K.circle(c, 176 + i * 15, 252 - i * 5, 2.6, '#3a3740'); c.strokeStyle = '#3a3740'; c.strokeRect(60, 40, 360, 222); return; }
  if (n === 2) return note(c, [{ s: 'Wide shot, robot right of center, tiny', size: 16 }, { s: 'Overcast, no sun, soft shadows', size: 16 }, { s: 'Grays, and one rust red: the robot', size: 16 }, { s: 'Far edges lost in the snow', size: 16 }, { s: 'Not: glow, sparks, lens flare, centered', size: 16, w: 700, col: '#c8452f' }]);
  note(c, [{ s: 'epic', strike: true }, { s: 'beautiful, stunning', strike: true }, { s: 'masterpiece, 8k', strike: true }, { s: 'late afternoon in heavy snow', w: 700 }, { s: 'footprints behind it', w: 700 }]);
});

// ---------- studying a master ----------
// Hokusai's Great Wave, in the public domain. data/art/paintings.json has its source.
let wave; const loadWave = async () => { wave = new Image(); wave.src = '/art/paintings/great-wave.webp'; await wave.decode(); };
const hang = (c, o = {}) => { rect(c, 0, 0, W, H, '#dcd8cc'); const h = 272, w = h * wave.naturalWidth / wave.naturalHeight, x = (W - w) / 2; c.save(); c.filter = o.filter || 'none'; c.drawImage(wave, x, 14, w, h); c.restore(); return [x, 14, w, h]; };
rows('step-copy', 7, (c, n) => {
  if (n === 5) { // a game scene with the rules of the print: flat shapes, three blues, one curve that ends at the goal
    const B = ['#e9e2c9', '#b9cdd0', '#5d8aa3', '#20405f', '#142a44']; rect(c, 0, 0, W, H, B[0]); K.poly(c, [[250, 206], [306, 142], [318, 150], [330, 140], [392, 206]], B[1], B[4], 2.4); K.poly(c, [[288, 162], [306, 142], [318, 150], [330, 140], [350, 160], [334, 166], [320, 158], [304, 168]], '#fffaf0');
    K.spline(c, [[-30, 330], [-30, 120], [40, 46], [140, 34], [214, 76], [236, 126], [206, 110], [166, 108], [150, 140], [170, 196], [250, 232], [360, 226], [500, 190], [520, 330]], { fill: B[3], stroke: B[4], lw: 3, tension: 0.6 }); for (const [a, b] of [[14, B[2]], [34, B[1]], [52, B[2]]]) { c.strokeStyle = b; c.lineWidth = 7; c.beginPath(); c.moveTo(-10 + a, 300); c.bezierCurveTo(-6 + a, 150, 60 + a * 0.6, 50 + a, 196 - a * 0.5, 84 + a * 0.6); c.stroke(); } for (let i = 0; i < 15; i++) { const t = i / 14, x = lerp(70, 238, t), y = 34 + 96 * t * t; K.circle(c, x, y + 3, 10 - i % 3 * 2, '#fffaf0', B[4], 1.8); } for (let i = 0; i < 5; i++) { c.strokeStyle = B[2]; c.lineWidth = 4; c.beginPath(); c.moveTo(210, 246 + i * 12); c.quadraticCurveTo(350, 262 + i * 9, 500, 216 + i * 18); c.stroke(); }
    K.poly(c, [[214, 232], [300, 236], [286, 256], [226, 252]], '#8d5a3c', B[4], 2.4); art.enter('none'); hero(c, 252, 236, 48, { color: '#e2603c' }); grade(c, (L, a, b) => [L, a, b]); return; }
  const [x, y, w, h] = hang(c);
  if (n === 1) { soften(c, 1.6); grade(c, (L, a, b, px, py) => (px > x && px < x + w && py > y && py < y + h ? [L > 0.62 ? 0.95 : 0.16, 0, 0] : [0.87, 0, 0.01])); }
  if (n === 2) { rect(c, x, y, w, h, 'rgba(20,24,34,.55)'); [['#dccfae', '#d8c6a0'], ['#8f9ea0', '#a9b2a4'], ['#3f6076', '#4f6f80'], ['#1d3350', '#22405e'], ['#f4efe2', '#efe6cf']].forEach(([g, p], i) => { const q = 76 + i * 68; rect(c, q, 78, 56, 64, g); rect(c, q, 146, 56, 64, p); }); say(c, 'guessed', 76, 68, { size: 14, w: 700 }); say(c, 'picked', 76, 232, { size: 14, w: 700 }); }
  if (n === 3) { const s = surface(), q = s.getContext('2d'); q.filter = 'grayscale(1) blur(2px)'; q.drawImage(c.canvas, 0, 0); const im = q.getImageData(0, 0, s.width, s.height), d = im.data, v = new Float32Array(s.width * s.height).map((_, i) => d[i * 4]), ww = s.width; for (let i = ww + 1; i < v.length - ww - 1; i++) { const e = Math.hypot(v[i + 1] - v[i - 1], v[i + ww] - v[i - ww]), t = 245 - clamp((e - 7) * 9, 0, 225); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = t; } q.putImageData(im, 0, 0); c.save(); c.beginPath(); c.rect(x + 2, y + 2, w - 4, h - 4); c.clip(); c.drawImage(s, 0, 0, W, H); c.restore(); }
  if (n === 4) { grade(c, (L, a, b, px, py) => { if (px < x || px > x + w || py < y || py > y + h) return [L, a, b]; return [1.04 - L, -a * 0.4 + 0.004, -Math.abs(b) * 0.5 - 0.03]; }); }
  if (n === 6) { c.fillStyle = 'rgba(16,20,32,.74)'; c.fillRect(0, 0, W, H); [['The smallest thing is the subject.', 92], ['Every curve ends at it.', 142], ['Three blues were enough.', 192]].forEach(([s, q]) => say(c, s, 60, q, { size: 22, w: 600 })); }
});

// ---------- what each of the twelve weeks ends in ----------
rows('week-notes', 1, (c) => { level(c, 8); rect(c, 0, 0, W, H, 'rgba(14,16,30,.16)'); numbered(c, 424, 74, 1); numbered(c, 92, 208, 2); numbered(c, 300, 132, 3); });
rows('week-stamps', 1, (c) => { rect(c, 0, 0, W, H, '#35363c'); ['dawn', 'night', 'snow', 'desert', 'city', 'dusk', 'castle', 'space', 'cavern'].forEach((p, i) => { tiny(c, (q) => { if (art.scenes[p].fill) room(q, p, { camera: 90 }); else place(q, p, { cam: 120 + i * 30 }); hero(q, 150 + (i % 3) * 80, 238, 66); soften(q, 8); let sum = 0, k = 0; const d = q.getImageData(0, 0, W * S, H * S).data; for (let j = 0; j < d.length; j += 4000) { sum += K.toOk(d[j], d[j + 1], d[j + 2]).L; k++; } const mid = sum / k; grade(q, (L) => [L > mid ? 0.95 : 0.15, 0, 0]); }, 36 + (i % 3) * 142, 18 + Math.floor(i / 3) * 92, 122); }); });
rows('week-moods', 1, (c) => { rect(c, 0, 0, W, H, '#35363c'); [[0, 1, 1], [200, 0.85, 0.86], [300, 0.7, 0.7], [90, 0.8, 1.06], [150, 0.5, 0.8], [35, 1.4, 0.94]].forEach(([turn, k, l], i) => tiny(c, (q) => { place(q, 'dusk', { cam: 60 }); hero(q, 232, 238, 50); const t = turn * Math.PI / 180; grade(q, (L, a, b) => [L * l, (a * Math.cos(t) - b * Math.sin(t)) * k, (a * Math.sin(t) + b * Math.cos(t)) * k]); }, 24 + (i % 3) * 148, 44 + Math.floor(i / 3) * 112, 136)); });
rows('week-boxes', 1, (c) => { rect(c, 0, 0, W, H, '#eee8da'); c.save(); c.globalAlpha = 0.35; for (let i = -6; i < 16; i++) K.line(c, 240, 70, -400 + i * 130, 320, '#7a8fa8', 1); c.restore(); K.line(c, 0, 70, W, 70, '#7a8fa8', 1.4); [[88, 236, 92], [246, 190, 56], [392, 262, 104]].forEach(([x, y, s]) => crate(c, x, y, s, 70, 240, 1.25)); });
