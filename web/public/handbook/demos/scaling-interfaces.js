// One submarine game on a phone, a handheld, a monitor and a television. Its interface is laid out by the lesson's own
// rules: a scale from the reference resolution, anchors, a safe area and a check of the text in real pixels.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 412, TAU = Math.PI * 2;
  const REF = [1920, 1080], TEXT = 36; // reference units
  // w and h in real pixels. ask = height of a line in pixels: Xbox guideline for phone, PC and console (26 at 1080p, so 52 at 4K).
  // The handheld has no line height there, so it uses Valve's better 12 px for a letter, which is about 0.72 of this line.
  const DEVICES = [
    { name: 'Phone', w: 2400, h: 1080, view: 330, ask: 72 },
    { name: 'Handheld', w: 1280, h: 800, view: 372, ask: 17 },
    { name: 'Monitor', w: 1920, h: 1080, view: 480, ask: 18 },
    { name: 'Television', w: 3840, h: 2160, view: 588, ask: 52 },
  ];
  const MX = W / 2, MY = 196, LIMITS = [250, 600, 130, 334];
  const kindOf = (w) => (w < 348 ? 0 : w < 426 ? 1 : w < 534 ? 2 : 3);
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const WORDS = 'Follow the yellow fish to the sunken bell';

  function scales(mode, d, px, P, boost) {
    const k = boost * P.size, fit = Math.min(px[0] / REF[0], px[1] / REF[1]);
    if (mode === 'Fixed pixels') return [1, 1];
    if (mode === 'Stretch') return [px[0] / REF[0] * k, px[1] / REF[1] * k];
    return [fit * k, fit * k];
  }

  // Everything that does not move, painted once per size of the table.
  let table, sea;
  function paint() {
    table = document.createElement('canvas'); table.width = W * 2; table.height = H * 2;
    let c = table.getContext('2d'); c.scale(2, 2);
    const g = c.createRadialGradient(MX, 150, 40, MX, 200, 420); g.addColorStop(0, '#ffe2bd'); g.addColorStop(1, '#f0a27e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.13; c.fillStyle = '#c95f4e'; const r = U.rng(3);
    for (let i = 0; i < 46; i++) { c.beginPath(); c.arc(r() * W, r() * H, 3 + r() * 9, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // 900 by 400, drawn to cover any screen
    sea = document.createElement('canvas'); sea.width = 1800; sea.height = 800; c = sea.getContext('2d'); c.scale(2, 2);
    const s = c.createLinearGradient(0, 0, 0, 400); s.addColorStop(0, '#4fd0cf'); s.addColorStop(0.45, '#1f8fb0'); s.addColorStop(1, '#173f7a'); c.fillStyle = s; c.fillRect(0, 0, 900, 400);
    for (let i = 0; i < 7; i++) { const x = 60 + i * 130, l = c.createLinearGradient(0, 0, 0, 300); l.addColorStop(0, 'rgba(235,255,240,.26)'); l.addColorStop(1, 'rgba(235,255,240,0)'); c.fillStyle = l; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 34, 0); c.lineTo(x - 50, 300); c.lineTo(x - 120, 300); c.fill(); }
    for (const [base, color, seed, amp] of [[300, '#2177a0', 1, 60], [335, '#1b5b8c', 2, 44], [366, '#123c6b', 3, 26]]) {
      c.fillStyle = color; c.beginPath(); c.moveTo(0, 400); for (let x = 0; x <= 900; x += 6) c.lineTo(x, base - amp * (0.5 + 0.5 * U.noise1(x / 90, seed)) - 7 * U.noise1(x / 17, seed + 5)); c.lineTo(900, 400); c.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * 900, y = 372 + r() * 26, tall = 24 + r() * 46, color = ['#ff7f72', '#ffb25a', '#d46bb0', '#5cc98f'][i % 4]; c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 7;
      for (const a of [-0.5, 0, 0.45]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + a * 10, y - tall * 0.6, x + a * tall, y - tall * (1 - Math.abs(a) * 0.4)); c.stroke(); }
    }
  }
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };

  function body(c, d, x, y, w, h) {
    c.fillStyle = 'rgba(120,40,40,.22)'; c.beginPath(); c.ellipse(MX, Math.min(H - 48, y + h + (d > 1 ? 30 : 18)), w * 0.55, 10, 0, 0, TAU); c.fill();
    if (d === 0) { c.fillStyle = '#33263f'; box(c, x - 10, y - 9, w + 20, h + 18, 24); c.fill(); c.strokeStyle = '#8b6f9b'; c.lineWidth = 2; c.stroke(); }
    if (d === 1) {
      c.fillStyle = '#4a4568'; box(c, x - 62, y - 12, w + 124, h + 24, 40); c.fill(); c.strokeStyle = '#8580ab'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#211c33'; box(c, x - 6, y - 6, w + 12, h + 12, 8); c.fill();
      U.circle(c, x - 34, y + 42, 17, '#2b2642'); U.circle(c, x - 34, y + 42, 11, '#ff8d6b'); U.circle(c, x + w + 34, y + h - 44, 17, '#2b2642'); U.circle(c, x + w + 34, y + h - 44, 11, '#ff8d6b');
      c.fillStyle = '#2b2642'; box(c, x - 39, y + h - 62, 10, 32, 3); c.fill(); box(c, x - 50, y + h - 51, 32, 10, 3); c.fill();
      for (const [dx, dy, col] of [[0, -13, '#ffd166'], [13, 0, '#ff7f72'], [0, 13, '#6ad7a5'], [-13, 0, '#67c5ee']]) U.circle(c, x + w + 34 + dx, y + 42 + dy, 6.5, col);
    }
    if (d === 2) { c.fillStyle = '#c9b7ae'; c.fillRect(MX - 22, y + h + 6, 44, 26); box(c, MX - 74, y + h + 28, 148, 9, 4); c.fill(); c.fillStyle = '#f7ece2'; box(c, x - 9, y - 9, w + 18, h + 26, 10); c.fill(); U.circle(c, MX, y + h + 8, 3, '#d98a76'); }
    if (d === 3) { c.strokeStyle = '#6a3c35'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 70, y + h); c.lineTo(x + 56, y + h + 24); c.moveTo(x + w - 70, y + h); c.lineTo(x + w - 56, y + h + 24); c.stroke(); c.fillStyle = '#2a2130'; box(c, x - 7, y - 7, w + 14, h + 14, 7); c.fill(); }
  }

  function game(c, S, w, h) {
    const k = Math.max(w / 620, h / 344), sw = w / k, sh = h / k; // the background covers, edge to edge
    c.save(); c.scale(k, k); c.translate(sw / 2, sh / 2);
    c.drawImage(sea, -450 + Math.sin(S.t * 0.2) * 60, -400 + sh / 2, 900, 400);
    for (let i = 0; i < 9; i++) { const v = (S.t * 0.09 + i * 0.13) % 1, x = -270 + (i * 173) % 560 + Math.sin(S.t + i) * 5; c.strokeStyle = 'rgba(235,255,250,.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, sh / 2 - v * sh, 2 + i % 4, 0, TAU); c.stroke(); }
    for (let i = 0; i < 5; i++) { const x = 80 + i * 27 + Math.sin(S.t * 0.9 + i) * 9, y = -26 + (i % 3) * 19 + Math.sin(S.t * 1.7 + i * 2) * 4, f = Math.sin(S.t * 9 + i) * 3; c.fillStyle = '#ffd84d'; c.beginPath(); c.ellipse(x, y, 9, 5, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x - 15, y - 5 + f); c.lineTo(x - 15, y + 5 + f); c.fill(); U.circle(c, x + 5, y - 1, 1.3, '#4a2b1a'); }
    const y = Math.sin(S.t * 1.4) * 6 + 4; c.translate(-52, y); c.rotate(Math.sin(S.t * 1.4 + 1) * 0.04);
    const beam = c.createLinearGradient(46, 0, 190, 0); beam.addColorStop(0, 'rgba(255,250,200,.55)'); beam.addColorStop(1, 'rgba(255,250,200,0)'); c.fillStyle = beam; c.beginPath(); c.moveTo(46, 4); c.lineTo(190, -34); c.lineTo(190, 50); c.fill();
    c.fillStyle = '#c7433f'; c.fillRect(-9, -38, 20, 18); c.fillRect(0, -50, 5, 14); c.fillRect(0, -50, 15, 5);
    c.beginPath(); c.moveTo(-42, 0); c.lineTo(-62, -17); c.lineTo(-62, 17); c.fill();
    const hull = c.createLinearGradient(0, -26, 0, 28); hull.addColorStop(0, '#ff8f70'); hull.addColorStop(0.5, '#f05f52'); hull.addColorStop(1, '#a8323f'); c.fillStyle = hull; c.beginPath(); c.ellipse(0, 2, 52, 27, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(-4, -14, 32, 5, 0, 0, TAU); c.fill();
    for (const x of [-22, 3, 28]) { U.circle(c, x, 0, 9, '#ffe1a8'); U.circle(c, x, 0, 6.5, '#2b6d94'); U.circle(c, x - 2, -2, 2, '#bdf3ff'); }
    const a = S.t * 14; c.fillStyle = '#ffe1a8'; c.beginPath(); c.ellipse(-64, 0, 3, 16 * Math.abs(Math.cos(a)) + 2, 0, 0, TAU); c.fill();
    c.restore();
  }

  const FONT = (c) => { c.font = `700 ${TEXT / 1.2}px ${U.SANS}`; c.textBaseline = 'middle'; }; // a line of this face is about 1.2 of its font size
  function wrap(c, words, room) { const out = []; let line = ''; for (const word of words.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && c.measureText(next).width > room) { out.push(line); line = word; } else line = next; } return [...out, line]; }

  // Draws in reference units. Each piece sits at its anchor: 0 is left or top, 1 is right or bottom.
  function hud(c, S, rootW, rootH) {
    FONT(c);
    const plate = (x, y, w, h) => { c.fillStyle = 'rgba(16,30,64,.78)'; box(c, x, y, w, h, 24); c.fill(); c.strokeStyle = 'rgba(255,240,205,.75)'; c.lineWidth = 4; c.stroke(); };
    const M = Math.min(32, rootH * 0.05);
    // health, top left
    plate(M, M, 380, 126);
    for (let i = 0; i < 4; i++) { const x = M + 54 + i * 88, y = M + 42; c.fillStyle = i < 3 ? '#ff6b6b' : 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(x, y + 26); c.bezierCurveTo(x - 48, y - 6, x - 22, y - 36, x, y - 12); c.bezierCurveTo(x + 22, y - 36, x + 48, y - 6, x, y + 26); c.fill(); }
    c.fillStyle = '#fff6df'; c.textAlign = 'left'; c.fillText('Hull 75 of 100', M + 24, M + 98);
    // sonar, top right: a circle, so a stretch shows at once
    const r = clamp((rootW - 380 - M * 3) / 2, 48, 120), sx = rootW - M - r, sy = M + r; U.circle(c, sx, sy, r, 'rgba(16,48,64,.85)'); c.lineWidth = 7; U.circle(c, sx, sy, r, null, '#ffe9bd'); c.lineWidth = 3; U.circle(c, sx, sy, r * 0.55, null, 'rgba(110,240,190,.5)');
    const a = S.t * 1.8; c.fillStyle = 'rgba(110,240,190,.35)'; c.beginPath(); c.moveTo(sx, sy); c.arc(sx, sy, r - 6, a - 0.8, a); c.fill(); U.circle(c, sx, sy, 11, '#ff8f70'); U.circle(c, sx + r * 0.52, sy - r * 0.25, 11, '#ffd84d');
    // torpedoes, bottom right
    const aw = rootW < 640 ? 200 : 260;
    plate(rootW - M - aw, rootH - M - 100, aw, 100); c.fillStyle = '#ffd166'; box(c, rootW - M - aw + 20, rootH - M - 64, aw === 200 ? 44 : 78, 28, 14); c.fill(); c.fillStyle = '#fff6df'; c.textAlign = 'right'; c.fillText('8 / 12', rootW - M - 26, rootH - M - 48);
    // hint, bottom left: wraps and grows upward
    const room = Math.max(190, rootW - aw - M * 3 - 56), free = rootH - 126 - M * 3; let lines = wrap(c, WORDS, Math.min(room, 720));
    if (lines.length * 44 + 40 > free) lines = wrap(c, 'Follow the fish', room);
    const tall = lines.length * 44 + 40, wide = Math.max(...lines.map((l) => c.measureText(l).width)) + 56;
    plate(M, rootH - M - tall, wide, tall); c.fillStyle = '#fff6df'; c.textAlign = 'left'; lines.forEach((l, i) => c.fillText(l, M + 28, rootH - M - tall + 42 + i * 44));
  }

  define('scaling-interfaces', {
    h: H, asDrawn: true,
    hint: 'Drag the round handle to go from a phone to a television. Health, sonar and torpedoes stay in their corners, and the tag compares the text with the size that guidelines ask for. Try the other layouts. The devices are not drawn to one scale.',
    tip: 'Drag the corner of the screen',
    params: [
      { k: 'mode', label: 'Layout', type: 'select', options: ['Anchors', 'Stretch', 'Fixed pixels'], v: 'Anchors' },
      { k: 'phone', label: 'Bigger on a phone', type: 'bool', v: true },
      { k: 'size', label: 'Text size setting', min: 1, max: 2, step: 0.1, v: 1, unit: '×' },
      { k: 'safe', label: 'Keep to the safe area', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, w: 330, h: 330 * 1080 / 2400, d: 0, boost: 1, since: 0, k: 0, drag: false, mine: false }),
    update(S, dt, P, I) {
      S.t += dt; S.since += dt;
      const m = I.mouse;
      if (m.clicked || (m.down && S.drag)) { S.drag = true; S.mine = true; }
      if (!m.down) S.drag = false;
      if (I.auto && !m.down) S.mine = false;
      if (S.drag) {
        S.w = toward(S.w, clamp((m.x - MX) * 2, LIMITS[0], LIMITS[1]), 20, dt); S.h = toward(S.h, clamp((m.y - MY) * 2, LIMITS[2], LIMITS[3]), 20, dt);
      } else if (!S.mine) {
        if (S.since > 3.2) { S.since = 0; S.k = (S.k + 1) % DEVICES.length; }
        const d = DEVICES[S.k]; S.w = toward(S.w, d.view, 7, dt); S.h = toward(S.h, d.view * d.h / d.w, 7, dt);
      }
      const d = kindOf(S.w); if (d !== S.d) S.d = d;
      // Left alone, the phone first shows the plain scale for a second, and then the correction.
      const want = S.d === 0 && P.phone && (S.mine || S.since > 1.3) ? 2 : 1; S.boost = toward(S.boost, want, 9, dt); if (Math.abs(S.boost - want) < 0.004) S.boost = want;
    },
    draw(ctx, S, P) {
      if (!table) paint();
      ctx.drawImage(table, 0, 0, W, H);
      const { w, h, d } = S, dev = DEVICES[d], x = MX - w / 2, y = MY - h / 2, real = dev.w / dev.view, px = [w * real, h * real];
      body(ctx, d, x, y, w, h);
      ctx.save(); box(ctx, x, y, w, h, d === 0 ? 16 : 4); ctx.clip(); ctx.translate(x, y); game(ctx, S, w, h);
      // the part of the picture a player is sure to see: 5% in from each edge of a television, and clear of a phone's camera
      const inset = d === 3 ? [w * 0.05, h * 0.05, w * 0.05, h * 0.05] : d === 0 ? [28, 4, 10, 4] : [0, 0, 0, 0], use = P.safe ? inset : [0, 0, 0, 0];
      const [sx, sy] = scales(P.mode, d, px, P, S.boost), ux = sx / real, uy = sy / real, rw = (w - use[0] - use[2]) / ux, rh = (h - use[1] - use[3]) / uy;
      // stretched and fixed layouts know no anchors: they were placed once, on the reference screen
      const placed = P.mode === 'Anchors' ? [rw, rh] : P.mode === 'Stretch' ? [REF[0] / P.size / S.boost, REF[1] / P.size / S.boost] : REF;
      ctx.save(); ctx.translate(use[0], use[1]); if (P.mode === 'Stretch') ctx.scale((w - use[0] - use[2]) / w, (h - use[1] - use[3]) / h); ctx.scale(ux, uy); hud(ctx, S, placed[0], placed[1]); ctx.restore();
      if (d === 0) { ctx.fillStyle = '#33263f'; box(ctx, -12, h / 2 - 32, 32, 64, 11); ctx.fill(); U.circle(ctx, 9, h / 2, 4.5, '#5a7fa8'); }
      if (d === 3) { // what an overscanning set cuts off
        ctx.fillStyle = 'rgba(30,18,34,.55)'; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(inset[0], inset[1], w - inset[0] * 2, h - inset[1] * 2); ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(255,233,189,.8)'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.strokeRect(inset[0], inset[1], w - inset[0] * 2, h - inset[1] * 2); ctx.setLineDash([]);
      }
      ctx.restore();
      const pulse = S.mine ? 0 : 2 * Math.sin(S.t * 4); U.circle(ctx, x + w, y + h, 15 + pulse, 'rgba(255,255,255,.45)'); U.circle(ctx, x + w, y + h, 10, '#fff'); ctx.lineWidth = 3; U.circle(ctx, x + w, y + h, 10, null, '#e0574a');
      // the verdict, on a paper label
      const line = Math.round(TEXT * sy), good = line >= dev.ask, big = U.phone ? 24 : 15, top = H - (U.phone ? 42 : 34), tall = U.phone ? 38 : 28, mid = top + tall / 2 + big * 0.36;
      const left = U.phone ? `${dev.name}` : `${dev.name}  ${Math.round(px[0])} × ${Math.round(px[1])}`, right = `Text ${line} px, aim for ${dev.ask}`, wl = U.phone ? 190 : 250, wr = U.phone ? 380 : 232;
      ctx.fillStyle = '#fff5e4'; box(ctx, MX - (wl + wr + 10) / 2, top, wl, tall, 9); ctx.fill(); ctx.fillStyle = good ? '#1f7f63' : '#c93a46'; box(ctx, MX - (wl + wr + 10) / 2 + wl + 10, top, wr, tall, 9); ctx.fill();
      U.text(ctx, left, MX - (wr + 10) / 2, mid, '#54303a', big, 'center'); U.text(ctx, right, MX + (wl + 10) / 2, mid, '#fff', big, 'center');
    },
  });
})();
