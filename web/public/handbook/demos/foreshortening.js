// Foreshortening. A masked wrestler throws a punch on a poster. The same pose twice: with every part at the same scale, and
// with the near end as large as it is from where the viewer stands.
// needs: easel
(() => {
  const { K, define, range, toggle, solid, spot, pair } = window.Easel, { css, radial } = K;
  const REACH = [0.34, 0.66, 0.94]; // from the shoulder to the elbow, the wrist and the knuckles, in units of about 75 cm
  const SHOULDER = [0.40, 0.18, 0.02];
  // P.x = how far the arm has turned from the side to the viewer
  const WRESTLER = `
    vec3 arm(vec3 p) { p -= vec3(0.40, 0.18, 0.02); p.xz = rot(-P.x) * p.xz; p.yx = rot(-0.05) * p.yx; return p; } // the arm lies along x
    vec2 map(vec3 p) {
      vec3 q = vec3(sqrt(p.x * p.x + 0.0009), p.yz), a = arm(p); vec2 m;
      // chest and belly
      float body = blend(egg(p - vec3(0, 0.02, 0), vec3(0.36, 0.30, 0.23)), egg(p - vec3(0, -0.42, 0), vec3(0.28, 0.36, 0.21)), 0.16);
      body = blend(body, egg(q - vec3(0.15, 0.03, 0.14), vec3(0.19, 0.14, 0.12)), 0.05); body = blend(body, horn(q, vec3(0.05, 0.24, -0.03), vec3(0.33, 0.20, -0.02), 0.13, 0.12), 0.10); body = blend(body, rod(p, vec3(0, 0.22, 0.0), vec3(0, 0.36, 0.03), 0.125), 0.08);
      // the other arm, bent in front of the ribs
      float guard = horn(p, vec3(-0.44, 0.15, 0.0), vec3(-0.56, -0.24, 0.10), 0.155, 0.105); guard = blend(guard, horn(p, vec3(-0.56, -0.24, 0.10), vec3(-0.38, -0.06, 0.40), 0.115, 0.07), 0.05); body = blend(body, guard, 0.07);
      float here = blend(ball(a - vec3(0.02, 0.01, 0), 0.175), horn(a, vec3(0.05, 0, 0), vec3(0.34, 0, 0), 0.135, 0.095), 0.10); here = blend(here, egg(a - vec3(0.19, 0.055, 0.01), vec3(0.14, 0.085, 0.10)), 0.05); // upper arm
      here = blend(here, horn(a, vec3(0.34, 0, 0), vec3(0.66, 0, 0), 0.105, 0.066), 0.04); here = blend(here, egg(a - vec3(0.45, 0.0, 0.02), vec3(0.14, 0.108, 0.105)), 0.04);
      body = blend(body, here, 0.07); m = vec2(body, 1.0);
      m = near(m, vec2(horn(a, vec3(0.53, 0, 0), vec3(0.69, 0, 0), 0.092, 0.084) + 0.004 * sin(a.x * 150.0), 2.0)); // tape
      // fist: palm, four fingers folded over the front, thumb across
      vec3 f = a - vec3(0.83, 0.0, 0); float fist = brick(f - vec3(-0.015, 0, 0), vec3(0.105, 0.105, 0.085), 0.055);
      for (float i = 0.0; i < 4.0; i++) { float y = 0.088 - i * 0.058; fist = blend(fist, rod(f, vec3(0.085, y, 0.055), vec3(0.095, y * 0.95, -0.060), 0.036), 0.014); }
      fist = blend(fist, horn(f, vec3(-0.05, 0.06, 0.10), vec3(0.085, -0.02, 0.105), 0.040, 0.032), 0.02); m = near(m, vec2(fist, 3.0));
      vec3 g = p - vec3(-0.38, -0.02, 0.47); g.yz = rot(0.5) * g.yz; float other = brick(g, vec3(0.088, 0.095, 0.09), 0.055); for (float i = 0.0; i < 4.0; i++) { float x = 0.072 - i * 0.048; other = blend(other, rod(g, vec3(x, 0.05, 0.075), vec3(x, -0.05, 0.085), 0.030), 0.012); } m = near(m, vec2(other, 3.0));
      m = near(m, vec2(horn(p, vec3(-0.53, -0.20, 0.15), vec3(-0.42, -0.10, 0.34), 0.100, 0.082) + 0.004 * sin((p.x + p.z) * 130.0), 2.0));
      // mask
      vec3 h = p - vec3(0.0, 0.60, 0.07); h.xz = rot(0.24) * h.xz; vec3 k = vec3(abs(h.x), h.yz); float head = blend(egg(h, vec3(0.185, 0.225, 0.20)), egg(h - vec3(0, -0.11, 0.05), vec3(0.135, 0.125, 0.14)), 0.08);
      head = blend(head, horn(h, vec3(0, 0.03, 0.19), vec3(0, -0.035, 0.235), 0.026, 0.038), 0.04); head = carve(head, egg(k - vec3(0.078, 0.035, 0.205), vec3(0.058, 0.036, 0.06)), 0.02); head = carve(head, egg(h - vec3(0, -0.115, 0.20), vec3(0.068, 0.026, 0.07)), 0.015); m = near(m, vec2(head, 4.0));
      m = near(m, vec2(ball(k - vec3(0.072, 0.033, 0.135), 0.052), 5.0)); m = near(m, vec2(egg(h - vec3(0, -0.115, 0.135), vec3(0.06, 0.03, 0.03)), 7.0));
      m = near(m, vec2(max(horn(k, vec3(0.10, 0.15, 0.0), vec3(0.17, 0.33, -0.02), 0.065, 0.012), -1.0), 6.0)); // horns of the mask
      // belt
      vec3 b = p - vec3(0, -0.70, 0); m = near(m, vec2(max(egg(p - vec3(0, -0.42, 0), vec3(0.30, 0.38, 0.23)), abs(b.y) - 0.085), 8.0)); m = near(m, vec2(can(b - vec3(0, 0, 0.18), 0.05, 0.12, 0.015), 6.0));
      return m;
    }
    vec3 skin(float id, vec3 p, vec3 n) {
      if (id < 1.5) { vec3 a = arm(p); return mix(hex(0xb9734a), hex(0xd58a5c), smoothstep(-0.3, 0.6, n.y)); }
      if (id < 2.5) return hex(0xf3ead6); if (id < 3.5) { gloss = 1.0; return hex(0xe23b3f); }
      if (id < 4.5) { gloss = 0.9; vec3 h = p - vec3(0.0, 0.60, 0.07); h.xz = rot(0.24) * h.xz; vec2 k = vec2(abs(h.x), h.y); float eye = length((k - vec2(0.088, 0.045)) * vec2(0.8, 1.25) + vec2(0, -0.14) * k.x), mouth = length((k - vec2(0, -0.115)) * vec2(0.8, 1.3));
        if (h.z > 0.0 && (eye < 0.078 || mouth < 0.078)) return hex(0xffcf3a); if (k.x < 0.026 && h.y > 0.03) return hex(0xffcf3a); return hex(0x13808f); }
      if (id < 5.5) { gloss = 2.0; vec3 h = p - vec3(0.0, 0.60, 0.07); h.xz = rot(0.24) * h.xz; float d = length(vec2(abs(h.x), h.y) - vec2(0.070, 0.035)); return d < 0.017 ? vec3(0.04) : hex(0xfaf3e6); }
      if (id < 6.5) { gloss = 1.6; return hex(0xffc43a); } if (id < 7.5) return hex(0x5b1420); return hex(0x8f1f35);
    }`;

  // Rays and printed dots, all centred behind the fist, so that the poster pushes the same way as the punch.
  function burst(c, x, y, w, h) {
    c.fillStyle = css([0.84, 0.15, 84]); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832 + 0.1, b = a + 0.19; K.poly(c, [[x, y], [x + Math.cos(a) * 900, y + Math.sin(a) * 900], [x + Math.cos(b) * 900, y + Math.sin(b) * 900]], css([0.76, 0.17, 62])); }
    c.fillStyle = radial(c, x, y, 190, [[0, css([0.97, 0.08, 98])], [0.35, css([0.94, 0.12, 95], 0.7)], [1, css([0.9, 0.14, 90], 0)]]); c.fillRect(0, 0, w, h);
    c.fillStyle = css([0.62, 0.2, 38]); for (let j = 0; j * 9 < h; j++) for (let i = 0; i * 9 < w; i++) { const X = i * 9 + (j % 2) * 4.5, Y = j * 9, r = K.clamp((Math.hypot(X - x, Y - y) - 130) / 90) * 3.3; if (r > 0.3) { c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); } }
  }

  define('foreshortening', {
    hint: 'Both wrestlers hold the same pose. Turn the arm toward you and compare the two fists. Then show the rings: on the right they grow and cover each other, and that alone says "coming at you".',
    h: 420, params: [range('a', 'Turn the arm toward you', 78, 65, 90, 1, '°'), range('d', 'Viewer stands', 1.5, 1.2, 5, 0.1, ' m away'), toggle('r', 'Show the arm as a stack of rings')],
    draw(c, P, H) {
      const turn = (P.a * Math.PI) / 180, unit = 0.75, far = P.d / unit;
      const view = (flat) => ({ eye: [0.46, 0.20, far], aim: [0.17, 0.05, 0], focal: 0.52 * far, flatView: flat, reach: 1.7, P: [turn, 0, 0, 0], key: [-0.55, 0.85, 0.75], keyTone: [2.7, 2.4, 2.0], sky: [0.30, 0.42, 0.62], ground: [0.55, 0.24, 0.10], rim: [1.3, 0.8, 0.35] });
      const at = (s) => [SHOULDER[0] + Math.cos(turn) * s, SHOULDER[1] - 0.05 * s, SHOULDER[2] + Math.sin(turn) * s];
      const times = (() => { const v = view(0), a = spot(at(REACH[2]), v, 320, 364)[2], b = spot(SHOULDER, v, 320, 364)[2]; return b / a; })();
      pair(c, H, [
        { label: 'Every part at one scale', good: false, verdict: 'Fist and shoulder: same scale', caption: 'The arm got shorter, and that is all. It reads as a stump.' },
        { label: 'Near end bigger', good: true, verdict: `Fist ${times.toFixed(1)} times the scale of the shoulder`, caption: times < 1.25 ? 'From this far away the two pictures become the same. Come closer, or turn the arm.' : 'The fist is large, and it covers the forearm behind it.' },
      ], (g, w, top, base, i) => {
        const h = base - top, v = view(i ? 0 : 1), f = spot(at(0.85), v, w, h); g.save(); g.translate(0, top); burst(g, f[0], f[1], w, h); solid(g, 'wrestler', WRESTLER, v, 0, 0, w, h);
        if (P.r) [[0.02, 0.17], [0.19, 0.14], [0.34, 0.11], [0.48, 0.11], [0.64, 0.085], [0.74, 0.11], [0.92, 0.12]].forEach(([s, r]) => {
          const ring = Array.from({ length: 33 }, (_, k) => { const q = (k / 32) * 6.2832, o = at(s); return spot([o[0] - Math.sin(turn) * Math.cos(q) * r, o[1] + Math.sin(q) * r, o[2] + Math.cos(turn) * Math.cos(q) * r], v, w, h); });
          K.poly(g, ring, 'rgba(255,255,255,.10)', '#1b1420', 4); K.poly(g, ring, null, '#ffffff', 2);
        });
        g.restore();
      });
    },
  });
})();
