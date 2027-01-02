// needs: artkit
// A potion that should match the concept art. The shelves show what each of the three dimensions does alone.
(() => {
  const { U, define, range } = ArtKit, { css, clamp, circle, grad, radial, poly } = U;
  const H = 360, GOAL = [0.57, 0.065, 20], CMAX = 0.28;
  const real = (q) => { const o = U.toOk(...U.rgb(...q)); return o.C > q[1] - 0.012; }; // does the screen have it?
  const gap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

  function flask(c, x, y, s, q, big) {
    const body = () => { c.beginPath(); c.moveTo(x - s * 0.17, y - s * 0.98); c.lineTo(x - s * 0.17, y - s * 0.72); c.bezierCurveTo(x - s * 0.62, y - s * 0.56, x - s * 0.58, y, x - s * 0.26, y); c.lineTo(x + s * 0.26, y); c.bezierCurveTo(x + s * 0.58, y, x + s * 0.62, y - s * 0.56, x + s * 0.17, y - s * 0.72); c.lineTo(x + s * 0.17, y - s * 0.98); c.closePath(); };
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + s * 0.05, y, s * 0.46, s * 0.06, 0, 0, 7); c.fill();
    body(); c.fillStyle = q ? 'rgba(225,232,238,.16)' : 'rgba(225,232,238,.07)'; c.fill();
    if (q) {
      c.save(); body(); c.clip(); const top = y - s * 0.56; c.fillStyle = css(q); c.fillRect(x - s, top, s * 2, s);
      if (big) { const [L, C, h] = q; c.fillStyle = grad(c, x - s * 0.5, 0, x + s * 0.5, 0, [[0, css([L * 0.8, C, h], 0.75)], [0.22, css([L * 0.8, C, h], 0)], [0.74, css([L * 0.75, C, h], 0)], [1, css([L * 0.75, C, h], 0.8)]]); c.fillRect(x - s, top, s * 2, s); c.fillStyle = css([clamp(L + 0.1), C * 0.9, h]); c.beginPath(); c.ellipse(x, top, s * 0.43, s * 0.055, 0, 0, 7); c.fill(); for (const [a, b, r] of [[-0.14, 0.2, 0.03], [0.1, 0.36, 0.022], [0.2, 0.14, 0.034], [-0.02, 0.44, 0.016]]) circle(c, x + a * s, y - b * s, r * s, css([clamp(L + 0.09), C, h])); }
      c.restore();
    }
    body(); c.strokeStyle = q ? 'rgba(235,240,245,.62)' : 'rgba(235,240,245,.3)'; c.lineWidth = big ? 2.4 : 1.3; if (!q) c.setLineDash([3, 3]); c.stroke(); c.setLineDash([]);
    if (q) { c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = s * 0.045; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - s * 0.3, s * 0.36, Math.PI * 1.02, Math.PI * 1.28); c.stroke(); }
    c.fillStyle = q ? '#a77b50' : '#6b6157'; c.beginPath(); c.roundRect(x - s * 0.15, y - s * 1.12, s * 0.3, s * 0.2, s * 0.04); c.fill();
  }

  define('hue-value-chroma', {
    hint: 'Your potion should match the concept on the left. One of its three dimensions is wrong. Each shelf changes only one: find the shelf that leads to the concept. An empty bottle is a color that no screen can show.',
    h: H, params: [range('h', 'Hue', 20, 0, 360, 1, '°'), range('l', 'Value', 0.57, 0.1, 0.98), range('c', 'Chroma', 0.15, 0, CMAX, 0.005)],
    note: (P) => {
      const off = []; if (gap(P.h, GOAL[2]) > 14 && P.c > 0.02) off.push('the hue is off'); if (Math.abs(P.l - GOAL[0]) > 0.045) off.push(P.l > GOAL[0] ? 'it is too light' : 'it is too dark'); if (Math.abs(P.c - GOAL[1]) > 0.025) off.push(P.c > GOAL[1] ? 'it is too vivid' : 'it is too gray');
      if (!real([P.l, P.c, P.h])) return 'No screen has a color that vivid at this value and hue. You see the closest one it can do.';
      if (!off.length) return 'It matches. You said which dimension was wrong, and changed only that one.';
      return P.h > 30 && P.h < 85 && P.l < 0.5 && P.c > 0.04 ? `Dark orange is what we call brown. Against the concept, ${off.join(' and ')}.` : `Against the concept, ${off.join(' and ')}.`;
    },
    draw(c, S, P, W) {
      c.translate(0, -32);
      // A neutral workshop, so that nothing tints the judgment.
      c.fillStyle = grad(c, 0, 0, 0, 392, [[0, '#2d2c2e'], [1, '#232224']]); c.fillRect(0, 0, W, 392); c.fillStyle = radial(c, 142, 130, 210, [[0, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, 0, 300, 300);
      c.fillStyle = '#545052'; c.fillRect(0, 292, 290, 12); c.fillStyle = '#3c393b'; c.fillRect(0, 304, 290, 88); c.fillStyle = '#2f2d2f'; for (const x of [70, 148, 222]) c.fillRect(x, 304, 2, 88);
      poly(c, [[16, 96], [134, 90], [138, 280], [22, 284]], '#d9d4cb'); circle(c, 76, 98, 5, '#8a8580'); // the sheet of concept art
      c.save(); c.globalAlpha = 1; flask(c, 78, 256, 104, GOAL, true); c.restore(); flask(c, 214, 293, 126, [P.l, P.c, P.h], true);
      U.text(c, 'concept', 78, 334, { align: 'center', size: 16, w: 600 }); U.text(c, 'yours', 214, 334, { align: 'center', size: 16, w: 600 });
      const n = 8, x0 = 326, step = 39;
      [['Hue', (t) => [P.l, P.c, t * 360], P.h / 360, 0.96], ['Value', (t) => [0.1 + t * 0.88, P.c, P.h], (P.l - 0.1) / 0.88, 1], ['Chroma', (t) => [P.l, t * CMAX, P.h], P.c / CMAX, 1]].forEach(([name, f, now], j) => {
        const y = 108 + j * 122; c.fillStyle = '#575355'; c.fillRect(300, y, 330, 8); c.fillStyle = '#3a3739'; c.fillRect(300, y + 8, 330, 4);
        for (let i = 0; i < n; i++) { const q = f(i / (n - 1)); flask(c, x0 + i * step, y, 38, real(q) ? q : null); }
        U.text(c, name, 302, y - 54, { size: 15, w: 700 }); const mx = x0 + clamp(now) * (n - 1) * step; poly(c, [[mx, y + 11], [mx - 8, y + 24], [mx + 8, y + 24]], '#fff');
      });
    },
  });
})();
