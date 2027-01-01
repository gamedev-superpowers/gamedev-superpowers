// The same little game on two televisions: the PC build as it was, and the ported build. Three things a console does to a game
// happen to both at once: the controller goes, the disk fills up, the machine sleeps. Each build answers with its own code.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const TV = { w: 290, h: 176, y: 24 }, X = [20, 330], GROUND = 132, GAP = 260;
  const KEYS = ['pad', 'disk', 'sleep'], NAMES = { pad: 'Controller', disk: 'Full disk', sleep: 'Sleep' };
  const SPOT = { pad: [118, 342], disk: [320, 342], sleep: [522, 342] };
  const SPEED = 92, LEAP = 215, FALL = 620;

  const game = () => ({ x: 60, y: 0, vy: 0, coins: 3, saved: 3, note: '', noteT: 0, dead: 0, pause: '', crash: 0, lights: {}, sparks: [] });
  // A spike stands in the middle of every stretch, a coin above its end, a save flag at its start.
  const spikeAt = (x) => Math.ceil((x - 150) / GAP) * GAP + 150;

  function say(g, note, t = 1.8) { g.note = note; g.noteT = t; }
  function die(g) { g.dead = 1.3; g.coins = g.saved; }

  function save(g, ported, S) {
    if (!S.out.disk) { g.saved = g.coins; say(g, 'Saved', 1); return; }
    if (ported) { say(g, 'Disk full. Old save kept', 2.4); g.lights.disk = 'good'; return; } // writes beside the old save, swaps only when it worked
    g.saved = 0; g.crash = 2.6; g.coins = 0; g.lights.disk = 'bad'; // the old file was already emptied when the write failed
  }

  // dt is what the build's own clock reports, so after a sleep the PC build gets the whole night in one step.
  function run(g, dt, ported, S) {
    g.noteT -= dt; if (g.crash > 0) { g.crash -= dt; if (g.crash <= 0) Object.assign(g, game(), { lights: g.lights, x: g.x, coins: 0, saved: 0 }); return; }
    if (g.dead > 0) { g.dead -= dt; if (g.dead <= 0) { g.x = spikeAt(g.x - 40) + 36; g.y = g.vy = 0; } return; }
    if (g.pause) return;
    const from = g.x, spike = spikeAt(g.x - 8), near = spike - g.x;
    if (!S.out.pad && g.y === 0 && near < 34 && near > 10) g.vy = LEAP;
    g.x += SPEED * dt; g.vy -= FALL * dt; g.y += g.vy * dt; if (g.y <= 0) { g.y = 0; g.vy = 0; }
    if (Math.abs(spike - g.x) < 11 && g.y < 16) { if (S.out.pad) g.lights.pad = 'bad'; die(g); return; }
    const coin = spike + 70; if (from < coin && g.x >= coin) g.coins++;
    const flag = Math.floor(g.x / GAP) * GAP; if (from < flag && g.x >= flag) save(g, ported, S);
  }

  function start(S, kind, P) {
    if (Object.values(S.out).some(Boolean)) return;
    S.out[kind] = P.length; S.press[kind] = 1;
    const fix = S.g[1], on = P.handle;
    if (kind === 'pad' && on) { fix.pause = 'Reconnect controller'; fix.lights.pad = 'good'; }
    if (kind === 'sleep' && on) { fix.pause = 'Paused'; fix.saved = fix.coins; } // told before the sleep, so it stops and saves
  }
  function finish(S, kind, P) {
    S.out[kind] = 0; const fix = S.g[1];
    if (kind === 'pad') fix.pause = '';
    if (kind !== 'sleep') return;
    const asleep = 8 * 3600; // one night in seconds
    S.g.forEach((g, i) => {
      if (i && P.handle) { g.pause = ''; g.lights.sleep = 'good'; say(g, 'Right where you were', 1.8); return; }
      g.pause = ''; g.y += (g.vy - FALL * asleep) * asleep; // one giant step goes through the floor
      if (g.y < -GROUND) { g.y = 0; g.vy = 0; g.lights.sleep = 'bad'; g.fell = 1.4; die(g); }
    });
  }

  // ---- drawing ----
  function round(ctx, x, y, w, h, r, fill) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }

  // turns around the middle of the body; the lean of U.hero would skew it
  function tumble(ctx, x, y, angle) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); U.hero(ctx, 0, 17, { h: 34, color: C.bad, hurt: true, air: true }); ctx.restore(); }

  let room = null;
  function paintRoom() {
    if (room) return room;
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; const c = room.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, 262); g.addColorStop(0, '#2b2350'); g.addColorStop(1, '#4a3a78'); c.fillStyle = g; c.fillRect(0, 0, W, 262);
    c.fillStyle = 'rgba(255,255,255,0.028)'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, 262);
    const f = c.createLinearGradient(0, 262, 0, H); f.addColorStop(0, '#8a4f4a'); f.addColorStop(1, '#5d3340'); c.fillStyle = f; c.fillRect(0, 262, W, H);
    c.fillStyle = 'rgba(0,0,0,0.14)'; for (const y of [276, 298, 328, 366]) c.fillRect(0, y, W, 1.5);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(320, 272, 320, 14, 0, 0, TAU); c.fill();
    round(c, 8, 222, 624, 46, 8, '#c98a5b'); round(c, 8, 222, 624, 9, [8, 8, 0, 0], '#e3a873');
    for (const x of X) { round(c, x + 60, 232, TV.w - 120, 24, 4, '#7c4d38'); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x + 115, 204, 60, 20); round(c, x + 90, 216, 110, 7, 3, '#15131f'); }
    c.fillStyle = '#e46a63'; c.beginPath(); c.ellipse(320, 350, 356, 64, 0, 0, TAU); c.fill();
    c.strokeStyle = '#f6c48a'; c.lineWidth = 3; c.setLineDash([10, 7]); c.beginPath(); c.ellipse(320, 350, 342, 56, 0, 0, TAU); c.stroke();
    return room;
  }

  function screen(ctx, g, i, S) {
    const w = TV.w - 16, h = TV.h - 16;
    if (S.out.sleep) { ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, w, h); U.text(ctx, 'z', w / 2 + Math.sin(S.t * 2) * 4, h / 2 + 4 - (S.t * 9 % 18), '#6b73a8', 22, 'center'); return; }
    if (g.crash > 0) {
      ctx.fillStyle = '#2f5fd0'; ctx.fillRect(0, 0, w, h); U.text(ctx, 'Save lost', w / 2, h / 2 + 8, '#fff', 24, 'center'); return;
    }
    const cam = g.x - 78;
    U.world(ctx, 0, 0, w, h, { theme: 'dawn', line: GROUND, camera: cam, ground: true });
    const sx = (x) => x - cam;
    for (let k = Math.floor(cam / GAP); k < cam / GAP + 2; k++) {
      U.prop(ctx, 'spikes', sx(k * GAP + 150), GROUND, 18, { color: '#e9e4f5' });
      if (k * GAP + 220 > g.x) U.prop(ctx, 'coin', sx(k * GAP + 220), GROUND - 14 - Math.sin(S.t * 4) * 2, 18);
      U.prop(ctx, 'flag', sx(k * GAP), GROUND, 38, { color: g.x > k * GAP ? C.good : C.yellow });
    }
    if (g.dead > 0) {
      const u = 1.3 - g.dead;
      if (g.fell > 0) { round(ctx, 60, GROUND - 3, 38, 40, 4, '#171022'); tumble(ctx, 78, GROUND + 4 + u * 40, u * 2.5); }
      else tumble(ctx, 78 - u * 30, GROUND - 12 - Math.sin(Math.min(1, u * 1.6) * Math.PI) * 26, -Math.min(1, u * 1.6) * Math.PI / 2);
    } else U.hero(ctx, 78, GROUND - g.y, { h: 34, color: i ? C.teal : C.accent, run: g.pause ? 0 : g.x * 0.13, air: g.y > 1 });
    U.prop(ctx, 'coin', 18, 26, 17); U.text(ctx, String(g.coins), 32, 23, '#fff', 16);
    const note = g.pause || (g.dead > 0 ? (g.fell > 0 ? 'Fell through the floor' : 'Nobody paused it') : g.noteT > 0 ? g.note : '');
    if (g.pause) { ctx.fillStyle = 'rgba(20,16,44,0.55)'; ctx.fillRect(0, 0, w, h); }
    if (note) {
      ctx.font = U.font(15, 700); const tw = ctx.measureText(note).width + 26, bad = g.dead > 0;
      round(ctx, w / 2 - tw / 2, 36, tw, 30, 8, bad ? '#b02f4e' : '#1d1838'); U.text(ctx, note, w / 2, 56, '#fff', 14, 'center');
    }
  }

  function tv(ctx, i, S, P) {
    const x = X[i], g = S.g[i];
    round(ctx, x, TV.y, TV.w, TV.h + 10, 10, '#15131f'); round(ctx, x + 2, TV.y + 1, TV.w - 4, 3, 2, 'rgba(255,255,255,0.22)');
    ctx.save(); ctx.translate(x + 8, TV.y + 8); ctx.beginPath(); ctx.roundRect(0, 0, TV.w - 16, TV.h - 16, 5); ctx.clip();
    screen(ctx, g, i, S);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.moveTo(150, 0); ctx.lineTo(230, 0); ctx.lineTo(120, 200); ctx.lineTo(40, 200); ctx.fill();
    ctx.restore();
    // the console, with one lamp for every kind of trouble it has been through
    const cx = x + TV.w / 2; round(ctx, x + 72, 230, TV.w - 144, 26, 6, i ? '#eef0f6' : '#d6d3e0');
    KEYS.forEach((k, n) => {
      const on = g.lights[k], lx = cx - 42 + n * 42, color = on ? (on === 'good' ? '#1fa971' : '#dd3b62') : '#a9a5ba';
      if (on) { ctx.globalAlpha = 0.25; U.circle(ctx, lx, 243, 13, color); ctx.globalAlpha = 1; }
      U.circle(ctx, lx, 243, 9, color); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
      if (on === 'good') { ctx.moveTo(lx - 4, 243); ctx.lineTo(lx - 1, 246.5); ctx.lineTo(lx + 4.5, 239.5); } else if (on) { ctx.moveTo(lx - 3.5, 239.5); ctx.lineTo(lx + 3.5, 246.5); ctx.moveTo(lx + 3.5, 239.5); ctx.lineTo(lx - 3.5, 246.5); }
      ctx.stroke();
    });
    U.text(ctx, i ? 'Ported build' : 'PC build', cx, 17, i && P.handle ? '#a9f0cf' : '#ffc2cf', 14, 'center');
  }

  function thing(ctx, kind, S) {
    const [x, y] = SPOT[kind], on = S.out[kind] > 0, push = S.press[kind];
    ctx.save(); ctx.translate(x, y - Math.sin(push * Math.PI) * 7);
    ctx.fillStyle = 'rgba(60,10,30,0.28)'; ctx.beginPath(); ctx.ellipse(0, 20 + Math.sin(push * Math.PI) * 7, kind === 'sleep' ? 28 : 46, 8, 0, 0, TAU); ctx.fill();
    if (kind === 'pad') {
      const pull = S.cable;
      ctx.strokeStyle = '#2a2440'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.bezierCurveTo(4, -40, 30, -34, 46, -52 + pull * 16); ctx.stroke();
      ctx.save(); ctx.translate(48, -56 + pull * 18); ctx.rotate(0.3 + pull * 0.9); round(ctx, -5, -9, 10, 14, 2, pull > 0.5 ? '#ffd35c' : '#2a2440'); ctx.fillStyle = '#eee'; ctx.fillRect(-3, -15, 2, 6); ctx.fillRect(1, -15, 2, 6); ctx.restore();
      ctx.fillStyle = '#4b4275'; ctx.beginPath(); ctx.moveTo(-26, -18); ctx.lineTo(26, -18); ctx.quadraticCurveTo(46, -16, 46, 14); ctx.quadraticCurveTo(40, 28, 26, 8); ctx.lineTo(-26, 8); ctx.quadraticCurveTo(-40, 28, -46, 14); ctx.quadraticCurveTo(-46, -16, -26, -18); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(-26, -18, 52, 3); ctx.fillStyle = '#eee8ff'; ctx.fillRect(-31, -6, 14, 5); ctx.fillRect(-26.5, -10.5, 5, 14);
      for (const [a, b, c] of [[22, -9, '#ffd35c'], [22, 3, '#74d6a0'], [16, -3, '#8fc1e8'], [28, -3, '#ff86b2']]) U.circle(ctx, a, b, 3.2, c);
    } else if (kind === 'disk') {
      round(ctx, -42, -22, 84, 42, 7, '#e9e6f2'); round(ctx, -35, -14, 70, 18, 4, '#3a3358');
      round(ctx, -33, -12, 66 * S.fill, 14, 3, S.fill > 0.9 ? '#ff5f7e' : '#5fd0a8'); ctx.fillStyle = '#b9b3cc'; ctx.fillRect(-35, 10, 30, 4); U.circle(ctx, 32, 12, 3, on ? '#ff5f7e' : '#5fd0a8');
    } else {
      U.circle(ctx, 0, -1, 24, on ? '#8f9bff' : '#4b4275'); ctx.fillStyle = on ? '#fff' : '#ffe28a'; ctx.beginPath(); ctx.arc(-1, -1, 13, 0.6, 5.0); ctx.arc(5, -5, 11, 4.3, 1.1, true); ctx.fill();
    }
    ctx.restore();
    U.text(ctx, NAMES[kind], x, y + 43, on ? '#fff3b8' : '#fff', 14, 'center');
  }

  define('console-porting', {
    h: H,
    hint: 'Tap the controller, the disk or the moon, and watch both televisions. The lamps keep what each build did. Then switch off Handle it.',
    tip: 'Tap the controller, the disk or the moon',
    fidelity: 'model', modelNote: 'Three public examples of what a console can do to a game. The real requirements are longer and differ for each console.',
    params: [
      { k: 'handle', label: 'Ported build handles it', type: 'bool', v: true },
      { k: 'length', label: 'Trouble lasts', min: 1, max: 5, step: 0.5, v: 2, unit: 's' },
    ],
    init: () => ({ t: 0, g: [game(), game()], out: { pad: 0, disk: 0, sleep: 0 }, press: { pad: 0, disk: 0, sleep: 0 }, cable: 0, fill: 0.55, next: 0.5, turn: 0, handled: true }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse, hit = m.clicked && m.y > 268 ? KEYS.find((k) => Math.abs(m.x - SPOT[k][0]) < 76) : null;
      const key = KEYS[['Digit1', 'Digit2', 'Digit3'].findIndex((k) => I.pressed.has(k))];
      if (S.handled !== P.handle) { S.handled = P.handle; S.g[1].lights = {}; S.g[1].pause = ''; }
      if (hit || key) { start(S, hit || key, P); S.next = P.length + 4; }
      if (I.auto && (S.next -= dt) <= 0) {
        if (S.turn === 3) { S.turn = 0; S.g.forEach((g) => (g.lights = {})); }
        start(S, KEYS[S.turn++], P); S.next = P.length + 2.6;
      }
      S.g.forEach((g, i) => { g.fell = g.dead > 0 ? g.fell : 0; if (!S.out.sleep) run(g, dt, i === 1 && P.handle, S); });
      // nobody waits for the next flag to learn what a full disk does
      if (S.out.disk && S.out.disk < P.length - 0.5 && S.tried !== S.out) { S.tried = S.out; S.g.forEach((g, i) => { if (!(g.crash > 0) && !(g.dead > 0)) save(g, i === 1 && P.handle, S); }); }
      for (const k of KEYS) { S.press[k] = Math.max(0, S.press[k] - dt * 2.5); if (S.out[k] > 0 && (S.out[k] -= dt) <= 0) { finish(S, k, P); S.tried = null; } }
      S.cable += ((S.out.pad ? 1 : 0) - S.cable) * Math.min(1, dt * 12); S.fill += ((S.out.disk ? 1 : 0.55) - S.fill) * Math.min(1, dt * 9);
    },
    draw(ctx, S, P) {
      ctx.drawImage(paintRoom(), 0, 0, W, H);
      tv(ctx, 0, S, P); tv(ctx, 1, S, P);
      for (const k of KEYS) thing(ctx, k, S);
    },
  });
})();
