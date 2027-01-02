// Beveled edges: an energy crate built twice from the same boxes, with sharp corners and with rounded ones, while one lamp passes over both.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const VIEW = 276, LENS = 30;
  function crate(r, strips) {
    const g = new T.Group(), paint = R.stuff('#d8772a', { roughness: 0.34, metalness: 0.25 }), dark = R.stuff('#4d6373', { roughness: 0.42, metalness: 0.3 }), steel = R.stuff('#c3ced2', { roughness: 0.3, metalness: 0.7 }), lamp = R.stuff('#0b2226', { emissive: '#3ff0d0', emissiveIntensity: 1.5, roughness: 0.3 });
    const box = (m, w, h, d, x, y, z, k = 1) => R.put(g, R.slab(w, h, d, r * k, strips), m, x, y, z);
    box(dark, 1.5, 0.86, 1.0, 0, 0.52, 0); box(paint, 1.56, 0.2, 1.06, 0, 1.0, 0);
    for (const x of [-0.68, 0.68]) for (const z of [-0.44, 0.44]) { box(paint, 0.24, 0.78, 0.24, x, 0.48, z); box(steel, 0.3, 0.1, 0.3, x, 0.05, z); }
    box(paint, 0.94, 0.16, 0.09, 0, 0.2, 0.51); box(steel, 0.56, 0.38, 0.08, 0, 0.56, 0.52); box(lamp, 0.4, 0.08, 0.05, 0, 0.62, 0.56, 0.5); for (const x of [-0.14, 0, 0.14]) box(dark, 0.09, 0.09, 0.05, x, 0.48, 0.565, 0.5);
    box(steel, 0.09, 0.08, 0.42, 0.8, 0.66, 0); for (const z of [-0.18, 0.18]) box(steel, 0.12, 0.08, 0.08, 0.76, 0.66, z);
    box(dark, 0.5, 0.07, 0.36, 0, 1.13, 0); box(steel, 0.34, 0.06, 0.07, 0, 1.19, 0, 0.8); for (const x of [-0.14, 0.14]) box(steel, 0.06, 0.08, 0.07, x, 1.16, 0, 0.8);
    return g;
  }
  define('beveled-edges', {
    h: 332, fidelity: 'live-gpu',
    hint: 'Same boxes, same lamp, same camera. Follow the thin bright lines on the right: each one is an edge that catches the lamp. Then move the camera away until the edge is thinner than a pixel, and the work is lost.',
    params: [{ k: 'width', label: 'Width of the edge', min: 2, max: 50, step: 2, v: 18, unit: ' mm' }, { k: 'strips', label: 'Strips across the edge', min: 2, max: 8, step: 2, v: 4 }, { k: 'far', label: 'Camera distance', min: 3.4, max: 14, step: 0.2, v: 4.2, unit: ' m' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    dispose(S) { S.crates?.forEach(R.free); },
    draw(ctx, S, Q, _, h) {
      U.clear(ctx, h);
      const px = ((Q.width * Math.PI) / 2000) * (VIEW / 2 / Math.tan((LENS / 2) * Math.PI / 180)) / Q.far * 0.9; // the arc of the edge, seen at about 45 degrees
      if (T && GL.ok()) {
        if (!S.set) { S.set = R.stage({ wall: '#1b2733', floor: '#2a3a46', power: 4.2, reach: 2, glow: 0.75, top: '#86a8c2', low: '#39332f', panels: [[-5, 5, 3, 1.2, 5, 11], [6, 4, 2, 0.8, 6, 5, '#8fc8ff'], [0, 8, -2, 7, 1, 4]] }); S.cam = R.lens(LENS, [0, 0, 1]); S.crates = [crate(0), null]; S.set.scene.add(S.crates[0]); }
        const key = `${Q.width}|${Q.strips}`; if (S.key !== key) { S.key = key; if (S.crates[1]) { S.set.scene.remove(S.crates[1]); R.free(S.crates[1]); } S.crates[1] = crate(Q.width / 1000, Q.strips); S.set.scene.add(S.crates[1]); }
        const a = Math.sin(S.t * 0.7) * 1.25, turn = -0.62 + Math.sin(S.t * 0.35) * 0.22; S.set.key.position.set(Math.sin(a) * 4.5 - 0.6, 4, Math.cos(a) * 3.6); S.cam.position.set(0, Q.far * 0.36, Q.far * 0.93); S.cam.lookAt(0, 0.56, 0); S.set.scene.fog.near = Q.far + 3; S.set.scene.fog.far = Q.far + 11; // the haze stays behind the crate
       
        S.tris = S.crates.map(R.triangles);
      }
      U.pair(ctx, h, [
        { label: 'sharp corners', good: false, verdict: `${(S.tris?.[0] ?? 0).toLocaleString('en-US')} triangles`, caption: 'one face ends and the next begins with no line between them, like folded card' },
        { label: `edges ${Q.width} mm wide`, good: px >= 1, verdict: `${(S.tris?.[1] ?? 0).toLocaleString('en-US')} triangles, edge ${px < 1 ? 'under 1' : `about ${Math.round(px)}`} px`, caption: px < 1 ? 'too thin to see from here: these triangles are wasted' : 'every corner has a strip that faces the lamp at some moment' },
      ], (c, w, top, _b, i) => {
        if (!S.set) { c.fillStyle = '#1b2733'; c.fillRect(0, top, w, VIEW); return; }
        S.crates.forEach((g, k) => { g.visible = k === i; g.rotation.y = -0.62 + Math.sin(S.t * 0.35) * 0.22; }); R.draw(c, S.set.scene, S.cam, 0, top, w, VIEW, { expose: 1.05 });
      });
    },
  });
})();
