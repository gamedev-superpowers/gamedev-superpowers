// Key art of a forest owl, shown for a moment, and then the three things it says, in the order it was planned to say them.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const W = D.W, H = 380, TIMES = { '50 ms': 0.05, '200 ms': 0.2, '1 second': 1, 'No limit': 3 }, WAIT = 0.9, ASK = 1.7, READ = 1.5;
  const night = (L, C = 0.055) => [L, C, lerp(262, 205, L)];

  function trunk(c, x, w, lean, col, seed) {
    const L = [], R = []; for (let y = -10; y <= H + 10; y += 26) { const k = w * (1 + 0.55 * U.smooth(H - 120, H + 30, y)), o = (U.fbm(y / 60, 0, seed, 2) - 0.5) * w * 0.5 + lean * (H - y) * 0.1; L.push([x + o - k / 2, y]); R.push([x + o + k / 2, y]); }
    U.spline(c, [...L, ...R.reverse()], { fill: col, tension: 0.4 });
  }
  function forest(c, loud) {
    c.fillStyle = U.radial(c, 372, 150, 420, [[0, css(night(0.56, 0.07))], [0.4, css(night(0.4, 0.07))], [1, css(night(0.17))]]); c.fillRect(0, 0, W, H);
    [[30, 20], [96, 26], [170, 17], [236, 24], [300, 15], [470, 17], [540, 25], [604, 20]].forEach(([x, w], i) => trunk(c, x, w, (i % 3) - 1, css(night(0.37, 0.065)), i + 2));
    c.fillStyle = U.grad(c, 0, 150, 0, H, [[0, css(night(0.5, 0.07), 0)], [0.55, css(night(0.48, 0.07), 0.6)], [1, css(night(0.3), 0.2)]]); c.fillRect(0, 150, W, H);
    [[-4, 44], [150, 30], [566, 40], [644, 50]].forEach(([x, w], i) => trunk(c, x, w, i % 2 ? 1 : -1, css(night(0.235, 0.06)), i + 20));
    // ground, and a path that leads to the owl
    c.fillStyle = css(night(0.2)); c.beginPath(); c.moveTo(0, 318); c.bezierCurveTo(160, 296, 300, 322, 420, 312); c.bezierCurveTo(520, 304, 590, 318, W, 306); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = css(night(0.33, 0.06)); c.beginPath(); c.moveTo(60, H); c.bezierCurveTo(120, 340, 230, 336, 330, 318); c.lineTo(352, 319); c.bezierCurveTo(290, 346, 230, 352, 190, H); c.fill();
    if (loud) for (let i = 0; i < 30; i++) { const x = U.hash(i, 1) * W, y = 326 + U.hash(i, 2) * 46; for (let k = 0; k < 5; k++) { const a = k * 1.257; c.fillStyle = css([0.84, 0.17, [330, 95, 145][i % 3]]); c.beginPath(); c.arc(x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, 3.6, 0, 7); c.fill(); } }
  }
  function frame(c) { // leaves close to the eye, darker than everything else
    for (let i = 0; i < 34; i++) { const side = i % 2, u = U.hash(i, 6), x = side ? W - u * 120 : u * 130, y = U.hash(i, 7) * (80 - u * 60) - 4, a = U.hash(i, 8) * 2.4 + (side ? 1.2 : -0.4); c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = css(night(0.13 + U.hash(i, 9) * 0.04)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(18, -11, 42, 0); c.quadraticCurveTo(18, 11, 0, 0); c.fill(); c.restore(); }
  }
  const BODY = [[382, 46], [436, 50], [462, 92], [474, 160], [468, 224], [434, 282], [388, 302], [342, 284], [306, 226], [300, 160], [312, 92], [336, 52]];
  function owl(c) {
    c.fillStyle = css(night(0.15)); c.beginPath(); c.moveTo(188, 306); c.bezierCurveTo(300, 276, 470, 300, W, 256); c.lineTo(W, 288); c.bezierCurveTo(500, 322, 330, 300, 188, 314); c.fill();
    U.poly(c, [[356, 276], [420, 276], [414, 352], [388, 366], [362, 352]], css([0.6, 0.045, 75])); for (const x of [370, 388, 404]) U.line(c, x, 282, x + (388 - x) * 0.2, 352, css([0.48, 0.045, 65]), 2);
    U.spline(c, BODY, { fill: U.grad(c, 300, 60, 480, 280, [[0, css([0.97, 0.025, 90])], [0.55, css([0.9, 0.04, 82])], [1, css([0.7, 0.055, 70])]]) });
    c.save(); U.spline(c, BODY, {}); c.clip();
    for (let r = 0; r < 9; r++) for (let k = 0; k < 11; k++) { const x = 300 + k * 18 + (r % 2 ? 9 : 0), y = 158 + r * 17; if (Math.abs(x - 387) > 66 - r * 1.5) continue; c.strokeStyle = css([0.74, 0.055, 72], 0.9); c.lineWidth = 1.8; c.beginPath(); c.arc(x, y - 7, 8, 0.35, Math.PI - 0.35); c.stroke(); }
    c.restore();
    // folded wings
    for (const s of [-1, 1]) { const X = (x) => 387 + s * (x - 387), base = s < 0 ? [0.84, 0.045, 80] : [0.67, 0.055, 68]; U.spline(c, [[X(446), 122], [X(470), 140], [X(486), 196], [X(474), 262], [X(440), 306], [X(434), 262], [X(428), 196], [X(430), 142]], { fill: css(base) }); for (let i = 0; i < 5; i++) { const y = 176 + i * 24; c.strokeStyle = css([base[0] - 0.13, 0.055, 66]); c.lineWidth = 2; c.beginPath(); c.moveTo(X(432), y + 6); c.quadraticCurveTo(X(452), y + 22, X(478 - i * 3), y); c.stroke(); } }
    // ears, face and eyes
    for (const s of [-1, 1]) U.poly(c, [[387 + s * 28, 58], [387 + s * 66, 24], [387 + s * 68, 84]], css(s < 0 ? [0.92, 0.035, 86] : [0.78, 0.05, 76]));
    for (const s of [-1, 1]) { U.spline(c, [[387, 74], [387 + s * 34, 62], [387 + s * 66, 84], [387 + s * 66, 118], [387 + s * 36, 146], [387 + s * 8, 138]], { fill: css([0.985, 0.014, 92]) }); U.circle(c, 387 + s * 33, 102, 23, css([0.47, 0.08, 45])); U.circle(c, 387 + s * 33, 102, 19.5, css([0.82, 0.16, 78])); U.circle(c, 387 + s * 32, 103, 11.5, css([0.13, 0.03, 260])); U.circle(c, 387 + s * 32 - 5, 97, 4, '#fff'); }
    U.poly(c, [[379, 112], [395, 112], [387, 136]], css([0.6, 0.11, 62])); U.poly(c, [[387, 112], [395, 112], [387, 136]], css([0.47, 0.1, 50]));
    for (const s of [-1, 1]) for (const d of [-9, 0, 9]) { c.fillStyle = css([0.6, 0.1, 62]); c.beginPath(); c.ellipse(387 + s * 26 + d, 294, 4.6, 9, 0, 0, 7); c.fill(); }
  }
  function girl(c, loud) {
    const k = loud ? 1.75 : 1; c.save(); c.translate(loud ? 182 : 208, 342); c.scale(k, k);
    c.fillStyle = css(night(0.12), 0.6); c.beginPath(); c.ellipse(4, 1, 20, 4, 0, 0, 7); c.fill();
    c.fillStyle = css([0.25, 0.04, 30]); c.fillRect(-5, -8, 4, 9); c.fillRect(3, -8, 4, 9);
    U.spline(c, [[2, -52], [10, -40], [15, -18], [17, -6], [0, -3], [-15, -6], [-11, -24], [-7, -42]], { fill: css([0.58, 0.215, 27]), tension: 0.4 });
    U.spline(c, [[2, -52], [-7, -42], [-11, -24], [-15, -6], [-6, -4], [-3, -28], [-1, -42]], { fill: css([0.43, 0.165, 22]), tension: 0.4 });
    U.spline(c, [[1, -58], [11, -52], [14, -43], [6, -35], [-5, -36], [-9, -46]], { fill: css([0.62, 0.22, 28]) }); c.fillStyle = css([0.86, 0.06, 65]); c.beginPath(); c.ellipse(8, -45, 4.5, 6, 0.1, 0, 7); c.fill();
    U.line(c, 11, -28, 22, -31, css([0.5, 0.19, 25]), 4); c.restore();
  }
  function key(c, loud) {
    const k = loud ? 2.7 : 1, col = css(loud ? [0.8, 0.2, 145] : [0.79, 0.085, 80]), dark = css(loud ? [0.4, 0.15, 150] : [0.68, 0.07, 66]);
    c.strokeStyle = css(loud ? [0.6, 0.2, 150] : [0.76, 0.06, 50]); c.lineWidth = loud ? 5 : 2; c.beginPath(); c.moveTo(344, 148); c.quadraticCurveTo(387, loud ? 190 : 192, 430, 148); c.stroke();
    c.save(); c.translate(387, loud ? 168 : 170); c.scale(k, k); if (loud) { c.fillStyle = U.radial(c, 0, 14, 34, [[0, css([0.92, 0.17, 140], 0.8)], [1, css([0.9, 0.17, 140], 0)]]); c.fillRect(-36, -24, 72, 76); }
    for (const [dx, f] of [[0.9, dark], [0, col]]) { c.strokeStyle = f; c.fillStyle = f; c.lineWidth = 2.6; c.beginPath(); c.arc(dx, 5, 4.6, 0, 7); c.stroke(); c.fillRect(dx - 1.3, 9, 2.6, 17); c.fillRect(dx, 19, 6, 2.3); c.fillRect(dx, 23.5, 4.5, 2.3); } c.restore();
  }
  const READS = [{ name: 'A giant owl', draw: (c) => owl(c), ring: [387, 168, 116, 150] }, { name: 'A child in a red hood', draw: girl, ring: [210, 316, 38, 42], loudRing: [186, 296, 56, 62] }, { name: 'It wears a key', draw: key, ring: [387, 184, 27, 27], loudRing: [387, 206, 48, 62] }];

  const made = {};
  function picture(loud) {
    if (made[loud]) return made[loud];
    const pic = U.surface(W * 2, H * 2), c = pic.getContext('2d', { willReadFrequently: true }); c.scale(2, 2);
    forest(c, loud); owl(c); girl(c, loud); key(c, loud); frame(c);
    c.fillStyle = U.radial(c, 350, 190, 430, [[0.5, 'rgba(6,10,24,0)'], [1, 'rgba(6,10,24,.55)']]); c.fillRect(0, 0, W, H);
    // How loud each part is: its size, and how far its lightness is from what touches it. Read from the finished pixels.
    const w = W / 2, h = H / 2, small = U.surface(w, h).getContext('2d', { willReadFrequently: true }); small.drawImage(pic, 0, 0, w, h);
    const px = small.getImageData(0, 0, w, h).data, light = (i) => U.toOk(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]).L;
    const facts = READS.map(({ draw }, n) => {
      const m = U.surface(w, h).getContext('2d', { willReadFrequently: true }); m.scale(0.5, 0.5); if (n) draw(m, loud); else { U.spline(m, BODY, { fill: '#fff' }); for (const s of [-1, 1]) { const X = (x) => 387 + s * (x - 387); U.spline(m, [[X(446), 122], [X(470), 140], [X(486), 196], [X(474), 262], [X(440), 306], [X(410), 240]], { fill: '#fff' }); U.poly(m, [[X(415), 58], [X(453), 24], [X(455), 84]], '#fff'); } }
      const a = m.getImageData(0, 0, w, h).data, reach = 5; let area = 0, inn = 0, out = 0, ring = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a[i * 4 + 3] > 200) { area++; inn += light(i); } else if ([[reach, 0], [-reach, 0], [0, reach], [0, -reach]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < w && Y < h && a[(Y * w + X) * 4 + 3] > 200; })) { ring++; out += light(i); } }
      return { share: (area / (w * h)) * 100, gap: Math.round(Math.abs(inn / area - out / ring) * 100) };
    });
    return (made[loud] = { pic, facts });
  }

  define('first-read', {
    h: H, tip: 'Click to see it again',
    hint: 'The picture shows for a moment. Say out loud what you saw, and then compare with the order the artist planned. Give yourself more time, and notice what gets added. Then make all three parts equally loud and try again.',
    params: [{ k: 't', label: 'How long you see it', type: 'select', options: Object.keys(TIMES), v: '200 ms' }, { k: 'loud', label: 'All three equally loud', type: 'bool', v: false }],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) { S.t += dt; if (I.mouse.clicked || S.t > WAIT + TIMES[P.t] + ASK + READ * 3 + 3.5) S.t = 0; },
    draw(c, S, P) {
      const { pic, facts } = picture(P.loud), seen = TIMES[P.t], t = S.t - WAIT, after = t - seen - ASK, showing = (t >= 0 && t < seen) || after >= 0;
      if (showing) c.drawImage(pic, 0, 0, W, H); else { c.fillStyle = U.radial(c, W / 2, H / 2, 420, [[0, css(night(0.3, 0.05))], [1, css(night(0.17, 0.045))]]); c.fillRect(0, 0, W, H); }
      if (!showing) D.text(c, t < 0 ? 'Look here' : 'What did you see?', W / 2, H / 2 + 6, '#f4ecd8', t < 0 ? 17 : 24, 'center');
      if (after >= 0) READS.forEach((r, i) => {
        const u = clamp((after - 0.3 - i * READ) / 0.35); if (!u) return; const [x, y, rx, ry] = (P.loud && r.loudRing) || r.ring, k = 1 + (1 - u) * 0.25;
        c.save(); c.globalAlpha = u; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.setLineDash([8, 7]); c.beginPath(); c.ellipse(x, y, rx * k, ry * k, 0, 0, 7); c.stroke(); c.setLineDash([]);
        const [tx, ty] = [[484, 60], [14, 236], [484, 196]][i]; U.tag(c, `${i + 1}. ${r.name}`, tx, ty, { size: 13, color: '#fff' }); U.tag(c, `${facts[i].share < 1 ? facts[i].share.toFixed(1) : Math.round(facts[i].share)}% of the picture`, tx, ty + 23, { size: 11, color: '#d8d2c4' }); U.tag(c, `contrast ${facts[i].gap}%`, tx, ty + 43, { size: 11, color: '#d8d2c4' }); c.restore();
      });
      D.captions = [{ caption: P.loud ? 'The key glows, the hood has grown, and flowers fill the ground. Everything arrives at once, and you have to sort it yourself.' : 'The owl is large and pale on dark. The child is small, but the only red. The key hides in the feathers for whoever stays.' }];
    },
  });
})();
