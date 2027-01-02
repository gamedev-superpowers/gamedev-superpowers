// A recipe card at the campfire. Left: gaps chosen one by one. Right: gaps from the list 8, 16, 24, 32, 40.
// needs: lettering
(() => {
  const { U } = ArtKit, { css } = U, { put, box, slide, flag, SANS } = Faces, pair = Demo.U.pair, H = 470;
  const INK = css([0.3, 0.05, 45]), SOFT = css([0.5, 0.05, 50]), PAPER = css([0.97, 0.025, 88]), OUT = css([0.55, 0.13, 155]), IN = css([0.66, 0.19, 38]);
  const mushroom = (c) => { U.spline(c, [[-4, 1], [-5, 11], [5, 11], [4, 1]], { fill: css([0.93, 0.03, 85]) }); U.spline(c, [[-13, 2], [-10, -8], [0, -13], [10, -8], [13, 2], [0, 4]], { fill: css([0.58, 0.19, 28]) }); for (const [x, y, r] of [[-5, -4, 2.2], [3, -8, 1.8], [7, -2, 1.7]]) U.circle(c, x, y, r, '#fff'); };
  const carrot = (c) => { c.save(); c.rotate(0.7); for (const a of [-0.5, 0, 0.5]) { c.save(); c.translate(0, -6); c.rotate(a); c.fillStyle = css([0.6, 0.14, 140]); c.beginPath(); c.ellipse(0, -6, 2.4, 7, 0, 0, 7); c.fill(); c.restore(); } U.spline(c, [[-6, -6], [0, -8], [6, -6], [1, 13], [-1, 13]], { fill: css([0.72, 0.18, 55]) }); U.line(c, -4, -1, 0, -1, css([0.6, 0.17, 48]), 1.4); U.line(c, 0, 4, 3, 4, css([0.6, 0.17, 48]), 1.4); c.restore(); };
  const fish = (c) => { U.poly(c, [[7, 0], [14, -8], [14, 8]], css([0.5, 0.1, 235])); U.spline(c, [[-13, 0], [-4, -8], [9, -1], [9, 1], [-4, 8]], { fill: css([0.64, 0.11, 225]) }); U.spline(c, [[-13, 1], [-4, 8], [8, 1], [-3, 3]], { fill: css([0.86, 0.05, 215]) }); U.circle(c, -7, -2, 1.7, '#1c2733'); };
  const heart = (c) => { c.fillStyle = css([0.62, 0.21, 22]); c.beginPath(); c.moveTo(0, 9); c.bezierCurveTo(-19, -3, -7, -15, 0, -5); c.bezierCurveTo(7, -15, 19, -3, 0, 9); c.fill(); };
  const sun = (c) => { for (let i = 0; i < 8; i++) { c.save(); c.rotate((i * Math.PI) / 4); U.line(c, 0, -8, 0, -11.5, css([0.74, 0.16, 75]), 2.4); c.restore(); } U.circle(c, 0, 0, 5.5, css([0.82, 0.16, 82])); };
  // gaps: p card edge, title, row between rows of a group, icon to label, group between groups
  const plan = (g) => ({ p: 24, title: 8, row: [8, 8], icon: 8, group: [g, g, g] });
  const LOOSE = { p: 17, title: 13, row: [21, 9], icon: 15, group: [18, 14, 23] };
  const ICON = 26, TITLE = 17, LINE = 11, BUTTON = 42;
  const tall = (q) => q.p * 2 + TITLE + q.title + LINE + q.group[0] + ICON * 3 + q.row[0] + q.row[1] + q.group[1] + ICON * 2 + q.row[0] + q.group[2] + BUTTON;
  Demo.define('spacing-systems', {
    asDrawn: true,
    h: H, hint: 'Same recipe, same sizes, only the gaps differ. Green gaps are inside a group and orange ones between groups. On the left they are mixed up, so the card is one long list. On the right, lower the space between groups until it is as small as the space inside: the groups melt together.',
    params: [slide('g', 'Right: space between groups', 24, 8, 40, 8, ' px'), flag('m', 'Measure the gaps', true)],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const good = P.g > 8;
      pair(ctx, H, [
        { label: 'chosen one by one', good: false, verdict: 'gaps of 9, 13, 14, 15, 17, 18, 21, 23', caption: 'A gap inside the ingredients is larger than the gap to the next group.' },
        { label: 'from one short list', good, verdict: `inside 8, between ${P.g}, edge 24`, caption: good ? 'Small inside, larger between. You see three groups before you read a word.' : 'Inside and between are equal, so nothing belongs together any more.' },
      ], (c, w, top, base, i) => {
        const q = i ? plan(P.g) : LOOSE; c.fillStyle = css([0.42, 0.085, 155]); c.fillRect(0, top, w, base - top);
        for (let k = 0; k < 9; k++) { c.fillStyle = css([0.46, 0.09, 150], 0.7); c.beginPath(); c.ellipse(20 + ((k * 97) % 300), top + 20 + ((k * 61) % 380), 34, 9, 0.5 + k, 0, 7); c.fill(); }
        const cw = 236, x = 26, h = tall(q), y0 = top + (base - top - h) / 2; let y = y0; const X = x + q.p, room = cw - q.p * 2;
        c.save(); Faces.cast(c, css([0.2, 0.05, 155], 0.4), 18, 7); box(c, x, y0, cw, h, 12, PAPER); c.restore();
        if (P.m) { c.fillStyle = css([0.62, 0.13, 250], 0.17); c.beginPath(); c.roundRect(x, y0, cw, h, 12); c.roundRect(X, y0 + q.p, room, h - q.p * 2, 2); c.fill('evenodd'); }
        const gap = (n, inside) => { if (P.m) { const col = inside ? OUT : IN; c.globalAlpha = 0.34; c.fillStyle = col; c.fillRect(X, y, room, n); c.globalAlpha = 1; put(c, String(n), x + cw + 9, y + n / 2 + 4.5, `700 13px ${SANS}`, inside ? css([0.9, 0.13, 150]) : css([0.84, 0.14, 62])); } y += n; };
        const row = (icon, label, value) => { c.save(); c.translate(X + ICON / 2, y + ICON / 2); icon(c); c.restore(); if (P.m) { c.globalAlpha = 0.34; c.fillStyle = OUT; c.fillRect(X + ICON, y, q.icon, ICON); c.globalAlpha = 1; } put(c, label, X + ICON + q.icon, y + 18, `550 14.5px ${SANS}`, INK); put(c, value, X + room, y + 18, `550 14.5px ${SANS}`, SOFT, 'right'); y += ICON; };
        y += q.p; put(c, 'Hunter’s stew', X, y + TITLE - 1, `750 21px ${SANS}`, INK); y += TITLE; gap(q.title, true); put(c, 'Serves the whole camp', X, y + LINE - 1, `450 13.5px ${SANS}`, SOFT); y += LINE;
        gap(q.group[0]); row(mushroom, 'Red caps', '3'); gap(q.row[0], true); row(carrot, 'Carrots', '2'); gap(q.row[1], true); row(fish, 'River fish', '1');
        gap(q.group[1]); row(heart, 'Health', '+40'); gap(q.row[0], true); row(sun, 'Warmth', '8 min');
        gap(q.group[2]); box(c, X, y, room, BUTTON, 9, css([0.58, 0.18, 33])); put(c, 'Cook', X + room / 2, y + 27, `700 15.5px ${SANS}`, '#fff', 'center');
      });
    },
  });
})();
