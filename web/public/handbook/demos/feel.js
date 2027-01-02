// Game feel demos (v3): actors from the character kit, and a millisecond strip under each lane that
// shows the window being tuned, so a still frame tells the whole story.
(() => {
  const { U, define } = window.Demo; const { C } = U;
  const H2 = 380; // two lanes of 190 px: scene 26-125, strip at 150, caption at 181

  // ---------- Hit stop ----------
  define('hit-stop', {
    h: H2, hint: 'Both fighters make the same swing. Change the length of the freeze and feel where it stops being a hit and becomes a delay.',
    params: [{ k: 'ms', label: 'Hit stop', min: 0, max: 250, step: 5, v: 80, unit: ' ms' }, { k: 'shake', label: 'Shake the target while frozen', type: 'bool', v: true }],
    init: () => ({ L: [0, 1].map(() => ({ lt: 0, freeze: 0, sparks: [], tl: [], flash: 0, rec: 9, trail: [], held: 0, holding: false })) }),
    angle(lt) { const c = lt % 1.6; if (c < 0.7) return -2.3 - 0.25 * Math.sin((c / 0.7) * Math.PI); if (c < 0.84) return -2.3 + ((c - 0.7) / 0.14) * 3.3; return 1.0; },
    update(S, dt, P) {
      S.L.forEach((s, i) => {
        const before = this.angle(s.lt), frozen = s.freeze > 0;
        if (frozen) { s.freeze -= dt; s.held += dt; if (s.freeze <= 0) s.rec = 0; } else { s.lt += dt; s.rec += dt; }
        const after = this.angle(s.lt);
        if (!frozen && before < 0 && after >= 0) { s.flash = 0.05; s.held = dt; s.holding = true;
          if (i === 1 && P.ms > 0) s.freeze = P.ms / 1000; else s.rec = 0;
          U.fx.add(s.sparks, 342, 92, 18, { speed: 260, spread: 2.4, dir: -0.9, life: 0.45, color: C.accent, r: 2.2, g: 600 }); }
        else if (!frozen && s.holding) { s.holding = false; }
        if (!frozen) { s.trail.push(after); if (s.trail.length > 6) s.trail.shift(); }
        s.flash -= dt; U.fx.step(s.sparks, dt);
        s.tl.push(frozen ? 2 : Math.abs(after - before) > 0.05 ? 1 : 0); if (s.tl.length > 96) s.tl.shift(); s.ang = after;
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const readable = P.ms >= 40;
      const lanes = [
        { label: 'no hit stop', good: false, verdict: 'the hit is held for 0 ms', caption: 'the blade passes through before you can see it land' },
        { label: `both freeze for ${P.ms} ms`, good: true, verdict: readable ? `the hit is held for ${P.ms} ms` : `held for ${P.ms} ms, too short to see`, verdictGood: readable,
          caption: P.ms > 160 ? 'this long feels like lag, so keep heavy hits under 150 ms' : 'the red marks are frozen frames: the fighters stop, the sparks do not' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const s = S.L[i], ground = 136, attacker = 236, target = 356, frozen = s.freeze > 0, impact = frozen || s.flash > 0;
        U.world(ctx, 0, 0, w, h, { theme: 'castle', line: ground, ground: true });
        U.torch(ctx, 80, 92, S.L[0].lt);
        U.torch(ctx, 560, 92, S.L[0].lt + 4);
        if (impact) { ctx.fillStyle = C.bg + '99'; ctx.fillRect(0, 0, w, ground); U.glow(ctx, 340, ground - 34, 110, C.accent, 0.7); }

        const recovering = s.rec < 1;
        const jitter = frozen && P.shake ? (Math.random() * 2 - 1) * 3 : 0;
        const recoil = recovering ? 22 * (1 - Math.exp(-s.rec * 10)) * Math.exp(-s.rec * 1.5) : 0;
        U.shadow(ctx, target + recoil, ground, 0, 48);
        U.hero(ctx, target + jitter + recoil, ground, { kind: 'brute', h: 62, color: C.violet, face: -1, lean: recovering ? 0.3 * Math.exp(-s.rec * 7) : 0, flash: impact });
        U.shadow(ctx, attacker, ground, 0, 30);
        U.hero(ctx, attacker, ground, { h: 44, color: C.accent, lean: s.ang > -1 ? 0.12 : -0.08 });

        const hand = [attacker + 12, ground - 16], reach = 88, angle = s.ang ?? -2.3;
        const tip = (a, r) => [hand[0] + Math.cos(a) * r, hand[1] + Math.sin(a) * r];
        for (let k = 1; k < s.trail.length; k++) {
          if (Math.abs(s.trail[k] - s.trail[k - 1]) < 0.05) continue;
          ctx.globalAlpha = (k / s.trail.length) * 0.5;
          for (let step = 0; step < 8; step++) { const a = U.lerp(s.trail[k - 1], s.trail[k], step / 8); U.pixelLine(ctx, ...tip(a, reach * 0.55), ...tip(a, reach), C.ink, 4); }
        }
        ctx.globalAlpha = 1;
        U.blade(ctx, ...hand, angle, reach);
        if (impact) U.burst(ctx, 336, ground - 30, 30, frozen ? C.accent : C.ink, 10, s.lt);
        U.fx.draw(ctx, s.sparks);
        if (frozen) U.tag(ctx, target + 8, 60, 'frozen', C.accent);

        const tick = (w - 40) / 96;
        s.tl.forEach((kind, k) => {
          const height = kind ? 12 : 4;
          ctx.fillStyle = kind ? [C.ink, C.accent][kind - 1] : C.mute + '55';
          ctx.fillRect(20 + k * tick, 166 - height, tick - 2, height);
        });
      });
    },
  });

  // ---------- Coyote time ----------
  define('coyote-time', {
    h: H2, play: { controls: 'Space or tap to jump', tap: 'Space' }, hint: 'Both robots press jump at the same moment, just after leaving the ledge.',
    params: [{ k: 'coyote', label: 'Coyote window', min: 0, max: 0.3, step: 0.01, v: 0.12, unit: ' s' }, { k: 'late', label: 'Press jump late by', min: 0, max: 0.3, step: 0.01, v: 0.07, unit: ' s' }],
    init: () => ({ r: [0, 1].map(() => ({ x: 60, y: 0, vy: 0, g: true, air: -1, jumped: false, done: 0, press: null, result: '', trail: [], acc: 0, run: 0 })) }),
    update(S, dt, P, I) {
      const SP = 170, ledge = 300, far = 400;
      S.r.forEach((r, i) => {
        if (r.done > 0) { r.done -= dt; if (r.done <= 0) Object.assign(r, { x: 60, y: 0, vy: 0, g: true, air: -1, jumped: false, press: null, result: '', trail: [] }); return; }
        r.x += SP * dt; r.run += dt * 22;
        if (r.g && r.x > ledge && r.x < far && !r.jumped) { r.g = false; r.air = 0; }
        if (r.air >= 0) r.air += dt;
        const press = I.auto ? r.air >= P.late && r.air - dt < P.late : I.pressed.has('Space');
        if (press && !r.jumped && !r.press) { const ok = r.g || (i === 1 && r.air >= 0 && r.air < P.coyote); r.press = { x: r.x, y: r.y, ok, late: Math.max(0, r.air) };
          if (ok) { r.vy = 330; r.g = false; r.jumped = true; } }
        if (!r.g) { r.vy -= 900 * dt; r.y += r.vy * dt; }
        if (!r.g && r.vy < 0 && r.x > far && r.y <= 0 && r.y > -14) { r.y = 0; r.vy = 0; r.g = true; r.result = 'cleared ✓'; }
        if (r.y < -90) { r.result = 'fell ✗'; r.done = 0.9; }
        if (r.x > 610) r.done = 0.6;
        r.acc += dt; if (r.acc > 0.035) { r.acc = 0; r.trail.push([r.x, r.y]); }
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const ground = 120, ledge = 300, far = 400;
      const lanes = S.r.map((r, i) => ({
        label: i ? `coyote time ${Math.round(P.coyote * 1000)} ms` : 'no coyote time', good: !!i,
        verdict: r.result || null, verdictGood: r.result.startsWith('cleared'),
        caption: r.press ? `jump pressed ${Math.round(r.press.late * 1000)} ms after the feet left the ledge${r.press.ok ? '' : ': ignored'}` : 'runs toward the gap…',
      }));
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const r = S.r[i], color = i ? C.good : C.bad, feet = ground - r.y;
        U.world(ctx, 0, 0, w, h, { theme: 'dusk', line: ground + 6 });
        U.pit(ctx, ledge, ground + 6, far - ledge, h - ground - 6);
        U.platform(ctx, -4, ground, ledge + 4, h - ground);
        U.platform(ctx, far, ground, w - far + 4, h - ground);
        U.prop(ctx, 'flag', 606, ground, 34);

        if (i && P.coyote > 0) {
          const reach = 170 * P.coyote;
          ctx.fillStyle = C.accent;
          for (let x = 0; x < reach; x += 6) ctx.fillRect(ledge + x, ground, Math.min(4, reach - x), 4);
          ctx.fillStyle = C.accent + '55';
          ctx.fillRect(ledge, ground + 4, reach, 6);
        }
        U.trail(ctx, r.trail.map(([x, y]) => [x, ground - y - 14]), color);
        if (r.press) U.tag(ctx, r.press.x, ground - r.press.y - 48, 'jump!', r.press.ok ? C.good : C.bad);
        if (r.y > -4 && (r.x < ledge || r.x > far)) U.shadow(ctx, r.x, ground, r.y, 18);
        U.hero(ctx, r.x, feet, { h: 30, color, run: r.g ? r.run : null, air: !r.g, sy: r.g ? 1 : 1 + U.clamp(Math.abs(r.vy) / 1600, 0, 0.15), hurt: r.result.startsWith('fell') });

        U.panel(ctx, 12, 136, w - 24, 33);
        U.strip(ctx, 110, 154, 470, {
          from: -0.05, to: 0.35, tick: 0.05, now: r.air >= 0 ? r.air : null,
          bars: i && P.coyote > 0 ? [{ t0: 0, t1: P.coyote, label: 'grace window', color: C.accent }] : [],
          marks: [{ t: 0, label: 'left the ledge', color: C.ink, align: 'right' }, ...(r.press ? [{ t: r.press.late, label: 'jump', color: r.press.ok ? C.good : C.bad, align: 'left' }] : [])],
        });
      });
    },
  });

  // ---------- Screen shake ----------
  define('screen-shake', {
    h: H2, tip: 'Click to add a heavy hit', hint: 'Two light hits, then a heavy one. Both cameras get the same hits. Every hit raises one number, the trauma, and time drains it. The graph shows how far the camera is from its place.',
    params: [{ k: 'add', label: 'Trauma per light hit', min: 0.05, max: 1, step: 0.05, v: 0.3 }, { k: 'decay', label: 'Decay', min: 0.2, max: 3, step: 0.1, v: 1, unit: ' /s' },
      { k: 'max', label: 'Max offset', min: 0, max: 40, step: 1, v: 16, unit: ' px' }, { k: 'freq', label: 'Noise frequency', min: 2, max: 40, step: 1, v: 12, unit: ' Hz' }],
    init: () => ({ tr: 0, t: 0, cyc: 0, n: 0, hist: [[], []], hits: [], marks: [], flash: 0, sparks: [], light: 0, heavy: 0 }),
    update(S, dt, P, I) {
      S.t += dt; S.n++; const prev = S.cyc; S.cyc = (S.cyc + dt) % 3.6;
      const hit = (amt, name) => { if (name === 'light' && S.tr < 0.01) S.light = Math.min(1, amt); S.tr = Math.min(1, S.tr + amt); if (name === 'HEAVY') S.heavy = S.tr; S.hits.push({ t: S.t, name }); S.marks.push({ n: S.n, name }); S.flash = 0.08; U.fx.add(S.sparks, 250, 84, name === 'HEAVY' ? 22 : 9, { speed: name === 'HEAVY' ? 260 : 160, dir: -2.4, spread: 1.6, life: 0.4, color: C.accent }); };
      const at = (x, amt, name) => { if (prev < x && S.cyc >= x) hit(amt, name); };
      at(0.4, P.add, 'light'); at(0.9, P.add, 'light'); at(1.8, 0.6 + P.add, 'HEAVY');
      if (I.mouse.clicked) hit(0.6 + P.add, 'HEAVY');
      S.tr = Math.max(0, S.tr - P.decay * dt); S.flash -= dt; U.fx.step(S.sparks, dt);
      const f = S.t * P.freq, s2 = S.tr * S.tr;
      S.off = [[(Math.random() * 2 - 1) * P.max * S.tr, (Math.random() * 2 - 1) * P.max * S.tr, (Math.random() * 2 - 1) * 0.05 * S.tr], [P.max * s2 * U.noise1(f, 1), P.max * s2 * U.noise1(f, 2), 0.05 * s2 * U.noise1(f, 3)]];
      S.off.forEach((o, i) => { S.hist[i].push(o[0]); if (S.hist[i].length > 150) S.hist[i].shift(); });
      S.hits = S.hits.filter((h) => S.t - h.t < 0.6); S.marks = S.marks.filter((m) => S.n - m.n < 150);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.off) return;
      const sizes = (power) => (S.light ? `light hit ${Math.round(100 * S.light ** power)}%` : '') + (S.heavy ? ` · heavy ${Math.round(100 * S.heavy ** power)}%` : '');
      const lanes = [
        { label: 'a random jump every frame', good: false, verdict: sizes(1), caption: 'a new random spot on every frame looks like a glitch, and light hits shake a lot too' },
        { label: 'a smooth sway that fades', good: true, verdict: sizes(2), caption: 'the strength is the trauma squared, so a light hit barely shows, and smooth noise makes the camera sway' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const [ox, oy, tilt] = S.off[i], view = 416, ground = 134, color = i ? C.good : C.bad;
        const last = S.hits[S.hits.length - 1], heavy = last?.name === 'HEAVY';
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, view, h); ctx.clip();
        ctx.translate(view / 2 + ox, h / 2 + oy); ctx.rotate(tilt); ctx.translate(-view / 2, -h / 2);
        U.world(ctx, -50, -50, view + 100, h + 100, { theme: 'cavern', line: ground + 50, ground: true });
        U.shadow(ctx, 168, ground, 0, 26);
        U.hero(ctx, 168, ground, { h: 40, color: C.accent, lean: S.flash > 0 ? 0.3 : 0 });
        const swing = last ? U.clamp((S.t - last.t) / 0.18, 0, 1) : 1;
        U.blade(ctx, 182, ground - 15, U.lerp(0.5, -1.1, swing), 48);
        U.shadow(ctx, 254, ground, 0, 50);
        U.hero(ctx, 254 + (S.flash > 0 ? 5 : 0), ground, { kind: 'brute', h: 62, color: C.violet, face: -1, flash: S.flash > 0 });
        ctx.translate(-20, 46); U.fx.draw(ctx, S.sparks); ctx.translate(20, -46);
        if (last) U.tag(ctx, 254, 60, heavy ? 'HEAVY HIT' : 'light hit', heavy ? C.bad : C.accent);
        ctx.restore();

        const left = view + 10, width = w - left - 12, middle = 92;
        ctx.fillStyle = C.bg; ctx.fillRect(view, 0, w - view, h);
        U.text(ctx, 'camera offset', left, 44, C.mute, 10);
        ctx.fillStyle = C.grid; ctx.fillRect(left, middle, width, 2);
        S.marks.forEach((mark) => {
          const x = left + ((mark.n - (S.n - S.hist[i].length)) / 150) * width, strong = mark.name === 'HEAVY';
          ctx.fillStyle = strong ? C.bad : C.accent;
          ctx.fillRect(Math.round(x), strong ? 50 : 60, 2, strong ? 84 : 64);
        });
        S.hist[i].forEach((v, k) => { ctx.fillStyle = color; const y = U.clamp(v * 1.9, -40, 40); ctx.fillRect(left + (k / 150) * width, middle - Math.max(0, y), 2, Math.max(2, Math.abs(y))); });
        const shake = i ? S.tr * S.tr : S.tr;
        U.text(ctx, `strength ${Math.round(shake * 100)}%`, left, 152, C.ink, 10);
        U.bar(ctx, left, 158, width, 6, shake, C.accent);
      });
    },
  });

  // ---------- Input buffering ----------
  define('input-buffering', {
    h: H2, play: { controls: 'Space or tap to jump', tap: 'Space' }, hint: 'The player presses jump a little before landing.',
    params: [{ k: 'buffer', label: 'Buffer window', min: 0, max: 0.25, step: 0.01, v: 0.1, unit: ' s' }, { k: 'early', label: 'Press early by', min: 0, max: 0.25, step: 0.01, v: 0.07, unit: ' s' }],
    init: () => ({ c: [0, 1].map(() => ({ x: 50, y: 0, vy: 360, g: false, press: null, land: null, landT: null, jumps: 1, done: 0, result: '', trail: [], acc: 0, dust: [] })) }),
    update(S, dt, P, I) {
      const G = 1000;
      S.c.forEach((c, i) => {
        U.fx.step(c.dust, dt);
        if (c.done > 0) { c.done -= dt; if (c.done <= 0) Object.assign(c, { x: 50, y: 0, vy: 360, g: false, press: null, land: null, landT: null, jumps: 1, result: '', trail: [] }); return; }
        if (!c.g || c.jumps === 2) c.x += 150 * dt;
        let press = false;
        if (I.auto) { if (!c.g && !c.press && c.vy < 0 && c.jumps === 1) { const tl = (c.vy + Math.sqrt(c.vy * c.vy + 2 * G * c.y)) / G; if (tl <= P.early) press = true; } }
        else press = I.pressed.has('Space');
        if (press && !c.press) { c.press = { x: c.x, y: c.y, t: 0 }; if (c.g) { c.vy = 360; c.g = false; c.jumps = 2; } }
        if (c.press) c.press.t += dt;
        if (!c.g) { c.vy -= G * dt; c.y += c.vy * dt; if (c.y <= 0) { c.y = 0; c.vy = 0; c.g = true; U.fx.add(c.dust, c.x, 0, 8, { speed: 70, dir: -Math.PI / 2, spread: 2.6, life: 0.35, color: C.mute, g: 120 });
          if (c.jumps === 1) { c.land = { x: c.x }; c.landT = c.press ? c.press.t : null;
            if (c.press && i === 1 && c.press.t <= P.buffer) { c.vy = 360; c.g = false; c.jumps = 2; c.result = 'chained ✓'; }
            else if (c.press) { c.result = i === 1 ? 'buffer expired ✗' : 'press ignored ✗'; c.done = 1.2; } else c.done = 1.2; }
          else c.done = 0.8; } }
        if (c.x > 610) c.done = 0.3;
        c.acc += dt; if (c.acc > 0.035) { c.acc = 0; c.trail.push([c.x, c.y]); }
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const ground = 124;
      const lanes = S.c.map((c, i) => ({
        label: i ? `buffer ${Math.round(P.buffer * 1000)} ms` : 'no buffer', good: !!i, verdict: c.result || null, verdictGood: c.result.startsWith('chained'),
        caption: c.press ? `jump pressed ${Math.round((c.landT ?? P.early) * 1000)} ms before landing, while still in the air` : 'first jump…',
      }));
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const c = S.c[i], color = i ? C.good : C.bad;
        U.world(ctx, 0, 0, w, h, { theme: 'snow', line: ground, ground: true, seed: 3 });
        U.trail(ctx, c.trail.map(([x, y]) => [x, ground - y - 14]), color);
        if (c.press) {
          U.glow(ctx, c.press.x, ground - c.press.y - 14, 30, i ? C.accent : C.bad, 0.8);
          U.tag(ctx, c.press.x, ground - c.press.y - 46, 'jump!', i ? C.accent : C.bad);
        }
        ctx.save(); ctx.translate(0, ground); U.fx.draw(ctx, c.dust); ctx.restore();
        U.shadow(ctx, c.x, ground, c.y, 18);
        const landing = c.g && c.jumps === 1, stretch = c.g ? 0.85 : 1 + U.clamp(Math.abs(c.vy) / 1800, 0, 0.15);
        U.hero(ctx, c.x, ground - c.y, { h: 30, color, sy: stretch, sx: landing ? 1.15 : 1, air: !c.g, hurt: c.result.endsWith('✗') });

        const pressed = c.landT != null ? -c.landT : c.press ? -P.early : null;
        U.panel(ctx, 12, 136, w - 24, 33);
        U.strip(ctx, 60, 154, 520, {
          from: -0.3, to: 0.1, tick: 0.05, now: c.press ? pressed + c.press.t : null,
          bars: i && pressed != null && P.buffer > 0 ? [{ t0: pressed, t1: pressed + P.buffer, label: 'remembered', color: C.accent }] : [],
          marks: [{ t: 0, label: 'lands', color: C.ink, align: 'left' }, ...(pressed != null ? [{ t: pressed, label: 'pressed', color: i ? C.accent : C.bad, align: 'right' }] : [])],
        });
      });
    },
  });

  // ---------- Invincibility frames ----------
  const HIT = 10; // the same damage for both, so that only the number of hits differs
  define('invincibility-frames', {
    h: H2, hint: 'Both walk into the same spikes, and a hit costs 10 health in both. At the top every frame of contact is a hit. Below, the first hit starts a short time in which nothing can hurt the player. Set that time to 0 and see what is left of it.',
    params: [{ k: 'dur', label: 'Invincibility', min: 0, max: 1.5, step: 0.05, v: 0.75, unit: ' s' }, { k: 'hz', label: 'Blink rate', min: 0, max: 20, step: 1, v: 10, unit: ' Hz' }, { k: 'knock', label: 'Knockback', min: 0, max: 500, step: 10, v: 260, unit: ' px/s' }],
    init: () => ({ p: [0, 1].map(() => ({ x: 200, vx: 0, hp: 100, inv: 0, pops: [], t: 0, done: 0, ev: [], invs: [], hurt: 0, run: 0 })) }),
    update(S, dt, P) {
      S.p.forEach((p, i) => {
        p.pops.forEach((q) => { q.a += dt; q.y -= 30 * dt; }); p.pops = p.pops.filter((q) => q.a < 0.8);
        if (p.done > 0) { p.done -= dt; if (p.done <= 0) Object.assign(p, { x: 200, vx: 0, hp: 100, inv: 0, pops: [], t: 0, ev: [], invs: [], hurt: 0 }); return; }
        p.t += dt; p.vx += (80 - p.vx) * Math.min(1, 5 * dt); p.x += p.vx * dt; p.inv -= dt; p.hurt -= dt; p.run += Math.abs(p.vx) * dt * 0.12;
        if (Math.abs(p.x - 330) < 22) {
          if (i === 0) { p.hp -= HIT; p.ev.push(p.t); p.hurt = 0.05; p.pops.push({ x: p.x + 34 + (p.ev.length % 5) * 32, y: 42 + Math.floor(p.ev.length / 5) * 16, a: 0, v: `-${HIT}` }); if (p.hp <= 0) { p.done = 2.6; p.hurt = -0.1; } }
          else if (p.inv <= 0) { p.hp -= HIT; p.inv = P.dur; p.vx = -P.knock; p.hurt = 0.1; p.pops.push({ x: p.x, y: 56, a: 0, v: `-${HIT}` }); p.ev.push(p.t); p.invs.push([p.t, p.t + P.dur]); }
        }
        if (p.t > 3.2 || p.x > 440) p.done = 1;
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const ground = 124;
      const lanes = S.p.map((p, i) => {
        const fair = p.ev.length <= 2 && p.hp > 50;
        return {
          label: i ? `safe for ${P.dur} s after a hit` : 'damage on every frame', good: !!i,
          verdict: p.ev.length ? `${p.ev.length} hit${p.ev.length === 1 ? '' : 's'}, ${Math.max(0, Math.round(p.hp))} health left` : null, verdictGood: fair,
          caption: i ? 'a hit pushes the player away from the spikes, and then there is time to react' : 'one mistake and the player is gone',
        };
      });
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const p = S.p[i], dead = p.hp <= 0, safe = p.inv > 0 && !dead, hidden = safe && P.hz > 0 && Math.floor(p.inv * P.hz * 2) % 2 === 0;
        U.world(ctx, 0, 0, w, h, { theme: 'castle', line: ground, ground: true });
        U.torch(ctx, 240, 96, S.p[0].t);
        U.torch(ctx, 480, 96, S.p[0].t + 3);
        U.glow(ctx, 331, ground - 6, 54, C.bad, 0.55);
        U.prop(ctx, 'spikes', 331, ground, 20);

        if (safe) U.glow(ctx, p.x, ground - 15, 34, C.accent, 0.8);
        U.shadow(ctx, p.x, ground, 0, 20);
        if (dead) U.tag(ctx, p.x, ground - 46, 'no health left', C.bad);
        if (!hidden) U.hero(ctx, p.x, ground, { h: 34, color: safe ? C.accent : C.info, face: p.vx < 0 ? -1 : 1, run: p.run, flash: p.hurt > 0, hurt: p.hurt > -0.15 });
        if (safe) U.tag(ctx, p.x, ground - 46, 'invulnerable', C.accent);
        p.pops.forEach((pop) => U.text(ctx, pop.v, pop.x + 16, pop.y + 22, C.bad, 15, 'center', U.MONO));

        const hearts = 5, left = 18;
        for (let k = 0; k < hearts; k++) {
          const full = U.clamp(p.hp / 100 * hearts - k, 0, 1);
          ctx.globalAlpha = 0.25; U.prop(ctx, 'heart', left + k * 18, 48, 14); ctx.globalAlpha = 1;
          if (full <= 0) continue;
          ctx.save(); ctx.beginPath(); ctx.rect(left - 8 + k * 18, 30, 16 * full, 22); ctx.clip();
          U.prop(ctx, 'heart', left + k * 18, 48, 14); ctx.restore();
        }

        U.panel(ctx, 12, 136, w - 24, 33);
        U.strip(ctx, 60, 154, 520, {
          from: 0, to: 3.2, tick: 0.25, fmt: (t) => `${t}`, unit: 's', now: p.t,
          bars: p.invs.map(([a, b], k) => ({ t0: a, t1: b, label: k ? null : 'invincible', color: C.accent })),
          marks: p.ev.map((t, k) => ({ t, color: C.bad, small: i === 0, label: k ? null : i ? `-${HIT}` : 'damage every frame', align: 'right' })),
        });
      });
    },
  });

  // ---------- Acceleration and friction ----------
  define('acceleration-and-friction', {
    h: H2, play: { controls: '← → or hold a side to run', tap: 'steer' }, hint: 'Both robots get the same buttons: hold →, let go, hold ←, let go, then two short taps. The graph shows the speed, with the buttons under it. Straight walls mean the speed jumps; slopes mean it builds up and runs out.',
    params: [{ k: 'max', label: 'Max speed', min: 50, max: 400, step: 10, v: 220, unit: ' px/s' }, { k: 'ta', label: 'Time to full speed', min: 0.01, max: 1, step: 0.01, v: 0.15, unit: ' s' },
      { k: 'ts', label: 'Time to stop', min: 0.01, max: 1, step: 0.01, v: 0.1, unit: ' s' }, { k: 'turn', label: 'Reverse braking ×', min: 1, max: 4, step: 0.1, v: 2 }],
    init: () => ({ t: 0, inp: 0, ih: [], p: [0, 1].map(() => ({ x: 120, v: 0, a: 0, hist: [], rel: null, stop: null, run: 0, dust: [], face: 1 })) }),
    update(S, dt, P, I) {
      S.t += dt; const c = S.t % 4.4;
      const inp = I.auto ? (c < 0.7 ? 1 : c < 1.4 ? 0 : c < 2.1 ? -1 : c < 2.8 ? 0 : c < 2.9 ? 1 : c < 3.5 ? 0 : c < 3.6 ? -1 : 0) : (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0);
      const released = S.inp !== 0 && inp === 0; S.inp = inp; S.ih.push(inp); if (S.ih.length > 200) S.ih.shift();
      S.p.forEach((p, i) => {
        const v0 = p.v;
        if (i === 0) p.v = inp * P.max; else { const target = inp * P.max; const rate = inp === 0 ? P.max / P.ts : p.v !== 0 && Math.sign(p.v) !== inp ? (P.max / P.ta) * P.turn : P.max / P.ta; const d = target - p.v; p.v += Math.sign(d) * Math.min(Math.abs(d), rate * dt); }
        p.a = (p.v - v0) / dt; if (Math.abs(p.v) > 5) p.face = Math.sign(p.v);
        if (i === 1 && Math.sign(p.a) === -Math.sign(p.v) && Math.abs(p.a) > P.max * 2 && Math.random() < 0.6) U.fx.add(p.dust, p.x - p.face * 6, 0, 1, { speed: 60, dir: p.face > 0 ? -2.6 : -0.5, spread: 0.8, life: 0.3, color: C.mute, g: 100, r: 2.5 });
        if (released) { p.rel = p.x; p.stop = null; } if (p.rel != null && p.stop == null && Math.abs(p.v) < 1) p.stop = p.x;
        p.x = U.clamp(p.x + p.v * dt, 40, 400); p.run += Math.abs(p.v) * dt * 0.11; p.hist.push(p.v); if (p.hist.length > 200) p.hist.shift(); U.fx.step(p.dust, dt);
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const ground = 130, view = 424;
      const lanes = S.p.map((p, i) => ({
        label: i ? 'acceleration + friction' : 'instant velocity', good: !!i, verdictGood: !!i,
        verdict: p.stop != null && p.rel != null ? `slid ${Math.abs(p.stop - p.rel).toFixed(0)} px after release` : null,
        caption: i ? 'speed builds up and bleeds off; the body leans into it, and reversing brakes harder' : 'full speed on the first frame, a dead stop on release: feels like a cursor, not a body',
      }));
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const p = S.p[i], color = i ? C.good : C.bad, speed = Math.abs(p.v) / P.max, heading = Math.sign(p.v);
        U.world(ctx, 0, 0, view, h, { theme: 'desert', line: ground, ground: true });
        for (let k = 0; k < 4 && speed > 0.35; k++) {
          ctx.fillStyle = C.ink;
          ctx.globalAlpha = 0.5;
          const length = (12 + k * 8) * speed;
          ctx.fillRect(p.x - heading * 14 - (heading > 0 ? length : 0), ground - 30 + k * 8, length, 2);
        }
        ctx.globalAlpha = 1;
        if (p.rel != null) {
          ctx.fillStyle = C.bg; ctx.fillRect(Math.round(p.rel) - 1, ground, 2, 12);
          U.tag(ctx, p.rel, ground - 58, 'released', C.ink);
        }
        if (p.stop != null && Math.abs(p.stop - p.rel) > 2) {
          ctx.fillStyle = C.accent; ctx.fillRect(Math.min(p.rel, p.stop), ground + 4, Math.abs(p.stop - p.rel), 4);
        }
        ctx.save(); ctx.translate(0, ground); U.fx.draw(ctx, p.dust); ctx.restore();
        const lean = i ? U.clamp(p.a / (P.max / Math.max(0.05, P.ta)), -1, 1) * 0.28 : 0;
        U.shadow(ctx, p.x, ground, 0, 22);
        U.hero(ctx, p.x, ground, { h: 36, color, face: p.face, lean, run: Math.abs(p.v) > 5 ? p.run : null });
        U.keycap(ctx, 16, 144, '←', S.inp < 0);
        U.keycap(ctx, 42, 144, '→', S.inp > 0);

        const left = view + 12, width = w - left - 12, middle = 94;
        ctx.fillStyle = C.bg; ctx.fillRect(view, 0, w - view, h);
        U.text(ctx, 'speed', left, 48, C.mute, 10);
        U.text(ctx, `${Math.round(p.v)} px/s`, w - 12, 48, color, 11, 'right');
        ctx.fillStyle = C.grid; ctx.fillRect(left, middle, width, 2);
        ctx.fillStyle = color;
        p.hist.forEach((v, k) => { const y = (v / P.max) * 36; ctx.fillRect(left + (k / 200) * width, middle - Math.max(0, y), width / 200 + 0.5, Math.max(1, Math.abs(y))); });
        U.text(ctx, 'input', left, 148, C.mute, 10);
        ctx.fillStyle = C.bg2; ctx.fillRect(left, 154, width, 8);
        S.ih.forEach((v, k) => { if (v) { ctx.fillStyle = v > 0 ? C.blue : C.violet; ctx.fillRect(left + (k / 200) * width, 154, width / 200 + 0.6, 8); } });
      });
    },
  });

  // ---------- Easing ----------
  const EASE = {
    linear: (t) => t, easeOutCubic: (t) => 1 - (1 - t) ** 3, easeInOutCubic: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    easeOutBack: (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
    easeOutElastic: (t) => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  };
  const EDESC = { linear: 'starts and stops dead', easeOutCubic: 'fast start, gentle stop (UI)', easeInOutCubic: 'slow, fast, slow (cameras)', easeOutBack: 'overshoots, settles (pop-ins)', easeOutElastic: 'springs (use sparingly)' };
  define('easing', {
    h: 400, hint: 'Same distance, same duration in every row. Left: the curve (time →, position ↑). Right: a robot running to the flag; the ticks below mark its position at equal time steps, so their spacing is the easing.',
    params: [{ k: 'dur', label: 'Duration', min: 0.1, max: 2, step: 0.05, v: 0.3, unit: ' s' }, { k: 'back', label: 'easeOutBack overshoot', min: 0, max: 4, step: 0.1, v: 1.7 }, { k: 'slow', label: 'Slow motion ×4', type: 'bool', v: true }],
    init: () => ({ t: 0 }), update(S, dt, P) { S.t += dt * (P.slow ? 0.25 : 1); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const phase = S.t % (P.dur + (P.slow ? 0.2 : 0.8)), now = U.clamp(phase / P.dur, 0, 1), start = 300, end = 560, row = (H - 20) / 5;
      Object.entries(EASE).forEach(([name, curve], r) => {
        const top = r * row, ground = top + row - 18, at = (t) => (name === 'easeOutBack' ? curve(t, P.back) : curve(t));
        const color = name === 'linear' ? C.bad : C.good, x = (t) => U.lerp(start, end, at(t));
        U.world(ctx, 256, top, W - 256, row, { theme: 'dusk', line: row - 18, ground: true, seed: r + 1 });
        ctx.fillStyle = C.bg; ctx.fillRect(0, top + row - 2, W, 4);
        U.text(ctx, name, 14, top + 32, name === 'linear' ? C.bad : C.ink, 13);
        U.text(ctx, U.phone ? EDESC[name].replace(/ \(.*/, '') : EDESC[name], 14, top + 50, C.mute, 10);

        const box = { x: 204, y: top + 14, w: 44, h: 44 }, y = (v) => box.y + box.h - ((v + 0.3) / 1.7) * box.h;
        ctx.fillStyle = C.bg2; ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = C.line; ctx.fillRect(box.x, y(1), box.w, 1);
        ctx.fillStyle = color;
        for (let k = 0; k <= 44; k++) ctx.fillRect(box.x + k - 1, y(at(k / 44)) - 1, 2, 2);
        ctx.fillStyle = C.ink; ctx.fillRect(box.x + now * box.w - 3, y(at(now)) - 3, 6, 6);

        for (let k = 0; k <= 12; k++) { ctx.fillStyle = C.ink; ctx.fillRect(Math.round(x(k / 12)), ground + 6, 2, 7); }
        U.prop(ctx, 'flag', end + 22, ground, 36, { color });
        for (let k = 1; k <= 3; k++) { const t = now - k * 0.07; if (t > 0 && now < 1) U.hero(ctx, x(t), ground, { h: 34, color, alpha: 0.32 - k * 0.08, run: 0 }); }
        U.shadow(ctx, x(now), ground, 0, 20);
        U.hero(ctx, x(now), ground, { h: 34, color, run: now > 0 && now < 1 ? S.t * 22 : null, lean: now < 1 ? U.clamp((at(Math.min(1, now + 0.02)) - at(now)) * 6, -0.3, 0.3) : 0 });
      });
      U.text(ctx, `every move takes ${Math.round(P.dur * 1000)} ms${P.slow ? ', shown 4× slower' : ''}`, W - 10, H - 6, C.ink, 12, 'right');
    },
  });

  // ---------- Camera deadzone ----------
  define('camera-deadzone', {
    h: H2, play: { controls: '← → or hold a side to walk', tap: 'steer' }, hint: 'The player fidgets in place, then walks off. The far skyline scrolls at half speed, so any camera movement is easy to see. Right: camera x over time.',
    params: [{ k: 'dzw', label: 'Deadzone width', min: 0, max: 0.7, step: 0.01, v: 0.25, unit: ' × screen' }, { k: 'dzh', label: 'Deadzone height', min: 0, max: 0.7, step: 0.01, v: 0.3, unit: ' × screen' }],
    init: () => ({ t: 0, px: 0, py: 0, cam: [{ x: 0, y: 0 }, { x: 0, y: 0 }], hist: [[], []], idle: [0, 0], idleShown: [0, 0], run: 0 }),
    update(S, dt, P, I) {
      S.t += dt; const c = S.t % 8, ppx = S.px;
      if (I.auto) { const walk = c < 3.5 ? 0 : c < 5.5 ? (c - 3.5) / 2 : c < 6 ? 1 : 1 - (c - 6) / 2; S.px = walk * 260 + 14 * U.noise1(S.t * 3, 2); S.py = 8 * U.noise1(S.t * 4, 3); }
      else { const sp = 160 * dt; S.px += ((I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0)) * sp; S.py += ((I.keys.has('ArrowDown') ? 1 : 0) - (I.keys.has('ArrowUp') ? 1 : 0)) * sp; }
      S.run += Math.abs(S.px - ppx) * 0.12; S.face = S.px > ppx + 0.05 ? 1 : S.px < ppx - 0.05 ? -1 : S.face || 1;
      const before = S.cam.map((cc) => cc.x);
      S.cam[0].x = S.px; S.cam[0].y = S.py;
      const hw = (P.dzw * 400) / 2, hh = (P.dzh * 140) / 2, cm = S.cam[1];
      if (S.px > cm.x + hw) cm.x = S.px - hw; if (S.px < cm.x - hw) cm.x = S.px + hw; if (S.py > cm.y + hh) cm.y = S.py - hh; if (S.py < cm.y - hh) cm.y = S.py + hh;
      if (c < dt) S.idle = [0, 0]; if (I.auto && c < 3.5) S.cam.forEach((cc, i) => { S.idle[i] += Math.abs(cc.x - before[i]); S.idleShown[i] = S.idle[i]; });
      S.cam.forEach((cc, i) => { S.hist[i].push(cc.x); if (S.hist[i].length > 240) S.hist[i].shift(); });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const [locked, calm] = S.idleShown.map((v) => Math.round(v));
      const lanes = [
        { label: 'camera locked to the player', good: false, verdict: `moved ${locked} px while idle`, caption: 'every fidget scrolls the whole screen' },
        { label: 'camera with a quiet zone', good: true, verdict: `moved ${calm} px while idle`, verdictGood: calm < 10, caption: 'the camera only moves when the player leaves the box' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const camera = S.cam[i], view = { w: 416, h: h - 19 }, ox = camera.x - view.w / 2, oy = camera.y - view.h / 2, ground = 46 - oy;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, view.w, view.h); ctx.clip();
        U.world(ctx, 0, ground - 180, view.w, 260, { theme: 'city', line: 180, camera: ox, ground: true });
        for (let k = Math.floor(ox / 64) - 1; k < (ox + view.w) / 64 + 1; k++) if (U.hash(k, 0, 3) < 0.45) U.prop(ctx, 'crate', k * 64 + 21 - ox, ground, 24);
        if (i) {
          const bw = P.dzw * 400, bh = P.dzh * 140, x = view.w / 2 - bw / 2, y = view.h / 2 - bh / 2;
          ctx.fillStyle = C.accent + '26'; ctx.fillRect(x, y, bw, bh);
          ctx.fillStyle = C.accent;
          for (const [cx, dx] of [[x, 1], [x + bw, -1]]) for (const [cy, dy] of [[y, 1], [y + bh, -1]]) {
            ctx.fillRect(Math.min(cx, cx + dx * 14), Math.min(cy, cy + dy * 3), 14, 3);
            ctx.fillRect(Math.min(cx, cx + dx * 3), Math.min(cy, cy + dy * 14), 3, 14);
          }
        }
        const x = S.px - ox, y = ground + Math.min(0, S.py);
        U.shadow(ctx, x, ground, ground - y, 20);
        U.hero(ctx, x, y, { h: 32, color: C.info, face: S.face, run: Math.abs(S.px - (S._ppx ?? S.px)) > 0.2 ? S.run : null });
        ctx.restore();

        const left = view.w + 12, width = w - left - 12, base = 150;
        ctx.fillStyle = C.bg; ctx.fillRect(view.w, 0, w - view.w, h);
        U.text(ctx, 'camera position', left, 48, C.mute, 10);
        ctx.fillStyle = C.grid; ctx.fillRect(left, base, width, 2);
        ctx.fillStyle = i ? C.good : C.bad;
        S.hist[i].forEach((v, k) => ctx.fillRect(left + (k / 240) * width, base - v * 0.32 - 1, 2, 3));
      });
      S._ppx = S.px;
    },
  });

  // ---------- Squash and stretch ----------
  define('squash-and-stretch', {
    h: H2, hint: 'Both robots make the same jump. Faint outlines show where each one was a moment ago. The bottom body stretches along its speed and squashes on landing, pivoting at the feet so it never sinks into the floor.',
    params: [{ k: 'stretch', label: 'Max stretch', min: 1, max: 1.6, step: 0.05, v: 1.3 }, { k: 'squash', label: 'Landing squash', min: 0.4, max: 1, step: 0.05, v: 0.7 }, { k: 'rec', label: 'Recover time', min: 0.02, max: 0.5, step: 0.01, v: 0.15, unit: ' s' }],
    init: () => ({ x: 40, y: 50, vy: 0, land: 9, ground: false, trail: [], acc: 0, dust: [] }),
    update(S, dt, P) {
      S.land += dt; S.x += 150 * dt; if (S.x > 600) Object.assign(S, { x: 40, y: 50, vy: 0, trail: [] });
      if (S.ground) { if (S.land >= P.rec) { S.ground = false; S.vy = 330; } }
      else { S.vy -= 1100 * dt; S.y += S.vy * dt; if (S.y <= 0) { S.y = 0; S.vy = 0; S.land = 0; S.ground = true; U.fx.add(S.dust, S.x, 0, 10, { speed: 80, dir: -Math.PI / 2, spread: 2.8, life: 0.35, color: C.mute, g: 150 }); } }
      U.fx.step(S.dust, dt);
      S.acc += dt; if (S.acc > 0.25) { S.acc = 0; S.trail.push({ x: S.x, y: S.y, vy: S.vy, land: S.land, ground: S.ground }); if (S.trail.length > 9) S.trail.shift(); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const ground = 142;
      const stretch = (pose, i) => {
        if (!i) return 1;
        if (pose.ground) return U.lerp(P.squash, 1, 1 - (1 - pose.land / P.rec) ** 3);
        return 1 + (P.stretch - 1) * U.clamp(Math.abs(pose.vy) / 330, 0, 1);
      };
      const lanes = [
        { label: 'rigid', good: false, verdict: 'one shape', caption: 'reads as a hard, weightless object: nothing tells you how fast it fell' },
        { label: 'squash and stretch', good: true, verdict: `${Math.round(P.stretch * 100 - 100)}% taller in flight, ${Math.round(100 - P.squash * 100)}% flatter on landing`, caption: 'taller in the air, wider on the ground, and always the same size overall' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const color = i ? C.good : C.bad, sy = stretch(S, i);
        U.world(ctx, 0, 0, w, h, { theme: 'desert', line: ground, ground: true, seed: 2 });
        S.trail.forEach((pose, k) => {
          const s = stretch(pose, i);
          U.hero(ctx, pose.x, ground - pose.y, { h: 54, sx: 1 / s, sy: s, color: U.mix(color, C.bg, 0.45), air: !pose.ground, ghost: true, alpha: 0.25 + (k / S.trail.length) * 0.5 });
        });
        if (i) { ctx.save(); ctx.translate(0, ground); U.fx.draw(ctx, S.dust); ctx.restore(); }
        U.shadow(ctx, S.x, ground, S.y, 38 / sy);
        U.hero(ctx, S.x, ground - S.y, { h: 54, sx: 1 / sy, sy, color, air: !S.ground });
      });
    },
  });
})();
