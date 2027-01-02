(() => {
  const { U, define } = window.Demo; const { C } = U;

  // ---------- Overdraw ----------
  const HEAT = [[0, [16, 25, 28]], [1, [38, 84, 122]], [2, [111, 178, 96]], [4, [246, 211, 101]], [6, [255, 125, 102]], [8, [248, 246, 234]]];
  const heat = (v) => { if (v >= 8) return HEAT[5][1]; for (let k = 1; k < HEAT.length; k++) if (v <= HEAT[k][0]) { const [a, ca] = HEAT[k - 1], [b, cb] = HEAT[k], t = (v - a) / (b - a); return ca.map((x, j) => x + (cb[j] - x) * t); } return HEAT[5][1]; };
  const BW = 160, BH = 132;
  define('overdraw', {
    h: 320, hint: 'On the right, dark blue means a pixel was painted once, green twice, yellow four times, red six and white eight or more. Trim the puffs to cut the invisible corners.',
    params: [{ k: 'n', label: 'Smoke puffs', min: 10, max: 400, step: 10, v: 50 }, { k: 'size', label: 'Puff size', min: 10, max: 160, step: 5, v: 70, unit: ' px' },
      { k: 'trim', label: 'Trim the empty corners', type: 'bool', v: false }, { k: 'half', label: 'Render at half resolution', type: 'bool', v: false }],
    init: () => ({ t: 0 }), update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const counts = new Uint16Array(BW * BH), edge = P.trim ? 0.75 : 1, ground = 112;
      const puffs = Array.from({ length: P.n }, (_, i) => {
        const life = (S.t * 0.35 + U.hash(i, 1)) % 1, sway = Math.sin(S.t * 0.8 + i) * 6 * life;
        return { x: 58 + (U.hash(i, 2) - 0.5) * 18 + sway + life * 46, y: ground - 8 - life * 96, r: (P.size / 4) * (0.35 + life * 0.75), alpha: 0.4 * (1 - life) * Math.min(1, life * 6) };
      }).sort((a, b) => a.y - b.y);
      let shaded = 0;
      for (const { x, y, r } of puffs) {
        const reach = r * edge;
        for (let py = Math.max(0, Math.floor(y - reach)); py < Math.min(BH, Math.ceil(y + reach)); py++) for (let px = Math.max(0, Math.floor(x - reach)); px < Math.min(BW, Math.ceil(x + reach)); px++) {
          if (P.trim && Math.hypot(px + 0.5 - x, py + 0.5 - y) > reach) continue;
          counts[py * BW + px]++; shaded++;
        }
      }
      const times = (shaded * (P.half ? 0.25 : 1)) / (BW * BH), worst = Math.max(...counts), ok = times < 2 && worst < 8;
      const layer = (this._layer ||= document.createElement('canvas')), pen = layer.getContext('2d');
      U.clear(ctx, H);
      U.pair(ctx, H, [
        { label: 'what the player sees', good: null, verdict: `${P.n} smoke puffs`, caption: 'soft gray smoke from one campfire' },
        { label: 'how often each pixel was painted', good: ok, verdict: `${times.toFixed(1)} screens of work, ${worst} layers at worst`, caption: P.half ? 'a quarter of the pixels, and each is still painted just as often' : 'a nearly invisible puff costs as much as a solid one' },
      ], (c, w, top, base, i) => {
        const fine = i || !P.half ? 1 : 0.5;
        layer.width = BW * fine; layer.height = BH * fine;
        if (i) {
          const image = pen.createImageData(BW, BH);
          counts.forEach((n, at) => image.data.set([...heat(n), 255], at * 4));
          pen.putImageData(image, 0, 0); U.blit(c, layer, 0, top, w, base - top);
          return;
        }
        U.world(c, 0, top, w, base - top, { theme: 'night', line: ground * 2, ground: true });
        U.hero(c, 58, top + ground * 2, { h: 40, color: C.accent }); U.torch(c, 116, top + ground * 2, S.t, 1.3);
        pen.setTransform(fine, 0, 0, fine, 0, 0);
        for (const { x, y, r, alpha } of puffs) { pen.globalAlpha = alpha; U.circle(pen, Math.round(x), Math.round(y), Math.max(1, r * 0.72), '#a9b6b4'); }
        U.blit(c, layer, 0, top, w, base - top);
      });
    },
  });
})();
