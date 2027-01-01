// The same run over paper hills, twice. Above, only gravity brings the feet back, so the robot hops down every ramp
// and a curb stops it. Below, the feet look a little way down and up, so they stay on the ground.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, LANE = H / 2, T = 16, G = 1000, SPEED = 250, STEP = 1 / 60, BASE = 150, SEEN = 0.34, MAXSTEP = 24;

  // Every tile keeps the ground height at its two ends, in px above the base line. A jump between two tiles is a step.
  const cache = new Map();
  function track(P) {
    const key = `${P.steep}|${P.curb}`;
    if (cache.has(key)) return cache.get(key);
    const rise = Number(P.steep.split(' ')[0]) === 45 ? 16 : Number(P.steep.split(' ')[0]) === 27 ? 8 : 4, top = 80, tiles = [];
    let h = 0;
    const flat = (n) => { for (let k = 0; k < n; k++) tiles.push([h, h]); };
    const ramp = (way) => { for (let k = 0; k < top / rise; k++) { tiles.push([h, h + way * rise]); h += way * rise; } };
    const curb = P.curb;
    h = top; flat(5); ramp(-1); flat(6); h = curb; flat(7); h = 0; flat(5);
    const stairs = Math.max(1, Math.round(top / Math.max(8, curb)));
    for (let k = 1; k <= stairs; k++) { h = top * k / stairs; flat(2); }
    flat(4); ramp(-1); flat(4); ramp(1); flat(2);
    const made = { tiles, length: tiles.length * T };
    if (cache.size > 40) cache.clear();
    cache.set(key, made); return made;
  }

  function heightAt(map, x) {
    const wrap = ((x % map.length) + map.length) % map.length, tile = Math.floor(wrap / T), [a, b] = map.tiles[Math.min(tile, map.tiles.length - 1)];
    return a + (b - a) * (wrap - tile * T) / T;
  }

  const runner = (snap) => ({ snap, x: 24, y: 80, vy: 0, ground: true, run: 0, face: 1, blocked: 0, air: 0, lands: 0, trail: [], dust: [], bend: 0, cam: 0, camY: 80, lift: 0 });

  function step(b, P, map, input, auto) {
    const was = b.ground, before = b.y, reach = b.snap ? P.snap : 0, climb = b.snap ? P.step : 0;
    let jump = input.jump;
    if (auto && b.blocked > 0.7) jump = true;
    if (jump && b.ground) { b.vy = 330; b.ground = false; b.blocked = 0; }
    const dx = input.dir * SPEED * STEP;
    if (dx) {
      const next = heightAt(map, b.x + dx), here = heightAt(map, b.x), wall = next - b.y, slope = Math.abs(dx) * 1.01;
      // A ramp rises no faster than 45 degrees, so anything higher than that is the face of a step.
      if (wall > slope + 0.01 && next - here > slope && !(b.ground && wall <= climb + slope)) { b.blocked += STEP; b.run = 0; }
      else { b.x += dx; b.blocked = 0; b.run += STEP * SPEED / 20; }
      b.face = input.dir;
    } else { b.run = 0; b.blocked = 0; }
    b.vy -= G * STEP;
    b.y += b.vy * STEP;
    const g = heightAt(map, b.x);
    if (b.vy <= 0 && (b.y <= g || (was && !jump && b.y - g <= reach))) {
      if (was && Math.abs(before - g) > 5) b.lift += before - g; // the picture eases over a step, the feet do not
      b.y = g; b.vy = 0; b.ground = true;
      if (b.air > 0.05) { b.lands++; b.bend = 1; U.fx.add(b.dust, b.x, 0, 7, { speed: 70, spread: 2.4, life: 0.45, color: '#fff3dc', r: 3, g: 120 }); b.dust.slice(-7).forEach((p) => { p.y = -g; }); }
      b.air = 0;
    } else { b.ground = false; b.air += STEP; if (b.y < g) b.y = g; }
    b.lift *= 0.82; b.bend = Math.max(0, b.bend - STEP * 6);
    const last = b.trail[b.trail.length - 1];
    if (!last || Math.abs(last.x - b.x) > 7 || Math.abs(last.y - b.y) > 7) { b.trail.push({ x: b.x, y: b.y, air: !b.ground }); if (b.trail.length > 70) b.trail.shift(); }
  }

  const papers = [['#f6d9b8', 0.12, 96, 26, 0.9], ['#efb89a', 0.25, 118, 20, 1.3], ['#d98f83', 0.45, 138, 15, 1.9]];
  function scene(ctx, S, P, b, h) {
    const map = track(P), ox = W * SEEN - b.cam, oy = BASE + (b.camY - 40) * 0.5;
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#fbeccb'); sky.addColorStop(1, '#f9d3ae'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, h);
    U.circle(ctx, 520, 66, 27, '#f4a261'); U.circle(ctx, 520, 66, 20, '#f7b97f');
    papers.forEach(([color, slow, y, tall, wave], k) => {
      for (const [shade, dy] of [['rgba(120,60,50,0.13)', -3], [color, 0]]) {
        ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= W; x += 16) { const u = (x + b.cam * slow) * 0.009 * wave; ctx.lineTo(x, y + dy + Math.sin(u + k * 2) * tall + Math.sin(u * 2.3) * tall * 0.3); }
        ctx.lineTo(W, h); ctx.fill();
      }
    });
    const from = Math.floor((b.cam - W * SEEN) / T) - 1, to = from + Math.ceil(W / T) + 3, n = map.tiles.length;
    const line = (dy) => { ctx.beginPath(); ctx.moveTo(from * T + ox, h + 20); for (let k = from; k <= to; k++) { const [a, z] = map.tiles[((k % n) + n) % n]; ctx.lineTo(k * T + ox, oy - a + dy); ctx.lineTo((k + 1) * T + ox, oy - z + dy); } ctx.lineTo((to + 1) * T + ox, h + 20); ctx.closePath(); };
    ctx.fillStyle = 'rgba(70,30,40,0.18)'; line(-4); ctx.fill();
    ctx.fillStyle = '#f7ead0'; line(0); ctx.fill();
    ctx.fillStyle = '#2f7f79'; line(5); ctx.fill();
    ctx.fillStyle = '#266a68'; line(24); ctx.fill();
    for (let k = from; k <= to; k++) {
      const [a, z] = map.tiles[((k % n) + n) % n], id = ((k % n) + n) % n;
      if (a !== z || id % 7 !== 3) continue;
      const x = k * T + 8 + ox, y = oy - a;
      ctx.fillStyle = '#b5543f'; ctx.fillRect(x - 1.5, y - 15, 3, 16); U.circle(ctx, x, y - 20, 9, '#e07a5f'); U.circle(ctx, x - 2, y - 22, 5, '#f0a07f');
    }
    for (const p of b.trail) { const x = p.x + ox; if (x > -5) U.circle(ctx, x, oy - p.y - 1, p.air ? 3.4 : 2.2, p.air ? '#d81e5b' : '#ffffff'); }
    const x = b.x + ox, y = oy - b.y;
    if (b.snap && P.snap > 0 && b.ground) { ctx.fillStyle = 'rgba(20,110,90,0.35)'; ctx.fillRect(x - 8, y, 16, P.snap); ctx.fillStyle = '#0d5c4a'; ctx.fillRect(x - 8, y + P.snap - 1, 16, 2); }
    for (const p of b.dust) { ctx.globalAlpha = p.life / p.max; U.circle(ctx, p.x + ox, p.y + oy - 2, p.r, p.color); } ctx.globalAlpha = 1;
    const squash = b.bend * 0.18 + (b.blocked > 0 ? Math.abs(Math.sin(b.blocked * 16)) * 0.06 : 0);
    U.hero(ctx, x, y - U.clamp(b.lift, -14, 14), { h: 46, color: b.snap ? '#74d6a0' : '#ff86b2', face: b.face, run: b.ground && b.run ? b.run : undefined, air: !b.ground, sx: 1 + squash, sy: 1 - squash });
    if (b.blocked > 0.1) U.tag(ctx, x + 12, y - 62, 'Blocked', C.bad);
  }

  define('slopes-and-stairs', {
    h: H,
    hint: 'Follow the dots: pink ones were left in the air. Above, the robot hops down each ramp and stops at the curb. Shorten the look down or the step height until the lower robot fails too.',
    play: { controls: 'left and right arrows, up to jump, or press a side', tap: 'steer' },
    params: [
      { k: 'snap', label: 'Look down', min: 0, max: 20, step: 1, v: 14, unit: ' px' },
      { k: 'step', label: 'Step up', min: 0, max: MAXSTEP, step: 2, v: 18, unit: ' px' },
      { k: 'curb', label: 'Curb height', min: 4, max: MAXSTEP, step: 2, v: 12, unit: ' px' },
      { k: 'steep', label: 'Ramp', type: 'select', options: ['14 degrees', '27 degrees', '45 degrees'], v: '27 degrees' },
    ],
    init: () => ({ left: 0, key: '', jump: false, pair: [runner(false), runner(true)] }),
    update(S, dt, P, I) {
      S.left = Math.min(S.left + dt, 0.1);
      const map = track(P), key = `${P.steep}|${P.curb}`;
      if (S.key !== key) { S.key = key; S.pair = [runner(false), runner(true)]; }
      let dir = 1;
      if (!I.auto) {
        dir = (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0);
        if (I.mouse.down) dir = I.mouse.x > W * SEEN + 20 ? 1 : I.mouse.x < W * SEEN - 20 ? -1 : 0;
        if (['ArrowUp', 'KeyW', 'Space'].some((k) => I.pressed.has(k))) S.jump = true;
      }
      while (S.left >= STEP) {
        S.left -= STEP;
        for (const b of S.pair) { step(b, P, map, { dir, jump: S.jump }, I.auto); b.cam = b.x; b.camY = U.lerp(b.camY, b.y, 0.06); }
        S.jump = false;
      }
      for (const b of S.pair) U.fx.step(b.dust, dt);
    },
    draw(ctx, S, P) {
      const [a, b] = S.pair, count = (r) => `${r.lands} ${r.lands === 1 ? 'landing' : 'landings'}`;
      U.lanes(ctx, H, [{ label: 'Gravity alone', good: false, verdict: count(a) }, { label: 'Look down, step up', good: true, verdict: count(b), verdictGood: b.lands < a.lands || a.lands === 0 }],
        (c, w, h, i) => scene(c, S, P, S.pair[i], h));
    },
  });
})();
