// A camper van drives away from the zero of its world, twice. Every corner of it goes through real 32-bit floats:
// above, with positions counted from the start of the road, and below, with a zero that is moved after the van.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, VIEW = 184, H = VIEW * 2 + 88, TAU = Math.PI * 2, f32 = Math.fround;
  const ROAD = 146, FAR = 5, X0 = 46, X1 = W - 46; // road line in a view, powers of ten of a km on the map, its ends
  const LIMITS = ['2 km', '200 km', '20,000 km'], LIMIT = [2e3, 2e5, 2e7];
  // Where the trip goes while nobody drags the pin: [until second, km].
  const TRIP = [[1.1, 1], [4.8, 6000], [7.6, 12000], [10.4, 30000], [12.4, 200]], LONG = 12.4;
  const gapAt = (x) => 2 ** (Math.floor(Math.log2(Math.max(1, Math.abs(x)))) - 23); // m between two neighboring floats
  const metres = (g) => (g >= 1 ? `${g} m` : g >= 0.01 ? `${(g * 100).toFixed(g < 0.1 ? 1 : 0)} cm` : g >= 0.001 ? `${(g * 1000).toFixed(0)} mm` : g >= 1e-4 ? `${(g * 1000).toFixed(1)} mm` : 'under 0.1 mm');
  const comma = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

  let back;
  function paint() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = VIEW * 2; const c = back.getContext('2d'); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, ROAD); sky.addColorStop(0, '#3f8fa8'); sky.addColorStop(0.5, '#f4c9a0'); sky.addColorStop(1, '#ffe3b0'); c.fillStyle = sky; c.fillRect(0, 0, W, VIEW);
    U.circle(c, 500, 74, 46, '#fff3cf40'); U.circle(c, 500, 74, 27, '#fff6dd');
    for (const [y, tint, seed, tall] of [[112, '#e0a08c', 3, 44], [124, '#c9756b', 8, 32]]) {
      c.fillStyle = tint; c.beginPath(); c.moveTo(0, ROAD); let x = -20; for (let k = 0; x < W + 40; k++) { const wide = 46 + U.hash(k, seed) * 70, h = U.hash(k, seed, 4) > 0.45 ? tall * (0.5 + U.hash(k, seed, 2) * 0.7) : 4; c.lineTo(x + 8, y - h); c.lineTo(x + wide - 10, y - h); c.lineTo(x + wide, y); x += wide; } c.lineTo(W, ROAD); c.fill();
    }
    const sand = c.createLinearGradient(0, 122, 0, VIEW); sand.addColorStop(0, '#eeb277'); sand.addColorStop(1, '#c97f55'); c.fillStyle = sand; c.fillRect(0, 124, W, VIEW);
    c.fillStyle = '#4b4357'; c.fillRect(0, ROAD - 8, W, 30); c.fillStyle = '#675d74'; c.fillRect(0, ROAD - 8, W, 2.5);
  }

  const circle = (x, y, r, n = 14, turn = 0) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * TAU + turn) * r, y + Math.sin(k / n * TAU + turn) * r]);
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  // The van in meters: x forward from its middle, y up from the road.
  const VAN = [
    ['#2c2536', box(-2.35, 0.34, 4.8, 0.4)],
    ['#f6efe0', [[-2.5, 0.5], [2.5, 0.5], [2.6, 0.9], [2.52, 1.3], [1.95, 2.25], [1.6, 2.42], [-2.2, 2.42], [-2.45, 2.2], [-2.55, 1.3]]],
    ['#ff7f5c', [[-2.52, 0.5], [2.5, 0.5], [2.6, 0.9], [2.52, 1.3], [-2.55, 1.3]]],
    ['#ffd36b', box(-2.54, 1.24, 5.06, 0.12)],
    ['#3d6f86', [[1.1, 1.42], [2.3, 1.42], [1.85, 2.14], [1.1, 2.14]]], ['#3d6f86', box(-0.15, 1.42, 1.02, 0.72)], ['#3d6f86', box(-1.4, 1.42, 1.02, 0.72)], ['#3d6f86', box(-2.3, 1.42, 0.68, 0.72)],
    ['#9ed3dc', [[1.2, 1.9], [1.75, 1.9], [1.68, 2.06], [1.2, 2.06]]], ['#9ed3dc', box(-1.3, 1.9, 0.5, 0.14)],
    ['#8a5638', box(-2, 2.42, 3.1, 0.09)], ['#4fb39a', box(-1.8, 2.51, 0.85, 0.42)], ['#d9567a', box(-0.85, 2.51, 0.7, 0.32)], ['#f2b84b', [[-0.1, 2.53], [1.3, 2.53], [1.55, 2.66], [1.3, 2.78], [-0.1, 2.78]]],
    ['#fff6c9', box(2.36, 0.82, 0.24, 0.26)], ['#c8483f', box(-2.58, 0.86, 0.16, 0.3)],
  ];

  // One view. `zero` is where this world counts from; true places are doubles, and what is drawn went through floats.
  function view(ctx, S, top, zero, P) {
    ctx.save(); ctx.translate(0, top); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip(); ctx.drawImage(back, 0, 0, W, VIEW);
    const X = S.km * 1000 + S.drive - zero, zoom = 30 * P.zoom, cam = f32(X);
    const sx = (rel) => W * 0.46 + f32(f32(f32(X) + f32(rel)) - cam) * zoom;
    // Things beside the road have their own place, and the camera is taken away from it in the same floats.
    const thing = (rel, more = 0) => W * 0.46 + f32(f32(f32(X + rel) + f32(more)) - cam) * zoom;
    const shape = (tint, points, at, lift = 0) => { ctx.fillStyle = tint; ctx.beginPath(); for (const [x, y] of points) ctx.lineTo(at(x), ROAD + 8 - (y + lift) * zoom); ctx.closePath(); ctx.fill(); };
    const reach = 14 / P.zoom + 3, each = (space, fn) => { for (let k = Math.floor((S.drive - reach) / space); k * space < S.drive + reach; k++) fn(k * space - S.drive, k); };
    each(7, (rel, k) => { const at = (x) => thing(rel, x); if (k % 2) { shape('#2f7f6b', [[-0.2, 0.5], [0.2, 0.5], [0.2, 3], [0, 3.2], [-0.2, 3]], at); shape('#2f7f6b', [[0.2, 1.5], [0.8, 1.5], [0.8, 2.5], [0.55, 2.5], [0.55, 1.8], [0.2, 1.8]], at); shape('#2f7f6b', [[-0.2, 1.1], [-0.75, 1.1], [-0.75, 2], [-0.5, 2], [-0.5, 1.4], [-0.2, 1.4]], at); shape('#5fb58c', box(-0.1, 0.6, 0.1, 2.4), at); } else { shape('#a8634a', [[-0.9, 0.45], [-0.6, 1], [0, 1.2], [0.6, 0.9], [0.9, 0.45]], at); shape('#d08a62', [[-0.55, 0.98], [0, 1.2], [0.35, 1.02], [-0.1, 0.85]], at); } });
    each(3.2, (rel) => { ctx.fillStyle = '#ffe3a0'; const a = thing(rel), b = thing(rel, 1.5); ctx.fillRect(a, ROAD + 10, b - a, 3); });
    ctx.fillStyle = '#2a233655'; ctx.beginPath(); ctx.ellipse(sx(0), ROAD + 10, 2.7 * zoom, 5, 0, 0, TAU); ctx.fill();
    const bob = 0.035 * Math.sin(S.drive * 1.7) + 0.02 * Math.sin(S.drive * 4.1);
    for (const [tint, points] of VAN) shape(tint, points, sx, bob);
    const nod = bob + 0.02 * Math.sin(S.drive * 2.6 + 1);
    shape('#e9b27e', circle(1.42, 1.72, 0.25), sx, nod); shape('#4a2f3a', [[1.16, 1.78], [1.2, 2], [1.45, 2.06], [1.66, 1.92], [1.4, 1.88]], sx, nod); // who drives
    shape('#c98a4f', circle(0.36, 1.68, 0.24), sx, nod * 1.6); shape('#7b4a31', [[0.14, 1.9], [0.06, 1.5 + 0.08 * Math.sin(S.t * 12)], [0.24, 1.66]], sx, nod * 1.6); shape('#2c2536', circle(0.6, 1.66, 0.07, 8), sx, nod * 1.6); // and the dog
    for (const x of [-1.55, 1.55]) { const turn = -S.drive / 0.46; shape('#2c2536', circle(x, 0.46, 0.46, 16, turn), sx); shape('#f6efe0', circle(x, 0.46, 0.25, 10, turn), sx); shape('#ff7f5c', box(-0.06, -0.2, 0.12, 0.4).map(([a, b]) => [x + a * Math.cos(turn) - b * Math.sin(turn), 0.46 + a * Math.sin(turn) + b * Math.cos(turn)]), sx); }
    ctx.restore(); return { x: cam, gap: gapAt(X) };
  }

  function pill(ctx, x, y, label, tint, paper, align = 'left', size = 13) {
    ctx.font = U.font(size * 1.06, 600); const wide = ctx.measureText(label).width + 20, left = align === 'right' ? x - wide : align === 'center' ? x - wide / 2 : x;
    ctx.fillStyle = paper; ctx.beginPath(); ctx.roundRect(left, y, wide, 24, 12); ctx.fill(); U.text(ctx, label, left + 10, y + 17, tint, size);
  }
  const pinX = (km) => lerp(X0, X1, Math.log10(Math.max(1, km)) / FAR);

  define('floating-origin', {
    h: H,
    hint: 'Drag the pin far from zero. The van above falls apart because its numbers run out of digits. The van below drives the same road, but the zero of its world moves along. Raise the limit to see the fix fail too.',
    tip: 'Drag the pin along the map',
    params: [
      { k: 'limit', label: 'Move the zero after', type: 'select', options: LIMITS, v: LIMITS[0] },
      { k: 'speed', label: 'Speed', min: 2, max: 30, step: 1, v: 9, unit: ' m/s' },
      { k: 'zoom', label: 'Camera zoom', min: 0.6, max: 1.6, step: 0.1, v: 1 },
    ],
    init: () => ({ t: 0, km: 1, drive: 0, zero: 0, moved: -9, trip: 0, drag: false, goal: 1 }),
    update(S, dt, P, I) {
      S.t += dt; S.drive += P.speed * dt;
      if (I.auto) { S.trip = (S.trip + dt) % LONG; S.goal = TRIP.find(([until]) => S.trip < until)?.[1] ?? 1; }
      else {
        const { mouse } = I; if (mouse.clicked) S.drag = true; if (!mouse.down) S.drag = false;
        if (S.drag) S.goal = 10 ** (clamp((mouse.x - X0) / (X1 - X0), 0, 1) * FAR);
        const keys = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0); if (keys) S.goal = clamp(S.goal * 10 ** (keys * dt), 1, 10 ** FAR);
      }
      const a = Math.log10(S.km), b = Math.log10(S.goal); S.km = Math.abs(a - b) < 0.004 ? S.goal : 10 ** lerp(a, b, 1 - Math.exp(-9 * dt));
      // The shift lands on a grid of whole numbers that a float holds exactly.
      const limit = LIMIT[Math.max(0, LIMITS.indexOf(P.limit))], local = S.km * 1000 + S.drive - S.zero;
      if (Math.abs(local) > limit) { S.zero += Math.round(local / 1024) * 1024; S.moved = S.t; }
    },
    draw(ctx, S, P, w, h, I) {
      if (!back) paint();
      const phone = U.phone, up = view(ctx, S, 0, 0, P), down = view(ctx, S, VIEW + 4, S.zero, P);
      ctx.fillStyle = '#2b2438'; ctx.fillRect(0, VIEW, W, 4); ctx.fillRect(0, VIEW * 2 + 4, W, h);
      [[0, 'Zero stays at the start', up], [VIEW + 4, 'Zero moves with the van', down]].forEach(([y, name, r], k) => {
        const bad = r.gap > 0.02; pill(ctx, 10, y + 9, name, '#fff6e0', '#2b2438d9'); pill(ctx, W - 10, y + 9, `${phone ? 'Steps of' : 'Smallest step'} ${metres(r.gap)}`, bad ? '#fff' : '#123a30', bad ? '#d8405a' : '#8fe0b4', 'right');
        U.text(ctx, `x = ${comma(r.x, Math.abs(r.x) < 1e5 ? 2 : 0)} m`, 14, y + VIEW - 5, '#3b2533', 12.5);
        if (k && S.t - S.moved < 0.6) { const u = (S.t - S.moved) / 0.6; ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(W * 0.46, y + ROAD + 8, 60 + u * 130, 8 + u * 12, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      });
      // The map: each stop is ten times as far as the one before.
      const y = VIEW * 2 + 52, px = pinX(S.km); ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#4b4160'; ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(X1, y); ctx.stroke(); ctx.strokeStyle = '#ffb36b'; ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(px, y); ctx.stroke(); ctx.lineCap = 'butt';
      for (let k = 0; k <= FAR; k++) { const x = lerp(X0, X1, k / FAR); U.circle(ctx, x, y, 3, '#fff6e0'); U.text(ctx, `${comma(10 ** k)}${k && k < FAR ? '' : ' km'}`, x, y + 26, '#cfc2dd', 12, 'center'); }
      const grab = S.drag ? 1.15 : 1; U.circle(ctx, px, y + 2, 15 * grab, '#00000055'); U.circle(ctx, px, y, 15 * grab, '#fff6e0'); U.circle(ctx, px, y, 10.5 * grab, '#ff7f5c');
      pill(ctx, clamp(px, 56, W - 62), y - 45, `${comma(Math.round(S.km))} km`, '#2b2438', '#fff6e0', 'center');
    },
  });
})();
