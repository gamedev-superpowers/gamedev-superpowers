// The dot product. A wind-up guard shines a light, and the key in its back keeps it going: hold the key still, and the guard stops.
// The shader of the ground asks the same question as the game: how much does the way to this spot agree with the way the guard looks?
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 360, EDGE = 5.4, RAD = Math.PI / 180; // EDGE: how far the visitor can walk from the guard, in meters
  const FACE = -1.05; // the guard looks to the front left, so its light and its key are both in view
  const KEY = { x: 0, y: 0.95, z: -0.62 }, KEY_REACH = 1.65;

  const dot = (a, b) => a.x * b.x + a.z * b.z;
  const heading = (angle) => ({ x: Math.sin(angle), z: Math.cos(angle) });

  // What the guard knows about you. A target on top of the guard has no direction, so nothing is seen there.
  function look(S, P) {
    const far = Math.hypot(S.x, S.z), to = { x: S.x, z: S.z };
    if (P.unit && far > 1e-4) { to.x /= far; to.z /= far; }
    const d = dot(heading(S.face), to), limit = Math.cos((P.fov / 2) * RAD);
    return { to, d, limit, seen: far > 1e-4 && d >= limit && !S.held };
  }

  let view;
  const red = T && new T.Color(C.accent);
  function build() {
    const { scene, sun, fill } = D.stage('night', 1.8, 14, 34);
    sun.intensity = 1.25; fill.intensity = 1.15;
    const b = new D.Batch();
    D.island(b, 0, 0, 0, 30, 24, 'night');
    D.grove(b, 24, -6.6, 'night', 3.2);
    for (const [x, z, size] of [[-6.6, -2.8, 0.8], [6.4, -3.4, 1], [6.3, 2.2, 0.6], [-6.2, 3.1, 0.5]]) D.rock(b, x, 0, z, size);
    b.prop(D.crate(), 5.7, 0, -4.2, 1.1, 0.4).prop(D.crate(), 4.4, 0, -4.8, 0.85, -0.3);
    b.build(scene);

    const uniforms = { look: { value: new T.Vector2() }, limit: { value: 0 }, unit: { value: true }, power: { value: 1 }, tint: { value: new T.Color() } };
    const light = new T.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 spot; void main(){ spot=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `
        uniform vec2 look; uniform float limit, power; uniform bool unit; uniform vec3 tint; varying vec2 spot;
        void main(){
          float far=length(spot);
          float d=dot(look, unit ? spot/max(far,1e-4) : spot);
          float soft=max(fwidth(d),1e-4);
          float seen=smoothstep(limit-soft,limit+soft,d);
          gl_FragColor=vec4(tint,seen*power*mix(.72,.3,smoothstep(0.,9.,far)));
          #include <colorspace_fragment>
        }`,
    });
    D.place(scene, new T.PlaneGeometry(29.6, 23.6).rotateX(-Math.PI / 2), 0, 0.012, 0, 1, 0, light);

    const guard = new T.Group(); scene.add(guard);
    D.place(guard, D.brute(), 0, 0, 0, 1.75);
    const key = new T.Group(); key.position.set(KEY.x, KEY.y, KEY.z); guard.add(key);
    const brass = new D.Batch(), ring = new T.TorusGeometry(0.2, 0.075, 8, 20);
    brass.box(D.paint.brass, 0, 0, 0.12, 0.11, 0.11, 0.5);
    for (const side of [-1, 1]) brass.add(ring, D.paint.brass, side * 0.25, 0, -0.16);
    brass.build(key);

    const you = D.place(scene, D.robot(), 0, 0, 0, 1.45);
    const shadows = [D.shadow(scene, 0, 0, 2.3, 2.3, 0.02), D.shadow(scene, 0, 0, 1.5, 1.5, 0.021)];
    const cam = new T.PerspectiveCamera(34, 640 / H, 0.1, 80);
    cam.position.set(0.9, 9.4, 11.2); cam.lookAt(0.9, 0.2, -0.35); cam.updateMatrixWorld();
    return { scene, cam, uniforms, guard, key, you, shadows };
  }

  // The spot on the ground under a point of the canvas.
  function ground(x, y) {
    const { cam } = view, p = new T.Vector3((x / U.W) * 2 - 1, 1 - (y / H) * 2, 0.5).unproject(cam).sub(cam.position);
    if (p.y > -1e-3) return null;
    const t = -cam.position.y / p.y;
    return { x: cam.position.x + p.x * t, z: cam.position.z + p.z * t };
  }

  function walk(S, x, z, dt) { // x, z: the way to go, with a length of 1 for full speed
    S.pace = Math.hypot(x, z);
    if (S.pace < 0.02) return;
    S.x += x * 3.6 * dt; S.z += z * 3.6 * dt;
    const turn = Math.atan2(x, z) - S.yaw;
    S.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt));
    const far = Math.hypot(S.x, S.z), keep = U.clamp(far, 1.12, EDGE);
    if (far > 1e-4) { S.x *= keep / far; S.z *= keep / far; }
  }

  define('dot-product', {
    h: H,
    play: { controls: 'arrow keys, or press where to walk', tap: 'steer' },
    hint: 'Walk around the guard and watch the number. Get behind it, where the number is below 0, and walk up to the turning key. Hold it still, and the guard stops. Then switch off "Make the arrow one unit long" and walk away from the guard.',
    params: [
      { k: 'fov', label: 'View of the guard', min: 40, max: 180, step: 10, v: 120, unit: '°' },
      { k: 'unit', label: 'Make the arrow one unit long', type: 'bool', v: true },
      { k: 'turn', label: 'Guard looks around', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, turned: 0, face: FACE, x: Math.sin(FACE + 0.35) * 3.2, z: Math.cos(FACE + 0.35) * 3.2, yaw: FACE + 0.35 + Math.PI / 2, pace: 0, around: 0.35, held: false, power: 1, alert: 1, wind: 0 }),
    update(S, dt, P, I) {
      if (!T) return;
      view ||= build();
      S.t += dt;
      S.power += ((S.held ? 0 : 1) - S.power) * (1 - Math.exp(-5 * dt));
      S.wind += dt * 1.6 * S.power;
      if (P.turn) S.turned += dt * S.power;
      const face = FACE + (P.turn ? Math.sin(S.turned * 0.6) * 1.2 : 0);
      S.face += (face - S.face) * (1 - Math.exp(-6 * dt));

      if (I.auto) { // once around the guard, with a stop at the key. It ends where it began, so it can go on forever.
        const behind = U.clamp((Math.cos(S.around - Math.PI) - 0.82) / 0.16, 0, 1), near = behind * behind * (3 - 2 * behind);
        S.around = (S.around + dt * U.lerp(0.62, 0.17, near)) % (Math.PI * 2);
        const far = U.lerp(3.2, 1.12, near), to = heading(S.face + S.around);
        const x = to.x * far - S.x, z = to.z * far - S.z, gap = Math.hypot(x, z), pace = Math.min(1, gap * 2.5);
        walk(S, gap ? (x / gap) * pace : 0, gap ? (z / gap) * pace : 0, dt);
      } else {
        const on = (...keys) => keys.some((k) => I.keys.has(k)), spot = I.mouse.down ? ground(I.mouse.x, I.mouse.y) : null;
        let x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), z = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
        if (spot) { x = spot.x - S.x; z = spot.z - S.z; if (Math.hypot(x, z) < 0.08) x = z = 0; }
        const far = Math.hypot(x, z) || 1;
        walk(S, x / far, z / far, dt);
        S.around = Math.atan2(S.x, S.z) - S.face; // the tour goes on from here
      }

      const way = Math.atan2(S.x, S.z);
      S.held = Math.hypot(S.x, S.z) < KEY_REACH && Math.cos(way - S.face) < -0.7;
      if (S.held) { const turn = way + Math.PI - S.yaw; S.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt)); }
      S.alert += (look(S, P).seen - S.alert) * (1 - Math.exp(-14 * dt));
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { scene, cam, uniforms, guard, key, you, shadows } = view;
      const { to, d, limit, seen } = look(S, P), front = heading(S.face), off = S.held;
      const color = seen ? C.bad : off ? C.good : C.ink;

      uniforms.look.value.set(front.x, front.z); uniforms.limit.value = limit; uniforms.unit.value = P.unit;
      uniforms.power.value = S.power; uniforms.tint.value.set(C.yellow).lerp(red, S.alert);
      guard.rotation.set(0.2 * (1 - S.power), S.face, 0, 'YXZ');
      guard.position.y = Math.abs(Math.sin(S.wind * 3)) * 0.03 * S.power;
      key.rotation.z = S.wind;
      const step = S.pace > 0.02 ? Math.sin(S.t * 15) : 0;
      you.position.set(S.x, Math.abs(step) * 0.09, S.z); you.rotation.set(0, S.yaw, step * 0.07, 'YXZ');
      shadows[1].position.set(S.x, 0.021, S.z);
      GL.render(ctx, scene, cam, 0, 0, U.W, H);

      // Both arrows start at the guard and are drawn as long as they are. One unit is drawn as 1.7 m, so that it reaches past the guard.
      const at = (x, y, z) => GL.toScreen([x, y, z], cam, 0, 0, U.W, H);
      const arrow = (x, z, scale, tint) => { const a = at(0, 0.05, 0), e = at(x * scale, 0.05, z * scale); U.arrow(ctx, ...a, ...e, C.bg, 6); U.arrow(ctx, ...a, ...e, tint, 3); };
      arrow(front.x, front.z, 1.7, C.yellow);
      arrow(to.x, to.z, P.unit ? 1.7 : 1, C.info);
      if (seen) U.tag(ctx, ...at(0, 2.35, 0), '!', C.bad);
      if (off) U.tag(ctx, ...at(0, 2.35, 0), 'key held', C.good);

      // The dial: 1 at the top, minus 1 at the bottom, and the part that counts as seen.
      const x = 566, top = 96, tall = 208, Y = (n) => top + ((1 - U.clamp(n, -1, 1)) / 2) * tall;
      U.panel(ctx, 508, 12, 120, H - 24);
      U.text(ctx, d.toFixed(2).replace(/^-(0\.00)$/, '$1').replace('-', '−'), 568, 46, color, 27, 'center');
      U.text(ctx, off ? 'stopped' : seen ? 'seen' : d < -0.05 ? 'behind' : d > 0.05 ? 'in front' : 'beside', 568, 68, color, 13, 'center');
      ctx.fillStyle = C.grid; ctx.fillRect(x - 5, top, 10, tall);
      ctx.fillStyle = off ? C.line : seen ? C.bad : C.yellow; ctx.fillRect(x - 5, top, 10, Y(limit) - top);
      for (const [n, label] of [[1, '1'], [0, '0'], [-1, '−1']]) { ctx.fillStyle = C.mute; ctx.fillRect(x - 9, Y(n), 18, 1); U.text(ctx, label, x - 15, Y(n) + 4, C.mute, 12, 'right'); }
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + 8, Y(d)); ctx.lineTo(x + 19, Y(d) - 7); ctx.lineTo(x + 19, Y(d) + 7); ctx.fill();
      U.text(ctx, `${U.phone ? '' : 'seen '}from ${limit.toFixed(2)}`, 568, H - 26, C.yellow, 12, 'center');
    },
  });
})();
