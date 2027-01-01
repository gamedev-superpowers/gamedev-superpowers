// Demos for batch 2: height maps, client prediction, flow fields, data-oriented design, sound occlusion, voice limiting, adaptive music
(() => {
  const { define, U } = window.Demo; const { C } = U;

  // ---------- Height maps ----------
  define('height-maps', {
    h: 360, hint: 'The same mountain stored in two ways. The right side enlarges the piece marked in red, and the white dots are the real ground.',
    params: [{ k: 'maxH', label: 'Height range', min: 50, max: 2000, step: 50, v: 800, unit: ' m' }, { k: 'zoom', label: 'Slice zoom', min: 1, max: 16, step: 1, v: 4, unit: '×' },
      { k: 'sun', label: 'Sun', type: 'select', options: ['moving', 'low (grazing)', 'high'], v: 'moving' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    field() {
      if (this._f) return this._f; const GW = 220, GH = 132, f = new Float32Array(GW * GH);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let v = 0, a = 0.6, s = 1 / 90; for (let o = 0; o < 2; o++) { v += U.vnoise(x * s, y * s, 7 + o) * a; a *= 0.3; s *= 2.3; } f[y * GW + x] = v; }
      let lo = 1e9, hi = -1e9; f.forEach((v) => { lo = Math.min(lo, v); hi = Math.max(hi, v); }); for (let k = 0; k < f.length; k++) f[k] = (f[k] - lo) / (hi - lo);
      return (this._f = { f, GW, GH });
    },
    draw(ctx, S, P, W, H) {
      const { f, GW, GH } = this.field(), cell = 4000 / GW, ramp = [[0.3, [226, 205, 148]], [0.55, [143, 174, 90]], [0.75, [104, 138, 84]], [0.9, [140, 148, 146]], [2, [242, 245, 238]]];
      const azimuth = P.sun === 'moving' ? S.t * 0.35 : 0.8, elevation = P.sun.startsWith('low') ? 0.22 : P.sun === 'high' ? 1.1 : 0.45, sun = [Math.cos(elevation) * Math.cos(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.sin(azimuth)];
      const row = Math.round(GH / 2 + Math.sin(S.t * 0.3) * GH * 0.35), win = GW / P.zoom, c0 = ((GW - win) / 2) * (1 + Math.sin(S.t * 0.17)), s8 = P.maxH / 255, s16 = P.maxH / 65535;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: '256 possible heights', good: false, verdict: `steps of ${s8.toFixed(1)} m`, caption: 'soft slopes turn into stairs, and the light shows every step' },
        { label: '65,536 possible heights', good: true, verdict: `steps of ${(s16 * 1000).toFixed(0)} mm`, caption: 'one more byte per point and the slope is smooth again' },
      ], (ctx, w, h, i) => {
        const levels = i ? 65535 : 255, height = (x, y) => (Math.round(f[U.clamp(y, 0, GH - 1) * GW + U.clamp(x, 0, GW - 1)] * levels) / levels) * P.maxH;
        const canvas = ((this._oc ||= [])[i] ||= Object.assign(document.createElement('canvas'), { width: GW, height: GH })), g = canvas.getContext('2d'), image = g.createImageData(GW, GH);
        for (let y = 0, at = 0; y < GH; y++) for (let x = 0; x < GW; x++, at += 4) {
          const dx = (height(x + 1, y) - height(x - 1, y)) / (2 * cell) * 14, dz = (height(x, y + 1) - height(x, y - 1)) / (2 * cell) * 14;
          const lit = 0.3 + 0.85 * Math.max(0, (-dx * sun[0] + sun[1] - dz * sun[2]) / Math.hypot(dx, 1, dz)), color = ramp.find(([top]) => f[y * GW + x] < top)[1];
          for (let c = 0; c < 3; c++) image.data[at + c] = color[c] * lit;
          image.data[at + 3] = 255;
        }
        g.putImageData(image, 0, 0);
        const mh = h - 19, mw = Math.round((GW * mh) / GH);
        U.blit(ctx, canvas, 0, 0, mw, mh);
        const ry = (row + 0.5) * (mh / GH), wx = (c0 / GW) * mw, ww = (win / GW) * mw;
        ctx.fillStyle = C.ink; for (let x = 0; x < mw; x += 8) ctx.fillRect(x, ry - 1, 4, 2);
        ctx.fillStyle = C.accent; ctx.fillRect(wx, ry - 6, 3, 12); ctx.fillRect(wx + ww - 3, ry - 6, 3, 12); ctx.fillRect(wx, ry - 2, ww, 4);

        const left = mw + 4, base = h - 19, width = w - left, real = [], stored = [];
        for (let x = 0; x <= width; x += 4) {
          const cx = c0 + (x / width) * win, x0 = Math.floor(cx), t = cx - x0, at = row * GW;
          real.push((f[at + x0] * (1 - t) + f[at + Math.min(GW - 1, x0 + 1)] * t) * P.maxH);
          stored.push(height(x0, row) * (1 - t) + height(x0 + 1, row) * t);
        }
        const middle = real[real.length >> 1], span = Math.min(Math.max(...real) - Math.min(...real) + s8 * 2, s8 * 10), Y = (m) => base - 14 - ((m - middle) / span + 0.5) * (base - 74);
        ctx.save(); ctx.translate(left, 0);
        U.world(ctx, 0, 0, width, h, { theme: 'desert', line: base, seed: 2 });
        ctx.beginPath(); ctx.rect(0, 0, width, base); ctx.clip();
        const steps = stored.map((m) => Math.round(Y(m) / 2) * 2), [top, , rock, , shade] = U.themes.desert.ground;
        steps.forEach((y, k) => {
          ctx.fillStyle = rock; ctx.fillRect(k * 4, y, 4, base - y); ctx.fillStyle = shade; ctx.fillRect(k * 4, y + 26, 4, Math.max(0, base - y - 26));
          ctx.fillStyle = top; ctx.fillRect(k * 4, y, 4, 4);
          if (k && Math.abs(y - steps[k - 1]) >= 4) { ctx.fillStyle = i ? top : C.bad; ctx.fillRect(k * 4 - 2, Math.min(y, steps[k - 1]), 4, Math.abs(y - steps[k - 1]) + 2); }
        });
        ctx.fillStyle = C.ink; real.forEach((m, k) => { if (k % 2) ctx.fillRect(k * 4, Y(m) - 1, 3, 2); });
        const walk = (S.t * 0.12) % 1, at = walk * (steps.length - 1), foot = Math.max(0, Math.floor(at)), edge = Math.abs((steps[foot + 3] ?? steps[foot]) - steps[foot]) > 7;
        U.hero(ctx, at * 4, steps[foot], { h: 30, color: i ? C.info : C.bad, run: S.t * 16, hurt: edge && !i });
        ctx.restore();
      });
    },
  });

  // ---------- Client-side prediction and reconciliation ----------
  const DT = 1 / 60, SPEED = 175, JUMP_V = 230, GRAV = 720;
  const stepAvatar = (a, d, jump) => {
    const x = U.clamp(a.x + d * SPEED * DT, 40, 600);
    let y = a.y || 0, vy = a.vy || 0;
    if (jump && y <= 0.01) vy = JUMP_V;
    vy -= GRAV * DT; y += vy * DT;
    if (y <= 0) { y = 0; vy = 0; }
    return { x, y, vy };
  };
  const dirAt = (t) => { const c = t % 3.2; return c < 1.2 ? 1 : c < 1.6 ? 0 : c < 2.8 ? -1 : 0; };
  define('client-prediction', {
    h: 440,
    fidelity: 'playable',
    modelNote: 'Live 60 Hz client/server movement and jump simulation running in this tab with simulated RTT, stochastic packet loss, an unacknowledged input queue, and live rewind-and-replay reconciliation.',
    play: { controls: 'A/D or ←/→ to move, Space/W to jump', tap: 'steer' },
    hint: 'Press A/D or arrow keys to move and Space/W to jump (or watch the auto-demo). The outline is the latest authoritative server snapshot. Raise RTT or Packet loss to watch the unacked input queue grow and rewind+replay reconciliation correct divergences.',
    params: [
      { k: 'rtt', label: 'Round trip (RTT)', min: 20, max: 400, step: 10, v: 160, unit: ' ms' },
      { k: 'loss', label: 'Packet loss', min: 0, max: 40, step: 2, v: 6, unit: '%' },
      { k: 'rate', label: 'Server updates', min: 5, max: 60, step: 5, v: 20, unit: ' /s' },
      { k: 'hits', label: 'Server-only knockbacks', type: 'bool', v: true },
      { k: 'smooth', label: 'Correction smoothing', min: 0, max: 300, step: 10, v: 100, unit: ' ms' },
    ],
    init: () => ({
      t: 0, acc: 0, seq: 0, pend: [], toS: [], toC: [],
      srv: { x: 220, y: 0, vy: 0, last: -1 }, sendAcc: 0, hitAt: 2.3, hits: [],
      L: [{ x: 220, y: 0, vy: 0 }, { x: 220, y: 0, vy: 0, j: [] }, { x: 220, y: 0, vy: 0, ox: 0, oy: 0, j: [] }],
      snap: null, lastD: 0, lastJump: false, jumpBuf: false,
      reconciles: 0, corrections: 0, lastReplayed: 0, dropped: 0, snapSeq: 0,
    }),
    update(S, dt, P, I) {
      if (I && !I.auto && (I.pressed.has('Space') || I.pressed.has('KeyW') || I.pressed.has('ArrowUp'))) S.jumpBuf = true;
      S.acc += Math.min(dt, 0.1);
      const half = P.rtt / 2000, loss = P.loss / 100;
      while (S.acc >= DT) {
        const prevT = S.t;
        S.acc -= DT; S.t += DT;
        let d = 0, jump = false;
        if (!I || I.auto) {
          d = dirAt(S.t);
          jump = (prevT % 1.6) > (S.t % 1.6);
        } else {
          d = (I.keys.has('KeyD') || I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('KeyA') || I.keys.has('ArrowLeft') ? 1 : 0);
          jump = S.jumpBuf || I.keys.has('Space') || I.keys.has('KeyW') || I.keys.has('ArrowUp');
          S.jumpBuf = false;
        }
        S.lastD = d; S.lastJump = jump;
        const inp = { seq: S.seq++, d, jump };
        Object.assign(S.L[1], stepAvatar(S.L[1], d, jump));
        Object.assign(S.L[2], stepAvatar(S.L[2], d, jump));
        S.pend.push(inp);
        if (S.pend.length > 180) S.pend.shift();
        // Client -> Server packet (subject to packet loss)
        if (U.hash(inp.seq, 17, 3) >= loss) S.toS.push({ at: S.t + half, inp });
        else S.dropped++;

        while (S.toS.length && S.toS[0].at <= S.t) {
          const m = S.toS.shift();
          const ns = stepAvatar(S.srv, m.inp.d, m.inp.jump);
          S.srv.x = ns.x; S.srv.y = ns.y; S.srv.vy = ns.vy; S.srv.last = m.inp.seq;
        }
        // Keep server gravity running even when client input packets are dropped
        if (S.srv.y > 0 && !S.toS.length && loss > 0 && S.srv.last < inp.seq - 2) {
          const ns = stepAvatar(S.srv, 0, false);
          S.srv.y = ns.y; S.srv.vy = ns.vy;
        }
        if (P.hits && S.t >= S.hitAt) {
          const push = S.srv.x < 320 ? 55 : -55;
          S.srv.x = U.clamp(S.srv.x + push, 40, 600);
          S.hits.push({ t: S.t, x: S.srv.x });
          S.hitAt = S.t + 2.8 + U.hash(S.seq, 5) * 1.5;
        }
        if (!P.hits) S.hitAt = S.t + 1;

        S.sendAcc += DT;
        if (S.sendAcc >= 1 / P.rate) {
          S.sendAcc -= 1 / P.rate;
          const sid = S.snapSeq++;
          // Server -> Client snapshot (subject to packet loss)
          if (U.hash(sid, 43, 9) >= loss) S.toC.push({ at: S.t + half, x: S.srv.x, y: S.srv.y, vy: S.srv.vy, last: S.srv.last });
          else S.dropped++;
        }
        while (S.toC.length && S.toC[0].at <= S.t) {
          const s = S.toC.shift();
          S.snap = s;
          S.L[0].x = s.x; S.L[0].y = s.y; S.L[0].vy = s.vy;
          // Lane 1: naive prediction overwritten by old server snapshot
          const b1 = S.L[1].x;
          S.L[1].x = s.x; S.L[1].y = s.y; S.L[1].vy = s.vy;
          if (Math.abs(b1 - s.x) > 1) S.L[1].j.push({ t: S.t, from: b1, to: s.x });
          // Lane 2: rewind to server snapshot & replay all unacknowledged inputs
          S.pend = S.pend.filter((p) => p.seq > s.last);
          const shownX = S.L[2].x + S.L[2].ox, shownY = S.L[2].y + S.L[2].oy;
          let st = { x: s.x, y: s.y, vy: s.vy };
          for (const p of S.pend) st = stepAvatar(st, p.d, p.jump);
          S.reconciles++;
          S.lastReplayed = S.pend.length;
          const ex = shownX - st.x, ey = shownY - st.y;
          S.L[2].x = st.x; S.L[2].y = st.y; S.L[2].vy = st.vy;
          S.L[2].ox = ex; S.L[2].oy = ey;
          if (Math.hypot(ex, ey) > 1.5) {
            S.corrections++;
            S.L[2].j.push({ t: S.t, from: shownX, to: st.x });
          }
        }
        const decay = P.smooth ? Math.exp(-DT / (P.smooth / 1000)) : 0;
        S.L[2].ox *= decay;
        S.L[2].oy *= decay;
        for (const l of S.L) if (l.j) l.j = l.j.filter((k) => S.t - k.t < 4);
        S.hits = S.hits.filter((k) => S.t - k.t < 4);
      }
    },
    draw(ctx, S, P, W, H, I) {
      const worst = (lane) => Math.round(lane.j.reduce((most, k) => Math.max(most, Math.abs(k.from - k.to)), 0));
      const lag = Math.round(P.rtt + 500 / P.rate), d = S.lastD, manual = I && !I.auto;
      U.lanes(ctx, H, [
        { label: 'wait for the server', good: false, verdict: `${lag} ms late${P.loss ? ` · ${P.loss}% loss` : ''}`, caption: 'nothing moves or jumps until the server snapshot returns' },
        { label: 'predict, no reconciliation', good: false, verdict: `snaps back up to ${worst(S.L[1])} px`, caption: 'stale server snapshots overwrite local motion and cause rubber-banding' },
        {
          label: 'predict + rewind & replay reconciliation',
          good: true,
          verdict: `unacked ${S.pend.length} · reconciles ${S.reconciles} (${S.corrections} fixed)`,
          caption: 'rewinds to each authoritative snapshot and replays every unacknowledged input in order',
        },
      ], (ctx, w, h, i) => {
        const ground = h - 30, lane = S.L[i];
        const shownX = i === 2 ? lane.x + lane.ox : lane.x;
        const shownY = Math.max(0, i === 2 ? lane.y + lane.oy : lane.y);
        const color = [C.bad, C.accent, C.good][i];
        U.world(ctx, 0, 0, w, h, { theme: 'snow', line: ground, ground: true, seed: 3 + i, sun: i === 0 });
        for (const hit of S.hits) {
          const age = S.t - hit.t;
          if (age < 0.6) {
            U.hero(ctx, hit.x + (hit.x < 320 ? -40 : 40), ground, { kind: 'brute', h: 32, color: C.violet, face: hit.x < 320 ? 1 : -1, alpha: 1 - age / 0.6 });
            U.burst(ctx, hit.x, ground - 18, 14 + age * 20, C.bad);
          }
        }
        if (S.snap) {
          const sx = S.snap.x, sy = S.snap.y || 0;
          const dist = Math.hypot(sx - shownX, sy - shownY);
          if (dist > 14) {
            ctx.strokeStyle = C.bg + 'bb'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
            ctx.beginPath(); ctx.moveTo(sx, ground - sy - 16); ctx.lineTo(shownX, ground - shownY - 16); ctx.stroke();
            ctx.setLineDash([]);
          }
          U.hero(ctx, sx, ground - sy, { h: 30, ghost: true, color: C.bg, air: sy > 2 });
          if (dist > 36) U.text(ctx, 'server', sx, ground - sy - 36, C.bg, 10, 'center');
        }
        for (const jump of lane.j || []) {
          const age = S.t - jump.t, size = Math.abs(jump.from - jump.to);
          if (age > 0.5 || size < 4) continue;
          ctx.globalAlpha = 1 - age / 0.5;
          U.hero(ctx, jump.from, ground, { h: 30, color, alpha: 0.45 });
          if (jump === lane.j[lane.j.length - 1]) U.text(ctx, `${Math.round(size)} px`, (jump.from + jump.to) / 2, ground - 38, C.bg, 10.5, 'center');
          ctx.globalAlpha = 1;
        }
        U.shadow(ctx, shownX, ground, shownY);
        U.hero(ctx, shownX, ground - shownY, { h: 30, color, face: d || 1, air: shownY > 2, run: d && shownY <= 2 ? S.t * 18 : null });
        if (i === 2) {
          // Live unacked input queue bar + rewind/replay HUD
          const q = S.pend.length, maxBars = 24;
          U.tag(ctx, 10, 44, `unacked queue: ${q} · replayed: ${S.lastReplayed}`, C.info, 'left');
          for (let k = 0; k < Math.min(q, maxBars); k++) {
            ctx.fillStyle = k < 10 ? C.info : k < 18 ? C.accent : C.bad;
            ctx.fillRect(10 + k * 6, 56, 4, 6);
          }
          if (q > maxBars) U.text(ctx, `+${q - maxBars}`, 10 + maxBars * 6 + 3, 62, C.bad, 9);
          if (manual) U.tag(ctx, 10, h - 18, 'your turn', C.good, 'left');
        }
        U.keycap(ctx, w - 88, 34, '←', d < 0);
        U.keycap(ctx, w - 62, 34, '→', d > 0);
        U.keycap(ctx, w - 36, 34, '↑', S.lastJump || shownY > 2);
      });
    },
  });

  // ---------- Flow fields ----------
  const MAP = ['..................................', '......#...........#.......#.......', '......#....#......#.......#.......', '......#....#..............#.......',
    '...........#......#...............', '......#....#......#.......#.......', '......#...........#.......#.......', '..................................'];
  const FC = 34, FR = 8, CELL = 17, wall = (x, y) => x < 0 || y < 0 || x >= FC || y >= FR || MAP[y][x] === '#';
  const N8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const canStep = (x, y, dx, dy) => !wall(x + dx, y + dy) && (!dx || !dy || (!wall(x + dx, y) && !wall(x, y + dy)));
  function astar(sx, sy, gx, gy) {
    const id = (x, y) => y * FC + x, g = new Float32Array(FC * FR).fill(1e9), from = new Int16Array(FC * FR).fill(-1), closed = new Uint8Array(FC * FR), heap = [];
    const hfn = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const push = (n) => { heap.push(n); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    g[id(sx, sy)] = 0; push([hfn(sx, sy), sx, sy]); let exp = 0;
    while (heap.length) { const [, x, y] = pop(), c = id(x, y); if (closed[c]) continue; closed[c] = 1; exp++; if (x === gx && y === gy) break;
      for (const [dx, dy, w] of N8) { if (!canStep(x, y, dx, dy)) continue; const n = id(x + dx, y + dy), ng = g[c] + w; if (ng < g[n]) { g[n] = ng; from[n] = c; push([ng + hfn(x + dx, y + dy), x + dx, y + dy]); } } }
    const path = []; for (let c = id(gx, gy); c >= 0 && c !== id(sx, sy); c = from[c]) path.unshift([c % FC, (c / FC) | 0]); return { path, exp };
  }
  function flowField(gx, gy) {
    const dist = new Float32Array(FC * FR).fill(1e9), q = [[gx, gy]]; dist[gy * FC + gx] = 0; let n = 0;
    while (q.length) { let bi = 0; for (let k = 1; k < q.length; k++) if (dist[q[k][1] * FC + q[k][0]] < dist[q[bi][1] * FC + q[bi][0]]) bi = k; const [x, y] = q.splice(bi, 1)[0]; n++;
      for (const [dx, dy, w] of N8) { if (!canStep(x, y, dx, dy)) continue; const k = (y + dy) * FC + x + dx, nd = dist[y * FC + x] + w; if (nd < dist[k]) { if (dist[k] >= 1e9) q.push([x + dx, y + dy]); dist[k] = nd; } } }
    const dir = []; for (let y = 0; y < FR; y++) for (let x = 0; x < FC; x++) { let best = dist[y * FC + x], v = [0, 0]; for (const [dx, dy] of N8) if (canStep(x, y, dx, dy) && dist[(y + dy) * FC + x + dx] < best) { best = dist[(y + dy) * FC + x + dx]; v = [dx, dy]; } const l = Math.hypot(...v) || 1; dir.push([v[0] / l, v[1] / l]); }
    return { dist, dir, n };
  }
  const GOALS = [[31, 1], [32, 6], [29, 4]];
  define('flow-fields', {
    h: 420, hint: 'The flag moves every five seconds. Turn the arrows off to see only the crowd.',
    params: [{ k: 'n', label: 'Units', min: 10, max: 300, step: 10, v: 120 }, { k: 'sep', label: 'Separation steering (bottom)', type: 'bool', v: true }, { k: 'arrows', label: 'Show arrows', type: 'bool', v: true }],
    init: () => ({ t: 0, gi: 0, goalT: 0, A: [], B: [], ff: null, costA: 0, costB: 0, stackA: 0, stackB: 0, rs: 1 }),
    spawn(S, k) { const r = U.hash(k, S.rs++, 3), r2 = U.hash(k, S.rs++, 4); let x, y; do { x = (r * 3 + U.hash(S.rs++, 1) * 2) | 0; y = (r2 * 8 + U.hash(S.rs++, 2) * 3) % 8 | 0; } while (wall(x, y)); return [(x + 0.5) * CELL, (y + 0.5) * CELL]; },
    update(S, dt, P) {
      S.t += dt; 
      if (!S.ff || S.t - S.goalT > 5) { if (S.ff) S.gi = (S.gi + 1) % GOALS.length; const G = GOALS[S.gi]; S.goalT = S.t; S.ff = flowField(G[0], G[1]); S.costB = S.ff.n; S.costA = 0; S.A.forEach((u) => this.plan(S, u)); }
      while (S.A.length < P.n) { const p = this.spawn(S, S.A.length); const u = { x: p[0], y: p[1] }; this.plan(S, u); S.A.push(u); S.B.push({ x: p[0], y: p[1], vx: 0, vy: 0 }); }
      S.A.length = S.B.length = Math.min(S.A.length, P.n);
      const G = GOALS[S.gi], gx = (G[0] + 0.5) * CELL, gy = (G[1] + 0.5) * CELL, sp = 60;
      S.A.forEach((u, k) => { const c = u.path[0]; if (!c) { const p = this.spawn(S, k); u.x = p[0]; u.y = p[1]; this.plan(S, u); return; } const tx = (c[0] + 0.5) * CELL, ty = (c[1] + 0.5) * CELL, d = Math.hypot(tx - u.x, ty - u.y);
        if (d < 2) u.path.shift(); else { u.x += ((tx - u.x) / d) * sp * dt; u.y += ((ty - u.y) / d) * sp * dt; } });
      const cellOf = (u) => [U.clamp((u.x / CELL) | 0, 0, FC - 1), U.clamp((u.y / CELL) | 0, 0, FR - 1)], grid = new Map();
      S.B.forEach((u, k) => { const [cx, cy] = cellOf(u), key = cy * FC + cx; (grid.get(key) || grid.set(key, []).get(key)).push(k); });
      S.B.forEach((u, k) => { const [cx, cy] = cellOf(u); if (Math.hypot(u.x - gx, u.y - gy) < 8) { const p = this.spawn(S, k); u.x = p[0]; u.y = p[1]; return; }
        const fx = u.x / CELL - 0.5, fy = u.y / CELL - 0.5, x0 = U.clamp(Math.floor(fx), 0, FC - 1), y0 = U.clamp(Math.floor(fy), 0, FR - 1); let vx = 0, vy = 0, wsum = 0;
        for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = x0 + ox, y = y0 + oy; if (wall(x, y)) continue; const wgt = (1 - Math.abs(fx - x)) * (1 - Math.abs(fy - y)); if (wgt <= 0) continue; const d = S.ff.dir[y * FC + x]; vx += d[0] * wgt; vy += d[1] * wgt; wsum += wgt; }
        if (!wsum || (!vx && !vy)) { const d = S.ff.dir[cy * FC + cx]; vx = d[0]; vy = d[1]; } let l = Math.hypot(vx, vy) || 1; vx = (vx / l) * sp; vy = (vy / l) * sp;
        if (P.sep) for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) for (const j of grid.get((cy + oy) * FC + cx + ox) || []) { if (j === k) continue; const o = S.B[j], dx = u.x - o.x, dy = u.y - o.y, dd = Math.hypot(dx, dy); if (dd > 0.01 && dd < 7) { vx += (dx / dd) * (7 - dd) * 14; vy += (dy / dd) * (7 - dd) * 14; } }
        u.vx += (vx - u.vx) * Math.min(1, dt * 8); u.vy += (vy - u.vy) * Math.min(1, dt * 8);
        const nx = u.x + u.vx * dt, ny = u.y + u.vy * dt; if (!wall((nx / CELL) | 0, (u.y / CELL) | 0)) u.x = nx; if (!wall((u.x / CELL) | 0, (ny / CELL) | 0)) u.y = ny; });
      const stack = (L) => { const m = new Map(); let mx = 0; L.forEach((u) => { const k = ((u.y / 6) | 0) * 200 + ((u.x / 6) | 0); const c = (m.get(k) || 0) + 1; m.set(k, c); mx = Math.max(mx, c); }); return mx; };
      S.stackA = stack(S.A); S.stackB = stack(S.B);
    },
    plan(S, u) { const G = GOALS[S.gi], r = astar(U.clamp((u.x / CELL) | 0, 0, FC - 1), U.clamp((u.y / CELL) | 0, 0, FR - 1), G[0], G[1]); u.path = r.path; S.costA += r.exp; },
    draw(ctx, S, P, W, H) {
      const goal = GOALS[S.gi];
      U.lanes(ctx, H, [
        { label: `${P.n} robots, ${P.n} searches`, good: false, verdict: `${S.costA.toLocaleString('en')} squares searched`, caption: 'everyone finds the same shortest line and walks on top of each other' },
        { label: 'one search, shared by all', good: true, verdict: `${S.costB} squares searched`, caption: P.sep ? 'each robot follows the arrow under its feet and keeps some distance' : 'each robot follows the arrow under its feet' },
      ], (ctx, w, h, i) => {
        U.field(ctx, 0, 0, w, h, { kind: 'sand', seed: 4 });
        const ox = 31, oy = 36, at = (x, y) => [ox + x * CELL, oy + y * CELL];
        if (i && P.arrows && S.ff) for (let y = 0; y < FR; y++) for (let x = 0; x < FC; x++) {
          const [vx, vy] = S.ff.dir[y * FC + x]; if (wall(x, y) || (!vx && !vy)) continue;
          if ((x + y) % 2) continue;
          const [px, py] = at(x + 0.5, y + 0.5);
          U.pixelLine(ctx, px - vx * 5, py - vy * 5, px + vx * 3, py + vy * 3, '#a87c48', 2);
          ctx.fillStyle = '#8a6136'; ctx.fillRect(px + vx * 5 - 2, py + vy * 5 - 2, 4, 4);
        }
        if (!i) for (const u of S.A.slice(0, 8)) if (u.path.length) U.trail(ctx, u.path.map((c) => at(c[0] + 0.5, c[1] + 0.5)), '#b5543f');
        for (let y = 0; y < FR; y++) for (let x = 0; x < FC; x++) if (wall(x, y)) { const [px, py] = at(x, y); U.wall(ctx, px, py - 5, CELL, CELL + 5, '#c97f5a'); }
        const [gx, gy] = at(goal[0] + 0.5, goal[1] + 0.5);
        U.glow(ctx, gx, gy, 26, C.accent, 0.6); U.prop(ctx, 'flag', gx + 6, gy + 6, 28, { color: C.accent });
        (i ? S.B : S.A).forEach((u, k) => {
          const x = ox + u.x, y = oy + u.y;
          ctx.fillStyle = U.mix('#c99f63', C.bg, 0.5); ctx.fillRect(x - 4, y + 4, 8, 2);
          U.hero(ctx, x, y + 5, { h: 13, color: i ? '#2f7585' : C.bad, run: S.t * 14 + k });
        });
      });
    },
  });

  // ---------- Data-oriented design ----------
  define('data-oriented-design', {
    h: 400, hint: 'Every square is one small block of memory. The robot visits what the loop needs to move every object.',
    params: [{ k: 'n', label: 'Entities', min: 3, max: 6, step: 0.25, v: 5, fmt: (v) => Math.round(10 ** v).toLocaleString('en') }, { k: 'obj', label: 'Object size', type: 'select', options: ['64 B', '128 B', '256 B', '512 B'], v: '256 B' },
      { k: 'heap', label: 'Top lane', type: 'select', options: ['objects scattered on the heap', 'objects packed in one array'], v: 'objects scattered on the heap' }],
    init: () => ({ t: 0, i: 0, acc: 0, cacheA: [], cacheB: [], hitA: 0, missA: 0, hitB: 0, missB: 0, flash: [] }),
    layout(P) {
      const key = P.obj + P.heap; if (this._lay && this._lay.key === key) return this._lay; const lines = parseInt(P.obj, 10) / 64, n = Math.min(48, Math.floor(160 / lines)), order = [...Array(n).keys()];
      if (P.heap.startsWith('objects scattered')) for (let k = n - 1; k > 0; k--) { const j = Math.floor(U.hash(k, 9) * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
      const base = order.map((slot) => slot * lines); return (this._lay = { key, lines, n, base });
    },
    update(S, dt, P) {
      const lay = this.layout(P); if (S.key !== lay.key) { Object.assign(S, this.init(), { key: lay.key }); }
      S.t += dt; S.acc += dt * 10;
      while (S.acc >= 1) { S.acc -= 1; const i = S.i % lay.n;
        if (i === 0) { S.cacheA = []; S.cacheB = []; S.hitA = S.missA = S.hitB = S.missB = 0; }
        const touch = (cache, line, lane) => { const hit = cache.includes(line), pf = !hit && cache.includes(line - 1) && (lane === 1 || !P.heap.startsWith('objects scattered')); if (!hit) { cache.push(line); if (cache.length > 8) cache.shift(); } S.flash.push({ lane, line, t: S.t, kind: hit ? 'hit' : pf ? 'pf' : 'miss' }); return hit || pf; };
        touch(S.cacheA, lay.base[i], 0) ? S.hitA++ : S.missA++;
        const ln = Math.floor(i / 16); let all = true; for (let a = 0; a < 4; a++) all = touch(S.cacheB, 200 + a * 40 + ln, 1) && all; all ? S.hitB++ : S.missB++;
        S.i++; }
      S.flash = S.flash.filter((f) => S.t - f.t < 0.6);
    },
    draw(ctx, S, P, W, H) {
      const lay = this.layout(P), count = 10 ** P.n, scattered = P.heap.startsWith('objects scattered');
      const cost = [scattered ? 82 : 1.3 * lay.lines, (16 / 64) * 3.2 + 0.5], ms = cost.map((ns) => (count * ns) / 1e6);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: scattered ? 'objects scattered in memory' : 'whole objects in a row', good: false, verdict: `${ms[0].toFixed(ms[0] < 10 ? 2 : 0)} ms per frame`, caption: scattered ? 'pink blocks wait for slow memory, and violet blocks are data the loop never uses' : 'violet blocks are loaded too, but the loop never uses them' },
        { label: 'only positions, then only speeds', good: true, verdict: `${ms[1].toFixed(ms[1] < 10 ? 2 : 0)} ms per frame`, caption: 'the next block is always the one beside it, so it is ready in time (green)' },
      ], (ctx, w, h, i) => {
        const scene = w, cols = 40, size = 15, ox = 20, oy = 58, step = 30;
        U.world(ctx, 0, 0, scene, h, { theme: 'lab', line: h, seed: 3 });
        const cellAt = (line) => [ox + (line % cols) * size, oy + Math.floor((i ? line - 200 : line) / cols) * step];
        for (let k = 0; k < 160; k++) {
          const line = i ? 200 + k : k, [x, y] = cellAt(line), flash = S.flash.filter((f) => f.lane === i && f.line === line).pop();
          let color = C.bg2, tall = 10;
          if (i ? k % cols < Math.ceil(lay.n / 16) : lay.base.some((b) => line >= b && line < b + lay.lines)) color = i || lay.base.includes(line) ? C.info : U.mix(C.violet, C.bg, 0.55);
          if (flash) { color = flash.kind === 'miss' ? C.bad : C.good; tall = 10 + (1 - (S.t - flash.t) / 0.6) * 5; }
          ctx.fillStyle = U.mix(color, C.bg, 0.5); ctx.fillRect(x, y + 5, size - 3, 12);
          ctx.fillStyle = color; ctx.fillRect(x, y + 13 - tall, size - 3, tall);
        }
        const recent = S.flash.filter((f) => f.lane === i), now = recent[recent.length - 1], before = recent[recent.length - (i ? 5 : 2)];
        if (now) {
          const [x, y] = cellAt(now.line), missed = now.kind === 'miss';
          if (before && !i) { const [bx, by] = cellAt(before.line); U.pixelLine(ctx, bx + 5, by - 4, x + 5, y - 4, C.bad, 2); }
          U.hero(ctx, x + 5, y - 2, { h: 22, color: missed ? C.bad : C.good, hurt: missed, run: missed ? null : S.t * 18 });
        }
      });
    },
  });

  // ---------- shared: looping noise you can hear through a filter ----------
  function noiseVoice(store) {
    if (store._a) return store._a;
    const ac = new (window.AudioContext || window.webkitAudioContext)(), len = ac.sampleRate, buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
    for (let k = 0; k < len; k++) { const ph = (k / ac.sampleRate) * 2 % 1, env = Math.exp(-ph * 9); ch[k] = ((Math.random() * 2 - 1) * 0.5 + Math.sin(k * 0.05) * 0.4 + Math.sin(k * 0.031) * 0.3) * (0.3 + env * 0.7) * 0.5; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; const g = ac.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(ac.destination); src.start();
    return (store._a = { ac, f, g });
  }

  // A context and a second of white noise for the demos that play many short sounds. Null where there is no audio.
  function ears(store) {
    try {
      if (!store._e || store._e.ac.state === 'closed') {
        const ac = new (window.AudioContext || window.webkitAudioContext)(), out = ac.createGain(), noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), ch = noise.getChannelData(0);
        for (let k = 0; k < ch.length; k++) ch[k] = Math.random() * 2 - 1;
        out.connect(ac.destination); store._e = { ac, out, noise };
      }
      if (store._e.ac.state === 'suspended') store._e.ac.resume().catch(() => {});
      return store._e;
    } catch (e) { return null; }
  }
  const deafen = (store) => { if (store._e) { store._e.ac.close().catch(() => {}); store._e = null; } };
  // One sound that starts at `at`, peaks at `gain` and fades out in `dur` seconds. Without `hz` it is noise.
  function ping({ ac, noise }, dest, at, { hz, dur, gain, wave = 'triangle', filter = 'lowpass', cut = 20000, q = 0.7, drop = 1 }) {
    const src = hz ? ac.createOscillator() : ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    if (hz) { src.type = wave; src.frequency.setValueAtTime(hz, at); if (drop !== 1) src.frequency.exponentialRampToValueAtTime(hz * drop, at + dur); } else { src.buffer = noise; src.loop = true; }
    f.type = filter; f.frequency.value = cut; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(dest); src.start(at); src.stop(at + dur + 0.02);
  }

  // ---------- Sound occlusion ----------
  const ROOM = { x0: 20, y0: 34, x1: 170, y1: 150 }, SRC = [70, 70];
  const WALLS = [[20, 34, 170, 34], [20, 150, 170, 150], [20, 34, 20, 150], [170, 34, 170, 80], [170, 108, 170, 150], [250, 82, 274, 82], [274, 82, 274, 106], [274, 106, 250, 106], [250, 106, 250, 82]];
  const PATH = [[110, 120], [150, 94], [210, 94], [262, 58], [330, 70], [345, 140], [262, 134], [200, 146], [190, 60], [150, 60], [110, 120]];
  const segHit = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-9) return false; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t > 0 && t < 1 && u >= 0 && u <= 1; };
  const blocked = (a, b) => WALLS.some((w) => segHit(a, b, [w[0], w[1]], [w[2], w[3]]));
  const inRoom = (p) => p[0] > ROOM.x0 && p[0] < ROOM.x1 && p[1] > ROOM.y0 && p[1] < ROOM.y1;
  define('sound-occlusion', {
    h: 400, tip: 'Move the pointer over a map to walk', hint: 'A radio plays in the room on the left. Move the mouse over a map to walk. Distance does not change the volume here, so you hear only the walls.',
    params: [{ k: 'rays', label: 'Rays (bottom)', min: 1, max: 8, step: 1, v: 4 }, { k: 'smooth', label: 'Smoothing (bottom)', min: 0, max: 400, step: 25, v: 150, unit: ' ms' },
      { k: 'hear', label: 'Listen', type: 'select', options: ['off', 'top lane', 'bottom lane'], v: 'off' }],
    init: () => ({ t: 0, pos: [...PATH[0]], seg: 0, u: 0, occ: [0, 0], hist: [], pops: [[], []], g: [1, 1] }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, laneH = 200, my = m.y % laneH;
      if (m.inside && m.x < 380 && my > 28) { S.pos[0] += (U.clamp(m.x - 4, 4, 370) - S.pos[0]) * Math.min(1, dt * 6); S.pos[1] += (U.clamp(my, 30, 170) - S.pos[1]) * Math.min(1, dt * 6); }
      else { let step = 55 * dt; while (step > 0) { const a = PATH[S.seg], b = PATH[(S.seg + 1) % PATH.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), rem = (1 - S.u) * len; if (step < rem) { S.u += step / len; step = 0; } else { step -= rem; S.u = 0; S.seg = (S.seg + 1) % (PATH.length - 1); } }
        const a = PATH[S.seg], b = PATH[S.seg + 1]; S.pos = [a[0] + (b[0] - a[0]) * S.u, a[1] + (b[1] - a[1]) * S.u]; }
      const L = S.pos, dx = SRC[0] - L[0], dy = SRC[1] - L[1], dl = Math.hypot(dx, dy) || 1, px = -dy / dl, py = dx / dl;
      const o0 = blocked(L, SRC) ? 1 : 0; let cnt = 0; for (let k = 0; k < P.rays; k++) { const off = P.rays === 1 ? 0 : (k / (P.rays - 1) - 0.5) * 24; if (blocked([L[0] + px * off, L[1] + py * off], [SRC[0] + px * off * 0.4, SRC[1] + py * off * 0.4])) cnt++; }
      const target = cnt / P.rays; S.occ[0] = o0; S.occ[1] = P.smooth ? S.occ[1] + (target - S.occ[1]) * (1 - Math.exp(-dt / (P.smooth / 1000))) : target;
      const same = inRoom(L) === inRoom(SRC), g0 = o0 ? 0.25 : 1, g1 = U.lerp(1, same ? 0.55 : 0.3, S.occ[1]), cut = 20000 * Math.pow((same ? 2500 : 900) / 20000, S.occ[1]);
      [g0, g1].forEach((g, i) => { if (Math.abs(20 * Math.log10(g / S.g[i])) > 4) S.pops[i].push(S.t); S.g[i] = g; S.pops[i] = S.pops[i].filter((t) => S.t - t < 6); });
      S.cut = cut; S.same = same; S.rev = same ? 1 : U.lerp(1, 0.35, S.occ[1]);
      S.hist.push({ t: S.t, g0, g1, cut }); while (S.hist.length && S.t - S.hist[0].t > 6) S.hist.shift();
      if (P.hear === 'off') { if (this._a) this._a.g.gain.value = 0; return; }
      try { const a = noiseVoice(this), bottom = P.hear.startsWith('bottom'); if (a.ac.state === 'closed') { this._a = null; return; } if (a.ac.state === 'suspended') a.ac.resume().catch(() => {}); a.g.gain.setTargetAtTime((bottom ? g1 : g0) * 0.5, a.ac.currentTime, 0.01); a.f.frequency.setTargetAtTime(bottom ? cut : 20000, a.ac.currentTime, 0.02); } catch (e) { /* no audio */ }
    },
    draw(ctx, S, P, W, H) {
      const pops = S.pops.map((list) => list.length);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'one line: blocked or not', good: false, verdict: `${pops[0]} ${pops[0] === 1 ? 'click' : 'clicks'} in 6 s`, caption: 'the sound jumps at every corner' },
        { label: `${P.rays} lines, changed slowly`, good: true, verdict: `${pops[1]} ${pops[1] === 1 ? 'click' : 'clicks'} in 6 s`, verdictGood: pops[1] <= 1, caption: S.same && S.occ[1] > 0.05 ? 'same room: only the direct sound is muffled, the echo stays' : 'another room: the sound and its echo are muffled together' },
      ], (ctx, w, h, i) => {
        const scene = 384, level = S.g[i], you = S.pos;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        U.field(ctx, 0, 0, scene, h, { seed: 6 });
        ctx.save(); ctx.beginPath(); ctx.rect(ROOM.x0, ROOM.y0, ROOM.x1 - ROOM.x0, ROOM.y1 - ROOM.y0); ctx.clip();
        U.field(ctx, ROOM.x0, ROOM.y0, 152, 118, { kind: 'dirt', seed: 2 });
        U.glow(ctx, SRC[0], SRC[1], 80, C.accent, 0.5); ctx.restore();
        const dx = SRC[0] - you[0], dy = SRC[1] - you[1], length = Math.hypot(dx, dy) || 1, px = -dy / length, py = dx / length, rays = i ? P.rays : 1;
        for (let k = 0; k < rays; k++) {
          const off = rays === 1 ? 0 : (k / (rays - 1) - 0.5) * 24, a = [you[0] + px * off, you[1] + py * off], b = [SRC[0] + px * off * 0.4, SRC[1] + py * off * 0.4];
          U.pixelLine(ctx, ...a, ...b, blocked(a, b) ? C.bad : C.good, 2);
        }
        for (let k = 0; k < 3; k++) { const r = 14 + ((S.t * 26 + k * 18) % 54); ctx.globalAlpha = (1 - r / 70) * level; for (let n = 0; n < 24; n++) { const a = (n / 24) * Math.PI * 2; ctx.fillStyle = C.yellow; ctx.fillRect(SRC[0] + Math.cos(a) * r - 1, SRC[1] + Math.sin(a) * r - 1, 3, 3); } }
        ctx.globalAlpha = 1;
        U.prop(ctx, 'speaker', SRC[0], SRC[1] + 12 + Math.abs(Math.sin(S.t * 12)) * -2, 28);
        for (const [x0, y0, x1, y1] of WALLS.slice(0, 5)) U.wall(ctx, Math.min(x0, x1) - 4, Math.min(y0, y1) - 8, Math.abs(x1 - x0) + 8, Math.abs(y1 - y0) + 12);
        const listener = () => { U.shadow(ctx, you[0], you[1] + 10, 0, 18); U.hero(ctx, you[0], you[1] + 11, { h: 26, color: C.info, run: S.t * 14, face: dx > 0 ? 1 : -1 }); };
        if (you[1] < 94) listener();
        U.wall(ctx, 250, 74, 24, 36);
        if (you[1] >= 94) listener();
        ctx.restore();

        const left = scene + 44, right = w - 14, top = 46, base = h - 46, Y = (g) => top + (Math.max(-18, 20 * Math.log10(Math.max(g, 1e-3))) / -18) * (base - top), X = (t) => right - ((S.t - t) / 6) * (right - left);
        [0, -6, -12, -18].forEach((db) => { const y = Y(10 ** (db / 20)); ctx.fillStyle = C.grid; ctx.fillRect(left, y, right - left, 1); U.text(ctx, `${db} dB`, left - 6, y + 4, C.mute, 10, 'right'); });
        U.area(ctx, S.hist.map((e) => [X(e.t), Y(i ? e.g1 : e.g0)]), base, i ? C.good : C.bad);
        if (i) U.curve(ctx, S.hist.filter((_, k) => k % 8 === 0).map((e) => [X(e.t), top + (1 - Math.log(e.cut / 500) / Math.log(40)) * (base - top)]), C.info, 2);
        for (const t of S.pops[i]) U.burst(ctx, X(t), base - 6, 10, C.bad);
        U.text(ctx, i ? 'quieter and muffled' : 'quieter, but not muffled', left - 36, h - 27, i ? C.info : C.mute, 10.5);
      });
    },
    dispose() { if (this._a) { this._a.ac.close().catch(() => {}); this._a = null; } },
  });

  // ---------- Voice limiting ----------
  const VT = { gun: { pri: 2, life: 0.45, loud: 0.9, lim: 4, c: C.accent }, step: { pri: 1, life: 0.3, loud: 0.35, lim: 3, c: C.blue }, debris: { pri: 1, life: 1.1, loud: 0.5, lim: 2, c: C.violet }, boom: { pri: 3, life: 2.4, loud: 1.4, lim: 3, c: C.bad } };
  define('voice-limiting', {
    h: 420, hint: 'Every burst is a sound. Faint corners mark sounds the game follows but does not play. Can you still read what the robot says? Choose a lane under Listen and try to follow the voice by ear.',
    params: [{ k: 'rate', label: 'Sounds per second', min: 5, max: 80, step: 5, v: 40 }, { k: 'budget', label: 'Real voice budget', min: 4, max: 64, step: 4, v: 16 },
      { k: 'lim', label: 'Instance limit per sound', min: 1, max: 10, step: 1, v: 3 }, { k: 'duck', label: 'Protect + duck for dialogue', type: 'bool', v: true },
      { k: 'hear', label: 'Listen', type: 'select', options: ['off', 'top lane', 'bottom lane'], v: 'off' }],
    init: () => ({ t: 0, acc: 0, ev: [], id: 0 }),
    update(S, dt, P) {
      S.t += dt; S.acc += dt * P.rate;
      while (S.acc >= 1) { S.acc -= 1; const r = U.hash(S.id, 11), type = r < 0.45 ? 'gun' : r < 0.7 ? 'step' : r < 0.9 ? 'debris' : 'boom', a = U.hash(S.id, 12) * Math.PI * 2, d = 20 + U.hash(S.id, 13) * 120;
        S.ev.push({ id: S.id++, type, x: Math.cos(a) * d, y: Math.sin(a) * d * 0.55, d, t0: S.t, ...VT[type] }); }
      S.ev = S.ev.filter((e) => S.t - e.t0 < e.life);
      // bottom lane mixer: steal oldest beyond the instance limit, then keep the highest score within budget
      const byType = {}; S.ev.forEach((e) => (byType[e.type] ||= []).push(e)); const live = [];
      Object.values(byType).forEach((L) => { L.sort((a, b) => b.t0 - a.t0); L.forEach((e, k) => { e.stolen = k >= Math.min(e.lim, P.lim); if (!e.stolen) live.push(e); }); });
      live.forEach((e) => { e.g = this.gain(S, e); e.score = e.pri * e.g; }); live.sort((a, b) => b.score - a.score);
      S.ev.forEach((e) => { e.real = false; e.g = this.gain(S, e); }); live.slice(0, Math.max(1, P.budget - (P.duck ? 1 : 0))).forEach((e) => (e.real = true));
      const pw = (L, duck) => L.reduce((s, e) => s + (e.g * duck) ** 2, 0), dlg = 0.55 ** 2;
      const top = pw(S.ev, 1), bot = pw(S.ev.filter((e) => e.real), P.duck ? 0.5 : 1);
      S.mix = [10 * Math.log10(top + dlg), 10 * Math.log10(bot + (P.duck || P.budget > 1 ? dlg : 0))]; S.snr = [10 * Math.log10(dlg / Math.max(1e-6, top)), P.duck || P.budget > 1 ? 10 * Math.log10(dlg / Math.max(1e-6, bot)) : -40];
      this.play(S, P);
    },
    play(S, P) {
      if (P.hear === 'off') { deafen(this); return; }
      const e = ears(this); if (!e) return;
      const now = e.ac.currentTime, bottom = P.hear.startsWith('bottom');
      e.out.gain.value = 0.14;
      for (const v of S.ev) {
        if (v.ear !== e) {
          v.ear = e; v.bus = e.ac.createGain(); v.bus.gain.value = 0; v.bus.connect(e.out);
          const gain = v.loud / (1 + v.d / 40), high = 0.8 + U.hash(v.id, 14) * 0.4;
          if (v.type === 'gun') ping(e, v.bus, now, { dur: 0.45, gain: gain * 1.6, filter: 'bandpass', cut: 1400 * high });
          else if (v.type === 'step') ping(e, v.bus, now, { dur: 0.12, gain: gain * 1.6, cut: 500 * high });
          else if (v.type === 'debris') for (let k = 0; k < 5; k++) ping(e, v.bus, now + k * 0.17 * high, { dur: 0.1, gain: gain * 1.4, filter: 'bandpass', cut: 2600 * high + k * 300, q: 4 });
          else ping(e, v.bus, now, { dur: 2, gain: gain * 2.4, cut: 190 * high });
        }
        v.bus.gain.setTargetAtTime(bottom ? (v.real ? (P.duck ? 0.5 : 1) : 0) : 1, now, 0.01);
      }
      // The robot says its line again and again, one vowel for each syllable.
      if (S.say == null || S.say < now - 0.3) S.say = now;
      while (S.say < now + 0.1) {
        const k = (S.syl = (S.syl ?? -1) + 1) % 7;
        if (k < 5 && !(bottom && !P.duck && P.budget <= 1)) for (const [cut, gain] of [[[420, 480, 600, 420, 760][k], 2.6], [[1900, 1700, 1100, 2000, 1250][k], 1.6]]) ping(e, e.out, S.say, { hz: [190, 215, 205, 185, 165][k], wave: 'sawtooth', dur: 0.24, gain, filter: 'bandpass', cut, q: 6 });
        S.say += 0.2;
      }
    },
    dispose() { deafen(this); },
    gain(S, e) { const age = S.t - e.t0, env = e.type === 'boom' ? Math.exp(-age * 1.4) : e.type === 'debris' ? Math.exp(-age * 2) : Math.exp(-age * 7); return e.loud * env / (1 + e.d / 40); },
    draw(ctx, S, P, W, H) {
      const total = S.ev.length, real = S.ev.filter((e) => e.real).length, snr = S.snr || [0, 0], better = snr[1] > snr[0] + 3;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'play every sound', good: false, verdict: `${total} sounds at once`, caption: 'the line you needed to hear is buried under twenty gunshots' },
        { label: 'play the few that matter', good: true, verdict: `${real} playing, ${total - real} waiting`, verdictGood: better, caption: P.duck ? `at most ${P.lim} of each kind, and everything gets quieter while someone speaks` : `at most ${P.lim} of each kind` },
      ], (ctx, w, h, i) => {
        const scene = w, cx = scene / 2, cy = h / 2 + 8;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        U.field(ctx, 0, 0, scene, h, { kind: 'stone', seed: 5 });
        [[60, 74], [560, 150], [500, 62], [130, 164]].forEach(([x, y], k) => U.prop(ctx, k % 2 ? 'crate' : 'rock', x, y, 22));
        for (const e of S.ev) {
          const x = cx + e.x, y = cy + e.y, age = (S.t - e.t0) / e.life, on = !i || e.real;
          if (!on) { ctx.fillStyle = C.mute; ctx.globalAlpha = 0.5; for (const [ox, oy] of [[-5, -5], [3, -5], [-5, 3], [3, 3]]) ctx.fillRect(x + ox, y + oy, 2, 2); ctx.globalAlpha = 1; continue; }
          ctx.globalAlpha = 1 - age * 0.8;
          if (e.type === 'boom') { if (age < 0.5) { U.glow(ctx, x, y, 44, e.c, 0.9 * (1 - age)); U.burst(ctx, x, y, 10 + age * 44, age < 0.1 ? C.ink : e.c, 10, e.id); } else { ctx.fillStyle = C.line; ctx.fillRect(x - 8, y - 8 - age * 20, 14, 14); } }
          else if (e.type === 'gun') U.burst(ctx, x, y, 12 * (1 - age) + 3, age < 0.3 ? C.ink : e.c, 6, e.id);
          else if (e.type === 'step') { ctx.fillStyle = e.c; ctx.fillRect(x - 4, y, 4, 6); ctx.fillRect(x + 3, y - 5, 4, 6); }
          else for (let k = 0; k < 4; k++) { ctx.fillStyle = e.c; ctx.fillRect(x + (U.hash(e.id, k) - 0.5) * 50 * age, y - Math.sin(age * 3.1) * 16 * U.hash(e.id, k, 2), 4, 4); }
          ctx.globalAlpha = 1;
        }
        U.shadow(ctx, cx, cy + 14, 0, 24); U.hero(ctx, cx, cy + 15, { h: 34, color: C.info });
        const heard = snr[i] > -3;
        ctx.globalAlpha = heard ? 1 : 0.35; U.tag(ctx, cx, cy - 32, heard ? 'the bridge is out!' : 'th· br··ge ·s o··!', heard ? C.good : C.mute); ctx.globalAlpha = 1;
        ctx.restore();
      });
    },
  });

  // ---------- Adaptive music ----------
  const intensity = (t) => { const c = t % 30, base = c < 4 ? 0.15 : c < 6 ? 0.15 + (c - 4) * 0.33 : c < 13 ? 0.8 : c < 15 ? 0.8 - (c - 13) * 0.3 : c < 19 ? 0.2 : c < 21 ? 0.62 : c < 24 ? 0.3 : 0.15; return base; };
  define('adaptive-music', {
    h: 400, hint: 'Time moves to the left. The top curve is how intense the game is, and the colored row is the music that plays. Choose a lane under Listen: above, the song is cut and starts again in the middle of a bar. Below, instruments join and the melody changes on the bar.',
    params: [{ k: 'bpm', label: 'Tempo', min: 70, max: 170, step: 5, v: 120, unit: ' bpm' }, { k: 'smooth', label: 'Smoothing (bottom)', min: 0, max: 4, step: 0.25, v: 1.5, unit: ' s' },
      { k: 'hold', label: 'Combat hold (bottom)', min: 0, max: 12, step: 1, v: 6, unit: ' s' }, { k: 'noise', label: 'Raw signal flicker', min: 0, max: 0.4, step: 0.02, v: 0.24 },
      { k: 'hear', label: 'Listen', type: 'select', options: ['off', 'top lane', 'bottom lane'], v: 'off' }],
    init: () => ({ t: 0, sm: 0.15, st: [0, 0], lastCombat: -99, pending: null, hist: [], sw: [] }),
    update(S, dt, P) {
      S.t += dt; const bar = 240 / P.bpm, nk = Math.floor(S.t * 4), raw = U.clamp(intensity(S.t) + (U.hash(nk, 21) - 0.5) * 2 * P.noise, 0, 1);
      S.sm = P.smooth ? S.sm + (raw - S.sm) * (1 - Math.exp(-dt / P.smooth)) : raw;
      const top = raw > 0.5 ? 1 : 0; if (top !== S.st[0]) { S.st[0] = top; const ph = (S.t % bar) / bar; S.sw.push({ t: S.t, lane: 0, onBar: ph < 0.03 || ph > 0.97 }); }
      if (S.sm > 0.55) S.lastCombat = S.t; const want = S.sm > 0.55 ? 1 : S.t - S.lastCombat > P.hold ? 0 : S.st[1];
      if (want !== S.st[1] && !S.pending) S.pending = { at: Math.ceil(S.t / bar + 1e-6) * bar, to: want };
      if (S.pending && S.pending.to === S.st[1]) S.pending = null;
      if (S.pending && S.t >= S.pending.at) { S.st[1] = S.pending.to; S.sw.push({ t: S.pending.at, lane: 1, onBar: true }); S.pending = null; }
      const lay = [0.2, 0.45, 0.7].map((e) => U.clamp((S.sm - e) / 0.15, 0, 1));
      S.hist.push({ t: S.t, raw, sm: S.sm, a: S.st[0], b: S.st[1], lay }); while (S.hist.length && S.t - S.hist[0].t > 16) S.hist.shift(); S.sw = S.sw.filter((s) => S.t - s.t < 16);
      this.play(S, P, lay);
    },
    // Eighth notes, scheduled a little ahead of the clock of the demo. Above, every cut starts a new song at its first note.
    play(S, P, lay) {
      if (P.hear === 'off') { deafen(this); return; }
      const e = ears(this); if (!e) return;
      const now = e.ac.currentTime, step = 30 / P.bpm, bottom = P.hear.startsWith('bottom'), song = bottom ? 'layers' : S.st[0] ? 'combat' : 'explore', key = `${song}|${P.bpm}`;
      e.out.gain.value = 0.5;
      if (e.key !== key) {
        e.bus?.forEach((g) => g.gain.setTargetAtTime(0, now, 0.004));
        e.bus = [0, 1, 2, 3].map(() => { const g = e.ac.createGain(); g.gain.value = 0; g.connect(e.out); return g; });
        e.start = bottom ? 0 : S.t; e.note = bottom ? Math.ceil(S.t / step) : 0; e.key = key;
      }
      (bottom ? [1, ...lay] : [1, 0.6, S.st[0], S.st[0]]).forEach((v, k) => e.bus[k].gain.setTargetAtTime(v, now, 0.02));
      for (; e.start + e.note * step < S.t + 0.1; e.note++) {
        const at = Math.max(now, now + e.start + e.note * step - S.t), k = e.note % 8, bar = Math.floor(e.note / 8) % 4;
        // The melody of the next bar is known a moment before the bar line.
        const fight = bottom ? (S.pending && S.pending.at <= e.note * step + 1e-6 ? S.pending.to : S.st[1]) : S.st[0];
        const root = [110, 87.31, 130.81, 98][bar], chord = [1, 1.5, 2, bar ? 2.52 : 2.378];
        if (fight) ping(e, e.bus[0], at, { hz: root * [1, 1, 2, 1, 1, 2, 1, 1.5][k], wave: 'sawtooth', dur: 0.22, gain: 0.34, cut: 900 });
        else ping(e, e.bus[0], at, { hz: root * 2 * chord[[0, 1, 2, 3, 2, 3, 2, 1][k]], dur: 0.5, gain: 0.26 });
        if (k === 0) chord.forEach((c) => ping(e, e.bus[1], at, { hz: root * 2 * c, wave: 'sawtooth', dur: step * 8, gain: 0.05, cut: 1200 }));
        if (k % 4 === 0) ping(e, e.bus[2], at, { hz: 130, wave: 'sine', drop: 0.35, dur: 0.2, gain: 0.6 });
        ping(e, e.bus[2], at, { dur: k % 4 === 2 ? 0.16 : 0.04, gain: k % 4 === 2 ? 0.3 : 0.12, filter: 'highpass', cut: k % 4 === 2 ? 1500 : 7000 });
        if (k === 0 || k === 3 || k === 6) [2, 3].forEach((c) => ping(e, e.bus[3], at, { hz: root * 2 * chord[c], wave: 'sawtooth', dur: 0.3, gain: 0.13, cut: 2200 }));
      }
    },
    dispose() { deafen(this); },
    draw(ctx, S, P, W, H) {
      const bar = 240 / P.bpm, cuts = S.sw.filter((s) => !s.lane), sections = S.sw.filter((s) => s.lane), off = cuts.filter((s) => !s.onBar).length, calm = sections.length <= 4;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'change the song at every alarm', good: false, verdict: `${cuts.length} changes, ${off} off the beat`, caption: 'the battle song restarts at every small alarm' },
        { label: 'add instruments, change on the beat', good: true, verdict: `${sections.length} changes, all on the beat`, verdictGood: calm, caption: 'drums (yellow) and brass (pink) fade in with the danger, and nothing is cut' },
      ], (ctx, w, h, i) => {
        const now = S.hist[S.hist.length - 1]; if (!now) return;
        const left = 14, right = w - 158, X = (t) => right - ((S.t - t) / 16) * (right - left), top = 38, base = 92, Y = (v) => base - v * (base - top), combat = i ? S.st[1] : S.st[0], bottom = h - 26;
        for (let b = Math.ceil((S.t - 16) / bar); b * bar <= S.t; b++) { if (b % 4) continue; ctx.fillStyle = C.grid; ctx.fillRect(X(b * bar), top, 1, bottom - top); }
        U.area(ctx, S.hist.map((e) => [X(e.t), Y(i ? e.sm : e.raw)]), base, i ? C.good : C.bad, { alpha: 0.35 });
        ctx.fillStyle = C.accent; for (let x = left; x < right; x += 8) ctx.fillRect(x, Y(0.5), 4, 1);
        const row = (y, height, value, color) => { for (let x = left; x < right; x += 5) { const t = S.t - ((right - x) / (right - left)) * 16, e = S.hist[Math.floor(((t - S.hist[0].t) / Math.max(0.01, S.t - S.hist[0].t)) * (S.hist.length - 1))]; const v = t >= S.hist[0].t && e ? value(e) : 0; if (v) { ctx.globalAlpha = typeof v === 'number' ? 0.25 + v * 0.75 : 1; ctx.fillStyle = color(v); ctx.fillRect(x, y, 4, height); ctx.globalAlpha = 1; } } };
        row(100, 13, (e) => ((i ? e.b : e.a) ? 'combat' : 'explore'), (v) => (v === 'combat' ? C.bad : C.blue));
        for (const s of i ? sections : cuts) { ctx.fillStyle = s.onBar ? C.ink : C.yellow; ctx.fillRect(X(s.t) - 1, 96, 3, 21); if (!i) U.burst(ctx, X(s.t), 130, 8, C.bad, 6); }
        if (i) [0, 1, 2].forEach((k) => { const color = [C.teal, C.yellow, C.pink][k], y = 121 + k * 17; row(y, 13, (e) => e.lay[k], () => color); });
        ctx.fillStyle = C.ink; ctx.fillRect(right, top - 2, 2, bottom - top + 2);

        const x0 = right + 10, ground = h - 42, danger = intensity(S.t) > 0.5, beat = Math.abs(Math.sin((S.t * Math.PI * P.bpm) / 60));
        ctx.save(); ctx.translate(x0, 0);
        U.world(ctx, 0, 34, w - x0, h - 34, { theme: combat ? 'castle' : 'dusk', line: ground - 34, ground: true, seed: 2, camera: danger ? 0 : S.t * 30 });
        const foot = ground, jolt = !i && cuts.some((s) => S.t - s.t < 0.15);
        U.hero(ctx, 40, foot, { h: 32, color: jolt ? C.bad : C.info, run: danger ? null : S.t * 14, hurt: jolt, sy: 1 - beat * 0.06 });
        if (danger) { U.hero(ctx, 108, foot, { kind: 'brute', h: 40, color: C.bad, face: -1, sy: 1 - beat * 0.08 }); U.blade(ctx, 52, foot - 14, -0.9 + beat * 1.2, 26); }
        else U.prop(ctx, 'tree', 112, foot, 38);
        U.text(ctx, combat ? '♫ combat' : '♫ explore', (w - x0) / 2, 54, C.ink, 11, 'center');
        ctx.restore();
      });
    },
  });
})();
