// An item card in 64 x 64 pixels, packed with a real BC1 encoder, and one of its blocks opened up.
(() => {
  const { define, U } = Demo, { C } = U;
  const TOP = 28, N = 64, PIC = 256, OPEN = 96;
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function card() {
    const cv = canvas(N), c = cv.getContext('2d'), g = c.createRadialGradient(32, 30, 4, 32, 32, 46);
    g.addColorStop(0, '#4f9fd8'); g.addColorStop(0.55, '#2b5fae'); g.addColorStop(1, '#1b2c66'); c.fillStyle = g; c.fillRect(0, 0, N, N);
    c.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; c.beginPath(); c.moveTo(32, 38); c.lineTo(32 + 60 * Math.cos(a), 38 + 60 * Math.sin(a)); c.lineTo(32 + 60 * Math.cos(a + 0.24), 38 + 60 * Math.sin(a + 0.24)); c.fill(); }
    U.prop(c, 'chestOpen', 32, 60, 40); U.prop(c, 'flask', 15, 30, 24, { color: '#ff3f86' }); U.prop(c, 'heart', 48, 27, 19); U.prop(c, 'key', 33, 17, 9);
    c.strokeStyle = '#f5d98a'; c.lineWidth = 2; c.strokeRect(1, 1, N - 2, N - 2);
    return cv;
  }
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const pack = (a) => ((a[0] >> 3) << 11) | ((a[1] >> 2) << 5) | (a[2] >> 3);
  const unpack = (v) => { const r = v >> 11, g = (v >> 5) & 63, b = v & 31; return [(r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2)]; };
  // BC1: the two colors that lie farthest apart are kept in 16 bits each, and every pixel picks one of four with 2 bits.
  function encode(source) {
    const image = source.getContext('2d').getImageData(0, 0, N, N), from = image.data.slice(), to = image.data, blocks = [];
    let sum = 0;
    for (let y = 0; y < N; y += 4) for (let x = 0; x < N; x += 4) {
      const at = Array.from({ length: 16 }, (_, j) => 4 * ((y + (j >> 2)) * N + x + (j & 3))), pixels = at.map((o) => [...from.subarray(o, o + 3)]);
      let wide = -1, a = 0, b = 0;
      for (const p of pixels) for (const q of pixels) if (dist(p, q) > wide) { wide = dist(p, q); a = pack(p); b = pack(q); }
      if (b > a) [a, b] = [b, a]; if (a === b) { if (a < 65535) a++; else b--; }
      const e0 = unpack(a), e1 = unpack(b), four = [e0, e1, ...[1, 2].map((t) => e0.map((v, i) => Math.round((v * (3 - t) + e1[i] * t) / 3)))];
      let error = 0; const picks = pixels.map((p) => { let best = 0; four.forEach((f, i) => { if (dist(p, f) < dist(p, four[best])) best = i; }); error += dist(p, four[best]); return best; });
      at.forEach((o, j) => to.set(four[picks[j]], o)); sum += error; blocks.push({ x, y, pixels, four, picks, error });
    }
    const out = canvas(N); out.getContext('2d').putImageData(image, 0, 0);
    return { out, blocks, psnr: 10 * Math.log10((255 * 255 * N * N * 3) / sum) };
  }
  const css = ([r, g, b]) => `rgb(${r},${g},${b})`;
  define('texture-compression', {
    h: TOP + PIC + 28 + OPEN, fidelity: 'live-sim', tip: 'Press a block to open it',
    hint: 'The white square is one block. All sixteen pixels in it have to share four colors on a line between two. Where gold, pink and blue meet in one block, that line misses somebody. Slide the picture by a pixel and other blocks go wrong.',
    params: [{ k: 'shift', label: 'Slide the picture', min: 0, max: 3, step: 1, v: 0, unit: ' px' }, { k: 'grid', label: 'Show the blocks', type: 'bool', v: true }, { k: 'err', label: 'Show the errors, 6 times as strong', type: 'bool', v: false }],
    init: () => ({ t: 0, step: 0 }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, x = (m.x % 320) - 32, y = m.y - TOP;
      if (m.down && x >= 0 && x < PIC && y >= 0 && y < PIC) S.pick = Math.floor(y / 16) * 16 + Math.floor(x / 16);
      else if (S.pick == null && S.t > 2.2) { S.t = 0; S.step++; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const have = `${P.shift} ${Demo.art.has('props')}`;
      if (S.have !== have) {
        S.have = have; const art = card(), src = canvas(N), c = src.getContext('2d'); c.drawImage(art, P.shift - N, 0); c.drawImage(art, P.shift, 0);
        S.src = src; S.pack = encode(src); S.worst = [...S.pack.blocks].sort((a, b) => b.error - a.error).slice(0, 6);
        const a = c.getImageData(0, 0, N, N), b = S.pack.out.getContext('2d').getImageData(0, 0, N, N); for (let i = 0; i < a.data.length; i += 4) for (let k = 0; k < 3; k++) a.data[i + k] = Math.min(255, 6 * Math.abs(a.data[i + k] - b.data[i + k])); S.diff = canvas(N); S.diff.getContext('2d').putImageData(a, 0, 0);
      }
      const block = S.pick != null ? S.pack.blocks[S.pick] : S.worst[S.step % S.worst.length], z = PIC / N;
      U.pair(ctx, H - OPEN, [
        { label: 'As the artist saved it', verdict: '16,384 bytes', caption: 'Four bytes for each pixel.' },
        { label: P.err ? 'What BC1 got wrong' : 'Packed with BC1', verdict: '2,048 bytes, an eighth', good: null, caption: `Eight bytes for each block of 4 by 4 pixels. Against the original it scores ${S.pack.psnr.toFixed(1)} dB.` },
      ], (c, w, top, base, i) => {
        c.fillStyle = C.bg2; c.fillRect(0, top, w, PIC); c.imageSmoothingEnabled = false; c.drawImage(i ? (P.err ? S.diff : S.pack.out) : S.src, 32, top, PIC, PIC);
        if (P.grid) { c.fillStyle = 'rgba(10,14,30,.34)'; for (let k = 1; k < 16; k++) { c.fillRect(32 + k * 16, top, 1, PIC); c.fillRect(32, top + k * 16, PIC, 1); } }
        c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(32 + block.x * z - 1, top + block.y * z - 1, 18, 18); c.lineWidth = 1;
      });
      // The block: what came in, what is stored, what comes out.
      const y = H - OPEN, s = 17; ctx.fillStyle = C.bg; ctx.fillRect(0, y, W, OPEN);
      const grid = (x, color) => { for (let j = 0; j < 16; j++) { ctx.fillStyle = color(j); ctx.fillRect(x + (j & 3) * s, y + 22 + (j >> 2) * s, s - 1, s - 1); } };
      U.text(ctx, '16 pixels', 20, y + 14, C.mute, 11); grid(20, (j) => css(block.pixels[j]));
      U.text(ctx, U.phone ? '2 kept, 2 mixed' : '2 colors are kept, 2 are mixed', 138, y + 14, C.mute, 11);
      [0, 2, 3, 1].forEach((f, k) => { const mixed = f > 1, x = 138 + k * 52, r = mixed ? 15 : 21; ctx.fillStyle = css(block.four[f]); ctx.fillRect(x + 21 - r, y + 50 - r, r * 2, r * 2); });
      U.arrow(ctx, 98, y + 56, 126, y + 56, C.mute); U.arrow(ctx, 352, y + 56, 380, y + 56, C.mute);
      U.text(ctx, 'each picks one', 392, y + 14, C.mute, 11); grid(392, (j) => css(block.four[block.picks[j]]));
      const off = Math.round(Math.sqrt(Math.max(...block.pixels.map((p, j) => dist(p, block.four[block.picks[j]])))));
      U.text(ctx, '64 bytes', 486, y + 46, C.ink, 13); U.text(ctx, 'become 8', 486, y + 64, C.good, 13); if (!U.phone) U.text(ctx, `worst pixel off by ${off}`, 486, y + 82, C.mute, 10.5);
    },
  });
})();
