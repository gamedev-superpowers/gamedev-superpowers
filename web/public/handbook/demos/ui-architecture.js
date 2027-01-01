// The same night market twice, driven by the same taps. On the left every screen keeps its own copy of the gold and grabs
// the focus for itself. On the right the chest announces each change, the screens read it, and a stack returns the focus.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp } = U, W = U.W, H = 440, PW = W / 2, TAU = Math.PI * 2;
  const WARES = [{ name: 'Potion', cost: 10, color: '#ff6f91' }, { name: 'Lantern', cost: 15, color: '#ffc14d' }, { name: 'Kite', cost: 20, color: '#58c6c0' }];
  const SHELL = 10; // what the market pays for a shell
  const SHOP = { x: 14, y: 84, w: 176, h: 190 }, BAG = { x: 124, y: 112, w: 182, h: 168 }, CHEST = { x: 88, y: 352 }, PURSE = { x: 264, y: 54 };
  const ROW = (i) => ({ x: SHOP.x + 10, y: SHOP.y + 48 + i * 45, w: SHOP.w - 20, h: 41 });
  const SELL = { x: BAG.x + 14, y: BAG.y + 64, w: BAG.w - 28, h: 42 }, CLOSE = { x: BAG.x + 14, y: BAG.y + 114, w: BAG.w - 28, h: 40 };
  const COIN = { x: 250, y: 348 };
  const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  // ---- the game: it holds the gold and knows no screen
  function game() { const heard = new Set(); return { gold: 40, heard, add(n) { this.gold = Math.max(0, this.gold + n); for (const tell of heard) tell(); } }; }

  // ---- the screens: a shown number each, and the focus
  function market(reads) {
    const M = { reads, game: game(), shown: { purse: 40, shop: 40, bag: 40 }, flip: { purse: 0, shop: 0, bag: 0 }, pulse: {}, stack: [{ name: 'shop', focus: 0 }], slide: 0, lid: 0, lost: 0 };
    M.show = (name, value) => { if (M.shown[name] !== value) { M.shown[name] = value; M.flip[name] = 1; } };
    const view = (name) => () => { M.show(name, M.game.gold); M.pulse[name] = 1; };
    M.views = { purse: view('purse'), shop: view('shop'), bag: view('bag') };
    if (reads) { M.game.heard.add(M.views.purse); M.game.heard.add(M.views.shop); }
    return M;
  }
  // Without signals, the code that changes the gold corrects the one screen it happens to know.
  function change(M, n, screen) { const old = M.game.gold; M.game.add(n); M.lid = 1; if (!M.reads) M.show(screen, Math.max(0, M.shown[screen] + M.game.gold - old)); }
  const top = (M) => M.stack[M.stack.length - 1];
  function act(M, what, P) {
    if (what === 'coin') change(M, P.coin, 'purse');
    else if (what === 'open' && M.stack.length < 2) {
      M.stack.push({ name: 'bag', focus: 0 });
      if (M.reads) { M.game.heard.add(M.views.bag); M.views.bag(); } else M.show('bag', M.shown.shop);
    } else if (what === 'sell' && top(M).name === 'bag') { top(M).focus = 0; change(M, SHELL, 'bag'); }
    else if (what === 'close' && M.stack.length > 1) {
      M.stack.pop(); M.game.heard.delete(M.views.bag);
      if (!M.reads) { M.lost = M.stack[0].focus ? 1 : 0; M.stack[0].focus = 0; }
    } else if (what[0] === 'b' && top(M).name === 'shop') { const i = +what[1]; M.stack[0].focus = i; if (M.game.gold >= WARES[i].cost) change(M, -WARES[i].cost, 'shop'); else M.lost = 0; }
    else if (what[0] === 'f') M.stack[0].focus = +what[1];
  }
  const SCRIPT = [[0.5, 'coin'], [1.2, 'coin'], [1.9, 'f2'], [2.4, 'b2'], [3.5, 'open'], [4.4, 'sell'], [5.2, 'sell'], [6.2, 'close'], [7.9, 'coin'], [8.6, 'b1'], [9.6, 'open'], [10.5, 'sell'], [11.4, 'close'], [13.2, 'end']];
  const spot = (what) => { if (what === 'coin') return [COIN.x, COIN.y]; if (what === 'open') return [PURSE.x - 90, 54]; if (what === 'sell') return [SELL.x + SELL.w / 2, SELL.y + 24]; if (what === 'close') return [CLOSE.x + CLOSE.w / 2, CLOSE.y + 24]; const r = ROW(+what[1] || 0); return [r.x + r.w * 0.6, r.y + 24]; };
  const begin = (P) => ({ sides: [market(P.fix), market(true)], fix: P.fix, clock: 0, step: 0 });

  let night;
  function paint() {
    night = document.createElement('canvas'); night.width = PW * 2; night.height = H * 2; const c = night.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d2f5c'); g.addColorStop(0.6, '#4a4684'); g.addColorStop(1, '#a8587f'); c.fillStyle = g; c.fillRect(0, 0, PW, H);
    const r = U.rng(8); for (let i = 0; i < 50; i++) { c.fillStyle = `rgba(255,244,214,${0.2 + r() * 0.6})`; c.fillRect(r() * PW, 28 + r() * 170, 1.6, 1.6); }
    c.fillStyle = '#26305f'; for (let i = 0; i < 9; i++) { const x = i * 42 - 14, y = 215 + r() * 50; c.beginPath(); c.moveTo(x, H); c.lineTo(x, y); c.lineTo(x + 24, y - 24); c.lineTo(x + 48, y); c.lineTo(x + 48, H); c.fill(); c.fillStyle = '#ffce78'; c.fillRect(x + 20, y + 8, 7, 9); c.fillStyle = i % 2 ? '#26305f' : '#2e3a70'; }
    c.fillStyle = '#7c4038'; c.fillRect(0, 352, PW, H); c.fillStyle = '#c06d4c'; c.fillRect(0, 352, PW, 7); c.fillStyle = 'rgba(40,12,30,.28)'; for (let x = 52; x < PW; x += 66) c.fillRect(x, 359, 2, 60);
  }
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  function coin(c, x, y, r) { U.circle(c, x, y + 1.5, r, '#a8641d'); U.circle(c, x, y, r, '#ffc93f'); U.circle(c, x, y, r * 0.66, '#eda52a'); U.circle(c, x - r * 0.3, y - r * 0.35, r * 0.2, '#fff3bd'); }
  function ware(c, i, x, y) {
    c.fillStyle = WARES[i].color;
    if (i === 0) { U.circle(c, x, y + 4, 9, WARES[0].color); c.fillRect(x - 3.5, y - 10, 7, 9); c.fillStyle = '#a5673f'; c.fillRect(x - 4.5, y - 13, 9, 4); U.circle(c, x - 3, y + 1, 2.2, '#ffd3de'); }
    if (i === 1) { c.beginPath(); c.ellipse(x, y, 11, 10, 0, 0, TAU); c.fill(); c.fillStyle = '#b5483f'; c.fillRect(x - 6, y - 12, 12, 3); c.fillRect(x - 6, y + 9, 12, 3); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x, y, 4, 8, 0, 0, TAU); c.fill(); }
    if (i === 2) { c.beginPath(); c.moveTo(x, y - 13); c.lineTo(x + 10, y - 1); c.lineTo(x, y + 13); c.lineTo(x - 10, y - 1); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y - 13); c.lineTo(x, y + 13); c.moveTo(x - 10, y - 1); c.lineTo(x + 10, y - 1); c.stroke(); }
  }
  // A number on a small flap. It turns over when it changes, and is red when it no longer matches the chest.
  function flap(c, M, name, x, y) {
    const wrong = M.shown[name] !== M.game.gold, turn = Math.abs(Math.cos(M.flip[name] * Math.PI)), shake = wrong ? Math.sin(M.t * 22) * 1.3 * clamp(Math.sin(M.t * 2.5), 0, 1) : 0;
    c.save(); c.translate(x + shake, y); c.scale(1, Math.max(0.1, turn)); c.fillStyle = wrong ? '#d9304f' : '#2e7d5b'; box(c, -37, -15, 74, 30, 9); c.fill(); coin(c, -20, 0, 9); U.text(c, String(M.shown[name]), 12, 7, '#fff', 19, 'center'); c.restore();
  }
  function card(c, r, color) { c.fillStyle = 'rgba(16,10,40,.4)'; box(c, r.x + 3, r.y + 7, r.w, r.h, 14); c.fill(); c.fillStyle = '#fff3dc'; box(c, r.x, r.y, r.w, r.h, 14); c.fill(); c.fillStyle = color; c.beginPath(); c.roundRect(r.x, r.y, r.w, 40, [14, 14, 0, 0]); c.fill(); }
  function ring(c, M, r, color = '#2f6fe4') { const p = 1.5 + Math.sin(M.t * 5); c.strokeStyle = color; c.lineWidth = 4; box(c, r.x - p, r.y - p, r.w + p * 2, r.h + p * 2, 11); c.stroke(); }

  function rope(c, M, name, x, y) { // one subscription, drawn as a string with a bell
    if (!M.reads || !M.game.heard.has(M.views[name])) return;
    const x0 = CHEST.x, y0 = CHEST.y - 32, mx = (x0 + x) / 2, my = Math.max(y0, y) + 26, u = 1 - (M.pulse[name] || 0);
    c.strokeStyle = '#ffd98a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x, y); c.stroke();
    if (u < 1) { const q = 1 - u, px = q * q * x0 + 2 * q * u * mx + u * u * x, py = q * q * y0 + 2 * q * u * my + u * u * y; U.circle(c, px, py, 11, 'rgba(255,240,170,.35)'); U.circle(c, px, py, 6, '#fff6c9'); }
  }

  function side(c, M, S, hand, P) {
    c.drawImage(night, 0, 0, PW, H);
    // lanterns on a line
    c.strokeStyle = '#151d40'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 32); c.quadraticCurveTo(PW / 2, 52, PW, 32); c.stroke();
    // the purse in the corner of the play screen, and the button that opens the bag
    rope(c, M, 'purse', PURSE.x + 20, PURSE.y + 20); flap(c, M, 'purse', PURSE.x, PURSE.y + 4);
    const b = { x: PURSE.x - 140, y: 42, w: 92, h: 34 }; c.fillStyle = '#e88a4f'; box(c, b.x, b.y, b.w, b.h, 10); c.fill(); U.text(c, 'Open bag', b.x + b.w / 2, b.y + 22, '#3b1c2a', 13, 'center');
    // chest: the facts
    const { x, y } = CHEST, lid = M.lid;
    c.fillStyle = 'rgba(30,8,24,.35)'; c.beginPath(); c.ellipse(x, y + 46, 66, 8, 0, 0, TAU); c.fill();
    c.fillStyle = '#5b2b28'; box(c, x - 54, y - 22 - lid * 8, 108, 22, 10); c.fill();
    const heap = clamp(M.game.gold / 10, 0, 12); for (let i = 0; i < heap; i++) coin(c, x - 40 + (i % 6) * 16, y - 1 - Math.floor(i / 6) * 7 - lid * 4, 8);
    c.fillStyle = '#9b4f36'; box(c, x - 56, y, 112, 46, 8); c.fill(); c.fillStyle = '#e7b04c'; c.fillRect(x - 56, y + 2, 112, 5); c.fillRect(x - 46, y, 6, 46); c.fillRect(x + 40, y, 6, 46);
    c.fillStyle = '#fff3dc'; box(c, x - 32, y + 11, 64, 30, 8); c.fill(); U.text(c, String(M.game.gold), x, y + 34, '#45202b', 22, 'center');
    // a coin to pick up
    const hop = Math.abs(Math.sin(M.t * 3)) * 6; c.fillStyle = 'rgba(30,8,24,.35)'; c.beginPath(); c.ellipse(COIN.x, COIN.y + 24, 20, 5, 0, 0, TAU); c.fill(); coin(c, COIN.x, COIN.y - hop, 21); U.text(c, `+${P.coin}`, COIN.x, COIN.y + 46, '#ffe9b8', 14, 'center');
    if (M.lid > 0 && S.coinFly) { const u = 1 - M.lid; coin(c, COIN.x + (x - COIN.x) * u, COIN.y - Math.sin(u * Math.PI) * 50, 12); }
    // shop
    card(c, SHOP, '#ef6f6c'); U.text(c, 'Shop', SHOP.x + 14, SHOP.y + 26, '#fff', 16); rope(c, M, 'shop', SHOP.x + 122, SHOP.y + SHOP.h - 2); flap(c, M, 'shop', SHOP.x + 130, SHOP.y + 20);
    WARES.forEach((w, i) => { const r = ROW(i), able = M.game.gold >= w.cost; c.fillStyle = '#f6dcb4'; box(c, r.x, r.y, r.w, r.h, 9); c.fill(); c.globalAlpha = able ? 1 : 0.45; ware(c, i, r.x + 20, r.y + 20); U.text(c, w.name, r.x + 38, r.y + 26, '#45202b', 13.5); U.text(c, String(w.cost), r.x + r.w - 10, r.y + 26, '#a04a2c', 15, 'right'); c.globalAlpha = 1; });
    if (M.stack.length < 2) ring(c, M, ROW(M.stack[0].focus), M.lost > 0 ? '#d9304f' : '#2f6fe4');
    // bag, on top of it
    if (M.slide > 0.01) {
      c.globalAlpha = M.slide * 0.45; c.fillStyle = '#17163a'; box(c, SHOP.x, SHOP.y, SHOP.w, SHOP.h, 14); c.fill(); c.globalAlpha = 1;
      if (M.stack.length > 1) { const r = ROW(M.stack[0].focus); if (M.reads) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; c.setLineDash([5, 5]); box(c, r.x, r.y, r.w, r.h, 10); c.stroke(); c.setLineDash([]); } }
      c.save(); c.translate((1 - M.slide) * 210, 0); card(c, BAG, '#4f7fd6'); U.text(c, 'Bag', BAG.x + 14, BAG.y + 26, '#fff', 16); rope(c, M, 'bag', BAG.x + 60, BAG.y + BAG.h); flap(c, M, 'bag', BAG.x + 136, BAG.y + 20);
      c.fillStyle = '#f6dcb4'; box(c, SELL.x, SELL.y, SELL.w, SELL.h, 9); c.fill(); const sx = SELL.x + 22, sy = SELL.y + 29; c.fillStyle = '#f38fb0'; c.beginPath(); c.moveTo(sx, sy + 3); for (let k = 0; k <= 6; k++) { const a = Math.PI + k / 6 * Math.PI; c.lineTo(sx + Math.cos(a) * 13, sy + Math.sin(a) * 16); } c.fill();
      U.text(c, 'Sell shell', SELL.x + 42, SELL.y + 27, '#45202b', 13.5); U.text(c, `+${SHELL}`, SELL.x + SELL.w - 8, SELL.y + 27, '#2e7d5b', 14, 'right');
      c.fillStyle = '#45304f'; box(c, CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 9); c.fill(); U.text(c, 'Close', CLOSE.x + CLOSE.w / 2, CLOSE.y + 26, '#fff3dc', 14, 'center'); if (M.stack.length > 1) ring(c, M, SELL); c.restore();
    }
    if (hand) { const [hx, hy, press] = hand; c.save(); c.translate(hx, hy); c.scale(1 - press * 0.14, 1 - press * 0.14); if (press > 0) { c.globalAlpha = press; c.lineWidth = 3; U.circle(c, 0, 0, 10 + (1 - press) * 22, null, '#fff'); c.globalAlpha = 1; } c.fillStyle = '#fff'; c.strokeStyle = '#2b1838'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 27); c.lineTo(7, 21); c.lineTo(12, 32); c.lineTo(17, 30); c.lineTo(12, 19); c.lineTo(21, 18); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  }

  define('ui-architecture', {
    h: H,
    hint: 'Tap the coin, buy from the shop, open the bag and sell a shell. Both markets get the same taps. A red number no longer matches the chest. When the bag closes, see where the frame around the shop goods lands.',
    tip: 'Tap the coin, the goods or the bag',
    params: [
      { k: 'fix', label: 'Repair the left market', type: 'bool', v: false },
      { k: 'coin', label: 'Worth of a coin', min: 5, max: 50, step: 5, v: 15 },
    ],
    init: (P) => ({ t: 0, hand: [200, 300], press: 0, auto: true, coinFly: false, ...begin(P) }),
    update(S, dt, P, I) {
      if (S.fix !== P.fix || S.auto !== I.auto) { if (S.fix !== P.fix || I.auto) Object.assign(S, begin(P)); S.auto = I.auto; }
      S.t += dt; S.press = Math.max(0, S.press - dt * 3);
      const run = (what) => { S.coinFly = what === 'coin'; for (const M of S.sides) act(M, what, P); };
      if (I.auto) {
        S.clock += dt; const [when, what] = SCRIPT[S.step];
        if (what !== 'end') { const [x, y] = spot(what), k = 1 - Math.exp(-dt * 8); S.hand[0] += (x - S.hand[0]) * k; S.hand[1] += (y - S.hand[1]) * k; }
        if (S.clock >= when) { if (what === 'end') Object.assign(S, begin(P)); else { if (what[0] !== 'f') S.press = 1; run(what); S.step++; } }
      }
      if (I.mouse.clicked) {
        const x = I.mouse.x % PW, y = I.mouse.y, bag = top(S.sides[1]).name === 'bag';
        if (Math.hypot(x - COIN.x, y - COIN.y) < 38) run('coin');
        else if (bag) { if (inside(SELL, x, y)) run('sell'); else if (inside(CLOSE, x, y) || !inside(BAG, x, y)) run('close'); }
        else if (x > PURSE.x - 146 && x < PURSE.x - 42 && y > 30 && y < 82) run('open');
        else for (let i = 0; i < 3; i++) if (inside(ROW(i), x, y)) run(`b${i}`);
      }
      for (const M of S.sides) {
        M.t = S.t; M.lid = Math.max(0, M.lid - dt * 2.6); M.lost = Math.max(0, M.lost - dt * 0.6); M.slide += ((M.stack.length > 1 ? 1 : 0) - M.slide) * (1 - Math.exp(-dt * 12));
        for (const k in M.flip) { M.flip[k] = Math.max(0, M.flip[k] - dt * 3); M.pulse[k] = Math.max(0, (M.pulse[k] || 0) - dt * 2.6); }
      }
    },
    draw(ctx, S, P, w, h, I) {
      if (!night) paint();
      const wrong = (M) => ['purse', 'shop', ...(M.stack.length > 1 ? ['bag'] : [])].filter((k) => M.shown[k] !== M.game.gold).length;
      const panels = S.sides.map((M, i) => { const n = wrong(M); return { label: M.reads ? 'Screens read the chest' : 'Each screen keeps a copy', good: M.reads, verdict: M.lost > 0 ? 'Focus jumped to the top' : n ? `${n} wrong number${n > 1 ? 's' : ''}` : 'All numbers agree', verdictGood: !n && !(M.lost > 0) }; });
      U.pair(ctx, H, panels, (c, pw, t, b, i) => side(c, S.sides[i], S, I && !I.auto ? null : [S.hand[0], S.hand[1], S.press], P));
    },
  });
})();
