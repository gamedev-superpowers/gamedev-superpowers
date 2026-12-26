// needs: glow
// How genre rules were invented: a paper fox crosses a hill in a pop-up book. Five switches each borrow one rule from a
// landmark game, and the page shows the problem that rule solves, or what happens when two borrowed rules disagree.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp } = U;
  const { T } = GL;
  const { light, DOT } = Glow;
  const W = U.W, VIEW = 396, PANEL = 206, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const spring = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(x * 11));

  // ---------------------------------------------------------------- the rules somebody borrowed
  const RULES = [
    { k: 'fresh', name: 'New hill each time', from: 'Rogue, 1980' }, { k: 'safe', name: 'First try is safe', from: 'Super Mario Bros., 1985' }, { k: 'waits', name: 'It waits for you', from: 'Half-Life, 1998' },
    { k: 'stays', name: 'Coins stay', from: 'Dark Souls, 2011' }, { k: 'climb', name: 'Climb and glide', from: 'Breath of the Wild, 2017' },
  ];

  // ---------------------------------------------------------------- the hill, in squares
  const LONG = 22, BASE = 2, SPEED = 4.3, FALL = 30, LEAP = 12.4, CLOCK = 1.5;
  function makeHill(order, random) {
    const h = [BASE, BASE, BASE], things = [], coins = [];
    order.forEach((kind, n) => {
      const x = h.length, low = BASE, one = random();
      if (kind === 'hole') { h.push(low, 0, 0, low); things.push({ kind, x: x + 1, wide: 2 }); coins.push([x + 1, low + 2.4], [x + 2, low + 2.4]); }
      if (kind === 'thorns') { const at = one < 0.5 ? 1 : 2; h.push(low, low, low, low); things.push({ kind, x: x + at, wide: 1 }); coins.push([x + at + 0.5, low + 2.3]); }
      if (kind === 'bug') { h.push(low, low, low, low); things.push({ kind, x: x + 0.7, wide: 2.6 }); coins.push([x + 2, low + 2.5]); }
      if (kind === 'cliff') { h.push(low + 2, low + 4, low + 4, one < 0.5 ? low + 4 : low + 2, low); coins.push([x + 0.5, low + 3], [x + 1.6, low + 5], [x + 2.6, low + 5]); things.push({ kind, x, wide: 4 }); }
    });
    while (h.length < LONG) h.push(BASE);
    const cliff = things.find((t) => t.kind === 'cliff');
    return { h, things, coins: coins.map(([x, y]) => ({ x, y, got: false })), dragon: (cliff ? cliff.x : 9) + 5.6, name: order.join() };
  }
  const FIRST = ['hole', 'thorns', 'cliff', 'bug'];
  const shuffle = (list, random) => { const a = [...list]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };

  // One moment of the fox. The world says what is under it; the answer says what it touched.
  const floorAt = (w, x) => { const i = Math.floor(x); return i < 0 || i >= LONG ? BASE : w.floor[i]; };
  const bugAt = (t, time) => t.x + t.wide * (0.5 + 0.5 * Math.sin(time * 1.5 + t.x));
  function step(w, f, dt, { jump, hold }, blind) {
    f.time += dt; f.touch = null;
    if (jump && (f.ground || f.climbing || f.late > 0)) { f.vy = LEAP; f.ground = false; f.climbing = false; f.late = 0; }
    f.late = f.ground ? 0.09 : f.late - dt;
    if (f.back > 0) { f.back -= dt; const x = f.x - 3 * dt; if (floorAt(w, x - 0.2) <= f.y + 0.05) f.x = x; }
    else { const wall = floorAt(w, f.x + 0.26 + SPEED * dt); f.climbing = false; if (wall > f.y + 0.05) { f.stuck = true; if (w.climb && f.vy <= 4) { f.climbing = true; f.y = Math.min(wall, f.y + 3.4 * dt); f.vy = 0; } } else { f.x += SPEED * dt; f.stuck = false; } }
    f.gliding = false;
    if (!f.climbing) { f.vy -= FALL * dt; if (hold && w.climb && f.vy < -1.5) { f.vy = -1.5; f.gliding = true; } f.y += f.vy * dt; const floor = Math.max(floorAt(w, f.x - 0.18), floorAt(w, f.x + 0.18)); if (f.y <= floor && floor > 0) { f.y = floor; f.vy = 0; f.ground = true; } else f.ground = false; if (f.y < -0.3) f.touch = { kind: 'hole', t: w.things.find((t) => t.kind === 'hole' && f.x > t.x - 0.5 && f.x < t.x + t.wide + 0.5) }; }
    for (const t of w.things) {
      if (blind && blind(t)) continue;
      if (t.kind === 'thorns' && Math.abs(f.x - t.x - 0.5) < 0.52 && f.y < BASE + 0.62) f.touch = { kind: 'thorns', t };
      if (t.kind === 'bug' && !t.flat) { const x = bugAt(t, f.time); if (Math.abs(f.x - x) < 0.62 && f.y < BASE + 0.66) f.touch = { kind: f.vy < -2 && f.y > BASE + 0.18 ? 'stomp' : 'bug', t }; }
    }
    return f;
  }
  // The reader's first idea of the game: run on, and jump when what they know about says so.
  function decide(S, f) {
    const { w } = S, blind = (t) => !S.knows.has(t.kind), wild = { ...w, floor: w.floor.map((v, i) => (v === 0 && !S.knows.has('hole') ? BASE : v)) };
    const last = (jump, n) => { const g = { ...f }; for (let k = 0; k < n; k++) { step(wild, g, 1 / 40, { jump: jump && k === 0, hold: true }, blind); if ((g.touch && g.touch.kind !== 'stomp') || (g.y < BASE - 0.25 && floorAt(wild, g.x) < BASE)) return k; if (jump && g.ground && k > 4) return 99; } return 99; };
    if (!f.ground) return { jump: false, hold: true };
    if (f.stuck && !w.climb) return { jump: true, hold: true };
    const stay = last(false, 11); if (stay > 10) return { jump: false, hold: true };
    return { jump: last(true, 44) > 40 || stay < 3, hold: true };
  }

  function openPage(S) {
    const { rules, random } = S, again = !rules.fresh; if (again) S.same = S.hill?.name === FIRST.join() ? S.same + 1 : 1; else S.same = 0;
    const hill = makeHill(again ? FIRST : (() => { let o; do o = shuffle(FIRST, random); while (o.join() === S.hill?.name); return o; })(), again ? () => 0.4 : random);
    if (!again || S.same === 1) S.paths = [];
    S.hill = hill;
    // whoever has never met a thing meets a harmless one first
    hill.things.forEach((t) => { t.soft = Boolean(rules.safe && !S.knows.has(t.kind)); });
    S.w = { ...hill, floor: hill.h.map((v, i) => { const t = hill.things.find((o) => o.kind === 'hole' && i >= o.x && i < o.x + o.wide); return t && t.soft ? BASE - 1 : v; }), climb: rules.climb };
    S.fox = { x: 0.9, y: BASE, vy: 0, ground: true, time: 0, late: 0, back: 0, climbing: false }; S.path = []; S.dragon = null; S.buried = false;
    if (S.heap) { const floor = floorAt(S.w, S.heap.x); S.buried = floor > S.heap.y + 0.3; S.adrift = floor === 0 && S.heap.y > 0.5; }
  }

  // ---------------------------------------------------------------- the story: what happens, and the line that tells it
  function say(S, text, tone = null, weight = 1) { if (S.line && weight < S.line.weight && S.line.t < 2.2) return; if (S.line?.text === text) { S.line.t = 0; return; } S.line = { text, tone, weight, t: 0 }; }
  const coinsOf = (n) => (n === 1 ? '1 coin' : `${n} coins`);
  function fall(S, kind) {
    const { fox, rules } = S; S.knows.add(kind); S.falls++; S.phase = 'fallen'; S.clock = 0; fox.dead = kind; fox.vy = kind === 'hole' ? -6 : 9; S.paths.push(S.path); if (S.paths.length > 3) S.paths.shift();
    const lost = S.heap, n = S.purse; S.purse = 0; S.heap = null; let text = `Nobody had told the fox about ${kind === 'hole' ? 'holes' : kind === 'bug' ? 'beetles' : 'thorns'}`;
    if (rules.stays) { if (n) { S.heap = { x: S.foot[0], y: S.foot[1], n }; text = `${coinsOf(n)} wait where the fox fell`; } if (lost) text = `It fell again, and the ${coinsOf(lost.n)} from before are gone`; }
    else if (n) text += `. ${coinsOf(n)}, gone`;
    say(S, text, C.bad, 3);
  }
  function turnPage(S) {
    openPage(S); S.clock = 0; S.phase = 'rise'; S.page++;
    if (S.buried || S.adrift) say(S, 'The hill moved. The coins did not', C.bad, 3); else if (S.rules.fresh) say(S, 'A hill nobody has seen, not even its author', C.good, 1); else if (S.same > 2) say(S, 'The same hill again. The fox knows it by heart', C.bad, 1); else if (S.page === 1) say(S, 'A fox set out to cross the hill', null, 1);
  }
  function live(S, dt, input) {
    const { fox, w, rules } = S; step(w, fox, dt, input); if (fox.ground) S.foot = [fox.x - 0.3, fox.y];
    if (!S.path.length || Math.hypot(fox.x - S.path.at(-1)[0], fox.y - S.path.at(-1)[1]) > 0.42) S.path.push([fox.x, fox.y]);
    for (const c of S.hill.coins) if (!c.got && Math.hypot(c.x - fox.x, c.y - fox.y - 0.6) < 0.85) { c.got = true; S.purse++; S.bits.push({ x: c.x, y: c.y, t: 0, seed: S.t }); }
    if (S.heap && !S.buried && Math.hypot(S.heap.x - fox.x, (S.heap.y - fox.y) * 0.7) < 0.9) { S.purse += S.heap.n; say(S, `There they are: ${coinsOf(S.heap.n)}`, C.good, 3); for (let k = 0; k < 4; k++) S.bits.push({ x: S.heap.x, y: S.heap.y + k * 0.3, t: -k * 0.05, seed: k }); S.heap = null; }
    const pit = w.things.find((t) => t.kind === 'hole' && t.soft && fox.x > t.x && fox.x < t.x + t.wide && fox.y < BASE - 0.5); if (pit && !S.knows.has('hole')) { S.knows.add('hole'); say(S, 'A shallow hole. Now the fox knows holes', C.good, 2); }
    if (fox.touch) {
      const { kind, t } = fox.touch;
      if (kind === 'stomp') { t.flat = true; fox.vy = 9; S.purse += 2; S.knows.add('bug'); say(S, 'Beetles make good springs', C.good, 2); }
      else if (t?.soft && kind !== 'hole') { if (!t.flat) { t.flat = true; fox.back = 0.3; S.knows.add(kind); say(S, kind === 'bug' ? 'The beetle was asleep. Now the fox knows beetles' : 'Only buds. Now the fox knows thorns', C.good, 2); } }
      else { fall(S, kind); return; }
    }
    if (fox.climbing && fox.y > BASE + 1.2) say(S, 'A wall is only a steep road', C.good, 2); if (fox.gliding && w.things.some((t) => t.kind !== 'cliff' && !t.flown && Math.abs(fox.x - t.x - t.wide / 2) < 0.5 && fox.y > BASE + 1.4 && (t.flown = true))) say(S, 'It glided over what the hill wanted to teach', C.yellow, 2);
    S.wait = S.mine && fox.stuck ? (S.wait || 0) + dt : 0; if (S.wait > 1) say(S, rules.climb ? 'Hold to climb' : 'Too steep to walk. Tap to jump', null, 3);
    const near = fox.x > S.hill.dragon - 3.4, due = rules.waits ? near : fox.time > CLOCK;
    if (!S.dragon && due) { S.dragon = { t: 0, met: Math.abs(fox.x - S.hill.dragon) < 4.2 }; if (S.dragon.met) { S.purse += 3; say(S, rules.waits ? 'The dragon had waited for the fox' : 'By luck, the fox was there for the dragon', C.good, 3); S.shake = 0.12; for (let k = 0; k < 12; k++) S.bits.push({ x: S.hill.dragon - 2 + U.hash(k, 1) * 4, y: 4 + U.hash(k, 2) * 3, t: -k * 0.04, seed: k, plain: true }); } else say(S, 'The dragon came on time. The fox had not', C.bad, 3); }
    if (fox.x > LONG - 1.6) { S.phase = 'home'; S.clock = 0; S.crossed++; S.paths.push(S.path); if (S.paths.length > 3) S.paths.shift(); say(S, S.dragon ? 'Home. Turn the page' : 'Home', C.good, 1); }
  }

  // ---------------------------------------------------------------- paper
  const CREAM = '#fff3da', INK = '#3a2430';
  // A cut-out: every shape is an SVG path. The whole figure gets a cream edge, as if cut from a sheet.
  function cutout(size, tall, shapes, edge = 13) {
    return GL.canvasTex(size, tall, (c) => {
      c.lineJoin = 'round'; const paths = shapes.map(([color, d]) => [color, new Path2D(d)]);
      for (const [color, path] of paths) if (color[0] !== '-') { c.strokeStyle = c.fillStyle = CREAM; c.lineWidth = edge * 2; c.stroke(path); c.fill(path); }
      for (const [color, path] of paths) { c.fillStyle = color.replace('-', ''); c.fill(path); c.save(); c.clip(path); c.globalAlpha = 0.10; c.fillStyle = '#2a1020'; for (let k = 0; k < 60; k++) { const x = U.hash(k, 1) * size, y = U.hash(k, 2) * tall; c.fillRect(x, y, 1 + U.hash(k, 3) * size * 0.08, 1); } c.restore(); }
    });
  }
  const dot = (x, y, r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
  const ART = {
    fox: [256, 232, [['#e8692a', 'M100 196C44 206 10 164 24 112C30 92 52 92 58 110C62 142 82 150 110 156Z'], ['-#fff6e6', 'M23 118C24 92 52 90 58 110C52 128 34 132 23 118Z'], ['#d23b3f', 'M96 122L30 104L38 138L96 146Z'], ['#e8692a', 'M94 214C84 166 98 128 130 124C162 126 170 168 162 214Z'], ['-#fff0d8', 'M124 214C118 178 130 152 150 150C166 164 166 190 162 214Z'], ['#e8692a', 'M94 64L88 10L130 42Z'], ['#e8692a', 'M128 44L148 6L170 56Z'], ['-#54243a', 'M100 52L97 26L117 42Z'], ['-#54243a', 'M140 44L149 22L160 50Z'], ['#e8692a', 'M84 96C80 60 100 40 132 40C170 42 198 70 234 92C238 100 230 108 220 108C190 120 160 130 128 128C100 126 86 114 84 96Z'], ['-#fff0d8', 'M146 127C172 104 206 90 233 94C238 102 230 108 220 108C196 119 172 126 146 127Z'], [`-${INK}`, dot(230, 94, 10)], [`-${INK}`, dot(160, 80, 10)], ['-#ffffff', dot(163, 76, 3.5)], ['#d23b3f', 'M92 120C120 138 150 138 170 122L174 142C150 158 112 158 88 142Z']], 9],
    leg: [48, 96, [['#5a2a34', 'M14 8L34 8L34 70L44 86L12 86Z']], 5],
    wing: [256, 110, [['#f2b134', 'M10 90C60 10 196 10 246 90C200 66 160 62 128 84C96 62 56 66 10 90Z'], ['-#e58a2c', 'M128 84C110 50 100 40 84 32C110 26 146 26 172 32C156 40 146 50 128 84Z']], 8],
    thorns: [256, 200, [['#7a3f8f', 'M14 200L34 92L62 150L88 34L118 146L140 14L166 146L194 52L214 158L236 96L246 200Z'], ['-#5a2b72', 'M14 200L60 172L128 184L196 168L246 200Z'], ['-#d06fb4', dot(88, 150, 9)], ['-#d06fb4', dot(172, 160, 9)]], 9],
    bud: [256, 200, [['#6da86a', 'M40 200C34 160 60 132 76 128C96 146 104 172 96 200Z'], ['#6da86a', 'M100 200C96 150 118 116 134 108C156 130 164 166 156 200Z'], ['#6da86a', 'M160 200C158 164 180 138 196 134C214 152 222 176 214 200Z'], ['-#e39ac4', 'M120 140C122 122 128 114 134 108C142 116 148 126 150 140Z']], 9],
    bug: [256, 190, [[INK, 'M20 142C20 106 48 92 72 100L80 168L38 168Z'], [INK, 'M70 160L60 186L80 186L96 160ZM130 160L122 186L142 186L156 160ZM190 160L186 186L206 186L214 160Z'], ['#d8393b', 'M58 166C52 80 108 30 156 32C214 38 244 100 240 166Z'], [`-${INK}`, 'M146 32L158 32L156 166L144 166Z'], [`-${INK}`, dot(104, 96, 15)], [`-${INK}`, dot(112, 140, 12)], [`-${INK}`, dot(194, 90, 15)], [`-${INK}`, dot(200, 138, 12)], ['-#fff6e6', dot(44, 128, 13)], [`-${INK}`, dot(40, 129, 6)]], 9],
    house: [256, 300, [['#8a3a48', 'M178 60L178 14L206 14L206 90Z'], ['#f0c27a', 'M44 300L44 140L212 140L212 300Z'], ['#c8453f', 'M14 152L128 40L242 152Z'], ['-#5a2a34', 'M100 300L100 220C100 190 156 190 156 220L156 300Z'], ['-#ffe9a0', 'M168 172L200 172L200 206L168 206Z'], ['-#ffe9a0', 'M56 172L88 172L88 206L56 206Z'], ['-#ffe9a0', dot(128, 108, 14)]], 9],
    fire: [160, 200, [['#7a4434', 'M10 178L150 178L140 198L20 198Z'], ['#ef6a2a', 'M80 8C104 50 146 78 132 134C126 164 104 180 80 180C54 180 32 162 28 132C24 100 46 92 52 62C62 74 68 80 70 92C82 70 86 40 80 8Z'], ['-#ffd35a', 'M82 92C96 112 110 122 104 148C100 166 90 172 80 172C66 172 56 162 56 146C56 130 68 126 72 112C78 118 80 122 82 92Z']], 8],
    dragon: [512, 512, [['#e2a13a', 'M84 330L22 318L62 372ZM64 262L4 232L52 302ZM86 196L34 142L112 168ZM140 142L112 74L180 116ZM74 402L14 404L68 440Z'], ['#b52f4c', 'M196 118L214 22L256 110Z'], ['#b52f4c', 'M252 112L292 26L306 124Z'], ['#cf3f55', 'M92 512C62 424 34 352 66 256C94 168 176 112 276 116C356 122 424 158 488 190C506 202 498 224 478 226L372 240L452 268C470 278 460 298 440 298L318 300C262 304 240 338 250 396C258 444 268 480 262 512Z'], ['-#f3c25e', 'M150 512C124 424 104 368 128 300C146 254 184 236 214 252C236 300 224 330 232 396C240 444 250 484 246 512Z'], ['-#cf8f3a', 'M118 340L226 344L226 356L120 352ZM126 394L232 396L233 408L129 406ZM140 448L242 448L244 460L143 460Z'], ['-#fff6e6', 'M470 226L458 252L444 229ZM432 232L420 256L406 235ZM434 266L424 246L412 256Z'], ['-#fff6e6', dot(288, 170, 24)], [`-${INK}`, dot(296, 172, 12)], [`-${INK}`, 'M252 138L322 154L318 166L250 150Z'], [`-${INK}`, dot(462, 194, 7)]], 12],
    tree: [180, 260, [['#6d4034', 'M80 170L102 170L106 260L74 260Z'], ['#3f8f78', 'M90 10C130 50 166 100 160 150C154 192 120 204 90 204C60 204 24 192 20 150C14 100 50 50 90 10Z'], ['-#56a88a', 'M90 10C104 24 118 40 130 58C100 90 70 120 62 190C40 182 22 168 20 150C14 100 50 50 90 10Z']], 8],
    cloud: [300, 140, [['#ffffff', 'M50 126C6 126 6 74 46 70C50 28 108 14 134 46C164 14 224 26 228 70C284 66 292 126 246 126Z']], 6],
    sun: [360, 200, [['#f6a93b', 'M20 198L50 160L8 138L58 122L34 78L86 88L88 34L130 68L156 14L188 60L230 18L240 74L294 54L282 106L338 104L302 142L352 164L310 198Z'], ['#ffd064', 'M70 198C70 40 290 40 290 198Z']], 8],
    grass: [128, 100, [['#5f9c4a', 'M26 100L30 60L36 60L38 100ZM86 100L90 44L96 44L98 100Z'], ['#ffffff', dot(32, 52, 17)], ['-#f2b134', dot(32, 52, 7)], ['#f7a8b8', dot(92, 34, 20)], ['-#f2b134', dot(92, 34, 8)]], 5],
  };
  function ridge(color, light2, seed) { return GL.canvasTex(1024, 256, (c) => { const y = (x) => 120 - 60 * Math.sin(x * 0.006 + seed) - 34 * Math.sin(x * 0.015 + seed * 2.3); const line = (o) => { c.beginPath(); c.moveTo(0, 256); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, y(x) + o); c.lineTo(1024, 256); }; line(-2); c.fillStyle = CREAM; c.fill(); line(8); c.fillStyle = color; c.fill(); c.save(); c.clip(); c.fillStyle = light2; for (let k = 0; k < 4; k++) { c.beginPath(); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, y(x) + 40 + k * 44); for (let x = 1024; x >= 0; x -= 8) c.lineTo(x, y(x) + 54 + k * 44); c.fill(); } c.restore(); }); }
  function pagePrint(side) {
    return GL.canvasTex(640, 640, (c) => {
      c.fillStyle = '#f0dfbe'; c.fillRect(0, 0, 640, 640); for (let k = 0; k < 900; k++) { c.fillStyle = k % 2 ? '#d9c39a30' : '#fff6e030'; c.fillRect(U.hash(k, 1, side) * 640, U.hash(k, 2, side) * 640, 2 + U.hash(k, 3) * 22, 1.5); }
      c.strokeStyle = '#b98a5a90'; c.lineWidth = 3; c.strokeRect(26, 26, 588, 588); c.lineWidth = 1.2; c.strokeRect(34, 34, 572, 572);
      const g = c.createLinearGradient(side ? 0 : 640, 0, side ? 110 : 530, 0); g.addColorStop(0, '#5a321e90'); g.addColorStop(1, '#5a321e00'); c.fillStyle = g; c.fillRect(0, 0, 640, 640);
    });
  }

  // ---------------------------------------------------------------- stage
  const LENS = 26, EYE = [0, 12.2, 31], LOOK = [0, 2.55, 0], MID = LONG / 2, DEEP = 1.15;
  // the camera leans in on the fox; at the turn of a page the whole book is in view
  const NEAR = 0.22;
  function project(x, y, z) { const v = tmp.p.set(x, y, z).project(stage.camera); return [(v.x + 1) * W / 2, (1 - v.y) * VIEW / 2]; }
  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.52); return c * (1.0 - dot(q, q) * 1.15); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 90), time = { value: 0 };
    scene.add(Glow.cover('uniform float uTime; void main() { vec2 p = vAt * vec2(1.6, 1.0); vec3 c = mix(vec3(0.020, 0.040, 0.075), vec3(0.055, 0.050, 0.105), vAt.y); c += vec3(0.16, 0.08, 0.02) * exp(-length((vAt - vec2(0.22, 1.0)) * vec2(1.5, 1.7)) * 2.6); c *= 0.9 + 0.2 * fbm(p * 5.0); gl_FragColor = vec4(c, 1.0); }', { uTime: time }), new T.HemisphereLight(0xdfe8ff, 0x8a6a5a, 1.05));
    const lamp = new T.DirectionalLight(0xffe0b0, 2.5); lamp.position.set(-9, 17, 15); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 4, far: 46 }); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.04; lamp.shadow.radius = 4; scene.add(lamp);
    const ember = new T.PointLight(0xff8a3a, 8, 7, 1.5); ember.position.set(0.4 - MID, BASE + 1, 1.4); scene.add(ember);
    const solid = (geometry, options, n) => { const mesh = n ? new T.InstancedMesh(geometry, Glow.clay(options), n) : new T.Mesh(geometry, Glow.clay(options)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
    const base = new Glow.Solid(); base.box(0, -0.78, 0.4, 26.6, 0.24, 13.2, light('#7c2f3c'), { bevel: 0.08 }); for (const q of [-1, 1]) for (let k = 0; k < 4; k++) base.box(q * 6.35, -0.62 + k * 0.145, 0.4, 12.6 - k * 0.12, 0.13, 12.3, light(k % 2 ? '#e6d2ab' : '#cdb58a'), { bevel: 0.02 }); base.box(0, -1.4, 11, 90, 0.8, 38, light('#1c2f3f'), { bevel: 0 }); solid(base.build(), { grain: 0.14, scale: 2.4, rim: [0.02, 0.02, 0.03] });
    const sheet = (map, extra = {}) => new T.MeshStandardMaterial({ map, roughness: 0.95, side: T.DoubleSide, ...extra }), prints = [0, 1].map(pagePrint);
    const flat = new T.PlaneGeometry(12.3, 12.1); flat.rotateX(-Math.PI / 2); [0, 1].forEach((k) => { const page = new T.Mesh(flat, sheet(prints[k])); page.position.set(k ? 6.2 : -6.2, -0.045, 0.4); page.receiveShadow = true; scene.add(page); });
    const leaf = new T.Mesh(new T.PlaneGeometry(12.3, 12.1, 18, 1), sheet(prints[1])); leaf.castShadow = true; leaf.material.emissive.set('#6a543c'); leaf.material.emissiveMap = prints[1]; leaf.frustumCulled = false; scene.add(leaf);
    // a cut-out that stands on a fold: the group turns round its foot
    const cut = (name, wide, map) => { const [w, h, shapes, edge] = map ? [1024, 256] : ART[name], tall = wide * h / w, geometry = new T.PlaneGeometry(wide, tall); geometry.translate(0, tall / 2, 0); const mesh = new T.Mesh(geometry, sheet(map || cutout(w, h, shapes, edge), { alphaTest: 0.5 })); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
    const back = [cut(null, 26, ridge('#e59a8c', '#eeb09c', 1.2)), cut(null, 26, ridge('#d57f86', '#de9490', 3.7))]; back[0].position.set(0, 0, -4.4); back[1].position.set(0, 0, -3.2); back[0].scale.set(0.98, 1.12, 1); back[1].scale.set(0.98, 0.72, 1);
    const sun = cut('sun', 6.4); sun.position.set(5.6, 3.6, -4.9); const clouds = [[-7, 7.0, 3.4], [-1.4, 8.4, 2.6], [9.2, 7.6, 2.8]].map(([x, y, w]) => { const m = cut('cloud', w); m.position.set(x, y, -4.7); return m; }), trees = [[-10.2, 1.7], [-3.2, 1.4], [-2.1, 1.9], [3.8, 1.5], [9.7, 1.8]].map(([x, w]) => { const m = cut('tree', w); m.position.set(x, 0, -2.1); return m; }), tufts = Array.from({ length: 9 }, (_, k) => { const m = cut('grass', 0.55 + U.hash(k, 1) * 0.25); m.userData.x = U.hash(k, 2); return m; });
    const things = { thorns: cut('thorns', 1.35), bud: cut('bud', 1.2), bug: cut('bug', 1.35), house: cut('house', 2.0), fire: cut('fire', 0.95), dragon: cut('dragon', 5.4) }; things.house.position.set(LONG - 1.1 - MID, BASE, -0.2); things.fire.position.set(0.4 - MID, BASE, 0.1);
    const fox = new T.Group(), body = cut('fox', 1.65), legs = [0, 1].map(() => { const m = cut('leg', 0.24); m.geometry.translate(0, -0.48, 0); return m; }), wing = cut('wing', 2.1); fox.add(body, ...legs, wing); body.position.y = 0.24; wing.position.set(0, 1.55, 0.05); legs[0].position.set(-0.10, 0.45, 0.06); legs[1].position.set(0.16, 0.45, -0.06); scene.add(fox);
    const block = new Glow.Solid(); block.box(0, 0.5, 0, 0.98, 1, DEEP, [1, 1, 1], { bevel: 0 }); const lid = new Glow.Solid(); lid.box(0, -0.10, 0, 1.0, 0.22, DEEP + 0.12, light('#9cc653'), { bevel: 0.03 });
    const columns = solid(block.build(), { grain: 0.10, scale: 3, rim: [0, 0, 0], color: 'float wave = vSpot.y * 1.15 + 0.22 * sin(vSpot.x * 0.9) + 0.1 * sin(vSpot.x * 2.3), band = fract(wave); vec3 a = vec3(0.030, 0.165, 0.190), b = vec3(0.055, 0.260, 0.260), e = vec3(0.90, 0.80, 0.60); vec3 soil = mix(a, b, step(0.5, band)); soil = mix(soil, e, smoothstep(0.035, 0.015, abs(band - 0.5)) * 0.75); diffuseColor.rgb = soil * (0.92 + 0.12 * hash2(vec2(floor(vSpot.x + 0.5), 1.0)));' }, LONG), caps = solid(lid.build(), { grain: 0.16, scale: 5, rim: [0, 0, 0] }, LONG);
    const disc = new Glow.Solid(); disc.turned([[0.20, -0.04], [0.25, -0.03], [0.25, 0.03], [0.20, 0.04], [0.17, 0.02], [0, 0.02]], 18, [light('#ffc93c'), light('#ffc93c'), light('#ffe07a'), light('#f0a020'), light('#ffc93c')], { smooth: false, glow: 0.25 }); const coins = solid(disc.build(), { grain: 0, rough: 0.35, metal: 0.4 }, 40);
    const lines = Glow.lines(200, W, VIEW), dots = Glow.sprites(700); scene.add(lines, dots);
    return (stage = { view, scene, camera, time, ember, leaf, back, sun, clouds, trees, tufts, things, fox, body, legs, wing, columns, caps, coins, lines, dots });
  }
  const tmp = T && { m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), p: new T.Vector3(), s: new T.Vector3() };
  const GOLD = [2.8, 1.8, 0.5], TRAIL = [0.20, 0.035, 0.03], HURT = [2.6, 0.5, 0.6];

  function render(ctx, S) {
    const s = open(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { t, w, fox } = S, { dots, lines } = s; s.time.value = t; dots.begin(); lines.begin();
    const up = S.phase === 'rise' ? S.clock / 1.05 : S.phase === 'fold' ? 1 - ease(S.clock / 0.34) : S.phase === 'turn' ? 0 : 1.6, stand = (x, late = 0) => (S.phase === 'fold' ? clamp(up, 0, 1) : spring((up - late - (x + MID) * 0.018) / 0.62));
    const lay = (mesh, v) => { mesh.rotation.x = -(1 - v) * Math.PI * 0.496; mesh.visible = v > 0.01; };
    const put = (mesh, k, x, y, z, sx, sy, sz, rx = 0, ry = 0) => { tmp.q.setFromEuler(tmp.e.set(rx, ry, 0, 'YXZ')); tmp.m.compose(tmp.p.set(x, y, z), tmp.q, tmp.s.set(sx, sy, sz)); mesh.setMatrixAt(k, tmp.m); };
    w.floor.forEach((h, i) => { const x = i + 0.5 - MID, v = Math.max(0.04, stand(x) * h), gone = h ? 1 : 0; put(s.columns, i, x, 0, 0, gone, v, gone); put(s.caps, i, x, v, 0, gone, gone * clamp(v, 0, 1), gone); });
    s.columns.instanceMatrix.needsUpdate = s.caps.instanceMatrix.needsUpdate = true;
    lay(s.back[0], stand(-6, 0.1)); lay(s.back[1], stand(0, 0.05)); lay(s.sun, stand(3, 0.2)); s.clouds.forEach((m, k) => { lay(m, stand(k * 5 - 8, 0.2)); m.position.x += 0; m.position.y = [7.0, 8.4, 7.6][k] * stand(k * 5 - 8, 0.2) + Math.sin(t * 0.7 + k * 2) * 0.14; }); s.sun.position.y = 3.6 * stand(3, 0.2); s.trees.forEach((m) => { lay(m, stand(m.position.x)); m.rotation.z = Math.sin(t * 1.3 + m.position.x) * 0.02; });
    s.tufts.forEach((m) => { const i = Math.floor(m.userData.x * (LONG - 1)), x = i + 0.5 - MID, h = w.floor[i]; m.position.set(x, h * stand(x), DEEP / 2 + 0.02); lay(m, h && !w.things.some((q) => i >= q.x && i <= q.x + q.wide) ? stand(x, 0.1) : 0); m.rotation.z = Math.sin(t * 2 + i) * 0.05; });
    const { things } = s; for (const [k, m] of [['house', things.house], ['fire', things.fire]]) { const v = stand(m.position.x, 0.1); m.position.y = w.floor[k === 'fire' ? 0 : LONG - 1] * stand(m.position.x); lay(m, v); } things.fire.scale.set(1 + 0.05 * Math.sin(t * 11), 1 + 0.08 * Math.sin(t * 9), 1); s.ember.intensity = 9 + 2 * Math.sin(t * 13); dots.put(things.fire.position.x, BASE + 0.6, 0.4, 1.0, [2.4, 0.9, 0.2], 0.2 * stand(-MID)); dots.put(things.house.position.x, BASE + 0.9, 0.3, 0.9, GOLD, 0.12 * clamp(stand(MID), 0, 1));
    // what stands in the way
    for (const k of ['thorns', 'bud', 'bug']) things[k].visible = false;
    for (const q of w.things) {
      if (q.kind === 'hole' && !q.soft) { const x = q.x + 1 - MID; dots.put(x, 0.02, 0.2, 0.9, [0.02, 0.005, 0.02], 0.9 * stand(x), DOT.puff, { solid: 1, tall: 0.35 }); }
      if (q.kind === 'thorns') { const m = things[q.soft ? 'bud' : 'thorns'], x = q.x + 0.5 - MID; m.position.set(x, BASE * stand(x), 0.12); lay(m, stand(x, 0.12)); m.rotation.z = Math.sin(t * 2.4) * 0.04; m.scale.setScalar(q.soft && q.flat ? 0.75 : 1); }
      if (q.kind === 'bug') { const m = things.bug, still = q.soft, x = (still ? q.x + q.wide * 0.5 : bugAt(q, fox.time)) - MID; m.position.set(x, BASE * stand(x), 0.12); lay(m, stand(x, 0.12)); m.scale.set(still || Math.cos(fox.time * 1.5 + q.x) < 0 ? 1 : -1, q.flat && !still ? 0.22 : still ? 0.82 + 0.04 * Math.sin(t * 2) : 1 + 0.05 * Math.sin(t * 16), 1); if (still && !q.flat && S.phase === 'run') S.doze = project(x + 0.7, BASE + 1.4, 0.2); }
    }
    // the dragon, and the clock that calls it
    const d = S.dragon, dv = d ? (S.phase === 'fold' ? up : spring(d.t / 0.7) * (d.met ? 1 : 1 - ease((d.t - 1.5) / 0.4))) : 0; things.dragon.position.set(S.hill.dragon - MID, 1.2, -1.3); things.dragon.scale.x = fox.x < S.hill.dragon ? -1 : 1; lay(things.dragon, clamp(dv, 0, 1.2)); things.dragon.rotation.z = Math.sin(t * 3) * 0.04;
    if (d?.met && dv > 0.8) for (let k = 0; k < 16; k++) { const a = (t * 1.6 + k / 16) % 1, side = things.dragon.scale.x; dots.put(things.dragon.position.x + side * (2.4 + a * 2.6), 4.9 - a * 0.7 + Math.sin(k * 7) * 0.4 * a, -1.1 + a, 0.22 + a * 0.4, [3, 1.2 - a * 0.7, 0.2], (1 - a) * 0.55, DOT.puff, { turn: k }); }

    // the way the fox went before
    S.paths.forEach((path, n) => path.forEach(([x, y], k) => { if (k % 2 === 0) dots.put(x - MID, y + 0.55, 0.75, 0.075, TRAIL, 0.85 * (0.4 + 0.6 * (n + 1) / S.paths.length) * clamp(up, 0, 1), DOT.disc, { solid: 1 }); }));
    let n = 0; for (const c of S.hill.coins) if (!c.got) { const x = c.x - MID, v = stand(x, 0.25); put(s.coins, n++, x, c.y * v + Math.sin(t * 3 + c.x) * 0.07, 0, v, v, v, Math.PI / 2, t * 2.5 + c.x); }
    if (S.heap) {
      const { x, y } = S.heap, px = x - MID, v = clamp(up, 0, 1), hidden = S.buried, pulse = 0.6 + 0.4 * Math.sin(t * 5); for (let k = 0; k < Math.min(7, S.heap.n); k++) put(s.coins, n++, px + (U.hash(k, 1) - 0.5) * 0.6, y * v + 0.06 + Math.floor(k / 3) * 0.09, (U.hash(k, 2) - 0.5) * 0.5, v, v, v, 0, k);
      const tint = hidden || S.adrift ? HURT : GOLD; lines.put([px, y + 0.1, 0.7], [px, y + 3.2, 0.7], 16, tint, 0.55 * v * pulse, 0); dots.put(px, y + 0.3, 0.8, 0.8, tint, 0.45 * v); if (hidden || S.adrift) { dots.put(px, y + 0.35, 0.85, 0.5 + 0.06 * Math.sin(t * 6), HURT, v, DOT.ring); for (const q of [-1, 1]) lines.put([px - 0.2, y + 0.35 - q * 0.2, 0.85], [px + 0.2, y + 0.35 + q * 0.2, 0.85], 4, HURT, v); }
    }
    s.coins.count = n; s.coins.instanceMatrix.needsUpdate = true;
    for (const b of S.bits) if (b.t > 0) { const v = b.t / 0.7; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + b.seed; dots.put(b.x - MID + Math.cos(a) * v * 0.9, b.y + Math.sin(a) * v * 0.9 - v * v * 0.8, 0.7, 0.09 * (1 - v), GOLD, 1 - v, DOT.disc); } if (!b.plain) dots.put(b.x - MID, b.y, 0.7, 0.3 + v * 0.5, GOLD, (1 - v) ** 2, DOT.ring); }

    // the fox
    const run = S.phase === 'run' && fox.ground && !fox.stuck, swing = fox.climbing ? Math.sin(t * 18) * 0.7 : run ? Math.sin(fox.x * 5.2) * 0.85 : fox.ground ? 0 : 0.7, gone = S.phase === 'fold' || S.phase === 'turn'; s.fox.visible = !gone || !fox.dead;
    s.fox.position.set(fox.x - MID, (S.phase === 'rise' || gone ? BASE * clamp(stand(fox.x - MID), 0, 1.1) : fox.y) + (run ? Math.abs(Math.sin(fox.x * 5.2)) * 0.09 : 0), 0.34); s.fox.rotation.set(gone || S.phase === 'rise' ? -(1 - clamp(stand(fox.x - MID, 0.15), 0, 1.1)) * Math.PI * 0.49 : 0, 0, fox.dead ? fox.spin || 0 : S.phase === 'home' ? Math.sin(t * 12) * 0.12 : fox.climbing ? 0.75 : fox.gliding ? -0.12 : clamp(fox.vy * 0.025, -0.35, 0.3) * (fox.ground ? 0 : 1)); s.fox.scale.set(1.12, 1.12 + (fox.ground ? 0.03 * Math.sin(t * 7) : 0.05), 1);
    s.legs[0].rotation.z = swing; s.legs[1].rotation.z = -swing; s.wing.visible = Boolean(fox.gliding) && !fox.dead; s.wing.rotation.z = Math.sin(t * 6) * 0.08;
    if (S.mine && S.phase === 'run' && fox.time < 1.2) dots.put(fox.x - MID, fox.y + 0.9, 0.7, 1.15, GOLD, 0.8 * (1 - fox.time / 1.2), DOT.ring);

    // the page that turns
    const turning = S.phase === 'turn'; s.leaf.visible = turning; s.columns.visible = s.caps.visible = !turning;
    if (turning) { const v = ease(S.clock / 0.62), a = s.leaf.geometry.attributes.position, long = 12.3, cols = 19, bend = Math.sin(v * Math.PI) * 1.1; let x = 0, y = 0.03; for (let i = 0; i < cols; i++) { const angle = v * Math.PI + bend * (0.5 - i / (cols - 1)); for (let row = 0; row < 2; row++) a.setXYZ(row * cols + i, x, Math.max(0.03, y), row ? 6.45 : -5.65); x += Math.cos(angle) * long / (cols - 1); y += Math.sin(angle) * long / (cols - 1); } a.needsUpdate = true; s.leaf.geometry.computeVertexNormals(); }
    for (let k = 0; k < 26; k++) { const a = (U.hash(k, 4) + t * 0.012) % 1; dots.put((a - 0.5) * 26, 2 + U.hash(k, 5) * 8, 3 + U.hash(k, 6) * 4, 0.035, GOLD, 0.35 * Math.sin(a * Math.PI), DOT.disc); }
    dots.end(); lines.end(); const { x: cx, y: cy, near } = S.cam, z = 1 - NEAR * near; s.camera.position.set(cx * near + Math.sin(t * 0.22) * 0.9 + Math.sin(t * 83) * S.shake, LOOK[1] + cy * near + (EYE[1] - LOOK[1]) * z + Math.sin(t * 97) * S.shake, EYE[2] * z); s.camera.lookAt(cx * near, LOOK[1] + cy * near, 0); s.camera.updateMatrixWorld();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.22, time: t });
  }

  // ---------------------------------------------------------------- the panel
  const CW = (W - 24 - 8) / 2, CARDS = [...RULES, null].map((rule, k) => ({ rule, x: 12 + (k % 2) * (CW + 8), y: VIEW + 10 + Math.floor(k / 2) * 65, w: CW, h: 57 }));
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    for (const { rule, x, y, w, h } of CARDS) {
      if (!rule) { [['Coins', S.purse, C.yellow], ['Falls', S.falls, C.bad], ['Home', S.crossed, C.good]].forEach(([label, v, tint], k) => { const cx = x + 52 + k * 100; U.text(ctx, String(v), cx, y + 27, tint, 25, 'center'); U.text(ctx, label, cx, y + 49, C.mute, 17, 'center'); }); continue; }
      const on = S.rules[rule.k], clash = S.rules.fresh && S.rules.stays && (rule.k === 'fresh' || rule.k === 'stays'), tint = clash ? C.bad : C.yellow; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = on ? '#2c2a24' : C.bg2; ctx.fill(); ctx.strokeStyle = on ? tint : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x + 14, y + 17, 42, 24, 12); ctx.fillStyle = on ? tint : C.line; ctx.fill(); U.circle(ctx, x + (on ? 44 : 26), y + 29, 8.5, on ? C.bg : C.ink);
      U.text(ctx, rule.name, x + 70, y + 25, C.ink, 19); U.text(ctx, rule.from, x + 70, y + 46, on ? tint : C.mute, 16);
    }
  }
  function overlay(ctx, S) {
    if (S.line) { const { text, tone, t } = S.line, v = ease(t * 5); ctx.save(); ctx.globalAlpha = v; ctx.font = U.font(19, 600); const wide = ctx.measureText(text).width; ctx.fillStyle = '#f7e9cc'; ctx.beginPath(); ctx.roundRect(W / 2 - wide / 2 - 20, VIEW - 47, wide + 40, 36, 5); ctx.fill(); if (tone) { ctx.fillStyle = tone === C.bad ? '#c22a50' : tone === C.good ? '#2c8a5b' : '#c08a1e'; ctx.fillRect(W / 2 - wide / 2 - 20, VIEW - 47, 6, 36); } U.text(ctx, text, W / 2 + 2, VIEW - 23, INK, 18, 'center'); ctx.restore(); }
    if (S.doze && S.phase === 'run') { for (let k = 0; k < 2; k++) { const v = (S.t * 0.6 + k / 2) % 1; ctx.globalAlpha = Math.sin(v * Math.PI); U.text(ctx, 'z', S.doze[0] + v * 14, S.doze[1] - v * 20, C.ink, 14 + v * 8); } ctx.globalAlpha = 1; } S.doze = null;
    if (!S.rules.waits && !S.dragon && S.phase === 'run') { const [x, y] = project(S.hill.dragon - MID, 6.7, -1.3), v = clamp(S.fox.time / CLOCK, 0, 1); U.circle(ctx, x, y, 17, '#f7e9cc'); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.stroke(); ctx.fillStyle = '#cf3f55'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 13, -Math.PI / 2, -Math.PI / 2 + v * TAU); ctx.fill(); ctx.lineWidth = 1; }
  }

  const TOUR = [['waits', 'safe'], [], ['stays'], ['stays', 'fresh'], ['climb', 'waits'], ['fresh', 'waits', 'safe']];
  const WHY = {
    fresh: 'Rogue: a hill made in advance holds no surprise for whoever made it, so the program builds a new one for every game.', safe: 'Super Mario Bros.: players should come to understand the game by playing it, so the first of everything stands where a mistake costs nothing.', waits: 'Half-Life: a scene on a clock plays whether or not anybody is there, so events start where the player walks.', stays: 'Dark Souls: a fall should matter without costing an hour, so what you carried waits where you fell. Fall again before you reach it, and it is gone.', climb: 'Breath of the Wild: every wall is a way up and every height a way across. A level built on walls has to find another way to teach.',
  };
  function reader(S) { S.knows = new Set(); S.same = 0; if (S.hill) S.hill.name = ''; S.heap = null; S.purse = 6; S.paths = []; S.page = 0; }
  function toggle(S, k) { S.rules = { ...S.rules, [k]: !S.rules[k] }; S.last = S.rules[k] ? k : RULES.find((r) => S.rules[r.k])?.k || null; reader(S); S.falls = S.crossed = 0; S.phase = 'fold'; S.clock = 0; }

  define('genre-inventions-and-design-grammar', {
    h: H, fidelity: 'playable',
    modelNote: 'Each switch is a tiny stand-in for one rule of a much larger game. The hills, the fox and the numbers are made up for the demo. When nobody plays, a small program does: it knows nothing about a danger until the first meeting, and after that it jumps in time as well as it can. What happens when rules meet is not scripted.',
    play: { controls: 'tap to jump', tap: 'Space' },
    hint: 'The fox runs by itself. Tap or press Space to jump, and hold to glide when climbing is on. Each card borrows one rule from a landmark game. Switch one on and watch which problem goes away, then switch two on and see whether they get along. The dotted line is the way the fox went before. Keys 1 to 5 switch the cards.',
    watch: 'A fox crosses a hill, and each card is one rule borrowed from a landmark game. With two of them on, the first danger is harmless and the dragon waits for the fox. Then they go off, and the fox learns about thorns by falling on them.',
    params: [],
    init() { const S = { t: 0, random: U.rng(8), rules: { waits: true, safe: true }, last: 'safe', tour: 0, pages: 0, falls: 0, crossed: 0, bits: [], shake: 0, cam: { x: -3, y: 0.3, near: 0 }, mine: false, hold: false, clock: 0, foot: [1, BASE], line: null }; reader(S); turnPage(S); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt; S.clock += dt; if (S.line) S.line.t += dt; if (S.dragon) S.dragon.t += dt; S.shake = toward(S.shake, 0, 5, dt); const c = S.cam; c.near = toward(c.near, S.phase === 'fold' || S.phase === 'turn' ? 0 : 1, 2.2, dt); c.x = toward(c.x, clamp(S.fox.x + 1.5 - MID, -3.0, 3.0), 3, dt); c.y = toward(c.y, 0.3 + clamp((S.fox.y - BASE) * 0.12, 0, 0.6), 3, dt); S.bits.forEach((b) => { b.t += dt; }); S.bits = S.bits.filter((b) => b.t < 0.7);
      if (S.mine === I.auto) { S.mine = !I.auto; if (S.mine && !(m.clicked && m.y > VIEW)) { reader(S); S.falls = S.crossed = 0; S.phase = 'fold'; S.clock = 0; } S.pages = 0; }
      let jump = false;
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 40000 || !I.lastInput; const card = m.clicked ? CARDS.find((c) => c.rule && m.x > c.x && m.x < c.x + c.w && m.y > c.y - 4 && m.y < c.y + c.h + 4) : null, key = RULES.findIndex((_, k) => I.pressed.has(`Digit${k + 1}`));
        if (card || key >= 0) toggle(S, (card ? card.rule : RULES[key]).k);
        jump = m.clicked ? m.y < VIEW : I.pressed.has('Space') || I.pressed.has('ArrowUp'); S.hold = (m.down && m.y < VIEW) || I.keys.has('ArrowUp') || (I.keys.has('Space') && !m.down);
        S.early = jump ? 0.12 : (S.early || 0) - dt; jump = S.early > 0;
      }
      if (S.phase === 'run') { let left = dt; while (left > 1e-5 && S.phase === 'run') { const h = Math.min(left, 1 / 60); left -= h; const input = S.mine ? { jump, hold: S.hold } : decide(S, S.fox); if (jump && (S.fox.ground || S.fox.climbing)) S.early = 0; live(S, h, input); jump = false; } }
      else if (S.phase === 'fallen') { const f = S.fox; f.vy -= 26 * dt; f.y += f.vy * dt; f.spin = (f.spin || 0) + dt * 9; if (S.clock > 0.95) { S.phase = 'fold'; S.clock = 0; } }
      else if (S.phase === 'home') { if (S.clock > 0.7) { S.phase = 'fold'; S.clock = 0; } }
      else if (S.phase === 'fold') { if (S.clock > 0.36) { S.phase = 'turn'; S.clock = 0; S.pages++; } }
      else if (S.phase === 'turn') { if (S.clock > 0.64) { if (!S.mine && S.pages > [1, 3, 4, 4, 2, 3][S.tour]) { S.tour = (S.tour + 1) % TOUR.length; S.pages = 0; S.rules = Object.fromEntries(TOUR[S.tour].map((k) => [k, true])); S.last = TOUR[S.tour].at(-1) || null; reader(S); S.falls = S.crossed = 0; } turnPage(S); } }
      else if (S.clock > 0.8) { S.phase = 'run'; S.clock = 0; }
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); overlay(ctx, S); panel(ctx, S);
      const clash = S.rules.fresh && S.rules.stays; U.captions = [{ color: clash ? C.bad : S.last ? C.yellow : C.mute, caption: clash ? 'Two good rules that disagree. The coins wait at a place on the old hill, and the hill is new every time. Dark Souls can use its rule because its world stays put.' : S.last ? WHY[S.last] : 'No borrowed rule. The fox learns every danger by falling, the dragon keeps to its clock, and after a few pages the hill has nothing left to show.' }];
    },
  });
})();
