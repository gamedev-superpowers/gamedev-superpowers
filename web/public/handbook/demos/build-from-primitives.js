// Building from simple solids. A toy biplane, as boxes, cylinders, balls and a cone, and the finished model made from exactly those.
// needs: easel
(() => {
  const { K, define, range, select, solid, pair, grain } = window.Easel, { css, grad } = K;
  // P.x = turn, P.y = 1 when finished, P.z = tilt. The nose points to +x.
  const PLANE = `
    vec3 pose(vec3 p) { p.xz = rot(P.x) * p.xz; p.xy = rot(-0.10) * p.xy; return p; }
    vec2 map(vec3 w) {
      vec3 p = pose(w), q = vec3(p.xy, abs(p.z)); vec2 m; float done = P.y;
      // body: a cylinder and a long cone behind it
      float nose = can((p - vec3(0.38, 0, 0)).zyx, 0.40, 0.25, 0.02), t = clamp((0.0 - p.x) / 1.15, 0.0, 1.0), tail = max(length(p.yz) - mix(0.25, 0.07, t), abs(p.x + 0.57) - 0.57) * 0.95;
      float body = done > 0.5 ? blend(nose, tail, 0.10) : min(nose, tail); m = vec2(body, 1.0); if (done < 0.5 && tail < nose) m.y = 4.0;
      float cowl = can((p - vec3(0.70, 0, 0)).zyx, 0.10, 0.275, 0.03); if (done > 0.5) m = near(m, vec2(cowl, 6.0));
      m = near(m, vec2(ball(p - vec3(0.86, 0, 0), 0.10), 3.0)); // spinner
      // wings: two boxes
      float round1 = done > 0.5 ? 0.030 : 0.006; vec3 up = p - vec3(0.34, 0.46, 0), low = p - vec3(0.20, -0.16, 0);
      float wing = brick(up, vec3(0.21, 0.032, 1.16), round1), under = brick(low, vec3(0.20, 0.030, 1.02), round1);
      if (done > 0.5) { wing = max(wing, length(max(vec2(abs(up.x), abs(up.z)) - vec2(0.02, 0.98), 0.0)) - 0.19); under = max(under, length(max(vec2(abs(low.x), abs(low.z)) - vec2(0.01, 0.84), 0.0)) - 0.19); }
      m = near(m, vec2(wing, 2.0)); m = near(m, vec2(under, 2.0));
      // struts
      float strut = min(rod(q, vec3(0.44, 0.45, 0.80), vec3(0.30, -0.15, 0.80), 0.020), rod(q, vec3(0.24, 0.45, 0.80), vec3(0.10, -0.15, 0.80), 0.020)); strut = min(strut, rod(q, vec3(0.42, 0.45, 0.20), vec3(0.40, 0.18, 0.13), 0.020)); m = near(m, vec2(strut, 7.0));
      // tail: boxes
      float fin = brick(p - vec3(-1.02, 0.20, 0), vec3(0.15, 0.20, 0.022), round1 * 0.7), plane = brick(p - vec3(-1.02, 0.03, 0), vec3(0.14, 0.020, 0.40), round1 * 0.7); if (done > 0.5) fin = max(fin, length(max(abs(p.xy - vec2(-1.02, 0.18)) - vec2(0.02, 0.09), 0.0)) - 0.13); m = near(m, vec2(min(fin, plane), 2.0));
      // wheels: cylinders
      m = near(m, vec2(can(q - vec3(0.42, -0.52, 0.30), 0.045, 0.145, done > 0.5 ? 0.035 : 0.004), 5.0)); m = near(m, vec2(rod(q, vec3(0.38, -0.20, 0.14), vec3(0.42, -0.50, 0.28), 0.022), 7.0)); if (done > 0.5) m = near(m, vec2(can(q - vec3(0.42, -0.52, 0.345), 0.012, 0.075, 0.008), 6.0));
      // pilot: a ball in a hole
      if (done > 0.5) m.x = max(m.x, m.y < 1.5 ? -ball(p - vec3(-0.12, 0.27, 0), 0.17) : -1.0);
      m = near(m, vec2(ball(p - vec3(-0.12, 0.34, 0), 0.130), 3.5)); if (done > 0.5) { m = near(m, vec2(ring((p - vec3(-0.015, 0.36, 0)).zyx * vec3(1, 1, 1) - vec3(0, 0, 0), 0.0, 0.0) + 1.0, 8.0)); vec3 g = p - vec3(-0.025, 0.355, 0); g.z = abs(g.z) - 0.05; m = near(m, vec2(can(g.zyx, 0.020, 0.044, 0.01), 8.0)); m = near(m, vec2(horn(p, vec3(-0.20, 0.25, 0.02), vec3(-0.52, 0.34 + 0.02 * sin(p.x * 20.0), 0.10), 0.055, 0.035), 9.0)); m = near(m, vec2(brick(p - vec3(0.06, 0.30, 0), vec3(0.012, 0.085, 0.13), 0.01), 10.0)); }
      // propeller
      vec3 b = p - vec3(0.84, 0, 0); b.yz = rot(0.65) * b.yz; m = near(m, vec2(done > 0.5 ? egg(b, vec3(0.022, 0.40, 0.060)) : brick(b, vec3(0.018, 0.38, 0.045), 0.004), 7.0));
      return m;
    }
    vec3 skin(float id, vec3 w, vec3 n) {
      vec3 p = pose(w);
      if (P.y < 0.5) { gloss = 0.15; return id < 1.5 || (id > 4.5 && id < 5.5) ? hex(0x5aa9d6) : id < 2.5 ? hex(0xe8b04a) : id < 3.8 ? hex(0xe56a54) : id < 4.5 ? hex(0x62b98a) : hex(0xb7b2a6); }
      gloss = 0.9; if (id < 1.5) { float s = abs(p.x + 0.62); return s < 0.07 ? hex(0xf7ecd2) : hex(0xe0473a); }
      if (id < 2.5) { float z = abs(p.z); vec2 k = vec2(p.x - (p.y > 0.2 ? 0.34 : 0.20), z - 0.78); float r = length(k); if (p.x > -0.5 && abs(n.y) > 0.6) { if (r < 0.055) return hex(0xe0473a); if (r < 0.105) return hex(0xf7ecd2); if (r < 0.155) return hex(0x244f78); } if (p.x < -0.5) return p.x < -1.07 ? hex(0x244f78) : hex(0xf0c04a); return hex(0xf0c04a) * (0.93 + 0.07 * smoothstep(0.02, 0.05, abs(fract(z * 7.0) - 0.5))); }
      if (id < 3.2) { gloss = 2.0; return hex(0xf7ecd2); } if (id < 3.8) { return p.y < 0.345 && p.x > -0.08 ? hex(0xe0a07a) : hex(0x6a3f2a); }
      if (id < 5.5) return hex(0x2b2b31); if (id < 6.5) { gloss = 2.0; return hex(0xd5d8d8); } if (id < 7.5) return hex(0x8a5632); if (id < 8.5) { gloss = 3.0; return hex(0x28404a); } if (id < 9.5) return hex(0xf4f0e4); gloss = 3.0; return hex(0xbfe3ea);
    }`;
  function clouds(c, w, h, seed) {
    c.fillStyle = grad(c, 0, 0, 0, h, [[0, css([0.46, 0.10, 235])], [1, css([0.78, 0.07, 205])]]); c.fillRect(0, 0, w, h); const g = K.rng(seed);
    for (const [Y, L, n, r] of [[0.66, 0.80, 7, 24], [0.84, 0.86, 9, 32], [1.02, 0.93, 11, 44]]) { c.fillStyle = css([L, 0.04, 205]); for (let i = 0; i <= n; i++) { c.beginPath(); c.arc((i / n) * w + (g() - 0.5) * 30, h * Y + (g() - 0.3) * 18, r * (0.7 + g() * 0.6), 0, 7); c.fill(); } c.fillRect(0, h * Y + 8, w, h); }
    grain(c, w, h, 0.02);
  }
  define('build-from-primitives', {
    hint: 'Turn the plane. The left side has nothing but boxes, cylinders, balls and a cone, and you could draw each of them from any side. Every detail on the right sits on one of them.',
    h: 400, params: [range('y', 'Turn', 0.75, -3.1, 3.1), range('p', 'Look from above', 0.42, -0.5, 1.3)],
    draw(c, P, H) {
      const far = 6, view = (done) => ({ eye: [0, Math.sin(P.p) * far, Math.cos(P.p) * far], aim: [0, 0.02, 0], focal: 2.05, reach: 2.2, P: [P.y, done, 0, 0], key: [-0.45, 0.9, 0.55], keyTone: [2.0, 1.8, 1.5], sky: [0.26, 0.36, 0.48], ground: [0.26, 0.32, 0.36], rim: [0.8, 0.9, 1.0] });
      pair(c, H, [
        { label: 'Solids first', verdict: 'Blue cylinders, yellow boxes, red balls, a green cone', caption: 'Size, place and angle are all decided here.' },
        { label: 'Then the details', good: true, verdict: 'Rounded edges, paint, a pilot', caption: 'Nothing big has moved. The light falls on each part as it did on the solid.' },
      ], (g, w, top, base, i) => { const h = base - top; g.save(); g.translate(0, top); clouds(g, w, h, 8); solid(g, 'biplane', PLANE, view(i), 0, 0, w, h); g.restore(); });
    },
  });
})();
