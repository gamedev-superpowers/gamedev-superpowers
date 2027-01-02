// needs: artkit
// Eight players, one lightness setting. The same slime is filled once from HSL and once from OKLCH.
(() => {
  const { U, define, range, toggle } = ArtKit, { css, INK } = U;
  const N = 8, ROW = 168;
  const HUES = Array.from({ length: N }, (_, i) => (i * 360) / N);
  const hsl = (h, s, l) => [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); });

  function slime(c, x, y, s, rgb, i) {
    const { L, C, h } = U.toOk(...rgb), body = `rgb(${rgb})`, lean = (i % 3 - 1) * 2, tall = s * (0.82 + (i % 2) * 0.1);
    c.fillStyle = 'rgba(0,0,0,.34)'; c.beginPath(); c.ellipse(x, y + 1, s * 0.56, s * 0.1, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x - s * 0.5, y); c.bezierCurveTo(x - s * 0.56, y - tall * 0.5, x - s * 0.34 + lean, y - tall, x + lean, y - tall); c.bezierCurveTo(x + s * 0.34 + lean, y - tall, x + s * 0.56, y - tall * 0.5, x + s * 0.5, y); c.quadraticCurveTo(x, y + s * 0.13, x - s * 0.5, y); c.closePath();
    c.save(); c.fillStyle = body; c.fill(); c.clip();
    // The shading is a thin glaze at the edges, so most of the body stays exactly the color under test.
    c.fillStyle = U.grad(c, 0, y - s * 0.24, 0, y + s * 0.08, [[0, css([L * 0.72, C * 0.9, h], 0)], [1, css([L * 0.72, C * 0.9, h], 0.75)]]); c.fillRect(x - s, y - s * 0.3, s * 2, s * 0.5);
    c.restore();
    c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(x - s * 0.2 + lean, y - tall * 0.79, s * 0.1, s * 0.045, -0.6, 0, 7); c.fill();
    for (const k of [-1, 1]) { U.circle(c, x + k * s * 0.15 + lean * 0.6, y - tall * 0.48, s * 0.062, '#161418'); U.circle(c, x + k * s * 0.15 + lean * 0.6 - 1.2, y - tall * 0.48 - 1.6, s * 0.02, '#fff'); }
    c.strokeStyle = '#161418'; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath(); c.arc(x + lean * 0.5, y - tall * 0.4, s * 0.07, 0.25, Math.PI - 0.25); c.stroke();
  }

  define('perceptual-color-spaces', {
    hint: 'Eight players get a color from code. Every color in a row has the same lightness number. Look for the slimes that glow and the ones that sink, and try to read each white name. Then switch on grayscale: a fair row turns into one gray.',
    h: 366, params: [toggle('g', 'Grayscale'), range('l', 'Lightness in the code', 0.62, 0.45, 0.8)],
    note: (P) => P.g ? 'In gray, the HSL row falls apart into bright and dark players. The OKLCH row is one even gray.' : 'Same number in the code. In the HSL row the light greens shine, blue and violet sink, and white names are hard to read on the light ones.',
    draw(c, S, P, W, h) {
      const rows = [
        { name: 'HSL', col: (x) => hsl(x, 0.9, P.l * 0.8) },
        { name: 'OKLCH', col: (x) => U.rgb(P.l, 0.12, x + 25) },
      ];
      c.fillStyle = '#242329'; c.fillRect(0, 0, W, h);
      rows.forEach((r, j) => {
        const y = j * (ROW + 15), floor = y + 128;
        c.fillStyle = U.grad(c, 0, y, 0, floor, [[0, '#35343c'], [1, '#48464f']]); c.fillRect(0, y, W, 128);
        for (let i = 0; i < N; i++) { c.fillStyle = U.radial(c, 44 + i * 78.9, floor, 62, [[0, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(i * 78.9, y + 30, 90, 98); }
        c.fillStyle = '#5b5963'; c.fillRect(0, floor - 12, W, 15); c.fillStyle = '#2c2b32'; c.fillRect(0, floor + 3, W, ROW + 15 - 131);
        const cols = HUES.map(r.col), Ls = cols.map((q) => U.toOk(...q).L);
        cols.forEach((q, i) => {
          const x = 44 + i * 78.9; slime(c, x, floor - 3, 56, q, i);
          c.fillStyle = `rgb(${q})`; c.beginPath(); c.roundRect(x - 32, floor + 10, 64, 21, 5); c.fill();
          U.text(c, ['Ruby', 'Honey', 'Fern', 'Moss', 'Tide', 'Ink', 'Plum', 'Rose'][i], x, floor + 25.5, { align: 'center', size: 13.5, w: 700, color: '#fff' });
        });
        if (P.g) U.filter(c, 0, y + 30, W, ROW - 32, U.grey);
        U.text(c, r.name, 14, y + 21, { size: 16, w: 700 }); if (!Demo.U.phone) U.text(c, 'same lightness for all eight', r.name === 'HSL' ? 54 : 78, y + 21, { size: 13, color: INK.mute });
        const spread = Math.max(...Ls) - Math.min(...Ls);
        U.text(c, `as the eye sees it: ${spread < 0.015 ? 'all equal' : `${Math.round(Math.min(...Ls) * 100)} to ${Math.round(Math.max(...Ls) * 100)}`}`, W - 14, y + 21, { align: 'right', size: 13.5, w: 600, color: spread < 0.015 ? INK.good : INK.bad });
      });
    },
  });
})();
