// An army of mushrooms with one healer in it. You choose how the healer differs, and how much the others differ among themselves.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const W = D.W, H = 380, ONE = 22;
  const WAYS = ['Value', 'Hue', 'Size', 'Shape', 'Angle'];
  // Every mushroom: its place, and five numbers from -1 to 1 that say which way it would differ.
  const ARMY = (() => {
    const R = U.rng(77), list = [];
    for (let r = 0; r < 5; r++) for (let k = 0; k < (r % 2 ? 8 : 9); k++) list.push({ x: 48 + k * 68 + (r % 2 ? 34 : 0), y: 92 + r * 64, way: Array.from({ length: 5 }, () => R() * 2 - 1), beat: R() });
    return list;
  })();
  // What a full step means in each way, in units the eye can see: lightness, degrees of hue, size, form, degrees of lean.
  const look = (way) => ({ L: 0.6 + way[0] * 0.3, h: 205 + way[1] * 170, C: 0.085 + 0.055 * Math.min(1, Math.abs(way[1]) * 1.3), s: 1 + way[2] * 0.42, form: clamp(0.5 + way[3] * 0.5), lean: way[4] * 0.62 });

  function mushroom(c, m, way, t) {
    const k = look(way), s = 21 * k.s, hop = Math.abs(Math.sin(t * 3.2 + m.beat * 0.9)) * 3;
    c.save(); c.translate(m.x, m.y); c.fillStyle = css([0.5, 0.05, 75], 0.35); c.beginPath(); c.ellipse(3, 2, s * 0.95, s * 0.24, 0, 0, 7); c.fill();
    c.translate(0, -hop); c.rotate(k.lean);
    const stem = css([0.95, 0.025, 85]), dim = css([0.82, 0.045, 75]);
    U.spline(c, [[-s * 0.36, 1], [-s * 0.3, -s * 0.75], [s * 0.3, -s * 0.75], [s * 0.38, 1], [0, s * 0.1]], { fill: stem });
    U.spline(c, [[s * 0.1, 1], [s * 0.12, -s * 0.75], [s * 0.3, -s * 0.75], [s * 0.38, 1]], { fill: dim });
    // round cap at 0, pointed hat at 1
    const top = -s * lerp(1.5, 2.15, k.form), wide = s * lerp(1.12, 0.9, k.form), hump = lerp(1, 0.28, k.form), brim = -s * 0.66;
    const cap = () => { c.beginPath(); c.moveTo(-wide, brim); c.bezierCurveTo(-wide * lerp(1, 0.55, k.form), lerp(top * 1.05, brim - s * 0.35, k.form), -wide * 0.55 * hump, top, 0, top); c.bezierCurveTo(wide * 0.55 * hump, top, wide * lerp(1, 0.55, k.form), lerp(top * 1.05, brim - s * 0.35, k.form), wide, brim); c.quadraticCurveTo(0, brim + s * 0.3, -wide, brim); c.closePath(); };
    cap(); c.fillStyle = U.grad(c, -wide, top, wide * 0.7, 0, [[0, css([clamp(k.L + 0.07, 0, 0.97), k.C, k.h])], [0.55, css([k.L, k.C, k.h])], [1, css([k.L - 0.11, k.C, k.h])]]); c.fill();
    c.save(); cap(); c.clip(); c.fillStyle = css([clamp(k.L + 0.16, 0, 0.98), k.C * 0.45, k.h]); for (const [x, y, r] of [[-0.45, -0.95, 0.17], [0.12, -1.2, 0.21], [0.6, -0.86, 0.13]]) { c.beginPath(); c.ellipse(x * s, y * s, r * s, r * s * 0.85, 0, 0, 7); c.fill(); } c.restore();
    c.fillStyle = '#2b2530'; for (const e of [-0.12, 0.15]) { c.beginPath(); c.ellipse(e * s, -s * 0.34, s * 0.055, s * 0.09, 0, 0, 7); c.fill(); }
    c.restore();
  }

  define('contrast-and-affinity', {
    h: H,
    hint: 'Find the healer. First give it one difference, and leave the army alike. Then raise the differences inside the army. The healer has not changed, yet at some point the eye goes to somebody else.',
    params: [
      { k: 'way', label: 'The healer differs in', type: 'select', options: WAYS, v: 'Hue' },
      { k: 'one', label: 'By how much', min: 0, max: 100, step: 5, v: 75, unit: '%' },
      { k: 'noise', label: 'Differences inside the army', min: 0, max: 100, step: 5, v: 10, unit: '%' },
    ],
    init: (P) => ({ t: 0, show: P.noise, ring: ONE }),
    update(S, dt, P, I) { S.t += dt; const to = I.auto && P.noise === 10 && S.t % 12 > 6 ? 85 : P.noise; S.show += (to - S.show) * Math.min(1, dt * 1.6); },
    draw(c, S, P) {
      const which = WAYS.indexOf(P.way), ways = ARMY.map((m, i) => m.way.map((d, q) => d * S.show / 100 * (i === ONE ? 0 : 1) + (i === ONE && q === which ? P.one / 100 * (q === 4 ? 1 : 0.95) : 0)));
      // How far each one is from the average of the army, over all five differences.
      const mean = WAYS.map((_, q) => ways.reduce((a, w) => a + w[q], 0) / ways.length), far = ways.map((w) => Math.hypot(...w.map((d, q) => d - mean[q])));
      const rest = far.filter((_, i) => i !== ONE).sort((a, b) => b - a), lead = far[ONE] / Math.max(0.05, rest[0]), odd = far.indexOf(Math.max(...far)), found = odd === ONE && far[ONE] > 0.12;
      c.fillStyle = U.grad(c, 0, 0, 0, H, [[0, css([0.9, 0.05, 85])], [1, css([0.79, 0.075, 70])]]); c.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { c.fillStyle = css([i % 2 ? 0.93 : 0.74, 0.06, 78], 0.25); c.beginPath(); c.ellipse(U.hash(i, 1) * W, U.hash(i, 2) * H, 12 + U.hash(i, 3) * 40, 3 + U.hash(i, 4) * 6, 0, 0, 7); c.fill(); }
      const m = ARMY[odd]; if (Math.max(...far) > 0.12) { c.strokeStyle = css([0.28, 0.04, 320]); c.lineWidth = 2.5; c.setLineDash([7, 6]); c.lineDashOffset = -S.t * 12; c.beginPath(); c.ellipse(m.x, m.y - 17, 37, 39, 0, 0, 7); c.stroke(); c.setLineDash([]); }
      ARMY.forEach((a, i) => mushroom(c, a, ways[i], S.t));
      if (!found && far[ONE] > 0.12) { const h = ARMY[ONE]; U.tag(c, 'healer', h.x, h.y + 15, { align: 'center', size: 12 }); }
      c.fillStyle = D.C.bg; c.fillRect(0, 0, W, 32);
      D.text(c, found ? `The healer stands out ${lead > 4 ? 'more than 4' : lead.toFixed(1)} times as much as the next one` : far[ONE] <= 0.12 ? 'The healer is in there' : 'The ring is on the most different one, and it is not the healer', 14, 21, found ? D.C.good : D.C.bad, 13);
      const army = Math.round(S.show);
      D.captions = [{ caption: far[ONE] <= 0.12 ? 'All alike: a calm picture, and nobody to look at.' : found && army < 35 ? 'One difference among things that match. It costs little, and nobody can miss it.' : found ? 'The healer still leads, but the army is getting loud.' : 'The healer is as different as before. The army now shouts too, so the difference is worth nothing.' }];
    },
  });
})();
