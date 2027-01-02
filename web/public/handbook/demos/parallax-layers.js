// Parallax layers: a small submarine over a sunken city. Above, all pictures move as one. Below, each one has a speed of its own.
(() => {
  const { U, define } = window.Demo, { C } = U;
  const TILE = 640, CUT = 520, TALL = 172, FLOOR = 24, hash = U.hash, wrap = (x, n) => ((x % n) + n) % n;
  const range = (k, label, v, max = 1) => ({ k, label, min: 0, max, step: 0.05, v, unit: '×' });
  // A picture that repeats: whatever leaves it on one side comes back on the other.
  function strip(paint) {
    const cv = document.createElement('canvas'); cv.width = TILE * 2; cv.height = TALL * 2; const c = cv.getContext('2d'); c.scale(2, 2);
    for (const off of [-TILE, 0, TILE]) { c.save(); c.translate(off, 0); paint(c); c.restore(); } return cv;
  }
  const shape = (c, points, fill) => { c.fillStyle = fill; c.beginPath(); points.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const fade = (c, top, bottom, from = 0) => { const g = c.createLinearGradient(0, from, 0, TALL); g.addColorStop(0, top); g.addColorStop(1, bottom); return g; };
  function temple(c, x, w, h, n, fill, light) {
    const y = TALL - h, beam = h * 0.1; c.fillStyle = fill; c.fillRect(x - 6, TALL - 12, w + 12, 12); c.fillRect(x, y + h * 0.26, w, beam); shape(c, [[x - 4, y + h * 0.26], [x + w / 2, y], [x + w + 4, y + h * 0.26]], fill);
    const wide = w / (n * 1.7); for (let k = 0; k < n; k++) { const px = x + 3 + (k * (w - 6 - wide)) / (n - 1); c.fillStyle = fill; c.fillRect(px, y + h * 0.3, wide, h); c.fillRect(px - 2, y + h * 0.36, wide + 4, 3); c.fillStyle = light; c.fillRect(px + 1, y + h * 0.4, wide * 0.25, h); } shape(c, [[x - 4, y + h * 0.26], [x + w / 2, y], [x + w / 2, y + 3], [x + 4, y + h * 0.26]], light);
  }
  function ruins(c) {
    const f = fade(c, '#57b3b4', '#3f95a4', 20), l = 'rgba(178,238,214,0.3)'; c.fillStyle = f; c.beginPath(); c.moveTo(0, TALL); for (let x = 0; x <= TILE; x += 8) c.lineTo(x, 142 - 7 * Math.sin((x / TILE) * Math.PI * 4) - 4 * Math.sin((x / TILE) * Math.PI * 10 + 1)); c.lineTo(TILE, TALL); c.fill();
    c.fillStyle = f; c.beginPath(); c.arc(330, 92, 46, Math.PI, 0); c.fill(); c.fillRect(276, 90, 108, 90); c.fillRect(326, 30, 8, 24); c.fillStyle = l; c.beginPath(); c.arc(330, 92, 46, Math.PI, Math.PI * 1.45); c.arc(340, 92, 42, Math.PI * 1.4, Math.PI, true); c.fill(); for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(30,104,126,0.55)'; c.beginPath(); c.roundRect(284 + k * 16, 104, 9, 90, [5, 5, 0, 0]); c.fill(); }
    temple(c, 66, 126, 112, 6, f, l); temple(c, 470, 92, 84, 5, f, l); c.fillStyle = f; c.fillRect(224, 66, 14, 120); c.fillRect(220, 62, 22, 6); c.fillRect(588, 54, 16, 130); shape(c, [[588, 54], [604, 46], [604, 56]], f); c.fillRect(418, 92, 12, 90);
  }
  function rocks(c) {
    const f = fade(c, '#2f8594', '#1e6078', 50), l = 'rgba(122,208,196,0.4)';
    for (const [x, w, h, lean] of [[-10, 120, 78, 0.35], [150, 90, 52, 0.6], [300, 150, 96, 0.4], [420, 96, 58, 0.7], [540, 84, 70, 0.3]]) { const y = TALL - h, top = x + w * lean; shape(c, [[x - 14, TALL], [x + w * 0.1, y + h * 0.5], [top - 12, y + 8], [top, y], [top + 16, y + 5], [x + w * 0.84, y + h * 0.45], [x + w + 16, TALL]], f); shape(c, [[x + w * 0.1, y + h * 0.5], [top - 12, y + 8], [top, y], [top + 2, y + 10], [x + w * 0.24, y + h * 0.62]], l); }
    c.save(); c.translate(224, 150); c.rotate(-0.16); c.fillStyle = f; c.fillRect(-70, -12, 150, 26); for (let k = 0; k < 4; k++) c.fillRect(-58 + k * 36, -17, 9, 36); c.fillStyle = l; c.fillRect(-70, -12, 150, 4); c.restore(); // a fallen column
  }
  function kelp(c) {
    for (let k = 0; k < 24; k++) { const group = Math.floor(k / 6), x = [40, 236, 396, 560][group] + (hash(k, 3) - 0.5) * 74, h = 52 + hash(k, 5) * 82, far = hash(k, 8), fill = far > 0.5 ? '#0f4a5c' : '#16606a';
      const at = (t) => [x + Math.sin(t * 5 + k) * 7 * t, TALL - 4 - t * h]; c.strokeStyle = fill; c.lineWidth = 2.6; c.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) { const p = at(t); t ? c.lineTo(...p) : c.moveTo(...p); } c.stroke();
      for (let j = 1; j < h / 7; j++) { const [a, b] = at((j * 7) / h), s = j % 2 ? 1 : -1, big = 13 * (1 - (j * 7) / h * 0.5); c.fillStyle = j % 3 ? fill : '#237c76'; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + s * big * 0.5, b - 8, a + s * big, b - 9); c.quadraticCurveTo(a + s * big * 0.5, b + 2, a, b); c.fill(); } }
    for (const [x, r] of [[130, 20], [320, 15], [488, 22]]) for (let k = 0; k < 7; k++) { const a = -Math.PI * (0.12 + k * 0.127); c.strokeStyle = '#8c3f6a'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, TALL - 2); c.quadraticCurveTo(x + Math.cos(a) * r * 0.4, TALL - r, x + Math.cos(a) * r, TALL - 20 + Math.sin(a) * r); c.stroke(); c.fillStyle = '#d8678a'; c.beginPath(); c.arc(x + Math.cos(a) * r, TALL - 20 + Math.sin(a) * r, 3.4, 0, 7); c.fill(); }
  }
  function bed(c) { // the floor: the one layer that moves with the world
    const y = TALL - FLOOR, f = fade(c, '#f0cd8c', '#a9824f', y); c.fillStyle = f; c.beginPath(); c.moveTo(0, TALL); for (let x = 0; x <= TILE; x += 8) c.lineTo(x, y + 2 - 2 * Math.sin((x / TILE) * Math.PI * 16)); c.lineTo(TILE, TALL); c.fill();
    for (let k = 0; k < 46; k++) { c.fillStyle = k % 3 ? 'rgba(122,84,48,0.45)' : 'rgba(255,240,200,0.7)'; c.beginPath(); c.ellipse(hash(k, 1) * TILE, y + 7 + hash(k, 2) * 15, 2 + hash(k, 4) * 7, 1.1, 0, 0, 7); c.fill(); }
    for (const [x, s, col] of [[90, 7, '#e2574c'], [352, 6, '#f2894a'], [530, 7, '#c9488a']]) { c.fillStyle = col; c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? s * 0.45 : s, a = (k / 10) * 6.283 - 1.2; c.lineTo(x + Math.cos(a) * r, y + 10 + Math.sin(a) * r * 0.55); } c.fill(); }
    for (const [x, w] of [[196, 26], [440, 34], [618, 20]]) { c.fillStyle = '#5b6f74'; c.beginPath(); c.ellipse(x, y + 5, w / 2, w * 0.3, 0, Math.PI, 0); c.fill(); c.fillStyle = '#93aaa6'; c.beginPath(); c.ellipse(x - w * 0.1, y + 2, w * 0.27, w * 0.13, -0.2, Math.PI, 0); c.fill(); }
  }
  function submarine(c, x, y, face, t) {
    c.save(); c.translate(x, y); c.scale(face, 1); c.rotate(Math.sin(t * 1.4) * 0.03);
    const beam = c.createLinearGradient(40, 0, 190, 0); beam.addColorStop(0, 'rgba(255,246,190,0.55)'); beam.addColorStop(1, 'rgba(255,246,190,0)'); shape(c, [[38, 6], [190, -14], [190, 50], [38, 13]], beam);
    c.fillStyle = '#7d2f2b'; const spin = Math.abs(Math.cos(t * 16)) * 13 + 2; c.beginPath(); c.ellipse(-49, 2, 3, spin, 0, 0, 7); c.fill(); c.fillRect(-48, 0, 10, 5); shape(c, [[-42, -4], [-54, -17], [-38, -17], [-26, -8]], '#d8453c'); shape(c, [[-42, 8], [-54, 20], [-38, 20], [-26, 12]], '#a02f33');
    const hull = c.createLinearGradient(0, -22, 0, 24); hull.addColorStop(0, '#fff0a0'); hull.addColorStop(0.35, '#ffc83d'); hull.addColorStop(0.75, '#e38a26'); hull.addColorStop(1, '#9c4a22'); c.fillStyle = '#e38a26'; c.beginPath(); c.roundRect(-14, -35, 30, 20, [8, 8, 0, 0]); c.fill(); c.fillStyle = '#ffd764'; c.fillRect(-11, -33, 22, 4); c.strokeStyle = '#7f909a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-2, -36); c.lineTo(-2, -48); c.lineTo(7, -48); c.stroke();
    c.fillStyle = hull; c.beginPath(); c.ellipse(0, 2, 44, 22, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(120,58,26,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(-20, 2, 5, 19.5, 0, -1.57, 1.57); c.stroke();
    for (const [px, r] of [[22, 10], [-3, 7.5]]) { c.fillStyle = '#7f909a'; c.beginPath(); c.arc(px, -1, r + 3, 0, 7); c.fill(); c.fillStyle = '#123f52'; c.beginPath(); c.arc(px, -1, r, 0, 7); c.fill(); c.fillStyle = '#aef4ec'; c.beginPath(); c.arc(px - r * 0.3, -1 - r * 0.35, r * 0.35, 0, 7); c.fill(); }
    c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(39, 9, 4.5, 0, 7); c.fill(); c.restore();
  }
  let art;
  define('parallax-layers', {
    h: 2 * (28 + TALL), fidelity: 'live-sim', params: [range('far', 'Ruins', 0.15), range('mid', 'Rocks', 0.4), range('near', 'Seaweed', 0.8, 1.2), { k: 'seam', label: 'Edges match', type: 'bool', v: true }],
    tip: 'Move the pointer left or right to steer', hint: 'Move the pointer left or right to steer. Give the ruins the same speed as the seaweed and the distance is gone. Then turn off Edges match to see the picture break where it repeats.',
    init: () => ({ t: 0, cam: 0, v: 110, face: 1 }),
    update(S, dt, Q, I) { const want = I.mouse.inside ? (I.mouse.x - 320) * 0.8 : 110; S.v += (want - S.v) * Math.min(1, dt * 4); if (Math.abs(S.v) > 8) S.face = S.v < 0 ? -1 : 1; S.t += dt; S.cam += S.v * dt; },
    draw(ctx, S, Q, _, h) {
      art ||= { far: strip(ruins), mid: strip(rocks), near: strip(kelp), bed: strip(bed) };
      const even = Math.abs(Q.far - Q.mid) < 0.03 && Math.abs(Q.mid - Q.near) < 0.03, ordered = Q.far <= Q.mid && Q.mid <= Q.near;
      U.clear(ctx, h);
      U.lanes(ctx, h, [
        { label: 'everything moves together', good: false, verdict: 'one flat picture', caption: 'the ruins slide past as fast as the sand' },
        { label: 'far things move slower', good: Q.seam && ordered && !even, verdict: !Q.seam ? 'the picture breaks where it repeats' : even ? 'one speed for all: flat again' : !ordered ? 'something far overtakes something near' : `ruins at ${Math.round(Q.far * 100)}%, rocks at ${Math.round(Q.mid * 100)}%`, caption: 'each picture has its own speed, and the eye reads it as distance' },
      ], (c, w, _h, i) => {
        c.save(); c.translate(0, 28); c.fillStyle = fade(c, '#a4ead0', '#3f9db0'); c.fillRect(0, 0, w, TALL); for (let k = 0; k < 5; k++) { const x = 60 + k * 130 + Math.sin(S.t * 0.3 + k) * 14, g = c.createLinearGradient(0, 0, 0, TALL); g.addColorStop(0, 'rgba(240,255,220,0.34)'); g.addColorStop(1, 'rgba(240,255,220,0)'); shape(c, [[x, 0], [x + 30 + k * 4, 0], [x - 24 + k * 4, TALL], [x - 84, TALL]], g); }
        const period = i && !Q.seam ? CUT : TILE, lay = (cv, f) => { for (let x = -Math.round(wrap(S.cam * f, period) * 2) / 2; x < w; x += period) c.drawImage(cv, 0, 0, period * 2, TALL * 2, x, 0, period, TALL); };
        lay(art.far, i ? Q.far : 1); lay(art.mid, i ? Q.mid : 1); lay(art.near, i ? Q.near : 1); for (let x = -Math.round(wrap(S.cam, TILE) * 2) / 2; x < w; x += TILE) c.drawImage(art.bed, x, 0, TILE, TALL);
        const y = 84 + Math.sin(S.t * 1.1) * 5; c.fillStyle = 'rgba(70,44,30,0.28)'; c.beginPath(); c.ellipse(270, TALL - FLOOR + 9, 44, 4, 0, 0, 7); c.fill(); submarine(c, 270, y, S.face, S.t);
        for (let k = 0; k < 9; k++) { const a = (S.t * 0.5 + k / 9) % 1, bx = 270 - S.face * 52 - S.v * a * 0.9, by = y - a * 62 + Math.sin(k * 3 + S.t * 3) * 3; c.strokeStyle = `rgba(232,255,244,${0.85 * (1 - a)})`; c.lineWidth = 1.3; c.beginPath(); c.arc(bx, by, 1.6 + (k % 3) * 1.3, 0, 7); c.stroke(); } c.restore();
      });
    },
  });
})();
