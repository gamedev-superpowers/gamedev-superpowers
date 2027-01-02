// needs: traced
// An ogre under two lamps that give the same amount of light from the same direction. Only their size differs, and that decides
// how sharp every shadow edge is and how much of his skin you see. The disc in the corner is the lamp as he sees it.
(() => {
  const { U, Traced, define } = window.Demo;
  const { C } = U, { light } = Traced;
  const H = 430, AZ = -50, EL = 42;

  const scene = Traced.scene({
    lights: 1, bounces: 3, step: '0.75',
    map: `
    vec2 map(vec3 p) {
      float wall = p.z + 2.6, far = length((p - vec3(0.0, -0.2, 0.0)) * vec3(0.75, 1.0, 1.0)) - 1.9; if (far > 0.5) return vec2(min(far, wall), 9.0);
      vec3 q = vec3(abs(p.x), p.yz);
      float d = egg(p - vec3(0.0, 0.36, -0.08), vec3(0.78, 0.74, 0.80)); d = join(d, egg(p - vec3(0.0, -0.34, 0.14), vec3(0.88, 0.60, 0.72)), 0.28);
      d = join(d, pipe(q, vec3(0.0, 0.30, 0.74), vec3(0.46, 0.38, 0.56), 0.135), 0.14); d = join(d, egg(q - vec3(0.50, -0.06, 0.52), vec3(0.24, 0.19, 0.20)), 0.14);
      d = carve(d, egg(q - vec3(0.30, 0.10, 0.84), vec3(0.16, 0.10, 0.17)), 0.10);
      float nose = join(cone(p, vec3(0.0, 0.20, 0.76), vec3(0.0, -0.10, 1.02), 0.09, 0.19), egg(q - vec3(0.17, -0.14, 0.92), vec3(0.12, 0.10, 0.12)), 0.08); d = join(d, nose, 0.08); d = carve(d, egg(q - vec3(0.095, -0.265, 1.00), vec3(0.05, 0.035, 0.06)), 0.04);
      d = join(d, egg(p - vec3(0.0, -0.66, 0.72), vec3(0.50, 0.15, 0.20)), 0.10); d = carve(d, pipe(q, vec3(0.0, -0.49, 0.95), vec3(0.50, -0.56, 0.66), 0.022), 0.06);
      d = join(d, egg(p - vec3(0.0, -0.98, 0.56), vec3(0.30, 0.17, 0.22)), 0.14);
      d = join(d, egg(p - vec3(0.0, -1.42, -0.25), vec3(1.55, 0.62, 0.72)), 0.25);
      // folds on the forehead and beside the nose, warts and pores
      float fold = sin((p.y - 0.10 * cos(p.x * 3.2)) * 42.0) * smoothstep(0.42, 0.52, p.y) * smoothstep(0.86, 0.72, p.y) * smoothstep(0.55, 0.2, q.x) * step(0.0, p.z);
      d += 0.013 * fold; d = carve(d, pipe(q, vec3(0.25, -0.16, 0.90), vec3(0.47, -0.42, 0.74), 0.010), 0.07);
      d -= 0.022 * (lumps(p * 11.0) - 0.5) + 0.010 * (lumps(p * 27.0) - 0.5);
      d = join(d, ball(p - vec3(-0.46, 0.10, 0.70), 0.045), 0.04); d = join(d, ball(p - vec3(0.14, -0.06, 1.17), 0.04), 0.03); d = join(d, ball(p - vec3(0.36, -0.86, 0.72), 0.05), 0.04); d = join(d, ball(p - vec3(-0.30, 0.64, 0.66), 0.035), 0.03);
      float ear = egg((q - vec3(1.02, 0.18, -0.08)) * mat3(0.94, 0.34, 0.0, -0.34, 0.94, 0.0, 0.0, 0.0, 1.0), vec3(0.42, 0.19, 0.09)); ear = carve(ear, egg((q - vec3(1.02, 0.18, 0.02)) * mat3(0.94, 0.34, 0.0, -0.34, 0.94, 0.0, 0.0, 0.0, 1.0), vec3(0.28, 0.10, 0.07)), 0.05); d = join(d, ear, 0.08);
      vec2 h = vec2(d, 1.0); vec3 e = q - vec3(0.30, 0.10, 0.60); float eye = length(e) - 0.135; h = near(h, vec2(eye, 2.0)); h.x = join(h.x, max(length(e) - 0.155, -(e.y - 0.055 + 0.25 * (0.1 - e.x))), 0.02);
      h = near(h, vec2(min(cone(q, vec3(0.28, -0.60, 0.86), vec3(0.34, -0.25, 1.00), 0.075, 0.012), cone(q, vec3(0.10, -0.55, 0.93), vec3(0.10, -0.47, 0.97), 0.035, 0.018)), 3.0));
      h = near(h, vec2(ring((p - vec3(-1.20, 0.06, -0.06)).xzy, 0.11, 0.022), 4.0)); h = near(h, vec2(wall, 9.0)); return h; }`,
    paint: `void paint(float id, vec3 p, vec3 n, inout Skin s) {
      if (id < 1.5) { float k = lumps(p * 4.0); s.color = mix(vec3(0.23, 0.30, 0.10), vec3(0.34, 0.33, 0.13), k); s.color = mix(s.color, vec3(0.42, 0.20, 0.13), 0.55 * smoothstep(0.35, 0.05, length(p - vec3(0.0, -0.12, 1.05)))); s.color *= 0.8 + 0.4 * lumps(p * 16.0); s.rough = 0.45; if (p.y < -1.0) s.color = mix(s.color, vec3(0.10, 0.045, 0.03), smoothstep(-1.02, -1.06, p.y + 0.06 * sin(p.x * 9.0))); }
      else if (id < 2.5) { vec3 e = normalize(vec3(abs(p.x), p.yz) - vec3(0.30, 0.10, 0.60)); float r = length(e.xy - vec2(-0.05, -0.02)); s.color = mix(vec3(0.01), mix(vec3(0.75, 0.33, 0.03), vec3(0.62, 0.55, 0.40), smoothstep(0.44, 0.50, r)), smoothstep(0.16, 0.20, r)); s.rough = 0.12; }
      else if (id < 3.5) { s.color = vec3(0.70, 0.58, 0.38); s.rough = 0.35; } else if (id < 4.5) { s.color = vec3(0.90, 0.62, 0.26); s.metal = 1.0; s.rough = 0.25; }
      else { s.color = vec3(0.20, 0.075, 0.065); s.rough = 1.0; s.shine = 0.0; } }`,
  });
  let takes = null;
  const view = (wide, power) => ({ eye: [0, 0.0, 9.0], aim: [0, -0.22, 0], lens: 5.6, lights: [{ az: AZ, el: EL, wide, tone: light('#ffeccd', 3.3 * power) }], sky: light('#8fa0c0', 0.16), side: light('#8a7f8c', 0.12), low: light('#50403f', 0.08), back: light('#2a1413', 1), expose: 1.05 });
  const name = (d) => (d < 2 ? 'the midday sun' : d < 12 ? 'a bare bulb' : d < 35 ? 'a small window' : d < 65 ? 'a big window, close by' : 'an overcast sky');
  // The lamp as the ogre sees it. The corner is 100 degrees of his view.
  function lamp(ctx, x, y, wide, power) { ctx.fillStyle = 'rgba(16,17,18,.72)'; ctx.beginPath(); ctx.roundRect(x, y, 74, 74, 6); ctx.fill(); const r = Math.max(1.3, (wide / 100) * 37); U.circle(ctx, x + 37, y + 37, r, `rgba(255,${226 + power * 8},${170 + power * 20},${Math.min(1, 0.45 + 0.4 * power)})`); }
  define('hard-and-soft-light', {
    h: H,
    params: [{ k: 's', label: 'Size of the right lamp', min: 1, max: 90, step: 1, v: 60, unit: '°' }, { k: 'k', label: 'Its strength', min: 0.3, max: 1.6, step: 0.05, v: 1, unit: '×' }],
    hint: 'Look at the shadow beside the nose, then at the skin on the forehead. Make the right lamp small and both sides agree. Now change only its strength: the picture gets brighter or darker, and no edge gets softer.',
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      takes ||= [scene.take(), scene.take()];
      const panels = [{ label: 'Small lamp: hard light', verdict: 'As wide as the sun: 0.5°' }, { label: P.s < 10 ? 'Your lamp: hard light too' : 'Large lamp: soft light', verdict: `${P.s}° wide, like ${name(P.s)}` }];
      U.pair(ctx, H, panels, (c, w, top, bottom, i) => { const o = view(i ? P.s : 0.5, i ? P.k : 1); takes[i].draw(c, 0, top, w, bottom - top, o); lamp(c, w - 84, top + 10, i ? P.s : 0.5, i ? P.k : 1); });
    },
  });
})();
