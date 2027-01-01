// A coil in a brick workshop throws lightning at a hanging brass ball. Every bolt is made by midpoint displacement,
// and it lights the bricks through a small light map that is multiplied over the painted room.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 380, FLOOR = 318, TAU = Math.PI * 2;
  const BALL = 19, LM = 8; // LM: one texel of the light map covers 8 x 8 pixels
  const HOT = '#f3f6ff', GLOW = '110,140,255';

  // Lines instead of loose pieces, so that the glow of two neighbors does not pile up at their joint.
  function bolt(a, b, P) {
    let push = Math.hypot(b.x - a.x, b.y - a.y) * 0.15;
    let lines = [{ pts: [a, b], bright: 1 }];
    const steps = [lines];
    for (let r = 1; r <= P.rounds; r++) {
      const grown = [];
      lines = lines.map(({ pts, bright }) => {
        const next = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i - 1], q = pts[i], dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1, off = (Math.random() * 2 - 1) * push;
          const m = { x: (p.x + q.x) / 2 - (dy / len) * off, y: (p.y + q.y) / 2 + (dx / len) * off };
          next.push(m, q);
          if (r <= 3 && Math.random() < P.branches) {
            const turn = (Math.random() * 2 - 1) * 0.52, x = (m.x - p.x) * 0.7, y = (m.y - p.y) * 0.7, c = Math.cos(turn), s = Math.sin(turn);
            grown.push({ pts: [m, { x: m.x + x * c - y * s, y: m.y + x * s + y * c }], bright: bright * 0.5 });
          }
        }
        return { pts: next, bright };
      }).concat(grown);
      steps.push(lines); push /= 2;
    }
    return steps;
  }

  let room, lightMap, lamp;
  function build() {
    const sheet = (w, h, k, work) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); work(g); return c; };
    room = sheet(W, H, 2, (g) => { // painted as if fully lit: the light map makes it dark
      const r = U.rng(21);
      g.fillStyle = '#6d5a58'; g.fillRect(0, 0, W, H);
      for (let row = 0, y = -4; y < FLOOR; row++, y += 19) for (let x = -44 * ((row % 2) * 0.5) - 4; x < W; x += 44) {
        const tone = r();
        g.fillStyle = `hsl(${10 + tone * 14} ${26 + r() * 14}% ${50 + r() * 15}%)`; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, 41, 16, 3); g.fill();
        g.fillStyle = 'rgba(255,235,215,.28)'; g.fillRect(x + 4, y + 2, 36, 1.6); g.fillStyle = 'rgba(50,20,30,.22)'; g.fillRect(x + 4, y + 15, 36, 2);
        if (tone > 0.86) { g.strokeStyle = 'rgba(50,25,30,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 12, y + 3); g.lineTo(x + 17, y + 9); g.lineTo(x + 14, y + 16); g.stroke(); }
      }
      // round window
      U.circle(g, 320, 92, 50, '#8c7a6c'); U.circle(g, 320, 92, 41, '#2c3c66'); g.fillStyle = '#6d5f5a'; g.fillRect(317, 51, 6, 82); g.fillRect(279, 89, 82, 6);
      U.circle(g, 340, 74, 9, '#e8ecff');
      // shelf with flasks
      g.fillStyle = '#8a5f3c'; g.fillRect(470, 190, 138, 9); g.fillStyle = '#5c3d28'; g.fillRect(482, 199, 7, 18); g.fillRect(588, 199, 7, 18);
      for (const [x, color, s] of [[494, '#7fe0b0', 15], [528, '#ffb35c', 12], [564, '#e58bd0', 16]]) {
        g.fillStyle = 'rgba(230,245,255,.55)'; g.beginPath(); g.moveTo(x - s * 0.25, 190 - s * 2.2); g.lineTo(x + s * 0.25, 190 - s * 2.2); g.lineTo(x + s * 0.28, 190 - s * 1.3); g.lineTo(x + s, 190); g.lineTo(x - s, 190); g.lineTo(x - s * 0.28, 190 - s * 1.3); g.fill();
        g.fillStyle = color; g.beginPath(); g.moveTo(x - s * 0.58, 190 - s * 0.72); g.lineTo(x + s * 0.58, 190 - s * 0.72); g.lineTo(x + s * 0.94, 189); g.lineTo(x - s * 0.94, 189); g.fill();
      }
      // floor boards
      for (let x = -60; x < W + 60; x += 46) { g.fillStyle = `hsl(28 ${30 + r() * 8}% ${40 + r() * 10}%)`; g.beginPath(); g.moveTo(x, FLOOR); g.lineTo(x + 44, FLOOR); g.lineTo(x + 44 + (x + 22 - W / 2) * 0.22, H); g.lineTo(x + (x + 22 - W / 2) * 0.22, H); g.fill(); }
      g.fillStyle = '#7d5a40'; g.fillRect(0, FLOOR - 9, W, 11); g.fillStyle = 'rgba(40,20,20,.35)'; g.fillRect(0, FLOOR + 2, W, 7);
      g.fillStyle = '#6b6470'; g.fillRect(0, 0, W, 12);
    });
    lightMap = document.createElement('canvas'); lightMap.width = W / LM; lightMap.height = Math.ceil(H / LM);
    lamp = sheet(128, 128, 1, (g) => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(190,205,255,1)'); f.addColorStop(0.25, 'rgba(140,160,255,.62)'); f.addColorStop(0.6, 'rgba(90,105,230,.2)'); f.addColorStop(1, 'rgba(70,80,200,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });
  }

  const reachOf = (pts, k) => pts[Math.min(pts.length - 1, Math.round(k * (pts.length - 1)))];

  function brass(ctx, x, y, r) {
    const f = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    f.addColorStop(0, '#fff6d8'); f.addColorStop(0.35, '#e3b462'); f.addColorStop(1, '#6b4220'); U.circle(ctx, x, y, r, f);
  }

  define('lightning-and-beams', {
    h: H,
    tip: 'Drag either brass ball',
    hint: 'Drag a brass ball and the bolt follows. Set the rounds to 0 and add them one at a time: the line gets big bends first, then small kinks. Then switch off the light on the room.',
    params: [
      { k: 'rounds', label: 'Rounds of splitting', min: 0, max: 7, step: 1, v: 5 },
      { k: 'branches', label: 'Chance of a branch', min: 0, max: 1, step: 0.1, v: 0.3 },
      { k: 'rate', label: 'New bolts per second', min: 0, max: 20, step: 1, v: 6 },
      { k: 'light', label: 'Light the room', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, a: { x: 142, y: 126 }, b: { x: 500, y: 142 }, bolts: [], wait: 0, drag: null, sparks: [], intro: 0, flick: 1 }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse;
      if (I.auto) {
        const k = 1 - Math.exp(-dt * 2.5), t = S.t;
        S.a.x += (142 + Math.sin(t * 0.5) * 16 - S.a.x) * k; S.a.y += (126 + Math.sin(t * 0.8) * 26 - S.a.y) * k;
        S.b.x += (496 + Math.sin(t * 0.62 + 1) * 58 - S.b.x) * k; S.b.y += (160 + Math.cos(t * 0.9) * 52 - S.b.y) * k;
        S.drag = null;
      } else if (m.clicked) {
        const far = (p) => Math.hypot(m.x - p.x, m.y - p.y); S.drag = far(S.a) < far(S.b) ? 'a' : 'b';
      }
      if (!m.down) S.drag = null;
      if (S.drag) {
        const p = S[S.drag], k = 1 - Math.exp(-dt * 20);
        p.x += (U.clamp(m.x, S.drag === 'a' ? 40 : 60, S.drag === 'a' ? 580 : 600) - p.x) * k; p.y += (U.clamp(m.y, 40, S.drag === 'a' ? 226 : 290) - p.y) * k;
      }
      // Nobody steering: the first bolts show one more round each, again every 12 seconds.
      S.intro = I.auto ? (S.t % 12) / 0.42 : 99;
      S.show = Math.min(P.rounds, Math.floor(S.intro));

      S.wait -= dt;
      if (!S.bolts.length || S.key !== `${P.rounds} ${P.branches}` || (P.rate > 0 && S.wait <= 0)) {
        S.key = `${P.rounds} ${P.branches}`; S.wait = P.rate ? 1 / P.rate : 0;
        S.bolts.unshift({ steps: bolt({ x: 0, y: 0 }, { x: 1000, y: 0 }, P), born: S.t }); S.bolts.length = Math.min(2, S.bolts.length);
        S.flick = 0.9 + Math.random() * 0.1;
        for (let i = 0; i < 5; i++) { const a = Math.random() * TAU, v = 50 + Math.random() * 130; S.sparks.push({ x: S.b.x, y: S.b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.35 + Math.random() * 0.5 }); }
      }
      for (const s of S.sparks) { s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.y > FLOOR + 20) { s.y = FLOOR + 20; s.vy *= -0.4; } }
      S.sparks = S.sparks.filter((s) => s.life > 0).slice(-70);
    },
    draw(ctx, S, P) {
      if (!room) build();
      U.clear(ctx, H);
      const { a, b } = S, dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, show = S.show ?? P.rounds;
      // A bolt is kept in its own space, 1000 long from (0, 0), and laid between the balls as they are now.
      const k = far / 1000, lay = (p) => [a.x + (p.x * ux - p.y * uy) * k, a.y + (p.x * uy + p.y * ux) * k];
      const period = P.rate ? 1 / P.rate : 1, fresh = S.bolts[0];
      const bolts = S.bolts.map((one, i) => ({ one, alpha: P.rate === 0 ? (i ? 0 : 1) : Math.max(0, 1 - (S.t - one.born) / (period * 2)) })).filter((e) => e.alpha > 0.01);

      ctx.drawImage(room, 0, 0, W, H);
      // pole with its coil, and the chain from the ceiling
      const foot = FLOOR + 22, wood = ctx.createLinearGradient(a.x - 26, 0, a.x + 26, 0); wood.addColorStop(0, '#4f2f22'); wood.addColorStop(0.4, '#b57a4a'); wood.addColorStop(1, '#3c241d');
      ctx.fillStyle = 'rgba(20,10,20,.4)'; ctx.beginPath(); ctx.ellipse(a.x, foot + 2, 52, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = wood; ctx.beginPath(); ctx.roundRect(a.x - 42, foot - 18, 84, 20, 5); ctx.fill();
      const copper = ctx.createLinearGradient(a.x - 20, 0, a.x + 20, 0); copper.addColorStop(0, '#6a2c1c'); copper.addColorStop(0.35, '#ffb27c'); copper.addColorStop(1, '#5a2116');
      ctx.fillStyle = copper; ctx.fillRect(a.x - 5, a.y, 10, foot - 18 - a.y);
      for (let y = foot - 24; y > a.y + 32; y -= 7) { ctx.beginPath(); ctx.roundRect(a.x - 19, y, 38, 5.4, 2.6); ctx.fill(); }
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#c9b48a'; for (let y = 8, i = 0; y < b.y - BALL; y += 9, i++) { ctx.beginPath(); ctx.ellipse(b.x, y + 4, i % 2 ? 1.6 : 4, 5.4, 0, 0, TAU); ctx.stroke(); }
      const swing = Math.sin(S.t * 1.3) * 0.02;
      U.prop(ctx, 'crate', 598, FLOOR + 26, 52); U.prop(ctx, 'barrel', 46, FLOOR + 22, 54);
      U.hero(ctx, 318, FLOOR + 30, { h: 74, color: C.yellow, face: b.x > 318 ? 1 : -1, lean: swing });
      brass(ctx, a.x, a.y, BALL + 3); brass(ctx, b.x, b.y, BALL);

      // The light: lamps along the trunk. It stays nearly steady, with a radius that jumps by up to a tenth.
      const lm = lightMap.getContext('2d');
      lm.globalCompositeOperation = 'source-over'; lm.globalAlpha = 1; lm.fillStyle = '#38426e'; lm.fillRect(0, 0, lightMap.width, lightMap.height);
      if (P.light && fresh) {
        lm.globalCompositeOperation = 'lighter';
        const trunk = fresh.steps[Math.min(show, fresh.steps.length - 1)][0].pts;
        for (let i = 0; i <= 6; i++) { const [x, y] = lay(reachOf(trunk, i / 6)), r = (i === 6 ? 240 : 205) * S.flick; lm.globalAlpha = i === 6 ? 0.85 : 0.42; lm.drawImage(lamp, (x - r) / LM, (y - r) / LM, (r * 2) / LM, (r * 2) / LM); }
      }
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingEnabled = true; ctx.drawImage(lightMap, 0, 0, W, lightMap.height * LM); ctx.restore();

      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = ctx.lineCap = 'round';
      for (const { one, alpha } of bolts) {
        for (const { pts, bright } of one.steps[Math.min(show, one.steps.length - 1)]) {
          ctx.beginPath();
          pts.forEach((p, i) => { // small nudge every frame, none at the ends
            const [x, y] = lay(p), loose = bright === 1 && (i === 0 || i === pts.length - 1) ? 0 : 1.1; ctx.lineTo(x + (Math.random() - 0.5) * 2 * loose, y + (Math.random() - 0.5) * 2 * loose);
          });
          const power = alpha * bright;
          for (const [width, strength] of [[20, 0.1], [10, 0.2], [5, 0.45]]) { ctx.globalAlpha = 1; ctx.strokeStyle = `rgba(${GLOW},${strength * power})`; ctx.lineWidth = width * (0.5 + bright * 0.5); ctx.stroke(); }
          ctx.globalAlpha = power; ctx.strokeStyle = HOT; ctx.lineWidth = 2.6 * bright + 0.3; ctx.stroke();
        }
      }
      for (const [p, r] of [[a, 44], [b, 62 * S.flick]]) { ctx.globalAlpha = 0.9; ctx.drawImage(lamp, p.x - r, p.y - r, r * 2, r * 2); }
      for (const s of S.sparks) { ctx.globalAlpha = Math.min(1, s.life * 3); ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.025, s.y - s.vy * 0.025); ctx.stroke(); }
      ctx.restore();

      const pieces = 2 ** show;
      U.tag(ctx, W / 2, H - 14, `round ${show}: ${pieces} ${pieces === 1 ? 'piece' : 'pieces'}`, show < 3 ? C.bad : C.good);
    },
  });
})();
