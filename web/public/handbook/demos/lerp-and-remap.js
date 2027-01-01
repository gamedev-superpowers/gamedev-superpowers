// One burner drives a paper balloon. The heat becomes a share between two marks, and the same share picks the color,
// the size, the height, the note and the stars, each on its own rail. Without the clamp, every one of them overshoots.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 410, TAU = Math.PI * 2;
  const VIEW = 400, GROUND = 290, INK = '#2c2f4a', CREAM = '#fdf3dc'; // VIEW: width of the landscape
  const HOT = 120, TX = 44, TW = 552, TY = 366; // the heat scale, 0 to HOT degrees
  const RX = 482, RW = 88, ROW = 58; // the rails

  const lerp = (a, b, t) => a + (b - a) * t;
  const inverseLerp = (a, b, v) => (v - a) / (b - a);
  const blend = (a, b, t) => `rgb(${a.map((n, i) => clamp(Math.round(lerp(n, b[i], t)), 0, 255)).join(',')})`;
  const COLD = [58, 128, 214], WARM = [240, 84, 50], DAY = [[120, 198, 226], [255, 240, 204]], DUSK = [[44, 40, 104], [242, 128, 104]];
  const SIZE = [24, 50], NOTE = [220, 880], STARS = [0, 40];

  const random = U.rng(5), SKY = Array.from({ length: 60 }, () => ({ x: random() * VIEW, y: 8 + random() * 190, r: 1 + random() * 1.5, k: random() * 6 }));
  const heatAt = (x) => clamp((x - TX) / TW, 0, 1) * HOT, heatX = (v) => TX + v / HOT * TW;

  let audio;
  function pluck(hz) {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume();
      const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
      osc.type = 'triangle'; osc.frequency.value = clamp(hz, 40, 4000); gain.gain.setValueAtTime(0, now); gain.gain.linearRampToValueAtTime(0.13, now + 0.012); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain).connect(audio.destination); osc.start(now); osc.stop(now + 0.34);
    } catch { /* a browser without sound still shows the notes */ }
  }

  const hills = [['#8fc2a0', '#4b4a80', 232, 20, 0.018, 1], ['#5fa67e', '#3a3a6c', 258, 15, 0.024, 3], ['#3d8765', '#2a2b55', GROUND, 5, 0.03, 5]].map(([day, dusk, y, tall, wide, off]) => ({ day: hex(day), dusk: hex(dusk), y, tall, wide, off }));
  function hex(c) { return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); }
  function land(ctx, hill, t) {
    for (const [up, fill] of [[5, '#1b1c4016'], [2.5, '#1b1c4026'], [0, blend(hill.day, hill.dusk, t)]]) { // the soft edge of a cut sheet
      ctx.beginPath(); ctx.moveTo(0, 340); for (let x = 0; x <= VIEW; x += 8) ctx.lineTo(x, hill.y - up + Math.sin(x * hill.wide + hill.off) * hill.tall); ctx.lineTo(VIEW, 340); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }
  }

  function balloon(ctx, x, y, r, color, dark, flame, t) { // (x, y): the floor of the basket
    const cy = y - r * 1.95 - 14, neck = y - 24;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.3) * 0.025); ctx.translate(-x, -y);
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 1.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 9, y - 15); ctx.lineTo(x + s * r * 0.3, cy + r * 1.1); ctx.stroke(); }
    const skin = () => { ctx.beginPath(); ctx.moveTo(x - r * 0.28, cy + r * 1.2); ctx.bezierCurveTo(x - r * 0.5, cy + r * 0.85, x - r, cy + r * 0.55, x - r, cy); ctx.arc(x, cy, r, Math.PI, 0); ctx.ellipse(x, cy, r, r, 0, 0, 0); ctx.bezierCurveTo(x + r, cy + r * 0.55, x + r * 0.5, cy + r * 0.85, x + r * 0.28, cy + r * 1.2); ctx.closePath(); };
    ctx.save(); ctx.translate(4, 5); ctx.fillStyle = '#1b1c4033'; skin(); ctx.fill(); ctx.restore(); ctx.fillStyle = color; skin(); ctx.fill();
    ctx.save(); skin(); ctx.clip();
    ctx.fillStyle = CREAM; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * r * 0.52, cy, r * 0.17, r * 1.3, s * -0.12, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(x, cy, r * 0.17, r * 1.35, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = dark; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x + r * 0.95, cy + r * 0.35, r * 1.15, 0, TAU); ctx.arc(x - r * 0.25, cy - r * 0.1, r * 1.25, 0, TAU, true); ctx.fill('evenodd');
    ctx.restore();
    const f = 5 + flame * 13 + Math.sin(t * 24) * 1.5; ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.moveTo(x - 5, neck + 5); ctx.quadraticCurveTo(x - 6, neck - f * 0.4, x, neck - f); ctx.quadraticCurveTo(x + 6, neck - f * 0.4, x + 5, neck + 5); ctx.fill(); ctx.fillStyle = '#fff0a8'; ctx.beginPath(); ctx.ellipse(x, neck + 1, 2.5, 3 + flame * 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a06a38'; ctx.beginPath(); ctx.roundRect(x - 12, y - 17, 24, 17, [2, 2, 6, 6]); ctx.fill(); ctx.fillStyle = '#c98f52'; ctx.fillRect(x - 13, y - 18, 26, 5); ctx.fillStyle = '#7d4f27'; ctx.fillRect(x - 12, y - 9, 24, 2);
    ctx.restore();
  }

  define('lerp-and-remap', {
    h: H,
    play: { controls: 'left and right arrows, or drag the heat', tap: 'steer' },
    hint: 'Drag the heat. All five beads stand at the same share, and every rail turns that share into its own range. Move the two marks, then switch off "Clamp the share" and drag past them.',
    params: [
      { k: 'clamp', label: 'Clamp the share', type: 'bool', v: true },
      { k: 'lo', label: 'Starts at', min: 0, max: 50, step: 5, v: 20, unit: '°' },
      { k: 'hi', label: 'Ends at', min: 60, max: 120, step: 5, v: 100, unit: '°' },
      { k: 'top', label: 'Highest point', min: 200, max: 1000, step: 50, v: 800, unit: ' m' },
    ],
    init: () => ({ t: 0, clock: 0, heat: 0, last: 0, notes: [] }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.auto) { S.clock += dt; S.heat = HOT / 2 * (1 - Math.cos(S.clock * TAU / 9)); }
      else if (I.mouse.down) S.heat += (heatAt(I.mouse.x) - S.heat) * (1 - Math.exp(-22 * dt));
      else S.heat = clamp(S.heat + (['ArrowRight', 'ArrowUp', 'KeyD'].some((k) => I.keys.has(k)) - ['ArrowLeft', 'ArrowDown', 'KeyA'].some((k) => I.keys.has(k))) * 50 * dt, 0, HOT);
      const t = share(S, P);
      if (Math.abs(t - S.last) > 0.16) { S.last = t; S.notes.push({ t: 0, k: t, s: S.notes.length % 2 ? 1 : -1 }); if (!I.auto) pluck(lerp(...NOTE, t)); }
      S.notes = S.notes.filter((n) => (n.t += dt) < 1.3);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      const t = share(S, P), past = t < 0 || t > 1, color = blend(COLD, WARM, t), high = lerp(0, P.top, t), r = lerp(...SIZE, t), stars = lerp(...STARS, t), hz = lerp(...NOTE, t);

      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VIEW, 340); ctx.clip();
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, blend(DAY[0], DUSK[0], t)); sky.addColorStop(1, blend(DAY[1], DUSK[1], t)); ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW, 340);
      SKY.slice(0, Math.max(0, Math.round(stars))).forEach((s) => { ctx.globalAlpha = 0.65 + 0.35 * Math.sin(S.t * 2 + s.k); U.circle(ctx, s.x, s.y, s.r, '#fffbe0'); }); ctx.globalAlpha = 1;
      U.circle(ctx, 318, lerp(70, 250, t), 24, blend([255, 222, 110], [255, 150, 100], t));
      const puff = (x, y, k) => { ctx.fillStyle = blend([255, 255, 255], [190, 130, 170], t); for (const [dx, dy, s] of [[-16, 3, 10], [0, -3, 14], [16, 3, 11]]) { ctx.beginPath(); ctx.arc(x + dx * k, y + dy * k, s * k, 0, TAU); ctx.fill(); } ctx.fillRect(x - 18 * k, y + 2 * k, 37 * k, 11 * k); };
      puff((60 + S.t * 5) % 460 - 30, 76, 1); puff((290 + S.t * 3.5) % 460 - 30, 138, 0.75);
      land(ctx, hills[0], t); land(ctx, hills[1], t);
      const by = GROUND - high * 0.155, bx = 190;
      // a measuring pole for the height
      ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(62, GROUND); ctx.lineTo(62, GROUND - 1000 * 0.155); ctx.stroke();
      for (let m = 0; m <= 1000; m += 200) { ctx.fillStyle = '#ffffffcc'; ctx.fillRect(56, GROUND - 1 - m * 0.155, 12, 2); }
      ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(68, by); ctx.lineTo(bx - 14, by); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(66, by); ctx.lineTo(54, by - 7); ctx.lineTo(54, by + 7); ctx.fill();
      balloon(ctx, bx, by, Math.max(4, r), color, INK, clamp(S.heat / HOT, 0, 1), S.t);
      for (const n of S.notes) { const u = n.t / 1.3, nx = bx + 26 + u * 60, ny = by - 12 - u * 34 - n.k * 12 + Math.sin(u * 7) * 5; ctx.globalAlpha = 1 - u; ctx.fillStyle = ctx.strokeStyle = CREAM; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(nx, ny, 5, 3.8, -0.4, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(nx + 4.5, ny - 1); ctx.lineTo(nx + 4.5, ny - 16); ctx.lineTo(nx + 11, ny - 11); ctx.stroke(); } ctx.globalAlpha = 1;
      land(ctx, hills[2], t);
      ctx.restore();

      // the five rails
      ctx.fillStyle = '#e9d9b6'; ctx.fillRect(VIEW, 0, W - VIEW, H); ctx.fillStyle = CREAM; ctx.fillRect(VIEW + 8, 8, W - VIEW - 16, 316);
      const at = RX + t * RW, rows = [['Color', ''], ['Size', `×${(r / SIZE[0]).toFixed(1)}`], ['Height', `${Math.round(high)} m`], ['Sound', `${Math.round(hz)} Hz`], ['Stars', `${Math.round(stars)}`]];
      const red = '#cf3a2b';
      ctx.fillStyle = past ? '#cf3a2b33' : '#2c2f4a1c'; ctx.fillRect(at - 9, 34, 18, ROW * 5 - 20);
      rows.forEach(([name, value], i) => {
        const y = 14 + i * ROW, ry = y + 38, ends = [RX - 30, RX + RW + 32];
        U.text(ctx, name, VIEW + 18, y + 15, INK, 13); U.text(ctx, value.replace('-', '−'), W - 18, y + 15, past ? red : INK, 14, 'right');
        if (i) { ctx.fillStyle = '#2c2f4a18'; ctx.fillRect(VIEW + 18, y - 3, W - VIEW - 36, 1); }
        if (i === 0) { const g = ctx.createLinearGradient(RX, 0, RX + RW, 0); g.addColorStop(0, blend(COLD, WARM, 0)); g.addColorStop(1, blend(COLD, WARM, 1)); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(RX, ry - 5, RW, 10, 5); ctx.fill(); U.circle(ctx, ends[0], ry, 8, blend(COLD, WARM, 0)); U.circle(ctx, ends[1], ry, 8, blend(COLD, WARM, 1)); }
        else if (i === 3) { ctx.strokeStyle = '#8d88a0'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 88; k++) { const u = k / 88; ctx.lineTo(RX + u * RW, ry + Math.sin(TAU * (2 * u + 3 * u * u)) * 7); } ctx.stroke(); }
        else { ctx.strokeStyle = '#a79f9c'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(RX, ry); ctx.lineTo(RX + RW, ry); ctx.stroke(); ctx.lineCap = 'butt'; }
        if (i === 1) { U.circle(ctx, ends[0], ry, 5, INK); U.circle(ctx, ends[1], ry, 10.5, INK); }
        if (i > 1) [[0, P.top], NOTE, STARS][i - 2].forEach((n, k) => U.text(ctx, String(n), ends[k], ry + 4, '#6b6780', 11.5, 'center'));
        ctx.fillStyle = '#2c2f4a44'; ctx.beginPath(); ctx.arc(at + 1, ry + 3, 10, 0, TAU); ctx.fill(); U.circle(ctx, at, ry, 10, past ? red : INK); U.circle(ctx, at, ry, 7, color); U.circle(ctx, at - 2.5, ry - 2.5, 2, '#ffffffbb');
      });

      // the heat, with the two marks that stand for share 0 and share 1
      ctx.fillStyle = '#33365a'; ctx.fillRect(0, 332, W, H - 332); ctx.fillStyle = '#ffffff14'; ctx.fillRect(0, 332, W, 2);
      const x0 = heatX(P.lo), x1 = heatX(P.hi), x = heatX(S.heat);
      ctx.fillStyle = '#22243f'; ctx.beginPath(); ctx.roundRect(TX - 8, TY - 7, TW + 16, 14, 7); ctx.fill();
      const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, blend(COLD, WARM, 0)); g.addColorStop(1, blend(COLD, WARM, 1)); ctx.fillStyle = g; ctx.fillRect(x0, TY - 7, x1 - x0, 14);
      for (const [mx, n] of [[x0, P.lo], [x1, P.hi]]) { ctx.fillStyle = CREAM; ctx.fillRect(mx - 1.5, TY - 13, 3, 26); U.text(ctx, `${n}°`, mx, TY + 32, CREAM, 13, 'center'); }
      U.circle(ctx, x, TY + 3, 17, '#0006'); U.circle(ctx, x, TY, 17, CREAM); U.circle(ctx, x, TY, 13, color);
      U.text(ctx, `share ${t.toFixed(2).replace('-', '−')}`, x1 - x0 < 170 ? 84 : (x0 + x1) / 2, TY + 32, past ? '#ff9b88' : '#fff', 15, 'center');
    },
  });

  function share(S, P) { const t = inverseLerp(P.lo, P.hi, S.heat); return P.clamp ? clamp(t, 0, 1) : t; }
})();
