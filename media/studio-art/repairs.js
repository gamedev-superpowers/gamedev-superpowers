// "Fix it": five pictures from a game, repaired one decision at a time. The steps follow data/art/fixes.json.

// ---------- a level ----------
// n: 1 values, 2 clutter out, 3 air, 4 calm color, 5 sizes, 6 the goal, 7 a way to it, 8 a dark frame
function level(c, n) {
  const line = 236, air = n >= 3, big = n >= 5;
  place(c, 'dusk', { line, cam: 40, ground: false, air: air ? 1.25 : 0, tone: (k) => (air ? (k === 2 ? { mist: '#9fc0a0', top: 0.18, low: 0.42 } : {}) : n >= 1 ? { bright: [1.15, 1, 0.8][k] } : { bright: [0.95, 0.9, 1][k] }) });
  floor(c, line);
  const R = K.rng(11);
  if (n < 2) for (let i = 0; i < 26; i++) prop(c, ['rock', 'barrel', 'flag', 'crate', 'sandbag', 'tree', 'bolt'][Math.floor(R() * 7)], 8 + i * 18.5, 238, 14 + R() * 22);
  const L = big ? [[176, 196, 66], [256, 158, 84], [356, 112, 116]] : [[60, 176, 72], [172, 176, 72], [284, 176, 72], [396, 176, 72]];
  L.forEach(([x, y, w]) => ledge(c, x, y, w, 16));
  if (n < 2) for (let i = 0; i < 11; i++) prop(c, i % 2 ? 'coin' : 'heart', 24 + i * 43, 90 + R() * 60, 15);
  if (n >= 7) [[196, 184], [224, 168], [276, 146], [306, 132], [338, 110], [368, 98]].forEach(([x, y]) => prop(c, 'coin', x, y, 12));
  const [dx, dy] = big ? [424, 112] : [428, 176];
  if (n >= 6) { shine(c, dx, dy - 34, 90, '#ffe29a', 0.75); U.glow(c, dx, dy - 30, 60, '#ffcf70', 0.5); }
  prop(c, n >= 6 ? 'doorOpen' : 'door', dx, dy, 64); hero(c, big ? 92 : 108, big ? 238 : 176, 50, { run: 1.6 });
  if (n >= 2) { prop(c, 'rock', 26, 238, 20); prop(c, 'crate', 318, 238, 26); }
  if (n < 1) squeeze(c, 0.42, 0.56); if (n < 4) chroma(c, n < 1 ? 2.6 : 1.9); else chroma(c, 0.84);
  if (n >= 1 && n < 3) grade(c, (l, a, b, x, y) => [y < 150 ? l + 0.04 : l, a, b]);
  if (n >= 8) { thing(c, 'oak', -24, 336, 2.3, { bright: 0.2, sat: 0.7 }); thing(c, 'maple', 482, 338, 1.9, { bright: 0.2, sat: 0.7 }); rect(c, 0, 272, W, 30, down(c, 262, H, 'rgba(14,22,26,0)', 'rgba(14,22,26,.9)')); }
}
rows('fix-level', 9, level);

