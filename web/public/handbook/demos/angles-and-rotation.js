// Two lighthouses follow the same smuggler. When the boat crosses the line where 180 becomes minus 180, plain
// subtraction sends the left lamp almost all the way round, and the wrapped difference takes the right lamp the short way.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp } = U, W = U.W, H = 380, TAU = Math.PI * 2, DEG = 180 / Math.PI;
  const VIEW = W / 2, TALL = H - 56, FAR = 98, NEAR = 70, BEAM = 11; // BEAM: half the width of the light, in degrees
  const CX = VIEW / 2, CY = 28 + TALL / 2;
  const wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180;
  const signed = (n) => { const r = Math.round(n); return `${r < 0 ? '−' : r ? '+' : ''}${Math.abs(r)}°`; };

  let sea;
  function night() {
    const c = document.createElement('canvas'), k = 2; c.width = VIEW * k; c.height = H * k;
    const g = c.getContext('2d'), random = U.rng(21); g.scale(k, k);
    const deep = g.createRadialGradient(CX, CY, 20, CX, CY, 230); deep.addColorStop(0, '#1d5068'); deep.addColorStop(0.45, '#123950'); deep.addColorStop(1, '#081a2c');
    g.fillStyle = deep; g.fillRect(0, 0, VIEW, H);
    g.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const x = random() * VIEW, y = random() * H, w = 5 + random() * 9; g.strokeStyle = `rgba(150,205,220,${0.05 + random() * 0.11})`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - 4, x, y); g.quadraticCurveTo(x + w / 2, y - 4, x + w, y); g.stroke(); }
    const blob = (r, rough, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, d = r + Math.sin(a * 3 + 1) * rough + Math.sin(a * 5) * rough * 0.6; g.lineTo(CX + Math.cos(a) * d, CY + Math.sin(a) * d * 0.96); } g.fill(); };
    blob(48, 3, '#9fd8dc2e'); blob(43, 3, '#c9eef02e'); blob(38, 3, '#8d7a5c'); blob(35, 3, '#c9b27f'); blob(28, 3, '#4d7a4c'); blob(25, 2.6, '#659a58');
    for (let i = 0; i < 9; i++) { const a = random() * TAU, d = 21 + random() * 4, r = 2.5 + random() * 2.5; g.fillStyle = '#2f5738'; g.beginPath(); g.arc(CX + Math.cos(a) * d + 1, CY + Math.sin(a) * d + 1.5, r, 0, TAU); g.fill(); g.fillStyle = '#7fb567'; g.beginPath(); g.arc(CX + Math.cos(a) * d, CY + Math.sin(a) * d, r * 0.8, 0, TAU); g.fill(); }
    return c;
  }

  function beam(ctx, a, t) {
    const r = a / DEG, half = BEAM / DEG, reach = 260;
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(r);
    ctx.globalCompositeOperation = 'lighter';
    for (const [wide, strong] of [[half * 1.5, 0.16], [half, 0.34], [half * 0.5, 0.26]]) {
      const light = ctx.createRadialGradient(0, 0, 8, 0, 0, reach); light.addColorStop(0, `rgba(255,226,150,${strong * 1.5})`); light.addColorStop(0.45, `rgba(255,214,128,${strong})`); light.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, reach, -wide, wide); ctx.fill();
    }
    ctx.restore();
    ctx.save(); ctx.translate(CX, CY);
    ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.arc(4, 5, 17, 0, TAU); ctx.fill();
    for (const [size, color] of [[17, '#f4efe2'], [14, '#d9483b'], [11, '#f4efe2'], [8.5, '#33424d']]) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, size, 0, TAU); ctx.fill(); }
    ctx.rotate(r); ctx.fillStyle = '#26323b'; ctx.fillRect(-7, -5, 14, 10); ctx.fillStyle = '#fff3c4'; ctx.fillRect(3, -5, 5, 10);
    const glow = ctx.createRadialGradient(6, 0, 0, 6, 0, 24 + Math.sin(t * 9)); glow.addColorStop(0, '#fff6d0cc'); glow.addColorStop(1, '#ffdf9000'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(6, 0, 25, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function boat(ctx, x, y, a, lit, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.sin(t * 2.3) * 0.05);
    ctx.strokeStyle = '#d6f2f244'; ctx.lineWidth = 1.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(10, s * 5); ctx.quadraticCurveTo(-14, s * 11, -36, s * 19); ctx.stroke(); }
    ctx.fillStyle = '#04101a77'; ctx.beginPath(); ctx.ellipse(1, 4, 21, 10, 0, 0, TAU); ctx.fill();
    const hull = (k, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(23 * k, 0); ctx.quadraticCurveTo(10 * k, -11 * k, -18 * k, -8 * k); ctx.lineTo(-18 * k, 8 * k); ctx.quadraticCurveTo(10 * k, 11 * k, 23 * k, 0); ctx.fill(); };
    hull(1, U.mix('#54707c', '#f6e6bd', lit)); hull(0.78, U.mix('#3b2f33', '#b0713a', lit));
    ctx.fillStyle = U.mix('#6d5358', '#ff6a50', lit); ctx.fillRect(-10, -5, 11, 10); ctx.fillStyle = U.mix('#8a9aa0', '#fff8e4', lit); ctx.fillRect(-8, -3, 5, 6);
    ctx.restore();
  }

  // What is left to turn, by each rule.
  const RULES = [(want, have) => want - have, (want, have) => wrap(want - have)];

  define('angles-and-rotation', {
    h: H,
    play: { controls: 'left and right arrows, or drag the boat', tap: 'steer' },
    hint: 'Row the boat back and forth across the dashed line on the left of an island. The number says how far each lamp thinks it has to turn. Plain subtraction counts almost a full circle there.',
    params: [
      { k: 'turn', label: 'Speed of the lamps', min: 60, max: 360, step: 20, v: 160, unit: '°/s' },
      { k: 'row', label: 'Speed of the boat', min: 20, max: 120, step: 5, v: 55, unit: '°/s' },
      { k: 'arc', label: 'Show the turn that is left', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, at: 88, far: FAR, dir: 1, ahead: 1, sail: 0, lamps: [0, 1].map(() => ({ a: 88, left: 0, lit: 1, share: 1, seen: 0, time: 0 })) }),
    update(S, dt, P, I) {
      S.t += dt;
      const before = S.at;
      if (I.auto) { // back and forth over the line
        const past = wrap(S.at - 180);
        if (past * S.dir > 62) S.dir = -S.dir;
        S.at = wrap(S.at + S.dir * P.row * dt); S.far += (FAR + Math.sin(S.t * 0.9) * 4 - S.far) * (1 - Math.exp(-3 * dt));
      } else if (I.mouse.down) {
        const x = (I.mouse.x < VIEW ? I.mouse.x : I.mouse.x - VIEW) - CX, y = I.mouse.y - CY, far = Math.hypot(x, y);
        if (far > 8) { const d = wrap(Math.atan2(y, x) * DEG - S.at), most = Math.max(P.row, P.turn * 0.85) * dt; S.at = wrap(S.at + clamp(d, -most, most)); S.far += (clamp(far, NEAR, FAR + 30) - S.far) * (1 - Math.exp(-10 * dt)); }
      } else {
        const on = (...keys) => keys.some((k) => I.keys.has(k));
        S.at = wrap(S.at + (on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')) * P.row * dt);
        S.far = clamp(S.far + (on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS')) * 60 * dt, NEAR, FAR + 30);
      }
      const moved = wrap(S.at - before); if (Math.abs(moved) > 0.01) S.ahead = Math.sign(moved);
      S.sail += (S.ahead - S.sail) * (1 - Math.exp(-7 * dt));
      S.lamps.forEach((lamp, i) => {
        const left = RULES[i](S.at, lamp.a), step = P.turn * dt;
        lamp.a = wrap(lamp.a + clamp(left, -step, step));
        lamp.left = RULES[i](S.at, lamp.a);
        const seen = Math.abs(wrap(S.at - lamp.a)) < BEAM;
        lamp.lit += (seen - lamp.lit) * (1 - Math.exp(-14 * dt));
        lamp.time += dt; lamp.seen += seen * dt;
        lamp.share = lamp.seen / Math.max(lamp.time, 1e-6);
      });
    },
    draw(ctx, S, P) {
      U.clear(ctx, H); sea ||= night();
      const names = ['Plain subtraction', 'The short way'];
      U.pair(ctx, H, S.lamps.map((lamp, i) => ({ label: names[i], good: i === 1, verdict: `Boat in the light: ${Math.round(lamp.share * 100)}%` })), (c, w, top, bottom, i) => {
        const lamp = S.lamps[i], color = i ? C.good : C.bad;
        c.drawImage(sea, 0, 0, VIEW, H);
        for (let k = 0; k < 3; k++) { const u = (S.t * 0.22 + k / 3) % 1; c.strokeStyle = `rgba(205,240,240,${0.16 * (1 - u)})`; c.lineWidth = 2; c.beginPath(); c.arc(CX, CY, 44 + u * 22, 0, TAU); c.stroke(); }
        c.strokeStyle = '#ffffff99'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(0, CY); c.lineTo(CX - 44, CY); c.stroke(); c.setLineDash([]);
        U.text(c, '−180°', 8, CY - 9, '#ffffffcc', 12); U.text(c, '180°', 8, CY + 19, '#ffffffcc', 12);
        beam(c, lamp.a, S.t);
        const r = S.at / DEG, x = CX + Math.cos(r) * S.far, y = CY + Math.sin(r) * S.far;
        boat(c, x, y, r + Math.PI / 2 * S.sail, lamp.lit, S.t);
        if (P.arc && Math.abs(lamp.left) > 4) { // the way this lamp is about to go, from its light to the boat
          const from = lamp.a / DEG, to = from + lamp.left / DEG, back = lamp.left > 0, R = 58;
          c.strokeStyle = '#0a1a28aa'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.arc(CX, CY, R, from, to, !back); c.stroke();
          c.strokeStyle = color; c.lineWidth = 5; c.beginPath(); c.arc(CX, CY, R, from, to, !back); c.stroke();
          const tx = CX + Math.cos(to) * R, ty = CY + Math.sin(to) * R, way = to + (back ? 1 : -1) * Math.PI / 2;
          c.fillStyle = color; c.beginPath(); c.moveTo(tx + Math.cos(way) * 11, ty + Math.sin(way) * 11); c.lineTo(tx + Math.cos(to) * 9, ty + Math.sin(to) * 9); c.lineTo(tx - Math.cos(to) * 9, ty - Math.sin(to) * 9); c.fill();
        }
        U.text(c, signed(lamp.left), w - 14, top + 30, Math.abs(lamp.left) > 180 ? C.bad : '#fff', 22, 'right');
        U.text(c, 'to turn', w - 14, top + 47, '#ffffffbb', 12, 'right');
      });
    },
  });
})();
