// Visual hierarchy. Loot has dropped, and the player has a second to decide: take it or leave it. The same words on the same card,
// once at one size and once in three ranks.
// needs: easel
(() => {
  const { K, define, range, squint, pair, grain, lerp } = window.Easel, { css, grad, radial, text } = K;
  function forge(c, w, h) {
    c.fillStyle = grad(c, 0, 0, 0, h, [[0, css([0.20, 0.035, 300])], [1, css([0.27, 0.06, 20])]]); c.fillRect(0, 0, w, h); c.fillStyle = radial(c, w / 2, h * 0.94, 230, [[0, css([0.72, 0.18, 50], 0.75)], [0.4, css([0.58, 0.17, 40], 0.35)], [1, css([0.5, 0.15, 35], 0)]]); c.fillRect(0, 0, w, h);
    const g = K.rng(8); for (let i = 0; i < 44; i++) K.circle(c, g() * w, h * (0.35 + g() * 0.65), 0.7 + g() * 1.5, css([0.85, 0.15, 65], 0.35 + g() * 0.6));
  }
  // The weapon: a halberd with a glowing edge.
  function halberd(c, x, y, s) {
    c.save(); c.translate(x, y); c.rotate(0.62); c.scale(s, s); c.fillStyle = radial(c, 6, -34, 70, [[0, css([0.75, 0.19, 50], 0.6)], [1, css([0.7, 0.19, 45], 0)]]); c.fillRect(-90, -120, 180, 180);
    K.poly(c, [[-3.5, -60], [3.5, -60], [3.5, 74], [-3.5, 74]], css([0.42, 0.07, 45])); for (const y0 of [0, 12, 24]) K.line(c, -4, y0, 4, y0 + 6, css([0.72, 0.11, 75]), 2.4); K.poly(c, [[0, -102], [9, -70], [0, -56], [-9, -70]], css([0.86, 0.02, 240])); K.poly(c, [[0, -102], [0, -56], [-9, -70]], css([0.66, 0.03, 250]));
    K.spline(c, [[4, -58], [26, -72], [46, -62], [54, -34], [42, -8], [26, 0], [24, -18], [4, -26]], { fill: css([0.50, 0.04, 260]), tension: 0.45 }); K.spline(c, [[30, -70], [46, -62], [54, -34], [42, -8], [27, 0], [40, -18], [44, -36], [40, -54]], { fill: css([0.86, 0.16, 70]), tension: 0.45 }); K.poly(c, [[-4, -52], [-32, -48], [-20, -40], [-4, -32]], css([0.60, 0.035, 255])); K.poly(c, [[-7, -62], [7, -62], [7, -20], [-7, -20]], css([0.78, 0.13, 80])); K.circle(c, 0, -41, 4.5, css([0.66, 0.22, 30])); c.restore();
  }
  const ROWS = [['Attack speed', '0.8'], ['Burn on hit', '12%'], ['Needs level', '24']];
  function card(c, w, h, step, demote) {
    const x = 38, W = w - 76, y = 14, H = h - 28, base = 14, big = base * step * step, mid = base * step, rare = css([0.80, 0.17, 62]);
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 26; c.shadowOffsetY = 8; c.fillStyle = css([0.20, 0.022, 285]); c.beginPath(); c.roundRect(x, y, W, H, 7); c.fill(); c.restore(); c.save(); c.beginPath(); c.roundRect(x, y, W, H, 7); c.clip();
    c.fillStyle = grad(c, x, y, x + W, y + 120, [[0, css([0.42, 0.13, 42])], [1, css([0.26, 0.05, 20])]]); c.fillRect(x, y, W, 116); halberd(c, x + W - 62, y + 82, 0.94); c.restore(); c.strokeStyle = rare; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, W, H, 7); c.stroke();
    const L = x + 16, ink = css([0.97, 0.012, 85]), low = css(K.mix([0.97, 0.012, 85], [0.70, 0.022, 285], demote)), s = (n) => Math.min(n, 74), lines = [];
    text(c, 'Ember', L, y + 24 + mid * 0.6, { size: mid, w: 700, color: ink }); text(c, 'Halberd', L, y + 24 + mid * 1.75, { size: mid, w: 700, color: ink });
    const Y = y + 120 + 12 + s(big) * 0.76; const nw = text(c, '148', L, Y, { size: s(big), w: lerp(600, 800, K.clamp((step - 1) * 2)), color: ink }); text(c, 'damage', L + nw + 8, Y, { size: base, w: 600, color: low }); lines.push(Y);
    const up = '+32 over yours'; text(c, up, L, Y + 10 + mid, { size: lerp(base, Math.min(mid, 19), 1), w: 700, color: css(K.mix([0.97, 0.012, 85], [0.84, 0.17, 150], K.clamp((step - 1) * 3))) });
    let r = Y + 10 + mid + 30; c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(L, r - 20, W - 32, 1); for (const [a, b] of ROWS) { text(c, a, L, r, { size: base, w: 500, color: low }); text(c, b, x + W - 16, r, { size: base, w: 600, color: low, align: 'right' }); r += 22; }
    text(c, 'E  Take', L, y + H - 14, { size: base, w: 700, color: rare }); text(c, 'Q  Leave', x + W - 16, y + H - 14, { size: base, w: 600, color: low, align: 'right' });
  }
  define('visual-hierarchy', {
    asDrawn: true,
    hint: 'You have one second: better than your weapon, or not? On the left you have to read every line. Lower the step on the right until the card stops answering. Then squint at both: what is still there is what a player sees first.',
    h: 440, params: [range('g', 'Each rank is larger by', 1.9, 1, 2.2, 0.05, ' times'), range('q', 'Quieten the rest', 1), range('s', 'Squint', 0, 0, 1)],
    draw(c, P, H) {
      const size = (k) => Math.round(Math.min(14 * P.g ** k, 74));
      pair(c, H, [
        { label: 'Every line as loud as the next', good: false, verdict: '14 px and white, ten times', caption: 'The answer is there, in the third line. Nothing tells you to look at it.' },
        { label: 'Three ranks', good: P.g >= 1.35, verdict: P.g < 1.12 ? `${size(2)}, ${size(1)} and 14 px: hard to tell apart` : `${size(2)}, ${size(1)} and 14 px`, caption: P.g < 1.3 ? 'The sizes differ, but not enough to look like a decision.' : 'First the number, then what it changes for you, then the details.' },
      ], (g, w, top, base, i) => { const h = base - top; g.save(); g.translate(0, top); forge(g, w, h); card(g, w, h, i ? P.g : 1, i ? P.q : 0); grain(g, w, h, 0.02); if (P.s) squint(g, 0, 0, w, h, P.s * 7); g.restore(); });
    },
  });
})();