// ---------- a boss ----------
// n: 1 value apart, 2 light from one side, 3 size and place, 4 quiet wall, 5 one accent, 6 standing on the ground, 7 room for the fight
function boss(c, n) {
  const line = 240, h = n >= 3 ? 226 : 124, x = n >= 3 ? 348 : 262, back = sheet();
  if (n >= 2) { room(back, 'castle', { line, camera: 74 }); } else { art.enter('none'); room(back, 'castle', { line, camera: 74 }); }
  if (n < 4) { for (const [a, name, s] of [[40, 'flag', 70], [112, 'server', 60], [180, 'barrel', 40], [352, 'speaker', 54], [404, 'crate', 40], [452, 'flag', 70]]) prop(back, name, a, line + 2, s, name === 'flag' ? { color: '#8d7ad6' } : {}); }
  if (n >= 4) { rect(back, 0, 0, W, line, 'rgba(18,17,36,.5)'); } if (n < 1) { rect(back, 0, 0, W, H, 'rgba(126,112,176,.42)'); }
  if (n >= 1) { shine(back, n >= 3 ? 330 : 262, n >= 3 ? 110 : 150, n >= 3 ? 190 : 150, '#6f8fd0', n >= 4 ? 0.75 : 0.55); }
  lay(c, back);
  if (n >= 6) { contact(c, x, line + 3, h * 0.42, 0.8, 7); contact(c, n >= 7 ? 82 : 110, line + 2, 20, 0.6, 3); }
  const col = n >= 1 ? '#3b3158' : '#8d7ad6', draw = (s) => beast(s, x, line + (n >= 3 ? 8 : 2), h, { color: col });
  art.enter(n >= 2 ? 'castle' : 'none');
  if (n >= 2) lit(c, draw, (s) => { s.globalCompositeOperation = 'source-atop'; s.fillStyle = K.grad(s, x - h * 0.42, 0, x + h * 0.3, 0, [[0, 'rgba(255,170,96,.72)'], [0.28, 'rgba(255,150,80,.18)'], [0.6, 'rgba(10,8,26,.35)'], [1, 'rgba(10,8,26,.62)']]); s.fillRect(0, 0, W, H); }); else draw(c);
  if (n >= 2) { torch(c, n >= 7 ? 168 : 158, 186, 1.5); U.glow(c, 168, 150, 110, '#ffa85a', 0.4); }
  if (n >= 5) { const k = h / 226, ex = x - 34 * k, ey = line + 8 - 152 * k; for (const d of [-16, 22]) { shine(c, ex + d * k, ey, 17, '#ffdf5a', 0.95); K.circle(c, ex + d * k, ey, 3.6, '#fff6c8'); K.circle(c, ex + d * k - 0.8, ey, 1.5, '#2a0d08'); } }
  hero(c, n >= 7 ? 78 : 106, line + 1, 50, { color: '#7fd0e8', run: n >= 7 ? 1 : undefined });
  if (n >= 7) { round(c, 96, 276, 288, 9, 4.5, 'rgba(8,8,18,.75)'); round(c, 98, 278, 236, 5, 2.5, '#e8653a'); say(c, 'Old Grumble', 240, 270, { size: 12.5, w: 700, align: 'center' }); darkEdges(c, 0.5, 260, 150); }
}
rows('fix-boss', 8, boss);

