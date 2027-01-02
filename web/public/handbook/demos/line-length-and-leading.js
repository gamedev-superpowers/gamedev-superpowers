// A field note in a diving game. The box is as wide as you let it be, and a dot shows the way of the eye.
// needs: lettering
(() => {
  const { U } = ArtKit, { css, clamp, lerp } = U, { put, wrap, box, still, slide, flag, SANS } = Faces, W = 640, H = 400, store = {};
  Faces.use('Alegreya');
  const SIZE = 15, FONT = `400 ${SIZE}px Alegreya`, LEFT = 20, TOP = 74;
  const TEXT = 'Entry 31. The lantern eel does not hunt. It hangs in the dark below the shelf with its mouth a little open and lets the small fish make the decision. I watched one for an hour with my own lamp off. It knew I was there. When I moved, the light along its side went out from the tail forward, one window at a time, like a house where somebody is going to bed. Then there was only the water, and a cold spot where it had been. Do not follow it down. There is a second light under the first one, and it is not on the same animal.';

  function sea(c) {
    c.fillStyle = U.grad(c, 0, 0, 0, H, [[0, css([0.37, 0.085, 220])], [0.45, css([0.23, 0.065, 235])], [1, css([0.11, 0.035, 255])]]); c.fillRect(0, 0, W, H);
    for (const [x, w, a] of [[470, 46, 0.16], [560, 30, 0.12], [390, 24, 0.1], [180, 40, 0.07]]) U.poly(c, [[x, 0], [x + w, 0], [x + w * 2.6 - 90, 300], [x - w - 90, 300]], U.grad(c, 0, 0, 0, 300, [[0, css([0.8, 0.08, 205], a)], [1, css([0.8, 0.08, 205], 0)]]));
    U.spline(c, [[330, 420], [392, 352], [450, 366], [520, 330], [590, 352], [660, 300], [660, 420]], { fill: css([0.16, 0.045, 245]) });
    U.spline(c, [[440, 420], [500, 384], [560, 372], [660, 348], [660, 420]], { fill: css([0.09, 0.03, 260]) });
    const spine = [[668, 74], [600, 58], [530, 84], [486, 138], [514, 190], [574, 210], [590, 258], [536, 292], [474, 284]], at = (t) => { const k = clamp(t) * (spine.length - 1), i = Math.min(spine.length - 2, Math.floor(k)), f = k - i, p = (n) => spine[clamp(n, 0, spine.length - 1)], q = (d) => 0.5 * (2 * p(i)[d] + (p(i + 1)[d] - p(i - 1)[d]) * f + (2 * p(i - 1)[d] - 5 * p(i)[d] + 4 * p(i + 1)[d] - p(i + 2)[d]) * f * f + (3 * p(i)[d] - p(i - 1)[d] - 3 * p(i + 1)[d] + p(i + 2)[d]) * f ** 3); return [q(0), q(1)]; };
    const thick = (t) => lerp(5, 25, U.smooth(0, 0.75, t)) * (t > 0.93 ? 1 - (t - 0.93) * 3 : 1), N = 120, a = [], b = [], fin = [];
    for (let i = 0; i <= N; i++) { const t = i / N, [x, y] = at(t), [x2, y2] = at(t + 0.004), [x1, y1] = at(t - 0.004), l = Math.hypot(x2 - x1, y2 - y1) || 1, n = [-(y2 - y1) / l, (x2 - x1) / l], r = thick(t); a.push([x + n[0] * r, y + n[1] * r]); b.unshift([x - n[0] * r, y - n[1] * r]); fin.push([x + n[0] * (r + 9 * Math.sin(t * Math.PI) * (1 + 0.25 * Math.sin(t * 70))), y + n[1] * (r + 9 * Math.sin(t * Math.PI) * (1 + 0.25 * Math.sin(t * 70)))]); }
    U.poly(c, [...fin, ...b], css([0.46, 0.1, 195], 0.55)); U.poly(c, [...a, ...b], css([0.27, 0.06, 225]));
    U.poly(c, [...b.slice().reverse().map(([x, y], i) => { const p = a[i]; return [lerp(x, p[0], 0.42), lerp(y, p[1], 0.42)]; }), ...b], css([0.4, 0.075, 205]));
    for (let i = 0; i < 24; i++) { const t = 0.05 + i * 0.036, [x, y] = at(t), r = 2 + 2.4 * t; c.fillStyle = U.radial(c, x, y, r * 6, [[0, css([0.9, 0.13, 175], 0.5)], [1, css([0.9, 0.13, 175], 0)]]); c.fillRect(x - r * 6, y - r * 6, r * 12, r * 12); U.circle(c, x, y, r, css([0.95, 0.09, 165])); }
    const [hx, hy] = at(0.975); U.circle(c, hx + 8, hy - 9, 6.5, css([0.95, 0.06, 100])); U.circle(c, hx + 6, hy - 9, 3, '#0c1420'); U.line(c, hx - 16, hy + 9, hx + 16, hy + 6, css([0.12, 0.03, 250]), 3); for (let i = 0; i < 4; i++) U.poly(c, [[hx - 13 + i * 7, hy + 8.5], [hx - 9 + i * 7, hy + 8], [hx - 11 + i * 7, hy + 14]], css([0.95, 0.03, 120]));
    const r = U.rng(4); for (let i = 0; i < 60; i++) U.circle(c, r() * W, r() * H, 0.5 + r() * 1.3, css([0.9, 0.04, 200], 0.1 + r() * 0.3));
  }
  Demo.define('line-length-and-leading', {
    asDrawn: true,
    h: H, hint: 'Follow the dot. At the end of each line it has to travel back and land one line lower. On a long line with little space, that trip is long and almost flat, and the line above is a close neighbor. Make the lines shorter, then add space, and read the note again.',
    params: [slide('w', 'Line length', 600, 150, 600, 2, ' px'), slide('l', 'Line spacing', 1.05, 0.95, 2.1, 0.01), flag('eye', 'Show the way of the eye', true)],
    init: () => ({ t: 1.2 }),
    update(S, dt) { S.t += dt; },
    draw(c, S, P) {
      still(store, 'sea', W, H, c, sea);
      const lines = wrap(c, TEXT, P.w, FONT), lead = SIZE * P.l, room = Math.floor((H - TOP - 22) / lead), shown = lines.slice(0, room);
      const full = lines.slice(0, -1), chars = Math.round(full.reduce((n, l) => n + l.length, 0) / Math.max(1, full.length)), widths = shown.map((l) => c.measureText(l).width), drop = (Math.atan2(lead, P.w) * 180) / Math.PI;
      const tall = Math.min(H - 16, TOP + lead * (shown.length - 1) + 18); c.fillStyle = css([0.1, 0.03, 250], 0.72); c.beginPath(); c.roundRect(LEFT - 12, 12, Math.min(W - 16, P.w + 28), tall - 4, 10); c.fill();
      put(c, 'The lantern eel', LEFT, 42, '700 23px Alegreya', css([0.93, 0.08, 165]));
      shown.forEach((l, i) => put(c, l, LEFT, TOP + i * lead, FONT, css([0.93, 0.015, 200])));
      if (P.eye && shown.length > 1) {
        // Reading takes as long as the line is, the trip back is quick.
        const read = widths.map((q) => q / 210), back = 0.42, total = read.reduce((a, b) => a + b + back, 0); let t = S.t % total, i = 0; while (t > read[i] + back) { t -= read[i] + back; i++; }
        const y = TOP + i * lead - 4, next = Math.min(i + 1, shown.length - 1), to = TOP + next * lead - 4, glow = css([0.86, 0.17, 75]); let x, Y = y;
        U.line(c, LEFT + widths[i], y, LEFT, to, css([0.86, 0.17, 75], 0.75), 1.6, [5, 5]);
        if (t < read[i]) x = LEFT + widths[i] * (t / read[i]); else { const k = U.smooth(0, 1, (t - read[i]) / back); x = LEFT + widths[i] * (1 - k); Y = lerp(y, to, k); }
        c.fillStyle = U.radial(c, x, Y, 18, [[0, css([0.86, 0.17, 75], 0.5)], [1, css([0.86, 0.17, 75], 0)]]); c.fillRect(x - 18, Y - 18, 36, 36); U.circle(c, x, Y, 4, glow);
      }
      put(c, `${chars} characters in a line`, W - 20, H - 20, `650 15px ${SANS}`, css([0.95, 0.03, 200]), 'right');
      const good = chars >= 45 && chars <= 90 && P.l >= 1.2 && P.l <= 1.45;
      Demo.U.captions = [{ color: good ? Demo.U.C.good : Demo.U.C.bad, caption: `${chars} characters in a line, ${Math.round(P.l * 100)}% spacing. The way back drops only ${drop.toFixed(1)} degrees. ${chars > 90 ? 'Long lines: the eye lands on the wrong one.' : chars < 45 ? 'Short lines: the eye turns around all the time.' : P.l < 1.2 ? 'A good length, but the lines are packed.' : P.l > 1.45 ? 'So loose that the lines stop holding together.' : 'Inside the usual range for both, and the eel is visible again.'}` }];
    },
  });
})();
