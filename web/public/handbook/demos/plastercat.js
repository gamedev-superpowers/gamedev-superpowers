// needs: clayworks
// Recoil and spread: a paintball gun and a plaster cat that must not be painted. The aim starts on the nose. Hold to fire and
// pull against the kick. Each ball has its own color, so the wall shows the order they came in, and every ball that misses is
// put down to your pull or to the dice in the gun. Two sliders move the gun from learnable to random.
(() => {
  const { U, GL, Glow, Works, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { TAU, ease, toward, V, Clay, orb, egg, stick, melt, mesh, inside, slab, say } = Works;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 372, PANEL = 236, H = VIEW + PANEL;

  // ---------------------------------------------------------------- the gun. Everything is in pixels of the picture, up is +y
  const MAG = 24, PACE = 0.1, RING = 27, RESET = 0.32, FIRST = 1.5;
  // Where the kick has carried the aim after each ball: up, then left, then right.
  const PATH = (() => { const list = []; for (let k = 0; k < MAG; k++) { const u = k / (MAG - 1), up = 118 * (1 - Math.exp(-k / 5.2)), side = k < 7 ? 5 * Math.sin(k) : k < 15 ? -66 * ease((k - 7) / 8) : -66 + 128 * ease((k - 15) / 8); list.push([side, up + 6 * u]); } return list; })();
  // gun: wild (0 = the same kick every time, 1 = another one every time), scatter (how wide the cone gets)
  const newGun = (seed) => ({ random: U.rng(seed), left: MAG, n: 0, kick: [0, 0], cone: 0, since: 9, wait: 0 });
  function fire(g, gun, pull) {
    const { random } = g, k = Math.min(g.n, MAG - 1), before = k ? PATH[k - 1] : [0, 0], step = [PATH[k][0] - before[0], PATH[k][1] - before[1]], size = Math.hypot(...step);
    // a random kick is as strong as the learnable one, and goes up at first as well
    const lift = clamp(1.4 - k * 0.09, 0, 1), a = Math.PI / 2 + (random() - 0.5) * lerp(TAU, 2.4, lift), wild = [Math.cos(a) * size * 1.25, Math.sin(a) * size * 1.25];
    g.kick = g.kick.map((v, q) => v + lerp(step[q], wild[q], gun.wild)); g.cone = Math.min(gun.scatter, g.n ? g.cone + gun.scatter / 9 : FIRST * gun.scatter / 12);
    const aim = [g.kick[0] + pull[0], g.kick[1] + pull[1]], r = g.cone * Math.sqrt(random()), b = random() * TAU, at = [aim[0] + Math.cos(b) * r, aim[1] + Math.sin(b) * r];
    const hit = Math.hypot(...at) < RING, yours = !hit && Math.hypot(...aim) >= RING; g.n++; g.left--; g.since = 0;
    return { k: MAG - g.left - 1, aim, at, hit, why: hit ? 'hit' : yours ? 'pull' : 'dice' };
  }
  function rest(g, dt) { g.since += dt; if (g.since > RESET) { g.n = 0; } if (g.since > PACE * 1.2) { const k = Math.exp(-7 * dt); g.kick = g.kick.map((v) => v * k); g.cone *= Math.exp(-6 * dt); } }

  // A hand that sees the aim move and answers a moment later. Practice gives it a memory of the mean kick.
  const LATE = 0.2;
  function newHand(memory, seed) { return { memory, seen: [], pull: [0, 0], random: U.rng(seed), off: [0, 0] }; }
  function follow(h, g, t, dt, firing) {
    h.seen.push([t, ...g.kick]); while (h.seen.length > 2 && h.seen[1][0] < t - LATE) h.seen.shift();
    const old = h.seen[0], k = clamp(g.n, 0, MAG - 1), know = h.memory && firing ? h.memory[k] : null, then = h.memory && firing ? h.memory[Math.max(0, k - 2)] : [0, 0];
    h.off = h.off.map((v) => v + (h.random() - 0.5) * 60 * Math.sqrt(dt) - v * 3 * dt);
    const want = [0, 1].map((q) => (know ? -(know[q] + clamp(old[q + 1] - then[q], -1e3, 1e3) * 0.5) : -old[q + 1]) + h.off[q]);
    h.pull = h.pull.map((v, q) => toward(v, want[q], know ? 40 : 16, dt)); return h.pull;
  }
  function magazine(gun, memory, seed) {
    const g = newGun(seed), h = newHand(memory, seed + 77), dt = 1 / 60, out = { hits: 0, pull: 0, dice: 0, path: [] }; let t = 0, next = 0;
    while (g.left) { t += dt; const pull = follow(h, g, t, dt, true); if (t >= next) { next += PACE; const s = fire(g, gun, pull); out[s.why === 'hit' ? 'hits' : s.why]++; out.path.push([...g.kick]); } }
    return out;
  }
  const TRIES = 20, ledger = new Map();
  function practice(gun) {
    const key = `${gun.wild.toFixed(2)} ${gun.scatter}`; if (ledger.has(key)) return ledger.get(key);
    const mean = PATH.map(() => [0, 0]); for (let k = 0; k < TRIES; k++) magazine(gun, null, k + 1).path.forEach((p, n) => { mean[n][0] += p[0] / TRIES; mean[n][1] += p[1] / TRIES; });
    const score = (memory) => { let sum = 0; for (let k = 0; k < 20; k++) sum += magazine(gun, memory, 200 + k).hits; return sum / 20; };
    const out = { first: score(null), later: score(mean), mean }; ledger.set(key, out); return out;
  }

  // ---------------------------------------------------------------- colors: the first ball is red, the last one violet
  const HUES = Array.from({ length: MAG }, (_, k) => { const h = lerp(355, 640, k / (MAG - 1)) % 360, f = (n) => { const q = (n + h / 30) % 12; return 0.56 - 0.44 * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return `#${[0, 8, 4].map((n) => Math.round(clamp(f(n), 0, 1) * 255).toString(16).padStart(2, '0')).join('')}`; });

  // ---------------------------------------------------------------- the museum. The camera looks straight ahead and does not turn,
  // so a ball that flies along a line of sight lands on the same place of the picture, whatever it hits.
  const EYE = [0, 1.76, 4.75], LENS = 35.5, FOCAL = VIEW / 2 / Math.tan(LENS * Math.PI / 360), NOSE = [0, 2.02, 0.76];
  const MARK = [W / 2 + (NOSE[0] - EYE[0]) / (EYE[2] - NOSE[2]) * FOCAL, VIEW / 2 - (NOSE[1] - EYE[1]) / (EYE[2] - NOSE[2]) * FOCAL];
  const TEX = 1.25;

  // Paint on anything: the canvas of splats is thrown on the scene from the eye, like a slide.
  function painted(options, slide) {
    const material = Glow.clay(options), build = material.onBeforeCompile;
    material.onBeforeCompile = (shader) => {
      build(shader); shader.uniforms.uSlide = slide;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uSlide; vec4 wet = vec4(0.0); vec2 slideAt(vec3 p) { vec3 d = p - vec3(${EYE.map((v) => v.toFixed(3)).join(',')}); return vec2(0.5) + d.xy / -d.z * ${FOCAL.toFixed(2)} / vec2(${W.toFixed(1)}, ${VIEW.toFixed(1)}); }`)
        .replace('#include <map_fragment>', '#include <map_fragment>\nwet = texture2D(uSlide, slideAt(vSpot));')
        .replace('#include <alphamap_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, wet.rgb, smoothstep(0.3, 0.7, wet.a));\n#include <alphamap_fragment>')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.16, smoothstep(0.3, 0.7, wet.a));')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec2 q = slideAt(vSpot), e = vec2(1.6 / ${W.toFixed(1)}, 0.0), f = vec2(0.0, 1.6 / ${VIEW.toFixed(1)}); vec3 l = vec3(0.4, 0.5, 0.3); float a = dot(texture2D(uSlide, q + e), vec4(l, 1.0)) - dot(texture2D(uSlide, q - e), vec4(l, 1.0)), b = dot(texture2D(uSlide, q + f), vec4(l, 1.0)) - dot(texture2D(uSlide, q - f), vec4(l, 1.0)); normal = normalize(normal - vec3(a, b, 0.0) * 0.55); }`);
    };
    const key = material.customProgramCacheKey(); material.customProgramCacheKey = () => `${key} slide`; return material;
  }

  function cat(scene, plaster) {
    const white = light('#efe9de'), line = light('#8d8478'), rose = light('#ff7f98'), ink = light('#1a1714');
    const body = Works.skin((x, y, z) => {
      const ax = Math.abs(x); let d = egg(x, y, z, 0, 1.12, 0, 0.62, 0.60, 0.55); d = melt(d, egg(x, y, z, 0, 1.42, 0.14, 0.42, 0.44, 0.38), 0.2); d = melt(d, egg(ax, y, z, 0.48, 0.92, 0.10, 0.30, 0.32, 0.44), 0.1);
      d = melt(d, stick(ax, y, z, [0.2, 1.3, 0.40], [0.19, 0.74, 0.52], 0.15, 0.13), 0.07); d = melt(d, egg(ax, y, z, 0.20, 0.71, 0.64, 0.16, 0.11, 0.2), 0.05);
      d = melt(d, stick(x, y, z, [0.60, 0.74, -0.1], [0.84, 0.73, 0.32], 0.12), 0.06); d = melt(d, stick(x, y, z, [0.84, 0.73, 0.32], [0.50, 0.73, 0.78], 0.12, 0.10), 0.06); return d;
    }, [-0.95, 0.56, -0.68], [1.05, 1.92, 0.98], 0.046, () => white);
    const head = Works.skin((x, y, z) => {
      const ax = Math.abs(x); let d = egg(x, y, z, 0, 2.05, 0.16, 0.60, 0.47, 0.46); d = melt(d, stick(ax, y, z, [0.34, 2.32, 0.12], [0.47, 2.70, 0.06], 0.17, 0.035), 0.08);
      d = melt(d, egg(ax, y, z, 0.13, 1.93, 0.56, 0.17, 0.13, 0.14), 0.06); d = melt(d, egg(x, y, z, 0, 1.80, 0.50, 0.12, 0.08, 0.12), 0.06); return -melt(-d, stick(ax, y, z, [0.36, 2.36, 0.24], [0.45, 2.58, 0.17], 0.075, 0.02), 0.03);
    }, [-0.74, 1.46, -0.44], [0.74, 2.80, 0.84], 0.036, () => white);
    const marks = new Clay(); marks.ball(NOSE[0], NOSE[1], NOSE[2] - 0.05, 0.072, 0.05, 0.05, rose); marks.tube([[0, 1.97, 0.71], [0, 1.915, 0.705]], 0.011, line);
    for (const s of [-1, 1]) { marks.tube([[0, 1.915, 0.705], [s * 0.07, 1.875, 0.70], [s * 0.16, 1.89, 0.67], [s * 0.225, 1.955, 0.60]], 0.012, line); for (let k = 0; k < 3; k++) marks.tube([[s * 0.24, 1.955 - k * 0.045, 0.635], [s * 0.46, 1.975 - k * 0.075, 0.60], [s * 0.66, 1.94 - k * 0.12, 0.52]], 0.0065, line); marks.tube([[s * 0.15, 2.375, 0.50], [s * 0.26, 2.415, 0.46], [s * 0.36, 2.375, 0.41]], 0.016, line); }
    const eyes = [-1, 1].map((s) => { const g = new T.Group(), ball = mesh(new Clay().ball(0, 0, 0, 0.125, 0.125, 0.075, light('#ffffff')).build(), plaster), dot = mesh(new Clay().ball(0, 0, 0.062, 0.052, 0.078, 0.024, ink).build(), plaster, false), lid = mesh(new Clay().sheet(18, 5, (u, v) => { const a = -u * TAU, b = v * Math.PI / 2, q = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)]; return [[q[0] * 0.140, q[1] * 0.140, q[2] * 0.092], q]; }, white).build(), plaster); g.add(ball, dot, lid); g.position.set(s * 0.245, 2.155, 0.545); g.rotation.set(-0.12, s * 0.30, 0); scene.add(g); return { dot, lid, s }; });
    scene.add(mesh(body, plaster), mesh(head, plaster), mesh(marks.build(), plaster)); return { eyes, lid: 0.5 };
  }

  function gun() {
    const L = light, orange = L('#ff7a1c'), sun = L('#ffcc33'), dark = L('#22303e'), pale = L('#dff3ff'), blue = L('#46a6ee'), root = new T.Group(), toy = Glow.clay({ rough: 0.28, grain: 0.05, rim: [0.12, 0.10, 0.10], side: T.DoubleSide });
    root.add(mesh(new Clay().pad(0, 0, 0, 0.17, 0.19, 0.60, 0.06, orange).pad(0, 0.015, -0.18, 0.185, 0.10, 0.22, 0.04, sun).at(0, 0.02, -0.30, -Math.PI / 2).pot([[0.045, 0], [0.045, 0.34], [0.07, 0.34], [0.075, 0.44], [0.05, 0.45], [0.042, 0.40], [0, 0.38]], [dark, sun, sun, sun, dark, dark]).at(0, -0.17, 0.16, 0.25).pad(0, 0, 0, 0.10, 0.24, 0.12, 0.04, dark).at(0, -0.12, -0.17).pad(0, 0, 0, 0.09, 0.12, 0.17, 0.035, dark).at(0, 0.11, 0.02).pot([[0.06, 0], [0.055, 0.06], [0.09, 0.075]], sun)
      .at(0.012, -0.20, 0.17).ball(0, 0, 0, 0.088, 0.105, 0.10, pale).at(-0.01, -0.20, -0.18).ball(0, 0, 0, 0.10, 0.085, 0.10, pale).at().tube([[0.03, -0.24, 0.24], [0.16, -0.42, 0.55]], 0.062, blue).tube([[-0.05, -0.23, -0.10], [-0.26, -0.50, 0.42]], 0.062, blue).build(), toy));
    const glass = new T.Mesh(new T.SphereGeometry(0.155, 28, 18), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.20, roughness: 0.05, depthWrite: false })); glass.position.set(0, 0.31, 0.02); glass.renderOrder = 5; root.add(glass);
    const bead = new T.InstancedMesh(new T.SphereGeometry(0.036, 12, 8), new T.MeshStandardMaterial({ roughness: 0.2, emissive: 0x222222 }), MAG), one = new T.Matrix4(), spots = [];
    for (let k = 0; k < MAG; k++) { const layer = k < 10 ? 0 : k < 19 ? 1 : 2, i = k - [0, 10, 19][layer], n = [10, 9, 5][layer], a = i / n * TAU + layer, r = i < n - 3 + (layer === 2 ? 3 : 0) ? [0.088, 0.104, 0.06][layer] : 0.035; spots.push([Math.cos(a) * r, 0.225 + layer * 0.062 + (r < 0.04 ? 0.01 : 0), 0.02 + Math.sin(a) * r]); }
    spots.forEach((p, k) => { bead.setMatrixAt(k, one.makeTranslation(...p)); bead.setColorAt(k, new T.Color(HUES[MAG - 1 - k])); }); bead.frustumCulled = false; root.add(bead); return { root, bead };
  }

  const FRAMES = [[-1.72, 2.36, 1.06, 0.84], [1.78, 2.22, 0.92, 1.12]];
  // Two oil paintings, made up here: a robot on a hill, and a toad in its Sunday best.
  function oils(c, w, h, k) {
    const sky = c.createLinearGradient(0, 0, 0, h); (k ? ['#2f3b46', '#6d5a3c'] : ['#25507c', '#f2b36a']).forEach((v, q) => sky.addColorStop(q, v)); c.fillStyle = sky; c.fillRect(0, 0, w, h); const dab = (x, y, rx, ry, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(x * w, y * h, rx * w, ry * h, 0, 0, TAU); c.fill(); }, box = (x, y, a, b, color, r = 0.02) => { c.fillStyle = color; c.beginPath(); c.roundRect(x * w, y * h, a * w, b * h, r * w); c.fill(); };
    if (k) { dab(0.5, 1.02, 0.46, 0.36, '#23356b'); dab(0.5, 0.80, 0.20, 0.12, '#f3ead2'); dab(0.5, 0.52, 0.32, 0.20, '#7f9c3c'); dab(0.5, 0.60, 0.29, 0.12, '#e6dba8'); for (const x of [0.29, 0.71]) { dab(x, 0.36, 0.10, 0.075, '#7f9c3c'); dab(x, 0.36, 0.068, 0.05, '#f1b73a'); dab(x, 0.36, 0.042, 0.014, '#15110f'); } c.strokeStyle = '#3c4a1c'; c.lineWidth = w * 0.012; c.beginPath(); c.moveTo(w * 0.22, h * 0.52); c.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.78, h * 0.52); c.stroke(); dab(0.5, 0.84, 0.05, 0.03, '#c92f2a'); }
    else { dab(0.72, 0.42, 0.12, 0.15, '#fff0c0'); dab(0.25, 1.05, 0.62, 0.42, '#3d6b4a'); dab(0.85, 1.1, 0.5, 0.36, '#2a4f42'); c.fillStyle = '#e8362f'; c.beginPath(); c.moveTo(w * 0.30, h * 0.56); c.lineTo(w * 0.12, h * 0.72); c.lineTo(w * 0.33, h * 0.72); c.fill(); box(0.29, 0.52, 0.10, 0.16, '#46a6ee'); box(0.25, 0.32, 0.18, 0.20, '#46a6ee'); box(0.29, 0.355, 0.13, 0.13, '#0d1722'); box(0.32, 0.38, 0.02, 0.07, '#9fe6ff', 0.005); box(0.37, 0.38, 0.02, 0.07, '#9fe6ff', 0.005); }
    for (let q = 0; q < 900; q++) { c.globalAlpha = 0.05; c.fillStyle = q % 2 ? '#ffffff' : '#000000'; c.fillRect(U.hash(q, 1) * w, U.hash(q, 2) * h, 14, 2); } c.globalAlpha = 1;
  }

  let stage = null;
  const open = window.Demo.art.inParts(function* () {
    if (!T) return null; const view = Glow.view({ shadows: true }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.1, 40); camera.position.set(...EYE); camera.lookAt(EYE[0], EYE[1], 0); camera.updateMatrixWorld();
    const canvas = document.createElement('canvas'); canvas.width = W * TEX; canvas.height = VIEW * TEX; const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; texture.generateMipmaps = false; texture.minFilter = T.LinearFilter; const slide = { value: texture };
    const lamp = new T.DirectionalLight(0xfff0d8, 3.1); lamp.position.set(-2.6, 6.2, 4.6); lamp.target.position.set(0, 1.4, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1536, 1536); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.02; Object.assign(lamp.shadow.camera, { left: -3.6, right: 3.6, top: 3, bottom: -3, near: 1, far: 13 });
    const side = new T.PointLight(0x9fc4ff, 9, 9, 1.6); side.position.set(3.2, 2.6, 2.4); const spot = new T.PointLight(0xffc98a, 10, 6, 1.8); spot.position.set(0, 3.9, 0.9); scene.add(lamp, lamp.target, side, spot, new T.HemisphereLight(0xdfe6ff, 0x6a4a34, 1.05));
    yield; const matte = painted({ rough: 0.8, grain: 0.07, scale: 5, rim: [0.05, 0.05, 0.06], side: T.DoubleSide }, slide), plaster = painted({ rough: 0.62, grain: 0.05, scale: 9, rim: [0.12, 0.12, 0.14] }, slide), gilt = painted({ rough: 0.35, metal: 0.55, grain: 0.18, scale: 14, rim: [0.2, 0.13, 0.04] }, slide);
    const wall = light('#0f5a55'), low = light('#0b3f3e'), cream = light('#efe3cb'), gold = light('#e2ab45'), oak = [light('#8a5a34'), light('#7a4c2a'), light('#96653c')], stone = light('#cfd3d6'), room = new Clay();
    room.sheet(1, 1, (u, v) => [[(u - 0.5) * 14, 0.72 + v * 5, -1.5], [0, 0, 1]], wall).pad(0, 0.36, -1.48, 14, 0.74, 0.10, 0.01, low).pad(0, 0.75, -1.46, 14, 0.07, 0.16, 0.02, cream).pad(0, 0.08, -1.42, 14, 0.18, 0.12, 0.02, cream); for (let x = -5.6; x < 6; x += 0.9) room.pad(x, 0.40, -1.42, 0.72, 0.42, 0.03, 0.01, light('#0e4a47'));
    for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { const x = (i - 13) * 0.42, z = -1.4 + j * 0.62 + (i % 2) * 0.31; room.pad(x, -0.02, z, 0.412, 0.04, 0.612, 0.006, oak[(i * 7 + j * 5) % 3], { steps: 1 }); }
    yield; room.pad(0, 0.29, 0.05, 1.86, 0.58, 1.60, 0.03, stone).pad(0, 0.56, 0.05, 2.02, 0.10, 1.76, 0.03, light('#e6e8ea')).pad(0, 0.06, 0.05, 2.02, 0.12, 1.76, 0.03, stone); scene.add(mesh(room.build(), matte));
    yield; const frames = new Clay(); for (const [x, y, w, h] of FRAMES) { for (const s of [-1, 1]) { frames.pad(x + s * (w / 2 + 0.05), y, -1.43, 0.12, h + 0.22, 0.10, 0.04, gold); frames.pad(x, y + s * (h / 2 + 0.05), -1.43, w + 0.22, 0.12, 0.10, 0.04, gold); } } for (const x of [-1.5, 1.5]) frames.at(x, 0, 1.35).pot([[0.17, 0], [0.17, 0.03], [0.03, 0.07], [0.025, 0.84], [0.055, 0.86], [0.055, 0.92], [0, 0.96]], gold); scene.add(mesh(frames.at().build(), gilt));
    const rope = new Clay(), red = light('#a3192b'); rope.tube([[-1.5, 0.86, 1.35], [-0.8, 0.55, 1.42], [0, 0.46, 1.44], [0.8, 0.55, 1.42], [1.5, 0.86, 1.35]], 0.034, red); for (const s of [-1, 1]) rope.tube([[s * 1.5, 0.86, 1.35], [s * 2.3, 0.56, 1.3], [s * 3.2, 0.7, 1.2]], 0.034, red); scene.add(mesh(rope.build(), matte));
    yield; FRAMES.forEach(([x, y, w, h], k) => { const m = new T.Mesh(new T.PlaneGeometry(w + 0.02, h + 0.02), new T.MeshStandardMaterial({ map: GL.canvasTex(384, Math.round(384 * h / w), (c, a, b) => oils(c, a, b, k)), roughness: 0.55 })); m.position.set(x, y, -1.44); scene.add(m); });
    const plate = new T.Mesh(new T.PlaneGeometry(0.96, 0.54), new T.MeshStandardMaterial({ map: GL.canvasTex(512, 288, (c) => { c.fillStyle = '#e9c069'; c.fillRect(0, 0, 512, 288); c.strokeStyle = '#6b4712'; c.lineWidth = 8; c.strokeRect(16, 16, 480, 256); c.fillStyle = '#3d2708'; c.font = U.font(98, 700); c.textAlign = 'center'; c.fillText('Please do', 256, 126, 450); c.fillText('not paint', 256, 226, 450); }), roughness: 0.4 })); plate.position.set(-1.72, 1.36, -1.46); scene.add(plate);
    yield; const statue = cat(scene, plaster); yield; const toy = gun(); scene.add(toy.root); const dots = Glow.sprites(420); scene.add(dots);
    return (stage = { view, scene, camera, canvas, pen: canvas.getContext('2d'), texture, statue, toy, dots, spot });
  });

  // ---------------------------------------------------------------- paint
  function splat(pen, x, y, color, seed) {
    const random = U.rng(seed), s = TEX, r = 14.5 + random() * 3.5; pen.save(); pen.scale(s, s); pen.fillStyle = color; pen.beginPath();
    const n = 26, at = []; for (let k = 0; k < n; k++) { const q = r * (0.84 + 0.22 * random() + (random() < 0.22 ? 0.42 * random() : 0)), a = k / n * TAU; at.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
    at.forEach((p, k) => { const next = at[(k + 1) % n], mid = [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2]; if (!k) pen.moveTo((at[n - 1][0] + p[0]) / 2, (at[n - 1][1] + p[1]) / 2); pen.quadraticCurveTo(...p, ...mid); }); pen.fill();
    for (let k = 0; k < 9; k++) { const a = random() * TAU, d = r * (1.2 + random() * 1.1); pen.beginPath(); pen.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.8 + random() * 2.1, 0, TAU); pen.fill(); }
    pen.globalAlpha = 0.20; pen.fillStyle = '#ffffff'; pen.beginPath(); pen.arc(x - r * 0.18, y - r * 0.2, r * 0.6, 0, TAU); pen.fill(); pen.globalAlpha = 0.16; pen.fillStyle = '#000000'; pen.beginPath(); pen.arc(x + r * 0.1, y + r * 0.3, r * 0.52, 0, TAU); pen.fill(); pen.restore();
    return Array.from({ length: 1 + Math.floor(random() * 2) }, () => ({ x: x + (random() - 0.5) * r * 1.2, y: y + r * 0.5, w: 1.1 + random() * 1.3, left: 10 + random() * 34, color }));
  }
  function ooze(pen, S, dt) { // drips run down, slower and slower
    let any = false; for (const d of S.drips) { if (d.left < 0.5) continue; any = true; const step = Math.min(d.left, (6 + d.left * 1.4) * dt); pen.fillStyle = d.color; pen.beginPath(); pen.roundRect((d.x - d.w) * TEX, d.y * TEX, d.w * 2 * TEX, (step + d.w * 2.4) * TEX, d.w * TEX); pen.fill(); d.y += step; d.left -= step; }
    S.drips = S.drips.filter((d) => d.left >= 0.5); return any;
  }
  function wash(pen, S, k) { pen.save(); pen.globalCompositeOperation = 'source-atop'; pen.globalAlpha = k; pen.fillStyle = '#eee7da'; pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height); pen.restore(); S.dirty = true; }

  // ---------------------------------------------------------------- the picture
  const REST = [0.50, -0.47, -1.22];
  const place = (at, z) => { const k = (EYE[2] - z) / FOCAL; return [EYE[0] + (MARK[0] + at[0] - W / 2) * k, EYE[1] - (MARK[1] - at[1] - VIEW / 2) * k, z]; };
  function render(ctx, S) {
    const s = open(); if (!s) { Works.lost(ctx, H); return; }
    const dt = S.lag, t = S.t, { pen } = s; S.lag = 0;
    if (S.wipe) { pen.clearRect(0, 0, s.canvas.width, s.canvas.height); S.wipe = false; S.dirty = true; } if (S.fade) { wash(pen, S, S.fade); S.fade = 0; }
    for (const p of S.fresh) { S.drips.push(...splat(pen, MARK[0] + p.at[0], MARK[1] - p.at[1], HUES[p.k], p.seed)); S.dirty = true; } S.fresh.length = 0; if (ooze(pen, S, dt)) S.dirty = true; if (S.dirty) { s.texture.needsUpdate = true; S.dirty = false; }
    // the gun turns to where it aims, and jumps back with each ball
    const aim = place([S.aim[0], S.aim[1]], 0.7), g = s.toy.root, from = V(EYE[0] + REST[0], EYE[1] + REST[1], EYE[2] + REST[2]), sway = S.firing ? 0 : 1; g.position.set(from.x + 0.006 * Math.sin(t * 1.3) * sway, from.y + 0.008 * Math.sin(t * 1.9) * sway + S.jolt * 0.018 - S.reload * 0.28, from.z + S.jolt * 0.085); g.lookAt(2 * g.position.x - aim[0], 2 * g.position.y - aim[1], 2 * g.position.z - aim[2]); g.scale.setScalar(0.9); g.rotateX(S.jolt * 0.085 - S.reload * 0.7); g.rotateZ(S.jolt * 0.05 * (S.shots.length % 2 ? 1 : -1) + S.reload * 0.35); s.toy.bead.count = S.gun.left; g.updateMatrixWorld();
    const muzzle = V(0, 0.02, -0.76).applyMatrix4(g.matrixWorld);
    // the cat does not approve
    const look = clamp((S.last ? S.last[0] : 0) / 130, -1, 1), up = clamp((S.last ? S.last[1] : 0) / 120, -0.6, 1), cat = s.statue; cat.lid = toward(cat.lid, S.firing ? -0.25 : S.shots.length && S.since < 3 ? 0.55 : 0.28, S.firing ? 16 : 5, dt); const shut = Math.sin(t * 0.83) > 0.99 ? 1.5 : cat.lid; for (const e of cat.eyes) { e.dot.position.set(toward(e.dot.position.x, look * 0.048, 9, dt), toward(e.dot.position.y, up * 0.034 - 0.012, 9, dt), 0); e.lid.rotation.x = lerp(-0.75, 0.42, shut); }
    const { dots } = s; dots.begin(); for (const b of S.balls) { const u = b.t / b.long, to = place(b.at, 0.75); dots.put(lerp(muzzle.x, to[0], u), lerp(muzzle.y, to[1], u), lerp(muzzle.z, to[2], u), lerp(0.045, 0.035, u), b.tint, 1, DOT.disc, { solid: 1 }); } if (S.flash > 0.02) { dots.put(muzzle.x, muzzle.y, muzzle.z, 0.16 * S.flash, S.flashTint, S.flash, DOT.puff); } S.bits.draw(dots); dots.end();
    s.camera.position.set(EYE[0], EYE[1], EYE[2] + S.jolt * 0.012); s.camera.updateMatrixWorld(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.16, expose: 0.74, time: t });
  }

  // ---------------------------------------------------------------- the crosshair and the panel
  const WHY = { hit: C.good, pull: C.yellow, dice: C.bad };
  function sight(ctx, S) {
    ctx.lineWidth = 2; ctx.setLineDash([5, 5]); U.circle(ctx, MARK[0], MARK[1], RING, null, '#ffffffb0'); ctx.setLineDash([]);
    const x = MARK[0] + S.aim[0], y = MARK[1] - S.aim[1], r = 7 + S.gun.cone; for (const [color, w] of [['#101112cc', 5], ['#ffffff', 2.4]]) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(x + c * r, y + s * r); ctx.lineTo(x + c * (r + 11), y + s * (r + 11)); } ctx.stroke(); if (S.gun.cone > 3) { ctx.lineWidth = w * 0.55; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(x, y, S.gun.cone, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } } ctx.lineCap = 'butt';
    if (S.drag) { const [a, b] = S.drag.now, n = Math.hypot(a - S.drag.from[0], b - S.drag.from[1]); if (n > 8) { ctx.globalAlpha = 0.85; U.arrow(ctx, ...S.drag.from, a, b, C.yellow, 4); ctx.globalAlpha = 1; } }
  }
  const MAP = [10, VIEW + 10, 206, 216], KICK = [232, VIEW + 38, 386, 26], CONE = [232, VIEW + 96, 386, 26], LOG = [230, VIEW + 192, 400, 34];
  const words = (u, list) => list[Math.min(list.length - 1, Math.round(u * (list.length - 1)))];
  function map(ctx, S) {
    const [x, y, w, h] = MAP, k = 1.02, X = (v) => x + w / 2 + v * k, Y = (v) => y + h - 44 - v * k; slab(ctx, MAP, C.bg2); ctx.save(); ctx.beginPath(); ctx.roundRect(...MAP, 9); ctx.clip();
    U.circle(ctx, X(0), Y(0), RING * k, C.grid); const kick = S.shots.length ? S.shots.map((s) => s.kick) : PATH, faint = !S.shots.length;
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; if (!faint) { ctx.strokeStyle = C.ink; ctx.beginPath(); S.shots.forEach((s, q) => { ctx[q ? 'lineTo' : 'moveTo'](X(-s.pull[0]), Y(-s.pull[1])); }); ctx.stroke(); } ctx.globalAlpha = faint ? 0.35 : 1; kick.forEach((p, q) => U.circle(ctx, X(p[0]), Y(p[1]), 5, HUES[q])); ctx.globalAlpha = 1; ctx.restore();
    U.circle(ctx, x + 17, y + 17, 5, HUES[0]); U.circle(ctx, x + 23, y + 17, 5, HUES[4]); U.circle(ctx, x + 29, y + 17, 5, HUES[8]); say(ctx, 'the kick', x + 41, y + 23, { size: 17 }); ctx.fillStyle = C.ink; ctx.fillRect(x + 12, y + h - 18, 22, 3); say(ctx, 'your pull, mirrored', x + 41, y + h - 11, { size: 17, room: w - 50 });
  }
  function panel(ctx, S) {
    map(ctx, S); const wild = S.rule.wild, wide = S.rule.scatter / 60, p = practice(S.rule);
    say(ctx, 'Kick', 230, KICK[1] - 6, { size: 18.5 }); say(ctx, words(wild, ['the same every time', 'nearly the same', 'half random', 'mostly random', 'new every time']), 630, KICK[1] - 6, { size: 18.5, color: C.yellow, align: 'right' }); Works.slider(ctx, KICK, wild, { hover: S.over === 'kick' });
    say(ctx, 'Scatter', 230, CONE[1] - 6, { size: 18.5 }); say(ctx, wide === 0 ? 'none' : words(wide, ['tiny', 'small', 'medium', 'wide', 'very wide']), 630, CONE[1] - 6, { size: 18.5, color: C.yellow, align: 'right' }); Works.slider(ctx, CONE, wide, { hover: S.over === 'cone' });
    [['First try', p.first, VIEW + 129], ['After practice', p.later, VIEW + 156]].forEach(([name, n, y], k) => { say(ctx, name, 230, y + 17, { size: 18, color: k ? C.ink : C.mute }); slab(ctx, [360, y + 2, 190, 18], C.grid, 5); S.bar[k] = toward(S.bar[k], n / MAG, 0.35, 0.3); slab(ctx, [360, y + 2, Math.max(8, 190 * S.bar[k]), 18], k ? C.good : C.mute, 5); say(ctx, `${Math.round(n)} of ${MAG}`, 630, y + 17, { size: 18, align: 'right', color: k ? C.good : C.mute }); });
    const [x, y, , h] = LOG; say(ctx, 'You', x, y + 24, { size: 18, color: S.log.length ? C.ink : C.mute }); if (!S.log.length) say(ctx, 'hold the picture and pull down', x + 130, y + 24, { size: 18, color: C.mute }); S.log.slice(-7).forEach((n, k) => { const bx = 360 + k * 39; let top = y + h; for (const why of ['hit', 'pull', 'dice']) { const tall = n[why] / MAG * h; ctx.fillStyle = WHY[why]; ctx.fillRect(bx, top - tall, 32, tall); top -= tall; } if (n.hit > 3) say(ctx, String(n.hit), bx + 16, y + h - 4, { size: 16, align: 'center', color: C.bg }); });
  }
  function result(ctx, S) {
    const n = S.count, rows = [[n.hit, 'on the nose', C.good], [n.pull, 'your pull', C.yellow], [n.dice, 'the gun\u2019s dice', C.bad]]; let x = 12; for (const [v, text, tone] of rows) x += pill(ctx, x, 12, `${v} ${text}`, { size: 18, color: tone }) + 8;
  }

  // ---------------------------------------------------------------- running it
  const TOUR = [{ wild: 0, scatter: 12, know: false, text: 'The first try: it climbs before you react' }, { wild: 0, scatter: 12, know: true, text: 'The same kick every time, so practice works' }, { wild: 1, scatter: 12, know: true, text: 'A new kick every time: nothing to learn' }, { wild: 0, scatter: 60, know: true, text: 'Wide scatter: a perfect pull still misses' }];
  function load(S) { S.gun = newGun(++S.seed); S.shots = []; S.count = { hit: 0, pull: 0, dice: 0 }; S.fade = S.loads++ ? 0.72 : 0; if (S.loads % 7 === 0) S.wipe = true; S.pull = [0, 0]; S.aim = [0, 0]; S.next = 0; S.spent = false; S.clock = 0; }

  define('recoil-and-spread', {
    h: H, params: [],
    hint: 'Hold the picture to fire and pull down, against the kick. The dashed ring on the nose is the target. When the balls are out, every miss is put down to your pull or to the dice in the gun. Let go for a moment and the gun settles. Drag the two sliders to make another gun.',
    watch: 'A paintball gun fires 24 balls at the nose of a plaster cat. Red comes first and violet last. Watch how much practice helps when the kick is the same every time, and how little when it is new every time or the scatter is wide.',
    modelNote: 'The kick, the scatter and the pace are made up for this gun. The two bars come from a simulated hand that sees the aim move and answers 0.2 seconds later. After practice it also remembers the mean kick of 20 magazines. A miss counts as yours when the aim was off the ring as the ball left, and as the dice when the aim was on it.',
    play: { controls: 'hold to fire, and pull down against the kick', tap: 'Fire' },
    init() { const S = { t: 0, lag: 0, seed: 3, loads: 0, rule: { wild: 0, scatter: 12 }, step: 0, mine: false, hand: null, drips: [], fresh: [], balls: [], bits: T ? Works.bits() : null, jolt: 0, reload: 0, flash: 0, flashTint: [1, 1, 1], aim: [0, 0], pull: [0, 0], since: 0, log: [], bar: [0.3, 0.9], over: null, drag: null, firing: false, last: null, wipe: true }; load(S); S.hand = newHand(null, 5); return S; },
    update(S, dt, P, I) {
      if (!T) return; const m = I.mouse; S.t += dt; S.lag += dt; S.since += dt;
      // the sliders
      const near = ([x, y, w, h]) => inside([x - 12, y - 24, w + 24, h + 28], m); S.over = m.inside ? (near(KICK) ? 'kick' : near(CONE) ? 'cone' : null) : null; if (m.clicked && !I.auto && S.over) S.slide = S.over; if (!m.down) S.slide = null;
      if (S.slide) { const u = clamp((m.x - KICK[0]) / KICK[2], 0, 1), rule = S.slide === 'kick' ? { ...S.rule, wild: Math.round(u * 4) / 4 } : { ...S.rule, scatter: Math.round(u * 10) * 6 }; if (rule.wild !== S.rule.wild || rule.scatter !== S.rule.scatter) { S.rule = rule; S.log = []; load(S); } S.mine = true; }
      const auto = I.auto; if (S.was === false && auto) { load(S); S.since = 0; } if (auto && S.was === false) S.hand = newHand(practice(S.rule).mean, S.seed); S.was = auto;

      if (auto) { // a hand that has practiced, or not, shows the gun
        const show = S.mine ? null : TOUR[S.step]; S.text = show?.text || null; if (S.spent && S.since > 2.2) { if (!S.mine) { S.step = (S.step + 1) % TOUR.length; const { wild, scatter, know } = TOUR[S.step]; S.rule = { wild, scatter }; S.hand = newHand(know ? practice(S.rule).mean : null, S.seed * 7); } else S.hand = newHand(practice(S.rule).mean, S.seed * 7); load(S); }
        S.clock += dt; S.firing = !S.spent && S.clock > 0.9; S.drag = null; if (S.clock > 0.9) { S.handT = (S.handT || 0) + dt; S.pull = [...follow(S.hand, S.gun, S.handT, dt, S.firing)]; }
      } else {
        S.text = null; if (m.clicked && m.y < VIEW) { if (S.spent || !S.live) { load(S); S.live = true; } S.drag = { from: [m.x, m.y], now: [m.x, m.y], at: [...S.pull] }; }
        if (S.drag) { S.drag.now = [m.x, m.y]; S.pull = [S.drag.at[0] + m.x - S.drag.from[0], S.drag.at[1] - (m.y - S.drag.from[1])]; if (!m.down) S.drag = null; }
        const space = I.keys.has('Space'); if (space && S.spent && I.pressed.has('Space')) load(S); if (space) { const go = (a, b) => (I.keys.has(b) ? 1 : 0) - (I.keys.has(a) ? 1 : 0); S.pull = [S.pull[0] + go('ArrowLeft', 'ArrowRight') * 170 * dt, S.pull[1] + go('ArrowDown', 'ArrowUp') * 170 * dt]; }
        S.firing = !S.spent && (!!S.drag || space); if (!S.firing && !S.spent && S.gun.since > 0.25) S.pull = S.pull.map((v) => toward(v, 0, 9, dt));
      }
      if (auto) S.live = false;

      if (S.firing && (S.next -= dt) <= 0) {
        S.next = PACE; const pull = [...S.pull]; if (!S.gun.n) S.shots = []; const s = fire(S.gun, S.rule, pull); S.count[s.why]++; S.shots.push({ kick: [...S.gun.kick], pull }); S.last = s.at; S.jolt = 1; S.flash = 1; S.flashTint = light(HUES[s.k], 1.3); S.balls.push({ at: s.at, t: 0, long: 0.07, k: s.k, tint: light(HUES[s.k], 1.1) });
        if (!S.gun.left) { S.spent = true; S.since = 0; if (!auto) S.log.push({ ...S.count }); }
      }
      if (!S.firing) { rest(S.gun, dt); S.next = Math.max(0, S.next - dt); } S.aim = [0, 1].map((q) => S.gun.kick[q] + S.pull[q]);
      for (const b of S.balls) { b.t += dt; if (b.t >= b.long) { S.fresh.push({ at: b.at, k: b.k, seed: S.seed * 50 + b.k }); const at = place(b.at, 0.82); S.bits.add(9, at, () => ({ v: [(Math.random() - 0.5) * 2.4, (Math.random() - 0.2) * 2.4, 0.5 + Math.random() * 1.6], long: 0.3 + Math.random() * 0.3, size: 0.010 + Math.random() * 0.016, tint: b.tint, kind: 'disc', fall: 7 })); } }
      S.balls = S.balls.filter((b) => b.t < b.long); S.bits.step(dt); S.jolt = toward(S.jolt, 0, 15, dt); S.flash = toward(S.flash, 0, 22, dt); S.reload = toward(S.reload, S.spent && S.since > 0.25 ? 1 : 0, 7, dt);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); if (!stage) return; sight(ctx, S); panel(ctx, S);
      if (S.spent) result(ctx, S); else if (S.text) pill(ctx, 12, 12, S.text, { size: 18 });
    },
  });
})();