// ---------- a sprite ----------
// A mushroom guard built from round forms, then drawn on a grid of 32 x 32.
const FORMS = (cap) => [
  { m: 'body', x: 16, y: 21, a: 5.2, b: 6.4 }, { m: 'body', x: 11.2, y: 28.6, a: 3, b: 2.1 }, { m: 'body', x: 20.6, y: 28.6, a: 3, b: 2.1 }, { m: 'body', x: 9.3, y: 21.4, a: 1.9, b: 2.5 }, { m: 'body', x: 22.9, y: 20.6, a: 1.9, b: 2.5 },
  { m: 'cap', x: 16, y: cap ? 11.5 : 14, a: cap ? 12.4 : 7.6, b: cap ? 8.2 : 6.4, top: cap ? 15 : 17.5 },
];
const SPOTS = [[9.4, 9.6, 2.5], [17.4, 6.6, 2.9], [24, 11.6, 2]];
// n: 1 shape, 2 light from one side, 3 clean clusters, 4 one ramp each, 5 hue shift, 6 outline, 7 in the game
function spriteGrid(n) {
  const N = 32, cells = new Array(N * N).fill(null), forms = FORMS(n >= 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const f of forms) { const u = (x + 0.5 - f.x) / f.a, v = (y + 0.5 - f.y) / f.b, r = u * u + v * v; if (r > 1 || (f.top && y + 0.5 > f.top)) continue; const z = Math.sqrt(1 - r), spot = f.m === 'cap' && n >= 1 && SPOTS.some(([sx, sy, sr]) => Math.hypot(x + 0.5 - sx, (y + 0.5 - sy) * 1.15) < sr); cells[y * N + x] = { m: spot ? 'spot' : f.m, l: u * -0.5 + v * -0.68 + z * 0.54, v, r, low: f.top && y + 0.5 > f.top - 1.2 }; }
  const ramp = (h, c0, shift, from, to, k) => Array.from({ length: k }, (_, i) => { const t = i / (k - 1); return K.css([lerp(from, to, t), c0 * (1 - Math.abs(t - 0.5) * 0.5), h + (shift ? lerp(-38, 34, t) : 0)]); });
  const s = n >= 5, count = n >= 4 ? 4 : 9, R = { cap: ramp(28, n >= 5 ? 0.19 : 0.15, s, 0.34, 0.74, count), body: ramp(75, n >= 5 ? 0.06 : 0.035, s, 0.48, 0.94, count), spot: ramp(80, n >= 5 ? 0.05 : 0.02, s, 0.66, 0.97, count) };
  const has = (x, y) => x >= 0 && y >= 0 && x < N && y < N && cells[y * N + x], img = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = has(x, y);
    if (!q) { const edge = has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1); if (edge) { const e = has(x, y + 1) || has(x + 1, y) || has(x - 1, y) || has(x, y - 1), light = has(x, y + 1) || has(x + 1, y); img.push([x, y, n >= 6 ? (e.m === 'cap' ? (light && y < 12 ? '#8e2f3c' : '#4a1732') : light && y < 20 ? '#8a6a5c' : '#4b3148') : '#000']); } continue; }
    let t; if (n >= 2) t = clamp(0.5 + q.l * 0.62 - (q.low ? 0.3 : 0), 0, 1); else { let d = 0; while (d < 6 && has(x - d, y) && has(x + d, y) && has(x, y - d) && has(x, y + d)) d++; t = clamp(d / 6, 0, 1); }
    if (n < 3) t = clamp(t + (K.hash(x, y, 5) - 0.5) * 0.42, 0, 1);
    img.push([x, y, R[q.m][Math.min(count - 1, Math.floor(t * count))]]);
  }
  const ey = n >= 1 ? 19 : 21, eye = n >= 3 ? '#2a1830' : '#000'; for (const ex of [12, 17]) { img.push([ex, ey, eye], [ex, ey + 1, eye]); if (n >= 1) img.push([ex + 1, ey, n >= 3 ? '#fff6e0' : eye], [ex + 1, ey + 1, eye]); }
  return img;
}
function stamp(c, n, x, y, z, flip) { for (const [a, b, col] of spriteGrid(n)) rect(c, x + (flip ? 31 - a : a) * z, y + b * z, z + 0.25, z + 0.25, col); }
rows('fix-sprite', 8, (c, n) => {
  rect(c, 0, 0, W, H, n >= 7 ? '#2b3a46' : '#3c4450'); const z = 7.5, X = 18, Y = 30;
  for (let i = 0; i < 32; i += 4) for (let j = 0; j < 32; j += 4) if ((i + j) % 8) rect(c, X + i * z, Y + j * z, 4 * z, 4 * z, 'rgba(255,255,255,.035)');
  stamp(c, n, X, Y, z);
  // the same sprite as the player sees it
  const gx = 276, gy = 46, gw = 186, gh = 208; c.save(); c.beginPath(); c.roundRect(gx, gy, gw, gh, 6); c.clip(); c.translate(gx - 130, 0);
  if (n >= 7) place(c, 'night', { line: 214, cam: 20, scale: 0.8 }); else place(c, 'desert', { line: 214, cam: 250, scale: 0.9 });
  if (n >= 7) shine(c, 214, 190, 90, '#7fb0d8', 0.3); ledge(c, 222, 142, 120, 14); for (const [a, b, f] of [[158, 214, 0], [238, 142, 1]]) { contact(c, a + 24, b + 1, 15, 0.45, 2); stamp(c, n, a, b - 46, 1.5, f); } hero(c, 284, 216, 44, { face: -1 }); c.restore();
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1.2; c.beginPath(); c.roundRect(gx, gy, gw, gh, 6); c.stroke();
});

// ---------- an item card ----------
rows('fix-item', 8, (c, n) => itemCard(c, { align: +(n >= 1), spacing: +(n >= 2), order: +(n >= 3), leading: +(n >= 4), accent: +(n >= 5), face: +(n >= 6), contrast: +(n >= 7), depth: +(n >= 7) }));

