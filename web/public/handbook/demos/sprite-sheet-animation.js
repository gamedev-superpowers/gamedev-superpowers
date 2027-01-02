// Sprite sheet animation: a thief runs over the roofs. One runner takes the next drawing at every refresh of the screen, the other asks a clock.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P;
  const N = 8, SW = 40, SH = 36, LW = 132, LH = 52, K = 3, VIEW = LW * K, SHEET = 640 - VIEW;
  const RAMPS = { suit: P.hexes(['#171a38', '#26305c', '#3a4f86', '#5f82b0', '#a4c8d8']), skin: P.hexes(['#6a3344', '#a85a4e', '#e0936a', '#f8c795', '#ffe8c4']), scarf: P.hexes(['#6a1838', '#b02a3e', '#ec4f41', '#ff8a5a', '#ffc58c']), sack: P.hexes(['#4a3038', '#7c5544', '#b58a5a', '#dcbc80', '#f6e6b4']), ink: P.hexes(['#12132a', '#ffffff']) };
  // A run in eight drawings: contact, down, push and flight for one foot, then the same for the other.
  function pose(k) {
    const a = (k / N) * Math.PI * 2, bob = Math.abs(Math.cos(a)) * 2.4, hip = [18, 22.5 - bob + 1], neck = [21.5, 12 - bob + 1], parts = [];
    const leg = (p, far) => { const swing = Math.sin(a + p), lift = Math.max(0, Math.cos(a + p)), t = swing * 0.95 + 0.12, knee = [hip[0] + Math.sin(t) * 6.2, hip[1] + Math.cos(t) * 6.2], s = t - 0.35 - lift * 1.5 - Math.max(0, -swing) * 0.5, foot = [knee[0] + Math.sin(s) * 6.4, Math.min(33.6, knee[1] + Math.cos(s) * 6.4)], dim = far ? 0.26 : 0; return [P.limb('suit', ...hip, 2.7, ...knee, 2.1, { dim }), P.limb('suit', ...knee, 2.1, ...foot, 1.5, { dim }), P.limb('scarf', ...foot, 1.5, foot[0] + 2.6 * Math.cos(s * 0.5), foot[1] + 0.5 - 2.2 * Math.sin(s * 0.5), 1.3, { dim })]; };
    const hand = (p, far) => { const t = Math.sin(a + p) * 1.05, el = [neck[0] - 0.5 + Math.sin(t) * 5, neck[1] + 3 + Math.cos(t) * 5], u = t + 1.35, dim = far ? 0.26 : 0; return [P.limb('suit', neck[0] - 0.5, neck[1] + 2.5, 1.9, ...el, 1.6, { dim }), P.limb('skin', ...el, 1.4, el[0] + Math.sin(u) * 4.4, el[1] + Math.cos(u) * 4.4, 1.5, { dim })]; };
    parts.push(...hand(0, true), ...leg(Math.PI, true)); const flap = (q) => Math.sin(a * 2 + q) * 1.4; for (let q = 0; q < 5; q++) parts.push(P.limb('scarf', neck[0] - 1 - q * 2.8, neck[1] + 0.6 + flap(q * 0.9) * (q / 4), 2 - q * 0.22, neck[0] - 3.8 - q * 2.8, neck[1] + 0.8 + flap((q + 1) * 0.9) * ((q + 1) / 4), 1.8 - q * 0.22));
    parts.push(P.ball('sack', hip[0] - 4.2, hip[1] - 7.5, 5.2, 5.6), ...leg(0, false), P.limb('suit', ...hip, 3, neck[0] - 0.6, neck[1] + 3, 3.3), P.limb('sack', neck[0] + 1.4, neck[1] + 2.4, 0.8, hip[0] - 1.5, hip[1] - 3, 0.8, { level: 1 }), P.ball('skin', neck[0] + 1.6, neck[1] - 3.8, 4.6, 4.7), P.plate('suit', [[neck[0] - 4, neck[1] - 4.2], [neck[0] - 2, neck[1] - 9], [neck[0] + 5, neck[1] - 9], [neck[0] + 7, neck[1] - 5.2]], [-0.3, -0.5, 1]), P.limb('ink', neck[0] - 1.5, neck[1] - 3.9, 1.2, neck[0] + 5.6, neck[1] - 3.9, 1.1, { level: 0 }), P.dots('ink', Math.round(neck[0] + 3.5), Math.round(neck[1] - 5), ['1', '1']), P.limb('scarf', neck[0] - 1.5, neck[1] + 0.9, 1.7, neck[0] + 2.8, neck[1] + 0.9, 1.6), ...hand(Math.PI, false));
    const s = P.sculpt(SW, SH, parts); return P.paint(s, P.steps(s, { light: [-0.45, -0.75, 0.5], wrap: 0.3, rim: 'all' }), RAMPS);
  }
  const SKY = P.hexes(['#1c1f4a', '#2b2f66', '#454585', '#6d5f9f', '#a07fb0']), TOWN = P.hexes(['#23234e', '#33306a']), ROOF = P.hexes(['#1b1838', '#4a2c52', '#7e3f5c', '#b55c5f', '#e69069']);
  function town() { // two layers: the far houses, and the roof the thief runs on. Both repeat.
    const far = A.surface(132, LH), f = far.getContext('2d'), roof = A.surface(96, 14), r = roof.getContext('2d'), dot = (c, x, y, w, h, col) => { c.fillStyle = `rgb(${col})`; c.fillRect(x, y, w, h); };
    [[0, 22, 20], [18, 14, 15], [31, 28, 22], [52, 18, 14], [64, 25, 24], [86, 12, 14], [99, 24, 18], [116, 18, 17]].forEach(([x, t, w], k) => { dot(f, x, t, w, LH, TOWN[k % 2]); for (let j = 0; j < w / 2; j++) dot(f, x + j, t - Math.round(j * 0.7), w - j * 2, 1, TOWN[k % 2]); for (let j = 0; j < 9; j++) if (A.hash(k, j, 2) > 0.52) dot(f, x + 3 + (j % 3) * 5, t + 4 + Math.floor(j / 3) * 7, 2, 3, [255, 205, 110]); });
    for (let y = 0; y < 14; y++) for (let x = 0; x < 96; x++) { const row = Math.floor(y / 4), u = (x + (row % 2) * 4) % 8, v = y % 4; dot(r, x, y, 1, 1, y === 0 ? ROOF[4] : v === 3 && u > 1 && u < 6 ? ROOF[0] : u === 0 || (v === 3) ? ROOF[1] : u < 3 && v < 2 ? ROOF[3] : ROOF[2]); }
    return { far, roof };
  }
  let sheet, back;
  define('sprite-sheet-animation', {
    h: 2 * (40 + LH * K), fidelity: 'live-sim', tip: 'Click a drawing in the lower sheet to hold it',
    hint: 'Choose another screen. The upper thief changes speed, because every refresh shows the next drawing. Then lower the rate and find where the run breaks into single pictures. Click a drawing in the lower sheet to study its pose.',
    params: [{ k: 'render', label: 'Screen', type: 'select', options: ['30 Hz', '60 Hz', '144 Hz'], v: '60 Hz' }, { k: 'fps', label: 'Drawings per second', min: 2, max: 24, step: 1, v: 12 }, { k: 'onion', label: 'Show the previous drawing', type: 'bool', v: false }],
    init: () => ({ t: 0, count: 0, late: 0, road: [0, 0], pin: null, pads: [A.surface(LW, LH), A.surface(LW, LH)] }),
    update(S, dt, Q, I) {
      const hz = parseInt(Q.render, 10), ground = (rate) => (rate / 12) * 48; S.t += dt; S.late += dt; while (S.late >= 1 / hz) { S.late -= 1 / hz; S.count++; }
      S.road[0] += ground(hz) * dt; S.road[1] += ground(Q.fps) * dt; // the roof moves as far as the feet do
      if (I.auto) S.pin = null; if (I.mouse.clicked) { const y = I.mouse.y - (40 + LH * K) - 40, c = Math.floor((I.mouse.x - 6) / 58), r = Math.floor(y / 62), k = r * 4 + c; S.pin = c >= 0 && c < 4 && r >= 0 && r < 2 && S.pin !== k ? k : null; }
    },
    draw(ctx, S, Q, _, h) {
      sheet ||= Array.from({ length: N }, (_v, k) => pose(k)); back ||= town();
      const hz = parseInt(Q.render, 10), times = hz / Q.fps, close = Math.abs(times - 1) < 0.15, now = [S.count % N, S.pin ?? Math.floor(S.t * Q.fps) % N];
      U.clear(ctx, h);
      U.lanes(ctx, h, [
        { label: 'next drawing at every refresh', good: close, verdict: close ? 'right, on this screen only' : `${times.toFixed(times < 10 ? 1 : 0)}× too fast at ${hz} Hz`, caption: 'a faster monitor makes a faster thief' },
        { label: 'drawing chosen by a clock', good: true, verdict: S.pin != null ? `holding drawing ${S.pin + 1}` : `${Q.fps} drawings per second on any screen`, caption: Q.fps < 7 ? 'correct timing, but too few drawings to read as a run' : 'the same run everywhere' },
      ], (c, w, _h, i) => {
        const k = now[i], top = 28, g = S.pads[i].getContext('2d'), road = S.road[i], floor = LH - 11;
        c.fillStyle = C.bg2; c.fillRect(0, top, SHEET, LH * K); for (let j = 0; j < N; j++) { const x = 6 + (j % 4) * 58, y = top + 14 + Math.floor(j / 4) * 66; c.fillStyle = j === k ? '#3a4674' : '#23262b'; c.fillRect(x, y, 56, 60); c.globalAlpha = j === k ? 1 : 0.5; P.blit(c, sheet[j], x - 2, y + 3, 60); c.globalAlpha = 1; if (j === k) { c.strokeStyle = i || close ? C.good : C.bad; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, 54, 58); } }
        for (let y = 0; y < LH; y++) { const band = Math.min(4, Math.floor(y / 9)); g.fillStyle = `rgb(${SKY[band]})`; g.fillRect(0, y, LW, 1); if (y % 9 === 8 && band < 4) { g.fillStyle = `rgb(${SKY[band + 1]})`; for (let x = 0; x < LW; x += 2) g.fillRect(x, y, 1, 1); } }
        g.fillStyle = '#ffe9b0'; for (let y = -7; y <= 7; y++) { const half = Math.round(Math.sqrt(52 - y * y)); g.fillRect(108 - half, 13 + y, half * 2, 1); } g.fillStyle = '#f2c98c'; g.fillRect(104, 10, 3, 2); g.fillRect(109, 15, 4, 3); g.fillRect(110, 8, 2, 2);
        const at = (cv, speed, y) => { const o = -(Math.floor(road * speed) % cv.width); for (let x = o; x < LW; x += cv.width) g.drawImage(cv, x, y); }; at(back.far, 0.25, 0); at(back.roof, 1, floor);
        if (Q.onion) { g.globalAlpha = 0.35; g.drawImage(sheet[(k + N - 1) % N], 46, floor - 34); g.globalAlpha = 1; } g.drawImage(sheet[k], 46, floor - 34); P.blit(c, S.pads[i], SHEET, top, VIEW);
      });
    },
  });
})();
