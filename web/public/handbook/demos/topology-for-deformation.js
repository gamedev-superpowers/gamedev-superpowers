// Topology for deformation: an orc lifts a mug with two arms of the same shape. One has a single ring of edges at the elbow, the other has more.
// Every point follows two bones by its weights, as an engine does it, and the verdicts measure the volume that is left between biceps and forearm.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const VIEW = 290, AROUND = 18, HAND = 0.92;
  // The thickness of the arm along its length: shoulder, biceps, elbow, forearm, wrist.
  const SHAPE = [[-1.02, 0.31], [-0.78, 0.3], [-0.5, 0.262], [-0.2, 0.205], [0, 0.19], [0.18, 0.205], [0.4, 0.2], [0.65, 0.155], [0.92, 0.125]];
  const girth = (x) => { for (let k = 1; k < SHAPE.length; k++) { const [a, r] = SHAPE[k - 1], [b, s] = SHAPE[k]; if (x <= b) { const t = (x - a) / (b - a), u = t * t * (3 - 2 * t); return r + (s - r) * u; } } return 0.125; };
  // Rings along the arm. The blend from one bone to the other takes the same length in both arms; only the number of rings inside it differs.
  const BLEND = 0.24;
  function rings(loops) {
    const at = [-1.02, -0.78, -0.5, 0.4, 0.65, 0.92]; if (loops === 1) at.push(0); else for (let k = 0; k < loops; k++) at.push((k / (loops - 1) - 0.5) * BLEND);
    return at.sort((a, b) => a - b);
  }
  const weight = (x, loops) => (loops === 1 ? (x < -1e-6 ? 0 : x > 1e-6 ? 1 : 0.5) : U.clamp(x / BLEND + 0.5, 0, 1));
  // One point of the skin. The bones meet at the elbow and bend in the plane of the picture. A helper bone at the elbow turns by half the angle.
  function bent(x, y, angle, w, helper) {
    const turn = (a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], up = turn(0), low = turn(angle), half = turn(angle / 2), h = helper ? 1 - Math.abs(2 * w - 1) : 0, parts = [[up, Math.max(0, 1 - w - h / 2)], [half, h], [low, Math.max(0, w - h / 2)]];
    return parts.reduce((p, [q, k]) => [p[0] + q[0] * k, p[1] + q[1] * k], [0, 0]);
  }
  function arm(loops) {
    const at = rings(loops), index = [], m = AROUND; for (let j = 0; j < at.length - 1; j++) for (let k = 0; k < m; k++) { const a = j * m + k, b = j * m + ((k + 1) % m); index.push(a, a + m, b, b, a + m, b + m); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(at.length * m * 3), 3)); geo.setIndex(index);
    const lines = new T.BufferGeometry(), marks = new T.BufferGeometry(), ring = (j) => Array.from({ length: m }, (_, k) => [j * m + k, j * m + ((k + 1) % m)]).flat(), long = at.slice(1).flatMap((_, j) => Array.from({ length: m / 2 }, (__, k) => [j * m + k * 2, (j + 1) * m + k * 2]).flat());
    const inner = at.map((x, j) => (Math.abs(x) <= BLEND / 2 + 1e-6 ? j : -1)).filter((j) => j >= 0);
    lines.setIndex([...at.flatMap((_, j) => (inner.includes(j) ? [] : ring(j))), ...long]); marks.setIndex(inner.flatMap(ring)); for (const g of [lines, marks]) g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(at.length * m * 3), 3));
    return { at, geo, lines, marks, loops };
  }
  function pose(a, angle, helper) {
    const p = a.geo.attributes.position, q = a.lines.attributes.position, r = a.marks.attributes.position; 
    a.at.forEach((x, j) => {
      const w = weight(x, a.loops), R0 = girth(x);
      for (let k = 0; k < AROUND; k++) { const t = (k / AROUND) * Math.PI * 2, y = Math.sin(t) * R0, z = Math.cos(t) * R0, [px, py] = bent(x, y, angle, w, helper), i = j * AROUND + k, [lx, ly] = bent(x, y * 1.012, angle, w, helper); p.setXYZ(i, px, py, z); q.setXYZ(i, lx, ly, z * 1.012); r.setXYZ(i, lx, ly, z * 1.012); }
    });
    for (const v of [p, q, r]) v.needsUpdate = true; a.geo.computeVertexNormals(); return kept(a, p);
  }
  // Volume of the closed piece between the last ring of the biceps and the first of the forearm, as a sum of tetrahedra.
  function volume(a, at) {
    const from = a.at.indexOf(-0.5), to = a.at.indexOf(0.4), m = AROUND; let sum = 0;
    const tetra = (i, j, k) => { const [a1, a2, a3] = at(i), [b1, b2, b3] = at(j), [c1, c2, c3] = at(k); sum += (a1 * (b2 * c3 - b3 * c2) - a2 * (b1 * c3 - b3 * c1) + a3 * (b1 * c2 - b2 * c1)) / 6; };
    for (let j = from; j < to; j++) for (let k = 0; k < m; k++) { const s = j * m + k, e = j * m + ((k + 1) % m); tetra(s, s + m, e); tetra(e, s + m, e + m); }
    for (let k = 1; k < m - 1; k++) { tetra(from * m, from * m + k, from * m + k + 1); tetra(to * m, to * m + k + 1, to * m + k); } return Math.abs(sum);
  }
  function kept(a, p) { a.rest ||= volume(a, (i) => { const x = a.at[Math.floor(i / AROUND)], t = ((i % AROUND) / AROUND) * Math.PI * 2; return [x, Math.sin(t) * girth(x), Math.cos(t) * girth(x)]; }); return volume(a, (i) => [p.getX(i), p.getY(i), p.getZ(i)]) / a.rest; }
  function mug(to) {
    const g = new T.Group(), wood = R.stuff('#8a5530', { roughness: 0.7 }), iron = R.stuff('#8e9aa2', { roughness: 0.35, metalness: 0.9 }), skin = R.stuff('#6fa544', { roughness: 0.62 });
    R.put(g, R.turned([[0, -0.24], [0.17, -0.24], [0.18, 0.2], [0.15, 0.2], [0.14, 0.12], [0, 0.12]], 14), wood, 0.02, 0, 0.1); for (const y of [-0.16, 0.12]) R.put(g, R.turned([[0.181, y - 0.03], [0.19, y - 0.03], [0.19, y + 0.03], [0.181, y + 0.03]], 24), iron, 0.02, 0, 0.1);
    for (const [x, y, z, s] of [[0, 0.22, 0.1, 0.12], [0.1, 0.23, 0.12, 0.09], [-0.09, 0.23, 0.06, 0.09], [0.04, 0.28, 0.16, 0.08]]) R.put(g, new T.SphereGeometry(s, 14, 10), R.stuff('#fff3d8', { roughness: 0.9 }), x, y, z);
    R.put(g, R.slab(0.2, 0.3, 0.24, 0.07, 6), skin, -0.16, 0, -0.06); for (let k = 0; k < 4; k++) R.put(g, R.slab(0.24, 0.074, 0.1, 0.034, 4), skin, 0.0, 0.115 - k * 0.076, 0.27); R.put(g, R.slab(0.09, 0.2, 0.1, 0.04, 4), skin, -0.1, 0.1, 0.22, { turn: [0, 0, -0.5] });
    to.add(g); return g;
  }
  define('topology-for-deformation', {
    h: 28 + VIEW + 28, fidelity: 'live-gpu',
    hint: 'Watch the inside and the tip of each elbow while the arm bends. Then turn on the helper bone: the middle ring stops following both bones half and half, and the joint keeps its thickness.',
    params: [{ k: 'bend', label: 'Bend', min: 20, max: 140, step: 5, v: 120, unit: '°' }, { k: 'loops', label: 'Edge loops on the right', min: 2, max: 7, step: 1, v: 3 }, { k: 'helper', label: 'Helper bone at the elbow', type: 'bool', v: false }, { k: 'wire', label: 'Show the edges', type: 'bool', v: true }],
    init: () => ({ t: 1.2 }),
    update(S, dt) { S.t += dt; },
    dispose(S) { S.arms?.forEach((a) => { a.geo.dispose(); a.lines.dispose(); a.marks.dispose(); }); },
    draw(ctx, S, Q, _, h) {
      const angle = ((Q.bend * Math.PI) / 180) * (0.5 - 0.5 * Math.cos(Math.min(1, (S.t % 4.4) / 1.5) * Math.PI) * 1) * 1 - 0, back = U.clamp(((S.t % 4.4) - 3.1) / 1.1, 0, 1), now = S.t % 4.4 > 3.1 ? ((Q.bend * Math.PI) / 180) * (1 - back * back * (3 - 2 * back)) : angle;
      U.clear(ctx, h);
      if (T && GL.ok()) {
        if (!S.set) {
          S.set = R.stage({ wall: '#54303a', floor: null, power: 3.4, from: [-2.4, 3.6, 3.4], reach: 2, glow: 0.5, top: '#e0a77c', low: '#2e2338', panels: [[-5, 4, 4, 3, 4, 7, '#ffd9a8'], [6, 1, 3, 2, 6, 4, '#86b8ff'], [0, 7, -3, 6, 2, 2]] }); S.cam = R.lens(30, [0.2, 0.75, 4.25], [0.02, 0.3, 0]);
          S.skin = R.stuff('#7cb548', { roughness: 0.6 }); S.ink = new T.LineBasicMaterial({ color: '#28451f', transparent: true, opacity: 0.55 }); S.hot = new T.LineBasicMaterial({ color: C.yellow });
          const body = new T.Group(), hide = R.stuff('#6d3d27', { roughness: 0.75 }), iron = R.stuff('#9aa6ae', { roughness: 0.32, metalness: 0.9 }); S.set.scene.add(body); // the shoulder plate covers the end of the arm
          R.put(body, new T.SphereGeometry(0.43, 28, 18), iron, -1.13, 0.05, 0, { size: [0.86, 1, 1] }); R.put(body, new T.TorusGeometry(0.385, 0.045, 10, 40), hide, -0.94, 0.04, 0, { turn: [0, Math.PI / 2, 0] }); for (const [x, y, z] of [[-1.2, 0.36, 0.3], [-1.02, 0.25, 0.36], [-1.34, 0.2, 0.34]]) R.put(body, new T.ConeGeometry(0.06, 0.2, 10), R.stuff('#f0dcb0'), x, y, z, { turn: [0.9, 0, -0.1] });
          S.hand = new T.Group(); S.set.scene.add(S.hand); S.mug = mug(S.hand); R.put(S.hand, R.turned([[0.15, -0.14], [0.185, -0.14], [0.17, 0.14], [0.14, 0.14]], 24), hide, HAND - 0.13, 0, 0, { turn: [0, 0, -Math.PI / 2] }); S.mug.position.set(HAND + 0.2, 0, 0); S.arms = [];
        }
        [1, Q.loops].forEach((n, i) => { if (S.arms[i]?.loops === n) return; if (S.arms[i]) { S.set.scene.remove(S.arms[i].g); S.arms[i].geo.dispose(); } const a = (S.arms[i] = arm(n)); a.g = new T.Group(); const body = R.put(a.g, a.geo, S.skin); body.frustumCulled = false; a.wires = [new T.LineSegments(a.lines, S.ink), new T.LineSegments(a.marks, S.hot)]; a.wires.forEach((l) => { l.frustumCulled = false; a.g.add(l); }); S.set.scene.add(a.g); });
      }
      const share = S.arms ? S.arms.map((a) => Math.round(pose(a, now, Q.helper) * 100)) : [0, 0], full = S.arms ? S.arms.map((a) => { const v = pose(a, (Q.bend * Math.PI) / 180, Q.helper); pose(a, now, Q.helper); return Math.round(v * 100); }) : share;
      if (S.hand) { S.hand.rotation.z = now; S.mug.rotation.z = -now * 0.86; }
      U.pair(ctx, h, [
        { label: 'one loop at the elbow', good: false, verdict: `elbow keeps ${share[0]}% of its volume`, caption: 'forearm and upper arm run to one thin ring, and the whole joint tapers' },
        { label: `${Q.loops} loops at the elbow`, good: Q.loops > 2, verdict: `elbow keeps ${share[1]}%`, caption: Q.helper ? `with the helper bone it keeps ${full[1]}% at ${Q.bend}°` : 'the limb keeps its width up to the joint, and only the middle gets thin' },
      ], (c, w, top, _b, i) => {
        if (!S.set) { c.fillStyle = '#54303a'; c.fillRect(0, top, w, VIEW); return; }
        S.arms.forEach((a, k) => { a.g.visible = k === i; a.wires.forEach((l) => { l.visible = Q.wire; }); }); R.draw(c, S.set.scene, S.cam, 0, top, w, VIEW);
      });
    },
  });
})();
