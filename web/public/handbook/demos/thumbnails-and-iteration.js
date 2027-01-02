// Twelve small sketches for one key picture: a walker meets a sand worm. Each is a list of decisions about camera, place
// and light. The large picture is the same list, taken through the later stages.
// needs: illus
(() => {
  const { U, define, range, select } = ArtKit, { css, mix, lerp, clamp } = U;
  const { curve, oval, tube, form, fill, ink, inside, glow, grain, vignette } = Illus;
  // hz horizon, worm: its spine as x, y, radius in a picture of 100 x 62, man: x, foot, height, sun: x, y, r, top: light sky or dark, near: a dark shape in front
  const IDEA = [
    { hz: 44, worm: [[50, 50, 9], [50, 30, 9], [50, 14, 10]], man: [50, 57, 9], sun: [50, 18, 15] },
    { hz: 42, worm: [[58, 50, 8], [60, 30, 8], [54, 15, 9]], man: [38, 56, 9], sun: [50, 20, 13] },
    { hz: 44, worm: [[36, 50, 9], [34, 32, 9], [42, 18, 10]], man: [62, 56, 9], sun: [56, 18, 12] },
    { hz: 38, worm: [[66, 46, 7], [68, 30, 7], [60, 18, 8]], man: [30, 52, 8], sun: [20, 16, 7] },
    { hz: 46, worm: [[22, 52, 6], [32, 26, 7], [54, 20, 7], [70, 36, 8]], man: [80, 58, 9], sun: [50, 12, 6] },
    { hz: 54, worm: [[92, 62, 17], [84, 30, 17], [56, 15, 19]], man: [22, 57, 5], sun: [18, 40, 6] },
    { hz: 18, worm: [[74, 46, 5], [56, 52, 7], [40, 40, 9], [52, 30, 10]], man: [20, 26, 3.4], sun: [84, 9, 4] },
    { hz: 52, worm: [[-6, 60, 13], [14, 22, 14], [50, 6, 15], [84, 22, 16]], man: [66, 57, 6], sun: [46, 38, 8] },
    { hz: 47, worm: [[82, 52, 4], [84, 40, 4], [80, 31, 4.6]], man: [24, 62, 34], sun: [64, 30, 12] },
    { hz: 57, worm: [[50, 66, 30], [50, 40, 29], [50, 22, 27]], man: [50, 60, 7], sun: [14, 14, 5], mouth: true },
    { hz: 30, worm: [[16, 40, 4], [30, 26, 5], [46, 30, 5], [60, 20, 6]], man: [74, 61, 26], sun: [86, 14, 5] },
    { hz: 50, worm: [[112, 60, 20], [92, 30, 20], [70, 24, 21]], man: [34, 56, 8], sun: [70, 24, 11], back: true },
  ];
  const GRAY = { sky: [0.8, 0, 0], low: [0.8, 0, 0], sun: [0.97, 0, 0], far: [0.56, 0, 0], sand: [0.56, 0, 0], worm: [0.2, 0, 0], wormS: [0.2, 0, 0], man: [0.1, 0, 0] };
  const COLOR = { sky: [0.46, 0.11, 330], low: [0.86, 0.13, 65], sun: [0.97, 0.09, 92], far: [0.62, 0.12, 30], sand: [0.58, 0.13, 45], worm: [0.4, 0.1, 350], wormS: [0.22, 0.08, 320], man: [0.17, 0.05, 320] };
  function picture(c, w, h, q, stage) {
    const k = stage ? COLOR : GRAY, full = stage > 1, s = w / 100, X = (v) => v * s, hz = X(q.hz), pts = q.worm.map(([x, y, r]) => [X(x), X(y), X(r)]);
    c.fillStyle = stage ? U.grad(c, 0, 0, 0, hz, [[0, css(k.sky)], [1, css(k.low)]]) : css(k.sky); c.fillRect(0, 0, w, h); const sun = q.sun.map(X); if (full) glow(c, sun[0], sun[1], sun[2] * 4.5, k.sun, 0.7); fill(c, oval(...sun), k.sun);
    if (full) for (let i = 0; i < 5; i++) fill(c, oval(X(12 + i * 21), X(8 + (i * 7) % 19), X(13), X(0.6)), mix(k.low, k.sun, 0.5), 0.5);
    fill(c, curve([[-9, hz], [w * 0.22, hz - X(3.5)], [w * 0.5, hz + X(0.5)], [w * 0.78, hz - X(4.5)], [w + 9, hz], [w + 9, h + 9], [-9, h + 9]]), full ? mix(k.far, k.low, 0.35) : k.far);
    // the worm: a smooth spine, rings across it and a mouth at the end
    const n = pts.length, at = (u) => { const f = clamp(u) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i, P = (j) => pts[clamp(j, 0, n - 1)], cr = (d) => 0.5 * (2 * P(i)[d] + (P(i + 1)[d] - P(i - 1)[d]) * t + (2 * P(i - 1)[d] - 5 * P(i)[d] + 4 * P(i + 1)[d] - P(i + 2)[d]) * t * t + (3 * P(i)[d] - P(i - 1)[d] - 3 * P(i + 1)[d] + P(i + 2)[d]) * t ** 3); return [cr(0), cr(1), cr(2)]; };
    const spine = Array.from({ length: 25 }, (_, i) => at(i / 24)), skin = tube(spine), side = sun[0] < spine[12][0] ? -1 : 1, e = spine[24], b = spine[22], an = Math.atan2(e[1] - b[1], e[0] - b[0]);
    form(c, skin, k.worm, full ? { shade: k.wormS, dx: side * e[2] * 0.42, dy: -e[2] * 0.16, soft: e[2] * 0.12, rim: mix(k.sun, k.low, 0.5), rimW: -side * Math.max(1, X(0.5)) } : {});
    if (full) inside(c, skin, () => { for (let i = 1; i < 24; i += 1.5) { const a = at(i / 24), d = at(i / 24 + 0.02), r = Math.atan2(d[1] - a[1], d[0] - a[0]) + Math.PI / 2; c.strokeStyle = css(k.wormS, 0.6); c.lineWidth = X(0.55); c.beginPath(); c.ellipse(a[0], a[1], a[2], a[2] * 0.3, r, 0, Math.PI); c.stroke(); } });
    const look = q.mouth ? Math.PI / 2 : an, M = [e[0] + (q.mouth ? 0 : Math.cos(an) * e[2] * 0.5), e[1] + (q.mouth ? e[2] * 0.25 : Math.sin(an) * e[2] * 0.5)], mr = e[2] * 0.78, fl = q.mouth ? 0.95 : 0.55; c.save(); c.translate(...M); c.rotate(look + Math.PI / 2); fill(c, oval(0, 0, mr, mr * fl), stage ? [0.27, 0.13, 20] : [0.42, 0, 0]); fill(c, oval(0, 0, mr * 0.62, mr * fl * 0.6), stage ? [0.12, 0.06, 10] : [0.1, 0, 0]); if (full) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; U.poly(c, [[Math.cos(a - 0.11) * mr * 0.96, Math.sin(a - 0.11) * mr * fl * 0.96], [Math.cos(a + 0.11) * mr * 0.96, Math.sin(a + 0.11) * mr * fl * 0.96], [Math.cos(a) * mr * 0.58, Math.sin(a) * mr * fl * 0.58]], css([0.93, 0.05, 85])); } c.restore();
    const g = hz + (h - hz) * 0.12; fill(c, curve([[-9, g + X(1)], [w * 0.3, g + X(3)], [w * 0.62, g - X(0.5)], [w + 9, g + X(2.5)], [w + 9, h + 9], [-9, h + 9]]), k.sand); if (full) { c.fillStyle = U.grad(c, 0, g, 0, h, [[0, css(k.sand, 0)], [1, css([0.25, 0.09, 330], 0.9)]]); c.fillRect(0, g, w, h); for (let i = 0; i < 9; i++) ink(c, curve([[w * U.hash(i, 1) - 20, g + X(3 + i * 1.3)], [w * U.hash(i, 1) + X(9), g + X(2.3 + i * 1.3)], [w * U.hash(i, 1) + X(22), g + X(3.4 + i * 1.3)]], { close: false }), mix(k.sand, k.sun, 0.3), X(0.3), 0.6); const o = spine[0]; for (let i = 0; i < 26; i++) fill(c, oval(o[0] + (U.hash(i, 5) - 0.5) * o[2] * 4, Math.min(h, g + X(2)) - U.hash(i, 6) * o[2] * 0.9, o[2] * (0.1 + U.hash(i, 7) * 0.3)), mix(k.sand, k.low, 0.45), 0.35); }
    const [mx, my, mh] = q.man.map(X), d = k.man; if (full) { c.fillStyle = css([0.2, 0.08, 320], 0.5); c.beginPath(); c.ellipse(mx - side * mh * 0.45, my, mh * 0.6, mh * 0.06, 0, 0, 7); c.fill(); }
    fill(c, curve([[mx - mh * 0.09, my - mh * 0.84], [mx + mh * 0.09, my - mh * 0.84], [mx + mh * 0.16, my - mh * 0.5], [mx + mh * 0.2, my - mh * 0.14], [mx + mh * 0.06, my - mh * 0.2], [mx - mh * 0.22, my - mh * 0.1]]), stage ? [0.56, 0.19, 28] : d); fill(c, oval(mx, my - mh * 0.91, mh * 0.085, mh * 0.095), d); for (const f of [-1, 1]) fill(c, tube([[mx + f * mh * 0.05, my - mh * 0.3, mh * 0.055], [mx + f * mh * 0.1, my, mh * 0.035]]), d); U.line(c, mx + mh * 0.24, my, mx + mh * 0.2, my - mh * 1.08, css(d), Math.max(0.8, mh * 0.035));
    if (full) { grain(c, w, h, 0.09); vignette(c, w, h, 0.45, [0.12, 0.06, 320]); }
  }
  define('thumbnails-and-iteration', {
    hint: 'Pick a sketch and compare it with its large version. Whatever is wrong with the sketch is still wrong when it is finished.',
    h: 372, params: [range('n', 'Sketches made', 12, 1, 12, 1), range('pick', 'Finish number', 8, 1, 12, 1), select('stage', 'Stage', [['2', 'Finished'], ['1', 'Flat color'], ['0', 'Three values']])],
    note: (P) => { const i = Math.min(P.n, P.pick); return `${P.n < 6 ? 'These are the ideas that come first: worm in the middle, sun behind it, everybody draws that.' : 'After the fifth sketch the camera starts to move: low, high, close, over the shoulder.'} ${i < 4 ? 'The finish is good, and the picture is still the one everybody expects.' : 'You would notice this one, because its sketch already worked.'}`; },
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.25, 0.025, 320]); c.fillRect(0, 0, W, h); const pick = Math.min(P.n, P.pick) - 1;
      const w = 76, t = 47; for (let i = 0; i < 12; i++) { const x = 12 + (i % 3) * (w + 8), y = 14 + Math.floor(i / 3) * (t + 32); if (i >= P.n) { c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 1.5; c.strokeRect(x, y, w, t); continue; } c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, t); c.clip(); picture(c, w, t, IDEA[i], 0); c.restore(); if (i === pick) { c.strokeStyle = css([0.84, 0.15, 75]); c.lineWidth = 3.5; c.strokeRect(x - 2, y - 2, w + 4, t + 4); } U.text(c, String(i + 1), x + 2, y + t + 16, { size: 12, w: 700, color: i === pick ? css([0.84, 0.15, 75]) : '#b9adb8' }); }
      const bw = 356, bh = Math.round(bw * 0.62), bx = W - bw - 14, by = 46; c.save(); c.translate(bx, by); c.beginPath(); c.rect(0, 0, bw, bh); c.clip(); picture(c, bw, bh, IDEA[pick], +P.stage); c.restore();
      U.text(c, `number ${pick + 1}, ${['in three values', 'in flat color', 'finished'][+P.stage]}`, bx, by - 14, { size: 14, w: 700 }); U.text(c, 'the sketch: one minute', 12, h - 12, { size: 12.5, w: 600, color: '#b9adb8' }); U.text(c, 'the finish: a day or more', W - 14, by + bh + 24, { size: 12.5, w: 600, align: 'right', color: '#b9adb8' }); void lerp;
    },
  });
})();
