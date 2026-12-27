// Smooth damping. Three stage lights chase one performer, and each runs its own update: 30, 60 and 144 times a second.
// The lights are red, green and blue, so where all three agree they add up to white.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 480, LANE = H / 2, TOP = 28, VIEW = LANE - 40; // the picture between the two strips of a lane
  const RATES = [30, 60, 144], LABELS = [C.accent, C.good, C.blue];
  const LIGHT = [[1, 0.1, 0.08], [0.1, 0.82, 0.12], [0.1, 0.2, 1]]; // linear. Together they are white
  const LAMPS = [-2.6, 0, 2.6], LAMP_Y = 3, LAMP_Z = -1.3, POOL = 1.1; // POOL: radius of the light on the floor, in meters
  const SPEED = 6, WIDE = 5.2, DEEP = [-0.6, 1]; // meters a second, and how far the performer can go
  const SIZE = 1.45, RECENT = 2.5; // RECENT: seconds that the measured distance looks back

  // The two updates. Every light calls one of them once in each of its own frames.
  const perFrame = (x, target, share) => x + (target - x) * share;
  const damp = (x, target, halfLife, dt) => target + (x - target) * 2 ** (-dt / halfLife);

  // Where the performer goes, and seconds for each place. A lap is a whole number of frames at every rate, so it repeats exactly.
  const ACT = [[-4.2, 0.2], [4.2, 0.7], [0, 0]], STAY = 2.5;

  const VERTEX = `varying vec3 vAt, vN, vC;
    void main(){ vec4 p=modelMatrix*vec4(position,1.); vAt=p.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=color; gl_Position=projectionMatrix*viewMatrix*p; }`;
  // Every spot asks each lamp if it is inside the beam, and the light that arrives is added up.
  // `tall` is for the performer: his head is lit whenever his feet are, or the low beams at the sides would miss it.
  const FRAGMENT = `uniform vec3 lamp[3], aim[3], tint[3]; uniform float dark; uniform bool tall; const float POOL=${POOL}; varying vec3 vAt, vN, vC;
    void main(){
      vec3 n=normalize(vN), light=vec3(.62,.7,1.)*dark*(.7+.3*n.y+.4*n.x);
      for(int i=0;i<3;i++){
        vec3 way=normalize(lamp[i]-vAt);
        vec2 hit=tall ? vAt.xz : mix(lamp[i].xz,vAt.xz,lamp[i].y/max(lamp[i].y-vAt.y,.01)); // where this ray meets the floor
        float off=length(hit-aim[i].xz)/POOL, lit=smoothstep(1.,.88,off)*step(vAt.y,lamp[i].y)*mix(1.,.75,off);
        light+=tint[i]*lit*(.5+.75*max(dot(n,way),0.));
      }
      gl_FragColor=vec4(vC*light,1.);
      #include <colorspace_fragment>
    }`;
  // A beam is a cone from the lamp to its circle on the floor.
  const BEAM = `uniform vec3 lamp, aim; varying vec3 vN, vAt; varying float vFar;
    void main(){
      vec3 way=aim+vec3(position.x,0.,position.y)*${POOL}-lamp; vFar=position.z;
      vN=cross(vec3(-position.y,0.,position.x),way); vAt=lamp+way*mix(.06,1.,vFar); gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);
    }`;
  const HAZE = `uniform vec3 color; varying vec3 vN, vAt; varying float vFar;
    void main(){ float edge=abs(dot(normalize(vN),normalize(cameraPosition-vAt))); gl_FragColor=vec4(color*edge*edge*mix(.34,.03,vFar),1.); }`;

  let view;
  function build() {
    const scene = new T.Scene(); scene.background = new T.Color(C.bg);
    const shared = { lamp: { value: LAMPS.map((x) => new T.Vector3(x, LAMP_Y, LAMP_Z)) }, aim: { value: LAMPS.map(() => new T.Vector3()) }, tint: { value: LIGHT.map((c) => new T.Vector3(...c)) } };
    const cloth = (dark, tall = false) => new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, vertexColors: true, uniforms: { ...shared, dark: { value: dark }, tall: { value: tall } } });
    const set = cloth(0.2), metal = cloth(0.5), skin = cloth(0.34, true);

    const b = new D.Batch();
    for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) { // boards
      b.box(['#a9a7b0', '#9d9ba5', '#b3b1ba'][(i * 2 + k * 5) % 3], (k - 2) * 4 + (i % 2) * 1.6 - 0.8, -0.05, -2.3 + i * 0.6, 3.97, 0.1, 0.575);
    }
    b.box('#5b3a2c', 0, -0.3, 2.86, 22, 0.6, 0.12);
    b.build(scene, set);

    // The curtain: one sheet with soft folds.
    const curtain = new T.PlaneGeometry(22, 6, 330, 1), at = curtain.attributes.position, red = [];
    for (let i = 0; i < at.count; i++) { at.setZ(i, Math.sin(at.getX(i) * 7) * 0.13); red.push(...new T.Color('#b5303c')); }
    curtain.setAttribute('color', new T.Float32BufferAttribute(red, 3)); curtain.computeVertexNormals();
    D.place(scene, curtain, 0, 2.95, -2.75, 1, 0, set);

    const bar = new D.Batch();
    bar.box('#5a6068', 0, LAMP_Y + 0.32, LAMP_Z, 22, 0.09, 0.09);
    bar.build(scene, metal);

    const can = new D.Batch(), tube = new T.CylinderGeometry(0.2, 0.25, 0.55, 16).rotateX(-Math.PI / 2);
    can.add(tube, '#7a828c', 0, 0, -0.12);
    const beam = new T.CylinderGeometry(1, 1, 1, 48, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const lamps = LAMPS.map((x, i) => {
      const lamp = new T.Group(); lamp.position.set(x, LAMP_Y, LAMP_Z); scene.add(lamp);
      can.build(lamp, metal);
      D.place(lamp, new T.CircleGeometry(0.21, 20), 0, 0, 0.165, 1, 0, new T.MeshBasicMaterial({ color: LABELS[i] }));
      const haze = D.place(scene, beam, 0, 0, 0, 1, 0, new T.ShaderMaterial({
        uniforms: { color: { value: shared.tint.value[i] }, lamp: { value: shared.lamp.value[i] }, aim: { value: shared.aim.value[i] } },
        vertexShader: BEAM, fragmentShader: HAZE, side: T.DoubleSide,
        transparent: true, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 201, // one plus one
      }));
      haze.frustumCulled = false; // the shader moves it
      return lamp;
    });

    const star = D.place(scene, D.robot(), 0, 0, 0, SIZE, 0, skin);
    const cam = new T.PerspectiveCamera(22, U.W / VIEW, 0.1, 60);
    cam.position.set(0, 5.4, 10.4); cam.lookAt(0, 1.3, -0.3); cam.updateMatrixWorld();
    return { scene, cam, shared, lamps, star, shadow: D.shadow(scene, 0, 0, 1.5) };
  }

  // The spot on the stage under a point of the canvas, in whichever of the two pictures it is.
  function ground(x, y) {
    const { cam } = view, down = U.clamp(((y % LANE) - TOP) / VIEW, 0, 1);
    const p = new T.Vector3((x / U.W) * 2 - 1, 1 - down * 2, 0.5).unproject(cam).sub(cam.position);
    const t = p.y < -1e-3 ? -cam.position.y / p.y : 1e3;
    return { x: U.clamp(cam.position.x + p.x * t, -WIDE, WIDE), z: U.clamp(cam.position.z + p.z * t, ...DEEP) };
  }

  const gap = (aims) => Math.max(...aims.map((a, i) => { const b = aims[(i + 1) % 3]; return Math.hypot(a.x - b.x, a.z - b.z); }));

  define('smooth-damping', {
    h: H,
    play: { controls: 'arrow keys, or press where to run', tap: 'steer' },
    hint: 'Run across the stage and stop. Above, the three lights come apart, because each one takes its step once per frame. Below, they stay together and make white light. Then change how fast the lights follow.',
    params: [
      { k: 'share', label: 'Above: share of the way per frame', min: 4, max: 30, step: 1, v: 12, unit: '%' },
      { k: 'half', label: 'Below: time to close half the gap', min: 0.03, max: 0.4, step: 0.01, v: 0.09, unit: 's' },
    ],
    init() {
      const [x, z] = ACT[0], aims = () => RATES.map(() => ({ x, z }));
      return { t: 0, x, z, vx: 0, vz: 0, yaw: 0, still: 1, twirl: 1, run: 0, wait: RATES.map((r) => 1 / r), lights: [aims(), aims()], gaps: [] };
    },
    update(S, dt, P, I) {
      if (!T || !dt) return;
      view ||= build();
      S.t += dt;
      const from = { x: S.x, z: S.z };

      // Where the performer wants to go
      let vx = 0, vz = 0;
      const on = (...keys) => keys.some((k) => I.keys.has(k));
      let goal = null;
      if (I.auto) { const [x, z] = ACT[Math.floor(S.t / STAY + 0.65) % ACT.length]; goal = { x, z }; }
      else if (I.mouse.down) goal = ground(I.mouse.x, I.mouse.y);
      else { vx = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'); vz = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW'); }
      if (goal) { vx = (goal.x - S.x) * 1.4; vz = (goal.z - S.z) * 1.4; }
      const far = Math.max(1, Math.hypot(vx, vz)), start = 1 - Math.exp(-14 * dt);
      S.vx += ((vx / far) * SPEED - S.vx) * start; S.vz += ((vz / far) * SPEED - S.vz) * start;
      S.x = U.clamp(S.x + S.vx * dt, -WIDE, WIDE); S.z = U.clamp(S.z + S.vz * dt, ...DEEP);

      // He runs, and after every run he turns once in the air
      const pace = Math.hypot(S.x - from.x, S.z - from.z) / dt;
      S.run = S.still > 0.3 ? 0 : S.run + pace * dt; S.pace = Math.min(1, pace / 2);
      S.still = pace > 0.5 ? 0 : S.still + dt;
      if (S.twirl < 1) S.twirl = Math.min(1, S.twirl + dt / 0.7);
      else if (S.still && S.still < 0.1 && S.ran) { S.twirl = 0; S.ran = false; }
      if (pace > 3) S.ran = true;
      const turn = (S.still ? 0 : Math.atan2(S.vx, S.vz)) - S.yaw;
      S.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt));

      // Each light runs its own frames, and in each one it sees the performer where he is at that moment
      RATES.forEach((rate, i) => {
        for (S.wait[i] -= dt; S.wait[i] <= 1e-9; S.wait[i] += 1 / rate) {
          const u = 1 + S.wait[i] / dt, x = U.lerp(from.x, S.x, u), z = U.lerp(from.z, S.z, u);
          const above = S.lights[0][i], below = S.lights[1][i];
          above.x = perFrame(above.x, x, P.share / 100); above.z = perFrame(above.z, z, P.share / 100);
          below.x = damp(below.x, x, P.half, 1 / rate); below.z = damp(below.z, z, P.half, 1 / rate);
        }
      });
      S.gaps.push([S.t, ...S.lights.map(gap)]);
      while (S.gaps[0][0] < S.t - RECENT) S.gaps.shift();
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { scene, cam, shared, lamps, star, shadow } = view;
      const u = S.twirl, hop = 4 * u * (1 - u) * 0.55, step = Math.sin(S.run * 4.2) * (S.pace || 0);
      star.position.set(S.x, hop + Math.abs(step) * 0.1, S.z);
      star.rotation.set(0.12 * (S.pace || 0), S.yaw + u * u * (3 - 2 * u) * Math.PI * 2, step * 0.08, 'YXZ');
      shadow.position.set(S.x, 0.008, S.z); shadow.scale.setScalar(1.5 - hop * 0.6);
      const apart = (i) => `lights up to ${Math.max(0, ...S.gaps.map((g) => g[i + 1])).toFixed(1)} m apart`;

      U.lanes(ctx, H, [
        { label: `Every frame: ${P.share}% of the way`, good: false, verdict: apart(0), caption: 'The light with more frames takes more steps, so it follows closer. The red one falls behind, and the white light breaks into colors.' },
        { label: `Every ${P.half} seconds: half of the way`, good: true, verdict: apart(1), caption: 'Each light works out how much of the way fits in its own frame. All three arrive together and make white light.' },
      ], (c, w, h, lane) => {
        S.lights[lane].forEach(({ x, z }, i) => { shared.aim.value[i].set(x, 0, z); lamps[i].lookAt(x, 0, z); });
        GL.render(c, scene, cam, 0, TOP, w, VIEW);
        LAMPS.forEach((x, i) => {
          const p = new T.Vector3(x + 0.35, LAMP_Y, LAMP_Z).project(cam);
          U.tag(c, (p.x + 1) * w / 2, TOP + (1 - p.y) * VIEW / 2 + 1, `${RATES[i]} fps`, LABELS[i], 'left');
        });
      });
    },
  });
})();
