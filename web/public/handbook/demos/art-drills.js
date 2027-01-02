// Pictures for the eye practice at /art/: pairs from games that differ in one mistake. Also the pictures that are repaired one decision at a time.
// needs: world, artkit
// drill = { id, track, lesson, kind: 'taste'|'check', scene, ask, flaw, why, fix, phone, anim, make(seed, k) -> { good, bad, at } }
// good and bad are fn(ctx, w, h, seconds). k is the size of the mistake: 1 is obvious, 0.22 is the smallest. Only that one thing may differ.
// at = ellipses [x, y, rx, ry] around the mistake, in the same units as the picture, which is 320 wide and 260 high.
// phone = the hardest level (1 to 10) at which the mistake can still be seen on a picture 350 pixels wide.
// Canvas `filter` does nothing in Safari, so a mistake never depends on it: blends, tints and shrunk copies do the work.
(() => {
  const { U, Kit } = ArtKit, { clamp, lerp, css, mix } = U, G = Demo.U, art = Demo.art, FONT = U.FONT;
  const W = 640, H = 520; // what the scenes below are drawn in
  const INK = '#f4efe2', MUTE = '#b9b6c4', GOLD = '#f2b84b', PANEL = '#191c29';
  const drills = [];
  const pick = (seed, a, s = 1) => a[Math.floor(U.hash(seed, s, 77) * a.length)];
  const h01 = (seed, s) => U.hash(seed, s, 31);

  // The art of a scene loads when it is first drawn. A canvas that still shows that picture is drawn again when all of it is there.
  let late = false;
  const shown = new WeakMap(), need = (group) => { if (!art.has(group)) late = true; };

  // paint(ctx, q, seed, seconds, k) draws one picture in W x H. q is the mistake in it: 0 in the good one, k in the other.
  function add({ paint, at, ...d }) {
    const make = (seed, k) => {
      const view = (q) => (c, w, h, t = 0) => {
        const draw = () => { c.save(); c.scale(w / W, h / H); paint(c, q, seed, t, k); c.restore(); };
        late = false; draw(); shown.set(c.canvas, draw);
        if (!late) return;
        const at = c.getTransform();
        void art.settled().then(() => { if (shown.get(c.canvas) !== draw) return; c.save(); c.setTransform(at); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(); c.restore(); });
      };
      const marks = (typeof at === 'function' ? at(seed, k) : at || []).map(([x, y, rx, ry = rx]) => [x / 2, y / 2, rx / 2, ry / 2]);
      return { good: view(0), bad: view(k), at: marks };
    };
    drills.push({ kind: 'taste', ask: 'Which one is better?', ...d, make });
  }

  // Some mistakes vanish when they get small, or stop being one. They end at `low` and not at 0.22.
  const least = (q, low) => (q ? lerp(low, 1, clamp((q - 0.22) / 0.78)) : 0);

  // ---------- Pictures of the demo art ----------
  // The art is cut to hard pixels. It is painted at twice the size of a scene and shrunk, so that its edges come out smooth.
  const X2 = 2, kept = {};
  art.sharpen(X2);
  function keep(key, w, h, paint) {
    const s = art.keep(kept, key, () => { const made = U.surface(w * X2, h * X2), x = made.getContext('2d'); x.scale(X2, X2); paint(x); return made; });
    const keys = Object.keys(kept);
    if (keys.length > 60) delete kept[keys[0]];
    return s;
  }
  const put = (c, image, x, y, w, h) => { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(image, x, y, w, h); };
  const wash = (x, w, h, color, alpha, mode = 'source-atop') => { x.save(); x.globalCompositeOperation = mode; x.globalAlpha = alpha; x.fillStyle = color; x.fillRect(0, 0, w, h); x.restore(); };

  // A place. o = { line, seed, camera, sun, plats: [[x, y, width, depth]], air: [color, alpha] }
  const place = (theme, o = {}) => need(theme) || keep(`place:${theme}:${JSON.stringify(o)}`, W, H, (x) => {
    const { line = 420, seed = 1, camera = 0, sun = true, plats = [], air } = o;
    G.world(x, 0, 0, W, H, { theme, line, seed, camera, sun, ground: true });
    if (air) { x.save(); x.beginPath(); x.rect(0, 0, W, line - 8); x.clip(); wash(x, W, H, air[0], air[1], 'source-over'); x.restore(); }
    for (const [px, py, pw, pd = 26] of plats) G.platform(x, px, py, pw, pd);
  });
  const back = (c, theme, o) => put(c, place(theme, o), 0, 0, W, H);

  // A character or a thing with its feet at (x, y). what: 'robot', 'brute' or the name of a prop.
  // o = { theme, color, run, air, face, tint: [color, alpha], ink: one color for a silhouette, sx, sy, rot, skew: [x, y] for a shadow on the floor, alpha }
  function thing(c, what, x, y, h, o = {}) {
    need(what === 'robot' || what === 'brute' ? what : 'props');
    const { theme = '', color, run, air, tint, ink, hurt } = o, size = Math.ceil(h * 2.1), feet = h * 1.75;
    const image = keep(`thing:${what}:${h}:${JSON.stringify([theme, color, run, air, tint, ink, hurt])}`, size, size, (s) => {
      art.enter(theme);
      if (what === 'robot' || what === 'brute') G.hero(s, size / 2, feet, { h, kind: what, run, air, hurt, ...(color && { color }) });
      else if (what === 'sword') G.blade(s, size * 0.22, size * 0.72, -Math.PI / 4, h * 1.25);
      else G.prop(s, what, size / 2, feet, h, color ? { color } : {});
      if (tint) wash(s, size, size, tint[0], tint[1]);
      if (ink) wash(s, size, size, ink, 1, 'source-in');
    });
    c.save(); c.translate(x, y);
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    if (o.rot) c.rotate(o.rot);
    if (o.skew) c.transform(1, 0, -o.skew[0], -o.skew[1], 0, 0);
    c.scale((o.face || 1) * (o.sx || 1), o.sy || 1);
    put(c, image, -size / 2, -feet, size, size); c.restore();
  }

  // A picture out of focus: shrunk in halves, then drawn large again.
  const soft = new WeakMap(); // by picture, because a place is drawn again when its art has loaded
  function blurred(c, image, r) {
    if (r < 1) return put(c, image, 0, 0, W, H);
    const sizes = soft.get(image) || {}, key = r.toFixed(1); soft.set(image, sizes);
    const s = sizes[key] ||= (() => {
      let from = image, w = W * X2, h = H * X2; const goal = W / r;
      while (w > goal) { w = Math.max(goal, w / 2); h = (w * H) / W; const to = U.surface(w, h); put(to.getContext('2d'), from, 0, 0, to.width, to.height); from = to; }
      return from;
    })();
    c.save(); put(c, s, 0, 0, W, H); c.globalAlpha = 0.5;
    for (const [dx, dy] of [[r / 2, r / 2], [-r / 2, -r / 2]]) put(c, s, dx, dy, W, H);
    c.restore();
  }

  // ---------- Drawing helpers ----------
  const fill = (c, q) => { c.fillStyle = typeof q === 'string' ? q : css(q); c.fillRect(0, 0, W, H); };
  const glow = (c, x, y, r, color, alpha = 1) => { const [L, C, hue] = color; c.fillStyle = U.radial(c, x, y, r, [[0, css([L, C, hue], alpha)], [0.45, css([L, C, hue], alpha * 0.35)], [1, css([L, C, hue], 0)]]); c.fillRect(x - r, y - r, r * 2, r * 2); };
  const oval = (c, x, y, rx, ry, color, rot = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, 7); c.fill(); };
  const rr = (c, x, y, w, h, r, color, line, lw = 2) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (color) { c.fillStyle = color; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } };
  const say = (c, s, x, y, size, o = {}) => { c.font = `${o.w || 500} ${size}px ${o.fam || FONT}`; c.fillStyle = o.color || INK; c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic'; if ('letterSpacing' in c) c.letterSpacing = `${o.track || 0}px`; c.fillText(s, x, y); const w = c.measureText(s).width; if ('letterSpacing' in c) c.letterSpacing = '0px'; return w; };
  // Shadows ignore the scale of the canvas, so they are scaled by hand.
  const shade = (c, color, blur, dx, dy) => { const k = Math.abs(c.getTransform().a); c.shadowColor = color; c.shadowBlur = blur * k; c.shadowOffsetX = dx * k; c.shadowOffsetY = dy * k; };

  // ---------- A view over far land, drawn flat ----------
  const LAND = {
    frost: { top: [0.5, 0.1, 250], low: [0.94, 0.03, 200], far: [0.82, 0.045, 228], near: [0.2, 0.06, 265], sun: [0.99, 0.02, 100] },
    ember: { top: [0.27, 0.09, 12], low: [0.83, 0.14, 62], far: [0.68, 0.12, 42], near: [0.16, 0.06, 12], sun: [0.97, 0.09, 88] },
    jade: { top: [0.42, 0.07, 195], low: [0.92, 0.08, 112], far: [0.76, 0.07, 148], near: [0.2, 0.05, 190], sun: [0.99, 0.05, 108] },
    plum: { top: [0.26, 0.11, 300], low: [0.8, 0.1, 350], far: [0.64, 0.1, 325], near: [0.16, 0.06, 295], sun: [0.97, 0.03, 60] },
  };
  const landOf = (s) => LAND[pick(s, ['frost', 'ember', 'jade', 'plum'], 4)];
  const sky = (c, P) => { c.fillStyle = U.grad(c, 0, 0, 0, 400, [[0, css(P.top)], [0.55, css(mix(P.top, P.low, 0.5))], [1, css(P.low)]]); c.fillRect(0, 0, W, H); };
  function ridge(c, base, amp, f, seed, color) { c.fillStyle = color; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 5) c.lineTo(x, base - amp * (U.fbm((x / W) * f + seed * 3.7, seed, seed, 4) * 1.8 - 0.5)); c.lineTo(W, H); c.fill(); }
  // A tower of an old keep: body, overhanging top, roof or battlements, lit windows.
  function tower(c, x, y, h, color, o = {}) {
    const w = h * (o.slim || 0.2), top = y - h; c.fillStyle = color;
    U.poly(c, [[x - w * 0.62, y], [x - w * 0.46, top + h * 0.22], [x + w * 0.46, top + h * 0.22], [x + w * 0.62, y]], color);
    c.fillRect(x - w * 0.64, top + h * 0.17, w * 1.28, h * 0.08);
    if (o.flat) for (let i = 0; i < 4; i++) c.fillRect(x - w * 0.64 + i * w * 0.36, top + h * 0.12, w * 0.2, h * 0.07);
    else U.poly(c, [[x - w * 0.72, top + h * 0.18], [x, top], [x + w * 0.72, top + h * 0.18]], color);
    if (o.lit) { c.fillStyle = o.lit; for (const [u, v] of [[-0.14, 0.34], [0.1, 0.5]]) c.fillRect(x + w * u, top + h * v, w * 0.13, h * 0.05); }
  }
  // The ledge in front, and who stands on it.
  function ledge(c, P, side = 0) { const X = (u) => (side ? W - u : u), dark = css(mix(P.near, [0.05, 0.02, P.near[2]], 0.4)); U.poly(c, [[X(-5), H], [X(-5), 420], [X(60), 412], [X(150), 416], [X(214), 424], [X(200), 446], [X(232), 470], [X(214), H]], dark); }

  // ---------- A stone floor seen from a little above ----------
  // Light comes from a fire on the left or the right wall, so shadows run away from it and toward us.
  const stone = (hue, side) => keep(`stone:${hue}:${side}`, W, H, (c) => {
    const wall = [0.34, 0.03, hue], R = U.rng(hue + 5), line = 210, fx = side ? 540 : 100;
    fill(c, wall);
    for (let j = 0; j < 6; j++) for (let i = -1; i < 8; i++) { const x = i * 92 + (j % 2) * 46, y = j * 35; rr(c, x + 2, y + 2, 88, 31, 4, css([0.31 + R() * 0.06, 0.03, hue + R() * 14])); }
    c.fillStyle = css([0.5, 0.03, hue + 20]); c.fillRect(0, line, W, H);
    for (let j = 0; j < 7; j++) { const a = line + ((H - line) * (j / 7) ** 1.5), b = line + ((H - line) * ((j + 1) / 7) ** 1.5); for (let i = -7; i < 7; i++) { const px = (u, y) => 320 + (u + (j % 2) * 0.5) * lerp(74, 190, (y - line) / (H - line)); U.poly(c, [[px(i, a) + 2, a + 1.5], [px(i + 1, a) - 2, a + 1.5], [px(i + 1, b) - 2.5, b - 1.5], [px(i, b) + 2.5, b - 1.5]], css([0.56 + R() * 0.07, 0.032, hue + 20 + R() * 12])); } }
    c.fillStyle = U.grad(c, 0, line - 26, 0, line + 26, [[0, 'rgba(10,8,20,0)'], [0.5, 'rgba(10,8,20,.42)'], [1, 'rgba(10,8,20,0)']]); c.fillRect(0, line - 26, W, 52);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = U.radial(c, fx, 170, 620, [[0, '#ffffff'], [0.4, '#e2cfc6'], [1, '#5b5578']]); c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter'; glow(c, fx, 120, 330, [0.72, 0.15, 58], 0.5); c.globalCompositeOperation = 'source-over';
    rr(c, fx - 9, 128, 18, 46, 4, '#2c2030'); U.poly(c, [[fx - 22, 112], [fx + 22, 112], [fx + 13, 134], [fx - 13, 134]], '#3a2c3c');
    U.spline(c, [[fx - 16, 114], [fx - 15, 88], [fx - 3, 54], [fx + 7, 78], [fx + 17, 92], [fx + 15, 114]], { fill: '#f2762e' }); U.spline(c, [[fx - 9, 114], [fx - 6, 94], [fx + 1, 76], [fx + 9, 97], [fx + 8, 114]], { fill: '#ffe08a' });
  });
  const contact = (c, x, y, w, a) => { for (const [k, q] of [[1.15, 0.28], [0.95, 0.4], [0.78, 0.5]]) oval(c, x, y, w * k, w * 0.2 * k, `rgba(14,8,26,${q * a})`); };
  const GEAR = [['chest', 118], ['barrel', 122], ['crate', 116], ['robot', 142]];

  // ---------- A slime, smooth or in pixels ----------
  function slime(c, x, y, r, color, sx = 1, sy = 1) {
    c.save(); c.translate(x, y); c.scale(sx, sy);
    U.spline(c, [[-r, -r * 0.1], [-r * 0.9, -r * 0.8], [-r * 0.45, -r * 1.35], [r * 0.1, -r * 1.5], [r * 0.6, -r * 1.22], [r * 0.95, -r * 0.7], [r, -r * 0.1], [r * 0.6, 0], [-r * 0.6, 0]], { fill: css(color), tension: 0.55 });
    for (const d of [-0.3, 0.3]) oval(c, r * d, -r * 0.72, r * 0.1, r * 0.17, '#17131f');
    c.restore();
  }
  // pillow: 0 = light from one side, 1 = the shade follows the outline.
  function pixelSlime(c, x, y, size, ramp, o = {}) {
    const n = 26, p = size / n, k = ramp.length, side = o.side || -1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1, v = (j + 0.5) / n, low = v > 0.62, ry = low ? 1 : Math.sqrt(Math.max(0, 1 - ((0.62 - v) / 0.56) ** 2)), wide = (low ? 1 - Math.max(0, v - 0.86) * 0.8 : ry) * 0.97;
      if (Math.abs(u) > wide || v < 0.06 || v > 0.97) continue;
      const e = Math.abs(u) / wide, z = Math.sqrt(1 - e * e), up = low ? -0.3 - (v - 0.62) * 1.6 : (0.62 - v) / 0.56, lit = clamp(0.42 + up * 0.42 + side * u * 0.44 + z * 0.1), pil = clamp(Math.min(z, 1.15 - Math.abs(v - 0.55) * 1.7));
      let at = clamp(Math.floor(lerp(lit, pil, o.pillow || 0) * k), 0, k - 1);
      const rim = Math.abs(u) > wide - 2.2 / n || v < 0.06 + 1.2 / n || v > 0.97 - 1.3 / n; if (rim) at = Math.max(0, Math.min(at - 2, 1));
      c.fillStyle = css(ramp[at]); const a = Math.round(i * p), b = Math.round(j * p); c.fillRect(x + a, y + b, Math.round((i + 1) * p) - a + 1, Math.round((j + 1) * p) - b + 1);
    }
    const eye = (i, j, w, h, q) => { c.fillStyle = q; c.fillRect(x + i * p, y + j * p, w * p, h * p); };
    for (const i of [7, 16]) { eye(i, 11, 3, 5, '#17131f'); eye(i, 11, 1, 2, '#fff'); }
    eye(11, 18, 4, 1, '#17131f');
  }

  // ---------- A knight, in flat shapes ----------
  // cols = { steel, cloth, dark, accent, leather }
  function knight(c, x, y, s, q) {
    const P = (pts) => pts.map(([a, b]) => [x + a * s, y - b * s]), shape = (pts, col, d = 0) => U.poly(c, P(pts), css([clamp(col[0] + d), col[1], col[2]])), round = (pts, col, d = 0) => U.spline(c, P(pts), { fill: css([clamp(col[0] + d), col[1], col[2]]), tension: 0.6 });
    round([[-0.14, 0.78], [0.14, 0.78], [0.24, 0.4], [0.3, 0.1], [0.06, 0.06], [-0.22, 0.08], [-0.24, 0.4]], q.accent, -0.06); // cape
    for (const d of [-1, 1]) { shape([[d * 0.02, 0.44], [d * 0.14, 0.44], [d * 0.155, 0.2], [d * 0.05, 0.2]], q.dark, d * 0.03); round([[d * 0.04, 0.24], [d * 0.16, 0.24], [d * 0.16, 0.06], [d * 0.22, 0.01], [d * 0.04, 0.01]], q.leather, d * 0.03); shape([[d * 0.05, 0.27], [d * 0.155, 0.27], [d * 0.145, 0.2], [d * 0.06, 0.2]], q.steel, d * 0.03); }
    shape([[-0.16, 0.78], [0.16, 0.78], [0.13, 0.5], [0.18, 0.33], [-0.18, 0.33], [-0.13, 0.5]], q.cloth); shape([[0, 0.78], [0.16, 0.78], [0.13, 0.5], [0.18, 0.33], [0, 0.33]], q.cloth, -0.06);
    round([[-0.15, 0.8], [0.15, 0.8], [0.16, 0.66], [0, 0.56], [-0.16, 0.66]], q.steel); round([[0.01, 0.8], [0.15, 0.8], [0.16, 0.66], [0.01, 0.57]], q.steel, -0.09);
    shape([[-0.14, 0.52], [0.14, 0.52], [0.145, 0.475], [-0.145, 0.475]], q.leather); shape([[-0.03, 0.53], [0.03, 0.53], [0.03, 0.465], [-0.03, 0.465]], q.accent);
    round([[0.14, 0.78], [0.24, 0.74], [0.27, 0.56], [0.24, 0.44], [0.17, 0.46], [0.18, 0.62]], q.cloth, -0.08); round([[0.17, 0.5], [0.26, 0.5], [0.25, 0.4], [0.18, 0.4]], q.leather);
    shape([[0.205, 0.44], [0.235, 0.44], [0.3, 1.0], [0.275, 1.05], [0.25, 1.0]], [0.9, 0.01, q.steel[2]]); shape([[0.15, 0.5], [0.31, 0.48], [0.31, 0.455], [0.15, 0.475]], q.accent);
    for (const d of [-1, 1]) round([[d * 0.1, 0.82], [d * 0.22, 0.81], [d * 0.25, 0.7], [d * 0.13, 0.69]], q.steel, d < 0 ? 0.05 : -0.06);
    round([[-0.3, 0.68], [-0.06, 0.68], [-0.07, 0.45], [-0.18, 0.3], [-0.29, 0.45]], q.steel, 0.05); round([[-0.275, 0.655], [-0.085, 0.655], [-0.095, 0.46], [-0.18, 0.34], [-0.265, 0.46]], q.cloth); shape([[-0.195, 0.65], [-0.165, 0.65], [-0.165, 0.37], [-0.195, 0.37]], q.accent); shape([[-0.265, 0.57], [-0.095, 0.57], [-0.095, 0.54], [-0.265, 0.54]], q.accent);
    round([[-0.02, 1.0], [0.06, 1.1], [0.2, 1.08], [0.24, 0.95], [0.12, 1.01], [0.05, 0.99]], q.accent); // plume
    round([[-0.1, 0.96], [0, 1.02], [0.1, 0.96], [0.105, 0.84], [0, 0.8], [-0.105, 0.84]], q.steel, 0.03); round([[0.01, 1.01], [0.1, 0.96], [0.105, 0.84], [0.01, 0.805]], q.steel, -0.07); shape([[-0.09, 0.92], [0.09, 0.92], [0.085, 0.885], [0.015, 0.88], [0.015, 0.82], [-0.015, 0.82], [-0.015, 0.88], [-0.085, 0.885]], [0.16, 0.03, q.steel[2]]);
  }

  // ---------- A fighter with joints, in front of a pale disc ----------
  function yard(c, s, x = 320) { const hue = h01(s, 9) * 360; c.fillStyle = U.grad(c, 0, 0, 0, H, [[0, css([0.42, 0.06, hue])], [1, css([0.62, 0.07, hue + 30])]]); c.fillRect(0, 0, W, H); U.circle(c, 320, 225, 190, css([0.9, 0.05, hue + 40])); c.fillStyle = css([0.3, 0.05, hue]); c.fillRect(0, 462, W, H); c.fillStyle = css([0.38, 0.05, hue]); c.fillRect(0, 462, W, 7); oval(c, x, 468, 120, 8, 'rgba(10,8,20,.45)'); }
  // blade = [x, y]: where the sword in the near hand points, y up.
  function fighter(c, x, y, s, pose, o = {}) {
    const p = typeof pose === 'string' ? Kit.POSE[pose] : pose, f = o.flip ? -1 : 1, J = (k) => [x + p[k][0] * s * f, y - p[k][1] * s], hue = o.hue || 0, one = o.ink;
    const [a, b] = [J('ls'), J('rs')], hip = J('ll'), cape = one || css([0.5, 0.17, hue + 190]);
    U.spline(c, [a, b, [hip[0] + 0.02 * s * f, hip[1] + 0.02 * s], [hip[0] - 0.1 * s * f, hip[1] + 0.2 * s], [hip[0] - 0.27 * s * f, hip[1] + 0.17 * s], [hip[0] - 0.17 * s * f, hip[1] - 0.06 * s]], { fill: cape });
    const sword = () => { const [hx, hy] = J('lh'), l = Math.hypot(...o.blade), ux = (o.blade[0] / l) * f, uy = -o.blade[1] / l, L = 0.46 * s, n = 0.016 * s, at = (d, e) => [hx + ux * d - uy * e, hy + uy * d + ux * e]; U.poly(c, [at(-0.05 * s, -n * 0.7), at(0.06 * s, -n), at(L * 0.93, -n), at(L, 0), at(L * 0.93, n), at(0.06 * s, n), at(-0.05 * s, n * 0.7)], one || '#e9eef2'); U.poly(c, [at(0.045 * s, -n * 3.6), at(0.07 * s, -n * 3.6), at(0.07 * s, n * 3.6), at(0.045 * s, n * 3.6)], one || css([0.74, 0.14, 80])); };
    Kit.figure(c, x, y, s, p, one ? { fill: one, flip: o.flip } : { flip: o.flip, cols: { skin: css([0.78, 0.07, 60]), top: css([0.62, 0.05, hue]), legs: css([0.34, 0.05, hue + 10]), hair: css([0.72, 0.03, hue]), shoe: css([0.24, 0.04, hue]) } });
    if (!one) { const h = J('head'); U.spline(c, [[h[0] - 0.062 * s, h[1] + 0.02 * s], [h[0] - 0.06 * s, h[1] - 0.05 * s], [h[0], h[1] - 0.085 * s], [h[0] + 0.06 * s, h[1] - 0.05 * s], [h[0] + 0.062 * s, h[1] + 0.02 * s], [h[0] + 0.03 * s * f, h[1] - 0.012 * s], [h[0] - 0.03 * s * f, h[1] - 0.012 * s]], { fill: css([0.8, 0.02, hue]) }); }
    if (o.blade) sword();
  }

  // ---------- Light and dark ----------
  const ARENAS = [['castle', '#d2583a', '#26263a'], ['cavern', '#e8b64a', '#1c3038'], ['snow', '#5b2b52', '#a9c6cf'], ['desert', '#3f3a78', '#dcb183']];
  add({ id: 'values-flat', track: 'Value', lesson: 'value-grouping', scene: 'arena', flaw: 'Boss and arena share one value', why: 'Boss and wall are almost equally light, so the player cannot see the outline that announces an attack.', fix: 'Turn the screenshot gray. If the boss sinks in, make the wall behind it clearly lighter or darker than the boss.',
    at: [[420, 272, 168, 186]],
    paint(c, q, s) { const [theme, color, wall] = pick(s, ARENAS); back(c, theme, { line: 430, seed: 3 }); if (theme !== 'snow' && theme !== 'desert') glow(c, 420, 270, 270, [0.62, 0.06, 260], 0.5); contact(c, 420, 436, 130, 1); thing(c, 'brute', 420, 440, 300, { theme, color, face: -1, tint: [wall, +(q * 0.8).toFixed(3)] }); thing(c, 'robot', 130, 438, 96, { theme }); } });

  const WAYS = [['cavern', 410], ['night', 410], ['castle', 410]];
  add({ id: 'no-focus', track: 'Value', lesson: 'composition-and-focal-point', scene: 'level', flaw: 'Nothing marks the way out', why: 'The door has the value of the rock around it, so the player walks past the exit and thinks the level is broken.', fix: 'Give the goal the strongest contrast on the screen, for example the only warm light in a cold cave.',
    at: [[520, 216, 74, 84]],
    paint(c, q, s) { const [theme, line] = pick(s, WAYS), sun = false; back(c, theme, { line, seed: 2, sun, plats: [[190, 342, 130, 24], [420, 272, 220, 30]], air: ['#16202c', 0.35] }); const on = 1 - q; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, 520, 210, 190, [0.72, 0.13, 65], 0.95 * on); c.restore(); thing(c, 'door', 520, 274, 112, { theme, tint: ['#222b35', +(0.1 + 0.68 * q).toFixed(3)] }); glow(c, 512, 218, 62, [0.9, 0.13, 82], 0.75 * on); thing(c, 'rock', 352, line + 2, 44, { theme }); thing(c, 'robot', 92, line + 2, 92, { theme }); } });

  const TRAPS = [['dusk', '#55784f'], ['snow', '#9dbcc6'], ['desert', '#c08f58']];
  add({ id: 'trap-hidden', track: 'Value', lesson: 'color-value-hierarchy', scene: 'level', ask: 'Which level is fair to the player?', flaw: 'The spikes look like ground', why: 'The spikes have the color and value of the floor, so the player dies to something they never saw and blames the game.', fix: 'Keep one strong contrast for everything that hurts, and never use it on decoration.',
    at: [[352, 400, 92, 40]],
    paint(c, q, s) { q = least(q, 0.45); const [theme, earth] = pick(s, TRAPS); back(c, theme, { line: 424, seed: 5, plats: [[470, 300, 170, 28]] }); for (const x of [310, 394]) thing(c, 'spikes', x, 430, 48, { theme, tint: q ? [earth, +(0.25 + 0.72 * q).toFixed(3)] : ['#3a1422', 0.1] }); if (q < 1) { c.save(); c.globalAlpha = 1 - q; for (let i = 0; i < 10; i++) U.poly(c, [[272 + i * 16.8, 424], [280 + i * 16.8, 380], [288 + i * 16.8, 424]], i % 2 ? '#e0433a' : '#ff7a5c', '#4a1020', 1.5); c.restore(); } thing(c, 'coin', 556, 288, 40, { theme }); thing(c, 'robot', 130, 426, 96, { theme, run: 1.6 }); } });

  add({ id: 'darker', track: 'Value', kind: 'check', ask: 'Which slime is darker?', lesson: 'local-value', why: 'Hue fools you: yellow feels light and blue feels dark at any value. Two enemies that you tell apart by hue alone become one enemy for a colorblind player.', fix: 'Squint until the color fades and compare again, or look at the picture in gray.',
    paint(c, q, s, t, k) { const L = 0.46 + h01(s, 1) * 0.24, h1 = h01(s, 2) * 360, h2 = h1 + 90 + h01(s, 3) * 180; fill(c, [0.3, 0.012, 260]); fillFloor(c, [0.36, 0.012, 260]); slime(c, 320, 420, 190, q ? [L + lerp(0.035, 0.2, k), 0.12, h2] : [L, 0.12, h1]); } });
  const fillFloor = (c, q) => { c.fillStyle = css(q); c.fillRect(0, 400, W, 120); };

  const SHOTS = [['dusk', 7, '#6fd3cf'], ['city', 3, '#f2b84b'], ['snow', 4, '#e0603c']];
  add({ id: 'edge-everywhere', track: 'Value', lesson: 'edges', scene: 'shot', flaw: 'Every edge equally sharp', why: 'The background is as crisp as the hero, so in a trailer that shows this for one second the eye does not know where to land.', fix: 'Keep the sharpest edges on the subject and soften what lies behind it.', phone: 8,
    at: [[490, 390, 130, 90]],
    paint(c, q, s, t, k) { const [theme, seed, color] = pick(s, SHOTS), o = { line: 470, seed, sun: false }; blurred(c, place(theme, o), q ? lerp(6, 0, Math.min(1, 0.25 + q)) : 6 + 2 * k); oval(c, 220, 500, 130, 14, 'rgba(8,10,20,.45)'); thing(c, 'robot', 220, 505, 380, { theme, color }); } });

  // ---------- Light ----------
  add({ id: 'atmosphere', track: 'Light', lesson: 'atmospheric-perspective', scene: 'vista', flaw: 'Distance is upside down', why: 'Air makes far things paler. Here the far towers are as dark as the near ones, so the player cannot tell the place they can reach from the painted backdrop.', fix: 'Move each layer further back closer to the color of the sky.',
    at: [[420, 205, 170, 90]],
    paint(c, q, s) { const P = landOf(s), sd = s % 9, at = (d) => css(mix(P.far, P.near, lerp(d, 1 - d, q))), L = 5; sky(c, P); glow(c, 210, 130, 220, P.sun, 0.7); U.circle(c, 210, 130, 34, css(P.sun));
      for (let i = 0; i < L; i++) { const d = i / (L - 1), base = 250 + i * 52, color = at(d * 0.86); if (i === 0) { tower(c, 430, 262, 130, color); tower(c, 476, 262, 92, color, { flat: 1 }); } if (i === 1) tower(c, 330, 310, 112, color, { flat: 1 }); if (i === 2) { tower(c, 556, 372, 196, color); tower(c, 604, 372, 130, color, { flat: 1 }); } ridge(c, base, 64 - i * 7, 2.2 + i * 0.5, sd + i * 2, color); }
      ledge(c, P); thing(c, 'robot', 118, 418, 88, { tint: [css(P.near), 0.35] }); } });

  const ROOMS = [265, 30, 200];
  add({ id: 'no-contact', track: 'Light', lesson: 'cast-shadows', scene: 'floor', flaw: 'Things float above the floor', why: 'Without the thin dark line where they touch the ground, the chest and the barrel hover. In a jump the player cannot tell where they will land.', fix: 'Put a small dark shadow right under everything that stands.',
    at: (s) => [[s % 2 ? 250 : 390, 404, 92, 28], [s % 2 ? 470 : 170, 352, 74, 24]],
    paint(c, q, s) { q = least(q, 0.65); const side = s % 2, hue = pick(s, ROOMS), a = 1 - q, x1 = side ? 250 : 390, x2 = side ? 470 : 170; put(c, stone(hue, 1 - side), 0, 0, W, H); const [[n1, h1], [n2, h2]] = pick(s, [[GEAR[0], GEAR[1]], [GEAR[3], GEAR[2]], [GEAR[1], GEAR[0]]], 3); contact(c, x2, 349, h2 * 0.5, a); thing(c, n2, x2, 352, h2, { tint: ['#2a1f45', 0.16] }); contact(c, x1, 400, h1 * 0.62, a); thing(c, n1, x1, 404, h1 * 1.3); } });

  add({ id: 'shadow-direction', track: 'Light', kind: 'check', ask: 'Which shadow fits the fire?', lesson: 'cast-shadows', scene: 'floor', flaw: 'The shadow points the wrong way', why: 'A shadow runs straight away from its light. One that points elsewhere makes the thing look pasted in, and the player starts to look for a second lamp.', fix: 'Draw a line from the lamp through the foot of the object: the shadow lies on it.',
    at: (s) => [[s % 2 ? 300 : 340, 420, 130, 60]],
    paint(c, q, s) { const side = s % 2, x = side ? 300 : 340, dir = side ? -1 : 1, hue = pick(s, ROOMS), [name, h] = pick(s, GEAR, 3), a = q ? lerp(34, 125, q) * (Math.PI / 180) : 0, go = 0.95 + a, size = h * 1.35; put(c, stone(hue, side), 0, 0, W, H);
      const sx = Math.cos(go) * 1.2 * dir, sy = Math.sin(go) * 0.62; c.save(); c.globalAlpha = 0.5; thing(c, name, x, 384, size, { ink: '#160c2a', skew: [sx, Math.abs(sy) < 0.08 ? 0.08 : sy] }); c.restore(); contact(c, x, 382, size * 0.42, 0.8); thing(c, name, x, 386, size, { face: dir }); } });

  const ball = (d, o, flaw) => add({ scene: 'ball', ...d, paint(c, q, s) { const b = { az: pick(s, [-58, -46, 46, 58]), el: pick(s, [36, 44], 2), base: [0.68, 0.14, h01(s, 4) * 360], ground: [0.76, 0.03, 80], amb: 0.24, bounce: 0.4, soft: 0.25, ...o }; Kit.sphere(c, 0, 0, W, H, { ...b, ...(q ? flaw(q, b) : {}) }); } });
  ball({ id: 'frontal-light', track: 'Light', lesson: 'light-direction', flaw: 'Light from the camera', why: 'Light from your own position hides every shadow, so the form turns into a flat disc. A character or an item lit like this looks like a sticker.', fix: 'Move the main light to one side and a little up.', at: [[320, 254, 124, 124]] }, {}, (k, b) => ({ az: b.az * (1 - k * 0.95), el: lerp(b.el, 16, k), amb: lerp(b.amb, 0.5, k) }));
  ball({ id: 'bounce-too-bright', track: 'Light', lesson: 'anatomy-of-shading', flaw: 'Reflected light too bright', why: 'Light in the shadow belongs to the shadow. When it gets as bright as the lit side, the form breaks in two and the player cannot tell where the light comes from.', fix: 'Keep the brightest spot inside the shadow darker than the darkest spot in the light.', at: [[320, 325, 100, 52]] }, { ground: [0.86, 0.02, 80] }, (k) => ({ bounce: lerp(0.9, 4.2, k) }));

  add({ id: 'black-shadow', track: 'Light', lesson: 'warm-light-cool-shadow', scene: 'floor', flaw: 'Shadows filled with black', why: 'A pure black shadow reads as a hole in the floor, and it hides whatever waits in it.', fix: 'Let some sky or bounced light into the shadow: give it a color, often a cool one, and let the floor show through.',
    at: (s) => [[s % 2 ? 250 : 390, 400, 160, 70]],
    paint(c, q, s) { const side = s % 2, X = (x) => (side ? W - x : x); put(c, stone(pick(s, ROOMS), side), 0, 0, W, H); c.save(); c.globalCompositeOperation = 'multiply'; U.poly(c, [[X(236), 272], [X(312), 272], [X(640), 430], [X(640), 520], [X(470), 520]], css(mix([0.56, 0.09, 285], [0.02, 0, 285], q))); c.restore(); if (q) U.poly(c, [[X(236), 272], [X(312), 272], [X(640), 430], [X(640), 520], [X(470), 520]], `rgba(2,2,5,${q * 0.8})`);
      c.fillStyle = U.grad(c, X(230), 0, X(318), 0, [[0, css([0.72, 0.07, 55])], [0.45, css([0.48, 0.05, 20])], [1, css(mix([0.3, 0.05, 290], [0.06, 0.01, 290], q))]]); c.fillRect(Math.min(X(230), X(318)), 0, 88, 278); c.fillStyle = css([0.34, 0.05, 300]); c.fillRect(Math.min(X(218), X(330)), 262, 112, 24);
      thing(c, 'brute', X(484), 452, 120, { color: '#8a78c8', face: side ? 1 : -1, tint: [q ? '#020205' : '#2b2150', +(0.45 + 0.5 * q).toFixed(3)] }); thing(c, 'robot', X(120), 440, 112, { face: side ? -1 : 1 }); } });

  // ---------- Color ----------
  add({ id: 'oversaturated', track: 'Color', lesson: 'color-harmony-and-saturation-budgets', scene: 'level', flaw: 'Everything is saturated', why: 'When grass, sky and rock are as vivid as the coin, the coin no longer calls the player. After an hour the eyes are tired too.', fix: 'Calm the background down and keep the strong color for what the player can take or must avoid.',
    at: [[330, 262, 66, 50]],
    paint(c, q, s) { const theme = pick(s, ['dusk', 'dawn', 'desert', 'city']); back(c, theme, { line: 424, seed: 2 + (s % 3), plats: [[250, 300, 170, 28]] }); if (q) { c.save(); c.globalCompositeOperation = 'saturation'; c.globalAlpha = 0.5 * least(q, 0.48); c.fillStyle = '#ff0000'; c.fillRect(0, 0, W, H); c.restore(); } for (const x of [290, 335, 380]) thing(c, 'coin', x, 286, 38, { theme }); thing(c, 'robot', 120, 426, 100, { theme }); } });

  add({ id: 'hue-soup', track: 'Color', lesson: 'color-schemes', scene: 'knight', flaw: 'Hues without a plan', why: 'Every part of the armor brought its own hue, so the player remembers no color and cannot pick this hero out of a crowd.', fix: 'Choose one family of hues and a single accent, and spend the accent on one or two places.',
    at: [[322, 190, 80, 90], [300, 410, 70, 70]],
    paint(c, q, s) { const h = h01(s, 1) * 360, turn = (col, d, C) => [col[0], lerp(col[1], C, q), col[2] + d * q]; c.fillStyle = U.radial(c, 320, 240, 420, [[0, css([0.86, 0.02, h])], [1, css([0.64, 0.035, h])]]); c.fillRect(0, 0, W, H); oval(c, 322, 492, 130, 12, 'rgba(20,16,40,.3)'); knight(c, 320, 494, 420, { steel: turn([0.78, 0.022, h], 60, 0.1), cloth: turn([0.5, 0.1, h], 150, 0.17), dark: turn([0.31, 0.045, h + 10], -110, 0.13), accent: turn([0.68, 0.16, h + 180], 75, 0.2), leather: turn([0.42, 0.05, h + 20], 215, 0.13) }); } });

  const HULLS = [[[0.88, 0.025, 240], [0.42, 0.09, 255], [0.7, 0.18, 45]], [[0.36, 0.05, 285], [0.72, 0.06, 220], [0.85, 0.16, 92]], [[0.8, 0.06, 95], [0.42, 0.08, 160], [0.62, 0.21, 25]]];
  add({ id: 'equal-shares', track: 'Color', lesson: 'color-proportion', scene: 'ship', flaw: 'Colors in equal shares', why: 'With equal areas no color leads, so the ship has no identity from a distance and the player cannot say which side it is on.', fix: 'Try about 60 percent of one color, 30 of a second and 10 of an accent. It is a starting point and not a law.',
    at: [[320, 130, 50, 74], [150, 388, 62, 50], [490, 388, 62, 50]],
    paint(c, q, s) { const [A, B, C] = pick(s, HULLS); put(c, place('space', { line: 900, seed: 4, sun: false }), 0, 0, W, H); ship(c, A, B, C, q); } });
  function ship(c, A, B, C, q) {
    const both = (pts) => [...pts, ...pts.map(([x, y]) => [W - x, y]).reverse()], body = both([[320, 40], [350, 92], [366, 180], [372, 236], [520, 372], [536, 432], [392, 410], [384, 452], [350, 470]]);
    for (const x of [286, 354]) { glow(c, x, 490, 60, [0.8, 0.14, 220], 0.8); oval(c, x, 478, 11, 30, css([0.95, 0.05, 210])); }
    c.save(); c.beginPath(); body.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.clip(); fill(c, A);
    const wing = lerp(112, 60, q), tip = lerp(188, 124, q), nose = lerp(84, 196, q); c.fillStyle = css(B); c.fillRect(0, 0, 320 - wing, H); c.fillRect(320 + wing, 0, W, H); c.fillStyle = css(C); c.fillRect(0, 0, 320 - tip, H); c.fillRect(320 + tip, 0, W, H); c.fillRect(0, 0, W, nose);
    c.fillStyle = 'rgba(8,8,24,.2)'; c.fillRect(320, 0, W, H); c.strokeStyle = 'rgba(8,8,24,.35)'; c.lineWidth = 3; for (const y of [150, 300, 400]) { c.beginPath(); c.moveTo(100, y + 40); c.lineTo(320, y); c.lineTo(540, y + 40); c.stroke(); } c.restore();
    U.spline(c, [[320, 176], [342, 214], [338, 268], [320, 284], [302, 268], [298, 214]], { fill: '#141a33' }); U.spline(c, [[314, 190], [324, 200], [318, 246], [308, 240]], { fill: 'rgba(190,225,255,.75)' });
  }

  add({ id: 'dead-gradient', track: 'Color', lesson: 'beautiful-gradients', scene: 'sky', flaw: 'The sky goes gray in the middle', why: 'A plain mix of two far colors passes near gray, so the sky behind the level looks dirty where it should glow.', fix: 'Add a colorful stop in the middle, or mix around the color wheel.',
    at: [[330, 210, 250, 56]],
    paint(c, q, s) { const h0 = h01(s, 1) * 360, A = [0.5, 0.17, h0], B = [0.84, 0.14, h0 + 150], ra = U.rgb(...A), rb = U.rgb(...B), P = { near: [0.2, 0.06, h0] }; c.fillStyle = U.grad(c, 0, 0, 0, 420, Array.from({ length: 25 }, (_, i) => { const t = i / 24, a = U.rgb(lerp(A[0], B[0], t), lerp(A[1], B[1], t), h0 + 150 * t), b = ra.map((v, j) => lerp(v, rb[j], t)); return [t, `rgb(${a.map((v, j) => Math.round(lerp(v, b[j], q))).join(',')})`]; })); c.fillRect(0, 0, W, H);
      const far = css([0.42, 0.08, h0 + 30]), near = css([0.24, 0.06, h0]); ridge(c, 430, 46, 2.4, s % 9, far); tower(c, 470, 420, 130, far); tower(c, 520, 420, 88, far, { flat: 1 }); ridge(c, 480, 36, 3, (s % 9) + 4, near); tower(c, 556, 500, 190, near, { flat: 1 }); ledge(c, P); thing(c, 'robot', 120, 418, 84, { tint: [near, 0.5] }); } });

  add({ id: 'no-hue-shift', track: 'Color', lesson: 'palette-ramps', scene: 'sprite', flaw: 'Shades made with black and white', why: 'Shades mixed with black and white turn dusty, and the sprite looks tired next to a colorful tile set.', fix: 'Turn the hue while you shade: shadows toward blue or purple, lights toward yellow.',
    at: [[320, 462, 200, 34]],
    paint(c, q, s) { const h = pick(s, [20, 145, 330, 40, 170]), r = Kit.ramp(h, 6, { shift: 48 * (1 - q), C: lerp(0.14, 0.075, q) }); fill(c, [0.27, 0.02, 270]); c.fillStyle = css([0.33, 0.025, 270]); c.fillRect(0, 372, W, 200); oval(c, 320, 402, 168, 12, 'rgba(6,6,16,.5)'); pixelSlime(c, 138, 50, 364, r, { side: s % 2 ? -1 : 1 }); r.forEach((z, i) => { c.fillStyle = css(z); c.fillRect(140 + i * 60, 440, 60, 44); }); } });

  add({ id: 'warmer', track: 'Color', kind: 'check', ask: 'Which stone wall is warmer?', lesson: 'color-temperature', why: 'Warm grays lean to orange, cool grays to blue. A wall a little too warm makes a cold dungeon feel like a kitchen.', fix: 'Temperature is a comparison: look from one wall to the other and back, never at one alone.', phone: 9,
    paint(c, q, s, t, k) { const d = lerp(0.009, 0.036, k), hue = q ? 245 : 65, R = U.rng(s), L = 0.5 + h01(s, 1) * 0.14; fill(c, [L - 0.2, d, hue]); for (let j = 0; j < 6; j++) for (let i = -1; i < 5; i++) { const x = i * 152 + (j % 2) * 76, y = j * 88; rr(c, x + 5, y + 5, 142, 78, 12, css([L + R() * 0.1, d, hue])); c.fillStyle = css([L + 0.16, d, hue], 0.5); c.fillRect(x + 18, y + 11, 110, 5); } } });

  add({ id: 'more-chroma', track: 'Color', kind: 'check', ask: 'Which crystal is more saturated?', lesson: 'hue-value-chroma', why: 'Both are equally light. Saturation is the distance from gray, and it decides which pickup looks more valuable.', fix: 'Compare each crystal with the gray around it, not with how bright it feels.',
    paint(c, q, s, t, k) { const C = q ? 0.065 : 0.065 + lerp(0.018, 0.06, k), h = h01(s, 2) * 360 + (q ? 25 : 0), f = (pts, d) => U.poly(c, pts, css([0.62 + d, C, h])); fill(c, [0.55, 0, 0]); oval(c, 320, 472, 110, 14, 'rgba(0,0,0,.25)'); f([[320, 40], [320, 210], [210, 170]], 0.14); f([[320, 40], [430, 170], [320, 210]], 0.06); f([[210, 170], [320, 210], [320, 480], [236, 400]], 0); f([[430, 170], [320, 210], [320, 480], [404, 400]], -0.1); } });

  add({ id: 'context-lighter', track: 'Color', kind: 'check', ask: 'Which shield is lighter?', lesson: 'relative-value', why: 'The slot around it pushes the other way: on a dark slot an icon looks lighter than it is. The same gray icon can look disabled in one menu and active in another.', fix: 'Judge an icon on the background it will have in the game.',
    paint(c, q, s, t, k) { const L = 0.54 + h01(s, 1) * 0.08 + (q ? 0 : lerp(0.03, 0.09, k)); fill(c, [0.5, 0, 0]); rr(c, 90, 30, 460, 460, 42, css([q ? 0.2 : 0.9, 0, 0])); U.spline(c, [[320, 120], [436, 160], [426, 300], [320, 404], [214, 300], [204, 160]], { fill: css([L, 0, 0]), tension: 0.35 }); } });

  // ---------- Composition ----------
  add({ id: 'equal-sizes', track: 'Composition', lesson: 'big-medium-small', scene: 'vista', flaw: 'Everything the same size', why: 'Three equal towers have no leader, so the player gets no answer to the question where to go.', fix: 'Make one large, one medium and one small, and let the large one be the goal.',
    at: [[250, 260, 56, 130], [400, 260, 56, 130], [548, 260, 56, 130]],
    paint(c, q, s) { q = least(q, 0.5); const P = landOf(s), f = s % 2, X = (x) => (f ? x : [548, 400, 250][[250, 400, 548].indexOf(x)]), dark = css(mix(P.far, P.near, 0.62)), lit = css([0.86, 0.14, 80]), z = (v) => lerp(v, 210, q); sky(c, P); glow(c, X(400), 200, 260, P.sun, 0.65); ridge(c, 330, 40, 2.4, s % 7, css(mix(P.far, P.near, 0.2))); tower(c, X(400), 400, z(340), dark, { lit, slim: 0.24 }); tower(c, X(548), 402, z(184), dark, { flat: 1, lit, slim: 0.24 }); tower(c, X(250), 402, z(96), dark, { lit, slim: 0.24 }); ridge(c, 418, 20, 3, (s % 7) + 3, css(mix(P.far, P.near, 0.78))); ledge(c, P); thing(c, 'robot', 112, 418, 80, { tint: [css(P.near), 0.3] }); } });

  add({ id: 'tipping', track: 'Composition', lesson: 'balance', scene: 'arena', flaw: 'All the weight on one side', why: 'Boss, rocks and hero crowd one side and the rest of the frame is dead. In a still from a trailer the fight seems to slide out of the picture.', fix: 'Answer a large shape with a small one far out on the other side.',
    at: (s) => [[s % 2 ? 110 : 530, 360, 100, 100]],
    paint(c, q, s) { q = least(q, 0.7); const [theme, color] = pick(s, ARENAS), f = s % 2, X = (x) => (f ? W - x : x); back(c, theme, { line: 430, seed: 6, sun: false }); if (theme === 'castle' || theme === 'cavern') glow(c, X(220), 260, 260, [0.62, 0.06, 260], 0.5); contact(c, X(220), 436, 120, 1); thing(c, 'brute', X(220), 440, 290, { theme, color, face: f ? -1 : 1 }); thing(c, 'rock', X(70), 436, 66, { theme }); const x = lerp(548, 372, q); thing(c, 'robot', X(x), 438, 100, { theme, face: f ? 1 : -1 }); } });

  const TOYS = [['barrel', 46], ['crate', 44], ['flag', 62], ['heart', 34], ['bolt', 40], ['rock', 40], ['flask', 40], ['coin', 34], ['key', 26]];
  const scatter = (s, n) => { const R = U.rng(s + 3); return Array.from({ length: n }, (_, i) => { const [name, h] = TOYS[Math.floor(R() * TOYS.length)], low = i % 2; return [name, 24 + ((i * 173 + R() * 90) % 600), low ? 428 : 80 + R() * 240, h * (1 + R() * 0.5), ['#e0433a', '#6fd3cf', '#f2b84b', '#b48cff', '#74d6a0'][Math.floor(R() * 5)]]; }); };
  add({ id: 'clutter', track: 'Composition', lesson: 'areas-of-rest-and-detail-density', scene: 'level', flaw: 'No place to rest', why: 'Small loud things all over compete with the door and the key, so the player checks every one of them and finds the goal by luck.', fix: 'Take away what the player cannot use. Calm areas are what makes the important spot visible.',
    at: (s, k) => scatter(s, Math.round(4 + k * 22)).slice(0, 3).map(([, x, y, h]) => [x, y - h / 2, h * 0.85]),
    paint(c, q, s, t, k) { const theme = pick(s, ['dusk', 'snow', 'cavern', 'castle']); back(c, theme, { line: 424, seed: 3, sun: false, plats: [[400, 300, 240, 30]] }); glow(c, 530, 236, 130, [0.9, 0.1, 85], 0.55); if (q) for (const [name, x, y, h, color] of scatter(s, Math.round(4 + k * 22))) thing(c, name, x, y, Math.round(h), { theme, color }); thing(c, 'door', 540, 302, 110, { theme }); thing(c, 'key', 250, 408, 34, { theme }); thing(c, 'robot', 100, 426, 96, { theme }); } });

  const NAMES = [['IRON', 'VALE'], ['LAST', 'LANTERN'], ['STAR', 'DIVERS'], ['DEEP', 'KEEP']];
  add({ id: 'crowded', track: 'Composition', lesson: 'negative-space', scene: 'capsule', ask: 'Which store picture works better?', flaw: 'No air around the title', why: 'Enemies, coins and effects fill every gap, so at the size of a store page neither the name nor the hero can be read.', fix: 'One hero, one title and empty space around both.',
    at: [[190, 300, 120, 70], [330, 130, 110, 60]],
    paint(c, q, s, t, k) { const theme = pick(s, ['city', 'night', 'desert']), [a, b] = pick(s, NAMES, 2), R = U.rng(s); back(c, theme, { line: 440, seed: 2, air: ['#14122a', 0.45] }); if (q) { for (let i = 0; i < Math.round(1 + 3 * k); i++) thing(c, 'brute', [330, 90, 220, 600][i], [250, 440, 380, 250][i], [170, 150, 130, 150][i], { theme, color: ['#d2583a', '#6a9a4f', '#8a78c8', '#e8b64a'][i], face: i % 2 ? 1 : -1 }); for (let i = 0; i < 4 + k * 16; i++) thing(c, ['coin', 'bolt', 'heart', 'flask'][i % 4], 30 + R() * 580, 60 + R() * 400, 40, { theme, color: ['#f2b84b', '#f2e24b', '#e0433a', '#6fd3cf'][i % 4] }); } glow(c, 470, 300, 210, [0.85, 0.12, 75], 0.6); thing(c, 'robot', 476, 452, 300, { theme, face: -1 }); c.save(); shade(c, 'rgba(8,6,20,.9)', 10, 0, 4); say(c, a, 34, 104, 86, { w: 800, track: -2 }); say(c, b, 34, 178, b.length > 6 ? 72 : 86, { w: 800, track: -2, color: GOLD }); c.restore(); } });

  add({ id: 'even-rhythm', track: 'Composition', lesson: 'rhythm-and-variation', scene: 'wood', flaw: 'Trees like a fence', why: 'Equal gaps and equal heights look copied and pasted, and the player sees the editor and not a forest.', fix: 'Make groups and gaps, and let one tree stand out.',
    at: [[320, 300, 280, 110]],
    paint(c, q, s) { q = least(q, 0.5); const P = landOf(s), R = U.rng(s), at = [0.05, 0.12, 0.155, 0.31, 0.37, 0.4, 0.44, 0.63, 0.74, 0.78, 0.93], size = [0.7, 1.1, 0.6, 0.5, 1.1, 1.75, 0.9, 0.42, 0.85, 1.3, 0.6], f = s % 2; sky(c, P); ridge(c, 360, 50, 2.5, s % 8, css(mix(P.far, P.near, 0.18))); for (let i = 0; i < 16; i++) Kit.conifer(c, R() * W, 430, 60 + R() * 60, css(mix(P.far, P.near, 0.4))); at.forEach((g, i) => { const u = lerp(g, 0.06 + i * 0.088, q); Kit.conifer(c, (f ? 1 - u : u) * W, 448, 208 * lerp(size[i], 1, q), css(mix(P.far, P.near, 0.8))); }); c.fillStyle = css(mix(P.near, [0.05, 0.02, P.near[2]], 0.3)); c.fillRect(0, 440, W, 90); thing(c, 'robot', f ? 330 : 350, 444, 76, { run: 1.6 }); } });

  add({ id: 'tangent', track: 'Composition', lesson: 'tangents-and-depth-clarity', scene: 'vista', flaw: 'Shapes that just touch', why: 'The moon sits exactly on the tip of the tower. The eye sticks to that point, and near and far seem glued together.', fix: 'Let shapes overlap clearly or leave a clear gap.',
    at: (s) => [[s % 2 ? 240 : 400, 172, 42, 42]],
    paint(c, q, s, t, k) { const P = landOf(s), x = s % 2 ? 240 : 400, r = 64, tip = 172, dark = css(mix(P.far, P.near, 0.7)); sky(c, P); const my = q ? tip - r : tip - r + lerp(0.5, 1.15, k) * r, mx = q ? x : x + lerp(0.25, 0.7, k) * r; glow(c, mx, my, 190, P.sun, 0.6); U.circle(c, mx, my, r, css(P.sun)); ridge(c, 360, 50, 2.4, s % 7, css(mix(P.far, P.near, 0.25))); tower(c, x, 430, 430 - tip, dark, { lit: css([0.86, 0.14, 80]) }); tower(c, x + 58, 430, 150, dark, { flat: 1 }); ridge(c, 440, 26, 3, (s % 7) + 2, css(mix(P.far, P.near, 0.86))); ledge(c, P, s % 2); thing(c, 'robot', s % 2 ? 530 : 110, 418, 82, { face: s % 2 ? -1 : 1, tint: [css(P.near), 0.3] }); } });

  add({ id: 'no-look-room', track: 'Composition', lesson: 'framing-and-crop', scene: 'shot', flaw: 'No room in front of the face', why: 'The hero stares at the edge of the screen and the empty half is behind them, so the player waits for something to come from the wrong side.', fix: 'Leave the larger space on the side a character looks or runs to.',
    at: (s) => [[s % 2 ? 66 : 574, 280, 62, 170]],
    paint(c, q, s, t, k) { const [theme, color] = pick(s, [['city', '#f2b84b'], ['space', '#6fd3cf'], ['snow', '#e0603c'], ['dawn', '#b48cff']]), f = s % 2, x = q ? lerp(345, 505, k) : lerp(255, 175, k); blurred(c, place(theme, { line: 470, seed: 5, sun: false }), 4); oval(c, f ? W - x : x, 498, 110, 12, 'rgba(8,10,20,.45)'); thing(c, 'robot', f ? W - x : x, 502, 350, { theme, color, face: f ? -1 : 1 }); } });

  // ---------- Type and interface ----------
  // A panel over the dimmed game, as menus and tooltips have.
  const dim = (c, theme, a = 0.62) => { back(c, theme, { line: 430, seed: 3 }); c.fillStyle = `rgba(9,10,20,${a})`; c.fillRect(0, 0, W, H); };
  const ITEMS = [
    { art: 'sword', name: 'Frostbite', kind: 'Rare sword', lines: ['Slows an enemy for 2 seconds.', 'Breaks ice walls.'], price: '140', rare: [0.66, 0.14, 245] },
    { art: 'shield', name: 'Old Guard', kind: 'Epic shield', lines: ['Blocks arrows from the front.', 'You move a little slower.'], price: '320', rare: [0.64, 0.17, 305], color: '#b48cff' },
    { art: 'flask', name: 'Ember Oil', kind: 'Common potion', lines: ['Your weapon burns enemies', 'for the next ten hits.'], price: '45', rare: [0.7, 0.13, 150], color: '#ff9a4a' },
  ];
  // hierarchy: 0 = name first, 1 = every line at one size.
  function itemCard(c, s, o = {}) {
    const same = o.hierarchy || 0, loud = same < 0.5, it = pick(s, ITEMS, 6), x = 120, w = 400, y = 14, h = 492, pad = 28, a = css(it.rare), flat = (big, equal) => lerp(big, equal, same), T = (str, Y, size, wt, color) => say(c, str, x + pad, Y, size, { w: wt, color });
    c.save(); shade(c, 'rgba(0,0,0,.6)', 40, 0, 16); rr(c, x, y, w, h, 18, PANEL); c.restore(); rr(c, x, y, w, h, 18, null, css([it.rare[0] - 0.12, it.rare[1], it.rare[2]]), 3);
    c.save(); c.beginPath(); c.roundRect(x + 3, y + 3, w - 6, 176, [16, 16, 0, 0]); c.clip(); c.fillStyle = css([0.28, 0.06, it.rare[2]]); c.fillRect(x, y, w, 180); glow(c, x + w / 2, y + 90, 190, it.rare, 0.75); c.restore();
    thing(c, it.art, x + w / 2 - (it.art === 'sword' ? 8 : 0), it.art === 'sword' ? y + 158 : y + 164, 136, { color: it.color });
    let Y = y + 234; T(it.name, Y, flat(42, 26), loud ? 750 : 500, INK); Y += 32; T(it.kind, Y, flat(23, 26), loud ? 600 : 500, loud ? a : INK); Y += 50;
    it.lines.forEach((l, i) => T(l, Y + i * 32, flat(25, 26), 500, loud ? '#d5d1dd' : INK));
    const by = y + h - pad - 58; U.circle(c, x + pad + 13, by + 30, 13, GOLD, '#a8701c', 3); say(c, it.price, x + pad + 36, by + 41, flat(33, 26), { w: loud ? 700 : 500, color: loud ? GOLD : INK });
    rr(c, x + w - pad - 150, by, 150, 58, 12, GOLD); say(c, 'Buy', x + w - pad - 75, by + 31, 27, { w: 750, color: '#221604', align: 'center', base: 'middle' });
  }

  add({ id: 'card-hierarchy', track: 'Type and UI', lesson: 'type-hierarchy', scene: 'card', flaw: 'Everything at one size', why: 'Name, kind, effect and price have the same size and weight, so the player must read all of it to compare two items in a shop.', fix: 'Decide what is read first, and make that line clearly larger and heavier.',
    at: [[225, 238, 110, 38]], paint(c, q, s) { q = least(q, 0.42); dim(c, pick(s, ['cavern', 'castle', 'night'])); itemCard(c, s, { hierarchy: q }); } });

  const QUESTS = [['The Sunken Bell', 'Old harbor', ['Find the bell under the pier.', 'Bring it back to Mara.'], '2 of 3 parts found'], ['Wolves at Dawn', 'North road', ['Protect the three wagons', 'until they reach the gate.'], '1 of 3 wagons safe'], ['A Cold Forge', 'Iron hill', ['Light the forge again.', 'The smith waits outside.'], '4 of 5 coals found']];
  add({ id: 'card-spacing', track: 'Type and UI', lesson: 'spacing-systems', scene: 'quest', flaw: 'Spacing ignores the groups', why: 'The place name sits nearer to the task than to the title it belongs to, so the player reads two quests where there is one.', fix: 'Keep the gap inside a group clearly smaller than the gap between groups.',
    at: (s, k) => [[162, 128 + lerp(36, 66, least(k, 0.5)), 104, 30]],
    paint(c, q, s) { q = least(q, 0.5); const [title, where, lines, done] = pick(s, QUESTS, 6), gap = (a, b) => lerp(a, b, q); dim(c, pick(s, ['dusk', 'snow', 'desert']), 0.45); c.save(); shade(c, 'rgba(0,0,0,.45)', 30, 0, 12); rr(c, 60, 62, 520, 396, 16, '#efe4c9'); c.restore(); let y = 136; say(c, title, 96, y, 44, { w: 750, color: '#2b2016' }); y += gap(36, 66); say(c, where, 96, y, 25, { w: 600, color: '#9a4a1e' }); y += gap(66, 36); for (const l of lines) { say(c, l, 96, y, 28, { color: '#3b2f22' }); y += 38; } y = 372; rr(c, 96, y, 448, 14, 7, '#cdbd98'); rr(c, 96, y, 448 * 0.66, 14, 7, '#9a4a1e'); say(c, done, 96, y + 46, 24, { w: 600, color: '#5c4c38' }); } });

  const ROWS = [['Music', 0.7], ['Effects', 0.9], ['Screen shake', 1], ['Subtitles', 1], ['Aim assist', 0]];
  add({ id: 'card-align', track: 'Type and UI', lesson: 'grids-and-alignment', scene: 'menu', flaw: 'Left edges don\'t line up', why: 'Each row starts somewhere else, so the eye has to search for the beginning of every setting, and the menu feels unfinished.', fix: 'Give all rows one shared left edge and all controls one shared right edge.', phone: 9,
    at: [[130, 300, 50, 190]],
    paint(c, q, s) { const j = (i) => [0, 24, -14, 34, 10, -18, 22][(i + s) % 7] * q, hue = h01(s, 5) * 360; dim(c, pick(s, ['city', 'space', 'lab'])); rr(c, 70, 24, 500, 472, 16, css([0.24, 0.03, hue])); say(c, 'Settings', 110 + j(0), 92, 44, { w: 750 }); ROWS.forEach(([name, v], i) => { const y = 162 + i * 72; c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(110, y - 46, 420, 2); say(c, name, 110 + j(i + 1), y, 29, { w: 550 }); const right = 530 + j(i + 3) * 0.7; if (i < 2) { rr(c, right - 150, y - 14, 150, 9, 5, 'rgba(255,255,255,.2)'); rr(c, right - 150, y - 14, 150 * v, 9, 5, css([0.75, 0.13, hue + 60])); U.circle(c, right - 150 + 150 * v, y - 10, 12, INK); } else { rr(c, right - 64, y - 28, 64, 34, 17, v ? css([0.66, 0.13, hue + 60]) : 'rgba(255,255,255,.2)'); U.circle(c, right - (v ? 17 : 47), y - 11, 13, INK); } }); } });

  const TALK = [['Mara', ['The lake froze in one night.', 'My brother went out to look', 'and did not come back.'], '#8a4a2c', '#e2ae88'], ['Captain Oto', ['Your ship is ready. Fly low', 'over the mines, and do not', 'answer if somebody calls.'], '#2b2a33', '#9a6546'], ['Ilse', ['I can open that gate for you.', 'But first tell me who sent', 'you, and I want a name.'], '#b98a4a', '#edc4a3']];
  function dialog(c, s, o = {}) {
    const g = { leading: 0, padding: 0, ...o }, [name, lines, hair, skin] = pick(s, TALK, 6), theme = pick(s, ['snow', 'space', 'dusk']), hue = h01(s, 5) * 360; back(c, theme, { line: 300, seed: 5 }); thing(c, 'robot', 470, 302, 120, { theme, face: -1 });
    const x = 20, y = 262, w = 600, h = 240, pad = lerp(30, 4, g.padding); rr(c, x, y, w, h, 16, 'rgba(17,18,32,.95)', css([0.6, 0.08, hue]), 3);
    c.save(); c.beginPath(); c.roundRect(x + lerp(24, 3, g.padding), y + lerp(26, 3, g.padding), 160, 188, 10); c.clip(); c.fillStyle = css([0.62, 0.09, hue]); c.fillRect(x, y, 200, h); Kit.face(c, x + lerp(104, 83, g.padding), y + lerp(128, 105, g.padding), 176, { hair, skin, mouth: -0.2, brow: 0.3 }); c.restore();
    const tx = x + 184 + pad - lerp(0, 18, g.padding), lead = lerp(38, 23, g.leading); let Y = y + lerp(62, 31, g.padding); say(c, name, tx, Y, 30, { w: 750, color: GOLD }); Y += 47; for (const l of lines) { say(c, l, tx, Y, 26); Y += lead; }
  }
  add({ id: 'card-leading', track: 'Type and UI', lesson: 'line-length-and-leading', scene: 'dialog', flaw: 'Lines of text too tight', why: 'The lines of the dialog nearly touch, so the eye slips from one to the next. Players who read slowly press skip.', fix: 'Start at about 1.4 times the letter size from line to line, and give long lines a little more.',
    at: [[400, 395, 190, 62]], paint(c, q, s) { q = least(q, 0.5); dialog(c, s, { leading: q }); } });
  add({ id: 'card-padding', track: 'Type and UI', lesson: 'spacing-systems', scene: 'dialog', flaw: 'Content glued to the border', why: 'Portrait and words press against the frame of the dialog box, so the frame is read together with the letters.', fix: 'Keep at least as much space inside the border as there is between the parts.',
    at: [[110, 300, 100, 48], [330, 296, 110, 40]], paint(c, q, s) { q = least(q, 0.45); dialog(c, s, { padding: q }); } });

  const heart = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.9, y - r * 0.2, x - r, y - r * 1.5, x, y - r * 0.45); c.bezierCurveTo(x + r, y - r * 1.5, x + r * 1.9, y - r * 0.2, x, y + r); c.fill(); };
  const play = (c, theme, s) => { back(c, theme, { line: 400, seed: 2 + (s % 4), plats: [[420, 290, 160, 26]] }); contact(c, 250, 402, 46, 0.7); thing(c, 'robot', 250, 402, 110, { theme, run: 1.6 }); thing(c, 'brute', 490, 292, 92, { theme, color: '#d2583a', face: -1 }); };
  const ORDERS = [['Reach the lighthouse', 'The bridge falls at night'], ['Find the red key', 'Somebody hid it in the well'], ['Follow the brown horse', 'It knows the way home']];
  add({ id: 'card-contrast', track: 'Type and UI', lesson: 'readable-text', scene: 'hud', flaw: 'Text melts into the scene', why: 'The task is written straight on a bright sky. It reads in the dark cave where it was tested and disappears here.', fix: 'Put a dark panel or an outline behind it. Aim for at least 4.5 to 1 against the lightest spot behind the letters.',
    at: [[200, 78, 180, 52]],
    paint(c, q, s) { q = least(q, 0.62); const [a, b] = pick(s, ORDERS, 6); play(c, pick(s, ['snow', 'dusk', 'desert']), s); rr(c, 22, 24, 400, 108, 14, `rgba(14,16,28,${0.84 * (1 - q)})`); say(c, a, 44, 70, 32, { w: 700, color: INK }); say(c, b, 44, 108, 25, { color: '#e3dfe8' }); for (let i = 0; i < 3; i++) heart(c, 490 + i * 46, 60, 16, i < 2 ? '#e0433a' : '#3a2a38'); } });

  add({ id: 'poster-margin', track: 'Type and UI', lesson: 'negative-space', scene: 'hud', flaw: 'The HUD presses against the edge', why: 'Hearts and numbers touch the border of the screen. Some TVs and phones cut that strip off, and everywhere else it feels cramped.', fix: 'Keep a margin, the same on all sides, and test it on a TV and on a phone with a camera hole.',
    at: [[90, 42, 100, 46], [560, 480, 90, 46]],
    paint(c, q, s) { q = least(q, 0.5); const m = lerp(34, 1, q); play(c, pick(s, ['cavern', 'night', 'city', 'castle']), s); for (let i = 0; i < 3; i++) heart(c, m + 19 + i * 48, m + 18, 17, i < 2 ? '#ef4a40' : '#4a3646'); c.save(); shade(c, 'rgba(0,0,0,.8)', 6, 0, 2); say(c, '12 / 48', W - m, H - m - 2, 42, { w: 750, align: 'right' }); say(c, '2,450', W - m, m + 30, 36, { w: 700, align: 'right', color: GOLD }); say(c, 'Level 3', m, H - m - 2, 32, { w: 650 }); c.restore(); } });

  add({ id: 'card-shadow', track: 'Type and UI', lesson: 'depth-and-shadows', scene: 'menu', flaw: 'One hard dark shadow', why: 'A black shadow with a hard edge is the darkest thing in the menu, so it gets looked at before the words on the button.', fix: 'Stack two or three soft, faint shadows that fall straight down. A hard one can be right in a comic or pixel style, if everything follows it.',
    at: [[480, 440, 110, 60]],
    paint(c, q, s) { const hue = h01(s, 5) * 360; fill(c, [0.9, 0.035, hue]); for (let i = 0; i < 9; i++) oval(c, (i * 157) % 700, 40 + ((i * 97) % 480), 60, 60, css([0.87, 0.045, hue + 20])); const soft = (x, y, w, h, r, color) => { c.save(); for (const [dy, b, a] of [[2, 4, 0.14], [10, 22, 0.13], [26, 50, 0.1]]) { shade(c, `rgba(50,30,60,${a * (1 - q)})`, b, 0, dy); rr(c, x, y, w, h, r, color); } shade(c, `rgba(0,0,0,${0.2 + 0.75 * q})`, 2, 14 * q, 14 * q); if (q) rr(c, x, y, w, h, r, color); c.restore(); rr(c, x, y, w, h, r, color); };
      soft(110, 46, 420, 406, 26, '#fffdf8'); say(c, 'Pause', 320, 122, 46, { w: 750, color: '#2c2536', align: 'center' }); [['Continue', css([0.58, 0.16, hue + 180]), '#fff'], ['Settings', '#efeaf2', '#3a3245'], ['Quit to title', '#efeaf2', '#3a3245']].forEach(([label, color, ink], i) => { soft(160, 160 + i * 90, 320, 66, 16, color); say(c, label, 320, 194 + i * 90, 29, { w: 650, color: ink, align: 'center', base: 'middle' }); }); } });

  add({ id: 'card-badges', track: 'Type and UI', lesson: 'interface-color', scene: 'card', flaw: 'Too many accent colors', why: 'An accent color says "act here". With a sticker for everything, the Buy button is one more sticker and the player looks for the way to pay.', fix: 'Keep the accent for the one thing to press, and say the rest in quiet text.',
    at: (s, k) => [[200, 48, 92, 34], ...(k > 0.5 ? [[440, 48, 92, 34]] : [])],
    paint(c, q, s) { dim(c, pick(s, ['city', 'lab', 'desert'])); itemCard(c, s); if (!q) return; const n = q > 0.8 ? 6 : q > 0.5 ? 4 : q > 0.3 ? 3 : 2; [['NEW', 138, 30, [0.62, 0.2, 145]], ['HOT', 410, 30, [0.6, 0.22, 25]], ['SALE', 138, 146, [0.58, 0.21, 350]], ['TOP 10', 384, 146, [0.55, 0.2, 265]], ['-20%', 264, 462, [0.62, 0.2, 145]], ['LAST ONE', 360, 228, [0.55, 0.22, 310]]].slice(0, n).forEach(([label, x, y, col]) => { c.font = `750 22px ${FONT}`; const w = c.measureText(label).width + 24; rr(c, x, y, w, 34, 7, css(col)); say(c, label, x + 12, y + 25, 22, { w: 750, color: '#fff' });}); } });

  // A title screen: the name of the game and three choices.
  const TITLES = [['Hollow', 'Tide'], ['Ember', 'Road'], ['Glass', 'Moon'], ['Night', 'Ferry']], MENU = ['New game', 'Continue', 'Options'];
  function title(c, s, o = {}) {
    const g = { fonts: 0, align: 0, track: 0, ...o }, P = landOf(s), lines = pick(s, TITLES, 6), far = css(mix(P.far, P.near, 0.3)), mid = css(mix(P.far, P.near, 0.7)); sky(c, { ...P, top: mix(P.top, P.near, 0.3) }); c.fillStyle = U.grad(c, 0, 0, 430, 0, [[0, css(P.near, 0.72)], [1, css(P.near, 0)]]); c.fillRect(0, 0, W, H); glow(c, 500, 170, 190, P.sun, 0.7); U.circle(c, 500, 170, 46, css(P.sun)); ridge(c, 410, 50, 2.5, s % 7, far); tower(c, 500, 440, 220, mid); tower(c, 556, 440, 140, mid, { flat: 1 }); ridge(c, 456, 24, 3, (s % 7) + 3, css(mix(P.far, P.near, 0.9)));
    const off = (i) => [0, 78, 42, 8, 62][i] * g.align, fam = (i) => (g.fonts ? [['Georgia, serif', 800], ['"Comic Sans MS", "Chalkboard SE", cursive', 700], ['"Courier New", monospace', 700], ['Impact, "Arial Narrow", sans-serif', 500], ['"Times New Roman", serif', 500]][i] : [FONT, i < 2 ? 800 : 600]), many = g.fonts > 0.7 ? 5 : g.fonts > 0.45 ? 3 : 2;
    c.save(); shade(c, 'rgba(0,0,0,.35)', 12, 0, 3); lines.forEach((l, i) => { const [f, w] = g.fonts && i >= 5 - many ? fam(i) : [FONT, 800]; say(c, l, 48 + off(i), 128 + i * 92, 104, { w, fam: f, track: lerp(-3, 24, g.track) }); }); MENU.forEach((l, i) => { const [f, w] = g.fonts && i + 2 >= 5 - many ? fam(i + 2) : [FONT, 600]; say(c, l, 52 + off(i + 2), 322 + i * 54, 34, { w, fam: f, color: i ? INK : GOLD }); }); c.restore();
  }
  add({ id: 'poster-fonts', track: 'Type and UI', lesson: 'pairing-type', scene: 'title', flaw: 'Too many typefaces', why: 'Each line speaks in another voice, so the title screen gives no idea what kind of game this is.', fix: 'Use one family, or two that clearly differ: one for the name and one for everything else.',
    at: [[150, 366, 130, 84]], paint(c, q, s) { title(c, s, { fonts: q }); } });
  add({ id: 'poster-align', track: 'Type and UI', lesson: 'grids-and-alignment', scene: 'title', flaw: 'Lines start anywhere', why: 'Every line starts somewhere else, so name and menu do not look like one thing and each choice has to be found again.', fix: 'Pick one invisible edge and let every line start on it.',
    at: [[80, 366, 66, 92], [80, 180, 66, 92]], paint(c, q, s) { title(c, s, { align: q }); } });
  add({ id: 'poster-tracking', track: 'Type and UI', lesson: 'kerning-and-tracking', scene: 'title', flaw: 'Big letters spaced too wide', why: 'Loose spacing makes the name fall apart into letters, and a player who sees it for a second does not remember the word.', fix: 'Large lower-case letters usually need a little less space between them, not more.',
    at: [[215, 150, 190, 104]], paint(c, q, s) { q = least(q, 0.5); title(c, s, { track: q }); } });

  add({ id: 'poster-hierarchy', track: 'Type and UI', lesson: 'visual-hierarchy', scene: 'capsule', ask: 'Which store picture works better?', flaw: 'No clear first read', why: 'A store shows this picture as small as a stamp. When the name is as small as the slogan, nobody can read which game it is.', fix: 'Shrink the picture to 120 pixels. If you cannot read the name, make it larger and drop the rest.',
    at: [[180, 130, 170, 100]],
    paint(c, q, s) { q = least(q, 0.5); const theme = pick(s, ['dawn', 'snow', 'cavern']), [a, b] = pick(s, NAMES, 2), z = (v) => lerp(v, 34, q), big = z(b.length > 6 ? 80 : 94); back(c, theme, { line: 440, seed: 4, air: ['#14122a', 0.42] }); glow(c, 480, 300, 220, [0.85, 0.12, 75], 0.5); thing(c, 'robot', 500, 454, 290, { theme, face: -1, color: '#f2b84b' }); c.save(); shade(c, 'rgba(8,6,20,.8)', 8, 0, 3); const y = 50 + big * 0.72; say(c, a, 36, y, big, { w: lerp(800, 600, q), track: -1 }); say(c, b, 36, y + big * 0.98, big, { w: lerp(800, 600, q), track: -1, color: q > 0.5 ? INK : GOLD }); const Y = y + big * 0.98 + 50; say(c, 'A long way down', 38, Y, 27, { w: 550 }); say(c, 'Coming this spring', 38, Y + 38, 27, { w: 550 }); c.restore(); } });

  // Six ability icons in a box of 100 units. st(width) strokes the path that was begun.
  const ABILITIES = [
    (c) => { c.moveTo(20, 80); c.lineTo(78, 22); c.moveTo(18, 56); c.lineTo(44, 82); },
    (c) => { c.moveTo(50, 12); c.lineTo(82, 24); c.lineTo(78, 60); c.lineTo(50, 88); c.lineTo(22, 60); c.lineTo(18, 24); c.closePath(); },
    (c) => { c.moveTo(58, 10); c.lineTo(26, 54); c.lineTo(50, 54); c.lineTo(42, 90); c.lineTo(76, 42); c.lineTo(52, 42); c.closePath(); },
    (c) => { c.moveTo(38, 14); c.lineTo(62, 14); c.moveTo(43, 14); c.lineTo(43, 38); c.lineTo(20, 76); c.lineTo(28, 88); c.lineTo(72, 88); c.lineTo(80, 76); c.lineTo(57, 38); c.lineTo(57, 14); c.moveTo(31, 62); c.lineTo(69, 62); },
    (c) => { c.moveTo(50, 10); c.bezierCurveTo(56, 34, 82, 42, 78, 66); c.bezierCurveTo(74, 94, 26, 94, 22, 66); c.bezierCurveTo(20, 48, 36, 44, 34, 28); c.bezierCurveTo(46, 32, 52, 22, 50, 10); },
    (c) => { c.moveTo(14, 50); c.bezierCurveTo(30, 22, 70, 22, 86, 50); c.bezierCurveTo(70, 78, 30, 78, 14, 50); c.moveTo(62, 50); c.arc(50, 50, 12, 0, 7); },
  ];
  add({ id: 'icons', track: 'Type and UI', lesson: 'icon-systems', scene: 'hotbar', flaw: 'Icons from different families', why: 'Thick and thin, filled and outlined, large and small: the player thinks that the difference means something, such as an ability that is not ready.', fix: 'Choose one line width, one corner style and one visual size for the whole bar.', phone: 9,
    at: [[320, 190, 92, 92], [126, 372, 92, 92]],
    paint(c, q, s) { q = least(q, 0.45); const hue = h01(s, 1) * 360; dim(c, pick(s, ['castle', 'space', 'night']), 0.5); ABILITIES.forEach((draw, i) => { const n = (i + s) % 6, x = 42 + (i % 3) * 194, y = 88 + Math.floor(i / 3) * 184, wide = lerp(8, [3, 15, 5, 8, 12, 2.5][n], q), z = lerp(1.06, [1.06, 0.72, 1.2, 0.86, 1.28, 0.9][n], q), solid = i < 5 && (n === 1 || n === 4) ? q : 0; rr(c, x, y, 168, 160, 18, css([0.27, 0.05, hue]), css([0.5, 0.07, hue]), 3); c.save(); c.translate(x + 84, y + 80); c.scale(z, z); c.translate(-50, -50); c.beginPath(); draw(c); c.lineWidth = wide; c.lineCap = c.lineJoin = q > 0.4 && n % 2 ? 'miter' : 'round'; if (q > 0.4 && n % 2) c.lineCap = 'butt'; if (solid) { c.fillStyle = css([0.9, 0.05, hue + 60], solid); c.fill(); } c.strokeStyle = css([0.9, 0.05, hue + 60]); c.stroke(); c.restore(); }); } });

  const GUNS = [['Crossbow', 'Axe', 'Traps', 'Torch', 'Fists'], ['Cannon', 'Laser', 'Mines', 'Drone', 'Ram'], ['Fire', 'Ice', 'Thunder', 'Poison', 'Wind']];
  add({ id: 'chart-rainbow', track: 'Type and UI', lesson: 'chart-design', scene: 'chart', flaw: 'Every bar shouts', why: 'After a match the player wants one answer: what did the most damage? A rainbow and a loud grid hide it.', fix: 'Give one bar the strong color and keep the rest quiet. Color should mean something.',
    at: [[350, 290, 250, 150]],
    paint(c, q, s, t, k) { const R = U.rng(s), v = Array.from({ length: 5 }, () => 0.25 + R() * 0.55).sort((a, b) => b - a), h0 = R() * 360, names = pick(s, GUNS, 6); v[0] = Math.min(0.96, v[0] + 0.16); fill(c, [0.2, 0.025, h0]); say(c, 'Damage', 48, 82, 44, { w: 750 }); if (q) for (let i = 0; i <= 8; i++) { c.fillStyle = `rgba(255,255,255,${0.12 + 0.4 * k})`; c.fillRect(200 + i * 49, 118, 2, 372); } v.forEach((z, i) => { const y = 130 + i * 74, calm = [0.48, 0.03, h0], hot = [0.72, 0.17, 50]; say(c, names[i], 48, y + 34, 28, { w: i ? 500 : 700, color: i && !q ? '#cfcad6' : INK }); rr(c, 200, y, 392 * z, 48, 6, css(q ? mix(i ? calm : hot, [0.68, 0.2, 50 + i * 72], lerp(0.35, 1, k)) : i ? calm : hot)); }); } });

  add({ id: 'optical-center', track: 'Type and UI', kind: 'check', ask: 'In which button does the triangle look centered?', lesson: 'icon-systems', scene: 'button', why: 'A triangle has more mass near its flat side. Centered by its box it looks too far left, and the biggest button on the title screen looks like a mistake.', fix: 'Push the triangle a little toward its tip until both sides feel equal, and check it in a mirror.', at: [[320, 256, 96, 96]], phone: 9,
    paint(c, q, s, t, k) { const P = landOf(s), e = q ? lerp(1, 1.9, k) : 0; sky(c, P); ridge(c, 360, 60, 2.5, s % 7, css(mix(P.far, P.near, 0.35))); ridge(c, 450, 40, 3, (s % 7) + 3, css(mix(P.far, P.near, 0.8))); const r = 158; c.save(); shade(c, 'rgba(0,0,0,.4)', 26, 0, 12); U.circle(c, 320, 256, r, '#fff8e8'); c.restore(); U.circle(c, 320, 256, r - 12, css([0.55, 0.17, P.top[2] + 160])); const a = r * 0.5, x = 320 - a * 0.866 + a * 1.732 * 0.167 * (1 - e); U.poly(c, [[x, 256 - a], [x + a * 1.732, 256], [x, 256 + a]], '#fff8e8', '#fff8e8', 8); } });

  add({ id: 'kerning', track: 'Type and UI', kind: 'check', ask: 'Which logo is spaced evenly?', lesson: 'kerning-and-tracking', scene: 'logo', why: 'One gap is wider than the others, so the name reads as two words. A logo is seen thousands of times, and so is its mistake.', fix: 'Compare the areas between the letters, not the distances. Letters such as A and V usually move closer.',
    at: (s) => [[gapX(s), 262, 46, 92]],
    paint(c, q, s, t, k) { const { word, z, xs, left, i0 } = logo(c, s), h = h01(s, 2) * 360; c.fillStyle = U.grad(c, 0, 0, 0, H, [[0, css([0.24, 0.08, h])], [1, css([0.42, 0.13, h + 40])]]); c.fillRect(0, 0, W, H); for (let i = 0; i < 14; i++) { c.save(); c.translate(320, 250); c.rotate((i / 14) * 6.283); U.poly(c, [[0, 0], [620, -46], [620, 46]], css([0.5, 0.12, h + 30], 0.22)); c.restore(); } const e = q ? lerp(0.35, 1, k) : 0; c.save(); shade(c, 'rgba(0,0,0,.45)', 14, 0, 8); [...word].forEach((l, i) => say(c, l, left + xs[i] + (i > i0 ? 0.5 : -0.5) * e * z * 0.2, 250 + z * 0.36, z, { w: 800, color: css([0.95, 0.05, h + 60]) })); c.restore(); rr(c, 150, 372, 340, 5, 3, css([0.8, 0.12, h + 60])); } });
  const WORDS = ['VALKYR', 'AVATAR', 'LAVA', 'WAYFAR', 'TYRANT'];
  const gapAt = (s, word) => 1 + Math.floor(h01(s, 3) * (word.length - 2));
  function logo(c, s) { const word = pick(s, WORDS), set = (z) => { c.font = `800 ${z}px ${FONT}`; }; set(100); const z = (100 * W * 0.8) / c.measureText(word).width; set(z); const xs = [...word].map((l, i) => c.measureText(word.slice(0, i + 1)).width - c.measureText(l).width); return { word, z, xs, left: (W - c.measureText(word).width) / 2, i0: gapAt(s, word) }; }
  const gapX = (s) => { const { xs, left, i0 } = logo(U.surface(1, 1).getContext('2d'), s); return left + xs[i0 + 1]; };

  const ALERTS = [['Out of ammo', 'Find a crate to reload.'], ['Inventory full', 'Drop something to take this.'], ['Storm in 2 minutes', 'Get back to the camp.']];
  add({ id: 'contrast-pass', track: 'Type and UI', kind: 'check', ask: 'Which message passes 4.5 to 1?', lesson: 'readable-text', scene: 'message', why: 'The ratio compares lightness only, so a strong color does not help if it is as light as the panel. Xbox asks for 4.5 to 1 for ordinary text.', fix: 'Measure it with a contrast checker. If it fails, change the lightness and leave the hue alone.',
    at: [[320, 262, 250, 84]],
    paint(c, q, s, t, k) { const h = h01(s, 1) * 360, find = (r) => { let L = 0.9; for (; L > 0.1; L -= 0.004) if (U.contrast(U.rgb(L, 0.13, h), [255, 255, 255]) >= r) break; return L; }, color = css([find(q ? lerp(3.7, 2.1, k) : 4.6), 0.13, h]), [a, b] = pick(s, ALERTS, 6); dim(c, pick(s, ['desert', 'lab', 'dusk']), 0.25); rr(c, 50, 140, 540, 220, 24, '#ffffff'); say(c, a, 320, 246, 52, { w: 700, align: 'center', color }); say(c, b, 320, 304, 32, { w: 550, align: 'center', color }); } });

  // ---------- Form and figure ----------
  add({ id: 'cup-axis', track: 'Form and figure', kind: 'check', ask: 'Which mug is drawn correctly?', lesson: 'ellipses', scene: 'mug', why: 'The rim leans the wrong way, so the mug looks bent. The player feels that the prop is off, even if they cannot say why.', fix: 'Draw the axis of the mug first. The long side of the rim always stands at a right angle to it, however the mug is tilted.',
    at: (s) => { const a = pick(s, [-0.5, 0.45, 0.6, -0.62]); return [[320 + Math.sin(a) * 120, 250 - Math.cos(a) * 120, 126, 70]]; },
    paint(c, q, s) { const tilt = pick(s, [-0.5, 0.45, 0.6, -0.62]), sk = (tilt > 0 ? -1 : 1) * (q ? lerp(0.13, 0.5, q) : 0), hue = h01(s, 2) * 360; fill(c, [0.34, 0.04, 50]); for (let i = 0; i < 5; i++) { c.fillStyle = css([0.38 + (i % 2) * 0.025, 0.045, 50]); c.fillRect(0, i * 106, W, 101); } c.save(); c.translate(320, 250); c.rotate(tilt); const r = 104, h2 = 118, cap = (y, x = 1) => { c.beginPath(); c.ellipse(0, y, r * x, 34 * x, 0, 0, 7); }, wood = U.grad(c, -r, 0, r, 0, [[0, css([0.52, 0.09, 58])], [0.3, css([0.72, 0.1, 68])], [1, css([0.34, 0.07, 42])]]);
      c.strokeStyle = css([0.44, 0.08, 50]); c.lineWidth = 24; c.beginPath(); c.ellipse(r + 6, 10, 54, 66, 0, -1.5, 1.5); c.stroke(); c.fillStyle = wood; cap(h2); c.fill(); c.fillRect(-r, -h2, r * 2, h2 * 2); for (const x of [-62, -14, 40, 78]) { c.fillStyle = 'rgba(40,20,10,.28)'; c.fillRect(x, -h2, 3, h2 * 2 + 24); }
      for (const y of [-64, 70]) { c.strokeStyle = css([0.74, 0.05, hue]); c.lineWidth = 15; c.beginPath(); c.ellipse(0, y, r, 34, 0, 0, Math.PI); c.stroke(); } c.beginPath(); c.ellipse(0, -h2, (r / Math.cos(sk)) * 0.99, 34, sk, 0, 7); c.fillStyle = css([0.28, 0.06, 45]); c.fill(); c.lineWidth = 9; c.strokeStyle = css([0.8, 0.09, 72]); c.stroke(); c.save(); c.clip(); oval(c, 0, -h2 + 14, r * 0.95, 30, css([0.82, 0.13, 85]), sk); c.restore(); c.restore(); } });

  add({ id: 'eye-line', track: 'Form and figure', kind: 'check', ask: 'Which portrait has adult proportions?', lesson: 'head-construction', scene: 'portrait', why: 'With the eyes too high there is no room for a brain, and a serious character looks silly in every dialog.', fix: 'Put the eyes halfway between the top of the skull and the chin. Lower them on purpose for a child.',
    at: (s, k) => [[320, 258 - 2 * lerp(20, 62, k) * 0.7, 120, 40]],
    paint(c, q, s) { const o = { hair: pick(s, ['#43302b', '#8a5a34', '#2b2a33', '#b98a4a']), skin: pick(s, ['#e2ae88', '#c98d66', '#9a6546', '#edc4a3'], 2), mouth: 0.2 }, hue = h01(s, 5) * 360, e = q ? 0.5 - lerp(0.05, 0.16, q) : 0.5; fill(c, [0.24, 0.03, hue]); c.save(); c.beginPath(); c.roundRect(110, 20, 420, 480, 22); c.clip(); c.fillStyle = U.radial(c, 320, 200, 380, [[0, css([0.74, 0.08, hue])], [1, css([0.48, 0.09, hue + 20])]]); c.fillRect(0, 0, W, H); U.spline(c, [[150, 530], [180, 448], [270, 420], [320, 436], [370, 420], [460, 448], [490, 530]], { fill: css([0.4, 0.08, hue + 180]) }); Kit.face(c, 320, 246, 380, { ...o, eyeY: e, noseY: lerp(e, 1, 0.45), mouthY: lerp(e, 1, 0.66) }); c.restore(); rr(c, 110, 20, 420, 480, 22, null, css([0.78, 0.12, 82]), 7); } });

  add({ id: 'perspective-edge', track: 'Form and figure', kind: 'check', ask: 'Which crate is in correct perspective?', lesson: 'linear-perspective', scene: 'crate', why: 'The edges of one side do not run to the same point, so the crate looks warped and the player misjudges what fits behind it.', fix: 'Extend the top and bottom edges of a side: parallel edges must meet at one point on the horizon.',
    at: (s) => [[h01(s, 1) > 0.5 ? 170 : 470, 380, 110, 80]],
    paint(c, q, s) { const f = h01(s, 1) > 0.5, h0 = pick(s, [55, 220, 150]), hy = H * (0.2 + h01(s, 3) * 0.1), e = q ? lerp(0.3, 1.1, q) : 0, ink = css([0.2, 0.04, h0]), at = (P, V, t) => [lerp(P[0], V[0], t), lerp(P[1], V[1], t)], A = [-W * 0.55, hy], B = [W * 1.7, hy], T = [294, 218], Bt = [294, 447], lt = at(T, A, 0.32), lb = at(Bt, A, 0.32), rt = at(T, B, 0.29), rb = at(Bt, B, 0.29);
      rb[1] += e * H * 0.17; lt[1] -= e * H * 0.02; const X = (a, b, d, g) => { const D1 = (a[0] - b[0]) * (d[1] - g[1]) - (a[1] - b[1]) * (d[0] - g[0]), m = a[0] * b[1] - a[1] * b[0], n = d[0] * g[1] - d[1] * g[0]; return [(m * (d[0] - g[0]) - (a[0] - b[0]) * n) / D1, (m * (d[1] - g[1]) - (a[1] - b[1]) * n) / D1]; }, bk = X(lt, B, rt, A), face = (a, b, d, g, L) => { U.poly(c, [a, b, d, g], css([L, 0.08, h0]), ink, 4); for (let i = 1; i < 4; i++) { const u = i / 4, p = at(a, g, u), r = at(b, d, u); U.line(c, ...p, ...r, ink, 2); } const inn = (t, v) => at(at(a, b, t), at(g, d, t), v); U.poly(c, [inn(0.05, 0.04), inn(0.16, 0.04), inn(0.95, 0.96), inn(0.84, 0.96)], css([L + 0.07, 0.085, h0]), ink, 2.5); };
      c.save(); if (f) { c.translate(W, 0); c.scale(-1, 1); } c.fillStyle = U.grad(c, 0, 0, 0, hy, [[0, css([0.62, 0.07, h0 + 180])], [1, css([0.84, 0.05, h0 + 160])]]); c.fillRect(0, 0, W, hy); c.fillStyle = css([0.66, 0.045, h0 + 30]); c.fillRect(0, hy, W, H); c.fillStyle = css([0.5, 0.06, h0 + 180]); for (let i = 0; i < 9; i++) c.fillRect(i * 78, hy - 14 - ((i * 37) % 30), 50, 50); c.fillStyle = css([0.66, 0.045, h0 + 30]); c.fillRect(0, hy + 2, W, 40); U.poly(c, [lb, Bt, [rb[0], rb[1]], [rb[0] + 50, rb[1] + 16], [Bt[0] + 40, Bt[1] + 30]], 'rgba(20,12,40,.25)'); U.poly(c, [T, lt, bk, rt], css([0.8, 0.07, h0]), ink, 4); face(T, lt, lb, Bt, 0.66); face(T, rt, rb, Bt, 0.5); c.restore(); } });

  const SWORDS = { contra: [0.25, -1], reach: [-1, -0.25], run: [-1, 0.1], stiff: [0.02, -1], throw: [-0.45, 0.9], hidden: [0.06, -1] };
  const towards = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  add({ id: 'stiff', track: 'Form and figure', lesson: 'gesture', scene: 'figure', flaw: 'Stiff and symmetrical', why: 'Level shoulders, level hips and weight on both feet make a mannequin. On the character select screen nobody would pick it.', fix: 'Start with one flowing line from head to foot, then tilt shoulders and hips against each other.',
    at: [[320, 250, 130, 200]], paint(c, q, s, t, k) { const p = pick(s, ['contra', 'reach', 'run']), e = q ? lerp(0.42, 1, k) : 0; yard(c, s); fighter(c, 320, 468, 400, Kit.lerpPose(Kit.POSE[p], Kit.POSE.stiff, e), { hue: h01(s, 6) * 360, flip: h01(s, 8) > 0.5, blade: towards(SWORDS[p], SWORDS.stiff, e) }); } });
  add({ id: 'hidden-action', track: 'Form and figure', lesson: 'silhouette-readability', scene: 'figure', ask: 'Which attack can the player read?', flaw: 'The weapon hides inside the body', why: 'From far away, or in a dark room, only the outline is left. With the sword in front of the body the player sees no attack coming.', fix: 'Move the action outside the outline, and check the pose as a flat black shape.',
    at: (s) => [[h01(s, 8) > 0.5 ? 385 : 255, 190, 105, 160]], paint(c, q, s, t, k) { const e = q ? lerp(0.5, 1, k) : 0, flip = h01(s, 8) > 0.5; yard(c, s); fighter(c, 320, 468, 300, Kit.lerpPose(Kit.POSE.throw, Kit.POSE.hidden, e), { ink: css([0.17, 0.04, h01(s, 9) * 360]), flip, blade: towards(SWORDS.throw, SWORDS.hidden, Math.min(1, e * 1.15)) }); } });
  add({ id: 'falling', track: 'Form and figure', kind: 'check', ask: 'Which knight stands without falling?', lesson: 'weight-and-balance', scene: 'figure', why: 'The weight is beside the feet, so an idle pose looks like a fall and the animation that follows starts from nowhere.', fix: 'Drop a line from the pit of the neck: in a quiet pose it lands between the feet, or on the one that carries the weight.',
    at: (s, k) => [[320 + (h01(s, 8) > 0.5 ? -1 : 1) * (lerp(0.1, 0.4, k) * 288), 190, 110, 130]], paint(c, q, s, t, k) { const a = q ? lerp(0.1, 0.4, k) : 0, p = Object.fromEntries(Object.entries(Kit.POSE.contra).map(([n, v]) => [n, [v[0] + a * v[1], v[1]]])); yard(c, s); fighter(c, 320, 468, 400, p, { hue: h01(s, 6) * 360, flip: h01(s, 8) > 0.5, blade: SWORDS.contra }); } });

  add({ id: 'pillow', track: 'Form and figure', lesson: 'pixel-clusters', scene: 'sprite', flaw: 'Pillow shading', why: 'The shade follows the outline all the way round, so the slime looks like a cushion and does not seem to stand in the same light as the level.', fix: 'Decide where the lamp is and shade away from it in a few bold shapes.',
    at: (s) => [[h01(s, 2) > 0.5 ? 214 : 426, 200, 70, 100]], paint(c, q, s, t, k) { const r = Kit.ramp(h01(s, 1) * 360, 5, { shift: 45, C: 0.14 }); fill(c, [0.3, 0.02, 270]); for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) { c.fillStyle = css([0.33 + U.hash(i, j, s) * 0.03, 0.025, 270]); c.fillRect(i * 80 + ((j % 2) * 40) - 38, j * 80 + 2, 76, 76); } c.fillStyle = css([0.42, 0.05, 150]); c.fillRect(0, 440, W, 80); c.fillStyle = css([0.56, 0.1, 145]); c.fillRect(0, 440, W, 18); pixelSlime(c, 128, 60, 390, r, { side: h01(s, 2) > 0.5 ? -1 : 1, pillow: q ? lerp(0.4, 1, k) : 0 }); } });

  add({ id: 'same-shapes', track: 'Form and figure', lesson: 'shape-language', scene: 'creatures', ask: 'In which trio can the player tell the enemies apart?', flaw: 'Three enemies with one outline', why: 'All three have the same outline, so in a fast fight the player cannot tell the tank from the one that explodes.', fix: 'Give each kind its own basic shape: round, square or pointed.',
    at: [[120, 325, 104, 130], [320, 325, 104, 130], [520, 325, 104, 130]], paint(c, q, s, t, k) { const mid = pick(s, [0, 1, 1.9]); back(c, pick(s, ['desert', 'dawn']), { line: 430, seed: 6, sun: false }); [0, 1, 2].forEach((n, i) => { const e = q ? lerp(0.5, 1, k) : 0; oval(c, 120 + i * 200, 436, 78, 9, 'rgba(20,10,40,.35)'); c.save(); Kit.creature(c, 120 + i * 200, 434, 268, lerp(n, mid, e)); c.restore(); }); } });

  // ---------- Motion ----------
  const loop = (t, d) => (t % d) / d;
  add({ id: 'linear-motion', track: 'Motion', anim: true, lesson: 'timing-and-spacing', scene: 'move', flaw: 'Constant speed', ask: 'Which charge has weight?', why: 'The boss starts and stops at full speed, like a box on a conveyor belt. The player feels no weight and gets no moment to react.', fix: 'Let heavy things speed up and slow down: small steps between the frames at both ends, large ones in the middle.',
    at: [[120, 300, 90, 110], [520, 300, 90, 110]],
    paint(c, q, s, t, k) { const [theme, color] = pick(s, ARENAS), u = loop(t, 3), back2 = u > 0.5, a = clamp((back2 ? u - 0.55 : u - 0.05) / 0.38), e0 = lerp(Kit.EASE.io(a), a, q ? lerp(0.5, 1, k) : 0), e = back2 ? 1 - e0 : e0, x = lerp(120, 520, e), go = a > 0 && a < 1; back(c, theme, { line: 430, seed: 3 }); contact(c, x, 434, 80, 1); thing(c, 'brute', x, 438 - (go ? Math.abs(Math.sin(e * 22)) * 10 : 0), 190, { theme, color, face: back2 ? -1 : 1 }); } });

  add({ id: 'no-volume', track: 'Motion', anim: true, lesson: 'squash-and-stretch', scene: 'move', flaw: 'Squash without keeping volume', ask: 'Which slime feels soft and full?', why: 'Only the height changes, so the slime seems to shrink and grow like a balloon that leaks.', fix: 'When it gets half as high, make it wider, so that it keeps its amount of stuff.',
    at: [[320, 390, 150, 70]],
    paint(c, q, s, t, k) { const hue = h01(s, 1) * 360, u = loop(t, 0.95), y = 4 * u * (1 - u), con = clamp(1 - Math.min(u, 1 - u) / 0.1), a = lerp(0.45, 0.95, k), sy = 1 - con * 0.55 * a + (1 - con) * Math.abs(1 - 2 * u) * 0.34 * a, sx = q ? 1 : 1 / sy; back(c, pick(s, ['dusk', 'cavern', 'snow']), { line: 430, seed: 2 }); oval(c, 320, 440, 84 * sx * (1 - y * 0.4), 9, 'rgba(8,8,20,.5)'); slime(c, 320, 438 - y * 220, 84, [0.7, 0.16, hue], sx, sy); } });

  add({ id: 'straight-swing', track: 'Motion', anim: true, lesson: 'arcs-and-easing', scene: 'move', flaw: 'Straight path instead of an arc', ask: 'Which trap swings naturally?', why: 'The chain changes its length, so the player cannot feel the rhythm of the blade and misjudges when to run.', fix: 'Anything that hangs or turns around a joint travels on an arc. Rotate it around the joint.',
    at: [[320, 380, 80, 50]],
    paint(c, q, s, t, k) { const f = q ? lerp(0.55, 1, k) : 0, a = Math.sin(t * 2.5) * 0.85, L = 320, px = 320, py = 40, x = px + Math.sin(a) * L, flat = py + Math.cos(0.85) * L * 1.02, y = lerp(py + Math.cos(a) * L, flat, f), turn = Math.atan2(x - px, y - py); back(c, pick(s, ['castle', 'cavern', 'night']), { line: 448, seed: 4, sun: false }); glow(c, 320, 220, 330, [0.6, 0.05, 260], 0.4); U.line(c, px, py, x, y, '#14141f', 12); U.line(c, px, py, x, y, '#8d90a8', 6); U.circle(c, px, py, 15, '#55586e', '#14141f', 4); c.save(); c.translate(x, y); c.rotate(-turn); const blade = (top, low, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(-98, -24); c.quadraticCurveTo(-78, low, 0, low); c.quadraticCurveTo(78, low, 98, -24); c.quadraticCurveTo(50, top, 14, -2); c.lineTo(11, -36); c.lineTo(-11, -36); c.lineTo(-14, -2); c.quadraticCurveTo(-50, top, -98, -24); c.fill(); }; c.lineJoin = 'round'; blade(12, 70, '#f4f6fb'); c.strokeStyle = '#14141f'; c.lineWidth = 5; c.stroke(); blade(12, 52, '#9ba2b8'); U.circle(c, 0, 16, 7, '#55586e', '#14141f', 3); c.restore(); } });

  add({ id: 'no-settle', track: 'Motion', anim: true, lesson: 'anticipation-and-follow-through', scene: 'move', flaw: 'Jump without a wind-up', ask: 'Which jump has weight?', why: 'The robot goes up and comes down without bending, as if somebody moved a picture. The jump feels weak, however high it is.', fix: 'Add a short crouch before the jump and a squash on landing. For the player character keep the crouch very short, or jump at once and put the weight in the landing.',
    at: [[320, 400, 90, 60]],
    paint(c, q, s, t, k) { const theme = pick(s, ['city', 'desert', 'snow', 'lab']), g = q ? lerp(0.5, 0, k) : 1, u = t % 2.3, wind = U.smooth(0.25, 0.68, u) * (1 - U.smooth(0.68, 0.76, u)), a = clamp((u - 0.74) / 0.6), up = 4 * a * (1 - a), land = u > 1.34 ? Math.exp(-(u - 1.34) * 6) * Math.cos((u - 1.34) * 16) : 0, sy = 1 + g * (-wind * 0.34 - land * 0.32 + (up > 0 ? 0.14 * Math.abs(1 - 2 * a) : 0)); back(c, theme, { line: 430, seed: 3 }); oval(c, 320, 440, 60 * (1 - up * 0.4), 8, 'rgba(8,8,20,.5)'); thing(c, 'robot', 320, 438 - up * 210, 160, { theme, air: up > 0.02, sy, sx: 1 / sy }); } });

  const on = (n, k) => (n >= k ? 1 : 0);
  const repairs = {
    card: (c, w, h, n) => Kit.card(c, w, h, { align: on(n, 1), spacing: on(n, 2), padding: on(n, 2), hierarchy: on(n, 3), leading: on(n, 4), accent: on(n, 5), font: on(n, 6), contrast: n >= 7 ? 1 : 0.35, shadow: on(n, 7), radius: on(n, 7) }),
    landscape: (c, w, h, n) => Kit.landscape(c, w, h, { pal: n >= 3 ? 'dusk' : 'day', seed: 27, sat: n >= 1 ? 0.95 : 2.4, clutter: n >= 2 ? 0 : 0.7, range: n >= 3 ? 1 : 0.42, atm: n >= 4 ? 1 : 0.05, vary: n >= 5 ? 1 : 0.05, fx: n >= 6 ? 0.7 : 0.5, focus: n >= 7 ? 1 : 0.12, person: n >= 8 }),
    poster: (c, w, h, n) => { c.fillStyle = '#7d7d7d'; c.fillRect(0, 0, w, h); const H = h - 24, W = H * 0.74; c.save(); c.translate((w - W) / 2, 12); c.beginPath(); c.rect(0, 0, W, H); c.clip(); Kit.poster(c, W, H, { align: on(n, 1), hierarchy: on(n, 2), fonts: on(n, 3), tracking: on(n, 4), leading: on(n, 4), margin: on(n, 5), contrast: n >= 6 ? 1 : 0.45, group: on(n, 6) }); c.restore(); },
    character: (c, w, h, n) => {
      const bg = n >= 6 ? [0.86, 0.035, 80] : [0.74, 0.11, 130]; c.fillStyle = n >= 6 ? U.grad(c, 0, 0, 0, h, [[0, css([0.66, 0.045, 235])], [1, css([0.54, 0.05, 245])]]) : css(bg); c.fillRect(0, 0, w, h);
      const P = Kit.POSE, pose = n >= 3 ? P.throw : n >= 2 ? Kit.lerpPose(P.contra, P.reach, 0.75) : n >= 1 ? P.contra : P.stiff, x = w / 2 + (n >= 3 ? 10 : 0), y = h * 0.92, s = h * (n >= 3 ? 0.72 : 0.78);
      if (n >= 6) { const T = (k) => x + pose[k][0] * s, k = c.getTransform().a; c.save(); c.filter = `blur(${5 * k}px)`; c.fillStyle = 'rgba(70,40,40,.32)'; c.beginPath(); c.ellipse((T('lf') + T('rf')) / 2 + 14, y + 4, Math.abs(T('rf') - T('lf')) / 2 + 34, 9, 0, 0, 7); c.fill(); c.filter = `blur(${1.6 * k}px)`; c.fillStyle = 'rgba(40,20,30,.7)'; for (const f of ['lf', 'rf']) { c.beginPath(); c.ellipse(T(f) + 6, y - 1, 20, 4, 0, 0, 7); c.fill(); } c.restore(); }
      const cols = n >= 5 ? { skin: css([0.8, 0.07, 60]), top: css([0.86, 0.045, 85]), legs: css([0.33, 0.055, 265]), hair: css([0.28, 0.05, 280]), shoe: css([0.22, 0.045, 265]) } : n >= 4 ? { skin: css([0.8, 0.08, 60]), top: css([0.84, 0.15, 95]), legs: css([0.34, 0.14, 300]), hair: css([0.28, 0.09, 145]), shoe: css([0.24, 0.1, 20]) } : { skin: css([0.62, 0.1, 50]), top: css([0.62, 0.2, 25]), legs: css([0.6, 0.18, 300]), hair: css([0.55, 0.15, 95]), shoe: css([0.58, 0.16, 210]) };
      Kit.figure(c, x, y, s, pose, { cols, prop: n >= 3 ? 'ball' : undefined, propCol: css(n >= 5 ? [0.66, 0.2, 35] : [0.7, 0.18, 200]) });
    },
  };

  ArtKit.drills = drills;
  ArtKit.repairs = repairs;
})();
