// A hotbar under a boss fight: six icons from six packs, and the same six drawn to shared rules.
// needs: lettering
(() => {
  const { U } = ArtKit, { css } = U, { box, flag, SANS, put } = Faces, { lanes, C } = Demo.U, H = 440, GRID = 48;
  const INK = '#fdf3dc', SLOT = 54;
  // Drawn on a grid of 48 units. big: a shape that fills its box looks larger than a round or pointed one, so it is drawn smaller.
  const ICONS = [
    { name: 'strike', k: 1, path: (c) => { c.moveTo(18, -19); c.lineTo(19, -10); c.lineTo(-5, 13); c.lineTo(-12, 6); c.lineTo(11, -18); c.closePath(); c.moveTo(-15, 2); c.lineTo(-1, 16); c.moveTo(-10, 11); c.lineTo(-18, 19); } },
    { name: 'fire', k: 1, path: (c) => { c.moveTo(1, -21); c.bezierCurveTo(3, -10, 15, -6, 15, 6); c.bezierCurveTo(15, 15, 8, 20, 0, 20); c.bezierCurveTo(-9, 20, -15, 14, -15, 6); c.bezierCurveTo(-15, 0, -11, -3, -9, -8); c.bezierCurveTo(-6, -5, -5, -3, -5, 0); c.bezierCurveTo(-1, -6, 2, -12, 1, -21); c.closePath(); } },
    { name: 'guard', k: 0.96, path: (c) => { c.moveTo(0, -20); c.lineTo(16, -14); c.lineTo(16, 0); c.bezierCurveTo(16, 11, 8, 17, 0, 21); c.bezierCurveTo(-8, 17, -16, 11, -16, 0); c.lineTo(-16, -14); c.closePath(); c.moveTo(0, -9); c.lineTo(0, 9); c.moveTo(-8, -2); c.lineTo(8, -2); } },
    { name: 'potion', k: 1, path: (c) => { c.moveTo(-6, -19); c.lineTo(6, -19); c.moveTo(-4, -19); c.lineTo(-4, -8); c.bezierCurveTo(-13, -4, -16, 2, -16, 7); c.bezierCurveTo(-16, 15, -9, 20, 0, 20); c.bezierCurveTo(9, 20, 16, 15, 16, 7); c.bezierCurveTo(16, 2, 13, -4, 4, -8); c.lineTo(4, -19); c.moveTo(-14, 6); c.lineTo(14, 6); } },
    { name: 'trap', k: 0.86, path: (c) => { c.rect(-19, -19, 38, 38); c.moveTo(-19, -6); c.lineTo(-10, 3); c.lineTo(0, -6); c.lineTo(10, 3); c.lineTo(19, -6); } },
    { name: 'freeze', k: 1.06, path: (c) => { for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + Math.PI / 2, x = Math.cos(a) * 20, y = Math.sin(a) * 20; c.moveTo(-x, -y); c.lineTo(x, y); for (const s of [-1, 1]) for (const d of [-0.62, 0.62]) { c.moveTo(s * x * 0.55, s * y * 0.55); c.lineTo(s * x * 0.55 + s * Math.cos(a + d) * 7.5, s * y * 0.55 + s * Math.sin(a + d) * 7.5); } } } },
  ];
  // What each pack did: stroke width in pixels, corner, size, filled or not, color.
  const PACKS = [
    { w: 1.2, join: 'miter', k: 0.74, fill: false, color: '#ffffff' }, { w: 4.6, join: 'round', k: 1.08, fill: false, color: '#ff8f3d' }, { w: 2.4, join: 'miter', k: 1.12, fill: true, color: '#7fb4ff' },
    { w: 1.6, join: 'round', k: 0.8, fill: false, color: '#ff8fc4' }, { w: 4, join: 'miter', k: 1.08, fill: false, color: '#ffe26b' }, { w: 1.1, join: 'round', k: 0.72, fill: false, color: '#b9fff0' },
  ];
  function icon(c, i, x, y, size, o, frame) {
    const it = ICONS[i], p = PACKS[i], k = (o.size ? it.k : p.k) * (size / GRID), w = (o.stroke ? 3 : p.w) * (size / GRID), join = o.corner ? 'round' : p.join, fill = o.style ? false : p.fill;
    if (frame) { c.lineWidth = 1.2; c.strokeStyle = C.accent; c.strokeRect(x - size * 0.42, y - size * 0.42, size * 0.84, size * 0.84); }
    c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); it.path(c); c.lineWidth = w / k; c.lineJoin = join; c.lineCap = join === 'round' ? 'round' : 'butt'; c.strokeStyle = c.fillStyle = o.style ? INK : p.color; if (fill) { c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1; } c.stroke(); c.restore();
  }
  Demo.define('icon-systems', {
    h: H, hint: 'Six skills, drawn at the size of a hotbar. Turn off one rule at a time in the lower bar and notice which one hurts most. The red box is the same for every icon: the snowflake may reach past it and the square trap stays inside, so that both look equally big.',
    params: [flag('stroke', 'Same line width', true), flag('corner', 'Same corners', true), flag('size', 'Same visual size', true), flag('style', 'Same style and color', true), flag('grid', 'Show the box')],
    init: () => ({ t: 0 }), update(S, dt) { S.t += dt; },
    draw(ctx, S, P) {
      const off = ['stroke', 'corner', 'size', 'style'].filter((k) => !P[k]), names = { stroke: 'line width', corner: 'corners', size: 'size', style: 'style' };
      Demo.U.clear(ctx, H);
      lanes(ctx, H, [
        { label: 'six icons from six packs', good: false, verdict: 'nothing shared', caption: 'Each icon is fine alone. Together they look borrowed.' },
        { label: 'one family', good: off.length === 0, verdict: off.length ? `${off.length} of 4 rules broken` : 'one line, one corner, one size', caption: off.length ? `Now every icon has its own ${off.map((k) => names[k]).join(' and ')}.` : 'The eye stops looking at the drawings and reads the skills.' },
      ], (c, w, h, i) => {
        const line = h - 84, t = S.t + i * 0.4; Demo.U.world(c, 0, 28, w, h - 40, { theme: 'cavern', line: line - 28, ground: true, seed: 3 });
        Demo.U.glow(c, 500, line - 40, 90, '#ff6a3d', 0.35); Demo.U.shadow(c, 500, line, 0, 76); Demo.U.hero(c, 500, line, { h: 92 + Math.sin(t * 2.2) * 2, kind: 'brute', color: '#e0705a', face: -1 });
        Demo.U.shadow(c, 150, line, 0, 24); Demo.U.hero(c, 150 + Math.sin(t * 1.3) * 10, line, { h: 42, color: C.info, run: t * 7, face: Math.cos(t * 1.3) > 0 ? 1 : -1 });
        const gap = 7, all = 6 * SLOT + 5 * gap, x0 = (w - all) / 2, y = h - 74; box(c, x0 - 9, y - 7, all + 18, SLOT + 14, 9, 'rgba(12,16,20,.8)');
        const o = i ? P : {}; for (let k = 0; k < 6; k++) { const x = x0 + k * (SLOT + gap); box(c, x, y, SLOT, SLOT, 7, css([0.3, 0.05, 235]), css([0.52, 0.06, 230]), 1.5); icon(c, k, x + SLOT / 2, y + SLOT / 2, 42, o, P.grid); }
      });
    },
  });
})();
