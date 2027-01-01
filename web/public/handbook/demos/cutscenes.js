// A paper theater. The same scene is skipped at the same moment twice. Above, what the scene had not done yet never happens.
// Below, one place applies the whole outcome, whether the scene ends or is cut short.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 424, LANES = 372, TOP = 28, PIC = LANES / 2 - 40, GROUND = 116;
  const MARK = 196, EDGE = [262, 366], GATE = 446, RUN = 150;     // px and px/s
  const EVENTS = [['bridge', 'Bridge', 1], ['gate', 'Gate', 2.2], ['friend', 'Friend', 3.2], ['camera', 'Camera', 4.2]], END = 4.8;
  const TAU = Math.PI * 2, ease = (u) => u * u * (3 - 2 * u);

  let back;
  function paint() {
    const c = document.createElement('canvas'); c.width = W * 3; c.height = PIC * 3; const g = c.getContext('2d'); g.scale(3, 3);
    const sky = g.createLinearGradient(0, 0, 0, PIC); sky.addColorStop(0, '#5b4b8a'); sky.addColorStop(0.6, '#d98aa0'); sky.addColorStop(1, '#ffd0a0'); g.fillStyle = sky; g.fillRect(0, 0, W, PIC);
    const sheet = (color, shape) => { g.save(); g.shadowColor = 'rgba(40,20,60,0.45)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.fillStyle = color; g.beginPath(); shape(); g.fill(); g.restore(); };
    sheet('#ffe7b8', () => g.arc(160, 48, 26, 0, TAU));
    sheet('#b97aa6', () => { g.moveTo(0, PIC); for (let x = 0; x <= W; x += 40) g.lineTo(x, 74 - 26 * U.hash(x, 3)); g.lineTo(W, PIC); });
    sheet('#8d5f9a', () => { g.moveTo(0, PIC); for (let x = 0; x <= W; x += 32) g.lineTo(x, 94 - 18 * U.hash(x, 5)); g.lineTo(W, PIC); });
    for (const [x, y, s] of [[290, 26, 1], [420, 40, 0.7], [60, 30, 0.8], [590, 22, 0.9]]) sheet('#fff1e4', () => { g.ellipse(x, y, 26 * s, 7 * s, 0, 0, TAU); g.ellipse(x - 6 * s, y - 6 * s, 12 * s, 8 * s, 0, 0, TAU); });
    for (const [x, s] of [[28, 1], [72, 0.75], [236, 0.6], [560, 0.9], [612, 1.1]]) { sheet('#3f6b6d', () => { for (let k = 0; k < 3; k++) { const y = GROUND - 12 * s - k * 15 * s, w = (19 - k * 4) * s; g.moveTo(x - w, y); g.lineTo(x, y - 24 * s); g.lineTo(x + w, y); } }); g.fillStyle = '#5a3b4c'; g.fillRect(x - 2, GROUND - 12 * s, 4, 12 * s); }
    const cliff = (x0, x1) => { sheet('#49386b', () => { g.moveTo(x0, GROUND); g.lineTo(x1, GROUND); g.lineTo(x1 + (x1 < W ? -12 : 0), PIC + 10); g.lineTo(x0 + (x0 > 0 ? 12 : 0), PIC + 10); }); g.fillStyle = '#7bb08a'; g.fillRect(x0, GROUND - 2, x1 - x0, 6); g.fillStyle = '#a8d3a0'; g.fillRect(x0, GROUND - 2, x1 - x0, 2); };
    cliff(0, EDGE[0]); cliff(EDGE[1], W);
    return c;
  }

  function tower(g, open) {
    const x = GATE;
    g.fillStyle = '#2b1e3f'; g.fillRect(x - 3, GROUND - 52, 38, 50);          // the passage
    g.fillStyle = '#ffcf7a'; g.globalAlpha = 0.15 + 0.6 * open; g.fillRect(x - 3, GROUND - 52, 38, 50); g.globalAlpha = 1;
  }
  function towerFront(g, open, t) {
    const x = GATE, lift = ease(open) * 44;
    g.save(); g.beginPath(); g.rect(x - 4, GROUND - 54, 40, 52); g.clip();
    g.strokeStyle = '#5b3328'; g.lineWidth = 4; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + k * 8, GROUND - 56 - lift); g.lineTo(x + k * 8, GROUND - 3 - lift); g.stroke(); }
    g.lineWidth = 3.4; for (const y of [14, 32]) { g.beginPath(); g.moveTo(x - 4, GROUND - y - lift); g.lineTo(x + 36, GROUND - y - lift); g.stroke(); } g.restore();
    g.fillStyle = '#e6d3d8'; g.fillRect(x - 22, GROUND - 92, 20, 90); g.fillRect(x + 35, GROUND - 92, 20, 90); g.fillRect(x - 22, GROUND - 92, 77, 40);
    g.fillStyle = '#c4a9bb'; g.fillRect(x + 47, GROUND - 92, 8, 90); g.fillRect(x - 22, GROUND - 56, 77, 4);
    g.fillStyle = '#f5e8e6'; for (let k = 0; k < 5; k++) g.fillRect(x - 24 + k * 17, GROUND - 100, 11, 10);
    const wave = Math.sin(t * 5) * 3; g.fillStyle = '#5a3b4c'; g.fillRect(x + 15, GROUND - 124, 2.5, 32); g.fillStyle = '#ff6f61'; g.beginPath(); g.moveTo(x + 17, GROUND - 124); g.quadraticCurveTo(x + 28, GROUND - 122 + wave, x + 40, GROUND - 117 - wave); g.lineTo(x + 17, GROUND - 109); g.fill();
  }

  const view = () => ({ x: 130, v: RUN, done: { bridge: 0, gate: 0, friend: 0, camera: 0 }, show: { bridge: 0, gate: 0, friend: 0 }, zoom: 0, bars: 0, free: true, y: 0, vy: 0, friend: 62, bump: 0, stand: 0 });

  define('cutscenes', {
    h: H,
    hint: 'Skip the scene at different moments and compare. Above, every change the scene had not reached is lost. Watch it to the end and both are fine, which is why the bug is easy to miss.',
    play: { controls: 'Space or tap to skip the scene', tap: 'Space' },
    params: [
      { k: 'skip', label: 'Skip after', min: 0.4, max: 5, step: 0.2, v: 1.6, unit: ' s' },
      { k: 'smooth', label: 'Keep speed, blend camera', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, scene: -1, ended: 0, skipped: null, views: [view(), view()], manual: false, last: null }),

    update(S, dt, P, I) {
      S.t += dt;
      if (S.last !== P.skip) { S.last = P.skip; S.manual = false; }
      const press = !I.auto && (I.mouse.clicked || I.pressed.has('Space')); if (press) S.manual = true;
      const [bad, good] = S.views;
      if (S.scene < 0 && !S.ended && good.x >= MARK) { S.scene = 0; for (const v of S.views) { v.free = false; v.x = MARK; } }
      if (S.scene >= 0) {
        S.scene += dt;
        for (const [k, , at] of EVENTS) if (S.scene >= at) bad.done[k] = good.done[k] = 1;
        const cut = S.manual ? press && S.scene > 0.15 : S.scene >= P.skip && P.skip < END;
        if (cut || S.scene >= END) {
          S.skipped = cut ? S.scene : null; S.scene = -1; S.ended = 0.001;
          for (const k in good.done) good.done[k] = 1;       // the one place that applies the outcome
          S.views.forEach((v, i) => { v.free = true; v.v = i && P.smooth ? RUN : 0; });
          if (!P.smooth) good.zoom = good.bars = 0;
        }
      } else if (S.ended) { S.ended += dt; if (S.ended > 4.4) { S.ended = 0; S.skipped = null; S.views = [view(), view()]; } }

      for (const v of S.views) {
        const watching = S.scene >= 0 || S.ended && !v.done.camera, near = watching && !v.done.camera;
        v.zoom += ((near ? 1 : 0) - v.zoom) * Math.min(1, dt * 4.5); v.bars += ((watching && !(v.done.camera) ? 1 : 0) - v.bars) * Math.min(1, dt * 7);
        for (const k in v.show) v.show[k] = Math.min(1, v.show[k] + (v.done[k] ? dt * (k === 'bridge' ? 1.5 : 1.8) : 0));
        v.bump = Math.max(0, v.bump - dt * 3);
        if (v.free) {
          v.v = Math.min(RUN, v.v + 320 * dt);
          const gap = v.x > EDGE[0] + 6 && v.x < EDGE[1] - 4 && v.show.bridge < 0.9;
          if (gap || v.y > 0) { v.vy += 700 * dt; v.y += v.vy * dt; v.x += v.v * 0.35 * dt; if (v.y > 120) { v.y = v.vy = 0; v.x = MARK; v.v = 0; } }
          else if (v.x > GATE - 32 && v.x < GATE && v.show.gate < 0.7) { v.x = GATE - 32 - 12; v.v = -60; v.bump = 1; }
          else if ((v.x += v.v * dt) > 578) { v.x = 578; v.v = 0; v.stand = 1; }
        }
        // the friend wakes up and walks behind the hero
        if (v.show.friend >= 1 || v.show.friend > 0.5 && v.free) { const goal = v.x - 46; if (goal > v.friend) v.friend += Math.min(goal - v.friend, 190 * dt); }
      }
    },

    draw(ctx, S, P) {
      back ||= paint(); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      const count = (v) => Object.values(v.done).reduce((a, b) => a + b, 0), over = S.ended > 0, playing = S.scene >= 0;
      const result = (v) => (over ? (count(v) === 4 ? 'All 4 changes made' : `${4 - count(v)} of 4 changes lost`) : playing ? 'Scene playing' : 'You play');
      U.lanes(ctx, LANES, [
        { label: 'Skip just stops the scene', good: false, verdict: result(S.views[0]), verdictGood: over ? count(S.views[0]) === 4 : null },
        { label: 'Skip applies the outcome', good: true, verdict: result(S.views[1]), verdictGood: over ? true : null },
      ], (c, w, h, i) => {
        const v = S.views[i], t = S.t, z = 1 + 0.6 * v.zoom;
        c.save(); c.beginPath(); c.rect(0, TOP, W, PIC + 12); c.clip(); c.translate(0, TOP);
        c.save(); c.translate(W / 2, PIC - 8); c.scale(z, z); c.translate(-U.lerp(W / 2, 384, v.zoom), -(PIC - 8));
        c.drawImage(back, 0, 0, W, PIC); c.fillStyle = '#49386b'; c.fillRect(0, PIC, EDGE[0] - 12, 20); c.fillRect(EDGE[1] + 12, PIC, W, 20); c.fillStyle = '#ffd0a0'; c.fillRect(EDGE[0] - 12, PIC, EDGE[1] - EDGE[0] + 24, 20);
        // drawbridge, hinged on the far side
        const drop = ease(v.show.bridge), a = -Math.PI / 2 - Math.PI / 2 * drop, len = EDGE[1] - EDGE[0] + 6;
        c.strokeStyle = '#3a2747'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(GATE - 20, GROUND - 78); c.lineTo(EDGE[1] + Math.cos(a) * len * 0.85, GROUND + Math.sin(a) * len * 0.85); c.stroke();
        c.save(); c.translate(EDGE[1] + 2, GROUND + 1); c.rotate(a); c.fillStyle = '#8a5540'; c.fillRect(0, -3.5, len, 7); c.fillStyle = '#c98b62'; for (let k = 0; k < 9; k++) c.fillRect(k * len / 9 + 1, drop > 0.5 ? 0 : -3.5, len / 9 - 2, 3.5); c.restore();
        tower(c, v.show.gate);
        // friend: asleep until the scene wakes it
        const awake = v.show.friend, moving = v.free && awake >= 1;
        if (awake < 0.5) { c.save(); c.translate(v.friend, GROUND - 2); c.rotate(-1.35); U.hero(c, 0, 8, { h: 30, color: C.yellow }); c.restore(); for (let k = 0; k < 2; k++) { const u = (t * 0.5 + k * 0.5) % 1; c.globalAlpha = 1 - u; U.text(c, 'z', v.friend + 4 + u * 12, GROUND - 20 - u * 22, '#fff1e4', 13); c.globalAlpha = 1; } }
        else U.hero(c, v.friend, GROUND - 2 - Math.abs(Math.sin(awake * Math.PI * 2)) * 10, { h: 30, color: C.yellow, face: 1, run: moving && v.friend < v.x - 47 || moving && !v.stand ? t * 14 : undefined });
        U.hero(c, v.x, GROUND - 2 + v.y - (v.stand ? Math.abs(Math.sin(t * 7)) * 6 : 0), { h: 42, color: C.info, face: 1, run: v.free && !v.y && !v.stand ? t * 13 : undefined, air: v.y > 0, hurt: v.bump > 0.5, lean: v.free && !v.y && !v.stand ? 0.1 : 0 });
        towerFront(c, v.show.gate, t);
        if (v.bump > 0) { c.globalAlpha = v.bump; c.strokeStyle = '#fff1e4'; c.lineWidth = 3; for (let k = 0; k < 5; k++) { const b = k / 5 * 2.6 + 1.9; c.beginPath(); c.moveTo(GATE - 20 + Math.cos(b) * 12, GROUND - 26 - Math.sin(b) * 12); c.lineTo(GATE - 20 + Math.cos(b) * 22, GROUND - 26 - Math.sin(b) * 22); c.stroke(); } c.globalAlpha = 1; }
        c.restore();
        const bar = 16 * v.bars; c.fillStyle = '#0c0812'; c.fillRect(0, 0, W, bar); c.fillRect(0, PIC - bar + 1, W, bar + 12);
        c.restore();
      });

      // the scene as a strip of film
      const x0 = 24, x1 = W - 24, y = LANES + 20, X = (s) => x0 + (x1 - x0) * s / END, now = playing ? S.scene : S.skipped ?? (over ? END : 0);
      ctx.fillStyle = C.bg; ctx.fillRect(0, LANES, W, H - LANES);
      ctx.fillStyle = '#3a2f55'; ctx.beginPath(); ctx.roundRect(x0, y - 5, x1 - x0, 10, 5); ctx.fill();
      ctx.fillStyle = '#d98aa0'; ctx.beginPath(); ctx.roundRect(x0, y - 5, Math.max(10, X(now) - x0), 10, 5); ctx.fill();
      for (const [, label, at] of EVENTS) { const on = now >= at; U.circle(ctx, X(at), y, 8, on ? '#ffe7b8' : '#5b4b8a'); U.text(ctx, label, X(at), y + 24, on ? '#ffe7b8' : over ? C.bad : C.mute, 12.5, 'center'); }
      if (S.skipped != null) { ctx.fillStyle = C.ink; ctx.fillRect(X(now) - 1.5, y - 12, 3, 24); const close = EVENTS.some(([, , at]) => Math.abs(X(at) - X(now)) < 48); U.text(ctx, 'Skip', X(now), close ? y - 14 : y + 24, C.ink, 12.5, 'center'); }
    },
  });
})();
