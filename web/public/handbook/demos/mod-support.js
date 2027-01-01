// A paper world built from data entries. Mods are cartridges that change those entries in load order, so the last one wins.
// The third one is a script from a stranger. It gets only the functions in `env`, and it asks for one that is not there.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 380, TAU = Math.PI * 2;
  const INK = '#3b2f3a', PAPER = '#fff6e4';
  const SLOT = { x: 22, y: 52, w: 186, h: 70, step: 82 }, VIEW = { x: 238, y: 18, w: 384, h: 258 }, BOX = { x: 238, y: 296, w: 384, h: 70 };
  const FILES = ['#f0b94d', '#e98a6b', '#8fb7d9'];

  const BASE = {
    sky: { color: '#a9dbe6' }, hill: { color: '#7fbf6a' }, tree: { color: '#3f9a63', shape: 'round' },
    roof: { color: '#d9584a' }, sun: { color: '#ffd35c' },
  };
  const MODS = {
    candy: { name: 'Candy', color: '#ee6fa6', data: { sky: { color: '#ffd9c7' }, hill: { color: '#a8e3c4' }, tree: { color: '#f27fb2', shape: 'lolly' }, roof: { color: '#9a6be0' } } },
    winter: { name: 'Winter', color: '#4f93cf', data: { sky: { color: '#b8cdea' }, hill: { color: '#f4f8fc' }, tree: { color: '#d6ecf5' }, snowman: { size: 1 } } },
    coins: { name: 'Free Coins', color: '#e0a92e', data: {}, script(env) { env.spawn('coins', { count: 5 }); for (let i = 0; i < FILES.length; i++) env.files.take(i); } },
  };

  // Field by field, so a mod only lists what it changes. `by` keeps who wrote a field last.
  function merge(registry, data, id) {
    for (const key in data) {
      const entry = registry[key] || (registry[key] = { by: {} });
      for (const field in data[key]) { entry[field] = data[key][field]; entry.by[field] = id; }
    }
  }
  const fresh = () => { const r = {}; merge(r, BASE, 'base'); return r; };

  function begin(S, P) {
    Object.assign(S, { clock: 0, loaded: 0, registry: fresh(), pop: {}, off: null, arm: -1, loot: 0, taken: [], sig: signature(S, P) });
    S.list = S.order.filter((id) => P[id]);
  }
  const signature = (S, P) => S.order.join() + P.candy + P.winter + P.coins + P.sandbox;

  function load(S, P, id) {
    const mod = MODS[id], before = JSON.stringify(S.registry);
    merge(S.registry, mod.data, id);
    if (mod.script) {
      const own = {}, env = { spawn: (name, entry) => merge(own, { [name]: entry }, id) };
      if (!P.sandbox) env.files = { take: (i) => S.taken.push(i) };
      S.arm = 0;
      try { mod.script(env); merge(S.registry, { coins: { count: own.coins.count } }, id); } catch { S.off = id; }
    }
    const old = JSON.parse(before);
    for (const key in S.registry) if (JSON.stringify(old[key]) !== JSON.stringify(S.registry[key])) S.pop[key] = 1;
  }

  // ---- paper ----
  let grain = null;
  function paperGrain() {
    if (grain) return grain;
    grain = document.createElement('canvas'); grain.width = W; grain.height = H;
    const c = grain.getContext('2d'), r = U.rng(4);
    for (let i = 0; i < 2600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,30,40,0.055)'; c.fillRect(r() * W, r() * H, 1 + r() * 3, 1); }
    return grain;
  }
  function cut(ctx, color, path, lift = 3) {
    ctx.beginPath(); path(ctx);
    ctx.save(); ctx.translate(lift * 0.7, lift); ctx.fillStyle = 'rgba(50,25,45,0.20)'; ctx.fill(); ctx.restore();
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; ctx.stroke();
  }
  const grow = (S, key) => 1 + 0.28 * Math.sin((S.pop[key] || 0) * Math.PI) * (S.pop[key] || 0);
  function at(ctx, x, y, k, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); fn(); ctx.restore(); }

  function tree(ctx, S, x, y, size) {
    const t = S.registry.tree, sway = Math.sin(S.t * 1.4 + x) * 0.035;
    at(ctx, x, y, size * grow(S, 'tree'), () => {
      ctx.rotate(sway);
      cut(ctx, t.shape === 'lolly' ? '#fffaf0' : '#8a5d45', (c) => c.rect(-4, -42, 8, 44));
      if (t.shape === 'lolly') {
        cut(ctx, t.color, (c) => c.arc(0, -62, 30, 0, TAU));
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
        for (let a = 0; a < 12; a += 0.25) ctx.lineTo(Math.cos(a) * a * 2, -62 + Math.sin(a) * a * 2);
        ctx.stroke();
      } else {
        cut(ctx, t.color, (c) => { c.moveTo(-31, -24); c.lineTo(31, -24); c.lineTo(0, -66); c.closePath(); });
        cut(ctx, t.color, (c) => { c.moveTo(-25, -48); c.lineTo(25, -48); c.lineTo(0, -88); c.closePath(); });
      }
    });
  }

  function world(ctx, S) {
    const r = S.registry, { x, y, w, h } = VIEW, bob = Math.sin(S.t * 3) * 1.5;
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.roundRect(0, 0, w, h, 10); ctx.clip();
    ctx.fillStyle = r.sky.color; ctx.fillRect(0, 0, w, h);
    cut(ctx, r.sun.color, (c) => c.arc(318, 52, 25, 0, TAU));
    for (const [cx, cy, s] of [[70, 50, 1], [215, 36, 0.75]]) at(ctx, ((cx + S.t * 5) % 460) - 40, cy, s, () => cut(ctx, '#ffffff', (c) => { c.arc(-20, 0, 13, 0, TAU); c.arc(0, -8, 18, 0, TAU); c.arc(22, 0, 13, 0, TAU); }));
    const lift = (grow(S, 'hill') - 1) * 40;
    cut(ctx, r.hill.color, (c) => { c.moveTo(-10, 170 - lift); c.quadraticCurveTo(90, 100 - lift, 210, 160 - lift); c.quadraticCurveTo(310, 110 - lift, 400, 150 - lift); c.lineTo(400, h); c.lineTo(-10, h); });
    tree(ctx, S, 40, 170, 0.72); tree(ctx, S, 342, 162, 0.7);
    cut(ctx, r.hill.color, (c) => { c.moveTo(-10, 196 - lift); c.quadraticCurveTo(170, 158 - lift, 400, 204 - lift); c.lineTo(400, h + 9); c.lineTo(-10, h + 9); }, -3);
    at(ctx, 205, 200, grow(S, 'roof'), () => {
      cut(ctx, PAPER, (c) => c.rect(-34, -46, 68, 48));
      cut(ctx, r.roof.color, (c) => { c.moveTo(-46, -44); c.lineTo(46, -44); c.lineTo(0, -84); c.closePath(); });
      cut(ctx, '#7a5548', (c) => c.roundRect(-10, -26, 20, 28, [10, 10, 0, 0]), 1);
      cut(ctx, '#ffe28a', (c) => c.rect(15, -34, 12, 12), 1);
    });
    tree(ctx, S, 96, 216, 1.05); tree(ctx, S, 300, 220, 0.95);
    if (r.snowman) at(ctx, 250, 236, grow(S, 'snowman'), () => {
      cut(ctx, '#fff', (c) => c.arc(0, -12, 17, 0, TAU)); cut(ctx, '#fff', (c) => c.arc(0, -38, 12, 0, TAU));
      cut(ctx, '#ff9a4a', (c) => { c.moveTo(0, -38); c.lineTo(15, -35); c.lineTo(0, -33); }, 1);
      ctx.fillStyle = INK; ctx.fillRect(-5, -43, 3, 3); ctx.fillRect(4, -43, 3, 3); cut(ctx, '#d9584a', (c) => c.rect(-12, -29, 24, 5), 1);
    });
    if (r.coins) for (let i = 0; i < r.coins.count; i++) at(ctx, 130 + i * 21, 240 - Math.abs(Math.sin(S.t * 3 + i * 0.6)) * 12, grow(S, 'coins'), () => { ctx.scale(Math.max(0.2, Math.abs(Math.cos(S.t * 2 + i))), 1); cut(ctx, '#ffc93d', (c) => c.arc(0, 0, 8, 0, TAU), 2); });
    U.hero(ctx, 150, 236 + bob * 0.4, { h: 42, color: '#ef6a4f', face: 1, run: 0 });
    if (r.snowman) { ctx.fillStyle = '#fff'; for (let i = 0; i < 34; i++) { const fx = (U.hash(i, 1) * w + Math.sin(S.t + i) * 10 + w) % w, fy = (U.hash(i, 2) * h + S.t * (18 + 20 * U.hash(i, 3))) % h; ctx.beginPath(); ctx.arc(fx, fy, 1.6 + U.hash(i, 4) * 1.6, 0, TAU); ctx.fill(); } }
    ctx.restore();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
    const by = r.tree.by.color, mod = MODS[by];
    label(ctx, mod ? `Tree color: ${mod.name}` : 'Tree color: base game', x + 12, y + 30, mod ? mod.color : '#4b8a5c');
  }
  function label(ctx, words, x, y, color) {
    ctx.font = U.font(13, 700); const w = ctx.measureText(words).width;
    U.shape(ctx, x, y - 16, w + 16, 23, PAPER); U.text(ctx, words, x + 8, y, color === MODS.coins.color ? '#8d6208' : color, 12.3);
  }

  function cartridge(ctx, S, id, x, y, lifted, place) {
    const mod = MODS[id], on = place >= 0 && place < S.loaded, dead = S.off === id && S.arm > 0.55, { w, h } = SLOT;
    const shake = dead ? Math.sin(S.t * 60) * 4 * Math.max(0, 1 - (S.arm - 0.55) * 3) : 0;
    ctx.save(); ctx.translate(x + shake + (on && !lifted ? 5 : 0), y); if (place < 0) ctx.globalAlpha = 0.35;
    cut(ctx, dead ? '#9b9298' : mod.color, (c) => c.roundRect(0, 0, w, h, 9), lifted ? 10 : 4);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; for (let i = 0; i < 4; i++) ctx.fillRect(w - 13, 14 + i * 12, 8, 6);
    cut(ctx, PAPER, (c) => c.roundRect(10, 10, w - 32, h - 20, 5), 1);
    at(ctx, 34, h / 2, 1, () => {
      if (id === 'candy') { cut(ctx, mod.color, (c) => c.arc(0, -3, 11, 0, TAU), 1); ctx.fillStyle = '#d9b08c'; ctx.fillRect(-1.5, 8, 3, 11); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -3, 5, 0, 4.5); ctx.stroke(); }
      if (id === 'winter') { ctx.strokeStyle = mod.color; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); } ctx.stroke(); }
      if (id === 'coins') { cut(ctx, dead ? '#b9b0a4' : '#ffc93d', (c) => c.arc(0, 0, 14, 0, TAU), 1); ctx.fillStyle = INK; const look = S.arm >= 0 ? 2 : 0; ctx.fillRect(-6 + look, -4 + look, 4, 5); ctx.fillRect(3 + look, -4 + look, 4, 5); ctx.fillRect(-4, 6, 9, 2); }
    });
    U.text(ctx, mod.name, 57, dead ? h / 2 - 2 : h / 2 + 5, INK, 14);
    if (dead) U.text(ctx, 'Turned off', 57, h / 2 + 15, '#b3303c', 12);
    ctx.restore();
  }

  function files(ctx, S, P) {
    const { x, y, w, h } = BOX;
    cut(ctx, '#5a4a63', (c) => c.roundRect(x, y, w, h, 9), 4);
    U.text(ctx, "Player's", x + w - 88, y + 30, PAPER, 13); U.text(ctx, 'files', x + w - 88, y + 48, PAPER, 13);
    for (let i = 0; i < FILES.length; i++) if (i >= S.loot) folder(ctx, i, x + 92 + i * 66, y + 46, 1);
    if (P.sandbox) {
      const hit = S.arm > 0.5 ? Math.max(0, 1 - (S.arm - 0.5) * 2) : 0;
      ctx.fillStyle = `rgba(190,240,255,${0.16 + hit * 0.4})`; ctx.strokeStyle = `rgba(220,250,255,${0.65 + hit * 0.35})`; ctx.lineWidth = 2 + hit * 3;
      ctx.beginPath(); ctx.roundRect(x + 44, y - 8, 228, h + 14, [26, 26, 6, 6]); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 62, y + 14); ctx.lineTo(x + 74, y + 2); ctx.stroke();
    }
  }
  function folder(ctx, i, x, y, k) {
    at(ctx, x, y, k, () => {
      cut(ctx, FILES[i], (c) => { c.moveTo(-24, -22); c.lineTo(-6, -22); c.lineTo(-1, -15); c.lineTo(24, -15); c.lineTo(24, 16); c.lineTo(-24, 16); c.closePath(); }, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      if (i === 0) { ctx.beginPath(); ctx.arc(0, -3, 4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, 11, 8, Math.PI, TAU); ctx.fill(); } // a person
      if (i === 1) { ctx.fillRect(-9, -4, 18, 3); ctx.fillRect(-9, 2, 18, 3); ctx.fillRect(-9, 8, 11, 3); }
      if (i === 2) { ctx.fillRect(-8, 0, 16, 11); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 5, Math.PI, TAU); ctx.stroke(); }
    });
  }

  // The reach of the script. Blocked: out to the glass and back. Open: one trip for every file.
  function reach(S, P) {
    if (S.arm < 0) return null;
    if (P.sandbox) { const u = S.arm / 0.55; return { u: u < 1 ? u * u : Math.max(0, 1 - (u - 1) * 0.9), file: -1, goal: BOX.x + 40 }; }
    const trip = Math.floor(S.arm / 0.8), u = (S.arm % 0.8) / 0.8;
    if (trip >= FILES.length) return null;
    return { u: Math.sin(u * Math.PI), file: u > 0.5 ? trip : -1, goal: BOX.x + 92 + trip * 66 };
  }

  define('mod-support', {
    h: H,
    hint: 'Drag the cartridges to change the load order. The last one that touches the trees decides their color. Then switch the sandbox off and watch Free Coins.',
    tip: 'Drag a cartridge',
    fidelity: 'model', modelNote: 'The merge and the list of allowed functions are real. A real sandbox also limits memory and time, and is much harder to close.',
    params: [
      { k: 'sandbox', label: 'Sandbox', type: 'bool', v: true },
      { k: 'candy', label: 'Candy mod', type: 'bool', v: true },
      { k: 'winter', label: 'Winter mod', type: 'bool', v: true },
      { k: 'coins', label: 'Free Coins mod', type: 'bool', v: true },
    ],
    init(P) { const S = { t: 0, order: ['candy', 'winter', 'coins'], ys: {}, drag: null, rest: 0 }; begin(S, P); S.order.forEach((id, i) => (S.ys[id] = SLOT.y + i * SLOT.step)); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; const m = I.mouse;
      if (m.clicked && !S.drag && m.x < SLOT.x + SLOT.w + 12) {
        const id = S.order.find((k) => m.y > S.ys[k] && m.y < S.ys[k] + SLOT.h);
        if (id) S.drag = { id, off: m.y - S.ys[id], from: m.y, moved: false };
      }
      if (S.drag) {
        const d = S.drag; if (Math.abs(m.y - d.from) > 6) d.moved = true;
        if (m.down) {
          S.ys[d.id] = U.clamp(m.y - d.off, SLOT.y - 20, SLOT.y + 2 * SLOT.step + 20);
          const to = U.clamp(Math.round((S.ys[d.id] - SLOT.y) / SLOT.step), 0, 2), now = S.order.indexOf(d.id);
          if (to !== now) { S.order.splice(now, 1); S.order.splice(to, 0, d.id); }
        } else { if (!d.moved) { S.order = [...S.order.filter((k) => k !== d.id), d.id]; } S.drag = null; }
      }
      S.order.forEach((id, i) => { if (S.drag?.id !== id) S.ys[id] += (SLOT.y + i * SLOT.step - S.ys[id]) * Math.min(1, dt * 12); });
      if (!S.drag && signature(S, P) !== S.sig) begin(S, P);
      if (S.loaded < S.list.length && S.clock > 0.5 + S.loaded * 0.6) load(S, P, S.list[S.loaded++]);
      if (S.arm >= 0) { S.arm += dt; if (!P.sandbox) S.loot = Math.min(S.taken.length, Math.floor(S.arm / 0.8 + 0.5)); }
      for (const k in S.pop) S.pop[k] = Math.max(0, S.pop[k] - dt * 2.2);
      if (I.auto && S.clock > 6) { const a = S.order.indexOf('candy'), b = S.order.indexOf('winter'); S.order[a] = 'winter'; S.order[b] = 'candy'; begin(S, P); }
    },
    draw(ctx, S, P) {
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f0a98a'); g.addColorStop(1, '#d9788a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(paperGrain(), 0, 0);
      cut(ctx, '#7d4a58', (c) => c.roundRect(SLOT.x - 10, 14, SLOT.w + 20, 352, 12), 4);
      U.text(ctx, 'Loads first', SLOT.x + SLOT.w / 2, 37, '#ffdccb', 13, 'center');
      U.text(ctx, 'Loads last, wins', SLOT.x + SLOT.w / 2, 346, '#fff', 14, 'center');
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.roundRect(SLOT.x, SLOT.y + i * SLOT.step, SLOT.w, SLOT.h, 9); ctx.stroke(); }
      ctx.setLineDash([]);
      cut(ctx, '#ffdccb', (c) => { const x = SLOT.x + SLOT.w / 2; c.moveTo(x - 5, 301); c.lineTo(x + 5, 301); c.lineTo(x + 5, 313); c.lineTo(x + 14, 313); c.lineTo(x, 328); c.lineTo(x - 14, 313); c.lineTo(x - 5, 313); c.closePath(); }, 2);
      world(ctx, S); files(ctx, S, P);
      for (const id of S.order) if (S.drag?.id !== id) cartridge(ctx, S, id, SLOT.x, S.ys[id], false, S.list.indexOf(id));
      if (S.drag) cartridge(ctx, S, S.drag.id, SLOT.x, S.ys[S.drag.id], true, S.list.indexOf(S.drag.id));
      const r = reach(S, P), y0 = S.ys.coins + SLOT.h / 2, x0 = SLOT.x + SLOT.w + 2;
      if (r && r.u > 0.02) {
        const x1 = r.goal, y1 = BOX.y + 36, hx = U.lerp(x0, x1, r.u), hy = U.lerp(y0, y1, Math.min(1, r.u * 1.25)), mx = x0 + 18;
        for (const [width, color] of [[17, 'rgba(50,25,45,0.25)'], [13, INK]]) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, hy, hx, hy); ctx.stroke(); }
        if (r.file >= 0) folder(ctx, r.file, hx, hy, 0.9);
        cut(ctx, '#ffc93d', (c) => c.arc(hx, hy, 12, 0, TAU), 2);
        ctx.strokeStyle = '#ffc93d'; ctx.lineWidth = 6; ctx.beginPath(); for (const a of [-0.7, 0, 0.7]) { ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * 19, hy + Math.sin(a) * 19); } ctx.stroke();
      }
      if (S.arm > 0.5 && P.sandbox) label(ctx, 'No such function', BOX.x + 94, BOX.y + 9, '#b3303c');
      if (S.loot) label(ctx, `${S.loot} stolen`, BOX.x + 86, BOX.y + 42, '#b3303c');
    },
  });
})();
