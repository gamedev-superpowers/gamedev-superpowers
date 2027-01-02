// Ellipses. A ship's cannon is made of circles that share two axes. On the left one ellipse, the wheel, was drawn with its
// short side away from the axle. In space that is a wheel that has come loose, so the scene simply turns the wheel by that angle.
// needs: easel
(() => {
  const { K, define, range, toggle, solid, spot, pair, grain } = window.Easel, { css, grad } = K;
  const HUB = [0, 0.42, 0.50], R = 0.42;
  const CANNON = `
    uniform vec3 look;
    vec2 wheel(vec3 p, float loose) { // the axle lies along z
      vec3 a = look; float c = cos(loose), s = sin(loose); p = p * c + cross(a, p) * s + a * dot(a, p) * (1.0 - c);
      float r = length(p.xy), t = atan(p.y, p.x), step6 = PI / 4.0, w = mod(t + step6 * 0.5, step6) - step6 * 0.5; vec2 m = vec2(max(abs(r - 0.365) - 0.045, abs(p.z) - 0.050) - 0.004, 1.0);
      m = near(m, vec2(max(abs(r - 0.418) - 0.014, abs(p.z) - 0.056), 2.0)); m = near(m, vec2(brick(vec3(cos(w) * r - 0.21, sin(w) * r, p.z), vec3(0.14, 0.032, 0.028), 0.012), 1.0)); m = near(m, vec2(can(p, 0.085, 0.095, 0.015), 2.0)); return near(m, vec2(can(p, 0.115, 0.045, 0.012), 3.0));
    }
    vec2 map(vec3 p) {
      vec2 m = wheel(p - vec3(0, 0.42, 0.50), P.x); m = near(m, wheel(p - vec3(0, 0.42, -0.50), 0.0)); m = near(m, vec2(can(p - vec3(0, 0.42, 0), 0.52, 0.045, 0.01), 2.0));
      // barrel along x, raised a little
      vec3 b = p - vec3(0.10, 0.76, 0); b.xy = rot(0.20) * b.xy; vec3 q = b.zyx; float r = length(q.xy);
      float gun = max(r - mix(0.215, 0.145, smoothstep(-0.7, 0.85, q.z)), abs(q.z - 0.06) - 0.80) - 0.01; gun = blend(gun, ring(q - vec3(0, 0, 0.84), 0.140, 0.045), 0.04); gun = blend(gun, egg(q - vec3(0, 0, -0.74), vec3(0.215, 0.215, 0.13)), 0.03); gun = blend(gun, ball(q - vec3(0, 0, -0.93), 0.07), 0.05);
      gun = min(gun, ring(q - vec3(0, 0, -0.66), 0.212, 0.028)); gun = min(gun, ring(q - vec3(0, 0, -0.22), 0.196, 0.024)); gun = min(gun, ring(q - vec3(0, 0, 0.26), 0.178, 0.022)); gun = max(gun, -max(r - 0.085, 0.3 - q.z)); m = near(m, vec2(gun, 3.0));
      // carriage
      vec3 s = vec3(p.xy, abs(p.z)); vec3 cheek = s - vec3(-0.18, 0.50, 0.255); float side = brick(cheek, vec3(0.56, 0.17, 0.045), 0.02); side = max(side, dot(cheek - vec3(-0.20, 0.17, 0.0), normalize(vec3(-0.45, 1.0, 0)))); m = near(m, vec2(side, 4.0)); m = near(m, vec2(horn(s, vec3(-0.55, 0.42, 0.19), vec3(-1.10, 0.06, 0.10), 0.075, 0.06), 4.0));
      for (float i = 0.0; i < 3.0; i++) m = near(m, vec2(ball(s - vec3(0.10 - i * 0.28, 0.55 - i * 0.09, 0.305), 0.026), 2.0));
      // shot, piled up
      vec3 k = p - vec3(0.98, 0.0, 0.62); m = near(m, vec2(ball(k - vec3(-0.13, 0.13, 0.0), 0.13), 5.0)); m = near(m, vec2(ball(k - vec3(0.13, 0.13, 0.02), 0.13), 5.0)); m = near(m, vec2(ball(k - vec3(0.0, 0.13, -0.22), 0.13), 5.0)); m = near(m, vec2(ball(k - vec3(0.0, 0.335, -0.07), 0.13), 5.0));
      return near(m, vec2(max(p.y + 0.0, length(p.xz) - 2.3), 6.0));
    }
    vec3 skin(float id, vec3 p, vec3 n) {
      if (id < 1.5) return hex(0xd23c33); if (id < 2.5) { gloss = 1.0; return hex(0x39404c); } if (id < 3.5) { gloss = 2.6; return hex(0xd79a3c); } if (id < 4.5) return hex(0x96593a) * (0.9 + 0.15 * sin(p.x * 30.0 + sin(p.y * 24.0))); if (id < 5.5) { gloss = 1.5; return hex(0x2a303c); }
      float plank = fract(p.z * 3.2), id2 = floor(p.z * 3.2); return hex(0xd9b98a) * (0.90 + 0.10 * hash(vec2(id2, 3.0))) * mix(0.55, 1.0, smoothstep(0.0, 0.05, plank) * smoothstep(1.0, 0.95, plank)) * (0.95 + 0.05 * sin(p.x * 9.0 + id2 * 5.0 + sin(p.x * 31.0)));
    }`;
  function sea(c, w, h, y) {
    c.fillStyle = grad(c, 0, 0, 0, y, [[0, css([0.70, 0.09, 232])], [1, css([0.93, 0.04, 200])]]); c.fillRect(0, 0, w, y);
    for (const [x, t, r] of [[70, 46, 30], [110, 40, 38], [150, 50, 26], [262, 92, 20], [290, 88, 26]]) K.circle(c, x, y - t, r, css([0.985, 0.012, 200])); c.fillStyle = grad(c, 0, y - 60, 0, y, [[0, css([0.93, 0.04, 200], 0)], [1, css([0.93, 0.04, 200])]]); c.fillRect(0, y - 60, w, 60);
    c.fillStyle = grad(c, 0, y, 0, h, [[0, css([0.60, 0.09, 222])], [1, css([0.42, 0.09, 232])]]); c.fillRect(0, y, w, h - y); const g = K.rng(4); for (let i = 0; i < 40; i++) { const Y = y + 3 + g() * 50; c.fillStyle = css([0.85, 0.05, 210], 0.5); c.fillRect(g() * w, Y, 6 + g() * 20, 1.2); }
  }
  const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a));
  const spin = (p, a, t) => { const c = Math.cos(t), s = Math.sin(t), x = cross(a, p), d = p.reduce((q, v, i) => q + v * a[i], 0); return p.map((v, i) => v * c + x[i] * s + a[i] * d * (1 - c)); };

  define('ellipses', {
    hint: 'Look at the red wheel in front. The rim is a good ellipse on both sides, but on the left its short side does not follow the axle. Find the smallest angle at which you still see that something is broken.',
    h: 420, params: [range('e', 'Ellipse turned away from the axle', 22, 0, 45, 1, '°'), range('y', 'Walk around it', 0.62, 0.15, 1.2), toggle('l', 'Show axle and ellipse', true)],
    draw(c, P, H) {
      const far = 5, view = (loose) => { const eye = [0.15 + Math.sin(-P.y + 0.85) * far * 0.0 + Math.sin(0.95 - P.y) * far, 1.9, Math.cos(0.95 - P.y) * far], aim = [0.06, 0.55, 0]; return { eye, aim, look: unit(sub(HUB, eye)), focal: 2.15, reach: 3, P: [loose, 0, 0, 0], key: [-0.5, 0.9, 0.75], keyTone: [2.6, 2.3, 1.9], sky: [0.36, 0.48, 0.66], ground: [0.36, 0.28, 0.20], rim: [0.6, 0.8, 1.0] }; };
      pair(c, H, [
        { label: 'Short side off the axle', good: P.e < 3, verdict: P.e < 3 ? 'The two pictures are the same now' : `${P.e}° off: the wheel falls off`, caption: 'The cyan line is the axle. The yellow cross is the long and the short side of the rim.' },
        { label: 'Short side along the axle', good: true, verdict: '0° off: the wheel turns', caption: 'The short side lies on the axle, so the wheel sits square on it.' },
      ], (g, w, top, base, i) => {
        const h = base - top, loose = i ? 0 : (P.e * Math.PI) / 180, v = view(loose), edge = spot([0, 0, 0], { ...v, eye: [v.eye[0], v.eye[1], v.eye[2]] }, w, h)[1]; g.save(); g.translate(0, top); sea(g, w, h, Math.min(h * 0.45, edge - 60)); solid(g, 'cannon', CANNON, v, 0, 0, w, h);
        if (P.l) {
          const a = spot([0, 0.42, 0.44], v, w, h), b = spot([0, 0.42, 1.25], v, w, h), rim = Array.from({ length: 72 }, (_, k) => { const q = (k / 72) * 6.2832, p = spin([Math.cos(q) * R, Math.sin(q) * R, 0], v.look, -loose); return spot(p.map((t, j) => t + HUB[j]), v, w, h); });
          const o = [0, 1].map((j) => rim.reduce((s, p) => s + p[j], 0) / rim.length), long = rim.reduce((m, p) => (Math.hypot(p[0] - o[0], p[1] - o[1]) > Math.hypot(m[0] - o[0], m[1] - o[1]) ? p : m)), short = rim.reduce((m, p) => (Math.hypot(p[0] - o[0], p[1] - o[1]) < Math.hypot(m[0] - o[0], m[1] - o[1]) ? p : m));
          K.poly(g, rim, null, '#2a1a10', 4); K.poly(g, rim, null, '#ffe14a', 2.2); for (const q of [long, short]) { const k = q === short ? 1.5 : 1; K.line(g, o[0] - (q[0] - o[0]) * k, o[1] - (q[1] - o[1]) * k, o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k, '#ffe14a', 2.2); }
          K.line(g, a[0], a[1], b[0], b[1], '#10202a', 6); K.line(g, a[0], a[1], b[0], b[1], '#5ff0ff', 3.2);
        }
        grain(g, w, h, 0.02); g.restore();
      });
    },
  });
})();
