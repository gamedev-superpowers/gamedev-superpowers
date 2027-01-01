// A windmill cut in ink on paper. Both halves save the same blade poses. The left joins them with straight lines,
// the right runs a Catmull-Rom spline through them. Each strip is real quads, with the ink as its texture.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 372, HALF = W / 2, CX = 160, CY = 186;
  const HILT = 44, TIP = 128, LAP = 210, TAU = Math.PI * 2; // LAP: pixels the tip travels for one copy of the ink texture
  const BANDS = 13, STEP = 11; // strips across the blade, and pixels between two cuts along the trail
  const INK = '#1d1a22', RED = '#c8372d';

  // dry brush: how much ink is at u along the trail and v across the blade, 0 to 1
  const TEX = new Float32Array(64 * BANDS);
  for (let v = 0; v < BANDS; v++) for (let u = 0; u < 64; u++) {
    const x = u / 64, hair = U.hash(v, 3, 7), load = 1 - x * x; // one dip of the brush: wet at the start, dry at the end
    const streak = U.vnoise(x * 3, v * 2.3, 4);
    TEX[v * 64 + u] = U.clamp(load * 0.75 + streak * 0.55 - hair * 0.5 * x + (v === BANDS - 1 ? 0.3 : 0) - 0.05, 0.05, 1) * U.clamp(x * 14, 0.3, 1);
  }

  let paper;
  function buildPaper() {
    const c = document.createElement('canvas'); c.width = HALF * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
    const r = U.rng(5);
    g.fillStyle = '#efe5d0'; g.fillRect(0, 0, HALF, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,252,240'},${0.03 + r() * 0.06})`; g.fillRect(r() * HALF, r() * H, 1 + r() * 9, 0.8); }
    g.fillStyle = RED; g.globalAlpha = 0.9; g.beginPath(); g.arc(CX + 62, CY - 74, 52, 0, TAU); g.fill();
    g.globalAlpha = 0.16; for (let i = 0; i < 26; i++) { g.fillStyle = '#efe5d0'; g.fillRect(CX + 6 + r() * 100, CY - 122 + r() * 100, 12 + r() * 26, 1.2); }
    g.globalAlpha = 1;
    for (const [base, tall, tone] of [[262, 66, 0.16], [290, 46, 0.26], [326, 30, 0.42]]) { // washed hills that fade toward their foot
      const wash = g.createLinearGradient(0, base - tall, 0, base + 46); wash.addColorStop(0, `rgba(52,58,74,${tone})`); wash.addColorStop(1, 'rgba(52,58,74,0)');
      g.fillStyle = wash; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= HALF; x += 4) g.lineTo(x, base - tall * (0.5 + 0.5 * U.noise1(x / 52, base)) - 4 * U.noise1(x / 9, 2));
      g.lineTo(HALF, H); g.fill();
    }
    g.strokeStyle = 'rgba(29,26,34,.7)'; g.lineCap = 'round'; // two birds
    for (const [x, y, s] of [[44, 74, 8], [64, 62, 6]]) { g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - s, y - s * 0.4); g.quadraticCurveTo(x - s * 0.3, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.3, y - s * 0.6, x + s, y - s * 0.4); g.stroke(); }
    paper = c;
  }

  const catmull = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const pose = (angle) => { const x = Math.cos(angle), y = Math.sin(angle); return { bx: x * HILT, by: y * HILT, tx: x * TIP, ty: y * TIP }; };

  // The trail between saved pose i and i + 1, cut into short quads
  function strip(ctx, S, P, smooth) {
    const p = S.points, n = p.length; if (n < 2) return;
    const whole = p[n - 1].u - p[0].u || 1;
    const mix = (i, t, key) => smooth ? catmull(p[Math.max(0, i - 1)][key], p[i][key], p[i + 1][key], p[Math.min(n - 1, i + 2)][key], t) : U.lerp(p[i][key], p[i + 1][key], t);
    const cut = (i, t) => {
      const age = U.clamp((S.t - U.lerp(p[i].born, p[i + 1].born, t)) / P.life, 0, 1), u = U.lerp(p[i].u, p[i + 1].u, t);
      const tx = mix(i, t, 'tx'), ty = mix(i, t, 'ty'), bx = U.lerp(mix(i, t, 'bx'), tx, age), by = U.lerp(mix(i, t, 'by'), ty, age);
      return { tx, ty, bx, by, age, u: P.ink === 'Stretched' ? ((u - p[0].u) / whole) * 2 : u };
    };
    for (let i = 0; i < n - 1; i++) {
      const cuts = Math.max(1, Math.ceil(Math.hypot(p[i + 1].tx - p[i].tx, p[i + 1].ty - p[i].ty) / STEP));
      let a = cut(i, 0);
      for (let k = 1; k <= cuts; k++) {
        const b = cut(i, k / cuts), fade = (1 - (a.age + b.age) / 2) ** 1.25;
        if (a.age < 1) for (let v = 0; v < BANDS; v++) {
          const ink = TEX[v * 64 + Math.floor((((a.u % 1) + 1) % 1) * 64)], v0 = v / BANDS, v1 = (v + 1.06) / BANDS;
          ctx.globalAlpha = Math.min(1, ink * fade * 1.15);
          ctx.beginPath();
          ctx.moveTo(U.lerp(a.bx, a.tx, v0), U.lerp(a.by, a.ty, v0)); ctx.lineTo(U.lerp(a.bx, a.tx, v1), U.lerp(a.by, a.ty, v1));
          ctx.lineTo(U.lerp(b.bx, b.tx, v1), U.lerp(b.by, b.ty, v1)); ctx.lineTo(U.lerp(b.bx, b.tx, v0), U.lerp(b.by, b.ty, v0)); ctx.fill();
        }
        a = b;
      }
    }
    ctx.globalAlpha = 1;
  }

  define('trails-and-ribbons', {
    h: H,
    play: { controls: 'drag in a circle, or left and right', tap: 'steer' },
    hint: 'The red marks are the blade poses the game saved, the same on both sides. Save fewer and the left trail turns into a polygon, while the curve stays round. Then stretch the ink and watch it slide along the trail.',
    params: [
      { k: 'saves', label: 'Poses saved per second', min: 5, max: 60, step: 1, v: 7 },
      { k: 'life', label: 'Trail lasts', min: 0.2, max: 0.9, step: 0.05, v: 0.7, unit: ' s' },
      { k: 'ink', label: 'Ink texture', type: 'select', options: ['Fixed when saved', 'Stretched'], v: 'Fixed when saved' },
      { k: 'marks', label: 'Show the saved poses', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, way: 1, angle: -2.4, speed: 7, next: 0, u: 0, points: [], saved: [] }),
    update(S, dt, P, I) {
      const before = S.angle, from = S.t, m = I.mouse;
      S.t += dt;
      if (I.auto) S.speed += (6.6 + Math.sin(S.t * 0.9) * 1.1 - S.speed) * Math.min(1, dt * 4);
      else {
        let pull = 0;
        if (m.down) {
          const x = (((m.x % HALF) + HALF) % HALF) - CX, y = m.y - CY, turn = Math.atan2(y, x) - S.angle;
          pull = Math.hypot(x, y) > 14 ? U.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * 16, -16, 16) : 0;
        } else { // let go and the windmill keeps turning the way it went
          const key = I.keys.has('ArrowRight') - I.keys.has('ArrowLeft'); if (key) S.way = key; else if (Math.abs(S.speed) > 1) S.way = Math.sign(S.speed);
          pull = S.way * 7;
        }
        S.speed += (pull - S.speed) * (1 - Math.exp(-dt * (m.down ? 24 : 3)));
      }
      S.angle += S.speed * dt;
      // A pose is asked for at its own moment, between two frames, so the trail does not depend on the frame rate.
      if (S.next < from - 1) S.next = from;
      while (S.next <= S.t) {
        const k = dt > 0 ? U.clamp((S.next - from) / dt, 0, 1) : 1, p = pose(U.lerp(before, S.angle, k)), last = S.saved[S.saved.length - 1];
        p.born = S.next; p.angle = U.lerp(before, S.angle, k); p.u = last ? last.u + (Math.abs(p.angle - last.angle) * TIP) / LAP : 0;
        S.saved.push(p); S.next += 1 / P.saves;
      }
      while (S.saved.length > 2 && S.t - S.saved[1].born > P.life) S.saved.shift();
      // the strip ends at the blade as it is now
      const last = S.saved[S.saved.length - 1], now = pose(S.angle); now.born = S.t; now.u = last ? last.u + (Math.abs(S.angle - last.angle) * TIP) / LAP : 0;
      S.points = S.saved.concat(now);
    },
    draw(ctx, S, P) {
      if (!paper) buildPaper();
      U.clear(ctx, H);
      // how far the joined tips leave the true circle, at the middle of the newest whole piece
      const s = S.saved, a = s[s.length - 2], b = s[s.length - 1];
      const off = a && b ? TIP * (1 - Math.cos((b.angle - a.angle) / 2)) : 0;
      const panels = [
        { label: 'Straight lines', good: false, verdict: `${off.toFixed(0)} px off the circle` },
        { label: 'Curve through the points', good: true, verdict: 'same saved poses' },
      ];
      U.pair(ctx, H, panels, (c, w, top, base, i) => {
        c.drawImage(paper, 0, 0, HALF, H);
        c.save(); c.translate(CX, CY);
        c.strokeStyle = 'rgba(29,26,34,.28)'; c.lineWidth = 1.2; c.setLineDash([3, 6]); c.beginPath(); c.arc(0, 0, TIP, 0, TAU); c.stroke(); c.setLineDash([]);
        c.fillStyle = INK; strip(c, S, P, i === 1);
        if (P.marks) for (const p of s) {
          const age = (S.t - p.born) / P.life; if (age >= 1) continue;
          c.globalAlpha = 1 - age * 0.7; c.strokeStyle = RED; c.lineWidth = 1.4; c.beginPath(); c.moveTo(U.lerp(p.bx, p.tx, age), U.lerp(p.by, p.ty, age)); c.lineTo(p.tx, p.ty); c.stroke();
          U.circle(c, p.tx, p.ty, P.saves > 30 ? 2.2 : 4, RED);
        }
        c.globalAlpha = 1;
        // the swordsman hangs in the air and turns with the cut
        const dir = Math.cos(S.angle) >= 0 ? 1 : -1;
        U.hero(c, 0, 34, { h: 66, color: RED, face: dir, air: true, lean: U.clamp(S.speed * 0.02, -0.25, 0.25) });
        c.rotate(S.angle);
        c.fillStyle = INK; c.beginPath(); c.roundRect(20, -3, 24, 6, 2); c.fill(); c.fillStyle = '#b98b3c'; c.fillRect(41, -8, 4, 16);
        c.fillStyle = '#fffdf4'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(45, -4); c.lineTo(TIP - 12, -4); c.lineTo(TIP + 2, 4); c.lineTo(45, 4); c.closePath(); c.fill(); c.stroke();
        c.restore();
      });
    },
  });
})();
