// A walk through morning mist to find lost sheep. The marker sits on the sheep while it is in view and becomes an
// arrow that slides along the edge of the screen when it is not. It can stay on, fade nearby or wait until asked.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 372, TAU = Math.PI * 2, CX = W / 2;
  const LENS = 350, HORIZON = 176, EYE = 1.6, FAR = 30, NEAR = 0.6, MARGIN = 48; // LENS in px, the rest in meters and px
  const WOOD = 60, MEADOW = 22; // the trees and the grass repeat every so many meters, so the walk never ends
  const INK = '#2b2547', GOLD = '#ffd04d', CREAM = '#fff6e2', FOG = [250, 214, 196], WRONG = '#ff6f8f';
  const MODES = ['Fades when close', 'Always', 'Only when asked'], BELL = [590, 322];
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const wrap = (v, size) => v - size * Math.round(v / size);
  const oval = (c, x, y, rx, ry, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fillStyle = fill; c.fill(); };
  const mist = (rgb, u) => `rgb(${rgb.map((v, i) => Math.round(lerp(v, FOG[i], u)))})`;

  const random = U.rng(23);
  const TREES = Array.from({ length: 62 }, () => ({ x: random() * WOOD, z: random() * WOOD, kind: Math.floor(random() * 3), tall: 4.2 + random() * 2.8 }));
  const TUFTS = Array.from({ length: 150 }, () => ({ x: random() * MEADOW, z: random() * MEADOW, kind: random() < 0.3 ? 1 + Math.floor(random() * 3) : 0, size: 0.7 + random() * 0.6 }));

  // Trees in a few steps of mist, painted once. 100 units are one sprite width.
  const SHADES = 7, sprites = [];
  function tree(kind, shade) {
    const k = kind * SHADES + shade; if (sprites[k]) return sprites[k];
    const q = document.createElement('canvas'); q.width = 200; q.height = 300; const c = q.getContext('2d'), u = shade / (SHADES - 1) * 0.93, tone = (r, g, b) => mist([r, g, b], u); c.scale(2, 2); c.lineCap = 'round';
    c.strokeStyle = tone(92, 54, 72); c.lineWidth = 8; c.beginPath(); c.moveTo(50, 149); c.quadraticCurveTo(47, 110, 51, 72); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(50, 105); c.lineTo(66, 86); c.moveTo(50, 114); c.lineTo(35, 96); c.stroke();
    if (kind === 1) for (let i = 0; i < 4; i++) { const y = 104 - i * 24, w = 42 - i * 8; c.beginPath(); c.moveTo(50 - w, y); c.quadraticCurveTo(50, y + 13, 50 + w, y); c.lineTo(50, y - 42); c.fillStyle = tone(30 + i * 12, 92 + i * 14, 104 + i * 6); c.fill(); c.beginPath(); c.moveTo(50, y + 6); c.quadraticCurveTo(50 + w * 0.6, y + 6, 50 + w, y); c.lineTo(50, y - 42); c.fillStyle = `rgba(255,214,150,${0.2 * (1 - u)})`; c.fill(); }
    else { const base = kind ? [226, 104, 92] : [44, 128, 122]; for (const [x, y, r, d] of [[50, 56, 41, -18], [34, 66, 26, 0], [67, 60, 28, 6], [48, 38, 27, 18], [62, 34, 18, 40]]) oval(c, x, y, r, r * 0.95, tone(base[0] + d, base[1] + d, base[2] + d * 0.6)); for (let i = 0; i < 16; i++) { const a = U.hash(i, kind) * TAU, r = Math.sqrt(U.hash(i, 9)) * 34; oval(c, 54 + Math.cos(a) * r, 48 + Math.sin(a) * r, 4, 2, tone(base[0] + 48, base[1] + 48, base[2] + 24), a); } }
    return (sprites[k] = q);
  }

  // ---------------------------------------------------------------- where the goal is on the screen
  const local = (S, x, z) => { const dx = x - S.x, dz = z - S.z, s = Math.sin(S.yaw), c = Math.cos(S.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
  // Screen pixels from the center, y up, as in the lesson.
  function aim(S, clever) {
    const [x, z] = local(S, S.goal.x, S.goal.z), y = 1.75 - EYE, halfW = W / 2 - MARGIN, halfH = H / 2 - MARGIN, safe = Math.abs(z) < 0.05 ? 0.05 * (z < 0 ? -1 : 1) : z, px = x * LENS / safe, py = y * LENS / safe + (H / 2 - HORIZON), far = Math.hypot(x, z);
    if ((z > 0 || !clever) && Math.abs(px) < halfW && Math.abs(py) < halfH) return { on: true, x: px, y: py, far, behind: z < 0 };
    // the height used for the direction is the middle of the sheep, so straight behind means down
    let dx = clever ? x : px, dy = clever ? 0.6 - EYE : (0.6 - EYE) * LENS / safe; const long = Math.hypot(dx, dy); if (long < 0.01) { dx = 0; dy = -1; } else { dx /= long; dy /= long; }
    const t = Math.min(halfW / Math.max(Math.abs(dx), 0.001), halfH / Math.max(Math.abs(dy), 0.001));
    return { on: false, x: dx * t, y: dy * t, turn: Math.atan2(-dy, dx), far, behind: z < 0 };
  }
  function lose(S, turn, far) { const a = S.yaw + turn; S.goal = { x: S.x + Math.sin(a) * far, z: S.z + Math.cos(a) * far, face: turn > 0 ? -1 : 1, joy: 0 }; S.since = 0; }

  function update(S, dt, P, I) {
    S.t += dt; S.since += dt; const { mouse, keys } = I, clever = P.behind; let spin = 0, pace = 0;
    const [gx, gz] = local(S, S.goal.x, S.goal.z), far = Math.hypot(gx, gz), side = Math.atan2(gx, gz);
    const ask = () => { S.asked = 3; S.ring = 1; };
    const onBell = P.when === MODES[2] && Math.hypot(mouse.x - BELL[0], mouse.y - BELL[1]) < 42;
    if (I.pressed.has('Space')) ask(); if (mouse.clicked) { S.bell = onBell; if (onBell) ask(); S.last = mouse.x; } if (!mouse.down) S.bell = false;
    if (I.auto) {
      const spot = aim(S, clever);
      if (P.when === MODES[2] && S.since > 0.9 && S.since - dt <= 0.9) ask();
      if (S.goal.joy) spin = 0;
      else if (S.since > (P.when === MODES[2] ? 1.4 : 0.5)) { // it trusts the marker, so a wrong arrow sends it the wrong way for a while
        const trust = !clever && spot.behind && S.since < 6 && P.shape !== 'Compass', want = trust ? Math.sign(spot.x || 1) : clamp(side * 2.6, -1, 1); spin = want * 1.5; if (Math.abs(side) < 0.5) pace = clamp((far - 1.5) / 2, 0.25, 1);
      } else spin = Math.sin(S.since * 4) * 0.25;
    } else {
      if (keys.has('ArrowLeft') || keys.has('KeyA')) spin -= 1.7; if (keys.has('ArrowRight') || keys.has('KeyD')) spin += 1.7; if (keys.has('ArrowUp') || keys.has('KeyW')) pace = 1; if (keys.has('ArrowDown') || keys.has('KeyS')) pace = -0.6;
      if (mouse.down && !S.bell) { S.yaw += clamp(mouse.x - S.last, -60, 60) * 0.0062; S.last = mouse.x; pace = 1; }
    }
    S.spin = toward(S.spin, spin, 7, dt); S.pace = toward(S.pace, pace, 5, dt); S.yaw += S.spin * dt;
    S.x += Math.sin(S.yaw) * S.pace * 6 * dt; S.z += Math.cos(S.yaw) * S.pace * 6 * dt; S.step += Math.abs(S.pace) * dt * 8;
    for (const q of TREES) { const dx = wrap(S.x - q.x, WOOD), dz = wrap(S.z - q.z, WOOD), d = Math.hypot(dx, dz); if (d < 1.5 && d > 0.001) { const push = Math.min(1.5 - d, 7 * dt), c = Math.cos(S.yaw), s = Math.sin(S.yaw), way = dx * c - dz * s >= 0 ? 1 : -1; S.x += way * c * push; S.z -= way * s * push; } }
    if (S.goal.joy) { S.goal.joy += dt; if (S.goal.joy > 1.5) { S.found++; S.turn = -S.turn; lose(S, S.turn * (1.9 + (S.found % 3) * 0.55), 13 + (S.found % 3) * 3); } } else if (far < 2.9) S.goal.joy = 0.001;
    if (far > 42) lose(S, 2.4, 16);
    S.asked = Math.max(0, S.asked - dt); S.ring = Math.max(0, S.ring - dt * 1.6);
    const want = S.goal.joy ? (P.when === MODES[1] ? 1 : 0) : P.when === MODES[1] ? 1 : P.when === MODES[0] ? clamp((far - 3) / 4, 0, 1) : S.asked > 0 ? 1 : 0; S.alpha = toward(S.alpha, want, 9, dt);
  }

  // ---------------------------------------------------------------- the picture
  function sheepFace(c, r) { oval(c, 0, 0, r, r, CREAM); oval(c, -r * 0.62, -r * 0.05, r * 0.3, r * 0.16, INK, -0.4); oval(c, r * 0.62, -r * 0.05, r * 0.3, r * 0.16, INK, 0.4); oval(c, 0, r * 0.14, r * 0.44, r * 0.58, INK); oval(c, -r * 0.17, 0, r * 0.1, r * 0.13, CREAM); oval(c, r * 0.17, 0, r * 0.1, r * 0.13, CREAM); }
  function sheep(c, S, x, y, k, fog) { // k = px per meter
    const joy = S.goal.joy, hop = joy ? Math.abs(Math.sin(joy * 9)) * 0.3 * (1 - joy / 2) : 0, tone = (r, g, b) => mist([r, g, b], fog);
    c.save(); c.translate(x, y); c.scale(k, k); oval(c, 0, 0, 0.75, 0.11, `rgba(38,40,70,${0.3 * (1 - fog)})`); c.scale(S.goal.face, 1); c.translate(0, -hop); c.fillStyle = tone(60, 48, 78); for (const lx of [-0.42, -0.2, 0.2, 0.42]) c.fillRect(lx - 0.05, -0.4, 0.11, 0.4);
    for (const [px, py, r] of [[-0.45, -0.62, 0.3], [0, -0.55, 0.38], [0.42, -0.62, 0.3]]) oval(c, px, py, r, r * 0.9, tone(214, 190, 205)); for (const [px, py, r] of [[-0.48, -0.78, 0.28], [-0.2, -0.93, 0.3], [0.14, -0.94, 0.3], [0.44, -0.8, 0.27], [0, -0.72, 0.36]]) oval(c, px, py, r, r * 0.92, tone(255, 248, 236));
    c.save(); c.translate(0.68, -0.98 + Math.sin(S.t * 2) * 0.015); oval(c, -0.2, -0.04, 0.17, 0.07, tone(60, 48, 78), 0.5); oval(c, 0.2, -0.04, 0.17, 0.07, tone(60, 48, 78), -0.5); oval(c, 0, 0.05, 0.19, 0.27, tone(60, 48, 78)); oval(c, 0, -0.19, 0.2, 0.13, tone(255, 248, 236)); oval(c, -0.07, 0.01, 0.045, joy ? 0.02 : 0.055, tone(255, 248, 236)); oval(c, 0.08, 0.01, 0.045, joy ? 0.02 : 0.055, tone(255, 248, 236)); c.restore(); oval(c, 0.66, -0.6, 0.08, 0.09, tone(255, 190, 60)); c.restore();
  }
  const heart = (c, x, y, s, fill) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.6, y - s * 0.1, x, y + s); c.fillStyle = fill; c.fill(); };

  function land(c, S) {
    const sky = c.createLinearGradient(0, 0, 0, HORIZON + 10); sky.addColorStop(0, '#7f86c9'); sky.addColorStop(0.45, '#e5a8bd'); sky.addColorStop(1, mist(FOG, 0)); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const sun = CX + Math.sin(0.7 - S.yaw) * LENS * 1.15; if (Math.cos(0.7 - S.yaw) > 0) { const g = c.createRadialGradient(sun, 112, 8, sun, 112, 150); g.addColorStop(0, '#fff3cc'); g.addColorStop(0.16, '#fff0c4'); g.addColorStop(0.2, '#ffe9b077'); g.addColorStop(1, '#ffe9b000'); c.fillStyle = g; c.fillRect(0, 0, W, HORIZON); }
    // ridges go round the whole circle, so their waves are whole numbers
    for (const [tall, color, n, lift] of [[44, '#c9a3c4', 5, 0], [26, '#e4b6bd', 9, 2]]) { c.beginPath(); c.moveTo(0, HORIZON + 8); for (let x = 0; x <= W; x += 10) { const a = S.yaw + Math.atan((x - CX) / LENS); c.lineTo(x, HORIZON + 4 - tall * (0.55 + 0.25 * Math.sin(a * n + lift) + 0.2 * Math.sin(a * (n * 2 + 1) + lift * 3))); } c.lineTo(W, HORIZON + 8); c.fillStyle = color; c.fill(); }
    const grass = c.createLinearGradient(0, HORIZON - 4, 0, H); grass.addColorStop(0, mist(FOG, 0)); grass.addColorStop(0.16, '#d6c9a4'); grass.addColorStop(0.45, '#7fb18b'); grass.addColorStop(1, '#35777a'); c.fillStyle = grass; c.fillRect(0, HORIZON - 4, W, H);
  }
  const queue = [];
  function things(c, S) {
    queue.length = 0;
    for (const q of TREES) { const x = S.x + wrap(q.x - S.x, WOOD), z = S.z + wrap(q.z - S.z, WOOD), [a, b] = local(S, x, z); if (b > NEAR && b < FAR && Math.abs(a) < b + 4 && Math.hypot(x - S.goal.x, z - S.goal.z) > 2.6) queue.push([b, a, 1, q]); }
    for (const q of TUFTS) { const x = S.x + wrap(q.x - S.x, MEADOW), z = S.z + wrap(q.z - S.z, MEADOW), [a, b] = local(S, x, z); if (b > 1 && b < MEADOW / 2 && Math.abs(a) < b + 1) queue.push([b, a, 2, q]); }
    const [ga, gb] = local(S, S.goal.x, S.goal.z); if (gb > NEAR && Math.abs(ga) < gb + 3) queue.push([gb, ga, 3, S.goal]);
    queue.sort((a, b) => b[0] - a[0]); const bob = Math.sin(S.step) * 2 * Math.abs(S.pace);
    for (const [z, a, kind, q] of queue) {
      const k = LENS / z, x = CX + a * k, y = HORIZON + EYE * k + bob, fog = clamp((z - 3) / (FAR - 5), 0, 1);
      if (kind === 1) { const h = q.tall * k, w = h * 0.667; c.globalAlpha = clamp((z - NEAR) / 1.4, 0, 1) * clamp((FAR - z) / 4, 0, 1); oval(c, x, y, w * 0.3, w * 0.05, `rgba(38,40,80,${0.3 * (1 - fog)})`); c.drawImage(tree(q.kind, Math.round(Math.sqrt(fog) * (SHADES - 1))), x - w / 2, y - h * 0.99, w, h); c.globalAlpha = 1; }
      else if (kind === 2) { const s = q.size * k * 0.16; c.globalAlpha = clamp((MEADOW / 2 - z) / 3, 0, 1) * clamp(z - 1, 0, 1); c.strokeStyle = '#3f8a78'; c.lineWidth = Math.max(1, s * 0.22); c.beginPath(); for (const d of [-0.7, 0, 0.7]) { c.moveTo(x + d * s * 0.3, y); c.lineTo(x + d * s, y - s * (d ? 1 : 1.5)); } c.stroke(); if (q.kind) { const color = ['#fff3dc', '#ff9f8e', '#ffd76a'][q.kind - 1]; for (let i = 0; i < 5; i++) { const t = i * TAU / 5; oval(c, x + Math.cos(t) * s * 0.4, y - s * 1.6 + Math.sin(t) * s * 0.4, s * 0.3, s * 0.3, color); } oval(c, x, y - s * 1.6, s * 0.24, s * 0.24, '#d9773f'); } c.globalAlpha = 1; }
      else { sheep(c, S, x, y, k, Math.min(0.93, fog * 1.1)); if (q.joy) for (let i = 0; i < 5; i++) { const u = clamp(q.joy * 1.1 - i * 0.12, 0, 1); if (u > 0 && u < 1) { c.globalAlpha = 1 - u; heart(c, x + Math.sin(i * 2.4) * 70, y - k * 1.1 - u * 80, 9 + (i % 3) * 3, '#ff7f8f'); c.globalAlpha = 1; } } }
    }
  }

  function badge(c, r, edge) { c.save(); c.shadowColor = '#2b254766'; c.shadowBlur = 8; c.shadowOffsetY = 3; oval(c, 0, 0, r, r, edge); c.restore(); oval(c, 0, 0, r - 4, r - 4, INK); c.save(); c.translate(0, -1); sheepFace(c, r * 0.58); c.restore(); }
  function marker(c, S, P) {
    const m = aim(S, P.behind), x = CX + m.x, y = H / 2 - m.y, wrong = m.behind && !P.behind, color = wrong ? WRONG : GOLD; if (S.alpha < 0.01) return; c.save(); c.globalAlpha = S.alpha; c.translate(x, y);
    if (m.on) { const float = Math.sin(S.t * 3.5) * 3, s = 15; c.translate(0, -s - 8 + float); c.beginPath(); c.moveTo(0, -s * 1.25); c.lineTo(s, 0); c.lineTo(0, s * 1.25); c.lineTo(-s, 0); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); c.fillStyle = color; c.fill(); c.beginPath(); c.moveTo(0, -s * 1.25); c.lineTo(-s, 0); c.lineTo(0, 0); c.fillStyle = '#ffffff77'; c.fill(); tag(c, 0, -s * 1.25 - 13, wrong ? 'It is behind you' : `${Math.round(m.far)} m`, color); }
    else { const pulse = 1 + 0.05 * Math.sin(S.t * 6); c.scale(pulse, pulse); c.save(); c.rotate(m.turn); c.beginPath(); c.moveTo(41, 0); c.lineTo(15, -19); c.lineTo(15, 19); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); c.fillStyle = color; c.fill(); c.restore(); badge(c, 23, color); const inward = Math.abs(m.x) > W / 2 - MARGIN - 40 ? -Math.sign(m.x) * 54 : 0; tag(c, inward, inward ? 5 : -34, wrong ? (inward ? 'Wrong' : 'Wrong side') : `${Math.round(m.far)} m`, color); }
    c.restore();
  }
  function tag(c, x, y, words, color) { c.font = U.font(13, 700); const w = c.measureText(words).width + 16; c.beginPath(); c.roundRect(x - w / 2, y - 15, w, 21, 10); c.fillStyle = INK; c.fill(); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(words, x, y); }
  function compass(c, S) {
    const wide = 340, half = Math.PI / 2, x0 = CX - wide / 2, y = 20, [gx, gz] = local(S, S.goal.x, S.goal.z), side = Math.atan2(gx, gz); c.save(); c.globalAlpha = 0.25 + 0.75 * S.alpha; c.beginPath(); c.roundRect(x0, y, wide, 34, 17); c.fillStyle = '#2b2547dd'; c.fill(); c.save(); c.clip();
    for (let i = 0; i < 24; i++) { const a = Math.atan2(Math.sin(i * TAU / 24 - S.yaw), Math.cos(i * TAU / 24 - S.yaw)); if (Math.abs(a) > half) continue; const x = CX + a / half * (wide / 2 - 12); if (i % 6 === 0) { c.font = U.font(15, 800); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = CREAM; c.fillText('NESW'[i / 6], x, y + 22); } else { c.fillStyle = '#fff6e277'; c.fillRect(x - 1, y + 13, 2, i % 3 ? 6 : 10); } } c.restore();
    c.fillStyle = CREAM; c.beginPath(); c.moveTo(CX - 7, y + 42); c.lineTo(CX + 7, y + 42); c.lineTo(CX, y + 33); c.fill(); c.globalAlpha = S.alpha; const out = Math.abs(side) > half; c.translate(CX + clamp(side / half, -1, 1) * (wide / 2 - 12), y + 17); if (out) { const s = Math.sign(side); c.beginPath(); c.moveTo(s * 34, 0); c.lineTo(s * 17, -13); c.lineTo(s * 17, 13); c.fillStyle = GOLD; c.fill(); } badge(c, 20, GOLD); c.restore();
  }

  define('objective-markers', {
    h: H,
    hint: 'Find the sheep in the mist. Turn away from it and watch the arrow slide along the edge. Then make the marker wait until you ask.',
    play: { controls: 'hold to walk and drag to turn, or use the arrow keys', tap: 'steer' },
    params: [
      { k: 'when', label: 'Marker', type: 'select', options: MODES, v: MODES[0] },
      { k: 'shape', label: 'Shape', type: 'select', options: ['Marker and arrow', 'Compass'], v: 'Marker and arrow' },
      { k: 'behind', label: 'Arrow knows what is behind you', type: 'bool', v: true },
    ],
    init: () => { const S = { t: 0, x: 8, z: 8, yaw: -0.6, spin: 0, pace: 0, step: 0, found: 0, turn: 1, asked: 0, ring: 0, alpha: 1, last: CX, bell: false, goal: null, since: 0 }; lose(S, 2.1, 16); return S; },
    update,
    draw(ctx, S, P) {
      land(ctx, S); things(ctx, S); if (P.shape === 'Compass') compass(ctx, S); else marker(ctx, S, P);
      ctx.save(); ctx.translate(36, 38); badge(ctx, 20, CREAM); ctx.restore(); tag(ctx, 76, 43, String(S.found), CREAM);
      if (P.when === MODES[2]) { const [x, y] = BELL; if (S.ring > 0) { ctx.globalAlpha = S.ring; ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 30 + (1 - S.ring) * 46, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } oval(ctx, x, y, 30, 30, GOLD); oval(ctx, x, y, 26, 26, INK); U.text(ctx, 'Ask', x, y + 5, GOLD, 14, 'center'); }
      ctx.lineCap = 'butt';
    },
  });
})();
