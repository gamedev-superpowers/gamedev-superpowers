// "What looks wrong?": the pictures of whole scenes. In every pair exactly one thing differs.

// ---------- It looks flat ----------
pair('flat-values', (c, ok) => {
  place(c, 'dawn', { cam: 190, line: 236 });
  ledge(c, 300, 168, 120, 16); prop(c, 'chest', 372, 168, 26); contact(c, 150, 238, 20, 0.4, 3); hero(c, 150, 237, 58, { run: 1.6 });
  if (!ok) squeeze(c, 0.26, 0.47);
});
pair('flat-light', (c, ok) => {
  room(c, 'castle', { line: 236, camera: 40 });
  if (ok) { torch(c, 118, 168, 1.5); U.glow(c, 118, 140, 120, '#ffb060', 0.5); } else art.enter('none');
  beast(c, 320, 240, 168); hero(c, 176, 240, 56);
  if (ok) { darkEdges(c, 0.55, 170, 160); } else { c.fillStyle = 'rgba(150,150,170,.3)'; c.fillRect(0, 0, W, H); art.enter('none'); beast(c, 320, 240, 168); hero(c, 176, 240, 56); }
});
pair('flat-overlap', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'desert', line: 232, layers: false, ground: false, seed: 4 });
  const air = { mist: '#f0bd8a', top: 0.24, low: 0.6 };
  if (ok) {
    thing(c, 'mesaT', 400, 232, 0.9, air); thing(c, 'mesa', 250, 232, 1.5, { mist: '#f0bd8a', top: 0.1, low: 0.45 }); thing(c, 'spire', 360, 232, 1.25, { mist: '#f0bd8a', top: 0.05, low: 0.3 });
    floor(c, 232); thing(c, 'cactus', 300, 236, 1.25); hero(c, 262, 236, 56);
    thing(c, 'mesaW', 20, 330, 1.5, { bright: 0.35, sat: 0.8 }); thing(c, 'cactus', 440, 318, 2.6, { bright: 0.38, sat: 0.8 });
  } else {
    thing(c, 'mesaS', 60, 232, 1); thing(c, 'mesaXS', 150, 232, 1.1); thing(c, 'mesaT', 355, 232, 0.72); thing(c, 'cactus', 445, 232, 1);
    floor(c, 232); hero(c, 235, 236, 56);
  }
});
pair('flat-air', (c, ok) => {
  place(c, 'snow', { cam: 260, line: 240, tone: (k) => (ok ? [{ mist: '#cfe3ee', top: 0.62, low: 0.95 }, { mist: '#bcd8e6', top: 0.42, low: 0.8 }, { bright: 0.86 }][k] : [{ bright: 0.5, sat: 1.7, top: 0, low: 0 }, { bright: 0.62, sat: 1.3, top: 0, low: 0 }, { bright: 0.86 }][k]) });
  prop(c, 'flag', 380, 242, 46, { color: '#e0533d' }); hero(c, 120, 242, 56, { run: 1 });
});

// ---------- It looks muddy ----------
pair('muddy-middle', (c, ok) => {
  room(c, 'cavern', { line: 236, camera: 60 });
  U.glow(c, 140, 226, 96, '#4fe3c1', 0.5); U.glow(c, 330, 224, 110, '#59c8ff', 0.5);
  ledge(c, 200, 170, 90, 16); hero(c, 246, 170, 52); darkEdges(c, 0.5, 240, 190);
  if (!ok) grade(c, (L, a, b) => [0.44 + (L - 0.4) * 0.34, a * 0.45, b * 0.45]);
});
pair('muddy-black', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'desert', line: 196, seed: 4, layers: false, ground: false });
  layer(c, 'desert0', { x: 120, base: 198, scale: 0.9, mist: '#f0bd8a', top: 0.3, low: 0.66 });
  rect(c, 0, 194, W, 110, down(c, 194, 300, '#edc384', '#d79a58'));
  const col = ok ? 'rgba(104,62,130,.62)' : 'rgba(6,6,6,.86)';
  const all = [[() => prop, 'x']]; void all;
  const draw = [(s) => prop(s, 'barrel', 128, 246, 62), (s) => hero(s, 232, 262, 92), (s) => prop(s, 'chestOpen', 352, 254, 64)], at = [[128, 246], [232, 262], [352, 254]];
  draw.forEach((d, i) => cast(c, d, ...at[i], -0.95, 0.24, col, 0.8));
  art.enter('desert'); draw.forEach((d) => d(c));
  grade(c, (L, a, b, x, y) => { const k = clamp((0.46 - L) / 0.22, 0, 1) * (y > 150 ? 1 : 0); return ok ? [L + k * 0.05, lerp(a, 0.03, k * 0.5), lerp(b, -0.055, k * 0.5)] : [L * (1 - k * 0.55), a * (1 - k), b * (1 - k)]; });
});
pair('muddy-accent', (c, ok) => {
  room(c, 'lab', { line: 236, camera: 30 });
  for (const [x, n, h] of [[70, 'server', 74], [108, 'crate', 34], [408, 'barrel', 42], [440, 'server', 74]]) prop(c, n, x, 238, h);
  prop(c, 'crate', 270, 238, 36); U.glow(c, 270, 186, 74, '#ff8a3c', 0.55); prop(c, 'flask', 270, 204, 38, { color: '#ff7a2e' }); hero(c, 176, 238, 62);
  grade(c, (L, a, b, x, y) => { const k = ok ? near(x, y, 270, 190, 105) : 0, q = lerp(0.24, 1.35, k); return [lerp(0.4 + (L - 0.4) * 0.7, L, k), a * q + 0.004, b * q + 0.006]; });
});
pair('muddy-temperature', (c, ok) => {
  room(c, 'castle', { line: 236, camera: 205 });
  const col = ok ? '#ff9c48' : '#8aa0d8';
  U.glow(c, 330, 150, 130, col, 0.55); U.glow(c, 330, 200, 70, col, 0.35);
  if (ok) torch(c, 330, 176, 1.7); else { rect(c, 327, 156, 6, 22, '#39405c'); U.glow(c, 330, 148, 22, '#a8b8ea', 0.9); }
  prop(c, 'door', 404, 238, 92, ok ? {} : { color: '#8890b8' }); hero(c, 262, 238, 62);
  darkEdges(c, 0.5, 310, 180);
  if (!ok) grade(c, (L, a, b) => { const C = Math.hypot(a, b); return [L, 0.004 - C * 0.05, -0.028 - C * 0.35]; });
});

