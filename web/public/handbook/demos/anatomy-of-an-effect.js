// One strike of magic on a plaza at dusk, with its five layers on a timeline below it.
// The robot only leaves the ring when the warning gives it time to react, so muting or moving a layer has a consequence.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 440, SCENE = 276, HEAD = 20, ROW = 28.8;
  const LANE = 128, LAST = 120, LOOP = 132, PX = (W - 10 - LANE) / LAST; // the timeline holds 120 frames, at 60 frames a second
  const CX = 330, CY = 204, RX = 122, RY = 47;
  const REACT = 15, DASH = 9; // frames: a quarter of a second to notice the ring, then the time to run out of it
  const LAYERS = [
    { name: 'Ring', at: 0, len: 0, lead: true, color: '#ffd27a' },
    { name: 'Motes', at: 0, len: 0, color: '#c79a5a' },
    { name: 'Blast', at: 0, len: 15, lead: true, color: '#ffffff' },
    { name: 'Sparks', at: 1, len: 30, color: '#a9a3c4' },
    { name: 'Smoke', at: 7, len: 56, color: '#7d72a8' },
  ];
  const SIDES = { Enemy: { main: '#ff5d6c', deep: '#8f1f4c', spikes: true }, Friend: { main: '#5fe3d0', deep: '#1c6f86', spikes: false } };
  const ease = (u) => 1 - (1 - u) ** 3, TAU = Math.PI * 2;

  // start, end and how far along a layer is, all in frames
  function span(S, P, i) {
    const l = LAYERS[i], warning = i < 2, mixed = jumbled(S, P);
    const at = Math.max(0, (mixed || warning ? 0 : P.wind + l.at) + S.shift[i]);
    return { at, end: at + (warning ? P.wind : l.len) };
  }
  const jumbled = (S, P) => !P.beats || (S.auto && S.cast % 2 === 1);

  let plaza, puffs = {};
  function paint(w, h, work) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); work(g); return c; }
  function buildPlaza() {
    plaza = paint(W, SCENE, (g) => {
      const r = U.rng(8), sky = g.createLinearGradient(0, 0, 0, 130);
      sky.addColorStop(0, '#2b2350'); sky.addColorStop(0.6, '#6a3f73'); sky.addColorStop(1, '#d07a72');
      g.fillStyle = sky; g.fillRect(0, 0, W, SCENE);
      U.circle(g, 468, 78, 27, '#ffd9a8');
      for (const [y, color, tall] of [[112, '#7a4a78', 34], [124, '#523766', 22]]) {
        g.fillStyle = color; g.beginPath(); g.moveTo(0, 150);
        for (let x = 0; x <= W; x += 8) g.lineTo(x, y - tall * (U.noise1(x / 70, tall) * 0.5 + 0.5) - 3 * U.noise1(x / 13, 3));
        g.lineTo(W, 150); g.fill();
      }
      const floor = g.createLinearGradient(0, 124, 0, SCENE);
      floor.addColorStop(0, '#4b3a66'); floor.addColorStop(1, '#2a2145'); g.fillStyle = floor; g.fillRect(0, 126, W, SCENE);
      // flagstones: rows get taller toward the viewer
      for (let row = 0, y = 128; y < SCENE; row++) {
        const tall = 9 + row * 3.1, wide = 34 + row * 9;
        for (let x = -wide * (0.2 + 0.5 * (row % 2)); x < W; x += wide) {
          g.fillStyle = `hsl(${254 + r() * 14} ${24 + r() * 6}% ${25 + r() * 7 - row * 0.5}%)`;
          g.beginPath(); g.roundRect(x + 1, y + 1, wide - 2, tall - 2, 3); g.fill();
          g.fillStyle = 'rgba(255,190,170,.10)'; g.fillRect(x + 4, y + 1.5, wide - 8, 1.2);
        }
        y += tall;
      }
      // broken columns
      for (const [x, y, w, t] of [[38, 152, 26, 92], [176, 140, 18, 50], [560, 142, 20, 74], [614, 158, 28, 118]]) {
        g.fillStyle = 'rgba(15,8,35,.4)'; g.beginPath(); g.ellipse(x + 12, y + 2, w * 1.1, 6, 0, 0, TAU); g.fill();
        const side = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
        side.addColorStop(0, '#54406f'); side.addColorStop(0.65, '#8b6289'); side.addColorStop(1, '#c98a8c');
        g.fillStyle = side; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - t); g.lineTo(x - w * 0.1, y - t - 7); g.lineTo(x + w * 0.15, y - t + 3); g.lineTo(x + w / 2, y - t - 3); g.lineTo(x + w / 2, y); g.fill();
        g.fillStyle = 'rgba(40,25,70,.35)'; for (const k of [-0.25, 0.02, 0.28]) g.fillRect(x + w * k, y - t + 5, 2, t - 8);
        g.fillStyle = '#6d5080'; g.beginPath(); g.roundRect(x - w * 0.7, y - 8, w * 1.4, 10, 2); g.fill();
      }
    });
    for (const [key, a, b] of [['Enemy', '120,62,96', '66,40,86'], ['Friend', '92,140,160', '58,76,120']]) puffs[key] = paint(64, 64, (g) => {
      const f = g.createRadialGradient(28, 25, 3, 32, 32, 31); f.addColorStop(0, `rgba(${a},.95)`); f.addColorStop(0.55, `rgba(${b},.7)`); f.addColorStop(1, `rgba(${b},0)`);
      g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    });
  }

  // A ring on the floor. The enemy's has teeth that point inward, so its owner shows without its color.
  function ringPath(ctx, k, spikes, turn) {
    ctx.beginPath();
    const n = spikes ? 32 : 48;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU + turn, r = k * (spikes && i % 2 ? 0.8 : 1); ctx.lineTo(CX + Math.cos(a) * RX * r, CY + Math.sin(a) * RY * r); }
    ctx.closePath();
  }

  const DRAW = [
    (ctx, u, side) => {
      ctx.globalAlpha = 0.14 + 0.24 * u; ctx.fillStyle = side.main; ringPath(ctx, 1, side.spikes, 0); ctx.fill();
      ctx.globalAlpha = 1; ctx.lineJoin = 'round'; ctx.strokeStyle = side.deep; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = side.main; ctx.lineWidth = 3.5; ctx.stroke();
      ringPath(ctx, 1.02 - 0.92 * u, side.spikes, u * 0.9); ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2 + 2 * u; ctx.stroke();
    },
    (ctx, u, side) => {
      for (let i = 0; i < 22; i++) {
        const v = (u * 1.5 + U.hash(i, 1)) % 1, a = U.hash(i, 2) * TAU + v * 1.3, r = (1 - v) * 1.15;
        ctx.globalAlpha = 0.65 * Math.sin(v * Math.PI); U.circle(ctx, CX + Math.cos(a) * RX * r, CY - 4 + Math.sin(a) * RY * r - 42 * v * U.hash(i, 3), 1.6 + 1.6 * U.hash(i, 4), side.main);
      }
    },
    (ctx, u, side, frame) => {
      const k = ease(Math.min(1, u * 1.7)), out = u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55, white = frame < 4, w = RX * 1.02 * k, t = 158 * k;
      ctx.globalAlpha = 0.5 * out; ctx.fillStyle = side.main; ctx.beginPath(); ctx.ellipse(CX, CY, w * 1.25, RY * 1.25 * k, 0, 0, TAU); ctx.fill();
      const body = (s) => {
        ctx.beginPath();
        if (side.spikes) for (let i = 0; i <= 22; i++) { const a = Math.PI + (i / 22) * Math.PI, r = s * (i % 2 ? 0.58 : 0.86 + 0.24 * U.hash(i, 9)); ctx.lineTo(CX + Math.cos(a) * w * r, CY + Math.sin(a) * t * r); }
        else ctx.ellipse(CX, CY, w * s, t * 0.86 * s, 0, Math.PI, TAU);
        ctx.ellipse(CX, CY, w * s * 0.86, RY * 0.8 * k * s, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
      };
      ctx.globalAlpha = out; ctx.fillStyle = white ? '#fff' : side.main; body(1.05); ctx.fillStyle = white ? '#fff' : '#ffe7c9'; body(0.78 * (0.4 + 0.6 * out)); ctx.fillStyle = '#fff'; body(0.52 * out);
    },
    (ctx, u, side) => {
      ctx.lineCap = 'round'; ctx.strokeStyle = side.main;
      for (let i = 0; i < 26; i++) {
        const a = U.hash(i, 21) * TAU, far = 90 + 150 * U.hash(i, 22), up = 90 + 120 * U.hash(i, 23), p = (v) => [CX + Math.cos(a) * far * ease(v), CY + Math.sin(a) * far * 0.35 * ease(v) - up * (3.2 * v - 3.4 * v * v)];
        ctx.globalAlpha = 0.75 * (1 - u); ctx.lineWidth = 2.6 * (1 - u) + 0.6; ctx.beginPath(); ctx.moveTo(...p(Math.max(0, u - 0.07))); ctx.lineTo(...p(u)); ctx.stroke();
      }
    },
    (ctx, u, side, frame, name) => {
      for (let i = 0; i < 15; i++) {
        const a = U.hash(i, 31) * TAU, r = 0.25 + 0.75 * U.hash(i, 32), size = (34 + 40 * U.hash(i, 33)) * (0.5 + ease(u) * 0.8);
        ctx.globalAlpha = 0.95 * Math.min(1, u * 8) * (1 - u);
        ctx.drawImage(puffs[name], CX + Math.cos(a) * RX * r * (0.5 + 0.5 * ease(u)) - size / 2, CY + Math.sin(a) * RY * r - u * (36 + 60 * U.hash(i, 34)) - size * 0.7, size, size);
      }
    },
  ];

  define('anatomy-of-an-effect', {
    h: H,
    tip: 'Drag a bar, or tap a name to mute it',
    hint: 'The same spell, cast again and again. Tap a name to mute a layer, and drag a bar to move it. Mute the ring or make the warning short, and the robot has no time to get out.',
    params: [
      { k: 'beats', label: 'One beat after another', type: 'bool', v: true },
      { k: 'wind', label: 'Warning', min: 6, max: 50, step: 2, v: 36, unit: ' frames' },
      { k: 'side', label: 'Who casts it', type: 'select', options: ['Enemy', 'Friend'], v: 'Enemy' },
      { k: 'speed', label: 'Speed', min: 0.1, max: 1, step: 0.1, v: 0.5, unit: 'x' },
    ],
    init: () => ({ f: 82, cast: -1, auto: true, shift: [0, 0, 0, 0, 0], mute: [false, false, false, false, false], drag: null, hit: false, run: 0, strike: 36 }),
    update(S, dt, P, I) {
      S.auto = I.auto;
      const m = I.mouse;
      if (m.clicked) {
        const i = Math.floor((m.y - SCENE - HEAD) / ROW);
        if (i >= 0 && i < 5) { if (m.x < LANE - 4) S.mute[i] = !S.mute[i]; else S.drag = { i, from: m.x, was: S.shift[i] }; } else if (m.y < SCENE) S.f = LOOP;
      }
      if (!m.down) S.drag = null;
      if (S.drag) {
        const { i, from, was } = S.drag; S.shift[i] = 0;
        const { at, end } = span(S, P, i);
        S.shift[i] = U.clamp(Math.round(was + (m.x - from) / PX), -at, Math.max(-at, LAST - end));
      }
      S.f += dt * 60 * P.speed;
      if (S.f >= LOOP) { S.f = 0; S.cast++; }
      // The robot runs from the ring it can see. The strike lands where the blast bar starts, also when the blast is muted.
      S.strike = span(S, P, 2).at;
      const seen = S.mute[0] ? Infinity : span(S, P, 0).at + REACT;
      S.hit = P.side === 'Friend' || seen + DASH > S.strike;
      S.run = seen;
    },
    draw(ctx, S, P, w, h, I) {
      if (!plaza) buildPlaza();
      const side = SIDES[P.side], enemy = P.side === 'Enemy', f = S.f, since = f - S.strike, landed = since >= 0;
      U.clear(ctx, H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, SCENE); ctx.clip();
      const shake = landed && since < 10 ? (10 - since) * 0.45 : 0;
      ctx.translate(Math.sin(f * 2.1) * shake, Math.cos(f * 2.7) * shake);
      ctx.drawImage(plaza, 0, 0, W, SCENE);

      const layer = (i) => {
        const { at, end } = span(S, P, i); if (S.mute[i] || f < at || f >= end) return;
        ctx.save(); DRAW[i](ctx, (f - at) / (end - at), side, f - at, P.side); ctx.restore();
      };
      const shade = (x, y, r) => { ctx.fillStyle = 'rgba(14,8,34,.45)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.28, 0, 0, TAU); ctx.fill(); };
      layer(0);

      // the caster, with its arm lit while the spell gathers
      const lift = landed ? 0 : Math.sin(Math.min(1, f / Math.max(1, S.strike)) * Math.PI) * 5;
      shade(92, 222, 30);
      U.hero(ctx, 92, 222 - lift, { h: enemy ? 78 : 62, kind: enemy ? 'brute' : 'robot', color: side.main, face: 1, lean: landed && since < 12 ? 0.2 : 0 });
      if (!landed) { const r = 5 + 9 * (f / Math.max(1, S.strike)); ctx.globalAlpha = 0.35; U.circle(ctx, 134, 168 - lift, r * 1.8, side.main); ctx.globalAlpha = 1; U.circle(ctx, 134, 168 - lift, r, side.main); U.circle(ctx, 134, 168 - lift, r * 0.5, '#fff'); }

      // the one in the ring: dashes out, or is thrown into the air by the strike. It walks back for the next cast.
      const back = U.clamp((f - 96) / 26, 0, 1), dash = S.hit ? 0 : ease(U.clamp((f - S.run) / DASH, 0, 1)) * (1 - back);
      const fly = S.hit && landed ? U.clamp(since / 34, 0, 1) : 0, x = CX + dash * 164 + (fly * 34) * (1 - back), y = CY + 8 - Math.sin(fly * Math.PI) * 58;
      const down = S.hit && landed && fly >= 1 && back === 0, dashing = dash > 0 && dash < 1;
      shade(x, CY + 9, 24);
      U.hero(ctx, x, y, { h: enemy ? 62 : 78, kind: enemy ? 'robot' : 'brute', color: enemy ? SIDES.Friend.main : SIDES.Enemy.main, face: dashing && !back ? 1 : -1, run: dashing ? f * 0.5 : undefined, air: fly > 0 && fly < 1, hurt: fly > 0 && back === 0, lean: dashing && !back ? 0.35 : fly > 0 && fly < 1 ? -0.5 : 0, sy: down ? 0.72 : 1, sx: down ? 1.16 : 1 });

      for (const i of [1, 4, 2, 3]) layer(i);
      ctx.restore();

      if (landed && since < 62) U.tag(ctx, x, Math.max(34, y - 92), S.hit ? 'hit' : 'got out', S.hit === enemy ? C.bad : C.good);
      if (jumbled(S, P)) U.tag(ctx, W / 2, 24, 'all at once', C.bad); else if (S.auto) U.tag(ctx, W / 2, 24, 'one after another', C.good);

      // timeline
      ctx.fillStyle = '#1b1631'; ctx.fillRect(0, SCENE, W, H - SCENE);
      const X = (frame) => LANE + frame * PX, top = SCENE + HEAD;
      const beats = [['warning', 0, S.strike, '#ffd27a'], ['peak', S.strike, S.strike + 15, '#ffffff'], ['exit', Math.min(LAST, S.strike + 15), LAST, '#a99be0']];
      for (const [name, a, b, color] of beats) {
        ctx.globalAlpha = f >= a && f < b ? 0.2 : 0.08; ctx.fillStyle = color; ctx.fillRect(X(a) + 1, SCENE + 2, Math.max(0, (b - a) * PX - 2), H - SCENE - 4); ctx.globalAlpha = 1;
        if (b - a >= 12) U.text(ctx, name, (X(a) + X(b)) / 2, SCENE + 16, color, 12, 'center');
      }
      LAYERS.forEach((l, i) => {
        const y = top + i * ROW, { at, end } = span(S, P, i), off = S.mute[i], live = !off && f >= at && f < end;
        U.circle(ctx, 20, y + ROW / 2, l.lead ? 7 : 5, off ? null : l.color, off ? '#6a6288' : null);
        U.text(ctx, l.name, 36, y + ROW / 2 + 5, off ? '#7c749c' : live ? '#fff' : '#cfc8e6', 14);
        if (off) { ctx.fillStyle = '#7c749c'; ctx.fillRect(34, y + ROW / 2, 52, 1.5); }
        const tall = l.lead ? 20 : 13, grab = S.drag?.i === i;
        ctx.globalAlpha = off ? 0.25 : live || grab ? 1 : 0.68; ctx.fillStyle = l.color;
        ctx.beginPath(); ctx.roundRect(X(at), y + (ROW - tall) / 2, Math.max(8, Math.min(LAST, end) * PX - at * PX), tall, 5); ctx.fill(); ctx.globalAlpha = 1;
      });
      if (f < LAST) { ctx.fillStyle = side.main; ctx.fillRect(X(f) - 1, SCENE, 2.5, H - SCENE); ctx.beginPath(); ctx.moveTo(X(f) - 7, SCENE); ctx.lineTo(X(f) + 7, SCENE); ctx.lineTo(X(f), SCENE + 9); ctx.fill(); }
    },
  });
})();
