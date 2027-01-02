// A seaside town on an 8 by 8 board. Every monster shows which way it will spit, and a shove turns that plan into a
// miss, a splash or a hit on its neighbor. Hide the plans and the same turn is a guess.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 404, N = 8, TAU = Math.PI * 2;
  const HW = 34, HH = 17.5, TOP = 82, REACH = 4, ROBOTS = 3, HOUSES = 6;
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const BOTS = ['#ffb43c', '#4fb8ff', '#ff6f91'], RED = '#ff3f34';
  const px = (c, r) => 320 + (c - r) * HW, py = (c, r) => TOP + (c + r) * HH;
  const inside = (c, r) => c >= 0 && r >= 0 && c < N && r < N;

  // ---------------------------------------------------------------- rules. A unit is {id, kind, c, r, dir, gone, used}
  const copy = (us) => us.map((u) => ({ ...u }));
  const gridOf = (us) => { const g = new Int8Array(N * N).fill(-1); for (const u of us) if (!u.gone) g[u.r * N + u.c] = u.id; return g; };
  // The first thing a shot meets, or the last tile before the sea.
  function target(us, e) {
    const g = gridOf(us), [dc, dr] = DIRS[e.dir]; let c = e.c + dc, r = e.r + dr;
    while (inside(c, r)) { const id = g[r * N + c]; if (id >= 0) return { c, r, hit: us[id] }; c += dc; r += dr; }
    return { c, r, hit: null };
  }
  function strike(us, e) { const t = target(us, e); if (t.hit && t.hit.kind !== 'bot') t.hit.gone = true; return t; }
  function resolve(us) {
    const s = copy(us); let city = 0, bots = 0, foes = 0;
    for (const e of s) { if (e.kind !== 'foe' || e.gone) continue; const { hit } = strike(s, e); if (hit) { city += hit.kind === 'house'; bots += hit.kind === 'bot'; foes += hit.kind === 'foe'; } }
    return { city, bots, foes, after: s };
  }
  // The nearest robot that can still act walks up to 4 tiles to the far side of the monster and pushes it one tile.
  const seen = new Int8Array(N * N), from = new Int8Array(N * N);
  function plan(us, foe, d) {
    const [dc, dr] = DIRS[d], sc = foe.c - dc, sr = foe.r - dr, tc = foe.c + dc, tr = foe.r + dr;
    if (!inside(sc, sr)) return null;
    const g = gridOf(us), start = sr * N + sc;
    if (inside(tc, tr) && g[tr * N + tc] >= 0) return null;
    if (g[start] >= 0) return us[g[start]].kind === 'bot' && !us[g[start]].used ? { bot: g[start], path: [], foe: foe.id, d } : null;
    seen.fill(-1); seen[start] = 0; const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const k = queue[q], c = k % N, r = (k - c) / N; if (seen[k] >= REACH) break;
      for (const [a, b] of DIRS) {
        const x = c + a, y = r + b, m = y * N + x; if (!inside(x, y) || seen[m] >= 0) continue;
        const id = g[m]; from[m] = k;
        if (id >= 0) { if (us[id].kind !== 'bot' || us[id].used) continue; const path = []; for (let p = k; ; p = from[p]) { path.push([p % N, Math.floor(p / N)]); if (p === start) break; } return { bot: id, path, foe: foe.id, d }; }
        seen[m] = seen[k] + 1; queue.push(m);
      }
    }
    return null;
  }
  function shove(us, move) {
    const s = copy(us), bot = s[move.bot], foe = s[move.foe], [dc, dr] = DIRS[move.d];
    bot.c = foe.c - dc; bot.r = foe.r - dr; bot.used = true; foe.c += dc; foe.r += dr; if (!inside(foe.c, foe.r)) foe.gone = true;
    return s;
  }
  const moves = (us) => { const out = []; for (const e of us) if (e.kind === 'foe' && !e.gone) for (let d = 0; d < 4; d++) { const m = plan(us, e, d); if (m) out.push(m); } return out; };
  const cost = (us) => { const r = resolve(us); return r.city * 10 + r.bots * 2 - r.foes; };
  // Looks two shoves ahead and takes the first of the best pair.
  function think(us) {
    let best = null, low = cost(us) - 0.5;
    for (const a of moves(us)) {
      const s = shove(us, a), one = cost(s) + 0.1; if (one < low) { low = one; best = a; }
      for (const b of moves(s)) { const two = cost(shove(s, b)) + 0.2; if (two < low) { low = two; best = a; } }
    }
    return best;
  }
  const guess = (us, random) => { const all = moves(us); return all.length ? all[Math.floor(random() * all.length)] : null; };
  function board(random, foes) {
    for (;;) {
      const us = [], free = (c, r) => !us.some((u) => u.c === c && u.r === r);
      const put = (kind) => { let c, r; do { c = Math.floor(random() * N); r = Math.floor(random() * N); } while (!free(c, r)); us.push({ id: us.length, kind, c, r, dir: 0, gone: false, used: false }); return us[us.length - 1]; };
      for (let k = 0; k < HOUSES; k++) put('house'); for (let k = 0; k < ROBOTS; k++) put('bot'); for (let k = 0; k < foes; k++) put('foe');
      const ok = us.every((u) => { if (u.kind !== 'foe') return true; const aims = [0, 1, 2, 3].filter((d) => { const g = target(us, { ...u, dir: d }); return g.hit?.kind === 'house' && Math.abs(g.c - u.c) + Math.abs(g.r - u.r) > 1; }); if (!aims.length) return false; u.dir = aims[Math.floor(random() * aims.length)]; return true; });
      if (ok) return us;
    }
  }
  // Not every board holds the move of this lesson, so draw until the planner finds a shove that makes one monster hit another.
  function teach(random, foes) { let us; for (let k = 0; k < 16; k++) { us = board(random, foes); let s = us; for (let n = 0; n < ROBOTS; n++) { const m = think(s); if (!m) break; s = shove(s, m); } if (resolve(s).foes) break; } return us; }
  function playOut(us, random, blind) { for (let k = 0; k < ROBOTS; k++) { const m = blind ? guess(us, random) : think(us); if (!m) break; us = shove(us, m); } return resolve(us).city; }

  // ---------------------------------------------------------------- painting
  const poly = (ctx, p, fill) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const tile = (ctx, x, y, s, fill) => poly(ctx, [x, y - HH * s, x + HW * s, y, x, y + HH * s, x - HW * s, y], fill);
  const pebble = (ctx, x, y, rx, ry, fill, a = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, TAU); ctx.fillStyle = fill; ctx.fill(); };
  let ground;
  function paintGround() {
    ground = document.createElement('canvas'); ground.width = W * 2; ground.height = H * 2; const g = ground.getContext('2d'); g.scale(2, 2);
    const sea = g.createRadialGradient(320, 205, 90, 320, 205, 420); sea.addColorStop(0, '#37b6b4'); sea.addColorStop(0.55, '#1d8a9a'); sea.addColorStop(1, '#0f5a78'); g.fillStyle = sea; g.fillRect(0, 0, W, H);
    const random = U.rng(8), y0 = TOP - HH, x1 = 320 + 8 * HW, ym = TOP + 7 * HH, x0 = 320 - 8 * HW, yb = TOP + 15 * HH;
    for (const [grow, color] of [[26, 'rgba(160,240,225,0.16)'], [14, 'rgba(200,255,240,0.25)']]) poly(g, [320, y0 - grow * 0.6, x1 + grow, ym + 12, 320, yb + 24 + grow * 0.6, x0 - grow, ym + 12], color);
    poly(g, [x0, ym, 320, yb, 320, yb + 24, x0, ym + 24], '#b9774b'); poly(g, [x1, ym, 320, yb, 320, yb + 24, x1, ym + 24], '#8e5340');
    poly(g, [x0, ym, 320, yb, 320, yb + 7, x0, ym + 7], '#7fae55'); poly(g, [x1, ym, 320, yb, 320, yb + 7, x1, ym + 7], '#5d8d48');
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const x = px(c, r), y = py(c, r); tile(g, x, y, 1, '#8abf62'); tile(g, x, y, 0.965, (c + r) % 2 ? '#b5d987' : '#a5cf78');
      for (let k = 0; k < 5; k++) { const a = random() - 0.5, b = random() - 0.5; pebble(g, x + (a - b) * HW * 1.5, y + (a + b) * HH * 1.5, 1.6, 0.8, k ? 'rgba(70,120,50,0.28)' : 'rgba(255,255,220,0.5)'); }
    }
  }
  function box(ctx, x, y, s, h, left, right, top) { const a = HW * s, b = HH * s; poly(ctx, [x - a, y, x, y + b, x, y + b - h, x - a, y - h], left); poly(ctx, [x + a, y, x, y + b, x, y + b - h, x + a, y - h], right); if (top) tile(ctx, x, y - h, s, top); }
  function house(ctx, x, y, id, gone, t) {
    pebble(ctx, x + 7, y + 5, 27, 12, 'rgba(30,60,40,0.25)');
    if (gone) {
      for (let k = 0; k < 7; k++) { const a = k * 2.4, d = 5 + (k % 3) * 6; box(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 0.17, 5 + (k % 3) * 3, '#8d7a74', '#5f504f', '#a89a92'); }
      for (let k = 0; k < 4; k++) { const u = (t * 0.45 + k / 4) % 1; U.circle(ctx, x + Math.sin(k * 3 + u * 3) * 6, y - 8 - u * 44, 4 + u * 9, `rgba(70,62,66,${0.5 * (1 - u)})`); }
      return;
    }
    const s = 0.62, a = HW * s, b = HH * s, h = 22 + (id % 3) * 5, roof = ['#ef6a4c', '#4c8fd6', '#f0a63a'][id % 3], dark = ['#c2472f', '#3269ab', '#c77f20'][id % 3];
    box(ctx, x, y, s, h, '#fff3dc', '#d9c2a8');
    const win = (wx, wy, k) => poly(ctx, [wx, wy, wx + 6, wy + 3 * k, wx + 6, wy + 10 + 3 * k, wx, wy + 10], '#3f5f7c');
    win(x - a + 4, y - h + 8, 1); win(x + 8, y + b - h + 3, -1); poly(ctx, [x - 9, y + b - 4, x - 2, y + b - 1, x - 2, y + b - 16, x - 9, y + b - 19], '#8a5a3c');
    const p = a + 3, q = b + 2, e = h - 1, peak = h + 17; poly(ctx, [x - p, y - e, x, y + q - e, x, y - peak], roof); poly(ctx, [x + p, y - e, x, y + q - e, x, y - peak], dark);
  }
  function monster(ctx, x, y, dir, id, t, mad) {
    const [dc, dr] = DIRS[dir], fx = (dc - dr) * 0.75, fy = (dc + dr) * 0.6, sway = Math.sin(t * 4 + id) * 1.2, y1 = y - 13 + sway * 0.5;
    pebble(ctx, x + 3, y + 3, 21, 9, 'rgba(30,50,40,0.3)');
    for (const k of [-1, 1]) for (const m of [-0.6, 0.6]) pebble(ctx, x + k * 14, y - 2 + m * 7, 5, 4, '#4b2a73');
    const back = fy < 0, face = () => { for (const k of [-1, 1]) { const ex = x + fx * 9 + k * 6.5, ey = y1 - 3 + fy * 6; U.circle(ctx, ex, ey, 5, '#fff7e0'); U.circle(ctx, ex + fx * 1.8, ey + fy * 1.6, 2.5, '#2a1238'); } pebble(ctx, x + fx * 13, y1 + 6 + fy * 5, 4.5, 3.2 + mad * 3, '#2a1238'); };
    if (back) face();
    const g = ctx.createRadialGradient(x - 7, y1 - 9, 2, x, y1, 23); g.addColorStop(0, '#c98bff'); g.addColorStop(0.55, '#8d4bd0'); g.addColorStop(1, '#552a8f'); pebble(ctx, x, y1, 20, 16 - sway * 0.4, g);
    for (const k of [-1, 0, 1]) poly(ctx, [x - fx * 5 + k * 9 - 4, y1 - 11 + Math.abs(k) * 3, x - fx * 5 + k * 9 + 4, y1 - 11 + Math.abs(k) * 3, x - fx * 9 + k * 11, y1 - 23 + Math.abs(k) * 5], '#ffd76a');
    if (!back) face();
  }
  const plate = (ctx, x, y, w, h, fill, r = 9) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
  const BACK = [14, 348, 108, 42], END = [W - 122, 348, 108, 42], on = (m, [x, y, w, h]) => m.x >= x - 4 && m.x <= x + w + 4 && m.y >= y - 4 && m.y <= y + h + 4;
  function button(ctx, [x, y, w, h], label, live, hot) { plate(ctx, x, y + 4, w, h, live ? (hot ? '#b2532c' : '#9c8457') : 'rgba(10,50,66,0.5)'); plate(ctx, x, y, w, h, live ? (hot ? '#ff8a4f' : '#fff0cf') : 'rgba(28,92,108,0.9)'); U.text(ctx, label, x + w / 2, y + 27, live ? '#3a2430' : '#7fb9bd', 14, 'center'); }

  // ---------------------------------------------------------------- the turn
  const see = (S) => { S.vis = S.us.map((u) => ({ x: px(u.c, u.r), y: py(u.c, u.r), walk: [], sink: 0 })); };
  function deal(S, P) { S.us = teach(S.random, P.foes); S.past = []; S.mode = 'plan'; S.wait = 1.1; S.shot = null; S.grab = null; S.drop = 0; S.show = null; see(S); }
  function act(S, move) {
    S.past.push(copy(S.us)); const bot = S.us[move.bot], foe = S.us[move.foe], [dc, dr] = DIRS[move.d];
    S.vis[move.bot].walk = [...move.path]; S.hold = { move, next: shove(S.us, move), t: 0 }; S.show = null; return [bot, foe, dc, dr];
  }

  define('tactics-games', {
    h: H,
    hint: 'Red arrows show where each monster will spit. Shove one into the path of another and it takes the hit for a house. Hide the plans and try again. The corner counts the houses lost in an average turn.',
    play: { controls: 'drag a monster one tile, then press End turn', tap: 'steer' },
    params: [
      { k: 'plans', label: 'Show enemy plans', type: 'bool', v: true },
      { k: 'foes', label: 'Monsters', min: 2, max: 5, step: 1, v: 3, unit: '' },
    ],
    init(P) { const S = { t: 0, random: U.rng(21), foes: P.foes, tally: [[0, 0], [0, 0]], lab: U.rng(5), sparks: [], shake: 0 }; deal(S, P); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.shake = Math.max(0, S.shake - dt * 3); S.drop += dt;
      if (S.foes !== P.foes) { S.foes = P.foes; S.tally = [[0, 0], [0, 0]]; S.lab = U.rng(5); S.hold = null; deal(S, P); }
      if (S.tally[0][1] < 300) { const b = teach(S.lab, P.foes); for (const blind of [0, 1]) { S.tally[blind][0] += playOut(b, S.lab, blind === 1); S.tally[blind][1]++; } }
      for (const p of S.sparks) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; } S.sparks = S.sparks.filter((p) => p.t < p.life);
      const burst = (x, y, colors, n = 16) => { for (let k = 0; k < n; k++) { const a = S.random() * TAU, v = 30 + S.random() * 90; S.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 70, t: 0, life: 0.5 + S.random() * 0.4, color: colors[k % colors.length], r: 2 + S.random() * 3 }); } };
      // pieces glide to their tiles
      S.us.forEach((u, k) => {
        const v = S.vis[k], to = v.walk.length ? v.walk[0] : [u.c, u.r], x = px(...to), y = py(...to), d = Math.hypot(x - v.x, y - v.y), step = 330 * dt;
        if (d <= step) { v.x = x; v.y = y; if (v.walk.length && !(S.hold && S.hold.move.bot === k && v.walk.length === 1)) v.walk.shift(); } else { v.x += (x - v.x) / d * step; v.y += (y - v.y) / d * step; }
        if (u.gone && u.kind === 'foe') v.sink += dt;
      });
      const m = I.mouse, mine = !I.auto;
      if (S.hold) { // the robot walks, then pushes
        const h = S.hold, v = S.vis[h.move.bot], foe = S.us[h.move.foe], [dc, dr] = DIRS[h.move.d], x = px(foe.c - dc, foe.r - dr), y = py(foe.c - dc, foe.r - dr);
        if (Math.hypot(v.x - x, v.y - y) < 2) h.t += dt;
        if (h.t > 0.12) { v.walk = []; S.us = h.next; S.hold = null; S.push = { id: h.move.bot, d: h.move.d, t: 0 }; burst((x + S.vis[h.move.foe].x) / 2, y - 6, ['#fff6cf', '#ffe08a'], 7); if (S.us[h.move.foe].gone) burst(px(foe.c + dc, foe.r + dr), py(foe.c + dc, foe.r + dr), ['#dffcff', '#8fe6e6'], 20); }
        return;
      }
      if (S.push && (S.push.t += dt) > 0.25) S.push = null;
      if (S.mode === 'plan') {
        S.wait -= dt; let end = I.pressed.has('Enter');
        if (mine) {
          S.show = null;
          if (m.clicked) {
            if (on(m, END)) end = true;
            else if (on(m, BACK)) { if (S.past.length) { S.us = S.past.pop(); S.vis.forEach((v) => { v.walk = []; v.sink = 0; }); } }
            else { let near = 34; S.us.forEach((u, k) => { if (u.kind !== 'foe' || u.gone) return; const d = Math.hypot(m.x - S.vis[k].x, m.y - S.vis[k].y + 10); if (d < near) { near = d; S.grab = { id: k, x: m.x, y: m.y }; } }); }
          }
          if (I.pressed.has('KeyZ') && S.past.length) { S.us = S.past.pop(); S.vis.forEach((v) => { v.walk = []; v.sink = 0; }); }
          if (S.grab) {
            const dx = m.x - S.grab.x, dy = m.y - S.grab.y; let move = null;
            if (Math.hypot(dx, dy) > 14) { let d = 0, top = -1e9; DIRS.forEach(([c, r], k) => { const dot = (c - r) * dx * HH + (c + r) * dy * HW; if (dot > top) { top = dot; d = k; } }); move = plan(S.us, S.us[S.grab.id], d); S.show = move || { foe: S.grab.id, d, bad: true }; }
            if (!m.down) { S.grab = null; S.show = null; if (move) act(S, move); }
          }
        } else {
          S.grab = null; const left = S.us.some((u) => u.kind === 'bot' && !u.used);
          if (S.wait < 0.55 && !S.show && left) { S.show = P.plans ? think(S.us) : guess(S.us, S.random); if (!S.show) end = S.wait < 0.2; }
          if (S.wait < 0) { S.wait = 0.85; if (S.show && !S.show.bad && left) act(S, S.show); else end = true; }
        }
        if (end) { S.mode = 'spit'; S.turn = 0; S.wait = 0.25; S.grab = S.show = null; S.hits = 0; }
      } else if (S.mode === 'spit') {
        if (S.shot) {
          const s = S.shot; s.t += dt / s.time;
          if (s.t >= 1) {
            if (s.hit) { S.shake = 1; burst(s.x1, s.y1, s.hit.kind === 'house' ? ['#fff3dc', '#ef6a4c', '#6a5552'] : s.hit.kind === 'foe' ? ['#c98bff', '#ffd76a', '#8d4bd0'] : ['#dff', '#fff'], 22); if (s.hit.kind !== 'bot') s.hit.gone = true; else S.vis[s.hit.id].hurt = 0.5; S.hits += s.hit.kind === 'house'; } else burst(s.x1, s.y1, ['#dffcff', '#8fe6e6'], 14);
            S.shot = null; S.wait = 0.3;
          }
        } else if ((S.wait -= dt) < 0) {
          const foes = S.us.filter((u) => u.kind === 'foe'); while (S.turn < foes.length && foes[S.turn].gone) S.turn++;
          const e = foes[S.turn++];
          if (!e) { S.mode = 'end'; S.wait = 1.8; } else { const g = target(S.us, e); S.shot = { id: e.id, hit: g.hit, t: 0, x0: S.vis[e.id].x, y0: S.vis[e.id].y - 14, x1: px(g.c, g.r), y1: py(g.c, g.r) - (g.hit ? 14 : -4), time: 0.2 + 0.07 * (Math.abs(g.c - e.c) + Math.abs(g.r - e.r)) }; }
        }
      } else if ((S.wait -= dt) < 0) deal(S, P);
      S.vis.forEach((v) => { if (v.hurt) v.hurt = Math.max(0, v.hurt - dt); });
    },
    draw(ctx, S, P, w, h, I) {
      if (!ground) paintGround();
      const t = S.t; ctx.drawImage(ground, 0, 0, W, H);
      ctx.strokeStyle = 'rgba(220,255,250,0.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let k = 0; k < 12; k++) { const x = (k * 173 + 30) % 640, y = 20 + (k * 97) % 370; if (Math.abs(x - 320) / 300 + Math.abs(y - 205) / 175 < 1) continue; const a = Math.sin(t * 1.2 + k) * 5; ctx.beginPath(); ctx.moveTo(x - 8 + a, y); ctx.quadraticCurveTo(x - 4 + a, y - 4, x + a, y); ctx.quadraticCurveTo(x + 4 + a, y + 4, x + 8 + a, y); ctx.stroke(); }
      ctx.save(); ctx.translate(Math.sin(t * 70) * S.shake * 3, Math.cos(t * 57) * S.shake * 2);

      const planning = S.mode === 'plan', shown = P.plans && S.mode !== 'end', show = S.show, moving = S.hold ? S.hold.move : null;
      // what the turn will do, with the shove under the finger already counted in
      const future = show && !show.bad ? shove(S.us, show) : S.hold ? S.hold.next : S.us, fate = resolve(future), doomed = new Set(), pulse = 0.5 + 0.5 * Math.sin(t * 6);
      if (shown) fate.after.forEach((u, k) => { if (u.gone && !future[k].gone && u.kind === 'house') doomed.add(k); });
      if (shown) {
        const live = copy(future);
        for (const e of live) {
          if (e.kind !== 'foe' || e.gone || (S.mode === 'spit' && S.us.filter((u) => u.kind === 'foe').findIndex((u) => u.id === e.id) < S.turn)) continue;
          const g = strike(live, e), [dc, dr] = DIRS[e.dir], n = Math.abs(g.c - e.c) + Math.abs(g.r - e.r);
          for (let k = 1; k <= n; k++) { const c = e.c + dc * k, r = e.r + dr * k; if (inside(c, r)) tile(ctx, px(c, r), py(c, r), 0.93, k === n && g.hit ? `rgba(255,50,40,${0.55 + 0.3 * pulse})` : 'rgba(255,70,50,0.42)'); }
          for (let k = 0; k < n; k++) { const q = k + 0.5 + ((t * 1.6) % 1) * 0.9, c = e.c + dc * q, r = e.r + dr * q; if (q > n - 0.1 && n > 1) continue; const x = px(c, r), y = py(c, r), ax = (dc - dr) * 0.89, ay = (dc + dr) * 0.46; poly(ctx, [x + ax * 9, y + ay * 9, x - ax * 7 - ay * 18, y - ay * 7 + ax * 8, x - ax * 2, y - ay * 2, x - ax * 7 + ay * 18, y - ay * 7 - ax * 8], '#fff3e8'); }
        }
      }
      if (show) { const f = S.us[show.foe], [dc, dr] = DIRS[show.d]; if (!show.bad) { const b = S.us[show.bot]; for (const [c, r] of show.path) tile(ctx, px(c, r), py(c, r), 0.5, BOTS[b.id - HOUSES] + 'cc'); } if (inside(f.c + dc, f.r + dr)) { ctx.globalAlpha = 0.85; tile(ctx, px(f.c + dc, f.r + dr), py(f.c + dc, f.r + dr), 0.72, show.bad ? '#55606a' : '#ffffff'); ctx.globalAlpha = 1; } }

      const order = S.us.map((u, k) => k).sort((a, b) => S.vis[a].y - S.vis[b].y);
      for (const k of order) {
        const u = S.us[k], v = S.vis[k], drop = clamp((S.drop - k * 0.03) / 0.35, 0, 1), fall = (1 - drop) * (1 - drop) * -130; if (drop <= 0) continue;
        if (u.kind === 'house') house(ctx, v.x, v.y + fall, k, u.gone, t);
        else if (u.kind === 'foe') {
          if (u.gone) { const s = v.sink; if (s > 0.45 || inside(u.c, u.r)) continue; ctx.save(); ctx.globalAlpha = 1 - s / 0.45; monster(ctx, v.x, v.y + s * 40, u.dir, k, t, 1); ctx.restore(); continue; }
          const mad = S.shot && S.shot.id === k ? 1 : 0, held = S.grab && S.grab.id === k; if (held) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(v.x, v.y, 27, 14, 0, 0, TAU); ctx.stroke(); }
          monster(ctx, v.x, v.y + fall, P.plans || S.mode !== 'plan' ? u.dir : 1, k, t, mad);
          if (!P.plans && planning) { const y = v.y - 48 + Math.sin(t * 3 + k) * 2; U.circle(ctx, v.x, y, 12, '#fff3dc'); U.text(ctx, '?', v.x, y + 6, '#8d4bd0', 17, 'center'); }
        } else {
          const walking = moving && moving.bot === k, lean = S.push && S.push.id === k ? Math.sin(S.push.t / 0.25 * Math.PI) * 9 : 0, d = S.push ? DIRS[S.push.d] : [0, 0], x = v.x + (d[0] - d[1]) * lean, y = v.y + (d[0] + d[1]) * lean * 0.5;
          pebble(ctx, x, y + 3, 17, 8, u.used ? 'rgba(40,60,50,0.35)' : BOTS[k - HOUSES] + '88'); const near = S.us.find((e) => e.kind === 'foe' && !e.gone);
          U.hero(ctx, x + (v.hurt ? Math.sin(t * 60) * 3 : 0), y + 5 + fall, { h: 42, color: BOTS[k - HOUSES], face: near && S.vis[near.id].x < v.x ? -1 : 1, run: walking ? t * 14 : undefined, alpha: u.used && planning ? 0.72 : 1 });
        }
      }
      for (const k of doomed) { const v = S.vis[k], y = v.y - 62 - pulse * 4; poly(ctx, [v.x - 11, y - 9, v.x + 11, y - 9, v.x, y + 9], RED); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
      if (S.shot) { const s = S.shot, q = s.t; for (let k = 6; k >= 0; k--) { const a = clamp(q - k * 0.045, 0, 1), x = lerp(s.x0, s.x1, a), y = lerp(s.y0, s.y1, a) - Math.sin(a * Math.PI) * 12; U.circle(ctx, x, y, 9 - k, k ? `rgba(255,${150 - k * 15},50,${0.8 - k * 0.1})` : '#fff2b0'); } }
      for (const p of S.sparks) { ctx.globalAlpha = 1 - p.t / p.life; U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
      ctx.restore();

      // town count, and the average of the turns that the same rules play in the background
      const lost = S.us.filter((u) => u.kind === 'house' && u.gone).length;
      plate(ctx, 12, 12, 168, 50, 'rgba(8,52,70,0.82)'); U.text(ctx, S.mode === 'end' ? (lost ? `Lost ${lost} this turn` : 'Town saved') : 'Town', 24, 31, S.mode === 'end' ? (lost ? '#ffb0a0' : '#b9f5a0') : '#dff3ee', 13);
      for (let k = 0; k < HOUSES; k++) { const gone = k >= HOUSES - lost, risk = !gone && k >= HOUSES - lost - (S.mode === 'end' ? 0 : doomed.size), x = 31 + k * 24; const c = gone ? '#35606c' : risk ? (pulse > 0.5 ? RED : '#ffb0a0') : '#fff0cf'; poly(ctx, [x - 9, 46, x, 38, x + 9, 46], c); ctx.fillStyle = c; ctx.fillRect(x - 6, 46, 12, 8); }
      plate(ctx, W - 180, 12, 168, 50, 'rgba(8,52,70,0.82)'); const [a, b] = S.tally, mean = (q) => (q[0] / (q[1] || 1)).toFixed(1);
      [[U.phone ? 'Lost, shown' : 'Lost, plans shown', a, P.plans], [U.phone ? 'Lost, hidden' : 'Lost, plans hidden', b, !P.plans]].forEach(([label, q, hot], k) => { U.text(ctx, label, W - 168, 32 + k * 19, hot ? '#fff0cf' : '#86b9bf', 12); U.text(ctx, mean(q), W - 24, 32 + k * 19, hot ? '#fff0cf' : '#86b9bf', 14, 'right'); });
      button(ctx, BACK, 'Take back', planning && S.past.length > 0 && !I.auto, false); button(ctx, END, 'End turn', planning, true);
    },
  });
})();
