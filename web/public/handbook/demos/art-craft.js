// Demos for the lessons on style, finish and judgment.
// needs: artkit
(() => {
  const { U, Kit, define, range, toggle, select } = ArtKit, { clamp, lerp, css, INK } = U;
  const paper = (c, W, h, col = [0.94, 0.018, 85]) => { c.fillStyle = css(col); c.fillRect(0, 0, W, h); };
  const low = (c, x, y, w, h, n, fn) => { const s = U.surface(n, Math.round((n * h) / w)), q = s.getContext('2d', { willReadFrequently: true }); fn(q, s.width, s.height); c.imageSmoothingEnabled = false; c.drawImage(s, x, y, w, h); c.imageSmoothingEnabled = true; return s; };

  define('pixel-clusters', {
    hint: 'Switch between directional and pillow shading. Same colors, same outline. Then look at the curve and find its dent.',
    h: 340, params: [select('m', 'Shading', [['pillow', 'Pillow'], ['light', 'Directional']]), toggle('l', 'Mark the dent')],
    note: (P) => `${P.m === 'pillow' ? 'Pillow: the shade follows the outline and the light comes from nowhere. It is a cushion.' : 'Directional: the clusters follow a light at the upper left. It is a ball.'} Right: the upper curve has step lengths that jump about, the lower one changes evenly.`,
    draw(c, S, P, W, h) { paper(c, W, h, [0.3, 0.03, 265]); Kit.orb(c, 34, 42, 256, 32, Kit.ramp(28, 6, { shift: 50, C: 0.15 }), P.m); const px = 12, run = (steps, y0) => { let x = 0, y = 0; steps.forEach((n, i) => { const bad = P.l && y0 < 100 && (i === 2 || i === 4); c.fillStyle = bad ? INK.mark : css([0.92, 0.04, 90]); for (let k = 0; k < n; k++) c.fillRect(350 + (x + k) * px, y0 + y * px, px - 1, px - 1); x += n; y++; }); }; run([7, 4, 1, 4, 1, 2, 1, 1], 44); run([7, 4, 3, 2, 2, 1, 1, 1], 206); U.text(c, 'dented', 350, 168, { size: 14, w: 600 }); U.text(c, 'clean', 350, 330, { size: 14, w: 600 }); } });
})();
