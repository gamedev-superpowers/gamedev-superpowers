// A village on a floating island, with a sun that turns around it. Shadows, sky, lamps and fog each read the same clock,
// and any one of them can be stuck at noon to show what goes wrong.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 400, BAND = { x: 24, y: H - 34, w: 592, h: 16 };
  const PARTS = ['Sky', 'Shadows', 'Lamps', 'Fog'], TURNS = 'One after another';
  const STUCK = { Sky: [20.3, 23.6], Shadows: [15.5, 18.7], Lamps: [19.8, 23.6], Fog: [19.8, 23.6] }; // the hours when being stuck shows best

  // What follows the sun, by the hour: sky above, sky at the horizon, light of the whole sky, its strength, strength of the fog.
  const DAY = [
    [0, '#0a1036', '#27377c', '#5670d8', 1.05, 0.2],
    [4.6, '#16205a', '#5a4a8c', '#6674c8', 1.1, 0.4],
    [6.2, '#5a72bd', '#ffab84', '#d3a8c0', 1.5, 0.75],
    [8.5, '#3f93e4', '#d5edf7', '#cfe4ff', 2, 0.35],
    [12, '#1f7fe0', '#bfe5fa', '#d9ecff', 2.3, 0.15],
    [16, '#3c8fdc', '#ffe3ac', '#f3ddd0', 2, 0.18],
    [18.2, '#5a4597', '#ff8a4c', '#e09aa6', 1.5, 0.36],
    [19.7, '#1f2160', '#7c478a', '#7a70cc', 1.15, 0.34],
    [21.5, '#0a1036', '#27377c', '#5670d8', 1.05, 0.2],
    [24, '#0a1036', '#27377c', '#5670d8', 1.05, 0.2],
  ];
  const keys = T && DAY.map(([h, ...v]) => [h, ...v.map((x) => (typeof x === 'string' ? new T.Color(x) : x))]);
  const mixed = (a, b, u) => (typeof a === 'number' ? a + (b - a) * u : a.clone().lerp(b, u));
  function sample(hour, k) {
    const i = Math.max(1, keys.findIndex((x) => x[0] >= hour)), a = keys[i - 1], b = keys[i];
    return mixed(a[k], b[k], U.clamp((hour - a[0]) / (b[0] - a[0]), 0, 1));
  }
  const smooth = (a, b, x) => { const u = U.clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const height = (hour) => Math.sin((hour - 6) / 12 * Math.PI); // of the sun: 1 at noon, 0 at six
  const night = (hour) => 1 - smooth(-0.02, 0.24, height(hour));
  const noon = (stuck, k, hour) => (stuck > 0.001 ? mixed(sample(hour, k), sample(12, k), stuck) : sample(hour, k));

  let view;
  function build() {
    const scene = new T.Scene(), b = new D.Batch(), panes = new D.Batch(), ball = new T.SphereGeometry(1, 18, 12), drum = new T.CylinderGeometry(1, 1, 1, 40), cone = new T.ConeGeometry(1, 1, 18);
    const roof = new T.BufferGeometry(), P = [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0, 1, 0.5], [-0.5, 0, -0.5], [0.5, 0, -0.5], [0, 1, -0.5]];
    roof.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 4, 3, 5, 1, 4, 5, 1, 5, 2, 3, 0, 2, 3, 2, 5].flatMap((i) => P[i]), 3)); roof.computeVertexNormals();

    b.add(drum, '#77b255', 0, -0.13, 0, 6.3, 0.26, 4.9).add(drum, '#5d9447', 0, -0.32, 0, 6.2, 0.2, 4.8).add(new T.CylinderGeometry(1, 0.42, 1, 11), '#8d6a55', 0, -1.35, 0, 6, 1.9, 4.6).add(new T.CylinderGeometry(1, 0.1, 1, 9), '#74543f', 0, -2.9, 0, 2.7, 1.7, 2.1);
    b.add(drum, '#d9c08f', 0.1, 0.005, 0.9, 1.75, 0.03, 1.2).box('#d9c08f', 0.4, 0.004, 3.1, 0.8, 0.03, 3.2, 0.12).box('#d9c08f', -2.4, 0.004, 0.9, 3, 0.03, 0.6, 0.1).box('#d9c08f', 2.8, 0.004, 0.75, 3, 0.03, 0.6, -0.1);
    const home = (x, z, w, d, h, yaw, wall, top) => {
      const s = Math.sin(yaw), c = Math.cos(yaw), put = (fn, ox, oy, oz) => fn(x + ox * c + oz * s, oy, z - ox * s + oz * c);
      b.box(wall, x, h / 2, z, w, h, d, yaw).add(roof, top, x, h, z, w + 0.34, 0.95, d + 0.34, yaw);
      put((a, y, e) => b.box('#7a5038', a, y, e, 0.34, 0.66, 0.06, yaw), 0, 0.33, d / 2); put((a, y, e) => b.box('#8f7a72', a, y, e, 0.24, 0.8, 0.24, yaw), w * 0.28, h + 0.62, -d * 0.2);
      const pane = (ox, oy, oz, turn) => put((a, y, e) => { b.box('#fff6e2', a, y, e, 0.42, 0.46, 0.05, yaw + turn); panes.box('#ffffff', a, y, e, 0.32, 0.36, 0.08, yaw + turn); }, ox, oy, oz);
      pane(-w * 0.32, h * 0.58, d / 2, 0); pane(w * 0.32, h * 0.58, d / 2, 0); pane(0, h + 0.3, d / 2 + 0.01, 0); for (const k of [-1, 1]) pane(k * w / 2, h * 0.58, 0, Math.PI / 2);
    };
    home(-2.75, -0.75, 1.6, 1.5, 1.15, 0.35, '#fff0d4', '#d9533f'); home(-0.55, -1.75, 1.75, 1.5, 1.4, 0.05, '#f7d9c0', '#3f7fa6'); home(1.55, -1.35, 1.35, 1.35, 1.05, -0.25, '#fff0d4', '#d98a35'); home(3.75, 0.1, 1.5, 1.4, 1.2, -0.62, '#f2e3d0', '#b9456a');
    // Windmill
    const mill = [-4.55, 0.95]; b.add(new T.CylinderGeometry(0.62, 1, 1, 10), '#fbf3e2', mill[0], 1.1, mill[1], 0.72, 2.2, 0.72).add(new T.ConeGeometry(1, 1, 10), '#a9483a', mill[0], 2.5, mill[1], 0.62, 0.7, 0.62);
    for (const [x, z, s] of [[-5.1, -1.1, 1.9], [-3.9, -2.5, 2.3], [-2.1, -3.3, 2], [0.7, -3.5, 2.4], [2.8, -3, 2.1], [4.4, -1.7, 2.3], [5.3, -0.2, 1.7], [4.9, 1.7, 1.5], [-3.2, 2.9, 1.4], [-5.2, 2.1, 1.2]]) b.prop(D.pine(), x, 0, z, s, x);
    for (const [x, z, s] of [[3.2, 2.7, 0.5], [3.6, 2.4, 0.35], [-1.7, 3.4, 0.45]]) D.rock(b, x, 0, z, s, '#a39c9a');
    const posts = [[-1.5, 1.95], [1.75, 1.85], [-3.3, 1.55]], glass = new D.Batch();
    for (const [x, z] of posts) { b.box('#3d3a4c', x, 0.55, z, 0.09, 1.1, 0.09).box('#3d3a4c', x, 0.05, z, 0.26, 0.1, 0.26).add(cone, '#3d3a4c', x, 1.44, z, 0.24, 0.16, 0.24); glass.add(ball, '#ffffff', x, 1.24, z, 0.15); }

    const clay = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), glow = new T.MeshBasicMaterial({ vertexColors: true });
    const solid = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; return mesh; };
    solid(b.build(scene, clay)); panes.build(scene, glow); glass.build(scene, glow);
    const sails = new T.Group(), s = new D.Batch(); sails.position.set(mill[0] + 0.12, 2.05, mill[1] + 0.72); sails.rotation.y = 0.2; scene.add(sails);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; s.box('#7a5038', -Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0, 0.06, 1.25, 0.05, 0, a).box('#fff6e2', -Math.sin(a) * 0.74 + Math.cos(a) * 0.13, Math.cos(a) * 0.74 + Math.sin(a) * 0.13, 0, 0.24, 0.85, 0.03, 0, a); }
    solid(s.build(sails, clay));
    const walker = solid(D.place(scene, D.robot(), 0, 0, 0, 0.8, 0, clay));
    const clouds = [[-5, 3.6, -4, 1], [3.6, 4.3, -5, 1.25], [7.2, 2.7, -3, 0.8]].map(([x, y, z, k]) => { const c = new D.Batch(); for (const [a, e, r] of [[0, 0, 0.62], [0.65, -0.1, 0.45], [-0.62, -0.12, 0.42], [0.2, 0.25, 0.42]]) c.add(ball, '#ffffff', a * k, e * k, 0, r * k, r * k * 0.72, r * k); const mesh = c.build(scene, clay); mesh.position.set(x, y, z); return { mesh, x }; });

    const sun = new T.DirectionalLight('#ffffff', 3), sky = new T.HemisphereLight('#ffffff', '#6f7a58', 2); scene.add(sun, sun.target, sky);
    sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 6.5, bottom: -6.5, near: 1, far: 34 }); sun.shadow.normalBias = 0.035; sun.shadow.bias = -0.0006;
    const lamps = posts.map(([x, z]) => { const l = new T.PointLight('#ffb040', 0, 5, 1.6); l.position.set(x, 1.3, z + 0.1); scene.add(l); return l; });
    const halo = new T.MeshBasicMaterial({ color: '#ffb54a', transparent: true, depthWrite: false, fog: false, map: GL.canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.3, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) });
    for (const [x, z] of posts) D.place(scene, new T.PlaneGeometry(1.9, 1.9), x, 1.24, z + 0.12, 1, 0, halo);
    scene.fog = new T.Fog('#ffffff', 5, 40);

    const u = { top: { value: new T.Color() }, low: { value: new T.Color() }, disc: { value: new T.Vector3() }, tone: { value: new T.Color() }, stars: { value: 0 }, t: { value: 0 } };
    const dome = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 at; uniform vec3 top, low, disc, tone; uniform float stars, t;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        void main(){ vec2 p=at*vec2(640.,${H}.); float d=distance(p,disc.xy);
          vec3 c=mix(low,top,smoothstep(.12,1.,at.y));
          c+=tone*(.42*exp(-d/58.)+.16*exp(-d/170.))*(1.-.6*disc.z);
          vec2 g=floor(p/17.), o=vec2(hash(g),hash(g+7.))*11.+3.; float h=hash(g+3.);
          c+=stars*smoothstep(.25,.6,at.y)*step(.62,h)*smoothstep(1.5,.3,distance(p,g*17.+o))*(.55+.45*sin(t*2.+h*60.));
          float m=smoothstep(21.,19.5,d); vec3 face=mix(tone*1.1+.12,vec3(.86,.9,1.)*(1.-.18*step(distance(p,disc.xy+vec2(-6.,5.)),5.)-.14*step(distance(p,disc.xy+vec2(6.,-4.)),4.)),disc.z);
          gl_FragColor=vec4(mix(c,face,m),1.);
          #include <colorspace_fragment>
        }`,
    })); dome.frustumCulled = false; dome.renderOrder = -99; scene.add(dome);
    const cam = new T.PerspectiveCamera(30, 640 / H, 0.5, 80); cam.position.set(0, 6.6, 16.2); cam.lookAt(0, 0.95, 0); cam.updateMatrixWorld();
    return { scene, cam, sun, sky, lamps, halo, glow, u, sails, walker, clouds };
  }

  let band;
  function dayBand() { // the sky of every hour, painted once
    if (band) return band;
    band = document.createElement('canvas'); band.width = BAND.w; band.height = 1; const c = band.getContext('2d');
    for (let x = 0; x < BAND.w; x++) { c.fillStyle = `#${mixed(sample(x / BAND.w * 24, 2), sample(x / BAND.w * 24, 1), 0.45).getHexString()}`; c.fillRect(x, 0, 1, 1); }
    return band;
  }

  define('day-night-cycle', {
    h: H,
    tip: 'Drag to turn the sun',
    hint: 'Drag left or right to turn the sun. Shadows, sky, lamps and fog all follow the clock. Then keep one of them stuck at noon and go to dusk or to midnight.',
    params: [
      { k: 'stuck', label: 'Stuck at noon', type: 'select', options: [TURNS, 'Nothing', ...PARTS], v: TURNS },
      { k: 'step', label: 'Turn the shadows in steps of', min: 0, max: 15, step: 0.5, v: 0.5, unit: '°' },
      { k: 'run', label: 'The clock runs', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, h: 16.1, day: 0, rest: 0, held: 16.1, stuck: { Sky: 0, Shadows: 0, Lamps: 0, Fog: 0 }, name: '', sign: 0 }),
    update(S, dt, P, I) {
      S.t += dt; S.rest -= dt;
      if (!I.auto && I.mouse.down) {
        const want = U.clamp((I.mouse.x - BAND.x) / BAND.w, 0, 0.9999) * 24;
        S.h += (want - S.h) * (1 - Math.exp(-14 * dt)); S.rest = 2.5;
      } else if (P.run && S.rest <= 0) { // slower at dawn and dusk, when the most happens
        S.h += dt * U.lerp(2.6, 0.85, Math.max(smooth(3, 1, Math.abs(S.h - 18.6)), smooth(2.6, 1, Math.abs(S.h - 6.6))));
        if (S.h >= 24) { S.h -= 24; S.day++; }
      }
      const turn = PARTS[S.day % PARTS.length], [from, to] = STUCK[turn];
      const now = P.stuck === TURNS ? (S.h > from && S.h < to ? turn : '') : P.stuck === 'Nothing' ? '' : P.stuck;
      if (now) S.name = now;
      S.sign += ((now ? 1 : 0) - S.sign) * (1 - Math.exp(-12 * dt));
      for (const k of PARTS) S.stuck[k] = U.clamp(S.stuck[k] + (k === now ? dt : -dt) * 4, 0, 1);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      const v = (view ||= build()), h = S.h, { Sky, Shadows, Lamps, Fog } = S.stuck, up = height(h), day = up > 0;
      // One light plays both sun and moon. It is dark at the moment when it changes sides, so the two never shine together.
      const turned = (h - 6) / 12 * Math.PI, step = P.step * Math.PI / 180, held = step ? Math.round(turned / step) * step : turned;
      const angle = U.lerp(((held % Math.PI) + Math.PI) % Math.PI, Math.PI / 2, Shadows);
      v.sun.position.set(-Math.cos(angle) * 14, Math.max(0.12, Math.sin(angle)) * 12, -6.5 + 2 * Math.sin(angle));
      const strong = smooth(0, 0.12, Math.abs(up));
      v.sun.intensity = strong * (day ? 3.2 : 1.25); v.sun.color.set(day ? '#ff7a38' : '#8fb4ff'); if (day) v.sun.color.lerp(new T.Color('#fff0d2'), smooth(0.08, 0.7, up));
      v.sky.color.copy(sample(h, 3)); v.sky.intensity = sample(h, 4);

      const u = v.u, a = ((turned % Math.PI) + Math.PI) % Math.PI, shown = U.lerp(a, Math.PI / 2, Sky), moon = Sky > 0.5 || day ? 0 : 1;
      u.top.value.copy(noon(Sky, 1, h)); u.low.value.copy(noon(Sky, 2, h)); u.stars.value = smooth(-0.05, -0.45, up) * (1 - Sky); u.t.value = S.t;
      // The disc runs on an arc that fits the picture. Its angle is the angle of the light.
      u.disc.value.set(320 - Math.cos(shown) * 285, H - 172 + Math.sin(shown) * 138, moon); u.tone.value.set(moon ? '#5e78d0' : '#ff8a45'); if (!moon) u.tone.value.lerp(new T.Color('#ffe9b0'), smooth(0.05, 0.6, Math.max(up, Sky)));

      const haze = noon(Fog, 5, h); v.scene.fog.color.copy(noon(Fog, 2, h)); v.scene.fog.near = U.lerp(15, 9, Math.max(haze, Fog * 0.9)); v.scene.fog.far = U.lerp(46, 23, Math.max(haze, Fog * 0.9));
      const on = night(h) * (1 - Lamps), flick = 1 + Math.sin(S.t * 9) * 0.03;
      v.lamps.forEach((l) => { l.intensity = on * 9 * flick; }); v.halo.opacity = on * 0.85; v.glow.color.set('#3b4a68').lerp(new T.Color('#ffc65c'), on);
      v.sails.rotation.z = -S.t * 0.8; v.clouds.forEach(({ mesh, x }, i) => { mesh.position.x = ((x + S.t * (0.12 + i * 0.03) + 11) % 22) - 11; });
      const w = S.t * 0.45; v.walker.position.set(0.1 + Math.cos(w) * 1.3, 0.02 + Math.abs(Math.sin(S.t * 8)) * 0.05, 1.1 + Math.sin(w) * 0.75); v.walker.rotation.y = Math.atan2(-Math.sin(w) * 1.3, Math.cos(w) * 0.75);

      const { shadowMap } = GL.get(), keep = [shadowMap.enabled, shadowMap.type]; shadowMap.enabled = true; shadowMap.type = T.PCFShadowMap;
      try { GL.render(ctx, v.scene, v.cam, 0, 0, U.W, H); } finally { [shadowMap.enabled, shadowMap.type] = keep; }

      // The day as a band of sky colors, with the sun or the moon as its handle.
      ctx.save(); ctx.beginPath(); ctx.roundRect(BAND.x - 3, BAND.y - 3, BAND.w + 6, BAND.h + 6, 11); ctx.fillStyle = '#fff8e8'; ctx.fill();
      ctx.beginPath(); ctx.roundRect(BAND.x, BAND.y, BAND.w, BAND.h, 8); ctx.clip(); ctx.drawImage(dayBand(), BAND.x, BAND.y, BAND.w, BAND.h); ctx.restore();
      const x = BAND.x + h / 24 * BAND.w, y = BAND.y + BAND.h / 2; U.circle(ctx, x, y, 17, '#fff8e8'); U.circle(ctx, x, y, 13, day ? '#ffb02e' : '#4a5fb8');
      if (!day) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.clip(); U.circle(ctx, x, y, 9, '#eef2ff'); U.circle(ctx, x + 5, y - 3, 8, '#4a5fb8'); ctx.restore(); }

      const pill = (label, px, py, size, back, ink) => { ctx.font = U.font(size, 700); const wide = ctx.measureText(label).width + 26, tall = size + 14; ctx.fillStyle = back; ctx.beginPath(); ctx.roundRect(px, py, wide, tall, tall / 2); ctx.fill(); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, px + wide / 2, py + tall / 2 + 1); return wide; };
      const clock = pill(`${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`, 14, 12, 20, '#fff8e8', '#2c2747');
      if (S.sign > 0.02) { ctx.globalAlpha = S.sign; pill(`${S.name} stuck at noon`, 22 + clock, 15 - (1 - S.sign) * 16, 14, '#d8372c', '#ffffff'); ctx.globalAlpha = 1; }
    },
  });
})();
