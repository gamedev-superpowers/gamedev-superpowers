// A koi looks for food with one number: the cross product of the way it swims and the way to the food.
// The sign is the side to turn to. Food exactly behind gives zero, and the sign alone lets the koi swim away from it.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 404, POND = 340, TAU = Math.PI * 2;
  const LEFT = '#7fd4ff', RIGHT = '#ffc45c', FLAT = '#ffffff', ARM = 92, QUIET = 0.06; // ARM: pixels that an arrow of length 1 is drawn long
  const LINKS = 9, LINK = 9;
  const GIRTH = [7, 12, 14.5, 14.5, 13, 10.5, 7.5, 4.5, 2.5];

  let pond, pads;
  const canvas = () => { const c = document.createElement('canvas'); c.width = W * 2; c.height = POND * 2; const g = c.getContext('2d'); g.scale(2, 2); return [c, g]; };
  function build() {
    const random = U.rng(12); let g;
    [pond, g] = canvas();
    const deep = g.createLinearGradient(0, 0, W, POND); deep.addColorStop(0, '#2f9a8c'); deep.addColorStop(0.5, '#1c7a78'); deep.addColorStop(1, '#0f5562');
    g.fillStyle = deep; g.fillRect(0, 0, W, POND);
    for (let i = 0; i < 70; i++) { const x = random() * W, y = random() * POND, r = 7 + random() * 20; g.fillStyle = ['#0b46502e', '#5cc0a81c', '#0d3f4a26'][i % 3]; g.beginPath(); g.ellipse(x, y, r, r * 0.75, random() * 3, 0, TAU); g.fill(); }
    // the fish scale waves of old prints
    g.lineWidth = 1.2;
    for (let row = 0; row < 16; row++) for (let col = -1; col < 15; col++) { const x = col * 48 + (row % 2) * 24, y = row * 27 + 20; for (const r of [22, 15, 8]) { g.strokeStyle = `rgba(190,240,225,${0.025 + (22 - r) * 0.0016})`; g.beginPath(); g.arc(x, y, r, Math.PI, TAU); g.stroke(); } }
    [pads, g] = canvas();
    const pad = (x, y, r, a, flower) => {
      const leaf = (dx, dy, size, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x + dx, y + dy); g.arc(x + dx, y + dy, size, a + 0.25, a + TAU - 0.25); g.fill(); };
      leaf(5, 8, r, '#06323c66'); leaf(0, 0, r, '#3c7d3f'); leaf(-1, -1.5, r * 0.93, '#67a850');
      g.strokeStyle = '#a5d07a77'; g.lineWidth = 1.3; for (let i = 1; i < 9; i++) { const b = a + 0.25 + i * (TAU - 0.5) / 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * r * 0.85, y + Math.sin(b) * r * 0.85); g.stroke(); }
      if (!flower) return;
      for (const [n, size, color] of [[8, 19, '#e884a8'], [8, 14, '#f8b4c8'], [6, 9, '#ffe3ea']]) for (let i = 0; i < n; i++) { const b = i / n * TAU + size; g.fillStyle = color; g.beginPath(); g.ellipse(x + Math.cos(b) * size * 0.55, y + Math.sin(b) * size * 0.55, size * 0.55, size * 0.27, b, 0, TAU); g.fill(); }
      g.fillStyle = '#ffd35c'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill();
    };
    pad(28, 30, 46, 0.7, true); pad(92, 10, 27, 2); pad(8, 96, 26, 5.4); pad(610, 312, 48, 3.9, true); pad(636, 244, 28, 2.6); pad(545, 336, 24, 4.9); pad(620, 24, 34, 2.4); pad(18, 326, 36, 5.6);
  }

  const wrapped = (x, size) => (x < -40 ? size + 80 : x > size + 40 ? -size - 80 : 0);
  const heading = (S) => ({ x: Math.cos(S.a), y: Math.sin(S.a) });

  // y grows downward on the canvas, so a positive side is the right of the koi here. With y up it would be the left.
  function sense(S, P) {
    const fwd = heading(S), dx = S.food.x - S.x, dy = S.food.y - S.y, far = Math.hypot(dx, dy) || 1, to = { x: dx / far, y: dy / far };
    const side = P.swap ? to.x * fwd.y - to.y * fwd.x : fwd.x * to.y - fwd.y * to.x, ahead = fwd.x * to.x + fwd.y * to.y;
    const quiet = Math.abs(side) < QUIET, lost = quiet && ahead < 0;
    return { fwd, to, far, side, lost, turn: quiet ? (lost && P.check ? 1 : 0) : Math.sign(side) };
  }

  const inside = (x, y) => x > 60 && x < W - 60 && y > 50 && y < POND - 50;
  // Every second piece lands exactly behind the koi, where its question has no answer.
  function serve(S) {
    S.served++; S.age = 0;
    const f = heading(S);
    if (S.served % 2) for (const far of [170, 130, 95]) { const x = S.x - f.x * far, y = S.y - f.y * far; if (inside(x, y)) { S.food = { x, y }; return; } }
    for (let i = 0; i < 12; i++) { const a = S.a + (i % 2 ? 1 : -1) * (1.6 + Math.random()), far = 130 + Math.random() * 110, x = S.x + Math.cos(a) * far, y = S.y + Math.sin(a) * far; if (inside(x, y)) { S.food = { x, y }; return; } }
    S.food = { x: W / 2, y: 170 };
  }

  function koi(ctx, S) {
    const at = (i) => S.spine[i], side = (i, s, k = 1) => { const a = at(Math.max(0, i - 1)), b = at(Math.min(LINKS - 1, i + 1)), d = Math.hypot(a.x - b.x, a.y - b.y) || 1; return [at(i).x + s * -(a.y - b.y) / d * GIRTH[i] * k, at(i).y + s * (a.x - b.x) / d * GIRTH[i] * k]; };
    const body = () => { ctx.beginPath(); const nose = heading(S); ctx.moveTo(at(0).x + nose.x * 9, at(0).y + nose.y * 9); for (let i = 0; i < LINKS; i++) ctx.lineTo(...side(i, 1)); for (let i = LINKS - 1; i >= 0; i--) ctx.lineTo(...side(i, -1)); ctx.closePath(); };
    const fin = (i, s, size, swing, color) => { const a = at(Math.max(0, i - 1)), b = at(Math.min(LINKS - 1, i + 1)), way = Math.atan2(b.y - a.y, b.x - a.x) - s * (0.75 + swing), [x, y] = side(i, s, 0.7); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(way - s * 0.5) * size, y + Math.sin(way - s * 0.5) * size, x + Math.cos(way) * size * 1.25, y + Math.sin(way) * size * 1.25); ctx.quadraticCurveTo(x + Math.cos(way + s * 0.6) * size * 0.7, y + Math.sin(way + s * 0.6) * size * 0.7, x, y); ctx.fill(); };
    ctx.save(); ctx.translate(7, 12); ctx.fillStyle = '#04303a55'; body(); ctx.fill(); ctx.restore();
    const flap = Math.sin(S.swim) * 0.16;
    for (const s of [-1, 1]) { fin(2, s, 21, flap, '#ffe9dacc'); fin(5, s, 11, -flap, '#ffe9dabb'); }
    const end = at(LINKS - 1), last = at(LINKS - 3), way = Math.atan2(end.y - last.y, end.x - last.x) + Math.sin(S.swim) * 0.25;
    ctx.fillStyle = '#ffd9c4dd'; for (const s of [-0.38, 0.38]) { ctx.beginPath(); ctx.moveTo(end.x, end.y); ctx.quadraticCurveTo(end.x + Math.cos(way + s * 1.7) * 17, end.y + Math.sin(way + s * 1.7) * 17, end.x + Math.cos(way + s) * 30, end.y + Math.sin(way + s) * 30); ctx.quadraticCurveTo(end.x + Math.cos(way) * 15, end.y + Math.sin(way) * 15, end.x, end.y); ctx.fill(); }
    ctx.lineJoin = 'round'; ctx.fillStyle = '#fff6ea'; ctx.strokeStyle = '#fff6ea'; ctx.lineWidth = 3; body(); ctx.stroke(); ctx.fill();
    ctx.save(); body(); ctx.clip();
    for (const [i, r, k] of [[0, 9, 0.2], [2, 13, -0.5], [5, 12, 0.5], [7, 7, 0]]) { const [x, y] = side(i, Math.sign(k) || 1, Math.abs(k)); U.circle(ctx, x, y, r, '#f0562c'); U.circle(ctx, x - 2, y - 2, r * 0.6, '#ff7d48'); }
    ctx.restore();
    ctx.strokeStyle = '#c9502c66'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 2; i < LINKS - 1; i++) ctx.lineTo(at(i).x, at(i).y); ctx.stroke();
    for (const s of [-1, 1]) { const [x, y] = side(0, s, 0.85); U.circle(ctx, x, y, 2.6, '#182428'); }
  }

  define('cross-product', {
    h: H,
    tip: 'Drag the food',
    hint: 'Drag the food around the koi and watch the colored shape: its size and its side are the cross product. Put the food exactly behind. Then switch off "Also check behind" and do it again.',
    params: [
      { k: 'check', label: 'Also check behind', type: 'bool', v: true },
      { k: 'swap', label: 'Swap the two arrows', type: 'bool', v: false },
      { k: 'rate', label: 'How fast it turns', min: 30, max: 240, step: 10, v: 60, unit: '°/s' },
      { k: 'speed', label: 'How fast it swims', min: 30, max: 160, step: 10, v: 70, unit: ' px/s' },
    ],
    init: () => ({ t: 0, x: 330, y: 125, a: -0.35, swim: 0, served: 1, age: 0, food: { x: 330 - Math.cos(0.35) * 190, y: 125 + Math.sin(0.35) * 190 }, rings: [], crumbs: [], spine: Array.from({ length: LINKS }, (_, i) => ({ x: 330 - i * LINK * 0.94, y: 125 + i * LINK * 0.34 })) }),
    update(S, dt, P, I) {
      S.t += dt; S.age += dt;
      const held = !I.auto && I.mouse.down;
      if (held) { S.food.x = clamp(I.mouse.x, 20, W - 20); S.food.y = clamp(I.mouse.y, 20, POND - 20); S.age = 0; }
      const { turn, far } = sense(S, P), near = clamp(far / 110, 0.35, 1);
      S.a += turn * P.rate * Math.PI / 180 * dt;
      const pace = P.speed * near, f = heading(S);
      S.x += f.x * pace * dt; S.y += f.y * pace * dt; S.swim += dt * (3 + pace * 0.08);
      const wx = wrapped(S.x, W), wy = wrapped(S.y, POND);
      S.x += wx; S.y += wy;
      const sway = Math.sin(S.swim) * 1.6;
      S.spine[0].x = S.x - f.y * sway; S.spine[0].y = S.y + f.x * sway;
      for (let i = 1; i < LINKS; i++) { const a = S.spine[i - 1], b = S.spine[i]; b.x += wx; b.y += wy; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; b.x = a.x + dx / d * LINK; b.y = a.y + dy / d * LINK; }
      if (far < 30 && S.age > 0.3 && !held) { U.fx.add(S.crumbs, S.food.x, S.food.y, 12, { color: '#ffe2a0', speed: 90, g: 0, life: 0.6, r: 2.4 }); S.rings.push({ x: S.food.x, y: S.food.y, t: 0 }); serve(S); }
      else if (I.auto && S.age > 14) serve(S);
      S.rings = S.rings.filter((r) => (r.t += dt) < 1.4);
      U.fx.step(S.crumbs, dt);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H); if (!pond) build(); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, POND); ctx.clip(); ctx.lineJoin = 'round';
      ctx.drawImage(pond, 0, 0, W, POND);
      const { fwd, to, side, lost, turn } = sense(S, P), { x, y } = S, color = Math.abs(side) < QUIET ? FLAT : side > 0 ? RIGHT : LEFT;

      // the two sides of the koi
      for (const [from, tint] of [[S.a, RIGHT], [S.a + Math.PI, LEFT]]) { ctx.globalAlpha = 0.17; ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(x, y, ARM + 20, from, from + Math.PI); ctx.fill(); }
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.moveTo(x - fwd.x * (ARM + 20), y - fwd.y * (ARM + 20)); ctx.lineTo(x + fwd.x * (ARM + 20), y + fwd.y * (ARM + 20)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(S.food.x, S.food.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;

      // the slanted box that both arrows make: its area is the number
      const ax = fwd.x * ARM, ay = fwd.y * ARM, bx = to.x * ARM, by = to.y * ARM;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ax, y + ay); ctx.lineTo(x + ax + bx, y + ay + by); ctx.lineTo(x + bx, y + by); ctx.closePath();
      const shown = clamp((Math.abs(side) - QUIET) / 0.12, 0, 1);
      ctx.globalAlpha = 0.5 * shown; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = shown; ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;

      const bob = Math.sin(S.t * 3);
      for (let k = 0; k < 2; k++) { const u = (S.t * 0.6 + k / 2) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - u)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(S.food.x, S.food.y, 10 + u * 20, 0, TAU); ctx.stroke(); }
      U.circle(ctx, S.food.x + 3, S.food.y + 5, 9, '#04303a66'); U.circle(ctx, S.food.x, S.food.y + bob, 9.5, '#c9772e'); U.circle(ctx, S.food.x - 1.5, S.food.y - 2 + bob, 6.5, '#f3b45e'); U.circle(ctx, S.food.x - 3, S.food.y - 4 + bob, 2.2, '#ffe9bd');
      for (const r of S.rings) { ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - r.t / 1.4)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, 12 + r.t * 46, 0, TAU); ctx.stroke(); }

      koi(ctx, S);
      const arrow = (ex, ey, tint) => {
        const a = Math.atan2(ey, ex), c = Math.cos(a), n = Math.sin(a), tip = (k, s) => [x + c * (ARM - k) - n * s, y + n * (ARM - k) + c * s];
        for (const [line, ink] of [[9, '#08333c'], [4.5, tint]]) { ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = line; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(...tip(12, 0)); ctx.stroke(); ctx.lineWidth = line - 4; ctx.beginPath(); ctx.moveTo(...tip(0, 0)); ctx.lineTo(...tip(16, 9)); ctx.lineTo(...tip(16, -9)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      };
      arrow(bx, by, '#ffe2a0'); arrow(ax, ay, '#ffffff');
      for (const c of S.crumbs) { ctx.globalAlpha = c.life / c.max; U.circle(ctx, c.x, c.y, c.r, c.color); } ctx.globalAlpha = 1;
      ctx.drawImage(pads, 0, 0, W, POND); ctx.restore();

      // the deck beside the pond: left of zero is the left of the koi
      ctx.fillStyle = '#5b3a29'; ctx.fillRect(0, POND, W, H - POND);
      for (let k = 0; k < 3; k++) { ctx.fillStyle = ['#8a5a3c', '#7d5035', '#734930'][k]; ctx.fillRect(0, POND + 3 + k * 21, W, 19); }
      const mid = W / 2, half = 120, y0 = POND + 34;
      U.text(ctx, lost ? (P.check ? 'behind: pick one' : 'behind: swims on') : turn < 0 ? 'turn left' : turn > 0 ? 'turn right' : 'straight on', 20, y0 + 6, color, 17);
      U.text(ctx, (Math.abs(side) < 0.005 ? 0 : side).toFixed(2).replace('-', '−'), W - 20, y0 + 8, color, 24, 'right');
      ctx.fillStyle = '#2b1a12'; ctx.beginPath(); ctx.roundRect(mid - half - 8, y0 - 8, half * 2 + 16, 16, 8); ctx.fill();
      ctx.fillStyle = color; ctx.fillRect(Math.min(mid, mid + side * half), y0 - 5, Math.abs(side) * half, 10);
      ctx.fillStyle = '#fff'; ctx.fillRect(mid - 1, y0 - 13, 2, 26); U.circle(ctx, mid + side * half, y0, 10, '#2b1a12'); U.circle(ctx, mid + side * half, y0, 8, color);
    },
  });
})();
