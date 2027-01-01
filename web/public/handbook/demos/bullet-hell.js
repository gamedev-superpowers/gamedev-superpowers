// A paper crane in the petal storm of a night flower. Both views are one flight through the same shots: on the left the
// whole crane can be hit, on the right only the small spot in its middle. The gold thread is a way through, found live.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 420, VW = W / 2, TOP = 28, BASE = H - 28, TAU = Math.PI * 2;
  const SHOT = 5, WHOLE = 16, SAFE = 1.2, HOME = [VW / 2, 318];
  // The way through is searched on a grid of places and moments.
  const CELL = 10, COLS = 30, ROWS = 20, X0 = 15, Y0 = 186, STEP = 0.1, AHEAD = 16, CELLS = COLS * ROWS;
  const risk = new Float32Array(CELLS * AHEAD), cost = new Float32Array(CELLS * AHEAD), next = new Int16Array(CELLS * AHEAD);
  const cellAt = (x, y) => clamp(Math.round((y - Y0) / CELL), 0, ROWS - 1) * COLS + clamp(Math.round((x - X0) / CELL), 0, COLS - 1);

  // Shots fly straight, so where each one will be is known. From the last moment back to now, every place keeps its safest next step.
  function findWay(S, P) {
    risk.fill(0); S.home = HOME[0] + Math.sin(S.t * 0.9) * 105;
    for (const s of S.shots) {
      const near = P.hit + SHOT + 2 + P.speed * STEP * 0.5, wide = near + 9;
      for (let t = 0; t < AHEAD; t++) {
        const x = s.x + s.vx * t * STEP, y = s.y + s.vy * t * STEP; if (y < Y0 - wide || y > Y0 + ROWS * CELL + wide || x < -wide || x > VW + wide) continue;
        const c0 = Math.max(0, Math.ceil((x - wide - X0) / CELL)), c1 = Math.min(COLS - 1, Math.floor((x + wide - X0) / CELL)), r0 = Math.max(0, Math.ceil((y - wide - Y0) / CELL)), r1 = Math.min(ROWS - 1, Math.floor((y + wide - Y0) / CELL));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const d = Math.hypot(X0 + c * CELL - x, Y0 + r * CELL - y); if (d < wide) risk[t * CELLS + r * COLS + c] += d < near ? 60 + (near - d) * 6 : (wide - d) * 0.25; }
      }
    }
    for (let t = AHEAD - 1; t >= 0; t--) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = t * CELLS + r * COLS + c, pull = Math.abs(X0 + c * CELL - S.home) * 0.03 + Math.abs(Y0 + r * CELL - HOME[1]) * 0.02; let best = 0, to = r * COLS + c;
      if (t < AHEAD - 1) { best = Infinity; for (let y = Math.max(0, r - 2); y <= Math.min(ROWS - 1, r + 2); y++) for (let x = Math.max(0, c - 2); x <= Math.min(COLS - 1, c + 2); x++) { const v = cost[(t + 1) * CELLS + y * COLS + x] + ((y - r) ** 2 + (x - c) ** 2) * 0.35; if (v < best) { best = v; to = y * COLS + x; } } }
      cost[i] = risk[i] + pull + best; next[i] = to;
    }
    S.way.length = 0; for (let t = 0, c = cellAt(S.x, S.y); t < AHEAD - 1; t++) { c = next[t * CELLS + c]; S.way.push([X0 + (c % COLS) * CELL, Y0 + ((c / COLS) | 0) * CELL]); }
  }

  const fire = (S, a, v, kind) => S.shots.push({ x: S.bx + Math.cos(a) * 24, y: S.by + Math.sin(a) * 24, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind });
  // One sentence: four rings, a pause, a fan at the crane, a spiral, a pause.
  const SCRIPT = [];
  for (let k = 0; k < 4; k++) SCRIPT.push([k * 0.48, 'ring', k]); for (let k = 0; k < 3; k++) SCRIPT.push([2.3 + k * 0.28, 'aimed', k]); for (let k = 0; k < 16; k++) SCRIPT.push([3.3 + k * 0.1, 'spiral', k]);
  const SENTENCE = 5.3;
  function shoot(S, P, [, kind, k]) {
    const aim = Math.atan2(S.y - S.by, S.x - S.bx); S.kick = 1;
    if (kind === 'ring') for (let i = 0; i < P.shots; i++) fire(S, S.base + (i + (k % 2) / 2) * TAU / P.shots, P.speed, 0);
    else if (kind === 'aimed') for (let i = -2; i <= 2; i++) fire(S, aim + i * 0.3, P.speed * 1.35, 1);
    else { const arms = Math.max(2, Math.round(P.shots / 8)); for (let i = 0; i < arms; i++) fire(S, S.base + k * 0.16 + i * TAU / arms, P.speed * 0.9, 0); }
  }
  function tick(S, dt, P, steer) {
    S.t += dt; S.bx = VW / 2 + Math.sin(S.t * 0.5) * 34; S.by = 84 + Math.sin(S.t * 0.9) * 5; S.kick = Math.max(0, S.kick - dt * 4);
    S.clock += dt; while (S.line < SCRIPT.length && S.clock >= SCRIPT[S.line][0]) shoot(S, P, SCRIPT[S.line++]); if (S.clock >= SENTENCE) { S.clock -= SENTENCE; S.line = 0; S.base += 0.37; }
    let n = 0; for (const s of S.shots) { s.x += s.vx * dt; s.y += s.vy * dt; if (s.x > -12 && s.x < VW + 12 && s.y > TOP - 12 && s.y < BASE + 12) S.shots[n++] = s; } S.shots.length = n;
    S.plan -= dt; if (S.plan <= 0) { S.plan = STEP; findWay(S, P); }
    const px = S.x, py = S.y; steer(dt); S.x = clamp(S.x, 14, VW - 14); S.y = clamp(S.y, 150, BASE - 16); S.tilt = lerp(S.tilt, clamp((S.x - px) / dt / 220, -1, 1), 1 - Math.exp(-dt * 10));
    [WHOLE, P.hit].forEach((r, i) => { const v = S.views[i]; v.safe -= dt; if (v.safe > 0) return; if (S.shots.some((s) => Math.hypot(s.x - S.x, s.y - S.y) < r + SHOT)) { v.safe = SAFE; v.hits++; for (const color of ['#fff6e6', '#ff5470']) U.fx.add(v.bits, S.x, S.y, 9, { color, speed: 150, life: 0.7, r: 3, g: 60 }); } });
  }
  const pilot = (S) => (dt) => { if (!S.way.length) return; const k = Math.min(1, dt / Math.max(dt, S.plan + dt)); S.x = lerp(S.x, S.way[0][0], k); S.y = lerp(S.y, S.way[0][1], k); };

  // ---- the picture
  const paper = (w, h, f) => { const o = document.createElement('canvas'); o.width = w * 2; o.height = h * 2; const c = o.getContext('2d'); c.scale(2, 2); f(c); return o; };
  let art;
  function paint() {
    const r = U.rng(6);
    const sky = paper(VW, H, (c) => {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#171b3a'); g.addColorStop(0.6, '#232a4d'); g.addColorStop(1, '#2c3558'); c.fillStyle = g; c.fillRect(0, 0, VW, H);
      c.fillStyle = 'rgba(190,200,235,.10)'; c.beginPath(); c.arc(238, 92, 58, 0, TAU); c.fill(); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(200,210,240,${0.08 + r() * 0.2})`; c.fillRect(r() * VW, r() * 260, 1.5, 1.5); }
      [['#1f2747', 300], ['#1a2140', 340], ['#151b36', 380]].forEach(([color, y], k) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= VW; x += 4) c.lineTo(x, y - Math.abs(Math.sin(x * 0.017 + k * 1.9)) * 46 - Math.sin(x * 0.05 + k) * 5); c.lineTo(VW, H); c.fill(); });
    });
    const cloud = paper(200, 50, (c) => { c.fillStyle = 'rgba(120,135,185,.13)'; for (const [x, y, w] of [[10, 30, 150], [40, 20, 110], [60, 10, 60], [30, 40, 160]]) { c.beginPath(); c.roundRect(x, y, w, 10, 5); c.fill(); } });
    const shots = [['#ff3f8e', '#ffd3e6'], ['#22c4e8', '#d8fbff']].map(([color, light]) => paper(20, 20, (c) => { U.circle(c, 10, 10, 8, '#0c0f24'); U.circle(c, 10, 10, 6.6, color); U.circle(c, 10, 10, 4, light); U.circle(c, 10, 10, 2.6, '#ffffff'); }));
    const petal = (long, wide, a, b) => paper(wide * 2 + 8, long + 8, (c) => { c.translate(wide + 4, long + 4); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-wide * 1.3, -long * 0.45, -wide * 0.9, -long, 0, -long * 0.9); c.bezierCurveTo(wide * 0.9, -long, wide * 1.3, -long * 0.45, 0, 0); const g = c.createLinearGradient(0, 0, 0, -long); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,225,220,.35)'; c.lineWidth = 1; c.stroke(); c.beginPath(); c.moveTo(0, -4); c.lineTo(0, -long * 0.7); c.stroke(); });
    return { sky, cloud, shots, petals: [petal(54, 17, '#4b1f4f', '#8b3a6c'), petal(41, 14, '#6b2450', '#b84d70'), petal(28, 10, '#a03a4c', '#e08a72')] };
  }
  function flower(c, S) {
    c.save(); c.translate(S.bx, S.by); art.petals.forEach((img, k) => { const n = 8 - k, grow = 1 + 0.1 * S.kick * (3 - k) / 2 + 0.03 * Math.sin(S.t * 2 + k), w = img.width / 2, h = img.height / 2; for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * TAU + S.t * (k % 2 ? -0.3 : 0.22)); c.scale(grow, grow); c.drawImage(img, -w / 2, -h + 4, w, h); c.restore(); } });
    U.circle(c, 0, 0, 13, '#3a1838'); U.circle(c, 0, 0, 10.5, '#f2b857'); U.circle(c, 0, 0, 5 + S.kick * 3, '#fff2c8'); c.restore();
  }
  // Folded paper, 56 px from wing to wing. The body is what the whole-crane circle covers.
  function crane(c, S, hurt) {
    c.save(); c.translate(S.x, S.y); c.rotate(S.tilt * 0.22); c.scale(1 - Math.abs(S.tilt) * 0.12, 1); const flap = Math.sin(S.t * 7) * 3;
    const face = (color, ...pts) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }, white = hurt ? '#ff9aa6' : '#fffaf0', shade = hurt ? '#d9566c' : '#c9c6de', mid = hurt ? '#f27c8c' : '#e6e1ee';
    face(shade, [0, 6], [-4, 24], [0, 20], [4, 24]); for (const s of [-1, 1]) { face(white, [0, -5], [s * 28, 2 + flap], [s * 8, 9]); face(mid, [0, -5], [s * 8, 9], [0, 12]); face(shade, [s * 28, 2 + flap], [s * 8, 9], [s * 15, 1 + flap * 0.5]); }
    face(white, [-3, -3], [0, -25], [3, -3]); face('#e8473f', [-1.8, -18], [0, -27], [1.8, -18]); c.restore();
  }
  function scene(c, S, P, i) {
    c.drawImage(art.sky, 0, 0, VW, H); for (let k = 0; k < 3; k++) c.drawImage(art.cloud, -60 - k * 20 + Math.sin(S.t * 0.1 + k * 2) * 60 + k * 70, TOP + ((S.t * (14 + k * 6) + k * 150) % (H + 30)) - 50, 200, 50);
    flower(c, S); const v = S.views[i], spot = i ? P.hit : WHOLE, hurt = v.safe > SAFE - 0.35;
    if (i && P.way && S.way.length) { c.lineCap = c.lineJoin = 'round'; for (const [color, w] of [['rgba(255,205,90,.25)', 13], ['#ffd66b', 3.5]]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(S.x, S.y); for (let k = 0; k < S.way.length - 1; k++) { const [x, y] = S.way[k], [nx, ny] = S.way[k + 1]; c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); } c.stroke(); } const [x, y] = S.way[S.way.length - 1]; U.circle(c, x, y, 6, '#ffd66b'); }
    if (v.safe <= 0 || hurt || Math.sin(S.t * 30) > -0.3) crane(c, S, hurt);
    for (const b of v.bits) { c.globalAlpha = b.life / b.max; c.fillStyle = b.color; c.save(); c.translate(b.x, b.y); c.rotate(b.life * 8); c.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); c.restore(); } c.globalAlpha = 1;
    for (const s of S.shots) c.drawImage(art.shots[s.kind], s.x - 10, s.y - 10, 20, 20);
    if (!i) { U.circle(c, S.x, S.y, spot, 'rgba(255,60,90,.34)'); c.lineWidth = 2; U.circle(c, S.x, S.y, spot, null, '#ff5470'); }
    else { U.circle(c, S.x, S.y, spot + 2, '#0c0f24'); U.circle(c, S.x, S.y, spot, '#46e39a'); U.circle(c, S.x, S.y, spot * 0.45, '#f2fff6'); }
  }

  define('bullet-hell', {
    h: H,
    hint: 'One flight, the same shots, twice. On the left every part inside the circle can be hit. On the right only the dot can. Fly it yourself and slip through the gaps.',
    play: { controls: 'drag, or arrow keys', tap: 'steer' },
    params: [
      { k: 'hit', label: 'Hit spot', min: 2, max: 16, step: 1, v: 3, unit: 'px' },
      { k: 'shots', label: 'Shots in a ring', min: 12, max: 48, step: 2, v: 30, unit: '' },
      { k: 'speed', label: 'Shot speed', min: 50, max: 180, step: 5, v: 85, unit: 'px/s' },
      { k: 'way', label: 'Show a way through', type: 'bool', v: true },
    ],
    init(P) {
      const S = { t: 0, clock: 0, line: 0, base: 0.1, bx: VW / 2, by: 84, x: HOME[0], y: HOME[1], tilt: 0, kick: 0, plan: 0, way: [], shots: [], views: [0, 1].map(() => ({ hits: 0, safe: 0, bits: [] })), hit: P.hit, auto: true };
      for (let k = 0; k < 105; k++) tick(S, 1 / 30, P, pilot(S)); return S;
    },
    update(S, dt, P, I) {
      if (S.hit !== P.hit || S.auto !== I.auto) { S.hit = P.hit; S.auto = I.auto; for (const v of S.views) v.hits = 0; }
      for (const v of S.views) U.fx.step(v.bits, dt); if (!(dt > 0)) return;
      const has = (...k) => k.some((q) => I.keys.has(q)), kx = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0), ky = (has('ArrowDown', 'KeyS') ? 1 : 0) - (has('ArrowUp', 'KeyW') ? 1 : 0), m = I.mouse;
      // the page also holds an arrow while the pointer is down, and here the pointer itself says where to fly
      if (m.down) S.keys = false; else if (kx || ky) S.keys = true;
      tick(S, dt, P, I.auto ? pilot(S) : (d) => {
        // no weight: full speed at once, and the same speed on a diagonal
        let dx = m.down ? 0 : kx, dy = m.down ? 0 : ky, far = 210 * (has('ShiftLeft', 'ShiftRight') ? 2 / 3 : 1) * d; if (!dx && !dy) { if (S.keys || !(m.down || m.inside)) return; dx = ((m.x % VW) + VW) % VW - S.x; dy = m.y - (U.phone ? 34 : 0) - S.y; far = Math.min(Math.hypot(dx, dy), 420 * d); }
        const l = Math.hypot(dx, dy); if (l > 0.01) { S.x += dx / l * far; S.y += dy / l * far; }
      });
    },
    draw(ctx, S, P) {
      art ||= paint(); const words = (n) => (n === 1 ? 'Hit once' : n ? `Hit ${n} times` : 'Not hit');
      U.pair(ctx, H, [{ label: U.phone ? 'Whole crane counts' : 'The whole crane can be hit', good: false, verdict: words(S.views[0].hits) }, { label: U.phone ? 'Only the dot counts' : 'Only the dot can be hit', good: true, verdict: words(S.views[1].hits), verdictGood: !S.views[1].hits }], (c, w, top, bottom, i) => scene(c, S, P, i));
    },
  });
})();
