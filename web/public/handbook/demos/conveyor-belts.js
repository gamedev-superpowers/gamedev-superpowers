// Two copies of one bakery belt with the same cakes. The upper one stores a place for every cake, the lower one the gap in front of it.
// A lamp lights over every cake whose number is written in a tick, so the work can be seen. The counts are of the code that runs here.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 400, TILE = 256, SPACING = 224, SCALE = 34 / SPACING; // whole units, 256 to a tile; SCALE: canvas pixels per unit
  const TICK = 1 / 30, LANES = [{ name: 'Store positions', y: 132 }, { name: 'Store gaps', y: 332 }], RIGHT = 548, LEFT = -20;
  const SHOWN = Math.round((RIGHT - LEFT) / SCALE);
  const SEEN = 20; // cakes that fit in the view: only those need a lamp
  const CAKES = [['#f7a8b8', '#fff3e6', '#d9455f'], ['#8fd6c0', '#fffbe8', '#3c8f7c'], ['#f6cf72', '#fff6de', '#d9822b'], ['#b9a5e6', '#f8f2ff', '#6d55b5'], ['#9a6548', '#f2d3ae', '#f7a8b8']];

  // ---- the two stores. Both take the same calls in the same tick ----
  // places: every cake has its distance from the exit, and every tick writes each one that can move, after reading the one ahead.
  const places = (length) => ({ length, at: [], ids: [], writes: 0, reads: 0, lit: new Set() });
  function movePlaces(b, speed) {
    b.writes = b.reads = 0; b.lit.clear();
    for (let i = 0; i < b.at.length; i++) { const room = i ? b.at[i - 1] + SPACING : 0, to = Math.max(room, b.at[i] - speed); b.reads++; if (to !== b.at[i]) { b.at[i] = to; b.writes++; if (i < SEEN) b.lit.add(b.ids[i]); } }
  }
  // gaps: gap[i] is the free space ahead of cake i, tail the free space at the entrance. first is the front cake that can still move.
  const gaps = (length) => ({ length, gap: [], ids: [], tail: length, first: 0, writes: 0, reads: 0, lit: new Set(), tailLit: false });
  function moveGaps(b, speed) {
    b.writes = b.reads = 0; b.lit.clear(); b.tailLit = false; let left = speed, i = b.first;
    while (i < b.gap.length && left > 0) { const step = Math.min(left, b.gap[i]); b.reads++; if (step) { b.gap[i] -= step; b.tail += step; left -= step; b.writes++; if (i < SEEN) b.lit.add(b.ids[i]); b.tailLit = true; } if (b.gap[i] === 0) i++; else break; }
    b.first = i; if (b.tailLit) b.writes++;
  }
  function put(S, id) { S.a.at.push(S.a.length - SPACING); S.a.ids.push(id); S.b.gap.push(S.b.tail - SPACING); S.b.ids.push(id); S.b.tail = 0; }
  function take(S) { // the cake at the exit leaves
    S.a.at.shift(); S.a.ids.shift(); const b = S.b; b.gap.shift(); if (b.gap.length) b.gap[0] += SPACING; else b.tail += SPACING; b.first = 0; return b.ids.shift();
  }
  const spread = (S) => SPACING + Math.floor(U.hash(S.next, 5) * 5) * 64; // free space that the oven leaves before the next cake
  function fill(P) {
    const length = Math.round(P.tiles * TILE), S = { t: 0, clock: 0, a: places(length), b: gaps(length), next: 0, open: true, held: 0, fly: [], wait: 0, tiles: P.tiles, moved: 0, glow: [new Map(), new Map()] };
    let at = 128; const list = []; while (at < length - SPACING) { list.push(at); S.next++; at += spread(S) + 64; }
    list.forEach((p, i) => { S.a.at.push(p); S.a.ids.push(i); S.b.ids.push(i); S.b.gap.push(i ? p - list[i - 1] - SPACING : p); });
    S.b.tail = length - (list.length ? list[list.length - 1] + SPACING : 0); S.next = list.length; S.wait = 200; return S;
  }

  function tick(S, P) {
    const speed = P.speed;
    if (S.open && S.a.at[0] === 0) { const id = take(S); S.fly.push({ id, t: 0 }); }
    movePlaces(S.a, speed); moveGaps(S.b, speed);
    if (S.b.tail >= S.wait) { put(S, S.next++); S.wait = spread(S); }
    for (const [i, b] of [S.a, S.b].entries()) for (const id of b.lit) S.glow[i].set(id, 1);
  }

  // ---- the bakery ----
  const round = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  let wall, sprites;
  function paint() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    for (const [i, y] of [0, 200].entries()) {
      x.save(); x.beginPath(); x.rect(0, y, W, 200); x.clip();
      x.fillStyle = i ? '#cfe8de' : '#f9ddd0'; x.fillRect(0, y, W, 200); x.fillStyle = i ? '#c0dfd3' : '#f4cfc0'; for (let k = 0; k < 17; k++) x.fillRect(k * 40, y, 20, 200);
      x.fillStyle = i ? '#8dbfae' : '#dd9f8c'; x.fillRect(0, y + 172, W, 28); x.fillStyle = '#ffffff55'; x.fillRect(0, y + 172, W, 3);
      for (let k = 0; k < 5; k++) { const lx = 50 + k * 104, top = y + LANES[0].y; round(x, lx, top + 14, 10, 24, 2, '#7f6a78'); round(x, lx - 5, top + 34, 20, 6, 3, '#66525f'); }
      x.restore();
    }
    return c;
  }
  function bake() {
    return CAKES.map(([icing, cream, top]) => {
      const c = document.createElement('canvas'); c.width = 120; c.height = 140; const x = c.getContext('2d'); x.scale(3, 3); x.translate(20, 44);
      round(x, -15, -3, 30, 4, 2, '#fffaf2'); round(x, -13, -19, 26, 17, 4, icing); x.fillStyle = '#00000018'; x.fillRect(5, -17, 8, 14); round(x, -13, -12, 26, 3.5, 1, cream);
      x.fillStyle = cream; x.beginPath(); x.moveTo(-13, -17); for (let k = 0; k < 4; k++) x.quadraticCurveTo(-9.75 + k * 6.5, -9 - (k % 2) * 3, -6.5 + k * 6.5, -17); x.lineTo(13, -19); x.quadraticCurveTo(0, -26, -13, -19); x.fill();
      U.circle(x, 0, -25, 4.5, top); U.circle(x, -1.4, -26.5, 1.3, '#ffffffbb'); return c;
    });
  }
  const cake = (ctx, id, x, y, k = 1) => ctx.drawImage(sprites[id % CAKES.length], x - 20 * k, y - 44 * k, 40 * k, 46.7 * k);

  define('conveyor-belts', {
    h: H,
    hint: 'Both belts carry the same cakes. A lamp means that cake was updated in this tick. Tap the red gate to block the end, and watch the lamp on the lower belt walk back.',
    play: { controls: 'tap to shut or open the gate, or Space', tap: 'Space' },
    params: [
      { k: 'tiles', label: 'Length of the belt', min: 16, max: 2000, step: 8, v: 1600, unit: ' tiles' },
      { k: 'speed', label: 'Belt speed', min: 4, max: 48, step: 4, v: 16, unit: ' per tick' },
    ],
    init: fill,
    update(S, dt, P, I) {
      if (S.tiles !== P.tiles) Object.assign(S, fill(P));
      S.t += dt; S.held += dt;
      if (I.mouse.clicked || I.pressed.has('Space')) { S.open = !S.open; S.held = 0; }
      else if (I.auto && S.held > (S.open ? 1.8 : 5.5)) { S.open = !S.open; S.held = 0; }
      S.clock = Math.min(S.clock + dt, 0.1);
      while (S.clock >= TICK) { S.clock -= TICK; tick(S, P); S.moved += P.speed; }
      for (const g of S.glow) for (const [id, v] of g) { if (v - dt * 7 <= 0) g.delete(id); else g.set(id, v - dt * 7); }
      for (const f of S.fly) { f.t += dt * 2.2; if (f.t >= 1 && !f.done) f.done = true; } S.fly = S.fly.filter((f) => !f.done);
      S.lid = U.lerp(S.lid ?? 1, S.open ? 1 : 0, Math.min(1, dt * 12));
    },
    draw(ctx, S, P, W, H) {
      wall ||= paint(); sprites ||= bake(); ctx.drawImage(wall, 0, 0, W, H);
      const first = S.a.at[0] ?? S.a.length, blocked = !S.open && first === 0;
      for (const [i, lane] of LANES.entries()) {
        const b = i ? S.b : S.a, y = lane.y, glow = S.glow[i];
        // the belt: moving slats while anything on it moves
        round(ctx, -10, y, RIGHT + 14, 16, 8, '#5d4a5c'); ctx.fillStyle = '#7d677a'; const slide = (S.moved * SCALE) % 17; for (let x = -17 + slide; x < RIGHT - 4; x += 17) ctx.fillRect(x, y + 2, 2.5, 12); ctx.fillStyle = '#ffffff30'; ctx.fillRect(0, y, RIGHT, 2);
        // gaps are added up from the exit to know where to draw, and only as far as the view goes
        let at = 0;
        for (let k = 0; k < b.ids.length; k++) {
          if (i) at += b.gap[k]; else at = b.at[k]; if (at > SHOWN) break;
          const x = RIGHT - 18 - at * SCALE, id = b.ids[k], lit = glow.get(id) || 0;
          if (i && b.gap[k] > 40 && x > 10) { // the gap itself, as a ruler in front of the cake
            const wide = b.gap[k] * SCALE; ctx.strokeStyle = lit ? '#e0523f' : '#3d8a78'; ctx.lineWidth = lit ? 4 : 2; ctx.beginPath(); ctx.moveTo(x + 17, y - 7); ctx.lineTo(x + 17 + wide, y - 7); ctx.moveTo(x + 17, y - 12); ctx.lineTo(x + 17, y - 2); ctx.moveTo(x + 17 + wide, y - 12); ctx.lineTo(x + 17 + wide, y - 2); ctx.stroke();
          }
          cake(ctx, id, x, y); lamp(ctx, x, y - 50, lit); if (i) at += SPACING;
        }
        // box, gate and the cakes that drop in
        for (const f of S.fly) { const u = U.clamp(f.t, 0, 1); cake(ctx, f.id, RIGHT - 18 + u * 52, y - Math.sin(u * 2.4) * 22 + u * u * 34); }
        round(ctx, RIGHT + 14, y + 4, 70, 38, 4, '#c98a54'); round(ctx, RIGHT + 14, y + 4, 70, 9, 3, '#dfa56c'); ctx.fillStyle = '#fff3dc'; ctx.fillRect(RIGHT + 42, y + 4, 14, 38);
        const gy = y - 44 - S.lid * 32; round(ctx, RIGHT - 1, y - 84, 9, 100, 3, '#8d7788'); round(ctx, RIGHT - 4, gy, 15, 46, 4, S.open ? '#3fa27f' : '#e0523f'); ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) ctx.fillRect(RIGHT - 1, gy + 8 + k * 12, 9, 4);
        // what it cost
        const top = i * 200; round(ctx, 14, top + 12, W - 28, 44, 12, '#fffaf2');
        U.text(ctx, lane.name, 30, top + 40, '#4b3546', 17); U.text(ctx, b.writes.toLocaleString('en-US'), W - 190, top + 42, i ? '#23806a' : '#cf3f34', 25, 'right'); U.text(ctx, 'writes this tick', W - 180, top + 40, '#4b3546', 15);
      }
      // the gate is the thing to touch
      if (!S.open) { const y = LANES[1].y; U.text(ctx, blocked ? 'Blocked' : 'Shut', RIGHT + 50, LANES[0].y - 24, '#b53228', 15, 'center'); U.text(ctx, blocked ? 'Blocked' : 'Shut', RIGHT + 50, y - 24, '#b53228', 15, 'center'); }
      U.text(ctx, `${S.a.ids.length.toLocaleString('en-US')} cakes on each belt`, 16, 192, '#7a3f33', 14);
    },
  });
  function lamp(ctx, x, y, lit) {
    if (lit) { ctx.globalAlpha = lit * 0.45; U.circle(ctx, x, y, 10, '#ffb52e'); ctx.globalAlpha = 1; }
    U.circle(ctx, x, y, 4.5, lit > 0.3 ? '#ff8a1f' : '#00000022');
  }
})();