// ---------- It looks garish ----------
pair('garish-all', (c, ok) => {
  place(c, 'dusk', { cam: 60, line: 236 });
  ledge(c, 330, 178, 100, 16); prop(c, 'chest', 380, 178, 28); hero(c, 232, 238, 58, { run: 2.4, color: ok ? '#ff7a4a' : '#7fd0e8' });
  grade(c, (L, a, b, x, y) => { if (!ok) return [L, a * 2.7, b * 2.7]; const k = near(x, y, 232, 210, 56); return [L, a * lerp(0.62, 1.2, k), b * lerp(0.62, 1.2, k)]; });
});
pair('garish-shares', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'city', line: 230, layers: false, ground: false, sun: false });
  const A = '#20345e', B = '#5b83ad', D = '#f2a33a', line = ok ? 236 : 200;
  rect(c, 0, 0, W, H, ok ? down(c, 0, 236, '#16264a', '#33507f') : A);
  layer(c, 'city0', { x: 60, base: line, scale: 0.9, tint: ok ? '#3d5f8c' : B, much: ok ? 0.82 : 0.86 });
  layer(c, 'city1', { x: 100, base: line, scale: 1, tint: ok ? '#1a2c52' : B, much: ok ? 0.86 : 0.9 });
  U.platform(c, -10, line, W + 20, 120, { open: true }); rect(c, 0, line, W, H - line, ok ? '#0f1b38' : D);
  if (ok) { rect(c, 0, line, W, 3, '#5b83ad'); U.glow(c, 352, 190, 90, D, 0.5); rect(c, 322, 172, 62, 18, D); U.text(c, 'NOODLES', 353, 185, '#3a2206', 12, 'center'); hero(c, 268, line + 1, 56, { color: D }); }
  else { rect(c, 300, 60, 110, 74, D); U.text(c, 'NOODLES', 355, 102, '#3a2206', 20, 'center'); hero(c, 200, line + 1, 56, { color: D }); }
});
pair('garish-hues', (c, ok) => {
  room(c, 'castle', { line: 236, camera: 128 });
  U.glow(c, 240, 150, 170, '#ffdca0', 0.3);
  const many = ['#e8413c', '#38b54a', '#3a72e8', '#e8c22c', '#b148d8', '#27c4c4', '#ef7ab0'], few = ['#b9643a', '#b9643a', '#8b94b4', '#b9643a', '#8b94b4', '#b9643a', '#8b94b4'], t = ok ? few : many;
  [[46, 'flag', 62], [104, 'flask', 34], [158, 'shield', 36], [330, 'flask', 34], [384, 'shield', 36], [438, 'flag', 62]].forEach(([x, n, h], i) => { if (n !== 'flag') prop(c, 'crate', x, 238, 34, { color: t[i] }); prop(c, n, x, n === 'flag' ? 238 : 205, h, { color: t[i] }); });
  prop(c, 'chestOpen', 246, 238, 50);
  if (!ok) grade(c, (L, a, b, x, y) => { const down = Math.exp(-(((y - 200) / 36) ** 2)) * (y < 240 ? 0.11 : 0.05); let A = a * 1.3, B = b * 1.3; for (const [at, h] of [[46, 25], [104, 145], [158, 262], [246, 95], [330, 315], [384, 195], [438, 355]]) { const k = down * Math.exp(-(((x - at) / 24) ** 2)); A += k * Math.cos(h * Math.PI / 180); B += k * Math.sin(h * Math.PI / 180); } return [L, A, B]; });
  else grade(c, (L, a, b, x, y) => { const k = near(x, y, 246, 210, 80); return [L, a * lerp(0.7, 1.15, k), b * lerp(0.7, 1.15, k)]; });
});
pair('garish-vibrate', (c, ok) => {
  const bg = ok ? [0.3, 0.06, 150] : [0.62, 0.19, 145], red = ok ? [0.68, 0.19, 28] : [0.62, 0.23, 28];
  rect(c, 0, 0, W, H, K.css(bg)); for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) rect(c, i * 54 - 3, j * 52 - 6, 54, 52, K.css([bg[0] + 0.006, bg[1], bg[2]]));
  const s = sheet(); beast(s, 250, 262, 210, { color: '#ffffff' });
  const im = s.getImageData(0, 0, s.canvas.width, s.canvas.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 765, L = ok ? 0.46 + v * 0.36 : red[0] + (v - 0.6) * 0.1, [r, g, b] = K.rgb(L, ok ? 0.17 - v * 0.05 : red[1], red[2] + (ok ? (v - 0.5) * 20 : 0)); d[i] = r; d[i + 1] = g; d[i + 2] = b; }
  s.putImageData(im, 0, 0); lay(c, s);
});

