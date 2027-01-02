// Production demos: profiling, shader compile hitches, async loading, GC hitches, ability systems, save games
(() => {
  const { define, U } = window.Demo; const { C } = U;
  // Frame-time graph: one column per frame, dashed 16.7 ms budget.
  function frameGraph(ctx, x, y, w, h, list, { max = 60, n = 120 } = {}) {
    const base = y + h, Y = (ms) => Math.round((base - Math.min(1, ms / max) * h) / 2) * 2, bw = w / n;
    ctx.fillStyle = C.line; ctx.fillRect(x, base, w, 2);
    list.slice(-n).forEach((f, k) => {
      const ms = f.ms ?? f;
      ctx.fillStyle = f.color || (ms > 33 ? C.bad : ms > 17.5 ? C.accent : C.good);
      ctx.globalAlpha = ms > 17.5 || f.color ? 1 : 0.65;
      ctx.fillRect(x + k * bw, Y(ms), Math.max(1.6, bw - 0.5), base - Y(ms));
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.ink; for (let dash = 0; dash < w; dash += 8) ctx.fillRect(x + dash, Y(16.7), 4, 1);
    U.text(ctx, '16.7 ms', x + w, Y(16.7) - 5, C.ink, 10, 'right');
  }
  const worst = (L) => Math.round(Math.max(0, ...L.slice(-120).map((f) => f.ms ?? f)));

  // ---------- Profiling and instrumentation ----------
  const SYS = [['AI', C.violet, 3.2], ['Physics', C.blue, 2.4], ['Animation', C.teal, 2.8], ['UI', C.pink, 0.9], ['Spawning', C.yellow, 0.6]];
  define('profiling-instrumentation', {
    h: 400, fidelity: 'model',
    modelNote: 'Synthesizes per-system frame times, vsync quantization, and editor overhead to show why instrumented zones beat a single tick timer; it does not profile your browser or hardware.',
    hint: 'The same game measured twice. Every two seconds a few frames are slow, and the boxes hold the slow one for a moment. At the top you only see that the frame was long. Below, the AI box grows. An editor build and vsync both hide the real numbers, so try them too.',
    params: [{ k: 'build', label: 'Build', type: 'select', options: ['packaged (development)', 'editor (PIE)'], v: 'packaged (development)' }, { k: 'vsync', label: 'Vsync on during capture', type: 'bool', v: false },
      { k: 'spike', label: 'AI repath spike', min: 0, max: 20, step: 1, v: 9, unit: ' ms' }],
    init: () => ({ t: 0, acc: 0, f: [], last: null, k: 0 }),
    update(S, dt, P) {
      S.acc += dt; while (S.acc > 1 / 30) { S.acc -= 1 / 30; S.k++;
        const parts = SYS.map(([n, c, ms], i) => ({ n, c, ms: ms * (0.85 + 0.3 * U.hash(S.k, i, 3)) })); const sp = S.k % 70 < 3; if (sp) parts[0] = { ...parts[0], ms: parts[0].ms + P.spike, n: 'AI › Repath' };
        const editor = P.build.startsWith('editor') ? 6 + 4 * U.hash(S.k, 9) : 0, game = parts.reduce((a, p) => a + p.ms, 0), total = game + editor + 1.5;
        S.last = { parts, editor, game, total, sp, ms: P.vsync ? Math.ceil(total / 16.7) * 16.7 : total }; S.f.push(S.last); if (S.f.length > 200) S.f.shift(); if (sp) { S.spikeAt = S.k; S.worst = S.last; } }
      S.t += dt;
    },
    draw(ctx, S, P, W, H) {
      // a slow frame is over in a few hundredths of a second, so the boxes hold it for one second
      const last = P.spike && S.k - S.spikeAt < 30 ? S.worst : S.last, editor = P.build.startsWith('editor');
      const warn = editor ? 'editor overhead is part of every frame ✗' : P.vsync ? 'vsync rounds every frame up to 16.7/33 ms ✗' : null;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'one big box', good: false, verdict: 'why is it slow?', caption: warn || 'you can see that a frame is slow (red), but not why' },
        { label: 'one box per system', good: !warn, verdict: warn || (P.spike ? `the AI took ${P.spike} ms more` : 'no slow frames'), verdictGood: !warn, caption: warn ? 'fix the capture setup before trusting any number' : 'the slow frame (violet) has a name, so you know what to fix' },
      ], (ctx, w, h, i) => {
        const scene = 330, ground = h - 36;
        U.world(ctx, 0, 0, scene, h, { theme: 'lab', line: ground, ground: true, seed: 2 });
        if (!last) return;
        const hot = last.sp, scale = 5.2;
        if (!i) {
          const total = last.game + last.editor, size = 34 + total * 3;
          U.shadow(ctx, 190, ground, 0, size);
          ctx.fillStyle = U.mix(C.line, C.bg, 0.4); ctx.fillRect(190 - size / 2, ground - size * 0.9, size, size * 0.9);
          U.shape(ctx, 190 - size / 2, ground - size * 0.9, size, size * 0.9, hot ? U.mix(C.bad, C.bg, 0.35) : C.line, hot ? C.bad : C.mute);
          U.text(ctx, '?', 190, ground - size * 0.45 + 12, C.ink, 32, 'center', U.MONO);
          U.text(ctx, `Tick ${total.toFixed(1)} ms`, 190, ground - size * 0.9 - 8, C.ink, 11, 'center');
          U.hero(ctx, 62, ground, { h: 36, color: C.info, hurt: hot }); U.text(ctx, hot ? '!?' : '…', 62, ground - 44, hot ? C.bad : C.ink, 16, 'center', U.MONO);
        } else last.parts.forEach((part, k) => {
          const x = 44 + k * 60, tall = Math.max(8, part.ms * scale), blame = part.n.includes('›'), shown = blame ? C.bad : part.c;
          for (let y = 0; y < tall; y += 6) { ctx.fillStyle = U.mix(shown, C.bg, 0.35); ctx.fillRect(x - 20, ground - y - 6, 40, 6); ctx.fillStyle = shown; ctx.fillRect(x - 20, ground - y - 6, 39, 5); }
          U.hero(ctx, x, ground - Math.ceil(tall / 6) * 6, { h: 26, color: part.c, run: S.t * 12 + k, hurt: blame });
          U.text(ctx, SYS[k][0], x, h - 24, C.ink, 10, 'center');
          U.text(ctx, part.ms.toFixed(1), x, ground - Math.ceil(tall / 6) * 6 - 31, blame ? C.bad : C.ink, 10.5, 'center');
        });
        frameGraph(ctx, scene + 18, 50, w - scene - 34, h - 88, S.f.map((f) => ({ ms: f.ms, color: f.sp ? (i ? C.violet : C.accent) : null })), { max: 42, n: 90 });
        U.text(ctx, i ? 'violet: frames where AI repaths' : 'red: slow frames, no name', scene + 18, h - 25, i ? C.violet : C.accent, 10);
      });
    },
  });

  // ---------- Shader compilation hitches ----------
  const EVENTS = [[0.45, 'explosion', C.accent], [3.6, 'new biome', C.teal], [6.2, 'boss laser', C.bad], [8.8, 'rain VFX', C.blue], [11.2, 'muzzle flash', C.yellow]];
  define('shader-compilation-hitches', {
    h: 420, fidelity: 'model',
    modelNote: 'Models on-demand pipeline compile stalls against loading-screen prewarming with synthetic frame-time spikes; no real GPU shaders are compiled.',
    hint: 'Both rows play the same seconds. At the top, each new effect freezes the game while its shader is built: those are the tall lines in the graph. Below, the loading screen is longer and the game never stops. Let some shaders be missing and the freezes come back.',
    params: [{ k: 'cost', label: 'Compile cost per new state', min: 20, max: 400, step: 20, v: 160, unit: ' ms' }, { k: 'n', label: 'New states per moment', min: 1, max: 6, step: 1, v: 2 },
      { k: 'miss', label: 'Bottom: states missing from cache', min: 0, max: 50, step: 10, v: 0, unit: ' %' }],
    init: () => ({ t: -2.4, f: [[], []], ev: [[], []], st: [0, 0], freeze: [0, 0], fx: [[], []] }),
    update(S, dt, P) {
      S.t += dt; if (S.t > 13.2) Object.assign(S, this.init());
      [0, 1].forEach((i) => {
        if (S.t < (i ? -0.15 : -1.9)) return;
        let ms = 15.2 + 1.4 * U.hash(Math.floor(S.t * 60), i);
        EVENTS.forEach(([at, name, col], k) => {
          if (S.t >= at && S.t - dt < at) {
            const miss = i ? Math.round((P.n * P.miss) / 100) : P.n;
            const pos = [[230, 144], [180, 120], [278, 126], [180, 74], [136, 152]][k] || [180, 130];
            U.fx.add(S.fx[i], pos[0], pos[1], 16, { speed: 150, spread: 6.2, life: 0.65, color: col, r: 2.5 });
            if (miss) {
              const hitch = miss * P.cost;
              ms += hitch;
              S.freeze[i] = Math.min(0.55, hitch / 1000);
              S.ev[i].push({ t: S.t, name, ms: Math.round(ms), col });
            }
          }
        });
        if (S.freeze[i] > 0) S.freeze[i] = Math.max(0, S.freeze[i] - dt);
        else { S.st[i] += dt; U.fx.step(S.fx[i], dt); }
        S.f[i].push({ ms, color: ms > 33 ? C.bad : null });
        if (S.f[i].length > 220) S.f[i].shift();
      });
    },
    draw(ctx, S, P, W, H) {
      const slowest = S.f.map(worst), smooth = slowest[1] < 34;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'prepare each effect when it appears', good: false, verdict: `worst frame ${slowest[0]} ms`, caption: 'the first explosion stops the game while its shader is built' },
        { label: 'prepare everything while loading', good: smooth, verdict: `worst frame ${slowest[1]} ms`, verdictGood: smooth, caption: P.miss ? 'effects that were missed still stop the game' : 'the loading screen is a little longer and the game never stops' },
      ], (ctx, w, h, i) => {
        const scene = 360, ground = h - 42, loading = S.t < (i ? -0.15 : -1.9), frozen = S.freeze[i] > 0;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        if (loading) {
          const progress = U.clamp((S.t + 2.4) / (i ? 2.25 : 0.5), 0, 1);
          U.world(ctx, 0, 0, scene, h, { theme: 'space', line: h, seed: 4, sun: false });
          U.text(ctx, i ? 'compiling shaders' : 'loading', scene / 2, h / 2 - 12, C.ink, 13, 'center');
          for (let k = 0; k < 24; k++) { ctx.fillStyle = k / 24 < progress ? (i ? C.info : C.mute) : C.grid; ctx.fillRect(scene / 2 - 120 + k * 10, h / 2, 8, 12); }
          U.hero(ctx, scene / 2 - 120 + progress * 240, h / 2 - 2, { h: 22, run: S.t * 18 });
        } else {
          const play = S.st[i], since = EVENTS.map(([time]) => S.t - time), biome = since[1] > 0, storm = since[3] > 0;
          U.world(ctx, 0, 0, scene, h, { theme: biome ? 'desert' : 'city', line: ground, ground: true, camera: play * 90, seed: 5 });
          const hero = 110, boss = since[2] > -1.2 && since[2] < 1.6;
          if (boss) { const x = 300 + Math.max(0, -since[2]) * 60; U.hero(ctx, x, ground, { kind: 'brute', h: 64, color: C.violet, face: -1 }); if (since[2] > 0 && since[2] < 1.1) { const y = ground - 42; ctx.fillStyle = C.bad; ctx.fillRect(0, y - 5, x - 20, 10); ctx.fillStyle = C.ink; ctx.fillRect(0, y - 2, x - 20, 4); U.glow(ctx, x - 22, y, 34, C.bad, 0.9); } }
          if (since[0] > 0 && since[0] < 0.7) { U.glow(ctx, 230, ground - 24, 80, C.accent, 1 - since[0]); U.burst(ctx, 230, ground - 24, 20 + since[0] * 60, since[0] < 0.1 ? C.ink : C.accent, 12); }
          if (storm) { ctx.fillStyle = '#b7d3da'; for (let k = 0; k < 70; k++) { const y = (U.hash(k, 3) * h + play * 420) % h; ctx.fillRect((U.hash(k, 2) * (scene + 60) - y * 0.25), y, 2, 8); } }
          const ducking = since[2] > 0 && since[2] < 1.1;
          U.shadow(ctx, hero, ground);
          U.hero(ctx, hero, ground, { h: 36, sy: ducking ? 0.6 : 1, color: i ? C.good : C.accent, run: play * 18, lean: 0.12 });
          if (since[4] > -0.25 && since[4] < 1.55) {
            ctx.fillStyle = '#2d373d'; ctx.fillRect(hero + 8, ground - 19, 16, 6);
            ctx.fillStyle = '#aeb8b4'; ctx.fillRect(hero + 10, ground - 18, 14, 3);
            ctx.fillStyle = C.accent; ctx.fillRect(hero + 8, ground - 14, 4, 4);
          }
          if (since[4] > 0 && since[4] < 1.4) { const flash = Math.floor(play * 12) % 2 === 0; if (flash) U.burst(ctx, hero + 28, ground - 16, 12, C.yellow, 6); for (let k = 0; k < 4; k++) { ctx.fillStyle = C.yellow; ctx.fillRect(hero + 40 + ((play * 420 + k * 60) % 230), ground - 18, 10, 4); } }
          U.fx.draw(ctx, S.fx[i]);
          if (frozen) { ctx.globalAlpha = 0.45; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, scene, h); ctx.globalAlpha = 1; U.tag(ctx, scene / 2, h / 2 - 20, 'frozen: compiling', C.bad); }
        }
        ctx.restore();
        const left = scene + 16, width = w - left - 14;
        frameGraph(ctx, left, 54, width, h - 100, S.f[i], { max: Math.max(120, P.cost * P.n + 40), n: 220 });
        const event = S.ev[i][S.ev[i].length - 1];
        U.text(ctx, event ? `last hitch: ${event.name}, ${event.ms} ms` : 'ms per frame, no hitches', left, h - 27, event ? C.bad : C.mute, 10.5);
      });
    },
  });

  // ---------- Async asset loading ----------
  define('async-asset-loading', {
    tip: 'Tap along the corridor to set the preload marker and restart',
    h: 400, fidelity: 'model',
    modelNote: 'Models blocking versus prefetched streaming from a chosen storage bandwidth and arena size; no files are read from your drive.',
    hint: 'The player walks to a door, and behind it is a 300 MB arena. The only difference is when the loading starts.',
    params: [{ k: 'mb', label: 'Arena size', min: 50, max: 800, step: 50, v: 300, unit: ' MB' }, { k: 'disk', label: 'Storage speed', type: 'select', options: ['HDD 100 MB/s', 'SATA SSD 500 MB/s', 'NVMe 3000 MB/s'], v: 'SATA SSD 500 MB/s' },
      { k: 'ahead', label: 'Bottom: request ahead', min: 0, max: 400, step: 20, v: 260, unit: ' px' }],
    init: () => ({ t: 0, L: [{ x: 40, state: 'idle', p: 0, stall: 0, f: [] }, { x: 40, state: 'idle', p: 0, stall: 0, f: [] }] }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) Object.assign(S, this.init(), { ahead: U.clamp(470 - I.mouse.x, 0, 430), setting: P.ahead });
      if (S.setting !== P.ahead) S.ahead = null;
      const ahead = S.ahead ?? P.ahead;
      S.t += dt; const rate = parseInt(P.disk.split(' ').slice(-2)[0], 10), loadS = P.mb / rate, door = 470;
      S.L.forEach((l, i) => {
        if (l.x > 640) Object.assign(l, { x: 40, state: 'idle', p: 0, stall: 0 });
        let ms = 16 * (0.9 + 0.2 * U.hash(Math.floor(S.t * 60), i));
        if (l.stall > 0) { l.stall -= dt; if (l.stall <= 0) { l.state = 'loaded'; l.freeze = loadS * 1000; l.f.push(l.freeze); } return; }
        if (i === 0 && l.x >= door - 14 && l.state === 'idle') l.stall = loadS;
        if (i === 1 && l.x >= door - Math.max(6, ahead) && l.state === 'idle') l.state = 'loading';
        if (l.state === 'loading') { l.p += dt / loadS; ms += 0.6; if (l.p >= 1) l.state = 'loaded'; }
        const blocked = i === 1 && l.x >= door - 6 && l.state !== 'loaded'; if (!blocked) l.x += 90 * dt; l.waiting = blocked;
        l.f.push(ms); if (l.f.length > 240) l.f.shift(); });
    },
    draw(ctx, S, P, W, H) {
      const ahead = S.ahead ?? P.ahead;
      const slowest = [Math.max(worst(S.L[0].f), Math.round(S.L[0].freeze || 0)), worst(S.L[1].f)], rate = parseInt(P.disk.split(' ').slice(-2)[0], 10);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'load at the door', good: false, verdict: S.L[0].stall > 0 ? 'frozen' : `${slowest[0] > 100 ? `${(slowest[0] / 1000).toFixed(2)} s frozen` : `worst frame ${slowest[0]} ms`}`, caption: `${P.mb} MB at ${rate} MB/s must be read first, and the whole game waits` },
        { label: 'start loading on the way', good: true, verdict: S.L[1].waiting ? 'the door waits' : `worst frame ${slowest[1]} ms`, verdictGood: !S.L[1].waiting, caption: Math.max(0, ahead - 6) / 90 >= P.mb / rate ? 'the room can finish loading during the walk' : 'the door has to wait, but the game keeps running' },
      ], (ctx, w, h, i) => {
        const lane = S.L[i], ground = 138, door = 470, ready = lane.state === 'loaded', frozen = lane.stall > 0, time = frozen ? 0 : S.t;
        U.world(ctx, 0, 0, door, ground + 12, { theme: 'castle', line: ground, ground: true, seed: 3 });
        for (const x of [70, 230, 390]) U.torch(ctx, x, ground - 50, time + x);
        ctx.save(); ctx.translate(door, 0);
        if (ready) {
          U.world(ctx, 0, 0, w - door, ground + 12, { theme: 'cavern', line: ground, ground: true, seed: 2 });
          U.glow(ctx, 100, ground - 30, 60, C.bad, 0.5);
          U.hero(ctx, 100, ground, { kind: 'brute', h: 70, color: C.bad, face: -1, sy: 1 + Math.sin(S.t * 4) * 0.03 });
        } else {
          ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w - door, ground + 12);
          const blocks = 60, filled = lane.state === 'loading' ? lane.p * blocks : 0;
          for (let k = 0; k < blocks; k++) { ctx.fillStyle = k < filled ? C.info : C.grid; ctx.fillRect(14 + (k % 12) * 12, ground - 12 - Math.floor(k / 12) * 12, 10, 10); }
          U.text(ctx, lane.state === 'loading' ? `loading ${Math.round(lane.p * 100)}%` : 'arena: on disk', 85, 64, lane.state === 'loading' ? C.info : C.mute, 11, 'center');
        }
        ctx.restore();
        U.wall(ctx, door - 14, 30, 28, ground - 92);
        U.prop(ctx, ready && lane.x > door - 40 ? 'doorOpen' : 'door', door, ground, 62);
        if (i && ahead) { const x = door - ahead; ctx.fillStyle = C.info; for (let y = 40; y < ground; y += 8) ctx.fillRect(x - 1, y, 2, 4); U.tag(ctx, x, 54, 'start loading', C.info); }
        U.shadow(ctx, lane.x, ground);
        U.hero(ctx, lane.x, ground, { h: 36, color: i ? C.good : C.accent, run: lane.waiting || frozen ? null : S.t * 16 });
        if (frozen) { ctx.globalAlpha = 0.5; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, ground + 12); ctx.globalAlpha = 1; U.tag(ctx, door, 84, `game frozen: reading ${P.mb} MB`, C.bad); }
        frameGraph(ctx, 14, ground + 16, w - 28, h - ground - 37, lane.f, { max: 60, n: 240 });
      });
    },
  });

  // ---------- Garbage collection hitches ----------
  define('garbage-collection-hitches', {
    h: 420, fidelity: 'model',
    modelNote: 'A model with made-up times. Memory fills eight times faster than the sliders say, so that you do not have to wait. The stop takes 45 ms in both rows, because both have the same living objects to check, and the picture stays frozen longer than that so that you can see it.',
    hint: 'The blocks are memory filling up with leftovers. When it is full, the game stops to clean. Raise the garbage and the stops come more often. Raise the free memory and they come less often, but each one is just as long.',
    params: [{ k: 'kb', label: 'Top: garbage per frame', min: 5, max: 200, step: 5, v: 60, unit: ' KB' }, { k: 'heap', label: 'Free memory', min: 16, max: 256, step: 16, v: 64, unit: ' MB' },
      { k: 'inc', label: 'Bottom: incremental GC', type: 'bool', v: true }, { k: 'left', label: 'Bottom: garbage left per frame', min: 0, max: 40, step: 2, v: 2, unit: ' KB' }],
    init: () => ({ t: 0, L: [{ used: 8, f: [], h: [], gcs: 0, pause: 0, x: 0 }, { used: 8, f: [], h: [], gcs: 0, pause: 0, x: 0 }], acc: 0 }),
    update(S, dt, P) {
      S.acc += dt;
      while (S.acc > 1 / 60) {
        S.acc -= 1 / 60; S.t += 1 / 60;
        S.L.forEach((l, i) => {
          const kb = i ? P.left : P.kb;
          l.used += (kb / 1024) * 8;
          let ms = 13.8 + U.hash(Math.floor(S.t * 60), i) * 1.8;
          if (l.used >= P.heap) {
            l.gcs++;
            if (i && P.inc) { l.inc = 8; }
            else { ms += 45; l.used = 6; l.pause = 0.24; }
          }
          if (l.inc) { l.inc--; ms += 1.4; l.used = Math.max(6, l.used - P.heap / 8); }
          if (l.pause > 0) l.pause = Math.max(0, l.pause - 1 / 60);
          else l.x = (l.x + 1.9) % 140;
          l.f.push(ms); l.h.push(l.used);
          if (l.f.length > 220) { l.f.shift(); l.h.shift(); }
        });
      }
    },
    draw(ctx, S, P, W, H) {
      const slowest = S.L.map((lane) => worst(lane.f)), smooth = slowest[1] < 20;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'new objects every frame', good: false, verdict: `worst frame ${slowest[0]} ms`, caption: 'memory fills up fast, then everything stops while it is cleaned' },
        { label: 'reuse the same objects', good: smooth, verdict: `worst frame ${slowest[1]} ms`, verdictGood: smooth, caption: P.inc ? 'almost nothing to clean, and it is done in tiny pieces' : 'cleaning is rare, but each time still stops the game' },
      ], (ctx, w, h, i) => {
        const lane = S.L[i], scene = 420, ground = h - 42, frozen = lane.pause > 0, full = U.clamp(lane.used / P.heap, 0, 1);
        lane.run = (lane.run ?? 0) + (frozen || lane.seen === S.t ? 0 : S.t - (lane.seen ?? S.t)); lane.seen = S.t;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        U.world(ctx, 0, 0, scene, h, { theme: 'city', line: ground, ground: true, camera: lane.run * 114, seed: 2 });
        const cols = 8, rows = 12, size = 10, x0 = 300, count = Math.round(full * cols * rows);
        U.panel(ctx, x0 - 8, ground - rows * size - 8, cols * size + 14, rows * size + 8);
        for (let k = 0; k < cols * rows; k++) {
          const x = x0 + (k % cols) * size, y = ground - (Math.floor(k / cols) + 1) * size, on = k < count;
          ctx.fillStyle = !on ? C.bg2 : frozen ? C.ink : lane.inc && k >= count - 12 ? C.info : full > 0.78 ? C.bad : i ? C.good : C.accent;
          ctx.fillRect(x, y, size - 2, size - 2);
        }
        if (!frozen) for (let k = 0; k < (i ? 1 : 4); k++) { const u = (lane.run * 1.6 + k / 4) % 1; ctx.fillStyle = i ? C.good : C.accent; ctx.fillRect(U.lerp(130, x0, u), ground - 22 - Math.sin(u * Math.PI) * 70, 6, 6); }
        U.shadow(ctx, 110, ground); U.hero(ctx, 110, ground, { h: 40, color: i ? C.good : C.accent, run: lane.run * 18, hurt: frozen, lean: 0.1 });
        if (frozen) { ctx.globalAlpha = 0.5; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, scene, h); ctx.globalAlpha = 1; U.tag(ctx, 130, 70, 'cleaning memory', C.bad); }
        ctx.restore();
        frameGraph(ctx, scene + 16, 54, w - scene - 30, h - 92, lane.f, { max: 70, n: 180 });
      });
    },
  });

  // ---------- Ability systems ----------
  const ABS = [['Fireball', 20, 4, C.accent], ['Dash', 10, 2, C.info], ['Heal', 30, 8, C.good]];
  define('gameplay-ability-system', {
    tip: 'Tap an ability to cast it or tap the scene to apply silence',
    h: 420, fidelity: 'model',
    modelNote: 'Compares ad-hoc per-ability checks against a centralized state-and-cooldown gate on simulated button mashes to illustrate rule-drift bugs.',
    hint: 'A player presses every button while the brute stuns them now and then. A pink robot used something it should not.',
    params: [{ k: 'mash', label: 'Button presses per second', min: 1, max: 12, step: 1, v: 6 }, { k: 'stun', label: 'Stun / silence frequency', min: 0, max: 1, step: 0.1, v: 0.5 }],
    init: () => ({ t: 0, acc: 0, k: 0, L: [0, 1].map(() => ({ mana: 100, cd: [0, 0, 0], log: [], bad: [] })), stun: 0, sil: 0 }),
    update(S, dt, P, I) {
      S.t += dt; S.stun = Math.max(0, S.stun - dt); S.sil = Math.max(0, S.sil - dt); if (U.hash(Math.floor(S.t * 2), 77) < P.stun * 0.12 && !S.stun && !S.sil) { if (U.hash(Math.floor(S.t * 2), 78) < 0.5) S.stun = 1.5; else S.sil = 2; }
      S.L.forEach((l) => { l.mana = Math.min(100, l.mana + 8 * dt); l.cd = l.cd.map((c) => Math.max(0, c - dt)); l.log = l.log.filter((e) => S.t - e.t < 6); l.bad = l.bad.filter((t) => S.t - t < 10); });
      const tapped = I.mouse.clicked && I.mouse.x >= 456;
      if (I.mouse.clicked && !tapped) S.sil = 2;
      if (I.mouse.clicked) S.manualUntil = S.t + 2;
      if (tapped) S.acc = 1;
      else if (!(S.manualUntil > S.t)) S.acc += dt * P.mash;
      while (S.acc >= 1) { S.acc -= 1; const a = tapped ? U.clamp(Math.floor((I.mouse.x - 456) / 56), 0, 2) : Math.floor(U.hash(S.k++, 5) * 3), [name, cost, cd] = ABS[a];
        S.L.forEach((l, i) => { let ok, why = '';
          if (i) { ok = !S.stun && !(S.sil && a !== 1) && l.mana >= cost && !l.cd[a]; why = S.stun ? 'stunned' : S.sil && a !== 1 ? 'silenced' : l.mana < cost ? 'no mana' : l.cd[a] ? 'cooldown' : ''; }
          else { ok = a === 0 ? !S.stun && !S.sil && l.mana >= cost && !l.cd[a] : a === 1 ? l.mana >= cost && !l.cd[a] : !S.stun && !S.sil && l.mana >= cost; why = ok ? '' : 'blocked'; }
          const legal = !S.stun && !(S.sil && a !== 1) && l.mana >= cost && !l.cd[a];
          if (ok) { l.mana -= cost; l.cd[a] = cd; if (!legal) l.bad.push(S.t); } l.log.push({ t: S.t, name, ok, why, illegal: ok && !legal }); }); }
    },
    draw(ctx, S, P, W, H) {
      const illegal = S.L.map((lane) => lane.bad.length), icons = ['flask', 'bolt', 'heart'];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'each ability checks its own rules', good: false, verdict: `${illegal[0]} forbidden ${illegal[0] === 1 ? 'use' : 'uses'} in 10 s`, caption: 'someone forgot that dash must not work while stunned' },
        { label: 'one door for every ability', good: true, verdict: `${illegal[1]} forbidden uses`, caption: 'energy, waiting time and stuns are checked in one place' },
      ], (ctx, w, h, i) => {
        const lane = S.L[i], scene = 440, ground = h - 42, x0 = 120, cast = [...lane.log].reverse().find((e) => e.ok), age = cast ? S.t - cast.t : 9;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        U.world(ctx, 0, 0, scene, h, { theme: 'castle', line: ground, ground: true, seed: 5 });
        U.torch(ctx, 22, ground - 50, S.t);
        const dash = cast?.name === 'Dash' && age < 0.3 ? Math.sin((age / 0.3) * Math.PI) * 60 : 0;
        U.hero(ctx, 360, ground, { kind: 'brute', h: 52, color: C.violet, face: -1, flash: cast?.name === 'Fireball' && age > 0.3 && age < 0.38 });
        if (dash) for (let k = 1; k < 4; k++) U.hero(ctx, x0 + dash - k * 14, ground, { h: 36, color: C.info, alpha: 0.5 - k * 0.12, run: S.t * 20 });
        if (cast?.name === 'Heal' && age < 0.8) { U.glow(ctx, x0, ground - 20, 46, C.good, 0.8 * (1 - age)); for (let k = 0; k < 4; k++) { const y = ground - 12 - age * 50 - k * 8; ctx.fillStyle = C.good; ctx.fillRect(x0 - 24 + k * 15, y, 8, 3); ctx.fillRect(x0 - 21.5 + k * 15, y - 2.5, 3, 8); } }
        U.shadow(ctx, x0 + dash, ground); U.hero(ctx, x0 + dash, ground, { h: 36, color: cast?.illegal && age < 0.4 ? C.bad : C.info, hurt: S.stun > 0 });
        if (cast?.name === 'Fireball' && age < 0.34) { const x = U.lerp(x0 + 20, 342, age / 0.34); U.glow(ctx, x, ground - 20, 26, C.accent, 0.9); ctx.fillStyle = C.accent; ctx.fillRect(x - 7, ground - 27, 14, 14); ctx.fillStyle = C.yellow; ctx.fillRect(x - 3, ground - 23, 8, 8); }
        if (S.stun) for (let k = 0; k < 3; k++) { const a = S.t * 5 + k * 2.1; ctx.fillStyle = C.yellow; ctx.fillRect(x0 + Math.cos(a) * 18 - 2, ground - 44 + Math.sin(a) * 5, 5, 5); }
        if (cast?.illegal && age < 0.6) U.tag(ctx, x0 + dash, ground - 62, 'not allowed!', C.bad);
        else if (S.stun || S.sil) U.tag(ctx, x0, ground - 62, S.stun ? 'stunned' : 'silenced', S.stun ? C.yellow : C.violet);
        ctx.restore();

        ABS.forEach(([name, , cooldown, color], k) => {
          const x = scene + 22 + k * 56, ready = !lane.cd[k], locked = i && (S.stun || (S.sil && k !== 1)), just = cast?.name === name && age < 0.15;
          U.shape(ctx, x, 64 + (just ? 2 : 0), 44, 44, ready && !locked ? U.mix(color, C.bg, 0.65) : C.bg2, ready && !locked ? color : C.line);
          U.prop(ctx, icons[k], x + 22, 100 + (just ? 2 : 0), 28, { color: k ? undefined : C.accent, alpha: ready && !locked ? 1 : 0.35 });
          if (!ready) { ctx.globalAlpha = 0.75; ctx.fillStyle = C.bg; ctx.fillRect(x + 2, 66, 40, 40 * (lane.cd[k] / cooldown)); ctx.globalAlpha = 1; U.text(ctx, Math.ceil(lane.cd[k]), x + 22, 92, C.ink, 14, 'center', U.MONO); }
          U.text(ctx, name, x + 22, 124, C.mute, 10, 'center');
        });
      });
    },
  });

  // ---------- Save games ----------
  const CRASHES = { 'During write': 2.1, 'Before replacement': 3.7, 'After commit': 4.5, 'No crash': Infinity };
  define('save-games', {
    tip: 'Drag along the save timeline to inspect a checkpoint',
    h: 400, duration: 7, fidelity: 'model',
    modelNote: 'A deterministic timeline model of in-place overwrites versus temp-file atomic replacement and schema migration; it performs no real disk I/O.',
    hint: 'Choose when power fails. Scrub to reload and compare the last readable checkpoint. The model assumes an atomic replacement on one filesystem and a durable commit.',
    params: [
      { k: 'failure', label: 'Crash point', type: 'select', options: Object.keys(CRASHES), v: 'During write' },
      { k: 'patch', label: 'Reload with a new schema', type: 'bool', v: false },
      { k: 'migrate', label: 'Migration available', type: 'bool', v: true },
    ],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) { S.t = I.mouse.down ? U.clamp((I.mouse.x - 270) / 350, 0, 1) * 7 : (S.t + dt) % 7; },
    draw(ctx, S, P, W, H) {
      const cutoff = CRASHES[P.failure], time = Math.min(S.t, cutoff), crashed = S.t >= cutoff, reload = S.t >= 5, written = U.clamp((time - 1) / 2.4, 0, 1), committed = time >= 4;
      const lanes = [0, 1].map((i) => {
        const partial = !i && time >= 1 && written < 1, latest = i ? committed : written === 1, readable = !partial && (!P.patch || (i === 1 && P.migrate));
        return { partial, latest, readable, number: latest ? 13 : 12, outcome: partial ? 'save corrupted' : !readable ? 'schema mismatch' : `checkpoint ${latest ? 13 : 12}${P.patch ? ', migrated' : ''}` };
      });
      const phase = reload ? 'reload' : crashed ? 'power lost' : committed ? 'committed' : time >= 3.4 ? 'write complete' : time >= 1 ? 'writing' : 'playing';
      const mark = (lane) => (lane.readable ? ' ✓' : ' ✗');
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'overwrite slot.sav in place', good: false, verdict: `${reload ? 'loads' : 'if reloaded now'}: ${lanes[0].outcome}${mark(lanes[0])}`, verdictGood: lanes[0].readable, caption: 'between the first and the last byte, the only copy is half old and half new' },
        { label: 'write slot.tmp, then swap', good: true, verdict: `${reload ? 'loads' : 'if reloaded now'}: ${lanes[1].outcome}${mark(lanes[1])}`, verdictGood: lanes[1].readable, caption: P.patch && !P.migrate ? 'a complete file still needs a compatible reader' : 'the old checkpoint stays readable until the swap makes the new one current' },
      ], (ctx, w, h, i) => {
        const lane = lanes[i], scene = 250, ground = h - 42, dark = crashed && !reload;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        U.world(ctx, 0, 0, scene, h, { theme: 'night', line: ground, ground: true, seed: 6 });
        const broken = reload && !lane.readable, x = reload ? (lane.number === 13 ? 180 : 70) : Math.min(196, 70 + time * 40);
        [[70, 12], [180, 13]].forEach(([fx, number]) => { const lit = reload ? lane.readable && lane.number === number : number === 12 || time > 2.6; U.glow(ctx, fx, ground - 26, 34, C.good, lit ? 0.6 : 0); U.prop(ctx, 'flag', fx + 8, ground, 40, { color: lit ? C.good : C.line }); U.text(ctx, `${number}`, fx + 10, ground - 26, lit ? C.bg : C.ink, 12, 'center', U.MONO); });
        if (broken) { for (let k = 0; k < 60; k++) { ctx.fillStyle = [C.bad, C.violet, C.info, C.bg][k % 4]; ctx.fillRect(U.hash(k, Math.floor(S.t * 12)) * scene, 30 + U.hash(k, 4, Math.floor(S.t * 12)) * (h - 60), 34, 5); } U.tag(ctx, scene / 2, h / 2, lane.outcome, C.bad); }
        else U.hero(ctx, x, ground, { h: 34, color: C.info, run: !reload && !crashed && time > 0.1 && x < 196 ? S.t * 16 : null });
        if (dark) { ctx.globalAlpha = 0.88; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, scene, h); ctx.globalAlpha = 1; U.prop(ctx, 'bolt', scene / 2, h / 2 + 18, 46); U.text(ctx, 'power lost', scene / 2, h / 2 + 38, C.bad, 12, 'center'); }
        ctx.restore();

        const left = scene + 20, right = w - 20, X = (t) => left + (t / 7) * (right - left);
        ctx.fillStyle = C.grid; ctx.fillRect(left, 46, right - left, 4); ctx.fillStyle = C.ink; ctx.fillRect(left, 46, X(S.t) - left, 4);
        for (const [at, name] of [[1, 'write'], [3.4, 'flush'], [4, 'swap'], [5, 'load']]) if (i || name !== 'swap') { ctx.fillStyle = C.ink; ctx.fillRect(X(at) - 1, 42, 2, 12); U.text(ctx, name, X(at), 67, C.mute, 10, 'center'); }
        if (Number.isFinite(cutoff)) U.prop(ctx, 'bolt', X(cutoff), 56, 16);
        const file = (x0, name, color, note, share, under) => {
          U.panel(ctx, x0, 78, 150, 74);
          U.text(ctx, name, x0 + 10, 95, C.ink, 11);
          for (let k = 0; k < 24; k++) { ctx.fillStyle = k / 24 < share ? color : under; ctx.fillRect(x0 + 10 + (k % 12) * 11, 103 + Math.floor(k / 12) * 12, 9, 10); }
          U.text(ctx, note, x0 + 10, 143, lane.partial && !i ? C.bad : C.mute, 10.5);
        };
        if (!i) file(left, 'slot.sav', C.good, lane.partial ? 'half 12, half 13' : `checkpoint ${lane.number}`, written, C.blue);
        else {
          file(left, 'slot.sav', committed ? C.good : C.blue, `checkpoint ${lane.number}`, 1, C.grid);
          file(left + 178, 'slot.tmp', C.good, committed ? 'became slot.sav' : reload ? 'discarded' : written ? `${Math.round(written * 100)}% written` : 'empty', committed || reload ? 0 : written, C.grid);
          const swapping = time >= 4 && time < 4.6; U.text(ctx, '←', left + 164, 120, swapping ? C.good : C.line, 18, 'center');
        }
        U.text(ctx, phase, right, 168, crashed && !reload ? C.bad : C.accent, 12, 'right');
      });
    },
  });
})();
