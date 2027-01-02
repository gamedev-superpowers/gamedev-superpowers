// VR chapter demos. Cross-platform ideas (Quest, PSVR2, PC VR); the headset is simulated on screen.
(() => {
  const { U, define, GL } = window.Demo; const { C } = U;
  const T=GL.T, D=Demo.Diorama;
  const deg = (r) => (r * 180) / Math.PI;

  // ---------- Reprojection ----------
  // A head turns while the game renders frames that take longer than one refresh. We draw the world in
  // world space so judder shifts the lanterns relative to the headset frame.
  define('reprojection', {
    h: 400,
    fidelity: 'model',
    modelNote: 'Renders the world live on your GPU, but simulates VR display refresh cadence, synthetic GPU frame times, and timewarp/spacewarp shifts in slow motion rather than driving a real headset compositor.',
    hint: 'Slow motion. The lanterns should stand still while the ball moves. The white frame is what the headset shows, and the row of squares is every screen refresh.',
    params: [
      { k: 'gpu', label: 'Game frame time', min: 5, max: 30, step: 0.5, v: 14, unit: ' ms' },
      { k: 'hz', label: 'Display', type: 'select', options: ['72 Hz', '90 Hz', '120 Hz'], v: '90 Hz', reset: true },
      {
        k: 'warp',
        label: 'Bottom lane',
        type: 'select',
        options: ['timewarp (rotation only)', 'spacewarp (+ motion vectors)'],
        v: 'timewarp (rotation only)',
      },
    ],
    init: () => ({ t: 0, vs: 0, busy: null, ready: null, shown: null, log: [] }),
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('night', 5, 200, 650);
      const b = new D.Batch();
      D.island(b, 0, 0, 0, 155, 18, 'night');
      for (let k = -8; k <= 8; k++) {
        b.prop(D.lantern(), k * 10, 0, -1, 12);
        b.prop(D.pine(), k * 10 + 3, 0, -6, 8 + U.hash(k, 6) * 7);
        D.rock(b, k * 10 - 3, 0, 1.4, 3);
      }
      b.build(scene);
      const ball = D.place(
        scene,
        new T.IcosahedronGeometry(2.1, 1),
        0,
        3,
        3,
        1,
        0,
        new T.MeshLambertMaterial({ color: C.accent, flatShading: true }),
      );
      const cam = new T.OrthographicCamera(-72, 72, 13, -13, 0.1, 500);
      cam.position.set(0, 23, 100);
      cam.lookAt(0, 6, 0);
      return (this._g = { scene, cam, ball });
    },
    yaw: (t) => Math.sin(t * 1.4) * 34 + Math.sin(t * 0.37) * 8,
    ball: (t) => -40 + ((t * 22) % 80),
    update(S, dt, P) {
      const slow = 0.2,
        hz = parseInt(P.hz, 10),
        per = 1 / hz;
      S.t += dt * slow;
      while (S.vs + per <= S.t) {
        S.vs += per;
        const now = S.vs;
        if (S.busy && S.busy.done <= now) {
          S.ready = S.busy;
          S.busy = null;
        }
        let fresh = false;
        if (S.ready) {
          S.shown = S.ready;
          S.ready = null;
          fresh = true;
        }
        if (!S.busy) {
          const ms = P.gpu * (0.9 + U.hash(Math.round(now * 1000), 3) * 0.2);
          S.busy = { start: now, done: now + ms / 1000, yaw: this.yaw(now), ball: this.ball(now) };
        }
        if (S.shown) S.log.push({ t: now, fresh });
        if (S.log.length > 60) S.log.shift();
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const yawNow = this.yaw(S.t),
        f = S.shown || { yaw: yawNow, ball: this.ball(S.t), start: S.t },
        age = S.t - f.start;
      const rep = S.log.filter((l) => !l.fresh).length,
        n = S.log.length,
        sw = P.warp.startsWith('space');
      const missPct = n ? Math.round((rep / n) * 100) : 0;
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'show the late picture again',
            good: false,
            verdict: rep ? `${missPct}% of the pictures repeat` : 'every picture is new',
            verdictGood: !rep,
            caption: 'the old picture turns with your head, so the whole world jumps',
          },
          {
            label: sw ? 'turn it and move the ball too' : 'turn the late picture with your head',
            good: true,
            verdict: rep
              ? sw
                ? 'world and ball are steady'
                : 'the world is steady'
              : 'nothing to fix',
            verdictGood: true,
            caption: sw
              ? 'the ball is pushed forward by its own speed'
              : 'it only knows about your head, so the ball still stutters',
          },
        ],
        (ctx, w, h, i) => {
          const cx = w / 2,
            ppd = w / 144,
            X = (a) => cx + a * ppd,
            top = 34,
            bot = h - 46;
          // where world content appears: top lane = rendered for the old pose, seen from the new pose
          const shift = i === 0 ? yawNow - f.yaw : 0;
          const ballA = i === 0 || !sw ? f.ball : -40 + ((f.ball + 40 + 22 * age) % 80);
          // headset view frame and (bottom lane) the uncovered edge after warping
          const vx0 = X(yawNow - 30),
            vx1 = X(yawNow + 30);
          const g = this.scene();
          g.cam.position.x = -shift;
          g.cam.top = (bot - top) / ppd / 2;
          g.cam.bottom = -g.cam.top;
          g.cam.updateProjectionMatrix();
          g.ball.position.x = ballA;
          GL.render(ctx, g.scene, g.cam, 0, top, w, bot - top);
          if (i === 1 && !sw && Math.abs(yawNow - f.yaw) > 0.3) {
            const ex0 = X(f.yaw - 30),
              ex1 = X(f.yaw + 30);
            ctx.fillStyle = 'rgba(0,0,0,0.85)';
            if (yawNow > f.yaw) ctx.fillRect(Math.max(vx0, ex1), top, vx1 - Math.max(vx0, ex1), bot - top);
            else ctx.fillRect(vx0, top, Math.min(vx1, ex0) - vx0, bot - top);
            if (Math.abs(yawNow - f.yaw) > 1.5)
              U.tag(ctx, yawNow > f.yaw ? vx1 - 28 : vx0 + 28, top + 16, 'no pixels', C.mute);
          }
          ctx.strokeStyle = C.ink;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(vx0, top, vx1 - vx0, bot - top);
          ctx.lineWidth = 1;
          if (i === 0 && Math.abs(shift) > 1)
            U.tag(ctx, X(yawNow), top + 14, `world off by ${Math.abs(shift).toFixed(1)}°`, C.bad);
          // refresh strip
          const sx = 16,
            step = (w - sx - 16) / 60;
          S.log.forEach((l, k) => {
            ctx.fillStyle = l.fresh ? C.good : i ? C.info : C.bad;
            ctx.fillRect(sx + k * step, h - 31, step - 1, 7);
          });
        },
      );
    },
  });

  // ---------- Foveated rendering ----------
  const EYE_W = 320, EYE_H = 65, FTILE = 8;
  function eyeImage() {
    const full = document.createElement('canvas'), small = document.createElement('canvas'), pen = full.getContext('2d');
    full.width = EYE_W * 2; full.height = EYE_H * 2; small.width = EYE_W; small.height = EYE_H;
    const ground = 108;
    U.world(pen, 0, 0, full.width, full.height, { theme: 'city', line: ground, ground: true, seed: 3 });
    [[46, 'crate', 26], [92, 'server', 44], [214, 'chest', 24], [330, 'crate', 26], [356, 'crate', 26], [470, 'speaker', 36], [600, 'server', 44]].forEach(([x, name, size]) => U.prop(pen, name, x, ground, size));
    [[150, C.accent, 1], [276, C.info, -1], [414, C.pink, 1], [540, C.good, -1]].forEach(([x, color, face]) => U.hero(pen, x, ground, { h: 45, color, face }));
    const g = small.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(full, 0, 0, EYE_W, EYE_H);
    return g.getImageData(0, 0, EYE_W, EYE_H);
  }
  define('foveated-rendering', {
    h: 340, fidelity: 'model',
    modelNote: 'Models variable-rate shading by downsampling a 2D image into 1×1, 2×2, and 4×4 pixel blocks around the gaze cursor to count shaded pixels rather than running hardware VRS.',
    tip: 'Move the pointer over the lower picture to look around', hint: 'Move the pointer over the lower picture to look around. Outside the circles, one color fills a block of 2×2 and then 4×4 pixels.',
    params: [{ k: 'mode', label: 'Foveation', type: 'select', options: ['fixed (lens center)', 'eye-tracked (gaze)'], v: 'eye-tracked (gaze)' }, { k: 'r1', label: 'Sharp circle', min: 20, max: 300, step: 10, v: 80, unit: ' px' },
      { k: 'r2', label: 'Half detail circle', min: 40, max: 400, step: 10, v: 170, unit: ' px' }, { k: 'map', label: 'Show the circles', type: 'bool', v: true }],
    init: () => ({ t: 0, gx: 320, gy: 65 }),
    update(S, dt, P, I) { S.t += dt; const m = I.mouse; if (m.inside && m.y > 170) { S.gx = U.clamp(m.x, 0, 640); S.gy = U.clamp(m.y - 170 - 28, 0, 130); } else if (I.auto) { S.gx = 320 + Math.sin(S.t * 0.5) * 210; S.gy = 65 + Math.sin(S.t * 1.3) * 35; } },
    draw(ctx, S, P, W, H) {
      const source = window.Demo.art.keep(this, '_source', eyeImage), out = (this._out ||= new ImageData(EYE_W, EYE_H));
      if (!this._view) { this._view = document.createElement('canvas'); this._view.width = EYE_W; this._view.height = EYE_H; }
      const view = this._view;
      const eye = P.mode.startsWith('eye'), gx = eye ? S.gx : W / 2, gy = eye ? S.gy : EYE_H, inner = P.r1, outer = Math.max(P.r1, P.r2);
      let shaded = 0;
      for (let top = 0; top < EYE_H; top += FTILE) for (let left = 0; left < EYE_W; left += FTILE) {
        const away = Math.hypot((left + FTILE / 2) * 2 - gx, (top + FTILE / 2) * 2 - gy), rate = away < inner ? 1 : away < outer ? 2 : 4;
        for (let y = top; y < Math.min(EYE_H, top + FTILE); y++) for (let x = left; x < left + FTILE; x++) {
          const from = ((y - ((y - top) % rate)) * EYE_W + x - ((x - left) % rate)) * 4, to = (y * EYE_W + x) * 4;
          for (let k = 0; k < 4; k++) out.data[to + k] = source.data[from + k];
        }
        shaded += (FTILE * Math.min(FTILE, EYE_H - top)) / (rate * rate);
      }
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'every pixel at full detail', good: false, verdict: '100% of the work', caption: 'the edges cost as much as the center, and nobody looks at them' },
        { label: eye ? 'full detail where the eye looks' : 'full detail in the middle only', good: true, verdict: `${Math.round((shaded / (EYE_W * EYE_H)) * 100)}% of the work`, caption: eye ? 'the sharp circle follows the eye, so the coarse blocks go unnoticed' : 'look to the side and the coarse blocks show' },
      ], (c, w, h, i) => {
        view.getContext('2d').putImageData(i ? out : source, 0, 0);
        U.blit(c, view, 0, 28, w, h - 40);
        if (!i) return;
        c.save(); c.translate(0, 28); c.strokeStyle = C.ink;
        if (P.map) [inner, outer].forEach((r, k) => { c.globalAlpha = k ? 0.35 : 0.8; c.lineWidth = 2; c.setLineDash([4, 4]); U.circle(c, gx, gy, r, null, C.ink); });
        c.restore();
        U.pointer(c, gx, 28 + gy);
      });
    },
  });

  // ---------- Comfort ----------
  function comfortForest() {
    const { scene } = D.stage('snow', 2.2, 6, 28);
    const b = new D.Batch();
    b.box(U.themes.snow.ground[1], 0, -0.14, 0, 100, 0.28, 100);
    for (let i = 0; i < 250; i++) {
      const x = U.hash(i, 1) * 53 - 21,
        z = U.hash(i, 2) * 44 - 31;
      if (Math.abs(x) < 1.7 || (x > 0 && x < 14 && z < 0 && z > -14)) continue;
      b.prop(D.pine(true), x, 0, z, 2.8 + U.hash(i, 4) * 4);
      D.rock(b, x + 0.68, 0, z, 0.3 + U.hash(i, 5));
    }
    for (let k = -6; k <= 6; k++) {
      b.prop(D.lantern(), k * 3, 0, -15, 2.45);
      b.prop(D.lantern(), -2, 0, k * 3, 2.45);
      b.prop(D.lantern(), 15, 0, k * 3, 2.45);
    }
    b.prop(D.robot(), 6.3, 0, -14, 1.76, -0.35);
    b.prop(D.robot(), 14, 0, -6.5, 1.76, -1);
    b.build(scene);
    return { scene, cam: new T.PerspectiveCamera(50, 2.2, 0.1, 65) };
  }
  define('vr-comfort', {
    h: 400,
    fidelity: 'model',
    modelNote: 'Renders the 3D forest walk live on your GPU, while plotting an approximate peripheral optical-flow estimate (°/s) to compare smooth turn, snap turn, teleport, and vignette comfort options.',
    hint: 'A walk through the trees with two turns. The line shows how fast the edge of your view moves, which is what makes people feel sick. Teleport jumps are not counted.',
    params: [
      {
        k: 'mode',
        label: 'Bottom lane',
        type: 'select',
        options: ['snap turn 45° + vignette', 'teleport + vignette', 'smooth turn + vignette'],
        v: 'snap turn 45° + vignette',
      },
      { k: 'vig', label: 'Vignette strength', min: 0, max: 1, step: 0.05, v: 0.7 },
      { k: 'speed', label: 'Move speed', min: 1, max: 5, step: 0.25, v: 2.5, unit: ' m/s' },
    ],
    init: () => ({ t: 0, cams: [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, vig: 0, flow: [], blink: 0 })) }),
    script(t) {
      const L = 10;
      const u = t % L;
      if (u < 2.5) return { mv: 1, turn: 0 };
      if (u < 4.3) return { mv: 0, turn: 1 };
      if (u < 6.8) return { mv: 1, turn: 0 };
      if (u < 8.6) return { mv: 0, turn: -1 };
      return { mv: 0, turn: 0 };
    },
    update(S, dt, P) {
      S.t += dt;
      const s = this.script(S.t),
        mode = P.mode;
      S.cams.forEach((c, i) => {
        if (S.t % 10 < dt) Object.assign(c, { x: 0, z: 0, yaw: 0, path: [], tacc: 0 });
        const smooth = i === 0 || mode.startsWith('smooth'),
          tele = i === 1 && mode.startsWith('teleport');
        let yawRate = 0,
          fwd = 0;
        if (s.turn) {
          if (smooth) {
            yawRate = s.turn * (Math.PI / 2 / 1.8);
            c.yaw += yawRate * dt;
          } else {
            c.acc = (c.acc || 0) + dt;
            if (c.acc >= 0.89) {
              c.acc = 0;
              c.yaw += s.turn * (Math.PI / 4);
              c.snapped = 0.25;
            }
          }
        } else c.acc = 0.08;
        if (s.mv) {
          if (tele) {
            c.tacc = (c.tacc || 0) + dt;
            if (c.tacc > 0.8) {
              c.tacc = 0;
              c.x += Math.sin(c.yaw) * P.speed * 0.8;
              c.z -= Math.cos(c.yaw) * P.speed * 0.8;
              c.blink = 0.15;
              c.tele = 0.3;
            }
          } else {
            fwd = P.speed;
            c.x += Math.sin(c.yaw) * P.speed * dt;
            c.z -= Math.cos(c.yaw) * P.speed * dt;
          }
        }
        c.blink = Math.max(0, c.blink - dt);
        c.snapped = Math.max(0, (c.snapped || 0) - dt);
        c.tele = Math.max(0, (c.tele || 0) - dt);
        const target = i ? U.clamp((fwd ? 0.7 : 0) + (yawRate ? 1 : 0), 0, 1) * P.vig : 0;
        c.vig += (target - c.vig) * Math.min(1, dt * 6);
        // apparent motion at the edge of a ~100° view: turning moves it at the yaw rate; walking streams the ground past at ~speed / 2 m
        const edge = (Math.abs(yawRate) * 57.3 + (fwd / 2) * 57.3 * 0.5) * (1 - 0.85 * c.vig);
        c.flow.push(edge);
        if (c.flow.length > 360) c.flow.shift();
        c.path = c.path || [];
        if (S.t % 0.1 < dt) {
          c.path.push([c.x, c.z]);
          if (c.path.length > 120) c.path.shift();
        }
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const peaks = S.cams.map((c) => (c.flow.length ? c.flow.reduce((x, y) => x + y, 0) / c.flow.length : 0)),
        good = peaks[1] < peaks[0];
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'smooth turn, no vignette',
            good: false,
            verdict: `${Math.round(peaks[0])}° per second at the edge`,
            verdictGood: false,
            caption:
              'continuous turning sweeps the whole periphery while your body stays still: the classic sickness trigger',
          },
          {
            label: P.mode,
            good: true,
            verdict: `${Math.round(peaks[1])}° per second at the edge`,
            verdictGood: good,
            caption: P.mode.startsWith('smooth')
              ? 'the vignette hides the moving edges while turning, but the turn itself is still smooth'
              : 'Instant turns and teleports avoid sweeping the landscape across your field of view.',
          },
        ],
        (ctx, w, h, i) => {
          const c = S.cams[i],
            vw = 440;
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, vw, h);
          ctx.clip();
          const { cam, scene } = (this._g ||= comfortForest());
          cam.position.set(c.x, 1.6, c.z);
          cam.rotation.set(-0.078, -c.yaw, 0, 'YXZ');
          GL.render(ctx, scene, cam, 0, 0, vw, h);
          if (c.vig > 0.01) {
            const g = ctx.createRadialGradient(vw / 2, h / 2, 30, vw / 2, h / 2, vw * 0.55);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(Math.max(0.05, 1 - c.vig), 'rgba(0,0,0,0)');
            g.addColorStop(1, `rgba(0,0,0,${0.95 * c.vig + 0.05})`);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, vw, h);
          }
          if (c.blink > 0) {
            ctx.fillStyle = `rgba(0,0,0,${Math.min(1, c.blink / 0.07)})`;
            ctx.fillRect(0, 0, vw, h);
          }
          if (c.snapped > 0) U.tag(ctx, vw / 2, 44, 'snap 45°', C.info);
          if (c.tele > 0) U.tag(ctx, vw / 2, 44, 'teleport', C.info);
          // minimap
          const mx = vw - 46,
            my = 36,
            ms = 2;
          ctx.fillStyle = 'rgba(12,13,16,0.8)';
          ctx.fillRect(mx - 32, my - 6, 64, 64);
          ctx.strokeStyle = C.line;
          ctx.strokeRect(mx - 31.5, my - 5.5, 63, 63);
          const toM = (x, z) => [mx + (x - c.x) * ms, my + 26 + (z - c.z) * ms];
          ctx.strokeStyle = i ? C.good : C.bad;
          ctx.beginPath();
          (c.path || []).forEach(([x, z], k) => {
            const [a, b] = toM(x, z);
            k ? ctx.lineTo(a, b) : ctx.moveTo(a, b);
          });
          ctx.stroke();
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          const [px0, pz0] = toM(c.x, c.z);
          ctx.moveTo(px0 + Math.sin(c.yaw) * 6, pz0 - Math.cos(c.yaw) * 6);
          ctx.lineTo(px0 + Math.sin(c.yaw + 2.5) * 4, pz0 - Math.cos(c.yaw + 2.5) * 4);
          ctx.lineTo(px0 + Math.sin(c.yaw - 2.5) * 4, pz0 - Math.cos(c.yaw - 2.5) * 4);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = C.grid;
          ctx.fillRect(vw, 0, 1, h);
          // edge-motion trace
          const gx = vw + 32,
            gw = w - gx - 12,
            gy = h - 30,
            gh = h - 94,
            max = Math.max(60, ...S.cams.flatMap((q) => q.flow));
          U.text(ctx, U.phone ? 'edge, °/s' : 'edge-of-view motion (°/s)', gx, 44, C.mute, 9);
          ctx.fillStyle = C.grid;
          ctx.fillRect(gx, gy, gw, 1);
          ctx.strokeStyle = i ? C.good : C.bad;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          c.flow.slice(-180).forEach((v, k) => {
            const x = gx + (k / 180) * gw,
              y = gy - (v / max) * gh;
            k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          });
          ctx.stroke();
          ctx.lineWidth = 1;
          U.text(ctx, `${Math.round(max)}`, gx - 2, gy - gh + 4, C.mute, 8, 'right');
          U.text(ctx, '0', gx - 2, gy + 3, C.mute, 8, 'right');
        },
      );
    },
  });

  // ---------- Physics hands ----------
  define('physics-hands', {
    h: 340,
    fidelity: 'live-gpu',
    modelNote: 'Renders the 3D diorama live on your GPU while running a live 2D sub-stepped kinematic collision and velocity-clamped hand solver.',
    hint: 'The dashed circle is your real hand. The wall and the crate are solid. Lower “Snap back beyond” to see the hand jump through the wall to find you again.',
    params: [
      { k: 'maxv', label: 'Max hand speed', min: 100, max: 2000, step: 50, v: 900, unit: ' px/s' },
      { k: 'ghost', label: 'Show ghost hand beyond', min: 2, max: 20, step: 1, v: 3, unit: ' cm' },
      { k: 'snap', label: 'Snap back beyond', min: 10, max: 80, step: 5, v: 40, unit: ' cm' },
    ],
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('dusk', 3.8, 400, 800);
      const b = new D.Batch();
      b.box(D.paint.bark, 320, -11, 0, 650, 22, 90);
      b.box(U.themes.dusk.ground[0], 320, -2, 0, 650, 4, 92);
      for (let j = 0; j < 25; j++) b.box(U.themes.dusk.ground[1], j * 27, -5, 46, 17, 4 + U.hash(j, 6) * 4, 1);
      for (const x of [24, 55, 500, 612]) {
        b.prop(D.pine(), x, 0, -46, 68 + U.hash(x, 2) * 48);
        D.rock(b, x + 12, 0, -18, 27);
      }
      b.prop(D.lantern(), 84, 0, 0, 65);
      b.prop(D.robot(), 145, 0, -36, 50, 0.65);
      for (let k = 0; k < 9; k++) {
        b.box(k % 3 ? D.paint.stone : D.paint.steel, 413, 6 + k * 12, 0, 26, 11.7, 25);
      }
      b.box(D.paint.slate, 413, 108, 0, 26, 4, 26);
      b.build(scene);
      const crate = D.place(scene, D.crate(), 0, 0, 0, 36);

      const glove = new D.Batch();
      glove.box(D.paint.visor, -11, 0, 0, 8, 19, 16);
      glove.box(D.paint.enamel, -8, 0, 0, 4, 22, 19);
      glove.box(D.paint.snow, -1, 0, 0, 13, 19, 15);
      glove.box(D.paint.enamel, -2, 0, 8, 8, 9, 2);
      glove.box(D.paint.snow, -3, 11, 0, 6, 8, 7, 0, -0.42);
      for (let k = 0; k < 4; k++) glove.box(D.paint.steel, 9, k * 5 - 7.5, 0, 11 - Math.abs(k - 1.5) * 2, 4.1, 9);
      const hand = glove.build(scene);
      const ghost = D.place(
        scene,
        hand.geometry,
        0,
        0,
        0,
        1,
        0,
        new T.MeshBasicMaterial({ color: C.info, transparent: true, opacity: 0.34, depthWrite: false }),
      );
      const cam = new T.OrthographicCamera(0, 640, 140, -30, 0.1, 600);
      cam.position.set(0, 0, 300);
      return (this._g = { scene, cam, hand, ghost, crate });
    },
    WALL: [400, 30, 26, 110],
    PX_CM: 4,
    init: () => ({ t: 0, hands: [0, 1].map(() => ({ x: 120, y: 90, vx: 0, vy: 0, inside: 0, crate: 250 })) }),
    ctrl(t) {
      const u = (t % 6) / 6,
        x = 310 + Math.sin(u * Math.PI * 2 - Math.PI / 2) * 190,
        y = 80 + Math.sin(u * Math.PI * 4) * 30;
      return [x, y];
    },
    update(S, dt, P) {
      S.t += dt;
      const [cx, cy] = this.ctrl(S.t),
        [wx, wy, ww] = this.WALL,
        R = 14;
      S.hands.forEach((hd, i) => {
        if (i === 0) {
          hd.x = cx;
          hd.y = cy;
          hd.inside = hd.x + R > wx && hd.x - R < wx + ww && hd.y + R > wy ? hd.inside + 1 : 0;
        } else {
          const sub = 4,
            h = dt / sub;
          for (let s = 0; s < sub; s++) {
            let vx = (cx - hd.x) / Math.max(h * 3, 1e-3),
              vy = (cy - hd.y) / Math.max(h * 3, 1e-3);
            const sp = Math.hypot(vx, vy);
            if (sp > P.maxv) {
              vx *= P.maxv / sp;
              vy *= P.maxv / sp;
            }
            hd.x += vx * h;
            hd.y += vy * h;
            // wall: push out on the shallow axis
            if (hd.x + R > wx && hd.x - R < wx + ww && hd.y + R > wy) {
              const pl = hd.x + R - wx,
                pr = wx + ww - (hd.x - R),
                pt = hd.y + R - wy;
              const m = Math.min(pl, pr, pt);
              if (m === pl) hd.x -= pl;
              else if (m === pr) hd.x += pr;
              else hd.y -= pt;
            }
            // crate on the floor, pushed sideways, blocked by the wall
            const cw = 36,
              floor = 140;
            if (hd.y + R > floor - cw && hd.x + R > hd.crate && hd.x - R < hd.crate + cw) {
              if (hd.x < hd.crate + cw / 2) {
                hd.crate = Math.min(hd.x + R, wx - cw);
                if (hd.crate === wx - cw) hd.x = hd.crate - R;
              } else {
                hd.crate = Math.max(40, hd.x - R - cw);
              }
            }
          }
          const gap = Math.hypot(cx - hd.x, cy - hd.y) / this.PX_CM;
          if (gap > P.snap) {
            hd.x = cx;
            hd.y = cy;
            hd.snapT = 0.4;
          }
          hd.snapT = Math.max(0, (hd.snapT || 0) - dt);
        }
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const [cx, cy] = this.ctrl(S.t),
        hd = S.hands,
        gap = Math.hypot(cx - hd[1].x, cy - hd[1].y) / this.PX_CM;
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'the hand copies your hand',
            good: false,
            verdict: 'the hand goes through the wall',
            verdictGood: false,
            caption: 'it ignores the world: it enters the wall and cannot push the crate',
          },
          {
            label: 'the hand is pulled toward yours',
            good: true,
            verdict:
              gap > P.ghost
                ? `${gap.toFixed(0)} cm behind your hand`
                : 'follows your hand',
            verdictGood: true,
            caption: 'it pushes the crate and stops at the wall, and a ghost shows where your real hand is',
          },
        ],
        (ctx, w, h, i) => {
          const hand = hd[i],
            g = this.scene();
          g.crate.position.x = hand.crate + 18;
          g.hand.position.set(hand.x, 140 - hand.y, 33);
          g.ghost.visible = !!i && gap > P.ghost;
          g.ghost.position.set(cx, 140 - cy, 33);
          GL.render(ctx, g.scene, g.cam, 0, 0, w, h);
          ctx.setLineDash([3, 3]);
          U.circle(ctx, cx, cy, 18, null, C.ink);
          if (g.ghost.visible) {
            ctx.strokeStyle = C.info;
            ctx.beginPath();
            ctx.moveTo(hand.x, hand.y);
            ctx.lineTo(cx, cy);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          if (!i && hand.inside) U.tag(ctx, hand.x, hand.y + 27, 'Inside wall', C.bad);
          if (i && hand.snapT > 0) U.tag(ctx, hand.x, hand.y + 27, 'Snapped back', C.info);
        },
      );
    },
  });

  // ---------- Haptics ----------
  const EVENTS = [[0.4, 'ui', 0], [1.0, 'hit', 0.25], [1.6, 'hit', 1], [2.4, 'grind', 1.3], [4.2, 'ui', 0], [4.5, 'ui', 0], [5.0, 'hit', 0.6]];
  define('haptics', {
    h: 360, fidelity: 'model',
    modelNote: 'Models designed haptic amplitude envelopes over a scripted event timeline; enabling the gamepad toggle sends live rumble commands via the Web Gamepad API when hardware is connected.',
    tip: 'Click to add a hit', hint: 'Click the picture to add a hit. With a gamepad connected, turn on the last option to feel the bottom row in your hands.',
    params: [{ k: 'scale', label: 'Strength setting', min: 0, max: 1, step: 0.05, v: 1 }, { k: 'pad', label: 'Play on my gamepad', type: 'bool', v: false }],
    init: () => ({ t: 0, pulse: -9 }),
    amp(t, designed, scale, extraPulse) {
      let a = 0;
      const list = extraPulse > -5 ? [...EVENTS, [extraPulse, 'hit', 0.7]] : EVENTS;
      list.forEach(([at, kind, s]) => {
        const u = t - at; if (u < 0) return;
        if (!designed) { if (u < 0.5) a += 1; return; }
        if (kind === 'ui' && u < 0.025) a = Math.max(a, 0.32);
        if (kind === 'hit') { const dur = 0.03 + s * 0.05; if (u < dur) a = Math.max(a, U.clamp(0.15 + s * 0.85, 0, 1) * (1 - (u / dur) * 0.55)); }
        if (kind === 'grind' && u < s) a = Math.max(a, 0.25 + 0.35 * Math.abs(Math.sin(u * 11)) * (0.6 + 0.4 * Math.sin(u * 2.3)));
      });
      return Math.min(1, a) * scale;
    },
    update(S, dt, P, I) {
      S.t = (S.t + dt) % 6.5;
      if (I?.mouse?.clicked) S.pulse = S.t;
      if (S.t < dt) S.pulse = -9;
    },
    draw(ctx, S, P, W, H) {
      const now = S.t, span = 6.5, names = [[0.4, 'menu'], [1, 'tap'], [1.6, 'big hit'], [2.4, 'saw'], [4.2, 'menu'], [5, 'hit']];
      if (P.pad && navigator.getGamepads) {
        const power = this.amp(now, true, P.scale, S.pulse);
        [...navigator.getGamepads()].forEach((pad) => pad?.vibrationActuator && power > 0.01 && pad.vibrationActuator.playEffect('dual-rumble', { duration: 50, strongMagnitude: power, weakMagnitude: power }).catch(() => {}));
      }
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'the same buzz for everything', good: false, verdict: 'a menu click feels like a big hit', caption: 'everything is at full power, so players turn vibration off' },
        { label: 'each event has its own feel', good: true, verdict: `now at ${Math.round(this.amp(now, true, P.scale, S.pulse) * 100)}%`, caption: 'a short tick, a punch that fades, a rough grind' },
      ], (c, w, h, i) => {
        const left = 24, right = w - 154, top = 62, base = h - 26, X = (t) => left + (t / span) * (right - left), power = (t) => this.amp(t, i === 1, i ? P.scale : 1, S.pulse), color = i ? C.good : C.bad;
        c.fillStyle = C.bg2; c.fillRect(0, 0, w, h);
        const list = S.pulse > -5 ? [...EVENTS, [S.pulse, 'hit', 0.7]] : EVENTS;
        const active = list.find(([at, kind, s]) => { const u = now - at; return u >= 0 && u < (kind === 'grind' ? s : 0.35); });
        names.forEach(([t, name]) => {
          const hitNow = active && Math.abs(active[0] - t) < 0.05;
          U.text(c, name, X(t), 50, hitNow ? color : C.mute, 11);
        });
        U.area(c, Array.from({ length: 261 }, (_, k) => [X((k / 260) * span), base - power((k / 260) * span) * (base - top)]), base, color, { alpha: 0.3, step: 2 });
        c.fillStyle = C.ink; c.fillRect(Math.round(X(now)), top - 6, 2, base - top + 6);
        const strength = power(now), cx = w - 76, cy = h / 2 + 16;
        const x = cx + Math.sin(now * (i ? 75 : 42)) * strength * 5, y = cy + Math.cos(now * (i ? 63 : 37)) * strength * 4;
        if (strength > 0.04) U.glow(c, cx, cy, 62, color, strength);
        if (active) {
          const [, kind] = active;
          const cue = kind === 'ui' ? 'menu click' : kind === 'grind' ? 'saw grind' : active[2] >= 0.9 ? 'big hit' : 'light hit';
          U.tag(c, cx, 50, cue, color);
          if (kind === 'ui') U.pointer(c, cx - 44, 60);
          else if (kind === 'grind') U.burst(c, cx, cy - 32, 12, color, 8, now * 10);
          else U.burst(c, cx, cy - 32, 10 + active[2] * 8, color, 6, now * 4);
        }
        U.shape(c, x - 40, y - 8, 22, 34, C.ink); U.shape(c, x + 18, y - 8, 22, 34, C.ink); U.shape(c, x - 40, y - 20, 80, 32, C.ink);
        c.fillStyle = C.bg; c.fillRect(x - 30, y - 8, 14, 4); c.fillRect(x - 25, y - 13, 4, 14);
        c.fillStyle = strength > 0.04 ? color : C.mute; c.fillRect(x + 14, y - 8, 6, 6); c.fillRect(x + 24, y - 13, 6, 6);
      });
    },
  });

  // ---------- World scale and IPD ----------
  define('world-scale-ipd', {
    h: 400,
    fidelity: 'model',
    modelNote: 'Computes exact stereo vergence geometry for the chosen IPD and rig scale, paired with a live 3D reference scene illustrating the resulting perceived door height.',
    tip: 'Move the pointer to change the distance', hint: 'Two eyes look at a 2 m door as you walk closer and back. The angle between them tells your brain how big the world is. The eyes are drawn farther apart than they are. Hover to choose the distance.',
    params: [
      { k: 'rig', label: 'Rig scale (top lane)', min: 0.5, max: 2.5, step: 0.05, v: 2 },
      { k: 'ipd', label: 'Player’s IPD', min: 54, max: 74, step: 1, v: 63, unit: ' mm' },
      { k: 'dist', label: 'Door distance', min: 1.2, max: 7, step: 0.2, v: 3, unit: ' m' },
      { k: 'walk', label: 'Walk toward door', type: 'bool', v: true },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) {
      S.t += dt;
    },
    doorway() {
      const { scene } = D.stage('city', 1.72, 13, 24);
      const b = new D.Batch();
      D.island(b, 0, 0, 0, 10, 5, 'city');
      b.prop(D.robot(), -1.24, 0, 0, 1.75, 0.48);
      for (const side of [-1, 1]) {
        b.prop(D.pine(), side * 2.62, 0, -1, 3.36);
        b.prop(D.lantern(), side * 2.45, 0, 0.52, 1.39);
      }
      b.build(scene);
      D.shadow(scene, -1.24, 0, 2.1, 1.24);
      const arch = new D.Batch();
      arch.box(D.paint.bark, 0, 1, 0, 1, 2, 0.22);
      for (let i = -2; i <= 2; i++) arch.box(D.paint.wood, i * 0.19, 1, 0.12, 0.17, 1.94, 0.06);
      for (const s of [-1, 1]) {
        arch.box(D.paint.stone, s * 0.596, 1, 0, 0.19, 2, 0.36);
        arch.box(D.paint.visor, 0, 1 + s * 0.58, 0.18, 1, 0.089, 0.06);
      }
      arch.box(D.paint.brass, 0.32, 0.99, 0.2, 0.14);
      arch.box(D.paint.steel, 0, 2.07, 0, 1.46, 0.14, 0.41);
      const door = arch.build(scene);
      door.position.x = 0.74;
      const cam = new T.OrthographicCamera(-2.58, 2.58, 1.5, -1.5, 0.1, 60);
      cam.position.set(1.5, 2.5, 10);
      return { scene, cam, door };
    },
    draw(ctx, S, P, W, H, I) {
      U.clear(ctx, H);
      const m = I?.mouse;
      const d =
        m?.inside && m.x < 390
          ? U.clamp((m.x - 40) / (330 / 8), 1.2, 7.5)
          : P.walk
            ? U.clamp(P.dist + Math.sin(S.t * 0.9) * 1.1, 1.2, 7.5)
            : P.dist;
      const u = P.ipd / 1000,
        seps = [u * P.rig, u];
      const perceived = seps.map((s) => (d * u) / s),
        feels = perceived.map((p) => (2 * p) / d);
      U.lanes(
        ctx,
        H,
        [
          {
            label: `virtual eyes ${(seps[0] * 1000).toFixed(0)} mm apart`,
            good: Math.abs(P.rig - 1) < 0.03,
            verdict: `door feels ${feels[0].toFixed(2)} m tall`,
            verdictGood: Math.abs(P.rig - 1) < 0.03,
            caption:
              P.rig > 1
                ? 'virtual eyes wider than yours: everything shrinks into a close-up dollhouse'
                : P.rig < 1
                  ? 'virtual eyes closer than yours: you feel tiny inside a giant hall'
                  : 'rig at scale 1: matches your eyes',
          },
          {
            label: `virtual eyes ${(u * 1000).toFixed(0)} mm apart, like yours`,
            good: true,
            verdict: `door feels ${feels[1].toFixed(2)} m tall`,
            caption: 'never scale the VR camera rig; author architecture at real-world meters',
          },
        ],
        (ctx, w, h, i) => {
          const g = (this._g ||= this.doorway());
          g.door.scale.setScalar(feels[i] / 2);
          const span = Math.max(3, feels[0] + 0.9);
          g.cam.zoom = 3 / span;
          g.cam.position.y = span * 0.45 + 1;
          g.cam.lookAt(0, span * 0.45, 0);
          g.cam.updateProjectionMatrix();
          GL.render(ctx, g.scene, g.cam, 377, 27, 263, h - 47);
          U.tag(ctx, 388, 42, 'Robot · 1.75 m', C.ink, 'left');
          // Top-down stereo vergence diagram
          const ex = 40,
            cy = h / 2 + 4,
            ppm = 330 / 8,
            sepPx = Math.max(6, seps[i] * 1000 * 0.45),
            doorX = ex + d * ppm;
          // Distance ruler ticks
          ctx.fillStyle = C.grid;
          ctx.fillRect(ex, h - 44, 330, 1);
          for (let mtr = 1; mtr <= 7; mtr += 2) U.text(ctx, `${mtr}m`, ex + mtr * ppm, h - 29, C.mute, 8, 'center');
          // Shaded vergence wedge
          ctx.fillStyle = (i ? C.good : C.accent) + '18';
          ctx.beginPath();
          ctx.moveTo(ex, cy - sepPx / 2);
          ctx.lineTo(doorX, cy);
          ctx.lineTo(ex, cy + sepPx / 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = i ? 'rgba(163,230,53,0.65)' : 'rgba(251,191,36,0.65)';
          ctx.beginPath();
          ctx.moveTo(ex, cy - sepPx / 2);
          ctx.lineTo(doorX, cy);
          ctx.moveTo(ex, cy + sepPx / 2);
          ctx.lineTo(doorX, cy);
          ctx.stroke();
          U.circle(ctx, ex, cy - sepPx / 2, 5.5, C.ink);
          U.circle(ctx, ex, cy + sepPx / 2, 5.5, C.ink);
          ctx.fillStyle = C.accent;
          ctx.fillRect(doorX, cy - 16, 4, 32);
          U.text(ctx, `door (${d.toFixed(1)} m)`, Math.min(doorX + 8, 291), cy - 20, C.accent, 11);
          const ang = deg(2 * Math.atan(seps[i] / 2 / d));
          U.text(ctx, `${ang.toFixed(1)}°`, ex + 26, cy - 51, C.mute, 9);
        },
      );
    },
  });

  // ---------- Single-pass stereo (three.js, real instanced stereo) ----------
  const STEREO_VS = `
    uniform mat4 uVP[2];
    uniform bool uStereo;
    varying float vEye;
    varying vec3 vColor;
    void main() {
      vec4 world = modelMatrix * vec4(position,1.);
      vec3 n = normalize(mat3(modelMatrix) * normal);
      float sun = max(0.,dot(n,normalize(vec3(-.5,1.,.65))));
      vColor = color * (vec3(.43,.52,.65) + sun*vec3(.92,.72,.48));
      vEye = float(gl_InstanceID);
      if (uStereo) {
        vec4 clip = uVP[gl_InstanceID] * world;
        clip.x = .5*clip.x + (vEye-.5)*clip.w;
        gl_Position = clip;
      } else gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const STEREO_FS = `
    uniform float uHalf;
    uniform bool uStereo;
    varying vec3 vColor;
    varying float vEye;
    void main() {
      if (uStereo && ((gl_FragCoord.x < uHalf) != (vEye < .5))) discard;
      gl_FragColor = vec4(vColor,1.);
      #include <colorspace_fragment>
    }`;
  define('single-pass-stereo', {
    h: 340,
    fidelity: 'live-gpu',
    hint: 'Every row draws the left and the right eye of the same scene, and the time is measured in your browser.',
    params: [{ k: 'n', label: 'Objects', min: 10, max: 800, step: 10, v: 200 }],
    init: () => ({ t: 0, ms: [null, null] }),
    update(S, dt) {
      S.t += dt;
    },
    scene(n) {
      if (this._g?.n === n) return this._g;
      if (this._g) {
        D.dispose(this._g.a);
        D.dispose(this._g.b);
        this._g.b.background.dispose();
      }
      const a = new T.Scene(),
        b = new T.Scene();
      a.background = D.sky('dusk', 1.88);
      b.background = a.background.clone();
      b.background.wrapS = T.RepeatWrapping;
      b.background.repeat.x = 2;
      const vp = [new T.Matrix4(), new T.Matrix4()];
      const makeMaterial = (stereo) =>
        new T.ShaderMaterial({
          vertexShader: STEREO_VS,
          fragmentShader: STEREO_FS,
          vertexColors: true,
          uniforms: { uVP: { value: vp }, uStereo: { value: stereo }, uHalf: { value: 320 } },
        });
      const mono = makeMaterial(false),
        stereo = makeMaterial(true);
      const models = new Map();
      function pair(model, x, y, z, size, yaw) {
        const mesh = D.place(a, model, x, y, z, size, yaw, mono);
        mesh.frustumCulled = false;
        // The two eyes share a transform. gl_InstanceID alone selects the view.
        if (!models.has(model)) {
          const geometry = new T.InstancedBufferGeometry();
          T.BufferGeometry.prototype.copy.call(geometry, model);
          geometry.instanceCount = 2;
          models.set(model, geometry);
        }
        const inst = D.place(b, models.get(model), x, y, z, size, yaw, stereo);
        inst.frustumCulled = false;
      }
      const island = new D.Batch();
      D.island(island, 0, 0, -5, 12, 10);
      D.grove(island, 13, -9, 'dusk', 4.3);
      for (const side of [-1, 1]) {
        island.prop(D.lantern(), side * 3, 0, -1, 1.79);
        island.prop(D.pine(), side * 4.2, 0, -2.5, 3.3);
      }
      pair(island.geometry(), 0, 0, 0, 1, 0);
      const cols = Math.ceil(Math.sqrt(n * 1.55));
      for (let k = 0; k < n; k++) {
        const size = 7.2 / cols;
        const x = ((k % cols) - (cols - 1) / 2) * size,
          z = -1 - Math.floor(k / cols) * size * 1.5;
        const model = k % 7 === 1 ? D.brute() : k % 3 === 0 ? D.crate() : D.robot(k % 2 ? C.accent : C.teal);
        pair(model, x, 0, z, size * (k % 3 === 0 ? 0.73 : 1.19), 0.52 * Math.sin(k));
      }
      for (const scene of [a, b]) {
        scene.updateMatrixWorld();
        scene.matrixWorldAutoUpdate = false;
        scene.userData.unsortedOpaque = true;
      }
      const eyes = [0, 1].map(() => new T.PerspectiveCamera(39, 1, 0.1, 60));
      return (this._g = { n, a, b, eyes, vp, stereo });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(P.n),
        half = W / 2,
        h = H / 2;
      g.eyes.forEach((cam, k) => {
        cam.aspect = half / h;
        cam.position.set((k ? 1 : -1) * 0.09 + 0.5 * Math.sin(S.t * 0.51), 3.1, 5.9);
        cam.rotation.x = -0.218;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        g.vp[k].multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      });
      g.stereo.uniforms.uHalf.value = Math.round(W * ctx.getTransform().a) / 2;
      const lanes = [
        { label: 'draw each eye on its own', good: false, caption: 'the whole island is sent twice, once for each eye' },
        {
          label: 'draw both eyes together',
          good: true,
          caption: 'every object is sent once, and the graphics card places it in both halves',
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const results = i
          ? [GL.render(ctx, g.b, g.eyes[0], 0, 0, w, h)]
          : GL.renderViews(
              ctx,
              0,
              0,
              w,
              h,
              g.eyes.map((eye, k) => [g.a, eye, k * half, 0, half, h]),
            );
        if (!results?.[0]) return;
        const calls = results.reduce((sum, info) => sum + info.calls, 0);
        const ms = results.reduce((sum, info) => sum + info.submit, 0);
        if (S.n === P.n) S.ms[i] = U.lerp(S.ms[i] ?? ms, ms, 0.1);
        else S.ms[i] = null;
        lanes[i].verdict = `${calls} calls` + (S.ms[i] == null ? '' : ` · ${S.ms[i].toFixed(2)} ms CPU`);
        if (i) S.n = P.n;
        ctx.fillStyle = C.bg;
        ctx.fillRect(half - 1, 0, 2, h);
        U.tag(ctx, 12, h - 32, 'Left eye', C.ink, 'left');
        U.tag(ctx, half + 12, h - 32, 'Right eye', C.ink, 'left');
      });
    },
  });
})();