// ---------- It looks busy ----------
pair('busy-detail', (c, ok) => {
  place(c, 'dusk', { cam: 330, line: 236 });
  if (!ok) { const R = K.rng(8), names = ['rock', 'flag', 'coin', 'barrel', 'crate', 'bolt', 'heart', 'sandbag', 'key', 'tree']; for (let i = 0; i < 30; i++) { const x = 8 + i * 16 + R() * 8, n = names[Math.floor(R() * names.length)]; prop(c, n, x, 238, 14 + R() * 20, n === 'flag' ? { color: ['#e0533d', '#3d8be0', '#e0c03d'][i % 3] } : {}); } for (let i = 0; i < 12; i++) prop(c, ['coin', 'heart', 'bolt'][i % 3], 24 + i * 40, 130 + R() * 60, 15); }
  else { for (const [x, n, h] of [[344, 'rock', 18], [372, 'barrel', 30], [440, 'crate', 32], [458, 'rock', 15]]) prop(c, n, x, 238, h); }
  prop(c, 'door', 406, 238, 74); hero(c, 120, 238, 54, { run: 1.6 });
});
pair('busy-contrast', (c, ok) => {
  place(c, 'city', { cam: 40, line: 236, tone: (k) => (ok ? { mist: ['#8a5272', '#2c2145'][k], top: [0.6, 0.62][k], low: [0.86, 0.8][k] } : { top: 0, low: [0.2, 0][k] }) });
  rect(c, 196, 176, 88, 60, '#2a1d3e'); rect(c, 196, 172, 88, 7, '#4a3566');
  rect(c, 204, 190, 30, 30, ok ? '#ffcf7a' : '#3a2a52'); rect(c, 246, 190, 28, 46, ok ? '#ffe2a8' : '#4a3566'); if (ok) { U.glow(c, 232, 206, 90, '#ffb45a', 0.5); rect(c, 0, 237, 0, 0, '#000'); }
  U.platform(c, -10, 236, W + 20, 70, { open: true }); hero(c, 320, 238, 54, { face: -1, run: 0.8 });
});
pair('busy-shape', (c, ok) => {
  // The little picture in the corner is the same scene in two values.
  const s = sheet();
  if (ok) { U.world(s, 0, 0, W, H, { theme: 'dawn', line: 236, sun: false, layers: false, ground: false, seed: 9 }); s.fillStyle = K.radial(s, 330, 150, 210, [[0, 'rgba(255,232,190,.95)'], [1, 'rgba(255,200,150,0)']]); s.fillRect(0, 0, W, H); thing(s, 'mesa', 62, 236, 2.3, { tint: '#1c2438', much: 0.86 }); thing(s, 'spire', 168, 236, 1.5, { tint: '#232c42', much: 0.84 }); floor(s, 236); rect(s, 0, 244, W, 60, '#141a2a'); thing(s, 'mesaXS', 446, 236, 1.1, { tint: '#3b4056', much: 0.75 }); hero(s, 318, 238, 62, { run: 2.2 }); }
  else { place(s, 'dawn', { line: 236, seed: 9, cam: 90, air: 0.1 }); hero(s, 318, 238, 62, { run: 2.2 }); }
  lay(c, s);
  const small = surface(120 * S, 75 * S), x = small.getContext('2d'); x.filter = 'blur(2px)'; x.drawImage(s.canvas, 0, 0, 120 * S, 75 * S); x.filter = 'none';
  const im = x.getImageData(0, 0, small.width, small.height), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = K.toOk(d[i], d[i + 1], d[i + 2]).L > 0.52 ? 240 : 18; d[i] = d[i + 1] = d[i + 2] = v; } x.putImageData(im, 0, 0);
  round(c, 342, 10, 128, 83, 6, '#f4f1ea'); c.drawImage(small, 346, 14, 120, 75);
});
pair('busy-space', (c, ok) => {
  place(c, 'space', { cam: 0, line: 236, sun: ok, tone: (k) => (ok && k ? { mist: '#141a34', top: 0.35, low: 0.5 } : {}) });
  if (!ok) { const R = K.rng(21); for (let i = 0; i < 9; i++) U.fx ? prop(c, 'ship', 30 + i * 54, 60 + R() * 110, 24 + R() * 20, { color: ['#e08f3c', '#6fd3cf', '#d86a8a'][i % 3] }) : 0; for (const [x, y, r, q] of [[70, 60, 34, '#c86f4a'], [210, 44, 22, '#7aa85a'], [390, 90, 46, '#5f9fd8'], [320, 30, 16, '#c8b04a']]) { c.fillStyle = K.radial(c, x - r * 0.3, y - r * 0.3, r * 1.4, [[0, q], [1, '#101428']]); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } thing(c, 'dome', 96, 236, 1); thing(c, 'dish', 420, 236, 1.1); thing(c, 'rocket', 360, 236, 1.1); prop(c, 'server', 190, 238, 46); }
  hero(c, 240, 238, 56);
});

