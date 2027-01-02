// Design & feel, round 2: playable openers and feel-able comparisons for the design, feel,
// systems and creativity chapters. Every demo here runs the real rule live; the visitor can
// play it, and a toggle or slider shows the before and after on the same mechanic.
(() => {
  const { U, define } = window.Demo; const { C } = U;

  // ---------- shared kit ----------
  const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
  const HW = 7, BH = 28; // player box: half width, height (feet at y)
  const overlaps = (b, s) => b.x + HW > s.x && b.x - HW < s.x + s.w && b.y > s.y && b.y - BH < s.y + s.h;
  // move a body through solid rectangles, one axis at a time
  function move(b, dt, solids) {
    b.x += b.vx * dt; b.wall = 0;
    for (const s of solids) if (!s.off && overlaps(b, s)) { if (b.vx > 0) b.x = s.x - HW; else if (b.vx < 0) b.x = s.x + s.w + HW; b.wall = Math.sign(b.vx) || b.wall; b.hitX = s; b.vx = 0; }
    b.y += b.vy * dt; b.g = false;
    for (const s of solids) if (!s.off && overlaps(b, s)) { if (b.vy > 0) { b.y = s.y; b.vy = 0; b.g = true; b.on = s; } else if (b.vy < 0) { b.y = s.y + s.h + BH; b.vy = 0; } }
  }
  const body = (x, y) => ({ x, y, vx: 0, vy: 0, g: false, face: 1, run: 0, coy: 0, buf: 0, jumping: false, sq: 0, airT: 0, dashT: 0, dashes: 1 });
  // jump tuned in designer terms (Pittman, GDC 2016): height h and time to apex t give v0 = 2h/t and g = 2h/t^2
  const jumpOf = (h, t) => ({ v0: (2 * h) / t, g: (2 * h) / (t * t) });
  // one controller step; c = {dir, jump (pressed this frame), held, dash}; T = tuning; returns events
  function control(b, dt, c, T, solids) {
    const ev = {};
    if (b.dashT > 0) { b.dashT -= dt; b.vx = b.face * T.dashV; b.vy = 0; move(b, dt, solids); if (b.g) b.dashes = 1; return ev; }
    const target = c.dir * T.max, turning = c.dir && b.vx && Math.sign(b.vx) !== c.dir;
    const a = b.g ? (c.dir ? (turning ? T.turn : T.acc) : T.dec) : c.dir ? T.air : T.airDec ?? T.air * 0.3;
    b.vx = a >= 1e5 ? target : approach(b.vx, target, a * dt);
    if (c.dir) b.face = c.dir;
    b.coy = b.g ? T.coyote ?? 0.1 : b.coy - dt;
    b.buf = c.jump ? T.buffer ?? 0.1 : b.buf - dt;
    if ((c.jump || b.buf > 0) && (b.g || b.coy > 0)) { b.vy = -T.v0; b.coy = 0; b.buf = 0; b.jumping = true; b.g = false; b.airT = 0; b.apex = null; b.y0 = b.y; b.top = b.y; ev.jump = true; }
    if (b.jumping && !c.held && b.vy < 0 && T.cut) { b.vy *= 0.45; b.jumping = false; }
    if (b.vy >= 0) b.jumping = false;
    if (c.dash && T.dashV && b.dashes > 0 && !b.g) { b.dashes = 0; b.dashT = T.dashTime ?? 0.16; ev.dash = true; return ev; }
    // constant gravity integrated exactly (average of old and new velocity), so the apex lands where the formula says
    const g = b.vy < 0 ? T.g : T.g * (T.fall ?? 1), vOld = b.vy;
    b.vy = Math.min(b.vy + g * dt, T.maxFall ?? 900);
    const was = b.g, py = b.vy; b.airT += dt;
    const avg = (b.vy = (vOld + b.vy) / 2);
    move(b, dt, solids);
    if (b.vy === avg) b.vy = py; // move() zeroes vy only when it hits something
    if (!b.g && b.y0 != null) { b.top = Math.min(b.top ?? b.y, b.y); if (py >= 0 && vOld < 0 && b.apex == null) { b.apex = { h: b.y0 - b.top, t: b.airT - (py / g) }; ev.apex = b.apex; } }
    if (ev.jump) b.top = b.y;
    if (b.g) b.dashes = 1;
    if (!was && b.g) { ev.land = py; }
    b.run += Math.abs(b.vx) * dt * 0.09;
    return ev;
  }
  const heroOpts = (b, color, sq = 0) => ({ h: 30, color, face: b.face, run: b.g && Math.abs(b.vx) > 12 ? b.run : null, air: !b.g, sx: 1 + sq * 0.5, sy: 1 - sq });
  // keyboard to a control record; '-1/0/1' direction plus edges
  const keysOf = (I) => ({ dir: (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0), jump: I.pressed.has('Space') || I.pressed.has('ArrowUp'), held: I.keys.has('Space') || I.keys.has('ArrowUp'), dash: I.pressed.has('KeyX') || I.pressed.has('ShiftLeft') || I.pressed.has('ShiftRight'), fire: I.keys.has('Space') });
  // tiny synthesized blips for the juice demo (only after the visitor has interacted)
  const audio = { ctx: null };
  function blip(freq, dur = 0.08, type = 'square', vol = 0.04, slide = 0.5) {
    try {
      const a = (audio.ctx ||= new (window.AudioContext || window.webkitAudioContext)());
      if (a.state === 'suspended') a.resume();
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* no audio: fine */ }
  }
  const dust = (list, x, y, n, dir = -Math.PI / 2, color = '#d8cfb4') => U.fx.add(list, x, y, n, { speed: 70, spread: 1.6, dir, life: 0.35, color, r: 2, g: -40 });
  const coinBob = (t, k) => Math.sin(t * 4 + k) * 3;

  // ---------- What is game feel? (Swink's three layers) ----------
  const FEEL_HANDLING = {
    tight: { max: 190, acc: 2200, turn: 4200, dec: 2600, air: 1500, ...jumpOf(92, 0.36), fall: 1.7, cut: true, coyote: 0.1, buffer: 0.1 },
    floaty: { max: 190, acc: 420, turn: 420, dec: 300, air: 260, ...jumpOf(92, 0.75), fall: 1, cut: false, coyote: 0, buffer: 0 },
    stiff: { max: 190, acc: 1e6, turn: 1e6, dec: 1e6, air: 0, airDec: 0, ...jumpOf(92, 0.36), fall: 1, cut: false, coyote: 0, buffer: 0 },
  };
  define('what-is-game-feel', {
    h: 330, play: { controls: 'arrows to run, Space to jump', tap: 'Space' },
    hint: 'Steve Swink splits game feel into three layers: real-time control, a simulated space to push against, and polish. Turn one off and play: the rules stay the same, the feel does not.',
    params: [
      { k: 'rt', label: 'Real-time control (input acts within one frame)', type: 'bool', v: true },
      { k: 'space', label: 'Simulated space (crates and ledges are solid)', type: 'bool', v: true },
      { k: 'polish', label: 'Polish (dust, squash, landing kick)', type: 'bool', v: true },
      { k: 'handling', label: 'Handling', type: 'select', options: ['tight', 'floaty', 'stiff'], v: 'tight' },
    ],
    init: () => ({ b: body(60, 270), t: 0, hist: [], fx: [], coins: [[100, 246], [335, 180], [470, 126], [595, 196]].map(([x, y]) => ({ x, y, got: 0 })), crate: { x: 170, y: 242, w: 28, h: 28, vx: 0 }, shake: 0, score: 0, bot: { t: 0, k: 0 }, trail: [] }),
    level(S) { return [{ x: -40, y: 270, w: 720, h: 60 }, { x: -40, y: 0, w: 40, h: 300 }, { x: 640, y: 0, w: 40, h: 300 }, { x: 290, y: 204, w: 90, h: 12 }, { x: 430, y: 150, w: 80, h: 12 }, { x: 550, y: 220, w: 90, h: 50 }, S.crate]; },
    // a scripted run along the course: jump points going right, then walk back
    botControl(S) {
      const b = S.b, bt = S.bot;
      bt.dir ||= 1;
      if (b.x > 612) bt.dir = -1; else if (b.x < 50) bt.dir = 1;
      const windows = bt.dir > 0 ? [[124, 140], [240, 268], [355, 375]] : [[205, 225]];
      bt.cool = (bt.cool || 0) - 1 / 60;
      if (bt.back > 0) { bt.back -= 1 / 60; if (bt.back > 0) return { dir: -bt.dir, jump: false, held: false }; bt.cool = 0; bt.run = 0.12; }
      if (b.wall && b.g && !(bt.run > 0)) { bt.back = 0.22; return { dir: -bt.dir, jump: false, held: false }; }
      bt.run = (bt.run || 0) - 1 / 60;
      const cross = b.g && bt.cool <= 0 && (bt.run > 0 && bt.run < 0.05 || windows.some(([a, z]) => b.x >= a && b.x <= z));
      if (cross) { bt.hold = 0.3; bt.cool = 0.3; }
      bt.hold = (bt.hold || 0) - 1 / 60;
      return { dir: bt.dir, jump: cross, held: bt.hold > 0, dash: false };
    },
    update(S, dt, P, I) {
      S.t += dt;
      const T = FEEL_HANDLING[P.handling] || FEEL_HANDLING.tight;
      const live = I.auto ? this.botControl(S) : keysOf(I);
      // without real-time control the game reads your input a quarter second late
      S.hist.push({ t: S.t, c: live });
      while (S.hist.length && S.hist[0].t < S.t - 0.3) S.hist.shift();
      let c = live;
      if (!P.rt) { const old = S.hist.find((h) => h.t >= S.t - 0.25) || S.hist[0]; c = { ...old.c, jump: S.hist.some((h) => h.c.jump && Math.abs(h.t - (S.t - 0.25)) < dt * 0.6) }; }
      S.crate.off = !P.space;
      const solids = this.level(S).filter((s, k) => P.space || k < 3);
      const b = S.b, wasG = b.g;
      const ev = control(b, dt, c, T, solids);
      // crates you push: the space answers back
      if (P.space && !I.auto && b.hitX === S.crate && b.g && c.dir) { S.crate.x = U.clamp(S.crate.x + c.dir * 70 * dt, 120, 250); }
      b.hitX = null;
      if (P.polish) {
        if (ev.jump) { dust(S.fx, b.x, b.y, 6); b.sq = -0.22; }
        if (ev.land != null && ev.land > 200) { dust(S.fx, b.x - 6, b.y, 5, -2.6); dust(S.fx, b.x + 6, b.y, 5, -0.5); b.sq = U.clamp(ev.land / 2200, 0.08, 0.28); S.shake = Math.min(1, ev.land / 900) * 3; }
        if (b.g && Math.abs(b.vx) > 120 && Math.random() < dt * 14) dust(S.fx, b.x - b.face * 6, b.y, 1, -Math.PI / 2 - b.face * 0.8);
        if (wasG && !b.g && !ev.jump) b.sq = -0.08;
      }
      b.sq = approach(b.sq, 0, dt * 1.6);
      S.shake = approach(S.shake, 0, dt * 18);
      S.coins.forEach((k) => {
        if (k.got) { k.got -= dt; if (k.got <= 0) k.got = 0; return; }
        if (Math.abs(k.x - b.x) < 18 && Math.abs(k.y - (b.y - 14)) < 30) { k.got = 3; S.score++; if (P.polish) U.fx.add(S.fx, k.x, k.y, 12, { speed: 160, life: 0.4, color: C.yellow, r: 2, g: 200 }); }
      });
      if (S.coins.every((k) => k.got)) S.coins.forEach((k) => (k.got = 0.01));
      if (b.y > 340) Object.assign(b, body(60, 270));
      U.fx.step(S.fx, dt);
      if (P.polish) { S.trail.push([b.x, b.y - 14]); if (S.trail.length > 8) S.trail.shift(); } else S.trail.length = 0;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const off = [!P.rt && 'real-time control', !P.space && 'simulated space', !P.polish && 'polish'].filter(Boolean);
      const lane = {
        label: `control + space + polish · ${P.handling} handling`, good: !off.length && P.handling === 'tight',
        verdict: off.length ? `missing: ${off.join(', ')}` : `input acts in ${P.rt ? '16' : '266'} ms`,
        caption: !P.rt ? 'your input reaches the robot 250 ms late: it moves, but it no longer feels like your hand'
          : !P.space ? 'nothing pushes back: the robot slides through crates and ledges, so there is no surface to feel'
            : !P.polish ? 'same control and collisions, but landings make no dust, no squash, no kick: it works and feels dead'
              : P.handling === 'floaty' ? 'slow acceleration and a long hang time: responsive, but like steering a balloon'
                : P.handling === 'stiff' ? 'instant start and stop, no air control: precise but mechanical'
                  : 'all three layers on: quick start, short hang time, dust and squash on every landing',
      };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        const sx = S.shake ? (Math.random() * 2 - 1) * S.shake : 0, sy = S.shake ? (Math.random() * 2 - 1) * S.shake : 0;
        U.world(ctx, 0, 0, w, h, { theme: 'dusk', line: 270 });
        ctx.save(); ctx.translate(Math.round(sx), Math.round(sy));
        const solids = this.level(S);
        U.platform(ctx, -4, 270, w + 8, 60, { open: true });
        [solids[3], solids[4], solids[5]].forEach((s) => U.platform(ctx, s.x, s.y, s.w, s.h));
        ctx.globalAlpha = P.space ? 1 : 0.45; U.prop(ctx, 'crate', S.crate.x + 14, S.crate.y + 28, 28); ctx.globalAlpha = 1;
        S.coins.forEach((k, i) => { if (!k.got) U.prop(ctx, 'coin', k.x, k.y + 8 + coinBob(S.t, i), 16); });
        S.trail.forEach(([x, y], k) => { ctx.fillStyle = C.info + '22'; ctx.fillRect(x - 3, y - 3 + k * 0, 6, 6); });
        const b = S.b;
        U.shadow(ctx, b.x, b.g ? b.y : 270, b.g ? 0 : 270 - b.y, 18);
        U.hero(ctx, b.x, b.y, heroOpts(b, C.info, P.polish ? b.sq : 0));
        U.fx.draw(ctx, S.fx);
        ctx.restore();
        U.text(ctx, `${S.score}`, w - 20, 50, C.yellow, 14, 'right', U.MONO);
        U.prop(ctx, 'coin', w - 42, 52, 14);
      });
    },
  });

  // ---------- Juice: feedback layers ----------
  const JUICE = ['bigger bullets and a muzzle flash', 'hit flash', 'knockback', 'hit stop', 'screen shake', 'sparks and debris', 'recoil', 'permanence'];
  define('juice-and-feedback-layers', {
    h: 340, play: { controls: 'hold Space to fire, arrows to move', tap: 'Space' },
    hint: 'One tiny shooter. Slide the number of feedback layers from 0 to 8: the rules, the enemies and their health never change. Only the answer the game gives to each shot does.',
    params: [
      { k: 'n', label: 'Feedback layers on', min: 0, max: 8, step: 1, v: 8, fmt: (v) => `${v} of 8` },
      { k: 'sound', label: 'Sound (plays only while you play)', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, px: 90, pvx: 0, cool: 0, bullets: [], foes: [], fx: [], marks: [], shells: [], stop: 0, trauma: 0, kick: 0, spawn: 0.4, kills: 0, shots: 0, flash: 0, seed: 1 }),
    update(S, dt, P, I) {
      const on = (k) => P.n > k, c = I.auto ? { dir: Math.sin(S.t * 0.9) > 0.6 ? 1 : Math.sin(S.t * 0.9) < -0.6 ? -1 : 0, fire: S.foes.some((f) => f.x < 470) } : keysOf(I);
      S.t += dt;
      const sound = P.sound && !I.auto;
      U.fx.step(S.fx, dt); U.fx.step(S.shells, dt);
      S.shells.forEach((p) => { if (p.y > 282) { p.y = 282; p.vy *= -0.4; p.vx *= 0.6; } });
      S.trauma = Math.max(0, S.trauma - dt * 1.6); S.kick = approach(S.kick, 0, dt * 60); S.flash -= dt;
      S.marks.forEach((m) => (m.a -= dt * 0.03)); S.marks = S.marks.filter((m) => m.a > 0).slice(-40);
      if (S.stop > 0) { S.stop -= dt; return; } // hit stop: the world holds still, particles keep moving
      S.pvx = approach(S.pvx, c.dir * 160, 1400 * dt); S.px = U.clamp(S.px + S.pvx * dt, 40, 260);
      S.cool -= dt;
      if (c.fire && S.cool <= 0) {
        S.cool = 0.11; S.shots++;
        const spread = on(0) ? 0.04 : 0.015;
        S.bullets.push({ x: S.px + 18, y: 250 + (Math.random() - 0.5) * 4, vx: on(0) ? 900 : 520, vy: (Math.random() - 0.5) * spread * 900, r: on(0) ? 5 : 2 });
        if (on(0)) S.flash = 0.04;
        if (on(6)) { S.px -= 4; S.kick = 3; }
        if (on(5)) S.shells.push({ x: S.px + 6, y: 246, vx: -40 - Math.random() * 60, vy: -160 - Math.random() * 60, life: 1.4, max: 1.4, color: C.yellow, r: 1.5, g: 700 });
        if (on(4)) S.trauma = Math.min(1, S.trauma + 0.06);
        if (sound) blip(on(0) ? 520 : 880, 0.05, 'square', 0.025, 0.6);
      }
      S.spawn -= dt;
      if (S.spawn <= 0) { S.spawn = 1.1 + Math.random() * 0.9; S.foes.push({ x: 650, vx: 0, hp: 5, flash: 0, wob: Math.random() * 6 }); }
      for (const b of S.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
      for (const f of S.foes) {
        f.flash -= dt; f.vx = approach(f.vx, 0, 900 * dt); f.x += (-60 + f.vx) * dt; f.wob += dt * 8;
        for (const b of S.bullets) if (!b.dead && b.x > f.x - 16 && b.x < f.x + 16) {
          b.dead = true; f.hp--;
          if (on(1)) f.flash = 0.06;
          if (on(2)) f.vx += 130;
          if (on(3)) S.stop = Math.max(S.stop, f.hp > 0 ? 0.03 : 0.08);
          if (on(4)) S.trauma = Math.min(1, S.trauma + (f.hp > 0 ? 0.12 : 0.45));
          if (on(5)) U.fx.add(S.fx, f.x - 10, b.y, f.hp > 0 ? 5 : 22, { speed: f.hp > 0 ? 160 : 300, spread: f.hp > 0 ? 1.2 : 3.6, dir: -Math.PI + 0.2, life: 0.35, color: f.hp > 0 ? C.ink : C.violet, r: 2.4, g: 500 });
          if (sound) blip(f.hp > 0 ? 180 : 90, f.hp > 0 ? 0.06 : 0.22, f.hp > 0 ? 'square' : 'sawtooth', f.hp > 0 ? 0.035 : 0.06, 0.4);
        }
        if (f.hp <= 0 && !f.dead) { f.dead = true; S.kills++; if (on(7)) S.marks.push({ x: f.x, a: 1, r: Math.random() }); }
        if (f.x < S.px + 10) { f.dead = true; S.trauma = on(4) ? 0.6 : 0; }
      }
      S.bullets = S.bullets.filter((b) => !b.dead && b.x < 660);
      S.foes = S.foes.filter((f) => !f.dead);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const on = (k) => P.n > k;
      const lane = { label: 'same game, same rules', good: P.n >= 6, verdict: P.n ? `${P.n} of 8 layers · last added: ${JUICE[P.n - 1]}` : 'no feedback layers',
        caption: P.n === 0 ? 'every hit is just a number going down: you have to read the game to know you hit anything'
          : P.n < 4 ? 'the screen answers each shot, but hits still have no weight: add knockback and hit stop'
            : P.n < 8 ? `now try taking ${JUICE[P.n - 1]} away again and feel what you lose` : 'all eight layers: same enemies, same health, and every shot answers you' };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        const tr = S.trauma * S.trauma, sh = on(4) ? 14 * tr : 0;
        const ox = sh * U.noise1(S.t * 25, 1) - (on(6) ? S.kick : 0), oy = sh * U.noise1(S.t * 25, 7);
        ctx.save(); ctx.translate(Math.round(ox), Math.round(oy));
        U.world(ctx, -20, -20, w + 40, h + 40, { theme: 'night', line: 302, camera: S.t * 4 });
        U.platform(ctx, -30, 282, w + 60, 60, { open: true });
        S.marks.forEach((m) => { ctx.globalAlpha = m.a * 0.8; U.prop(ctx, 'rock', m.x, 284, 10); ctx.fillStyle = '#05080a'; ctx.fillRect(m.x - 18, 282, 36, 3); ctx.globalAlpha = 1; });
        S.foes.forEach((f) => { U.shadow(ctx, f.x, 282, 0, 30); U.hero(ctx, f.x, 282, { kind: 'brute', h: 40, color: C.violet, face: -1, flash: f.flash > 0, lean: on(2) ? -U.clamp(f.vx / 900, 0, 0.3) : 0, sy: 1 + Math.sin(f.wob) * 0.03 }); });
        S.bullets.forEach((b) => {
          if (on(0)) { ctx.fillStyle = C.yellow + '55'; ctx.fillRect(b.x - 18, b.y - b.r / 2, 18, b.r); }
          ctx.fillStyle = on(0) ? C.yellow : C.ink; ctx.fillRect(b.x - b.r, b.y - b.r / 2, b.r * 2, b.r);
        });
        U.shadow(ctx, S.px, 282, 0, 18);
        U.hero(ctx, S.px, 282, { h: 30, color: C.info, run: Math.abs(S.pvx) > 20 ? S.t * 14 : null, lean: on(6) ? S.kick * 0.03 : 0 });
        ctx.fillStyle = '#c9cdbf'; ctx.fillRect(S.px + 4 - (on(6) ? S.kick : 0), 248, 14, 4);
        if (S.flash > 0) { U.glow(ctx, S.px + 22, 250, 26, C.yellow, 0.7); U.burst(ctx, S.px + 24, 250, 10, C.yellow, 6, S.t * 20); }
        U.fx.draw(ctx, S.fx); U.fx.draw(ctx, S.shells);
        ctx.restore();
        // layer pips
        for (let k = 0; k < 8; k++) { ctx.fillStyle = on(k) ? C.accent : C.line; ctx.fillRect(14 + k * 12, 40, 8, 8); }
        U.text(ctx, `${S.kills}`, w - 16, 52, C.ink, 14, 'right', U.MONO);
      });
    },
  });

  // ---------- Jump arcs from height and time ----------
  const TILE = 24;
  define('jump-arcs-from-height-and-time', {
    h: 360, play: { controls: 'arrows to run, hold Space to jump higher', tap: 'Space' },
    hint: 'Set the jump the way a level designer talks: how many tiles high, and how long to reach the top. The demo solves for launch speed and gravity, draws the arc you will fly before you jump, and measures the real apex after.',
    params: [
      { k: 'h', label: 'Jump height', min: 1, max: 6, step: 0.5, v: 3.5, unit: ' tiles' },
      { k: 't', label: 'Time to apex', min: 0.2, max: 0.8, step: 0.02, v: 0.36, unit: ' s' },
      { k: 'fall', label: 'Gravity multiplier on the way down', min: 1, max: 3, step: 0.1, v: 1.8, unit: '×' },
      { k: 'cut', label: 'Release Space early for a short hop', type: 'bool', v: true },
    ],
    init: () => ({ b: body(70, 300), t: 0, trail: [], last: null, apex: null, bot: { t: 1, held: 0 }, fx: [] }),
    level: () => [{ x: -40, y: 300, w: 720, h: 60 }, { x: -40, y: 0, w: 40, h: 300 }, { x: 640, y: 0, w: 40, h: 300 }, { x: 250, y: 300 - 2 * TILE, w: 3 * TILE, h: 2 * TILE }, { x: 430, y: 300 - 4 * TILE, w: 3 * TILE, h: 4 * TILE }],
    tuning(P) { const j = jumpOf(P.h * TILE, P.t); return { max: 200, acc: 1800, turn: 3600, dec: 2400, air: 1300, ...j, fall: P.fall, cut: P.cut, coyote: 0.1, buffer: 0.1, maxFall: 1400 }; },
    update(S, dt, P, I) {
      S.t += dt;
      const T = this.tuning(P), b = S.b;
      let c;
      if (I.auto) {
        const bt = S.bot; bt.t -= dt;
        const dir = b.x < 120 ? 1 : b.x > 600 ? -1 : (bt.dir ||= 1);
        bt.dir = dir;
        let jump = false;
        if (bt.t <= 0 && b.g) { jump = true; bt.t = 0.9 + Math.random() * 0.4; bt.held = Math.random() < 0.3 ? 0.08 : 1; }
        bt.held -= dt;
        c = { dir, jump, held: bt.held > 0, dash: false };
      } else c = keysOf(I);
      const ev = control(b, dt, c, T, this.level());
      if (ev.jump) { S.trail = []; S.last = { x: b.x, y: b.y }; S.apex = null; dust(S.fx, b.x, b.y, 5); }
      if (ev.apex) S.apex = { x: b.x, y: b.y, h: ev.apex.h / TILE, t: ev.apex.t };
      if (ev.land != null) dust(S.fx, b.x, b.y, 4);
      if (!b.g) S.trail.push([b.x, b.y]);
      U.fx.step(S.fx, dt);
    },
    // the arc the current tuning will fly from (x, y) moving at vx, holding jump the whole way
    arc(P, x, y, vx) {
      const T = this.tuning(P), pts = [];
      const up = P.t, down = P.t / Math.sqrt(P.fall);
      for (let s = 0; s <= up + down + 0.001; s += 0.02) {
        const yy = s <= up ? y - (T.v0 * s - 0.5 * T.g * s * s) : y - P.h * TILE + 0.5 * T.g * P.fall * (s - up) ** 2;
        pts.push([x + vx * s, yy]);
      }
      return pts;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const T = this.tuning(P), b = S.b, down = P.t / Math.sqrt(P.fall), dist = (200 * (P.t + down)) / TILE;
      const lane = {
        label: `${P.h} tiles high, ${Math.round(P.t * 1000)} ms to the top`, good: P.t <= 0.5 && P.fall >= 1.3,
        verdict: `v₀ ${Math.round(T.v0)} px/s · g ${Math.round(T.g)} px/s²`, verdictGood: true,
        caption: S.apex ? `measured apex: ${S.apex.h.toFixed(2)} tiles after ${Math.round(S.apex.t * 1000)} ms; a full-speed jump covers ${dist.toFixed(1)} tiles` : `a full-speed jump covers ${dist.toFixed(1)} tiles and lands after ${Math.round((P.t + down) * 1000)} ms`,
      };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        U.world(ctx, 0, 0, w, h, { theme: 'dawn', line: 300 });
        ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath();
        for (let y = 300; y > 30; y -= TILE) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
        ctx.stroke();
        U.platform(ctx, -4, 300, w + 8, 60, { open: true });
        this.level().slice(3).forEach((s) => U.platform(ctx, s.x, s.y, s.w, s.h));
        // height band on a ruler at the left edge
        const top = 300 - P.h * TILE;
        ctx.fillStyle = C.accent + '22'; ctx.fillRect(0, top, 18, 300 - top);
        for (let k = 0; k <= 6; k++) { ctx.fillStyle = k <= P.h ? C.accent : C.line; ctx.fillRect(0, 300 - k * TILE, k % 2 ? 6 : 12, 2); }
        // the planned arc from where you stand
        const from = b.g ? [b.x, b.y] : S.last ? [S.last.x, S.last.y] : [b.x, b.y];
        const vx = b.g ? (Math.abs(b.vx) > 20 ? b.vx : b.face * 200) : S.trail.length > 1 ? (S.trail[1][0] - S.trail[0][0]) * 60 : b.face * 200;
        const pts = this.arc(P, from[0], from[1] - 14, U.clamp(vx, -200, 200));
        ctx.fillStyle = C.accent;
        pts.forEach(([x, y], k) => { if (k % 2 === 0 && y < 300) ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); });
        ctx.setLineDash([4, 4]); ctx.strokeStyle = C.accent + '88'; ctx.beginPath(); ctx.moveTo(18, top + 0.5); ctx.lineTo(w, top + 0.5); ctx.stroke(); ctx.setLineDash([]);
        U.trail(ctx, S.trail.map(([x, y]) => [x, y - 14]), C.info, 2);
        if (S.apex) { U.circle(ctx, S.apex.x, S.apex.y - 14, 4, C.good); U.tag(ctx, S.apex.x, S.apex.y - 32, `${S.apex.h.toFixed(1)} tiles${S.apex.h < P.h - 0.3 ? ', button let go early' : ''}`, C.good); }
        U.shadow(ctx, b.x, b.g ? b.y : 300, b.g ? 0 : 300 - b.y, 18);
        U.hero(ctx, b.x, b.y, heroOpts(b, C.info, b.g ? 0 : -U.clamp(-b.vy / 3000, -0.12, 0.12)));
        U.fx.draw(ctx, S.fx);
        // velocity sparkline: rise and fall times
        U.panel(ctx, w - 150, 40, 136, 56);
        U.text(ctx, 'speed: up, then down', w - 14, 110, C.ink, 10, 'right');
        const vpts = []; for (let s = 0; s <= P.t + down; s += 0.01) vpts.push(s <= P.t ? T.v0 - T.g * s : -T.g * P.fall * (s - P.t));
        const span = P.t + down, X = (s) => w - 142 + (s / Math.max(0.4, span)) * 120, Y = (v) => 68 - (v / T.v0) * 22;
        ctx.fillStyle = C.line; ctx.fillRect(w - 142, 68, 120, 1);
        U.curve(ctx, vpts.map((v, k) => [X(k * 0.01), Y(v)]), C.accent, 2);
        U.marker(ctx, X(P.t), 46, 90, '', C.good);
      });
    },
  });

  // ---------- Camera look-ahead and framing ----------
  // The tall blocks are steps with no gap in between: a runner who fell into one could not jump out and would stand there.
  const CAM_LEVEL = (() => {
    const s = [{ x: -40, y: 270, w: 2700, h: 80 }, { x: -40, y: -200, w: 40, h: 520 }, { x: 2600, y: -200, w: 40, h: 520 }];
    [[380, 220, 160], [640, 180, 180], [820, 140, 120], [1120, 230, 260], [1460, 190, 140], [1600, 150, 140], [1740, 110, 160], [2080, 210, 200], [2340, 170, 120]]
      .forEach(([x, y, w]) => s.push({ x, y, w, h: 270 - y }));
    return s;
  })();
  define('camera-look-ahead', {
    h: 330, play: { controls: 'arrows to run, Space to jump', tap: 'Space' },
    hint: 'Look at how much of the screen lies in front of the robot, because that is the time you have to react. This camera shows more than half. Choose locked and it drops to 320 px. Then choose look-ahead and watch the view swing at every short turn.',
    params: [
      { k: 'mode', label: 'Camera', type: 'select', options: ['locked', 'deadzone', 'look-ahead', 'forward focus'], v: 'forward focus' },
      { k: 'snap', label: 'Move vertically only on landing', type: 'bool', v: true },
      { k: 'tau', label: 'Smoothing time', min: 0, max: 0.6, step: 0.02, v: 0.25, unit: ' s' },
    ],
    init: () => ({ b: body(80, 270), cam: { x: 0, y: 20 }, focus: 1, turnX: 80, t: 0, bot: { t: 0, turn: 3 }, fx: [], bob: 0, bobMax: 0, ahead: [] }),
    update(S, dt, P, I) {
      S.t += dt;
      const b = S.b, T = { max: 220, acc: 2000, turn: 3600, dec: 2400, air: 1400, ...jumpOf(96, 0.36), fall: 1.7, cut: true };
      let c;
      if (I.auto) {
        const bt = S.bot; bt.t -= dt; bt.turn -= dt;
        bt.dir ||= 1;
        if (bt.turn <= 0) { bt.dir = -bt.dir; bt.turn = bt.dir > 0 ? 3.5 + Math.random() * 2 : 0.45; }
        const ahead = CAM_LEVEL.some((s) => s.y < b.y - 4 && s.y > b.y - 110 && (bt.dir > 0 ? s.x - b.x > 0 && s.x - b.x < 60 : b.x - (s.x + s.w) > 0 && b.x - (s.x + s.w) < 60));
        const jump = b.g && bt.t <= 0 && (ahead || Math.random() < dt * 0.6);
        if (jump) bt.t = 0.4;
        c = { dir: bt.dir, jump, held: jump || b.vy < -50 };
      } else c = keysOf(I);
      const was = b.g, ev = control(b, dt, c, T, CAM_LEVEL);
      if (ev.land != null && ev.land > 250) dust(S.fx, b.x, b.y, 6);
      if (b.x > 2560) { Object.assign(b, body(80, 270)); S.cam.x = 0; S.focus = 1; S.turnX = 80; }
      U.fx.step(S.fx, dt);
      // horizontal target
      const W = U.W, cam = S.cam;
      let tx = cam.x + W / 2; // where the camera centre wants to be
      if (P.mode === 'locked') tx = b.x;
      else if (P.mode === 'deadzone') { const L = cam.x + W / 2 - 50, R = cam.x + W / 2 + 50; tx = b.x < L ? cam.x + W / 2 - (L - b.x) : b.x > R ? cam.x + W / 2 + (b.x - R) : cam.x + W / 2; }
      else if (P.mode === 'look-ahead') tx = b.x + b.face * 150 * U.clamp(Math.abs(b.vx) / 220, 0, 1);
      else { // forward focus: flip the framing only after the player commits to the new direction for 70 px
        if (Math.sign(b.vx) && Math.sign(b.vx) !== S.focus) { if (Math.abs(b.x - S.turnX) > 70) S.focus = Math.sign(b.vx); } else S.turnX = b.x;
        tx = b.x + S.focus * 150;
      }
      const k = P.tau > 0 ? 1 - Math.exp(-dt / P.tau) : 1;
      const want = U.clamp(tx - W / 2, 0, 2600 - W);
      cam.x = P.mode === 'deadzone' && P.tau === 0 ? want : cam.x + (want - cam.x) * (P.mode === 'locked' ? 1 : k);
      // vertical: follow every frame, or re-frame only when the feet land on something
      const ty = b.y - 240;
      if (!P.snap || b.g) cam.y += (ty - cam.y) * (P.snap ? 1 - Math.exp(-dt / 0.2) : P.mode === 'locked' ? 1 : k);
      if (!b.g) { S.bob += Math.abs(cam.y - (S.lastY ?? cam.y)); } else if (!was === false && S.bob) { S.bobMax = S.bob; S.bob = 0; }
      if (ev.land != null) { S.bobMax = S.bob; S.bob = 0; }
      S.lastY = cam.y;
      const ahead = b.face > 0 ? cam.x + W - b.x : b.x - cam.x;
      S.ahead.push(ahead); if (S.ahead.length > 90) S.ahead.shift();
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const b = S.b, cam = S.cam, ahead = Math.round(S.ahead.reduce((a, x) => a + x, 0) / Math.max(1, S.ahead.length));
      const lane = {
        label: `${P.mode} camera${P.snap ? ', vertical snap on landing' : ''}`, good: ahead > 380 && (P.snap || P.mode !== 'locked'),
        verdict: `${ahead} of ${U.W} px lie ahead`, verdictGood: ahead > 380,
        caption: P.mode === 'locked' ? 'the robot is always dead centre: half the screen is behind you, and every hop shakes the whole view'
          : P.mode === 'deadzone' ? 'small moves leave the camera still, but at full run the robot leans on the leading edge and sees less'
            : P.mode === 'look-ahead' ? 'the camera leads by your speed: more room ahead, but a quick turn swings the whole view'
              : 'the framing flips only after you commit 70 px to a new direction, so a short step back does not swing the view',
      };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        const oy = -cam.y;
        U.world(ctx, 0, 0, w, h, { theme: 'city', line: U.clamp(300 + oy * 0.25, 230, 320), camera: cam.x });
        ctx.save(); ctx.translate(-Math.round(cam.x), Math.round(oy));
        CAM_LEVEL.slice(3).forEach((s) => { if (s.x + s.w > cam.x && s.x < cam.x + w) U.platform(ctx, s.x, s.y, s.w, s.h); });
        U.platform(ctx, Math.floor(cam.x / 32) * 32 - 32, 270, w + 96, 80, { open: true });
        for (let x = 300; x < 2600; x += 420) U.prop(ctx, 'flag', x, CAM_LEVEL.find((s, i) => i > 2 && x >= s.x && x <= s.x + s.w)?.y ?? 270, 28);
        U.shadow(ctx, b.x, b.g ? b.y : 270, b.g ? 0 : 60, 18);
        U.hero(ctx, b.x, b.y, heroOpts(b, C.info));
        U.fx.draw(ctx, S.fx);
        ctx.restore();
        // framing guides
        const px = b.x - cam.x;
        if (P.mode === 'deadzone') U.zone(ctx, w / 2 - 50, 60, 100, h - 100, '', C.accent, 0.06);
        else if (P.mode !== 'locked') { const fx = (P.mode === 'look-ahead' ? b.x + b.face * 150 * U.clamp(Math.abs(b.vx) / 220, 0, 1) : b.x + S.focus * 150) - cam.x; ctx.fillStyle = C.accent; ctx.beginPath(); ctx.moveTo(fx, 44); ctx.lineTo(fx - 6, 34); ctx.lineTo(fx + 6, 34); ctx.fill(); ctx.fillRect(fx, 44, 1, 10); }
        ctx.fillStyle = C.good + '55'; const ax = b.face > 0 ? px : 0, aw = b.face > 0 ? w - px : px; ctx.fillRect(ax, h - 18, aw, 4);
        // mini-map
        ctx.fillStyle = C.bg; ctx.fillRect(12, 34, 160, 10); ctx.fillStyle = C.line; ctx.fillRect(12, 38, 160, 2);
        ctx.strokeStyle = C.ink; ctx.strokeRect(12 + (cam.x / 2600) * 160 + 0.5, 34.5, (w / 2600) * 160, 9);
        ctx.fillStyle = C.info; ctx.fillRect(12 + (b.x / 2600) * 160 - 1, 35, 3, 8);
      });
    },
  });

  // ---------- Attack phases and cancel windows ----------
  define('attack-phases-and-cancel-windows', {
    h: 350, play: { controls: 'Space to swing, ← to dodge, → to step in', tap: 'Space' },
    hint: 'Every attack has three phases: a wind-up you can read, a few frames where the blade can hit, and a recovery where you are open. The strip at the bottom records them for you and for the brute. Now turn the cancel window off: a swing that starts late in the brute\'s wind-up can no longer be left, and the hits you take go up.',
    params: [
      { k: 'startup', label: 'Your wind-up (startup)', min: 30, max: 400, step: 10, v: 130, unit: ' ms' },
      { k: 'recovery', label: 'Your recovery', min: 100, max: 800, step: 10, v: 420, unit: ' ms' },
      { k: 'cancel', label: 'Dodge can cancel recovery', type: 'bool', v: true },
      { k: 'windup', label: 'Brute wind-up (telegraph)', min: 120, max: 900, step: 10, v: 520, unit: ' ms' },
    ],
    init: () => ({ t: 0, p: { x: 270, st: 'idle', tt: 0, inv: 0, flash: 0, kb: 0 }, e: { x: 400, st: 'idle', tt: 1.2, flash: 0, kb: 0, n: 0 }, hits: 0, taken: 0, stop: 0, fx: [], hp: [], he: [], buffered: 0 }),
    update(S, dt, P, I) {
      const p = S.p, e = S.e, A = 0.06, su = P.startup / 1000, re = P.recovery / 1000;
      const rules = [P.startup, P.recovery, P.cancel, P.windup].join(); if (rules !== S.rules) { S.rules = rules; S.hits = S.taken = 0; } // new rules, new count
      U.fx.step(S.fx, dt); p.flash -= dt; e.flash -= dt;
      if (S.stop > 0) { S.stop -= dt; S.hp.push(S.hp.at(-1) ?? 0); S.he.push(S.he.at(-1) ?? 0); return; }
      S.t += dt;
      // input
      let atk = false, dodge = false, step = 0;
      if (I.auto) {
        // It sees the wind-up after 0.3 s, and dodges as late as it can. In two of three wind-ups it has already decided on one more swing.
        const since = P.windup / 1000 - e.tt, near = e.x - p.x < 100;
        if (e.st === 'windup' && since > 0.3 && e.tt < 0.17) dodge = true;
        if (e.st === 'windup' && e.n % 3 && e.greed !== e.n && e.tt < 0.38 && near) { atk = true; e.greed = e.n; }
        if ((e.st === 'idle' || e.st === 'recover') && near && Math.random() < dt * 3) atk = true;
        step = e.x - p.x > 95 ? 1 : 0;
      } else { atk = I.pressed.has('Space'); dodge = I.pressed.has('ArrowLeft') || I.pressed.has('ArrowDown'); step = I.keys.has('ArrowRight') ? 1 : 0; }
      if (atk) S.buffered = 0.12; else S.buffered -= dt;
      p.tt += dt;
      const canDodge = p.st === 'idle' || (p.st === 'recovery' && P.cancel);
      if (dodge && canDodge) { if (p.st === 'recovery') p.cancelled = true; p.st = 'dodge'; p.tt = 0; p.inv = 0.32; }
      if (p.st === 'idle' && S.buffered > 0) { p.st = 'startup'; p.tt = 0; p.hit = false; p.cancelled = false; S.buffered = 0; }
      if (p.st === 'startup' && p.tt >= su) { p.st = 'active'; p.tt = 0; }
      if (p.st === 'active') {
        if (!p.hit && e.x - p.x < 105) { p.hit = true; S.hits++; e.flash = 0.08; e.kb = 120; S.stop = 0.06; U.fx.add(S.fx, e.x - 18, 236, 14, { speed: 240, spread: 2.2, dir: -2.6, life: 0.35, color: C.accent, r: 2.2, g: 500 }); }
        if (p.tt >= A) { p.st = 'recovery'; p.tt = 0; }
      }
      if (p.st === 'recovery' && p.tt >= re) { p.st = 'idle'; p.tt = 0; }
      if (p.st === 'dodge') { p.x -= 260 * dt * (1 - p.tt / 0.32); if (p.tt >= 0.32) { p.st = 'idle'; p.tt = 0; } }
      p.inv -= dt;
      if (p.st === 'idle' && step) p.x += 120 * dt;
      p.x = U.clamp(p.x - p.kb * dt, 60, e.x - 60); p.kb = approach(p.kb, 0, 600 * dt);
      // brute
      e.tt -= dt; e.x = U.clamp(e.x + e.kb * dt, 380, 470); e.kb = approach(e.kb, 0, 700 * dt);
      if (e.st === 'idle' && e.tt <= 0) { e.st = 'windup'; e.tt = P.windup / 1000; e.n++; }
      else if (e.st === 'windup') { if (e.x > 400) e.x -= 60 * dt; if (e.tt <= 0) { e.st = 'strike'; e.tt = 0.12; e.landed = false; } }
      else if (e.st === 'strike') {
        if (!e.landed && e.x - p.x < 120 && p.inv <= 0) { e.landed = true; S.taken++; p.flash = 0.1; p.kb = 220; S.stop = 0.08; if (p.st !== 'dodge') { p.st = 'idle'; p.tt = 0; } U.fx.add(S.fx, p.x + 8, 236, 12, { speed: 200, spread: 2, dir: -0.6, life: 0.35, color: C.bad, r: 2.2, g: 500 }); }
        if (e.tt <= 0) { e.st = 'recover'; e.tt = 0.55; }
      } else if (e.st === 'recover' && e.tt <= 0) { e.st = 'idle'; e.tt = 0.9 + Math.random() * 0.9; }
      if (e.st === 'idle' && e.x < 400) e.x += 40 * dt;
      const code = { idle: 0, startup: 1, active: 2, recovery: 3, dodge: 4 }[p.st];
      S.hp.push(code === 3 && P.cancel ? 5 : code); S.he.push({ idle: 0, windup: 1, strike: 2, recover: 3 }[e.st]);
      while (S.hp.length > 150) S.hp.shift(); while (S.he.length > 150) S.he.shift();
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const p = S.p, e = S.e, total = P.startup + 60 + P.recovery;
      const lane = {
        label: `${P.startup} ms wind-up · 60 ms active · ${P.recovery} ms recovery`, good: P.cancel || P.recovery < 300,
        verdict: `landed ${S.hits} · got hit ${S.taken}`, verdictGood: S.taken * 2 <= S.hits,
        caption: !P.cancel ? `a swing locks you in for ${total} ms: start one inside the brute's wind-up and you cannot get out`
          : P.windup < 300 ? 'the brute now telegraphs for less than a human reaction: hits feel unfair even with a cancel'
            : 'a dodge may cut recovery short (green), so a greedy swing is still escapable if you read the wind-up',
      };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        const ground = 262;
        U.world(ctx, 0, 0, w, h, { theme: 'castle', line: ground });
        U.torch(ctx, 120, 200, S.t); U.torch(ctx, 540, 200, S.t + 2);
        U.platform(ctx, -4, ground, w + 8, 30, { open: true });
        // brute
        const wind = e.st === 'windup', u = wind ? 1 - e.tt / (P.windup / 1000) : 0;
        if (wind) U.glow(ctx, e.x, ground - 40, 40 + u * 30, C.bad, 0.25 + u * 0.35);
        U.shadow(ctx, e.x, ground, 0, 40);
        U.hero(ctx, e.x, ground, { kind: 'brute', h: 64, color: C.violet, face: -1, flash: e.flash > 0, lean: wind ? -0.25 * u : e.st === 'strike' ? 0.35 : 0 });
        const club = wind ? -1.2 - u * 1.4 : e.st === 'strike' ? Math.PI - 0.2 : e.st === 'recover' ? Math.PI - 0.5 : -1.2 + Math.PI;
        U.blade(ctx, e.x - 20, ground - 34, club, 64, { color: '#c9b08a', grip: C.violet });
        // player
        const ps = p.st, pu = ps === 'startup' ? p.tt / (P.startup / 1000) : ps === 'active' ? p.tt / 0.06 : ps === 'recovery' ? p.tt / (P.recovery / 1000) : 0;
        const ang = ps === 'startup' ? -0.4 - 2.0 * Math.min(1, pu * 1.4) : ps === 'active' ? -2.4 + 3.4 * pu : ps === 'recovery' ? 1.0 - 1.4 * pu : -0.4;
        U.shadow(ctx, p.x, ground, 0, 20);
        U.hero(ctx, p.x, ground, { h: 34, color: C.info, flash: p.flash > 0, alpha: p.inv > 0 ? 0.55 : 1, lean: ps === 'startup' ? -0.12 : ps === 'active' ? 0.2 : ps === 'dodge' ? -0.3 : 0 });
        U.blade(ctx, p.x + 10, ground - 18, ang, 70);
        if (ps === 'active') U.burst(ctx, p.x + 70, ground - 28, 18, C.ink, 6, S.t * 8);
        U.fx.draw(ctx, S.fx);
        [['wind-up', C.yellow], ['can hit', C.bad], [P.cancel ? 'recovery you can leave' : 'recovery, locked in', P.cancel ? C.good : C.mute], ['dodge', C.info]].forEach(([words, color], k) => U.tag(ctx, 14, 48 + k * (U.phone ? 26 : 20), words, color, 'left'));
        // frame strip: you on top, the brute below
        const x0 = 70, cw = (w - 90) / 150;
        const colP = [C.line, C.yellow, C.bad, C.mute, C.info, C.good], colE = [C.line, C.yellow, C.bad, C.mute];
        U.panel(ctx, 10, 280, w - 20, 54);
        U.text(ctx, 'you', 20, 300, C.ink, 10); U.text(ctx, 'brute', 20, 322, C.ink, 10);
        S.hp.forEach((c, k) => { ctx.fillStyle = colP[c]; const hh = c ? 12 : 3; ctx.fillRect(x0 + k * cw, 302 - hh, Math.max(1, cw - 0.5), hh); });
        S.he.forEach((c, k) => { ctx.fillStyle = colE[c]; const hh = c ? 12 : 3; ctx.fillRect(x0 + k * cw, 324 - hh, Math.max(1, cw - 0.5), hh); });
      });
    },
  });

  // ---------- Core loop and verbs ----------
  const LOOP_SOLIDS = [{ x: -40, y: 270, w: 440, h: 60 }, { x: 560, y: 270, w: 120, h: 60 }, { x: -40, y: -100, w: 40, h: 400 }, { x: 640, y: -100, w: 40, h: 400 }, { x: 240, y: 206, w: 90, h: 12 }];
  define('core-loop-and-verbs', {
    h: 330, play: { controls: 'arrows, Space to jump, X to dash in the air', tap: 'Space' },
    hint: 'The same little level with one, two or three verbs. Each verb opens new coins, and the loop (act, meet a challenge, see the result, get the reward, act again) gets richer. The header measures how often the loop pays out.',
    params: [{ k: 'verbs', label: 'Verbs', type: 'select', options: ['walk', 'walk + jump', 'walk + jump + dash'], v: 'walk + jump + dash' }],
    init: () => ({ b: body(50, 270), t: 0, coins: [[90, 246], [285, 182], [470, 160], [612, 246]].map(([x, y]) => ({ x, y, got: 0 })), picks: [], fx: [], stage: [0, 0, 0, 0], falls: 0, bot: { dir: 1, cool: 0 }, warp: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      const b = S.b, nj = P.verbs !== 'walk', nd = P.verbs.endsWith('dash');
      const T = { max: 190, acc: 2200, turn: 4200, dec: 2600, air: 1400, ...jumpOf(92, 0.36), fall: 1.7, cut: true, dashV: nd ? 560 : 0, dashTime: 0.18 };
      let c;
      if (I.auto) {
        const bt = S.bot; bt.cool -= dt;
        if (b.x > 600 || (!nj && b.x > 380)) bt.dir = -1; else if (b.x < 40) bt.dir = 1;
        let jump = false, dash = false;
        if (nj && b.g && bt.cool <= 0 && bt.dir > 0 && ((b.x > 218 && b.x < 232) || (b.x > 380 && b.x < 398))) { jump = true; bt.cool = 0.3; }
        if (nd && !b.g && b.x > 400 && b.vy > -40 && b.dashes) dash = true;
        c = { dir: bt.dir, jump, held: !b.g && b.vy < 0, dash };
        if (b.x > 600 && b.g) bt.dir = -1;
      } else { c = keysOf(I); if (!nj) c.jump = c.held = false; if (!nd) c.dash = false; }
      if (c.dir || c.jump || c.dash) S.stage[0] = S.t;
      const ev = control(b, dt, c, T, LOOP_SOLIDS);
      if (ev.jump || ev.dash) { S.stage[2] = S.t; dust(S.fx, b.x, b.y, 4); }
      if ((b.x > 380 && b.x < 420) || (b.x > 220 && b.x < 240)) S.stage[1] = S.t;
      if (b.y > 360) { S.falls++; Object.assign(b, body(50, 270)); S.bot.dir = 1; }
      S.coins.forEach((k) => {
        if (k.got > 0) { k.got -= dt; return; }
        if (Math.abs(k.x - b.x) < 18 && Math.abs(k.y - (b.y - 14)) < 28) { k.got = 4; S.picks.push(S.t); S.stage[3] = S.t; U.fx.add(S.fx, k.x, k.y, 12, { speed: 150, life: 0.4, color: C.yellow, r: 2, g: 200 }); }
      });
      while (S.picks.length && S.picks[0] < S.t - 20) S.picks.shift();
      U.fx.step(S.fx, dt);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const reach = { walk: 1, 'walk + jump': 3, 'walk + jump + dash': 4 }[P.verbs];
      const gaps = S.picks.slice(1).map((t, k) => t - S.picks[k]), every = gaps.length ? gaps.reduce((a, x) => a + x, 0) / gaps.length : null;
      const lane = {
        label: `verbs: ${P.verbs}`, good: reach >= 3, verdict: `${reach} of 4 coins reachable${every ? ` · a reward every ${every.toFixed(1)} s` : ''}`,
        caption: reach === 1 ? 'one verb, one challenge: the loop closes, but there is nothing left to learn after ten seconds'
          : reach === 3 ? 'jumping opens the ledge and the coin over the pit, and the pit now costs you something'
            : 'a dash in mid-air crosses the pit: three verbs combine into choices, and the loop has room to grow',
      };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        U.world(ctx, 0, 0, w, h, { theme: 'dusk', line: 270 });
        U.platform(ctx, -4, 270, 404, 60); U.pit(ctx, 400, 270, 160, 60); U.platform(ctx, 560, 270, 84, 60);
        U.platform(ctx, 240, 206, 90, 12);
        S.coins.forEach((k, i) => { if (k.got <= 0) U.prop(ctx, 'coin', k.x, k.y + 8 + coinBob(S.t, i), 16); else { ctx.globalAlpha = 0.25; U.prop(ctx, 'coin', k.x, k.y + 8, 16); ctx.globalAlpha = 1; } });
        const b = S.b;
        if (b.dashT > 0) { ctx.fillStyle = C.info + '55'; ctx.fillRect(b.x - b.face * 40, b.y - 22, b.face * 34, 14); }
        U.shadow(ctx, b.x, 270, b.g ? 0 : 270 - b.y, 18);
        U.hero(ctx, b.x, b.y, heroOpts(b, C.info));
        U.fx.draw(ctx, S.fx);
        // the loop: act, challenge, feedback, reward
        const cx = 560, cy = 104, r = 34, lit = S.stage.map((t) => S.t - t < 0.5);
        ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
        const at = (k) => [cx + Math.cos(-Math.PI / 2 + (k * Math.PI) / 2) * r, cy + Math.sin(-Math.PI / 2 + (k * Math.PI) / 2) * r];
        [0, 1, 2, 3].forEach((k) => { const [x, y] = at(k); U.circle(ctx, x, y, 12, lit[k] ? C.accent : C.bg, lit[k] ? C.accent : C.line); });
        let [x, y] = at(0); U.text(ctx, '→', x, y + 4, lit[0] ? C.bg : C.ink, 11, 'center');
        [x, y] = at(1); U.prop(ctx, 'spikes', x, y + 5, 9);
        [x, y] = at(2); U.burst(ctx, x, y, 8, lit[2] ? C.bg : C.ink, 6);
        [x, y] = at(3); U.prop(ctx, 'coin', x, y + 6, 12);
      });
    },
  });

  // ---------- MDA: mechanics, dynamics, aesthetics ----------
  define('mda-framework', {
    h: 340, play: { controls: 'arrow keys to run from the brute', tap: 'steer' },
    hint: 'You set the mechanics (left sliders). The dynamics are what happens when someone plays them: the graph is your distance to the chaser. The feeling on the right is read off those dynamics, never off the rules directly.',
    params: [
      { k: 'speed', label: 'Chaser speed (vs yours)', min: 40, max: 130, step: 5, v: 70, unit: '%' },
      { k: 'coins', label: 'Coins on the field', min: 1, max: 8, step: 1, v: 3 },
      { k: 'escalate', label: 'Chaser speeds up with every coin', type: 'bool', v: false },
    ],
    // Thirty seconds are played before the first picture, because a feeling read off the first few seconds jumps around.
    init(P) {
      const S = { t: 0, p: { x: 120, y: 180, vx: 0, vy: 0 }, ch: { x: 360, y: 180, vx: 0, vy: 0, boost: 0 }, coins: [], score: 0, catches: [], close: [], near: false, dist: [], fx: [], flash: 0, rules: `${P.speed}|${P.coins}|${P.escalate}` };
      for (let k = 0; k < 1800; k++) this.update(S, 1 / 60, P, { auto: true });
      return S;
    },
    arena: { x0: 18, y0: 40, x1: 392, y1: 314 },
    spawn(S) { const A = this.arena; for (let k = 0; k < 20; k++) { const c = { x: U.lerp(A.x0 + 20, A.x1 - 20, Math.random()), y: U.lerp(A.y0 + 20, A.y1 - 20, Math.random()) }; if (Math.hypot(c.x - S.ch.x, c.y - S.ch.y) > 60) return c; } return { x: 200, y: 180 }; },
    update(S, dt, P, I) {
      const rules = `${P.speed}|${P.coins}|${P.escalate}`;
      if (rules !== S.rules) { const { t, catches, close, dist } = this.init(P); Object.assign(S, { t, catches, close, dist, rules }); }
      S.t += dt; const A = this.arena, p = S.p, ch = S.ch, sp = 150;
      while (S.coins.length < P.coins) S.coins.push(this.spawn(S));
      if (S.coins.length > P.coins) S.coins.length = P.coins;
      let ix = 0, iy = 0;
      if (I.auto) {
        // a fair human-ish bot: of 16 directions, take the one that soon is near a coin and not near the chaser
        let best = -Infinity;
        for (let k = 0; k < 16; k++) {
          const ax = Math.cos(k * Math.PI / 8), ay = Math.sin(k * Math.PI / 8);
          const x = U.clamp(p.x + ax * sp * 0.4, A.x0 + 8, A.x1 - 8), y = U.clamp(p.y + ay * sp * 0.4, A.y0 + 14, A.y1);
          const near = Math.hypot(x - ch.x - ch.vx * 0.4, y - ch.y - ch.vy * 0.4);
          const value = -Math.min(...S.coins.map((c) => Math.hypot(c.x - x, c.y - y))) - Math.max(0, 100 - near) * 4;
          if (value > best) { best = value; ix = ax; iy = ay; }
        }
        // close to a chaser that is not much slower, run and circle away from the walls
        const dx = p.x - ch.x, dy = p.y - ch.y, d = Math.hypot(dx, dy) + 1;
        if (d < 90 && P.speed > 60) {
          const wx = Math.max(0, 70 - (p.x - A.x0)) - Math.max(0, 70 - (A.x1 - p.x)), wy = Math.max(0, 70 - (p.y - A.y0)) - Math.max(0, 70 - (A.y1 - p.y));
          const side = Math.sign(-dy * wx + dx * wy) || 1;
          ix = dx / d + (-dy / d) * side * 0.7 + wx / 30; iy = dy / d + (dx / d) * side * 0.7 + wy / 30;
        }
        S.react = (S.react || 0) - dt;
        if (S.react > 0) { ix = S.lastI[0]; iy = S.lastI[1]; } else { S.react = 0.12; S.lastI = [ix, iy]; }
      } else { ix = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0); iy = (I.keys.has('ArrowDown') ? 1 : 0) - (I.keys.has('ArrowUp') ? 1 : 0); }
      const il = Math.hypot(ix, iy) || 1;
      p.vx = approach(p.vx, (ix / il) * sp * (ix || iy ? 1 : 0), 1400 * dt); p.vy = approach(p.vy, (iy / il) * sp * (ix || iy ? 1 : 0), 1400 * dt);
      p.x = U.clamp(p.x + p.vx * dt, A.x0 + 8, A.x1 - 8); p.y = U.clamp(p.y + p.vy * dt, A.y0 + 14, A.y1);
      // chaser steers with limited turning, so a sharp juke still works
      const cs = sp * (P.speed / 100) * (1 + ch.boost), dx = p.x - ch.x, dy = p.y - ch.y, d = Math.hypot(dx, dy) + 1e-6;
      ch.vx = approach(ch.vx, (dx / d) * cs, 800 * dt); ch.vy = approach(ch.vy, (dy / d) * cs, 800 * dt);
      ch.x += ch.vx * dt; ch.y += ch.vy * dt;
      S.dist.push(d); if (S.dist.length > 600) S.dist.shift();
      if (d < 46) S.near = true; else if (d > 90 && S.near) { S.near = false; S.close.push(S.t); }
      if (d < 26) { S.catches.push(S.t); S.near = false; S.flash = 0.2; U.fx.add(S.fx, p.x, p.y - 10, 16, { speed: 160, life: 0.4, color: C.bad, r: 2, g: 0 }); Object.assign(ch, { x: p.x < 205 ? A.x1 - 30 : A.x0 + 30, y: p.y < 180 ? A.y1 - 30 : A.y0 + 30, vx: 0, vy: 0 }); ch.boost = 0; }
      S.coins.forEach((c, k) => { if (Math.hypot(c.x - p.x, c.y - (p.y - 8)) < 18) { S.score++; U.fx.add(S.fx, c.x, c.y, 10, { speed: 120, life: 0.35, color: C.yellow, r: 2, g: 0 }); S.coins[k] = this.spawn(S); if (P.escalate) ch.boost = Math.min(0.6, ch.boost + 0.06); } });
      S.flash -= dt; U.fx.step(S.fx, dt);
      S.catches = S.catches.filter((t) => t > S.t - 30); S.close = S.close.filter((t) => t > S.t - 30);
    },
    read(S) {
      const span = Math.min(30, Math.max(5, S.t)), n = Math.max(1, S.dist.length), mean = S.dist.reduce((a, x) => a + x, 0) / n;
      const danger = S.dist.filter((x) => x < 70).length / n, cpm = (S.catches.length / span) * 60;
      const feel = cpm > 17 ? 'hopeless' : cpm >= 5 || danger > 0.3 ? 'tense chase' : danger < 0.12 && cpm < 3 ? 'calm collecting' : 'playful tag';
      return { mean, cpm, danger, feel };
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const r = this.read(S), A = this.arena, good = r.feel === 'tense chase' || r.feel === 'playful tag';
      const lane = { label: `mechanics: chaser ${P.speed}%, ${P.coins} coin${P.coins > 1 ? 's' : ''}${P.escalate ? ', escalating' : ''}`, good, verdict: `feels like: ${r.feel}`,
        caption: `dynamics: on average ${Math.round(r.mean)} px from the chaser, ${Math.round(r.danger * 100)}% of the time within reach, ${r.cpm.toFixed(0)} catches a minute` };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        ctx.fillStyle = '#16201c'; ctx.fillRect(A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0 + 6);
        ctx.save(); ctx.beginPath(); ctx.rect(A.x0, A.y0, A.x1 - A.x0, A.y1 - A.y0 + 6); ctx.clip(); U.gridBg(ctx, w, h, 24); ctx.restore();
        ctx.strokeStyle = C.line; ctx.strokeRect(A.x0 + 0.5, A.y0 + 0.5, A.x1 - A.x0, A.y1 - A.y0 + 6);
        S.coins.forEach((c, k) => U.prop(ctx, 'coin', c.x, c.y + 6 + coinBob(S.t, k) * 0.5, 14));
        const p = S.p, ch = S.ch, d = Math.hypot(p.x - ch.x, p.y - ch.y);
        if (d < 90) { ctx.strokeStyle = C.bad + '66'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p.x, p.y - 10); ctx.lineTo(ch.x, ch.y - 14); ctx.stroke(); ctx.setLineDash([]); }
        U.shadow(ctx, ch.x, ch.y, 0, 26); U.hero(ctx, ch.x, ch.y, { kind: 'brute', h: 30, color: C.violet, face: ch.vx < 0 ? -1 : 1, run: S.t * 12 });
        U.shadow(ctx, p.x, p.y, 0, 16); U.hero(ctx, p.x, p.y, { h: 24, color: C.info, face: p.vx < 0 ? -1 : 1, run: Math.hypot(p.vx, p.vy) > 20 ? S.t * 14 : null, flash: S.flash > 0 });
        U.fx.draw(ctx, S.fx);
        // M -> D -> A panel
        const x0 = 408, pw = w - x0 - 12;
        U.panel(ctx, x0, 40, pw, 56); U.panel(ctx, x0, 104, pw, 120); U.panel(ctx, x0, 232, pw, 82);
        U.text(ctx, 'mechanics', x0 + 10, 56, C.mute, 10); U.text(ctx, 'dynamics: distance to the chaser', x0 + 10, 120, C.mute, 10); U.text(ctx, 'aesthetics: what it feels like', x0 + 10, 248, C.mute, 10);
        U.text(ctx, 'chaser speed', x0 + 10, 73, C.ink, 10); U.text(ctx, 'coins', x0 + 10, 88, C.ink, 10);
        U.bar(ctx, x0 + 92, 66, pw - 102, 6, P.speed / 130, C.violet); U.bar(ctx, x0 + 92, 81, pw - 102, 6, P.coins / 8, C.yellow);
        const gx = x0 + 10, gw = pw - 20, gy = 130, gh = 84, Y = (v) => gy + gh - U.clamp(v / 300, 0, 1) * gh;
        ctx.fillStyle = C.bad + '22'; ctx.fillRect(gx, Y(46), gw, gy + gh - Y(46));
        U.curve(ctx, S.dist.map((v, k) => [gx + (k / 600) * gw, Y(v)]), C.info, 2);
        const col = { hopeless: C.bad, 'tense chase': C.accent, 'playful tag': C.good, 'calm collecting': C.blue }[r.feel];
        U.text(ctx, r.feel, x0 + pw / 2, 288, col, 16, 'center');
      });
    },
  });

  // ---------- Player motivation (self-determination theory) ----------
  const BASKETS = [{ x: 300, pts: 1 }, { x: 420, pts: 2 }, { x: 540, pts: 3 }];
  define('player-motivation-sdt', {
    h: 330, play: { controls: 'hold Space to charge, release to throw, ← → to pick a basket', tap: 'Space' },
    hint: 'One throwing game, three switches. Turn one off and see what goes missing from the picture. Each one feeds or starves a need that self-determination theory says keeps people playing: autonomy (your choice), competence (you can see yourself improve) and relatedness (someone shares it).',
    params: [
      { k: 'auto', label: 'Autonomy: you choose the basket', type: 'bool', v: true },
      { k: 'comp', label: 'Competence: you see where each throw lands', type: 'bool', v: true },
      { k: 'rel', label: 'Relatedness: a friend catches and cheers', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, pick: 1, charge: 0, charging: false, ball: null, last: [], marks: [], score: 0, throws: 0, fx: [], cheer: 0, buddy: 470, assigned: 1, bot: { wait: 0.6, n: 10, aim: 0 } }),
    need(d) { const v = Math.sqrt((d * 900) / Math.sin(2 * 0.87)); return U.clamp((v - 260) / 440, 0, 1); },
    update(S, dt, P, I) {
      S.t += dt; U.fx.step(S.fx, dt); S.cheer -= dt;
      const target = P.auto ? S.pick : S.assigned;
      let press, hold, left = false, right = false;
      if (I.auto) {
        const bt = S.bot; bt.wait -= dt;
        if (!S.charging && !S.ball && bt.wait <= 0) { press = true; if (P.auto) S.pick = bt.n % 3; bt.aim = this.need(BASKETS[P.auto ? S.pick : S.assigned].x - 107) + (Math.random() - 0.5) * (P.comp ? 0.24 * Math.exp(-bt.n / 8) + 0.03 : 0.24); }
        hold = S.charge < Math.min(bt.aim, 0.99);
      } else { press = I.pressed.has('Space'); hold = I.keys.has('Space'); left = I.pressed.has('ArrowLeft'); right = I.pressed.has('ArrowRight'); }
      if (P.auto && !S.charging) S.pick = U.clamp(S.pick + (right ? 1 : 0) - (left ? 1 : 0), 0, 2);
      if (press && !S.ball && !S.charging) { S.charging = true; S.charge = 0; }
      if (S.charging) {
        if (hold) S.charge = Math.min(1, S.charge + dt * 0.9);
        else { // release: throw
          const v = 260 + 440 * S.charge, a = 0.87;
          S.ball = { x: 92, y: 238, vx: v * Math.cos(a), vy: -v * Math.sin(a), target, power: S.charge };
          S.charging = false; S.throws++; S.bot.n++; S.bot.wait = 1.4;
        }
      }
      const b = S.ball;
      if (b) {
        b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.vy > 0 && b.y >= 256 && !b.done) {
          b.done = true;
          const hitK = BASKETS.findIndex((k) => Math.abs(k.x - b.x) < 20), ok = hitK === b.target;
          const pts = P.comp ? (ok ? BASKETS[hitK].pts : 0) : Math.floor(Math.random() * 3); // without competence the score is noise
          S.score += pts; S.last.push(ok); if (S.last.length > 8) S.last.shift();
          S.marks.push({ x: b.x, ok }); if (S.marks.length > 6) S.marks.shift();
          if (ok && P.comp) U.fx.add(S.fx, b.x, 250, 16, { speed: 180, life: 0.5, color: C.yellow, r: 2, g: 300 });
          if (ok && P.rel) S.cheer = 0.9;
          if (!P.auto) S.assigned = Math.floor(Math.random() * 3);
        }
        if (b.done && (b.y > 300 || b.x > 660)) S.ball = null;
        if (b.done && P.rel && Math.abs(b.x - S.buddy) < 30) S.ball = null;
      }
      if (P.rel) S.buddy = approach(S.buddy, b?.done ? b.x : 470, 260 * dt);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const met = [P.auto && 'autonomy', P.comp && 'competence', P.rel && 'relatedness'].filter(Boolean);
      const hits = S.last.filter(Boolean).length;
      const lane = { label: 'the same throwing game', good: met.length === 3, verdict: met.length ? `needs fed: ${met.join(', ')}` : 'no needs fed', verdictGood: met.length >= 2,
        caption: !P.comp ? 'the score now ignores your aim and you cannot see the landing: practice no longer feels like progress'
          : !P.auto ? 'the game picks the basket for you each time: you are executing someone else\'s plan'
            : !P.rel ? 'nobody to catch it or cheer: the skill is still there, the shared moment is not'
              : `you pick the target, see every landing (${hits} of your last ${S.last.length} went in) and a friend celebrates with you` };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        U.world(ctx, 0, 0, w, h, { theme: 'desert', line: 270 });
        U.platform(ctx, -4, 270, w + 8, 60, { open: true });
        const target = P.auto ? S.pick : S.assigned;
        BASKETS.forEach((k, i) => {
          const on = i === target;
          if (on) U.glow(ctx, k.x, 250, 30, P.auto ? C.good : C.bad, 0.35);
          ctx.fillStyle = '#4d3226'; ctx.fillRect(k.x - 18, 256, 36, 14); ctx.fillStyle = on ? (P.auto ? C.good : C.bad) : '#b9834f'; ctx.fillRect(k.x - 20, 254, 40, 4);
          for (let p = 0; p < k.pts; p++) U.circle(ctx, k.x - (k.pts - 1) * 5 + p * 10, 282, 3, C.yellow);
          if (on) U.tag(ctx, k.x, 226, P.auto ? 'I chose this' : 'assigned', P.auto ? C.good : C.bad);
        });
        if (P.comp) S.marks.forEach((m, k) => { ctx.globalAlpha = (k + 1) / S.marks.length; ctx.fillStyle = m.ok ? C.good : C.bad; ctx.fillRect(m.x - 4, 262, 8, 2); ctx.fillRect(m.x - 1, 259, 2, 8); ctx.globalAlpha = 1; });
        if (P.rel) { const jump = S.cheer > 0 ? Math.abs(Math.sin(S.cheer * 9)) * 16 : 0; U.shadow(ctx, S.buddy, 270, jump, 18); U.hero(ctx, S.buddy, 270 - jump, { h: 26, color: C.pink, face: -1, air: jump > 2 }); U.tag(ctx, S.buddy, 200 - jump, 'my friend', C.pink); if (S.cheer > 0) U.prop(ctx, 'heart', S.buddy, 232 - jump, 12); }
        U.shadow(ctx, 80, 270, 0, 18);
        U.hero(ctx, 80, 270, { h: 30, color: C.info, lean: S.charging ? -0.15 * S.charge : 0 });
        if (S.ball) {
          if (!P.comp && S.ball.x > 200) { /* hidden */ } else U.circle(ctx, S.ball.x, S.ball.y, 5, C.ink, C.bg);
        }
        if (!P.comp) { ctx.fillStyle = '#e9d6b0'; ctx.globalAlpha = 0.92; ctx.fillRect(200, 28, w - 200, 226); ctx.globalAlpha = 1; for (let k = 0; k < 6; k++) U.cloud(ctx, 210 + k * 70, 60 + (k % 3) * 50, 90, '#f4e6c8', k + 2); }
        U.fx.draw(ctx, S.fx);
        // power meter with the last release marked
        U.panel(ctx, 30, 40, 120, 18); U.bar(ctx, 36, 46, 108, 6, S.charging ? S.charge : 0, C.accent);
        if (P.comp && S.ball?.power != null) { ctx.fillStyle = C.ink; ctx.fillRect(36 + 108 * S.ball.power, 43, 2, 12); }
        U.text(ctx, `score ${S.score}`, w - 16, 52, C.yellow, 14, 'right', U.MONO);
        if (P.comp) { U.text(ctx, 'my last 8 throws', w - 16, 74, C.ink, 11, 'right'); for (let k = 0; k < 8; k++) U.circle(ctx, w - 21 - (7 - k) * 15, 90, 5, k < S.last.length ? (S.last[k] ? C.good : C.bad) : C.bg, C.ink); }
      });
    },
  });

  // ---------- Dynamic difficulty adjustment ----------
  define('dynamic-difficulty-adjustment', {
    h: 380, play: { controls: '← → to dodge (both lanes follow you)', tap: 'steer' },
    hint: 'Two copies of a dodging game get the same player. The top one follows a fixed difficulty ramp; the bottom one watches how often you get hit and quietly adjusts how many rocks fall. The graph is rocks per second over the last 40 seconds, and every white mark is a hit. Lower the bot skill, or play badly yourself: only the bottom line comes down.',
    params: [
      { k: 'skill', label: 'Bot skill (when you are not playing)', min: 0, max: 1, step: 0.05, v: 0.45 },
      { k: 'target', label: 'Adjusting lane aims for a hit every', min: 3, max: 20, step: 1, v: 8, unit: ' s' },
    ],
    init(P) {
      const S = { t: 0, L: [0, 1].map(() => ({ x: 200, vx: 0, rocks: [], rate: 1, spawn: 0.5, hits: [], hist: [], since: 0, flash: 0, react: 0, goal: 200, fx: [] })) };
      for (let k = 0; k < 45 * 60; k++) this.update(S, 1 / 60, P, { auto: true, keys: new Set() }); // at the start both lanes are equally easy, so begin where they have parted
      return S;
    },
    update(S, dt, P, I) {
      S.t += dt;
      const dir = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0);
      S.L.forEach((L, i) => {
        L.flash -= dt; L.since += dt; U.fx.step(L.fx, dt);
        if (i === 0) L.rate = Math.min(4.5, 0.8 + (S.t % 90) * 0.045);
        else { L.rate *= Math.pow(1 + 0.04 * (8 / P.target), dt); L.rate = U.clamp(L.rate, 0.4, 6); }
        L.spawn -= dt;
        if (L.spawn <= 0) { L.spawn = 1 / L.rate; const aim = Math.random() < 0.35; L.rocks.push({ x: aim ? U.clamp(L.x + (Math.random() - 0.5) * 30, 20, 400) : 20 + Math.random() * 380, y: 30, vy: 150 + Math.random() * 60 }); }
        let d = dir;
        if (I.auto) {
          L.react -= dt;
          if (L.react <= 0) {
            L.react = 0.42 - 0.36 * P.skill;
            const threat = L.rocks.filter((r) => r.y > 60 && Math.abs(r.x - L.x) < 26).sort((a, b) => b.y - a.y)[0];
            if (threat && Math.random() < 0.25 + 0.75 * P.skill) L.goal = U.clamp(threat.x + (threat.x < L.x ? 50 : -50) * (L.x < 60 ? -1 : L.x > 360 ? -1 : 1), 20, 400);
            else if (!threat && Math.random() < 0.3) L.goal = 60 + Math.random() * 300;
          }
          d = Math.abs(L.goal - L.x) > 6 ? Math.sign(L.goal - L.x) : 0;
        }
        L.vx = approach(L.vx, d * 260, 2400 * dt); L.x = U.clamp(L.x + L.vx * dt, 20, 400);
        L.rocks.forEach((r) => { r.vy += 300 * dt; r.y += r.vy * dt; if (!r.hit && r.y > 134 && r.y < 156 && Math.abs(r.x - L.x) < 14) { r.hit = true; L.flash = 0.25; L.hits.push(S.t); U.fx.add(L.fx, L.x, 140, 10, { speed: 150, life: 0.4, color: C.bad, r: 2 }); if (i === 1) L.rate *= 0.72 * Math.pow(L.since / P.target, 0.3); L.since = 0; } if (r.y > 152 && !r.dust) { r.dust = true; U.fx.add(L.fx, r.x, 152, 4, { speed: 80, life: 0.3, color: '#98a7a6', r: 2 }); } });
        L.rocks = L.rocks.filter((r) => !r.hit && r.y < 160);
        L.hits = L.hits.filter((t) => t > S.t - 40);
        L.hist.push(L.rate); if (L.hist.length > 40 * 60) L.hist.shift();
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const span = Math.min(40, Math.max(10, S.t));
      const lanes = S.L.map((L, i) => {
        const hpm = (L.hits.length / span) * 60;
        return { label: i ? `adjusts to you: aims for a hit every ${P.target} s` : 'fixed ramp: more rocks every second', good: !!i, verdict: `${hpm.toFixed(0)} hits a minute · ${L.rate.toFixed(1)} rocks/s`, verdictGood: Math.abs(hpm - 60 / P.target) < 60 / P.target,
          caption: i ? 'it eases off after each hit and creeps back up while you do well, so the pressure tracks you' : 'the curve ignores you: a strong player coasts early, a weak one drowns late' };
      });
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const L = S.L[i];
        U.world(ctx, 0, 0, 420, h, { theme: 'cavern', line: 152, sun: false });
        U.platform(ctx, -4, 152, 428, 30, { open: true });
        L.rocks.forEach((r) => U.prop(ctx, 'rock', r.x, r.y + 6, 14));
        U.shadow(ctx, L.x, 152, 0, 18);
        U.hero(ctx, L.x, 152, { h: 24, color: i ? C.good : C.bad, flash: L.flash > 0.15, hurt: L.flash > 0, run: Math.abs(L.vx) > 30 ? S.t * 14 : null, face: L.vx < 0 ? -1 : 1 });
        U.fx.draw(ctx, L.fx);
        // rocks per second over the last 40 s, hits marked
        const gx = 432, gw = w - gx - 12, gy = 36, gh = 120, Y = (v) => gy + gh - (v / 6) * gh;
        U.panel(ctx, gx - 6, gy - 4, gw + 12, gh + 8);
        const n = L.hist.length, X = (k) => gx + (k / (40 * 60)) * gw;
        U.curve(ctx, L.hist.filter((_, k) => k % 6 === 0).map((v, k) => [X(k * 6), Y(v)]), i ? C.good : C.bad, 2);
        L.hits.forEach((t) => { const k = n - (S.t - t) * 60; if (k > 0) { ctx.fillStyle = C.ink; ctx.fillRect(X(k), gy + gh - 8, 2, 8); } });
      });
    },
  });

  // ---------- Feedback loops ----------
  const RACER_COLORS = [C.info, C.accent, C.violet, C.pink], FINISH = 400;
  const grid = () => [0, 1].map(() => ({ gaps: [], order: null, r: [0, 1, 2, 3].map(() => ({ d: 0, pedal: 0, boost: 0 })) }));
  define('feedback-loops', {
    h: 420, play: { controls: 'tap Space to pedal', tap: 'Space' },
    hint: 'The same four racers pedal the same way in both races. Every second each one gets a boost, and only the rule for its size is different. The graph shows how far each racer is behind the leader. Above, the lines fan out and the race is decided early. Below, they bunch up and anyone can still win. Set the size of the boost to zero to see the race without a loop.',
    params: [{ k: 'size', label: 'Size of the boost', min: 0, max: 2, step: 0.25, v: 1, unit: '×' }],
    init: () => ({ t: 0, tick: 1, rest: 0, mine: false, rng: U.rng(12), races: grid() }),
    update(S, dt, P, I) {
      S.t += dt; S.mine = !I.auto;
      if (S.rest > 0) { S.rest -= dt; if (S.rest <= 0) { S.races = grid(); S.tick = 1; } return; }
      S.tick -= dt;
      const boost = S.tick <= 0; if (boost) S.tick = 1;
      const push = [1, 1.04, 0.96, 1].map((skill, k) => (k === 0 && S.mine ? I.pressed.has('Space') : S.rng() < dt * 6 * skill) ? 1.6 : 0);
      S.races.forEach((race, loop) => {
        const lead = Math.max(...race.r.map((r) => r.d)), ranked = [...race.r].sort((a, b) => b.d - a.d);
        race.r.forEach((r, k) => {
          if (boost) r.boost = P.size * (loop ? U.clamp((lead - r.d) / 8, 0, 3) : [2.2, 1.2, 0.6, 0.2][ranked.indexOf(r)]);
          r.pedal = r.pedal * Math.exp(-dt * 1.5) + push[k];
          r.d += (6 + r.pedal * 0.9 + r.boost * 2.2) * dt;
        });
        const now = Math.max(...race.r.map((r) => r.d)); race.gaps.push(race.r.map((r) => now - r.d));
        if (now >= FINISH) { race.order = [0, 1, 2, 3].sort((a, b) => race.r[b].d - race.r[a].d); S.rest = 3; }
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const max = Math.max(20, ...S.races.flatMap((race) => race.gaps.map((g) => Math.max(...g))));
      U.lanes(ctx, H, S.races.map((race, i) => {
        const last = race.gaps[race.gaps.length - 1];
        return { label: i ? 'negative: the last gets the most' : 'positive: the leader gets the most', good: null, verdict: `1st to last: ${last ? Math.max(...last).toFixed(0) : 0} m`,
          caption: i ? 'the pack stays close and the finish stays open, but a better racer gains little from it' : 'a small early lead grows by itself, which ends the race soon and rewards whoever started well' };
      }), (ctx, w, h, i) => {
        const race = S.races[i], lead = Math.max(...race.r.map((r) => r.d)), road = 408, X = (d) => 20 + (Math.min(d, FINISH) / FINISH) * (road - 52);
        U.world(ctx, 0, 0, road, 70, { theme: 'snow', line: 62, camera: lead * 8 });
        ctx.fillStyle = '#dbe7ee'; ctx.fillRect(0, 62, road, h - 62);
        for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? '#3c4a58' : '#344150'; ctx.fillRect(0, 66 + k * 33, road, 26); }
        ctx.fillStyle = C.ink; for (let y = 66; y < 190; y += 8) ctx.fillRect(X(FINISH), y, 4, 4);
        race.r.forEach((r, k) => {
          const y = 88 + k * 33; U.shadow(ctx, X(r.d), y, 0, 18); U.hero(ctx, X(r.d), y, { h: 28, color: RACER_COLORS[k], run: S.rest > 0 ? null : r.d * 0.8 });
          // The boost as a flame behind the racer, as long as the push is strong.
          if (r.boost > 0.05) { ctx.fillStyle = C.yellow; ctx.fillRect(X(r.d) - 12 - r.boost * 9, y - 11, r.boost * 9, 4); }
          if (race.order) U.tag(ctx, X(r.d) + 24, y - 6, `${race.order.indexOf(k) + 1}`, race.order[0] === k ? C.yellow : C.ink);
          else if (k === 0 && S.mine) U.tag(ctx, X(r.d) + 30, y - 6, 'you', C.ink);
        });
        const gx = road + 14, gw = w - gx - 14, gy = 58, gh = h - gy - 26;
        ctx.fillStyle = C.bg2; ctx.fillRect(road, 0, w - road, h);
        U.text(ctx, 'metres behind the leader', gx, 46, C.ink, 11);
        ctx.fillStyle = C.line; ctx.fillRect(gx, gy, gw, 2);
        for (let k = 0; k < 4; k++) U.curve(ctx, race.gaps.filter((_, j) => j % 10 === 0).map((g, j) => [gx + Math.min(1, j / 180) * gw, gy + (g[k] / max) * gh]), RACER_COLORS[k], 3);
      });
    },
  });

  // ---------- Resource flow diagrams (Machinations style) ----------
  const NODES = { mine: [90, 120], wallet: [250, 120], forge: [410, 120], swords: [560, 120], repair: [250, 230] };
  const FASTER = 3;
  const economy = () => ({ t: 0, gold: 0, swords: 0, acc: 0, up: 0, tokens: [], forging: 0, hist: [], pulse: {} });
  function runEconomy(E, dt, P, loop, dug) {
    E.t += dt;
    E.acc += P.base * (loop ? 1 + 0.2 * E.swords : 1) * dt + dug;
    while (E.acc >= 1) { E.acc -= 1; E.tokens.push({ from: 'mine', to: 'wallet', u: 0, kind: 'gold' }); E.pulse.mine = 0.2; }
    // repairs drain gold continuously; if the wallet is empty a sword breaks
    E.up += P.upkeep * E.swords * dt;
    while (E.up >= 1) { E.up -= 1; if (E.gold >= 1) { E.gold--; E.tokens.push({ from: 'wallet', to: 'repair', u: 0, kind: 'gold' }); } else if (E.swords > 0) { E.swords--; E.pulse.swords = 0.3; } }
    if (E.gold >= 5 && E.forging <= 0) { E.gold -= 5; E.forging = 0.3; E.tokens.push({ from: 'wallet', to: 'forge', u: 0, kind: 'gold', n: 5 }); }
    if (E.forging > 0) { E.forging -= dt; if (E.forging <= 0) E.tokens.push({ from: 'forge', to: 'swords', u: 0, kind: 'sword' }); }
    E.tokens.forEach((k) => { k.u += dt * 1.2; if (k.u >= 1) { E.pulse[k.to] = 0.4; if (k.to === 'wallet') E.gold++; if (k.to === 'swords') E.swords = Math.min(60, E.swords + 1); } });
    E.tokens = E.tokens.filter((k) => k.u < 1);
    Object.keys(E.pulse).forEach((n) => (E.pulse[n] -= dt));
    if (Math.floor(E.t * 4) !== Math.floor((E.t - dt) * 4)) { E.hist.push(E.swords); if (E.hist.length > 240) E.hist.shift(); }
  }
  define('resource-flow-diagrams', {
    h: 350, tip: 'Click the mine to dig by hand',
    hint: 'A tiny economy drawn the way Machinations draws one: a source (the mine), pools (wallet, swords), a converter (the forge: 5 gold makes 1 sword) and a drain (repairs). The dashed line is a feedback connection: swords make the mine faster. The blue curve counts the swords, and the gray one is the same economy without the dashed line. Raise the repairs until the blue curve goes flat too.',
    params: [
      { k: 'base', label: 'Mine output', min: 0.5, max: 4, step: 0.1, v: 2, unit: ' gold/s' },
      { k: 'reinvest', label: 'Swords speed up the mine (+20% each)', type: 'bool', v: true },
      { k: 'upkeep', label: 'Repairs per sword', min: 0, max: 1, step: 0.05, v: 0.2, unit: ' gold/s' },
    ],
    init: () => ({ t: 0, full: 0, with: economy(), without: economy() }),
    update(S, dt, P, I) {
      const dug = I.mouse.clicked && Math.hypot(I.mouse.x - NODES.mine[0], I.mouse.y - NODES.mine[1]) < 34 ? 1 : 0;
      if (S.with.swords >= 60 && (S.full += dt) > 4) Object.assign(S, this.init());
      S.t += dt * FASTER;
      runEconomy(S.with, dt * FASTER, P, P.reinvest, dug); runEconomy(S.without, dt * FASTER, P, false, dug);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const E = S.with, plain = S.without, h = E.hist, n = h.length, back = h[Math.max(0, n - 41)] || 0, ds = E.swords - back;
      const net = P.base * (P.reinvest ? 1 + 0.2 * E.swords : 1) - P.upkeep * E.swords;
      const verdict = E.swords >= 60 ? 'runaway: swords without limit' : P.reinvest ? `${E.swords} swords, ${plain.swords} without the loop` : n > 160 && Math.abs(ds) < 2 ? `settled near ${E.swords} swords` : `${E.swords} swords`;
      const lane = { label: P.reinvest ? 'source → pool → converter, with a positive loop' : 'source → pool → converter, no loop', good: null, verdict,
        caption: P.reinvest && P.upkeep < 0.2 ? 'each sword speeds the mine and costs little: the positive loop wins and the economy runs away'
          : P.upkeep * E.swords > P.base * 0.9 && !P.reinvest ? 'repairs outgrow the mine: the drain balances the source and the sword count stops climbing'
            : `net gold flow now ${net >= 0 ? '+' : ''}${net.toFixed(1)}/s: the drain grows with every sword, the loop with every sword too` };
      U.lanes(ctx, H, [lane], (ctx, w, hh) => {
        ctx.fillStyle = '#121b19'; ctx.fillRect(0, 28, w, hh - 40); U.gridBg(ctx, w, hh, 24, 0, 4);
        const edge = (a, b, color, dash) => { const [x1, y1] = NODES[a], [x2, y2] = NODES[b], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d; if (dash) ctx.setLineDash([4, 4]); U.arrow(ctx, x1 + ux * 30, y1 + uy * 30, x2 - ux * 32, y2 - uy * 32, color, 2); ctx.setLineDash([]); };
        edge('mine', 'wallet', C.line); edge('wallet', 'forge', C.line); edge('forge', 'swords', C.line); edge('wallet', 'repair', C.line);
        if (P.reinvest) { ctx.setLineDash([4, 4]); ctx.strokeStyle = C.good; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(560, 92); ctx.bezierCurveTo(500, 40, 150, 40, 96, 90); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; U.tag(ctx, 330, 57, 'each sword: mine 20% faster', C.good); }
        const node = (id, shape, label, value) => {
          const [x, y] = NODES[id], hot = (E.pulse[id] || 0) > 0;
          ctx.fillStyle = hot ? C.accent + '44' : C.bg; ctx.strokeStyle = hot ? C.accent : C.ink; ctx.lineWidth = 2; ctx.beginPath();
          if (shape === 'circle') ctx.arc(x, y, 28, 0, Math.PI * 2);
          else if (shape === 'tri') { ctx.moveTo(x, y - 30); ctx.lineTo(x + 28, y + 20); ctx.lineTo(x - 28, y + 20); ctx.closePath(); }
          else if (shape === 'drain') { ctx.moveTo(x - 28, y - 20); ctx.lineTo(x + 28, y - 20); ctx.lineTo(x, y + 28); ctx.closePath(); }
          else { ctx.moveTo(x - 26, y - 26); ctx.lineTo(x + 26, y); ctx.lineTo(x - 26, y + 26); ctx.closePath(); }
          ctx.fill(); ctx.stroke(); ctx.lineWidth = 1;
          if (value != null) U.text(ctx, String(value), x, y + 5, C.ink, 14, 'center', U.MONO);
          U.text(ctx, label, x, y + 48, C.mute, 10, 'center');
        };
        node('mine', 'tri', 'mine (source)'); node('wallet', 'circle', 'wallet (pool)', E.gold); node('forge', 'conv', 'forge (5 → 1)'); node('swords', 'circle', 'swords (pool)', E.swords); node('repair', 'drain', 'repairs (drain)');
        U.prop(ctx, 'rock', 90, 132, 16);
        E.tokens.forEach((k) => { const [x1, y1] = NODES[k.from], [x2, y2] = NODES[k.to]; const x = U.lerp(x1, x2, k.u), y = U.lerp(y1, y2, k.u); if (k.kind === 'gold') U.prop(ctx, 'coin', x, y + 6, 12); else U.prop(ctx, 'sword', x, y + 8, 16); });
        const gx = 330, gy = 196, gw = w - gx - 16, gh = hh - gy - 30, most = Math.max(10, ...h, ...plain.hist), X = (k) => gx + (k / 240) * gw, Y = (v) => gy + gh - (v / most) * (gh - 22);
        U.panel(ctx, gx - 6, gy - 6, gw + 12, gh + 12);
        U.text(ctx, 'swords in the last minute', gx + 4, gy + 12, C.ink, 11); U.text(ctx, `${FASTER}× speed`, gx + gw - 4, gy + 12, C.mute, 11, 'right');
        if (P.reinvest) U.curve(ctx, plain.hist.map((v, k) => [X(k), Y(v)]), C.mute, 3);
        U.curve(ctx, h.map((v, k) => [X(k), Y(v)]), C.info, 3);
      });
    },
  });

  // ---------- Toys and goals ----------
  define('toys-and-goals', {
    h: 320, tip: 'Drag the ball back and let go',
    hint: 'A ball you can fling is a toy: fun to poke, nothing to win. Switch on a goal, then a limit, then an obstacle, and watch the same physics turn into a game with something at stake.',
    params: [
      { k: 'goal', label: 'Add a goal: get it through the hoop', type: 'bool', v: true },
      { k: 'limit', label: 'Add a limit: 3 throws a round', type: 'bool', v: true },
      { k: 'wall', label: 'Add an obstacle: a wall in the way', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, ball: { x: 110, y: 230, vx: 0, vy: 0, rest: true }, drag: null, throws: 0, inRound: 0, made: 0, best: 0, total: 0, fx: [], bot: { wait: 1, n: 0 }, flash: 0, ring: 0 }),
    hoop: { x: 500, y: 140 },
    update(S, dt, P, I) {
      S.t += dt; U.fx.step(S.fx, dt); S.flash -= dt; S.ring -= dt;
      const b = S.ball, home = { x: 110, y: 230 };
      const launch = (vx, vy) => { Object.assign(b, { vx, vy, rest: false, scored: false, life: 0 }); S.throws++; S.inRound++; };
      if (I.auto) {
        const bt = S.bot; bt.wait -= dt;
        if (b.rest && bt.wait <= 0) {
          bt.n++;
          const tx = P.goal ? this.hoop.x : 300 + Math.random() * 300, noise = P.goal ? 0.16 * Math.exp(-bt.n / 6) + 0.03 : 0.3;
          const T = P.wall ? 1.0 : 0.85, vx = (tx - home.x) / T * (1 + (Math.random() - 0.5) * noise), vy = (P.goal ? this.hoop.y - home.y : -120) / T - 0.5 * 700 * T * (1 + (Math.random() - 0.5) * noise);
          launch(vx, vy); bt.wait = 1.6;
        }
      } else {
        const m = I.mouse;
        if (m.down && b.rest && !S.drag && Math.hypot(m.x - b.x, m.y - b.y) < 40) S.drag = true;
        if (S.drag && m.down) { const dx = U.clamp(m.x - home.x, -90, 0) , dy = U.clamp(m.y - home.y, -60, 60); b.x = home.x + dx; b.y = home.y + dy; }
        if (S.drag && !m.down) { S.drag = false; launch((home.x - b.x) * 6.2, (home.y - b.y) * 6.2 - 120); b.x = home.x; b.y = home.y; }
      }
      if (!b.rest) {
        b.life += dt; b.vy += 700 * dt;
        const px = b.x, py = b.y; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > 262) { b.y = 262; b.vy *= -0.55; b.vx *= 0.8; if (Math.abs(b.vy) < 40) b.vy = 0; }
        if (b.x > 630) { b.x = 630; b.vx *= -0.6; }
        if (P.wall && b.x > 330 && b.x < 346 && b.y > 150) { b.x = px; b.vx *= -0.5; }
        const hp = this.hoop;
        if (P.goal && !b.scored && py < hp.y && b.y >= hp.y && Math.abs(b.x - hp.x) < 20 && b.vy > 0) { b.scored = true; S.made++; S.total++; S.flash = 0.4; S.ring = 0.3; U.fx.add(S.fx, hp.x, hp.y, 18, { speed: 180, life: 0.5, color: C.yellow, r: 2, g: 200 }); }
        if (P.goal && Math.abs(b.x - hp.x) < 26 && Math.abs(b.y - hp.y) < 4 && Math.abs(b.x - hp.x) > 18) b.vy *= -0.6; // rim
        if ((b.vy === 0 && Math.abs(b.vx) < 20) || b.life > 3.5) {
          Object.assign(b, { x: home.x, y: home.y, vx: 0, vy: 0, rest: true });
          if (P.limit && S.inRound >= 3) { S.best = Math.max(S.best, S.made); S.lastRound = S.made; S.made = 0; S.inRound = 0; }
        }
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const verdict = !P.goal ? `a toy: ${S.throws} throws, nothing to win` : !P.limit ? `a goal: ${S.total} in from ${S.throws} throws, no stakes` : `a game: ${S.made} of ${S.inRound} this round · best ${S.best} of 3`;
      const lane = { label: [P.goal && 'goal', P.limit && 'limit', P.wall && 'obstacle'].filter(Boolean).join(' + ') || 'just a ball', good: P.goal && P.limit, verdict, verdictGood: P.goal,
        caption: !P.goal ? 'fling it for the joy of the bounce: that is play, but there is no way to do well or badly'
          : !P.limit ? 'a goal gives every throw a meaning, but missing costs nothing, so nothing is at stake'
            : P.wall ? 'the wall forces a higher, harder arc: the obstacle is unnecessary, and that is exactly why it is fun'
              : 'three throws a round: now a miss hurts, a swish feels earned, and "one more round" kicks in' };
      U.lanes(ctx, H, [lane], (ctx, w, h) => {
        U.world(ctx, 0, 0, w, h, { theme: 'dusk', line: 270 });
        U.platform(ctx, -4, 270, w + 8, 60, { open: true });
        if (P.wall) U.wall(ctx, 330, 150, 16, 120);
        const hp = this.hoop;
        if (P.goal) { ctx.fillStyle = '#6b4b3a'; ctx.fillRect(hp.x + 26, hp.y - 40, 6, 170); ctx.fillStyle = C.ink; ctx.fillRect(hp.x + 18, hp.y - 46, 4, 40); if (S.ring > 0) U.glow(ctx, hp.x, hp.y, 40, C.yellow, 0.5); ctx.fillStyle = S.flash > 0 ? C.yellow : C.bad; ctx.fillRect(hp.x - 22, hp.y - 2, 44, 4); ctx.strokeStyle = '#f3efe088'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(hp.x - 20 + k * 10, hp.y + 2); ctx.lineTo(hp.x - 14 + k * 7, hp.y + 22); ctx.stroke(); } }
        // sling
        ctx.fillStyle = '#4d3226'; ctx.fillRect(104, 236, 4, 34); ctx.fillRect(116, 236, 4, 34);
        const b = S.ball;
        if (S.drag) { ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(106, 236); ctx.lineTo(b.x, b.y); ctx.lineTo(118, 236); ctx.stroke(); ctx.lineWidth = 1; for (let k = 1; k < 12; k++) { const t = k * 0.08, vx = (110 - b.x) * 6.2, vy = (230 - b.y) * 6.2 - 120; ctx.fillStyle = C.accent + '99'; ctx.fillRect(110 + vx * t, 230 + vy * t + 350 * t * t, 3, 3); } }
        U.shadow(ctx, b.x, 270, 270 - b.y, 14);
        U.circle(ctx, b.x, b.y, 7, '#ff9d5c', '#1b2226');
        U.hero(ctx, 70, 270, { h: 30, color: C.info });
        U.fx.draw(ctx, S.fx);
        if (P.limit && P.goal) for (let k = 0; k < 3; k++) U.circle(ctx, 22 + k * 16, 46, 5, k < S.inRound ? C.line : C.accent);
      });
    },
  });
})();
