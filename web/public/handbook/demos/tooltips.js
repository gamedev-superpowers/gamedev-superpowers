// A goblin's sword shop. The same search for a better sword runs twice: with boxes that open beside the item after
// a short rest, and with boxes that open at once on top of everything. Both count the boxes they opened.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 390, TAU = Math.PI * 2;
  const COLS = 5, ROWS = 3, CELL = 76, LEFT = 226, TOP = 118;
  const NEAR = 0.1;   // seconds before a neighbor opens while a box is already up
  const GRACE = 0.18; // seconds a box stays after the pointer left
  const METALS = ['#dfe9ee', '#f2c879', '#9fd6c8', '#e8a7a0', '#c9b6ee', '#a9c4e8', '#f4efe0', '#b9c27d'];
  const NAMES = ['Iron sword', 'Brass sword', 'Moss sword', 'Rose sword', 'Dusk sword', 'River sword', 'Bone sword', 'Reed sword'];
  const OTHERS = ['shield', 'potion', 'ring', 'apple', 'shield', 'potion', 'ring'];
  const WHAT = { shield: 'Shield', potion: 'Potion', ring: 'Ring', apple: 'Apple' };
  const INK = '#3a2419', PAPER = '#fdf3d8';

  const center = (i) => [LEFT + (i % COLS + 0.5) * CELL, TOP + (Math.floor(i / COLS) + 0.5) * CELL];
  const slotAt = (x, y) => { const c = Math.floor((x - LEFT) / CELL), r = Math.floor((y - TOP) / CELL); return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : -1; };
  const rounded = (ctx, x, y, w, h, r, fill, stroke, lw = 2) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };

  function sword(ctx, x, y, size, metal, angle = Math.PI / 4) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size / 60, size / 60); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(-5, 12); ctx.lineTo(-5, -24); ctx.lineTo(0, -32); ctx.lineTo(5, -24); ctx.lineTo(5, 12); ctx.closePath(); ctx.fillStyle = metal; ctx.stroke(); ctx.fill();
    ctx.fillStyle = 'rgba(40,20,50,0.22)'; ctx.fillRect(0, -25, 5, 37); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-3.4, -22, 1.8, 30);
    rounded(ctx, -12, 11, 24, 6, 3, '#d79b3c', INK, 2.4); rounded(ctx, -3, 17, 6, 12, 2, '#8a4a35', INK, 2.4); ctx.lineWidth = 2.4; U.circle(ctx, 0, 31, 4, '#e8b551', INK);
    ctx.restore();
  }
  function other(ctx, kind, x, y) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    if (kind === 'shield') { ctx.beginPath(); ctx.moveTo(-18, -18); ctx.quadraticCurveTo(0, -25, 18, -18); ctx.quadraticCurveTo(19, 10, 0, 23); ctx.quadraticCurveTo(-19, 10, -18, -18); ctx.fillStyle = '#4f8f9e'; ctx.fill(); ctx.stroke(); ctx.save(); ctx.clip(); ctx.fillStyle = '#397382'; ctx.fillRect(0, -30, 30, 60); ctx.fillStyle = '#f2d58a'; ctx.fillRect(-3, -30, 6, 60); ctx.fillRect(-30, -6, 60, 6); ctx.restore(); }
    if (kind === 'potion') { U.circle(ctx, 0, 6, 16, '#e9f1ea', INK); ctx.beginPath(); ctx.arc(0, 6, 13, 0.1, Math.PI - 0.1); ctx.fillStyle = '#e2557a'; ctx.fill(); rounded(ctx, -5, -19, 10, 12, 2, '#e9f1ea', INK, 2.4); rounded(ctx, -7, -24, 14, 7, 2, '#a86a3d', INK, 2.4); U.circle(ctx, -6, 0, 2.6, '#ffffff'); }
    if (kind === 'ring') { ctx.lineWidth = 9; U.circle(ctx, 0, 6, 12, null, INK); ctx.lineWidth = 4.5; U.circle(ctx, 0, 6, 12, null, '#edbb52'); ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -22); ctx.lineTo(8, -14); ctx.lineTo(0, -3); ctx.closePath(); ctx.fillStyle = '#6ad0c2'; ctx.fill(); ctx.strokeStyle = INK; ctx.stroke(); }
    if (kind === 'apple') { ctx.beginPath(); ctx.moveTo(0, -9); ctx.bezierCurveTo(12, -18, 24, -4, 15, 11); ctx.bezierCurveTo(10, 21, 4, 19, 0, 16); ctx.bezierCurveTo(-4, 19, -10, 21, -15, 11); ctx.bezierCurveTo(-24, -4, -12, -18, 0, -9); ctx.fillStyle = '#d8503f'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(3, -20); ctx.stroke(); U.circle(ctx, -8, -2, 3, '#ffb39a'); }
    ctx.restore();
  }

  let back = null;
  function backdrop() {
    if (back) return back;
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const c = back.getContext('2d'), random = U.rng(7); c.scale(2, 2);
    const wall = c.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#28465a'); wall.addColorStop(1, '#4b7d80'); c.fillStyle = wall; c.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 46) { c.fillStyle = 'rgba(8,25,40,0.22)'; c.fillRect(x, 0, 2, H); c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x + 2, 0, 2, H); }
    rounded(c, 14, 84, 176, 12, 3, '#8d5836', INK, 2);
    for (let i = 0; i < 6; i++) { const x = 30 + i * 28, h = 22 + random() * 20, hue = ['#e28b54', '#79b88f', '#d8637a', '#e9c267', '#8a78c0', '#6fb9c6'][i]; rounded(c, x - 10, 84 - h, 20, h, 5, hue, INK, 2); rounded(c, x - 7, 79 - h, 14, 6, 2, '#a86a3d', INK, 2); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x - 6, 89 - h, 3, h - 11); }
    const lamp = c.createRadialGradient(104, 150, 10, 104, 200, 210); lamp.addColorStop(0, 'rgba(255,205,120,0.55)'); lamp.addColorStop(1, 'rgba(255,205,120,0)'); c.fillStyle = lamp; c.fillRect(0, 0, W, H);
    c.fillStyle = '#6b3f29'; c.fillRect(0, 330, W, 60); c.fillStyle = '#a5683f'; c.fillRect(0, 322, W, 14); c.fillStyle = '#c98c56'; c.fillRect(0, 322, W, 3);
    for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(40,15,8,0.16)'; c.fillRect(random() * W, 340 + random() * 46, 30 + random() * 80, 1.5); }
    c.fillStyle = 'rgba(15,10,25,0.4)'; rounded(c, LEFT - 12, TOP - 6, CELL * COLS + 26, CELL * ROWS + 26, 16, 'rgba(15,10,25,0.38)');
    rounded(c, LEFT - 16, TOP - 14, CELL * COLS + 32, CELL * ROWS + 28, 14, '#b8743f', INK, 3); rounded(c, LEFT - 10, TOP - 8, CELL * COLS + 20, CELL * ROWS + 16, 9, '#47254f', INK, 2);
    for (let i = 0; i < COLS * ROWS; i++) { const [x, y] = center(i); rounded(c, x - 34, y - 34, 68, 68, 9, '#6a3a70'); rounded(c, x - 34, y - 30, 68, 64, 9, '#7d4a80'); }
    return back;
  }

  function stock(S) {
    const { random } = S, best = S.worn + 3 + Math.floor(random() * 6), kinds = [...NAMES.map((name, i) => ({ name, metal: METALS[i], damage: i === S.round % 8 ? best : Math.max(1, S.worn - 1 - Math.floor(random() * 8)) })), ...OTHERS.map((kind) => ({ kind, name: WHAT[kind] }))];
    for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    // The best sword lies far from the start, so the pointer has to cross the tray.
    const at = kinds.findIndex((k) => k.damage === best), to = 11 + Math.floor(random() * 3); [kinds[at], kinds[to]] = [kinds[to], kinds[at]];
    for (const it of kinds) it.list = it.kind ? ['Weight 2.1', 'Value 30', 'Common', 'Sells fast'] : [`Damage ${it.damage}`, `Speed ${(0.8 + random()).toFixed(1)}`, `Weight ${(2 + random() * 4).toFixed(1)}`, `Value ${20 + Math.floor(random() * 90)}`, `Wear ${10 + Math.floor(random() * 80)}`];
    S.items = kinds; S.best = to;
    const swords = kinds.map((k, i) => (k.damage && i !== to ? i : -1)).filter((i) => i >= 0);
    // The pointer only crosses the places marked pass, as a hand does on its way over a full bag.
    S.route = [{ at: swords.find((i) => i >= 1 && i < 5) ?? 2 }, { at: 4, pass: true }, { at: 9, pass: true }, { at: 5, pass: true }, { at: swords.find((i) => i >= 5 && i < 10) ?? 7 }, { at: 10, pass: true }, { at: to }];
  }
  function begin(S) {
    Object.assign(S, { clock: 0, opened: 0, box: -1, target: -1, showAt: 0, hideAt: Infinity, closedAt: -9, leg: 0, rest: 0, won: 0, pop: 0, bad: -1, shake: 0 });
  }

  const rule = (S, P) => (S.crude ? { delay: 0, grace: 0, over: true } : { delay: P.delay, grace: GRACE, over: P.place === 'On top' });
  const open = (S, i) => { S.box = i; S.opened++; S.pop = 0; S.hideAt = Infinity; };

  function hover(S, P, i) {
    const r = rule(S, P), now = S.clock;
    if (i !== S.target) { S.target = i; const warm = S.box >= 0 || now - S.closedAt < 0.3; S.showAt = now + (warm ? Math.min(r.delay, NEAR) : r.delay); if (S.box >= 0 && i !== S.box) S.hideAt = now + r.grace; if (i === S.box) S.hideAt = Infinity; }
    if (S.target >= 0 && S.target !== S.box && now >= S.showAt) open(S, S.target);
    if (S.box >= 0 && now >= S.hideAt) { S.box = -1; S.closedAt = now; }
  }
  function choose(S, i) {
    if (i < 0) return;
    if (S.box !== i) { S.target = i; open(S, i); return; } // a tap opens, a second tap takes
    if (i === S.best) { S.won = 0.001; S.result[S.crude ? 1 : 0] = { opened: S.opened, time: S.clock }; S.from = center(i); } else { S.bad = i; S.shake = 0.35; }
  }

  define('tooltips', {
    h: H,
    hint: 'Point at the swords, or tap them, and find the one that beats the sword you wear. Click it again to take it. Then set the delay to 0 and put the box on top.',
    play: { controls: 'point and click, or tap twice to take', tap: 'steer' },
    params: [
      { k: 'delay', label: 'Wait before opening', min: 0, max: 1.5, step: 0.1, v: 0.4, unit: 's' },
      { k: 'place', label: 'Where the box opens', type: 'select', options: ['Beside', 'On top'], v: 'Beside' },
      { k: 'compare', label: 'Compare with what you wear', type: 'bool', v: true },
    ],
    init() { const S = { t: 0, round: 0, worn: 12, metal: '#b9a48c', random: U.rng(21), crude: false, result: [null, null], x: 250, y: 96, auto: true }; stock(S); begin(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.pop = Math.min(1, S.pop + dt * 9); S.shake = Math.max(0, S.shake - dt);
      if (!I.auto && S.auto) { S.auto = false; S.crude = false; S.result = [null, null]; begin(S); }
      if (S.won) {
        S.won += dt;
        if (S.won < 1.5) return;
        const taken = S.items[S.best];
        // Both ways search the same tray, so their counts can be compared.
        if (I.auto && !S.crude) S.crude = true;
        else { S.crude = false; S.round++; S.worn = taken.damage > 40 ? 12 : taken.damage; S.metal = taken.metal; stock(S); if (I.auto) S.result = [null, null]; }
        begin(S); if (I.auto) { S.x = 250; S.y = 96; }
        return;
      }
      S.clock += dt;
      if (I.auto) {
        const { at: goal, pass } = S.route[S.leg], last = S.leg === S.route.length - 1, [gx, gy] = center(goal), dx = gx + 8 - S.x, dy = gy + 12 - S.y, far = Math.hypot(dx, dy), step = Math.min(far, 980 * dt);
        if (far > 0.5) { S.x += dx / far * step; S.y += dy / far * step; }
        hover(S, P, slotAt(S.x, S.y));
        if (far < 1 && pass) S.leg++;
        else if (far < 1 && S.box === goal) { S.rest += dt; if (S.rest > (P.compare ? 0.45 : 1.1) + (last ? 0.7 : 0)) { S.rest = 0; if (last) choose(S, goal); else S.leg++; } }
      } else {
        if (I.mouse.inside || I.mouse.down) { S.x = I.mouse.x; S.y = I.mouse.y; }
        hover(S, P, slotAt(S.x, S.y));
        if (I.mouse.clicked) choose(S, slotAt(I.mouse.x, I.mouse.y));
      }
    },
    draw(ctx, S, P) {
      ctx.drawImage(backdrop(), 0, 0, W, H);
      const r = rule(S, P), won = S.won > 0, fly = clamp(S.won / 0.55, 0, 1), ease = fly * fly * (3 - 2 * fly), has = won && fly >= 1;
      const taken = S.items[S.best], metal = has ? taken.metal : S.metal;
      // the customer
      ctx.fillStyle = 'rgba(20,10,20,0.3)'; ctx.beginPath(); ctx.ellipse(92, 324, 48, 6, 0, 0, TAU); ctx.fill();
      const jump = has ? Math.abs(Math.sin((S.won - 0.55) * 9)) * 12 : 0;
      U.hero(ctx, 86, 322 - jump, { h: 104, color: '#ffb45e', face: 1 });
      sword(ctx, 150, 268 - jump + Math.sin(S.t * 2) * 1.5, 74, metal, 0.32);
      rounded(ctx, 24, 344, 156, 32, 8, PAPER, INK, 2); U.text(ctx, `You wear: ${has ? taken.damage : S.worn}`, 102, 365.5, INK, 14, 'center');

      // the two ways and what they cost
      const own = `${P.delay ? `After ${P.delay.toFixed(1)} s` : 'At once'}, ${P.place === 'On top' ? 'on top' : 'beside'}`;
      const signs = S.auto ? [[own, 0], ['At once, on top', 1]] : [[own, 0]];
      signs.forEach(([label, k]) => {
        const on = (S.crude ? 1 : 0) === k, res = S.result[k], n = on && !won ? S.opened : res ? res.opened : null, x = LEFT - 16 + k * 208, w = S.auto ? 204 : 412;
        ctx.globalAlpha = on ? 1 : 0.72; ctx.fillStyle = '#4d2d1f'; ctx.fillRect(x + 24, 0, 4, 20); ctx.fillRect(x + w - 28, 0, 4, 20);
        rounded(ctx, x, 16, w, 66, 9, on ? '#f0bd74' : '#a8764a', INK, 3); ctx.globalAlpha = 1;
        U.text(ctx, label, x + 14, 41, INK, 14); U.text(ctx, n == null ? 'next' : `${n} ${n === 1 ? 'box' : 'boxes'} opened`, x + 14, 67, INK, 15);
        if (!S.auto) U.text(ctx, `${(won && res ? res.time : S.clock).toFixed(1)} s`, x + w - 16, 62, INK, 28, 'right');
      });

      // the tray
      S.items.forEach((it, i) => {
        if (won && i === S.best) return;
        const [x, y] = center(i), lit = i === S.target && !won, lift = lit ? -3 : 0, wob = i === S.bad && S.shake ? Math.sin(S.shake * 60) * 4 : 0;
        if (lit) rounded(ctx, x - 34, y - 34, 68, 68, 9, '#a86aa4', '#ffe9a8', 3);
        ctx.fillStyle = 'rgba(25,8,35,0.3)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 24, 21, 5, 0, 0, TAU); ctx.fill();
        if (it.kind) other(ctx, it.kind, x + wob, y + lift); else sword(ctx, x + wob, y + lift, 62, it.metal);
      });
      if (won && !has) { const [x, y] = S.from; sword(ctx, lerp(x, 150, ease), lerp(y, 268, ease) - Math.sin(fly * Math.PI) * 60, lerp(62, 74, ease), taken.metal, lerp(Math.PI / 4, TAU + 0.32, ease)); }
      if (has) { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, d = 30 + (S.won - 0.55) * 60; ctx.globalAlpha = clamp(1.5 - S.won, 0, 1); U.circle(ctx, 150 + Math.cos(a) * d, 262 + Math.sin(a) * d, 4, '#ffe48a'); } ctx.globalAlpha = 1; }

      // the box
      if (S.box >= 0 && !won) {
        const it = S.items[S.box], [cx, cy] = center(S.box), diff = it.damage ? it.damage - S.worn : null, w = 148;
        const full = !P.compare || S.crude, tall = full ? 32 + it.list.length * 19 : 82, right = cx + 42 + w < W - 6;
        const x = r.over ? clamp(cx - w / 2, 8, W - w - 8) : right ? cx + 42 : cx - 42 - w, y = clamp(cy - (r.over ? tall / 2 : 34), 90, H - tall - 8), s = 0.9 + 0.1 * S.pop;
        ctx.save(); ctx.translate(right ? x : x + w, cy); ctx.scale(s, s); ctx.translate(-(right ? x : x + w), -cy);
        rounded(ctx, x + 3, y + 5, w, tall, 9, 'rgba(20,8,25,0.4)'); rounded(ctx, x, y, w, tall, 9, PAPER, INK, 2.5);
        if (!r.over) { const e = right ? x : x + w, d = right ? -9 : 9; ctx.beginPath(); ctx.moveTo(e, cy - 8); ctx.lineTo(e + d, cy); ctx.lineTo(e, cy + 8); ctx.closePath(); ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillRect(right ? e - 0.5 : e - 3, cy - 7, 3.5, 14); }
        U.text(ctx, it.name, x + 12, y + 22, INK, 13.5);
        if (full) it.list.forEach((line, k) => U.text(ctx, line, x + 12, y + 42 + k * 19, '#75533f', 12.5));
        else if (diff == null) U.text(ctx, 'Not a sword', x + 12, y + 50, '#75533f', 14);
        else {
          const up = diff > 0, tint = up ? '#19764a' : '#b3324a', ay = y + 42;
          ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(x + 12, ay + (up ? 7 : -7)); ctx.lineTo(x + 30, ay + (up ? 7 : -7)); ctx.lineTo(x + 21, ay + (up ? -8 : 8)); ctx.fill();
          U.text(ctx, `${Math.abs(diff)} ${up ? 'better' : 'worse'}`, x + 38, ay + 7, tint, 18); U.text(ctx, `Damage ${it.damage}`, x + 12, y + 71, '#75533f', 12);
        }
        ctx.restore();
      }
      // the pointer
      if (S.auto || !won) { ctx.save(); ctx.translate(S.x, S.y); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 24); ctx.lineTo(6, 18.5); ctx.lineTo(10, 27); ctx.lineTo(15, 25); ctx.lineTo(11, 16.5); ctx.lineTo(18, 16); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#23141c'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; if (S.auto) { ctx.fill(); ctx.stroke(); } ctx.restore(); }
    },
  });
})();
