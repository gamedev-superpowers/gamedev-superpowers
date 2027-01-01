// A turntable with three panes of colored glass, a steaming kettle and a plant, drawn twice in one picture.
// Left of the line the see-through things are drawn the way the visitor sets, right of it far to near and without writing depth.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 380, WAIST = 0.26; // WAIST: height of the top of the turntable, in meters
  const GLASS = ['#ff4d3d', '#ffc21a', '#1f8fff'];
  const ORDERS = ['One fixed list', 'Near to far', 'Far to near'];

  let view;
  function build() {
    const scene = new T.Scene(); scene.background = new T.Color('#7cc4c2');
    const sun = new T.DirectionalLight('#fff1d6', 2.5); sun.position.set(-3, 6, 4);
    scene.add(sun, new T.HemisphereLight('#fff6e2', '#c99b6d', 1.9));
    const table = new T.Mesh(new T.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#62aeb0' })); scene.add(table);
    const under = D.shadow(scene, 0.25, 0.1, 6, 6, 0.01); under.renderOrder = -20;

    const turn = new T.Group(); scene.add(turn);
    const b = new D.Batch(), drum = new T.CylinderGeometry(1, 1, 1, 56), ball = new T.SphereGeometry(1, 20, 14);
    b.add(drum, '#8a5533', 0, 0.09, 0, 2.28, 0.18, 2.28).add(drum, '#d79a5f', 0, 0.2, 0, 2.4, 0.12, 2.4).add(drum, '#e6b077', 0, 0.255, 0, 2.2, 0.02, 2.2);
    // Kettle
    const kx = 0, kz = 0, K = 1.5; // K: size of the kettle
    b.add(ball, '#f4efe2', kx, WAIST + 0.2 * K, kz, 0.27 * K, 0.22 * K, 0.27 * K).add(drum, '#d9cfba', kx, WAIST + 0.4 * K, kz, 0.14 * K, 0.05 * K, 0.14 * K).add(ball, '#e0533f', kx, WAIST + 0.46 * K, kz, 0.045 * K);
    b.box('#f4efe2', kx + 0.28 * K, WAIST + 0.27 * K, kz, 0.24 * K, 0.07 * K, 0.08 * K, 0, 0.7).box('#8a5533', kx - 0.3 * K, WAIST + 0.27 * K, kz, 0.05 * K, 0.24 * K, 0.06 * K);
    // Flowerpot
    const px = 0.72, pz = 0.52;
    b.add(new T.CylinderGeometry(1, 0.72, 1, 18), '#d8663c', px, WAIST + 0.16, pz, 0.24, 0.32, 0.24).add(drum, '#e8825a', px, WAIST + 0.32, pz, 0.27, 0.07, 0.27).add(drum, '#5b3a2c', px, WAIST + 0.35, pz, 0.23, 0.03, 0.23);
    b.build(turn);
    D.place(turn, D.robot(), -0.72, WAIST, 0.3, 1.1, -0.5);
    for (const [x, z, w] of [[-0.72, 0.3, 1.2], [kx, kz, 1.3], [px, pz, 0.95]]) D.shadow(turn, x, z, w, w, WAIST + 0.012).renderOrder = -10;

    // Three panes around the rim, each in a wooden frame. The frames are solid, so they are never wrong.
    const shine = GL.canvasTex(128, 128, (c) => {
      c.fillStyle = 'rgba(255,255,255,.66)'; c.fillRect(0, 0, 128, 128);
      c.fillStyle = 'rgba(255,255,255,.86)'; for (const [x, w] of [[20, 20], [50, 8]]) { c.beginPath(); c.moveTo(x + 40, 0); c.lineTo(x + 40 + w, 0); c.lineTo(x + w - 20, 128); c.lineTo(x - 20, 128); c.fill(); }
    });
    const see = (color, map) => new T.MeshBasicMaterial({ color, map, transparent: true, side: T.DoubleSide, depthWrite: false });
    const soft = [], plane = new T.PlaneGeometry(1, 1);
    const panes = GLASS.map((color, i) => {
      const at = new T.Group(), angle = i * Math.PI * 2 / 3 + 0.5; turn.add(at);
      at.position.set(Math.sin(angle) * 1.52, WAIST, Math.cos(angle) * 1.52); at.rotation.y = angle;
      const f = new D.Batch();
      for (const s of [-1, 1]) f.box('#a5683d', s * 0.83, 0.82, 0, 0.09, 1.64, 0.1);
      f.box('#a5683d', 0, 1.62, 0, 1.75, 0.09, 0.1).box('#a5683d', 0, 0.05, 0, 1.75, 0.1, 0.16); f.build(at);
      const mesh = new T.Mesh(plane, see(color, shine)); mesh.scale.set(1.6, 1.5, 1); mesh.position.y = 0.84; at.add(mesh);
      soft.push({ mesh, kind: 'glass', color });
      return { mesh, top: new T.Vector3(0, 1.62, 0), at };
    });

    const cloud = GL.canvasTex(96, 96, (c) => {
      for (const [x, y, r] of [[48, 48, 44], [34, 54, 26], [62, 40, 28]]) { const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.55, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 96, 96); }
    });
    const puffs = Array.from({ length: 11 }, (_, i) => { const mesh = new T.Mesh(plane, see('#ffffff', cloud)); scene.add(mesh); soft.push({ mesh, kind: 'smoke' }); return { mesh, phase: i / 11 }; });

    const leaf = GL.canvasTex(128, 128, (c) => {
      c.fillStyle = '#2f8f4a'; c.beginPath(); c.moveTo(64, 126); c.bezierCurveTo(2, 84, 20, 26, 64, 4); c.bezierCurveTo(108, 26, 126, 84, 64, 126); c.fill();
      c.fillStyle = '#54b862'; c.beginPath(); c.moveTo(64, 126); c.bezierCurveTo(2, 84, 20, 26, 64, 4); c.fill();
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); // the holes of a Swiss cheese plant
      for (const [x, y] of [[30, 62], [34, 88], [98, 62], [94, 88], [46, 38], [84, 38]]) c.ellipse(x, y, 9, 5, x < 64 ? 0.5 : -0.5, 0, 7), c.closePath(); c.fill();
    });
    const cut = new T.MeshBasicMaterial({ map: leaf, alphaTest: 0.5, side: T.DoubleSide }), blend = new T.MeshBasicMaterial({ map: leaf, transparent: true, side: T.DoubleSide });
    const leaves = Array.from({ length: 11 }, (_, i) => {
      const mesh = new T.Mesh(new T.PlaneGeometry(0.42, 0.5).translate(0, 0.3, 0), cut), a = i * 2.4;
      mesh.position.set(px, WAIST + 0.36 + (i % 4) * 0.13, pz); mesh.rotation.set(0.35 + (i % 3) * 0.28, a, 0, 'YXZ'); turn.add(mesh);
      return { mesh, tilt: mesh.rotation.x };
    });
    const cam = new T.PerspectiveCamera(31, 640 / H, 0.1, 60); cam.position.set(0, 3.05, 7.3); cam.lookAt(0, 1.02, 0);
    return { scene, cam, turn, panes, soft, puffs, leaves, cut, blend, spout: new T.Vector3(kx + 0.5, WAIST + 0.5, kz), p: new T.Vector3() };
  }

  // Sets the order and the depth writes for one pass, and returns the place of each pane in that order.
  function arrange(v, order, depth, cutout) {
    for (const l of v.leaves) { l.mesh.material = cutout ? v.cut : v.blend; }
    v.blend.depthWrite = depth;
    const list = cutout ? v.soft : [...v.soft, ...v.leaves];
    for (const o of list) { v.p.setFromMatrixPosition(o.mesh.matrixWorld).applyMatrix4(v.cam.matrixWorldInverse); o.far = -v.p.z; if (o.kind) o.mesh.material.depthWrite = depth; }
    const sorted = order === ORDERS[0] ? list : [...list].sort((a, b) => (order === ORDERS[1] ? a.far - b.far : b.far - a.far));
    sorted.forEach((o, i) => { o.mesh.renderOrder = i; });
    const glass = sorted.filter((o) => o.kind === 'glass');
    return v.panes.map(({ mesh }) => glass.findIndex((o) => o.mesh === mesh) + 1);
  }

  define('transparency-and-draw-order', {
    h: H,
    tip: 'Drag the line',
    hint: 'Drag the line across the turntable. Both sides show the same things, only drawn in another order. The numbers say which pane was drawn first. Then change the left side until it matches the right.',
    params: [
      { k: 'order', label: 'Order on the left', type: 'select', options: ORDERS, v: ORDERS[1] },
      { k: 'depth', label: 'Glass and steam write depth', type: 'bool', v: true },
      { k: 'cutout', label: 'Cut out the leaves', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, x: 380, grab: false }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.auto) S.x = 320 + Math.cos(S.t * 0.9 - 1.1) * 130;
      else if (I.mouse.down) S.x += (U.clamp(I.mouse.x, 24, 616) - S.x) * (1 - Math.exp(-22 * dt));
      S.grab = !I.auto && I.mouse.down;
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      const v = (view ||= build());
      v.turn.rotation.y = S.t * 0.42 + 2.2;
      for (const l of v.leaves) l.mesh.rotation.x = l.tilt + Math.sin(S.t * 1.7 + l.tilt * 9) * 0.04;
      v.scene.updateMatrixWorld(); v.cam.updateMatrixWorld();
      for (const { mesh, phase } of v.puffs) {
        const u = (S.t * 0.2 + phase) % 1;
        mesh.position.copy(v.spout).applyMatrix4(v.turn.matrixWorld);
        mesh.position.x += Math.sin(u * 5 + phase * 9) * 0.16 * u + u * 0.45; mesh.position.y += u * 1.5;
        mesh.scale.setScalar(0.35 + u * 1.05); mesh.quaternion.copy(v.cam.quaternion); mesh.material.opacity = Math.min(1, u * 8) * (1 - u) ** 0.7; mesh.updateMatrixWorld();
      }
      const x = Math.round(S.x);
      const side = (from, to, ...how) => {
        const rank = arrange(v, ...how);
        ctx.save(); ctx.beginPath(); ctx.rect(from, 0, to - from, H); ctx.clip();
        GL.render(ctx, v.scene, v.cam, 0, 0, U.W, H);
        v.panes.forEach(({ at, top }, i) => {
          const spot = GL.toScreen(v.p.copy(top).applyMatrix4(at.matrixWorld), v.cam, 0, 0, U.W, H);
          U.circle(ctx, spot[0], spot[1], 14, '#4a2c1c'); U.circle(ctx, spot[0], spot[1], 11.5, GLASS[i]);
          ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.font = U.font(15, 700); ctx.fillStyle = i === 1 ? '#4a2c1c' : '#fff'; ctx.fillText(rank[i], spot[0], spot[1] + 1);
        });
        ctx.restore();
      };
      side(0, x, P.order, P.depth, P.cutout);
      side(x, U.W, ORDERS[2], false, true);

      ctx.fillStyle = '#4a2c1c'; ctx.fillRect(x - 2, 0, 4, H);
      const r = S.grab ? 21 : 18; U.circle(ctx, x, H - 42, r, '#4a2c1c'); U.circle(ctx, x, H - 42, r - 3, '#fff8e8');
      ctx.fillStyle = '#4a2c1c'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 10, H - 42); ctx.lineTo(x + s * 4, H - 48); ctx.lineTo(x + s * 4, H - 36); ctx.fill(); }
      const same = P.order === ORDERS[2] && !P.depth;
      const sign = (label, at, align, color) => {
        ctx.font = U.font(15, 700); const w = ctx.measureText(label).width + 24, left = align === 'left' ? at : at - w;
        ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(left, 12, w, 28, 14); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, left + w / 2, 27);
      };
      sign(P.order, 12, 'left', same ? '#23805a' : '#c43a2c');
      sign('Far to near', U.W - 12, 'right', '#23805a');
    },
  });
})();
