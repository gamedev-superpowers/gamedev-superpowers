// Two item cards that differ in one flaw of a known size. Pick the cleaner one; the flaw shrinks while you are right.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const H = 400, PW = 320, PH = H - 56, CW = 214, CH = 306, X0 = (PW - CW) / 2, Y0 = (PH - CH) / 2;
  const PAPER = [0.94, 0.03, 85], INK = [0.27, 0.05, 320], SOFT = [0.52, 0.045, 330];
  const ITEMS = [
    { name: 'Ember Tonic', kind: 'Potion', text: ['Warms the hands and', 'the sword in them.'], rows: [['Fire damage', '+12'], ['Lasts', '30 s'], ['Weight', '0.4']], hue: 32, art: 'flask' },
    { name: 'Moon Lantern', kind: 'Tool', text: ['Shows what the sun', 'was too polite to say.'], rows: [['Light', '8 m'], ['Oil left', '64%'], ['Weight', '1.2']], hue: 262, art: 'lantern' },
    { name: 'Fern Shield', kind: 'Armor', text: ['Grows back overnight', 'if you water it.'], rows: [['Block', '+18'], ['Heals', '2 / min'], ['Weight', '3.0']], hue: 152, art: 'shield' },
  ];
  // Each flaw takes its size from 0 to 1. where = what the ring surrounds, in the card's own coordinates.
  const FLAWS = [
    { name: 'one row sits too low', size: (g) => `${(g * 13).toFixed(1)} px`, where: [9, 246, 196, 34] },
    { name: 'one number is out of line', size: (g) => `${(g * 24).toFixed(1)} px`, where: [134, 223, 71, 22] },
    { name: 'the text is too pale', size: (g) => `${Math.round(g * 36)}% paler`, where: [9, 175, 196, 38] },
    { name: 'the name is as quiet as the rest', size: (g) => `${Math.round(g * 42)}% smaller`, where: [9, 129, 196, 26] },
    { name: 'the picture sinks into its background', size: (g) => `${Math.round(g * 40)}% less contrast`, where: [52, 8, 110, 108] },
  ];

  function art(c, item, sink) {
    const h = item.hue, back = [lerp(0.34, 0.6, sink), 0.085, h], body = (L, C = 0.16) => css([lerp(L, 0.62, sink * 0.72), lerp(C, 0.09, sink), h]);
    c.fillStyle = U.radial(c, 107, 62, 130, [[0, css([back[0] + 0.1, 0.1, h])], [1, css([back[0] - 0.07, 0.08, h])]]); c.fillRect(0, 0, CW, 122);
    for (let i = 0; i < 14; i++) { const a = i * 0.449; U.poly(c, [[107, 62], [107 + Math.cos(a) * 190, 62 + Math.sin(a) * 190], [107 + Math.cos(a + 0.2) * 190, 62 + Math.sin(a + 0.2) * 190]], css([back[0] + 0.14, 0.1, h], 0.2)); }
    c.fillStyle = css([back[0] - 0.14, 0.07, h], 0.7); c.beginPath(); c.ellipse(107, 107, 38, 6, 0, 0, 7); c.fill();
    if (item.art === 'flask') {
      U.spline(c, [[97, 38], [97, 54], [76, 78], [79, 101], [107, 106], [135, 101], [138, 78], [117, 54], [117, 38]], { fill: css([lerp(0.88, 0.66, sink), 0.03, h]), tension: 0.42 });
      c.save(); U.spline(c, [[97, 38], [97, 54], [80, 78], [83, 98], [107, 102], [131, 98], [134, 78], [117, 54], [117, 38]], { tension: 0.42 }); c.clip(); c.fillStyle = U.grad(c, 0, 66, 0, 104, [[0, body(0.8, 0.18)], [1, body(0.58, 0.21)]]); c.fillRect(70, 69, 80, 40); c.fillStyle = body(0.9, 0.12); c.beginPath(); c.ellipse(107, 69, 32, 4, 0, 0, 7); c.fill(); c.restore();
      for (const [x, y, r] of [[98, 84, 3.4], [112, 91, 2.5], [107, 78, 2]]) U.circle(c, x, y, r, body(0.94, 0.08)); c.fillStyle = css([1, 0, 0], 0.75 - sink * 0.5); c.beginPath(); c.ellipse(88, 82, 3, 9, 0.35, 0, 7); c.fill();
      c.fillStyle = css([lerp(0.55, 0.6, sink), 0.08, 55]); c.beginPath(); c.roundRect(96, 20, 22, 17, 4); c.fill(); c.fillStyle = css([lerp(0.9, 0.68, sink), 0.03, h]); c.beginPath(); c.roundRect(93, 34, 28, 7, 3); c.fill();
    } else if (item.art === 'lantern') {
      c.strokeStyle = css([lerp(0.85, 0.64, sink), 0.05, 85]); c.lineWidth = 4; c.beginPath(); c.arc(107, 32, 14, Math.PI, 0); c.stroke(); U.poly(c, [[88, 46], [95, 31], [119, 31], [126, 46]], css([lerp(0.72, 0.6, sink), 0.1, 80])); c.fillStyle = css([lerp(0.97, 0.68, sink), 0.07, 95]); c.beginPath(); c.roundRect(86, 46, 42, 48, 7); c.fill();
      c.fillStyle = css([lerp(0.78, 0.6, sink), 0.09, h]); c.beginPath(); c.arc(106, 70, 13, 0, 7); c.fill(); c.fillStyle = css([lerp(0.97, 0.68, sink), 0.07, 95]); c.beginPath(); c.arc(112, 66, 11, 0, 7); c.fill(); for (const x of [86, 125]) { c.fillStyle = css([lerp(0.72, 0.6, sink), 0.1, 80]); c.fillRect(x, 44, 4, 52); } c.beginPath(); c.roundRect(80, 93, 54, 11, 4); c.fill();
    } else {
      const s = [[107, 18], [144, 28], [141, 70], [107, 106], [73, 70], [70, 28]]; U.spline(c, s, { fill: css([lerp(0.86, 0.66, sink), 0.06, 85]), tension: 0.25 }); c.save(); c.translate(107, 60); c.scale(0.85, 0.85); c.translate(-107, -60); U.spline(c, s, { fill: body(0.6, 0.14), tension: 0.25 }); c.restore();
      for (let i = 0; i < 6; i++) for (const d of [-1, 1]) { const y = 34 + i * 9, l = 20 - i * 2.4; c.fillStyle = body(d < 0 ? 0.88 : 0.77, 0.15); c.beginPath(); c.moveTo(107, y + 8); c.quadraticCurveTo(107 + d * l * 0.5, y - 4, 107 + d * l, y - 2); c.quadraticCurveTo(107 + d * l * 0.7, y + 8, 107, y + 8); c.fill(); } U.line(c, 107, 30, 107, 92, body(0.92, 0.12), 2.5);
    }
  }
  function card(c, item, flaw, g) {
    const is = (k) => (flaw === k ? g : 0), font = (size, w) => { c.font = D.font(size, w); }, put = (s, x, y, size, w, col, al = 'left') => { font(size, w); c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillStyle = css(col); c.fillText(s, x, y); };
    c.save(); c.translate(X0, Y0); c.save(); c.shadowColor = 'rgba(20,10,30,.55)'; c.shadowBlur = 26; c.shadowOffsetY = 14; c.fillStyle = css(PAPER); c.beginPath(); c.roundRect(0, 0, CW, CH, 12); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(0, 0, CW, CH, 12); c.clip(); c.beginPath(); c.rect(0, 0, CW, 122); c.clip(); art(c, item, is(4)); c.restore();
    put(item.name, 16, 150, lerp(21, 12.2, is(3)), is(3) > 0.5 ? 600 : 700, INK); put(item.kind, 16, 167, 12, 500, [0.5, 0.11, item.hue]);
    const pale = U.mix(SOFT, [0.9, 0.03, 85], is(2)); item.text.forEach((s, i) => put(s, 16, 190 + i * 16, 12.5, 500, pale));
    item.rows.forEach(([a, b], i) => { const y = 238 + i * 21 + (i === 1 ? is(0) * 13 : 0); put(a, 16, y, 12.5, 500, SOFT); put(b, CW - 16 - (i === 0 ? is(1) * 24 : 0), y, 13, 700, INK, 'right'); });
    c.strokeStyle = css([0.8, 0.045, 80]); c.lineWidth = 1; c.beginPath(); c.moveTo(16, 218.5); c.lineTo(CW - 16, 218.5); c.stroke(); c.restore();
  }

  define('taste-is-trainable', {
    h: H, tip: 'Click the card you find cleaner',
    hint: 'Pick the cleaner card in under two seconds, and finish the sentence "because…" before the ring appears. Each time you are right, the flaw gets smaller. See how small a flaw you can still catch after ten rounds.',
    params: [{ k: 'g', label: 'Size of the flaw to start with', min: 10, max: 100, step: 5, v: 80, unit: '%' }],
    init: (P) => ({ t: 0, n: 0, side: 1, pick: null, open: false, g: P.g / 100, from: P.g, seen: 0, right: 0, best: null, bed: null }),
    update(S, dt, P, I) {
      S.t += dt; if (S.from !== P.g) { S.from = P.g; S.g = P.g / 100; }
      const next = () => { S.n++; S.t = 0; S.pick = null; S.open = false; S.side = U.hash(S.n, 31) > 0.5 ? 1 : 0; };
      if (I.mouse.clicked && I.mouse.inside) { if (S.open) next(); else { S.pick = I.mouse.x > D.W / 2 ? 1 : 0; S.open = true; S.t = 0; S.seen++; if (S.pick === S.side) { S.right++; S.best = Math.min(S.best ?? 1, S.g); S.shown = S.g; S.g = Math.max(0.04, S.g * 0.78); } else { S.shown = S.g; S.g = Math.min(1, S.g * 1.3); } } } else if (I.auto && !S.open && S.t > 2.6) { S.open = true; S.shown = S.g; S.t = 0; } else if (S.open && S.t > (S.pick == null ? 3.2 : 4.5)) next();
    },
    draw(c, S) {
      const k = (S.n * 2 + 1) % 5, flaw = FLAWS[k], item = ITEMS[S.n % 3], g = S.open ? S.shown : S.g, won = S.pick === S.side;
      if (!S.bed) { S.bed = U.surface(PW * 2, PH * 2); const b = S.bed.getContext('2d'); b.scale(2, 2); b.fillStyle = U.radial(b, 160, 140, 260, [[0, css([0.47, 0.09, 340])], [1, css([0.24, 0.07, 320])]]); b.fillRect(0, 0, PW, PH); for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) { b.save(); b.translate(x * 28 + (y % 2) * 14 - 6, y * 28); b.rotate(Math.PI / 4); b.fillStyle = css([0.55, 0.1, 345], 0.14); b.fillRect(-5, -5, 10, 10); b.restore(); } }
      const say = S.pick == null ? (S.open ? `The flaw: ${flaw.name}.` : 'Which card is cleaner? Click it, and say why.') : `${won ? 'You saw it' : 'Not this time'}: ${flaw.name}.${S.best ? ` Smallest flaw you caught so far: ${Math.round(S.best * 100)}% of full size.` : ''}`;
      D.pair(c, H, [0, 1].map((i) => ({ label: i ? 'B' : 'A', good: S.open ? i === S.side : null, verdict: !S.open ? 'the same item' : i === S.side ? 'no flaw here' : `${flaw.name}, ${flaw.size(g)}`, caption: i ? (S.seen ? `${S.right} of ${S.seen} right` : '') : say })), (x, w, top, base, i) => {
        x.drawImage(S.bed, 0, top, w, base - top); x.save(); x.translate(0, top); card(x, item, i === S.side ? -1 : k, g);
        if (S.open) { const [a, b, W1, H1] = flaw.where; x.globalAlpha = clamp(S.t * 4); x.strokeStyle = i === S.side ? css([0.68, 0.13, 165]) : css([0.62, 0.22, 20]); x.lineWidth = 3; x.setLineDash([8, 6]); x.beginPath(); x.roundRect(X0 + a, Y0 + b, W1, H1, 8); x.stroke(); x.setLineDash([]); }
        x.restore();
      });
    },
  });
})();
