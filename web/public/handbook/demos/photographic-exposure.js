// The photo mode of a racing game. The picture is built from light: lamps spread into discs as large as the lens makes
// them, the bike is averaged over the time the shutter is open, and noise grows when little light is amplified.
// needs: illus
(() => {
  const { U, define, range } = ArtKit, { clamp, css } = U;
  const { curve, oval, rect, tube, form, fill, ink, glow } = Illus;
  const PW = 640, PH = 300;
  const LAMPS = (() => { const R = U.rng(12), out = []; for (let i = 0; i < 58; i++) { const far = R(); out.push([R() * 660 - 10, 30 + R() * 165, 0.4 + 0.6 * far, [[0.82, 0.15, 65], [0.72, 0.2, 350], [0.82, 0.12, 200], [0.9, 0.08, 95]][Math.floor(R() * 4)], 0.5 + R() * 1.2]); } return out; })();
  let parts = null;
  function layers() {
    if (parts) return parts;
    const a = U.surface(PW, PH), c = a.getContext('2d', { willReadFrequently: true });
    c.fillStyle = U.grad(c, 0, 0, 0, PH, [[0, css([0.16, 0.06, 285])], [0.6, css([0.3, 0.1, 330])], [0.72, css([0.24, 0.07, 300])], [1, css([0.1, 0.03, 280])]]); c.fillRect(0, 0, PW, PH);
    for (let L = 0; L < 2; L++) for (let i = -1; i < 12; i++) { const bw = 44 + U.hash(i, L, 1) * 40, x = i * 62 - L * 24, t = 50 + U.hash(i, L, 2) * 90 + L * 34; fill(c, rect(x, t, bw, 220), L ? [0.17, 0.05, 290] : [0.24, 0.075, 310]); for (let y = t + 10; y < 205; y += 12) for (let k = x + 6; k < x + bw - 7; k += 11) if (U.hash(k, y, L) > 0.62) fill(c, rect(k, y, 5, 6), L ? [0.66, 0.11, 70] : [0.48, 0.09, 345]); }
    fill(c, rect(0, 212, PW, 90), [0.15, 0.03, 285]); fill(c, rect(0, 210, PW, 4), [0.4, 0.1, 330]);
    for (let i = 0; i < 14; i++) fill(c, rect(i * 52 - 10, 262, 26, 4), [0.55, 0.04, 90]);
    // the bike and its rider, on their own layer
    const b = U.surface(PW, PH), d = b.getContext('2d', { willReadFrequently: true }), X = 318, Y = 246;
    d.fillStyle = css([0.05, 0.02, 280], 0.75); d.beginPath(); d.ellipse(X, Y + 1, 138, 9, 0, 0, 7); d.fill();
    for (const s of [-1, 1]) { const wx = X + s * 84, wy = Y - 33; fill(d, oval(wx, wy, 33), [0.13, 0.02, 280]); d.strokeStyle = css([0.85, 0.13, 195]); d.lineWidth = 3.5; d.beginPath(); d.arc(wx, wy, 25, 0, 7); d.stroke(); fill(d, oval(wx, wy, 17), [0.3, 0.03, 270]); for (let k = 0; k < 5; k++) { const q = k * 1.2566 + s; U.line(d, wx, wy, wx + Math.cos(q) * 24, wy + Math.sin(q) * 24, css([0.55, 0.03, 260]), 3); } }
    form(d, tube([[X + 84, Y - 33, 5], [X + 62, Y - 84, 6], [X + 42, Y - 97, 5]]), [0.5, 0.03, 260], { shade: [0.3, 0.03, 270], dx: -2 });
    form(d, curve([[X - 112, Y - 74, 1], [X - 66, Y - 82], [X - 20, Y - 76], [X + 22, Y - 96], [X + 66, Y - 84], [X + 96, Y - 58, 1], [X + 60, Y - 54], [X + 44, Y - 30], [X - 34, Y - 24], [X - 50, Y - 48], [X - 84, Y - 62]]), [0.64, 0.21, 30], { shade: [0.4, 0.17, 22], dx: -6, dy: -11, rim: [0.9, 0.12, 60], rimW: 2 });
    form(d, curve([[X - 30, Y - 46], [X + 30, Y - 52], [X + 28, Y - 31], [X - 26, Y - 27]]), [0.33, 0.03, 265], { shade: [0.2, 0.03, 270], dx: -3, dy: -5 });
    const suit = [0.86, 0.02, 250], suitS = [0.56, 0.05, 275];
    form(d, tube([[X - 34, Y - 86, 16], [X + 14, Y - 66, 12], [X - 6, Y - 36, 8]]), [0.38, 0.04, 265], { shade: [0.24, 0.04, 275], dx: -4, dy: -6 }); form(d, tube([[X - 8, Y - 35, 7], [X + 12, Y - 32, 6]]), [0.25, 0.03, 270]);
    form(d, curve([[X - 50, Y - 92], [X - 34, Y - 128], [X + 4, Y - 148], [X + 24, Y - 140], [X + 20, Y - 118], [X - 8, Y - 96], [X - 26, Y - 76]]), suit, { shade: suitS, dx: -6, dy: -12, rim: [0.85, 0.16, 350], rimW: 2 });
    form(d, tube([[X + 8, Y - 134, 11], [X + 30, Y - 108, 8], [X + 52, Y - 98, 6]]), suit, { shade: suitS, dx: -2, dy: -5 }); fill(d, oval(X + 53, Y - 98, 7), [0.3, 0.03, 270]);
    form(d, oval(X + 30, Y - 160, 20, 19), [0.64, 0.21, 30], { shade: [0.42, 0.18, 22], dx: -5, dy: -7 }); form(d, curve([[X + 32, Y - 170], [X + 49, Y - 166], [X + 50, Y - 152], [X + 34, Y - 150]]), [0.3, 0.07, 230], { shade: [0.18, 0.05, 250], dx: 4, dy: -4 });
    glow(d, X + 96, Y - 62, 42, [0.95, 0.08, 95], 1); fill(d, oval(X + 93, Y - 62, 5, 7), [0.99, 0.03, 95]); fill(d, rect(X - 115, Y - 77, 12, 5, 2), [0.68, 0.24, 28]); void ink;
    const lin = (s) => { const q = s.getContext('2d').getImageData(0, 0, PW, PH).data, o = new Float32Array(PW * PH * 4), T = Float32Array.from({ length: 256 }, (_, i) => U.toLinear(i / 255)); for (let i = 0; i < q.length; i += 4) { const A = q[i + 3] / 255; o[i] = T[q[i]] * A; o[i + 1] = T[q[i + 1]] * A; o[i + 2] = T[q[i + 2]] * A; o[i + 3] = A; } return o; };
    return (parts = { back: lin(a), bike: lin(b) });
  }
  // Mean over n pixels along a line or a column, twice for a soft round blur. Kept in linear light, where light adds up.
  function smear(src, n, dx, dy) {
    n = Math.round(n); if (n < 2) return src; const out = new Float32Array(src.length), lines = dx ? PH : PW, len = dx ? PW : PH, st = dx ? 4 : PW * 4, ln = dx ? PW * 4 : 4, r = n >> 1;
    for (let l = 0; l < lines; l++) for (let k = 0; k < 4; k++) { const o = l * ln + k; let s = 0; for (let i = -r; i <= r; i++) s += src[o + clamp(i, 0, len - 1) * st]; for (let i = 0; i < len; i++) { out[o + i * st] = s / (2 * r + 1); s += src[o + Math.min(len - 1, i + r + 1) * st] - src[o + Math.max(0, i - r) * st]; } }
    return out;
  }
  const read = (P) => { const f = 2 ** (P.a / 2), t = 2 ** -P.t, iso = 100 * 2 ** P.i, ev = -P.a + 2 + (9 - P.t) + (P.i - 3); return { f, t, iso, ev }; };
  const name = (P) => { const r = read(P), F = [1, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16][P.a], T = [1, 2, 4, 8, 15, 30, 60, 125, 250, 500, 1000][P.t]; return { ...r, F, T }; };
  const kept = new Map();
  function photo(P) {
    const key = `${P.a},${P.t},${P.i}`; if (kept.has(key)) return kept.get(key);
    const { back, bike } = layers(), r = read(P), s = U.surface(PW, PH), c = s.getContext('2d'), im = c.createImageData(PW, PH), gain = 2 ** r.ev;
    const disc = 46 / r.f, soft = disc * 0.75; let B = back; for (let k = 0; k < 2; k++) B = smear(smear(B, soft, 1, 0), soft, 0, 1); if (B === back) B = Float32Array.from(back);
    // a lamp keeps its light: spread over a larger disc it is dimmer, and the disc shows the shape of the lens
    for (const [x, y, far, col, pow] of LAMPS) { const R = Math.max(1.4, disc * 0.5 * far + 1), rgb = U.rgb(...col).map((v) => U.toLinear(v / 255)), e = (pow * 26) / (Math.PI * R * R); for (let j = Math.max(0, Math.floor(y - R)); j <= Math.min(PH - 1, y + R); j++) for (let i = Math.max(0, Math.floor(x - R)); i <= Math.min(PW - 1, x + R); i++) { const d = Math.hypot(i - x, j - y); if (d > R) continue; const w = e * clamp(R - d + 0.3) * (0.8 + 0.35 * (d / R)), q = (j * PW + i) * 4; for (let k = 0; k < 3; k++) B[q + k] += rgb[k] * w; } }
    const M = smear(bike, 1700 * r.t, 1, 0), full = 2 ** (P.i - 3), amp = 0.016 * full, lut = (v) => U.toGamma(v < 0.7 ? v : 0.7 + 0.3 * (1 - Math.exp(-(v - 0.7) / 0.3))) * 255;
    for (let p = 0, q = 0; p < PW * PH; p++, q += 4) { const A = M[q + 3], x = p % PW, y = (p / PW) | 0, n0 = U.hash(x, y, 1) + U.hash(x, y, 2) + U.hash(x, y, 3) - 1.5; for (let k = 0; k < 3; k++) { let v = (B[q + k] * (1 - A) + M[q + k]) * gain * 1.25; const n = n0 * 0.7 + (U.hash(x, y, 4 + k) + U.hash(x, y, 8 + k) - 1) * 0.7; v += n * Math.sqrt(Math.max(0, v) * amp * 0.5 + amp * amp * 0.5); im.data[q + k] = lut(clamp(v, 0, 4)); } im.data[q + 3] = 255; }
    c.putImageData(im, 0, 0); if (kept.size > 24) kept.delete(kept.keys().next().value); kept.set(key, s); return s;
  }
  define('photographic-exposure', {
    hint: 'Keep the needle near 0. Slow the shutter down until the bike smears, then win the brightness back with another control and see what that costs.',
    h: 372, fidelity: 'model', modelNote: 'One flat background and one flat bike. The brightness, the spread of the lamps and the length of the smear follow the settings, and their sizes are set for this picture.',
    params: [{ ...range('a', 'Aperture', 2, 1, 8, 1), fmt: (v) => `f/${[1, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16][v]}` }, { ...range('t', 'Shutter', 8, 3, 10, 1), fmt: (v) => `1/${[1, 2, 4, 8, 15, 30, 60, 125, 250, 500, 1000][v]} s` }, { ...range('i', 'ISO', 2, 0, 7, 1), fmt: (v) => String(100 * 2 ** v) }],
    note: (P) => { const r = name(P); return `${r.ev > 1 ? 'Too bright: the lamps are white holes now, and no edit brings them back.' : r.ev < -1 ? 'Too dark: some control has to give more light.' : 'Well exposed.'} ${P.t < 6 ? 'The slow shutter smears the bike.' : ''} ${P.a < 4 ? 'The open lens melts the city into discs.' : P.a > 5 ? 'The small opening keeps every window sharp, and the bike gets lost in them.' : ''} ${P.i > 4 ? 'The high ISO makes noise.' : ''}`; },
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.13, 0.02, 285]); c.fillRect(0, 0, W, h); c.drawImage(photo(P), 0, 0, W, PH); const r = name(P);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; for (const [x, y] of [[16, 16], [W - 16, 16], [16, PH - 16], [W - 16, PH - 16]]) { const a = x < 99 ? 1 : -1, b = y < 99 ? 1 : -1; c.beginPath(); c.moveTo(x + a * 20, y); c.lineTo(x, y); c.lineTo(x, y + b * 20); c.stroke(); }
      const y = PH + 30, X = (v) => 320 + v * 34; for (let v = -4; v <= 4; v++) { U.line(c, X(v), y - (v ? 4 : 10), X(v), y + (v ? 4 : 6), v ? '#8f86a0' : '#fff', 2); if (v % 2 === 0) U.text(c, v > 0 ? `+${v}` : String(v), X(v), y + 23, { align: 'center', size: 12, color: '#cfc7dc' }); }
      const e = clamp(r.ev, -4.4, 4.4), col = Math.abs(r.ev) <= 1 ? css([0.84, 0.14, 165]) : css([0.74, 0.18, 35]); U.poly(c, [[X(e), y - 6], [X(e) - 8, y - 20], [X(e) + 8, y - 20]], col);
      U.text(c, 'too dark', 150, y + 5, { align: 'right', size: 13, w: 600, color: '#cfc7dc' }); U.text(c, 'too bright', 490, y + 5, { size: 13, w: 600, color: '#cfc7dc' }); if (!Demo.U.phone) U.text(c, 'in steps of twice the light', 320, y + 39, { align: 'center', size: 12, color: '#9f97ae' });
    },
  });
})();
