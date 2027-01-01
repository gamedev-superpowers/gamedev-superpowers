// A smaller download. A build as an open suitcase: every parcel is as big as its part of the build.
// Strip throws out what nothing uses, compress squeezes each kind by its own ratio, and send later puts parcels on a cart for after the first hour.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 420;
  const INK = '#4a2c33', FULL = 2000; // MB in the whole build
  // A made-up platformer. later: how much of the kind the first hour does not need.
  const PARTS = [
    { name: 'textures', mb: 760, color: '#ef7d57', junk: 0.16, later: 0.5, squeeze: 0.45, rest: 0.5 },
    { name: 'audio', mb: 420, color: '#f2b84b', junk: 0.12, later: 0.5, squeeze: 0.3, rest: 0.3 },
    { name: 'animation', mb: 260, color: '#62b6a0', junk: 0.1, later: 0.5, squeeze: 0.5, rest: 1 },
    { name: 'engine', mb: 240, color: '#6e8fd1', junk: 0.35, later: 0, squeeze: 0.45, rest: 1 },
    { name: 'video', mb: 220, color: '#b583cf', junk: 0, later: 1, squeeze: 0.9, rest: 0.9 },
    { name: 'code', mb: 100, color: '#e58aa6', junk: 0.1, later: 0, squeeze: 0.35, rest: 1 },
  ];
  // Each part is cut in parcels, so a parcel can be thrown out or sent later whole.
  const PARCELS = PARTS.flatMap((part) => [['junk', part.junk], ['later', (1 - part.junk) * part.later], ['core', (1 - part.junk) * (1 - part.later)]]
    .filter(([, share]) => share > 0).map(([role, share]) => ({ part, role, mb: part.mb * share })));
  const CASE = { x: 40, y: 114, w: 330, h: 230 }, CART = { x: 424, y: 232, w: 176, h: 92 };

  // Squarified treemap: fills a box with parcels whose areas follow their sizes, in rows as square as they can be.
  function pack(items, box) {
    const total = items.reduce((a, i) => a + i.size, 0) || 1, scale = (box.w * box.h) / total, left = { ...box }, out = new Map();
    const worst = (row, side) => { const sum = row.reduce((a, i) => a + i.size * scale, 0), deep = sum / side; return Math.max(...row.map((i) => { const long = (i.size * scale) / deep; return Math.max(long / deep, deep / long); })); };
    let rest = items.slice();
    while (rest.length) {
      const side = Math.min(left.w, left.h), row = [rest.shift()];
      while (rest.length && worst([...row, rest[0]], side) <= worst(row, side)) row.push(rest.shift());
      const deep = row.reduce((a, i) => a + i.size * scale, 0) / side; let run = 0;
      for (const i of row) {
        const long = (i.size * scale) / deep;
        out.set(i.parcel, left.w >= left.h ? { x: left.x, y: left.y + run, w: deep, h: long } : { x: left.x + run, y: left.y, w: long, h: deep });
        run += long;
      }
      if (left.w >= left.h) { left.x += deep; left.w -= deep; } else { left.y += deep; left.h -= deep; }
    }
    return out;
  }

  // The three switches. In the story that plays by itself they come on one after another.
  function plan(S, P) {
    const wait = P.play ? S.t % 8.5 : 99;
    return { strip: P.strip && wait > 0.7, squeeze: P.squeeze && wait > 1.5, later: P.later && wait > 3.4 };
  }
  function weigh(on) {
    const sum = { first: 0, later: 0, disk: 0 };
    for (const p of PARCELS) {
      if (on.strip && p.role === 'junk') continue;
      const sent = p.mb * (on.squeeze ? p.part.squeeze : 1), cart = on.later && p.role === 'later';
      sum[cart ? 'later' : 'first'] += sent;
      if (!cart) sum.disk += p.mb * (on.squeeze ? p.part.rest : 1); // engine, code and animation are unpacked again on the disk
    }
    return sum;
  }

  let back;
  function backdrop() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const c = back.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#f6dfbd'; c.fillRect(0, 0, W, 340);
    c.fillStyle = '#f0d0a6'; for (let x = 0; x < W; x += 64) c.fillRect(x, 0, 32, 340);
    const floor = c.createLinearGradient(0, 330, 0, H); floor.addColorStop(0, '#b8694f'); floor.addColorStop(1, '#8c4a42');
    c.fillStyle = floor; c.fillRect(0, 330, W, 90); c.fillStyle = '#fff1d6'; c.fillRect(0, 324, W, 7);
    const r = (x, y, w, h, k, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, k); c.fill(); };
    const { x, y, w, h } = CASE;
    c.fillStyle = 'rgba(60,20,30,.28)'; c.beginPath(); c.ellipse(x + w / 2, y + h + 22, w / 2 + 30, 13, 0, 0, 7); c.fill();
    c.strokeStyle = '#5b3140'; c.lineWidth = 9; c.beginPath(); c.roundRect(x + w / 2 - 38, y - 42, 76, 40, 14); c.stroke();
    r(x - 20, y - 20, w + 40, h + 40, 24, '#8f3f4c'); r(x - 20, y - 20, w + 40, h + 34, 24, '#b9535a'); r(x - 11, y - 11, w + 22, h + 22, 16, '#e6ab82'); r(x - 5, y - 5, w + 10, h + 10, 10, '#5a3344');
    for (const a of [x - 20, x + w - 8]) for (const b of [y - 20, y + h - 8]) r(a, b, 28, 28, 9, '#f2c078');
  }

  const near = (a, b, k) => a + (b - a) * k;
  function parcel(ctx, b, p, S) {
    const { x, y, w, h } = b; if (w < 2 || h < 2) return;
    const e = Math.min(2, w / 6);
    ctx.fillStyle = 'rgba(40,12,26,.3)'; ctx.beginPath(); ctx.roundRect(x + e, y + e + 2, w - e * 2, h - e * 2, 7); ctx.fill();
    ctx.fillStyle = p.part.color; ctx.beginPath(); ctx.roundRect(x + e, y + e, w - e * 2, h - e * 2, 7); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x, y, w, Math.min(7, h / 4)); ctx.fillStyle = 'rgba(70,20,40,.14)'; ctx.fillRect(x, y + h - Math.min(9, h / 4), w, 9);
    if (p.role === 'junk') { ctx.strokeStyle = 'rgba(74,44,51,.34)'; ctx.lineWidth = 5; ctx.beginPath(); for (let k = -h; k < w; k += 15) { ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); } ctx.stroke(); }
    else if (S.tight > 0.02) { ctx.strokeStyle = `rgba(255,246,224,${0.75 * S.tight})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + w * 0.16, y); ctx.lineTo(x + w * 0.16, y + h); ctx.moveTo(x, y + h * 0.24); ctx.lineTo(x + w, y + h * 0.24); ctx.stroke(); }
    ctx.restore();
    if (p.role === 'junk') return;
    ctx.font = U.font(13.8, 600);
    if (ctx.measureText(p.part.name).width < w - 10 && h > 22) U.text(ctx, p.part.name, x + w / 2, y + h / 2 + 7, INK, 13, 'center');
  }

  define('smaller-downloads', {
    h: H,
    tip: 'Tap a parcel to see its size',
    fidelity: 'model',
    modelNote: 'The build is an invented 2 GB platformer, and its parts and ratios were chosen for the example. How much each step saves depends on the game, so read the build report of yours.',
    hint: 'Every parcel is as big as its part of the build. Switch off one step at a time and watch which number grows. The striped parcels are never used. What is unpacked on the disk takes more room there than in the download.',
    params: [
      { k: 'strip', label: 'Strip what nothing uses', type: 'bool', v: true },
      { k: 'squeeze', label: 'Compress what stays', type: 'bool', v: true },
      { k: 'later', label: 'Send the rest later', type: 'bool', v: true },
      { k: 'play', label: 'Play the steps one by one', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, boxes: new Map(), tight: 0, first: FULL, disk: FULL, cart: 0, picked: null }),
    update(S, dt, P, I) {
      S.t += dt;
      const on = plan(S, P), sum = weigh(on), k = 1 - Math.exp(-6 * dt);
      S.on = on;
      S.tight = near(S.tight, on.squeeze ? 1 : 0, k); S.first = near(S.first, sum.first, k); S.disk = near(S.disk, sum.disk, k); S.cart = near(S.cart, sum.later, k);
      // The load stays at the bottom of the case and keeps one scale: an area always stands for the same number of MB.
      const scale = (CASE.w * CASE.h) / FULL, inCase = [], inCart = [];
      for (const p of PARCELS) {
        if (on.strip && p.role === 'junk') continue;
        (on.later && p.role === 'later' ? inCart : inCase).push({ parcel: p, size: p.mb * (on.squeeze ? p.part.squeeze : 1) });
      }
      const fit = (items, box) => { const high = (items.reduce((a, i) => a + i.size, 0) * scale) / box.w; return pack(items.sort((a, b) => b.size - a.size), { x: box.x, y: box.y + box.h - high, w: box.w, h: high }); };
      const spots = new Map([...fit(inCase, CASE), ...fit(inCart, CART)]);
      PARCELS.forEach((p, i) => {
        const to = spots.get(p) || { x: 640 + (i % 3) * 30, y: 250 + (i % 2) * 40, w: 26, h: 26 };
        const b = S.boxes.get(p);
        if (!b) { S.boxes.set(p, { ...to, lift: 0 }); return; }
        const far = Math.hypot(to.x - b.x, to.y - b.y), speed = 1 - Math.exp(-(4.2 + (i % 4) * 0.5) * dt);
        b.x = near(b.x, to.x, speed); b.y = near(b.y, to.y, speed); b.w = near(b.w, to.w, speed); b.h = near(b.h, to.h, speed);
        b.lift = far > 120 ? near(b.lift, 1, 1 - Math.exp(-9 * dt)) : near(b.lift, 0, 1 - Math.exp(-5 * dt));
      });
      if (I.mouse.clicked) { S.picked = null; for (const [p, b] of S.boxes) if (I.mouse.x > b.x - 6 && I.mouse.x < b.x + b.w + 6 && I.mouse.y > b.y - 6 && I.mouse.y < b.y + b.h + 6) S.picked = p; }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!back) backdrop();
      ctx.drawImage(back, 0, 0, W, H);

      // The cart for what comes later.
      const { x, y, w, h } = CART;
      ctx.fillStyle = 'rgba(60,20,30,.25)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 32, w / 2 + 14, 9, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#3f6a77'; ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x - 9, y + h + 5); ctx.lineTo(x + w + 9, y + h + 5); ctx.lineTo(x + w + 20, y - 46); ctx.lineTo(x + w + 32, y - 46); ctx.stroke();
      for (const a of [x + 18, x + w - 18]) { U.circle(ctx, a, y + h + 19, 13, '#3b2733'); U.circle(ctx, a, y + h + 19, 5, '#f2c078'); }

      const order = [...S.boxes].sort((a, b) => a[1].lift - b[1].lift);
      for (const [p, b] of order) if (b.x < W) parcel(ctx, { ...b, y: b.y - Math.sin(Math.min(1, b.lift) * 1.57) * 60 }, p, S);
      if (S.picked && S.boxes.get(S.picked).x < W - 20) {
        const b = S.boxes.get(S.picked), p = S.picked, mb = Math.round(p.mb * (S.on?.squeeze ? p.part.squeeze : 1)), label = `${p.role === 'junk' ? 'unused ' : ''}${p.part.name}: ${mb} MB`;
        ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 2, Math.max(4, b.w - 4), Math.max(4, b.h - 4), 7); ctx.stroke();
        ctx.font = U.font(14, 700); const wide = ctx.measureText(label).width + 22, tx = U.clamp(b.x + b.w / 2 - wide / 2, 6, W - wide - 6), ty = Math.max(54, b.y - 32);
        ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.roundRect(tx, ty, wide, 27, 9); ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(label, tx + wide / 2, ty + 18.5);
      }

      // Luggage tags with the three weights.
      const mb = (n) => (n >= 999.5 ? `${(n / 1000).toFixed(2)} GB` : `${Math.round(n)} MB`);
      const tag = (tx, ty, wide, name, n, tint) => {
        ctx.fillStyle = 'rgba(70,25,35,.25)'; ctx.beginPath(); ctx.roundRect(tx + 2, ty + 4, wide, 56, 12); ctx.fill();
        ctx.fillStyle = tint; ctx.beginPath(); ctx.roundRect(tx, ty, wide, 56, 12); ctx.fill(); U.circle(ctx, tx + 14, ty + 28, 5, '#f6dfbd');
        U.text(ctx, name, tx + 28, ty + 19, INK, 12.5); U.text(ctx, mb(n), tx + 28, ty + 44, INK, 22);
      };
      tag(448, 14, 168, 'first download', S.first, '#fff8e6');
      tag(448, 80, 168, 'disk on day one', S.disk, '#ffd98f');
      if (S.cart > 4) U.text(ctx, `later: ${mb(S.cart)}`, x + w / 2, H - 22, '#fff1d6', 15, 'center');

      // The steps, as stamps under the suitcase.
      [['Strip', 'strip'], ['Compress', 'squeeze'], ['Later', 'later']].forEach(([name, key], i) => {
        const live = S.on?.[key], sx = 18 + i * 126;
        ctx.fillStyle = live ? '#fff1d6' : 'rgba(60,20,30,.35)'; ctx.beginPath(); ctx.roundRect(sx, H - 43, 119, 32, 16); ctx.fill();
        U.circle(ctx, sx + 17, H - 27, 7, live ? '#3fa07f' : 'rgba(255,241,214,.3)');
        if (live) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(sx + 13.5, H - 27); ctx.lineTo(sx + 16, H - 24); ctx.lineTo(sx + 20.5, H - 30); ctx.stroke(); }
        U.text(ctx, name, sx + 32, H - 22, live ? INK : '#f2cfae', 14);
      });
    },
  });
})();