// ---------- It looks empty or boring ----------
pair('empty-sizes', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'desert', line: 236, layers: false, ground: false, seed: 2 });
  const air = { mist: '#eeb784', top: 0.12, low: 0.5 };
  if (ok) { thing(c, 'mesa', 330, 236, 2, air); thing(c, 'mesaS', 168, 236, 1.15, air); thing(c, 'mesaXS', 104, 236, 0.75, air); }
  else [70, 184, 298, 412].forEach((x) => thing(c, 'mesaS', x, 236, 1.1, air));
  floor(c, 236); hero(c, 136, 238, ok ? 42 : 56);
});
pair('empty-rhythm', (c, ok) => {
  place(c, 'snow', { line: 236, cam: 40, tone: (k) => (k === 2 ? { bright: 0 } : {}), ground: false });
  U.world(c, 0, 0, W, H, { theme: 'snow', line: 236, layers: false, ground: false, seed: 6 });
  layer(c, 'snow0', { x: 30, base: 236, mist: '#a9cbdc', top: 0.34, low: 0.8 });
  const t = { mist: '#5f8ca6', top: 0.06, low: 0.34 };
  if (ok) for (const [x, s] of [[24, 1.25], [70, 0.85], [104, 0.55], [296, 0.6], [342, 1.45], [404, 0.95], [468, 0.7]]) thing(c, 'snowpine', x, 238, s, t);
  else for (let i = 0; i < 9; i++) thing(c, 'snowpine', 24 + i * 54, 238, 0.85, t);
  floor(c, 236); if (ok) { thing(c, 'snowcabin', 206, 240, 1.15); U.glow(c, 210, 226, 40, '#ffb45a', 0.35); } hero(c, ok ? 148 : 240, 238, 46, { run: 1 });
});
pair('empty-subject', (c, ok) => {
  room(c, 'castle', { line: 236, camera: 96 });
  if (ok) { shine(c, 342, 205, 120, '#ffce7a', 0.55); U.glow(c, 342, 190, 90, '#ffc46a', 0.6); }
  prop(c, 'chestOpen', 342, 238, 56); if (ok) shine(c, 342, 206, 34, '#fff0c0', 0.8);
  hero(c, 150, 238, 54, { color: '#8fa0c0' }); darkEdges(c, 0.45, ok ? 320 : 240, 190);
  if (!ok) grade(c, (L, a, b) => [L, a * 0.5, b * 0.7 - 0.01]);
});
const TEN = [[0, 0.72, 0.5], [1, 0.5, 0.35], [2, 0.3, 0.7], [3, 0.8, 0.3], [4, 0.6, 0.6], [5, 0.2, 0.4], [6, 0.45, 0.8], [7, 0.65, 0.2], [8, 0.35, 0.5], [9, 0.55, 0.45]];
// A stamp-sized plan of a scene: sky, ground, a mass, a hero and a goal, in three grays.
function plan(c, x, y, w, h, i) {
  const R = K.rng(300 + i * 31), g = ['#e9e6df', '#8f8d8a', '#2b2b30'], dark = i % 3 === 1;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  rect(c, x, y, w, h, dark ? g[1] : g[0]);
  const base = y + h * (0.62 + R() * 0.24), side = R() > 0.5 ? 1 : -1, cx = x + w * (0.5 + side * 0.28);
  K.poly(c, [[x, base], [x + w * 0.2, base - h * R() * 0.3], [x + w * 0.5, base - h * R() * 0.4], [x + w * 0.8, base - h * R() * 0.3], [x + w, base], [x + w, y + h], [x, y + h]], dark ? '#6d6b6a' : '#bdbab4');
  if (i % 4 === 0) K.poly(c, [[cx - w * 0.2, base], [cx - w * 0.16, y + h * 0.1], [cx + w * 0.02, y - 2], [cx + w * 0.2, y + h * 0.2], [cx + w * 0.24, base]], g[2]);
  else if (i % 4 === 1) { K.poly(c, [[x, y], [x + w, y], [x + w, y + h * 0.16], [x + w * 0.5, y + h * 0.3], [x, y + h * 0.4]], g[2]); }
  else if (i % 4 === 2) { rect(c, cx - w * 0.06, y + h * 0.12, w * 0.12, h, g[2]); rect(c, cx - w * 0.2, y + h * 0.1, w * 0.4, h * 0.08, g[2]); }
  else { K.circle(c, cx, y + h * 0.3, h * 0.2, dark ? g[0] : g[2]); }
  rect(c, x, base, w, h, g[2]); const px = x + w * (0.5 - side * 0.22);
  rect(c, px, base - h * 0.17, w * 0.035, h * 0.17, dark ? g[0] : g[2]); K.circle(c, px + w * 0.0175, base - h * 0.2, w * 0.026, dark ? g[0] : g[2]);
  c.restore();
}
pair('empty-first', (c, ok) => {
  rect(c, 0, 0, W, H, '#35363c');
  const w = 82, h = 51, gap = 10, x0 = (W - 5 * w - 4 * gap) / 2;
  for (let i = 0; i < 20; i++) { const x = x0 + (i % 5) * (w + gap), y = 20 + Math.floor(i / 5) * (h + 16); if (ok || i === 0) { rect(c, x - 2, y - 2, w + 4, h + 4, '#f2efe8'); plan(c, x, y, w, h, ok ? i : 40); } else { c.strokeStyle = '#6a6c76'; c.lineWidth = 1; c.setLineDash([4, 4]); c.strokeRect(x, y, w, h); c.setLineDash([]); } }
  const ring = (i) => { const x = x0 + (i % 5) * (w + gap) + w / 2, y = 20 + Math.floor(i / 5) * (h + 16) + h / 2; c.strokeStyle = '#ff6a3d'; c.lineWidth = 3.5; c.beginPath(); c.ellipse(x, y, w * 0.6, h * 0.64, -0.06, 0.2, 6.6); c.stroke(); };
  ring(ok ? 8 : 0);
});

