// A dome on the moon under a rain of rocks. The shield is one additive shader on a sphere: the edge comes from the angle
// to the camera, the ground line from the depth of the scene behind it, and every rock that lands leaves a ring.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T, W = U.W, H = 380;
  const R = 2.75, MID = 0.45, HITS = 6, NEAR = 0.5, FAR = 60; // the dome: a sphere of R meters whose middle is MID above the ground
  const ROCKS = 8, CHIPS = 48, FLIGHT = 0.55;
  const ADD = 2; // AdditiveBlending, which the small build of Three.js does not export by name

  let view;
  function build() {
    const { scene, sun, fill } = D.stage('space', 1.7, 16, 46);
    sun.intensity = 1.7; fill.intensity = 1.05;
    const b = new D.Batch(), rng = U.rng(14);
    D.island(b, 0, 0, 0, 34, 22, 'space');
    for (let i = 0; i < 26; i++) { const x = (rng() - 0.5) * 26, z = -3 - rng() * 6; D.rock(b, x, 0, z - 1, 0.4 + rng() * 1.5); }
    for (const [x, z, s] of [[-5.4, 1.6, 0.7], [5.6, 0.8, 0.9], [4.6, 3.2, 0.45], [-4.4, 3.4, 0.4]]) D.rock(b, x, 0, z, s);
    D.rock(b, -2.35, 0.1, 1.15, 1.25); // these two cut through the dome, so the contact line climbs over them
    b.prop(D.crate(), 2.3, 0, 1.25, 1.05, 0.5);
    b.prop(D.crate(), 5.2, 0, -1.6, 1.1, 0.2).prop(D.lantern(), 0.95, 0, -0.9, 1.1);
    b.build(scene);

    const hits = Array.from({ length: HITS }, () => new T.Vector3());
    const uniforms = {
      hits: { value: hits }, ages: { value: hits.map(() => 9) }, behind: { value: null }, range: { value: new T.Vector2(NEAR, FAR) }, tint: { value: new T.Color('#4fd8ff') }, hot: { value: new T.Color('#ffc07a') },
      edge: { value: 1 }, line: { value: 1 }, rings: { value: 1 }, power: { value: 4 }, flash: { value: 0 },
    };
    const shell = new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, side: T.DoubleSide, blending: ADD,
      vertexShader: `varying vec3 spot, way, facing; varying vec4 clip; varying float deep;
        void main(){ vec4 eye=modelViewMatrix*vec4(position,1.); spot=position; way=-eye.xyz; facing=normalMatrix*normal; deep=-eye.z; clip=projectionMatrix*eye; gl_Position=clip; }`,
      fragmentShader: `
        uniform vec3 hits[${HITS}]; uniform float ages[${HITS}]; uniform sampler2D behind; uniform vec2 range; uniform vec3 tint, hot; uniform float edge, line, rings, power, flash;
        varying vec3 spot, way, facing; varying vec4 clip; varying float deep;
        void main(){
          float along=abs(dot(normalize(facing),normalize(way)));      // abs() handles the back faces
          float glow=mix(.42, pow(1.-along,power)*1.15+.025, edge);
          float d=texture2D(behind,clip.xy/clip.w*.5+.5).r;
          float solid=range.x*range.y/(range.y-d*(range.y-range.x));   // depth buffer to meters
          float touch=1.-clamp((solid-deep)/.28,0.,1.);
          glow+=touch*touch*1.5*line;
          float ripple=0.;
          for(int i=0;i<${HITS};i++){
            float age=ages[i], far=distance(spot,hits[i]), fade=clamp(1.-age/.75,0.,1.);
            ripple+=(1.-clamp(abs(far-age*3.4)/.2,0.,1.))*fade*1.5;
            ripple+=exp(-far*far*7.)*clamp(1.-age/.3,0.,1.)*1.6;
          }
          gl_FragColor=vec4(tint*(glow+flash*.12*(1.-along))+hot*ripple*rings,1.);
          #include <colorspace_fragment>
        }`,
    });
    const dome = D.place(scene, new T.SphereGeometry(R, 72, 48), 0, MID, 0, 1, 0, shell);

    const you = D.place(scene, D.robot(), 0, 0, 0.1, 1.75);
    D.shadow(scene, 0, 0.1, 1.9, 1.9, 0.02);
    const stone = new D.Batch(); D.rock(stone, 0, 0, 0, 0.5, '#a3766a');
    const body = stone.geometry(), fire = new T.MeshBasicMaterial({ color: '#ff8a3c', transparent: true, opacity: 0.55, blending: ADD, depthWrite: false });
    const tail = new T.ConeGeometry(0.24, 2.6, 12, 1, true).translate(0, 1.3, 0);
    const rocks = Array.from({ length: ROCKS }, () => { const g = new T.Group(); D.place(g, body); const t = D.place(g, tail, 0, 0, 0, 1, 0, fire); g.visible = false; scene.add(g); return { g, t }; });
    const chips = new T.InstancedMesh(new T.BoxGeometry(0.11, 0.11, 0.11), new T.MeshBasicMaterial({ color: '#ffb36b' }), CHIPS); chips.frustumCulled = false; scene.add(chips);
    const cam = new T.PerspectiveCamera(33, W / H, NEAR, FAR);
    cam.position.set(0, 4.5, 11.2); cam.lookAt(0, 1.25, 0); cam.updateMatrixWorld();
    return { scene, cam, uniforms, dome, you, rocks, chips, up: new T.Vector3(0, 1, 0), dir: new T.Vector3(), m: new T.Matrix4() };
  }

  // The spot on the near side of the dome under a point of the canvas, or the closest one to it.
  function aim(x, y) {
    const { cam } = view, p = new T.Vector3((x / W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
    const o = { x: cam.position.x, y: cam.position.y - MID, z: cam.position.z }, mid = -(o.x * p.x + o.y * p.y + o.z * p.z);
    const miss = o.x * o.x + o.y * o.y + o.z * o.z - mid * mid, t = mid - Math.sqrt(Math.max(0, R * R - miss));
    return spot(o.x + p.x * t, o.y + p.y * t, o.z + p.z * t);
  }
  function spot(x, y, z) { // on the sphere, and above the ground
    let l = Math.hypot(x, y, z) || 1; x /= l; z /= l; y = Math.max(0.02, y / l); l = Math.hypot(x, y, z); return { x: (x / l) * R, y: (y / l) * R, z: (z / l) * R };
  }

  function launch(S, to) {
    S.rocks.push({ to, from: { x: to.x * 1.5 + (to.x < 0 ? -4.5 : 4.5), y: to.y + 7, z: to.z * 0.6 - 1.5 }, t: 0, spin: Math.random() * 6 });
    if (S.rocks.length > ROCKS) S.rocks.shift();
  }

  define('energy-shields', {
    h: H,
    tip: 'Tap the dome to send a rock there',
    hint: 'Tap the dome, and a rock lands where you tapped. Switch off the edge and the glow covers the robot. Switch off the ground line and the dome seems to float.',
    params: [
      { k: 'edge', label: 'Light only the edge', type: 'bool', v: true },
      { k: 'line', label: 'Light the ground line', type: 'bool', v: true },
      { k: 'rings', label: 'Ring at each hit', type: 'bool', v: true },
      { k: 'power', label: 'Power of the edge', min: 1, max: 8, step: 0.5, v: 3.5 },
    ],
    init: () => ({ t: 0, edge: 0, line: 0, rings: 1, rocks: [], hits: [], chips: [], wait: 0.5, flash: 0, n: 0 }),
    update(S, dt, P, I) {
      if (!T || !GL.ok()) return;
      view ||= build();
      S.t += dt;
      const tour = I.auto ? S.t % 15 : 99; // untouched, the parts come on one by one
      S.stage = { edge: P.edge && tour > 1.1, line: P.line && tour > 2, rings: P.rings };
      for (const k of ['edge', 'line', 'rings']) S[k] += ((S.stage[k] ? 1 : 0) - S[k]) * (1 - Math.exp(-dt * 7));

      if (I.mouse.clicked) { launch(S, aim(I.mouse.x, I.mouse.y)); S.wait = 2.5; }
      S.wait -= dt;
      if (S.wait <= 0) {
        S.n++; S.wait = I.auto ? 0.75 : 1.8;
        const a = (U.hash(S.n, 3) - 0.5) * 2.3, up = 0.25 + 0.6 * U.hash(S.n, 4); launch(S, spot(Math.sin(a) * (1 - up * 0.5), up, Math.cos(a) * (1 - up * 0.5)));
      }
      for (const r of S.rocks) {
        r.t += dt / FLIGHT;
        if (r.t < 1) continue;
        S.hits.unshift({ ...r.to, age: 0 }); S.hits.length = Math.min(HITS, S.hits.length); S.flash = 1;
        for (let i = 0; i < 9; i++) {
          const out = 2.2 + Math.random() * 2.4; S.chips.push({ x: r.to.x * 1.03, y: r.to.y * 1.03 + MID, z: r.to.z * 1.03, vx: (r.to.x / R) * out + (Math.random() - 0.5) * 3, vy: (r.to.y / R) * out + Math.random() * 2, vz: (r.to.z / R) * out + (Math.random() - 0.5) * 3, life: 0.9 });
        }
      }
      S.rocks = S.rocks.filter((r) => r.t < 1);
      for (const h of S.hits) h.age += dt;
      for (const c of S.chips) { c.vy -= 5 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.life -= dt; if (c.y < 0.06) { c.y = 0.06; c.vy *= -0.4; c.vx *= 0.8; c.vz *= 0.8; } }
      S.chips = S.chips.filter((c) => c.life > 0).slice(-CHIPS);
      S.flash *= Math.exp(-dt * 9);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', W / 2, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { scene, cam, uniforms: u, dome, you, rocks, chips, up, dir, m } = view;
      u.edge.value = S.edge; u.line.value = S.line; u.rings.value = S.rings; u.power.value = P.power; u.flash.value = S.flash;
      u.hits.value.forEach((v, i) => { const h = S.hits[i]; u.ages.value[i] = h ? h.age : 9; if (h) v.set(h.x, h.y, h.z); });
      rocks.forEach(({ g, t }, i) => {
        const r = S.rocks[i]; g.visible = !!r; if (!r) return;
        const k = r.t * r.t * 0.4 + r.t * 0.6; g.position.set(U.lerp(r.from.x, r.to.x, k), U.lerp(r.from.y, r.to.y + MID, k), U.lerp(r.from.z, r.to.z, k));
        dir.set(r.from.x - r.to.x, r.from.y - r.to.y - MID, r.from.z - r.to.z).normalize(); t.quaternion.setFromUnitVectors(up, dir); g.children[0].rotation.set(r.spin + r.t * 5, r.spin, 0);
      });
      for (let i = 0; i < CHIPS; i++) { const c = S.chips[i], s = c ? Math.min(1, c.life * 2.5) : 0; m.makeScale(s, s, s).setPosition(c ? c.x : 0, c ? c.y : -5, c ? c.z : 0); chips.setMatrixAt(i, m); }
      chips.instanceMatrix.needsUpdate = true;
      you.position.y = S.flash * 0.12; you.rotation.y = Math.sin(S.t * 0.7) * 0.5;

      // First the solid scene alone, for its depth. Then everything, with the shield reading that depth.
      const r = GL.get(), rt = GL.target('energy-shields', W * 2, H * 2);
      const fires = rocks.map((x) => x.t); dome.visible = false; fires.forEach((f) => (f.visible = false));
      r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null);
      dome.visible = true; fires.forEach((f) => (f.visible = true));
      u.behind.value = rt.depthTexture;
      GL.render(ctx, scene, cam, 0, 0, W, H);

      const on = S.stage || { edge: true, line: true };
      U.tag(ctx, W / 2, H - 16, !on.edge ? 'flat glow' : on.line ? 'edge and ground line' : 'edge only', !on.edge ? C.bad : on.line ? C.good : C.yellow);
    },
  });
})();
