// Origins chapter: each demo rebuilds the technical idea behind an era, not a specific game.
// Numbers on screen are computed from the simulation you are looking at.
(() => {
  const { define, U } = Demo; const { C } = U;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });
  const toggle = (k, label, v) => ({ k, label, type: 'bool', v });
  const pick = (k, label, options, v) => ({ k, label, type: 'select', options, v });
  const surface = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
  const fmtBytes = (b) => b >= 2 ** 30 ? `${+(b / 2 ** 30).toFixed(1)} GB` : b >= 2 ** 20 ? `${+(b / 2 ** 20).toFixed(1)} MB` : b >= 1024 ? `${+(b / 1024).toFixed(1)} KB` : `${b} B`;

  // ---------- The first video games: a computed ball on a phosphor screen ----------
  const M = (m) => 46 + m * 23, GROUND = 252, Y = (m) => GROUND - m * 46, NET = 0.9;
  function serve(s, P, dir) {
    const g = P.g, vy = Math.sqrt(2 * g * (s.apex ?? 2.2)), t = (vy + Math.sqrt(vy * vy + 2 * g)) / g;
    s.settings = [P.g, P.drag, P.rate].join(); s.b = { x: dir > 0 ? 1.5 : 22.5, y: 1, vx: (dir * 15) / t, vy, bounces: 0 }; s.acc = 0; s.idle = 0; s.landed = null;
    // Reference flight: the same launch integrated in 1 ms steps.
    const r = { ...s.b }, path = [];
    for (let k = 0; k < 6000 && r.y >= 0; k++) { flight(r, 0.001, P); if (k % 8 === 0) path.push([r.x, r.y]); }
    s.ideal = { path, land: r.x };
  }
  function flight(b, dt, P) {
    const was = b.x;
    let ax = 0, ay = -P.g;
    if (P.drag) { const v = Math.hypot(b.vx, b.vy), k = 0.02; ax -= k * v * b.vx; ay -= k * v * b.vy; }
    b.vx += ax * dt; b.vy += ay * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if ((was - 12) * (b.x - 12) <= 0 && b.y < NET) { b.x = was; b.vx *= -0.3; }
  }
  define('first-video-games', {
    h: 320, fidelity: 'model',
    modelNote: 'Integrates a serve at selectable digital timesteps. The original computer represented motion with continuous voltages.',
    tip: 'Tap high or low to change the next arc',
    params: [range('g', 'Gravity', 1.6, 20, 9.8, 0.2, ' m/s²'), toggle('drag', 'Air drag', true), pick('rate', 'Update rate', ['1 ms reference', '60 Hz', '15 Hz'], '15 Hz'), range('glow', 'How long the screen glows', 0, 100, 100, 5, '%')],
    hint: 'Tap high or low to choose the next serve. The red dashes are the flight in very small steps. The green dots are the same flight in 15 steps a second, and they drift below it. Raise the update rate, and the two paths meet.',
    init(P) { const s = { t: 0, scope: surface(640, 320), dir: 1 }; serve(s, P, 1); return s; },
    update(s, dt, P, I) {
      if (I.mouse.clicked || s.settings !== [P.g, P.drag, P.rate].join()) {
        if (I.mouse.clicked) s.apex = U.clamp((GROUND - I.mouse.y) / 46 - 1, .45, 3.3);
        s.prev = null; serve(s, P, s.dir);
        s.scope.getContext('2d').clearRect(0, 0, 640, 320);
      }
      s.t += dt; const b = s.b, hz = P.rate === '15 Hz' ? 15 : P.rate === '60 Hz' ? 60 : 0, sc = s.scope.getContext('2d');
      sc.fillStyle = `rgba(9,26,20,${1 - (P.glow / 100) ** (dt * 60)})`; if (P.glow < 100) sc.fillRect(0, 0, 640, 320);
      sc.fillStyle = '#7dffa8'; sc.shadowColor = '#5dff8f'; sc.shadowBlur = 8;
      const plot = () => { sc.beginPath(); sc.arc(M(b.x), Y(b.y), hz ? 3.2 : 2.4, 0, 7); sc.fill(); };
      const advance = (h) => {
        flight(b, h, P);
        if (b.y < 0) { b.y = 0; b.vy = -b.vy * 0.72; b.vx *= 0.9; b.bounces++; if (s.landed == null) s.landed = b.x; }
      };
      const tick = hz ? 1 / hz : .001;
      s.acc += dt;
      while (s.acc >= tick) { s.acc -= tick; advance(tick); plot(); }
      sc.shadowBlur = 0;
      if (Math.abs(b.vy) < 0.4 && b.y < 0.02) s.idle += dt;
      const atBase = (b.vx > 0 && b.x > 22.3) || (b.vx < 0 && b.x < 1.7);
      if ((atBase && b.y < 2.4 && b.bounces > 0) || b.x < -1 || b.x > 25 || s.idle > 0.6) { s.dir = b.vx > 0 ? -1 : 1; if (s.landed != null) s.prev = { land: s.landed, ideal: s.ideal.land }; serve(s, P, s.dir); if (P.glow === 100) sc.clearRect(0, 0, 640, 320); }
    },
    draw(c, s, P, W, H) {
      const shot = s.landed != null ? { land: s.landed, ideal: s.ideal.land } : s.prev, error = shot ? (shot.land - shot.ideal) * 100 : null, good = error == null || Math.abs(error) < 15;
      U.clear(c, H);
      U.lanes(c, H, [{ label: P.rate === '1 ms reference' ? '1 ms reference' : `ball computed ${P.rate.replace(' Hz', '')} times per second`, good, verdict: error == null ? 'in flight' : `lands ${Math.abs(error).toFixed(0)} cm off the true path`,
        caption: `gravity ${P.g.toFixed(1)} m/s²${P.drag ? ' with air drag' : ', no air drag'}; the dashed curve takes 1,000 steps a second` }], () => {
        c.save();
        c.beginPath(); c.roundRect(16, 36, 608, 264, 24); c.clip();
        c.fillStyle = '#091a14'; c.fillRect(0, 0, W, H);
        c.drawImage(s.scope, 0, 0, W, 320);
        c.fillStyle = C.info + '15';
        for (let x = M(0); x <= M(24); x += 46) c.fillRect(x, 52, 1, 226);
        for (let y = GROUND; y > 52; y -= 46) c.fillRect(M(0), y, M(24) - M(0), 1);
        U.circle(c, M(s.ideal.land), GROUND, 4, C.accent);
        if (s.landed != null) U.circle(c, M(s.landed), GROUND, 4, C.good);
        c.fillStyle = '#3f9a66';
        c.fillRect(M(0), GROUND, M(24) - M(0), 2); c.fillRect(M(12) - 1, Y(NET), 2, GROUND - Y(NET));
        c.fillStyle = C.accent;
        s.ideal.path.forEach(([x, y], k) => { if (k % 5 === 0) c.fillRect(M(x) - 1, Y(y) - 1, 2, 2); });
        c.restore();
        c.strokeStyle = C.line; c.lineWidth = 3; c.beginPath(); c.roundRect(16, 36, 608, 264, 24); c.stroke(); c.lineWidth = 1;
      });
    },
  });

  // ---------- Hardwired arcade logic: mirror bounce vs a segmented paddle ----------
  const COURT = { x0: 34, x1: 596, y0: 30, y1: 146 }, PH = 40;
  function launch(L, speed, ang = 0.42) { L.b = { x: COURT.x0 + 30, y: 88, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed }; L.trail = []; L.aim = 11; }
  function predictY(b) {
    let y = b.y, vy = b.vy; const t = (COURT.x1 - 4 - b.x) / b.vx; y += vy * t;
    const top = COURT.y0 + 4, span = COURT.y1 - 4 - top; let m = ((y - top) % (2 * span) + 2 * span) % (2 * span); return { y: top + (m > span ? 2 * span - m : m), vy: m > span ? -vy : vy };
  }
  define('arcade-hardware', {
    h: 320, fidelity: 'model',
    modelNote: 'Models paddle contact with equal angle bins and constant speed. The arcade circuit changed vertical motion with counters.',
    params: [range('segs', 'Paddle segments', 1, 8, 8, 1), range('speed', 'Ball speed', 200, 520, 320, 20, ' px/s')],
    tip: 'Move the pointer to steer both paddles', hint: 'Both paddles try to aim. Only the segmented one can. Move the pointer over the demo to steer both paddles yourself.',
    init(P) { const lanes = [0, 1].map(() => { const L = { py: 88, angles: [], miss: 0, hits: 0 }; launch(L, P.speed); return L; }); return { t: 0, lanes }; },
    update(s, dt, P, I) {
      s.t += dt;
      s.lanes.forEach((L, i) => {
        const b = L.b, speed = P.speed, hand = I.mouse.inside;
        const target = hand ? U.clamp((I.mouse.y % 160), COURT.y0 + PH / 2, COURT.y1 - PH / 2) : (b.vx > 0 ? predictY(b).y - L.aim : 88);
        L.py += U.clamp(target - L.py, -260 * dt, 260 * dt); L.py = U.clamp(L.py, COURT.y0 + PH / 2, COURT.y1 - PH / 2);
        const scale = speed / Math.hypot(b.vx, b.vy);
        b.vx *= scale; b.vy *= scale;
        const previousX = b.x;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y < COURT.y0 + 4) { b.y = 2 * (COURT.y0 + 4) - b.y; b.vy = Math.abs(b.vy); }
        if (b.y > COURT.y1 - 4) { b.y = 2 * (COURT.y1 - 4) - b.y; b.vy = -Math.abs(b.vy); }
        if (b.x < COURT.x0 + 4) { b.x = COURT.x0 + 4; b.vx = Math.abs(b.vx); }
        if (b.vx > 0 && previousX < COURT.x1 - 4 && b.x >= COURT.x1 - 4) {
          const off = (b.y - L.py) / (PH / 2);
          if (Math.abs(off) <= 1.1) {
            let a;
            if (i === 0) a = Math.atan2(b.vy, -b.vx) ;
            else { const n = P.segs, seg = Math.min(n - 1, Math.floor(((U.clamp(off, -1, 0.999) + 1) / 2) * n)); a = n === 1 ? 0 : U.lerp(-Math.PI / 3, Math.PI / 3, seg / (n - 1)); a = Math.PI - a; }
            b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed; b.x = COURT.x1 - 5;
            if (b.vx > 0) b.vx = -b.vx;
            L.angles.push(Math.round((Math.atan2(b.vy, -b.vx) * 180) / Math.PI)); if (L.angles.length > 10) L.angles.shift(); L.hits++;
            L.aim = (U.hash(L.hits, i, 9) * 2 - 1) * PH * 0.42;
          }
        }
        if (b.x > COURT.x1 + 20) { L.miss++; launch(L, speed, 0.42 * (L.miss % 2 ? -1 : 1)); }
        L.trail.push([b.x, b.y]); if (L.trail.length > 14) L.trail.shift();
      });
    },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      U.lanes(c, H, s.lanes.map((L, i) => {
        const kinds = new Set(L.angles).size;
        return { label: i ? `paddle with ${P.segs} segment${P.segs > 1 ? 's' : ''}` : 'plain paddle', good: i === 1, verdictGood: kinds > 2,
          verdict: !L.angles.length ? 'aim for the incoming dot' : L.angles.length < 3 ? `return ${L.angles.at(-1)}°` : `${kinds} return angle${kinds === 1 ? '' : 's'} in ${L.angles.length} hits`,
          caption: i ? 'the segment that touches the ball picks the angle' : 'the ball leaves at the angle it came in, so the rally repeats' };
      }), (c, w, h, i) => {
        const L = s.lanes[i], segments = i ? P.segs : 1, top = L.py - PH / 2;
        c.fillStyle = '#12312f'; c.fillRect(0, 28, w, h - 40);
        if (L.b.vx > 0) {
          const { y: contact, vy } = predictY(L.b), off = U.clamp((contact - L.py) / PH + .5, 0, .999);
          const bin = Math.floor(off * segments);
          const angle = i ? segments > 1 ? U.lerp(-Math.PI / 3, Math.PI / 3, bin / (segments - 1)) : 0 : Math.atan2(vy, L.b.vx);
          const hit = Math.abs(contact - L.py) <= PH * .55;
          U.circle(c, COURT.x1 - 5, contact, 4, hit ? C.good : C.bad);
          if (hit) {
            const len = Math.min(88, (angle > 0 ? 141 - contact : contact - 34) / Math.max(.01, Math.abs(Math.sin(angle))));
            U.arrow(c, COURT.x1 - 5, contact, COURT.x1 - 5 - len * Math.cos(angle), contact + len * Math.sin(angle), C.info, 2);
          }
        }
        c.fillStyle = '#2c5a55';
        for (let y = 36; y < h - 16; y += 14) c.fillRect(w / 2 - 2, y, 4, 7);
        c.fillStyle = C.ink; c.fillRect(COURT.x0 - 6, 28, 6, h - 40);
        L.trail.forEach(([x, y], k) => { c.globalAlpha = (k / L.trail.length) * 0.35; c.fillStyle = C.accent; c.fillRect(x - 3, y - 3, 6, 6); });
        c.globalAlpha = 1;
        c.fillStyle = C.ink; c.fillRect(L.b.x - 5, L.b.y - 5, 10, 10);
        for (let k = 0; k < segments; k++) {
          c.fillStyle = !i ? C.ink : k % 2 ? C.accent : '#d98d3c';
          c.fillRect(COURT.x1, top + (k * PH) / segments, 8, PH / segments);
        }
      });
    },
  });

  // ---------- Racing the beam: no frame buffer, 76 cycles per line ----------
  const LINES = 262, VIS0 = 40, VIS = 192, CYC = 76, HBL = 68 / 3;
  // One line of the picture: the sky color and the slice of the rocket it crosses, 8 sprite pixels wide.
  const SKY = ['#1b2f4c', '#2f5f78', '#5f9a94', '#e9c48c', '#f0a56f'];
  function scanline(line) {
    const at = U.clamp(line / 160, 0, 0.999) * (SKY.length - 1), index = Math.floor(at), row = line - 52;
    const sky = line >= 168 ? U.mix('#8fae5a', '#3f6b4a', (line - 168) / 24) : U.mix(SKY[index], SKY[index + 1], at - index);
    if (row < 0 || row >= 78) return { sky };
    if (row < 18) { const half = Math.max(0.5, row / 9); return { sky, sprite: { from: -half, size: half * 2, color: '#e0674f' } }; }
    if (row < 48) return { sky, sprite: { from: -2, size: 4, color: row > 25 && row < 33 ? '#3a8f96' : '#f8f6ea' } };
    if (row < 62) { const half = 2 + (row - 48) / 7; return { sky, sprite: { from: -half, size: half * 2, color: '#e0674f' } }; }
    const half = Math.max(0.4, 1.8 - (row - 62) / 10);
    return { sky, sprite: { from: -half, size: half * 2, color: row < 70 ? '#f6d365' : '#e08f3c' } };
  }
  define('racing-the-beam', {
    tip: 'Point inside the picture to inspect a beam position',
    h: 340, fidelity: 'model',
    modelNote: 'Rounds a planned kernel up to whole NTSC lines and repeats the last register values. An unscheduled late write can also split a line.',
    params: [range('work', 'Kernel work per line', 30, 230, 77, 1, ' cycles'), pick('speed', 'Beam speed', ['Slow motion', 'Real time'], 'Slow motion')],
    hint: 'The beam paints the picture from top to bottom and the program has 76 cycles to prepare each line. Raise the work per line above 76: the graphics can no longer change on every line and the rocket turns blocky.',
    init: () => ({ t: 0, prev: null }),
    update(s, dt) { s.t += dt; },
    draw(c, s, P, W, H, I) {
      const m = I.mouse, inspect = m.inside && m.x >= 12 && m.x < 396 && m.y >= 40 && m.y < 318;
      const live = !inspect && P.speed === 'Real time', lines = Math.ceil(P.work / CYC), fits = lines === 1;
      const beam = inspect ? VIS0 + Math.floor((m.y - 40) / 1.45) + (HBL + (m.x - 12) / 384 * (CYC - HBL)) / CYC : ((s.t % (live ? 1 / 60 : 4)) / (live ? 1 / 60 : 4)) * LINES, row = Math.floor(beam) - VIS0, visible = row >= 0 && row < VIS;
      const x0 = 12, y0 = 40, zoom = 1.45, width = 384, pixel = width / 160, left = x0 + width + 20, room = W - left - 12;
      U.clear(c, H);
      U.lanes(c, H, [{ label: `${P.work} cycles of work per line`, good: fits, verdict: fits ? 'new graphics on every line' : `new graphics only every ${lines} lines`,
        caption: `The console has 128 bytes of memory and even a 1-bit picture needs ${((160 * VIS) / 8).toLocaleString('en-US')}, so each line is prepared just before the beam draws it` }], () => {
        for (let line = 0; line < VIS; line++) {
          const { sky, sprite } = scanline(Math.floor(line / lines) * lines), y = y0 + line * zoom;
          c.globalAlpha = live || line <= row || row >= VIS ? 1 : 0.35;
          c.fillStyle = sky; c.fillRect(x0, y, width, zoom + 0.5);
          if (sprite) { c.fillStyle = sprite.color; c.fillRect(x0 + (80 + Math.floor(sprite.from) * 4) * pixel, y, (Math.ceil(sprite.from + sprite.size) - Math.floor(sprite.from)) * 4 * pixel, zoom + 0.5); }
        }
        c.globalAlpha = 1;
        const fraction = ((beam % 1) * CYC - HBL) / (CYC - HBL);
        if (!live && visible && fraction > 0) {
          const y = y0 + row * zoom;
          c.fillStyle = C.ink; c.fillRect(x0, y, width * fraction, 2);
          U.glow(c, x0 + width * fraction, y, 22, C.ink, .8);
        }
        U.text(c, inspect ? `row ${row} · clock ${Math.floor(228 * (beam % 1))}` : 'one line · 76 cycles', left, 62, C.mute, 11);
        c.fillStyle = C.grid; c.fillRect(left, 72, room, 18);
        c.fillStyle = C.blue; c.fillRect(left + (HBL / CYC) * room, 72, room * (1 - HBL / CYC), 18);
        if (!live && visible) { c.fillStyle = C.ink; c.fillRect(left + (beam % 1) * room - 1, 68, 3, 26); }
        U.text(c, 'beam returns', left, 108, C.mute, 10.5); U.text(c, 'draws pixels', left + room, 108, C.blue, 10.5, 'right');
        U.text(c, `${lines * CYC - P.work} spare cycles across ${lines} line${fits ? '' : 's'}`, left, 156, C.mute, 11);
        for (let k = 0; k < lines; k++) {
          c.fillStyle = C.grid; c.fillRect(left, 166 + k * 24, room, 18);
          c.fillStyle = fits ? C.good : C.bad; c.fillRect(left, 166 + k * 24, (U.clamp(P.work - k * CYC, 0, CYC) / CYC) * room, 18);
        }
      });
    },
  });

  // ---------- Tiles and sprites ----------
  const PAL = { 0: null, 1: '#3d5a80', 2: '#98c1d9', 3: '#e0fbfc', 4: '#6b8f3c', 5: '#a7c957', 6: '#7f5539', 7: '#b08968', 8: '#5c5c66', 9: '#9a9aa6', a: '#ffd166' };
  const TILES = {
    sky: '................................................................',
    star: '...........................a....................................',
    cloudL: '........' + '....222.' + '..223332' + '.2333333' + '23333333' + '23333333' + '.2222222' + '........',
    cloudR: '........' + '.22.....' + '2332....' + '333322..' + '33333332' + '33333332' + '2222222.' + '........',
    stone: '9999999898888889988888899999999998999999988888899888888999999999',
    grass: '5555555554555455444444446666666666767666666666666676666666666666',
    dirt: '6666666666766666666666666666676666666666676666666666666666666676',
    leaves: '..4444...445544.4455554445555544445554444444444..44544....4444...',
    trunk: '...76......76......76......76......76......76......76......76....',
  };
  const TILE_IMG = {};
  const tileCanvas = (name) => TILE_IMG[name] ||= (() => { const cv = surface(8, 8), g = cv.getContext('2d'); [...TILES[name]].forEach((ch, i) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(i % 8, Math.floor(i / 8), 1, 1); } }); return cv; })();
  const MAP = (() => {
    const w = 32, h = 12, m = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let t = 'sky';
      if (y >= 10) t = y === 10 ? 'grass' : 'dirt';
      else if (y === 2 && (x % 9 === 3)) t = 'cloudL'; else if (y === 2 && (x % 9 === 4)) t = 'cloudR';
      else if (y === 1 && (x * 7) % 11 === 2) t = 'star';
      else if ((x % 13 === 6) && y >= 7) t = y === 7 ? 'leaves' : 'trunk';
      else if (y === 9 && (x % 8 === 0 || x % 8 === 1)) t = 'stone';
      else if (y === 6 && x >= 18 && x <= 21) t = 'stone';
      m.push(t);
    }
    return { w, h, m };
  })();
  const CRIT = ['..3333..', '.333333.', '33.33.33', '33333333', '3.3333.3', '.333333.', '.3....3.', '33....33'];
  define('tiles-and-sprites', {
    h: 300, fidelity: 'model',
    modelNote: 'Models 8-bit tilemap memory savings and per-scanline sprite limits with OAM priority rotation in canvas 2D rather than emulating real PPU hardware registers.',
    params: [range('n', 'Sprites', 4, 20, 16, 1), range('limit', 'Sprites per scanline', 4, 16, 8, 1), toggle('rotate', 'Rotate priority each frame', true), toggle('grid', 'Show tile grid', false), toggle('align', 'Align sprites', false)],
    tip: 'Point at a tile to light up its copies', hint: 'Left: the background is a grid of tile numbers. Point at a tile to light up every copy of it. Right: where more than eight sprites share a line, the rest are left out (pale). Align them all, and then switch the rotation off. Drag the red-outlined sprite away from the row to free a slot.',
    init: () => ({ t: 0, frame: 0, acc: 0 }),
    update(s, dt) { s.t += dt; s.acc += dt; while (s.acc >= 1 / 60) { s.acc -= 1 / 60; s.frame++; } },
    draw(c, s, P, W, H, I) {
      const unique = new Set(MAP.m).size, cells = MAP.w * MAP.h, bitmap = (MAP.w * 8 * MAP.h * 8 * 2) / 8, tilemap = cells + unique * 16;
      const zoom = 2, tall = 8, rows = Math.ceil((H - 56) / (8 * zoom));
      const sprites = Array.from({ length: P.n }, (_, i) => ({ i, x: Math.round((i * 152 / P.n + s.t * 9) % 152), y: P.align ? 58 : Math.round(58 + Math.sin(s.t * 1.1 + i * 0.5) * 6), color: [C.accent, C.pink, C.info, C.good, C.violet][i % 5] }));
      if (I.mouse.inside && I.mouse.x > 320) { sprites[0].x = U.clamp(Math.floor((I.mouse.x - 320) / zoom) - 4, 0, 150); sprites[0].y = U.clamp(Math.floor((I.mouse.y - 28) / zoom) - 4, 0, 114); }
      const start = P.rotate ? s.frame % P.n : 0, order = sprites.map((_, k) => sprites[(start + k) % P.n]), crowded = [], lost = new Set(), spans = [], gone = [];
      for (let y = 0; y < 122; y++) {
        const on = order.filter((sprite) => y >= sprite.y && y < sprite.y + tall);
        if (on.length > P.limit) crowded.push(y);
        on.forEach((sprite, k) => { if (k < P.limit) spans.push([sprite, y]); else { lost.add(sprite.i); gone.push([sprite, y]); } });
      }
      U.clear(c, H);
      U.pair(c, H, [
        { label: 'background made of tiles', good: true, verdict: `${unique} tiles, ${tilemap} bytes`, caption: `patterns plus indices, excluding palettes. The same map stored as a bitmap takes ${bitmap.toLocaleString('en-US')} bytes` },
        { label: `at most ${P.limit} sprites on a line`, good: null, verdict: !lost.size ? 'every sprite is visible' : `${lost.size} sprites are cut`, verdictGood: !lost.size, caption: 'the pale parts are what the chip left out, and a real screen shows nothing there. Rotating the order shares the loss, so it looks like blinking' },
      ], (c, w, y0, y1, i) => {
        c.save(); c.imageSmoothingEnabled = false;
        if (i === 0) {
          const scroll = (s.t * 14) % (MAP.w * 8), first = Math.floor(scroll / 8), shift = scroll - first * 8, size = 8 * zoom, mouse = I?.mouse;
          c.fillStyle = '#24566a'; c.fillRect(0, y0, w, y1 - y0);
          let hover = null;
          const each = (fn) => { for (let ty = 0; ty < rows; ty++) for (let k = 0; k <= 20; k++) fn(MAP.m[Math.max(0, ty - (rows - MAP.h)) * MAP.w + ((first + k) % MAP.w)], (k * 8 - shift) * zoom, y1 - (rows - ty) * size); };
          each((tile, x, y) => { c.drawImage(tileCanvas(tile), x, y, size, size); if (mouse?.inside && mouse.x >= x && mouse.x < Math.min(w, x + size) && mouse.y >= y && mouse.y < y + size) hover = tile; });
          if (P.grid) { c.fillStyle = '#ffffff22'; each((tile, x, y) => { c.fillRect(x, y, size, 1); c.fillRect(x, y, 1, size); }); }
          if (hover) { c.strokeStyle = C.accent; c.lineWidth = 2; each((tile, x, y) => { if (tile === hover) c.strokeRect(x + 1, y + 1, size - 2, size - 2); }); }
        } else {
          U.world(c, 0, y0, w, y1 - y0, { theme: 'space', line: y1 - y0, seed: 3, sun: false });
          c.fillStyle = `${C.bad}40`; crowded.forEach((y) => c.fillRect(0, y0 + y * zoom, w, zoom));
          c.strokeStyle = C.accent; c.lineWidth = 1.5;
          c.strokeRect(sprites[0].x * zoom - 2, y0 + sprites[0].y * zoom - 2, 20, 20);
          const row = ([sprite, y], color) => { c.fillStyle = color; [...CRIT[y - sprite.y]].forEach((key, x) => { if (key !== '.') c.fillRect((sprite.x + x) * zoom, y0 + y * zoom, zoom, zoom); }); };
          gone.forEach((g) => row(g, `${C.ink}30`)); spans.forEach((g) => row(g, g[0].color));
        }
        c.restore();
      });
    },
  });

  // ---------- Raycasting from a grid ----------
  const GRID = [
    '1111111111111111', '1000000000000001', '1022000000330001', '1020000000030001', '1000001100000001', '1000001100000001', '1000000000222001', '1330000000002001',
    '1000000000000001', '1000222000000001', '1000200000110001', '1000000000110001', '1003300000000001', '1000000000000331', '1000000000000001', '1111111111111111',
  ].map((r) => [...r].map(Number));
  const WALL = { 1: '#c98560', 2: '#8d86ad', 3: '#d9b061' };
  function cast(px, py, dx, dy, path) {
    let mx = Math.floor(px), my = Math.floor(py), steps = 0, side = 0;
    const ddx = Math.abs(1 / dx), ddy = Math.abs(1 / dy), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    let tx = (dx < 0 ? px - mx : mx + 1 - px) * ddx, ty = (dy < 0 ? py - my : my + 1 - py) * ddy;
    while (steps < 64) {
      if (tx < ty) { tx += ddx; mx += sx; side = 0; }
      else { ty += ddy; my += sy; side = 1; }
      steps++;
      path?.push([mx, my, side === 0 ? tx - ddx : ty - ddy]);
      if (GRID[my]?.[mx]) break;
    }
    const dist = side === 0 ? tx - ddx : ty - ddy;
    return { dist, side, cell: GRID[my]?.[mx] || 1, steps };
  }
  function masonry() {
    const image = surface(32, 32), g = image.getContext('2d');
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const i = (x + (y & 8)) % 16, j = y % 8;
      const k = !i || !j ? .28 : i === 1 || j === 1 ? 1 : .68 + .18 * U.hash(x, y);
      g.fillStyle = U.mix(C.bg, C.ink, k);
      g.fillRect(x, y, 1, 1);
    }
    return image;
  }
  define('raycast-rendering', {
    h: 320,
    params: [range('cols', 'Screen columns', 16, 400, 200, 8), range('fov', 'Field of view', 40, 110, 76, 2, '°'), toggle('fix', 'Correct fisheye', true), toggle('face', 'Face a flat wall', false)],
    play: { controls: 'W/S or arrows · hold sides to turn', tap: 'steer' },
    hint: 'Point across the view to pick one column. On the map its ray crosses the red squares until it meets a wall, and the yellow strip in the view is what that ray drew: short when the wall is far, tall when it is close. Then turn on Face a flat wall and switch the correction off: the flat wall bulges. Hold the top center to walk.',
    init: () => ({ t: 0, clock: 0, x: 2.5, y: 8.5, a: 0, image: masonry() }),
    update(s, dt, P, I) {
      s.clock += dt;
      if (P.face) return;
      s.t += dt;
      if (I.auto) {
        s.x = 7 - 4.5 * Math.cos(.52 * s.t);
        s.y = 8.5; s.a = .35 * Math.sin(s.t) - .4;
        return;
      }
      const key = k => +I.keys.has(k);
      s.a += (key('ArrowRight') + key('KeyD') - key('ArrowLeft') - key('KeyA')) * 2 * dt;
      const move = (key('ArrowUp') + key('KeyW') - key('ArrowDown') - key('KeyS')) * 2.4 * dt;
      const nx = s.x + Math.cos(s.a) * move, ny = s.y + Math.sin(s.a) * move;
      const free = (x, y) => [-.2, .2].every(i => [-.2, .2].every(j => GRID[Math.floor(y + j)]?.[Math.floor(x + i)] === 0));
      if (free(nx, s.y)) s.x = nx;
      if (free(s.x, ny)) s.y = ny;
    },
    draw(c, s, P, W, H, I) {
      const { x, y, a } = P.face ? { x: 7, y: 2.5, a: -Math.PI / 2 } : s;
      const f = 200 / Math.tan(P.fov * Math.PI / 360), dx = Math.cos(a), dy = Math.sin(a);
      const path = [], probe = Math.floor(P.cols * (I.mouse.inside && I.mouse.x < 400 ? U.clamp(I.mouse.x / 400, 0, .999) : .5 + .31 * Math.sin(s.t)));
      const rays = Array.from({ length: P.cols }, (_, i) => {
        const u = ((i + .5) * 400 / P.cols - 200) / f;
        const vx = dx - u * dy || 1e-12, vy = dy + u * dx || 1e-12;
        const hit = cast(x, y, vx, vy, i === probe ? path : null);
        return { ...hit, x: x + hit.dist * vx, y: y + hit.dist * vy, len: hit.dist * Math.hypot(vx, vy) };
      });
      const ray = rays[probe];
      const crossing = Math.floor(s.clock * 6) % path.length;
      U.clear(c, H);
      U.lanes(c, H, [{ label: `One ray, ${path.length} ${path.length === 1 ? 'square' : 'squares'} checked`, good: P.fix, verdict: `ray ${ray.len.toFixed(2)} · forward ${ray.dist.toFixed(2)}`,
        caption: 'Point across the wall to pick a ray. The white dot steps across each grid line. Wall height uses ' + (P.fix ? 'forward depth.' : 'total ray length.') }], () => {
        c.save(); c.beginPath(); c.rect(0, 28, 400, 280); c.clip();
        c.fillStyle = C.grid; c.fillRect(0, 28, 400, 140);
        c.fillStyle = C.line; c.fillRect(0, 168, 400, 140);
        c.imageSmoothingEnabled = false;
        rays.forEach((r, i) => {
          const height = f / (P.fix ? r.dist : r.len), top = 168 - height / 2;
          const left = Math.round(i * 400 / P.cols), width = Math.round((i + 1) * 400 / P.cols) - left;
          const tex = Math.floor((r.side ? r.x : r.y) * 32) & 31;
          c.drawImage(s.image, tex, 0, 1, 32, left, top, width, height);
          c.fillStyle = WALL[r.cell] + '88'; c.fillRect(left, top, width, height);
          c.fillStyle = C.bg; c.globalAlpha = Math.min(.82, .06 * r.dist + (r.side ? .16 : 0));
          c.fillRect(left, top, width, height); c.globalAlpha = 1;
        });
        c.fillStyle = C.accent; c.fillRect((probe + .5) * 400 / P.cols - 1, 28, 3, 13);
        // The strip that this one ray put on the screen.
        const tall = Math.min(280, f / (P.fix ? ray.dist : ray.len)), strip = Math.max(3, 400 / P.cols);
        c.fillStyle = C.yellow; c.fillRect((probe + .5) * 400 / P.cols - strip / 2, 168 - tall / 2, strip, tall);
        c.restore();
        c.save(); c.translate(408, 56);
        GRID.forEach((row, j) => row.forEach((value, i) => {
          c.fillStyle = WALL[value] || C.grid; c.fillRect(i * 14, j * 14, 13, 13);
        }));
        c.fillStyle = C.info + '42'; c.beginPath(); c.moveTo(x * 14, y * 14);
        rays.forEach(r => c.lineTo(r.x * 14, r.y * 14)); c.fill();
        path.forEach(([i, j], n) => {
          c.fillStyle = n === crossing ? C.accent : C.accent + '88';
          c.fillRect(i * 14, j * 14, 13, 13);
        });
        c.strokeStyle = C.yellow; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x * 14, y * 14); c.lineTo(ray.x * 14, ray.y * 14); c.stroke();
        const t = path[crossing][2] / ray.dist;
        U.circle(c, U.lerp(x, ray.x, t) * 14, U.lerp(y, ray.y, t) * 14, 2.5, C.ink, C.bg);
        U.circle(c, ray.x * 14, ray.y * 14, 3, C.yellow); U.circle(c, x * 14, y * 14, 4, C.ink);
        c.restore();
      });
    },
  });

  // ---------- From bytes to gigabytes ----------
  const HW = [
    ['Atari VCS', 1977, 128], ['Famicom', 1983, 2048], ['Super Famicom', 1990, 128 * 1024],
    ['PlayStation', 1994, 2 ** 21], ['Nintendo 64', 1996, 2 ** 22], ['PlayStation 2', 2000, 2 ** 25],
    ['PlayStation 5', 2020, 2 ** 34],
  ];
  const towerX = i => 92 + i * 82;
  define('hardware-generations', {
    h: 320, fidelity: 'model',
    modelNote: 'A capacity comparison using binary units for published memory sizes. It ignores code, reserved memory, mipmaps and separate video memory.',
    params: [range('year', 'Console year', 1977, 2020, 1994), pick('side', 'Square texture side', ['8', '64', '256', '1024'], '64'), toggle('alpha', 'RGBA8 instead of one byte per pixel', true)],
    tip: 'Point at a tower to try its memory budget',
    hint: 'The yellow line is one texture. Raise its size until the selected console can no longer fit a single copy. Each labeled grid step multiplies capacity by 1,024.',
    init: () => ({ t: 0 }),
    update(s, dt, P, I) {
      s.t += dt;
      s.hover = I.mouse.inside ? HW.findIndex((_, i) => Math.abs(I.mouse.x - towerX(i)) < 36) : -1;
    },
    draw(c, s, P, W, H) {
      const ground = H - 46, level = bytes => ground - (Math.log2(bytes) - 5) * 7;
      const chosen = s.hover >= 0 ? s.hover : HW.reduce((best, h, i) => h[1] <= P.year ? i : best, 0);
      const item = HW[chosen], bytes = P.side ** 2 * (P.alpha ? 4 : 1), count = Math.floor(item[2] / bytes);
      U.clear(c, H);
      U.lanes(c, H, [{ label: `${item[0]} · ${fmtBytes(item[2])}`, good: count > 0,
        verdict: `${count.toLocaleString('en-US')} fit at ${fmtBytes(bytes)} each`,
        caption: 'Whole memory pool, before game code and system use. Tower spacing follows console order, not elapsed time.' }], () => {
        U.world(c, 0, 28, W, H - 28, { theme: 'night', line: ground - 28, ground: true });
        for (const value of [1024, 2 ** 20, 2 ** 30]) {
          c.fillStyle = C.ink + '33'; c.fillRect(0, level(value), W, 1);
          U.text(c, fmtBytes(value), 12, level(value) - 5, C.mute, 10.5);
        }
        HW.forEach(([name, year, memory], i) => {
          const x = towerX(i), top = U.lerp(ground, level(memory), U.clamp(s.t / 1.2, 0, 1)), on = i === chosen;
          U.wall(c, x - 22, top, 44, ground - top, on ? C.accent : C.line);
          U.text(c, String(year), x, ground + 20, on ? C.ink : C.mute, 11, 'center');
          if (on) U.hero(c, x, top, { h: 26, color: C.info });
        });
        c.fillStyle = C.yellow;
        for (let x = 0; x < W; x += 10) c.fillRect(x, level(bytes), 6, 2);
      });
    },
  });
})();
