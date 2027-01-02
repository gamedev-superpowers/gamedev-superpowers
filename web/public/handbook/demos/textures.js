(() => {
  const { U, define } = window.Demo; const { C } = U;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- Texture atlas ----------
  const ICON_PATS = [
    ['..11..11..', '.12211221.', '1222222221', '1222222221', '.12222221.', '..122221..', '...1221...', '....11....'], // heart
    ['...1111...', '..122221..', '.12211221.', '.12211221.', '.12211221.', '..122221..', '...1111...', '..........'], // coin
    ['....11....', '...1221...', '..122221..', '.12222221.', '..122221..', '...1221...', '....11....', '..........'], // gem
    ['.11111111.', '1222222221', '1221111221', '1221221221', '.12222221.', '..122221..', '...1221...', '....11....'], // shield
    ['.......11.', '......121.', '.....121..', '....121...', '.11121....', '..121.....', '.1211.....', '11........'], // sword
    ['...1111...', '...1221...', '..112211..', '.12222221.', '.12222221.', '.12222221.', '..122221..', '...1111...'], // potion
  ];
  const ICON_COLORS = [C.bad, C.accent, C.info, C.blue, C.violet, C.good, C.pink, C.yellow, C.teal];
  function drawIcon(g, pat, x, y, w, h, color) {
    g.fillStyle = color; g.fillRect(x, y, w, h);
    g.fillStyle = U.mix(color, C.bg, 0.45); g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
    g.fillStyle = U.mix(color, '#ffffff', 0.4); g.fillRect(x, y, w, 2);
    const pw = Math.max(1, Math.floor((w - 4) / 10)), ph = Math.max(1, Math.floor((h - 4) / 8));
    const ox = x + Math.floor((w - pw * 10) / 2), oy = y + Math.floor((h - ph * 8) / 2);
    pat.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.') return;
      g.fillStyle = ch === '1' ? C.bg : C.ink;
      g.fillRect(ox + rx * pw, oy + ry * ph, pw, ph);
    }));
  }
  define('texture-atlas', {
    h: 340, fidelity: 'model',
    modelNote: 'The sheet is packed and downsampled here. Draw counts assume one texture per batch and compatible states.',
    tip: 'Drag over the packed sheet to inspect its smaller mip',
    hint: 'Set padding to zero and inspect the boundary between neighboring icons. Increase padding until the edges separate.',
    params: [{ k: 'n', label: 'Sprites', min: 6, max: 32, step: 1, v: 18, reset: true }, { k: 'pad', label: 'Padding', min: 0, max: 8, step: 1, v: 2, unit: ' px', reset: true }],
    init(P) {
      const r = U.rng(7), sprites = Array.from({ length: P.n }, (_, i) => ({
        w: 14 + Math.floor(r() * 14), h: 14 + Math.floor(r() * 14),
        color: ICON_COLORS[i % ICON_COLORS.length], pat: ICON_PATS[i % ICON_PATS.length], i,
      }));
      // Shelf packing, tallest first
      const order = [...sprites].sort((a, b) => b.h - a.h);
      let x = P.pad, y = P.pad, shelf = 0; const size = 128;
      order.forEach((s) => {
        if (x + s.w + P.pad > size) { x = P.pad; y += shelf + P.pad; shelf = 0; }
        s.ax = x; s.ay = y; x += s.w + P.pad; shelf = Math.max(shelf, s.h);
      });
      const atlas = canvas(size, size), g = atlas.getContext('2d');
      g.fillStyle = C.bg; g.fillRect(0, 0, size, size);
      sprites.forEach((s) => {
        if (s.ay + s.h > size) return;
        // The edge color is repeated outwards so a smaller mip still averages its own pixels.
        drawIcon(g, s.pat, s.ax, s.ay, s.w, s.h, s.color);
        const border = Math.floor(P.pad / 2);
        if (border) {
          g.imageSmoothingEnabled = false;
          for (const side of [0, 1]) {
            g.drawImage(atlas, s.ax + side * (s.w - 1), s.ay, 1, s.h,
              s.ax + (side ? s.w : -border), s.ay, border, s.h);
          }
          for (const side of [0, 1]) {
            g.drawImage(atlas, s.ax - border, s.ay + side * (s.h - 1), s.w + 2 * border, 1,
              s.ax - border, s.ay + (side ? s.h : -border), s.w + 2 * border, border);
          }
        }
      });
      const mip = canvas(size / 2, size / 2), mg = mip.getContext('2d');
      mg.imageSmoothingQuality = 'high'; mg.drawImage(atlas, 0, 0, size / 2, size / 2);
      const packed = sprites.filter((s) => s.ay + s.h <= size);
      const fill = Math.round((100 * packed.reduce((a, s) => a + s.w * s.h, 0)) / (size * size));
      return { t: 0, sprites, packed, atlas, mip, fill, focus: order[1] || order[0] };
    },
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down) {
        S.sx = U.clamp(Math.round((I.mouse.x - 154) * 64 / 120) - 10, 0, 44);
        S.sy = U.clamp(Math.round((I.mouse.y - 203) * 64 / 120) - 10, 0, 44);
      }
    },
    draw(ctx, S, P, W, H) {
      const n = S.sprites.length, drawn = Math.min(n, Math.floor((S.t * 9) % (n + 14))), bleed = P.pad < 2;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'one file per icon', good: false, verdict: `${n} draw calls`, caption: 'the GPU stops and changes texture before every icon' },
        { label: 'First atlas page', good: !bleed && S.packed.length === n,
          verdict: S.packed.length < n ? `${n - S.packed.length} need another page` : bleed ? '1 draw · bleed risk' : '1 draw · padded',
          caption: 'The inset shows a half-size copy. Wider gutters protect edges but leave less room for icons.' },
      ], (c, w, h, i) => {
        c.fillStyle = C.bg2; c.fillRect(0, 0, w, h);
        if (!i) {
          const rows = Math.ceil(n / 9), gap = Math.min(36, 124 / rows), top = 93 - (rows * gap) / 2;
          S.sprites.forEach((s, k) => {
            const x = 64 + (k % 9) * 64 - s.w / 2, y = top + (Math.floor(k / 9) + 0.5) * gap - s.h / 2;
            c.globalAlpha = k < drawn ? 1 : 0.2; drawIcon(c, s.pat, Math.round(x), Math.round(y), s.w, s.h, s.color); c.globalAlpha = 1;
            if (k === drawn - 1) { c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(Math.round(x) - 4, Math.round(y) - 4, s.w + 8, s.h + 8); c.lineWidth = 1; }
          });
          return;
        }
        const size = 120, left = 154, right = 366, top = 33, f = S.focus, sx = S.sx ?? U.clamp(Math.floor((f.ax - 12) / 2), 0, 44), sy = S.sy ?? U.clamp(Math.floor((f.ay - 8) / 2), 0, 44), k = size / 128;
        c.globalAlpha = drawn ? 1 : 0.2; U.blit(c, S.atlas, left, top, size, size); c.globalAlpha = 1;
        c.imageSmoothingEnabled = false; c.drawImage(S.mip, sx, sy, 20, 20, right, top, size, size); c.imageSmoothingEnabled = true;
        const box = [left + sx * 2 * k, top + sy * 2 * k, 40 * k];
        c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(box[0], box[1], box[2], box[2]); c.strokeRect(right, top, size, size); c.lineWidth = 1;
        U.pixelLine(c, box[0] + box[2], box[1], right, top, C.ink); U.pixelLine(c, box[0] + box[2], box[1] + box[2], right, top + size, C.ink);
      });
    },
  });

  // ---------- Texture filtering ----------
  const SPR = ['....11111111....', '...1222222221...', '..122222222221..', '.12233222233221.', '.12233222233221.', '.12222222222221.', '.12222222222221.', '.12222444422221.', '.12224444442221.', '.12222444422221.', '.12222222222221.', '..122222222221..', '...1222222221...', '....11111111....', '................', '................'];
  const sprite = (() => { const c = canvas(16, 16), g = c.getContext('2d'); const col = { 1: '#1b2226', 2: C.yellow, 3: '#1b2226', 4: C.bad }; SPR.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } })); return c; })();
  // Three ways to enlarge pixel art. Sharp bilinear: nearest to the largest integer scale, then linear for the remainder.
  const prescaled = {};
  const sharpSource = (k) => prescaled[k] ||= (() => { const c = canvas(16 * k, 16 * k), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(sprite, 0, 0, 16 * k, 16 * k); return c; })();
  define('texture-filtering', {
    h: 320, tip: 'Drag sideways to slide the bird in fractions of a pixel', hint: 'The boxes enlarge the edge of the left eye. Try a whole number such as 5, then 5.5.',
    params: [{ k: 'zoom', label: 'Scale', min: 1.5, max: 10, step: 0.25, v: 5.5, unit: '×' }, { k: 'drift', label: 'Sub-pixel drift', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      S.shift = I.mouse.down ? (I.mouse.x - 320) / 24 : null;
    },
    draw(ctx, S, P, W, H) {
      const z = P.zoom, s = 16 * z, k = Math.max(1, Math.floor(z)), cy = 118, dpr = ctx.getTransform().a || 1;
      const drift = S.shift ?? (P.drift ? Math.sin(S.t * 1.4) * 12 : 0);
      const left = W / 6 - s / 2 + drift, top = cy - s / 2, widths = new Set(Array.from({ length: 16 }, (_, t) => Math.round(left + (t + 1) * z) - Math.round(left + t * z)));
      const even = widths.size === 1, soft = z > 2;
      U.clear(ctx, H);
      U.pair(ctx, H, [
        { label: 'nearest', good: even, verdict: even ? 'every pixel the same size' : `pixels are ${[...widths].sort().join(' or ')} wide`, caption: even ? `sharp and even at ${z}×: every texel is the same width` : `sharp, but at ${z}× some pixels must be wider than others` },
        { label: 'bilinear', good: !soft, verdict: soft ? `blurred over ${z.toFixed(1)} px` : 'barely blurred', caption: 'blends every neighbor, so small art turns soft' },
        { label: 'sharp bilinear', good: true, verdict: `edges only ${(z / k).toFixed(1)} px soft`, caption: 'enlarges by a whole number first, then blends what is left' },
      ], (c, w, t, b, i) => {
        c.fillStyle = C.bg2; c.fillRect(0, t, w, b - t);
        c.save(); c.beginPath(); c.rect(0, t, w, 184); c.clip();
        c.imageSmoothingEnabled = i > 0; c.drawImage(i === 2 ? sharpSource(k) : sprite, left, top, s, s); c.restore();
        const ex = i * w + left + 3 * z - 10, ey = top + 3.5 * z - 5, mx = (w - 120) / 2, my = 220;
        c.save(); c.imageSmoothingEnabled = false; c.setTransform(1, 0, 0, 1, 0, 0);
        c.drawImage(c.canvas, Math.round(ex * dpr), Math.round(ey * dpr), Math.round(20 * dpr), Math.round(10 * dpr), (i * w + mx) * dpr, my * dpr, 120 * dpr, 60 * dpr);
        c.restore(); c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(mx, my, 120, 60); c.strokeRect(left + 3 * z - 10, ey, 20, 10); c.lineWidth = 1;
      });
    },
  });

})();
