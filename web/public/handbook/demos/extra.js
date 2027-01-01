// Demos for netcode, AI, animation, audio, shadows,
// anti-aliasing, color space, occlusion, render scale and upscaling. Numbers in verdicts are measured from the simulation.
(() => {
  const { U, define, GL } = window.Demo; const { C } = U;
  const srgbToLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const linToSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);


  // ---------- Network interpolation ----------
  define('network-interpolation', {
    h: 360, hint: 'A robot run by another player. Its position arrives a few times per second, and some messages get lost (pink dots). The outline is where it really is.',
    params: [{ k: 'rate', label: 'Server send rate', min: 5, max: 60, step: 1, v: 20, unit: ' Hz' }, { k: 'delay', label: 'Extra buffer', min: 0, max: 300, step: 10, v: 100, unit: ' ms' },
      { k: 'jitter', label: 'Network jitter', min: 0, max: 120, step: 5, v: 40, unit: ' ms' }, { k: 'loss', label: 'Packet loss', min: 0, max: 40, step: 1, v: 8, unit: '%' }, { k: 'extra', label: 'Extrapolate when starved', type: 'bool', v: true }],
    init: () => ({ t: 0, snaps: [], next: 0, seq: 0, lanes: [0, 1].map(() => ({ p: null, trail: [], pops: [], stalls: [] })) }),
    truth: (t) => [320 + 240 * Math.sin(t * 0.9) * Math.cos(t * 0.23), 85 + 34 * Math.sin(t * 2.1)],
    update(S, dt, P) {
      S.t += dt; const lat = 0.05;
      while (S.next <= S.t) { const k = S.seq++, r = U.hash(k, 7), lost = U.hash(k, 9) * 100 < P.loss; S.snaps.push({ t: S.next, pos: this.truth(S.next), arr: S.next + lat + r * P.jitter / 1000, lost }); S.next += 1 / P.rate; }
      S.snaps = S.snaps.filter((s) => S.t - s.t < 3);
      const got = S.snaps.filter((s) => !s.lost && s.arr <= S.t).sort((a, b) => a.t - b.t); if (!got.length) return;
      const tru = this.truth(S.t), trp = this.truth(S.t - dt), tspeed = Math.hypot(tru[0] - trp[0], tru[1] - trp[1]);
      S.lanes.forEach((L, i) => {
        let p;
        if (i === 0) p = got[got.length - 1].pos;
        else {
          const rt = S.t - lat - P.delay / 1000;
          const k = got.findIndex(s => s.t > rt + 1e-8);
          // A sample on the cursor supplies the current pose but no future endpoint.
          const starved = k < 0;
          if (starved && !L.starved) L.stalls.push(S.t);
          L.starved = starved;
          L.mode = k === 0 ? 'Filling' : !starved ? 'Blending' : rt <= got.at(-1).t + 1e-8 ? 'At newest' :
            P.extra && got.length > 1 && rt - got.at(-1).t < .25 ? 'Extrapolating' : 'Holding';
          if (k > 0) { const a = got[k - 1], b = got[k], u = (rt - a.t) / (b.t - a.t); p = [U.lerp(a.pos[0], b.pos[0], u), U.lerp(a.pos[1], b.pos[1], u)]; }
          else if (k === 0) p = got[0].pos;
          else { const a = got[got.length - 1], z = got[got.length - 2];
            if (P.extra && z) { const ahead = U.clamp(rt - a.t, 0, 0.25), vx = (a.pos[0] - z.pos[0]) / (a.t - z.t), vy = (a.pos[1] - z.pos[1]) / (a.t - z.t); p = [a.pos[0] + vx * ahead, a.pos[1] + vy * ahead]; } else p = a.pos; }
        }
        if (L.p) { const d = Math.hypot(p[0] - L.p[0], p[1] - L.p[1]); if (d > Math.max(3, tspeed * 2.5)) L.pops.push(S.t); }
        L.p = p; L.trail.push(p); if (L.trail.length > 70) L.trail.shift();
        L.pops = L.pops.filter((x) => S.t - x < 5); L.stalls = L.stalls.filter((x) => S.t - x < 5);
      });
    },
    draw(ctx, S, P, W, H) {
      const jumps = S.lanes[0].pops.length, gaps = S.lanes[1].stalls.length;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'show the newest position', good: false, verdict: `${jumps} jumps in 5 s`, verdictGood: !jumps, caption: 'the robot freezes between packets and then jumps' },
        { label: `play ${P.delay + 50} ms behind and blend`, good: true, verdict: gaps ? `ran out of positions ${gaps} times in 5 s` : 'smooth', verdictGood: !gaps, caption: 'a longer buffer survives more loss and shows an older position' },
      ], (c, w, h, i) => {
        const lane = S.lanes[i], live = this.truth(S.t), at = ([x, y]) => [x, y * 1.15 + 4];
        U.field(c, 0, 28, w, h - 40, { kind: 'grass', seed: 6 });
        S.snaps.forEach((snap) => {
          if (S.t - snap.t > 1.6 || (!snap.lost && snap.arr > S.t)) return;
          const [x, y] = at(snap.pos);
          c.fillStyle = snap.lost ? C.bad : '#f8f6ea'; c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
        });
        if (!lane.p) return;
        const [x, y] = at(lane.p), [lx, ly] = at(live), face = this.truth(S.t + 0.02)[0] < live[0] ? -1 : 1;
        U.hero(c, lx, ly + 10, { h: 32, ghost: true, color: '#1b2226', face });
        U.shadow(c, x, y + 10, 0, 22);
        U.hero(c, x, y + 10, { h: 32, color: i ? C.good : C.bad, face, run: S.t * 12 });
      });
    },
  });

  // ---------- Behavior trees and utility AI ----------
  // One guard per lane in the same world: an enemy wanders in and out; fighting costs health, cover heals it.
  const COVER_X = 44;
  define('behavior-trees', {
    h: 380, hint: 'A guard fights, hides or patrols. The strip shows the last 10 seconds, so a guard that cannot decide looks striped.',
    params: [{ k: 'enter', label: 'Retreat below health', min: 0.1, max: 0.6, step: 0.05, v: 0.35 }, { k: 'gap', label: 'Return above (+ gap)', min: 0, max: 0.4, step: 0.05, v: 0.25 },
      { k: 'bonus', label: 'Utility: bonus for current action', min: 0, max: 0.4, step: 0.02, v: 0 }, { k: 'noise', label: 'Perception noise', min: 0, max: 0.2, step: 0.01, v: 0.12 }],
    init: () => ({ t: 0, tick: 0, k: 0, ex: 260, L: [0, 1].map(() => ({ x: 170, hp: 1, act: 2, hist: [], sw: [], st: {}, sc: [0, 0, 0], dir: 1, fx: [], swing: 0 })) }),
    update(S, dt, P) {
      S.t += dt; S.tick += dt; S.ex = 215 + 95 * Math.sin(S.t * 0.32) + 12 * Math.sin(S.t * 1.7);
      if (S.tick >= 0.1) { S.tick -= 0.1; const k = S.k++;
        S.L.forEach((A, i) => {
          const n = (s) => (U.hash(k, s + i * 7) - 0.5) * 2 * P.noise, dist = Math.abs(S.ex - A.x) / 10 + n(2) * 15, hp = U.clamp(A.hp + n(1), 0, 1), atCover = Math.abs(A.x - COVER_X) < 6;
          let pick;
          if (i === 0) { // Selector( Sequence(low?, cover, heal), Sequence(enemy near?, attack), patrol )
            const low = A.act === 1 ? hp < Math.min(0.95, P.enter + P.gap) : hp < P.enter, near = dist < (A.act === 0 ? 9 : 7);
            A.st = { root: 'run', s1: low ? 'run' : 'fail', c1: low ? 'ok' : 'fail', a1: low ? (atCover ? 'ok' : 'run') : 'idle', h1: low && atCover ? 'run' : 'idle',
              s2: low ? 'idle' : near ? 'run' : 'fail', c2: low ? 'idle' : near ? 'ok' : 'fail', a2: !low && near ? 'run' : 'idle', p: !low && !near ? 'run' : 'idle' };
            pick = low ? 1 : near ? 0 : 2;
          } else {
            const sc = [dist < 14 ? (1 - dist / 14) * 0.75 + hp * 0.25 : 0, (1 - hp) * 0.95, 0.3];
            A.sc = sc.map((s, j) => s + (j === A.act ? P.bonus : 0)); pick = A.sc.indexOf(Math.max(...A.sc));
          }
          if (pick !== A.act) { A.act = pick; A.sw.push(S.t); }
          A.hist.push(A.act); if (A.hist.length > 100) A.hist.shift(); A.sw = A.sw.filter((x) => S.t - x < 10);
        });
      }
      S.L.forEach((A) => {
        let tgt; if (A.act === 0) tgt = S.ex - 26 * Math.sign(S.ex - A.x || 1); else if (A.act === 1) tgt = COVER_X; else { if (A.x > 230) A.dir = -1; if (A.x < 130) A.dir = 1; tgt = A.x + A.dir * 40; }
        const d = tgt - A.x, sp = (A.act === 1 ? 95 : 60) * dt; A.moving = Math.abs(d) > 1; if (A.moving) { A.x += Math.sign(d) * Math.min(sp, Math.abs(d)); A.face = Math.sign(d); }
        const close = Math.abs(S.ex - A.x) < 34;
        if (A.act === 0 && close) { A.hp -= 0.11 * dt; A.swing += dt; if (A.swing > 0.45) { A.swing = 0; U.fx.add(A.fx, (A.x + S.ex) / 2, -24, 6, { speed: 120, life: 0.3, color: C.accent }); } } else A.swing = 0;
        if (A.act === 1 && Math.abs(A.x - COVER_X) < 6) { A.hp += 0.14 * dt; if (Math.random() < dt * 8) U.fx.add(A.fx, A.x + (Math.random() - 0.5) * 14, -12, 1, { speed: 25, dir: -Math.PI / 2, spread: 0.4, life: 0.7, color: C.good, g: -20 }); }
        A.hp = U.clamp(A.hp, 0.02, 1); U.fx.step(A.fx, dt);
      });
    },
    draw(ctx, S, P, W, H) {
      const switches = S.L.map((guard) => guard.sw.length), back = Math.min(0.95, P.enter + P.gap), tones = [C.bad, C.info, C.violet], names = ['fight', 'hide and heal', 'patrol'], changes = (count) => `${count} change${count === 1 ? '' : 's'} of mind in 10 s`;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'behavior tree: first rule that fits', good: true, verdict: changes(switches[0]), verdictGood: switches[0] <= 5, caption: P.gap < 0.05 ? 'with no gap between hiding and returning, the guard flips at the line' : `hides below ${Math.round(P.enter * 100)}% health and returns above ${Math.round(back * 100)}%; the gap keeps it steady` },
        { label: 'utility AI: highest score wins', good: P.bonus > 0, verdict: changes(switches[1]), verdictGood: switches[1] <= 5, caption: P.bonus ? 'the running action gets a bonus, so noise no longer flips it' : 'two close scores and a little noise make the guard hesitate' },
      ], (c, w, h, i) => {
        const guard = S.L[i], view = 350, ground = h - 36, left = view + 18, room = w - left - 12;
        U.world(c, 0, 28, view, h - 28, { theme: 'castle', line: ground - 28, ground: true });
        U.wall(c, COVER_X - 30, ground - 46, 16, 46);
        const dir = Math.sign(S.ex - guard.x) || 1;
        const close = Math.abs(S.ex - guard.x) < 38;
        const fighting = guard.act === 0 && close;
        const phase = fighting ? U.clamp(guard.swing / 0.45, 0, 1) : 0;
        const slash = phase < 0.45 ? U.lerp(-2.1, -2.35, phase / 0.45) : phase < 0.72 ? U.lerp(-2.35, 0.75, (phase - 0.45) / 0.27) : U.lerp(0.75, -2.1, (phase - 0.72) / 0.28);
        const strike = fighting && phase > 0.56 && phase < 0.78;
        U.hero(c, S.ex + (strike ? dir * 3 : 0), ground, { h: 48, kind: 'brute', color: C.violet, face: -dir, lean: strike ? dir * 0.16 : 0, flash: fighting && phase > 0.58 && phase < 0.68 });
        c.save(); c.translate(0, ground); U.fx.draw(c, guard.fx); c.restore();
        U.shadow(c, guard.x, ground, 0, 22);
        const gx = guard.x + (strike ? dir * 4 : 0);
        U.hero(c, gx, ground, { h: 34, color: tones[guard.act], face: guard.act === 0 ? dir : guard.face || 1, ...(guard.moving && { run: S.t * 12 }), lean: fighting ? dir * (strike ? 0.18 : -0.1) : 0, hurt: fighting && guard.swing > 0.36 });
        if (fighting) {
          const handX = gx + dir * 7, handY = ground - 14, ang = dir > 0 ? slash : Math.PI - slash;
          U.blade(c, handX, handY, ang, 30, { grip: tones[0] });
          if (strike) U.burst(c, (gx + S.ex) / 2, ground - 22, 12, C.accent, 6, S.t * 8);
        }
        c.fillStyle = C.bg; c.fillRect(guard.x - 18, ground - 46, 36, 6); c.fillStyle = guard.hp > P.enter ? C.good : C.bad; c.fillRect(guard.x - 17, ground - 45, 34 * guard.hp, 4);
        const order = i ? [0, 1, 2] : [1, 0, 2], rules = ['enemy near', 'health low', 'otherwise'];
        order.forEach((act, row) => {
          const y = 36 + row * 32, on = act === guard.act, score = U.clamp(guard.sc[act] / 1.4, 0, 1);
          U.shape(c, left, y, room, 26, on ? U.mix(tones[act], C.bg, 0.6) : C.bg2);
          if (i) { c.fillStyle = U.mix(tones[act], C.bg, on ? 0.3 : 0.65); c.fillRect(left, y + 2, room * score, 22); }
          U.text(c, names[act], left + 10, y + 17, on || i ? C.ink : C.mute, 11.5);
          U.text(c, i ? guard.sc[act].toFixed(2) : rules[act], left + room - 10, y + 17, on ? C.ink : C.mute, 11, 'right');
        });
        guard.hist.forEach((act, k) => { c.fillStyle = tones[act]; c.fillRect(left + ((k + 100 - guard.hist.length) / 100) * room, h - 34, room / 100 + 0.5, 12); });
      });
    },
  });

  // ---------- Animation blending and IK ----------
  const TH = 34, SH = 34, HIPH = 60;
  const ground = (x) => { const u = ((x % 520) + 520) % 520; return 176 - (u > 200 && u < 380 ? Math.min(4, Math.floor((u - 200) / 30) + 1, Math.floor((380 - u) / 30) + 1) : 0) * 7; };
  function solve2(hx, hy, fx, fy) { // two-bone IK in 2D, knee bends forward
    let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy); const reach = TH + SH - 0.01; if (d > reach) { fx = hx + (dx / d) * reach; fy = hy + (dy / d) * reach; dx = fx - hx; dy = fy - hy; d = reach; }
    const a = Math.acos(U.clamp((TH * TH + d * d - SH * SH) / (2 * TH * d), -1, 1)), base = Math.atan2(dy, dx), ang = base - a; return [hx + Math.cos(ang) * TH, hy + Math.sin(ang) * TH, fx, fy];
  }
  define('animation-blending-ik', {
    tip: 'Drag left to walk or right to run',
    h: 400, hint: 'A robot speeds up from a walk to a run and back while it crosses a staircase. Pink bars show how far a foot floats above the ground or sinks into it. Turn foot IK off to see the blend alone.',
    params: [{ k: 'thr', label: 'Run speed threshold', min: 50, max: 130, step: 5, v: 90, unit: ' px/s' }, { k: 'ik', label: 'Foot IK in bottom lane', type: 'bool', v: true }, { k: 'slow', label: 'Slow motion', type: 'bool', v: false }],
    init: () => ({ t: 0, L: [0, 1].map(() => ({ x: 0, ph: 0, feet: [[0, 0], [0, 0]], pop: [], err: 0, prev: null, w: 0 })) }),
    speed: (t) => 75 + 60 * Math.sin(t * 0.55),
    update(S, dt, P, I) {
      dt *= P.slow ? 0.3 : 1; S.t += dt; const v = S.velocity = I.mouse.down ? U.lerp(25, 165, U.clamp(I.mouse.x / 640, 0, 1)) : this.speed(S.t);
      S.L.forEach((L, i) => {
        const tw = i === 0 ? (v > P.thr ? 1 : 0) : U.clamp((v - (P.thr - 30)) / 60, 0, 1); L.w = i === 0 ? tw : L.w + (tw - L.w) * Math.min(1, dt * 8);
        const stride = U.lerp(38, 70, L.w), lift = U.lerp(9, 20, L.w); L.ph = (L.ph + (0.6 * v * dt) / stride) % 1; L.x += v * dt;
        const hipX = 300, hipY0 = ground(L.x) - HIPH; let feet = [0, 1].map((k) => { const p = (L.ph + k * 0.5) % 1; let off, up;
          if (p < 0.6) { off = stride * (0.5 - p / 0.6); up = 0; } else { const u = (p - 0.6) / 0.4; off = stride * (-0.5 + u); up = Math.sin(u * Math.PI) * lift; }
          return { x: hipX + off, up, stance: p < 0.6, u: p < 0.6 ? 0 : (p - 0.6) / 0.4 }; });
        let hipY = hipY0, fy;
        if (i === 1 && P.ik) { // feet: stance on the real ground; swing arcs from takeoff height to landing height
          L.sw = L.sw || [{}, {}];
          fy = feet.map((f, k) => { const sw = L.sw[k], wx = L.x + f.x - hipX;
            if (f.stance) { sw.on = false; return ground(wx); }
            if (!sw.on) { sw.on = true; sw.g0 = ground(wx); sw.g1 = ground(wx + (5 / 3) * stride); } // heights frozen at liftoff: takeoff and predicted landing
            return U.lerp(sw.g0, sw.g1, f.u) - f.up - Math.max(0, sw.g0 - sw.g1) * Math.sin(f.u * Math.PI) * 0.6; });
          const lowest = Math.max(...fy), want = lowest - (TH + SH) * 0.9; L.hs = L.hs == null ? want : L.hs + (want - L.hs) * Math.min(1, dt * 9);
          hipY = L.hs = Math.max(L.hs, ...feet.map((f, k) => fy[k] - Math.sqrt((TH + SH - 1) ** 2 - (f.x - hipX) ** 2))); // never so high that a foot cannot reach the ground
        }
        else fy = feet.map((f) => hipY0 + HIPH - f.up);
        L.hip = [hipX, hipY]; L.legs = feet.map((f, k) => solve2(hipX, hipY, f.x, fy[k])); L.stance = feet.map((f) => f.stance);
        L.gap = feet.map((f, k) => (f.stance ? L.legs[k][3] - ground(L.x + f.x - hipX) : 0)); L.err = Math.max(L.err * 0.995, ...L.gap.map(Math.abs));
        if (L.prev) { // a pop is a sudden change of foot velocity (a fast but smooth swing is not)
          const vel = L.legs.map((g, k) => [g[2] - L.prev[k][2], g[3] - L.prev[k][3]]), j = L.pv ? Math.max(...vel.map((q, k) => Math.hypot(q[0] - L.pv[k][0], q[1] - L.pv[k][1]))) : 0;
          if (j > 9 && S.t > 1 && (!L.lastPop || S.t - L.lastPop > 0.1)) { L.pop.push(S.t); L.lastPop = S.t; } L.pv = vel; }
        L.prev = L.legs.map((g) => g.slice()); L.pop = L.pop.filter((x) => S.t - x < 8);
      });
    },
    draw(ctx, S, P, W, H) {
      const speed = S.velocity, off = S.L.map((lane) => Math.round(lane.err)), pops = S.L.map((lane) => lane.pop.length), clean = off[1] < 4 && !pops[1];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `swap walk for run at ${P.thr} px/s`, good: false, verdict: `feet off by ${off[0]} px, ${pops[0]} pops`, verdictGood: false, caption: 'the stride jumps when the clip changes and the feet ignore the stairs' },
        { label: `blend by speed${P.ik ? ', feet placed on the ground' : ''}`, good: true, verdict: clean ? 'feet on the ground, no pops' : `feet off by ${off[1]} px, ${pops[1]} pops`, verdictGood: clean, caption: P.ik ? `now ${Math.round(S.L[1].w * 100)}% run at ${Math.round(speed)} px/s; IK bends hip and knee to reach the step under each foot` : 'the pop is gone, but the feet still ignore the stairs' },
      ], (c, w, h, i) => {
        const lane = S.L[i], scroll = lane.x - 300, [hx, hy] = lane.hip, color = i ? C.good : C.bad, far = U.mix(color, '#1b2226', 0.4);
        U.world(c, 0, 28, w, h - 28, { theme: 'dusk', line: 148, camera: scroll });
        for (let x = 0; x < w; x += 2) {
          const y = ground(x + scroll);
          c.fillStyle = '#5b4238'; c.fillRect(x, y, 2, h - y);
          c.fillStyle = '#b9cf6d'; c.fillRect(x, y, 2, 4); c.fillStyle = '#6f9a4f'; c.fillRect(x, y + 4, 2, 2);
        }
        U.shadow(c, hx, ground(lane.x), 0, 34);
        lane.legs.forEach(([kx, ky, fx, fy], k) => {
          const tone = k ? color : far;
          U.pixelLine(c, hx, hy, kx, ky, tone, 8); U.pixelLine(c, kx, ky, fx, fy - 5, tone, 8);
          c.fillStyle = k ? '#1b2226' : '#2d383d'; c.fillRect(Math.round(fx / 2) * 2 - 6, Math.round(fy / 2) * 2 - 6, 16, 6);
          const gap = lane.gap[k];
          if (Math.abs(gap) > 2) { c.fillStyle = C.bad; c.fillRect(fx + 14, Math.min(fy, fy - gap), 4, Math.abs(gap)); }
        });
        U.hero(c, hx + lane.w * 4, hy + 6, { h: 66, color, legs: false, lean: lane.w * 0.14 });
        if (lane.pop.some((time) => S.t - time < 0.5)) U.tag(c, hx + 60, hy - 30, 'pop', C.bad);
      });
    },
  });

  // ---------- Audio attenuation ----------
  define('audio-attenuation', {
    h: 340, hint: 'A robot walks away from a speaker and back. The dashed line is real open air, which loses 6 dB every time the distance doubles. Choose a row under Listen to hear it.',
    params: [{ k: 'min', label: 'Min distance', min: 0.5, max: 10, step: 0.5, v: 2, unit: ' m' }, { k: 'max', label: 'Max distance', min: 20, max: 100, step: 5, v: 60, unit: ' m' },
      { k: 'lp', label: 'Low-pass with distance', type: 'bool', v: true }, { k: 'hear', label: 'Listen', type: 'select', options: ['off', 'top lane', 'bottom lane'], v: 'off' }],
    init: () => ({ t: 0 }),
    gain(d, P, curve) { if (d <= P.min) return 1; if (d >= P.max) return 0;
      if (curve === 0) return 1 - (d - P.min) / (P.max - P.min);
      const g = P.min / d, fade = U.clamp((P.max - d) / (P.max * 0.1), 0, 1); return g * fade; },
    cutoff(d, P) { return P.lp ? 20000 * Math.pow(500 / 20000, U.clamp((d - P.min) / (P.max - P.min), 0, 1)) : 20000; },
    update(S, dt, P) {
      S.t += dt; S.d = Math.max(0.3, (P.max * 1.05) * (0.5 - 0.5 * Math.cos(S.t * 0.35)));
      const want = P.hear !== 'off'; if (!want) { if (this._a) this._a.g.gain.value = 0; return; }
      try {
        if (!this._a) { const ac = new (window.AudioContext || window.webkitAudioContext)(), len = ac.sampleRate * 0.5, buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
          for (let k = 0; k < len; k++) { const env = Math.exp(-(k % (len / 4)) / (ac.sampleRate * 0.02)); ch[k] = (Math.random() * 2 - 1) * env * 0.6 + Math.sin(k * 0.08) * env * 0.3; }
          const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; const g = ac.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(ac.destination); src.start(); this._a = { ac, f, g }; }
        const a = this._a, bottom = P.hear.startsWith('bottom'); if (a.ac.state === 'closed') { this._a = null; return; } if (a.ac.state === 'suspended') a.ac.resume().catch(() => {});
        a.g.gain.setTargetAtTime(this.gain(S.d, P, bottom ? 1 : 0), a.ac.currentTime, 0.03); a.f.frequency.setTargetAtTime(bottom ? this.cutoff(S.d, P) : 20000, a.ac.currentTime, 0.03);
      } catch (e) { /* no audio */ }
    },
    draw(ctx, S, P, W, H) {
      const decibels = (gain) => (gain <= 1e-4 ? -80 : 20 * Math.log10(gain)), far = P.max * 1.05;
      const error = [0, 1].map((curve) => { let worst = 0; for (let d = P.min; d < P.max * 0.9; d += 0.5) worst = Math.max(worst, Math.abs(decibels(this.gain(d, P, curve)) - decibels(P.min / d))); return worst; });
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'volume falls in a straight line', good: false, verdict: `up to ${error[0].toFixed(0)} dB from open air`, caption: `too loud halfway, then silent at ${P.max} m` },
        { label: 'volume halves when distance doubles', good: true, verdict: error[1] < 1 ? 'matches open air' : `up to ${error[1].toFixed(0)} dB from open air`, caption: P.lp ? `far sounds also lose their high notes: the filter is now at ${(Math.round(this.cutoff(S.d, P) / 100) / 10).toFixed(1)} kHz` : 'a short fade at the end avoids a click' },
      ], (c, w, h, i) => {
        const ground = h - 32, x0 = 54, at = (d) => x0 + (d / far) * (w - x0 - 24), level = (value) => 44 + (U.clamp(value, -60, 0) / -60) * (ground - 48), gain = this.gain(S.d, P, i), volume = decibels(gain);
        U.world(c, 0, 28, w, h - 28, { theme: 'night', line: ground - 28, ground: true, sun: false });
        const curve = Array.from({ length: 120 }, (_, k) => { const d = (k / 119) * far; return [at(d), level(decibels(this.gain(d, P, i)))]; });
        U.area(c, curve, ground, i ? C.good : C.bad, { alpha: 0.18 });
        c.fillStyle = C.ink;
        for (let d = P.min; d < far; d += far / 60) c.fillRect(at(d), level(decibels(P.min / d)), 4, 2);
        for (let k = 0; k < 3; k++) { const age = (S.t * 0.8 + k / 3) % 1; c.globalAlpha = (1 - age) * 0.6; c.strokeStyle = C.yellow; c.lineWidth = 2; c.beginPath(); c.arc(34, ground - 22, 16 + age * 34, -0.7, 0.7); c.stroke(); }
        c.globalAlpha = 1; c.lineWidth = 1;
        U.prop(c, 'speaker', 24, ground, 40);
        const x = at(S.d);
        U.hero(c, x, ground, { h: 32, color: i ? C.good : C.bad, run: S.t * 9, face: Math.sin(S.t * 0.35) >= 0 ? 1 : -1 });
        U.tag(c, U.clamp(x, 90, w - 50), U.clamp(level(volume) - 12, 46, ground - 46), gain ? `${Math.round(volume)} dB` : 'silent', C.ink);
      });
    },
    dispose() { if (this._a) { this._a.ac.close().catch(() => {}); this._a = null; } },
  });

  // ---------- Shadow maps (three.js) ----------
  define('shadow-maps', {
    h: 360,
    fidelity: 'live-gpu',
    modelNote: 'The GPU renders both views. The acne and gap readings come from the rendered pixels. The cascade overlay illustrates how a camera view splits into ranges.',
    dragY: 'elev',
    tip: 'Drag vertically to move the sun',
    hint: 'Watch the striped floor above. In the lower view, try zero bias, then increase it until a gap opens under the crate. Turn on the grid to see where the light samples the ground.',
    params: [
      { k: 'size', label: 'Shadow map size', type: 'select', options: ['256', '512', '1024', '2048'], v: '512' },
      { k: 'bias', label: 'Depth bias', min: 0, max: 0.02, step: 0.0005, v: 0.0015, fmt: v => v.toFixed(4) },
      { k: 'nbias', label: 'Normal-offset bias', min: 0, max: 0.3, step: 0.01, v: 0.04 },
      { k: 'pcf', label: 'PCF filter', type: 'bool', v: true },
      { k: 'snap', label: 'Texel snapping', type: 'bool', v: true },
      { k: 'overlay', label: 'Overlay', type: 'select', options: ['texel grid', 'cascade splits', 'off'], v: 'off' },
      { k: 'elev', label: 'Light elevation', min: 8, max: 70, step: 1, v: 24, unit: '°' },
    ],
    init: () => ({ t: 0, m: [null, null], next: 0 }),
    update(S, dt) { S.t += dt; },
    scene() {
      if (this._g) return this._g;
      const T = GL.T,
        D = Demo.Diorama;
      const { scene: s, sun: L, fill } = D.stage('dusk', 3.7, 16, 32);
      fill.intensity = 1.04;
      L.castShadow = true;
      L.intensity = 2.9;
      s.add(L.target);
      const ground = D.place(
        s,
        new T.PlaneGeometry(35, 18),
        0,
        0,
        0,
        1,
        0,
        new T.MeshLambertMaterial({ color: U.themes.desert.ground[0], shadowSide: T.FrontSide }),
      );
      ground.rotation.x = -Math.PI / 2;
      const props = new D.Batch();
      props.prop(D.robot(), -2.5, 0, 0.3, 1.52, 0.4);
      props.prop(D.crate(), 0, 0, 0, 1.2);
      props.prop(D.lantern(), 3.2, 0, -0.79, 1.75);
      const objects = props.build(s, D.lit.clone());
      objects.material.shadowSide = T.FrontSide;
      ground.castShadow = ground.receiveShadow = objects.castShadow = objects.receiveShadow = true;
      const woods = new D.Batch();
      D.grove(woods, 29, -5, 'dusk', 4.5);
      for (const side of [-1, 1]) {
        woods.prop(D.pine(), 6.5 * side, 0, -2, 3.7);
        D.rock(woods, 5.6 * side, 0, -1, 0.92);
      }
      woods.build(s);
      const sc = L.shadow.camera;
      sc.left = -6;
      sc.right = 6;
      sc.top = 6;
      sc.bottom = -6;
      sc.near = 0.5;
      sc.far = 40;
      sc.updateProjectionMatrix();
      const cam = new T.PerspectiveCamera(32, 3.7, 0.1, 100);
      cam.position.set(0.5, 3.2, 8.5);
      cam.lookAt(-0.4, 0.4, 0);
      return (this._g = { s, L, cam, pcf: null, v0: new T.Vector3(), v1: new T.Vector3(), v2: new T.Vector3(), v3: new T.Vector3() });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const T = GL.T,
        g = this.scene(),
        r = GL.get('shadow');
      if (r) {
        r.shadowMap.enabled = true;
        if (g.pcf !== P.pcf) {
          r.shadowMap.type = P.pcf ? T.PCFShadowMap : T.BasicShadowMap;
          g.pcf = P.pcf;
          g.s.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
          if (g.L.shadow.map) { g.L.shadow.map.dispose(); g.L.shadow.map = null; }
        }
      }
      const el = (P.elev * Math.PI) / 180,
        az = 0.88,
        size = +P.size,
        texel = 12 / size,
        pan = Math.sin(S.t * 0.55) * 0.72;
      g.cam.position.set(0.5 + pan * 0.45, 3.2, 8.5);
      g.cam.lookAt(-0.4 + pan * 0.45, 0.4, 0);
      g.cam.updateMatrixWorld();

      // Light-space basis for texel snapping of the ortho frustum center
      const ldir = g.v0.set(-Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
      const right = g.v1.set(0, 1, 0).cross(ldir).normalize();
      const up = g.v2.copy(ldir).cross(right).normalize();
      const placeLight = (snapped) => {
        const tgt = g.v3.set(pan, 0, 0);
        if (snapped) {
          const tx = tgt.dot(right), ty = tgt.dot(up);
          const sx = Math.round(tx / texel) * texel, sy = Math.round(ty / texel) * texel;
          tgt.addScaledVector(right, sx - tx).addScaledVector(up, sy - ty);
        }
        g.L.target.position.copy(tgt);
        g.L.position.copy(tgt).addScaledVector(ldir, 15);
        g.L.updateMatrixWorld();
        g.L.target.updateMatrixWorld();
        g.L.shadow.camera.updateMatrixWorld();
      };

      if (g.L.shadow.mapSize.x !== size) {
        g.L.shadow.mapSize.set(size, size);
        if (g.L.shadow.map) {
          g.L.shadow.map.dispose();
          g.L.shadow.map = null;
        }
      }
      const key = JSON.stringify(P);
      const measure = S.t >= S.next || S.key !== key;
      if (measure) {
        S.next = S.t + 0.35;
        S.key = key;
      }
      const classify = (m) => {
        if (!m) return { text: 'measuring…', good: false };
        const state = m.acne > 2 ? 'acne' : m.gap > 4 ? 'peter-panning' : 'clean';
        return { text: `${state} · ${m.acne}% acne, ${m.gap} px gap`, good: m.acne <= 2 && m.gap <= 4 };
      };
      const m = S.m;
      const lanes = [
        {
          label: `No bias · ${Math.round(P.elev)}° · ${size}² (${(texel * 100).toFixed(1)} cm/tx)`,
          good: false,
          caption: 'Top · Look for stripes where the floor casts a shadow on itself.',
        },
        {
          label: `Your settings · ${P.pcf ? 'PCF' : 'Basic'}${P.snap ? ' · texel-snapped' : ' · unsnapped'}`,
          good: true,
          caption: 'Bottom · Adjust bias to remove the stripes. Watch for a gap under the crate.',
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const report = () => {
          const r0 = classify(m[i]);
          lanes[i].verdict = r0.text;
          lanes[i].verdictGood = r0.good;
        };
        report();
        placeLight(i ? P.snap : false);
        g.L.shadow.bias = i ? -P.bias : 0;
        g.L.shadow.normalBias = i ? P.nbias : 0;
        g.L.shadow.needsUpdate = true;
        const res = GL.renderVia(ctx, g.s, g.cam, 0, 0, w, h, { kind: 'shadow', key: 'shadow-shadow' });

        // Optional overlays drawn in screen space on the ground plane
        if (i && P.overlay === 'texel grid') {
          const stride = size <= 256 ? 4 : size <= 512 ? 4 : size <= 1024 ? 6 : 8;
          const step = texel * stride;
          const tgt = g.L.target.position;
          const hitFloor = (lx, ly) => {
            const ox = tgt.x + right.x * lx + up.x * ly, oy = tgt.y + right.y * lx + up.y * ly, oz = tgt.z + right.z * lx + up.z * ly;
            if (Math.abs(ldir.y) < 1e-4) return null;
            const k = -oy / ldir.y;
            return GL.toScreen([ox + ldir.x * k, 0.01, oz + ldir.z * k], g.cam, 0, 0, w, h);
          };
          ctx.save();
          ctx.strokeStyle = P.snap ? C.good + '55' : C.accent + '66';
          ctx.lineWidth = 1;
          ctx.beginPath();
          const half = 3.2;
          const n = Math.floor(half / step);
          for (let a = -n; a <= n; a++) {
            const p0 = hitFloor(a * step, -half), p1 = hitFloor(a * step, half);
            if (p0 && p1) { ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); }
            const q0 = hitFloor(-half, a * step), q1 = hitFloor(half, a * step);
            if (q0 && q1) { ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); }
          }
          ctx.stroke();
          ctx.restore();
          U.tag(ctx, 10, h - 20, `${stride}-texel grid (${(step * 100).toFixed(0)} cm) · ${P.snap ? 'world-locked' : 'crawling'}`, P.snap ? C.good : C.accent, 'left');
        } else if (i && P.overlay === 'cascade splits') {
          // Illustrate 3 CSM depth split bands along world Z on the ground plane
          const bands = [
            { z0: 3.4, z1: 0.6, col: C.good, label: `C0 near · ${(texel * 50).toFixed(1)} cm/tx` },
            { z0: 0.6, z1: -2.2, col: C.info, label: `C1 mid · ${(texel * 100).toFixed(1)} cm/tx` },
            { z0: -2.2, z1: -5.5, col: C.violet, label: `C2 far · ${(texel * 200).toFixed(1)} cm/tx` },
          ];
          ctx.save();
          for (const b of bands) {
            const pts = [[-8, 0.01, b.z0], [8, 0.01, b.z0], [8, 0.01, b.z1], [-8, 0.01, b.z1]].map((p) => GL.toScreen(p, g.cam, 0, 0, w, h));
            if (pts.every(Boolean)) {
              ctx.fillStyle = b.col + '26';
              ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach((p) => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = b.col + 'cc'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
              ctx.beginPath(); ctx.moveTo(pts[3][0], pts[3][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.stroke();
              ctx.setLineDash([]);
              const mid = GL.toScreen([4.2 + pan * 0.4, 0.02, (b.z0 + b.z1) / 2], g.cam, 0, 0, w, h);
              if (mid) U.tag(ctx, U.clamp(mid[0], 90, w - 90), U.clamp(mid[1], 44, h - 22), b.label, b.col);
            }
          }
          ctx.restore();
        }

        if (!res || !measure) return;
        const { r: rr, rt, pw, ph } = res,
          buf = GL.read(rr, rt, pw, ph),
          d = pw / w,
          lum = (x, y) => {
            const X = Math.round(x * d),
              Y = ph - 1 - Math.round(y * d);
            if (X < 0 || Y < 0 || X >= pw || Y >= ph) return 0;
            const k = (Y * pw + X) * 4;
            return buf[k] * 0.3 + buf[k + 1] * 0.59 + buf[k + 2] * 0.11;
          };
        // lit ground patch on the light's side of the crate: should be uniform
        const dirX = Math.sin(az),
          dirZ = Math.cos(az);
        let dark = 0,
          n = 0,
          ref = 0;
        const pts = [];
        for (let wx = -5.4; wx <= -3.8; wx += 0.1)
          for (let wz = 1.4; wz <= 3.4; wz += 0.1) {
            const p = GL.toScreen([wx, 0, wz], g.cam, 0, 0, w, h);
            if (p) {
              const v = lum(p[0], p[1]);
              pts.push(v);
              ref = Math.max(ref, v);
            }
          }
        pts.forEach((v) => {
          n++;
          if (v < ref * 0.8) dark++;
        });
        // Sample near the front corner, where the light travels through less of the crate.
        const project = (distance) =>
          GL.toScreen([-0.29 + dirX * distance, 0, 0.6 + dirZ * distance], g.cam, 0, 0, w, h);
        const c0 = project(0);
        let c1 = c0;
        for (let distance = 0.06; distance < 2.4; distance += 0.02) {
          const p = project(distance);
          if (!p || lum(...p) < ref * 0.8) break;
          c1 = p;
        }
        S.m[i] = {
          acne: n ? Math.round((dark / n) * 100) : 0,
          gap: c0 && c1 ? Math.round(Math.hypot(c1[0] - c0[0], c1[1] - c0[1])) : 0,
        };
        report();
      });
    },
  });

  // ---------- Anti-aliasing (three.js, measured against a 16× reference) ----------
  define('anti-aliasing', {
    h: 340,
    tip: 'Hold to stop the camera', hint: 'Thin wires, a fence and a spinning crate, pixels shown 1:1 (enlarged without smoothing on hi-dpi screens). Error compares the wire detail with a 16-sample reference every half second. Drag to stop the pan.',
    params: [
      {
        k: 'mode',
        label: 'Bottom lane',
        type: 'select',
        options: ['MSAA 4×', 'SSAA 2×2', 'MSAA 4× + SSAA 2×2'],
        v: 'MSAA 4×',
      },
      { k: 'zoom', label: 'Magnifier', type: 'bool', v: true },
      { k: 'speed', label: 'Camera pan', min: 0, max: 1, step: 0.05, v: 0.3 },
    ],
    init: () => ({ t: 0, pan: 0, err: [null, null], next: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (!I.mouse.down) S.pan += dt * P.speed;
    },
    scene() {
      if (this._g) return this._g;
      const T = GL.T,
        D = Demo.Diorama;
      const { scene: s } = D.stage('desert', 3.8, 8, 24);
      const yard = new D.Batch();
      D.island(yard, 0, 0, -1, 15, 6);
      for (let i = -16; i <= 16; i++) {
        yard.box(D.paint.visor, i * 0.34, 0.75, -1.15, 0.034, 1.5, 0.03);
      }
      for (let i = 0; i < 5; i++) {
        yard.box(D.paint.visor, 0, 0.22 + i * 0.294, -1.15, 11, 0.022, 0.02, 0, 0.019);
      }
      for (let i = 0; i < 4; i++) {
        yard.box(D.paint.visor, 0, 1.8 + i * 0.204, -1.3, 14, 0.021, 0.025, 0, 0.035 * (i + 1));
      }
      for (const side of [-1, 1]) {
        yard.prop(D.lantern(), side * 2.95, 0, -1.12, 2.57);
        yard.prop(D.pine(), side * 4.4, 0, -1.86, 3.31);
        D.rock(yard, side * 2.6, 0, -0.29, 0.59);
      }
      yard.prop(D.robot(), -1.61, 0, 0, 1.08, 0.38);
      yard.build(s);
      const crate = D.place(s, D.crate(), 0.5, 0, 0, 0.97);
      D.shadow(s, 0.5, 0, 1.92, 1.6);
      D.shadow(s, -1.6, 0, 1.36, 1);
      const cam = new T.PerspectiveCamera(40, 640 / 170, 0.1, 100);
      const blit = new T.Scene(),
        quad = D.place(
          blit,
          new T.PlaneGeometry(2, 2),
          0,
          0,
          0,
          1,
          0,
          new T.MeshBasicMaterial({ depthTest: false, depthWrite: false }),
        );
      const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 170;
      return (this._g = { s, cam, crate, blit, screen, quad, canvas, rts: {} });
    },
    shot(r, g, scale, samples) {
      const key = scale + '-' + samples;
      const rt = (g.rts[key] ||= new GL.T.WebGLRenderTarget(640 * scale, 170 * scale, { samples }));
      r.setRenderTarget(rt);
      r.render(g.s, g.cam);
      r.setRenderTarget(null);
      return rt;
    },
    // Only the magnified region needs a synchronous readback.
    patch(r, rt, x, y, w, h) {
      const f = rt.width / 640,
        buf = new Uint8Array(w * h * f * f * 4);
      r.readRenderTargetPixels(rt, x * f, (170 - y - h) * f, w * f, h * f, buf);
      const pixels = new Float32Array(w * h * 3);
      for (let j = 0; j < h * f; j++)
        for (let i = 0; i < w * f; i++) {
          const dest = 3 * (Math.floor(j / f) * w + Math.floor(i / f));
          const src = 4 * (j * w * f + i);
          for (let c = 0; c < 3; c++) pixels[dest + c] += buf[src + c] / (255 * f * f);
        }
      return pixels;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        r = GL.get('noaa');
      if (!r) return;
      if (r.domElement.width !== 640 || r.domElement.height !== 170) r.setSize(640, 170, false);
      const pan = Math.sin(S.pan) * 0.62;
      g.cam.position.set(pan, 1.48, 4.05);
      g.cam.lookAt(pan * 0.56, 0.82, -1);
      g.crate.rotation.y = S.pan * 2;
      const region = [242, 28, 40, 24];
      const modes = [[1, 0], P.mode === 'MSAA 4×' ? [1, 4] : P.mode === 'SSAA 2×2' ? [2, 0] : [2, 4]];
      const frames = modes.map(([scale, samples]) => this.shot(r, g, scale, samples));
      if (S.t >= S.next || S.mode !== P.mode) {
        S.mode = P.mode;
        S.next = S.t + 0.5;
        const ref = this.patch(r, this.shot(r, g, 4, 0), ...region);
        S.err = frames.map((rt) => {
          const pixels = this.patch(r, rt, ...region);
          let error = 0;
          for (let k = 0; k < pixels.length; k++) error += Math.abs(linToSrgb(pixels[k]) - linToSrgb(ref[k]));
          return ((error * 100) / pixels.length).toFixed(2);
        });
      }
      const lanes = [
        {
          label: 'One sample per pixel',
          good: false,
          caption: 'Thin cables break into dashes as their edges cross pixel centers.',
        },
        {
          label: P.mode,
          good: true,
          caption: P.mode.startsWith('MSAA')
            ? 'MSAA samples coverage at geometry edges. It cannot fix texture aliasing.'
            : 'Supersampling shades four times as many pixels before averaging.',
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        lanes[i].verdict = `Wire error · ${S.err[i]}%`;
        g.quad.material.map = frames[i].texture;
        r.render(g.blit, g.screen);
        // Copy before drawing the inset so it always samples this lane, including on frame one.
        const cv = g.canvas;
        cv.getContext('2d').drawImage(r.domElement, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cv, 0, 0, w, h);
        if (P.zoom) {
          const [x, y, sw, sh] = region;
          ctx.drawImage(cv, ...region, 466, 38, 160, 96);
          ctx.strokeStyle = C.ink;
          ctx.strokeRect(465.5, 37.5, 161, 97);
          ctx.strokeRect(x - 0.5, y - 0.5, sw + 1, sh + 1);
        }
      });
    },
  });

  // ---------- Gamma vs linear ----------
  define('gamma-linear', {
    h: 340, tip: 'Move the pointer over the wall to move the lamps', hint: 'Left: two lamps on a wall; hover to move them. Right: a blend from red to green. Colors are stored in a curve made for the eye, so adding or mixing them directly gives a wrong result.',
    params: [{ k: 'power', label: 'Light intensity', min: 0.2, max: 1.5, step: 0.05, v: 0.85 }, { k: 'sep', label: 'Light separation', min: 10, max: 140, step: 5, v: 64, unit: ' px' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    // 190 px of wall with two lamps, then a 130 px blend, in the color space of the lane.
    build(P, linear, gap) {
      const width = 320, height = 65, image = new ImageData(width, height), encode = (value) => (linear ? linToSrgb(Math.min(1, value)) : Math.min(1, value)), wall = [0.62, 0.5, 0.52].map((value) => (linear ? srgbToLin(value) : value));
      const lamps = [[95 - gap, [1, 0.72, 0.4]], [95 + gap, [0.45, 0.75, 1]]];
      for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
        let color = [0, 0, 0];
        if (x < 189) {
          const course = Math.floor(y / 8), seam = y % 8 === 7 || (x + (course % 2) * 8) % 16 === 15;
          lamps.forEach(([cx, tint]) => { const light = Math.max(0, 1 - (Math.hypot(x - cx, y - 32) / 46) ** 2) * P.power * (linear ? 1.7 : 1.1); color = color.map((value, k) => value + light * tint[k]); });
          color = color.map((value, k) => encode((value + 0.12) * wall[k] * (seam ? 0.6 : 1)));
        } else if (x > 190) {
          const mix = (Math.floor((x - 191) / 8) + 0.5) / 17, ends = [[0.9, 0.2, 0.16], [0.2, 0.78, 0.3]].map((end) => end.map((value) => (linear ? srgbToLin(value) : value)));
          color = ends[0].map((value, k) => encode(U.lerp(value, ends[1][k], Math.min(1, mix))));
        } else color = [0.051, 0.078, 0.075];
        image.data.set([...color.map((value) => value * 255), 255], at);
      }
      return image;
    },
    draw(ctx, S, P, W, H, I) {
      const mouse = I?.mouse, gap = mouse?.inside && mouse.x < 380 ? U.clamp(Math.abs(mouse.x - 190) * 0.5, 4, 70) : P.sep * (0.55 + 0.45 * Math.cos(S.t * 0.8)) * 0.5;
      const key = `${P.power}|${Math.round(gap * 2)}`, middle = [srgbToLin(0.5), 0.5].map((value) => Math.round(value * 0.9278 * 100));
      if (this._key !== key) { this._key = key; this._images = [this.build(P, false, gap), this.build(P, true, gap)]; }
      const canvas = (this._canvas ||= Object.assign(document.createElement('canvas'), { width: 320, height: 65 }));
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'add and mix the stored colors', good: false, verdict: `middle of the blend: ${middle[0]}% light`, caption: 'the blend turns to mud in the middle and the lamps burn out where they meet' },
        { label: 'decode to light, work, encode again', good: true, verdict: `middle of the blend: ${middle[1]}% light`, caption: 'light adds up the way it does in a real room' },
      ], (c, w, h, i) => {
        canvas.getContext('2d').putImageData(this._images[i], 0, 0);
        U.blit(c, canvas, 0, 28, w, h - 40);
      });
    },
  });

  // ---------- Occlusion culling (top-down, a 1D depth buffer) ----------
  define('occlusion-culling', {
    h: 400, hint: 'A town from above, with the camera at the bottom. Green lamps are visible, red ones are drawn for nothing and gray ones are skipped.',
    params: [{ k: 'bins', label: 'Depth buffer width', min: 4, max: 256, step: 4, v: 32, unit: ' px' }, { k: 'n', label: 'Lamps', min: 40, max: 300, step: 10, v: 140 }, { k: 'show', label: 'Show depth buffer', type: 'bool', v: true }],
    init: () => ({ t: 0 }), update(S, dt) { S.t += dt; },
    world(n) {
      if (this._w && this._w.n === n) return this._w; const rnd = U.rng(11), B = [];
      for (let gx = 0; gx < 7; gx++) for (let gy = 0; gy < 2; gy++) if (rnd() < 0.75) B.push([44 + gx * 82 + rnd() * 10, 26 + gy * 48 + rnd() * 8, 40 + rnd() * 20, 20 + rnd() * 8]);
      const O = []; while (O.length < n) { const p = [12 + rnd() * 616, 10 + rnd() * 116, 3]; if (!B.some(([x, y, w, h]) => p[0] > x - 7 && p[0] < x + w + 7 && p[1] > y - 7 && p[1] < y + h + 7)) O.push(p); }
      return (this._w = { n, B, O });
    },
    ray(B, ox, oy, a) { let best = 400; const dx = Math.cos(a), dy = Math.sin(a);
      B.forEach(([x, y, w, h]) => { let t0 = -1e9, t1 = 1e9; for (const [o, d, lo, hi] of [[ox, dx, x, x + w], [oy, dy, y, y + h]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return; continue; } let a1 = (lo - o) / d, a2 = (hi - o) / d; if (a1 > a2) [a1, a2] = [a2, a1]; t0 = Math.max(t0, a1); t1 = Math.min(t1, a2); } if (t1 >= t0 && t0 > 0) best = Math.min(best, t0); });
      return best; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); const wd = this.world(P.n), ox = 320 + Math.sin(S.t * 0.3) * 120, oy = 148, dir = -Math.PI / 2 + Math.sin(S.t * 0.45) * 0.5, fov = 1.1, R = 360;
      const FINE = 512, fine = new Float32Array(FINE); for (let k = 0; k < FINE; k++) fine[k] = this.ray(wd.B, ox, oy, dir - fov / 2 + ((k + 0.5) / FINE) * fov);
      const bins = P.bins, depth = new Float32Array(bins); for (let b = 0; b < bins; b++) { let m = 0; for (let k = Math.floor((b * FINE) / bins); k < Math.floor(((b + 1) * FINE) / bins); k++) m = Math.max(m, fine[k]); depth[b] = m; }
      const st = wd.O.map(([x, y, r]) => { const dx = x - ox, dy = y - oy, dist = Math.hypot(dx, dy); let a = Math.atan2(dy, dx) - dir; a = Math.atan2(Math.sin(a), Math.cos(a)); const half = Math.asin(Math.min(1, r / dist));
        const inF = Math.abs(a) - half < fov / 2 && dist < R; if (!inF) return { inF }; const u0 = (a - half + fov / 2) / fov, u1 = (a + half + fov / 2) / fov;
        let vis = false; for (let k = Math.max(0, Math.floor(u0 * FINE)); k <= Math.min(FINE - 1, Math.floor(u1 * FINE)); k++) if (dist - r < fine[k]) vis = true;
        let pass = false; for (let b = Math.max(0, Math.floor(u0 * bins)); b <= Math.min(bins - 1, Math.floor(u1 * bins)); b++) if (dist - r < depth[b]) pass = true;
        return { inF, vis, pass }; });
      const inF = st.filter((s) => s.inF), vis = inF.filter((s) => s.vis).length, drawnB = inF.filter((s) => s.pass).length, wasteA = inF.length - vis, wasteB = drawnB - inF.filter((s) => s.pass && s.vis).length, wrong = inF.filter((s) => s.vis && !s.pass).length;
      U.lanes(ctx, H, [
        { label: 'draw everything in view', good: false, verdict: `${inF.length} drawn, ${wasteA} hidden`, caption: 'lamps behind the houses cost as much as the visible ones' },
        { label: 'also test against the nearest walls', good: true, verdict: wrong ? `${wrong} visible lamps lost` : `${drawnB} drawn, ${wasteB} hidden`, verdictGood: !wrong, caption: `a depth buffer only ${bins} pixels wide; a smaller one skips less but never skips something visible` },
      ], (ctx, w, h, i) => {
        const top = 28;
        U.field(ctx, 0, top, w, h - 40, { kind: 'grass', seed: 8 });
        ctx.save(); ctx.translate(0, top);
        const cone = (reach) => { ctx.beginPath(); ctx.moveTo(ox, oy); for (let k = 0; k <= 64; k++) { const at = k / 64, angle = dir - fov / 2 + at * fov, d = reach(Math.min(bins - 1, Math.floor(at * bins))); ctx.lineTo(ox + Math.cos(angle) * d, oy + Math.sin(angle) * d); } ctx.fill(); };
        ctx.fillStyle = `${C.yellow}33`; cone(() => R);
        if (i === 1 && P.show) { ctx.fillStyle = '#6fd3cf55'; cone((bin) => Math.min(depth[bin], R)); }
        wd.B.forEach(([x, y, bw, bh]) => { ctx.fillStyle = '#00000033'; ctx.fillRect(x + 4, y + 4, bw, bh); ctx.fillStyle = '#8a4f3d'; ctx.fillRect(x, y, bw, bh); ctx.fillStyle = '#c9785a'; ctx.fillRect(x, y, bw, bh / 2); ctx.fillStyle = '#e09a78'; ctx.fillRect(x, y + bh / 2 - 1, bw, 2); });
        wd.O.forEach(([x, y], k) => {
          const lamp = st[k], drawn = lamp.inF && (i === 0 || lamp.pass);
          ctx.fillStyle = drawn ? '#1b2226' : '#4c7a48'; ctx.fillRect(Math.round(x) - 4, Math.round(y) - 4, 8, 8);
          if (drawn) { ctx.fillStyle = lamp.vis ? '#d8f58a' : C.bad; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6); }
        });
        U.hero(ctx, ox, oy + 6, { h: 24, color: C.info, face: Math.cos(dir) < 0 ? -1 : 1 });
        ctx.restore();
      });
    },
  });

  // ---------- Upscaling: bilinear, spatial, temporal ----------
  const NW = 640, NH = 126, BALL_Y = 66;
  const linear = (hex) => [1, 3, 5].map((at) => srgbToLin(parseInt(hex.slice(at, at + 2), 16) / 255));
  const VIEW = { sky: Array.from({ length: 10 }, (_, k) => linear(U.mix('#2f6f7c', '#f3d9a6', k / 9))), hill: linear('#3f7a6e'), grass: linear('#8fae5a'), wire: linear('#1b2b33'), ball: linear('#ff7d66'), shine: linear('#ffe0c4') };
  // Evening landscape with thin cables and lattice towers, in native pixels. Writes linear RGB into out[o..o+2].
  function shade(x, y, pan, ball, out, o) {
    const u = x + pan, span = ((u % 160) + 160) % 160, from = span > 80 ? span - 160 : span, cable = 20 + 26 * (1 - ((span - 80) / 80) ** 2), ridge = 88 - 9 * Math.sin(u * 0.0196) - 4 * Math.sin(u * 0.0589);
    const tower = Math.abs(from), lattice = tower < 9 && y > 14 && (tower > 7.8 || (((from + y) % 14) + 14) % 14 < 1.3 || (((from - y) % 14) + 14) % 14 < 1.3);
    const bx = x - ball, by = y - BALL_Y, inside = bx * bx + by * by < 196;
    const color = inside ? (by < -4 && by > -8 && Math.abs(bx + 4) < 4 ? VIEW.shine : VIEW.ball) : y > 112 ? VIEW.grass : lattice || Math.abs(y - cable) < 0.6 || Math.abs(y - cable - 12) < 0.6 ? VIEW.wire : y > ridge ? VIEW.hill : VIEW.sky[Math.min(9, Math.floor(y / 10))];
    out[o] = color[0]; out[o + 1] = color[1]; out[o + 2] = color[2];
  }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  define('upscaling', {
    h: 500, hint: 'All three start from the same small picture. Watch the cables: stretched, they break into dashes, and sharpening only makes the dashes crisper. The last one adds up many frames, each shifted by part of a pixel, so the cables are whole again. That is the idea behind DLSS, FSR 2 and TSR. Switch off "Forget what was hidden" and the ball drags old pixels behind it.',
    params: [{ k: 'scale', label: 'Render scale', min: 0.33, max: 1, step: 0.01, v: 0.5 }, { k: 'sharp', label: 'Spatial sharpening', min: 0, max: 2, step: 0.05, v: 1 }, { k: 'speed', label: 'Camera pan', min: 0, max: 120, step: 5, v: 20, unit: ' px/s' }, { k: 'ball', label: 'Moving ball', type: 'bool', v: true }, { k: 'clamp', label: 'Forget what was hidden', type: 'bool', v: true }],
    init: () => ({ t: 0, pan: 0, ball: 300, frame: 0, hist: null, err: [null, null], low: null }),
    update(S, dt, P) {
      S.acc = (S.acc || 0) + dt; if (S.img && S.acc < 1 / 30) return; dt = Math.min(S.acc, 1 / 20); S.acc = 0; // heavy per-pixel work: 30 updates a second
      S.t += dt; const pPan = S.pan, pBall = S.ball; S.pan += P.speed * dt; S.ball = P.ball ? 300 + 220 * Math.sin(S.t * 0.9) : -100;
      const s = P.scale, lw = Math.max(2, Math.round(NW * s)), lh = Math.max(2, Math.round(NH * s)), f = S.frame++, jx = halton((f % 16) + 1, 2) - 0.5, jy = halton((f % 16) + 1, 3) - 0.5;
      // top lane: unjittered low-res
      const lo = new Float32Array(lw * lh * 3), lj = new Float32Array(lw * lh * 3);
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { const o = (y * lw + x) * 3; shade((x + 0.5) / s, (y + 0.5) / s, S.pan, S.ball, lo, o); shade((x + 0.5 + jx) / s, (y + 0.5 + jy) / s, S.pan, S.ball, lj, o); }
      const up = new Float32Array(NW * NH * 3);
      for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const fx = U.clamp((x + 0.5) * s - 0.5, 0, lw - 1), fy = U.clamp((y + 0.5) * s - 0.5, 0, lh - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(lw - 1, x0 + 1), y1 = Math.min(lh - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
        for (let c = 0; c < 3; c++) { const v00 = lo[(y0 * lw + x0) * 3 + c], v10 = lo[(y0 * lw + x1) * 3 + c], v01 = lo[(y1 * lw + x0) * 3 + c], v11 = lo[(y1 * lw + x1) * 3 + c]; up[(y * NW + x) * 3 + c] = (v00 * (1 - ax) + v10 * ax) * (1 - ay) + (v01 * (1 - ax) + v11 * ax) * ay; } }
      // middle lane: contrast-adaptive sharpen of the stretched image, clamped to the local range so it cannot ring
      const sp = new Float32Array(NW * NH * 3);
      for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) for (let c = 0; c < 3; c++) {
        const o = (y * NW + x) * 3 + c, v = up[o], n = up[(Math.max(0, y - 1) * NW + x) * 3 + c], so = up[(Math.min(NH - 1, y + 1) * NW + x) * 3 + c], w = up[(y * NW + Math.max(0, x - 1)) * 3 + c], e = up[(y * NW + Math.min(NW - 1, x + 1)) * 3 + c];
        const mn = Math.min(v, n, so, w, e), mx = Math.max(v, n, so, w, e), amt = P.sharp * (1 - (mx - mn)) * 0.5 / Math.max(0.35, s * 1.4);
        sp[o] = U.clamp(v + amt * (4 * v - n - so - w - e), mn, mx); }
      // bottom lane: temporal accumulation
      const prev = S.hist && S.hist.s === s ? S.hist.d : null, hist = new Float32Array(NW * NH * 3), dPan = S.pan - pPan, dBall = S.ball - pBall;
      for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
        const o = (y * NW + x) * 3, lx = Math.min(lw - 1, Math.floor((x + 0.5) * s - jx)), ly = Math.min(lh - 1, Math.floor((y + 0.5) * s - jy));
        const sx = (Math.max(0, lx) + 0.5 + jx) / s - (x + 0.5), sy = (Math.max(0, ly) + 0.5 + jy) / s - (y + 0.5), wgt = Math.exp(-(sx * sx + sy * sy) / 0.35), li = (Math.max(0, ly) * lw + Math.max(0, lx)) * 3;
        const onBall = (x + 0.5 - S.ball) ** 2 + (y + 0.5 - BALL_Y) ** 2 < 196, px = x + (onBall ? -dBall : dPan);
        // where the ball was a moment ago, the old picture shows the ball and not what is behind it
        const hidden = P.clamp && !onBall && (px + 0.5 - pBall) ** 2 + (y + 0.5 - BALL_Y) ** 2 < 240;
        if (!prev || hidden || px < 1 || px >= NW - 3) { hist[o] = lj[li]; hist[o + 1] = lj[li + 1]; hist[o + 2] = lj[li + 2]; continue; }
        const x0 = Math.floor(px), a = px - x0, k0 = (y * NW + x0) * 3, k1 = k0 + 3;
        // The old picture is read with a cubic curve, because a straight blend would blur it a little more on every frame.
        // A new sample counts more the closer it fell to the middle of this pixel.
        for (let c = 0; c < 3; c++) {
          const A = prev[k0 - 3 + c], B = prev[k0 + c], D = prev[k1 + c], E = prev[k1 + 3 + c];
          const hv = U.clamp(B + 0.5 * a * (D - A + a * (2 * A - 5 * B + 4 * D - E + a * (3 * (B - D) + E - A))), Math.min(B, D), Math.max(B, D));
          hist[o + c] = hv + (lj[li + c] - hv) * (0.02 + 0.25 * wgt * wgt); }
      }
      S.hist = { s, d: hist }; S.img = [up, sp, hist]; S.lw = lw; S.lh = lh;
      if (f % 10 === 0) { const ref = new Float32Array(NW * NH * 3), tmp = new Float32Array(3);
        for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { const o = (y * NW + x) * 3; for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { shade(x + ox, y + oy, S.pan, S.ball, tmp, 0); ref[o] += tmp[0] / 4; ref[o + 1] += tmp[1] / 4; ref[o + 2] += tmp[2] / 4; } }
        S.err = S.img.map((im) => { let e = 0; for (let k = 0; k < im.length; k++) e += Math.abs(linToSrgb(im[k]) - linToSrgb(ref[k])); return (e / im.length) * 100; }); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); if (!S.img) return; const pct = Math.round((S.lw * S.lh * 100) / (NW * NH)), e = S.err, spOk = e[0] != null && e[1] < e[0], tOk = e[0] != null && e[2] < Math.min(e[0], e[1]);
      const c = (this._c ||= document.createElement('canvas')); c.width = NW; c.height = NH; const id = (this._id ||= new ImageData(NW, NH));
      const error = (value) => (value == null ? '' : `error ${value.toFixed(1)}`);
      U.lanes(ctx, H, [
        { label: `${pct}% of the pixels, stretched`, good: false, verdict: error(e[0]), caption: 'thin cables break up, because the small image never saw them' },
        { label: 'stretched, then sharpened', good: null, verdict: error(e[1]), verdictGood: spOk, caption: P.sharp > 1.4 ? 'too much sharpening brings halos and stair steps' : 'edges look crisper, but what was lost stays lost' },
        { label: 'many shifted frames added up', good: true, verdict: error(e[2]), verdictGood: tOk, caption: P.clamp ? 'old pixels are thrown away where the ball has just uncovered something' : 'old pixels are never thrown away, so the ball leaves a ghost behind it' },
      ], (ctx, w, h, i) => {
        const im = S.img[i]; for (let k = 0, o = 0; k < im.length; k += 3, o += 4) { id.data[o] = linToSrgb(im[k]) * 255; id.data[o + 1] = linToSrgb(im[k + 1]) * 255; id.data[o + 2] = linToSrgb(im[k + 2]) * 255; id.data[o + 3] = 255; }
        c.getContext('2d').putImageData(id, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(c, 0, 28); ctx.imageSmoothingEnabled = true;
      });
    },
  });

  // ---------- Render scale and dynamic resolution ----------
  // GPU cost model: fixed part + per-pixel part × scale². The scene load follows a scripted calm → fight → calm loop.
  define('render-scale', {
    h: 480, fidelity: 'model', modelNote: 'The GPU times are a model: 1.4 ms that never changes, and the rest grows with the number of pixels. The three ways to choose the scale run as written.', hint: 'Left: what the player sees. Right: GPU time per frame, with the budget as a dashed line and the render scale as the yellow line. A heavy fight starts and ends. The GPU timer reports two frames late, as real ones do.',
    params: [{ k: 'hz', label: 'Target', type: 'select', options: ['72 Hz (13.9 ms)', '90 Hz (11.1 ms)', '120 Hz (8.3 ms)'], v: '90 Hz (11.1 ms)' },
      { k: 'peak', label: 'Heavy scene at native', min: 8, max: 30, step: 0.5, v: 17, unit: ' ms' },
      { k: 'minScale', label: 'Minimum scale', min: 0.4, max: 1, step: 0.05, v: 0.6 },
      { k: 'band', label: 'Hysteresis band', min: 0, max: 0.3, step: 0.01, v: 0.2 }],
    init: () => ({ f: 0, acc: 0, rnd: U.rng(11), L: [0, 1, 2].map(() => ({ scale: 1, hist: [], q: [], flips: 0, dir: 0 })) }),
    update(S, dt, P) {
      S.acc += dt; const budget = 1000 / parseInt(P.hz, 10);
      while (S.acc > 1 / 60) { S.acc -= 1 / 60; const f = S.f++, ph = (f % 420) / 420;
        const heavy = U.clamp(Math.min((ph - 0.3) / 0.08, (0.72 - ph) / 0.08), 0, 1), load = (P.peak * 0.45 + (P.peak - P.peak * 0.45) * heavy * heavy * (3 - 2 * heavy)), n = 1 + (S.rnd() - 0.5) * 0.14;
        S.L.forEach((L, i) => {
          const fixed = 1.4, gpu = fixed + (load - fixed) * L.scale * L.scale * n; L.q.push(gpu); const seen = L.q.length > 2 ? L.q.shift() : gpu;
          const before = L.scale;
          if (i === 1) L.scale = U.clamp(L.scale * budget / seen, P.minScale, 1);       // naive: linear ratio, aims at 100 %, no smoothing
          else if (i === 2) { let want = L.scale; const hi = 0.95, lo = 0.95 - Math.max(0.01, P.band);
            if (seen > budget * hi) want = L.scale * Math.sqrt((budget * 0.9) / seen); else if (seen < budget * lo) want = Math.min(1, L.scale + 0.01);
            L.scale = U.clamp(want < L.scale ? want : L.scale + (want - L.scale) * 0.25, P.minScale, 1); } // drop at once, rise smoothly
          const d = Math.sign(Math.round((L.scale - before) * 200)); if (d && L.dir && d !== L.dir) L.flips++; if (d) L.dir = d;
          L.hist.push({ gpu, scale: L.scale, miss: gpu > budget, flip: false }); if (L.hist.length > 240) { L.hist.shift(); }
        });
      }
    },
    draw(ctx, S, P, W, H) {
      const budget = 1000 / parseInt(P.hz, 10), limit = Math.max(budget * 1.5, P.peak * 1.05), full = (this._full ||= document.createElement('canvas')), small = (this._small ||= document.createElement('canvas'));
      const stat = S.L.map((lane) => {
        let turns = 0, last = 0;
        lane.hist.forEach((frame, k) => { const move = k ? Math.sign(Math.round((frame.scale - lane.hist[k - 1].scale) * 200)) : 0; if (move && last && move !== last) turns++; if (move) last = move; });
        return { missed: lane.hist.filter((frame) => frame.miss).length, turns };
      });
      const verdict = ({ missed, turns }) => (missed ? `${missed} late frames` : 'always on time') + (turns > 10 ? ', size keeps pumping' : '');
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'always full resolution', good: false, verdict: verdict(stat[0]), verdictGood: !stat[0].missed, caption: 'sharp until the fight starts, then every frame is late' },
        { label: 'scale by budget ÷ time', good: false, verdict: verdict(stat[1]), verdictGood: !stat[1].missed && stat[1].turns <= 10, caption: 'cost follows the area and the timer is late, so it overshoots up and down' },
        { label: 'square root, 10% spare, slow to grow', good: true, verdict: verdict(stat[2]), verdictGood: stat[2].missed <= 5 && stat[2].turns <= 10, caption: 'it drops at once when late and creeps back up' },
      ], (c, w, h, i) => {
        const lane = S.L[i], view = 230, tall = h - 40, left = view + 14, room = w - left - 12, base = h - 14, step = room / 240;
        full.width = view; full.height = tall;
        const pen = full.getContext('2d'), time = S.f / 60, ground = tall - 24, fight = U.clamp(Math.min(((S.f % 420) / 420 - 0.3) / 0.08, (0.72 - (S.f % 420) / 420) / 0.08), 0, 1);
        U.world(pen, 0, 0, view, tall, { theme: 'city', line: ground, ground: true });
        U.hero(pen, 60, ground, { h: 32, color: C.info, run: fight ? time * 12 : undefined });
        if (fight) { U.hero(pen, 160 + (1 - fight) * 90, ground, { h: 52, kind: 'brute', color: C.pink, face: -1 }); U.glow(pen, 106, ground - 30, 44, C.accent, fight * (0.6 + 0.3 * Math.sin(time * 14))); U.burst(pen, 106, ground - 30, 14 + 5 * Math.sin(time * 14), C.yellow); }
        // the scene is pixel art with pixels two wide, so half the view is its full resolution
        small.width = Math.round((view / 2) * lane.scale); small.height = Math.round((tall / 2) * lane.scale);
        small.getContext('2d').drawImage(full, 0, 0, small.width, small.height);
        if (lane.scale > 0.99) U.blit(c, full, 0, 28, view, tall); else c.drawImage(small, 0, 28, view, tall);
        lane.hist.forEach((frame, k) => { const height = (Math.min(frame.gpu, limit) / limit) * (base - 40); c.fillStyle = frame.miss ? C.bad : '#3f5a58'; c.fillRect(left + k * step, base - height, Math.ceil(step), height); });
        const line = base - (budget / limit) * (base - 40);
        c.fillStyle = C.ink; for (let x = left; x < w - 12; x += 8) c.fillRect(x, line, 4, 1);
        U.curve(c, lane.hist.filter((_, k) => k % 3 === 0).map((frame, k) => [left + k * 3 * step, base - frame.scale * (base - 40)]), C.yellow, 2);
        U.tag(c, w - 14, line - 1, `${budget.toFixed(1)} ms`, C.ink, 'right');
      });
    },
  });
})();