// ---------- My eye doesn't know where to go ----------
pair('eye-focals', (c, ok) => {
  room(c, 'castle', { line: 236, camera: 20 });
  const spots = ok ? [380] : [58, 150, 242, 380, 440];
  spots.forEach((x) => torch(c, x - 28, 176, 1.3));
  if (!ok) { prop(c, 'chestOpen', 58, 238, 44); shine(c, 58, 210, 50, '#ffd070', 0.7); prop(c, 'flag', 120, 238, 66, { color: '#e0402f' }); prop(c, 'flask', 280, 238, 34, { color: '#50ffd0' }); shine(c, 280, 220, 44, '#50ffd0', 0.7); prop(c, 'heart', 196, 130, 30); shine(c, 196, 116, 40, '#ff5a6a', 0.6); }
  prop(c, 'doorOpen', 392, 238, 92); shine(c, 392, 196, 80, '#ffd890', 0.45); hero(c, 200, 238, 54); darkEdges(c, ok ? 0.6 : 0.15, 360, 190);
});
// A piece of ground seen from behind the hero, with a path on it.
function meadow(c, line, near, far) { rect(c, 0, line, W, H - line, down(c, line, H, far, near)); }
function path(c, pts, a, b) { const L = [], R = []; pts.forEach(([x, y, w]) => { L.push([x - w, y]); R.unshift([x + w, y]); }); c.save(); c.beginPath(); const run = (q, go) => q.forEach((p, i) => { if (!i) (go ? c.moveTo(...p) : c.lineTo(...p)); else { const o = q[i - 1], my = (o[1] + p[1]) / 2; c.bezierCurveTo(o[0], my, p[0], my, ...p); } }); run(L, true); run(R, false); c.closePath(); c.fillStyle = down(c, 150, H, b, a); c.fill(); c.restore(); }
pair('eye-lines', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'dawn', line: 158, seed: 5, layers: false, ground: false });
  layer(c, 'dawn0', { x: 20, base: 160, scale: 0.8, mist: '#8a7388', top: 0.35, low: 0.8 }); layer(c, 'dawn1', { x: 90, base: 164, scale: 0.9, mist: '#4d5a70', top: 0.3, low: 0.6 });
  meadow(c, 160, '#1b2a2c', '#56665a'); thing(c, 'cabin', 330, 176, 0.95, { trim: 20 }); shine(c, 330, 166, 34, '#ffb45a', 0.5);
  path(c, ok ? [[332, 176, 3], [300, 196, 9], [214, 232, 24], [196, 302, 64]] : [[500, 184, 5], [420, 206, 13], [270, 240, 28], [150, 302, 62]], '#c9a77a', '#c8a080');
  for (const [x, y, s] of ok ? [[250, 196, 0.5], [356, 196, 0.6], [140, 236, 1.1]] : [[250, 196, 0.5], [140, 236, 1.1]]) thing(c, 'pine', x, y, s * 0.85, { bright: 0.6, trim: 18 });
  hero(c, ok ? 206 : 214, 268, 62, { run: 1.2 });
});
pair('eye-edges', (c, ok) => {
  place(c, 'dusk', { line: 240, cam: 250, ground: false, tone: (k) => ({ top: ok ? 0.45 : 0, low: ok ? 0.55 : 0, blur: ok ? [5, 5, 7][k] : 0 }) });
  if (!ok) { c.save(); c.globalAlpha = 0.5; layer(c, 'dusk2', { x: 120, base: 240, scale: 1.1 }); c.restore(); }
  floor(c, 240); ledge(c, 196, 178, 110, 18); prop(c, 'key', 274, 166, 18); hero(c, 232, 178, 72);
  thing(c, 'oak', 20, 330, 2.1, { bright: 0.3, blur: ok ? 9 : 0 }); thing(c, 'maple', 470, 330, 1.9, { bright: 0.3, blur: ok ? 9 : 0 });
});
pair('eye-tangent', (c, ok) => {
  U.world(c, 0, 0, W, H, { theme: 'night', line: 240, sun: false, seed: 4, layers: false, ground: false });
  const mx = ok ? 330 : 250, my = ok ? 96 : 88, r = 34; shine(c, mx, my, 110, '#8fb0d8', 0.4); K.circle(c, mx, my, r, '#f4eed2');
  layer(c, 'night0', { x: 60, base: 240, scale: 1, mist: '#1d3a5f', top: 0.58, low: 0.94 });
  thing(c, 'pine', ok ? 120 : 250 + r + 24, 246, ok ? 1.75 : 1.6, { bright: 0.55 }); thing(c, 'pine', 440, 246, 1.25, { bright: 0.55 });
  floor(c, 240); ledge(c, 168, ok ? 150 : 176, 120, 16); hero(c, 228, 242, ok ? 54 : 50);
  prop(c, 'flag', ok ? 212 : 250, ok ? 150 : 176, ok ? 40 : 52, { color: '#e0533d' });
});