// ---------- a store capsule ----------
// The shape of Steam's header capsule is 920 x 430. Below it stands the small capsule, 462 x 174, and its smallest version.
// n: 1 one subject, 2 only the name, 3 large, 4 contrast behind it, 5 one typeface with a shape, 6 two colors, 7 recut for the small one
const art7 = new Map();
function capsule(n, w, h, small) {
  const key = [n, w, h, small].join(); if (art7.has(key)) return art7.get(key); const s = surface(w * 3, h * 3), c = s.getContext('2d'); c.scale(3, 3); const k = h / 190;
  c.save(); const z = Math.max(w / W, h / H) * 1.02; c.scale(z, z); c.translate((w / z - W) / 2, (h / z - H) * 0.72);
  if (n < 1) { place(c, 'dawn', { line: 236, cam: 60 }); for (const [x, name, q] of [[40, 'chest', 30], [110, 'barrel', 30], [300, 'crate', 30], [440, 'flag', 50]]) prop(c, name, x, 238, q); ledge(c, 250, 170, 90); hero(c, 200, 238, 36); beast(c, 380, 238, 56); prop(c, 'ship', 300, 120, 30); beast(c, 60, 238, 40, { face: 1 }); }
  else { place(c, n >= 6 ? 'night' : 'dawn', { line: 252, cam: 60, ...(n >= 6 ? { tone: (q) => ({ tint: '#1f4a5e', much: [0.35, 0.5, 0.6][q] }) } : {}) }); if (n >= 4) { shine(c, 330, 120, 190, n >= 6 ? '#ff9a4a' : '#ffd0a0', n >= 6 ? 0.85 : 0.5); }
    const X = n >= 3 ? 366 : 300; lit(c, (q) => beast(q, X, 288, 262, { color: n >= 6 ? '#2c3f58' : '#8d7ad6' }), (q) => { if (n >= 4) { q.fillStyle = K.grad(q, X - 110, 0, X + 70, 0, [[0, 'rgba(255,160,80,.5)'], [0.4, 'rgba(20,20,40,.12)'], [1, 'rgba(12,16,36,.66)']]); q.fillRect(0, 0, W, H); } }); hero(c, n >= 3 ? 214 : 130, 256, 54, { run: 1, color: '#ffb060' }); }
  if (n >= 4) { const g = K.grad(c, 0, 0, 300, 0, [[0, 'rgba(8,14,26,.88)'], [0.55, 'rgba(8,14,26,.62)'], [1, 'rgba(8,14,26,0)']]); c.fillStyle = g; c.fillRect(-60, -60, 420, 420); hero(c, 214, 256, 54, { run: 1, color: '#ffb060' }); }
  c.restore();
  const face = n >= 5 ? SANS : n >= 3 ? FACES.serif : FACES.comic, W8 = n >= 5 ? 900 : 700;
  if (n < 3) { say(c, 'Grumble Mountain', w * 0.5, h * 0.2, { size: 17 * k, w: 700, face, align: 'center', col: '#e6d8f0' }); if (n < 2) { say(c, 'An epic adventure with 40 levels and 12 bosses!', w * 0.5, h * 0.3, { size: 9.5 * k, face: FACES.serif, align: 'center' }); round(c, w * 0.04, h * 0.06, 70 * k, 20 * k, 3, '#e0332f'); say(c, 'OUT NOW', w * 0.04 + 35 * k, h * 0.06 + 14 * k, { size: 11 * k, w: 800, align: 'center' }); round(c, w * 0.78, h * 0.06, 84 * k, 20 * k, 3, '#2f9a4a'); say(c, '9/10 "WOW"', w * 0.78 + 42 * k, h * 0.06 + 14 * k, { size: 11 * k, w: 800, align: 'center' }); } }
  else { const size = (small && n >= 7 ? 74 : 53) * k, x = w * 0.045, y = small && n >= 7 ? h * 0.46 : h * 0.37, col = n >= 4 ? '#fff3dc' : '#e6d8f0', col2 = n >= 6 ? '#ff9a4a' : col; for (const [t, yy, q] of [['Grumble', y, col], ['Mountain', y + size * 0.92, col2]]) { if (n >= 5) { c.save(); c.font = `${W8} ${size}px ${face}`; c.letterSpacing = `${-size * 0.035}px`; c.lineJoin = 'round'; c.lineWidth = size * 0.16; c.strokeStyle = '#0d1626'; c.strokeText(t, x, yy); c.restore(); } say(c, t, x, yy, { size, w: W8, face, col: q, track: n >= 5 ? -size * 0.035 : 0 }); } }
  art7.set(key, s); return s;
}
rows('fix-capsule', 8, (c, n) => {
  rect(c, 0, 0, W, H, '#1b2230'); const put = (x, y, w, h, small, sw = w, sh = h) => { const s = capsule(n, sw, sh, small); c.imageSmoothingQuality = 'high'; c.drawImage(s, x, y, w, h); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1; c.strokeRect(x, y, w, h); };
  const w = 400, h = w * 430 / 920; put((W - w) / 2, 14, w, h, false); const y = 220; put(40, y, 170, 64, true, 231, 87); put(232, y + 12, 92, 34.6, true, 231, 87); for (let i = 0; i < 2; i++) { round(c, 342, y + 12 + i * 20, [98, 70][i], 9, 4, 'rgba(255,255,255,.16)'); }
});
