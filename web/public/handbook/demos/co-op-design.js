// Two robots cross a jungle of snapping plants. A plant holds one of them, and only the other can open it. Without that
// rule each one gets out alone, the friends drift apart, and the screen splits into two solo games.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 380, TAU = Math.PI * 2, NEAR = 262, FAR = 340, METRE = 40, SPEED = 165;
  const COLORS = ['#ffb43c', '#4fc4ff'], WIDE = 1280, FIRST = 320;
  const ALONE = [3.6, 0.5], PATIENCE = 9; // seconds each robot needs to wriggle out alone, and until a plant has swallowed its catch

  // ---------------------------------------------------------------- the jungle, painted once in strips that repeat
  let strips;
  const leaf = (g, x, y, a, l, w, fill) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.quadraticCurveTo(l * 0.4, w, 0, 0); g.fillStyle = fill; g.fill(); g.restore(); };
  function strip(paint) { const c = document.createElement('canvas'); c.width = WIDE; c.height = H; const g = c.getContext('2d'); for (const shift of [-WIDE, 0, WIDE]) { g.save(); g.translate(shift, 0); paint(g); g.restore(); } return c; }
  function paint() {
    const palm = (g, x, base, h, trunk, green, lean) => { g.strokeStyle = trunk; g.lineWidth = h * 0.06; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + lean * 0.2, base - h * 0.6, x + lean, base - h); g.stroke(); for (let k = 0; k < 9; k++) leaf(g, x + lean, base - h, -0.35 - k * 0.31 + (k > 4 ? -0.2 : 0), h * 0.5, h * 0.09, green[k % 2]); };
    const shroom = (g, x, base, h, stem, cap, spot) => { g.fillStyle = stem; g.beginPath(); g.moveTo(x - h * 0.09, base); g.quadraticCurveTo(x - h * 0.03, base - h * 0.5, x - h * 0.06, base - h * 0.8); g.lineTo(x + h * 0.06, base - h * 0.8); g.quadraticCurveTo(x + h * 0.03, base - h * 0.5, x + h * 0.1, base); g.fill(); g.beginPath(); g.ellipse(x, base - h * 0.74, h * 0.4, h * 0.3, 0, Math.PI, TAU); g.quadraticCurveTo(x, base - h * 0.66, x - h * 0.4, base - h * 0.74); g.fillStyle = cap; g.fill(); for (const [a, b, r] of [[-0.2, -0.86, 0.05], [0.04, -0.94, 0.065], [0.23, -0.83, 0.04]]) { g.beginPath(); g.ellipse(x + a * h, base + b * h, r * h, r * h * 0.7, 0, 0, TAU); g.fillStyle = spot; g.fill(); } };
    strips = [
      strip((g) => { const r = U.rng(3); for (let k = 0; k < 12; k++) { const x = k * 107 + r() * 50; k % 3 ? palm(g, x, 250, 120 + r() * 60, '#7d5f93', ['#8a6ba0', '#7a5c92'], r() * 50 - 25) : shroom(g, x, 250, 120 + r() * 50, '#9576a6', '#a87fb0', '#b892bd'); } }),
      strip((g) => { const r = U.rng(9); for (let k = 0; k < 8; k++) { const x = k * 160 + r() * 70; k % 2 ? palm(g, x, 258, 170 + r() * 50, '#3d3f6b', ['#2f6c78', '#255a6b'], r() * 60 - 30) : shroom(g, x, 258, 120 + r() * 60, '#5c6f8f', '#c2557f', '#f09ab0'); for (let j = 0; j < 6; j++) leaf(g, x + 60 + r() * 20, 258, -0.5 - j * 0.42, 34 + r() * 26, 7, j % 2 ? '#2c6a72' : '#357f80'); } }),
      strip((g) => {
        const r = U.rng(5), soil = g.createLinearGradient(0, 236, 0, H); soil.addColorStop(0, '#2f8a6c'); soil.addColorStop(0.12, '#3fa274'); soil.addColorStop(1, '#1d5a5c'); g.fillStyle = soil; g.fillRect(0, 238, WIDE, H);
        g.beginPath(); g.moveTo(-40, 264); for (let x = -40; x <= WIDE + 40; x += 40) g.lineTo(x, 264 + Math.sin(x / WIDE * TAU * 4) * 5); for (let x = WIDE + 40; x >= -40; x -= 40) g.lineTo(x, 346 + Math.sin(x / WIDE * TAU * 3 + 1) * 6); g.closePath(); g.fillStyle = '#e8b878'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#c98f5c';
        for (const edge of [(x) => 264 + Math.sin(x / WIDE * TAU * 4) * 5, (x) => 346 + Math.sin(x / WIDE * TAU * 3 + 1) * 6]) { g.beginPath(); for (let x = -40; x <= WIDE + 40; x += 20) g.lineTo(x, edge(x)); g.stroke(); }
        for (let k = 0; k < 60; k++) { g.beginPath(); g.ellipse(r() * WIDE, 276 + r() * 60, 3 + r() * 9, 1.6 + r() * 2, 0, 0, TAU); g.fillStyle = k % 3 ? 'rgba(160,98,62,0.28)' : 'rgba(255,232,180,0.55)'; g.fill(); }
        for (let k = 0; k < 44; k++) { const x = r() * WIDE, low = k % 2, y = low ? 358 + r() * 20 : 246 + r() * 8; for (let j = 0; j < 4; j++) leaf(g, x, y, -0.7 - j * 0.55, 13 + r() * 10, 3.4, j % 2 ? '#5cc98a' : '#2c7d66'); if (k % 5 === 0) for (let j = 0; j < 5; j++) U.circle(g, x + 8 + Math.cos(j * 1.256) * 4, y - 13 + Math.sin(j * 1.256) * 4, 3, '#ffd1e0'); }
      }),
    ];
  }
  const scroll = (ctx, image, camera, w) => { const from = ((camera % WIDE) + WIDE) % WIDE; for (let x = -from; x < w; x += WIDE) ctx.drawImage(image, 0, 0, WIDE, H, Math.floor(x), 0, WIDE + 1, H); };

  // One jaw of a plant. Both are drawn around the robot, so it sits inside the bite.
  function jaw(ctx, x, y, side, open, front) {
    ctx.save(); ctx.translate(x, y); ctx.scale(side, 1); ctx.rotate(open * 0.95); ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(44, -4, 46, -58, 3, -74); ctx.bezierCurveTo(16, -48, 15, -24, 0, 0);
    const g = ctx.createLinearGradient(0, -74, 34, 0); g.addColorStop(0, front ? '#ff6d9d' : '#c93f78'); g.addColorStop(0.6, '#d33f7f'); g.addColorStop(1, '#5fae5a'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#7d1f52'; ctx.lineWidth = 2; ctx.stroke();
    for (let k = 0; k < 5; k++) { const u = k / 4, tx = 5 + Math.sin(u * 2.9 + 0.1) * 9, ty = -12 - u * 56; ctx.beginPath(); ctx.moveTo(tx, ty - 4.5); ctx.lineTo(tx - 15, ty); ctx.lineTo(tx, ty + 4.5); ctx.fillStyle = '#fff4d8'; ctx.fill(); }
    for (const [a, b] of [[24, -44], [28, -26]]) U.circle(ctx, a, b, 3, '#ffc1d6'); ctx.restore();
  }
  function roots(ctx, x, y) { ctx.beginPath(); ctx.ellipse(x, y + 4, 38, 10, 0, 0, TAU); ctx.fillStyle = 'rgba(70,36,50,0.35)'; ctx.fill(); for (let k = 0; k < 6; k++) leaf(ctx, x, y + 3, Math.PI * (k < 3 ? 0.02 : 0.98) + (k % 3 - 1) * 0.28, 40, 7, k % 2 ? '#3fa274' : '#2c7d66'); }
  const heart = (ctx, x, y, s, fill) => { ctx.beginPath(); ctx.moveTo(x, y + s); ctx.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.8, y - s * 1.3, x, y - s * 0.4); ctx.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.7, y - s * 0.2, x, y + s); ctx.fillStyle = fill; ctx.fill(); };
  const plate = (ctx, x, y, w, h) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fillStyle = 'rgba(44,26,66,0.82)'; ctx.fill(); };

  const robot = (x, y) => ({ x, y, face: 1, step: 0, moving: false, caught: null, lost: 0, free: 1, last: -1 });
  // Plants stand at fixed places. Each one rests after a catch. Without help it takes everybody once, or the slower
  // robot would walk through behind the faster one and the two would never drift apart.
  const placeOf = (k, gap) => ({ k, x: FIRST + k * gap * METRE, y: 292 + (U.hash(k, 3) - 0.5) * 26 });

  define('co-op-design', {
    h: H,
    hint: 'A plant holds one robot, and only the friend can open it. Stand next to the plant to help. Switch the help off, and watch two friends drift into two solo games.',
    play: { controls: 'arrow keys, or hold where the orange robot should go', tap: 'steer' },
    params: [
      { k: 'help', label: 'Only a friend can free you', type: 'bool', v: true },
      { k: 'hold', label: 'Time to open a plant', min: 0.5, max: 5, step: 0.5, v: 1.5, unit: 's' },
      { k: 'gap', label: 'Distance between plants', min: 6, max: 20, step: 1, v: 11, unit: 'm' },
    ],
    init: () => ({ t: 0, bots: [robot(70, 284), robot(30, 322)], ahead: 0, rest: new Map(), cams: [0, 0], split: 0, saves: 0, lost: 0, hearts: [], goal: null, beside: 0, total: 0, gap: 0, help: true }),
    update(S, dt, P, I) {
      S.t += dt; const [a, b] = S.bots;
      if (S.gap !== P.gap) { S.gap = P.gap; S.rest.clear(); for (const r of S.bots) r.caught = null; }
      if (S.help !== P.help) { S.help = P.help; S.beside = S.total = 0; for (const r of S.bots) if (r.caught) r.caught.t = 0; }
      for (const [k, v] of S.rest) { if (v <= dt) S.rest.delete(k); else S.rest.set(k, v - dt); }
      S.bots.forEach((r, who) => {
        const mate = S.bots[1 - who]; r.moving = false; r.free += dt;
        if (r.lost > 0) { r.lost -= dt; if (r.lost <= 0) { r.x = mate.x - 50; r.y = 300; r.free = 0; } return; }
        if (r.caught) {
          const c = r.caught, close = !mate.caught && mate.lost <= 0 && Math.hypot(mate.x - r.x, (mate.y - r.y) * 1.3) < 66; c.t += dt; c.close = P.help && close; c.open = c.close ? c.open + dt / P.hold : Math.max(0, c.open - dt);
          const out = P.help ? c.open >= 1 : c.t >= ALONE[who], eaten = P.help && !out && c.t > PATIENCE + P.hold;
          if (out || eaten) { S.rest.set(c.k, 7); r.caught = null; r.free = 0; if (eaten) { r.lost = 2; S.lost++; } else if (P.help) { S.saves++; S.ahead = 1 - S.ahead; for (let k = 0; k < 7; k++) S.hearts.push({ x: r.x + (k - 3) * 9, y: r.y - 50, t: -k * 0.05, s: 5 + (k % 3) * 2 }); } }
          return;
        }
        let dx = 0, dy = 0, pace = SPEED; const mine = who === 0 && !I.auto;
        if (mine) {
          const K = (...c) => c.some((k) => I.keys.has(k)); dx = K('ArrowRight', 'KeyD') - K('ArrowLeft', 'KeyA'); dy = K('ArrowDown', 'KeyS') - K('ArrowUp', 'KeyW');
          if (I.mouse.down) { const gx = I.mouse.x + S.cams[0] - r.x, gy = I.mouse.y - r.y + 10; if (Math.hypot(gx, gy) > 12) { dx = clamp(gx / 30, -1, 1); dy = clamp(gy / 30, -1, 1); } }
          pace = 185;
        } else {
          let gx, gy = who ? 318 : 284;
          if (P.help && mate.caught) { gx = mate.caught.x + (r.x < mate.caught.x ? -52 : 52); gy = mate.caught.y + 8; pace = 200; }
          else if (!P.help) { gx = r.x + 200; const d = r.x - mate.x; pace = d > 1100 ? 0 : d > 900 ? 60 : who ? SPEED * 1.35 : SPEED * 0.85; }
          else if (!I.auto) gx = mate.x + (S.ahead === who ? 66 : -60);
          else { const lead = S.ahead === who; gx = r.x + 200; const d = r.x - mate.x; pace = lead ? (d > 90 ? 105 : SPEED) : d > -60 ? 100 : SPEED * 1.15; if (d > 200) gx = r.x - 200; }
          const ex = gx - r.x, ey = gy - r.y; dx = Math.abs(ex) < 6 ? 0 : clamp(ex / 20, -1, 1); dy = Math.abs(ey) < 4 ? 0 : clamp(ey / 30, -1, 1);
        }
        const l = Math.max(1, Math.hypot(dx, dy)); r.x = Math.max(0, r.x + dx / l * pace * dt); r.y = clamp(r.y + dy / l * pace * 0.6 * dt, NEAR + 8, FAR - 4); r.moving = Math.hypot(dx, dy) > 0.1; if (r.moving) r.step += dt * pace / 15; if (Math.abs(dx) > 0.2) r.face = dx < 0 ? -1 : 1;
        if (r.free < 0.8) return;
        const k = Math.round((r.x - FIRST) / (P.gap * METRE)); if (k < 0) return; const p = placeOf(k, P.gap);
        if ((P.help ? !S.rest.has(k) : r.last !== k) && !(mate.caught && mate.caught.k === k) && Math.hypot(r.x - p.x, (r.y - p.y) * 0.75) < 27) { r.caught = { ...p, t: 0, open: 0, close: false }; r.last = k; r.x = p.x; r.y = p.y; }
      });
      if (a.caught && b.caught && P.help && Math.min(a.caught.t, b.caught.t) > 1.5) { S.lost++; for (const r of S.bots) { S.rest.set(r.caught.k, 7); r.caught = null; r.free = 0; } const x = Math.min(a.x, b.x); a.x = x - 40; b.x = x - 80; }
      const apart = Math.abs(a.x - b.x); S.total += dt; if (apart < 5 * METRE) S.beside += dt;
      S.split = clamp(S.split + (apart > 300 ? dt * 2.5 : -dt * 2.5), 0, 1);
      const mid = (a.x + b.x) / 2; S.bots.forEach((r, who) => { const left = (a.x <= b.x) === (who === 0), want = lerp(mid - W / 2, r.x - (left ? W / 4 : W * 3 / 4), S.split); S.cams[who] += (want - S.cams[who]) * (1 - Math.exp(-7 * dt)); });
      if (S.split === 0) S.cams[1] = S.cams[0];
      for (const q of S.hearts) { q.t += dt; } S.hearts = S.hearts.filter((q) => q.t < 1.3);
    },
    draw(ctx, S, P) {
      if (!strips) paint(); const { t, bots } = S, [a, b] = bots, first = a.x <= b.x ? 0 : 1;
      const scene = (camera) => {
        const sky = ctx.createLinearGradient(0, 0, 0, 250); sky.addColorStop(0, '#5b3f86'); sky.addColorStop(0.5, '#d5688e'); sky.addColorStop(1, '#ffc98a'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); U.circle(ctx, 470, 150, 62, 'rgba(255,240,190,0.25)'); U.circle(ctx, 470, 150, 46, '#fff0bf');
        scroll(ctx, strips[0], camera * 0.25, W); ctx.fillStyle = 'rgba(255,170,140,0.16)'; ctx.fillRect(0, 0, W, 250); scroll(ctx, strips[1], camera * 0.55, W); scroll(ctx, strips[2], camera, W);
        ctx.save(); ctx.translate(-camera, 0); const items = [], step = P.gap * METRE, lo = Math.max(0, Math.floor((camera - FIRST - 80) / step)), hi = Math.ceil((camera + W - FIRST + 80) / step);
        for (let k = lo; k <= hi; k++) { const p = placeOf(k, P.gap), prey = bots.find((r) => r.caught && r.caught.k === k); items.push({ y: p.y, go: () => {
          roots(ctx, p.x, p.y); const rest = S.rest.get(k), c = prey && prey.caught, snap = c ? 1 - clamp(c.t / 0.14, 0, 1) : 1, open = c ? snap + c.open * 0.35 : rest ? 0.45 + 0.1 * Math.sin(t * 2) : 0.85 + 0.12 * Math.sin(t * 2.4 + k), wob = c ? Math.sin(t * 22) * 2 * (P.help ? 0.6 : 1) : 0;
          jaw(ctx, p.x + wob, p.y + 4, -1, open, false); if (prey) U.hero(ctx, p.x + wob * 1.6, p.y - 2 + Math.sin(t * 17) * 2, { h: 46, color: COLORS[bots.indexOf(prey)], face: prey.face, air: true }); ctx.globalAlpha = prey ? 0.93 : 1; jaw(ctx, p.x + wob, p.y + 4, 1, open, true); ctx.globalAlpha = 1;
          if (!c) return; const y = p.y - 104, left = P.help ? 1 - c.t / (PATIENCE + P.hold) : c.t / ALONE[bots.indexOf(prey)], done = P.help && c.open > 0;
          U.circle(ctx, p.x, y, 19, '#2c1a42'); ctx.beginPath(); ctx.arc(p.x, y, 14.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(done ? c.open : left, 0, 1)); ctx.strokeStyle = done ? '#8df0a0' : P.help ? '#ff6a5e' : '#c9bfd8'; ctx.lineWidth = 6; ctx.stroke(); if (P.help) heart(ctx, p.x, y, 6 + Math.sin(t * 8), done ? '#8df0a0' : '#ff9ab0');
        } }); }
        bots.forEach((r, who) => { if (!r.caught && r.lost <= 0) items.push({ y: r.y + 1, go: () => {
          const mate = bots[1 - who], helping = mate.caught && mate.caught.close, tug = helping ? Math.sin(t * 16) * 3 : 0; ctx.beginPath(); ctx.ellipse(r.x, r.y + 2, 18, 5, 0, 0, TAU); ctx.fillStyle = 'rgba(80,40,50,0.35)'; ctx.fill();
          if (helping) { ctx.strokeStyle = '#f7e7c0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r.x, r.y - 20); ctx.quadraticCurveTo((r.x + mate.x) / 2, r.y - 14 + tug, lerp(r.x, mate.x, 0.55), mate.y - 34); ctx.stroke(); }
          U.hero(ctx, r.x + tug * 0.6, r.y + 2, { h: 50, color: COLORS[who], face: helping ? (mate.x < r.x ? -1 : 1) : r.face, run: r.moving ? r.step : undefined, lean: helping ? -0.12 : 0 });
        } }); });
        items.sort((p, q) => p.y - q.y).forEach((q) => q.go());
        for (const q of S.hearts) if (q.t > 0) { ctx.globalAlpha = clamp(1.5 - q.t * 1.2, 0, 1); heart(ctx, q.x + Math.sin(q.t * 5 + q.s) * 6, q.y - q.t * 60, q.s, '#ff6f9a'); } ctx.globalAlpha = 1; ctx.restore();
      };
      if (S.split === 0) scene(S.cams[0]);
      else {
        // the cut leans, and slides in from both ends while the friends separate
        const e = S.split * S.split * (3 - 2 * S.split), lean = 26, side = (left) => { ctx.beginPath(); ctx.moveTo(left ? 0 : W, 0); ctx.lineTo(W / 2 + lean, 0); ctx.lineTo(W / 2 - lean, H); ctx.lineTo(left ? 0 : W, H); ctx.closePath(); ctx.clip(); };
        ctx.save(); side(true); scene(S.cams[first]); ctx.restore(); ctx.save(); side(false); scene(S.cams[1 - first]); ctx.restore();
        ctx.strokeStyle = '#2c1a42'; ctx.lineWidth = 9; ctx.lineCap = 'butt'; const reach = e / 2; for (const d of [0, 1]) { ctx.beginPath(); ctx.moveTo(W / 2 + (d ? -lean : lean), d ? H : 0); ctx.lineTo(W / 2 + (d ? -lean : lean) * (1 - 2 * reach), d ? H * (1 - reach) : H * reach); ctx.stroke(); }
      }
      const gap = Math.round(Math.abs(a.x - b.x) / METRE); plate(ctx, 14, 14, 170, 36); heart(ctx, 35, 31, 8, P.help ? '#ff6f9a' : '#7b6b92'); U.text(ctx, P.help ? `Rescues: ${S.saves}` : 'No rescues', 54, 38, P.help ? '#fff4d8' : '#b9aecb', 15);
      plate(ctx, W - 174, 14, 160, 36); U.text(ctx, `${gap} m apart`, W - 94, 38, gap > 10 ? '#ffab9f' : '#a9f5b4', 15, 'center');
    },
  });
})();