// ---------- Things seem to float ----------
// A floor of stone slabs seen from above the hero's head. eye is the height of the horizon.
function slabs(c, { eye = 70, top = 128, a = '#565a78', b = '#2e3046', seam = 'rgba(16,16,32,.55)', wall = ['#23243a', '#34365200'] } = {}) {
  rect(c, 0, 0, W, top, down(c, 0, top, '#1d1e30', '#33354f')); rect(c, 0, top, W, H - top, down(c, top, H, b, a));
  c.strokeStyle = seam; c.lineWidth = 1.4;
  for (let i = -16; i <= 16; i++) { const x = 240 + i * 62; c.beginPath(); c.moveTo(240 + (x - 240) * (top - eye) / (H - eye), top); c.lineTo(x, H); c.stroke(); }
  for (let k = 1; k < 9; k++) { const y = eye + (H + 30 - eye) / (1 + k * 0.42); if (y > top) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } }
  void wall;
}
const THREE = [[(s) => prop(s, 'barrel', 112, 216, 66), 112, 216, 25], [(s) => hero(s, 244, 236, 92), 244, 236, 27], [(s) => prop(s, 'chest', 376, 226, 58), 376, 226, 36]];
pair('float-contact', (c, ok) => {
  slabs(c, { a: '#9b95b4', b: '#625d80', seam: 'rgba(40,34,66,.5)' }); art.enter('castle');
  for (const [d, x, y, w] of THREE) { cast(c, d, x, y, 0.5, 0.18, 'rgba(36,28,64,.22)', 3); if (ok) { contact(c, x + 3, y - 1, w, 0.62, 5); contact(c, x + 2, y - 1, w * 0.8, 0.7, 2.4); } d(c); }
});
pair('float-direction', (c, ok) => {
  slabs(c, { a: '#a98a72', b: '#6d5148', seam: 'rgba(60,34,30,.45)' }); art.enter('desert');
  // The lamp hangs on the left. The light on the figures comes from there in both pictures.
  rect(c, 50, 0, 3, 34, '#17141c'); K.circle(c, 51, 44, 12, '#ffe6b0'); shine(c, 51, 44, 120, '#ffb860', 0.6);
  for (const [d, x, y, w] of THREE) { const t = ok ? 0.5 + (x - 51) / 260 : -(0.5 + (x - 51) / 260); cast(c, d, x, y, t, 0.24, 'rgba(44,18,38,.6)', 1.4); contact(c, x, y - 1, w * 0.9, 0.5, 3); d(c); }
});
pair('float-bounce', (c, ok) => {
  rect(c, 0, 0, W, H, down(c, 0, H, '#1c1016', '#3a1512')); layer(c, 'desert0', { x: 180, base: 226, scale: 1.1, tint: '#2a1418', much: 0.86 });
  rect(c, 0, 222, W, 80, down(c, 222, H, '#ff7a22', '#ffc24a')); const R = K.rng(3);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(120,26,10,${0.25 + R() * 0.3})`; c.beginPath(); c.ellipse(R() * W, 228 + R() * 70, 12 + R() * 34, 2 + R() * 4, 0, 0, 7); c.fill(); }
  shine(c, 240, 232, 240, '#ff5a1a', 0.5); K.poly(c, [[120, 226], [140, 214], [352, 214], [378, 228], [360, 244], [146, 246]], '#1d1216'); K.poly(c, [[140, 214], [352, 214], [360, 219], [134, 219]], '#4a3038');
  art.enter('lab'); const all = (s) => { hero(s, 190, 216, 96); prop(s, 'barrel', 296, 216, 66); };
  if (ok) lit(c, all, (s) => { s.globalCompositeOperation = 'source-atop'; s.fillStyle = down(s, 120, 216, 'rgba(255,110,30,0)', 'rgba(255,110,30,.72)'); s.fillRect(0, 110, W, 120); }); else all(c);
  contact(c, 192, 216, 24, 0.6, 2.5); contact(c, 296, 216, 22, 0.6, 2.5);
});
// A wooden crate built in one-point perspective with its own horizon.
function crate(c, x, y, s, eye, vx, tone = 1) {
  const f = 0.72, px = (X, Y) => [vx + (X - vx) * f, eye + (Y - eye) * f], A = [x - s / 2, y - s], B = [x + s / 2, y - s], C = [x + s / 2, y], D = [x - s / 2, y], a = px(...A), b = px(...B), d = px(...D), e = px(...C);
  const wood = (k) => K.css([0.62 * k * tone, 0.085, 62]);
  if (eye < y - s) { K.poly(c, [A, B, b, a], wood(1.18)); } else if (eye > y) K.poly(c, [D, C, e, d], wood(0.6));
  if (vx > x + s / 2) K.poly(c, [B, C, e, b], wood(0.62)); else if (vx < x - s / 2) K.poly(c, [A, D, d, a], wood(0.62));
  K.poly(c, [A, B, C, D], wood(0.92)); for (let i = 1; i < 4; i++) rect(c, x - s / 2, y - s + i * s / 4 - 0.8, s, 1.6, wood(0.6));
  const t = s * 0.13; rect(c, x - s / 2, y - s, s, t, wood(1.08)); rect(c, x - s / 2, y - t, s, t, wood(0.8)); rect(c, x - s / 2, y - s, t, s, wood(1.02)); rect(c, x + s / 2 - t, y - s, t, s, wood(0.84));
  K.line(c, x - s / 2 + t, y - s + t, x + s / 2 - t, y - t, wood(1), t * 0.9);
}
pair('float-horizon', (c, ok) => {
  slabs(c, { eye: 96, top: 138, a: '#7d8f86', b: '#4a5a58', seam: 'rgba(22,36,36,.5)' });
  const L = [[96, 222, 78], [226, 190, 52], [392, 236, 88]], own = [96, 250, -60], van = [240, 90, 640];
  L.forEach(([x, y, s], i) => { contact(c, x, y, s * 0.56, 0.5, 4); crate(c, x, y, s, ok ? 96 : own[i], ok ? 240 : van[i]); });
  art.enter('lab'); contact(c, 306, 228, 20, 0.5, 3); hero(c, 306, 228, 74);
});

// ---------- It looks AI-made ----------
function sparks(c, n, seed, cols) { const R = K.rng(seed); for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H, r = 0.8 + R() * 2.2; shine(c, x, y, r * 5, cols[i % cols.length], 0.9); K.circle(c, x, y, r * 0.6, '#fff'); } }
pair('ai-defaults', (c, ok) => {
  if (!ok) {
    rect(c, 0, 0, W, H, down(c, 0, H, '#03202e', '#04343c')); layer(c, 'night0', { x: 100, base: 250, scale: 1.2, tint: '#066a78', much: 0.5 }); shine(c, 240, 150, 220, '#ff9a2e', 0.95); shine(c, 240, 140, 90, '#fff0c8', 0.9);
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, w = 0.05; c.fillStyle = 'rgba(255,170,80,.10)'; c.beginPath(); c.moveTo(240, 150); c.lineTo(240 + Math.cos(a - w) * 340, 150 + Math.sin(a - w) * 340); c.lineTo(240 + Math.cos(a + w) * 340, 150 + Math.sin(a + w) * 340); c.fill(); } c.restore();
    U.platform(c, -10, 252, W + 20, 60, { open: true }); rect(c, 0, 250, W, 50, '#04222a'); rect(c, 0, 250, W, 2, '#19d0e0'); art.enter('dawn'); hero(c, 240, 252, 138, { color: '#ffb060' }); sparks(c, 60, 4, ['#ffb060', '#30e0f0']);
  } else {
    U.world(c, 0, 0, W, H, { theme: 'snow', line: 214, layers: false, ground: false, sun: false, seed: 3 }); rect(c, 0, 0, W, H, down(c, 0, 220, '#8d989a', '#d6d2c4'));
    layer(c, 'snow0', { x: 210, base: 214, scale: 1, mist: '#c9cbc2', top: 0.55, low: 0.92, sat: 0.5 }); layer(c, 'snow1', { x: 30, base: 218, scale: 0.8, mist: '#b4bbb4', top: 0.5, low: 0.7 });
    rect(c, 0, 212, W, 90, down(c, 212, H, '#d9d8cc', '#a9aca6')); thing(c, 'snowpine', 84, 256, 1.6, { bright: 0.55, sat: 0.6, mist: '#7d8a8a', top: 0.1, low: 0.3, trim: 20 }); thing(c, 'snowpine', 4, 330, 2.7, { bright: 0.34, sat: 0.5, blur: 5 });
    art.enter('snow'); const R = K.rng(9); for (let i = 0; i < 12; i++) { c.fillStyle = 'rgba(110,116,120,.5)'; c.beginPath(); c.ellipse(208 + i * 11 + (i % 2) * 3, 292 - i * 4.6, 4 - i * 0.2, 1.5, 0, 0, 7); c.fill(); } cast(c, (s) => hero(s, 350, 238, 46, { run: 1 }), 350, 238, 0.7, 0.2, 'rgba(84,92,104,.45)', 1.2); hero(c, 350, 238, 46, { run: 1, color: '#c9573a' }); void R;
  }
});
pair('ai-meaning', (c, ok) => {
  room(c, 'lab', { line: 236, camera: 150 });
  if (!ok) for (const [x, n, h, q] of [[36, 'cannon', 40], [86, 'flag', 52, '#3d8be0'], [136, 'glove', 30], [186, 'speaker', 44], [300, 'shield', 36], [346, 'bolt', 32], [392, 'sandbag', 50], [440, 'heart', 30]]) prop(c, n, x, 238, h, q ? { color: q } : {});
  else { prop(c, 'doorOpen', 404, 238, 96); shine(c, 404, 190, 60, '#9fe8c8', 0.35); prop(c, 'chestOpen', 120, 238, 44); prop(c, 'key', 170, 238, 13); c.save(); c.translate(60, 236); c.rotate(-1.5); prop(c, 'flask', 0, 12, 30, { color: '#ff7a5a' }); c.restore(); c.fillStyle = 'rgba(255,122,90,.75)'; c.beginPath(); c.ellipse(86, 240, 24, 3, 0, 0, 7); c.fill(); for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(255,122,90,${0.7 - i * 0.05})`; c.beginPath(); c.ellipse(112 + i * 28, 240 + (i % 2) * 2.4, 5, 1.6, 0, 0, 7); c.fill(); } }
  hero(c, 242, 238, 58, ok ? { color: '#7fd0e8' } : {}); darkEdges(c, 0.4, 240, 180);
});
pair('ai-curate', (c, ok) => {
  rect(c, 0, 0, W, H, '#35363c'); const w = 82, h = 51, gap = 10, x0 = (W - 5 * w - 4 * gap) / 2, keep = [3, 12];
  const why = ['centered', 'no goal', 'seen it', '', 'too dark', 'flat', 'busy', 'no story', 'seen it', 'flat', 'no goal', 'busy', '', 'centered', 'too dark', 'seen it', 'flat', 'busy', 'no goal', 'centered'];
  for (let i = 0; i < 20; i++) { const x = x0 + (i % 5) * (w + gap), y = 14 + Math.floor(i / 5) * (h + 19); rect(c, x - 2, y - 2, w + 4, h + 4, '#f2efe8'); plan(c, x, y, w, h, i + 60); if (!ok) continue; if (keep.includes(i)) { c.strokeStyle = '#4fd08a'; c.lineWidth = 3.5; c.strokeRect(x - 3, y - 3, w + 6, h + 6); } else { rect(c, x - 2, y - 2, w + 4, h + 4, 'rgba(53,54,60,.62)'); U.text(c, why[i], x + w / 2, y + h + 12, '#c9c6be', 9.5, 'center'); } }
});
pair('ai-limits', (c, ok) => {
  place(c, 'night', { cam: 210, line: 236 }); hero(c, 190, 238, 62, { run: 2 }); prop(c, 'chest', 360, 238, 34);
  if (!ok) { shine(c, 360, 214, 110, '#ffb43a', 0.9); shine(c, 190, 200, 90, '#4af0ff', 0.7); sparks(c, 46, 8, ['#ff6ad0', '#5affc0', '#ffd05a']); c.save(); c.globalCompositeOperation = 'overlay'; c.fillStyle = K.grad(c, 0, 0, W, H, [[0, '#ff3ad0'], [0.5, '#3a8aff'], [1, '#3affa0']]); c.globalAlpha = 0.75; c.fillRect(0, 0, W, H); c.restore(); }
  else { // four colors and nothing else
    const pal = ['#10182c', '#2f5573', '#83b6a8', '#f2ecc8', '#e8653a'].map((h) => K.parseHex(h)), lab = pal.map((p) => K.toOk(...p)); shine(c, 360, 216, 60, '#e8a04a', 0.7);
    soften(c, 0.3); grade(c, (L, a, b, x, y) => { const warm = b > 0.05 && a > 0.005 && near(x, y, 360, 220, 60) > 0.05 && L > 0.35, v = clamp((L - 0.14) * 1.9, 0, 1), d = ((Math.floor(x) % 2) * 2 + (Math.floor(y) % 2) * 3) % 4 / 4 - 0.4, i = warm ? 4 : clamp(Math.round(v * 3.2 + d * 0.5), 0, 3); return [lab[i].L, lab[i].a, lab[i].b]; });
  }
});

