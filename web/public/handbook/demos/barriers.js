// Planning for accessibility. A level drawn on blueprint paper asks four things of whoever plays it: read, hear, press
// fast, tell two colors apart. Tap one while it is a drawing and a second way through costs a pencil line. Build it
// first and it turns into wood, a crowd walks in, some of them stop, and the same tap has to break finished blocks.
(() => {
  const { U, GL, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, H = 480;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the course
  const YA = 1.5, YB = 0.5, ZA = -2.4, ZB = 1.9, XR = 7, XL = -5.6, HALF = 1.1;
  const LONG = XR - XL, TURN = ZB - ZA, B0 = LONG + TURN, END = B0 + 10.1; // distances along the path
  const LANE = 0.42;
  const TINT = {
    maple: '#e0b27a', oak: '#c48a52', cream: '#f3e6c8', red: '#d64f3c', blue: '#2f79b5', yellow: '#f0b93a', green: '#4c9a6a', teal: '#2f8f8c', dark: '#3a2c26', white: '#fbf6e6',
    leaf: '#7f9a3c', brick: '#c25a3e', rope: '#8b6a45', lamp: '#ffc84a',
  };
  // Distance along the path and offset toward the right of the walker, to a place in the world.
  function place(s, lat) {
    if (s < LONG) return [XR - s, YA, ZA - lat];
    if (s < B0) { const v = s - LONG; return [XL - lat, lerp(YA, YB, clamp((v - 1) / (TURN - 2), 0, 1)), ZA + v]; }
    return [XL + s - B0, YB, ZB + lat];
  }
  const GATES = [
    { icon: 'eye', ask: 'read', fixed: 'big letters', stop: 3.3, from: 3.2, to: 4.9, at: [3.1, YA + 1.95, ZA - 0.6], stuck: 'cannot read the sign' },
    { icon: 'ear', ask: 'hear', fixed: 'a light too', stop: 7.7, from: 7.6, to: 9.7, at: [-1.6, YA + 3.05, ZA], stuck: 'cannot hear the horn' },
    { icon: 'hand', ask: 'mash', fixed: 'one pull', stop: B0 + 2.1, from: B0 + 2.0, to: B0 + 3.6, at: [-2.75, YB + 2.75, ZB], stuck: 'cannot mash the button' },
    { icon: 'hue', ask: 'tell apart', fixed: 'shapes too', stop: B0 + 4.7, from: B0 + 4.6, to: B0 + 7, at: [0.55, YB + 1.1, ZB - 0.3], stuck: 'cannot tell red from green' },
  ];
  const BALL = { stop: B0 + 7.7, s: B0 + 8.6, x: XL + 8.6, period: 2.3, reach: 0.62, at: [XL + 8.6, YB + 3.45, ZB] };
  const PLAZA = { x: 6.32, z: 1.7 };
  // Which side of each pair of tiles holds. The walkers follow it.
  const SAFE = [1, 0, 0, 1], TILE = 0.6, TILE0 = B0 + 4.65;
  function lane(s) {
    if (s < LONG - 0.4) return LANE;
    if (s < B0) return lerp(LANE, -LANE, ease((s - LONG + 0.4) / TURN));
    const k = Math.floor((s - TILE0) / TILE);
    if (k >= 0 && k < 4) return SAFE[k] ? -0.45 : 0.4;
    return -LANE;
  }

  // Every part is a toy block: kind, middle of its underside, size, color. gate = torn out when that gate changes,
  // extra = only there once the gate has its second way through, first = only there before.
  const PARTS = [];
  const part = (kind, x, y, z, w, h, d, color, more = {}) => PARTS.push({ kind, x, y, z, w, h, d, color, rx: 0, rz: 0, ...more });
  const box = (...a) => part('box', ...a), cyl = (...a) => part('cyl', ...a), ball = (...a) => part('ball', ...a), cone = (...a) => part('cone', ...a);
  (() => {
    const { maple, oak, cream, red, blue, yellow, green, teal, dark, white, leaf, brick, rope, lamp } = TINT;
    const gateAt = (s) => { const g = GATES.findIndex((o) => s >= o.from && s <= o.to); return g < 0 ? undefined : g; };
    // upper street, on arches
    for (let k = 0; k < 12; k++) {
      const s = 0.525 + k * 1.05, x = XR - s, g = gateAt(s);
      box(x, YA - 0.28, ZA, 1.03, 0.28, HALF * 2, k % 2 ? maple : cream, { gate: g, raw: 1 });
      if (k % 2 === 0) for (const z of [-0.75, 0.75]) { box(x, 0, ZA + z, 0.5, 0.5, 0.5, [blue, teal, green][k / 2 % 3], {}); box(x, 0.5, ZA + z, 0.42, 0.42, 0.42, [yellow, red, cream][k / 2 % 3], {}); box(x, 0.92, ZA + z, 0.62, 0.3, 0.6, oak, { raw: 1 }); }
    }
    // the corner and the stairs down
    box(XL, YA - 0.28, ZA, HALF * 2, 0.28, HALF * 2, maple, { raw: 1 }); box(XL - 0.6, 0, ZA - 0.6, 0.7, 1.22, 0.7, red); box(XL + 0.5, 0, ZA + 0.6, 0.6, 1.22, 0.6, blue);
    for (let k = 0; k < 6; k++) { const h = lerp(YA, YB, (k + 1) / 7); box(XL, 0, ZA + 1.3 + k * 0.38, HALF * 2, h, 0.37, k % 2 ? cream : oak, { raw: 1 }); }
    // lower street
    box(XL, 0, ZB, HALF * 2, YB, HALF * 2, maple, { raw: 1 });
    for (let k = 0; k < 4; k++) { const s = B0 + 1.1 + 0.44 + k * 0.88; box(XL + s - B0, 0, ZB, 0.86, YB, HALF * 2, k % 2 ? maple : cream, { raw: 1, gate: gateAt(s) }); }
    for (let k = 0; k < 4; k++) box(XL + 7.05 + 0.43 + k * 0.87, 0, ZB, 0.85, YB, HALF * 2, k % 2 ? cream : maple, { raw: 1 });
    // toy box where everyone comes out
    box(XR + 0.95, 0, ZA, 1.9, YA + 1.5, 2.4, teal); box(XR + 0.95, YA + 1.5, ZA, 2.1, 0.25, 2.6, yellow); box(XR - 0.02, YA, ZA - LANE, 0.08, 1.05, 0.8, dark);
    // finish
    box(PLAZA.x, 0, PLAZA.z, 2.75, YB, 3.0, green); box(PLAZA.x, YB - 0.04, PLAZA.z, 2.45, 0.08, 2.7, cream, { raw: 1 });
    cyl(PLAZA.x + 1.05, YB, PLAZA.z - 1.2, 0.13, 3.0, 0.13, white); cyl(PLAZA.x - 1.05, YB, PLAZA.z - 1.2, 0.13, 3.0, 0.13, white);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 2; j++) box(PLAZA.x - 0.875 + k * 0.35, YB + 2.25 + j * 0.35, PLAZA.z - 1.2, 0.35, 0.35, 0.09, (k + j) % 2 ? dark : white);

    // 0 read: a bar across the way, and a sign that says how to open it
    const bar = 3.1;
    box(bar, YA, ZA - 0.98, 0.26, 0.95, 0.26, red, { gate: 0 }); box(bar, YA, ZA + 0.98, 0.22, 0.6, 0.22, red, { gate: 0 });
    box(bar, YA + 0.62, ZA, 0.13, 0.13, 1.9, white, { gate: 0, move: 'bar' });
    box(bar + 0.5, YA, ZA - 1.0, 0.07, 0.75, 0.07, rope, { gate: 0, first: 1 });
    box(bar - 0.95, YA, ZA - 1.02, 0.14, 1.5, 0.14, oak, { gate: 0, extra: 1 }); box(bar + 0.95, YA, ZA - 1.02, 0.14, 1.5, 0.14, oak, { gate: 0, extra: 1 });

    // 1 hear: a weight that drops after a horn
    const drop = GATES[1].at[0];
    for (const z of [-1.0, 1.0]) { box(drop, YA, ZA + z, 0.3, 2.35, 0.3, blue, { gate: 1 }); }
    box(drop, YA + 2.35, ZA, 0.42, 0.3, 2.5, yellow, { gate: 1 });
    box(drop, YA, ZA, 0.95, 0.72, 1.45, red, { gate: 1, move: 'weight' }); box(drop, YA + 0.72, ZA, 0.6, 0.16, 0.9, dark, { gate: 1, move: 'weight' });
    cone(drop + 0.42, YA + 1.42, ZA + 1.0, 0.44, 0.5, 0.44, yellow, { gate: 1, rz: Math.PI / 2, move: 'horn' });
    ball(drop + 0.1, YA + 2.63, ZA + 0.72, 0.62, 0.62, 0.62, lamp, { gate: 1, extra: 1, move: 'lamp' }); cyl(drop + 0.1, YA + 2.6, ZA + 0.72, 0.42, 0.12, 0.42, dark, { gate: 1, extra: 1 });

    // 2 mash: a door that a button lifts
    const door = GATES[2].at[0];
    for (const z of [-1.0, 1.0]) box(door, YB, ZB + z, 0.42, 1.75, 0.34, teal, { gate: 2 });
    box(door, YB + 1.75, ZB, 0.5, 0.34, 2.5, teal, { gate: 2 }); for (const z of [-0.85, 0, 0.85]) box(door, YB + 2.09, ZB + z, 0.5, 0.24, 0.42, teal, { gate: 2 });
    for (const z of [-0.6, -0.2, 0.2, 0.6]) box(door, YB, ZB + z, 0.14, 1.4, 0.17, oak, { gate: 2, raw: 1, move: 'door' });
    for (const y of [0.35, 0.95]) box(door - 0.03, YB + y, ZB, 0.13, 0.15, 1.6, oak, { gate: 2, raw: 1, move: 'door' });
    cyl(door - 0.72, YB, ZB - LANE, 0.64, 0.08, 0.64, dark, { gate: 2 }); cyl(door - 0.72, YB + 0.06, ZB - LANE, 0.46, 0.16, 0.46, red, { gate: 2, first: 1, move: 'button' });
    box(door - 0.62, YB, ZB + 1.0, 0.5, 0.26, 0.36, dark, { gate: 2, extra: 1 }); cyl(door - 0.62, YB + 0.16, ZB + 1.0, 0.12, 1.2, 0.12, white, { gate: 2, extra: 1, move: 'lever' }); ball(door - 0.62, YB + 1.26, ZB + 1.0, 0.44, 0.44, 0.44, yellow, { gate: 2, extra: 1, move: 'lever' });

    // 3 color: two tiles side by side, one of them holds
    for (let k = 0; k < 4; k++) for (const side of [0, 1]) {
      const x = XL + TILE0 - B0 + TILE * (k + 0.5), z = ZB + (side ? -0.52 : 0.52), good = SAFE[k] === side;
      box(x, 0.06, z, 0.54, YB - 0.06, 0.98, good ? leaf : brick, { gate: 3 });
      if (good) cyl(x, YB, z, 0.36, 0.05, 0.36, white, { gate: 3, extra: 1 });
      else for (const turn of [1, -1]) box(x, YB, z, 0.52, 0.05, 0.11, white, { gate: 3, extra: 1, ry: turn * 0.86 });
    }

    // the swing that is the game
    const [bx, , bz] = BALL.at, top = BALL.at[1];
    for (const dx of [-0.62, 0.62]) for (const dz of [-1, 1]) { const len = Math.hypot(top - YB, 1.1), tilt = Math.atan2(1.1, top - YB) * -dz; box(bx + dx, YB, bz + dz * 0.55, 0.16, len, 0.16, dx < 0 ? red : blue, { rx: tilt, lean: 1 }); }
    box(bx, top - 0.08, bz, 1.7, 0.18, 0.2, yellow);
    cyl(bx, 0, bz, 0.05, 1, 0.05, rope, { move: 'rope' }); ball(bx, 0, bz, 0.86, 0.86, 0.86, red, { move: 'ball' });
    // on the table
    cyl(-6.2, 0.02, 4.75, 0.26, 4.6, 0.26, yellow, { rz: Math.PI / 2, ry: 0.12, prop: 1 }); cone(-3.72, 0.02, 4.45, 0.26, 0.5, 0.26, maple, { rz: -Math.PI / 2, ry: 0.12, prop: 1 }); box(-8.4, 0, 1.4, 0.9, 0.42, 1.7, TINT.white, { ry: 0.35, prop: 1 }); box(-8.4, 0.002, 1.4, 0.93, 0.3, 0.95, blue, { ry: 0.35, prop: 1 });
  })();
  PARTS.forEach((p, k) => { p.seed = U.hash(k, 3, 9); p.order = clamp((p.x + 7) / 15, 0, 1) * 1.1 + (p.z > 0 ? 0.35 : 0) + p.y * 0.22 + p.seed * 0.18; });
  const blocksOf = (g) => PARTS.filter((p) => p.gate === g && !p.extra).length;

  // ---------------------------------------------------------------- rendering
  const NOISE = `
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
  // One material for every block: painted or bare wood with soft edges, or a white outline on blue paper.
  function toyMaterial(isBox) {
    const m = new T.MeshStandardMaterial({ roughness: 0.52, metalness: 0 });
    m.defines = { ...(m.defines || {}), ...(isBox ? { TOY_BOX: 1 } : {}) };
    m.customProgramCacheKey = () => 'toy' + isBox;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aInfo; varying vec4 vInfo; varying vec3 vP, vHalf, vX, vY, vZ;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vInfo = aInfo; vHalf = 0.5 * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vP = position * 2.0 * vHalf;
        mat3 turn = mat3(viewMatrix) * mat3(instanceMatrix); vX = normalize(turn[0]); vY = normalize(turn[1]); vZ = normalize(turn[2]);`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vInfo; varying vec3 vP, vHalf, vX, vY, vZ; ${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 q = vHalf.x > vHalf.z && vHalf.x > vHalf.y ? vP.xyz : vHalf.z > vHalf.y ? vP.zyx : vP.yxz; vec2 g = vec2(q.x, q.y + q.z * 0.83) + vInfo.y * 37.0;
          float ring = noise(vec2(g.x * 1.1, g.y * 13.0)) * 0.65 + noise(vec2(g.x * 3.0, g.y * 46.0)) * 0.35;
          diffuseColor.rgb *= mix(0.95 + 0.10 * ring, 0.66 + 0.55 * ring, vInfo.z) * (0.93 + 0.14 * vInfo.y);
        }`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifdef TOY_BOX
        {
          float r = min(0.055, min(vHalf.x, min(vHalf.y, vHalf.z)) * 0.6); vec3 over = max(abs(vP) - (vHalf - r), 0.0) * sign(vP);
          normal = normalize(vX * over.x + vY * over.y + vZ * over.z);
        }
        #endif`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vInfo.w;')
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        #ifdef TOY_BOX
          vec3 m = vHalf - abs(vP); float e = m.x + m.y + m.z - min(m.x, min(m.y, m.z)) - max(m.x, max(m.y, m.z)), px = fwidth(e); float line = 1.0 - smoothstep(px * 0.8, px * 1.9, e);
        #else
          float line = smoothstep(0.55, 0.85, 1.0 - abs(dot(normal, normalize(vViewPosition))));
        #endif
          vec3 ink = vInfo.z < -0.5 ? vec3(1.0, 0.80, 0.30) : vec3(0.80, 0.90, 1.0);
          vec3 sheet = mix(vec3(0.020, 0.085, 0.24), vec3(0.055, 0.17, 0.40), clamp(normal.y * 0.5 + 0.5, 0.0, 1.0));
          float hatch = smoothstep(0.35, 0.5, abs(fract((gl_FragCoord.x + gl_FragCoord.y) / 9.0) - 0.5)) * step(normal.x, -0.2); sheet += hatch * 0.03;
          gl_FragColor.rgb = mix(mix(sheet, ink, line), gl_FragColor.rgb, step(0.5, vInfo.x));`);
    };
    return m;
  }

  function sheetTexture() {
    return GL.canvasTex(1536, 1088, (c, w, h) => {
      const k = w / 21; c.fillStyle = '#174079'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = U.vnoise(x / 60, y / 60, 4) * 0.5 + U.hash(x, y, 2) * 0.35; c.fillStyle = `rgba(255,255,255,${v * 0.05})`; c.fillRect(x, y, 4, 4); }
      for (let i = 0; i <= 21 * 2; i++) { c.fillStyle = i % 4 ? 'rgba(190,220,255,0.10)' : 'rgba(190,220,255,0.24)'; c.fillRect(i * k / 2, 0, 1.6, h); if (i * k / 2 < h) c.fillRect(0, i * k / 2, w, 1.6); }
      c.strokeStyle = '#d6e8ff'; c.lineWidth = 4; c.strokeRect(22, 22, w - 44, h - 44); c.lineWidth = 1.5; c.strokeRect(32, 32, w - 64, h - 64);
      c.save(); c.translate(w / 2, h / 2); c.scale(k, k); c.lineWidth = 0.035; c.strokeStyle = 'rgba(214,232,255,0.75)';
      PARTS.filter((p) => p.y < 0.1 && p.kind === 'box' && !p.prop).forEach((p) => c.strokeRect(p.x - p.w / 2, p.z - p.d / 2, p.w, p.d));
      c.setLineDash([0.18, 0.12]); c.strokeRect(XL - HALF, ZA - HALF, LONG + HALF, HALF * 2); c.setLineDash([]); c.restore();
    }, { mips: true });
  }
  function tableTexture() {
    return GL.canvasTex(512, 512, (c, w, h) => {
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 4) {
        const plank = Math.floor(y / 128), g = U.vnoise(x / 150 + plank * 9, y / 5, plank) * 0.6 + U.vnoise(x / 40, y / 2.2, plank + 5) * 0.4, v = 0.62 + g * 0.5 + plank % 2 * 0.06 - (y % 128 < 3 ? 0.35 : 0);
        c.fillStyle = `rgb(${92 * v | 0},${58 * v | 0},${40 * v | 0})`; c.fillRect(x, y, 4, 2);
      }
    });
  }
  function signTexture(big, draft) {
    return GL.canvasTex(big ? 512 : 256, big ? 256 : 160, (c, w, h) => {
      c.fillStyle = draft ? '#143a70' : '#fbf3dc'; c.fillRect(0, 0, w, h); c.strokeStyle = draft ? '#d6e8ff' : TINT.red; c.lineWidth = w * 0.028; c.strokeRect(w * 0.014, w * 0.014, w * 0.972, h - w * 0.028);
      c.fillStyle = draft ? (big ? '#ffd166' : '#d6e8ff') : TINT.dark; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (big) { c.font = U.font(168, 800); c.fillText('PUSH', w / 2, h / 2 + 12); return; }
      c.font = U.font(15, 500); ['To open the gate, lean on the white bar', 'with one hand and push it up gently.', 'Do not climb. Do not duck under it.', 'The management is not responsible for', 'hats, scarves or loose change.'].forEach((s, i) => c.fillText(s, w / 2, 34 + i * 23, w - 24));
    });
  }

  let stage = null;
  function open() {
    if (stage) return stage;
    if (!T || !GL.ok()) return null;
    const scene = new T.Scene(); scene.background = new T.Color('#1a1512'); scene.fog = new T.Fog('#1a1512', 27, 46);
    const sun = new T.DirectionalLight('#ffe3b8', 3.3); sun.position.set(-7, 13, 7.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -11.5, right: 11.5, top: 9, bottom: -9, near: 2, far: 34 });
    const sky = new T.HemisphereLight('#a9c8ff', '#7a4f34', 1.25), lamp = new T.PointLight('#ffb43a', 0, 7, 1.6); lamp.position.set(-1.2, YA + 2.9, ZA + 1.4);
    scene.add(sun, sun.target, sky, lamp);
    const table = new T.Mesh(new T.PlaneGeometry(70, 50).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tableTexture(), roughness: 0.6 })); table.material.map.wrapS = table.material.map.wrapT = T.RepeatWrapping; table.material.map.repeat.set(7, 5); table.position.y = -0.03; table.receiveShadow = true;
    const sheet = new T.Mesh(new T.PlaneGeometry(21, 14.9).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: sheetTexture(), roughness: 0.9 })); sheet.material.map.anisotropy = 8; sheet.receiveShadow = true; sheet.rotation.y = 0.02;
    scene.add(table, sheet);
    const shapes = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 24), ball: new T.SphereGeometry(0.5, 28, 18), cone: new T.ConeGeometry(0.5, 1, 24) };
    // a peg person: body, head, eyes
    const lathe = (pts, n = 18) => {
      const g = new T.CylinderGeometry(1, 1, 1, n, pts.length - 1, true), { position, normal } = g.attributes;
      for (let k = 0; k < position.count; k++) {
        const row = pts.length - 1 - Math.floor(k / (n + 1)), a = (k % (n + 1)) / n * Math.PI * 2, [r, y] = pts[row], [r0, y0] = pts[Math.max(0, row - 1)], [r1, y1] = pts[Math.min(pts.length - 1, row + 1)], len = Math.hypot(r1 - r0, y1 - y0) || 1;
        position.setXYZ(k, Math.sin(a) * r, y, Math.cos(a) * r); normal.setXYZ(k, Math.sin(a) * (y1 - y0) / len, (r0 - r1) / len, Math.cos(a) * (y1 - y0) / len);
      }
      return g;
    };
    shapes.body = lathe([[0, 0], [0.165, 0], [0.19, 0.03], [0.185, 0.12], [0.15, 0.30], [0.11, 0.42], [0.06, 0.47], [0, 0.48]]);
    shapes.head = new T.SphereGeometry(0.155, 18, 14).translate(0, 0.58, 0);
    const eyes = []; for (const x of [-0.055, 0.055]) eyes.push(new T.SphereGeometry(0.024, 8, 6).translate(x, 0.6, 0.143).toNonIndexed());
    const both = new T.BufferGeometry(); for (const name of ['position', 'normal']) both.setAttribute(name, new T.Float32BufferAttribute(eyes.flatMap((g) => [...g.attributes[name].array]), 3)); shapes.eyes = both;
    const meshes = {};
    for (const [name, geometry] of Object.entries(shapes)) {
      const max = name === 'box' ? 620 : name === 'body' || name === 'head' || name === 'eyes' ? 64 : 90, mesh = new T.InstancedMesh(geometry, toyMaterial(name === 'box'), max);
      const info = new T.BufferAttribute(new Float32Array(max * 4), 4); info.isInstancedBufferAttribute = true; info.meshPerAttribute = 1; geometry.setAttribute('aInfo', info); mesh.setColorAt(0, new T.Color(1, 1, 1));
      mesh.frustumCulled = false; mesh.castShadow = name !== 'eyes'; mesh.receiveShadow = true; mesh.userData.max = max; scene.add(mesh); meshes[name] = mesh;
    }
    const signs = [false, true].map((big) => {
      const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), [false, true].map((draft) => (draft ? new T.MeshBasicMaterial({ map: signTexture(big, true), toneMapped: false }) : new T.MeshStandardMaterial({ map: signTexture(big, false), roughness: 0.6 })))[0]);
      mesh.userData.looks = [mesh.material, new T.MeshBasicMaterial({ map: signTexture(big, true), toneMapped: false })]; mesh.castShadow = true; scene.add(mesh); return mesh;
    });
    const camera = new T.PerspectiveCamera(25, W / H, 5, 70);
    return (stage = { scene, sun, lamp, meshes, signs, camera, sharp: 2, slow: 0, last: 0 });
  }

  const matrix = T && new T.Matrix4(), quat = T && new T.Quaternion(), euler = T && new T.Euler(), vPos = T && new T.Vector3(), vSize = T && new T.Vector3();
  const colors = new Map();
  const colorOf = (hex) => { if (!colors.has(hex)) colors.set(hex, new T.Color(hex)); return colors.get(hex); };
  function emit(kind, x, y, z, w, h, d, color, { rx = 0, ry = 0, rz = 0, made = 1, seed = 0.5, raw = 0, glow = 0, order = 'XYZ' } = {}) {
    const mesh = stage.meshes[kind], k = mesh.count; if (k >= mesh.userData.max) return;
    euler.set(rx, ry, rz, order); quat.setFromEuler(euler); matrix.compose(vPos.set(x, y, z), quat, vSize.set(w, h, d)); mesh.setMatrixAt(k, matrix); mesh.setColorAt(k, colorOf(color));
    const info = mesh.geometry.attributes.aInfo.array; info[k * 4] = made; info[k * 4 + 1] = seed; info[k * 4 + 2] = raw; info[k * 4 + 3] = glow; mesh.count = k + 1;
  }

  // Where the moving parts are now: offset in height and extra turn.
  function motion(p, S) {
    const live = S.phase === 'open' ? 1 : 0;
    if (p.move === 'bar') return { rx: -S.bar * 1.25, pivot: [0, 0, -0.95] };
    if (p.move === 'weight') return { dy: S.weight * 1.42 };
    if (p.move === 'horn') { const v = S.horn * live; return { grow: 1 + 0.12 * v * Math.sin(S.t * 60) + 0.08 * v }; }
    if (p.move === 'lamp') return { glow: S.gates[1].fixed ? S.glow * 3.2 : 0 };
    if (p.move === 'door') return { dy: S.door * 1.25 };
    if (p.move === 'button') return { dy: -S.press * 0.12 };
    if (p.move === 'lever') return { rz: -0.45 + S.lever * 0.95, pivot: [0, YB + 0.16 - p.y, 0] };
    if (p.move === 'rope' || p.move === 'ball') return { swing: S.swing };
    return {};
  }

  function drawPart(p, S, made, lift = 0, tumble = 0, size = 1) {
    const m = motion(p, S); let { x, y, z, w, h, d } = p, rx = p.rx, rz = p.rz, ry = p.ry || 0;
    if (m.swing !== undefined) {
      const len = BALL.at[1] - YB - 0.62, sy = -Math.cos(m.swing), sz = Math.sin(m.swing);
      if (p.move === 'ball') { x = BALL.at[0]; y = BALL.at[1] + sy * len; z = BALL.at[2] + sz * len; } else { x = BALL.at[0]; y = BALL.at[1] + sy * len / 2; z = BALL.at[2] + sz * len / 2; h = len; rx = -m.swing; }
      emit(p.kind, x, y + lift, z, w * size, h * size, d * size, p.color, { rx, rz: tumble, made, seed: p.seed, raw: made < 0.5 && p.extra ? -1 : p.raw || 0 }); return;
    }
    let cy = y + (p.kind === 'cyl' && p.rz || p.kind === 'cone' && p.prop ? w / 2 : h / 2), cx = x, cz = z;
    if (p.lean) { cy = y + Math.cos(p.rx) * h / 2; cz = z; }
    if (m.pivot) {
      const [, , pz] = m.pivot, a = m.rx || 0, b = m.rz || 0, oy = p.move === 'lever' ? cy - (YB + 0.16) : 0, oz = -pz;
      if (p.move === 'lever') { cx = x - Math.sin(b) * oy; cy = YB + 0.16 + Math.cos(b) * oy; rz += b; } else { cz = z + pz + Math.cos(a) * oz; cy += -Math.sin(a) * oz; rx += a; }
    }
    const g = (m.grow || 1) * size;
    emit(p.kind, cx, cy + (m.dy || 0) + lift, cz, w * g, h * g, d * g, p.color, { rx: rx + tumble * 0.7, ry, rz: rz + tumble, made, seed: p.seed, raw: made < 0.5 && p.extra ? -1 : p.raw || 0, glow: m.glow || 0 });
  }

  const DROP = 0.42; // seconds a block falls
  function render(ctx, S) {
    const s = open();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, H / 2, C.bad, 14, 'center'); return; }
    const r = GL.get(), now = performance.now(), gap = now - s.last; s.last = now;
    if (gap < 200) s.slow = toward(s.slow, gap > 21 ? 1 : 0, 1, 0.02); // a slow computer gets a softer picture instead of a slower one
    if (s.slow > 0.75 && s.sharp > 0.9) { s.sharp *= 0.8; s.slow = 0; if (s.sharp < 1.4) s.sun.shadow.mapSize.set(1024, 1024), s.sun.shadow.map?.dispose(), (s.sun.shadow.map = null); }
    for (const mesh of Object.values(s.meshes)) mesh.count = 0;

    S.parts.forEach((q, k) => {
      const p = PARTS[k];
      if (q.show < 0.01) return;
      const grow = q.show >= 1 ? 1 : 1 + Math.sin(q.show * Math.PI) * 0.12 - (1 - q.show);
      if (p.prop) { drawPart(p, S, 1); return; }
      const fall = q.at === Infinity ? -1 : (S.t - q.at) / DROP;
      if (fall < 1 && q.ghost) drawPart(p, S, 0, 0, 0, grow);
      if (fall > 0) { const u = Math.min(fall, 1), after = (fall - 1) * DROP; drawPart(p, S, 1, fall < 1 ? (1 - u * u) * 5.5 : Math.abs(Math.sin(after * 17)) * 0.11 * Math.exp(-after * 9), fall < 1 ? (1 - u) * (p.seed - 0.5) * 2.4 : 0, 1); }
    });
    for (const b of S.debris) emit(b.kind, b.x, b.y, b.z, b.w * b.size, b.h * b.size, b.d * b.size, b.color, { rx: b.rx, ry: b.ry, rz: b.rz, seed: b.seed, raw: b.raw || 0 });
    s.signs.forEach((mesh, big) => {
      const k = PARTS.findIndex((p) => p.gate === 0 && (big ? p.extra : p.first)), q = S.parts[k], solid = q.at < S.t - DROP;
      mesh.visible = q.show > 0.5 && (solid || q.ghost); if (!mesh.visible) return;
      mesh.material = mesh.userData.looks[solid ? 0 : 1]; mesh.scale.set(...(big ? [2.3, 1.15, 1] : [0.72, 0.45, 1]));
      mesh.position.set(big ? 3.1 : 3.6, YA + (big ? 1.45 : 0.92), ZA - (big ? 0.86 : 0.93));
    });

    for (const m of S.people) {
      if (!m.out) continue;
      const wide = 1 + m.squash * 0.35, tall = 1 - m.squash * 0.35, opt = { rx: m.tip, ry: m.yaw, rz: m.roll, seed: m.seed };
      for (const kind of ['body', 'head', 'eyes']) emit(kind, m.x, m.y, m.z, wide, tall, wide, kind === 'body' ? m.color : kind === 'head' ? m.skin : TINT.dark, opt);
    }
    for (const mesh of Object.values(s.meshes)) { mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = mesh.geometry.attributes.aInfo.needsUpdate = true; mesh.visible = mesh.count > 0; }
    s.lamp.intensity = S.gates[1].fixed && S.phase === 'open' ? S.glow * 26 : 0;

    const view = ease(S.view), far = lerp(28.5, 27.2, view), up = lerp(0.92, 0.66, view), side = lerp(0.16, 0.46, view) + Math.sin(S.t * 0.25) * 0.03, target = [lerp(1.05, 1.0, view), 0.4, lerp(-0.45, -0.35, view)];
    s.camera.position.set(target[0] + far * Math.cos(up) * Math.sin(side), target[1] + far * Math.sin(up), target[2] + far * Math.cos(up) * Math.cos(side)); s.camera.lookAt(...target); s.camera.updateMatrixWorld();
    const d = Math.min(ctx.getTransform().a || 1, s.sharp), keep = [r.toneMapping, r.toneMappingExposure, r.shadowMap.enabled, r.shadowMap.type];
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    try { r.setSize(Math.round(W * d), Math.round(H * d), false); r.setViewport(0, 0, Math.round(W * d), Math.round(H * d)); r.render(s.scene, s.camera); }
    finally { [r.toneMapping, r.toneMappingExposure, r.shadowMap.enabled, r.shadowMap.type] = keep; }
    ctx.drawImage(r.domElement, 0, 0, W, H);
    S.spots = GATES.map((g) => project(...g.at)); S.spots.push(project(BALL.at[0], BALL.at[1] + 0.35, BALL.at[2]));
  }
  const project = (x, y, z) => GL.toScreen([x, y, z], stage.camera, 0, 0, W, H) || [-99, -99];

  // ---------------------------------------------------------------- words and signs on top
  const ICONS = {
    eye: (c) => { c.beginPath(); c.moveTo(-11, 0); c.quadraticCurveTo(0, -12, 11, 0); c.quadraticCurveTo(0, 12, -11, 0); c.stroke(); c.beginPath(); c.arc(0, 0, 3.6, 0, 7); c.fill(); },
    ear: (c) => { c.beginPath(); c.moveTo(-6, -2); c.bezierCurveTo(-7, -13, 8, -13, 7, -3); c.bezierCurveTo(6.5, 2, 2, 3, 1.5, 7); c.bezierCurveTo(1, 12, -5, 11, -5, 7); c.stroke(); c.beginPath(); c.moveTo(-2.4, -2); c.bezierCurveTo(-3, -7.5, 4, -7.5, 3, -2.5); c.stroke(); },
    hand: (c) => { c.beginPath(); c.moveTo(-3, 2); c.lineTo(-3, -5); c.arc(-0.6, -5, 2.4, Math.PI, 0); c.lineTo(1.8, 1); c.lineTo(6, 2); c.quadraticCurveTo(8.5, 3, 8, 6); c.lineTo(6.5, 11); c.lineTo(-2.5, 11); c.lineTo(-7, 5); c.stroke(); for (const a of [-2.5, -1.57, -0.64]) { c.beginPath(); c.moveTo(-0.6 + Math.cos(a) * 6.5, -5 + Math.sin(a) * 5.5); c.lineTo(-0.6 + Math.cos(a) * 10, -5 + Math.sin(a) * 8.5); c.stroke(); } },
    hue: (c) => { c.beginPath(); c.arc(-4, 0, 7.5, 0, 7); c.stroke(); c.beginPath(); c.arc(4, 0, 7.5, 0, 7); c.stroke(); c.save(); c.beginPath(); c.arc(-4, 0, 7.5, 0, 7); c.clip(); c.beginPath(); c.arc(4, 0, 7.5, 0, 7); c.fill(); c.restore(); },
    star: (c) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? 4.4 : 10.5; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); },
  };
  function badge(ctx, x, y, icon, text, color, { pop = 0, dim = 1, on = false, tail = true } = {}) {
    ctx.font = U.font(21, 650); const tw = text ? ctx.measureText(text).width : 0, w = 42 + (tw ? tw + 16 : 0), h = 42, k = 1 + pop * 0.22;
    x = clamp(x, w / 2 + 6, W - w / 2 - 6); y = Math.max(y, 72);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalAlpha = dim;
    ctx.fillStyle = C.bg + 'e6'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); if (tail) { ctx.beginPath(); ctx.moveTo(-7, h / 2 - 1); ctx.lineTo(0, h / 2 + 8); ctx.lineTo(7, h / 2 - 1); ctx.fill(); }
    ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.beginPath(); ctx.roundRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, h / 2); ctx.stroke();
    ctx.save(); ctx.translate(-w / 2 + 22, 0); ctx.scale(1.15, 1.15); ctx.strokeStyle = ctx.fillStyle = on ? color : C.ink; ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = 'round'; ICONS[icon](ctx); ctx.restore();
    if (text) { ctx.fillStyle = on ? color : C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, -w / 2 + 43, 7.5); }
    ctx.restore();
  }
  function pill(ctx, x, y, text, color, right = false) {
    ctx.font = U.font(20, 600); const w = ctx.measureText(text).width + 42, left = right ? x - w : x;
    ctx.fillStyle = C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(left, y, w, 36, 18); ctx.fill(); U.circle(ctx, left + 17, y + 18, 5.5, color);
    ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, left + 30, y + 25);
  }
  const BUTTON = { x: W - 178, y: H - 58, w: 166, h: 46 };
  const buttonText = (S) => (S.phase === 'paper' ? 'Build it' : S.phase === 'result' ? 'Draw it again' : '');
  function button(ctx, S) {
    const text = buttonText(S), { x, y, w, h } = BUTTON; if (!text) return;
    const push = S.pushed > 0 ? 2 : 0; ctx.fillStyle = C.bg; ctx.beginPath(); ctx.roundRect(x, y + 4, w, h, 12); ctx.fill(); ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.roundRect(x, y + push, w, h, 12); ctx.fill();
    ctx.fillStyle = C.bg; ctx.font = U.font(20, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x + w / 2, y + push + 30);
  }
  function overlay(ctx, S) {
    const paper = S.phase === 'paper', live = S.phase === 'open' || S.phase === 'result';
    if (live && S.horn > 0.05) {
      const [x, y] = project(GATES[1].at[0] + 1.1, YA + 1.45, ZA + 1.0); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) { const u = (S.t * 1.6 + k / 3) % 1; ctx.globalAlpha = S.horn * (1 - u) * 0.8; ctx.beginPath(); ctx.arc(x - 18, y, 12 + u * 26, -0.7, 0.7); ctx.stroke(); } ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    }
    if (live && S.gates[1].fixed && S.glow > 0.02) { const [x, y] = project(GATES[1].at[0] + 0.1, YA + 2.95, ZA + 0.72), g = ctx.createRadialGradient(x, y, 2, x, y, 58); g.addColorStop(0, `rgba(255,205,90,${0.75 * S.glow})`); g.addColorStop(1, 'rgba(255,190,70,0)'); ctx.fillStyle = g; ctx.fillRect(x - 60, y - 60, 120, 120); }
    GATES.forEach((g, i) => {
      const beside = i === 0 && S.gates[0].fixed; // the big sign stays in view
      const x = S.spots[i][0] + (beside ? 128 : 0), y = S.spots[i][1] + (beside ? 18 : 0), q = S.gates[i], n = S.people.filter((m) => m.out && m.state === 'wait' && m.gate === i).length;
      if (paper) badge(ctx, x, y - 14, g.icon, q.fixed ? g.fixed : g.ask, q.fixed ? C.good : C.ink, { pop: q.pop, on: q.fixed, tail: !beside });
      else if (live && n) badge(ctx, x, y - 14, g.icon, `${n} stuck`, C.bad, { pop: q.pop, on: true });
      else if (live && q.fixed && S.t - q.fixedAt < 5) badge(ctx, x, y - 14, g.icon, g.fixed, C.good, { pop: q.pop, on: true, tail: !beside });
    });
    if (paper || S.tease > 0) { const [x, y] = S.spots[4]; badge(ctx, x + (S.tease > 0 ? Math.sin(S.t * 40) * 3 * S.tease : 0), y - 14, 'star', S.tease > 0 ? 'this is the game, it stays' : 'dodge', S.tease > 0 ? C.yellow : C.mute, { dim: S.tease > 0 ? 1 : 0.8 }); }

    const total = S.people.length, open = S.gates.filter((g) => !g.fixed).length, stuck = S.people.filter((m) => m.state === 'wait').length;
    const say = paper ? [open ? `On paper: ${open} thing${open > 1 ? 's' : ''} may stop someone` : 'On paper: a second way for each', C.info] : S.phase === 'build' ? ['Building it', C.yellow] : S.phase === 'result' ? [`All ${total} got through`, C.good] : stuck && S.settled ? [`${stuck} stuck. Tap what stops them`, C.bad] : [`Through: ${S.done} of ${total}`, S.done === total ? C.good : C.ink];
    pill(ctx, 12, 12, say[0], say[1]);
    if (!paper) pill(ctx, W - 12, 12, `Blocks wasted: ${S.waste}`, S.waste ? C.bad : C.good, true);
    if (S.mine) button(ctx, S);
    for (const p of S.confetti) { ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin * p.life * 6); ctx.fillRect(-4, -2.5 * Math.abs(Math.sin(p.life * 9)) - 1, 8, 5 * Math.abs(Math.sin(p.life * 9)) + 2); ctx.restore(); } ctx.globalAlpha = 1;
    if (S.hand) U.pointer(ctx, S.hand.x, S.hand.y);
  }

  // ---------------------------------------------------------------- the crowd
  const COATS = ['red', 'blue', 'yellow', 'teal', 'cream', 'green'], SKINS = ['#f0c79a', '#d69c68', '#a86b42', '#7a4a30', '#e8b483'];
  function crowd(count, round) {
    const random = U.rng(round * 91 + 7), needs = Array.from({ length: count }, (_, k) => (k % 9 === 1 ? [0] : k % 9 === 3 ? [1] : k % 9 === 5 ? [2] : k % 9 === 7 ? [3] : k % 18 === 8 ? [Math.floor(random() * 2), 2 + Math.floor(random() * 2)] : []));
    for (let k = count - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [needs[k], needs[j]] = [needs[j], needs[k]]; }
    return needs.map((need, k) => ({ need, id: k, s: -0.7, lat: LANE, state: 'walk', gate: -1, slot: 0, dwell: 0, out: false, start: k * 0.27, nerve: random() * 0.4, speed: 2.7 + random() * 0.4, color: TINT[COATS[Math.floor(random() * COATS.length)]], skin: SKINS[Math.floor(random() * SKINS.length)], seed: random(), x: 0, y: 0, z: 0, yaw: -1.57, tip: 0, roll: 0, squash: 0, step: random() * 6, jump: null, spot: -1 }));
  }
  const slotOf = (g, k) => { const back = 0.35 + Math.floor(k / 2) * 0.42; return [GATES[g].stop - back, g < 2 ? -(0.18 + (k % 2) * 0.46) : 0.2 + (k % 2) * 0.46]; };
  function freeSlot(S, g) { const used = new Set(S.people.filter((m) => m.state === 'wait' && m.gate === g).map((m) => m.slot)); let k = 0; while (used.has(k)) k++; return k; }
  function hold(S, m, g, thrown) {
    m.slot = freeSlot(S, g); m.state = 'wait'; m.gate = g; m.dwell = 0; S.gates[g].pop = 1; const [s, lat] = slotOf(g, m.slot);
    if (thrown) m.jump = { t: 0, time: 0.6, high: 0.9, s0: m.s, l0: m.lat, s1: s, l1: lat, spin: -6.28 }; else m.goal = [s, lat];
  }

  const beat = (S) => (S.clock * 1.25) % 3; // the weight: horn 0 to 0.85, down to 1.45, up by 1.9
  const falling = (b) => b > 0.82 && b < 1.5;
  function walk(S, dt) {
    const list = S.people.filter((m) => m.out && m.state === 'walk' && !m.jump).sort((a, b) => b.s - a.s), b = beat(S);
    let ahead = Infinity;
    const passing = [0, 0, 0, 0]; let mashing = 0, pulled = 0;
    for (const m of list) {
      let to = Math.min(m.s + m.speed * dt, Math.max(m.s, ahead - 0.44));
      for (let g = 0; g < 4; g++) {
        const { stop } = GATES[g], q = S.gates[g]; if (m.s > stop || to < stop) continue;
        const blocked = !q.fixed && m.need.includes(g);
        let pass = false; m.dwell += dt;
        if (q.busy > 0) pass = false;
        else if (g === 0) { if (blocked && m.dwell > 0.5) { hold(S, m, g); break; } pass = !blocked && m.dwell > 0.22; }
        else if (g === 1) { if (blocked) { if (falling(b) && m.dwell > 0.2) { m.s = stop; hold(S, m, g, true); break; } } else pass = b > 1.7 && b < 2.72; }
        else if (g === 2) {
          if (blocked) { if (m.dwell > 0.9) { hold(S, m, g); break; } }
          else if (S.doorTime > 0.35) pass = true;
          else if (q.fixed) { pulled = 1; if (m.dwell > 0.3) S.doorTime = 2.4; } else { mashing = 1; if (m.dwell > 0.75) S.doorTime = 2.0; }
        } else { if (blocked && m.dwell > 0.6) { hold(S, m, g); break; } pass = !blocked && m.dwell > 0.12; }
        if (pass) m.dwell = 0; else to = Math.min(to, stop);
      }
      if (m.state !== 'walk') continue;
      if (m.s <= BALL.stop && to > BALL.stop) { m.dwell += dt; if (m.dwell < m.nerve) to = BALL.stop; else { m.dwell = 0; m.nerve = 0.1 + U.hash(m.id, Math.floor(S.t * 10)) * 0.8; } }
      m.moving = to - m.s > m.speed * dt * 0.3; m.s = to; ahead = m.s;
      m.lat = toward(m.lat, lane(m.s), 9, dt);
      GATES.forEach((g, i) => { if (m.s >= g.stop - 0.05 && m.s < g.stop + 1.15) passing[i] = 1; });
      const ballZ = Math.sin(S.swing) * (BALL.at[1] - YB - 0.62);
      if (Math.abs(m.s - BALL.s) < 0.36 && Math.abs(m.lat - ballZ) < 0.38) { S.bumps++; m.jump = { t: 0, time: 0.75, high: 1.5, s0: m.s, l0: m.lat, s1: BALL.stop - 0.35 - U.hash(m.id, S.bumps) * 0.5, l1: lane(BALL.stop), spin: 6.28 }; m.dwell = 0; ahead = Infinity; }
      if (m.s > END - 0.6) { m.state = 'done'; m.spot = S.done++; const [x, , z] = place(m.s, m.lat); m.home = [x, z]; }
    }
    S.bar = toward(S.bar, list.some((m) => m.s > GATES[0].stop - 0.05 && m.s < GATES[0].stop + 1.1 && m.dwell === 0) ? 1 : 0, 12, dt);
    S.doorTime = Math.max(passing[2] && S.door > 0.6 && list.some((m) => m.s > GATES[2].stop + 0.02 && m.s < GATES[2].stop + 1.1) ? 0.3 : 0, S.doorTime - dt);
    S.door = toward(S.door, S.doorTime > 0 ? 1 : mashing ? 0.12 + 0.1 * Math.abs(Math.sin(S.t * 15)) : 0, S.doorTime > 0 ? 14 : 9, dt);
    S.press = toward(S.press, mashing ? Math.abs(Math.sin(S.t * 15)) : 0, 30, dt); S.lever = toward(S.lever, pulled || S.doorTime > 0 ? 1 : 0, 12, dt); S.mashing = mashing;
  }
  function pose(S, m, dt) {
    let x, y, z, goalYaw = m.yaw, hop = 0, spin = 0;
    if (m.jump) {
      const j = m.jump; j.t += dt / j.time; const u = Math.min(1, j.t); m.s = lerp(j.s0, j.s1, u); m.lat = lerp(j.l0, j.l1, u); hop = Math.sin(u * Math.PI) * j.high; spin = j.spin * u;
      if (u >= 1) { m.jump = null; m.squash = 1; spin = 0; if (m.state === 'wait') m.goal = [m.s, m.lat]; }
    } else if (m.state === 'wait') {
      const [s, lat] = m.goal, d = Math.hypot(s - m.s, lat - m.lat), step = Math.min(d, dt * 1.7); if (d > 0.01) { m.s += (s - m.s) / d * step; m.lat += (lat - m.lat) / d * step; } m.moving = d > 0.05;
      if (!m.moving) hop = Math.max(0, Math.sin(S.t * 5 + m.seed * 40)) * Math.max(0, Math.sin(S.t * 0.9 + m.seed * 20) - 0.6) * 0.4;
    }
    if (m.state === 'done') {
      const col = m.spot % 6, row = Math.floor(m.spot / 6), gx = PLAZA.x + 1.0 - col * 0.4, gz = PLAZA.z - 0.85 + (row % 7) * 0.36 + (row > 6 ? 0.18 : 0), d = Math.hypot(gx - m.home[0], gz - m.home[1]), step = Math.min(d, dt * 2.2);
      if (d > 0.02) { m.home[0] += (gx - m.home[0]) / d * step; m.home[1] += (gz - m.home[1]) / d * step; goalYaw = Math.atan2(gx - m.home[0], gz - m.home[1]); } else goalYaw = 0.1; m.moving = d > 0.05;
      [x, z] = m.home; y = YB; if (!m.moving) hop = Math.abs(Math.sin(S.t * 6.5 + m.seed * 9)) * (0.16 + 0.14 * m.seed);
    } else {
      [x, y, z] = place(m.s, m.lat);
      const [ax, , az] = place(m.s + 0.12, lane(m.s + 0.12)), [bx, , bz] = place(m.s, lane(m.s)); if (m.moving) goalYaw = Math.atan2(ax - bx, az - bz); else if (m.state === 'wait') goalYaw = m.gate < 2 ? -0.7 : 0.7;
    }
    if (m.moving) { m.step += dt * 11; hop = Math.max(hop, Math.abs(Math.sin(m.step)) * 0.085); }
    const onButton = S.mashing && !S.gates[2].fixed && m.state === 'walk' && Math.abs(m.s - GATES[2].stop) < 0.02; if (onButton) hop = Math.abs(Math.sin(S.t * 15)) * 0.3;
    m.yaw += ((goalYaw - m.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * (1 - Math.exp(-10 * dt)); m.squash *= Math.exp(-9 * dt);
    m.x = x; m.y = y + hop; m.z = z; m.tip = spin; m.roll = m.moving ? Math.sin(m.step) * 0.09 : 0;
  }

  // ---------------------------------------------------------------- the year: paper, build, open, result
  function begin(S, P) {
    S.round++; S.phase = 'paper'; S.clock = 0; S.waste = 0; S.done = 0; S.bumps = 0; S.settled = false; S.quiet = 0; S.debris = []; S.doorTime = 0; S.hand = null; S.bot = null;
    S.late = P.when === WHEN[0] ? S.round % 2 === 1 : P.when === WHEN[1];
    S.gates = GATES.map(() => ({ fixed: false, pop: 0, busy: 0, fixedAt: -99 })); S.people = crowd(P.people, S.round);
    S.parts = PARTS.map((p) => ({ show: p.extra ? 0 : p.prop ? 1 : S.round === 1 && !S.t ? 1 : 0, want: p.extra ? 0 : 1, ghost: true, at: Infinity }));
  }
  function build(S) { if (S.phase !== 'paper') return; S.phase = 'build'; S.clock = 0; S.pushed = 0.2; PARTS.forEach((p, k) => { if (!p.prop && S.parts[k].want) S.parts[k].at = S.t + 0.25 + p.order * 1.45; }); }
  function fix(S, g) {
    const q = S.gates[g]; q.pop = 1; if (q.busy > 0) return;
    if (S.phase === 'paper') { q.fixed = !q.fixed; PARTS.forEach((p, k) => { if (p.gate !== g) return; if (p.extra) S.parts[k].want = q.fixed ? 1 : 0; if (p.first) S.parts[k].want = q.fixed ? 0 : 1; }); return; }
    if (S.phase !== 'open' || q.fixed) return;
    q.fixed = true; q.fixedAt = S.t; q.busy = 1.9; S.shake = 1;
    PARTS.forEach((p, k) => {
      if (p.gate !== g) return; const part = S.parts[k];
      if (!p.extra) { S.waste++; const a = U.hash(k, S.round) * 6.28, v = 1.6 + U.hash(k, 5) * 2.4; S.debris.push({ ...p, y: p.y + p.h / 2, ry: p.ry || 0, vx: Math.cos(a) * v, vy: 5 + U.hash(k, 6) * 4, vz: Math.sin(a) * v + 1.2, wx: U.hash(k, 7) * 14 - 7, wz: U.hash(k, 8) * 14 - 7, size: 1, age: 0 }); }
      part.want = part.show = p.first ? 0 : 1; part.ghost = false; part.at = p.first ? Infinity : S.t + 0.45 + p.y * 0.25 + p.seed * 0.35;
    });
    // whoever was on it hops back
    const { stop, to } = GATES[g]; for (const m of S.people) if (m.out && m.state === 'walk' && m.s > stop && m.s < to + 0.2) { m.jump = { t: 0, time: 0.5, high: 0.8, s0: m.s, l0: m.lat, s1: stop - 0.3 - m.seed * 0.5, l1: lane(stop - 0.3), spin: 0 }; m.dwell = 0; }
  }
  function release(S, g) { S.people.filter((m) => m.state === 'wait' && m.gate === g).forEach((m) => { m.state = 'walk'; m.dwell = 0; m.gate = -1; }); }

  function selfPlay(S, dt) {
    const bot = (S.bot ||= { x: W * 0.6, y: H + 20, wait: S.phase === 'paper' ? (S.late ? 2 : 1.2) : 1.2 });
    let target = null, act = null; const next = S.gates.findIndex((g) => !g.fixed);
    if (S.phase === 'paper') { if (!S.late && next >= 0) { target = S.spots?.[next]; act = () => fix(S, next); } else act = () => build(S); }
    else if (S.phase === 'open' && S.settled && next >= 0) { target = S.spots?.[next]; act = () => fix(S, next); }
    bot.wait -= dt; S.hand = target ? bot : null; if (target) { bot.x = toward(bot.x, target[0] + 4, 7, dt); bot.y = toward(bot.y, target[1] - 8, 7, dt); }
    if (bot.wait <= 0 && act) { act(); bot.wait = S.phase === 'paper' ? 0.8 : 1.5; }
  }
  function yourTurn(S, I) {
    const m = I.mouse, { x, y, w, h } = BUTTON, go = () => (S.phase === 'paper' ? build(S) : S.phase === 'result' ? (S.restart = true) : 0);
    let pick = GATES.findIndex((_, k) => I.pressed.has('Digit' + (k + 1))); if (I.pressed.has('Space') || I.pressed.has('Enter')) go();
    if (m.clicked) {
      if (buttonText(S) && m.x > x - 8 && m.y > y - 8 && m.x < x + w + 8 && m.y < y + h + 10) { go(); return; }
      let best = 62; (S.spots || []).forEach(([gx, gy], k) => { const d = Math.hypot((m.x - gx) * 0.8, m.y - gy - 16); if (d < best) { best = d; pick = k; } });
    }
    if (pick === 4) S.tease = 1.6; else if (pick >= 0) fix(S, pick);
  }

  const WHEN = ['too late, then in time', 'after it is built', 'while it is on paper'];
  define('planning-accessibility', {
    h: H, fidelity: 'playable',
    modelNote: 'The crowd is a toy: how many people meet each barrier here is made up, and so is the price of a change. The blocks are counted as they break. Real games have more kinds of barriers than these four.',
    play: { controls: 'tap a barrier, then build', tap: 'Tap' },
    hint: 'The drawing asks a player to read a sign, hear a horn, mash a button and tell red from green. Each one stops somebody. Tap it to add a second way through: bigger letters, a light with the horn, a lever to pull once, shapes on the tiles. On paper that costs a line. After it is built, the finished blocks have to go. The swinging ball stops people too, but dodging it is the game, so it stays. Keys: 1 to 4 change a barrier, Space builds.',
    params: [
      { k: 'when', label: 'On its own, it fixes them', type: 'select', options: WHEN, v: WHEN[0], reset: true },
      { k: 'people', label: 'People', min: 18, max: 54, step: 9, v: 27, reset: true },
    ],
    init(P) {
      const S = { t: 0, round: 0, view: 0, weight: 1, horn: 0, glow: 0, bar: 0, door: 0, press: 0, lever: 0, swing: 0, tease: 0, pushed: 0, shake: 0, confetti: [], mine: false };
      begin(S, P); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.bot = S.hand = null; }
      if (S.mine) { if (I.pressed.size || I.mouse.clicked) I.pinned = true; yourTurn(S, I); } else selfPlay(S, dt);
      S.tease = Math.max(0, S.tease - dt); S.pushed -= dt; S.view = toward(S.view, S.phase === 'paper' ? 0 : 1, 2.2, dt);
      S.parts.forEach((q, k) => { q.show = q.want ? Math.min(1, q.show + dt * (S.clock > PARTS[k].order * 0.6 || S.phase !== 'paper' || PARTS[k].extra ? 3.4 : 0)) : Math.max(0, q.show - dt * 5); });
      for (const g of S.gates) g.pop *= Math.exp(-7 * dt);
      if (S.phase === 'build' && S.clock > 3.3) { S.phase = 'open'; S.clock = 0; }
      if (S.phase === 'open' || S.phase === 'result') {
        const b = beat(S); S.weight = b < 0.85 ? 1 - Math.max(0, Math.sin(S.t * 34)) * 0.03 * (b > 0.4) : b < 1.0 ? 1 - ((b - 0.85) / 0.15) ** 2 : b < 1.4 ? 0 : ease((b - 1.4) / 0.4); S.horn = toward(S.horn, b < 0.85 ? 1 : 0, 14, dt); S.glow = toward(S.glow, b < 1.5 ? 1 : 0, 9, dt);
        S.gates.forEach((q, g) => { if (q.busy > 0) { q.busy -= dt; if (q.busy <= 0) release(S, g); } });
        for (const m of S.people) { if (!m.out && S.phase === 'open' && S.clock > m.start) m.out = true; }
        walk(S, dt); for (const m of S.people) if (m.out) pose(S, m, dt);
        const moving = S.people.some((m) => !m.out || (m.state === 'walk')); S.quiet = moving ? 0 : S.quiet + dt; S.settled ||= (S.quiet > 0.6 || S.clock > 15) && S.people.some((m) => m.state === 'wait');
        if (S.phase === 'open' && S.done === S.people.length && S.quiet > 0.5) { S.phase = 'result'; S.clock = 0; for (let k = 0; k < 90; k++) S.confetti.push({ x: W * 0.78 + (Math.random() - 0.5) * 60, y: H * 0.5, vx: (Math.random() - 0.65) * 460, vy: -Math.random() * 420 - 80, life: 1.6 + Math.random(), spin: Math.random() * 2 - 1, color: TINT[COATS[k % 6]] }); }
      } else { S.weight = toward(S.weight, 1, 6, dt); S.horn = 0; S.glow = 0; }
      S.swing = Math.sin(S.t * Math.PI * 2 / BALL.period) * BALL.reach;
      for (const b of S.debris) { b.age += dt; b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.wx * dt; b.rz += b.wz * dt; const low = Math.min(b.w, b.h, b.d) / 2; if (b.y < low && b.vy < 0) { b.y = low; b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; b.wx *= 0.4; b.wz *= 0.4; } if (b.age > 1.8) b.size = Math.max(0, 1 - (b.age - 1.8) * 2); }
      S.debris = S.debris.filter((b) => b.size > 0);
      for (const p of S.confetti) { p.vy += 520 * dt; p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 1.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } S.confetti = S.confetti.filter((p) => p.life > 0);
      if (S.restart || (S.phase === 'result' && !S.mine && S.clock > 3.6)) { S.restart = false; begin(S, P); }
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); if (stage) overlay(ctx, S);
      const cost = GATES.reduce((n, _, g) => n + (S.gates[g].fixed ? 0 : blocksOf(g)), 0), waiting = GATES.flatMap((g, i) => { const n = S.people.filter((m) => m.state === 'wait' && m.gate === i).length; return n ? [`${n} ${g.stuck}`] : []; });
      const caption = S.phase === 'paper' ? (cost ? `Each second way through is a line on this paper. Once it is built, the same changes break ${cost} blocks.` : 'All four have a second way through. Nothing has been built yet, so nothing is wasted.')
        : S.phase === 'result' ? (S.waste ? `Everyone got through, after ${S.waste} finished blocks were broken and built again.` : 'Everyone got through the first time, and no block was built twice.')
        : waiting.length ? `Waiting: ${waiting.join(', ')}.` : 'The ball knocks people back and they try again. That one is the game. The rest should let everybody by.';
      U.captions = [{ color: S.waste || waiting.length ? C.bad : C.good, caption }];
    },
  });
})();
