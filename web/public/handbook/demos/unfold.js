// needs: glow
// Godot's editor runs on the engine it edits. Here a small editor with a small game inside comes apart into its nodes. The same
// four scripts work on a button, a panel or the cat, and any node can be hung on any other.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { pill } = Glow;
  const W = U.W, VIEW = 396, H = VIEW + 194, TAU = Math.PI * 2, PX = 92, GAP = 1.9, LAND = -5.0;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- what the nodes look like
  const INK = '#e9eef8', SOFT = '#93a0ba', EDIT = '#79b8ff', GAME = '#8ee28a';
  const round = (c, x, y, w, h, r, fill, stroke) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2.5; c.stroke(); } };
  const write = (c, text, x, y, size, color = INK, align = 'left', weight = 600) => { c.font = U.font(size, weight); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(text, x, y); };
  const panel = (fill, r = 12) => (c, w, h) => { round(c, 1, 1, w - 2, h - 2, r, fill, '#5b6b8c'); };
  const label = (text, size = 30, color = INK, align = 'left') => (c, w, h) => { round(c, 1, 1, w - 2, h - 2, 8, '#26304680', '#5b6b8c60'); write(c, text, align === 'left' ? 10 : w / 2, h / 2 + 1, size, color, align); };
  const button = (paint, fill = '#4a5b80') => (c, w, h) => { round(c, 2, 2, w - 4, h - 4, 12, fill, '#8fa3cc'); paint(c, w, h); };
  const slider = (name, v) => (c, w, h) => { round(c, 1, 1, w - 2, h - 2, 8, '#26304a', '#5b6b8c80'); write(c, name, 12, h * 0.32, 25, SOFT); round(c, 14, h * 0.68, w - 28, 9, 4, '#141a29'); round(c, 14, h * 0.68, (w - 28) * v, 9, 4, EDIT); U.circle(c, 14 + (w - 28) * v, h * 0.68 + 4, 12, INK); };
  const rows = [['Game', 0, GAME], ['Sky', 1], ['Moon', 1], ['Hill', 1], ['House', 1], ['Cat', 1, INK, true], ['Hat', 2], ['Butterfly', 1], ['Score', 1], ['Jump', 1]];
  function treePaint(c, w, h) { round(c, 1, 1, w - 2, h - 2, 8, '#1b2233', '#5b6b8c80'); const step = (h - 16) / rows.length; rows.forEach(([name, deep, color, on], k) => { const y = 8 + step * (k + 0.5), x = 18 + deep * 24; if (on) round(c, 6, y - step / 2 + 2, w - 12, step - 4, 6, '#3b5a94'); U.circle(c, x + 4, y, 7, null, color || GAME); c.lineWidth = 3; c.strokeStyle = deep ? GAME : INK; c.stroke(); write(c, name, x + 22, y + 1, 26, deep || on ? INK : GAME); }); }
  function sky(c, w, h) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1d1b52'); g.addColorStop(0.55, '#7a3f8f'); g.addColorStop(1, '#ff9a6c'); round(c, 0, 0, w, h, 10, g); for (let k = 0; k < 60; k++) U.circle(c, U.hash(k, 1) * w, U.hash(k, 2) * h * 0.55, 1 + U.hash(k, 3) * 2.2, '#fff3d0'); c.fillStyle = '#ffb48a'; for (const [x, y, s] of [[120, 260, 1], [430, 200, 0.8]]) { c.globalAlpha = 0.5; for (const [a, b, r] of [[0, 0, 26], [30, -14, 34], [66, -4, 28], [95, 4, 18]]) U.circle(c, x + a * s, y + b * s, r * s, '#ffc9a0'); c.globalAlpha = 1; } }
  function moon(c, w) { const r = w / 2; U.circle(c, r, r, r - 3, '#fff0b8'); for (const [x, y, q] of [[0.36, 0.34, 0.1], [0.62, 0.52, 0.14], [0.38, 0.68, 0.08], [0.66, 0.26, 0.06]]) U.circle(c, x * w, y * w, q * w, '#ecd38a'); }
  function hill(c, w, h) { c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.36); c.bezierCurveTo(w * 0.22, h * 0.02, w * 0.4, h * 0.3, w * 0.56, h * 0.36); c.bezierCurveTo(w * 0.75, h * 0.42, w * 0.86, h * 0.2, w, h * 0.26); c.lineTo(w, h); c.closePath(); c.fillStyle = '#2f8f63'; c.fill(); c.save(); c.clip(); c.fillStyle = '#4cb874'; c.fillRect(0, 0, w, h * 0.4); c.fillStyle = '#2f8f63'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.44); c.bezierCurveTo(w * 0.22, h * 0.12, w * 0.4, h * 0.4, w * 0.56, h * 0.46); c.bezierCurveTo(w * 0.75, h * 0.52, w * 0.86, h * 0.3, w, h * 0.36); c.lineTo(w, h); c.fill(); for (let k = 0; k < 40; k++) { const x = U.hash(k, 5) * w, y = h * (0.52 + U.hash(k, 6) * 0.45); U.circle(c, x, y, 4, k % 3 ? '#ffe3f0' : '#ffd23c'); } c.restore(); }
  function house(c, w, h) { round(c, w * 0.14, h * 0.42, w * 0.72, h * 0.57, 4, '#ffe0b0'); c.fillStyle = '#7a3040'; c.fillRect(w * 0.66, h * 0.1, w * 0.12, h * 0.25); c.beginPath(); c.moveTo(0, h * 0.46); c.lineTo(w / 2, 4); c.lineTo(w, h * 0.46); c.closePath(); c.fillStyle = '#d64a4a'; c.fill(); round(c, w * 0.4, h * 0.64, w * 0.2, h * 0.35, 6, '#7a4a30'); for (const x of [0.2, 0.66]) round(c, w * x, h * 0.56, w * 0.15, h * 0.17, 3, '#ffd23c'); }
  const cat = (run) => (c, w, h) => { const fur = '#ff9d42', dark = '#d9701f'; c.lineCap = 'round'; c.strokeStyle = fur; c.lineWidth = 17; c.beginPath(); c.moveTo(w * 0.24, h * 0.62); c.bezierCurveTo(w * 0.02, h * 0.6, w * 0.04, h * (run ? 0.22 : 0.3), w * 0.13, h * (run ? 0.14 : 0.18)); c.stroke(); c.strokeStyle = dark; c.lineWidth = 18; const legs = run ? [[0.3, 0.12], [0.4, 0.36], [0.6, 0.52], [0.68, 0.86]] : [[0.3, 0.36], [0.4, 0.26], [0.6, 0.66], [0.68, 0.6]]; legs.forEach(([a, b], k) => { c.strokeStyle = k % 2 ? dark : fur; c.beginPath(); c.moveTo(w * a, h * 0.72); c.lineTo(w * b, h * 0.93); c.stroke(); }); c.beginPath(); c.ellipse(w * 0.46, h * 0.64, w * 0.27, h * 0.17, 0, 0, TAU); c.fillStyle = fur; c.fill(); c.strokeStyle = dark; c.lineWidth = 8; for (const x of [0.36, 0.46, 0.56]) { c.beginPath(); c.moveTo(w * x, h * 0.5); c.lineTo(w * (x + 0.01), h * 0.62); c.stroke(); }
    c.fillStyle = fur; c.beginPath(); c.moveTo(w * 0.56, h * 0.4); c.lineTo(w * 0.57, h * 0.1); c.lineTo(w * 0.7, h * 0.24); c.lineTo(w * 0.8, h * 0.24); c.lineTo(w * 0.93, h * 0.1); c.lineTo(w * 0.95, h * 0.42); c.closePath(); c.fill(); c.beginPath(); c.ellipse(w * 0.755, h * 0.42, w * 0.2, h * 0.19, 0, 0, TAU); c.fill(); for (const x of [0.68, 0.85]) { U.circle(c, w * x, h * 0.4, 10, '#fff'); U.circle(c, w * x + 3, h * 0.4, 6, '#20121c'); } c.beginPath(); c.ellipse(w * 0.78, h * 0.51, w * 0.08, h * 0.055, 0, 0, TAU); c.fillStyle = '#fff0dc'; c.fill(); U.circle(c, w * 0.79, h * 0.48, 5, '#d9506a'); };
  function hat(c, w, h) { round(c, w * 0.22, 2, w * 0.56, h * 0.72, 6, '#3a3f8f'); c.fillStyle = '#ff6aa0'; c.fillRect(w * 0.22, h * 0.46, w * 0.56, h * 0.18); round(c, 2, h * 0.68, w - 4, h * 0.28, 8, '#3a3f8f'); }
  function butterfly(c, w, h) { for (const q of [-1, 1]) { c.save(); c.translate(w / 2, h / 2); c.scale(q, 1); c.beginPath(); c.ellipse(w * 0.22, -h * 0.14, w * 0.23, h * 0.26, -0.5, 0, TAU); c.fillStyle = '#6fe0ff'; c.fill(); c.beginPath(); c.ellipse(w * 0.16, h * 0.22, w * 0.15, h * 0.18, 0.4, 0, TAU); c.fillStyle = '#ff8ad0'; c.fill(); c.restore(); } round(c, w / 2 - 4, h * 0.2, 8, h * 0.6, 4, '#2a1a3a'); }
  const frame = (color) => (c, w, h) => { c.setLineDash([16, 10]); round(c, 3, 3, w - 6, h - 6, 10, null, color); c.setLineDash([]); };

  // name, kind of node, parent, middle x and y, width, height, picture
  const NODES = [
    ['Editor', 'PanelContainer', null, 0, 0, 13, 7.9, panel('#2c3856', 18)],
    ['TopBar', 'HBoxContainer', 'Editor', 0, 3.43, 12.6, 0.78, panel('#44558a')],
    ['Menu', 'Label', 'TopBar', -4.75, 3.43, 2.8, 0.5, label('Scene   Project', 31)],
    ['Play', 'Button', 'TopBar', -0.6, 3.43, 0.95, 0.62, button((c, w, h) => { c.fillStyle = '#8ef0a0'; c.beginPath(); c.moveTo(w * 0.38, h * 0.24); c.lineTo(w * 0.7, h * 0.5); c.lineTo(w * 0.38, h * 0.76); c.fill(); })],
    ['Stop', 'Button', 'TopBar', 0.55, 3.43, 0.95, 0.62, button((c, w, h) => { round(c, w * 0.37, h * 0.29, w * 0.27, h * 0.42, 4, '#ff8a80'); })],
    ['Title', 'Label', 'TopBar', 4.7, 3.43, 2.9, 0.5, label('Cat and moon', 31, SOFT)],
    ['Middle', 'HBoxContainer', 'Editor', 0, 0.16, 12.6, 5.6, panel('#222c49')],
    ['SceneDock', 'PanelContainer', 'Middle', -5.0, 0.16, 2.45, 5.4, panel('#3a4a78')],
    ['DockTitle', 'Label', 'SceneDock', -5.0, 2.48, 2.2, 0.5, label('Scene', 31)],
    ['NodeTree', 'Tree', 'SceneDock', -5.0, -0.2, 2.2, 4.5, treePaint],
    ['GameView', 'SubViewportContainer', 'Middle', 0, 0.16, 7.1, 5.4, panel('#0e1220')],
    ['Game', 'Node2D', 'GameView', 0, 0.16, 6.9, 5.2, frame(GAME)],
    ['Sky', 'Sprite2D', 'Game', 0, 0.16, 6.8, 5.1, sky],
    ['Moon', 'Sprite2D', 'Game', 1.9, 1.5, 1.25, 1.25, moon],
    ['Hill', 'Sprite2D', 'Game', 0, -1.35, 6.8, 2.08, hill],
    ['House', 'Sprite2D', 'Game', -1.85, -0.18, 1.45, 1.5, house],
    ['Cat', 'CharacterBody2D', 'Game', 0.4, -0.62, 1.7, 1.42, cat(0)],
    ['Hat', 'Sprite2D', 'Cat', 0.82, 0.02, 0.62, 0.48, hat],
    ['Butterfly', 'Sprite2D', 'Game', 1.5, 0.35, 0.6, 0.55, butterfly],
    ['Score', 'Label', 'Game', -2.45, 2.32, 1.5, 0.5, label('Score 7', 31, '#ffe9a0')],
    ['Jump', 'Button', 'Game', 2.55, -1.95, 1.35, 0.68, button((c, w, h) => write(c, 'Jump', w / 2, h / 2 + 1, 32, '#fff', 'center'), '#c2477a')],
    ['Inspector', 'PanelContainer', 'Middle', 5.0, 0.16, 2.45, 5.4, panel('#3a4a78')],
    ['InspectorTitle', 'Label', 'Inspector', 5.0, 2.48, 2.2, 0.5, label('Inspector', 31)],
    ['NameField', 'LineEdit', 'Inspector', 5.0, 1.78, 2.2, 0.6, (c, w, h) => { round(c, 1, 1, w - 2, h - 2, 8, '#141a29', '#5b6b8c'); write(c, 'Cat', 14, h / 2 + 1, 29); }],
    ['Speed', 'HSlider', 'Inspector', 5.0, 0.98, 2.2, 0.8, slider('Speed', 0.62)],
    ['Size', 'HSlider', 'Inspector', 5.0, 0.08, 2.2, 0.8, slider('Size', 0.35)],
    ['Visible', 'CheckBox', 'Inspector', 5.0, -0.75, 2.2, 0.62, (c, w, h) => { round(c, 1, 1, w - 2, h - 2, 8, '#26304a', '#5b6b8c80'); round(c, 14, h / 2 - 15, 30, 30, 6, EDIT); c.strokeStyle = '#101624'; c.lineWidth = 5; c.beginPath(); c.moveTo(21, h / 2); c.lineTo(27, h / 2 + 7); c.lineTo(38, h / 2 - 7); c.stroke(); write(c, 'Visible', 58, h / 2 + 1, 28); }],
    ['Fur', 'ColorPickerButton', 'Inspector', 5.0, -1.55, 2.2, 0.68, (c, w, h) => { round(c, 2, 2, w - 4, h - 4, 10, '#ff9d42', '#ffd0a0'); write(c, 'Fur color', w / 2, h / 2 + 1, 28, '#3a1d08', 'center'); }],
    ['Output', 'PanelContainer', 'Editor', 0, -3.28, 12.6, 1.0, panel('#3a4a78')],
    ['Log', 'RichTextLabel', 'Output', 0, -3.28, 12.2, 0.74, (c, w, h) => { round(c, 1, 1, w - 2, h - 2, 8, '#1b2233', '#5b6b8c80'); write(c, 'The cat has seen the butterfly.', 16, h * 0.32, 26, SOFT); write(c, 'Score: 7', 16, h * 0.72, 26, SOFT); }],
  ].map(([name, type, parent, x, y, w, h, paint]) => ({ name, type, parent, x, y, w, h, paint }));
  const KEY = Object.fromEntries(NODES.map((n, k) => [n.name, k])); NODES.forEach((n) => { n.game = n.name === 'Game' || (n.parent && Boolean(NODES[KEY[n.parent]].game)); n.up = n.parent ? KEY[n.parent] : -1; });
  const BIG = ['Editor', 'Middle'].map((n) => KEY[n]);

  // ---------------------------------------------------------------- four scripts. rotation, scale and position mean the same on every node
  const SCRIPTS = [
    { name: 'Spin', code: ['rotation += 2 * delta'] }, { name: 'Bounce', code: ['time += delta', 'position.y -= 9 * cos(6 * time)'] },
    { name: 'Pulse', code: ['time += delta', 'scale = Vector2.ONE * (1 + 0.25 * sin(6 * time))'] }, { name: 'Fall', code: ['speed += 980 * delta', 'position.y += speed * delta'] },
  ];

  // ---------------------------------------------------------------- the stage: every node is a card, and its children hang on it
  // A small copy of a card's picture, to tell its shape from the empty corners.
  function solidOf(image) { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0, 48, 48); return x.getImageData(0, 0, 48, 48).data; }
  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return c * (1.0 - dot(q, q) * 0.8); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(27, W / VIEW, 6, 70);
    scene.add(Glow.cover('void main() { vec3 c = mix(vec3(0.05, 0.10, 0.13), vec3(0.012, 0.020, 0.045), smoothstep(0.1, 0.9, vAt.y)); c += vec3(0.10, 0.06, 0.02) * exp(-length((vAt - vec2(0.5, 0.25)) * vec2(1.4, 2.4)) * 2.5); gl_FragColor = vec4(c * (0.92 + 0.16 * noise(vAt * 9.0)), 1.0); }'));
    scene.add(new T.HemisphereLight(0xc8d8ff, 0x403040, 0.9)); const sun = new T.DirectionalLight(0xfff0dc, 2.1); sun.position.set(-8, 12, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 4, far: 46 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.01; sun.shadow.radius = 4; scene.add(sun);
    const floor = new T.Mesh(new T.PlaneGeometry(70, 50), new T.MeshStandardMaterial({ color: 0x1c4048, roughness: 0.75 })); floor.rotation.x = -Math.PI / 2; floor.position.y = LAND - 0.02; floor.receiveShadow = true; scene.add(floor);
    const cards = NODES.map((n, k) => {
      const make = (paint) => { const t = GL.canvasTex(Math.round(n.w * PX), Math.round(n.h * PX), paint); t.anisotropy = 8; return t; }, map = make(n.paint), seen = solidOf(map.image), material = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.8, alphaTest: 0.4, alphaToCoverage: true, side: T.DoubleSide }), mesh = new T.Mesh(new T.PlaneGeometry(n.w, n.h), material), group = new T.Group(); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.k = k; group.add(mesh); return { group, mesh, material, map, make, seen };
    });
    const c = cards[KEY.Cat]; c.other = c.make(cat(1)); const lines = Glow.lines(140, W, VIEW), dots = Glow.sprites(140); scene.add(lines, dots);
    return (stage = { view, scene, camera, cards, lines, dots, owner: null });
  }
  const tmp = T && { a: new T.Vector3(), b: new T.Vector3(), o: new T.Vector3(), d: new T.Vector3(), q: new T.Quaternion(), m: new T.Matrix4() };
  const depthOf = (S, k) => (S.up[k] < 0 ? 0 : 1 + depthOf(S, S.up[k]));
  const under = (S, k, top) => k === top || (S.up[k] >= 0 && under(S, S.up[k], top));
  function hang(S, k, up) { const { cards, scene } = stage; (up < 0 ? scene : cards[up].group).attach(cards[k].group); S.up[k] = up; S.order[k] = up < 0 ? 0 : 1 + Math.max(-1, ...NODES.map((_, i) => (i !== k && S.up[i] === up ? S.order[i] : -1))); }
  function rest(k) { const n = NODES[k], p = n.up < 0 ? { x: 0, y: 0 } : NODES[n.up]; return [n.x - p.x, n.y - p.y]; }
  function own(S) { // this copy of the demo takes the cards
    const s = open(); if (!s || s.owner === S) return s; s.owner = S;
    NODES.forEach((n, k) => { const g = s.cards[k].group; (S.up[k] < 0 ? s.scene : s.cards[S.up[k]].group).add(g); g.scale.set(1, 1, 1); g.rotation.set(0, 0, 0); if (S.at[k]) { g.position.fromArray(S.at[k].p); g.rotation.z = S.at[k].r; } else { const [x, y] = rest(k); g.position.set(x, y, 0); } }); return s;
  }
  const lift = (S, k) => (S.up[k] < 0 ? 0 : (0.018 + S.spread * GAP * (NODES[k].game && NODES[k].name !== 'Game' ? 0.42 : 1)) + S.order[k] * (0.014 + S.spread * 0.17));

  // ---------------------------------------------------------------- acting on nodes
  function attach(S, k, script) { const now = S.act[k]; if (now && now.script === script) S.act[k] = null; else S.act[k] = { script, t: 0, speed: 0 }; S.pick = k; S.flash = 1; S.back = 0; if (S.act[k] && !S.touched.has(k)) S.touched.add(k); }
  function putBack(S) { const s = own(S); if (!s) return; S.act = NODES.map(() => null); NODES.forEach((n, k) => { if (S.up[k] !== n.up) hang(S, k, n.up); }); S.order = [...ORDER]; S.back = 1.2; S.touched.clear(); }
  const ORDER = NODES.map((n, k) => NODES.slice(0, k).filter((o) => o.parent === n.parent).length);
  function live(S, dt) {
    const s = own(S); if (!s) return; const { cards } = s; S.back = Math.max(0, S.back - dt);
    NODES.forEach((n, k) => {
      const g = cards[k].group, act = S.act[k], [x, y] = rest(k); if (S.drag?.k === k) return; g.position.z = toward(g.position.z, lift(S, k), 10, dt);
      if (S.back > 0) { g.position.x = toward(g.position.x, x, 7, dt); g.position.y = toward(g.position.y, y, 7, dt); const r = g.rotation.z = Math.atan2(Math.sin(g.rotation.z), Math.cos(g.rotation.z)); g.rotation.set(0, 0, toward(r, 0, 7, dt)); const v = toward(g.scale.x, 1, 7, dt); g.scale.set(v, v, 1); if (S.back < 0.05) { g.position.set(x, y, g.position.z); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); } }
      if (!act) return; act.t += dt; const { script } = act;
      if (script === 0) g.rotation.z -= 2 * dt; if (script === 1) g.position.y += 5.4 * Math.cos(6 * act.t) * dt * Math.min(1.2, 0.5 + n.h * 0.2); if (script === 2) { const v = 1 + 0.25 * Math.sin(6 * act.t); g.scale.set(v, v, 1); }
      if (script === 3) { act.speed += 15 * dt; g.getWorldPosition(tmp.a); const low = LAND + 0.1 + Math.min(n.h, n.w) / 2; if (tmp.a.y - act.speed * dt < low && act.speed > 0) { act.speed = act.speed > 1.6 ? -act.speed * 0.42 : 0; act.land = 1; } g.parent.getWorldQuaternion(tmp.q).invert(); tmp.b.set(0, -act.speed * dt, 0).applyQuaternion(tmp.q); if (tmp.a.y > low - 0.2 || act.speed < 0) g.position.add(tmp.b.divideScalar(g.parent.scale.x || 1)); g.rotation.z += (act.land ? 0 : 0.5) * dt * (k % 2 ? 1 : -1); }
    });
    // the game's own scripts
    const run = Math.sin(S.t * 0.7), c = cards[KEY.Cat], b = cards[KEY.Butterfly], home = rest(KEY.Cat), fly = rest(KEY.Butterfly), catFree = S.up[KEY.Cat] === KEY.Game && !S.act[KEY.Cat] && S.drag?.k !== KEY.Cat; c.material.map = c.material.emissiveMap = Math.floor(S.t * 7) % 2 ? c.map : c.other; S.jump = Math.max(0, S.jump - dt); const up = S.jump > 0 ? Math.sin((1 - S.jump / 0.7) * Math.PI) * 1.1 : 0;
    if (catFree && !S.back) { const x = home[0] + run * 1.5; c.group.position.x = toward(c.group.position.x, x, 5, dt); c.group.position.y = toward(c.group.position.y, home[1] + Math.abs(Math.sin(S.t * 11)) * 0.05 + 0.10 * Math.cos(x * 1.1) + up, 14, dt); c.group.scale.x = toward(c.group.scale.x, Math.cos(S.t * 0.7) > 0 ? 1 : -1, 10, dt); }
    if (S.up[KEY.Butterfly] === KEY.Game && !S.act[KEY.Butterfly] && S.drag?.k !== KEY.Butterfly && !S.back) { b.group.position.x = toward(b.group.position.x, fly[0] * 0.3 + Math.sin(S.t * 0.7 + 0.7) * 2.1, 3, dt); b.group.position.y = fly[1] + Math.sin(S.t * 3.1) * 0.22; b.group.scale.x = 0.45 + 0.55 * Math.abs(Math.sin(S.t * 12)); }
    s.scene.updateMatrixWorld();
  }
  function aim(S) { const { camera } = stage, v = ease(S.spread), a = S.yaw + v * (0.70 + Math.sin(S.t * 0.25) * 0.12), e = S.pitch + v * (0.22 + 0.04 * Math.sin(S.t * 0.33)), d = 18.4 + v * 4.0, z = v * 3.4; camera.position.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d + 0.05, z + Math.cos(a) * Math.cos(e) * d); camera.position.y = Math.max(camera.position.y, LAND + 0.6); camera.lookAt(0, lerp(-0.1, 0.1, v), z); camera.updateMatrixWorld(); }
  // From a point of the picture into the scene: tmp.o is the eye, tmp.d the way it looks.
  function look(x, y) { const { camera } = stage; tmp.o.copy(camera.position); tmp.d.set(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(camera).sub(tmp.o).normalize(); }
  function pickAt(S, x, y, not = -1) {
    const s = own(S); if (!s) return -1; look(x, y); const hits = [];
    s.cards.forEach(({ mesh }, k) => { if (not >= 0 && under(S, k, not)) return; tmp.m.copy(mesh.matrixWorld).invert(); const o = tmp.a.copy(tmp.o).applyMatrix4(tmp.m), e = tmp.b.copy(tmp.o).add(tmp.d).applyMatrix4(tmp.m).sub(o); if (Math.abs(e.z) < 1e-6) return; const t = -o.z / e.z, u = (o.x + e.x * t) / NODES[k].w + 0.5, v = 0.5 - (o.y + e.y * t) / NODES[k].h; if (t > 0 && u > 0 && u < 1 && v > 0 && v < 1) hits.push({ k, t, u, v }); });
    for (const { k, u, v } of hits.sort((a, b) => a.t - b.t)) if (s.cards[k].seen[(Math.floor(v * 48) * 48 + Math.floor(u * 48)) * 4 + 3] > 100) return k;
    return -1;
  }
  // The dragged card stays on a plane that faces the camera.
  const onPlane = ({ n, c }) => { const t = (c - n.dot(tmp.o)) / n.dot(tmp.d); return tmp.a.copy(tmp.o).addScaledVector(tmp.d, t); };
  function moveTo(S, x, y) { const { k } = S.drag, g = stage.cards[k].group; look(x, y); onPlane(S.drag.plane).add(S.drag.off); g.parent.worldToLocal(tmp.a); g.position.copy(tmp.a); S.drag.over = pickAt(S, x, y, k); }
  function grab(S, k, x, y) { const s = own(S), at = s.cards[k].group.getWorldPosition(new T.Vector3()), n = s.camera.getWorldDirection(new T.Vector3()), plane = { n, c: n.dot(at) }; look(x, y); const off = at.sub(onPlane(plane)); S.drag = { k, plane, off, over: -1 }; S.pick = k; }
  function drop(S) { const { k, over } = S.drag; if (over >= 0 && over !== S.up[k]) { hang(S, k, over); S.moved = [k, over]; S.touched.add(k); S.flash = 1; } S.drag = null; }
  const spot = (k) => { stage.cards[k].group.getWorldPosition(tmp.a).project(stage.camera); return [(tmp.a.x + 1) * W / 2, (1 - tmp.a.y) * VIEW / 2]; };

  // ---------------------------------------------------------------- the picture
  const BLUE = [0.35, 0.95, 2.2], GREEN = [0.5, 1.9, 0.6], WHITE = [3, 2.6, 1.8];
  function picture(ctx, S) {
    const s = own(S); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    aim(S); s.lines.begin(); s.dots.begin(); const show = clamp(S.spread * 3 - 0.2, 0, 1), path = new Set(); for (let k = S.pick; k >= 0; k = S.up[k]) path.add(k);
    NODES.forEach((n, k) => {
      const c = s.cards[k], hot = S.drag?.over === k || S.pick === k; c.material.emissiveIntensity = toward(c.material.emissiveIntensity, S.drag?.over === k ? 0.85 : S.pick === k ? 0.6 + 0.5 * S.flash : 0.5, 12, 1 / 60); if (S.up[k] < 0 || show <= 0) return;
      const a = c.group.getWorldPosition(new T.Vector3()), b = s.cards[S.up[k]].group.getWorldPosition(new T.Vector3()), on = path.has(k), tint = on ? WHITE : n.game ? GREEN : BLUE; s.lines.put([a.x, a.y, a.z - 0.02], [b.x, b.y, b.z + 0.03], on ? 2.6 : 1.5, tint, show * (on ? 0.95 : 0.6)); s.dots.put(b.x, b.y, b.z + 0.04, 0.07, tint, show); if (hot) s.dots.put(a.x, a.y, a.z + 0.05, 0.1, WHITE, show);
    });
    s.lines.end(); s.dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.16, time: S.t });
    if (S.pick >= 0) { const [x, y] = spot(S.pick), n = NODES[S.pick], text = S.drag ? (S.drag.over >= 0 ? `Hang ${n.name} on ${NODES[S.drag.over].name}` : n.name) : `${n.name}: ${n.type}`; ctx.font = U.font(16, 600); const half = ctx.measureText(text).width / 2 + 24; pill(ctx, clamp(x, half + 6, W - half - 6), clamp(y - NODES[S.pick].h * 15 - 34, 8, VIEW - 78), text, { size: 16, align: 'center', color: n.game ? GAME : EDIT, fill: `${C.bg}e6` }); }
    const total = NODES.length, game = NODES.filter((n) => n.game).length; pill(ctx, 12, VIEW - 40, S.spread > 0.12 ? `One tree: ${total - game} editor, ${game} game nodes` : 'An editor, with a game inside', { size: 16, fill: `${C.bg}e0` });
    if (S.hand) { const [x, y] = S.hand; ctx.save(); ctx.translate(x, y); ctx.scale(1.5, 1.5); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 17); ctx.lineTo(4.4, 13.2); ctx.lineTo(7.4, 19.6); ctx.lineTo(10.4, 18.2); ctx.lineTo(7.5, 12); ctx.lineTo(12.8, 12); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore(); }
  }

  // ---------------------------------------------------------------- the panel: pull apart, choose a script, read it
  const SL = { x: 128, y: VIEW + 31, w: W - 128 - 34 }, BW = (W - 24 - 32) / 5, CHIPS = [...SCRIPTS.map((s) => s.name), 'Put back'].map((name, k) => ({ name, k, x: 12 + k * (BW + 8), y: VIEW + 58, w: BW, h: 46 }));
  function board(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1); U.text(ctx, 'Pull apart', 14, SL.y + 6, C.ink, 18); ctx.beginPath(); ctx.roundRect(SL.x, SL.y - 4, SL.w, 8, 4); ctx.fillStyle = C.line; ctx.fill(); ctx.beginPath(); ctx.roundRect(SL.x, SL.y - 4, SL.w * S.want, 8, 4); ctx.fillStyle = C.yellow; ctx.fill(); U.circle(ctx, SL.x + SL.w * S.want, SL.y, 15, C.yellow); ctx.strokeStyle = C.bg; ctx.lineWidth = 2.5; for (const q of [-1, 1]) { const x = SL.x + SL.w * S.want + q * 3; ctx.beginPath(); ctx.moveTo(x, SL.y - 5); ctx.lineTo(x + q * 5, SL.y); ctx.lineTo(x, SL.y + 5); ctx.stroke(); }
    for (const { name, k, x, y, w, h } of CHIPS) { const on = k === S.script, back = k === 4; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = on ? '#2c2a24' : C.bg2; ctx.fill(); ctx.strokeStyle = on ? C.yellow : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); U.text(ctx, name, x + w / 2, y + 29, on ? C.yellow : back && !S.touched.size ? C.mute : C.ink, 18, 'center'); } ctx.lineWidth = 1;
    const y = VIEW + 112, act = S.pick >= 0 ? S.act[S.pick] : null, script = act ? act.script : S.script; ctx.beginPath(); ctx.roundRect(12, y, W - 24, 72, 10); ctx.fillStyle = C.bg2; ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke();
    const names = []; for (let k = S.pick; k >= 0; k = S.up[k]) names.unshift(NODES[k].name); const line = S.pick >= 0 ? names.join(' / ') : 'Tap any part of the editor or of the game'; ctx.font = U.font(16.5, 600); const wide = ctx.measureText(line).width; U.text(ctx, line, 26, y + 21, S.pick < 0 ? C.ink : NODES[S.pick].game ? GAME : EDIT, Math.min(15.5, 15.5 * (W - 60) / wide));
    const { code } = SCRIPTS[script]; code.forEach((c, k) => U.text(ctx, c, 26, y + 43 + k * 19, act ? C.yellow : C.mute, 14.5, 'left', U.MONO)); U.text(ctx, act ? 'running' : S.pick >= 0 ? 'no script' : 'the script', W - 26, y + 43, act ? C.good : C.mute, 15.5, 'right');
  }
  function captionOf(S) {
    if (S.moved) return [C.yellow, `${NODES[S.moved[0]].name} now hangs on ${NODES[S.moved[1]].name}. Whatever moves the parent moves the child too, in the game and in the editor.`];
    const list = NODES.map((n, k) => (S.act[k] ? n : null)).filter(Boolean), e = list.find((n) => !n.game), g = list.find((n) => n.game);
    if (e && g) return [C.good, `The same kind of script runs on ${e.name}, a part of the editor, and on ${g.name}, a part of the game. Both are nodes.`]; if (e) return [C.info, 'That was the editor. It is built from the nodes it offers you, so a script moves its parts as it would move a cat.'];
    if (S.want > 0.12) return [C.mute, 'Lines run from each node to its parent. Green ones belong to the game, blue ones to the editor around it. A Label is a Label in both.']; return [C.mute, 'It looks like a tool with a game in the middle. Pull it apart to see what both are made of.'];
  }

  // ---------------------------------------------------------------- nobody plays: a hand takes the editor apart and misbehaves
  const TOUR = [[1.6], [2.4, (S) => { S.want = 0.95; }], [1.5, 'Moon', 0], [1.7, 'Play', 0], [2.0, 'Speed', 1], [2.4, 'Cat', 2], [2.6, 'Moon>TopBar'], [3.6, 'TopBar', 0], [2.6, 'SceneDock', 3], [3.2, (S) => { S.want = 0; }], [2.4, 'Inspector', 3], [2.2, (S) => { putBack(S); S.pick = -1; S.moved = null; }]];
  function pilot(S, dt) {
    const s = own(S); if (!s) return; const [time, what, script] = TOUR[S.stop]; S.clock += dt; const v = S.clock / time;
    if (!S.did && typeof what === 'function') { what(S); S.did = true; }
    if (typeof what === 'string') {
      const [from, to] = what.split('>'), k = KEY[from], here = S.drag ? null : spot(k); if (to) { S.did = true; if (v < 0.3) S.hand = [lerp(S.last[0], here[0], ease(v / 0.3)), lerp(S.last[1], here[1], ease(v / 0.3))]; else if (v < 0.85) { if (!S.drag) { S.start = here; grab(S, k, ...here); } const end = spot(KEY[to]), q = ease((v - 0.3) / 0.5); S.hand = [lerp(S.start[0], end[0] + 90, q), lerp(S.start[1], end[1], q)]; moveTo(S, ...S.hand); if (q > 0.6) S.drag.over = KEY[to]; } else if (S.drag) { S.drag.over = KEY[to]; drop(S); S.last = S.hand; } }
      else if (v < 0.45) S.hand = [lerp(S.last[0], here[0], ease(v / 0.4)), lerp(S.last[1], here[1], ease(v / 0.4))]; else if (!S.did) { S.did = true; S.script = script; S.moved = null; attach(S, k, script); S.last = S.hand; }
    } else S.hand = null;
    if (v >= 1) { S.stop = (S.stop + 1) % TOUR.length; S.clock = 0; S.did = false; if (S.hand) S.last = S.hand; }
  }
  const blank = () => ({ up: NODES.map((n) => n.up), order: [...ORDER], act: NODES.map(() => null), at: [], touched: new Set(), pick: -1, drag: null, moved: null, back: 0, flash: 0 });

  define('godot-engine-history', {
    h: H, fidelity: 'playable',
    modelNote: 'This is a small copy made for the demo, not the Godot editor. The kinds of nodes are real and the tree is shortened: the real editor has far more nodes, and a container in Godot moves its children back into place the next time it arranges them. The code shows the idea of each script; how strongly it moves is set by the demo.',
    play: { controls: 'tap any part', tap: 'Space' },
    hint: 'Move the yellow slider to pull the editor apart. Choose a script and tap any part, in the editor or in the game, to let it run there. Tap again to stop it. Drag a part onto another part to hang it there: put the moon on the top bar, then spin the bar. Drag the empty background to look around.',
    watch: 'The editor is pulled apart into its pieces. The same small script runs on a button of the editor and on the moon in the game, because both are nodes in one tree. When the moon is hung on the top bar, it moves with the bar.',
    params: [],
    init() { return { ...blank(), t: 0, jump: 0, spread: 0, want: 0, yaw: 0, pitch: 0, script: 0, mine: false, stop: 0, clock: 0, did: false, last: [W * 0.6, VIEW], hand: null }; },
    update(S, dt, P, I) {
      if (!T) return; const m = I.mouse; S.t += dt; S.flash = toward(S.flash, 0, 4, dt); S.spread = toward(S.spread, S.want, 5, dt); const s = own(S);
      if (S.mine === I.auto) { S.mine = !I.auto; S.hand = null; if (S.drag) drop(S); if (!S.mine) { putBack(S); S.pick = -1; S.moved = null; S.want = 0; S.stop = 0; S.clock = 0; S.did = false; S.yaw = S.pitch = 0; } }
      if (S.mine && s) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput;
        if (m.clicked) { S.hold = null; if (m.y > VIEW) { const chip = CHIPS.find((c) => m.x > c.x - 4 && m.x < c.x + c.w + 4 && m.y > c.y - 2 && m.y < c.y + c.h + 4); if (m.y < VIEW + 56) S.hold = { slide: true }; else if (chip?.k === 4) { putBack(S); S.pick = -1; S.moved = null; } else if (chip) S.script = chip.k; } else S.hold = { x: m.x, y: m.y, k: pickAt(S, m.x, m.y), far: 0, yaw: S.yaw, pitch: S.pitch }; }
        const h = S.hold; if (h?.slide && m.down) S.want = clamp((m.x - SL.x) / SL.w, 0, 1);
        if (h && !h.slide) {
          h.far = Math.max(h.far, Math.hypot(m.x - h.x, m.y - h.y));
          if (m.down && h.far > 9) { if (h.k < 0 || BIG.includes(h.k)) { S.yaw = clamp(h.yaw - (m.x - h.x) * 0.005, -1.6, 0.9); S.pitch = clamp(h.pitch + (m.y - h.y) * 0.004, -0.4, 0.8); } else { if (!S.drag) grab(S, h.k, h.x, h.y); moveTo(S, m.x, Math.min(m.y, VIEW - 4)); } }
          if (!m.down) { if (S.drag) { S.moved = null; drop(S); } else if (h.far <= 9 && h.k >= 0) { S.moved = null; if (h.k === KEY.Jump) S.jump = 0.7; attach(S, h.k, S.script); } S.hold = null; }
        } else if (!m.down) S.hold = null;
        if (I.pressed.has('ArrowRight')) S.want = clamp(S.want + 0.2, 0, 1); if (I.pressed.has('ArrowLeft')) S.want = clamp(S.want - 0.2, 0, 1);
      } else if (s) pilot(S, dt);
      const n = Math.max(1, Math.ceil(dt * 60)); for (let k = 0; k < n; k++) live(S, dt / n);
    },
    draw(ctx, S) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); picture(ctx, S); board(ctx, S); const [color, caption] = captionOf(S); U.captions = [{ color, caption }]; },
  });
})();