// ---------- It is correct but has no feeling ----------
pair('mood-key', (c, ok) => {
  place(c, 'night', { cam: 600, line: 236, air: ok ? 1 : 0.5 });
  const warm = [190, 222]; void warm;
  if (ok) { grade(c, (L, a, b) => [L * 0.62, a * 0.9, b * 0.9]); shine(c, 254, 214, 54, '#ffae50', 0.9); }
  else grade(c, (L, a, b) => [0.42 + (L - 0.2) * 0.75, a * 0.7, b * 0.5 + 0.01]);
  hero(c, 120, 238, 46, { run: 1, color: ok ? '#31465e' : '#7fd0e8' });
});
pair('mood-color', (c, ok) => {
  place(c, 'dusk', { cam: 480, line: 236 }); hero(c, 232, 238, 56);
  if (ok) { const [A, B] = vec(0.055, 255); grade(c, (L, a, b, x, y) => { const red = a > 0.09 && near(x, y, 226, 212, 50) > 0; return red ? [L, a, b] : [L * 0.72 + 0.03, a * 0.14 + A, b * 0.14 + B]; }); const R = K.rng(6); c.strokeStyle = 'rgba(200,220,240,.3)'; c.lineWidth = 0.9; for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 13); c.stroke(); } }
});
pair('mood-hint', (c, ok) => {
  room(c, 'castle', { line: 236, camera: 70 });
  if (!ok) { beast(c, 340, 240, 150); hero(c, 150, 238, 52); return; }
  // A dark doorway, two eyes and a horn
  rect(c, 262, 40, 150, 200, '#0a0a14'); K.poly(c, [[262, 60], [290, 28], [384, 28], [412, 60], [412, 62], [262, 62]], '#0a0a14'); rect(c, 254, 24, 8, 216, '#3d3c56'); rect(c, 412, 24, 8, 216, '#3d3c56'); rect(c, 254, 20, 166, 8, '#4b4a68');
  lit(c, (s) => beast(s, 340, 250, 190), (s) => { s.fillStyle = 'rgba(6,6,14,.9)'; s.fillRect(0, 0, W, H); s.globalCompositeOperation = 'destination-in'; s.fillStyle = K.radial(s, 318, 130, 96, [[0, '#000'], [0.6, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); s.fillRect(0, 0, W, H); });
  for (const x of [303, 338]) { shine(c, x, 126, 16, '#ffcf50', 0.9); K.circle(c, x, 126, 3.6, '#fff0b0'); K.circle(c, x - 0.6, 126, 1.5, '#1a0a08'); }
  hero(c, 150, 238, 52); darkEdges(c, 0.62, 170, 190);
});
pair('mood-frame', (c, ok) => {
  if (!ok) { place(c, 'dawn', { cam: 60, line: 236 }); beast(c, 320, 238, 74); hero(c, 190, 238, 54); return; }
  place(c, 'dawn', { cam: 60, line: 258 }); shine(c, 360, 120, 190, '#ffb070', 0.5);
  lit(c, (s) => beast(s, 340, 300, 330), (s) => { s.fillStyle = K.grad(s, 200, 0, 430, 0, [[0, 'rgba(18,16,40,.25)'], [1, 'rgba(18,16,40,.75)']]); s.fillRect(0, 0, W, H); }); hero(c, 96, 260, 50); darkEdges(c, 0.35, 200, 170);
});
