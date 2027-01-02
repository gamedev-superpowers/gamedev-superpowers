// The screen after a boss fight: damage by weapon, cleaned up one decision at a time.
// needs: lettering
(() => {
  const { U } = ArtKit, { css, lerp } = U, { put, box, slide, flag, SANS } = Faces, W = 640, H = 410;
  const DATA = [['Spear', 720], ['Bombs', 960], ['Bow', 1840], ['Fists', 180], ['Sword', 1190], ['Shield', 410]], TOTAL = DATA.reduce((n, d) => n + d[1], 0);
  const INK = css([0.95, 0.02, 200]), SOFT = css([0.72, 0.03, 220]), HOT = css([0.83, 0.17, 120]), DULL = css([0.46, 0.035, 225]), PAGE = [[0, css([0.25, 0.055, 225])], [1, css([0.18, 0.045, 245])]];
  const GLYPH = { // on a grid of 24
    Bow: (c) => { c.moveTo(-6, -10); c.quadraticCurveTo(12, 0, -6, 10); c.lineTo(-6, -10); c.moveTo(-10, 0); c.lineTo(10, 0); c.moveTo(6, -3.5); c.lineTo(10, 0); c.lineTo(6, 3.5); }, Sword: (c) => { c.moveTo(9, -9); c.lineTo(-4, 4); c.moveTo(-8, 0); c.lineTo(0, 8); c.moveTo(-5, 5); c.lineTo(-9, 9); }, Bombs: (c) => { c.arc(-1, 3, 7, 0, 7); c.moveTo(4, -2); c.lineTo(8, -7); c.moveTo(8, -10); c.lineTo(11, -7); },
    Spear: (c) => { c.moveTo(-9, 9); c.lineTo(4, -4); c.moveTo(9, -9); c.lineTo(1, -6); c.lineTo(6, -1); c.closePath(); }, Shield: (c) => { c.moveTo(0, -9); c.lineTo(8, -6); c.lineTo(8, 1); c.quadraticCurveTo(7, 7, 0, 10); c.quadraticCurveTo(-7, 7, -8, 1); c.lineTo(-8, -6); c.closePath(); }, Fists: (c) => { c.roundRect(-8, -5, 15, 12, 4); c.moveTo(-3, -5); c.lineTo(-3, 1); c.moveTo(2, -5); c.lineTo(2, 1); },
  };
  const glyph = (c, n, x, y, col) => { c.save(); c.translate(x, y); c.beginPath(); GLYPH[n](c); c.strokeStyle = col; c.lineWidth = 2; c.lineCap = c.lineJoin = 'round'; c.stroke(); c.restore(); };
  const SAY = ['The default: a box, a grid, gradients, a legend and tilted labels. Which weapon won? You have to look it up.', 'Box, grid and gradients are gone. No information was lost.', 'Sorted by size. The order is now part of the message.', 'Names and numbers sit on the bars. Axis and legend have no job left, and no label is tilted.', 'One color for the bar that matters. The eye goes there first.', 'The title says what was found, so the player knows what to do in the next run.'];
  Demo.define('chart-design', {
    h: H, hint: 'Move through the six steps and notice that the answer arrives sooner each time, while ink disappears. Then cut the axis: the numbers stay true and the picture starts to lie.',
    params: [slide('s', 'Step', 1, 1, 6, 1), flag('cut', 'Start the axis at 900')],
    init: () => ({}), update() {},
    draw(c, S, P) {
      const s = P.s, from = P.cut ? 900 : 0, max = 2000, len = (v, room) => Math.max(0, (v - from) / (max - from)) * room, data = s >= 3 ? [...DATA].sort((a, b) => b[1] - a[1]) : DATA, share = Math.round((DATA[2][1] / TOTAL) * 100);
      c.fillStyle = U.grad(c, 0, 0, 0, H, PAGE); c.fillRect(0, 0, W, H);
      if (s < 6) put(c, 'Damage by weapon', s < 2 ? W / 2 : 34, 42, `650 18px ${SANS}`, INK, s < 2 ? 'center' : 'left');
      else { put(c, 'Your bow did a third of the work', 34, 48, `750 27px ${SANS}`, INK); put(c, `${share}% of ${TOTAL.toLocaleString('en-US')} damage to the Marsh King`, 34, 74, `500 14.5px ${SANS}`, SOFT); }
      if (s < 4) {
        const x = 82, y = 66, w = 420, h = 262, bw = w / 6;
        if (s < 2) { c.fillStyle = css([0.33, 0.04, 235]); c.fillRect(x, y, w, h); for (let i = 0; i <= 16; i++) U.line(c, x, y + (i * h) / 16, x + w, y + (i * h) / 16, css([0.56, 0.03, 230]), 1); for (let i = 0; i <= 12; i++) U.line(c, x + (i * w) / 12, y, x + (i * w) / 12, y + h, css([0.56, 0.03, 230]), 1); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(x, y, w, h); }
        for (let i = 0; i <= 4; i++) put(c, Math.round(lerp(from, max, i / 4)).toLocaleString('en-US'), x - 9, y + h - (i * h) / 4 + 4, `500 12.5px ${SANS}`, SOFT, 'right');
        data.forEach(([n, v]) => { const k = DATA.findIndex((d) => d[0] === n), i = data.findIndex((d) => d[0] === n), hue = [25, 85, 140, 200, 265, 330][k], X = x + i * bw + bw * 0.16, b = len(v, h); c.save(); if (s < 2) Faces.cast(c, 'rgba(0,0,0,.6)', 7, 2, 4); c.fillStyle = s < 2 ? U.grad(c, X, 0, X + bw * 0.68, 0, [[0, css([0.88, 0.14, hue])], [1, css([0.52, 0.2, hue])]]) : css([0.7, 0.14, hue]); c.fillRect(X, y + h - b, bw * 0.68, b); c.restore();
          if (s < 2) { c.save(); c.translate(X + bw * 0.42, y + h + 12); c.rotate(-0.75); put(c, n, 0, 6, `500 12.5px ${SANS}`, INK, 'right'); c.restore(); } else put(c, n, X + bw * 0.34, y + h + 21, `550 13.5px ${SANS}`, INK, 'center');
          box(c, 524, 92 + k * 27, 15, 15, 2, css([0.7, 0.16, hue])); put(c, n, 547, 104.5 + k * 27, `500 13.5px ${SANS}`, INK); });
      } else data.forEach(([n, v], i) => { const top = s < 6 ? 72 : 98, y = top + i * 50, hot = s >= 5 && i === 0, x = 132, b = len(v, 452), col = s < 5 ? css([0.66, 0.12, 225]) : hot ? HOT : DULL; glyph(c, n, 46, y + 17, hot ? HOT : SOFT); put(c, n, 68, y + 22.5, `${hot ? 750 : 550} 15.5px ${SANS}`, hot ? HOT : INK); box(c, x, y, b, 34, 3, col); const t = v.toLocaleString('en-US'), inside = b > 74; put(c, t, inside ? x + b - 11 : x + b + 10, y + 22.5, `700 15px ${SANS}`, inside && hot ? css([0.2, 0.06, 130]) : inside && s < 5 ? css([0.16, 0.05, 240]) : INK, inside ? 'right' : 'left'); });
      if (P.cut) { const t = `The axis starts at 900, so the bow bar is ${((1840 - 900) / (1190 - 900)).toFixed(1)} times the sword bar. The real number is ${(1840 / 1190).toFixed(1)}.`; Demo.U.captions = [{ color: Demo.U.C.bad, caption: t }]; } else Demo.U.captions = [{ caption: `${s}. ${SAY[s - 1]}` }];
    },
  });
})();
