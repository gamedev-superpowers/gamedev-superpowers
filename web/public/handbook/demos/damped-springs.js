// Damped springs. A skier hangs on a rubber band tied to a flag, and the flag jumps to another place in the middle of a turn.
// The snow keeps the whole motion: the spring writes round turns, and the fixed curve that starts again writes a corner.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 384, TAU = Math.PI * 2;
  const SLOPE = 92; // px the snow moves up in a second
  const LINE = 272, OTHER = 222, FLAG = 342; // heights of the skier, of the one on the curve, and of the flag
  const LEFT = 185, RIGHT = 455, LOOP = 6.6;
  const PLAN = [[0, RIGHT], [1.55, LEFT], [1.92, RIGHT], [3.9, LEFT], [5.5, RIGHT], [5.84, LEFT]]; // seconds, place of the flag
  const SPRING = '#0f8f8a', CURVE = '#d8447f', INK = '#1d3550';

  function spring(o, target, hz, ratio, dt) {
    const w = TAU * hz, k = w * w, c = 2 * ratio * w, steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let n = 0; n < steps; n++) { o.v += (k * (target - o.x) - c * o.v) * h; o.x += o.v * h; }
  }
  const smooth = (u) => u * u * (3 - 2 * u);
  const length = (P) => 0.62 / P.hz; // the curve takes about as long as the spring needs to get there

  let snow, tree;
  function paint() {
    snow = document.createElement('canvas'); snow.width = W * 2; snow.height = H * 2;
    let c = snow.getContext('2d'); const random = U.rng(12); c.scale(2, 2);
    c.fillStyle = '#eef6fb'; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 46; k++) { // drawn twice, so the picture repeats without a seam
      const x = random() * W, y = random() * H, rx = 40 + random() * 90, ry = 6 + random() * 12, tint = random() < 0.5 ? '#d9e9f4' : '#ffffff';
      for (const up of [-H, 0, H]) { c.fillStyle = tint; c.beginPath(); c.ellipse(x, y + up, rx, ry, -0.06, 0, TAU); c.fill(); }
    }
    for (let k = 0; k < 130; k++) { c.fillStyle = k % 3 ? '#c5dbea' : '#ffffff'; c.fillRect(random() * W, random() * H, 2, 2); }
    tree = document.createElement('canvas'); tree.width = 180; tree.height = 240; c = tree.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#8fb2cc66'; c.beginPath(); c.ellipse(53, 108, 34, 9, 0, 0, TAU); c.fill();
    c.fillStyle = '#7b5240'; c.fillRect(40, 94, 10, 17);
    for (const [y, w, h] of [[98, 37, 42], [74, 30, 38], [49, 22, 34]]) {
      c.fillStyle = '#226a66'; c.beginPath(); c.moveTo(45 - w, y); c.quadraticCurveTo(45, y + 9, 45 + w, y); c.lineTo(45, y - h); c.fill();
      c.fillStyle = '#2f8a7c'; c.beginPath(); c.moveTo(45 - w, y); c.quadraticCurveTo(32, y + 6, 40, y + 4); c.lineTo(45, y - h); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(45, y - h - 2); c.lineTo(45 - w * 0.55, y - h * 0.42); c.quadraticCurveTo(38, y - h * 0.32, 43, y - h * 0.5); c.quadraticCurveTo(50, y - h * 0.3, 45 + w * 0.5, y - h * 0.46); c.fill();
    }
  }

  function aim(S, x) {
    if (Math.abs(x - S.target) < 1) return;
    const { me, him } = S;
    S.marks = S.marks.filter((m) => S.down - m.down < H + 60);
    if (Math.abs(me.v) > 120) S.marks.push({ who: 'me', x: me.x, down: S.down, label: 'keeps its speed', side: Math.sign(me.v) });
    if (Math.abs(him.v) > 120) S.marks.push({ who: 'him', x: him.x, down: S.down, label: 'stops dead', side: -Math.sign(him.v) });
    // Only a start from a standstill can be compared with the percentages of an ideal spring.
    S.swing = Math.abs(me.v) < 25 && Math.abs(x - me.x) > 60 ? { from: me.x, to: x, most: 0 } : null;
    him.from = him.x; him.t = 0; S.target = x; S.hop = 1;
  }

  const big = (ctx, label, x, y, size, color, align = 'center') => { ctx.font = U.font(size, 800); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.strokeText(label, x, y); ctx.fillStyle = color; ctx.fillText(label, x, y); };

  define('damped-springs', {
    h: H,
    play: { controls: 'press where the flag should go, or arrow keys', tap: 'steer' },
    hint: 'Press a place for the flag, and press another one before the skier gets there. The spring turns in a round line, and the fixed curve stops and leaves a corner. Then set the damping ratio to 1 and to 0.1.',
    params: [
      { k: 'hz', label: 'Frequency', min: 0.4, max: 4, step: 0.1, v: 0.9, unit: 'Hz' },
      { k: 'ratio', label: 'Damping ratio', min: 0.05, max: 1.5, step: 0.05, v: 0.35 },
      { k: 'other', label: 'Race a fixed curve', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, clock: 0, step: 0, down: 0, target: LEFT, hop: 0, me: { x: LEFT, v: 0 }, him: { x: LEFT, v: 0, from: LEFT, t: 9 }, path: [], marks: [], swing: null, puffs: [], random: U.rng(3) }),
    update(S, dt, P, I) {
      S.t += dt; S.down += SLOPE * dt; S.hop = Math.max(0, S.hop - dt * 4);
      if (I.auto) {
        S.clock += dt;
        while (S.step < PLAN.length && S.clock >= PLAN[S.step][0]) aim(S, PLAN[S.step++][1]);
        if (S.clock >= LOOP) { S.clock -= LOOP; S.step = 0; }
      } else {
        if (I.mouse.down) { const x = clamp(I.mouse.x, 60, W - 60); if (I.mouse.clicked || Math.abs(x - S.target) > 24) aim(S, x); }
        if (I.pressed.has('ArrowLeft') || I.pressed.has('KeyA')) aim(S, LEFT);
        if (I.pressed.has('ArrowRight') || I.pressed.has('KeyD')) aim(S, RIGHT);
      }
      const { me, him } = S, before = me.v;
      spring(me, S.target, P.hz, P.ratio, dt);
      const was = him.x; him.t += dt; him.x = lerp(him.from, S.target, smooth(clamp(him.t / length(P), 0, 1))); him.v = dt > 0 ? (him.x - was) / dt : 0;

      if (S.swing) {
        const { from, to } = S.swing, past = (me.x - to) * Math.sign(to - from);
        if (past > S.swing.most) { S.swing.most = past; S.swing.x = me.x; S.swing.down = S.down; }
        else if (S.swing.most > 0) { const much = Math.round(100 * S.swing.most / Math.abs(to - from)); if (much > 0) S.marks.push({ who: 'far', x: S.swing.x, down: S.swing.down, to, label: `${much}% too far`, side: Math.sign(to - from) }); S.swing = null; }
      }
      const last = S.path[S.path.length - 1];
      if (!last || S.down - last[0] > 2) { S.path.push([S.down, me.x, him.x]); if (S.path.length > 220) S.path.splice(0, 20); }

      const push = Math.abs(me.v - before) / Math.max(dt, 1e-4);
      if (push > 900 && S.puffs.length < 90) for (let n = 0; n < 2; n++) S.puffs.push({ x: me.x, y: LINE, vx: -Math.sign(me.v - before) * (30 + S.random() * 110), vy: -20 - S.random() * 90, r: 2 + S.random() * 4, t: 0 });
      for (const p of S.puffs) { p.t += dt; p.x += p.vx * dt; p.y += (p.vy - SLOPE) * dt; p.vy += 220 * dt; }
      S.puffs = S.puffs.filter((p) => p.t < 0.7);
    },
    draw(ctx, S, P) {
      if (!snow) paint();
      const off = Math.round(S.down % H * 2) / 2; ctx.drawImage(snow, 0, H - off - 0.5, W, H); ctx.drawImage(snow, 0, -off, W, H);
      const { me, him, target } = S;

      // Two grooves for every pair of skis, with a lit edge.
      const groove = (k, line, color) => {
        for (const ski of [-6, 6]) for (const [shift, tint, width] of [[1.5, '#ffffff', 4.5], [0, color, 3.5]]) {
          ctx.strokeStyle = tint; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
          for (const p of S.path) { const y = line - (S.down - p[0]); if (y > -20) ctx.lineTo(p[k] + ski + shift, y + shift); }
          ctx.lineTo((k === 1 ? me.x : him.x) + ski + shift, line + shift); ctx.stroke();
        }
      };
      if (P.other) groove(2, OTHER, '#ee9dbd');
      groove(1, LINE, '#56b9b6');
      ctx.lineCap = 'butt';

      for (let k = 0; k < 8; k++) { // trees along the piste
        const span = H + 150, y = ((k * 83 - S.down) % span + span) % span - 20, side = k % 2, size = 0.72 + U.hash(k, 3) * 0.35;
        ctx.drawImage(tree, (side ? W - 62 + U.hash(k, 1) * 20 : -28 - U.hash(k, 2) * 20), y - 115 * size, 90 * size, 120 * size);
      }

      // The flag, and the band that pulls.
      const pull = Math.abs(target - me.x), top = FLAG - 44 - S.hop * S.hop * 14;
      ctx.fillStyle = '#8fb2cc77'; ctx.beginPath(); ctx.ellipse(target + 5, FLAG + 3, 20, 5, 0, 0, TAU); ctx.fill();
      const thin = clamp(6 - pull / 75, 2, 6);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = thin + 3; ctx.beginPath(); ctx.moveTo(me.x, LINE - 18); ctx.quadraticCurveTo((me.x + target) / 2, (LINE + FLAG) / 2 + clamp(26 - pull / 6, 0, 26), target, FLAG - 14); ctx.stroke();
      ctx.strokeStyle = '#f08a24'; ctx.lineWidth = thin; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(target, FLAG + 2); ctx.lineTo(target, top); ctx.stroke();
      const wave = Math.sin(S.t * 9) * 3; ctx.fillStyle = '#f2542d'; ctx.beginPath(); ctx.moveTo(target + 1, top); ctx.quadraticCurveTo(target + 16, top - 5 + wave, target + 34, top + 9 + wave); ctx.quadraticCurveTo(target + 16, top + 15 - wave, target + 1, top + 21); ctx.fill();

      const skier = (o, line, color, h) => {
        const way = clamp(o.v / 420, -0.95, 0.95);
        ctx.fillStyle = '#7fa6c466'; ctx.beginPath(); ctx.ellipse(o.x + 6, line + 4, 23, 7, 0, 0, TAU); ctx.fill();
        for (const ski of [-7, 7]) { ctx.save(); ctx.translate(o.x + ski, line); ctx.rotate(-way); ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-3, -17, 6, 38, 3); ctx.fill(); ctx.fillStyle = color; ctx.fillRect(-1.5, -12, 3, 28); ctx.restore(); }
        U.hero(ctx, o.x, line + 3, { h, color, face: o.v < -8 ? -1 : 1, lean: clamp(o.v / 1300, -0.35, 0.35) });
      };
      if (P.other) skier(him, OTHER, CURVE, 40);
      skier(me, LINE, SPRING, 50);
      for (const p of S.puffs) { ctx.globalAlpha = 1 - p.t / 0.7; U.circle(ctx, p.x, p.y, p.r, '#ffffff', '#c5dbea'); }
      ctx.globalAlpha = 1;

      for (const m of S.marks) {
        if (m.who === 'him' && !P.other) continue;
        const y = (m.who === 'him' ? OTHER : LINE) - (S.down - m.down), color = m.who === 'him' ? CURVE : SPRING;
        if (y < 20 || y > LINE) continue;
        ctx.globalAlpha = clamp((y - 20) / 24, 0, 1) * clamp(((m.who === 'him' ? OTHER : LINE) - 44 - y) / 14, 0, 1); // not over the face of a skier
        if (m.who === 'far') { ctx.strokeStyle = SPRING; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(m.to, y); ctx.lineTo(m.x, y); ctx.stroke(); ctx.setLineDash([]); big(ctx, m.label, clamp(m.to - m.side * 12, 100, W - 100), y + 5, 14, SPRING, m.side > 0 ? 'right' : 'left'); }
        else { const side = m.x + m.side * 150 < 10 || m.x + m.side * 150 > W - 10 ? -m.side : m.side; ctx.lineWidth = 3; U.circle(ctx, m.x, y, 13, null, color); big(ctx, m.label, m.x + side * 20, y + 5, 15, color, side > 0 ? 'left' : 'right'); }
        ctx.globalAlpha = 1;
      }

      U.circle(ctx, 20, 20, 6, SPRING); big(ctx, 'Spring', 32, 25, 15, SPRING, 'left');
      if (P.other) { U.circle(ctx, W - 20, 20, 6, CURVE); big(ctx, 'Fixed curve', W - 32, 25, 15, CURVE, 'right'); }
    },
  });
})();
