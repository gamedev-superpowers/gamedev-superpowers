// A walk past five shops. Each front has a small copy that is always there and a sharp one that has to be loaded.
(() => {
  const { define, U } = Demo, { C, clamp } = U;
  const TOP = 28, VIEW = 232, MEM = 76, SIZE = 224, STEP = 236, COUNT = 5;
  const SHOPS = [
    { name: 'POTIONS', wall: '#6b5aa8', trim: '#3d2f6b', awn: ['#f6e9d2', '#e0568c'], prop: 'flask', tint: '#ff5fa2', h: 52 },
    { name: 'ARMS', wall: '#b9694a', trim: '#5f2c2b', awn: ['#f6e9d2', '#3f6fb5'], prop: 'shield', h: 46 },
    { name: 'BANK', wall: '#4f8f86', trim: '#214a4b', awn: ['#f6e9d2', '#e3a73a'], prop: 'coin', h: 44 },
    { name: 'KEYS', wall: '#c9973f', trim: '#6a4420', awn: ['#f6e9d2', '#3f9b6d'], prop: 'key', h: 26 },
    { name: 'HEARTS', wall: '#4a78b0', trim: '#223c66', awn: ['#f6e9d2', '#d8493f'], prop: 'heart', h: 42 },
  ];
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function front(shop, k) {
    const cv = canvas(SIZE * 2), c = cv.getContext('2d'), r = U.rng(k + 3); c.scale(2, 2);
    c.fillStyle = shop.wall; c.fillRect(0, 0, SIZE, SIZE);
    for (let y = 0; y < 224; y += 9) for (let x = -(y / 9 % 2) * 11; x < SIZE; x += 22) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.02 + r() * 0.06})`; c.fillRect(x, y, 21, 8); }
    c.fillStyle = shop.trim; c.fillRect(0, 0, SIZE, 10); c.fillRect(0, 212, SIZE, 12); for (const x of [0, 212]) c.fillRect(x, 0, 12, SIZE);
    // board with the name, and the thing it sells
    c.fillStyle = '#2a1c1a'; c.fillRect(28, 18, 168, 76); c.fillStyle = '#f0dcb4'; c.fillRect(32, 22, 160, 68); c.fillStyle = '#e0c592'; for (let y = 28; y < 90; y += 9) c.fillRect(32, y + r() * 3, 160, 1);
    U.prop(c, shop.prop, 62, 56 + shop.h / 2, shop.h, { color: shop.tint });
    c.fillStyle = '#4a2a20'; c.font = U.font(shop.name.length > 5 ? 20 : 27, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(shop.name, 137, 52); c.font = U.font(9.5, 600); c.fillText(['drinks for the brave', 'sharp since 1204', 'we count twice', 'for any door', 'handle with care'][k], 137, 74);
    // window with goods, door, striped awning
    c.fillStyle = shop.trim; c.fillRect(26, 120, 104, 82); const g = c.createLinearGradient(0, 124, 0, 200); g.addColorStop(0, '#ffe7a6'); g.addColorStop(1, '#e79a4c'); c.fillStyle = g; c.fillRect(31, 125, 94, 72);
    for (const [x, s] of [[48, 1], [78, 1.15], [108, 1]]) U.prop(c, shop.prop, x, 195, shop.h * 0.62 * s, { color: shop.tint }); c.fillStyle = shop.trim; c.fillRect(31, 194, 94, 4); c.fillRect(76, 125, 3, 30);
    c.fillStyle = shop.trim; c.fillRect(146, 120, 52, 94); c.fillStyle = U.mix(shop.awn[1], '#201010', 0.35); c.fillRect(151, 126, 42, 88); c.fillStyle = '#ffe2a0'; c.fillRect(158, 134, 28, 26); c.fillStyle = '#f0c35a'; c.fillRect(185, 172, 5, 5);
    for (let i = 0; i < 14; i++) { c.fillStyle = shop.awn[i % 2]; c.beginPath(); c.moveTo(18 + i * 13.4, 98); c.lineTo(18 + (i + 1) * 13.4, 98); c.lineTo(14 + (i + 1) * 14, 118); c.arc(14 + (i + 0.5) * 14, 118, 7, 0, Math.PI); c.fill(); }
    c.fillStyle = 'rgba(20,10,20,.25)'; c.fillRect(18, 98, 188, 3);
    return cv;
  }
  const shrink = (cv, n) => { let w = cv.width; while (w > n) { const o = canvas(w / 2); o.getContext('2d').drawImage(cv, 0, 0, w / 2, w / 2); cv = o; w /= 2; } return cv; };
  const keep = (map, id, room) => { map.delete(id); map.set(id, true); while (map.size > room) map.delete(map.keys().next().value); };
  define('texture-streaming', {
    h: TOP + VIEW + 28 + MEM, fidelity: 'model', modelNote: 'The small and sharp copies and the order of eviction are real. The loading time is a fixed delay, and every sharp copy counts as the same size.',
    tip: 'Drag sideways to walk along the street',
    hint: 'Walk to the next shop. On the left its front is a smudge until the sharp copy arrives. On the right the game started loading it one shop earlier. Then give both only one place in memory.',
    params: [{ k: 'slots', label: 'Sharp copies that fit in memory', min: 1, max: 5, step: 1, v: 2 }, { k: 'delay', label: 'Time to load one', min: 60, max: 2400, step: 20, v: 1400, unit: ' ms' }],
    init: () => ({ t: 0, x: 0, dir: 1, sides: [0, 1].map(() => ({ has: new Map([[0, 1]]), job: null })) }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, was = S.x;
      // By itself the walk stops in front of each shop.
      const leg = S.t / 2.6, at = Math.floor(leg) % 8, u = leg % 1, ease = clamp((u - 0.45) / 0.55, 0, 1), a = at < 4 ? at : 8 - at, b = at < 4 ? at + 1 : 7 - at;
      const to = m.down ? clamp((m.x / 640) * 4.6 - 0.3, 0, 4) : U.lerp(a, b, ease * ease * (3 - 2 * ease)); S.x += clamp(to - S.x, -dt * 6, dt * 6);
      if (Math.abs(S.x - was) > 1e-4) S.dir = Math.sign(S.x - was);
      const here = clamp(Math.round(S.x), 0, COUNT - 1); S.here = here;
      S.sides.forEach((side, i) => {
        while (side.has.size > P.slots) side.has.delete(side.has.keys().next().value);
        if (side.has.has(here)) keep(side.has, here, P.slots);
        const want = !side.has.has(here) ? here : i && P.slots > 1 ? here + S.dir : -1;
        if (want < 0 || want >= COUNT || side.has.has(want)) { side.job = null; return; }
        if (side.job?.id !== want) side.job = { id: want, at: 0 };
        side.job.at += dt * 1000; if (side.job.at >= P.delay) { keep(side.has, want, P.slots); side.job = null; }
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const key = Demo.art.has('props'); if (this._key !== key) { this._key = key; this._full = SHOPS.map(front); this._low = this._full.map((cv) => shrink(cv, 14)); }
      const full = this._full, low = this._low;
      U.pair(ctx, H, [
        { label: 'Load what is in view', good: S.sides[0].has.has(S.here), verdict: S.sides[0].has.has(S.here) ? 'sharp, after a wait' : 'still waiting', caption: 'The game asks for the sharp copy when the shop is already on the screen.' },
        { label: 'Load the next one early', good: S.sides[1].has.has(S.here), verdict: S.sides[1].has.has(S.here) ? 'sharp on arrival' : P.slots < 2 ? 'no room to load ahead' : 'still waiting', caption: P.slots < 2 ? 'With one place in memory, loading the next shop would throw out the one you look at.' : 'While you look at one shop, the game loads the next one in the direction you walk.' },
      ], (c, w, top, base, i) => {
        const side = S.sides[i], g = c.createLinearGradient(0, top, 0, top + VIEW); g.addColorStop(0, '#f2b57a'); g.addColorStop(1, '#8a5a78'); c.fillStyle = g; c.fillRect(0, top, w, VIEW);
        for (let k = 0; k < COUNT; k++) { const x = w / 2 - SIZE / 2 + (k - S.x) * STEP; if (x > w || x < -SIZE) continue; c.imageSmoothingEnabled = true; c.drawImage(side.has.has(k) ? full[k] : low[k], x, top, SIZE, SIZE); }
        c.fillStyle = '#4b3a46'; c.fillRect(0, top + 218, w, VIEW - 218); c.fillStyle = '#6a5361'; c.fillRect(0, top + 218, w, 3);
        U.hero(c, w / 2 + 84, top + VIEW - 3, { h: 46, face: S.dir, run: Math.abs(S.x - Math.round(S.x)) > 0.02 ? S.t * 11 : null, color: C.accent });
        // memory: one frame for each place
        const y = top + VIEW; c.fillStyle = C.bg; c.fillRect(0, y, w, MEM); U.text(c, U.phone ? 'Memory' : 'In memory', 14, y + 30, C.ink, 12); if (!U.phone) U.text(c, 'sharp copies', 14, y + 47, C.mute, 10.5);
        const ids = [...side.has.keys()]; for (let k = 0; k < P.slots; k++) { const x = 96 + k * 43; c.fillStyle = C.grid; c.fillRect(x, y + 12, 38, 38); if (ids[k] != null) { c.drawImage(full[ids[k]], x, y + 12, 38, 38); if (ids[k] === S.here) { c.strokeStyle = C.good; c.lineWidth = 2; c.strokeRect(x, y + 12, 38, 38); c.lineWidth = 1; } } }
        if (side.job) { U.text(c, U.phone ? 'loading' : `loading ${SHOPS[side.job.id].name.toLowerCase()}`, 96, y + 69, C.yellow, 10.5); c.fillStyle = C.grid; c.fillRect(200, y + 61, 104, 7); c.fillStyle = C.yellow; c.fillRect(200, y + 61, 104 * Math.min(1, side.job.at / P.delay), 7); }
      });
    },
  });
})();
