// A dive in the dark, and three facts the player needs: how much air is left, the way back to the bell, and where the eel is.
// Each fact can live in four places: on the screen, on the lens, in the space of the scene, or in the world of the diver.
// The camera can also step out from behind the screen, which shows the interface as a sheet of glass in front of the game.
//
// The meshes come from media/demo-art/dive.py. The scene is drawn small and lit by one lamp with shadows. Whatever belongs to
// the interface is drawn on top at full size, so sharp lines are the game talking and pixels are the sea.
// needs: gl
(() => {
  const { U, GL, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const HERE = document.currentScript?.src || location.href;
  const at = (name) => new URL(`../assets/dive/${name}`, HERE).href;
  const W = 640, VIEW = 360, H = 480;
  const PW = 480, PH = 270;
  const FOV = 50, PANE = 1.5;
  const SPINE = 33, WAKE = 12;
  const AIR_RATE = 0.027, WALK = 2.1;
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const ease = (from, to, rate, dt) => lerp(from, to, 1 - Math.exp(-rate * dt));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------------------------------------------------------------- the four homes of a fact
  const HOMES = ['screen', 'lens', 'space', 'world'];
  const OPTION = { screen: 'Screen (non-diegetic)', lens: 'Lens (meta)', space: 'Space (spatial)', world: 'World (diegetic)' };
  const homeOf = (option) => HOMES.find((h) => OPTION[h] === option);
  const FACTS = ['air', 'way', 'eel'];
  const TONE = { air: C.info, way: '#ffd15c', eel: C.accent };
  const NAME = { air: 'Air', way: 'Way', eel: 'Eel' };
  const CAPTION = {
    air: {
      screen: 'Air on the screen: exact and never hidden, but you look away from the diver to read it.',
      lens: 'Air on the lens: the edges close in as it runs out. You feel it, and only once it is low.',
      space: 'Air as a ring in the scene: it sits beside the diver, who does not know it is there.',
      world: 'Air on the tank: you read it while you watch the diver. Silt or a turned back hides it.',
    },
    way: {
      screen: 'The way on a compass: direction and distance, wherever you look.',
      lens: 'The way as light on the lens: it pulls you to one side and says nothing about distance.',
      space: 'The way as a marker: right on the place, even through rock. The diver cannot see it.',
      world: 'The way as a rope: you follow something that is really there. Without the lamp it is gone.',
    },
    eel: {
      screen: 'The eel as an arrow: you know the side and the distance before you see anything.',
      lens: 'The eel as red on the lens: you know the side, and that it is close.',
      space: 'The eel as an outline: you see it through rock, so it cannot surprise you.',
      world: 'The eel by the plankton it stirs up: you have to read the water, and behind your back it shows nothing.',
    },
  };

  // ---------------------------------------------------------------- the sea floor
  const ground = (x, z) => 1.5 * (U.vnoise(x * 0.07 + 9, z * 0.07 + 4, 3) - 0.5) + 0.45 * (U.vnoise(x * 0.24, z * 0.24, 5) - 0.5) + 8 * smooth(38, 56, Math.hypot(x, z));
  const SITES = [[0.0, 32], [1.5, 31], [-2.2, 33], [2.7, 31], [-1.0, 33]].map(([a, r]) => [Math.sin(a) * r, -Math.cos(a) * r]);
  const REACH = { spire: 1.6, slab: 2.3, stone: 0.9 };
  // things = [part, x, z, size, turn, shade]; solid = circles nobody walks through
  const { things, solid } = (() => {
    const r = U.rng(20), things = [], solid = [];
    const put = (part, x, z, size, turn = r() * 6.28) => { things.push([part, x, z, size, turn, 0.8 + r() * 0.4]); };
    const rock = (part, x, z, size, turn) => { put(part, x, z, size, turn); solid.push([x, z, REACH[part] * size]); };
    put('arch', 0.4, -20, 1.25, 0.2); solid.push([-4.0, -19.2, 2.0], [4.8, -20.9, 2.0]);
    rock('spire', -5.6, -7.5, 0.85, 1.0); rock('slab', 6.4, -7.0, 0.8, 0.5); rock('stone', 3.6, -4.4, 0.9, 2.0); rock('spire', 8.2, -19, 1.25, 2.0); rock('stone', -3.6, -3.3, 0.7, 0.4);
    const garden = (x, z, n, spread) => { for (let k = 0; k < n; k++) { const a = r() * 6.28, d = spread * (0.35 + 0.65 * r()); put(['sponge', 'fan', 'whip', 'fan', 'sponge'][Math.floor(r() * 5)], x + Math.cos(a) * d, z + Math.sin(a) * d, 0.75 + r() * 0.7); } };
    garden(-3.0, -5.6, 5, 1.6); garden(3.2, -8.2, 6, 1.8); garden(-2.6, -10.8, 4, 1.4); garden(4.4, -3.0, 3, 1.1);
    for (let k = 0; k < 900 && solid.length < 58; k++) {
      const a = r() * 6.28, d = 6 + Math.sqrt(r()) * 38, x = Math.cos(a) * d, z = Math.sin(a) * d, part = ['spire', 'slab', 'stone', 'stone', 'spire'][Math.floor(r() * 5)], size = 0.7 + r() * 0.7;
      if (SITES.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 7) || solid.some(([ox, oz, or]) => Math.hypot(ox - x, oz - z) < or + REACH[part] * size + 2.2)) continue;
      rock(part, x, z, size);
      if (r() < 0.55) garden(x, z, 3 + Math.floor(r() * 3), REACH[part] * size + 1.4);
      if (r() < 0.3) for (let j = 0; j < 3; j++) put('kelp', x + (r() - 0.5) * 6, z + (r() - 0.5) * 6, 0.8 + r() * 0.5);
    }
    put('kelp', -7.4, -9.5, 1.1); put('kelp', -8.2, -8.4, 0.9); put('kelp', 7.6, -10.5, 1.2); put('kelp', 8.4, -9.2, 0.8);
    return { things: things.filter(([part, x, z]) => part === 'arch' || Math.hypot(x, z) > 2.4), solid };
  })();
  // The rope goes from the start to the bell and keeps clear of the rocks.
  const ropes = SITES.map(([bx, bz], site) => {
    const n = 46, far = Math.hypot(bx, bz) - 2.6, dx = bx / Math.hypot(bx, bz), dz = bz / Math.hypot(bx, bz), points = [];
    for (let i = 0; i <= n; i++) { const u = i / n, side = Math.sin(u * 9 + site) * 1.6 * Math.sin(u * Math.PI); points.push([dx * far * u - dz * side, dz * far * u + dx * side]); }
    for (let pass = 0; pass < 60; pass++) {
      for (let i = 1; i < n; i++) {
        const p = points[i];
        p[0] = lerp(p[0], (points[i - 1][0] + points[i + 1][0]) / 2, 0.5); p[1] = lerp(p[1], (points[i - 1][1] + points[i + 1][1]) / 2, 0.5);
        for (const [x, z, r] of solid) { const d = Math.hypot(p[0] - x, p[1] - z), keep = r + 1.1; if (d < keep) { p[0] = x + ((p[0] - x) / d) * keep; p[1] = z + ((p[1] - z) / d) * keep; } }
      }
    }
    return points;
  });

  // ---------------------------------------------------------------- the dive
  function start(S) {
    S.site = (S.site + 1) % SITES.length;
    const [bx, bz] = SITES[S.site], yaw = Math.atan2(-bx, -bz) + (S.site ? 0.9 : 0.05);
    Object.assign(S, { clock: 0, air: 1, over: 0, home: null, hurt: 0, fade: 1, hidden: 0, stride: 0, pace: 0 });
    S.diver = { x: 0, z: 0, yaw, look: 0 };
    S.eye = { yaw, x: 0, y: 2, z: 0 };
    const a = yaw + 1.9;
    S.beast = { x: -Math.sin(a) * 17, y: 5, z: -Math.cos(a) * 17, dx: 1, dy: 0, dz: 0, mood: 'roam', wait: 8.6, side: 1, turn: 0, bit: false, trail: [] };
    for (let k = 0; k < 270; k++) S.beast.trail.push([S.beast.x - k * 0.1, S.beast.y, S.beast.z]);
    S.fish = Array.from({ length: 48 }, (_, k) => ({ k, shoal: k % 3, x: 0, y: 0, z: 0, yaw: 0, fear: 0, a: k * 2.4, r: 0.35 + U.hash(k, 3) * 1.0, h: U.hash(k, 7) * 0.9, speed: 0.8 + U.hash(k, 9) * 0.5 }));
    S.bubbles = [];
    S.breath = 0;
  }
  function init(P) {
    const S = { t: 0, site: -1, touched: false, drag: null, place: {}, fly: {}, tokens: {}, out: P.out / 100, tour: true, shake: 0 };
    for (const f of FACTS) { S.place[f] = homeOf(P[f]); S.fly[f] = { from: S.place[f], u: 1 }; S.tokens[f] = seat(f, S.place[f]); }
    start(S);
    return S;
  }
  // The demo that plays itself shows all four places in one dive. It leaves settings that somebody changed alone.
  function guide(S) {
    const t = S.clock, home = { air: 'screen', way: 'screen', eel: 'screen' };
    if (t > 5.2) home.air = 'world';
    if (t > 6.5) home.way = 'world';
    if (t > 7.8) home.eel = 'world';
    if (t > 14.6) home.eel = 'space';
    if (t > 18.4) home.way = 'space';
    if (t > 20.0) home.air = 'space';
    if (t > 23.6) home.air = 'lens';
    return { home, out: smooth(3.4, 5.0, t) * (1 - smooth(9.2, 10.8, t)) };
  }
  const weight = (S, fact, home) => { const f = S.fly[fact]; return (S.place[fact] === home ? smooth(0.62, 1, f.u) : 0) + (f.from === home && f.u < 1 ? 1 - smooth(0, 0.3, f.u) : 0); };
  const nearest = (S) => { const path = ropes[S.site]; let best = 0, near = 1e9; path.forEach(([x, z], i) => { const d = Math.hypot(x - S.diver.x, z - S.diver.z); if (d < near) { near = d; best = i; } }); return { i: best, d: near }; };

  function update(S, dt, P, I) {
    S.t += dt;
    S.slow = clamp((S.slow || 0) + (dt > 0.021 ? 1 : -0.5), 0, 60); if (S.slow >= 60) S.plain = true;
    drag(S, P, I, dt);
    const plain = FACTS.every((f) => P[f] === OPTION.screen);
    S.tour = I.auto && !S.touched && plain;
    const guided = S.tour ? guide(S) : null;
    for (const f of FACTS) {
      const want = guided ? guided.home[f] : homeOf(P[f]);
      if (want !== S.place[f]) { S.fly[f] = { from: S.place[f], u: 0 }; S.place[f] = want; }
      S.fly[f].u = Math.min(1, S.fly[f].u + dt / 0.95);
    }
    S.out = ease(S.out, Math.max(P.out / 100, guided ? guided.out : 0), guided ? 9 : 5, dt);
    S.silt = ease(S.silt ?? P.silt / 100, P.silt / 100, 4, dt); S.murk = 0.048 + 0.95 * S.silt ** 1.6;
    dive(S, dt, I);
    prowl(S, dt);
    swim(S, dt);
    look(S, dt);
    sound(S, P);
  }

  function dive(S, dt, I) {
    const d = S.diver, b = S.beast;
    S.clock += dt;
    S.fade = S.over > 2.6 ? Math.min(1, S.fade + dt * 2.5) : Math.max(0, S.fade - dt * 1.6);
    if (S.over) { S.over += dt; if (S.over > 3.2) { start(S); return; } }
    const [bx, bz] = SITES[S.site], gone = Math.hypot(b.x - d.x, b.z - d.z);
    let turn = 0, go = 0, hide = false;
    if (I.auto) {
      // It walks beside the rope, not on it.
      const rope = ropes[S.site], i = Math.min(rope.length - 1, nearest(S).i + 4), [px, pz] = rope[i - 1], [qx, qz] = rope[i], l = Math.hypot(qx - px, qz - pz), gx = qx + ((qz - pz) / l) * 0.6, gz = qz - ((qx - px) / l) * 0.6;
      turn = clamp(wrap(Math.atan2(-(gx - d.x), -(gz - d.z)) - d.yaw) * 2, -1, 1);
      go = 0.62;
      hide = b.mood === 'pass' && gone < 14;
    } else if (I.mouse.down && I.mouse.inside) {
      // Pressing the picture steers to that side. The lower edge puts out the lamp.
      const { x, y } = I.mouse;
      if (y < VIEW && !S.drag) { hide = y > 275; go = 1; turn = Math.abs(x - W / 2) < 40 ? 0 : clamp((W / 2 - x) / 180, -1, 1); }
    } else if (!S.drag) {
      const key = (name) => (I.keys.has(name) ? 1 : 0);
      turn = key('ArrowLeft') - key('ArrowRight');
      go = Math.max(key('ArrowUp'), turn ? 0.75 : 0);
      hide = !!key('ArrowDown') || I.keys.has('Space');
    }
    if (S.over || hide) go = 0;
    S.hidden = ease(S.hidden, hide && !S.over ? 1 : 0, 9, dt);
    S.pace = ease(S.pace, go, 3.5, dt);
    S.spin = ease(S.spin || 0, turn, 5, dt);
    d.yaw += S.spin * 1.35 * dt;
    d.look = ease(d.look, S.spin * 0.35, 4, dt);
    d.x -= Math.sin(d.yaw) * S.pace * WALK * dt; d.z -= Math.cos(d.yaw) * S.pace * WALK * dt;
    S.stride += S.pace * WALK * dt * 2.9;
    for (const [x, z, r] of solid) { const l = Math.hypot(d.x - x, d.z - z), keep = r + 0.35; if (l < keep) { d.x = x + ((d.x - x) / l) * keep; d.z = z + ((d.z - z) / l) * keep; } }
    const l = Math.hypot(d.x, d.z); if (l > 42) { d.x *= 42 / l; d.z *= 42 / l; }
    d.y = ground(d.x, d.z);
    if (!S.over) S.air = Math.max(0, S.air - AIR_RATE * dt);
    S.hurt = Math.max(0, S.hurt - dt * 0.4); S.shake = Math.max(0, S.shake - dt * 1.8);
    if (!S.over && (Math.hypot(bx - d.x, bz - d.z) < 2.9 || S.air <= 0)) { S.over = 0.001; S.home = S.air > 0; }
    // Breath, and the bubbles that come with it. It gets shorter as the air runs out.
    const pace = 3.4 - 1.9 * smooth(0.55, 0.05, S.air), before = S.breath;
    S.breath = (S.breath + dt / pace) % 1;
    if (S.breath < before) S.puff = 0;
    if (S.breath > 0.55 && S.bubbles.length < 70 && (S.puff = (S.puff || 0) + dt) > 0.035) {
      S.puff = 0; const a = S.t * 40;
      S.bubbles.push({ x: d.x - Math.sin(d.yaw) * 0.2 + Math.cos(d.yaw) * 0.24, y: d.y + 1.66, z: d.z - Math.cos(d.yaw) * 0.2 - Math.sin(d.yaw) * 0.24, r: 0.4 + U.hash(a, 1), a, v: 0.9 + U.hash(a, 2) * 0.5, life: 3.4 });
    }
    for (const q of S.bubbles) { q.life -= dt; q.y += q.v * dt; q.x += Math.sin(q.a + q.y * 5) * 0.25 * dt; q.z += Math.cos(q.a * 2 + q.y * 4) * 0.25 * dt; }
    S.bubbles = S.bubbles.filter((q) => q.life > 0);
  }

  // The eel circles far out. Every now and then it cuts across, and it comes for the light of the lamp.
  function prowl(S, dt) {
    const b = S.beast, d = S.diver, far = Math.hypot(b.x - d.x, b.y - d.y - 1.4, b.z - d.z), lit = 1 - S.hidden;
    const fx = -Math.sin(d.yaw), fz = -Math.cos(d.yaw);
    let gx, gy, gz, speed = 4.2, agile = 1.3;
    if (b.mood === 'roam') {
      b.wait -= dt;
      b.turn += (dt * 4.4) / 15 * b.side;
      gx = d.x + Math.cos(b.turn) * 15; gz = d.z + Math.sin(b.turn) * 15; gy = d.y + 5.2 + Math.sin(S.t * 0.4) * 1.2;
      if (b.wait <= 0 && !S.over) {
        const side = Math.sign((b.x - d.x) * fz - (b.z - d.z) * fx) || 1;
        b.mood = 'pass'; b.bit = false; b.near = false; b.from = side;
      }
    } else if (b.mood === 'pass') {
      speed = 6.0; agile = 2.0;
      // It crosses in front of the diver, from the side it is on to the other.
      if (!b.near) { b.line = [d.x + fx * 6.5 + fz * b.from * 1.5, d.z + fz * 6.5 - fx * b.from * 1.5]; b.exit = [d.x + fx * 9 - fz * b.from * 26, d.z + fz * 9 + fx * b.from * 26]; }
      const [tx, tz] = b.near ? b.exit : b.line;
      gx = tx; gz = tz; gy = ground(tx, tz) + (b.near ? 3.6 : 2.2);
      if (!b.near && lit > 0.5 && far < 13 && !S.over) { gx = d.x; gz = d.z; gy = d.y + 1.7; agile = 2.8; }
      if (!b.bit && lit > 0.5 && far < 1.7 && !S.over) { b.bit = true; b.near = true; S.air = Math.max(0.02, S.air - 0.22); S.hurt = 1; S.shake = 1; }
      if (Math.hypot(b.line[0] - b.x, b.line[1] - b.z) < 2.4) b.near = true;
      if (b.near && Math.hypot(b.x - d.x, b.z - d.z) > 16) { b.mood = 'roam'; b.wait = S.tour ? 14 : 8; b.turn = Math.atan2(b.z - d.z, b.x - d.x); b.side = -b.side; }
    }
    gy = Math.max(gy, ground(b.x, b.z) + 1.5);
    const gl = Math.hypot(gx - b.x, gy - b.y, gz - b.z) || 1, k = Math.min(1, agile * dt);
    b.dx = lerp(b.dx, (gx - b.x) / gl, k); b.dy = lerp(b.dy, (gy - b.y) / gl, k); b.dz = lerp(b.dz, (gz - b.z) / gl, k);
    const n = Math.hypot(b.dx, b.dy, b.dz) || 1; b.dx /= n; b.dy /= n; b.dz /= n;
    b.x += b.dx * speed * dt; b.y += b.dy * speed * dt; b.z += b.dz * speed * dt;
    // The body follows the way the head went, one point every 10 cm.
    for (let guard = 0; guard < 12; guard++) {
      const [x, y, z] = b.trail[0], l = Math.hypot(b.x - x, b.y - y, b.z - z);
      if (l < 0.1) break;
      b.trail.unshift([x + ((b.x - x) / l) * 0.1, y + ((b.y - y) / l) * 0.1, z + ((b.z - z) / l) * 0.1]); b.trail.pop();
    }
    b.far = Math.hypot(b.x - d.x, b.z - d.z);
    b.angle = Math.atan2(-(b.x - d.x), -(b.z - d.z));
  }

  function swim(S, dt) {
    const d = S.diver, b = S.beast, aware = weight(S, 'eel', 'world');
    for (const f of S.fish) {
      const a = d.yaw + [0.55, -0.62, 0.12][f.shoal], r = [8.5, 9.5, 12][f.shoal], cx = d.x - Math.sin(a) * r, cz = d.z - Math.cos(a) * r;
      const s = (S.schools ||= [])[f.shoal] ||= { x: cx, z: cz };
      if (f.k < 3) { s.x = ease(s.x, cx, 0.35, dt); s.z = ease(s.z, cz, 0.35, dt); if (Math.hypot(s.x - cx, s.z - cz) > 14) { s.x = cx; s.z = cz; } }
      f.a += dt * f.speed * (1 + f.fear * 3);
      const near = Math.hypot(b.x - s.x, b.z - s.z), scared = aware > 0.5 && near < 9 ? 1 : 0;
      f.fear = ease(f.fear, scared, scared ? 7 : 0.8, dt);
      const spread = f.r * (1 + f.fear * 4.5), x = s.x + Math.cos(f.a) * spread * 1.7, z = s.z + Math.sin(f.a) * spread, y = ground(x, z) + 1.0 + f.shoal * 0.55 + f.h * (1 + f.fear) + Math.sin(f.a * 2) * 0.12;
      f.yaw = Math.atan2(-(x - f.x), -(z - f.z)); f.x = x; f.y = y; f.z = z;
    }
  }

  // ---------------------------------------------------------------- where the player looks from
  function look(S, dt) {
    const d = S.diver, e = S.eye;
    e.yaw += wrap(d.yaw - e.yaw) * (1 - Math.exp(-2.4 * dt));
    let back = 3.7;
    const place = (k) => { const s = Math.sin(e.yaw), c = Math.cos(e.yaw); return [d.x + c * 0.95 + s * k, d.z - s * 0.95 + c * k]; };
    while (back > 1.6 && solid.some(([x, z, r]) => { const [px, pz] = place(back); return Math.hypot(px - x, pz - z) < r + 0.25; })) back -= 0.15;
    e.back = ease(e.back || 3.7, back, 6, dt);
    const [x, z] = place(e.back);
    e.x = x; e.z = z; e.y = Math.max(ground(x, z) + 0.7, d.y + 2.0);
  }

  // ---------------------------------------------------------------- what the player can tell at this moment
  function side(angle) { const a = Math.abs(angle); return a < 0.35 ? 'ahead' : a > 2.5 ? 'behind you' : angle > 0 ? 'to the left' : 'to the right'; }
  function tells(S) {
    const d = S.diver, b = S.beast, e = S.eye, out = {};
    const [bx, bz] = SITES[S.site], away = Math.hypot(bx - d.x, bz - d.z), metres = `${Math.round(away)} m`, way = wrap(Math.atan2(-(bx - d.x), -(bz - d.z)) - e.yaw), eel = wrap(b.angle - e.yaw), clear = (m) => Math.exp(-S.murk * m);
    const level = Math.round(S.air * 100), cells = Math.ceil(S.air * 5 - 0.001), seen = Math.cos(d.yaw - e.yaw);
    out.air = {
      screen: () => [`${level}%`, 1],
      lens: () => (S.air > 0.5 ? ['nothing yet', 0] : [S.air > 0.25 ? 'getting low' : 'very low', 0.5]),
      space: () => [`${Math.ceil(S.air * 10 - 0.001)} parts of 10`, 1],
      world: () => (S.silt > 0.62 ? ['hidden by the silt', 0] : seen < 0.35 ? ['the tank is turned away', 0] : [`${cells} light${cells === 1 ? '' : 's'} of 5`, 1]),
    }[S.place.air]();
    const line = nearest(S), rope = ropes[S.site], next = rope[Math.min(rope.length - 1, line.i + 4)], along = wrap(Math.atan2(-(next[0] - d.x), -(next[1] - d.z)) - e.yaw);
    out.way = {
      screen: () => [`${metres}, ${side(way)}`, 1],
      lens: () => [side(way), 0.5],
      space: () => [Math.abs(way) < 0.65 ? `${metres}, on the marker` : `${metres}, ${side(way)}`, 1],
      world: () => (S.hidden > 0.5 ? ['no light on the rope', 0] : line.d > 5 ? ['the rope is out of sight', 0] : clear(6.5) < 0.13 ? ['hidden by the silt', 0] : [`the rope runs ${side(along)}`, 0.5]),
    }[S.place.way]();
    const close = b.far < 22, visible = [0, 50, 110].some((k) => { const [x, y, z] = b.trail[k]; const up = Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z)); return Math.abs(wrap(Math.atan2(-(x - e.x), -(z - e.z)) - e.yaw)) < 0.68 && up > -0.5 && up < 0.32; });
    out.eel = {
      screen: () => (close ? [`${Math.round(b.far)} m, ${side(eel)}`, 1] : ['far off', 1]),
      lens: () => (b.far < 11.5 ? [`close, ${side(eel)}`, 0.5] : ['nothing yet', 0]),
      space: () => (visible ? [`${Math.round(b.far)} m, outlined`, 1] : ['out of the picture', 0]),
      world: () => (!visible ? ['nothing in sight', 0] : clear(b.far) < 0.08 ? ['hidden by the silt', 0] : [b.far < 11 ? 'the water glows, close' : 'a glow in the distance', 0.5]),
    }[S.place.eel]();
    return out;
  }

  // ---------------------------------------------------------------- the picture
  const SEA = `
    uniform float uTime, uMurk, uLampOn, uBellOn; uniform vec3 uLampAt, uLampDir, uTankAt, uTankTone, uBellAt, uFeet;
    uniform mat4 uLampView; uniform sampler2D uLampMap; uniform vec4 uWake[${WAKE}];
    const vec3 GLOW = vec3(0.10, 0.95, 0.72), WARM = vec3(1.0, 0.56, 0.20);
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float shaded(vec3 p, float bias) { vec4 q = uLampView * vec4(p, 1.0); vec3 s = q.xyz / q.w * 0.5 + 0.5;
      if (q.w < 0.1 || s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return 1.0; return step(s.z - bias / (q.w * q.w), texture2D(uLampMap, s.xy).r); }
    // The lamp of the helmet. Water takes the red out of it first.
    vec3 lamp(vec3 p, out vec3 to) { vec3 d = uLampAt - p; float r = length(d); to = d / r; float c = dot(-to, uLampDir);
      return vec3(1.0, 0.84, 0.58) * uLampOn * (smoothstep(0.82, 0.965, c) + 0.07 * smoothstep(0.45, 0.9, c)) * 12.0 / (1.9 + 0.13 * r * r) * exp(-r * (vec3(0.062, 0.022, 0.018) + uMurk * 0.35)); }
    float shafts(vec3 p) { vec2 q = p.xz + vec2(0.32, 0.18) * p.y; float n = noise(q * 0.42 + vec2(uTime * 0.07, 0.0)) * noise(q * 0.95 - vec2(0.0, uTime * 0.11)); return smoothstep(0.24, 0.62, n); }
    uniform float uDim, uStar, uSilt;
    vec3 deep(vec3 dir) { return mix(vec3(0.0016, 0.0085, 0.0175), vec3(0.0050, 0.034, 0.062), smoothstep(-0.25, 0.75, dir.y)) * uDim + vec3(0.030, 0.033, 0.024) * uSilt * uSilt * (0.4 + 0.6 * uDim); }
    float stirred(vec3 p, float size) { float s = 0.0; for (int i = 0; i < ${WAKE}; i++) { vec3 d = p - uWake[i].xyz; s += uWake[i].w * exp(-dot(d, d) * size); } return s; }`;
  const FACE = `
    attribute float more, light, kind; attribute vec3 paint;
    varying vec3 vAt, vNormal, vPaint, vOwn; varying float vLight, vKind, vStir;
    uniform float uSway;
    #ifdef EEL
      uniform vec3 uSpine[${SPINE}];
      vec3 bone(int i) { return uSpine[clamp(i, 0, ${SPINE - 1})]; }
    #endif`;
  const VERT = `${SEA} ${FACE}
    void main() {
      vec3 p = position, n = normal; mat4 m = modelMatrix; vec3 tint = vec3(1.0);
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      #ifdef USE_INSTANCING_COLOR
        tint = instanceColor;
      #endif
      vec4 w;
      #ifdef EEL
        float s = clamp(p.z / ${(11 / (SPINE - 1)).toFixed(5)}, 0.0, ${SPINE - 1}.0); int i = int(min(floor(s), ${SPINE - 2}.0)); float f = s - float(i);
        vec3 a = bone(i), b = bone(i + 1), back = normalize(mix(b - bone(i - 1), bone(i + 2) - a, f) + vec3(1e-5));
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), back)), up = cross(back, right);
        w = vec4(mix(a, b, f) + right * p.x + up * p.y + back * min(p.z, 0.0), 1.0);
        n = right * n.x + up * n.y + back * n.z;
      #else
        w = m * vec4(p, 1.0); n = mat3(m) * n;
        float swing = more * uSway; w.x += swing * 0.55 * sin(uTime * 0.9 + w.x * 0.5 + w.y * 0.5); w.z += swing * 0.40 * cos(uTime * 0.7 + w.z * 0.6 + w.y * 0.4);
      #endif
      vAt = w.xyz; vNormal = n; vPaint = paint * tint; vOwn = p; vLight = light; vKind = kind; vStir = stirred(w.xyz, 0.30);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `${SEA}
    varying vec3 vAt, vNormal, vPaint, vOwn; varying float vLight, vKind, vStir;
    uniform float uFlat, uCells, uWindows, uRope;
    void main() {
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 eye = vAt - cameraPosition; float far = length(eye); vec3 V = eye / far, N = normalize(vNormal); if (dot(N, V) > 0.0) N = -N;
      vec3 color = vPaint; float ao = vLight, metal = 0.0, shine = 0.25; vec3 own = vec3(0.0); float kind = floor(vKind + 0.5);
      #ifdef GROUND
        float ripple = noise(vAt.xz * vec2(1.3, 5.2) + noise(vAt.xz * 0.7) * 3.0), grit = noise(vAt.xz * 21.0), low = noise(vAt.xz * 0.5);
        color *= (0.70 + 0.35 * ripple + 0.25 * grit) * (0.72 + 0.5 * low);
        N = normalize(N + vec3((noise(vAt.xz * vec2(1.3, 5.2) + 0.20) - ripple) * 0.4, 0.0, (noise(vAt.xz * vec2(1.3, 5.2) + vec2(0.0, 0.35) + noise(vAt.xz * 0.7) * 3.0) - ripple) * 0.9) * exp(-far * 0.06));
        ao *= 1.0 - 0.72 * exp(-dot(vAt.xz - uFeet.xz, vAt.xz - uFeet.xz) * 4.0);
        shine = 0.10;
      #endif
      #ifdef ROCK
        float grain = noise(vAt.xz * 3.1 + vAt.y * 2.3) * 0.6 + noise(vAt.xy * 9.0 + vAt.z * 5.0) * 0.4, moss = smoothstep(0.35, 0.95, N.y + grain * 0.5 - 0.15);
        color *= vec3(0.62, 0.60, 0.60) * (0.50 + 0.85 * grain) * (0.62 + 0.72 * noise(vec2(vAt.y * 4.5 + noise(vAt.xz * 0.9) * 3.0, 0.5))); color = mix(color, color * vec3(0.55, 0.95, 0.72) + vec3(0.02, 0.05, 0.03), moss * 0.7);
        color = mix(color, vec3(0.42, 0.10, 0.12), smoothstep(0.66, 0.74, noise(vAt.yz * 1.9 + vAt.x)) * 0.55);
        N = normalize(N + (vec3(noise(vAt.yz * 7.0), noise(vAt.xz * 7.0), noise(vAt.xy * 7.0)) - 0.5) * 1.0);
      #endif
      if (kind == 1.0) { metal = 0.75; shine = 1.0; }
      else if (kind == 2.0) { shine = 1.6; }
      else if (kind == 3.0) own = WARM * vec3(1.0, 1.05, 1.1) * uWindows * (0.75 + 0.25 * noise(vOwn.xy * 3.0 + uTime * 0.6));
      else if (kind == 4.0) own = vec3(1.0, 0.86, 0.62) * uWindows;
      else if (kind == 5.0) shine = 0.4;
      else if (kind == 6.0) own = color * 0.22;
      else if (kind == 7.0) { own = vec3(0.75, 1.0, 0.62) * 1.1; shine = 1.5; }
      else if (kind >= 10.0) { float on = step(kind - 9.5, uCells); on *= 1.0 - smoothstep(0.50, 0.72, uSilt); own = uTankTone * on * 1.25; color = mix(vec3(0.03, 0.05, 0.06), uTankTone * 0.4, on); shine = 1.0; }

      vec3 L, light = mix(vec3(0.0040, 0.0105, 0.0185), vec3(0.021, 0.078, 0.125), N.y * 0.5 + 0.5) * ao * uDim, glint = vec3(0.0);
      light += vec3(0.026, 0.105, 0.150) * shafts(vAt) * max(N.y, 0.0) * ao * uDim;
      // A soft light on the diver and the eel only, so that they keep their colors in the dark.
      light += vec3(0.34, 0.30, 0.27) * uStar * pow(max(dot(N, normalize(vec3(-V.x, 0.9, -V.z) + vec3(V.z, 0.0, -V.x) * 0.55)), 0.0), 1.4) * ao * (0.35 + 0.65 * uDim);
      vec3 beam = lamp(vAt, L) * shaded(vAt, 0.35); float nl = max(dot(N, L), 0.0);
      light += beam * nl * mix(1.0, ao, 0.6); glint += beam * pow(max(dot(N, normalize(L - V)), 0.0), 42.0) * shine;
      vec3 q = uTankAt - vAt; float d2 = dot(q, q); light += uTankTone * max(dot(N, q) / sqrt(d2) * 0.6 + 0.4, 0.0) * 0.17 / (0.12 + d2 * 1.6) * ao;
      q = uBellAt + vec3(0.0, 2.2, 0.0) - vAt; d2 = dot(q, q); float hang = max(dot(N, normalize(q)) * 0.7 + 0.3, 0.0);
      light += WARM * uBellOn * hang * 7.0 / (1.0 + d2 * 0.42) * ao; glint += WARM * uBellOn * 3.0 / (1.0 + d2 * 0.42) * pow(max(dot(N, normalize(normalize(q) - V)), 0.0), 24.0) * shine;
      light += GLOW * vStir * 0.62 * ao;
      float rim = pow(1.0 - max(dot(N, -V), 0.0), 3.0);
      vec3 c = color * light * (1.0 - metal * 0.45) + mix(vec3(0.05), color, metal) * glint * 1.4 + vec3(0.012, 0.050, 0.078) * rim * (0.35 + metal) * ao * uDim;
      #ifdef ROPE
        c = c * (0.12 + 0.88 * uLampOn) + color * uRope * beam * 0.55;
        if (uRope < 0.02) discard;
      #endif
      float T = exp(-far * uMurk); c = c * T * exp(-far * vec3(0.030, 0.006, 0.004)) + deep(V) * (1.0 - T) + own * T;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const SPECK = `${SEA}
    attribute vec3 seed; varying vec3 vColor; varying float vSoft; uniform vec3 uAround; uniform float uStir, uGrain;
    void main() {
      vec3 box = seed.z < 0.45 ? vec3(26.0, 9.0, 26.0) : vec3(17.0, 6.0, 17.0), p = vec3(seed.xy, fract(seed.z * 17.0)) * box; p += vec3(uTime * 0.10, -uTime * 0.045, uTime * 0.06) + 0.25 * sin(uTime * 0.4 + seed.zxy * 40.0);
      p = uAround + mod(p - uAround + box * 0.5, box) - box * 0.5; p.y = max(p.y, 0.0);
      vec3 L; float far = distance(p, cameraPosition), T = exp(-far * uMurk);
      float s = stirred(p, 0.42) * uStir * pow(0.5 + 0.5 * sin(uTime * 5.0 + seed.x * 900.0), 2.0) * 1.6;
      vColor = (lamp(p, L) * shaded(p, 0.0) * 0.16 + vec3(0.006, 0.022, 0.028) + uBellOn * WARM * 0.5 / (1.0 + dot(p - uBellAt, p - uBellAt) * 0.4)) * T + mix(GLOW, vec3(0.5, 1.0, 0.95), fract(seed.y * 9.0) * 0.6) * s * 3.2 * T;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_PointSize = clamp(uGrain * (0.5 + seed.y + s * 1.4) / far, 1.0, 3.0); vSoft = smoothstep(0.35, 1.2, far);
    }`;
  const AIR = `${SEA}
    uniform sampler2D uColor, uDepth; uniform mat4 uUnproject; uniform vec3 uEye; uniform float uSteps; varying vec2 vUv;
    const float BAYER[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    // Light from one point, scattered to the eye along the ray up to distance far.
    float halo(vec3 dir, float far, vec3 p, float size) { vec3 q = uEye - p; float b = dot(q, dir), s = 1.0 / sqrt(dot(q, q) + size - b * b); return s * (atan((far + b) * s) - atan(b * s)); }
    void main() {
      float z = texture2D(uDepth, vUv).r;
      vec4 q = uUnproject * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 ray = q.xyz / q.w - uEye; float far = length(ray); vec3 dir = ray / far;
      ivec2 i = ivec2(gl_FragCoord.xy) & 3; float grid = (BAYER[i.y * 4 + i.x] + 0.5) / 16.0, end = min(far, 24.0), dt = end / uSteps; vec3 sum = vec3(0.0), L;
      for (float k = 0.0; k < 24.0; k++) { if (k >= uSteps) break; float t = (k + grid) * dt; vec3 p = uEye + dir * t; vec3 b = lamp(p, L); float T = exp(-t * uMurk);
        if (b.g > 0.002) sum += b * smoothstep(0.0, 2.6, distance(p, uLampAt)) * shaded(p, 0.0) * (0.55 + 0.9 * noise(p.xz * 1.6 + vec2(uTime * 0.2, p.y * 1.7))) * T * (0.0035 + uMurk * 0.070) * dt;
        sum += vec3(0.0050, 0.026, 0.042) * shafts(p) * smoothstep(-1.0, 6.0, p.y) * T * dt * 0.62 * uDim; }
      sum += uTankTone * halo(dir, far, uTankAt, 0.05) * 0.007 * (0.6 + uMurk * 2.2);
      float away = distance(uEye, uBellAt); sum += WARM * uBellOn * halo(dir, far, uBellAt + vec3(0.0, 2.4, 0.0), 0.7) * (0.10 + uMurk * 0.9) * exp(-away * uMurk * 0.75);
      for (int k = 0; k < ${WAKE}; k += 2) sum += GLOW * uWake[k].w * halo(dir, far, uWake[k].xyz, 0.5) * 0.030 * exp(-distance(uEye, uWake[k].xyz) * uMurk * 0.8);
      gl_FragColor = vec4(sum, far);
    }`;
  // The water is drawn at half size with a dither pattern. Averaging one tile of the pattern hides it, and the distance
  // in alpha keeps the average from crossing the edge of the diver.
  const CALM = `uniform sampler2D uWater; varying vec2 vUv;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy), last = textureSize(uWater, 0) - 1; float far = texelFetch(uWater, at, 0).a; vec4 sum = vec4(0.0);
      for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec4 w = texelFetch(uWater, clamp(at + ivec2(x, y), ivec2(0), last), 0); sum += vec4(w.rgb, 1.0) / (0.05 + abs(w.a - far) / far); }
      gl_FragColor = vec4(sum.rgb / sum.w, far);
    }`;
  const JOIN = `${SEA}
    uniform sampler2D uColor, uDepth, uWater; uniform mat4 uUnproject; uniform vec3 uEye; uniform float uFade; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(uColor, vUv).rgb; float z = texture2D(uDepth, vUv).r; vec4 q = uUnproject * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 ray = q.xyz / q.w - uEye; float far = length(ray);
      if (z > 0.9999) c += deep(ray / far);
      vec2 p = vUv * vec2(textureSize(uWater, 0)) - 0.5, f = fract(p); ivec2 at = ivec2(floor(p)), last = textureSize(uWater, 0) - 1; vec4 sum = vec4(0.0);
      for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec4 w = texelFetch(uWater, clamp(at + ivec2(x, y), ivec2(0), last), 0); sum += vec4(w.rgb, 1.0) * mix(1.0 - f.x, f.x, float(x)) * mix(1.0 - f.y, f.y, float(y)) / (0.02 + abs(w.a - far) / far); }
      gl_FragColor = vec4((c + sum.rgb / sum.w) * uFade, 1.0);
    }`;
  const FULL = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const BLUR = `uniform sampler2D uColor; uniform vec2 uStep; uniform float uCut; varying vec2 vUv;
    void main() { vec3 c = vec3(0.0); float w[5] = float[5](0.227, 0.194, 0.121, 0.054, 0.016);
      for (int i = -4; i <= 4; i++) c += min(max(texture2D(uColor, vUv + uStep * float(i)).rgb - uCut, 0.0), 3.0) * w[i < 0 ? -i : i]; gl_FragColor = vec4(c, 1.0); }`;
  const LAST = `uniform sampler2D uColor, uBloom; varying vec2 vUv; const vec2 SIZE = vec2(${PW}.0, ${PH}.0);
    void main() {
      vec2 p = vUv * SIZE, seam = floor(p + 0.5), uv = (seam + clamp((p - seam) / fwidth(p), -0.5, 0.5)) / SIZE;
      vec3 c = texture2D(uColor, uv).rgb + texture2D(uBloom, vUv).rgb * 0.75;
      c *= 1.45; c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.25); vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * 0.55;
      gl_FragColor = vec4(c, 1.0); }`;
  // The sheet of glass between the player and the game. Meta effects are drawn on it.
  const GLASS = `uniform float uTime, uAir, uOut, uShow; uniform vec3 uLens; uniform vec2 uWaySide, uEelSide; uniform sampler2D uHud; varying vec2 vUv;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float drops(vec2 p) { vec2 id = floor(p), off = vec2(hash(id), hash(id + 7.0)) * 0.56 - 0.28; float r = 0.10 + 0.22 * hash(id + 3.0), d = length(fract(p) - 0.5 - off); return step(0.5, hash(id + 11.0)) * smoothstep(r, r - 0.04, d) * (0.35 + 0.65 * smoothstep(r * 0.4, r, d)); }
    float ridge(vec2 p) { return 1.0 - abs(noise(p) * 2.0 - 1.0); }
    void main() {
      vec2 p = vUv * 2.0 - 1.0, wide = p * vec2(1.7778, 1.0); vec3 c = vec3(0.0); float a = 0.0, round = length(p * vec2(0.92, 0.88)) + 0.10 * (noise(wide * 3.0) - 0.5);
      // air: the view narrows, with every heartbeat a little more
      float beat = pow(0.5 + 0.5 * sin(uTime * mix(9.0, 4.0, uAir)), 6.0) * 0.06, low = 1.0 - smoothstep(0.02, 0.62, uAir), open = mix(1.32, 0.16, low) - beat * low;
      float cloud = noise(wide * 2.2 + uTime * 0.08) * 0.65 + noise(wide * 6.0 - uTime * 0.05) * 0.35;
      a = smoothstep(open, open + 0.62, round + (cloud - 0.5) * 0.42) * uLens.x * 0.98; c += vec3(0.10, 0.012, 0.016) * a * beat * 9.0;
      // way: warm light catches drops on that side of the lens
      vec2 dir = normalize(p + 1e-4); float at = smoothstep(0.05, 1.0, dot(dir, uWaySide)) * smoothstep(0.42, 1.10, length(p * vec2(0.95, 0.95)));
      float drop = max(drops(wide * 3.1), drops(wide * 5.7 + 9.0) * 0.8);
      c += vec3(1.0, 0.68, 0.24) * at * (0.50 + 0.55 * drop) * uLens.y;
      // eel: red bleeds in from its side
      float near = smoothstep(-0.05, 0.85, dot(dir, uEelSide)) * uLens.z, blot = noise(wide * 2.6) * 0.55 + noise(wide * 6.3 + 4.0) * 0.30 + noise(wide * 15.0) * 0.15, reach = length(p * vec2(0.95, 0.95)) + 0.42 * (blot - 0.5) + 0.05 * sin(uTime * 7.0) * uLens.z;
      float red = near * smoothstep(0.62, 0.98, reach), edge = near * smoothstep(0.60, 0.68, reach) * smoothstep(0.84, 0.70, reach);
      c = c * (1.0 - red * 0.8) + vec3(0.40, 0.012, 0.016) * red + vec3(0.42, 0.05, 0.04) * edge; a = max(a, red * 0.86);
      if (uOut > 0.001) {
        vec4 h = texture2D(uHud, vUv); c = c * (1.0 - h.a) + h.rgb; a = a + h.a * (1.0 - a);
        float gleam = smoothstep(0.10, 0.0, abs(fract((vUv.x + vUv.y * 0.55) * 0.9 + 0.12) - 0.5) - 0.06) * 0.05, line = 1.0 - smoothstep(0.5, 1.0, min(min(vUv.x, 1.0 - vUv.x) * 1.7778, min(vUv.y, 1.0 - vUv.y)) / 0.010);
        c += (vec3(0.45, 0.85, 1.0) * (0.070 + gleam * 1.8) + vec3(0.9, 0.97, 1.0) * line * 0.9) * uOut; a = max(a, max(0.10, line * 0.9) * uOut);
      }
      gl_FragColor = vec4(c, a) * uShow; }`;
  const RING = `uniform float uAir, uShow; uniform vec3 uTone; uniform sampler2D uDepth; uniform vec2 uSize, uClip; varying vec2 vRing;
    float metres(float z) { return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x)); }
    void main() { float turn = fract(atan(vRing.x, -vRing.y) / 6.28318 + 1.0), part = turn * 10.0, gap = smoothstep(0.04, 0.07, min(fract(part), 1.0 - fract(part)));
      if (metres(texture2D(uDepth, gl_FragCoord.xy / uSize).r) < metres(gl_FragCoord.z) - 0.10) discard;
      float on = step(part, ceil(uAir * 10.0 - 0.01)); gl_FragColor = vec4(mix(vec3(0.75, 0.9, 1.0) * 0.25, uTone, on), 1.0) * gap * mix(0.45, 0.95, on) * uShow; }`;
  const OUTLINE = 'varying vec3 vAt, vNormal; uniform float uShow; void main() { float f = abs(dot(normalize(vNormal), normalize(vAt - cameraPosition))); float rim = pow(1.0 - f, 1.6); gl_FragColor = vec4(vec3(1.0, 0.30, 0.24) * (0.10 + rim * 0.95), 0.16 + 0.5 * rim) * uShow; }';

  // ---------------------------------------------------------------- loading
  let art = null, asked = false;
  function load() {
    if (asked) return;
    asked = true;
    const loading = Promise.all([fetch(at('dive.json')).then((r) => r.json()), fetch(at('dive.bin')).then((r) => r.arrayBuffer())]).then(([info, raw]) => {
      const n = info.vertices, place = new Int16Array(raw, 0, n * 4), turn = new Int8Array(raw, n * 8, n * 4), paint = new Uint8Array(raw, n * 12, n * 4), index = new Uint16Array(raw, n * 16, info.indices);
      const linear = Float32Array.from({ length: 256 }, (_, k) => (k / 255) ** 2.2), parts = {};
      for (const [name, g] of Object.entries(info.parts)) {
        const geo = new T.BufferGeometry(), make = (size, fill) => { const data = new Float32Array(g.vertices * size); for (let i = 0; i < g.vertices; i++) for (let k = 0; k < size; k++) data[i * size + k] = fill((g.first + i) * 4, k); return new T.BufferAttribute(data, size); };
        geo.setAttribute('position', make(3, (i, k) => (place[i + k] / 32767) * info.scale * g.size)); geo.setAttribute('more', make(1, (i) => (place[i + 3] / 32767) * info.scale));
        geo.setAttribute('normal', make(3, (i, k) => turn[i + k] / 127)); geo.setAttribute('light', make(1, (i) => turn[i + 3] / 127));
        geo.setAttribute('paint', make(3, (i, k) => linear[paint[i + k]])); geo.setAttribute('kind', make(1, (i) => paint[i + 3]));
        geo.setIndex(new T.BufferAttribute(index.slice(g.start, g.start + g.count), 1));
        parts[name] = { geo, joint: g.joint };
      }
      art = parts;
    }).catch((error) => console.error('dive', error));
    window.Demo.art?.wait('dive', loading);
  }

  // The copy of three.js on this site leaves out points and custom blending, so these two are written out.
  const ONE = 201, ONE_MINUS_ALPHA = 205, CUSTOM = 5;
  const ADD = { blending: CUSTOM, blendSrc: ONE, blendDst: ONE }, COVER = { blending: CUSTOM, blendSrc: ONE, blendDst: ONE_MINUS_ALPHA };
  const dots = (geometry, material) => Object.assign(new T.Object3D(), { isPoints: true, type: 'Points', geometry, material });
  const solidOf = (position, index) => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(position, 3)); geo.setIndex(index); geo.computeVertexNormals(); return geo; };
  // A round cord through points.
  function pipe(points, radius, steps = 6, fine = 5) {
    const at = (i) => points[clamp(i, 0, points.length - 1)], line = [], position = [], index = [];
    for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < fine; k++) {
      const u = k / fine, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      line.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3)));
    }
    line.push(at(points.length - 1));
    line.forEach(([x, y, z], i) => {
      const [ax, , az] = line[Math.max(0, i - 1)], [bx, , bz] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1;
      for (let k = 0; k < steps; k++) { const a = (k / steps) * 6.2832, side = Math.cos(a) * radius; position.push(x - ((bz - az) / l) * side, y + Math.sin(a) * radius, z + ((bx - ax) / l) * side); if (i < line.length - 1) { const p = i * steps + k, q = i * steps + ((k + 1) % steps); index.push(p, q, q + steps, p, q + steps, p + steps); } }
    });
    return solidOf(position, index);
  }

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null;
  function build() {
    const sea = {
      uTime: { value: 0 }, uMurk: { value: 0.05 }, uLampOn: { value: 1 }, uLampAt: { value: new T.Vector3() }, uLampDir: { value: new T.Vector3(0, 0, -1) }, uLampView: { value: new T.Matrix4() }, uLampMap: { value: null },
      uTankAt: { value: new T.Vector3() }, uTankTone: { value: new T.Vector3() }, uBellAt: { value: new T.Vector3() }, uBellOn: { value: 1 }, uFeet: { value: new T.Vector3() }, uWake: { value: new Float32Array(WAKE * 4) },
      uFlat: { value: 0 }, uDim: { value: 1 }, uStar: { value: 0 }, uSilt: { value: 0 }, uCells: { value: 5 }, uSway: { value: 1 }, uWindows: { value: 1.6 }, uRope: { value: 0 }, uSpine: { value: Array.from({ length: SPINE }, () => new T.Vector3()) },
    };
    const skin = (defines = {}, more = {}) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines, uniforms: { ...sea, ...more }, side: T.DoubleSide });
    const world = new T.Scene(), plain = skin(), star = skin({}, { uStar: { value: 1 } }), rock = skin({ ROCK: 1 }), rope = skin({ ROPE: 1 });
    const mesh = (name, material, parent) => { const m = new T.Mesh(art[name].geo, material); m.frustumCulled = false; parent.add(m); return m; };
    const attributes = (geo, paint, kind = 0) => {
      const n = geo.attributes.position.count, color = new T.Color(paint), fill = (size, f) => { const a = new Float32Array(n * size); for (let i = 0; i < n * size; i++) a[i] = f(i); return new T.BufferAttribute(a, size); };
      geo.setAttribute('more', fill(1, () => 0)); geo.setAttribute('light', fill(1, () => 1)); geo.setAttribute('kind', fill(1, () => kind)); geo.setAttribute('paint', fill(3, (i) => [color.r, color.g, color.b][i % 3])); return geo;
    };
    // sea floor, darker at the foot of every rock
    const floor = attributes(new T.PlaneGeometry(112, 112, 168, 168).rotateX(-Math.PI / 2), '#b9a98c'), spot = floor.attributes.position, shade = floor.attributes.light;
    for (let i = 0; i < spot.count; i++) {
      const x = spot.getX(i), z = spot.getZ(i); spot.setY(i, ground(x, z));
      let l = 1; for (const [rx, rz, r] of solid) { const d = Math.hypot(x - rx, z - rz) - r; if (d < 1.6) l = Math.min(l, 0.35 + 0.65 * smooth(-0.3, 1.6, d)); } shade.setX(i, l);
    }
    floor.computeVertexNormals();
    const bed = new T.Mesh(floor, skin({ GROUND: 1 })); bed.frustumCulled = false; world.add(bed);
    // rocks and what grows on them
    const dummy = new T.Object3D(), tint = new T.Color(), byPart = {};
    things.forEach((t) => (byPart[t[0]] ||= []).push(t));
    for (const [name, list] of Object.entries(byPart)) {
      const many = new T.InstancedMesh(art[name].geo, REACH[name] || name === 'arch' ? rock : plain, list.length);
      list.forEach(([, x, z, size, turn, tone], i) => { dummy.position.set(x, ground(x, z) - 0.05, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(size); dummy.updateMatrix(); many.setMatrixAt(i, dummy.matrix); many.setColorAt(i, tint.setRGB(tone, tone * (0.92 + 0.16 * U.hash(i, 5)), tone)); });
      many.frustumCulled = false; world.add(many);
    }
    // ropes on pegs, one for every place the bell can be
    const lines = ropes.map((path) => {
      const group = new T.Group(), cord = new T.Mesh(attributes(pipe(path.map(([x, z], i) => [x, ground(x, z) + (i % 4 ? 0.20 : 0.42), z]), 0.034), '#ffe9a0', 5), rope); cord.frustumCulled = false; group.add(cord);
      const pegs = path.filter((_, i) => i % 4 === 0), pole = new T.InstancedMesh(attributes(new T.CylinderGeometry(0.03, 0.04, 0.62, 6), '#7d8792', 1), rope, pegs.length);
      // a flag on every peg points to the bell
      const flag = new T.InstancedMesh(attributes(solidOf([-0.17, 0.09, 0, 0.06, 0.09, 0, 0.20, 0, 0, 0.06, -0.09, 0, -0.17, -0.09, 0], [0, 1, 4, 1, 3, 4, 1, 2, 3]), '#ffc02e', 5), rope, pegs.length);
      pegs.forEach(([x, z], i) => {
        const y = ground(x, z), [nx, nz] = path[Math.min(path.length - 1, i * 4 + 1)], [px, pz] = path[Math.max(0, i * 4 - 1)];
        dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.position.set(x, y + 0.20, z); dummy.updateMatrix(); pole.setMatrixAt(i, dummy.matrix);
        dummy.position.set(x, y + 0.60, z); dummy.rotation.set(0, Math.atan2(-(nz - pz), nx - px), 0); dummy.updateMatrix(); flag.setMatrixAt(i, dummy.matrix);
      });
      pole.frustumCulled = flag.frustumCulled = false; group.add(pole, flag); group.visible = false; world.add(group); return group;
    });
    const bell = mesh('bell', plain, world);
    // the diver
    const root = new T.Group(), joint = (name) => new T.Vector3(...art[name].joint), limb = {};
    const hang = (name, parent, from) => { const g = new T.Group(); g.position.copy(joint(name)); if (from) g.position.sub(joint(from)); mesh(name, star, g); parent.add(g); return g; };
    limb.torso = hang('torso', root); limb.head = hang('head', limb.torso, 'torso');
    for (const s of [1, -1]) {
      const arm = new T.Group(), leg = new T.Group(); arm.scale.x = leg.scale.x = s; limb.torso.add(arm); root.add(leg);
      const upper = hang('upper', arm, 'torso'), fore = hang('fore', upper, 'upper'), thigh = hang('thigh', leg), shin = hang('shin', thigh, 'thigh');
      limb[s] = { upper, fore, thigh, shin };
    }
    world.add(root);
    const tank = new T.Object3D(); tank.position.set(0, 0.24, 0.55); limb.torso.add(tank);
    const lens = new T.Object3D(); lens.position.set(0.105, 0.485, -0.22); limb.head.add(lens);
    const eel = mesh('eel', skin({ EEL: 1 }, { uStar: { value: 0.35 } }), world);
    // fish, bubbles, and everything that drifts
    const body = solidOf([0, 0, -0.17, 0, 0.055, -0.03, 0.028, 0, -0.03, 0, -0.055, -0.03, -0.028, 0, -0.03, 0, 0, 0.10, 0, 0.065, 0.19, 0, -0.065, 0.19], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4, 5, 6, 7]);
    const fish = new T.InstancedMesh(attributes(body, '#cfe6ea', 1), plain, 48); fish.frustumCulled = false; world.add(fish);
    const count = GL.isSoftwareRenderer() ? 1500 : 7000, r = U.rng(8), seeds = new Float32Array(count * 3).map(() => r()), drift = new T.BufferGeometry();
    drift.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3)); drift.setAttribute('seed', new T.BufferAttribute(seeds, 3));
    const speck = dots(drift, new T.ShaderMaterial({ vertexShader: SPECK, fragmentShader: 'varying vec3 vColor; varying float vSoft; void main() { gl_FragColor = vec4(vColor * vSoft, 1.0); }', uniforms: { ...sea, uAround: { value: new T.Vector3() }, uStir: { value: 0 }, uGrain: { value: 9 } }, transparent: true, depthWrite: false, ...ADD }));
    speck.frustumCulled = false; speck.renderOrder = 4; world.add(speck);
    const air = new T.BufferGeometry(); air.setAttribute('position', new T.BufferAttribute(new Float32Array(70 * 3), 3)); air.setAttribute('size', new T.BufferAttribute(new Float32Array(70), 1));
    const bubbles = dots(air, new T.ShaderMaterial({
      vertexShader: `${SEA} attribute float size; varying vec3 vColor; void main() { vec3 L; vColor = lamp(position, L) * 0.10 + uTankTone * 0.10 / (0.3 + dot(position - uTankAt, position - uTankAt)) + vec3(0.03, 0.12, 0.15); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_PointSize = clamp(size * 24.0 / gl_Position.w, 1.0, 9.0); }`,
      fragmentShader: 'varying vec3 vColor; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; gl_FragColor = vec4(vColor * (0.25 + 1.5 * smoothstep(0.45, 0.95, r) + 2.5 * smoothstep(0.35, 0.1, length(p + vec2(0.35, 0.35)))), 1.0); }',
      uniforms: sea, transparent: true, depthWrite: false, ...ADD }));
    bubbles.frustumCulled = false; bubbles.renderOrder = 5; world.add(bubbles);

    // what is drawn on top, at full size
    const premultiplied = { transparent: true, depthTest: false, depthWrite: false, ...COVER, side: T.DoubleSide };
    const over = new T.Scene(), sheet = document.createElement('canvas'); sheet.width = 960; sheet.height = 540;
    const hud = new T.CanvasTexture(sheet); hud.premultiplyAlpha = true; hud.generateMipmaps = false; hud.minFilter = T.LinearFilter;
    const tall = 2 * PANE * Math.tan((FOV * Math.PI) / 360);
    const pane = new T.Mesh(new T.PlaneGeometry((tall * 16) / 9, tall), new T.ShaderMaterial({ ...premultiplied, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: GLASS,
      uniforms: { uTime: sea.uTime, uAir: { value: 1 }, uOut: { value: 0 }, uShow: { value: 1 }, uLens: { value: new T.Vector3() }, uWaySide: { value: new T.Vector2(0, 1) }, uEelSide: { value: new T.Vector2(1, 0) }, uHud: { value: hud } } }));
    pane.frustumCulled = false; pane.renderOrder = 9;
    const ring = new T.Mesh(new T.RingGeometry(0.78, 0.91, 72).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...premultiplied, vertexShader: 'varying vec2 vRing; void main() { vRing = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: RING,
      uniforms: { uAir: { value: 1 }, uShow: { value: 0 }, uTone: { value: new T.Vector3() }, uDepth: { value: null }, uSize: { value: new T.Vector2() }, uClip: { value: new T.Vector2(0.1, 90) } } }));
    ring.frustumCulled = false;
    const outline = new T.Mesh(art.eel.geo, new T.ShaderMaterial({ ...premultiplied, vertexShader: VERT, fragmentShader: OUTLINE, defines: { EEL: 1 }, uniforms: { ...sea, uShow: { value: 0 } }, side: T.FrontSide }));
    outline.frustumCulled = false; over.add(outline, ring, pane);

    // render targets and passes
    const target = (w, h, depth) => { const t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: !!depth }); if (depth) { t.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = T.NearestFilter; } return t; };
    const first = target(PW, PH, true), lit = target(PW, PH), water = target(PW / 2, PH / 2), calm = target(PW / 2, PH / 2), small = [target(PW / 4, 68), target(PW / 4, 68)], shadow = target(640, 640, true);
    sea.uLampMap.value = shadow.depthTexture; ring.material.uniforms.uDepth.value = first.depthTexture;
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null), flat = new T.Scene(), still = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
    const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const from = { uDepth: { value: first.depthTexture }, uUnproject: { value: new T.Matrix4() }, uEye: { value: new T.Vector3() } };
    const passes = {
      join: pass(JOIN, { ...sea, ...from, uColor: { value: first.texture }, uWater: { value: calm.texture }, uFade: { value: 1 } }), calm: pass(CALM, { uWater: { value: water.texture } }),
      air: pass(AIR, { ...sea, ...from, uSteps: { value: 20 } }),
      wide: pass(BLUR, { uColor: { value: lit.texture }, uStep: { value: new T.Vector2(4 / PW, 0) }, uCut: { value: 0.42 } }), high: pass(BLUR, { uColor: { value: small[0].texture }, uStep: { value: new T.Vector2(0, 4 / PH) }, uCut: { value: 0 } }),
      last: pass(LAST, { uColor: { value: lit.texture }, uBloom: { value: small[1].texture } }),
    };
    const camera = () => new T.PerspectiveCamera(FOV, 16 / 9, 0.1, 90);
    return { sea, world, over, lines, bell, root, limb, tank, lens, eel, fish, bubbles, speck, pane, ring, outline, sheet, hud, targets: { first, lit, water, calm, small, shadow }, from, quad, flat, still, passes, game: camera(), view: camera(), torch: new T.PerspectiveCamera(74, 1, 0.25, 40), dummy, tall };
  }

  // ---------------------------------------------------------------- one frame
  const v = (n = 3) => (T ? (n === 3 ? new T.Vector3() : new T.Quaternion()) : null), v1 = v(), v2 = v(), v3 = v(), q1 = v(4);
  const airTone = (air) => (air > 0.5 ? [0.16, 0.95, 0.80] : air > 0.25 ? [1.0, 0.68, 0.14] : [1.0, 0.16, 0.10]);
  function pose(G, S) {
    const d = S.diver, b = S.beast, { sea, limb } = G, a = clamp(S.pace * 1.4, 0, 1), f = S.stride, crouch = S.hidden * 0.5;
    sea.uTime.value = S.t; sea.uMurk.value = S.murk; sea.uDim.value = 1 - 0.62 * S.hidden; sea.uSilt.value = S.silt || 0;
    G.root.position.set(d.x, d.y + 0.045 * Math.abs(Math.sin(f)) * a - crouch * 0.20, d.z); G.root.rotation.set(0, d.yaw, 0);
    limb.torso.rotation.set(-0.07 - 0.10 * a - crouch * 0.35, 0.05 * Math.sin(f) * a, 0.035 * Math.sin(f) * a); limb.torso.scale.setScalar(1 + 0.006 * Math.sin(S.breath * 6.28));
    limb.head.rotation.set(0.04 + 0.08 * a + crouch * 0.2, d.look + 0.05 * Math.sin(S.t * 0.7), 0);
    for (const s of [1, -1]) {
      const l = limb[s], w = f + (s > 0 ? 0 : Math.PI);
      l.thigh.rotation.x = 0.62 * Math.sin(w) * a + 0.05 + crouch * 0.95; l.shin.rotation.x = -(0.15 + 0.75 * Math.max(0, Math.sin(w + 1.9))) * a - 0.06 - crouch * 1.45;
      l.upper.rotation.set(-0.42 * Math.sin(w) * a + 0.16 + crouch * 0.4, 0, 0.16 + 0.03 * Math.sin(S.t * 1.3)); l.fore.rotation.x = 0.55 + 0.20 * a + crouch * 0.5;
    }
    G.root.updateMatrixWorld(true);
    // light
    const world = weight(S, 'air', 'world'), tone = airTone(S.air), alarm = S.air < 0.25 ? 0.55 + 0.45 * Math.sin(S.t * 9) : 1;
    sea.uCells.value = world > 0.02 ? Math.ceil(S.air * 5 - 0.001) : 0; sea.uTankTone.value.set(...tone).multiplyScalar(world * alarm); G.tank.getWorldPosition(sea.uTankAt.value);
    G.lens.getWorldPosition(sea.uLampAt.value); G.limb.head.getWorldQuaternion(q1); sea.uLampDir.value.set(0, -0.10, -1).applyQuaternion(q1).normalize();
    sea.uLampOn.value = (1 - S.hidden) * (S.over && !S.home ? Math.max(0, 1 - S.over) : 1) * (S.hurt > 0.7 && Math.sin(S.t * 70) > 0 ? 0.3 : 1); sea.uFeet.value.set(d.x, d.y, d.z);
    G.torch.position.copy(sea.uLampAt.value); G.torch.lookAt(v1.copy(sea.uLampAt.value).add(sea.uLampDir.value)); G.torch.updateMatrixWorld(); sea.uLampView.value.multiplyMatrices(G.torch.projectionMatrix, G.torch.matrixWorldInverse);
    const [bx, bz] = SITES[S.site]; G.bell.position.set(bx, ground(bx, bz), bz); G.bell.rotation.y = Math.atan2(bx, bz) + Math.PI; sea.uBellAt.value.copy(G.bell.position);
    // eel and its wake
    const spine = sea.uSpine.value, side = Math.hypot(b.dx, b.dz) || 1;
    for (let i = 0; i < SPINE; i++) { const s = (i * 110) / (SPINE - 1), [x, y, z] = b.trail[Math.min(269, Math.round(s))], sway = 0.42 * (i / SPINE) * Math.sin(i * 0.42 - S.t * 5.5); spine[i].set(x + (b.dz / side) * sway, y, z - (b.dx / side) * sway); }
    const stir = weight(S, 'eel', 'world');
    for (let k = 0; k < WAKE; k++) sea.uWake.value.set([...b.trail[Math.min(269, 6 + k * 23)], stir * (1 - k / WAKE) ** 1.1], k * 4);
    G.speck.material.uniforms.uStir.value = stir; G.speck.material.uniforms.uAround.value.set(d.x - Math.sin(d.yaw) * 4, d.y + 3.2, d.z - Math.cos(d.yaw) * 4);
    // rope
    sea.uRope.value = weight(S, 'way', 'world'); G.lines.forEach((l, i) => { l.visible = i === S.site && sea.uRope.value > 0.02; });
    const { dummy } = G;
    S.fish.forEach((f, i) => { dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(0, f.yaw + 0.3 * Math.sin(S.t * 14 + i), 0); dummy.scale.setScalar(0.8 + U.hash(i, 1) * 0.6); dummy.updateMatrix(); G.fish.setMatrixAt(i, dummy.matrix); });
    G.fish.instanceMatrix.needsUpdate = true;
    const { position, size } = G.bubbles.geometry.attributes;
    for (let i = 0; i < 70; i++) { const q = S.bubbles[i]; if (q) { position.setXYZ(i, q.x, q.y, q.z); size.setX(i, q.r * Math.min(1, q.life)); } else position.setXYZ(i, 0, -50, 0); }
    position.needsUpdate = size.needsUpdate = true;
  }
  function aim(G, S) {
    const e = S.eye, d = S.diver, { game, view } = G, sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), jolt = S.shake * 0.10;
    game.position.set(e.x + Math.sin(S.t * 61) * jolt, e.y + Math.sin(S.t * 53) * jolt, e.z);
    game.lookAt(d.x + cos * 0.72 - sin * 5, d.y + 1.02, d.z - sin * 0.72 - cos * 5); game.updateMatrixWorld();
    // From the side, the glass, the diver and the space between them are all in the picture.
    const o = S.out * S.out * (3 - 2 * S.out);
    v1.set(1.85, 0.46, 0.62).applyQuaternion(game.quaternion).add(game.position); v1.y = Math.max(v1.y, ground(v1.x, v1.z) + 0.8);
    v2.set(-0.26, -0.12, -1.9).applyQuaternion(game.quaternion).add(game.position);
    view.position.copy(v1); view.lookAt(v2); q1.copy(view.quaternion);
    view.position.lerpVectors(game.position, v1, o); view.quaternion.slerpQuaternions(game.quaternion, q1, o); view.updateMatrixWorld();
    G.pane.position.set(0, 0, -PANE).applyQuaternion(game.quaternion).add(game.position); G.pane.quaternion.copy(game.quaternion); G.pane.updateMatrixWorld();
    return o;
  }
  const facing = (angle) => [-Math.sin(angle), Math.cos(angle)];   // ahead is up on the glass, behind is down
  function bearings(S) { const d = S.diver, [bx, bz] = SITES[S.site]; return { way: wrap(Math.atan2(-(bx - d.x), -(bz - d.z)) - S.eye.yaw), eel: wrap(S.beast.angle - S.eye.yaw), away: Math.hypot(bx - d.x, bz - d.z) }; }

  function render(ctx, G, S) {
    const r = GL.get(), { sea, targets: t, quad, passes, view } = G, o = aim(G, S), b = bearings(S);
    const scale = ctx.getTransform().a || 1, w = Math.round(W * scale), h = Math.round(VIEW * scale), size = r.getSize(new T.Vector2());
    if (size.x !== w || size.y !== h) r.setSize(w, h, false);
    const auto = r.autoClear, tone = r.getClearColor(new T.Color()); r.autoClear = true; r.setClearColor(0x000000);
    const stroke = (material, to) => { quad.material = material; r.setRenderTarget(to); r.render(G.flat, G.still); };
    // A machine that cannot keep up gets fewer steps through the water and fewer specks in it.
    passes.air.uniforms.uSteps.value = S.plain || GL.isSoftwareRenderer() ? 9 : 20; G.speck.geometry.setDrawRange(0, S.plain ? 2200 : 7000);
    // what the lamp sees, for its shadows
    sea.uFlat.value = 1; G.root.visible = G.speck.visible = G.bubbles.visible = false; sea.uLampMap.value = null; r.setRenderTarget(t.shadow); r.render(G.world, G.torch);
    sea.uFlat.value = 0; G.root.visible = G.speck.visible = G.bubbles.visible = true; sea.uLampMap.value = t.shadow.depthTexture; r.setRenderTarget(t.first); r.render(G.world, view);
    G.from.uUnproject.value.multiplyMatrices(view.matrixWorld, view.projectionMatrixInverse); G.from.uEye.value.copy(view.position); passes.join.uniforms.uFade.value = 1 - S.fade;
    stroke(passes.air, t.water); stroke(passes.calm, t.calm); stroke(passes.join, t.lit); stroke(passes.wide, t.small[0]); stroke(passes.high, t.small[1]); stroke(passes.last, null);
    // the interface
    const glass = G.pane.material.uniforms, ring = G.ring.material.uniforms;
    glass.uAir.value = S.air; glass.uOut.value = o; glass.uShow.value = 1 - S.fade * (1 - o); glass.uWaySide.value.set(...facing(b.way)); glass.uEelSide.value.set(...facing(b.eel));
    glass.uLens.value.set(weight(S, 'air', 'lens'), weight(S, 'way', 'lens'), weight(S, 'eel', 'lens') * smooth(15, 7, S.beast.far));
    ring.uShow.value = weight(S, 'air', 'space') * (1 - S.fade); ring.uAir.value = S.air; ring.uTone.value.set(...airTone(S.air)); ring.uSize.value.set(w, h);
    G.ring.position.set(S.diver.x, S.diver.y + 0.34, S.diver.z); G.ring.rotation.y = S.eye.yaw; G.ring.visible = ring.uShow.value > 0.01;
    G.outline.material.uniforms.uShow.value = weight(S, 'eel', 'space') * (1 - S.fade); G.outline.visible = G.outline.material.uniforms.uShow.value > 0.01;
    if (o > 0.001) { const c = G.sheet.getContext('2d'); c.setTransform(1.5, 0, 0, 1.5, 0, 0); c.clearRect(0, 0, W, VIEW); hudOn(c, S, b); G.hud.needsUpdate = true; }
    r.autoClear = false; r.setRenderTarget(null); r.render(G.over, view);
    r.autoClear = auto; r.setClearColor(tone);
    ctx.drawImage(r.domElement, 0, 0, W, VIEW);
    if (o > 0.001) rig(ctx, G, o); else hudOn(ctx, S, b);
    marks(ctx, G, S, b);
    flights(ctx, G, S, b);
  }

  // ---------------------------------------------------------------- the interface: flat, sharp and on top
  const MONO = U.MONO;
  function say(c, label, x, y, color, size, align = 'left', family = U.SANS) { c.save(); c.shadowColor = '#000c'; c.shadowBlur = 5; U.text(c, label, x, y, color, size, align, family); c.restore(); }
  function bellIcon(c, x, y, s, color) { c.fillStyle = color; c.beginPath(); c.moveTo(x - s, y + s * 0.6); c.lineTo(x - s, y - s * 0.1); c.arc(x, y - s * 0.1, s, Math.PI, 0); c.lineTo(x + s, y + s * 0.6); c.closePath(); c.fill(); c.fillRect(x - s * 0.18, y - s * 1.45, s * 0.36, s * 0.5); c.fillStyle = C.bg; c.beginPath(); c.arc(x, y - s * 0.08, s * 0.38, 0, 7); c.fill(); }
  function drops(c, x, y, s, color) { c.strokeStyle = color; c.lineWidth = Math.max(1.4, s * 0.24); for (const [dx, dy, r] of [[-0.25, 0.3, 0.56], [0.55, -0.35, 0.34], [-0.2, -0.75, 0.22]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.stroke(); } }
  function eelIcon(c, x, y, s, color) { c.strokeStyle = color; c.lineWidth = s * 0.42; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k <= 14; k++) { const u = k / 14; c.lineTo(x + (u * 2 - 1) * s, y + Math.sin(u * 6.2) * s * 0.36); } c.stroke(); c.lineCap = 'butt'; U.circle(c, x - s * 0.95, y - s * 0.02, s * 0.34, color); U.circle(c, x - s * 1.02, y - s * 0.08, s * 0.11, C.bg); }
  const icon = { air: drops, way: bellIcon, eel: eelIcon };

  function hudOn(c, S, b) {
    c.save();
    const show = (fact) => { c.globalAlpha = weight(S, fact, 'screen') * (1 - S.fade); return c.globalAlpha > 0.01; };
    if (show('air')) {
      const tone = S.air > 0.5 ? TONE.air : S.air > 0.25 ? TONE.way : C.accent;
      U.shape(c, 16, 300, 186, 46, '#05080ac0'); drops(c, 36, 325, 9, tone);
      c.fillStyle = '#ffffff24'; c.fillRect(56, 329, 134, 8); c.fillStyle = tone; c.fillRect(56, 329, 134 * S.air, 8);
      U.text(c, 'AIR', 56, 320, C.ink, 12, 'left', MONO); U.text(c, `${Math.round(S.air * 100)}%`, 190, 321, tone, 17, 'right', MONO);
    }
    if (show('way')) {
      const X = (a) => 320 - (a / 1.25) * 130;
      U.shape(c, 184, 12, 272, 34, '#05080ac0'); c.save(); c.beginPath(); c.rect(188, 12, 264, 34); c.clip();
      for (let k = 0; k < 24; k++) { const a = wrap((k * Math.PI) / 12 - S.eye.yaw); if (Math.abs(a) > 1.3) continue; const x = X(a); if (k % 6) { c.fillStyle = '#ffffff66'; c.fillRect(Math.round(x), 32, 1, k % 3 ? 5 : 9); } else U.text(c, 'NWSE'[k / 6], x, 41, C.mute, 12, 'center', MONO); }
      c.restore();
      const x = clamp(X(b.way), 196, 444); bellIcon(c, x, 24, 6.5, TONE.way); c.fillStyle = C.ink; c.fillRect(319, 12, 2, 6);
      say(c, `${Math.round(b.away)} m`, 320, 63, TONE.way, 14, 'center', MONO);
    }
    if (S.beast.far < 22 && show('eel')) {
      const a = b.eel, near = smooth(22, 6, S.beast.far), x = 320 - Math.sin(a) * 250, y = 186 - Math.cos(a) * 112;
      c.globalAlpha *= 0.55 + 0.45 * near; c.save(); c.translate(x, y); c.rotate(Math.atan2(y - 186, x - 320)); c.fillStyle = C.accent; const s = 11 + 9 * near;
      c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * 0.5, -s * 1.1); c.lineTo(-s * 0.1, 0); c.lineTo(-s * 0.5, s * 1.1); c.closePath(); c.fill(); c.restore();
      say(c, `${Math.round(S.beast.far)} m`, 320 - Math.sin(a) * 208, 191 - Math.cos(a) * 82, C.accent, 14, 'center', MONO);
    }
    c.restore();
  }
  const project = (G, p) => { v3.copy(p).project(G.view); return v3.z > 1 || v3.z < -1 ? null : [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * VIEW]; };
  // Markers that float in the space of the scene.
  function marks(ctx, G, S, b) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip();
    const way = weight(S, 'way', 'space') * (1 - S.fade), eel = weight(S, 'eel', 'space') * (1 - S.fade);
    if (way > 0.01) {
      const p = project(G, v2.copy(G.bell.position).setY(G.bell.position.y + 7.0)); ctx.globalAlpha = way;
      const x = p ? clamp(p[0], 26, W - 26) : b.way > 0 ? 26 : W - 26, y = p ? clamp(p[1], 40, VIEW - 40) : VIEW / 2, s = 12 + 1.5 * Math.sin(S.t * 3);
      ctx.fillStyle = '#05080ac0'; ctx.strokeStyle = TONE.way; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - s * 1.3); ctx.lineTo(x + s * 1.3, y); ctx.lineTo(x, y + s * 1.3); ctx.lineTo(x - s * 1.3, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      bellIcon(ctx, x, y + 1, 6, TONE.way); say(ctx, `${Math.round(b.away)} m`, x, y + s * 1.3 + 17, TONE.way, 14, 'center', MONO);
    }
    if (eel > 0.01) {
      const p = project(G, v2.set(S.beast.x, S.beast.y + 1.1, S.beast.z)); ctx.globalAlpha = eel;
      if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < VIEW) say(ctx, `${Math.round(S.beast.far)} m`, clamp(p[0], 28, W - 28), clamp(p[1], 20, VIEW - 12), C.accent, 14, 'center', MONO);
    }
    ctx.restore();
  }
  // The camera of the game, seen from outside, with the glass it looks through.
  function rig(ctx, G, o) {
    const { game, tall } = G, w = (tall * 16) / 18, h = tall / 2, spot = (x, y, z) => project(G, v2.set(x, y, z).applyQuaternion(game.quaternion).add(game.position));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip(); ctx.strokeStyle = '#dff3ff'; ctx.lineWidth = 1.4;
    const line = (a, b, alpha) => { const p = spot(...a), q = spot(...b); if (!p || !q) return; ctx.globalAlpha = alpha * smooth(0.25, 1, o); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); };
    for (const [x, y] of [[-w, -h], [w, -h], [w, h], [-w, h]]) line([0, 0, 0], [x, y, -PANE], 0.5);
    const box = [[-0.13, -0.10], [0.13, -0.10], [0.13, 0.10], [-0.13, 0.10]];
    box.forEach(([x, y], k) => { const [x2, y2] = box[(k + 1) % 4]; line([x, y, 0.08], [x2, y2, 0.08], 0.95); line([x, y, 0.34], [x2, y2, 0.34], 0.95); line([x, y, 0.08], [x, y, 0.34], 0.95); line([x * 0.5, y * 0.6, 0.08], [x * 0.95, y * 1.1, -0.10], 0.95); line([x * 0.95, y * 1.1, -0.10], [x2 * 0.95, y2 * 1.1, -0.10], 0.95); });
    ctx.restore();
  }
  // Where a fact sits in each of its homes, so it can be seen moving from one to the other.
  function anchor(G, S, b, fact, home, to) {
    const { tall, game } = G, glass = (x, y) => to.set((x * tall * 8) / 9, (y * tall) / 2, -PANE).applyQuaternion(game.quaternion).add(game.position), d = S.diver;
    if (home === 'screen') return fact === 'air' ? glass(-0.66, -0.8) : fact === 'way' ? glass(0, 0.84) : glass(-Math.sin(b.eel) * 0.45, Math.cos(b.eel) * 0.6);
    if (home === 'lens') { const [x, y] = fact === 'air' ? [0, -0.9] : facing(b[fact]); return glass(x * 0.92, y * 0.9); }
    if (fact === 'air') return home === 'world' ? to.copy(G.sea.uTankAt.value) : to.set(d.x + Math.cos(S.eye.yaw), d.y + 0.34, d.z - Math.sin(S.eye.yaw));
    if (fact === 'way' && home === 'world') { const rope = ropes[S.site], [x, z] = rope[Math.min(rope.length - 1, nearest(S).i + 4)]; return to.set(x, ground(x, z) + 0.4, z); }
    return fact === 'way' ? to.copy(G.bell.position).setY(G.bell.position.y + 7) : to.set(S.beast.x, S.beast.y, S.beast.z);
  }
  const from = v(), till = v(), mid = v();
  function flights(ctx, G, S, b) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
    for (const fact of FACTS) {
      const f = S.fly[fact]; if (f.u >= 1) continue;
      anchor(G, S, b, fact, f.from, from); anchor(G, S, b, fact, S.place[fact], till); mid.lerpVectors(from, till, 0.5); mid.y += 0.9;
      for (let k = 0; k < 16; k++) {
        const u = smooth(0.08, 0.86, f.u) - k * 0.022; if (u <= 0) continue;
        v1.copy(from).multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(till, u * u);
        const p = project(G, v1); if (!p) continue;
        const r = (k ? 9 - k * 0.5 : 15) * (1 - smooth(0.86, 1, f.u)), g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r + 0.1); g.addColorStop(0, k ? TONE[fact] : '#ffffff'); g.addColorStop(0.35, `${TONE[fact].slice(0, 7)}90`); g.addColorStop(1, `${TONE[fact].slice(0, 7)}00`);
        ctx.globalAlpha = 1 - k / 16; ctx.fillStyle = g; ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2);
      }
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the strip: what you can tell, and the chart of the four homes
  const CHART = { x: 440, y: 384, w: 94, h: 43 };
  const CELL = { screen: [0, 0], space: [1, 0], lens: [0, 1], world: [1, 1] }, TITLE = { screen: 'non-diegetic', space: 'spatial', lens: 'meta', world: 'diegetic' };
  const seat = (fact, home) => [CHART.x + CELL[home][0] * CHART.w + 22 + FACTS.indexOf(fact) * 25, CHART.y + CELL[home][1] * CHART.h + 29];
  const cellAt = (x, y) => HOMES.find((h) => { const [c, r] = CELL[h]; return x >= CHART.x + c * CHART.w && x < CHART.x + (c + 1) * CHART.w && y >= CHART.y + r * CHART.h && y < CHART.y + (r + 1) * CHART.h; });
  function drag(S, P, I, dt) {
    const m = I.mouse;
    if (m.clicked && m.y > VIEW) {
      const fact = FACTS.map((f) => [f, Math.hypot(m.x - S.tokens[f]?.[0], m.y - S.tokens[f]?.[1])]).sort((a, b) => a[1] - b[1])[0];
      // The settings below the picture take over what the demo was showing by itself.
      if (fact[1] < 20) { if (S.tour) FACTS.forEach((f) => { P[f] = OPTION[S.place[f]]; }); S.touched = true; S.drag = { fact: fact[0], x: m.x, y: m.y, moved: false }; }
    }
    for (const f of FACTS) { const held = S.drag?.fact === f && S.drag.moved, want = held ? [m.x, m.y] : seat(f, S.place[f]), p = (S.tokens[f] ||= [...want]); for (const k of [0, 1]) p[k] = held ? want[k] : ease(p[k], want[k], 8, dt); }
    if (!S.drag) return;
    if (Math.hypot(m.x - S.drag.x, m.y - S.drag.y) > 6) S.drag.moved = true;
    if (m.down) return;
    const { fact, moved } = S.drag, ring = ['screen', 'space', 'world', 'lens'], home = moved ? cellAt(m.x, m.y) : ring[(ring.indexOf(homeOf(P[fact])) + 1) % 4];
    if (home) P[fact] = OPTION[home];
    S.drag = null; S.sync = true;
  }
  function strip(ctx, S, I) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    U.text(ctx, S.over ? (S.home ? `Back at the bell with ${Math.round(S.air * 100)}% air` : 'Out of air') : S.hurt > 0 ? 'The eel bit you and took some air' : 'What you can tell right now', 16, 382, S.over && S.home ? C.good : S.over || S.hurt > 0 ? C.bad : C.mute, 12);
    const know = tells(S);
    FACTS.forEach((f, i) => {
      const y = 407 + i * 25, [words, sure] = know[f];
      icon[f](ctx, 26, y - 4, 7.5, TONE[f]); U.text(ctx, NAME[f], 44, y, C.ink, 13.5); U.text(ctx, words, 82, y, sure === 1 ? C.good : sure ? C.yellow : C.bad, 13.5);
    });
    const { x, y, w, h } = CHART, over = I && I.mouse.inside ? cellAt(I.mouse.x, I.mouse.y) : null;
    U.text(ctx, 'on the glass', x + w / 2, 378, C.mute, 11, 'center'); U.text(ctx, 'in the scene', x + w * 1.5, 378, C.mute, 11, 'center');
    U.text(ctx, 'only you', x - 8, y + h / 2 + 4, C.mute, 11, 'right'); U.text(ctx, 'the diver too', x - 8, y + h * 1.5 + 4, C.mute, 11, 'right');
    for (const home of HOMES) {
      const [c, r] = CELL[home], busy = FACTS.some((f) => S.place[f] === home);
      U.shape(ctx, x + c * w + 1, y + r * h + 1, w - 3, h - 3, over === home && S.drag ? C.line : busy ? C.grid : C.bg2);
      U.text(ctx, TITLE[home], x + c * w + 8, y + r * h + 13, busy ? C.ink : C.mute, 10.5);
    }
    for (const f of FACTS) {
      const p = S.tokens[f];
      U.circle(ctx, p[0], p[1], 10.5, C.bg); ctx.lineWidth = 1.6; U.circle(ctx, p[0], p[1], 10.5, null, TONE[f]); icon[f](ctx, p[0], p[1] + (f === 'way' ? 1.2 : 0), 5, TONE[f]);
    }
  }

  function draw(ctx, S, P, w, h, I) {
    load();
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    if (art && GL.ok()) { stage ||= build(); pose(stage, S); render(ctx, stage, S); } else U.text(ctx, GL.ok() ? 'The diver is getting ready' : 'WebGL is not available in this browser', W / 2, VIEW / 2, C.mute, 14, 'center');
    strip(ctx, S, I);
    // A drag on the chart also moves the menus under the picture.
    if (S.sync) { S.sync = false; for (const f of FACTS) { const menu = ctx.canvas.closest?.('.demo')?.querySelector(`[data-k="${f}"]`); if (menu) menu.value = P[f]; } }
    U.captions = FACTS.map((f) => ({ color: TONE[f], caption: CAPTION[f][S.place[f]] }));
  }

  // ---------------------------------------------------------------- sound: every home has its own way of saying the same thing
  // Interface sounds come from nowhere in particular. Sounds of the scene and of the world come from a place.
  const ear = {
    open() {
      const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return null;
      const ac = (ear.ac ||= new Audio()); ac.resume?.().catch(() => {});
      if (!ear.hiss) { ear.hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = ear.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const out = ac.createGain(), veil = ac.createBiquadFilter(), a = { ac, out, veil, hum: {}, next: {} }; out.gain.value = 0; veil.type = 'lowpass'; veil.frequency.value = 9000; veil.connect(out).connect(ac.destination);
      const drone = (name, freqs, type, cut) => { const g = ac.createGain(), f = ac.createBiquadFilter(), p = ac.createStereoPanner(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = cut; f.connect(g).connect(p).connect(veil); a.hum[name] = { g: g.gain, p: p.pan, stop: freqs.map((q) => { const o = q ? ac.createOscillator() : ac.createBufferSource(); if (q) { o.type = type; o.frequency.value = q; } else { o.buffer = ear.hiss; o.loop = true; } o.connect(f); o.start(); return o; }) }; };
      drone('sea', [0], '', 170); drone('way', [220, 331, 440.7], 'sine', 900); drone('growl', [41, 43.3, 62], 'sawtooth', 150); drone('whine', [2960, 2991], 'sine', 6000);
      return a;
    },
    close(S) { const a = S.audio; if (!a) return; S.audio = null; Object.values(a.hum).forEach((h) => h.stop.forEach((o) => o.stop())); a.out.disconnect(); },
    tone(a, freq, long, gain, { pan = 0, type = 'sine', to = freq, late = 0 } = {}) { const { ac } = a, t = ac.currentTime + 0.01 + late, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long); p.pan.value = pan; o.connect(g).connect(p).connect(a.veil); o.start(t); o.stop(t + long + 0.02); },
    air(a, from, to, long, gain) { const { ac } = a, t = ac.currentTime + 0.01, o = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); o.buffer = ear.hiss; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(from, t); f.frequency.linearRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + long * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + long); o.connect(f).connect(g).connect(a.veil); o.start(t, Math.random()); o.stop(t + long + 0.02); },
  };
  function sound(S, P) {
    if (!P.sound) { ear.close(S); return; }
    const a = (S.audio ||= ear.open()); if (!a) return;
    const now = a.ac.currentTime, b = bearings(S), at = S.place, near = smooth(18, 3, S.beast.far), pan = (angle) => -Math.sin(angle) * 0.9, soft = (param, value) => param.setTargetAtTime(value, now, 0.12);
    // The volume falls by itself unless the next step renews it, so a paused or hidden demo goes quiet.
    a.out.gain.cancelScheduledValues(now); a.out.gain.setTargetAtTime(0.55 * (1 - S.fade), now, 0.05); a.out.gain.setTargetAtTime(0, now + 0.25, 0.08);
    const every = (name, gap, play) => { if (S.t < (a.next[name] ?? 0)) return; a.next[name] = S.t + gap; play(); };
    soft(a.hum.sea.g, 0.5); soft(a.veil.frequency, at.air === 'lens' ? lerp(500, 9000, smooth(0.05, 0.6, S.air)) : 9000);
    soft(a.hum.way.g, at.way === 'lens' ? 0.05 * (0.15 + 0.85 * smooth(-0.2, 1, Math.cos(b.way))) : 0);
    soft(a.hum.growl.g, at.eel === 'world' ? 0.42 * near * (0.7 + 0.3 * Math.sin(S.t * 13)) : 0); a.hum.growl.p.setTargetAtTime(pan(b.eel), now, 0.1);
    soft(a.hum.whine.g, at.eel === 'lens' ? 0.022 * near : 0);
    if (at.air === 'world') { const half = S.breath > 0.55; if (half !== a.half) { a.half = half; if (half) { ear.air(a, 420, 260, 1.0, 0.30); for (let k = 0; k < 9; k++) ear.tone(a, 240 + Math.random() * 380, 0.07, 0.05, { to: 700 + Math.random() * 500, late: 0.05 + k * 0.09 }); } else ear.air(a, 1100, 1900, 1.0, 0.24); } }
    if (at.air === 'lens') every('heart', lerp(0.62, 1.15, S.air), () => { const g = lerp(0.6, 0.12, S.air); ear.tone(a, 62, 0.16, g, { to: 40 }); ear.tone(a, 54, 0.18, g * 0.7, { to: 36, late: 0.2 }); });
    const part = Math.ceil(S.air * 10); if (part !== a.part) { if (a.part && at.air === 'screen') { ear.tone(a, 1320, 0.09, 0.08, { type: 'square' }); ear.tone(a, 990, 0.12, 0.08, { type: 'square', late: 0.11 }); } if (a.part && at.air === 'space') ear.tone(a, 760, 0.18, 0.12, { to: 520 }); a.part = part; }
    if (at.way === 'world') every('bell', 4.2, () => [1, 2.0, 2.76, 5.4].forEach((k, i) => ear.tone(a, 196 * k, 2.8 / (i * 0.7 + 1), (0.20 / (i + 1)) * clamp(12 / b.away, 0.25, 1), { pan: pan(b.way) })));
    if (at.way === 'screen' && Math.abs(b.way) < 0.2) every('course', 1.6, () => ear.tone(a, 1760, 0.05, 0.04, { type: 'triangle' }));
    if (at.way === 'space') every('marker', 2.6, () => { ear.tone(a, 880, 0.14, 0.08, { pan: pan(b.way), type: 'triangle' }); ear.tone(a, 1320, 0.22, 0.08, { pan: pan(b.way), type: 'triangle', late: 0.12 }); });
    if (at.eel === 'screen' && S.beast.far < 14) every('alarm', lerp(1.0, 0.28, near), () => ear.tone(a, 620, 0.08, 0.09, { type: 'square' }));
    if (at.eel === 'space' && S.beast.far < 20) every('echo', lerp(1.8, 0.5, near), () => ear.tone(a, 1480, 0.4, 0.05 + 0.08 * near, { pan: pan(b.eel), to: 1400 }));
    if (S.hurt > 0.98) every('bite', 0.5, () => { ear.air(a, 300, 90, 0.5, 0.9); ear.tone(a, 90, 0.5, 0.5, { to: 32 }); });
  }

  const home = (k, label) => ({ k, label, type: 'select', options: HOMES.map((h) => OPTION[h]), v: OPTION.screen });
  define('diegetic-and-non-diegetic', {
    h: H, fidelity: 'playable', play: { controls: 'press or arrows to walk, low or down for the lamp', tap: 'steer' },
    params: [home('air', 'Air'), home('way', 'Way to the bell'), home('eel', 'The eel'), { k: 'silt', label: 'Silt in the water', min: 0, max: 100, step: 5, v: 10, unit: '%' }, { k: 'out', label: 'Step out from behind the screen', min: 0, max: 100, step: 5, v: 0, unit: '%' }, { k: 'sound', label: 'Sound', type: 'bool', v: false }],
    hint: 'A diver needs three facts: how much air is left, the way back to the bell, and where the eel is. The chart has a place for each one: on the glass or in the scene, known only to you or to the diver too. Drag a round marker to another place, or use the menus. The list on the left says what you can tell from it at that moment. Then turn up the silt, or step out from behind the screen. To play, walk to the bell before the air runs out. The eel comes for the light, so put out the lamp and let it pass.',
    modelNote: 'What you can tell is worked out from the scene: how much silt is in the way, whether the lamp is on, which way the diver faces and what is in the picture.',
    init, update, draw, dispose: ear.close,
  });
})();
