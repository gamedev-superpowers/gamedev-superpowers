// needs: clayworks
// Parry, block and stamina: our robot holds a frying pan, and a toad with a sword has all evening. Four rules keep the lazy
// ways to play from winning. Switch one off and the player who does only that wins, or never loses. Forty fights are fought
// out of sight for every number in the panel, with the same code as the fight in the picture.
(() => {
  const { U, GL, Glow, Works, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { TAU, ease, toward, V, Clay, orb, egg, melt, mesh, inside, slab, say } = Works;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 372, PANEL = 236, H = VIEW + PANEL, FIGHTS = 40;
  const RULES = [
    { k: 'leak', name: 'A held pan leaks', bot: 'hold', who: 'Only holds' },
    { k: 'mash', name: 'Mashing does not parry', bot: 'mash', who: 'Only mashes' },
    { k: 'price', name: 'Swings cost stamina', bot: 'swing', who: 'Only swings' },
    { k: 'tongue', name: 'A tongue beats a parry', bot: 'parry', who: 'Only parries' },
  ];

  // ---------------------------------------------------------------- the fight. The picture and the four bots use the same code
  const MOVES = {
    slash: { wind: [0.74], hurt: 21, guard: 24 },
    double: { wind: [0.66, 0.40], hurt: 14, guard: 17 },
    tongue: { wind: [0.92], hurt: 44, guard: 0, grab: true },
  };
  const WINDOW = 0.15, MASH = 0.34, SWING = 0.44, CONTACT = 0.17, HOP = 0.5, REST = 0.62, OPEN = 1.55, PRICE = 26, REFILL = 40;
  // rules: leak (a held pan lets damage through), mash (quick taps do not parry), price (a swing costs stamina),
  // tongue (one attack no pan can parry)
  const newFight = (seed) => ({ t: 0, random: U.rng(seed), news: [], me: { hp: 100, st: 100, mode: 'free', since: 0, press: -9, armed: -9, spent: -9, hold: false }, toad: { hp: 124, mode: 'wait', since: 0, rest: 1.1, move: null, hit: 0, wary: false }, idle: 0, over: null });
  const enter = (who, mode, t) => { who.mode = mode; who.since = t; };
  // input: { press, hold, swing, hop }
  function step(f, dt, input, rules) {
    const { me, toad, news } = f, t = (f.t += dt), out = (k, more) => news.push({ k, ...more });
    if (f.over) return;
    if (me.mode === 'swing' && t - me.since > SWING) enter(me, 'free', t);
    if (me.mode === 'hop' && t - me.since > HOP) enter(me, 'free', t);
    if (me.mode === 'hurt' && t - me.since > 0.36) enter(me, 'free', t);
    if (me.mode === 'broken' && t - me.since > 1.5) { enter(me, 'free', t); me.st = 45; }
    if (input.press) { if (!rules.mash || t - me.press > MASH) me.armed = t; me.press = t; }
    me.hold = input.hold && me.mode === 'free';
    if (input.swing && me.mode === 'free' && me.st > 0) { enter(me, 'swing', t); me.done = false; spend(me, rules.price ? PRICE : 0, t); out('swing'); me.hold = false; }
    else if (input.hop && me.mode === 'free' && me.st > 0) { enter(me, 'hop', t); spend(me, rules.price ? 16 : 0, t); out('hop'); }
    if (me.mode === 'swing' && !me.done && t - me.since > CONTACT) { me.done = true; const open = toad.mode === 'open', hurt = open ? 10 : 8.5; toad.hp -= hurt; out('bonk', { hurt, open }); }
    if (t - me.spent > REST && !me.hold && me.mode !== 'broken') me.st = Math.min(100, me.st + REFILL * dt);
    if (me.mode === 'free' && !me.hold && toad.mode !== 'open' && toad.mode !== 'wind') f.idle += dt;
    if (toad.hp <= 0) { f.over = 'won'; out('won'); return; }

    if (toad.mode === 'wait' && t - toad.since > toad.rest) {
      const grab = rules.tongue && f.random() < (toad.wary ? 0.92 : 0.16), name = grab ? 'tongue' : f.random() < 0.62 ? 'slash' : 'double';
      toad.move = MOVES[name]; toad.name = name; toad.hit = 0; toad.wary = false; toad.due = t + toad.move.wind[0]; enter(toad, 'wind', t); out('wind', { name });
    } else if (toad.mode === 'wind' && t >= toad.due) land(f, rules, out);
    else if (toad.mode === 'after' && t - toad.since > 0.6 || toad.mode === 'open' && t - toad.since > toad.long) { enter(toad, 'wait', t); toad.rest = 0.35 + f.random() * 0.6; }
    if (me.hp <= 0) { f.over = 'lost'; out('lost'); }
  }
  function spend(me, n, t) { if (!n) return; me.st -= n; me.spent = t; if (me.st <= 0) me.st = 0; }
  function land(f, rules, out) {
    const { me, toad } = f, { move } = toad, t = f.t, last = toad.hit === move.wind.length - 1, early = t - me.armed, armed = early <= WINDOW && (me.mode === 'free');
    const pass = () => { if (last) enter(toad, 'after', t); else { toad.hit++; toad.due = t + move.wind[toad.hit]; } };
    if (me.mode === 'hop') { out('miss', { grab: move.grab }); if (move.grab) { toad.long = 1.0; enter(toad, 'open', t); } else pass(); return; }
    if (armed && !move.grab) { out('parry', { last }); me.armed = -9; if (last) { toad.long = OPEN; toad.wary = true; enter(toad, 'open', t); } else pass(); return; }
    // The tongue catches a pan that is thrown at it. A pan that is held up in time stops it.
    if (me.hold && !(move.grab && early < 0.4)) {
      if (rules.leak) { me.hp -= move.hurt * 0.3; me.st -= move.guard || 20; me.spent = t; }
      out('block', { leak: rules.leak, grab: move.grab }); if (me.st <= 0) { me.st = 0; enter(me, 'broken', t); out('break'); } pass(); return;
    }
    me.hp -= move.hurt; if (me.mode !== 'broken') enter(me, 'hurt', t); out('hurt', { grab: move.grab, early: t - me.press }); pass();
  }

  // Four players who know one trick, and one who watches the toad. All of them hit a toad that sees stars.
  const BOTS = {
    hold: () => ({ hold: true }),
    mash: (f, b, dt) => { const { toad } = f; b.next = (b.next ?? 0) - dt; if (toad.mode === 'open') return { swing: true }; if (toad.mode === 'wind' && toad.name === 'tongue') return { hop: toad.due - f.t < 0.2 }; const press = b.next <= 0; if (press) b.next = 0.10 + f.random() * 0.05; return { press, hold: b.next > 0.06 }; },
    swing: () => ({ swing: true }),
    parry: (f, b) => { const { toad } = f; if (toad.mode === 'open') return { swing: true }; return { press: tap(f, b, 0.035) }; },
    read: (f, b) => {
      const { toad, me } = f; if (toad.mode === 'open') return { swing: me.st > 0 }; if (toad.mode === 'wind') { if (toad.name === 'tongue') return { hop: toad.due - f.t < 0.22 + b.late * 0.5, hold: false }; return { press: tap(f, b, 0.055) }; }
      if (toad.mode === 'after' && f.t - toad.since < 0.12 && me.st > 55) return { swing: true };
      return {};
    },
  };
  // One press for each hit, a little early or late.
  function tap(f, b, miss) { const { toad } = f; if (toad.mode !== 'wind') return false; if (b.for !== toad.due) { b.for = toad.due; b.late = (f.random() + f.random() + f.random() - 1.5) * 1.15 * miss; b.did = false; } if (b.did || f.t < toad.due - 0.075 + b.late) return false; b.did = true; return true; }
  const known = new Map();
  // Forty fights out of sight. Returns how many were won, and whether some never ended.
  function season(bot, rules) {
    const key = bot + RULES.map((r) => +rules[r.k]).join(''); if (known.has(key)) return known.get(key);
    let won = 0, time = 0, stuck = 0;
    for (let k = 0; k < FIGHTS; k++) {
      const f = newFight(100 + k), mind = { late: 0 };
      while (!f.over && f.t < 60) { step(f, 1 / 60, BOTS[bot](f, mind, 1 / 60), rules); f.news.length = 0; }
      if (f.over === 'won') { won++; time += f.t; } else if (!f.over) stuck++;
    }
    known.set(key, { won, stuck, time: time / Math.max(1, won) }); return known.get(key);
  }

  // ---------------------------------------------------------------- the toad
  const HOME = [1.32, 0, -0.28], STAND = [-1.02, 0, 0.5], AHEAD = Math.atan2(STAND[0] - HOME[0], STAND[2] - HOME[2]);
  const MOUTH = 1.33;
  function toad() {
    const green = light('#7f9c3c'), moss = light('#4b6a2c'), cream = light('#efe0b0'), robe = light('#23356b'), trim = light('#f3ead2'), red = light('#c92f2a'), gold = light('#f1b73a'), ink = light('#15110f'), straw = light('#dcb164'), straw2 = light('#b98740'), steel = light('#dfe7ee');
    const body = Works.skin((x, y, z) => {
      let d = egg(x, y, z, 0, 0.72, 0, 0.60, 0.62, 0.52); d = melt(d, egg(x, y, z, 0, 1.36, 0.10, 0.63, 0.37, 0.50), 0.22);
      for (const s of [-1, 1]) { d = melt(d, orb(x, y, z, s * 0.36, 1.70, 0.18, 0.165), 0.12); d = melt(d, orb(x, y, z, s * 0.52, 0.98, 0.02, 0.18), 0.16); }
      return d;
    }, [-0.85, 0.02, -0.72], [0.85, 1.98, 0.75], 0.05, (x, y, z, n) => {
      const lip = MOUTH + 0.05 * Math.cos(x * 4.4) - 0.02; if (z > 0.1 && Math.abs(y - lip) < 0.024 && Math.abs(x) < 0.56) return ink;
      const neck = (y - 0.78) * 0.62 - Math.abs(x); if (y < 1.12 && !(z > 0 && neck > 0)) return y > 1.06 || (z > 0 && neck > -0.055) ? trim : Math.abs(((x * 5 + y * 5) % 1 + 1) % 1 - 0.5) < 0.09 && Math.abs(((x * 5 - y * 5) % 1 + 1) % 1 - 0.5) < 0.09 ? trim : robe;
      if (y < lip) return cream; const spot = U.vnoise(x * 7 + 9, z * 7 + y * 5 + 9, 4); return spot > 0.66 ? moss : n[1] < -0.2 ? cream : green;
    });
    const root = new T.Group(), torso = new T.Group(), wet = Glow.clay({ rough: 0.42, grain: 0.14, scale: 9, rim: [0.55, 0.26, 0.09] }), dry = Glow.clay({ rough: 0.9, grain: 0.3, scale: 12, rim: [0.5, 0.24, 0.08], side: T.DoubleSide }), blade = Glow.clay({ rough: 0.16, metal: 0.35, grain: 0.02, rim: [0.5, 0.4, 0.3], shine: 0.6 });
    torso.add(mesh(body, wet)); root.add(torso);
    const skirt = new Clay().pot([[0.60, 0.10], [0.62, 0.16], [0.60, 0.52], [0.63, 0.60]], [trim, robe, robe], { n: 30 }).pot([[0.635, 0.56], [0.65, 0.60], [0.65, 0.76], [0.62, 0.80]], red, { n: 30 }).pad(-0.12, 0.68, 0.62, 0.2, 0.17, 0.1, 0.05, red);
    for (const k of [-1, 1]) skirt.at(-0.12 + k * 0.07, 0.44, 0.66, 0.1, 0, k * 0.22).pad(0, 0, 0, 0.1, 0.36, 0.03, 0.012, red); torso.add(mesh(skirt.build(), dry));
    const eyes = new Clay(); for (const s of [-1, 1]) eyes.ball(s * 0.385, 1.70, 0.27, 0.165, 0.165, 0.135, gold, { glow: 0.16 }).ball(s * 0.40, 1.70, 0.385, 0.098, 0.042, 0.03, ink); torso.add(mesh(eyes.build(), Glow.clay({ rough: 0.12, grain: 0.02, rim: [0.2, 0.12, 0.05] })));
    const lids = [-1, 1].map((s) => { const m = mesh(new Clay().sheet(16, 6, (u, v) => { const a = -u * TAU, b = v * Math.PI / 2, q = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)]; return [q.map((w) => w * 0.188), q]; }, moss).build(), wet); m.position.set(s * 0.382, 1.70, 0.255); torso.add(m); return m; });
    const hat = mesh(new Clay().pot([[0.66, 0], [0.68, 0.01], [0.50, 0.12], [0.34, 0.22], [0.17, 0.32], [0, 0.40]], [straw2, straw, straw2, straw, straw2], { n: 36 }).pot([[0.24, 0.01], [0.27, 0.05], [0.27, 0.0]], red).build(), dry); torso.add(hat);
    const throat = mesh(new Clay().ball(0, 0, 0, 1, 0.86, 0.9, light('#ffcf9c')).build(), Glow.clay({ rough: 0.25, grain: 0.04, rim: [0.9, 0.35, 0.18] })); torso.add(throat);
    const maw = mesh(new Clay().ball(0, 0, 0, 1, 1, 0.5, light('#5a1220')).build(), wet, false); torso.add(maw);
    const pink = light('#ff2f62'), tongue = Works.limb(0.075, pink, wet), tip = mesh(new Clay().ball(0, 0, 0, 0.15, 0.13, 0.15, pink).build(), wet); root.add(tongue, tip);
    const feet = new Clay(); for (const s of [-1, 1]) { feet.at(s * 0.40, 0.05, 0.12, 0, s * 0.35).ball(0, 0.03, 0.06, 0.18, 0.075, 0.26, green); for (const k of [-1, 0, 1]) feet.ball(k * 0.13, 0.0, 0.34 - Math.abs(k) * 0.05, 0.07, 0.05, 0.11, green); } root.add(mesh(feet.build(), wet));
    const arms = [0, 1].map(() => Works.limb(0.10, green, wet)), sleeves = [0, 1].map(() => mesh(new Clay().pot([[0.10, 0], [0.17, 0.05], [0.24, 0.42], [0.225, 0.425], [0.12, 0.1]], [robe, robe, trim, robe], { n: 18 }).build(), dry)), palms = [0, 1].map(() => { const s = new Clay().ball(0, 0, 0, 0.125, 0.105, 0.125, green); for (let k = 0; k < 4; k++) s.ball(Math.cos(k * 0.8 - 1.2) * 0.1, 0.0, Math.sin(k * 0.8 - 1.2) * 0.1, 0.05, 0.05, 0.05, green); return mesh(s.build(), wet); }); root.add(...arms, ...sleeves, ...palms);
    // the sword points along +y, with the hand at its origin
    const edge = [[-0.035, 0.18], [0.03, 0.18], [0.045, 0.7], [0.075, 1.2], [0.13, 1.62], [0.02, 1.48], [-0.02, 0.8]], sword = mesh(new Clay().plate(edge, 0.03, steel, { glow: 0.35, heart: [0.01, 0.8] }).build(), blade), grip = mesh(new Clay().tube([[0, -0.24, 0], [0, 0.14, 0]], 0.036, red).at(0, 0.16, 0).pot([[0.0, -0.015], [0.10, -0.015], [0.10, 0.015], [0, 0.015]], gold).build(), wet); const katana = new T.Group(); katana.add(sword, grip); root.add(katana);
    root.position.set(...HOME); root.rotation.y = AHEAD; root.scale.setScalar(1.12); return { root, torso, hat, lids, throat, maw, tongue, tip, arms, sleeves, palms, katana, now: null, hop: 0, spin: 0 };
  }
  // [hand x, y, z, blade x, y, z, lean, throat, squash, eyelids]
  const STANCE = {
    wait: [-0.34, 0.92, 0.68, 0.12, 0.62, 0.78, 0, 0.1, 0, 0.35], slash: [-0.72, 1.62, 0.12, -0.10, 0.72, -0.68, -0.16, 0.1, 0.05, 0.75], double: [0.56, 1.30, 0.42, 0.74, 0.55, -0.35, -0.08, 0.1, 0.05, 0.75], tongue: [-0.55, 0.62, 0.42, -0.4, -0.75, 0.5, -0.20, 1, 0.08, 0.0],
    hit: [-0.12, 1.02, 0.95, 0.05, -0.10, 1, 0.20, 0.1, 0, 0.6], after: [0.18, 0.62, 0.92, 0.32, -0.42, 0.85, 0.16, 0.1, 0.04, 0.4], lick: [-0.60, 0.70, 0.30, -0.6, -0.6, 0.2, 0.22, 0.0, 0, 0.0], open: [-0.86, 1.52, 0.05, -0.62, 0.70, -0.30, -0.34, 0.2, 0, 0.0], down: [-0.7, 0.3, 0.6, -0.5, -0.1, 0.8, -0.95, 0.1, 0.1, 1],
  };
  const aim = T && V(), axis = T && V(), Y = T && V(0, 1, 0), basis = T && new T.Matrix4();
  function poseToad(g, f, S, dt) {
    const { toad: q } = f, t = f.t, since = t - q.since, winding = q.mode === 'wind', left = winding ? q.due - t : 9, grab = q.name === 'tongue';
    const licked = S.lick && S.t - S.lick.t < S.lick.long, stance = f.over === 'won' ? 'down' : q.mode === 'open' ? (licked ? 'lick' : 'open') : winding ? (left < 0.07 ? (grab ? 'lick' : 'hit') : q.hit === 1 || q.name === 'double' ? (q.hit ? 'slash' : 'double') : q.name) : q.mode === 'after' ? (licked ? 'lick' : 'after') : 'wait';
    const want = STANCE[stance], rate = stance === 'hit' || stance === 'lick' ? 42 : stance === 'open' || stance === 'down' ? 13 : 10; g.now = g.now ? g.now.map((v, k) => toward(v, want[k], rate, dt)) : [...want];
    const [hx, hy, hz, bx, by, bz, lean, throat, squash, lid] = g.now, breath = Math.sin(S.t * 2.3) * 0.012, wobble = q.mode === 'open' && !licked ? Math.sin(S.t * 5) * 0.10 : 0, shiver = winding && left < 0.35 ? Math.sin(S.t * 70) * 0.012 : 0;
    g.torso.rotation.set(lean, 0.42, wobble, 'YXZ'); g.torso.scale.set(1 + squash + breath, 1 - squash - breath, 1 + squash + breath); g.torso.position.set(shiver, 0, S.knock * -0.22);
    g.hop = toward(g.hop, 0, 5, dt); g.hat.position.set(0, 1.93 + 0.85 * Math.sin(Math.min(1, g.hop) * Math.PI), -0.10); g.hat.rotation.set(-0.24 - g.hop * 0.5, g.spin, 0.05 * Math.sin(S.t * 1.7) + g.hop * 0.3); g.spin += g.hop * 14 * dt;
    const blink = Math.sin(S.t * 0.9) > 0.985 ? 1 : lid; g.lids.forEach((m, k) => m.rotation.set(lerp(-1.15, 0.72, blink), 0, (k ? -1 : 1) * -0.28 * lid));
    const sac = 0.12 + throat * 0.34; g.throat.scale.setScalar(sac); g.throat.position.set(0, 1.17 - throat * 0.12, 0.34 + throat * 0.24);
    // the tongue: out in a flash, back slowly
    const from = V(0, MOUTH, 0.55).applyMatrix4(g.torso.matrix.compose(g.torso.position, g.torso.quaternion, g.torso.scale)); let out = 0; if (licked) { const u = (S.t - S.lick.t) / S.lick.long; out = u < 0.12 ? u / 0.12 : u < 0.45 ? 1 : 1 - ease((u - 0.45) / 0.55); }
    g.maw.visible = g.tongue.visible = g.tip.visible = out > 0.01; g.maw.position.set(0, MOUTH - 0.02, 0.5); g.maw.scale.set(0.34, 0.05 + 0.17 * Math.min(1, out * 3), 0.3); if (out > 0) { const end = V(0, licked && S.lick.high ? 0.95 : 0.55, 2.3).lerp(from, 1 - out); g.tongue.span(from, end); g.tip.position.copy(end); }
    // both hands hold the sword
    const hand = V(hx, hy, hz + S.knock * -0.2), dir = aim.set(bx, by, bz).normalize(); g.katana.position.copy(hand); axis.set(-dir.z, 0, dir.x); if (axis.lengthSq() < 1e-4) axis.set(1, 0, 0); axis.normalize(); const flat = V().crossVectors(axis, dir); basis.makeBasis(flat, dir, axis.clone()); if (basis.determinant() < 0) basis.makeBasis(flat, dir, axis.negate()); g.katana.quaternion.setFromRotationMatrix(basis);
    const second = q.mode === 'open' ? V(0.92, 1.42, 0.15) : hand.clone().addScaledVector(dir, -0.18); [[V(0.55, 1.0, 0.08), second], [V(-0.55, 1.0, 0.08), hand]].forEach(([a, b], k) => { a.applyMatrix4(g.torso.matrix); g.arms[k].span(a, b); g.palms[k].position.copy(b); const s = g.sleeves[k]; s.position.copy(a); s.quaternion.setFromUnitVectors(Y, axis.copy(b).sub(a).normalize()); });
    g.root.updateMatrixWorld(); const end = V(0.1, 1.6, 0).applyMatrix4(g.katana.matrixWorld), mid = V(0.05, 0.9, 0).applyMatrix4(g.katana.matrixWorld); return { end, mid };
  }

  // ---------------------------------------------------------------- the frying pan, with somebody's breakfast in it
  function pan() {
    const iron = light('#2b2f38'), worn = light('#59606c'), wood = light('#a8623a'), white = light('#fff8ec'), yolk = light('#ffb21e');
    const g = new T.Group(), look = Glow.clay({ rough: 0.30, metal: 0.4, grain: 0.16, rim: [0.6, 0.32, 0.14], side: T.DoubleSide });
    g.add(mesh(new Clay().pot([[0, -0.03], [0.27, -0.03], [0.34, 0.06], [0.355, 0.065], [0.33, 0.055], [0.262, -0.01], [0, -0.01]], [iron, iron, worn, worn, iron, iron], { n: 32 }).tube([[0.33, 0.04, 0], [0.55, 0.075, 0]], 0.03, iron).tube([[0.52, 0.07, 0], [0.80, 0.10, 0]], 0.042, wood).build(), look));
    const egg2 = mesh(new Clay().sheet(26, 5, (u, v) => { const a = -u * TAU, r = (0.17 + 0.035 * Math.sin(a * 3) + 0.02 * Math.sin(a * 5 + 1)) * v; return [[Math.cos(a) * r, 0.022 * (1 - v ** 4), Math.sin(a) * r], [Math.cos(a) * v ** 3, 1, Math.sin(a) * v ** 3]]; }, white).ball(0.02, 0.022, 0.01, 0.068, 0.045, 0.068, yolk, { glow: 0.2 }).build(), Glow.clay({ rough: 0.25, grain: 0.03, rim: [0.3, 0.2, 0.1], side: T.DoubleSide })); return { root: g, egg: egg2 };
  }
  // [middle x, y, z, face x, y, z, handle x, y, z] in front of the robot
  const PAN = { rest: [-0.42, 0.50, 0.42, 0, 1, 0.12, -0.1, -0.05, -1], hold: [-0.02, 0.86, 0.60, 0.05, 0.12, 1, -0.75, -0.65, 0], parry: [0.08, 1.14, 0.80, 0.1, 0.55, 0.85, -0.7, -0.5, -0.4], raise: [-0.42, 1.62, -0.25, 0, -0.3, 1, 0.1, -1, -0.2], bonk: [-0.10, 0.92, 0.98, 0, -0.75, 0.7, -0.1, 0.45, -0.9], loose: [-0.62, 0.42, 0.1, -0.5, 0.6, 0.2, 0.2, 0.4, -0.8] };
  function poseRobot(s, f, S, dt) {
    const { me } = f, since = f.t - me.since, r = s.robot, g = s.pan, swing = me.mode === 'swing', u = since / SWING, flash = S.t - S.parried < 0.22, tapped = f.t - me.press < 0.10;
    const name = f.over === 'lost' || me.mode === 'hurt' || me.mode === 'broken' ? 'loose' : swing ? (since < 0.09 ? 'raise' : since < 0.3 ? 'bonk' : 'rest') : flash || (tapped && me.mode === 'free') ? 'parry' : me.hold ? 'hold' : 'rest';
    const want = PAN[name]; S.pan = S.pan ? S.pan.map((v, k) => toward(v, want[k], name === 'rest' ? 12 : 34, dt)) : [...want];
    const [px, py, pz, fx, fy, fz, hx, hy, hz] = S.pan, face = V(fx, fy, fz).normalize(), handle = V(hx, hy, hz).addScaledVector(face, -V(hx, hy, hz).dot(face)).normalize();
    // it leaps at the toad and back, up over a tongue, and away from a hit
    const reach = swing ? Math.sin(Math.min(1, u * 1.12) * Math.PI) : 0, up = me.mode === 'hop' ? Math.sin(Math.min(1, since / HOP) * Math.PI) * 0.98 : reach * 0.45, away = me.mode === 'hurt' ? Math.sin(Math.min(1, since / 0.36) * Math.PI) * 0.3 : 0, forward = reach * 0.95 - away - S.push * 0.18, dx = HOME[0] - STAND[0], dz = HOME[2] - STAND[2], long = Math.hypot(dx, dz);
    r.root.position.set(STAND[0] + dx / long * forward, up, STAND[2] + dz / long * forward); r.root.rotation.y = Math.atan2(dx, dz) - 0.92; r.root.scale.setScalar(1.18); const lost = f.over === 'lost', low = lost ? 0.2 : me.mode === 'broken' ? 0.10 : 0, breath = Math.sin(S.t * (me.st < 40 ? 7 : 3)) * (me.st < 40 ? 0.022 : 0.010), won = f.over === 'won', cheer = won ? Math.abs(Math.sin(S.t * 7)) * 0.16 : 0;
    const hand = V(px, py + cheer, pz).addScaledVector(handle, 0.62), air = up > 0.12, other = air ? [0.48, 0.92, 0.1] : won ? [0.42, 1.25, 0.1] : lost ? [0.30, 0.18, 0.2] : me.hold ? [0.10, 0.66, 0.42] : me.mode === 'broken' ? [0.2, 0.3, 0.32] : [0.36, 0.46 + breath, 0.16];
    r.pose({ hands: [other, hand.toArray()], feet: air ? [[0.15, 0.10, 0.02, 0.5], [-0.14, 0.02, -0.10, 0.7]] : [[0.16, 0, me.hold ? 0.20 : 0.08], [-0.16, 0, me.hold ? -0.22 : -0.08]], squat: low + (me.hold ? 0.05 : 0) - breath, hop: cheer, lean: (me.hold ? 0.12 : 0) + reach * 0.35 - away * 1.2 + (lost ? 0.55 : 0) + (me.mode === 'broken' ? 0.3 : 0), turn: swing ? lerp(0.5, -0.4, ease(u * 2)) : 0.1, look: [lost ? 0.35 : 0.02, -0.22, breath], eyes: lost || me.mode === 'hurt' ? 'hurt' : won || flash ? 'glad' : me.hold || swing ? 'angry' : Math.sin(S.t * 1.3) > 0.985 ? 'shut' : 'open' });
    basis.makeBasis(handle, face, V().crossVectors(handle, face)); g.root.quaternion.setFromRotationMatrix(basis); g.root.position.set(px, py + cheer, pz); r.root.updateMatrixWorld();
    // the egg stays in the pan until something makes it fly
    const bed = V(0, 0, 0).applyMatrix4(g.root.matrixWorld), e = S.egg; if (e.fly > 0) { e.fly -= dt; const k = 1 - e.fly / 0.85; g.egg.position.set(lerp(e.from.x, bed.x, k), lerp(e.from.y, bed.y, k) + 1.0 * Math.sin(k * Math.PI), lerp(e.from.z, bed.z, k) + 0.25 * Math.sin(k * Math.PI)); g.egg.rotation.set(k * TAU * 2, 0.4, 0); } else { g.egg.position.copy(bed); g.egg.quaternion.setFromRotationMatrix(g.root.matrixWorld); }
    r.swing(dt, V(-5.5 - 2 * Math.sin(S.t * 1.9) - 9 * S.push, 1.2 + 1.4 * Math.sin(S.t * 2.7), 1.6 * Math.sin(S.t * 1.3))); return bed;
  }

  // ---------------------------------------------------------------- the field
  const SKY = `uniform float uTime; uniform vec2 uLean; float ridge(float x, float s, float k) { return noise(vec2(x * k + s, s)) * 0.6 + noise(vec2(x * k * 2.7 + s, s + 4.0)) * 0.28 + noise(vec2(x * k * 7.0, s)) * 0.09; }
    void main() { vec2 p = vAt + uLean; vec2 q = (p - vec2(0.50, 0.565)) * vec2(1.72, 1.0); float r = length(q);
      vec3 c = mix(vec3(1.35, 0.58, 0.20), vec3(0.72, 0.24, 0.20), smoothstep(0.35, 0.80, p.y)); c = mix(c, vec3(0.13, 0.06, 0.14), smoothstep(0.62, 1.12, p.y)); c += vec3(0.9, 0.34, 0.08) * exp(-r * 3.4) * 0.6;
      float streak = fbm(vec2(p.x * 2.2 + uTime * 0.006, p.y * 15.0)); c = mix(c, vec3(1.75, 0.62, 0.30), smoothstep(0.52, 0.78, streak) * 0.55 * smoothstep(0.45, 0.7, p.y));
      float sun = smoothstep(0.302, 0.296, r); vec3 disc = mix(vec3(1.7, 0.16, 0.07), vec3(1.75, 0.50, 0.14), smoothstep(-0.28, 0.30, q.y)); c = mix(c, disc, sun * (1.0 - 0.55 * smoothstep(0.55, 0.72, streak) * smoothstep(0.08, -0.2, q.y)));
      float far = 0.40 + 0.20 * ridge(p.x, 3.0, 2.4), mid = 0.375 + 0.13 * ridge(p.x, 9.0, 3.6), near = 0.36 + 0.07 * ridge(p.x, 17.0, 9.0); c = mix(c, vec3(0.66, 0.20, 0.15), smoothstep(0.004, -0.004, p.y - far) * 0.92); c = mix(c, vec3(0.36, 0.105, 0.11), smoothstep(0.003, -0.003, p.y - mid)); c = mix(c, vec3(0.145, 0.055, 0.075), smoothstep(0.003, -0.003, p.y - near)); c += vec3(0.9, 0.30, 0.08) * exp(-max(p.y - 0.36, 0.0) * 22.0) * 0.22;
      gl_FragColor = vec4(c, 1.0); }`;
  const SWAY = `vec3 root = instanceMatrix[3].xyz; float tall = position.y, bend = tall * tall; vec2 push = vec2(-0.34 - 0.20 * sin(uTime * 1.7 + root.x * 0.8 - root.z * 0.5) - 0.07 * sin(uTime * 5.3 + root.x * 3.1 + root.z * 7.0), 0.07 * sin(uTime * 2.1 + root.z * 2.0));
    vec2 off = root.xz - uWave.xy; float dist = length(off) + 1e-3, ring = uWave.z * 9.0; push += off / dist * uWave.w * 1.5 * exp(-pow((dist - ring) * 1.3, 2.0));
    vec3 lean = vec3(push.x, -0.35 * dot(push, push), push.y) * bend; mat3 own = mat3(instanceMatrix); transformed += transpose(own) * lean / max(dot(own[1], own[1]), 1e-4) * length(own[1]);`;
  function field(time, wave) {
    const uniforms = { uTime: time, uWave: wave }, look = (rim, shine) => Glow.clay({ rough: 1, grain: 0.10, side: T.DoubleSide, rim, shine, uniforms, vertex: SWAY }), random = U.rng(5), out = [];
    const strip = (tint, tipTint, wide, glow) => { const s = new Clay(), n = 5; for (let k = 0; k < n; k++) for (const [a, b, c] of [[0, 0, 1], [1, 0, 1]]) { void a; void b; void c; } for (let k = 0; k < n; k++) { const y0 = k / n, y1 = (k + 1) / n, w0 = wide * (1 - y0 ** 2), w1 = wide * (1 - y1 ** 2), c0 = Works.mixed(tint, tipTint, y0), c1 = Works.mixed(tint, tipTint, y1); for (const [x, y, c] of [[-w0, y0, c0], [w0, y0, c0], [w1, y1, c1], [-w0, y0, c0], [w1, y1, c1], [-w1, y1, c1]]) s.point([x, y, 0], [0, 0.75, 0.65], c, glow * y); } return s; };
    const plume = () => { const s = strip(light('#7d4a1c'), light('#c98a3a'), 0.007, 0.35), base = light('#d58d44'), tip = light('#ffdca0'); for (let k = 0; k < 30; k++) { const y = 0.66 + (k / 30) * 0.34, a = k * 2.4, long = 0.17 * (1 - k / 44), w = 0.012, x = Math.cos(a) * long * 0.55, z = Math.sin(a) * long * 0.3, c = Works.mixed(base, tip, k / 30); for (const [p, q] of [[[-w, y, 0], 0.4], [[w, y, 0], 0.4], [[x, y + long * 0.8, z], 1]]) s.point(p, [0, 0.6, 0.8], c, q * 0.75); } return s; };
    const plant = (geometry, material, n, place) => { const m = new T.InstancedMesh(geometry, material, n), one = new T.Object3D(); for (let k = 0; k < n; k++) { const [x, z, tall, wide] = place(k); one.position.set(x, 0, z); one.rotation.set(0, (random() - 0.5) * 1.6, 0); one.scale.set(wide, tall, wide); one.updateMatrix(); m.setMatrixAt(k, one.matrix); } m.frustumCulled = false; m.receiveShadow = true; out.push(m); };
    const clear = (x, z) => 0.18 + 0.82 * ease((Math.hypot(x * 0.42, z) - 0.55) / 1.5);
    plant(strip(light('#6d3d16'), light('#eda63f'), 0.022, 0.42).build(), look([0.30, 0.13, 0.03], 1), 6400, () => { const z = 3.4 - 11 * random() ** 1.35, x = (random() - 0.5) * (6.4 + (4 - z) * 1.05); return [x, z, (0.34 + random() * 0.34) * clear(x, z), 1]; });
    plant(plume().build(), look([0.40, 0.18, 0.05], 1), 420, () => { const side = random() < 0.5 ? -1 : 1, z = -1.3 - 6 * random(), x = side * (0.4 + random() * (3.4 - z * 0.55)); return [x, z, 1.05 + random() * 0.55, 1.15]; });
    plant(plume().build(), look([0.10, 0.04, 0.03], 0.10), 26, (k) => { const side = k % 2 ? -1 : 1; return [side * (1.55 + random() * 0.85), 3.0 + random() * 0.5, 0.75 + random() * 0.45, 0.9]; });
    return out;
  }

  let stage = null;
  const open = window.Demo.art.inParts(function* () {
    if (!T) return null;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.5); c *= 1.0 - dot(q, q) * 0.75; float l = dot(c, vec3(0.3, 0.6, 0.1)); return max(mix(vec3(l), c, 1.08), 0.0); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(29, W / VIEW, 0.3, 60), time = { value: 0 }, wave = { value: [0, 0, 9, 0] }, sky = Glow.cover(SKY, { uTime: time, uLean: { value: new T.Vector2() } }); scene.add(sky);
    const sun = new T.DirectionalLight(0xff9a52, 4.2); sun.position.set(-0.6, 3.1, -6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); const front = new T.DirectionalLight(0xffe6d6, 2.1); front.position.set(-2.5, 3, 6);
    scene.add(sun, front, new T.HemisphereLight(0xffb79a, 0x5a2a20, 1.7));
    yield; const soil = mesh(new Clay().sheet(1, 1, (u, v) => [[(u - 0.5) * 40, 0, 6 - v * 26], [0, 1, 0]], light('#5c3a1c')).build(), Glow.clay({ grain: 0.5, scale: 5, rim: [0.05, 0.02, 0.01] })); soil.castShadow = false; scene.add(soil);
    yield; for (const m of field(time, wave)) { scene.add(m); yield; }
    const foe = toad(); scene.add(foe.root); yield; const hero = Works.robot(); scene.add(hero.root, hero.cape); const breakfast = pan(); hero.root.add(breakfast.root); scene.add(breakfast.egg); yield;
    const lines = Glow.lines(90, W, VIEW), dots = Glow.sprites(420); scene.add(lines, dots);
    const leaf = new T.InstancedMesh(new Clay().plate(Array.from({ length: 20 }, (_, k) => { const a = k / 20 * TAU + 0.1, r = [1, 0.55, 0.8, 0.42][k % 4] * (k > 12 && k < 17 ? 0.7 : 1); return [Math.sin(a) * r * 0.1, Math.cos(a) * r * 0.1]; }), 0, light('#ff3a1a'), { glow: 0.35, back: false }).build(), Glow.clay({ rough: 0.8, side: T.DoubleSide, rim: [0.3, 0.05, 0.02] }), 34); leaf.frustumCulled = false; scene.add(leaf);
    return (stage = { view, scene, camera, time, wave, sky, foe, robot: hero, pan: breakfast, lines, dots, leaf });
  });

  // ---------------------------------------------------------------- the picture
  const spin = T && new T.Object3D();
  function render(ctx, S) {
    const s = open(); if (!s) { Works.lost(ctx, H); return; }
    const f = S.fight, dt = S.lag, t = S.t; S.lag = 0; s.time.value = t; s.wave.value = [S.wave.x, S.wave.z, S.wave.t, S.wave.w * Math.max(0, 1 - S.wave.t / 1.1)];
    const blade = poseToad(s.foe, f, S, dt), bed = poseRobot(s, f, S, dt); S.bed = bed; S.blade = blade;
    const { lines, dots } = s; lines.begin(); dots.begin();
    if (dt > 0.2) S.trail.length = 0; if (dt > 0) { S.trail.push(blade.end.toArray(), blade.mid.toArray()); if (S.trail.length > 18) S.trail.splice(0, 2); }
    for (let k = 0; k + 3 < S.trail.length; k += 2) { const a = S.trail[k], b = S.trail[k + 2], fast = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (fast > 0.12) for (let q = 0; q < 5; q++) { const u = q / 5, p = (m, n) => m.map((v, i) => lerp(v, n[i], u)); lines.put(p(a, S.trail[k + 1]), p(b, S.trail[k + 3]), 9, [1.6, 1.25, 0.9], 0.10 * (k + 2) / S.trail.length * Math.min(1, fast * 2)); } }
    S.bits.draw(dots);
    // the blade catches the sun when a parry would count, and the throat glows before a tongue
    const { toad: q } = f, left = q.mode === 'wind' ? q.due - f.t : 9; if (left < 0.30 && q.name !== 'tongue') { const u = clamp(1 - left / 0.30, 0, 1), p = blade.end; dots.put(p.x, p.y, p.z, 0.16 + 0.5 * Math.sin(u * Math.PI), [2.6, 2.2, 1.6], Math.sin(u * Math.PI), DOT.glow); for (const a of [0, Math.PI / 2]) dots.put(p.x, p.y, p.z, 0.42 * Math.sin(u * Math.PI), [3, 2.6, 2], 0.8, DOT.disc, { turn: a + 0.3, tall: 0.05 }); }
    if (q.mode === 'open' && !f.over) for (let k = 0; k < 5; k++) { const a = t * 3.4 + k / 5 * TAU, at = V(Math.cos(a) * 0.62, 2.02 + 0.06 * Math.sin(a * 2), Math.sin(a) * 0.62 - 0.35).applyMatrix4(s.foe.root.matrixWorld); for (const turn of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4]) dots.put(at.x, at.y, at.z, 0.10, [2.6, 1.9, 0.5], 1, DOT.disc, { turn: turn + a, tall: 0.22 }); }
    for (const e of S.rings) { const u = e.t / 0.4; dots.put(...e.at, 0.25 + u * 1.5, e.tint, (1 - u) ** 2, DOT.ring); dots.put(...e.at, 0.9, e.tint, (1 - u) ** 4, DOT.glow); }
    lines.end(); dots.end();
    for (let k = 0; k < 34; k++) { const v = 0.5 + U.hash(k, 1), life = (t * 0.10 * v + U.hash(k, 2)) % 1, x = 4.4 - life * 9, y = 2.7 - life * 2.3 * v + 0.22 * Math.sin(t * 1.7 + k), z = -2.6 + 4.6 * U.hash(k, 3); spin.position.set(x, Math.max(0.03, y), z); spin.rotation.set(t * 2 * v + k, t * 1.3 + k * 2, k); spin.scale.setScalar(0.75 + 0.5 * U.hash(k, 4)); spin.updateMatrix(); s.leaf.setMatrixAt(k, spin.matrix); } s.leaf.instanceMatrix.needsUpdate = true;
    const near = S.punch, shake = S.shake; s.camera.position.set(0.06 * Math.sin(t * 0.31) + Math.sin(t * 83) * shake, 1.02 + Math.sin(t * 97) * shake, 7.5 - near * 0.7); s.camera.lookAt(0.02 - near * 0.12, 1.33, 0); s.camera.updateMatrixWorld();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.26, expose: 0.92, time: t });
  }
  const project = (p) => { const q = V(...p).project(stage.camera); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * VIEW]; };

  // ---------------------------------------------------------------- the panel, the bars and the three buttons
  const ROW = (k) => [10, VIEW + 8 + k * 45, W - 20, 41], WHO = (k) => { const [x, y, w, h] = ROW(k); return [x + w - 304, y, 304, h]; }, LAST = [10, VIEW + 190, W - 20, 38];
  const KEYS = [{ k: 'swing', x: W - 42, name: 'Swing', keys: ['ArrowRight', 'KeyD'] }, { k: 'hop', x: W - 116, name: 'Hop', keys: ['ArrowUp', 'KeyW'] }, { k: 'pan', x: W - 190, name: 'Pan', keys: ['Space', 'ArrowDown', 'KeyS'] }], KEY_Y = VIEW - 42, KEY_R = 33;
  const result = (n) => (n.stuck > FIGHTS / 2 ? ['never ends', C.bad] : [`wins ${n.won} of ${FIGHTS}`, null]);
  function panel(ctx, S) {
    RULES.forEach((r, k) => {
      const box = ROW(k), [x, y, w, h] = box, on = S.rules[r.k], [text, tone] = result(season(r.bot, S.rules)), bad = tone || (season(r.bot, S.rules).won > FIGHTS / 3 ? C.bad : C.good), who = WHO(k), seen = S.player === r.bot;
      slab(ctx, box, S.over === k ? C.grid : C.bg2); if (seen) slab(ctx, who, '#3a3423'); Works.knob(ctx, x + 10, y + 9.5, S.knob[k]);
      say(ctx, r.name, x + 60, y + 27, { size: 18.5, color: on ? C.ink : C.mute, room: w - 304 - 68 }); say(ctx, r.who, who[0] + 14, y + 27, { size: 18.5, color: seen ? C.yellow : C.mute }); say(ctx, text, x + w - 14, y + 27, { size: 18.5, color: bad, align: 'right' });
    });
    const n = season('read', S.rules), seen = S.player === 'read', [x, y, w] = LAST; slab(ctx, LAST, seen ? '#3a3423' : S.over === 9 ? C.grid : C.bg2); say(ctx, 'Watches the toad and picks an answer', x + 14, y + 25, { size: 18.5, color: seen ? C.yellow : C.ink }); say(ctx, result(n)[0], x + w - 14, y + 25, { size: 18.5, color: C.good, align: 'right' }); void H;
  }
  function bars(ctx, S) {
    const { me, toad: q } = S.fight, bar = (x, y, w, h, u, color, back) => { slab(ctx, [x - 2, y - 2, w + 4, h + 4], C.bg + 'cc', 9); slab(ctx, [x, y, w, h], C.grid, 7); if (back > u) slab(ctx, [x, y, w * back, h], C.ink, 7); if (u > 0.01) slab(ctx, [x, y, Math.max(h, w * u), h], color, 7); };
    bar(14, 14, 132, 14, S.seen.me, C.info, S.lagged.me); bar(14, 34, 132, 10, me.st / 100, me.mode === 'broken' ? C.bad : C.yellow, 0); say(ctx, me.mode === 'broken' ? 'out of breath' : 'stamina', 13, 63, { size: 15, color: me.mode === 'broken' ? C.bad : C.ink });
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); bar(14, 14, 132, 14, S.seen.toad, '#a9c24f', S.lagged.toad); ctx.restore();
  }
  function keys(ctx, S, I) {
    for (const b of KEYS) { const on = S.down[b.k] > 0; ctx.globalAlpha = I.auto ? 0.72 : 1; U.circle(ctx, b.x, KEY_Y, KEY_R + 2, C.bg + '99'); U.circle(ctx, b.x, KEY_Y, KEY_R - (on ? 3 : 0), on ? C.yellow : C.bg + 'cc'); say(ctx, b.name, b.x, KEY_Y + 6.5, { size: 18, align: 'center', color: on ? C.bg : C.ink }); ctx.globalAlpha = 1; }
  }

  // ---------------------------------------------------------------- running it
  const ALL = { leak: true, mash: true, price: true, tongue: true };
  const TOUR = [
    { bot: 'read', off: null, long: 16, text: 'Hold, parry, hop or swing: it depends' },
    { bot: 'hold', off: 'leak', long: 8, text: 'No leak, and nobody ever loses' }, { bot: 'hold', off: null, long: 9, text: 'Now holding costs something' },
    { bot: 'mash', off: 'mash', long: 11, text: 'Tap like mad and parry everything' }, { bot: 'mash', off: null, long: 7, text: 'Mashed taps do not count' },
    { bot: 'swing', off: 'price', long: 9, text: 'Free swings: why ever defend?' }, { bot: 'swing', off: null, long: 8, text: 'Out of breath too soon' },
    { bot: 'parry', off: 'tongue', long: 11, text: 'One answer beats every attack' }, { bot: 'parry', off: null, long: 9, text: 'You cannot parry a tongue' },
  ];
  const PETAL = T && [light('#ff5a2a', 1.4), light('#ffc04a', 1.6), light('#fff0c0', 1.8)];
  function restart(S) { S.fight = newFight(++S.seed); S.mind = { late: 0 }; S.after = 0; S.lagged = { me: 1, toad: 1 }; S.seen = { me: 1, toad: 1 }; }
  const note = (S, text, tone, where = 'me') => { S.notes = S.notes.filter((n) => n.where !== where); S.notes.push({ text, tone, where, t: 0 }); };
  function news(S, n) {
    const f = S.fight, at = S.bed ? S.bed.toArray() : [0, 1, 0], sparks = (count, speed, tints, where = at) => S.bits.add(count, where, () => { const a = Math.random() * TAU, v = speed * (0.3 + Math.random()); return { v: [Math.cos(a) * v, Math.sin(a) * v + 1.2, (Math.random() - 0.3) * v], long: 0.35 + Math.random() * 0.4, size: 0.018 + Math.random() * 0.028, tint: tints[Math.floor(Math.random() * tints.length)], solid: 0, fall: 7 }; }), ring = (tint, where = at) => S.rings.push({ at: where, t: 0, tint });
    if (n.k === 'parry') { S.parried = S.t; S.slow = 0.17; S.punch = 1; S.shake = 0.035; S.knock = 1; S.push = 0.5; S.egg = { fly: 0.85, from: V(...at) }; S.wave = { x: at[0], z: at[2], t: 0, w: 1 }; sparks(46, 4.4, PETAL); ring([2.6, 1.9, 0.9]); if (stage) stage.foe.hop = n.last ? 1 : 0.5; note(S, 'Parry!', C.yellow); }
    if (n.k === 'block') { S.shake = 0.022; S.push = 1; S.slow = 0.05; sparks(12, 2.4, PETAL); ring([1.2, 0.8, 0.5]); if (n.leak) note(S, n.grab ? 'Held' : 'It leaks', C.ink); if (n.grab) lick(S, 0.4, true); }
    if (n.k === 'hurt') { S.shake = 0.07; S.slow = 0.07; S.push = 1; ring([2.2, 0.4, 0.3], [STAND[0] + 0.1, 0.8, STAND[2]]); sparks(18, 3, [[2, 0.5, 0.3], [0.4, 0.8, 1.2]], [STAND[0], 0.8, STAND[2]]); if (n.grab) lick(S, 0.5, false); const early = n.early; note(S, n.grab ? 'Tongue!' : S.rules.mash && S.mashed ? 'Mashed' : early < 0.45 ? 'Too early' : 'Ouch', C.bad); }
    if (n.k === 'miss') { if (n.grab) { lick(S, 0.9, false); note(S, 'Missed you', C.good); } }
    if (n.k === 'break') note(S, 'Out of breath', C.bad);
    if (n.k === 'bonk') { S.shake = n.open ? 0.035 : 0.015; S.slow = n.open ? 0.06 : 0.02; S.knock = n.open ? 1 : 0.35; const where = [HOME[0] - 0.55, 1.05, HOME[2] + 0.35]; ring(n.open ? [2.4, 1.6, 0.6] : [0.9, 0.7, 0.5], where); sparks(n.open ? 22 : 7, 2.8, PETAL, where); if (stage) stage.foe.hop = Math.max(stage.foe.hop, n.open ? 0.75 : 0.2); note(S, n.open ? 'Bonk!' : 'bonk', n.open ? C.yellow : C.mute, 'toad'); }
    void f;
  }
  const lick = (S, long, high) => { S.lick = { t: S.t, long, high }; };
  const listen = (I, names) => names.some((k) => I.pressed.has(k)), held = (I, names) => names.some((k) => I.keys.has(k));

  define('parry-and-stamina', {
    h: H, params: [],
    hint: 'Hold Pan to block. Tap it just before the sword lands to parry, and the toad sees stars: that is the time to swing. When its throat swells, a tongue is coming: hop. Tap a rule to switch it off, and tap a player to watch them fight. The panel counts 40 fights for each of them.',
    watch: 'Our robot fights a toad with a frying pan. Each rule in the panel stops one lazy way to play. Watch what the player who does only that gets when the rule is off, and when it is on.',
    modelNote: 'The damage, the costs and the times are made up for this fight and tuned so that each rule does one job. The numbers in the panel come from four bots and one careful player with a small error in its timing, 40 fights each. A press counts as a parry for 150 ms, and a tap within 340 ms of the last one is mashing. Real games mix these rules in other ways.',
    play: { controls: 'tap Pan just before the sword lands, then Swing', tap: 'Touch' },
    init() { return { t: 0, lag: 0, seed: 7, fight: newFight(7), mind: { late: 0 }, rules: { ...ALL }, knob: [1, 1, 1, 1], player: 'read', step: 0, left: TOUR[0].long, mine: false, over: -1, bits: T ? Works.bits() : null, rings: [], notes: [], trail: [], egg: { fly: 0 }, wave: { x: 0, z: 0, t: 9, w: 0 }, parried: -9, slow: 0, punch: 0, shake: 0, knock: 0, push: 0, after: 0, down: { pan: 0, hop: 0, swing: 0 }, seen: { me: 1, toad: 1 }, lagged: { me: 1, toad: 1 }, mashed: false }; },
    update(S, dt, P, I) {
      if (!T) return; const m = I.mouse; S.t += dt; S.lag += dt;
      // the panel
      const row = m.inside ? RULES.findIndex((_, k) => inside(ROW(k), m)) : -1; S.over = row >= 0 ? row : m.inside && inside(LAST, m) ? 9 : -1;
      if (m.clicked && !I.auto) {
        const pick = row >= 0 && inside(WHO(row), m) ? RULES[row].bot : S.over === 9 ? 'read' : null;
        if (pick) { S.player = pick; S.mine = true; S.text = null; restart(S); } else if (row >= 0) { S.rules = { ...S.rules, [RULES[row].k]: !S.rules[RULES[row].k] }; S.mine = true; S.text = null; }
      }
      RULES.forEach((r, k) => { S.knob[k] = toward(S.knob[k], S.rules[r.k] ? 1 : 0, 16, dt); });
      // the tour, when nobody plays
      if (I.auto && !S.mine) { S.left -= dt; if (S.left < 0 && !S.after || S.after > 1.4) { S.step = (S.step + 1) % TOUR.length; const q = TOUR[S.step]; S.left = q.long; S.player = q.bot; S.rules = { ...ALL, ...(q.off ? { [q.off]: false } : {}) }; restart(S); } S.text = TOUR[S.step].text; }
      else if (!I.auto) S.text = null;
      if (S.wasAuto === false && I.auto && !S.player) S.player = 'read'; S.wasAuto = I.auto;

      // what the player does: the visitor's hands, or a bot
      let input;
      const touch = m.clicked && m.y < VIEW ? KEYS.find((b) => Math.hypot(m.x - b.x, m.y - KEY_Y) < KEY_R + 5)?.k || 'pan' : null; if (touch === 'pan') S.grip = true; if (!m.down) S.grip = false;
      const hand = { press: touch === 'pan' || listen(I, KEYS[2].keys), hold: !!S.grip || held(I, KEYS[2].keys), swing: touch === 'swing' || listen(I, KEYS[0].keys), hop: touch === 'hop' || listen(I, KEYS[1].keys) };
      if (!I.auto && (hand.press || hand.swing || hand.hop) && S.player) { S.player = null; S.mine = true; S.text = null; if (S.fight.over || S.fight.t > 2) restart(S); }
      const slow = S.slow > 0 ? 0.12 : 1; S.slow -= dt; const h = dt * slow;
      if (S.player) input = BOTS[S.player](S.fight, S.mind, h); else { for (const k of ['press', 'swing', 'hop']) if (hand[k]) S[k] = 0.12; input = { hold: hand.hold, press: hand.press, swing: S.swing > 0, hop: S.hop > 0 }; for (const k of ['swing', 'hop']) S[k] = (S[k] || 0) - dt; }
      if (input.press) { S.mashed = S.fight.t - S.fight.me.press < MASH; }
      const parts = Math.max(1, Math.ceil(h * 120)); for (let k = 0; k < parts; k++) { step(S.fight, h / parts, input, S.rules); input = { ...input, press: false }; if (S.fight.me.mode === 'swing') S.swing = 0; if (S.fight.me.mode === 'hop') S.hop = 0; }
      const { me } = S.fight; S.down.pan = me.hold || S.fight.t - me.press < 0.12 ? 1 : 0; S.down.hop = me.mode === 'hop' ? 1 : 0; S.down.swing = me.mode === 'swing' ? 1 : 0;
      for (const n of S.fight.news) news(S, n); S.fight.news.length = 0;
      if (S.fight.over) { S.after += dt; if (S.after > 2.4 && !(I.auto && !S.mine)) restart(S); }

      S.bits.step(dt); for (const e of S.rings) e.t += dt; S.rings = S.rings.filter((e) => e.t < 0.4); for (const n of S.notes) n.t += dt; S.notes = S.notes.filter((n) => n.t < 0.85); S.wave.t += dt;
      S.punch = toward(S.punch, 0, 4, dt); S.shake = toward(S.shake, 0, 9, dt); S.knock = toward(S.knock, 0, 8, dt); S.push = toward(S.push, 0, 7, dt);
      for (const [k, v] of [['me', S.fight.me.hp / 100], ['toad', S.fight.toad.hp / 124]]) { S.seen[k] = toward(S.seen[k], Math.max(0, v), 24, dt); S.lagged[k] = toward(S.lagged[k], S.seen[k], 3, dt); }
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); if (!stage) return; panel(ctx, S); bars(ctx, S); keys(ctx, S, I);
      if (S.text) pill(ctx, W / 2, 8, S.text, { align: 'center', size: 17.5 });
      for (const n of S.notes) { let [x, y] = project(n.where === 'me' ? [STAND[0] - 0.1, 2.12, STAND[2]] : [HOME[0] - 0.4, 2.55, HOME[2]]); ctx.globalAlpha = clamp((0.85 - n.t) * 5, 0, 1); y = Math.max(y, 92); say(ctx, n.text, x + 1.5, y - 20 * ease(n.t * 5) + 1.5, { size: 25, align: 'center', color: C.bg, weight: 750 }); say(ctx, n.text, x, y - 20 * ease(n.t * 5), { size: 25, align: 'center', color: n.tone, weight: 750 }); ctx.globalAlpha = 1; }
      if (S.fight.over && S.after > 0.35) pill(ctx, W / 2, 128, S.fight.over === 'won' ? 'The toad has had enough' : 'The pan is down', { align: 'center', size: 22, color: S.fight.over === 'won' ? C.good : C.bad });
    },
  });
})();
