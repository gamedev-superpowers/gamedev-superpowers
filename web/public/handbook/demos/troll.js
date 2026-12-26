// needs: glow
// Testers inside the team: a talk with a troll, built in four stages from a pencil sketch to the finished scene. A frog
// tries to break it. The flaws are in the plan from the first day, so the only question is how much was already built on
// top of them when somebody asked.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, MONO, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT } = Glow;
  const W = U.W, VIEW = 408, PANEL = 192, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const pop = (x) => { const u = clamp(x, 0, 1); return 1 - Math.cos(u * Math.PI * 2.2) * (1 - u) ** 2; };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the feature and its flaws
  const STAGES = ['Idea', 'Words', 'Voice', 'Finished'];
  const WORK = [['script', 'Script', 1], ['quest', 'Quest logic', 1], ['voice', 'Recording', 2], ['acting', 'Acting', 3], ['subs', 'Translation', 3]]; // the stage that makes each piece
  // Each flaw names the pieces that must change if they exist already.
  const ACTS = {
    walk: { name: 'Walk away', ask: 'What if I walk away?', note: 'player leaves: needs a goodbye', redo: ['script', 'quest', 'voice', 'acting', 'subs'], broken: 'It talks to nobody, and the quest hangs for ever.', fixed: '“Hey! I was talking.”' },
    jump: { name: 'Jump on head', ask: 'What if I jump on you?', note: 'frog on head: shake it off', redo: ['quest', 'acting'], broken: 'Nobody planned for a frog up there.', fixed: 'It shakes you off, as planned.' },
    twice: { name: 'Ask twice', ask: 'What if I ask you twice?', note: 'asked twice: nod, once only', redo: ['quest'], broken: 'Two questions, two trolls.', fixed: 'It nods. Still one troll.' },
  };
  const LINE = 'Nobody crosses. Not without a fish.';
  const BUILD = ['Write the words', 'Record the voice', 'Finish the scene', 'Start over'];

  // ---------------------------------------------------------------- shapes
  const P = Object.fromEntries(Object.entries({
    skin: '#7f97a8', skin2: '#5f7688', belly: '#b9c4b8', nose: '#d98a6a', moss: '#6f9a3e', moss2: '#8fb84f', tusk: '#fff3d6', dark: '#1b1a22', claw: '#4a4a52', hair: '#4f7a3a', cap: '#e2563f', dot: '#fff4e0', stem: '#f1e2c4', cloth: '#7a4a34', white: '#fffaf0',
    frog: '#7ccf4a', frog2: '#d6f2a0', hat: '#ffc62e', hat2: '#e8a010', stone: '#a79f94', stone2: '#8a8279', stone3: '#c0b7a8', grass: '#6da544', grass2: '#8dc153', earth: '#7b5a41', earth2: '#5f4432', wood: '#96643a', wood2: '#6e4527', iron: '#3a3d46', leaf: '#4f8a3e', leaf2: '#77ab45', leaf3: '#d99a3a', trunk: '#5d4431', lamp: '#ffc867', fish: '#6fb7d6',
  }).map(([k, v]) => [k, light(v)]));
  // An egg with bumps. tint may depend on the height, from -1 to 1.
  function lump(s, x, y, z, [a, b, c], tint, { n = 16, bump = 0, seed = 1 } = {}) {
    const m = Math.ceil(n * 0.6), at = (i, j) => { const p = -Math.PI / 2 + i / m * Math.PI, q = (j % n) / n * TAU, d = [Math.cos(p) * Math.cos(q), Math.sin(p), Math.cos(p) * Math.sin(q)], r = 1 + bump * (U.vnoise(d[0] * 2.3 + 9 + seed, d[1] * 2.3 + d[2] * 1.7 + 9, seed) - 0.5) * 2; return [d, r]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) for (const three of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) for (const v of three) { const [d, r] = at(...v), l = Math.hypot(d[0] / a, d[1] / b, d[2] / c); s.push([x + d[0] * a * r, y + d[1] * b * r, z + d[2] * c * r], [d[0] / a / l, d[1] / b / l, d[2] / c / l], typeof tint === 'function' ? tint(d[1], d) : tint, 0); }
    return s;
  }
  // A round limb through points [x, y, z, radius]: a smooth curve, with a ball at each end.
  function limb(s, points, tint, n = 12) {
    const last = points.length - 1, steps = last * 7, at = (k, e) => points[clamp(k, 0, last)][e], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const spot = (w) => { const k = Math.min(last - 1, Math.floor(w)), u = w - k; return [0, 1, 2].map((e) => { const [p, q, r, v] = [at(k - 1, e), at(k, e), at(k + 1, e), at(k + 2, e)]; return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - v + u * (3 * (q - r) + v - p))); }); };
    let side = null; const rings = Array.from({ length: steps + 1 }, (_, j) => {
      const w = j / steps * last, k = Math.min(last - 1, Math.floor(w)), r = lerp(at(k, 3), at(k + 1, 3), w - k), c = spot(w), before = spot(Math.max(0, w - 0.02)), along = unit(spot(Math.min(last, w + 0.02)).map((v, e) => v - before[e])); side = unit(cross(cross(along, side || (Math.abs(along[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0])), along)); const up = cross(along, side);
      return Array.from({ length: n + 1 }, (_, i) => { const q = i / n * TAU, d = side.map((v, e) => v * Math.cos(q) + up[e] * Math.sin(q)); return [d.map((v, e) => c[e] + v * r), d]; });
    });
    for (let j = 0; j < steps; j++) for (let i = 0; i < n; i++) for (const three of [[[j, i], [j + 1, i + 1], [j + 1, i]], [[j, i], [j, i + 1], [j + 1, i + 1]]]) for (const [p, q] of three) s.push(rings[p][q][0], rings[p][q][1], typeof tint === 'function' ? tint(0) : tint, 0);
    for (const e of [points[0], points[points.length - 1]]) lump(s, e[0], e[1], e[2], [e[3], e[3], e[3]], tint, { n }); return s;
  }
  const mushroom = (s, x, y, z, r) => { s.turned([[r * 0.28, y], [r * 0.22, y + r * 1.1]], 8, P.stem, { x, z }); s.turned([[r, y + r * 0.95], [r * 0.95, y + r * 1.25], [r * 0.6, y + r * 1.65], [0, y + r * 1.8]], 14, P.cap, { x, z }); for (let k = 0; k < 5; k++) { const a = k * 1.3; lump(s, x + Math.cos(a) * r * 0.62, y + r * 1.5, z + Math.sin(a) * r * 0.62, [r * 0.16, r * 0.1, r * 0.16], P.dot, { n: 7 }); } };
  // The troll sits and looks to the left, toward -x and a little at the camera.
  function trollParts() {
    const body = new Glow.Solid(), hide = (h, d) => (d[2] * 0.5 + d[0] * -0.1 > 0.12 && h < 0.45 ? P.belly : h > 0.5 ? P.moss : P.skin);
    lump(body, 0, 0.95, 0, [1.08, 1.05, 0.9], hide, { n: 34, bump: 0.05 }); for (let k = 0; k < 46; k++) { const a = U.hash(k, 1) * TAU, h = 0.55 + U.hash(k, 2) * 0.42, r = Math.sqrt(Math.max(0, 1 - h * h)); if (Math.sin(a) > 0.55 && h < 0.8) continue; lump(body, Math.cos(a) * r * 1.05, 0.95 + h * 1.02, Math.sin(a) * r * 0.88, [0.19, 0.12, 0.17], k % 2 ? P.moss : P.moss2, { n: 7 }); }
    for (const z of [0.5, -0.5]) { limb(body, [[-0.35, 0.42, z, 0.36], [-0.92, 0.58, z * 1.15, 0.3], [-1.02, 0.16, z * 1.2, 0.2]], P.skin); lump(body, -1.18, 0.13, z * 1.2, [0.34, 0.16, 0.24], P.skin2, { n: 14 }); for (const c of [-0.13, 0, 0.13]) lump(body, -1.48, 0.1, z * 1.2 + c, [0.08, 0.07, 0.06], P.claw, { n: 7 }); }
    mushroom(body, 0.55, 1.72, 0.2, 0.2); mushroom(body, 0.8, 1.48, -0.18, 0.14); mushroom(body, 0.72, 1.45, 0.45, 0.11); lump(body, -0.05, 0.42, 0.05, [1.0, 0.3, 0.86], P.cloth, { n: 26, bump: 0.05 });
    const head = new Glow.Solid(); lump(head, 0, 0.4, 0, [0.72, 0.62, 0.74], (h) => (h > 0.66 ? P.moss : P.skin), { n: 30, bump: 0.04 }); lump(head, -0.52, 0.62, 0, [0.24, 0.15, 0.58], P.skin2, { n: 18 }); lump(head, -0.86, 0.36, 0.02, [0.36, 0.27, 0.25], P.nose, { n: 18, bump: 0.05 }); lump(head, -0.42, 0.16, 0, [0.42, 0.22, 0.56], P.skin, { n: 20 });
    for (const z of [1, -1]) { limb(head, [[0.05, 0.5, z * 0.68, 0.16], [0.16, 0.66, z * 1.06, 0.13], [0.22, 0.88, z * 1.32, 0.04]], P.skin2, 9); limb(head, [[-0.05, 0.9, z * 0.36, 0.1], [-0.02, 1.12, z * 0.48, 0.075], [-0.1, 1.3, z * 0.5, 0.025]], P.tusk, 8); } for (let k = 0; k < 24; k++) { const a = U.hash(k, 6) * TAU, r = U.hash(k, 7) * 0.42; lump(head, Math.cos(a) * r + 0.05, 0.96 + 0.05 * U.hash(k, 8) - r * 0.3, Math.sin(a) * r, [0.15, 0.1, 0.14], k % 2 ? P.moss2 : P.moss, { n: 7 }); }
    const jaw = new Glow.Solid(); lump(jaw, -0.40, -0.04, 0, [0.46, 0.2, 0.52], P.skin2, { n: 20 }); lump(jaw, -0.46, 0.09, 0, [0.38, 0.06, 0.44], P.dark, { n: 16 }); for (const z of [0.3, -0.3]) limb(jaw, [[-0.70, 0.06, z, 0.075], [-0.76, 0.22, z * 1.08, 0.055], [-0.74, 0.34, z * 1.1, 0.015]], P.tusk, 8);
    const eye = new Glow.Solid(); lump(eye, 0, 0, 0, [0.15, 0.15, 0.15], P.white, { n: 18 }); const pupil = new Glow.Solid(); lump(pupil, -0.105, 0, 0, [0.055, 0.068, 0.062], P.dark, { n: 12 }); lump(pupil, -0.155, 0.03, 0.028, [0.012, 0.018, 0.018], P.white, { n: 7 }); const lid = new Glow.Solid(); lid.turned(Array.from({ length: 6 }, (_, k) => { const a = k / 5 * Math.PI / 2; return [Math.cos(a) * 0.165, Math.sin(a) * 0.17]; }), 16, P.skin2);
    const arm = new Glow.Solid(); limb(arm, [[0, 0, 0, 0.27], [-0.16, -0.62, 0.05, 0.2], [-0.52, -1.0, 0.03, 0.2]], P.skin, 11); lump(arm, -0.72, -1.05, 0.03, [0.27, 0.19, 0.23], P.skin2, { n: 13 }); for (const c of [-0.15, 0, 0.15]) limb(arm, [[-0.88, -1.02, 0.03 + c, 0.09], [-1.03, -1.12, 0.03 + c, 0.075]], P.skin2, 8); for (let k = 0; k < 8; k++) lump(arm, U.hash(k, 3) * 0.2 - 0.05, 0.16 - k * 0.03, U.hash(k, 4) * 0.3 - 0.15, [0.14, 0.09, 0.13], k % 2 ? P.moss : P.moss2, { n: 7 });
    const straight = new Glow.Solid(); limb(straight, [[0, 0, 0, 0.27], [0, 0, 0.85, 0.2], [0, 0, 1.35, 0.19]], P.skin, 11); lump(straight, 0, 0, 1.6, [0.21, 0.16, 0.27], P.skin2, { n: 13 }); for (const c of [-0.13, 0, 0.13]) limb(straight, [[c, 0, 1.76, 0.085], [c * 1.15, 0, 1.96, 0.07]], P.skin2, 8);
    return { body, head, jaw, eye, pupil, lid, arm, straight };
  }
  function trollBoxes() { const body = new Glow.Solid().box(0, 0.95, 0, 1.9, 1.9, 1.5, P.skin, { bevel: 0 }).box(-1.0, 0.2, 0.5, 0.9, 0.4, 0.4, P.skin, { bevel: 0 }).box(-1.0, 0.2, -0.5, 0.9, 0.4, 0.4, P.skin, { bevel: 0 }), head = new Glow.Solid().box(0, 0.42, 0, 1.2, 1.0, 1.2, P.skin, { bevel: 0 }).box(-0.78, 0.36, 0, 0.42, 0.36, 0.36, P.skin, { bevel: 0 }), jaw = new Glow.Solid().box(-0.35, -0.12, 0, 0.8, 0.16, 1.0, P.skin, { bevel: 0 }), arm = new Glow.Solid().box(-0.3, -0.5, 0, 0.36, 1.2, 0.36, P.skin, { bevel: 0 }), straight = new Glow.Solid().box(0, 0, 0.95, 0.36, 0.36, 1.9, P.skin, { bevel: 0 }); return { body, head, jaw, arm, straight }; }
  function frogParts() {
    const body = new Glow.Solid(); lump(body, 0, 0.27, 0, [0.31, 0.26, 0.29], (h, d) => (d[0] > 0.35 && h < 0.15 ? P.frog2 : P.frog), { n: 22 }); lump(body, 0.08, 0.46, 0, [0.28, 0.19, 0.30], (h, d) => (d[0] > 0.2 && h < -0.35 ? P.frog2 : P.frog), { n: 20 });
    for (const z of [1, -1]) { lump(body, 0.08, 0.63, z * 0.15, [0.105, 0.105, 0.1], P.frog, { n: 12 }); lump(body, 0.13, 0.645, z * 0.16, [0.085, 0.085, 0.082], P.white, { n: 12 }); lump(body, 0.195, 0.65, z * 0.165, [0.035, 0.05, 0.042], P.dark, { n: 9 }); lump(body, 0.17, 0.09, z * 0.26, [0.15, 0.05, 0.09], P.frog, { n: 10 }); limb(body, [[0.16, 0.3, z * 0.24, 0.06], [0.24, 0.12, z * 0.27, 0.05]], P.frog, 7); }
    lump(body, 0.325, 0.41, 0, [0.03, 0.014, 0.15], P.dark, { n: 10 });
    const leg = new Glow.Solid(); limb(leg, [[0, 0, 0, 0.13], [0.2, 0.08, 0.03, 0.09], [-0.02, -0.12, 0.05, 0.055]], P.frog, 8); lump(leg, 0.06, -0.15, 0.06, [0.17, 0.035, 0.09], P.frog, { n: 9 });
    const hat = new Glow.Solid(); hat.turned([[0.29, 0.66], [0.29, 0.685], [0.215, 0.70], [0.205, 0.79], [0.14, 0.87], [0, 0.90]], 20, [P.hat2, P.hat, P.hat, P.hat, P.hat], { x: -0.05 }); hat.box(-0.05, 0.87, 0, 0.36, 0.05, 0.06, P.hat2, { bevel: 0.015 });
    return { body, leg, hat };
  }
  function bridge(detail) {
    const s = new Glow.Solid(), random = U.rng(6);
    if (!detail) { s.box(0, -0.25, 0, 13, 0.5, 2.7, P.stone, { bevel: 0 }).box(-5.5, -2.8, 0, 3.6, 5.6, 6, P.stone, { bevel: 0 }).box(5.6, -2.8, 0, 3.6, 5.6, 6, P.stone, { bevel: 0 }).box(0, 0.25, -1.3, 13, 0.5, 0.2, P.stone, { bevel: 0 }).box(2.95, 1.35, 0, 0.24, 2.7, 2.4, P.stone, { bevel: 0 }).box(-7, 1.4, -3.6, 1.4, 2.8, 1.4, P.stone, { bevel: 0 }).box(6.4, 1.8, -3.4, 1.6, 3.6, 1.6, P.stone, { bevel: 0 }); return s.build(); }
    const pick = () => [P.stone, P.stone2, P.stone3][Math.floor(random() * 3)];
    for (let row = 0; row < 5; row++) for (let k = 0; k < 24; k++) { const w = 0.56, x = -6.5 + k * w + (row % 2) * 0.28; s.box(x, -0.09 + (random() - 0.5) * 0.035, -1.08 + row * 0.54, w * 0.95, 0.2, 0.52, pick(), { bevel: 0.05 }); }
    for (const z of [1.42, -1.42]) for (let k = 0; k <= 15; k++) { const a = Math.PI * (k / 15), r = 2.75; s.move(Math.cos(a) * r * 1.12, -2.98 + Math.sin(a) * r, z, 0); const c = Math.cos(a), q = Math.sin(a); s.middle = [0, 0, 0]; const half = 0.27, wide = 0.3, u = [q, -c], v = [c, q], corner = (i, j, zz) => [u[0] * i * wide + v[0] * j * half, u[1] * i * wide + v[1] * j * half, zz]; const tint = pick(); for (const zz of [0.17, -0.17]) s.face([corner(-1, -1, zz), corner(1, -1, zz), corner(1, 1, zz), corner(-1, 1, zz)], tint); s.face([corner(-1, -1, 0.17), corner(1, -1, 0.17), corner(1, -1, -0.17), corner(-1, -1, -0.17)], tint); }
    s.move(); for (const z of [1.36, -1.36]) for (let row = 0; row < 7; row++) for (let k = 0; k < 24; k++) { const x = -6.4 + k * 0.56 + (row % 2) * 0.28, y = -0.36 - row * 0.4; if (Math.hypot(x / 1.12, y + 2.98) < 3.0) continue; s.box(x, y, z, 0.53, 0.38, 0.26, pick(), { bevel: 0.05 }); }
    for (let k = 0; k < 20; k++) { const x = -6.2 + k * 0.66; s.box(x, 0.2 + random() * 0.05, -1.36, 0.62, 0.42, 0.3, pick(), { bevel: 0.07 }); if (x < -2.4 || x > 2.6) s.box(x, 0.16, 1.4, 0.62, 0.3, 0.26, pick(), { bevel: 0.07 }); }
    for (let k = 0; k < 40; k++) { const x = -6 + random() * 12, back = random() < 0.6; if (back || Math.abs(x) > 2.4) lump(s, x, back && random() < 0.6 ? 0.38 : 0, back ? -1.36 : 1.3, [0.12 + random() * 0.14, 0.05 + random() * 0.05, 0.12], k % 2 ? P.moss : P.moss2, { n: 10 }); }
    for (let k = 0; k < 26; k++) { const x = -2.9 + random() * 5.8, y = -0.4 - random() * 0.3; for (let j = 0; j < 4; j++) lump(s, x + Math.sin(j + k) * 0.03, y - j * 0.13, 1.52, [0.07 - j * 0.01, 0.09, 0.05], j % 2 ? P.leaf : P.leaf2, { n: 6 }); }
    return s.build();
  }
  function gate() { const s = new Glow.Solid(); for (const z of [-1.12, 1.12]) { s.box(3.0, 1.3, z, 0.34, 2.8, 0.34, P.wood2, { bevel: 0.05 }); s.box(3.0, 2.76, z, 0.46, 0.14, 0.46, P.stone, { bevel: 0.04 }); } for (let k = 0; k < 6; k++) s.box(3.0, 1.12 + (k % 2) * 0.08, -0.82 + k * 0.33, 0.12, 2.05 + (k % 3) * 0.1, 0.29, k % 2 ? P.wood : P.wood2, { bevel: 0.03 }); for (const y of [0.55, 1.75]) s.box(2.92, y, 0, 0.1, 0.18, 2.0, P.iron, { bevel: 0.02 }); s.box(2.86, 1.15, 0.0, 0.14, 0.36, 0.3, P.iron, { bevel: 0.04 }); s.box(3.0, 2.95, 1.12, 0.05, 0.3, 0.05, P.iron, { bevel: 0.01 }).box(2.72, 3.08, 1.12, 0.6, 0.05, 0.05, P.iron, { bevel: 0.01 }); s.turned([[0.13, 2.93], [0.17, 2.98], [0, 3.06]], 8, P.iron, { x: 2.46, z: 1.12 }).turned([[0.14, 2.55], [0.14, 2.6]], 8, P.iron, { x: 2.46, z: 1.12 }); return s.build(); }
  const flame = () => new Glow.Solid().turned([[0.09, 2.6], [0.12, 2.68], [0.12, 2.88], [0.1, 2.94]], 8, P.lamp, { x: 2.46, z: 1.12, glow: 3.2 }).build();
  function banks() {
    const s = new Glow.Solid(), random = U.rng(12);
    for (const side of [-1, 1]) { for (let k = 0; k < 34; k++) { const x = side * (4.6 + random() * 4.4), z = -8.5 + random() * 11, y = -0.5 - random() * 4; lump(s, x, y, z, [1.1 + random() * 0.8, 0.8 + random() * 0.6, 1.1 + random() * 0.7], k % 2 ? P.stone2 : P.earth2, { n: 9, bump: 0.22, seed: k }); } for (let k = 0; k < 26; k++) { const x = side * (4.9 + random() * 5), z = -9 + random() * 10.4; if (Math.abs(z) < 1.9) continue; lump(s, x, -0.42, z, [1.3, 0.5, 1.3], k % 2 ? P.grass : P.grass2, { n: 14, bump: 0.12, seed: k }); } }
    const tree = (x, z, h, tint) => { limb(s, [[x, -0.5, z, 0.28], [x + 0.1, h * 0.5, z, 0.2], [x - 0.1, h * 0.8, z, 0.13]], P.trunk, 8); for (let k = 0; k < 13; k++) { const a = k * 2.4, r = 0.35 + (k % 4) * 0.33; lump(s, x + Math.cos(a) * r, h * 0.82 + (k % 5) * 0.3 - r * 0.25, z + Math.sin(a) * r, [0.72, 0.56, 0.7], [tint, P.leaf, P.leaf2][k % 3], { n: 20, bump: 0.3, seed: k }); } };
    tree(-6.9, -3.6, 3.6, P.leaf2); tree(6.6, -3.4, 4.2, P.leaf3); tree(-5.2, -7.2, 4.6, P.leaf); tree(5.0, -7.6, 5.0, P.leaf2); tree(8.4, -6.4, 5.2, P.leaf); tree(-8.6, -6.2, 5.2, P.leaf3);
    mushroom(s, -4.8, 0, -1.9, 0.26); mushroom(s, -4.4, 0, -2.1, 0.16); mushroom(s, 4.9, 0, -2.0, 0.2); for (let k = 0; k < 90; k++) { const side = k % 2 ? 1 : -1, x = side * (4.4 + random() * 3.4), z = random() < 0.5 ? 1.7 + random() * 0.8 : -2 - random() * 2; s.middle = [x, 0, z - 9]; const a = random() * 0.5 - 0.25; s.face([[x - 0.035, -0.1, z], [x + 0.035, -0.1, z], [x + a, 0.36 + random() * 0.25, z]], k % 3 ? P.grass2 : P.leaf2); s.middle = [0, 0, 0]; }
    return s.build();
  }

  // ---------------------------------------------------------------- stage
  const LENS = 30, EYE = [-0.75, 2.75, 10.6], LOOK = [-0.35, 1.22, 0], TROLL = [1.15, 0.0, -0.1], ME = -1.75;
  // Each pixel belongs to one of the four stages: left of the sweep the new one, right of it the old one.
  const RULE = (low, high) => `float across = -vViewPosition.x * uZoom / vViewPosition.z * 0.5 + 0.5, stage = across < uSweep ? uNew : uOld; if (stage < ${low.toFixed(1)} - 0.5 || stage > ${high.toFixed(1)} + 0.5) discard;`;
  const SKY = `uniform float uTime, uSweep, uNew, uOld;
    void main() {
      float stage = vAt.x < uSweep ? uNew : uOld; vec2 p = vec2(vAt.x * ${(W / VIEW).toFixed(3)}, vAt.y); vec3 c;
      if (stage < 2.5) { c = mix(vec3(0.20, 0.21, 0.23), vec3(0.34, 0.35, 0.37), vAt.y); }
      else {
        vec2 sun = vec2(0.52, 0.86); float d = length(p - sun); c = mix(vec3(0.80, 0.62, 0.34), vec3(0.26, 0.46, 0.52), smoothstep(0.35, 1.05, vAt.y)) + vec3(1.35, 0.8, 0.28) * exp(-d * 4.0);
        for (int k = 0; k < 4; k++) { float f = float(k), n = fbm(vec2(p.x * (3.0 + f * 1.4) + f * 7.7, f)), top = 0.82 - f * 0.085 + (n - 0.5) * 0.34 + 0.02 * noise(vec2(p.x * 60.0, f)); float m = smoothstep(top + 0.012, top - 0.012, vAt.y); c = mix(c, mix(vec3(0.42, 0.46, 0.27), vec3(0.03, 0.085, 0.06), (f + 0.6) / 4.0) + vec3(0.65, 0.42, 0.14) * exp(-d * 3.0) * (1.0 - f * 0.2), m); }
        float fall = smoothstep(0.075, 0.05, abs(p.x - 0.66 + 0.012 * noise(vec2(p.y * 14.0, 1.0)))) * smoothstep(0.64, 0.60, vAt.y); c = mix(c, vec3(0.75, 0.92, 0.92) * (0.65 + 0.6 * noise(vec2(p.x * 60.0, p.y * 7.0 + uTime * 2.6))), fall * 0.92); c += vec3(0.62, 0.72, 0.66) * exp(-length((p - vec2(0.66, 0.22)) * vec2(1.0, 1.5)) * 6.0) * 0.8;
        float ray = fbm(vec2(atan(p.x - sun.x, sun.y - p.y + 0.4) * 9.0, uTime * 0.05)); c += vec3(1.0, 0.72, 0.34) * smoothstep(0.42, 0.85, ray) * exp(-d * 1.6) * 0.5;
      }
      gl_FragColor = vec4(c, 1.0);
    }`;
  // Pencil on paper: lines where the shape or the depth changes, and strokes where it is dark.
  const SKETCH = `uniform sampler2D uShape; uniform float uSweep, uNew, uOld; uniform vec2 uGrid;
    vec4 shapeAt(vec2 p) { return texture2D(uShape, clamp(p, 0.001, 0.999)); }
    float edge(vec2 at, vec2 px) { vec4 a = shapeAt(at + px * vec2(-1.0, -1.0)), b = shapeAt(at + px), c = shapeAt(at + px * vec2(1.0, -1.0)), d = shapeAt(at + px * vec2(-1.0, 1.0)); if (min(min(a.a, b.a), min(c.a, d.a)) < 0.0) return 0.0; float turn = length(a.rgb - b.rgb) + length(c.rgb - d.rgb), deep = (abs(a.a - b.a) + abs(c.a - d.a)) / max(0.05, min(min(a.a, b.a), min(c.a, d.a))); return clamp(smoothstep(0.18, 0.6, turn) * 0.85 + smoothstep(0.03, 0.12, deep), 0.0, 1.0); }
    vec3 grade(vec3 c, vec2 at) {
      vec2 q = at - 0.5; vec3 full = pow(c, vec3(1.08)) * (1.0 - dot(q, q) * 0.7); float stage = at.x < uSweep ? uNew : uOld; float line = exp(-abs(at.x - uSweep) * 420.0) * step(0.001, uSweep) * step(uSweep, 0.999);
      if (stage < 0.5 && shapeAt(at).a >= 0.0) {
        vec2 grid = at * uGrid; float beat = floor(uTime * 5.0), lum = clamp(dot(c, vec3(0.3, 0.5, 0.2)), 0.0, 1.0), ink = 0.0; vec2 px = 1.25 / uGrid;
        for (int k = 0; k < 2; k++) { vec2 shake = (vec2(fbm(grid * 0.022 + float(k) * 9.0 + beat * 1.7), fbm(grid * 0.022 + 40.0 + float(k) * 9.0 + beat * 1.7)) - 0.5) * 9.0 / uGrid; ink = max(ink, edge(at + shake, px) * (k == 0 ? 0.95 : 0.6)); }
        ink *= 0.62 + 0.55 * noise(grid * 0.8); float solid = step(shapeAt(at).a, 0.98), a = sin((grid.x + grid.y * 0.9) * 0.62 + 2.0 * fbm(grid * 0.02 + beat)), b = sin((grid.x * 0.8 - grid.y) * 0.60 + 2.0 * fbm(grid * 0.02 + 7.0)); float hatch = smoothstep(0.35, 0.9, a) * smoothstep(0.34, 0.16, lum) + smoothstep(0.35, 0.9, b) * smoothstep(0.19, 0.07, lum); ink = max(ink, hatch * 0.55 * solid * (0.5 + 0.6 * noise(grid * 0.5)));
        float fiber = 0.94 + 0.06 * noise(grid * 0.35) + 0.05 * noise(grid * 1.3); vec2 cell = abs(fract(grid / 26.0) - 0.5); float rule = smoothstep(0.482, 0.495, max(cell.x, cell.y)); vec3 paper = mix(vec3(1.75, 1.62, 1.32), vec3(1.05, 1.32, 1.42), rule * 0.38) * fiber * (1.0 - dot(q, q) * 0.45); full = mix(paper, vec3(0.045, 0.05, 0.10), clamp(ink, 0.0, 1.0) * 0.92);
      }
      return full + vec3(2.2, 1.7, 0.7) * line;
    }`;
  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: SKETCH }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 70); camera.position.set(...EYE); camera.lookAt(...LOOK); camera.updateMatrixWorld();
    const time = { value: 0 }, sweep = { value: 1 }, fresh = { value: 0 }, old = { value: 0 }, zoom = { value: 1 / Math.tan(LENS / 2 * Math.PI / 180) / (W / VIEW) }, shared = { uSweep: sweep, uNew: fresh, uOld: old, uZoom: zoom, uTime: time };
    const shape = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }), all = [];
    const flat = new Map(), shapeOf = (low, high, me) => { const key = `${low}${high}${me}`; if (!flat.has(key)) flat.set(key, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: shared, vertexShader: 'varying vec3 vN, vViewPosition; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vViewPosition = -v.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * v; }', fragmentShader: `varying vec3 vN, vViewPosition; uniform float uZoom, uSweep, uNew, uOld; void main() { ${RULE(low, high)} gl_FragColor = ${me ? 'vec4(0.0, 0.0, 0.0, -1.0)' : 'vec4(normalize(vN) * 0.5 + 0.5, vViewPosition.z / 40.0)'}; }` })); return flat.get(key); };
    const solid = (g, low, high, { me = false, gray = true, color = '', cast = true, ...o } = {}) => { const mesh = new T.Mesh(g.build ? g.build() : g, Glow.clay({ grain: 0.10, scale: 7, rim: [0.16, 0.11, 0.05], ...o, uniforms: shared, color: `${RULE(low, high)} ${color} ${gray ? 'if (stage < 2.5) diffuseColor.rgb = mix(vec3(0.36, 0.37, 0.39), vec3(0.50, 0.50, 0.51), smoothstep(1.5, 2.0, stage));' : ''}` })); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData = { own: mesh.material, flat: shapeOf(low, high, me), low, high }; all.push(mesh); return mesh; };
    scene.add(Glow.cover(SKY, shared)); const sun = new T.DirectionalLight(0xffe0a8, 3.3), sky = new T.HemisphereLight(0xb8d4e8, 0x6b5a3a, 1.35), back = new T.DirectionalLight(0xffb45a, 1.7), lamp = new T.PointLight(0xffa640, 5, 6, 1.8); sun.position.set(-5, 9, 7); back.position.set(3, 5, -8); lamp.position.set(2.2, 2.7, 1.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -5, near: 2, far: 26 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; scene.add(sun, sky, back, lamp);
    scene.add(solid(bridge(false), 0, 1, { grain: 0 }), solid(bridge(true), 2, 3), solid(banks(), 2, 3), solid(gate(), 2, 3), solid(flame(), 3, 3, { cast: false }));
    const river = new T.PlaneGeometry(11, 26); river.rotateX(-Math.PI / 2); river.translate(0, -3.1, -6); river.setAttribute('color', new T.BufferAttribute(new Float32Array(12).fill(1), 3)); river.setAttribute('glow', new T.BufferAttribute(new Float32Array(4), 1)); scene.add(solid(river, 1, 3, { rough: 0.2, grain: 0, cast: false, color: 'vec2 q = vSpot.xz * vec2(1.4, 0.55); float a = fbm2(q + vec2(0.0, -uTime * 0.55)), foam = smoothstep(0.56, 0.72, fbm2(q * 2.2 + a * 1.6 + vec2(0.0, -uTime * 1.1))); diffuseColor.rgb = mix(mix(vec3(0.02, 0.13, 0.15), vec3(0.08, 0.34, 0.33), a), vec3(0.75, 0.9, 0.86), foam * 0.75);'.replaceAll('fbm2', 'fbm') }));

    const parts = trollParts(), boxes = trollBoxes(), hide = { grain: 0.16, scale: 9, rim: [0.30, 0.22, 0.10] };
    const troll = () => {
      const g = new T.Group(), head = new T.Group(), jaw = new T.Group(), arms = [], stiff = [], lids = [], pupils = [], add = (to, name, low, high, o) => { const m = solid(low < 2 ? boxes[name] : parts[name], low, high, o); to.add(m); return m; };
      add(g, 'body', 0, 1); add(g, 'body', 2, 3, hide); head.position.set(-0.32, 1.78, 0.05); jaw.position.set(-0.05, 0.02, 0); add(head, 'head', 0, 1); add(head, 'head', 2, 3, hide); add(jaw, 'jaw', 0, 1); add(jaw, 'jaw', 2, 3, hide); head.add(jaw); g.add(head);
      for (const z of [1, -1]) { const e = new T.Group(); e.position.set(-0.60, 0.60, z * 0.27); e.rotation.y = z * 0.18; add(e, 'eye', 2, 3, { grain: 0, rough: 0.2, cast: false }); pupils.push(add(e, 'pupil', 2, 3, { grain: 0, rough: 0.2, cast: false })); lids.push(add(e, 'lid', 2, 3, { ...hide, side: T.DoubleSide, cast: false })); head.add(e); }
      for (const z of [1, -1]) { const a = new T.Group(), b = new T.Group(); a.position.set(-0.16, 1.5, z * 0.82); b.position.set(0, 1.5, z * 0.7); add(a, 'arm', 0, 1); add(a, 'arm', 2, 3, hide); add(b, 'straight', 0, 1); add(b, 'straight', 2, 3, hide); if (z < 0) b.rotation.x = Math.PI; g.add(a, b); arms.push(a); stiff.push(b); }
      g.position.set(...TROLL); scene.add(g); return { g, head, jaw, arms, stiff, lids, pupils };
    };
    const trolls = [troll(), troll()], cut = frogParts(), frog = new T.Group(), mine = { me: true, gray: false, grain: 0.03, rough: 0.35, rim: [0.18, 0.2, 0.06] }, legs = [1, -1].map((z) => { const m = solid(cut.leg, 0, 3, mine); m.position.set(-0.14, 0.17, z * 0.24); m.scale.z = z; return m; }); frog.add(solid(cut.body, 0, 3, mine), solid(cut.hat, 0, 3, { ...mine, rough: 0.3 }), ...legs); scene.add(frog);
    const dots = Glow.sprites(160); scene.add(dots);
    return (stage = { view, scene, camera, time, sweep, fresh, old, shape, all, trolls, frog, legs, dots, lamp, sun, back });
  }
  const project = (p) => { const s = open(); return s ? GL.toScreen(p, s.camera, 0, 0, W, VIEW) || [-999, 0] : [-999, 0]; };

  // ---------------------------------------------------------------- what happens
  const fresh = () => ({ stage: 0, old: 0, sweep: 1, act: null, fixed: {}, made: Object.fromEntries(WORK.map(([k]) => [k, 0])), again: 0, notes: [], bugs: 0, shine: {}, said: null, over: 0 });
  function build(S) {
    if (S.stage === 3) { if (S.bugs || S.notes.length) S.last = { again: S.again, early: S.notes.length }; Object.assign(S, fresh(), { frog: { x: ME, y: 0, a: 0, hop: 0, squash: 1 }, old: 3, sweep: 0 }); return; }
    S.old = S.stage; S.stage++; S.sweep = 0; S.act = null; for (const [k, , at] of WORK) if (at === S.stage) { S.made[k] = 1; S.shine[k] = 1; } S.talk = 2.4;
  }
  const LASTS = { walk: 5.0, jump: 4.6, twice: 4.4 };
  function start(S, kind) { if (S.sweep < 1) return; S.act = { kind, t: 0, done: false, plan: S.stage === 0, good: Boolean(S.fixed[kind]) }; S.talk = 0; S.said = null; }
  function settle(S) {
    const a = S.act, { redo, note } = ACTS[a.kind]; a.done = true; if (a.good) { S.said = { good: true, text: 'Planned for. Nothing to redo.', t: 0 }; return; }
    S.fixed[a.kind] = true; if (a.plan) { S.notes.push(note); S.said = { good: true, text: 'One line added to the plan.', t: 0 }; return; }
    const list = redo.filter((k) => S.made[k]); for (const k of list) { S.made[k]++; S.shine[k] = 1.6; } S.again += list.length; S.bugs++; S.said = { good: false, text: `${list.length} ${list.length > 1 ? 'things' : 'thing'} to make again.`, t: 0 };
  }
  const arc = (f, from, to, u, high) => { f.x = lerp(from[0], to[0], u); f.y = lerp(from[1], to[1], u) + Math.sin(u * Math.PI) * high; };
  function hops(f, from, to, u, n) { const k = Math.min(n - 1, Math.floor(u * n)), v = clamp(u * n - k, 0, 1), jump = clamp((v - 0.2) / 0.65, 0, 1), at = (j) => lerp(from, to, j / n); f.x = lerp(at(k), at(k + 1), ease(jump)); f.y = Math.sin(jump * Math.PI) * 0.55; f.squash = v < 0.2 ? 1 - v * 1.4 : v > 0.85 ? 0.84 : 1.12; f.leg = jump > 0 && jump < 1 ? 1 : 0; }
  function perform(S, dt) {
    const a = S.act, f = S.frog, crown = [TROLL[0] - 0.36, 2.74], w = S.troll; f.squash = 1; f.leg = 0; w.stiff = 0; w.copy = toward(w.copy, 0, 14, dt); w.talk = 0; w.look = f.x; w.mad = 0; w.shake = 0; S.bubble = null;
    if (!a) { S.talk = Math.max(0, (S.talk || 0) - dt); if (S.talk > 0 && S.stage) { w.talk = 1; S.bubble = { text: LINE, u: (2.4 - S.talk) / 1.3 }; } f.x = toward(f.x, ME, 6, dt); f.y = toward(f.y, 0, 12, dt); f.face = 1; return; }
    a.t += dt; const t = a.t;
    if (a.plan) { S.ask = { text: ACTS[a.kind].ask, u: t / 0.7 }; f.y = Math.abs(Math.sin(clamp(t * 2.2, 0, 2) * Math.PI)) * 0.3; f.face = 1; if (t > 1.5) { S.ask = null; if (!a.done) settle(S); } if (t > 3.0) S.act = null; return; }
    if (a.kind === 'walk') {
      if (t < 1.0) f.x = ME; else if (t < 2.3) { f.face = -1; hops(f, ME, ME - 2.9, (t - 1.0) / 1.3, 3); } else if (t < 3.7) { f.x = ME - 2.9; f.face = -1; } else { f.face = 1; hops(f, ME - 2.9, ME, clamp((t - 3.7) / 1.2, 0, 1), 3); }
      if (a.good) { w.talk = t < 1.2 || (t > 1.5 && t < 3.2) ? 1 : 0; w.mad = t > 1.4 && t < 3.6 ? 1 : 0; S.bubble = t < 1.2 ? { text: LINE, u: t / 1.3 } : t < 3.4 ? { text: 'Hey! I was talking.', u: (t - 1.5) / 0.5 } : null; }
      else { w.talk = t < 3.7 ? 1 : 0; w.look = ME; S.bubble = t < 1.9 ? { text: LINE, u: t / 1.3 } : t < 3.7 ? { text: 'A fresh one. With eyes. As I was…', u: (t - 1.9) / 1.2 } : { text: '…', u: 1 }; }
      if (t > (a.good ? 3.0 : 3.5) && !a.done) settle(S);
    } else if (a.kind === 'jump') {
      if (t < 0.5) { f.squash = 1 - 0.3 * Math.sin(t / 0.5 * Math.PI / 2); w.talk = 1; } else if (t < 1.2) { arc(f, [ME, 0], crown, (t - 0.5) / 0.7, 1.0); f.leg = 1; f.squash = 1.12; w.talk = 1; }
      else if (a.good) { w.mad = 1; if (t < 2.1) { [f.x, f.y] = crown; w.shake = Math.sin((t - 1.2) / 0.9 * Math.PI); f.x += Math.sin(t * 34) * 0.12 * w.shake; } else { const u = clamp((t - 2.1) / 0.7, 0, 1); arc(f, crown, [ME, 0], u, 0.9); f.spin = (1 - u) * TAU; f.leg = u < 1 ? 1 : 0; } }
      else { if (t < 3.8) { [f.x, f.y] = crown; f.y += S.lift = 0; w.stiff = t > 1.35 ? 1 : 0; } else { arc(f, crown, [ME, 0], clamp((t - 3.8) / 0.7, 0, 1), 0.8); f.leg = t < 4.5 ? 1 : 0; w.stiff = t < 4.3 ? 1 : 0; } }
      S.bubble = t < 1.3 ? { text: LINE, u: t / 1.3 } : null; if (t > (a.good ? 2.8 : 2.9) && !a.done) settle(S);
    } else {
      f.x = ME; const nudge = (at) => { const u = (t - at) / 0.35; if (u > 0 && u < 1) f.y = Math.sin(u * Math.PI) * 0.35; }; nudge(0); nudge(1.3);
      if (a.good) { w.talk = t > 0.3 && t < 1.2 ? 1 : 0; w.nod = t > 1.6 && t < 2.6 ? 1 : 0; S.bubble = t < 1.5 ? { text: LINE, u: (t - 0.2) / 1.0 } : t < 3.4 ? { text: 'Mm-hm. One fish.', u: (t - 1.7) / 0.5 } : null; }
      else { w.talk = t > 0.3 && t < 3.6 ? 1 : 0; if (t > 1.55 && t < 3.9) w.copy = toward(w.copy, 1, 24, dt); S.bubble = t < 3.7 ? { text: LINE, u: (t - 0.2) / 1.0 } : null; S.twin = t > 1.6 && t < 3.7 ? { text: LINE, u: (t - 1.6) / 1.0 } : null; }
      if (t > (a.good ? 2.6 : 2.8) && !a.done) settle(S);
    }
    if (t > LASTS[a.kind]) { S.act = null; S.twin = null; f.spin = 0; }
  }
  // Two runs that the visitor can compare: the tester comes at the end, then from the first day.
  const TOUR = [['build', 1.2], ['build', 3.0], ['build', 3.0], ['walk', 3.2], ['jump', 0.7], ['twice', 0.7], ['build', 3.8], ['walk', 1.5], ['jump', 0.3], ['twice', 0.3], ['build', 0.6], ['build', 2.4], ['build', 2.4], ['walk', 2.6], ['jump', 0.4], ['twice', 0.4], ['build', 3.8]];

  // ---------------------------------------------------------------- the picture
  function pose(k, w, S) {
    const t = S.t + k * 0.0, breath = Math.sin(t * 1.7) * 0.5 + 0.5, stiff = w.stiff, chat = S.jaw * (0.5 + 0.5 * Math.sin(t * 15) * Math.sin(t * 6.1 + 1)), show = S.stage > 0 || true;
    const q = S.pieces.trolls[k]; q.g.visible = show && (!k || S.troll.copy > 0.02); q.g.position.set(TROLL[0] + (k ? 0.35 : 0) - (k ? 2.45 * S.troll.copy : 0), TROLL[1] + (stiff ? 0.12 + Math.sin(t * 30) * 0.015 : 0), TROLL[2] - (k ? 0.75 * S.troll.copy : 0)); q.g.scale.setScalar(k ? pop(S.troll.copy) * 0.98 + 0.001 : 1); q.g.rotation.y = 0.62 + (stiff ? 0.25 + Math.sin(t * 2.2) * 0.12 : 0) + S.troll.shake * Math.sin(t * 34) * 0.12;
    q.head.position.y = 1.78 + breath * 0.025 * (1 - stiff); q.head.rotation.set(0, S.gazeAt * 0.5 * (1 - stiff) + S.troll.shake * Math.sin(t * 34) * 0.4, (0.05 - 0.03 * breath) * (1 - stiff) + chat * -0.05 + S.nod * Math.sin(t * 9) * 0.14); q.jaw.rotation.z = chat * 0.34 + (stiff ? 0.12 : 0);
    q.arms.forEach((a, j) => { a.visible = !stiff; a.rotation.set((j ? -1 : 1) * 0.05 * breath, 0, S.jaw * (j ? 0.1 : -0.55 - 0.18 * Math.sin(t * 5)) - S.troll.shake * 0.9); }); q.stiff.forEach((a) => { a.visible = Boolean(stiff); });
    q.lids.forEach((l) => { l.rotation.z = stiff ? -0.9 : lerp(-0.05, 0.55, S.mad) + ((t % 3.7) < 0.12 ? 1.0 : 0); }); q.pupils.forEach((e) => { e.rotation.set(0, stiff ? 0.5 : S.gazeAt * 0.3, stiff ? 0 : S.gazeUp); });
  }
  function render(ctx, S) {
    const s = open(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    S.pieces = s; const t = S.t; s.time.value = t; s.sweep.value = S.sweep >= 1 ? 1 : ease(S.sweep) * 1.04 - 0.02; s.fresh.value = S.stage; s.old.value = S.sweep >= 1 ? S.stage : S.old; const top = Math.max(S.stage, s.old.value), low = Math.min(S.stage, s.old.value);
    for (const m of s.all) { const on = m.userData.low <= top && m.userData.high >= low; m.visible = on; } pose(0, S.troll, S); pose(1, S.troll, S);
    const f = S.frog, wide = 1 / Math.sqrt(f.squash || 1); s.frog.position.set(f.x, f.y + 0.02, 0.62 - 0.7 * clamp(f.y / 2.6, 0, 1)); s.frog.scale.set(wide * 1.22, (f.squash || 1) * 1.22, wide * 1.22); s.frog.rotation.set(0, S.turn, f.spin || 0); s.legs.forEach((l) => { l.rotation.z = (f.leg || 0) * -1.1; });
    s.lamp.intensity = S.stage === 3 ? 5 + Math.sin(t * 9) * 0.5 : 0; s.back.intensity = S.stage === 3 ? 1.8 : 0.5;
    s.dots.begin(); if (S.stage === 3) { const shown = S.sweep >= 1 ? 1 : 0; for (let k = 0; k < 34; k++) { const u = (t * 0.05 * (0.6 + U.hash(k, 1)) + U.hash(k, 2)) % 1, x = -6 + 12 * U.hash(k, 3) + Math.sin(t * 0.6 + k) * 0.5; s.dots.put(x, -0.5 + u * 4.6, -3.5 + U.hash(k, 4) * 5, 0.035 + 0.03 * U.hash(k, 5), [1.6, 1.15, 0.45], shown * Math.sin(u * Math.PI) * (0.5 + 0.5 * Math.sin(t * 2 + k * 3)), DOT.glow); } s.dots.put(2.46, 2.76, 1.12, 0.85, [1.4, 0.7, 0.2], 0.4 * shown, DOT.glow); } if (S.poof < 0.5) for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, r = 0.4 + S.poof * 2.2; s.dots.put(TROLL[0] - 0.9 + Math.cos(a) * r, 0.9 + Math.sin(a) * r * 0.8, 1.3, 0.3 * (1 - S.poof), [0.95, 0.9, 0.8], 0.8 * (1 - S.poof * 2), DOT.puff, { solid: 0.9, turn: k }); } s.dots.end();
    s.camera.position.set(EYE[0] + Math.sin(t * 0.23) * 0.16, EYE[1] + Math.sin(t * 0.17) * 0.05, EYE[2]); s.camera.lookAt(...LOOK); s.camera.updateMatrixWorld();
    if (low < 0.5) { const d = Math.min(ctx.getTransform().a || 1, 1.5), pw = Math.round(W * d), ph = Math.round(VIEW * d), r = s.view.r, sky = s.scene.children[0]; if (s.shape.width !== pw || s.shape.height !== ph) s.shape.setSize(pw, ph); for (const m of s.all) m.material = m.userData.flat; sky.visible = s.dots.visible = false; r.shadowMap.enabled = false; r.setClearColor(0x8080ff, 1); r.setRenderTarget(s.shape); r.render(s.scene, s.camera); r.setRenderTarget(null); for (const m of s.all) m.material = m.userData.own; sky.visible = s.dots.visible = true; }
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: S.stage === 3 ? 0.32 : 0.05, expose: 0.96, time: t, extra: { uShape: s.shape.texture, uSweep: s.sweep.value, uNew: S.stage, uOld: s.old.value, uGrid: S.grid } });
  }

  // ---------------------------------------------------------------- bubbles, notes, cards
  const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
  function bubble(ctx, at, { text, u }, { ask = false, stage: look = 3, wave = 0 } = {}) {
    if (u <= 0) return; const [tx, ty] = at, size = 19; ctx.font = look === 1 ? U.font(17, 500, MONO) : ask ? `600 18px ${HAND}` : U.font(size, 600); const w = ctx.measureText(text).width + 34 + (look === 2 ? 58 : 0), x = clamp(tx - w * (ask ? 0.35 : 0.62), 10, W - w - 10), y = Math.max(ask ? 60 : 12, ty - 66), h = 42, g = pop(u * 3);
    ctx.save(); ctx.translate(tx, ty); ctx.scale(g, g); ctx.translate(-tx, -ty); ctx.fillStyle = look === 1 ? C.bg : C.ink; ctx.strokeStyle = C.mute; ctx.beginPath(); if (look === 1) ctx.rect(x, y, w, h); else ctx.roundRect(x, y, w, h, 20); ctx.fill(); if (look === 1 || ask) ctx.stroke(); const bx = clamp(tx, x + 26, x + w - 26); ctx.beginPath(); ctx.moveTo(bx - 9, y + h - 2); ctx.lineTo(lerp(bx, tx, 0.6), y + h + 15); ctx.lineTo(bx + 11, y + h - 2); ctx.fill();
    ctx.fillStyle = look === 1 ? C.ink : C.bg; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; let left = x + 17; if (look === 2) { for (let k = 0; k < 9; k++) { const q = 3 + 13 * Math.abs(Math.sin(wave * 11 + k * 1.7) * Math.sin(k * 0.8 + wave * 5)); ctx.fillStyle = C.accent; ctx.fillRect(left + k * 5.2, y + h / 2 - q / 2, 3, q); } ctx.fillStyle = C.bg; left += 56; } ctx.fillText(text.slice(0, Math.ceil(text.length * clamp(u, 0, 1))), left, y + 27.5); ctx.restore();
  }
  function icon(ctx, k, x, y, color) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
    if (k === 'script') { ctx.rect(-7, -9, 14, 18); for (const q of [-4, 0, 4]) { ctx.moveTo(-3.5, q); ctx.lineTo(3.5, q); } } if (k === 'quest') { ctx.moveTo(-8, 0); ctx.lineTo(0, 0); ctx.lineTo(7, -7); ctx.moveTo(0, 0); ctx.lineTo(7, 7); } if (k === 'voice') { ctx.roundRect(-4, -10, 8, 13, 4); ctx.moveTo(-7.5, 0); ctx.arc(0, 0, 7.5, Math.PI, 0, true); ctx.moveTo(0, 8); ctx.lineTo(0, 11); }
    if (k === 'acting') { ctx.arc(0, -7, 3.5, 0, TAU); ctx.moveTo(0, -3); ctx.lineTo(0, 4); ctx.lineTo(-5, 11); ctx.moveTo(0, 4); ctx.lineTo(5, 11); ctx.moveTo(-8, -4); ctx.lineTo(0, -1); ctx.lineTo(8, -5); } if (k === 'subs') { ctx.roundRect(-10, -7, 20, 14, 3); ctx.moveTo(-6, 3); ctx.lineTo(1, 3); ctx.moveTo(4, 3); ctx.lineTo(6, 3); }
    if (k === 'walk') { ctx.moveTo(8, 0); ctx.lineTo(-8, 0); ctx.moveTo(-2, -6); ctx.lineTo(-8, 0); ctx.lineTo(-2, 6); } if (k === 'jump') { ctx.arc(0, 6, 8, Math.PI, 0); ctx.moveTo(-9, 6); ctx.lineTo(9, 6); ctx.moveTo(0, -5); ctx.lineTo(0, -12); ctx.moveTo(-4, -8); ctx.lineTo(0, -4); ctx.lineTo(4, -8); } if (k === 'twice') { ctx.roundRect(-10, -9, 13, 10, 3); ctx.roundRect(-3, -1, 13, 10, 3); }
    ctx.stroke(); ctx.restore();
  }
  const BUTTONS = [...Object.keys(ACTS).map((k, i) => ({ k, x: 12 + i * 130, y: VIEW + 88, w: 122, h: 62 })), { k: 'build', x: 402, y: VIEW + 88, w: 226, h: 62 }];
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1); const w = (W - 24 - 4 * 8) / 5;
    WORK.forEach(([k, name], i) => {
      const x = 12 + i * (w + 8), y = VIEW + 12, h = 62, n = S.made[k], shine = clamp(S.shine[k] || 0, 0, 1), lost = n > 1;
      for (let j = Math.min(3, n - 1); j > 0; j--) { ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate((j % 2 ? 1 : -1) * 0.035 * j); ctx.fillStyle = C.bad + '30'; ctx.strokeStyle = C.bad + '90'; ctx.beginPath(); ctx.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 10); ctx.fill(); ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.translate(0, -shine * shine * 7); ctx.fillStyle = n ? C.bg2 : C.bg; ctx.strokeStyle = !n ? C.line : lost ? C.bad : C.good; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); if (!n) ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
      icon(ctx, k, x + 21, y + 22, n ? C.ink : C.mute); U.text(ctx, name, x + w / 2, y + 53, n ? C.ink : C.mute, 14.5, 'center'); U.text(ctx, n ? (lost ? `made ${n}×` : 'made') : 'not yet', x + w - 10, y + 27, !n ? C.mute : lost ? C.bad : C.good, 14.5, 'right'); ctx.restore();
    });
    for (const b of BUTTONS) {
      const main = b.k === 'build', hot = S.hover === b.k, on = S.act?.kind === b.k, off = S.sweep < 1 || (main && S.act && !S.act.done), press = S.press === b.k ? 2 : 0; ctx.fillStyle = main ? (hot ? C.ink : C.yellow) : on ? C.ink : hot ? C.line : C.grid; ctx.globalAlpha = off ? 0.55 : 1; ctx.beginPath(); ctx.roundRect(b.x, b.y + press, b.w, b.h, 14); ctx.fill();
      if (main) { U.text(ctx, S.stage < 3 ? 'Build the next stage' : 'The scene is done', b.x + b.w / 2, b.y + 24 + press, C.bg + 'c0', 14.5, 'center'); U.text(ctx, BUILD[S.stage], b.x + b.w / 2, b.y + 47 + press, C.bg, 20, 'center'); }
      else { icon(ctx, b.k, b.x + b.w / 2, b.y + 22 + press, on ? C.bg : C.info); U.text(ctx, ACTS[b.k].name, b.x + b.w / 2, b.y + 51 + press, on ? C.bg : C.ink, 15, 'center'); if (S.fixed[b.k]) { U.circle(ctx, b.x + b.w - 16, b.y + 15, 8, C.good); ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x + b.w - 19.5, b.y + 15); ctx.lineTo(b.x + b.w - 17, b.y + 18); ctx.lineTo(b.x + b.w - 12, b.y + 12); ctx.stroke(); ctx.lineWidth = 1; } } ctx.globalAlpha = 1;
    }
    const y = VIEW + 177; U.text(ctx, 'Made again:', 14, y, C.mute, 16); U.text(ctx, String(S.again), 114, y + 1, S.again ? C.bad : C.good, 22); U.text(ctx, 'Added to the plan:', 162, y, C.mute, 16); U.text(ctx, String(S.notes.length), 314, y + 1, S.notes.length ? C.good : C.mute, 22); if (S.last) U.text(ctx, `Last run: ${S.last.again} made again`, W - 14, y, C.mute, 16, 'right');
  }
  function overlay(ctx, S) {
    if (S.stage === 1 && S.sweep >= 1) for (const [name, p] of [['TROLL', [1.5, 0.75, 1.0]], ['GATE', [3.1, 2.2, 1.2]], ['BRIDGE', [-3.6, -0.3, 1.35]]]) { const [x, y] = project(p); ctx.font = U.font(13.5, 500, MONO); ctx.textAlign = 'center'; ctx.fillStyle = C.bg + 'c0'; const w = ctx.measureText(name).width + 14; ctx.fillRect(x - w / 2, y - 12, w, 19); ctx.fillStyle = C.ink; ctx.fillText(name, x, y + 2.5); }
    if (S.stage === 0 && S.sweep >= 1) {
      ctx.save(); ctx.fillStyle = '#2b3350'; ctx.textAlign = 'left'; ctx.font = `600 21px ${HAND}`; ctx.fillText('The Troll Talk', 22, 40); ctx.font = `500 16px ${HAND}`; ctx.fillText('wants a fish, then opens the gate', 22, 63); S.notes.forEach((n, k) => { const u = clamp(S.noteAge[k] * 1.6, 0, 1), y = 96 + k * 27; ctx.fillStyle = '#c23a2e'; ctx.fillText(n.slice(0, Math.ceil(n.length * u)), 42, y); ctx.strokeStyle = '#c23a2e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(23, y - 6); ctx.lineTo(28, y); ctx.lineTo(36, y - 13); ctx.stroke(); }); ctx.restore(); ctx.lineWidth = 1;
      const [x, y] = project([1.0, 3.15, 0]); ctx.font = `600 17px ${HAND}`; ctx.fillStyle = '#2b3350'; ctx.textAlign = 'center'; ctx.fillText('troll', x, y);
    }
    const mouth = project([TROLL[0] - 0.9, 2.5, 0.6]), twin = project([TROLL[0] - 2.75, 2.5, -0.4]); if (S.bubble) bubble(ctx, S.twin ? [mouth[0] + 130, mouth[1]] : mouth, S.bubble, { stage: S.stage, wave: S.t }); if (S.twin) bubble(ctx, [twin[0], mouth[1] - 48], S.twin, { stage: S.stage, wave: S.t + 0.2 }); if (S.ask) bubble(ctx, project([S.frog.x + 0.2, S.frog.y + 1.05, 0.6]), S.ask, { ask: true });
    if (S.said) { const u = pop(S.said.t * 4), a = clamp((2.6 - S.said.t) * 4, 0, 1); ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, VIEW - 34); ctx.scale(u, u); ctx.font = U.font(20, 700); const w = ctx.measureText(S.said.text).width + 60; ctx.fillStyle = S.said.good ? C.good : C.bad; ctx.beginPath(); ctx.roundRect(-w / 2, -20, w, 40, 20); ctx.fill(); ctx.fillStyle = C.bg; ctx.textAlign = 'left'; ctx.fillText(S.said.text, -w / 2 + 42, 7); ctx.strokeStyle = C.bg; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); if (S.said.good) { ctx.moveTo(-w / 2 + 17, 1); ctx.lineTo(-w / 2 + 22, 6); ctx.lineTo(-w / 2 + 31, -6); } else { ctx.arc(-w / 2 + 25, 0, 8, -2.2, 2.4); ctx.moveTo(-w / 2 + 14, -4); ctx.lineTo(-w / 2 + 20, -7); ctx.lineTo(-w / 2 + 22, -1); } ctx.stroke(); ctx.restore(); }
    // the four stages, top right
    let x = W - 12; ctx.font = U.font(15, 600); for (let k = 3; k >= 0; k--) { const on = k === S.stage, w = on ? ctx.measureText(STAGES[k]).width + 26 : 14; x -= w; ctx.fillStyle = on ? C.bg + 'e6' : k < S.stage ? C.good : C.bg + '90'; ctx.beginPath(); if (on) ctx.roundRect(x, 12, w, 28, 14); else ctx.arc(x + 7, 26, 5, 0, TAU); ctx.fill(); if (on) { ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.fillText(STAGES[k], x + w / 2, 31.5); } x -= 5; }
    panel(ctx, S);
    if (S.hand) { const [hx, hy] = S.hand; ctx.save(); ctx.translate(hx, hy); ctx.fillStyle = C.ink; ctx.strokeStyle = C.bg; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 22); ctx.lineTo(5.5, 17); ctx.lineTo(9, 25); ctx.lineTo(13, 23); ctx.lineTo(9.5, 15.5); ctx.lineTo(16, 15); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.lineWidth = 1; }
  }
  function caption(S) {
    const a = S.act; if (a && a.done && !a.plan) return a.good ? [C.good, `${ACTS[a.kind].fixed} Somebody asked before it was built.`] : [C.bad, `${ACTS[a.kind].broken} The fix touches ${ACTS[a.kind].redo.filter((k) => S.made[k]).length} of the pieces made so far.`];
    if (S.stage === 0) return S.notes.length === 3 ? [C.good, 'Three questions, three lines in the plan. Nothing has been made yet, so nothing is thrown away.'] : [C.info, 'It is only a sketch. The tester can already ask what a player might do.'];
    if (S.stage < 3) return [C.yellow, 'The more is built on top of a flaw, the more has to be made again when somebody finds it.'];
    const n = Object.keys(S.fixed).length; return n < 3 ? [C.yellow, 'It looks finished. Now be a player, and try to break it.'] : S.again ? [C.bad, `The same three flaws were there on the first day. Found now, they cost ${S.again} pieces of finished work.`] : [C.good, 'The same scene, and every piece was made once.'];
  }

  define('embedded-qa', {
    h: H, fidelity: 'playable',
    modelNote: 'A made-up scene with three made-up flaws. It counts which pieces have to be made again and says nothing about hours or money, because those depend on the team. In a real game some flaws only show once a feature runs, so testing at the end is still needed.',
    play: { controls: 'be the frog, and break it', tap: 'Tap' },
    hint: 'You are the tester, the frog with the hard hat. Three buttons try things a player might do. The yellow button builds the next stage: words, voice, then the finished scene. Break the scene at the very end first and count what has to be made again. Then start over and ask the same three questions while it is still a sketch.',
    watch: 'A tester, the frog in the hard hat, waits while a scene grows from words to voice to the finished picture. Only then does it jump on the troll\'s head, which nobody had planned for. Watch how many finished pieces have to be made again.',
    params: [],
    init() { return { t: 0, ...fresh(), frog: { x: ME, y: 0, face: 1, squash: 1 }, troll: { copy: 0, stiff: 0, shake: 0 }, jaw: 0, mad: 0, nod: 0, gazeAt: 0, gazeUp: 0, turn: 0, poof: 9, noteAge: [0, 0, 0], last: null, mine: false, step: 0, wait: 0, hover: null, press: null, hand: null, grid: T && new T.Vector2(W * 1.5, VIEW * 1.5) }; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.mine === I.auto) { S.mine = !I.auto; S.hand = null; S.hover = null; S.step = 0; S.wait = 0; if (!S.mine) { Object.assign(S, fresh(), { last: null, twin: null, ask: null, bubble: null, noteAge: [0, 0, 0] }); } }
      S.sweep = Math.min(1, S.sweep + dt / 1.5); const go = (k) => { S.press = k; S.pressed = 0.15; if (k === 'build') { if (S.sweep >= 1 && !(S.act && !S.act.done)) { if (S.stage === 3) S.noteAge = [0, 0, 0]; build(S); S.twin = S.ask = null; } } else if (!S.act || S.act.done) start(S, k); };
      if (S.mine) { I.pinned = true; const b = m.inside ? BUTTONS.find((q) => m.x > q.x && m.x < q.x + q.w && m.y > q.y && m.y < q.y + q.h) : null; S.hover = b?.k || null; if (m.clicked && b) go(b.k); ['walk', 'jump', 'twice', 'build'].forEach((k, j) => { if (I.pressed.has(`Digit${j + 1}`)) go(k); }); }
      else if (!S.act && S.sweep >= 1) { const [k, wait] = TOUR[S.step], b = BUTTONS.find((q) => q.k === k), at = [b.x + b.w * 0.6, b.y + b.h * 0.6]; S.wait += dt; S.hand ||= [W * 0.6, VIEW - 30]; const u = 1 - Math.exp(-7 * dt); if (S.wait > wait - 0.7) S.hand = [lerp(S.hand[0], at[0], u), lerp(S.hand[1], at[1], u)]; if (S.wait > wait) { go(k); S.wait = 0; S.step = (S.step + 1) % TOUR.length; if (!S.step) S.last = null; } }
      S.pressed = (S.pressed || 0) - dt; if (S.pressed < 0) S.press = null; const was = S.troll.copy; perform(S, dt); if ((was < 0.3 && S.troll.copy >= 0.3) || (was > 0.5 && S.troll.copy <= 0.5)) S.poof = 0; S.poof += dt;
      const w = S.troll; S.jaw = toward(S.jaw, w.talk ? 1 : 0, 12, dt); S.mad = toward(S.mad, w.mad ? 1 : 0, 9, dt); S.nod = toward(S.nod, w.nod ? 1 : 0, 9, dt); w.nod = 0; S.gazeAt = toward(S.gazeAt, clamp((w.look + 1.75) * 0.25, -0.6, 0.6), 6, dt); S.gazeUp = toward(S.gazeUp, S.frog.y > 1.5 ? -0.7 : 0.25, 6, dt); S.turn = toward(S.turn, S.frog.face < 0 ? Math.PI : -0.25, 14, dt);
      for (const k in S.shine) S.shine[k] = Math.max(0, S.shine[k] - dt * 1.8); S.notes.forEach((_, k) => { S.noteAge[k] += dt; }); if (S.said && (S.said.t += dt) > 2.6) S.said = null;
    },
    draw(ctx, S) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); overlay(ctx, S); const [color, text] = caption(S); U.captions = [{ color, caption: text }]; },
  });
})();
