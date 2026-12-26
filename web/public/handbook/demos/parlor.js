// Environmental storytelling. A room at night, seen from its door. Five things in it can be as they were or as something left
// them, and one lamp decides which of them can be seen. Twelve people look in and say what happened. Then the room goes back to
// how it was, and figures of light act out what most of them said. The set comes from media/demo-art/rooms.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, OVER, soft, near, pill } = Levels;
  const W = U.W, H = 494, VIEW = 372, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- what can be seen, and what people make of it
  const CLUES = ['window', 'prints', 'chair', 'vase', 'cage'];
  const CAGE = [1.85, 0.65, -0.65], CHAIR = [-0.80, -0.10], VASE = [0.42, 0.757, 0.10], PIECES = [0.12, 0.86], PANE = { x0: -2.95, x1: -1.65, y0: 0.95, y1: 2.55, z: -2.4 };
  const SPOTS = { window: [-2.3, 1.75, -2.35], prints: [-1.85, 0, -0.75], chair: [-0.85, 0.3, 0.35], vase: [0.12, 0, 0.8], cage: [1.7, 1.0, -0.6] }, STRIKING = { window: 1.1, prints: 0.95, chair: 1.1, vase: 1.0, cage: 1.0 }, NOTE = [0.86, 0.85, 0.24];
  const PIVOT = 3.9, SOURCE = 4.2, LAMP_Z = -0.1, SPREAD = 0.65, OUTER = 1.08, INNER = 0.82;
  // How much of the lamp reaches a place when it hangs still at x. The shader has the same cone.
  const lit = (x, [px, py, pz]) => soft((OUTER - Math.hypot(px - x, pz - LAMP_Z) / (SPREAD * (SOURCE - py))) / (OUTER - INNER));
  const STORIES = {
    cat: { says: 'A cat came for the bird', hue: C.info }, prowl: { says: 'A cat ran through the room', hue: C.teal }, bird: { says: 'The bird got out', hue: C.yellow }, chase: { says: 'Somebody chased the bird', hue: C.pink },
    wind: { says: 'The wind blew in', hue: C.blue }, fight: { says: 'There was a fight', hue: C.accent }, drop: { says: 'Somebody dropped the vase', hue: C.violet }, hurry: { says: 'Somebody left in a hurry', hue: C.violet }, none: { says: 'No idea', hue: C.mute },
  };
  const GOALS = { 'a cat came for the bird': 'cat', 'the wind blew in': 'wind', 'there was a fight': 'fight', 'the bird got out': 'bird' };
  function guess(s) { return s.prints ? (s.cage ? 'cat' : 'prowl') : s.cage ? (s.chair ? 'chase' : 'bird') : s.window && (s.chair || s.vase) ? 'wind' : s.chair && s.vase ? 'fight' : s.vase ? 'drop' : s.chair ? 'hurry' : 'none'; }
  const PEOPLE = 12;
  // Twelve people look in. The brighter and stranger a thing is, the more likely they notice it. Junk and a note take looks away from it.
  function ask(room, lamp, { junk, note, goal }) {
    const saw = Object.fromEntries(CLUES.map((c) => [c, 0])), said = {}, share = (junk ? 0.42 : 1); let read = 0, looked = 0;
    for (let n = 0; n < PEOPLE; n++) { const seen = {}, reads = note && U.hash(n, 71, 3) < 0.95 * lit(lamp, NOTE); if (reads) read++; CLUES.forEach((c, k) => { const light = Math.max(lit(lamp, SPOTS[c]), c === 'window' ? 0.8 : 0); if (room[c] && U.hash(n, k * 13 + 5, 9) < 1 - Math.exp(-2.7 * light * STRIKING[c] * share * (reads ? 0.12 : 1))) { seen[c] = true; saw[c]++; looked++; } }); const s = reads ? goal : guess(seen); said[s] = (said[s] || 0) + 1; }
    const list = Object.entries(said).sort((a, b) => (a[0] === 'none') - (b[0] === 'none') || b[1] - a[1]), best = list[0]; return { saw, said, list, read, looked: looked / PEOPLE, top: best && best[0] !== 'none' && best[1] >= PEOPLE / 2 ? best[0] : null };
  }

  // ---------------------------------------------------------------- what the figures of light do in each story: moments, trails, and when each thing changes
  const yaw = (dx, dz) => -Math.atan2(dz, dx), curve = (p, u) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
  const PATH = [[-2.05, -1.72], [-2.25, -1.15], [-2.05, -0.6], [-1.55, -0.28], [-1.15, -0.14]];
  function bird(play, room, from, hue) {
    const way = room.window ? [[1.55, 1.05, -0.55], [0.9, 1.55, 0.0], [-0.2, 1.95, -0.1], [-1.3, 1.98, -0.9], [-2.3, 1.95, -2.35], [-2.9, 2.3, -3.6]] : [[1.55, 1.05, -0.55], [0.9, 1.6, 0.1], [0.4, 2.05, -0.5], [1.3, 2.35, -1.2], [2.3, 2.6, -1.7], [3.1, 2.42, -1.95]];
    for (let k = 0; k < 7; k++) { const u = 0.04 + k * 0.128, p = curve(way, u), q = curve(way, Math.min(1, u + 0.03)); play.moments.push({ part: k % 2 ? 'bird_down' : 'bird_up', p, yaw: yaw(q[0] - p[0], q[2] - p[2]), pitch: Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])), t: from + u * 1.7, hue, size: 1.15 }); }
    play.trails.push({ way, t0: from, t1: from + 1.7, hue, wide: 0.022 });
  }
  function act(story, room) {
    const play = { moments: [], trails: [], cue: {}, long: 0 }, m = (part, x, y, z, turn, t, hue, pitch = 0, size = 1) => play.moments.push({ part, p: [x, y, z], yaw: turn, pitch, t, hue, size }), { hue } = STORIES[story] || {}, cue = (c) => Object.assign(play.cue, c);
    if (story === 'cat' || story === 'prowl') {
      if (room.window) { m('cat_crouch', -2.3, 0.985, -2.28, yaw(0.1, 1), 0.5, hue); m('cat_leap', -2.2, 0.42, -1.9, yaw(0.1, 1), 0.85, hue, -0.75); }
      m('cat_run', -2.22, 0, -1.02, yaw(0.05, 1), 1.2, hue); m('cat_leap', -1.68, -0.08, -0.36, yaw(1, 0.5), 1.55, hue, 0.12); m('cat_crouch', CHAIR[0], 0.51, CHAIR[1], 0, 2.0, hue); m('cat_leap', -0.12, 0.62, -0.12, 0, 2.4, hue, 0.22);
      cue({ window: 0.15, prints: 0.95, chair: 2.25, vase: 2.6, cage: 3.05 }); const way = [...(room.window ? [[-2.3, 1.2, -2.3], [-2.2, 0.7, -1.85]] : []), [-2.22, 0.2, -1.1], [-1.7, 0.2, -0.38], [-1.15, 0.45, -0.14], [CHAIR[0], 0.72, CHAIR[1]], [-0.15, 1.08, -0.12], [0.6, 0.95, -0.2], [0.98, 1.05, -0.3]]; play.trails.push({ way, t0: room.window ? 0.5 : 1.0, t1: 2.85, hue, wide: 0.024 });
      m('cat_reach', 1.06, 0.757, -0.34, yaw(1, -0.34), 2.9, hue); if (story === 'cat') bird(play, room, 3.25, C.yellow); play.long = story === 'cat' ? 5.2 : 3.4;
    } else if (story === 'bird' || story === 'chase') {
      cue({ window: 0.1, cage: 0.5, vase: 1.3, chair: 1.5, prints: 0.3 }); bird(play, room, 0.75, C.yellow); if (story === 'chase') { m('man_shout', 0.95, 0, 0.95, yaw(-1, -0.05), 0.55, hue); m('man_push', 0.0, 0, 1.0, yaw(-1, -0.15), 1.15, hue); m('man_push', -1.35, 0, 0.55, yaw(-1, -1.1), 1.9, hue); m('man_shout', -2.15, 0, -0.75, yaw(-0.2, -1), 2.6, hue); play.trails.push({ way: [[1.0, 1.0, 0.95], [0.0, 0.95, 1.0], [-1.3, 0.95, 0.55], [-2.1, 1.0, -0.7]], t0: 0.55, t1: 2.6, hue, wide: 0.024 }); } play.long = 3.1;
    } else if (story === 'wind') {
      cue({ window: 0.2, vase: 1.05, chair: 1.35, cage: 1.6, prints: 0.3 }); for (let k = 0; k < 13; k++) { const a = (U.hash(k, 1, 4) - 0.5) * 1.0, b = (U.hash(k, 2, 4) - 0.5) * 1.3, c = U.hash(k, 3, 4), end = k % 3; play.trails.push({ way: [[-2.3 + a * 0.9, 1.75 + b, -2.7], [-1.9 + a, 1.45 + b * 0.8, -1.4], [-1.1 + a * 0.5, 1.05 + b * 0.6, -0.4 + a], [-0.1, 0.95 + b * 0.5, 0.1 + a], [0.8 + c * 0.4, 1.15 + b * 0.6, 0.4 + a], end ? [1.9 + c, 1.5 + b, 0.2 + a * 1.5] : [0.9, 1.9 + b * 0.3, -0.5 + a], end ? [3.0 + c * 0.5, 1.3 + b, 0.7 + a] : [-0.1, 1.7 + b * 0.3, -0.9 + a]], t0: 0.25 + c * 0.7, t1: 1.9 + c * 0.7, hue, wide: 0.010 + 0.010 * c }); } play.long = 2.9;
    } else if (story === 'fight') {
      cue({ window: 0.2, chair: 1.35, vase: 1.55, prints: 0.3, cage: 1.7 }); m('man_shout', -1.75, 0, 0.55, yaw(1, 0.1), 0.35, hue); m('man_shout', 0.35, 0, 0.8, yaw(-1, -0.1), 0.75, C.yellow); m('man_push', -0.95, 0, 0.65, yaw(1, 0.1), 1.25, hue); m('man_back', 0.62, 0, 0.85, yaw(-1, -0.1), 1.45, C.yellow); m('man_back', 1.55, 0, 0.95, yaw(-1, -0.1), 2.0, C.yellow, 0.18); play.trails.push({ way: [[-1.75, 1.0, 0.55], [-1.3, 0.95, 0.6], [-0.9, 0.9, 0.65]], t0: 0.35, t1: 1.25, hue, wide: 0.022 }, { way: [[0.35, 1.0, 0.8], [0.62, 1.0, 0.85], [1.1, 0.95, 0.9], [1.55, 0.95, 0.95]], t0: 0.9, t1: 2.0, hue: C.yellow, wide: 0.022 }); play.long = 2.7;
    } else if (story === 'drop') { cue({ window: 0.1, vase: 0.75, prints: 0.2, chair: 0.4, cage: 0.4 }); m('man_shout', -0.35, 0, 0.75, yaw(1, -0.3), 0.35, hue); m('man_back', -0.75, 0, 0.95, yaw(1, -0.1), 1.0, hue); play.long = 1.9; }
    else if (story === 'hurry') { cue({ window: 0.1, chair: 0.6, prints: 0.2, vase: 0.4, cage: 0.4 }); m('man_push', -0.6, 0, 0.25, yaw(0.3, 1), 0.5, hue); m('man_push', -0.2, 0, 1.15, yaw(0.35, 1), 1.0, hue); play.trails.push({ way: [[-0.7, 0.95, 0.0], [-0.3, 0.95, 0.9], [0.1, 0.95, 2.0], [0.2, 0.95, 3.2]], t0: 0.4, t1: 1.6, hue, wide: 0.024 }); play.long = 1.9; }
    return play;
  }

  // ---------------------------------------------------------------- the demo: the room, the lamp, and the tour that plays by itself
  const camera = new T.PerspectiveCamera(30.5, W / VIEW, 0.5, 40); camera.position.set(0.05, 2.05, 7.3); camera.lookAt(-0.05, 1.18, -0.5); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const screen = (p) => GL.toScreen(p, camera, 0, 0, W, VIEW) || [-99, -99];
  const lampAt = (mx) => { const v = new T.Vector3((mx / W) * 2 - 1, 0.6, 0.5).unproject(camera).sub(camera.position), k = (LAMP_Z - camera.position.z) / v.z; return clamp(camera.position.x + v.x * k, -3.2, 3.2); };
  const READ = 0, BACK = 1, PLAY = 2, HOLD = 3, FADE = 4, START = 2.75, BEST = 0.15;
  const whole = () => Object.fromEntries(CLUES.map((c) => [c, true])), wish = (P) => ({ junk: P.junk, note: P.note, goal: GOALS[P.tell] });
  function init(P = { tell: Object.keys(GOALS)[0], note: false, junk: false }) {
    const S = { t: 0, room: whole(), show: Object.fromEntries(CLUES.map((c) => [c, 1])), lamp: START, to: START, speed: 0, tilt: 0, swing: 0, mode: READ, since: 0, clock: 0, play: null, drag: null, over: null, hand: null, rest: 0, tour: { k: 0, t: 0 }, key: '', bars: {} }; S.answer = ask(S.room, S.lamp, wish(P)); S.key = keyOf(S, P); return S;
  }
  const keyOf = (S, P) => JSON.stringify([S.room, P.tell, P.note, P.junk, Math.round(S.to * 20)]);
  const TOUR = [{ wait: 9 }, { lamp: BEST, wait: 15 }, { clue: 'prints', wait: 12 }, { clue: 'cage', wait: 11 }, { clue: 'window', wait: 11 }];
  const HANDLE = { window: [-2.3, 1.8, -2.3], prints: [-2.1, 0, -0.85], chair: [-0.85, 0.1, 0.62], vase: VASE, cage: [1.85, 1.0, -0.65] };
  const placeOf = (S, c) => (c === 'vase' && S.room.vase ? [PIECES[0], 0.05, PIECES[1]] : c === 'chair' && !S.room.chair ? [CHAIR[0], 0.5, CHAIR[1]] : HANDLE[c]);
  function pick(S, mx, my) { let best = null, least = 40; for (const c of CLUES) { const [x, y] = screen(placeOf(S, c)), d = Math.hypot(mx - x, my - y) - (c === 'window' || c === 'cage' ? 10 : 0); if (d < least) { least = d; best = c; } } return best; }
  function tour(S, dt) {
    const c = S.tour, step = TOUR[c.k]; if (!c.k && !c.t && c.again) { S.room = whole(); S.to = START; } c.again = true; c.t += dt; const busy = step.lamp !== undefined ? 3 : step.clue ? 1.4 : 0;
    if (busy && c.t < busy) {
      if (step.clue) { const p = screen(placeOf(S, step.clue)), v = soft(c.t / 0.85); if (!c.did) c.spot = p; S.hand = [lerp(c.spot[0] + 50, c.spot[0], v), lerp(c.spot[1] + 60, c.spot[1], v), Math.min(1, c.t * 4)]; if (c.t > 0.95 && !c.did) { c.did = true; S.room[step.clue] = !S.room[step.clue]; } }
      else { S.to = lerp(START, step.lamp, soft((c.t - 0.8) / 1.8)); const p = screen([S.lamp, 2.62, LAMP_Z]), v = soft(c.t / 0.7); S.hand = [lerp(p[0] - 40, p[0], v), lerp(p[1] + 70, p[1] + 6, v), Math.min(1, c.t * 4)]; }
    }
    if (c.t > busy + step.wait) { c.k = (c.k + 1) % TOUR.length; c.t = 0; c.did = false; }
  }
  const go = (S, mode) => { S.mode = mode; S.since = 0; };
  function update(S, dt, P, I) {
    S.t += dt; S.since += dt; S.hand = null; const m = I.mouse;
    if (!I.auto) {
      S.rest = 25; S.tour = { k: 0, t: 0, again: true }; const inside = m.inside && m.y < VIEW; S.over = S.drag ? null : inside ? pick(S, m.x, m.y) : null;
      if (m.clicked && m.y < VIEW) S.drag = { x: m.x, clue: pick(S, m.x, m.y), far: false, off: 0 }; const d = S.drag;
      if (d) { if (!d.far && (Math.abs(m.x - d.x) > 7 || (!d.clue && m.down))) { d.far = true; const lx = screen([S.lamp, 2.6, LAMP_Z])[0]; d.off = Math.abs(d.x - lx) < 60 || d.clue ? S.lamp - lampAt(d.x) : 0; } if (m.down && d.far) S.to = clamp(lampAt(m.x) + d.off, -3.2, 3.2); if (!m.down) { S.drag = null; if (d.clue && !d.far) S.room[d.clue] = !S.room[d.clue]; } }
    } else { S.drag = S.over = null; S.rest -= dt; if (S.rest <= 0) tour(S, dt); }
    const before = S.speed; S.lamp = near(S.lamp, S.to, 7, dt); S.speed = (S.lamp - (S.old ?? S.lamp)) / dt; S.old = S.lamp; const pull = clamp((S.speed - before) / dt, -14, 14); S.swing += (-6.6 * S.tilt - 1.15 * S.swing - pull * 0.42) * dt; S.tilt = clamp(S.tilt + S.swing * dt, -0.22, 0.22);
    const key = keyOf(S, P); if (key !== S.key) { S.key = key; S.answer = ask(S.room, S.to, wish(P)); go(S, READ); S.clock = 0; } const a = S.answer;
    if (S.mode === READ) { if (S.since > (S.drag ? 99 : 2.4) && a.top) { S.story = a.top; S.play = act(a.top, S.room); S.fresh = true; go(S, BACK); } }
    else if (S.mode === BACK) { if (S.since > 1.5) go(S, PLAY); }
    else if (S.mode === PLAY) { if (S.since > S.play.long) go(S, HOLD); }
    else if (S.mode === HOLD) { if (S.since > 2.6) go(S, FADE); }
    else if (S.since > 2.2) go(S, READ);
    S.clock = S.mode === PLAY ? S.since : S.mode === HOLD || S.mode === FADE ? S.play.long : 0; S.glow = near(S.glow ?? 0, S.mode === PLAY || S.mode === HOLD ? 1 : 0, 5, dt);
    for (const c of CLUES) { let to = S.room[c] ? 1 : 0; if (to && (S.mode === BACK || (S.mode === PLAY && S.since < (S.play.cue[c] ?? 0)))) to = 0; const pace = c === 'prints' ? 0.9 : S.mode === BACK ? 1.1 : 1.9; S.show[c] = clamp(S.show[c] + clamp(to - S.show[c], -pace * dt, pace * dt), 0, 1); }
    for (const c of CLUES) S.bars[c] = near(S.bars[c] ?? a.saw[c], S.answer.saw[c], 9, dt); S.note = near(S.note ?? 0, P.note ? 1 : 0, 9, dt); S.junk = near(S.junk ?? 0, P.junk ? 1 : 0, 7, dt);
  }

  // ---------------------------------------------------------------- shaders
  const MOON = [0.15, 0.80, -0.50], num = (v) => v.toFixed(3);
  const SURFACE = `${NOISE} ${BUMP} ${SHADOW} uniform float uTime, uWet, uOpen; uniform vec3 uSource, uAxis, uGhostAt, uGhostHue;
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    float moonlit(vec3 p, vec3 L) { vec3 q = p + L * ((${num(PANE.z)} - p.z) / L.z); vec2 c = abs(q.xy - vec2(${num((PANE.x0 + PANE.x1) / 2)}, ${num((PANE.y0 + PANE.y1) / 2)})), h = vec2(${num((PANE.x1 - PANE.x0) / 2)}, ${num((PANE.y1 - PANE.y0) / 2)}); vec2 in2 = smoothstep(h + 0.05, h - 0.07, c); float bars = min(smoothstep(0.02, 0.07, c.x), smoothstep(0.02, 0.06, abs(abs(q.y - 1.77) - 0.26))); return in2.x * in2.y * mix(bars, 1.0, uOpen) * (0.8 + 0.35 * noise(vec2(q.x * 9.0, q.y * 3.0 + uTime * 2.6))); }
    vec3 night(vec2 p) {
      vec3 c = mix(vec3(0.055, 0.105, 0.190), vec3(0.015, 0.035, 0.085), smoothstep(1.0, 3.4, p.y)); float d = length(p - vec2(-2.72, 2.42)); c += vec3(0.55, 0.68, 0.85) * (smoothstep(0.20, 0.17, d) * 1.7 + 0.32 * exp(-d * 2.3));
      c *= 0.75 + 0.5 * cloudy(p * vec2(1.4, 3.0) + uTime * 0.03); float col = floor(p.x * 2.6), top = 1.18 + 0.38 * hash(vec2(col, 3.0)); if (p.y < top) { vec2 w = vec2(p.x * 13.0, p.y * 8.0); c = vec3(0.012, 0.020, 0.045) + vec3(1.0, 0.62, 0.24) * step(0.82, hash(floor(w))) * step(0.35, fract(w.x)) * step(0.35, fract(w.y)) * 0.65; }
      vec2 r = vec2(p.x * 26.0 + p.y * 3.0, p.y * 1.5 + uTime * 5.0); float n = hash(floor(vec2(r.x, r.y + hash(vec2(floor(r.x), 2.0)) * 9.0))); return c + vec3(0.30, 0.42, 0.60) * step(0.86, n) * smoothstep(0.5, 0.0, abs(fract(r.x) - 0.5)) * 0.34;
    }
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; if (!gl_FrontFacing) N = -N; float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), shine = 0.06, tight = 26.0, thin = 0.05; bool floorish = vAt.y < 0.03 && N.y > 0.8;
      if (kind == 22.0) { gl_FragColor = vec4(night(vAt.xy), 1.0); return; } if (kind == 2.0) { gl_FragColor = vec4(vPaint * vec3(3.4, 2.5, 1.5), 1.0); return; }
      if (kind == 11.0) { vec2 q = abs(N.z) > 0.5 ? vAt.xy : vAt.zy; q *= 2.7; q.y += 0.5 * mod(floor(q.x), 2.0); vec2 c = fract(q) - 0.5; float r = length(c * vec2(1.25, 0.9)), a = atan(c.y, c.x), leaf = smoothstep(0.03, -0.03, r - 0.17 - 0.09 * cos(a * 4.0)) - smoothstep(0.02, -0.02, r - 0.07), stem = smoothstep(0.03, 0.01, abs(abs(c.x) - 0.42 - 0.05 * sin(q.y * 6.2832))); base = mix(base, base * vec3(1.55, 1.45, 1.05) + vec3(0.02, 0.015, 0.0), clamp(leaf + stem * 0.8, 0.0, 1.0) * 0.75); base *= 0.92 + 0.12 * noise(vAt.xy * 3.0); shine = 0.10; }
      else if (kind == 12.0) { vec2 q = floorish ? vec2(vAt.z * 0.55, vAt.x * 5.2) : vec2(vOwn.x + vOwn.z * 0.7, vOwn.y * 5.0 + vOwn.x * 2.0); float row = floor(q.y), g = noise(vec2(q.x * 3.0 + row * 9.0, q.y * 7.0)), end = abs(fract(q.x + hash(vec2(row, 1.0))) - 0.5); base *= 0.76 + 0.36 * g; if (floorish) base *= (0.82 + 0.30 * hash(vec2(row, floor(q.x + hash(vec2(row, 1.0)))))) * mix(0.45, 1.0, smoothstep(0.01, 0.05, fract(q.y)) * smoothstep(0.002, 0.008, end)); shine = floorish ? 0.32 : 0.26; }
      else if (kind == 4.0) { base *= 0.92 + 0.14 * noise(vOwn.xz * 60.0 + vOwn.y * 47.0); shine = 0.0; thin = 0.22; } else if (kind == 1.0) { shine = 1.3; tight = 40.0; } else if (kind == 13.0) base *= 0.95 + 0.1 * noise(vOwn.xy * vec2(3.0, 30.0));
      if (floorish) { float w = smoothstep(0.03, -0.05, length((vAt.xz - vec2(${num(PIECES[0] + 0.05)}, ${num(PIECES[1])})) * vec2(1.0, 1.7)) - (0.42 + 0.14 * (noise(vAt.xz * 4.0) - 0.5) + 0.10 * noise(vAt.xz * 9.0)) * uWet); w *= step(0.02, uWet); base *= mix(1.0, 0.52, w); shine = mix(shine, 2.6, w); tight = mix(tight, 90.0, w); }
      vec3 D = uSource - vAt, L = normalize(D), axis = normalize(uAxis); float down = dot(vAt - uSource, axis), off = length(vAt - uSource - axis * down) / max(down * ${num(SPREAD)}, 0.01), cone = smoothstep(${num(OUTER)}, ${num(INNER)}, off) * step(1.60, down); float s = cone > 0.0 ? sunlit(vAt, N) : 0.0;
      float d = max((dot(N, L) + thin) / (1.0 + thin), 0.0); vec3 lamp = vec3(1.0, 0.70, 0.38) * cone * s * 24.0 / dot(D, D);
      vec3 M = normalize(vec3(${MOON.map(num).join(', ')})); float moon = N.z > -0.9 ? moonlit(vAt, M) : 0.0;
      vec3 pool = vec3(uSource.x, 0.4, uSource.z); float spill = 1.0 / (1.0 + 0.32 * dot(vAt - pool, vAt - pool));
      vec3 light = mix(vec3(0.030, 0.034, 0.060), vec3(0.042, 0.066, 0.115), N.y * 0.5 + 0.5) * (0.30 + 0.70 * ao) + vec3(0.200, 0.115, 0.055) * spill * ao * (0.75 - 0.35 * N.y) + lamp * d * (0.55 + 0.45 * ao) + vec3(0.36, 0.58, 0.95) * moon * max(dot(N, M) + 0.05, 0.0) * 1.3;
      vec3 G = uGhostAt - vAt; light += uGhostHue * max(dot(N, normalize(G)) * 0.7 + 0.3, 0.0) * ao / (0.55 + 3.4 * dot(G, G));
      vec3 c = base * light + vec3(1.0, 0.80, 0.55) * pow(max(dot(N, normalize(L + V)), 0.0), tight) * shine * cone * s * 0.65 + vec3(0.40, 0.60, 0.95) * pow(max(dot(N, normalize(M + V)), 0.0), tight) * shine * moon * 0.5 + uGhostHue * pow(max(dot(N, normalize(normalize(G) + V)), 0.0), 24.0) * shine * 0.30 / (0.6 + 3.0 * dot(G, G)); gl_FragColor = vec4(c, 1.0);
    }`;
  const LIGHT_VERTEX = 'varying vec3 vN, vAt, vC; void main() { vec4 p = instanceMatrix * vec4(position, 1.0); vN = mat3(instanceMatrix) * normal; vC = instanceColor; vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const FIGURE = `${NOISE} uniform float uTime; varying vec3 vN, vAt, vC; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vAt))), grain = noise3(vAt * 14.0 + vec3(0.0, -uTime * 0.9, 0.0)); gl_FragColor = vec4(vC * (0.10 + 0.16 * grain + 1.55 * pow(f, 2.1)), 0.0); }`;
  const TRAIL_VERTEX = 'attribute vec3 hue; attribute vec2 when; varying vec3 vC; varying vec2 vW; void main() { vC = hue; vW = when; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const TRAIL = 'uniform float uClock, uGlow; varying vec3 vC; varying vec2 vW; void main() { float age = uClock - vW.x; if (age < 0.0) discard; float a = 1.0 - vW.y * vW.y; gl_FragColor = vec4(vC * a * (a * 0.55 + 3.0 * exp(-age * 7.0)) * uGlow, 0.0); }';
  const CARD_VERTEX = 'varying vec2 vQ; varying vec3 vC, vAt; void main() { vQ = position.xy; vC = instanceColor; vec4 p = instanceMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  // Wet paws and lost feathers, both lit by the lamp.
  const LAMPLIGHT = `uniform vec3 uSource, uAxis; float cone(vec3 p) { vec3 a = normalize(uAxis), q = p - uSource; float down = dot(q, a); return smoothstep(${num(OUTER)}, ${num(INNER)}, length(q - a * down) / (down * ${num(SPREAD)})); }`;
  const PRINT = `${LAMPLIGHT} varying vec2 vQ; varying vec3 vC, vAt; void main() { float d = length(vQ * vec2(1.0, 1.1) - vec2(0.0, -0.30)) - 0.40; for (int k = 0; k < 4; k++) { float x = (float(k) - 1.5) * 0.40; d = min(d, length((vQ - vec2(x, 0.52 - x * x * 0.55)) * vec2(1.25, 0.9)) - 0.19); } if (d > 0.0 || vC.r < 0.02) discard; float e = smoothstep(0.0, -0.10, d); gl_FragColor = vec4(mix(vec3(0.020, 0.010, 0.008), vec3(0.010, 0.006, 0.006), e) * (0.5 + 1.2 * cone(vAt)) + vec3(0.9, 0.66, 0.40) * smoothstep(-0.10, -0.03, d) * smoothstep(0.0, -0.05, d) * step(0.0, vQ.y) * cone(vAt) * 0.45, 1.0); }`;
  const FEATHER = `${LAMPLIGHT} varying vec2 vQ; varying vec3 vC, vAt; void main() { float y = vQ.y, w = 0.42 * sqrt(max(0.0, 1.0 - y * y)) * (0.75 - 0.35 * y); if (abs(vQ.x) > w) discard; gl_FragColor = vec4(vC * (0.75 + 0.25 * smoothstep(0.02, 0.09, abs(vQ.x))) * (0.10 + 1.15 * cone(vAt)), 1.0); }`;
  const BEAM = `${NOISE} uniform float uTime; varying vec2 vQ; varying vec3 vC, vAt; void main() { float down = 0.5 - vQ.y * 0.5, wide = mix(0.36, 1.0, down), e = abs(vQ.x) / wide; float a = smoothstep(1.0, 0.25, e) * exp(-down * 1.9) * smoothstep(0.0, 0.03, down); a *= 0.75 + 0.5 * cloudy(vAt.xy * 1.6 + vec2(uTime * 0.05, uTime * 0.02)); gl_FragColor = vec4(vC * a, 0.0); }`;
  const DUST = 'varying vec2 vQ; varying vec3 vC, vAt; void main() { float a = smoothstep(1.0, 0.0, length(vQ)); gl_FragColor = vec4(vC * a * a, 0.0); }';

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null; const FIGURES = ['cat_crouch', 'cat_leap', 'cat_run', 'cat_reach', 'bird_up', 'bird_down', 'man_shout', 'man_push', 'man_back'], STEPS = 44, TRAILS = 14, STEPPED = Array.from({ length: 11 }, (_, k) => { const u = k / 10.6, p = curve(PATH, u), q = curve(PATH, u + 0.03), l = Math.hypot(q[0] - p[0], q[1] - p[1]), s = k % 2 ? 0.075 : -0.075; return { x: p[0] - ((q[1] - p[1]) / l) * s, z: p[1] + ((q[0] - p[0]) / l) * s, turn: Math.atan2(q[0] - p[0], q[1] - p[1]) }; });
  function build(art) {
    const phone = matchMedia('(pointer: coarse)').matches, film = Levels.studio({ shadow: phone ? 1024 : 2048 }), eye = new T.Vector3(0, SOURCE, LAMP_Z);
    const u = { uTime: { value: 0 }, uWind: { value: 0 }, uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: 460 }, uSource: { value: eye }, uAxis: { value: new T.Vector3(0, -1, 0) }, uWet: { value: 0 }, uOpen: { value: 1 }, uGhostAt: { value: new T.Vector3() }, uGhostHue: { value: new T.Vector3() }, uClock: { value: 0 }, uGlow: { value: 0 } };
    const scene = new T.Scene(), skin = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, uniforms: u, side: T.DoubleSide }), add = (m) => { m.frustumCulled = false; scene.add(m); return m; }, one = (k) => add(new T.Mesh(art[k].geo, skin)), plane = new T.PlaneGeometry(2, 2);
    const cards = (fragmentShader, n, more = {}) => { const m = add(new T.InstancedMesh(plane, new T.ShaderMaterial({ vertexShader: CARD_VERTEX, fragmentShader, uniforms: u, side: T.DoubleSide, ...more }), n)); for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color(1, 1, 1)); return m; };
    const G = { film, u, scene, art, room: one('room'), cage: one('cage'), cagedoor: one('cagedoor'), bird: one('bird'), chair: one('chair'), flowers: one('flowers'), sashes: [one('sash'), one('sash')], curtains: [one('curtain'), one('curtain')], lamp: one('lamp'), note: one('note'), junk: one('junk'), shards: Array.from({ length: 12 }, (_, k) => one(`shard${k}`)), figures: {} };
    const sky = add(new T.Mesh(Levels.dress(new T.PlaneGeometry(6, 5), '#ffffff', 22), skin)); sky.position.set(-2.4, 1.8, -3.6); G.sky = sky;
    const hollow = new T.ShaderMaterial({ vertexShader: LIGHT_VERTEX, fragmentShader: 'varying vec3 vN, vAt, vC; void main() { gl_FragColor = vec4(vC * 0.0, 0.0); }', transparent: true, depthWrite: true, blending: 5, blendSrc: 200, blendDst: 201 }), glowing = new T.ShaderMaterial({ vertexShader: LIGHT_VERTEX, fragmentShader: FIGURE, uniforms: u, ...OVER });
    for (const f of FIGURES) { const make = (mat, order) => { const m = add(new T.InstancedMesh(art[f].geo, mat, 6)); for (let i = 0; i < 6; i++) m.setColorAt(i, new T.Color(1, 1, 1)); m.renderOrder = order; m.count = 0; return m; }; G.figures[f] = [make(hollow, 7), make(glowing, 8)]; }
    const n = TRAILS * STEPS * 2, trail = new T.BufferGeometry(), index = []; for (const [k, s] of [['position', 3], ['hue', 3], ['when', 2]]) trail.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s)); for (let a = 0; a < TRAILS; a++) for (let i = 0; i < STEPS - 1; i++) { const k = (a * STEPS + i) * 2; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } trail.setIndex(index); G.trail = add(new T.Mesh(trail, new T.ShaderMaterial({ vertexShader: TRAIL_VERTEX, fragmentShader: TRAIL, uniforms: u, side: T.DoubleSide, ...OVER }))); G.trail.renderOrder = 6;
    G.prints = cards(PRINT, STEPPED.length, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); G.feathers = cards(FEATHER, 7); G.beam = cards(BEAM, 1, OVER); G.beam.renderOrder = 9; G.dust = cards(DUST, 60, OVER); G.dust.renderOrder = 10;
    G.eye = new T.PerspectiveCamera(72, 1, 1.75, 5.4); G.unlit = [G.lamp, G.sky, G.trail, G.beam, G.dust, G.feathers, G.prints, ...Object.values(G.figures).flat()]; return G;
  }
  const Q = new T.Object3D(), A = new T.Matrix4(), B = new T.Matrix4(), hue = new T.Color(), at3 = new T.Vector3(), side = new T.Vector3(), ahead = new T.Vector3();
  const seat = (m, x, y, z, a = 0, b = 0, c = 0, s = 1) => { m.position.set(x, y, z); m.rotation.set(a, b, c, 'YXZ'); m.scale.setScalar(s); };
  const flat = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
  function trails(G, play) {
    const { position, hue: tint, when } = G.trail.geometry.attributes; position.array.fill(0); let n = 0;
    for (const tr of play.trails.slice(0, TRAILS)) { hue.set(tr.hue); for (let i = 0; i < STEPS; i++) { const u = i / (STEPS - 1), p = curve(tr.way, u), q = curve(tr.way, Math.min(1, u + 0.01)), o = curve(tr.way, Math.max(0, u - 0.01)); at3.set(...p); ahead.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); side.copy(camera.position).sub(at3).cross(ahead).normalize().multiplyScalar(tr.wide * (0.35 + 0.65 * Math.sin(Math.PI * u))); for (const s of [1, -1]) { position.setXYZ(n, p[0] + side.x * s, p[1] + side.y * s, p[2] + side.z * s); tint.setXYZ(n, hue.r, hue.g, hue.b); when.setXY(n, lerp(tr.t0, tr.t1, u), s); n++; } } }
    for (const a of [position, tint, when]) a.needsUpdate = true;
  }
  function vase(G, p) {   // it tips off the table, lands and breaks
    const fall = clamp(p / 0.5, 0, 1), burst = clamp((p - 0.5) / 0.5, 0, 1), out = 1 - (1 - burst) ** 2, bx = lerp(VASE[0], PIECES[0] + 0.05, fall), bz = lerp(VASE[2], PIECES[1] - 0.05, Math.sqrt(fall)), by = VASE[1] * (1 - fall * fall) + 0.10 * soft(fall); Q.position.set(bx, by, bz); Q.rotation.set(1.75 * soft(fall), 0, 0.4 * fall); Q.scale.setScalar(1); Q.updateMatrix(); A.copy(Q.matrix);
    G.shards.forEach((m, k) => { const j = G.art[`shard${k}`].joint, h = (n) => U.hash(k, n, 2), a = (k / 12) * TAU + h(1), r = 0.12 + 0.42 * h(2); at3.set(...j).applyMatrix4(A); const low = 0.035 + 0.02 * h(3); m.position.set(lerp(at3.x, PIECES[0] + r * Math.cos(a) * 1.15, out), lerp(at3.y, low, out) + 0.24 * h(4) * Math.sin(Math.PI * burst), lerp(at3.z, PIECES[1] + r * Math.sin(a) * 0.62, out)); m.rotation.set(lerp(1.75 * soft(fall), (h(5) - 0.5) * 2.8, out), lerp(0, h(6) * TAU, out), lerp(0.4 * fall, (h(7) - 0.5) * 2.4, out)); });
    seat(G.flowers, lerp(bx, PIECES[0] - 0.12, out), lerp(by + 0.02, 0.07, out), lerp(bz, PIECES[1] - 0.16, out), lerp(1.75 * soft(fall), 1.52, out), lerp(0, 1.0, out), 0); G.u.uWet.value = out * 0.95;
  }
  function pose(G, S) {
    const { u } = G, w = S.show, t = S.t, gust = S.mode === PLAY && S.story === 'wind' ? 1 : 0; u.uTime.value = t; u.uClock.value = S.clock; u.uGlow.value = S.glow || 0; const open = soft(w.window * 1.0), slam = open + 0.05 * Math.sin(t * 2.1) * open; u.uOpen.value = open; G.gust = near(G.gust ?? 0, gust, 3, 0.016); u.uWind.value = 0.012 + open * (0.10 + 0.20 * G.gust);
    G.sashes.forEach((m, k) => { seat(m, k ? PANE.x1 - 0.055 : PANE.x0 + 0.055, PANE.y0 + 0.045, PANE.z + 0.07, 0, (k ? 1 : -1) * slam * 1.95); m.scale.set(k ? -1 : 1, 1, 1); }); G.curtains.forEach((m, k) => seat(m, k ? PANE.x1 - 0.14 : PANE.x0 - 0.32, 2.75, -2.2, -open * (0.13 + 0.05 * Math.sin(t * 1.3 + k) + 0.55 * G.gust), 0, (k ? -1 : 1) * 0.02));
    const c = w.chair, tip = c < 0.75 ? (c / 0.75) ** 2 : 1 - 0.05 * Math.sin(((c - 0.75) / 0.25) * Math.PI); Q.position.set(CHAIR[0], 0, CHAIR[1] + 0.2); Q.rotation.set(0, 0, 0); Q.scale.setScalar(1); Q.updateMatrix(); A.copy(Q.matrix).multiply(B.makeRotationX(tip * 1.565)).multiply(B.makeTranslation(0, 0, -0.2)).multiply(B.makeRotationY(-0.12 * (1 - tip))); G.chair.matrixAutoUpdate = false; G.chair.matrix.copy(A); G.chair.matrixWorldNeedsUpdate = true;
    vase(G, w.vase); G.cage.position.set(...CAGE); seat(G.cagedoor, CAGE[0] - 0.267, CAGE[1], CAGE[2] + 0.042, 0, -1.01 - 1.95 * soft(w.cage * 1.3) - 0.04 * Math.sin(t * 1.7) * w.cage); const hop = Math.max(0, Math.sin(t * 2.3)) ** 12; seat(G.bird, CAGE[0] - 0.02, CAGE[1] + 0.21 + 0.03 * hop, CAGE[2] + 0.01, 0, Math.PI + 0.5 + 0.3 * Math.sin(t * 0.7), 0, Math.max(0.001, 1 - soft(w.cage * 2.4)));
    seat(G.note, NOTE[0], 0.757 + 0.25 * (1 - S.note), NOTE[2], 0, -0.1, 0, Math.max(0.001, S.note)); G.note.visible = S.note > 0.02; seat(G.junk, 0, 0, 0); G.junk.scale.set(1, Math.max(0.001, S.junk), 1); G.junk.visible = S.junk > 0.02;
    seat(G.lamp, S.lamp, PIVOT, LAMP_Z, 0, 0, S.tilt); const dx = Math.sin(S.tilt), dy = -Math.cos(S.tilt); u.uAxis.value.set(dx, dy, 0); u.uSource.value.set(S.lamp - dx * 0.3, PIVOT - dy * 0.3, LAMP_Z); G.eye.position.copy(u.uSource.value); G.eye.up.set(0, 0, -1); G.eye.lookAt(S.lamp + dx * 3, PIVOT + dy * 3, LAMP_Z); G.eye.updateMatrixWorld(); G.eye.updateProjectionMatrix(); u.uShadowView.value.multiplyMatrices(G.eye.projectionMatrix, G.eye.matrixWorldInverse);
    let n = 0; STEPPED.forEach((s, k) => { if (w.prints * 11.5 < k + 0.5) return; Q.position.set(s.x, 0.006, s.z); Q.rotation.set(-Math.PI / 2, 0, s.turn + Math.PI); Q.scale.set(0.095, 0.15, 1); Q.updateMatrix(); G.prints.setMatrixAt(n, Q.matrix); G.prints.setColorAt(n++, hue.setRGB(1, 1, 1)); }); flat(G.prints, n);
    n = 0; const f = clamp((w.cage - 0.15) / 0.85, 0, 1); if (f > 0) for (let k = 0; k < 7; k++) { const a = U.hash(k, 1, 8), b = U.hash(k, 2, 8), on = k < 2, floor = on ? 0.662 : 0.02, x = lerp(1.6, on ? 1.62 + a * 0.4 : 0.95 + a * 1.0, f), z = lerp(-0.5, on ? -0.42 + 0.06 * b : -0.15 + b * 0.75, f); Q.position.set(x + 0.05 * Math.sin(f * 9 + k) * (1 - f), lerp(1.2, floor, f ** 1.4), z); Q.rotation.set(-Math.PI / 2 + (1 - f) * Math.sin(f * 12 + k), 0, a * TAU); Q.scale.setScalar(0.062); Q.updateMatrix(); G.feathers.setMatrixAt(n, Q.matrix); G.feathers.setColorAt(n++, hue.set(k % 3 ? '#ffd23a' : '#ffa53a')); } flat(G.feathers, n);
    if (S.fresh && S.play) { S.fresh = false; trails(G, S.play); } const counts = Object.fromEntries(FIGURES.map((k) => [k, 0])); let gx = 0, gy = 0, gz = 0, gw = 0, gr = 0, gg = 0, gb = 0;
    if (S.play && S.glow > 0.01) for (const m of S.play.moments) { const age = S.clock - m.t; if (age < 0) continue; const flash = Math.exp(-age * 4.2), a = Math.min(1, age * 12) * (0.62 + 1.5 * flash) * S.glow, i = counts[m.part]; if (i >= 6) continue; counts[m.part]++; Q.position.set(...m.p); Q.rotation.set(0, m.yaw, m.pitch, 'YXZ'); Q.scale.setScalar(m.size); Q.updateMatrix(); hue.set(m.hue); const w = flash * S.glow + 0.08 * S.glow; gx += m.p[0] * w; gy += (m.p[1] + (m.part.startsWith('man') ? 1.1 : 0.3)) * w; gz += (m.p[2] + 0.25) * w; gw += w; gr += hue.r * w; gg += hue.g * w; gb += hue.b * w; hue.multiplyScalar(a); for (const f of G.figures[m.part]) { f.setMatrixAt(i, Q.matrix); f.setColorAt(i, hue); } }
    FIGURES.forEach((k) => G.figures[k].forEach((m) => flat(m, counts[k]))); if (gw > 0.001) { u.uGhostAt.value.set(gx / gw, gy / gw, gz / gw); const p = Math.min(1.5, gw) / gw; u.uGhostHue.value.set(gr * p, gg * p, gb * p); } else u.uGhostHue.value.set(0, 0, 0); G.trail.visible = S.glow > 0.01 && !!S.play;
    Q.position.set(S.lamp + dx * 2.6, PIVOT + dy * 2.6, LAMP_Z + 0.05); Q.rotation.set(0, 0, S.tilt); Q.scale.set(1.92, 1.32, 1); Q.updateMatrix(); G.beam.setMatrixAt(0, Q.matrix); G.beam.setColorAt(0, hue.setRGB(0.30, 0.185, 0.085)); flat(G.beam, 1);
    n = 0; for (let k = 0; k < 60; k++) { const a = U.hash(k, 1), b = U.hash(k, 2), d = U.hash(k, 3), y = 0.1 + 2.3 * ((b + t * 0.013) % 1), x = S.lamp + (a - 0.5) * 3.2 + 0.1 * Math.sin(t * 0.4 + k), z = LAMP_Z + (d - 0.3) * 1.8, v = soft((1 - Math.hypot(x - S.lamp, z - LAMP_Z) / (SPREAD * (SOURCE - y))) / 0.3); if (v <= 0) continue; Q.position.set(x, y, z); Q.rotation.set(0, 0, 0); Q.scale.setScalar(0.013); Q.updateMatrix(); G.dust.setMatrixAt(n, Q.matrix); G.dust.setColorAt(n++, hue.setRGB(0.9 * v, 0.6 * v, 0.3 * v)); } flat(G.dust, n);
  }
  function render(ctx, G) { G.film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { glow: 0.62, cut: 0.75, light: 1.25, edge: 0.55, before(r, dark) { const was = G.unlit.map((m) => m.visible); G.unlit.forEach((m) => (m.visible = false)); G.u.uShadow.value = null; r.setRenderTarget(dark); r.render(G.scene, G.eye); G.unlit.forEach((m, k) => (m.visible = was[k])); G.u.uShadow.value = dark.depthTexture; } }); }

  // ---------------------------------------------------------------- the lines below: what people say, and what they noticed
  function head(ctx, x, y, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y - 7.5, 3, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.roundRect(x - 4, y - 3.6, 8, 6.6, [4, 4, 1, 1]); ctx.fill(); }
  function chart(ctx, S, P) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); const a = S.answer, goal = GOALS[P.tell], x0 = 12, right = 410; U.text(ctx, 'What 12 people say happened', x0, VIEW + 21, C.ink, 14.5); U.text(ctx, 'How many noticed it', right, VIEW + 21, C.ink, 14.5);
    a.list.slice(0, 4).forEach(([k, n], i) => { const y = VIEW + 45 + i * 22, s = STORIES[k]; for (let j = 0; j < n; j++) head(ctx, x0 + 5 + j * 11, y, s.hue); U.text(ctx, s.says, x0 + 12 + Math.max(n, 3) * 11, y + 2, k === goal ? C.ink : C.mute, 13.5); });
    CLUES.forEach((c, i) => { const x = right + i * 46, n = a.saw[c], on = S.room[c], y1 = H - 25, tall = 50; ctx.fillStyle = C.bg2; ctx.fillRect(x, y1 - tall, 28, tall); const v = S.bars[c] ?? n; ctx.fillStyle = n >= 9 ? C.good : n >= 5 ? C.yellow : C.bad; ctx.fillRect(x, y1 - (tall * v) / PEOPLE, 28, (tall * v) / PEOPLE); if (on) U.text(ctx, String(n), x + 14, v > 5 ? y1 - 6 : y1 - (tall * v) / PEOPLE - 5, v > 5 ? C.bg : C.ink, 13, 'center'); else U.text(ctx, '–', x + 14, y1 - 6, C.mute, 13, 'center'); U.text(ctx, c, x + 14, H - 9, on ? C.mute : C.line, 11.2, 'center'); });
  }
  const DO = { window: ['shut the window', 'open the window'], prints: ['wipe up the prints', 'let a cat walk in'], chair: ['stand it up', 'knock it over'], vase: ['mend the vase', 'break the vase'], cage: ['put the bird back', 'open the cage'] };
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); const art = Levels.load('parlor'); if (!art || !GL.ok()) { U.text(ctx, GL.ok() ? 'Somebody is lighting the lamp' : 'WebGL is not available in this browser', W / 2, VIEW / 2, C.ink, 14, 'center'); chart(ctx, S, P); return; }
    stage ||= build(art); pose(stage, S); render(ctx, stage); const a = S.answer, acting = S.mode === PLAY || S.mode === HOLD, s = STORIES[S.story];
    if (S.over) { const [x, y] = screen(placeOf(S, S.over)); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 30, 26, 0, 0, TAU); ctx.stroke(); pill(ctx, DO[S.over][S.room[S.over] ? 0 : 1], clamp(x, 80, W - 80), y - 54, C.ink, { align: 'center', dot: false, size: 13 }); }
    pill(ctx, acting ? s.says : S.mode === BACK ? 'a little earlier' : a.top ? 'what happened here?' : S.since > 2 ? (a.said.none === PEOPLE ? 'nobody can tell' : 'they do not agree') : 'what happened here?', W - 12, 10, acting ? s.hue : C.ink, { align: 'right', size: 14, dot: acting }); chart(ctx, S, P); if (S.hand) { ctx.globalAlpha = S.hand[2]; U.pointer(ctx, S.hand[0], S.hand[1]); ctx.globalAlpha = 1; } U.captions = [caption(S, P)];
  }
  function caption(S, P) {
    const a = S.answer, goal = GOALS[P.tell], n = a.said[goal] || 0, want = `${n} of ${PEOPLE} say ${P.tell}`, dark = CLUES.filter((c) => S.room[c] && lit(S.to, SPOTS[c]) < 0.35 && c !== 'window');
    if (a.read > 5) return { color: C.yellow, caption: `${want}, because ${a.read} of them read it on the note. Each noticed ${a.looked.toFixed(1)} things in the room, so the room is only decoration now.` };
    if (n >= 9) return { color: C.good, caption: `${want}. Nobody told them. They saw the traces and joined them up themselves.` };
    if (P.junk) return { color: C.bad, caption: `${want}. The room is full of things that point to nothing, and they take the looks away from the ones that do.` };
    if (dark.length) return { color: C.bad, caption: `${want}. The lamp leaves the ${dark.slice(0, 2).join(' and the ')} in the dark, and a trace nobody sees tells nothing. Drag the lamp.` };
    return { color: C.yellow, caption: `${want}. ${a.top && a.top !== goal ? `Most say: ${STORIES[a.top].says.toLowerCase()}. The room is lit well, but its traces add up to another event.` : 'The traces do not add up to one event yet.'}` };
  }

  define('environmental-storytelling', {
    h: H, fidelity: 'playable', play: { controls: 'drag the lamp, tap a clue', tap: 'Tap' },
    params: [{ k: 'tell', label: 'What the room should tell', type: 'select', options: Object.keys(GOALS), v: Object.keys(GOALS)[0] }, { k: 'note', label: 'Leave a note that explains it', type: 'bool', v: false }, { k: 'junk', label: 'Fill the room with junk', type: 'bool', v: false }],
    hint: 'You stand in the door. Nobody is in the room, but something was. Drag the lamp until all the traces are in its light, and twelve people will tell you what happened. Then the room goes back and plays it. Tap a trace to change it: wipe up the prints, shut the window, stand the chair up. The same room now tells something else. Pick another story below and see how many people you can get to say it. Then leave a note that explains everything, and see how much of the room they still notice.',
    modelNote: 'The twelve people are made up. Each notices a trace more often when it is lit and out of place, then follows fixed rules, such as: prints and an open cage mean a cat. Real people surprise you. Show a room to people who do not know the story, ask what happened, and count.',
    init, update, draw,
  });
})();
