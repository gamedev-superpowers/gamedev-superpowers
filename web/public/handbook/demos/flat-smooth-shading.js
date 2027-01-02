// Flat and smooth shading: three low-poly things a game would put on one table. Each wants something else, and one angle decides for all of them.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const VIEW = 276;
  function shapes() { // raw triangles, without normals
    const flask = R.turned([[0, 0], [0.3, 0.02], [0.43, 0.16], [0.47, 0.34], [0.43, 0.52], [0.3, 0.66], [0.15, 0.74], [0.13, 0.98], [0.19, 1.02], [0.19, 1.08], [0.0, 1.08]], 12), cork = R.turned([[0.11, 1.06], [0.13, 1.24], [0, 1.25]], 12);
    const gem = (r, h, tip, lean) => R.turned([[r * 0.75, -0.05], [r, h * 0.62], [0, h + tip]], 6, lean);
    const head = new T.BufferGeometry().copy(R.turned([[0, -0.44], [0.17, -0.44], [0.24, -0.37], [0.24, -0.2], [0.19, -0.14], [0.19, 0.14], [0.24, 0.2], [0.24, 0.37], [0.17, 0.44], [0, 0.44]], 8, Math.PI / 8)).rotateZ(Math.PI / 2);
    return { flask, cork, head, grip: R.turned([[0.055, -0.1], [0.055, 1.15], [0, 1.15]], 12), cap: R.turned([[0, -0.19], [0.085, -0.17], [0.085, -0.06], [0.05, -0.06]], 12), gems: [gem(0.2, 0.95, 0.12, 0.2), gem(0.13, 0.62, 0.12, 0.7), gem(0.11, 0.46, 0.1, 0)] };
  }
  const raw = T && shapes();
  function table(limit) {
    const g = new T.Group(), s = (geo) => R.smoothed(geo, limit), glass = R.stuff('#d3203f', { roughness: 0.12, metalness: 0.05, envMapIntensity: 1.6, emissive: '#5a0418', emissiveIntensity: 0.5 }), cork = R.stuff('#b98a56', { roughness: 0.9 }), iron = R.stuff('#a9b4c4', { roughness: 0.34, metalness: 0.9 }), wood = R.stuff('#7a4526', { roughness: 0.7 }), crystal = R.stuff('#3fc6d8', { roughness: 0.16, metalness: 0.1, emissive: '#0a5c7c', emissiveIntensity: 0.6, envMapIntensity: 1.5 });
    R.put(g, s(raw.flask), glass, -0.62, 0, 0.25); R.put(g, s(raw.cork), cork, -0.62, 0, 0.25);
    const rock = new T.Group(); rock.position.set(0.62, 0, -0.3); g.add(rock); R.put(rock, s(raw.gems[0]), crystal, 0, 0, 0, { turn: [0.05, 0, -0.1] }); R.put(rock, s(raw.gems[1]), crystal, -0.24, 0, 0.16, { turn: [0.3, 0, 0.45] }); R.put(rock, s(raw.gems[2]), crystal, 0.26, 0, 0.14, { turn: [0.25, 0, -0.55] });
    const hammer = new T.Group(); hammer.position.set(0.2, 0.24, 0.62); hammer.rotation.set(0, 0.42, 0); g.add(hammer); R.put(hammer, s(raw.head), iron, 0, 0, 0); R.put(hammer, s(raw.grip), wood, 0, 0, 0, { turn: [1.5, 0, 0.9] }); return g;
  }
  define('flat-smooth-shading', {
    h: 332, fidelity: 'live-gpu',
    hint: 'Both tables hold the same triangles. Slide the angle from 0 up: first everything has facets, then the flask turns round, and after that the iron and the crystal start to melt. “Only the outline” shows what shading never changes.',
    params: [{ k: 'angle', label: 'Smooth where faces turn less than', min: 0, max: 180, step: 1, v: 42, unit: '°' }, { k: 'other', label: 'On the left', type: 'select', options: ['Smooth everywhere', 'Flat everywhere'], v: 'Smooth everywhere' }, { k: 'outline', label: 'Only the outline', type: 'bool', v: false }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    dispose(S) { S.tables?.forEach((g) => g && R.free(g)); },
    draw(ctx, S, Q, _, h) {
      U.clear(ctx, h);
      const limits = [Q.other === 'Flat everywhere' ? 0 : 180, Q.angle], round = Q.angle >= 30, hard = Q.angle < 45;
      if (T && GL.ok()) {
        if (!S.set) { S.set = R.stage({ wall: '#4a2f3a', floor: '#6d4636', power: 3.6, from: [-3, 4.4, 2.6], reach: 2, glow: 0.6, top: '#d9b6a0', low: '#3a2026', panels: [[-5, 5, 3, 3, 4, 9, '#fff0da'], [6, 3, 3, 1.4, 5, 4, '#9ad4ff'], [0, 7, -4, 7, 2, 2.5, '#ffb98a']] }); S.cam = R.lens(27, [0, 1.75, 4.15], [0.02, 0.5, 0.1]); S.tables = []; S.had = []; S.flat = new T.MeshBasicMaterial({ color: '#f6d9b8' }); }
        limits.forEach((v, i) => { if (S.had[i] === v) return; S.had[i] = v; if (S.tables[i]) { S.set.scene.remove(S.tables[i]); R.free(S.tables[i]); } S.tables[i] = table(v); S.set.scene.add(S.tables[i]); });
      }
      const faults = [!round && 'the flask has facets', !hard && 'iron and crystal look soft'].filter(Boolean);
      U.pair(ctx, h, [
        { label: limits[0] ? 'smooth everywhere' : 'flat everywhere', good: false, verdict: limits[0] ? 'iron and crystal look soft' : 'the flask has facets', caption: limits[0] ? 'the light smears around every corner, as if the hammer were made of soap' : 'good for the crystal, wrong for blown glass' },
        { label: `smooth below ${Q.angle}°`, good: !faults.length, verdict: faults[0] || 'each keeps its own character', caption: 'the sides of the flask turn by 30°, those of the hammer by 45° and those of the crystal by 60°' },
      ], (c, w, top, _b, i) => {
        if (!S.set) { c.fillStyle = '#4a2f3a'; c.fillRect(0, top, w, VIEW); return; }
        S.tables.forEach((g, k) => { g.visible = k === i; g.rotation.y = Math.sin(S.t * 0.5) * 0.45; }); S.set.scene.overrideMaterial = null; S.set.scene.userData.ground.visible = !Q.outline;
        if (Q.outline) S.set.scene.overrideMaterial = S.flat;
        R.draw(c, S.set.scene, S.cam, 0, top, w, VIEW, { shadows: !Q.outline });
      });
    },
  });
})();
