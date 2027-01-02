// Three title screens. Picture and words stay, only the typeface changes.
// needs: lettering
(() => {
  const { U } = ArtKit, { css, clamp } = U, { put, still, pick, SANS, PIXEL } = Faces, pair = Demo.U.pair;
  Faces.use('Cinzel', 'Alegreya', 'Anton', 'Fredoka', 'Chakra Petch');
  const H = 430, TALL = H - 56, WIDE = 320, store = {};
  // voice: the two adjectives most people would write down for it
  const VOICES = {
    'Roman capitals': { font: (s) => `700 ${s}px Cinzel`, says: 'old and solemn', caps: true },
    'Book serif': { font: (s) => `600 ${s}px Alegreya`, says: 'literary and quiet' },
    'Heavy condensed': { font: (s) => `400 ${s}px Anton`, says: 'loud and urgent', caps: true },
    'Round and soft': { font: (s) => `600 ${s}px Fredoka`, says: 'friendly and soft' },
    'Squared tech': { font: (s) => `600 ${s}px "Chakra Petch"`, says: 'technical and cool', caps: true },
    'Pixel machine': { font: (s) => `400 ${s}px ${PIXEL}`, says: 'mechanical and retro' },
  };
  const tree = (c, x, y, s, a, n, col, r) => { const x2 = x + Math.cos(a) * s, y2 = y + Math.sin(a) * s; U.line(c, x, y, x2, y2, col, Math.max(0.8, n * 1.15)); if (n > 0) for (const d of [-1, 1]) tree(c, x2, y2, s * (0.66 + r() * 0.14), a + d * (0.28 + r() * 0.34), n - 1, col, r); };

  function ward(c) { // an empty hospital on a hill, one window lit
    c.fillStyle = U.grad(c, 0, 0, 0, 340, [[0, css([0.17, 0.035, 215])], [0.55, css([0.4, 0.05, 190])], [1, css([0.66, 0.055, 160])]]); c.fillRect(0, 0, WIDE, TALL);
    c.fillStyle = U.radial(c, 226, 196, 150, [[0, css([0.86, 0.06, 130], 0.75)], [0.35, css([0.72, 0.06, 150], 0.3)], [1, css([0.5, 0.05, 180], 0)]]); c.fillRect(0, 0, WIDE, TALL);
    U.circle(c, 226, 196, 42, css([0.9, 0.05, 115]));
    const far = css([0.47, 0.05, 185]); U.spline(c, [[-20, 300], [40, 262], [110, 276], [190, 250], [270, 270], [350, 246], [350, 380], [-20, 380]], { fill: far });
    const ink = css([0.15, 0.03, 220]), lit = css([0.15, 0.03, 220]), b = (x, y, w, h) => { c.fillStyle = lit; c.fillRect(x, y, w, h); };
    U.spline(c, [[-30, 340], [70, 312], [170, 286], [260, 290], [350, 318], [350, 390], [-30, 390]], { fill: ink });
    b(132, 206, 130, 90); b(166, 176, 44, 50); U.poly(c, [[160, 178], [188, 146], [216, 178]], ink); b(186, 128, 4, 24); b(180, 134, 16, 4); U.poly(c, [[126, 208], [138, 192], [256, 192], [268, 208]], ink); b(242, 176, 10, 22);
    c.fillStyle = css([0.27, 0.04, 210]); for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) c.fillRect(141 + i * 17, 216 + j * 28, 8, 16);
    c.fillStyle = css([0.9, 0.15, 88]); c.fillRect(192, 244, 8, 16); c.fillStyle = U.radial(c, 196, 252, 34, [[0, css([0.9, 0.15, 88], 0.55)], [1, css([0.9, 0.15, 88], 0)]]); c.fillRect(160, 216, 72, 72);
    const r = U.rng(11); tree(c, 44, 346, 48, -1.5, 6, css([0.1, 0.025, 225]), r); tree(c, 300, 352, 36, -1.68, 5, css([0.1, 0.025, 225]), r);
    for (let i = 0; i < 5; i++) { c.fillStyle = U.grad(c, 0, 300 + i * 12, 0, 340 + i * 12, [[0, css([0.7, 0.04, 165], 0)], [0.5, css([0.7, 0.04, 165], 0.13)], [1, css([0.7, 0.04, 165], 0)]]); c.beginPath(); c.ellipse(60 + i * 62, 322 + i * 8, 150, 15, 0, 0, 7); c.fill(); }
    c.fillStyle = css([0.1, 0.025, 225]); U.spline(c, [[-20, 352], [90, 340], [210, 350], [340, 338], [340, 400], [-20, 400]], { fill: css([0.1, 0.025, 225]) });
  }
  function farm(c) { // a turnip in the morning, far too big for its field
    c.fillStyle = U.grad(c, 0, 0, 0, 250, [[0, css([0.82, 0.08, 215])], [1, css([0.96, 0.05, 95])]]); c.fillRect(0, 0, WIDE, TALL);
    U.circle(c, 64, 176, 24, css([0.97, 0.09, 98]));
    for (const [x, y, s] of [[250, 150, 1], [120, 196, 0.6]]) { c.fillStyle = css([0.99, 0.012, 90]); c.beginPath(); c.ellipse(x, y, 38 * s, 11 * s, 0, 0, 7); c.ellipse(x - 14 * s, y - 9 * s, 17 * s, 13 * s, 0, 0, 7); c.ellipse(x + 11 * s, y - 7 * s, 14 * s, 11 * s, 0, 0, 7); c.fill(); }
    U.spline(c, [[-20, 262], [60, 226], [150, 246], [240, 216], [340, 240], [340, 390], [-20, 390]], { fill: css([0.83, 0.12, 135]) });
    U.spline(c, [[-20, 300], [80, 268], [200, 284], [340, 262], [340, 390], [-20, 390]], { fill: css([0.74, 0.14, 138]) });
    for (let i = -7; i < 14; i++) { const x = 160 + (i - 3) * 9, X = 160 + (i - 3) * 46; U.poly(c, [[x, 290], [x + 4, 290], [X + 22, 380], [X, 380]], css([0.56, 0.09, 55])); }
    const bx = 262, by = 262; U.poly(c, [[bx - 26, by], [bx - 26, by - 30], [bx, by - 50], [bx + 26, by - 30], [bx + 26, by]], css([0.62, 0.17, 30])); U.poly(c, [[bx - 31, by - 27], [bx, by - 56], [bx + 31, by - 27], [bx + 25, by - 25], [bx, by - 47], [bx - 25, by - 25]], css([0.97, 0.02, 90])); c.fillStyle = css([0.42, 0.11, 30]); c.fillRect(bx - 9, by - 22, 18, 22);
    const tx = 134, ty = 306, leaf = (a, l, col) => { c.save(); c.translate(tx, ty - 44); c.rotate(a); U.spline(c, [[0, 4], [-12, -l * 0.5], [0, -l], [12, -l * 0.5]], { fill: col, tension: 0.9 }); c.restore(); };
    c.fillStyle = css([0.5, 0.1, 140], 0.35); c.beginPath(); c.ellipse(tx, ty + 44, 62, 9, 0, 0, 7); c.fill();
    leaf(-0.75, 62, css([0.6, 0.15, 140])); leaf(0.7, 66, css([0.6, 0.15, 140])); leaf(-0.28, 78, css([0.68, 0.16, 136])); leaf(0.26, 74, css([0.72, 0.16, 132]));
    const body = [[tx, ty - 50], [tx + 46, ty - 36], [tx + 56, ty], [tx + 32, ty + 34], [tx + 3, ty + 58], [tx - 32, ty + 34], [tx - 56, ty], [tx - 46, ty - 36]]; U.spline(c, body, { fill: css([0.97, 0.02, 90]) });
    c.save(); c.beginPath(); U.spline(c, body, { fill: css([0.97, 0.02, 90]) }); c.clip(); U.spline(c, [[tx - 70, ty - 60], [tx + 70, ty - 60], [tx + 70, ty + 2], [tx + 24, ty - 8], [tx - 20, ty + 6], [tx - 70, ty - 6]], { fill: css([0.66, 0.16, 345]) }); c.fillStyle = css([0.8, 0.06, 20], 0.5); c.beginPath(); c.ellipse(tx + 44, ty + 20, 26, 60, 0.3, 0, 7); c.fill(); c.restore();
    for (const d of [-1, 1]) { U.circle(c, tx + d * 17, ty + 6, 4.4, '#3b2430'); U.circle(c, tx + d * 17 - 1.4, ty + 4.4, 1.5, '#fff'); U.circle(c, tx + d * 29, ty + 15, 6, css([0.8, 0.12, 15], 0.7)); } c.strokeStyle = '#3b2430'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.arc(tx, ty + 9, 8, 0.25, Math.PI - 0.25); c.stroke();
  }
  function raid(c) { // the last second of a prison break
    c.fillStyle = css([0.62, 0.21, 35]); c.fillRect(0, 0, WIDE, TALL);
    c.save(); c.translate(196, 262); for (let i = 0; i < 16; i++) { c.rotate(Math.PI / 8); U.poly(c, [[0, 0], [520, -50], [520, 50]], css([0.72, 0.19, 50], i % 2 ? 1 : 0)); } c.restore();
    const ink = css([0.19, 0.05, 20]), wall = css([0.3, 0.08, 22]);
    U.poly(c, [[0, 236], [110, 252], [110, 380], [0, 380]], wall); U.poly(c, [[320, 210], [256, 246], [256, 380], [320, 380]], wall); for (let i = 0; i < 4; i++) { U.line(c, 0, 262 + i * 30, 110, 272 + i * 27, ink, 2); U.line(c, 320, 240 + i * 34, 256, 268 + i * 28, ink, 2); }
    U.poly(c, [[0, 352], [320, 346], [320, 390], [0, 390]], ink); for (const [x, y, s, a] of [[120, 300, 9, 0.4], [136, 332, 13, 1.1], [246, 300, 8, 0.2], [232, 226, 6, 0.9], [150, 236, 7, 0.5], [262, 336, 12, 0.8]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = ink; c.fillRect(-s, -s * 0.7, s * 2, s * 1.4); c.restore(); }
    ArtKit.Kit.figure(c, 186, 356, 168, 'run', { fill: ink, mass: 1.15 }); c.strokeStyle = css([0.95, 0.1, 95]); c.lineWidth = 3; for (let i = 0; i < 4; i++) U.line(c, 24 + i * 13, 286 + i * 15, 92 + i * 10, 284 + i * 15, css([0.95, 0.1, 95]), 2.6);
  }
  const GAMES = {
    'Hollow Ward, horror': { title: ['Hollow', 'Ward'], paint: ward, wants: 'cold and old', wrong: 'Round and soft', fits: ['Roman capitals', 'Book serif'], ink: [0.95, 0.03, 120], menu: [0.95, 0.03, 120], glow: [0.13, 0.03, 220] },
    'Turnip Bay, farming': { title: ['Turnip', 'Bay'], paint: farm, wants: 'warm and silly', wrong: 'Heavy condensed', fits: ['Round and soft'], ink: [0.4, 0.13, 350], menu: [0.99, 0.02, 90], glow: [0.97, 0.04, 95], bar: [0.36, 0.11, 350] },
    'Jailbreak, action': { title: ['Jail', 'break'], paint: raid, wants: 'loud and urgent', wrong: 'Book serif', fits: ['Heavy condensed'], ink: [0.98, 0.04, 95], menu: [0.98, 0.04, 95], glow: [0.35, 0.12, 25] },
  };
  Demo.define('choosing-type', {
    asDrawn: true,
    h: H, hint: 'Two title screens with the same picture and the same words. Say two adjectives for the picture, then two for the letters. On the left they disagree. Try every voice on the right, then change the game: the one that was right becomes wrong.',
    params: [pick('game', 'Game', Object.keys(GAMES)), pick('voice', 'Voice on the right', Object.keys(VOICES))],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const g = GAMES[P.game], fits = g.fits.includes(P.voice);
      pair(ctx, H, [
        { label: g.wrong, good: false, verdict: `letters: ${VOICES[g.wrong].says}`, caption: `The picture says ${g.wants}. The letters say ${VOICES[g.wrong].says}.` },
        { label: P.voice, good: fits, verdict: `letters: ${VOICES[P.voice].says}`, caption: fits ? 'Picture and letters say the same thing.' : `The picture still says ${g.wants}. These letters talk about another game.` },
      ], (c, w, top, bottom, i) => {
        c.save(); c.translate(0, top);
        still(store, P.game, WIDE, TALL, c, g.paint);
        const v = VOICES[i ? P.voice : g.wrong], words = v.caps ? g.title.map((t) => t.toUpperCase()) : g.title;
        // The longest word sets the size, so every face gets the same room.
        c.font = v.font(100); const size = Math.min(78, (100 * 262) / Math.max(...words.map((t) => c.measureText(t).width)));
        const m = c.measureText(words[0]), rise = m.actualBoundingBoxAscent * (size / 100), step = Math.max(rise * 1.2, size * 0.86);
        c.save(); Faces.cast(c, css(g.glow, 0.5), 14, 2);
        words.forEach((t, k) => put(c, t, 24, 30 + rise + k * step, v.font(size), css(g.ink)));
        c.restore();
        if (g.bar) { c.fillStyle = css(g.bar, 0.88); c.fillRect(0, TALL - 46, w, 46); }
        ['Continue', 'New game', 'Quit'].forEach((t, k) => { const y = TALL - 22, x = [24, 136, 262][k]; put(c, t, x, y, v.font(17), css(g.menu, k ? 0.82 : 1)); if (!k) { c.fillStyle = css(g.menu); c.fillRect(x, y + 6, c.measureText(t).width, 2); } });
        c.restore();
      });
    },
  });
})();
