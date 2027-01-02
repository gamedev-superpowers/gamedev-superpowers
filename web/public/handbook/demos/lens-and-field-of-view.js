// Lens and field of view. One dwarf king on a character screen, seen from arm's length and from further away. The camera steps
// back and the lens gets longer at the same time, so the face keeps its size and only the perspective changes.
// needs: easel
(() => {
  const { K, define, range, toggle, solid, spot, pair, grain, lerp } = window.Easel, { css, grad, radial } = K;
  const HEAD = 0.25; // metres from the chin to the top of the skull, which is 1 in the scene

  const KING = `
    vec2 map(vec3 p) {
      vec3 q = vec3(abs(p.x), p.yz); vec2 m;
      float face = blend(egg(p - vec3(0, 0.05, 0), vec3(0.40, 0.47, 0.42)), egg(p - vec3(0, -0.20, 0.07), vec3(0.34, 0.30, 0.33)), 0.16);
      face = blend(face, egg(q - vec3(0.19, -0.05, 0.31), vec3(0.14, 0.11, 0.12)), 0.10); // cheeks
      face = carve(face, ball(q - vec3(0.155, 0.075, 0.47), 0.105), 0.09); // sockets
      face = blend(face, rod(q, vec3(0.05, 0.17, 0.40), vec3(0.27, 0.16, 0.30), 0.045), 0.08); // brow bone
      face = blend(face, horn(p, vec3(0, 0.12, 0.40), vec3(0, -0.07, 0.56), 0.045, 0.085), 0.07); // nose
      face = blend(face, ball(q - vec3(0.075, -0.085, 0.49), 0.055), 0.05);
      float ear = egg(q - vec3(0.44, 0.0, -0.05), vec3(0.055, 0.14, 0.10)); ear = carve(ear, egg(q - vec3(0.50, 0.01, -0.01), vec3(0.03, 0.09, 0.06)), 0.03); face = blend(face, ear, 0.04);
      m = vec2(face, 1.0);
      float lid = ball(q - vec3(0.155, 0.065, 0.315), 0.092); m = near(m, vec2(max(lid, 0.085 - p.y + (q.x - 0.155) * 0.25), 1.0));
      m = near(m, vec2(ball(q - vec3(0.155, 0.065, 0.315), 0.085), 2.0));
      float hair = egg(p - vec3(0, 0.12, -0.10), vec3(0.45, 0.47, 0.45)); hair = max(hair, dot(p, normalize(vec3(0, -0.75, 1.0))) - 0.03);
      float strands = 0.010 * sin(atan(p.x, p.y + 0.3) * 60.0); m = near(m, vec2(hair + strands, 3.0));
      // beard: one large mass, two plaits, a moustache over them
      vec3 b = p - vec3(0, -0.47, 0.12); float wave = 0.016 * sin(p.x * 46.0 + sin(p.y * 9.0) * 1.6) + 0.008 * sin(p.x * 90.0);
      float beard = egg(b, vec3(0.37, 0.43, 0.31)); beard = blend(beard, egg(q - vec3(0.35, -0.20, 0.06), vec3(0.085, 0.27, 0.16)), 0.10); beard = max(beard, p.y + 0.15 - 0.45 * smoothstep(0.16, 0.38, q.x));
      beard = blend(beard, horn(p, vec3(0, -0.75, 0.22), vec3(0, -1.15, 0.20), 0.17, 0.05), 0.14);
      m = near(m, vec2(beard * 0.9 + wave, 3.0));
      float lip = horn(q, vec3(0.03, -0.17, 0.485), vec3(0.19, -0.25, 0.43), 0.062, 0.055); lip = blend(lip, horn(q, vec3(0.19, -0.25, 0.43), vec3(0.37, -0.20, 0.32), 0.055, 0.018), 0.05); m = near(m, vec2(lip + wave * 0.5, 4.0));
      float eb = horn(q, vec3(0.06, 0.185, 0.455), vec3(0.27, 0.235, 0.33), 0.042, 0.022); m = near(m, vec2(eb + 0.006 * sin(q.x * 90.0 + p.y * 40.0), 4.0));
      for (float k = 0.0; k < 2.0; k++) m = near(m, vec2(ring((p - vec3(0, -0.86 - k * 0.17, 0.22)).xzy, 0.125 - k * 0.035, 0.028), 5.0));
      // crown
      vec3 c = p - vec3(0, 0.36, -0.06); c.yz = rot(-0.16) * c.yz; float R = length(c.xz * vec2(1.0, 1.02)), a = atan(c.x, c.z), tooth = 0.16 * pow(abs(cos(a * 3.0)), 2.2);
      float crown = max(abs(R - 0.435) - 0.016, max(c.y - 0.09 - tooth, -c.y - 0.05)); m = near(m, vec2(crown * 0.7, 5.0)); m = near(m, vec2(ring(c.xzy + vec3(0, 0, 0.04), 0.44, 0.026), 5.0));
      float s = PI / 3.0; float w = mod(a + s * 0.5, s) - s * 0.5; vec3 g = vec3(sin(w) * R, c.y - 0.03, cos(w) * R - 0.452); m = near(m, vec2(egg(g, vec3(0.040, 0.052, 0.026)), 6.0));
      // mantle
      float cape = egg(q - vec3(0.42, -1.10, -0.10), vec3(0.62, 0.42, 0.46)); cape = blend(cape, egg(p - vec3(0, -1.25, -0.06), vec3(0.70, 0.50, 0.42)), 0.2); m = near(m, vec2(cape, 7.0));
      float fur = ring((p - vec3(0, -0.78, -0.06)).xzy * vec3(1.0, 1.05, 1.0), 0.53, 0.135); m = near(m, vec2(fur * 0.8 + 0.02 * sin(p.x * 31.0) * sin(p.y * 29.0 + 1.0) * sin(p.z * 33.0), 8.0));
      return m;
    }
    vec3 skin(float id, vec3 p, vec3 n) {
      vec3 q = vec3(abs(p.x), p.yz);
      if (id < 1.5) { vec3 c = hex(0xd79a76); c = mix(c, hex(0xc4614d), 0.62 * smoothstep(0.17, 0.02, length(p - vec3(0, -0.07, 0.55)))); c = mix(c, hex(0xcb7460), 0.5 * smoothstep(0.16, 0.03, length(q - vec3(0.24, -0.07, 0.36)))); return mix(c, hex(0x9a5c50), 0.5 * smoothstep(0.13, 0.08, length(q - vec3(0.155, 0.07, 0.38)))); }
      if (id < 2.5) { gloss = 0.7; float d = length(q.xy - vec2(0.150, 0.066)); return d < 0.024 ? vec3(0.03) : d < 0.050 ? hex(0x3b8f83) * (0.35 + 13.0 * d) : hex(0xf1e9dd); }
      if (id < 3.5) { gloss = 0.14; return mix(hex(0xa9481f), hex(0xd9762f), 0.5 + 0.5 * sin(p.x * 46.0 + p.y * 7.0)); }
      if (id < 4.5) { gloss = 0.14; return hex(0xc65d25); }
      if (id < 5.5) { gloss = 2.4; return hex(0xe0a83a); }
      if (id < 6.5) { gloss = 3.0; return hex(0x1f9f97); }
      if (id < 7.5) return hex(0x2b4a6d); return hex(0xe9e1d2);
    }`;

  // The throne hall behind him, built with the same camera: pillars 2 m apart on both sides, and a window at the end.
  function hall(c, view, w, h) {
    const at = (x, y, z) => spot([x / HEAD, (y - 1.35) / HEAD, z / HEAD], view, w, h), end = -15, wall = (a, b, t) => css(K.mix(a, b, t));
    const far = [0.50, 0.055, 245], dark = [0.24, 0.045, 262];
    c.fillStyle = css(dark); c.fillRect(0, 0, w, h);
    const box = [[-2.6, 0], [2.6, 0], [2.6, 4.6], [-2.6, 4.6]], back = box.map(([x, y]) => at(x, y, end)), front = box.map(([x, y]) => at(x, y, 0.1));
    K.poly(c, [front[0], front[1], back[1], back[0]], grad(c, 0, back[0][1], 0, h, [[0, css([0.52, 0.07, 60])], [1, css([0.27, 0.05, 40])]]));
    K.poly(c, [front[3], front[2], back[2], back[3]], css([0.20, 0.04, 265])); K.poly(c, back, css([0.56, 0.06, 235]));
    const a = at(-1.1, 0.8, end), b = at(1.1, 4.0, end); c.save(); c.fillStyle = css([0.95, 0.07, 95]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0], lerp(a[1], b[1], 0.65)); c.quadraticCurveTo(a[0], b[1], (a[0] + b[0]) / 2, b[1]); c.quadraticCurveTo(b[0], b[1], b[0], lerp(a[1], b[1], 0.65)); c.lineTo(b[0], a[1]); c.fill(); c.restore();
    for (let i = 1; i < 3; i++) K.line(c, lerp(a[0], b[0], i / 3), a[1], lerp(a[0], b[0], i / 3), b[1], css([0.5, 0.06, 235]), (b[0] - a[0]) * 0.03);
    c.fillStyle = radial(c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) * 2.6, [[0, css([0.95, 0.08, 90], 0.75)], [0.35, css([0.85, 0.08, 80], 0.28)], [1, css([0.8, 0.08, 80], 0)]]); c.fillRect(0, 0, w, h);
    for (let z = -14; z < -0.9; z += 2.1) {
      const t = (z + 14) / 13, r = 0.24;
      for (const s of [-1, 1]) {
        const x = s * 1.75, p = at(x - r, 0, z), q = at(x + r, 4.6, z), col = K.mix(far, dark, t ** 0.8), lit = K.mix([0.72, 0.07, 75], [0.42, 0.06, 50], t), W = q[0] - p[0];
        c.fillStyle = grad(c, p[0], 0, q[0], 0, s < 0 ? [[0, css(col)], [0.72, css(col)], [1, css(lit)]] : [[0, css(lit)], [0.28, css(col)], [1, css(col)]]); c.fillRect(p[0], q[1], W, p[1] - q[1]);
        const f = at(x, 2.35, z); c.fillStyle = css(K.mix(far, dark, t)); c.fillRect(p[0] - W * 0.15, p[1] - W * 0.5, W * 1.3, W * 0.5);
        if (z < -1.5) { const bw = W * 0.55; K.poly(c, [[f[0] - bw / 2, f[1] - W * 2], [f[0] + bw / 2, f[1] - W * 2], [f[0] + bw / 2, f[1] + W * 1.5], [f[0], f[1] + W * 1.95], [f[0] - bw / 2, f[1] + W * 1.5]], css(K.mix([0.6, 0.12, 25], [0.42, 0.13, 25], t))); }
      }
    }
    grain(c, w, h, 0.03);
  }

  define('lens-and-field-of-view', {
    hint: 'Compare the nose, the ears and the crown, then the pillars behind. The face has the same size in both pictures. Move the camera away and watch where the nose stops shouting.',
    h: 420, params: [range('d', 'Camera distance', 2.4, 0.35, 5, 0.05, ' m'), range('y', 'Turn the head', 0.22, -0.9, 0.9)],
    draw(c, P, H) {
      const views = [0.35, P.d], fov = (D) => Math.round((2 * Math.atan(((320 / 364) * 0.5) / (0.53 * (D / HEAD))) * 180) / Math.PI);
      pair(c, H, [
        { label: 'Close, with a wide lens', good: false, verdict: `35 cm away, field of view ${fov(0.35)}°`, caption: 'The nose is a third nearer than the ears, so it grows. The pillars run away.' },
        { label: 'Your distance, same size of face', good: P.d > 1.1, verdict: `${P.d < 1 ? `${Math.round(P.d * 100)} cm` : `${P.d.toFixed(1)} m`} away, field of view ${fov(P.d)}°`, caption: P.d < 0.7 ? 'Too close: the same mask as on the left.' : P.d > 3.5 ? 'Flat and calm. The hall has stacked up right behind him.' : 'The features have the sizes that you know from people.' },
      ], (g, w, top, base, i) => {
        const h = base - top, far = views[i] / HEAD, a = P.y, aim = [0, -0.13, 0];
        const view = { eye: [Math.sin(-a * 0.15) * far, -0.10, Math.cos(a * 0.15) * far], aim, focal: 0.53 * far, reach: 2.2, P: [a, 0, 0, 0], key: [0.75, 0.55, 0.62], keyTone: [2.7, 2.2, 1.65], sky: [0.20, 0.30, 0.50], ground: [0.28, 0.15, 0.10], rim: [0.5, 0.9, 1.4] };
        g.save(); g.translate(0, top); hall(g, view, w, h); solid(g, 'king', KING.replace('vec2 map(vec3 p) {', 'vec2 map(vec3 p) { p.xz = rot(P.x * smoothstep(-1.0, -0.45, p.y)) * p.xz;').replace('vec3 skin(float id, vec3 p, vec3 n) {', 'vec3 skin(float id, vec3 p, vec3 n) { p.xz = rot(P.x * smoothstep(-1.0, -0.45, p.y)) * p.xz;'), view, 0, 0, w, h); g.restore();
      });
    },
  });
})();
