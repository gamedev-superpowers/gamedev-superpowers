// Fits a linearly transformed cosine to the GGX lobe for every roughness and view angle, and prints the table that
// web/public/handbook/demos/ducklights.js holds. Written from "Real-Time Polygonal-Light Shading with Linearly Transformed
// Cosines" (Heitz, Dupuy, Hill, Neubelt, 2016).
// Usage: node media/demo-art/fit_ltc.mjs > table.txt    (takes about a minute)
const SIZE = 24, GRID = 26;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const mul = (m, v) => [0, 1, 2].map((r) => m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2]);

// GGX with Smith's shared masking, times the cosine. Fresnel is left out and gets its own column.
function ggx(V, L, a) {
  if (L[2] <= 0) return { value: 0, pdf: 0, VH: 0 };
  const lam = (c) => (-1 + Math.sqrt(1 + a * a * (1 / (c * c) - 1))) / 2, H = norm([V[0] + L[0], V[1] + L[1], V[2] + L[2]]), VH = Math.max(dot(V, H), 1e-6), h2 = H[2] * H[2], D = a * a / (Math.PI * (h2 * (a * a - 1) + 1) ** 2);
  return { value: D / (1 + lam(V[2]) + lam(L[2])) / (4 * V[2]), pdf: D * H[2] / (4 * VH), VH };
}
const spots = []; for (let i = 0; i < GRID; i++) for (let j = 0; j < GRID; j++) spots.push([(i + 0.5) / GRID, (j + 0.5) / GRID]);
const ggxWay = (V, a, [u, v]) => { const p = 2 * Math.PI * v, r = a * Math.sqrt(u / (1 - u)), H = norm([r * Math.cos(p), r * Math.sin(p), 1]), k = 2 * dot(H, V); return H.map((h, i) => k * h - V[i]); };

function frame(axis, [m11, m22, m13]) {
  const Z = axis, X = [Z[2], 0, -Z[0]], M = [0, 1, 2].map((r) => [X[r] * m11, r === 1 ? m22 : 0, X[r] * m13 + Z[r]]);
  const [[a, , c], [, e], [g, , i]] = M, det2 = a * i - c * g, inv = [[i / det2, 0, -c / det2], [0, 1 / e, 0], [-g / det2, 0, a / det2]];
  return { M, inv, det: Math.abs(1 / (det2 * e)) };
}
const cosine = ({ inv, det }, L) => { const q = mul(inv, L), l = Math.hypot(...q); return Math.max(q[2] / l, 0) / Math.PI * det / l ** 3; };

function lobe(V, a) {
  let sum = 0, fres = 0; const mean = [0, 0, 0];
  for (const s of spots) { const L = ggxWay(V, a, s), { value, pdf, VH } = ggx(V, L, a); if (pdf <= 0) continue; const w = value / pdf; sum += w; fres += w * (1 - VH) ** 5; for (let k = 0; k < 3; k++) mean[k] += w * L[k]; }
  mean[1] = 0; return { size: sum / spots.length, fresnel: fres / spots.length, mean: norm(mean) };
}
function error(V, a, size, f) {
  let sum = 0; const add = (L) => { const g = ggx(V, L, a), c = cosine(f, L), p = g.pdf + c; if (p > 0) sum += Math.abs(g.value - c * size) ** 3 / p; };
  for (const s of spots) { add(ggxWay(V, a, s)); const r = Math.sqrt(s[0]), p = 2 * Math.PI * s[1]; add(norm(mul(f.M, [r * Math.cos(p), r * Math.sin(p), Math.sqrt(1 - s[0])]))); }
  return sum / spots.length;
}
// Nelder and Mead's downhill walk of a simplex.
function walk(start, cost, rounds) {
  let list = [start, ...start.map((_, k) => start.map((v, i) => (i === k ? v + 0.05 * (Math.abs(v) + 0.1) : v)))].map((x) => ({ x, e: cost(x) }));
  for (let n = 0; n < rounds; n++) {
    list.sort((p, q) => p.e - q.e); const worst = list.at(-1), rest = list.slice(0, -1), mid = start.map((_, k) => rest.reduce((s, p) => s + p.x[k], 0) / rest.length), at = (t) => { const x = mid.map((m, k) => m + (worst.x[k] - m) * t); return { x, e: cost(x) }; };
    const flip = at(-1); let next = flip; if (flip.e < list[0].e) { const far = at(-2); if (far.e < flip.e) next = far; } else if (flip.e >= rest.at(-1).e) { next = at(0.5); if (next.e >= worst.e) { list = list.map((p, k) => { if (!k) return p; const x = p.x.map((v, i) => (v + list[0].x[i]) / 2); return { x, e: cost(x) }; }); continue; } }
    list[list.length - 1] = next;
  }
  return list.sort((p, q) => p.e - q.e)[0].x;
}
const rows = Array.from({ length: SIZE }, () => []);
for (let t = 0; t < SIZE; t++) { // the view angle, from straight on to grazing
  let guess = null; const c = Math.max(1 - (t / (SIZE - 1)) ** 2, 0.004), V = [Math.sqrt(1 - c * c), 0, c];
  for (let r = SIZE - 1; r >= 0; r--) {
    const rough = Math.max(r / (SIZE - 1), 0.045), a = rough * rough, { size, fresnel, mean } = lobe(V, a), flat = t === 0; guess ||= [1, 1, 0];
    const fix = (x) => (flat ? [Math.max(Math.abs(x[0]), 1e-4), Math.max(Math.abs(x[0]), 1e-4), 0] : [Math.max(Math.abs(x[0]), 1e-4), Math.max(Math.abs(x[1]), 1e-4), x[2]]), axis = flat ? [0, 0, 1] : mean;
    guess = fix(walk(guess, (x) => error(V, a, size, frame(axis, fix(x))), 90)); const { inv } = frame(axis, guess), m = inv[1][1];
    rows[t][r] = [inv[0][0] / m, inv[0][2] / m, inv[2][0] / m, inv[2][2] / m, size, fresnel];
  }
}
// 16-bit floats would lose the large terms, so each column is stored as 16 bits between its own limits, after a square root of its size.
const flat = rows.flat(), pack = (v) => Math.sign(v) * Math.sqrt(Math.abs(v)), ends = [0, 1, 2, 3, 4, 5].map((k) => { const l = flat.map((q) => pack(q[k])); return [Math.min(...l), Math.max(...l)]; });
const out = new Uint16Array(flat.length * 6); flat.forEach((q, i) => q.forEach((v, k) => { out[i * 6 + k] = Math.round((pack(v) - ends[k][0]) / (ends[k][1] - ends[k][0] || 1) * 65535); }));
console.log(JSON.stringify({ size: SIZE, ends: ends.map((e) => e.map((v) => +v.toFixed(5))) })); console.log(Buffer.from(out.buffer).toString('base64'));
