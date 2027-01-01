// Two robots in a room of toy blocks get the same input. One moves one axis at a time and slides down the wall,
// the other moves both axes and is pushed out of the nearest side, so the joints of a flat wall catch it.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 360, T = 40, COLS = 16, ROWS = 9, STEP = 1 / 60;
  const MAP = [
    '................',
    '................',
    '#..............#',
    '##....####....##',
    '##............##',
    '##............##',
    '##............##',
    '##.....#......##',
    '################'];
  const solid = (tx, ty) => tx < 0 || tx >= COLS || ty >= ROWS || (ty >= 0 && MAP[ty][tx] === '#');
  const GOOD = '#1f8f6a', BAD = '#d8447c', BOX = 26, G = 1500, JUMP = 620;
  const PAINT = [['#e9875f', '#c8643f'], ['#f0c05a', '#cf9a35'], ['#7fb7b0', '#568f89'], ['#f3e3c3', '#d3bd93'], ['#9db7e0', '#7390bf']];

  let room = null;
  function paint() {
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2;
    const c = room.getContext('2d'); c.scale(2, 2);
    const wall = c.createLinearGradient(0, 0, W, H); wall.addColorStop(0, '#fbeed6'); wall.addColorStop(1, '#eac9a6');
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(190,130,90,0.10)'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, H);
    c.fillStyle = 'rgba(255,255,255,0.38)';
    for (const [x, y] of [[170, 62], [238, 62], [170, 152], [238, 152]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 60, y); c.lineTo(x + 92, y + 82); c.lineTo(x + 32, y + 82); c.fill(); }
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) if (solid(tx, ty)) { c.fillStyle = 'rgba(110,60,30,0.16)'; c.fillRect(tx * T + 8, ty * T + 9, T, T); }
    for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
      if (!solid(tx, ty)) continue;
      const x = tx * T, y = ty * T, pick = U.hash(tx, ty, 5), [face, edge] = PAINT[Math.floor(pick * PAINT.length)];
      c.fillStyle = edge; c.beginPath(); c.roundRect(x + 0.5, y + 0.5, T - 1, T - 1, 5); c.fill();
      c.fillStyle = face; c.beginPath(); c.roundRect(x + 0.5, y + 0.5, T - 1, T - 5, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 5, y + 2, T - 10, 2);
      c.strokeStyle = 'rgba(90,40,20,0.10)'; c.lineWidth = 1;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x + 4, y + 10 + k * 9); c.quadraticCurveTo(x + 20, y + 6 + k * 9 + pick * 8, x + 36, y + 10 + k * 9); c.stroke(); }
      c.fillStyle = edge; const mark = Math.floor(U.hash(tx, ty, 9) * 4), cx = x + T / 2, cy = y + T / 2 - 2;
      c.beginPath();
      if (mark === 0) c.arc(cx, cy, 8, 0, 7);
      else if (mark === 1) { c.moveTo(cx, cy - 9); c.lineTo(cx + 9, cy + 7); c.lineTo(cx - 9, cy + 7); }
      else if (mark === 2) c.roundRect(cx - 7, cy - 7, 14, 14, 2);
      else for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 4 : 10; c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      c.fill();
    }
  }

  const robot = (h) => ({ x: 130, y: 320 - h, h, vx: 0, vy: 0, rx: 0, ry: 0, ground: true, run: 0, face: 1, hang: 0, rows: [] });

  // Every tile the box covers, and no other. `seen` keeps them for the picture.
  function blocked(b, x, y, axis) {
    let hit = false;
    for (let ty = Math.floor(y / T); ty <= Math.floor((y + b.h - 1) / T); ty++) for (let tx = Math.floor(x / T); tx <= Math.floor((x + BOX - 1) / T); tx++) {
      if (b.seen && ty >= 0 && ty < ROWS && tx >= 0 && tx < COLS) b.seen[ty * COLS + tx] = axis;
      if (solid(tx, ty)) hit = true;
    }
    return hit;
  }

  function moveAxis(b, axis, amount) {
    const rest = axis === 'x' ? 'rx' : 'ry', speed = axis === 'x' ? 'vx' : 'vy';
    b[rest] += amount;
    const pixels = Math.round(b[rest]), way = Math.sign(pixels);
    b[rest] -= pixels;
    for (let k = 0; k < Math.abs(pixels); k++) {
      const x = b.x + (axis === 'x' ? way : 0), y = b.y + (axis === 'y' ? way : 0);
      if (blocked(b, x, y, axis === 'x' ? 1 : 2)) { b[speed] = 0; b[rest] = 0; return true; }
      b.x = x; b.y = y;
    }
    return false;
  }

  function oneAxis(b) {
    moveAxis(b, 'x', b.vx * STEP);
    moveAxis(b, 'y', b.vy * STEP);
    b.ground = b.vy >= 0 && blocked(b, b.x, b.y + 1, 2);
  }

  // The tempting way: move, then leave each tile by its nearest side, the smallest overlap first.
  function bothAxes(b) {
    b.x += b.vx * STEP; b.y += b.vy * STEP; b.ground = false;
    for (let pass = 0; pass < 8; pass++) {
      let best = null;
      for (let ty = Math.floor(b.y / T); ty <= Math.floor((b.y + b.h - 0.001) / T); ty++) for (let tx = Math.floor(b.x / T); tx <= Math.floor((b.x + BOX - 0.001) / T); tx++) {
        if (b.seen && ty >= 0 && ty < ROWS && tx >= 0 && tx < COLS) b.seen[ty * COLS + tx] = 3;
        if (!solid(tx, ty)) continue;
        const left = b.x + BOX - tx * T, right = (tx + 1) * T - b.x, up = b.y + b.h - ty * T, down = (ty + 1) * T - b.y, least = Math.min(left, right, up, down);
        if (!best || least < best.least) best = { least, left, right, up };
      }
      if (!best) break;
      if (best.least === best.up) { b.y -= best.up; if (b.vy > 0) b.vy = 0; b.ground = true; }
      else if (best.least === best.left) b.x -= best.left;
      else if (best.least === best.right) b.x += best.right;
      else { b.y += best.least; if (b.vy < 0) b.vy = 0; }
    }
  }

  function step(S, P, input) {
    S.lit.fill(0);
    for (const b of S.robots) {
      const main = b === (P.way === 'Both at once' ? S.robots[1] : S.robots[0]);
      b.seen = main ? S.lit : null;
      b.vx = input.dir * P.speed;
      if (input.jump && b.ground) { b.vy = -JUMP; b.ground = false; }
      b.vy = Math.min(700, b.vy + G * STEP);
      const was = b.x;
      if (b === S.robots[0]) oneAxis(b); else bothAxes(b);
      if (input.dir) b.face = input.dir;
      b.run = input.dir && b.ground && Math.abs(b.x - was) > 0.3 ? b.run + STEP * P.speed / 17 : 0;
      const floating = b.ground && !solid(Math.floor((b.x + 2) / T), Math.floor((b.y + b.h + 2) / T)) && !solid(Math.floor((b.x + BOX - 2) / T), Math.floor((b.y + b.h + 2) / T));
      b.hang = floating ? b.hang + STEP : 0;
    }
    S.count = 0;
    for (let k = 0; k < S.lit.length; k++) { if (S.lit[k]) { S.count++; S.heat[k] = 1; S.axis[k] = S.lit[k]; } else S.heat[k] = Math.max(0, S.heat[k] - STEP * 7); }
  }

  function pilot(S, P) {
    const b = P.way === 'Both at once' ? S.robots[1] : S.robots[0], feet = Math.floor((b.y + b.h - 2) / T);
    const front = b.x + (S.dir > 0 ? BOX : 0), ahead = solid(Math.floor((front + S.dir * 46) / T), feet), far = solid(Math.floor((front + S.dir * 90) / T), feet);
    const wall = S.dir > 0 ? b.x + BOX > 555 : b.x < 85;
    S.press = wall ? S.press + STEP : 0;
    if (S.press > 1.9) { S.dir = -S.dir; S.press = 0; return { dir: 0, jump: false }; }
    return { dir: S.dir, jump: b.ground && !wall && (ahead || (far && P.speed > 200)) };
  }

  define('tile-collisions', {
    h: H,
    hint: 'Jump against a wall and keep pushing. The green robot slides down, the pink one is caught by the joints between blocks. The lit tiles are the only ones the game looked at.',
    play: { controls: 'arrow keys, or press beside or above the robot', tap: 'steer' },
    params: [
      { k: 'way', label: 'How to move', type: 'select', options: ['Compare both', 'One axis at a time', 'Both at once'], v: 'Compare both' },
      { k: 'lit', label: 'Light the tested tiles', type: 'bool', v: true },
      { k: 'speed', label: 'Running speed', min: 80, max: 320, step: 20, v: 180, unit: ' px/s' },
      { k: 'tall', label: 'Robot height', min: 24, max: 76, step: 4, v: 38, unit: ' px' },
    ],
    init: (P) => ({ t: 0, left: 0, dir: 1, press: 0, jump: 0, count: 0, robots: [robot(P.tall), robot(P.tall)], lit: new Uint8Array(COLS * ROWS), axis: new Uint8Array(COLS * ROWS), heat: new Float32Array(COLS * ROWS) }),
    update(S, dt, P, I) {
      S.t += dt; S.left = Math.min(S.left + dt, 0.1);
      if (S.robots[0].h !== P.tall) { const { x } = S.robots[0]; S.robots = [robot(P.tall), robot(P.tall)]; if (x < 250) S.robots.forEach((b) => { b.x = Math.max(82, Math.round(x)); }); }
      const main = S.robots[P.way === 'Both at once' ? 1 : 0];
      let dir = 0;
      if (!I.auto) {
        if (I.mouse.down) {
          const dx = I.mouse.x - main.x - BOX / 2;
          if (Math.abs(dx) > 14) dir = Math.sign(dx);
          if (I.mouse.y < main.y - 24) S.jump = 0.1;
        } else {
          dir = (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0);
          if (['ArrowUp', 'KeyW', 'Space'].some((k) => I.pressed.has(k))) S.jump = 0.1;
        }
        if (dir) S.dir = dir;
      }
      S.jump -= dt;
      while (S.left >= STEP) { S.left -= STEP; step(S, P, I.auto ? pilot(S, P) : { dir, jump: S.jump > 0 }); }
    },
    draw(ctx, S, P) {
      if (!room) paint();
      ctx.drawImage(room, 0, 0, W, H);
      if (P.lit) for (let k = 0; k < S.heat.length; k++) {
        if (S.heat[k] <= 0) continue;
        const x = (k % COLS) * T, y = Math.floor(k / COLS) * T, hit = solid(k % COLS, Math.floor(k / COLS));
        ctx.globalAlpha = S.heat[k];
        ctx.fillStyle = hit ? 'rgba(255,255,255,0.55)' : 'rgba(40,150,190,0.20)'; ctx.fillRect(x, y, T, T);
        ctx.strokeStyle = hit ? '#b3261e' : '#1d7fa3'; ctx.lineWidth = hit ? 4 : 2.5; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
      }
      ctx.globalAlpha = 1; ctx.lineWidth = 1;
      const both = P.way === 'Compare both';
      for (const k of [1, 0]) {
        if (!both && (P.way === 'Both at once') !== (k === 1)) continue;
        const b = S.robots[k], color = k ? BAD : GOOD, mid = b.x + BOX / 2, shake = b.hang > 0.1 ? Math.sin(S.t * 40) * 1.2 : 0;
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(b.x + 1, b.y + 1, BOX - 2, b.h - 2); ctx.lineWidth = 1;
        U.hero(ctx, mid + shake, b.y + b.h, { h: b.h, color: k ? '#ff86b2' : '#74d6a0', face: b.face, run: b.ground && b.run ? b.run : undefined, air: !b.ground || b.hang > 0.1 });
        if (b.hang > 0.12) U.tag(ctx, mid + (mid > W / 2 ? -66 : 66), b.y - 8, 'Stuck on a flat wall', C.bad);
      }
      const names = both ? [['One axis at a time', C.good], ['Both at once', C.bad]] : [[P.way, P.way === 'Both at once' ? C.bad : C.good]];
      names.forEach(([name, color], k) => U.tag(ctx, 12 + k * (U.phone ? 190 : 142), 20, name, color, 'left'));
      if (P.lit) U.tag(ctx, W - 12, 20, `${S.count} of ${COLS * ROWS} tiles tested`, C.ink, 'right');
    },
  });
})();
