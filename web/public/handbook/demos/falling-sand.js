// A cave in a glass box: every cell is sand, water, oil, wood, plant or fire and follows one rule about its neighbors.
// The order in which the rows are read decides whether a stream falls, stretches or jumps to the floor.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W;
  const CELL = 4, GW = W / CELL, GH = 84, FIELD = GH * CELL, H = FIELD + 56;
  const CHUNK = 16, CX = GW / CHUNK, CY = Math.ceil(GH / CHUNK);
  const AIR = 0, ROCK = 1, SAND = 2, WATER = 3, OIL = 4, WOOD = 5, PLANT = 6, FIRE = 7, STEAM = 8;
  // Heavier cells sink through lighter ones. Solids never move.
  const WEIGHT = [1, 99, 9, 5, 4, 99, 99, 2, 0];
  const LOOSE = [0, 0, 1, 1, 1, 0, 0, 1, 1];
  const BURNS = [0, 0, 0, 0, 0.07, 0.035, 0.12, 0, 0]; // chance per step beside a flame
  const INK = [
    null, [[58, 46, 74], [66, 52, 82], [50, 40, 66], [75, 59, 90]], [[244, 196, 92], [255, 214, 120], [232, 176, 74], [250, 204, 104]],
    [[56, 156, 214], [66, 170, 226], [50, 146, 206], [84, 186, 234]], [[126, 62, 120], [140, 72, 132], [116, 54, 110], [154, 84, 142]],
    [[150, 92, 56], [136, 80, 48], [162, 102, 62], [126, 74, 44]], [[84, 176, 92], [104, 196, 104], [68, 154, 82], [128, 212, 112]],
    [[255, 146, 48], [255, 196, 84], [255, 104, 44], [255, 232, 150]], [[176, 190, 214], [192, 204, 224], [160, 176, 204], [186, 198, 220]],
  ];
  const TOOLS = [['Sand', SAND], ['Water', WATER], ['Oil', OIL], ['Fire', FIRE], ['Plant', PLANT], ['Wood', WOOD], ['Dig', AIR]];
  const SLOT = W / TOOLS.length;
  const ORDERS = ['Bottom row first', 'Top row first', 'Always from the left'];

  let paper, pen, pixels, lampPaper, lampPen, lampPixels, back;
  function easel() {
    if (paper) return;
    const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    paper = make(GW, GH); pen = paper.getContext('2d'); pixels = pen.createImageData(GW, GH);
    lampPaper = make(GW / 4, GH / 4); lampPen = lampPaper.getContext('2d'); lampPixels = lampPen.createImageData(GW / 4, GH / 4);
    back = make(GW, GH); const c = back.getContext('2d'), sky = c.createImageData(GW, GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const far = U.vnoise(x / 15, y / 11, 4) * 0.7 + U.vnoise(x / 5, y / 5, 9) * 0.3, hole = clamp(1.25 - Math.hypot((x - 84) / 82, (y - 30) / 52), 0, 1);
      const k = Math.round((hole * 0.85 + (far - 0.5) * 0.45) * 7) / 7, i = (y * GW + x) * 4;
      sky.data[i] = 24 + k * 30; sky.data[i + 1] = 22 + k * 52; sky.data[i + 2] = 44 + k * 62; sky.data[i + 3] = 255;
    }
    c.putImageData(sky, 0, 0);
  }

  const index = (x, y) => y * GW + x;
  function wake(S, x, y) {
    // A cell on a border also wakes the chunk next door, or sand there would hang in the air.
    for (let cy = Math.max(0, (y - 1) >> 4); cy <= Math.min(CY - 1, (y + 1) >> 4); cy++)
      for (let cx = Math.max(0, (x - 1) >> 4); cx <= Math.min(CX - 1, (x + 1) >> 4); cx++) S.next[cy * CX + cx] = 1;
  }
  function put(S, x, y, kind) {
    if (x < 0 || y < 0 || x >= GW || y >= GH) return;
    const i = index(x, y); S.cell[i] = kind; S.shade[i] = Math.random() * 4; S.age[i] = kind === FIRE ? 20 + Math.random() * 26 : kind === STEAM ? 90 + Math.random() * 90 : 0; wake(S, x, y);
  }
  function blob(S, x, y, r, kind, only = -1) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const px = Math.round(x) + i, py = Math.round(y) + j;
      if (i * i + j * j > r * r + 1 || px < 0 || py < 0 || px >= GW || py >= GH) continue;
      const was = S.cell[index(px, py)];
      if (only >= 0 ? was === only : kind === AIR || was !== ROCK) put(S, px, py, kind);
    }
  }
  function box(S, x, y, w, h, kind) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(S, x + i, y + j, kind); }

  function build(S) {
    S.cell.fill(AIR); S.story = 0;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const n = (k, s) => U.vnoise(k / 9, s * 7, s) * 6, floor = 74 - n(x, 1) + (x > 52 && x < 104 ? 3 : 0), roof = 3 + n(x, 2) * 0.8;
      if (y > floor || y < roof || x < 2 + n(y, 3) * 0.8 || x > GW - 3 - n(y, 5) * 0.8) put(S, x, y, ROCK);
    }
    const basin = (x, y, w, h, kind, fill) => { box(S, x - 3, y, w + 6, h + 3, ROCK); box(S, x, y, w, h, AIR); box(S, x, y + h - fill, w, fill, kind); };
    basin(12, 30, 27, 9, WATER, 7);
    basin(119, 46, 27, 8, OIL, 6);
    box(S, 45, 42, 66, 4, WOOD); box(S, 52, 46, 3, 27, WOOD); box(S, 101, 46, 3, 27, WOOD);
    for (let v = 0; v < 6; v++) { const x = 112 + v * 7, long = 9 + (v * 5) % 11; for (let k = 0; k < long; k++) { const sway = Math.round(Math.sin(k / 3 + v)); put(S, x + sway, 6 + k, PLANT); if (k % 3 === 1) put(S, x + sway + (k % 2 ? 1 : -1), 6 + k, PLANT); } }
    box(S, 60, 50, 34, 3, WOOD);
    box(S, 74, 0, 2, 11, ROCK); box(S, 84, 0, 2, 11, ROCK); box(S, 76, 0, 8, 11, AIR);
  }

  function swap(S, i, x, y, dx, dy, order) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) return false;
    const j = index(nx, ny), a = S.cell[i], b = S.cell[j];
    if (b !== AIR && !LOOSE[b]) return false;
    if (dy > 0 ? WEIGHT[b] >= WEIGHT[a] : dy < 0 ? WEIGHT[b] <= WEIGHT[a] : b !== AIR) return false;
    if (b === WATER && a === SAND && Math.random() < 0.45) { wake(S, x, y); return true; } // sand sinks slowly
    const s = S.shade[i], g = S.age[i];
    S.cell[i] = b; S.shade[i] = S.shade[j]; S.age[i] = S.age[j]; S.cell[j] = a; S.shade[j] = s; S.age[j] = g;
    // The naive order also forgets to mark what moved, so a later row moves the same grain again.
    if (order === 0) S.moved[i] = S.moved[j] = S.tick;
    wake(S, x, y); wake(S, nx, ny);
    return true;
  }

  const AROUND = [[0, -1], [1, 0], [-1, 0], [0, 1]];
  function burn(S, i, x, y) {
    wake(S, x, y);
    if (--S.age[i] <= 0 || S.age[i] > 200) { S.cell[i] = AIR; return; }
    for (const [dx, dy] of AROUND) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const j = index(nx, ny), b = S.cell[j];
      if (b === WATER) { S.cell[i] = AIR; put(S, nx, ny, STEAM); return; }
      if (BURNS[b] && Math.random() < BURNS[b]) put(S, nx, ny, FIRE);
    }
    const up = y > 0 ? index(x, y - 1) : -1;
    if (up >= 0 && S.cell[up] === AIR && Math.random() < 0.16) { put(S, x, y - 1, FIRE); S.age[up] = Math.min(S.age[i], 9); }
  }

  function rule(S, x, y, order) {
    const i = index(x, y), kind = S.cell[i];
    if (kind < SAND || kind === WOOD || kind === PLANT || S.moved[i] === S.tick) return;
    if (kind === FIRE) return burn(S, i, x, y);
    const s = order === 2 ? -1 : Math.random() < 0.5 ? -1 : 1;
    if (kind === STEAM) {
      wake(S, x, y); if (--S.age[i] <= 0) { S.cell[i] = AIR; return; }
      if (Math.random() < 0.5) swap(S, i, x, y, 0, -1, order) || swap(S, i, x, y, s, -1, order) || swap(S, i, x, y, s, 0, order);
      return;
    }
    if (swap(S, i, x, y, 0, 1, order) || swap(S, i, x, y, s, 1, order) || swap(S, i, x, y, -s, 1, order)) return;
    if (kind === SAND) return;
    if (swap(S, i, x, y, s, 0, order) || swap(S, i, x, y, -s, 0, order)) return;
    if (kind === WATER && y > 0 && Math.random() < 0.06) for (const [dx, dy] of AROUND) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      if (S.cell[index(nx, ny)] === PLANT) { put(S, x, y, PLANT); return; }
    }
  }

  function step(S, order) {
    S.tick = (S.tick + 1) & 0x7fff || 1;
    const now = S.next; S.next = S.awake; S.awake = now; S.next.fill(0);
    const left = order === 2 || S.tick % 2 === 0;
    for (let r = 0; r < GH; r++) {
      const y = order === 1 ? r : GH - 1 - r, row = (y >> 4) * CX;
      for (let k = 0; k < CX; k++) {
        const c = left ? k : CX - 1 - k; if (!now[row + c]) continue;
        for (let n = 0; n < CHUNK; n++) rule(S, c * CHUNK + (left ? n : CHUNK - 1 - n), y, order);
      }
    }
  }

  // What the cave does by itself, in seconds: sand, a flame under the bridge, then rain on what is left.
  function story(S, P, dt) {
    S.story += dt; const t = S.story;
    if (t < 9 && Math.random() < 0.75) for (let x = 77; x < 83; x++) if (Math.random() < 0.5 && S.cell[index(x, 10)] === AIR) put(S, x, 10, SAND);
    if (t > 1.2 && t - dt <= 1.2) { blob(S, 62, 48, 2, FIRE); blob(S, 124, 47, 2, FIRE); }
    if (t > 1.2 && t < 3) blob(S, 62, 47, 1, FIRE, AIR);
    if (t > 7 && t < 15) for (let x = 20; x < 150; x += 6) if (Math.random() < 0.1) put(S, x + (Math.random() * 4 | 0), 13, WATER);
    if (t > 11 && t < 14) blob(S, 32, 38, 2, AIR);
    if (t > 20) { S.wipe = 1; }
  }

  define('falling-sand', {
    h: H,
    hint: 'Pick a material and draw with it. Burn the bridge, flood the cave, grow a plant. Then read the top row first and watch falling sand skip straight to the ground.',
    play: { controls: 'pick a material, then drag in the cave', tap: 'steer' },
    params: [
      { k: 'order', label: 'Update order', type: 'select', options: ORDERS, v: ORDERS[0] },
      { k: 'rate', label: 'Steps per second', min: 4, max: 90, step: 1, v: 60 },
      { k: 'size', label: 'Brush size', min: 1, max: 9, step: 1, v: 4 },
      { k: 'chunks', label: 'Show awake chunks', type: 'bool', v: false },
    ],
    init: () => {
      const S = { t: 0, due: 0, tick: 1, tool: 0, wipe: 0, story: 0, last: null, cell: new Uint8Array(GW * GH), shade: new Uint8Array(GW * GH), age: new Uint8Array(GW * GH), moved: new Uint16Array(GW * GH), awake: new Uint8Array(CX * CY), next: new Uint8Array(CX * CY), lamp: new Float32Array(GW * GH / 16) };
      build(S); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; const order = Math.max(0, ORDERS.indexOf(P.order)), { mouse } = I;
      if (S.wipe > 0) { const was = S.wipe; S.wipe -= dt * 1.4; if (was > 0.5 && S.wipe <= 0.5) build(S); }
      else if (I.auto) story(S, P, dt);
      if (mouse.clicked && mouse.y >= FIELD) S.tool = clamp(Math.floor(mouse.x / SLOT), 0, TOOLS.length - 1);
      for (let k = 0; k < TOOLS.length; k++) if (I.pressed.has(`Digit${k + 1}`)) S.tool = k;
      if (!I.auto && mouse.down && mouse.y >= 0 && mouse.y < FIELD) {
        const x = mouse.x / CELL, y = mouse.y / CELL, from = S.last || [x, y], far = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / 2)), kind = TOOLS[S.tool][1];
        for (let k = 1; k <= far; k++) {
          const px = U.lerp(from[0], x, k / far), py = U.lerp(from[1], y, k / far);
          if (LOOSE[kind]) for (let n = 0; n < P.size * P.size * 0.7; n++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * P.size, gx = Math.round(px + Math.cos(a) * r), gy = Math.round(py + Math.sin(a) * r); if (gx >= 0 && gy >= 0 && gx < GW && gy < GH && S.cell[index(gx, gy)] !== ROCK) put(S, gx, gy, kind); }
          else blob(S, px, py, Math.max(1, Math.round(P.size * 0.7)), kind);
        }
        S.last = [x, y];
      } else S.last = null;
      S.due = Math.min(S.due + dt * P.rate, 4);
      while (S.due >= 1) { S.due--; step(S, order); }
    },
    draw(ctx, S, P, w, h, I) {
      easel();
      const out = pixels.data, lamp = S.lamp; lamp.fill(0);
      for (let y = 0, i = 0; y < GH; y++) for (let x = 0; x < GW; x++, i++) {
        const kind = S.cell[i], o = i * 4;
        if (!kind) { out[o + 3] = 0; continue; }
        let tint = INK[kind][S.shade[i] & 3], lit = 0;
        if (kind === FIRE) { tint = INK[FIRE][(S.shade[i] + (S.age[i] >> 2)) & 3]; lamp[(y >> 2) * (GW / 4) + (x >> 2)] += 1; }
        else if (y > 0) { const above = S.cell[i - GW]; lit = above === AIR || above === FIRE ? (kind === WATER || kind === OIL ? 46 : 30) : 0; }
        out[o] = tint[0] + lit; out[o + 1] = tint[1] + lit; out[o + 2] = tint[2] + lit; out[o + 3] = kind === WATER ? 225 : kind === STEAM ? 70 + Math.min(110, S.age[i]) : 255;
      }
      pen.putImageData(pixels, 0, 0);
      const glow = lampPixels.data;
      for (let i = 0; i < lamp.length; i++) { const v = Math.min(1, lamp[i] / 6) * 255; glow[i * 4] = 255; glow[i * 4 + 1] = 130; glow[i * 4 + 2] = 50; glow[i * 4 + 3] = v; }
      lampPen.putImageData(lampPixels, 0, 0);

      const smooth = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(back, 0, 0, W, FIELD); ctx.drawImage(paper, 0, 0, W, FIELD);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, FIELD); ctx.clip();
      ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = 'lighter';
      // The small lamp picture drawn larger three times is a cheap blur.
      for (const [grow, alpha] of [[0, 0.3], [14, 0.22], [34, 0.16]]) { ctx.globalAlpha = alpha; for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ctx.drawImage(lampPaper, dx * grow * 0.7, dy * grow * 0.7 - grow * 0.4, W, FIELD); }
      ctx.restore(); ctx.imageSmoothingEnabled = smooth;

      if (P.chunks) for (let cy = 0; cy < CY; cy++) for (let cx = 0; cx < CX; cx++) if (S.next[cy * CX + cx]) {
        const size = CHUNK * CELL; ctx.fillStyle = '#7df5d21c'; ctx.fillRect(cx * size, cy * size, size, Math.min(size, FIELD - cy * size)); ctx.strokeStyle = '#7df5d2'; ctx.lineWidth = 1.5; ctx.strokeRect(cx * size + 2, cy * size + 2, size - 4, Math.min(size, FIELD - cy * size) - 4);
      }
      if (!I.auto && I.mouse.inside && I.mouse.y < FIELD && I.mouse.y > 0) { ctx.lineWidth = 2; U.circle(ctx, I.mouse.x, I.mouse.y, P.size * CELL, null, '#fff6dccc'); }

      if (S.wipe > 0) { // blocks close over the cave and open on a new one
        const shut = 1 - Math.abs(S.wipe - 0.5) * 2; ctx.fillStyle = '#1b1830';
        for (let y = 0; y < FIELD; y += 16) for (let x = 0; x < W; x += 16) if (U.hash(x, y, 3) < shut * 1.15) ctx.fillRect(x, y, 16, 16);
      }

      ctx.fillStyle = '#17142a'; ctx.fillRect(0, FIELD, W, h - FIELD); ctx.fillStyle = '#3a3050'; ctx.fillRect(0, FIELD, W, 3);
      TOOLS.forEach(([name, kind], k) => {
        const x = k * SLOT + 5, y = FIELD + 9, on = S.tool === k, wide = SLOT - 10, tall = 41;
        ctx.fillStyle = on ? '#4b3f69' : '#272140'; ctx.beginPath(); ctx.roundRect(x, y, wide, tall, 7); ctx.fill();
        if (on) { ctx.strokeStyle = '#ffe3a0'; ctx.lineWidth = 2; ctx.stroke(); }
        for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) {
          const tint = kind ? INK[kind][(a * 7 + b * 5 + (kind === FIRE ? Math.floor(S.t * 8) : 0)) & 3] : [40, 34, 62]; ctx.fillStyle = `rgb(${tint})`; ctx.fillRect(x + wide / 2 - 15 + a * 5, y + 5 + b * 5, 5, 5);
        }
        if (!kind) { ctx.strokeStyle = '#b9aed0'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.strokeRect(x + wide / 2 - 14, y + 6, 28, 13); ctx.setLineDash([]); }
        U.text(ctx, name, x + wide / 2, y + 35, on ? '#fff2cf' : '#b9aed0', 12, 'center');
      });
    },
  });
})();
