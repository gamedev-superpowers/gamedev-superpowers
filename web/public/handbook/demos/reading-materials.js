// needs: traced
// Loot: one cup, one color, one room. On the left that color is paint under a clear coat, so the reflections stay white. On the
// right it is metal, and the same color tints the reflections. Roughness then decides how sharp they are.
(() => {
  const { U, Traced, define } = window.Demo;
  const { light } = Traced;
  const H = 420;
  const scene = Traced.scene({
    lights: 2, bounces: 5, step: '0.8',
    map: `
    vec2 map(vec3 p) {
      vec2 h = vec2(min(p.y, 9.0), 0.0); float far = length((p - vec3(0.0, 1.25, 0.0)) * vec3(1.0, 0.8, 1.0)) - 1.25; if (far > 0.4) return near(h, vec2(far, 1.0));
      float r = length(p.xz), a = atan(p.x, p.z), y = p.y;
      float bowl = egg(p - vec3(0.0, 2.02, 0.0), vec3(0.80, 0.98, 0.80)); bowl = max(bowl, -egg(p - vec3(0.0, 2.06, 0.0), vec3(0.74, 0.92, 0.74))); bowl = max(bowl, y - 2.30); bowl = min(bowl, ring(p - vec3(0.0, 2.30, 0.0), 0.745, 0.040));
      float leaf = 0.030 * (0.5 + 0.5 * cos(a * 10.0)) * smoothstep(1.58, 1.10, y); bowl -= leaf;
      float stem = cone(p, vec3(0.0, 0.30, 0.0), vec3(0.0, 1.06, 0.0), 0.15, 0.085); stem = join(stem, egg(p - vec3(0.0, 0.72, 0.0), vec3(0.235, 0.15, 0.235)) - 0.012 * cos(a * 8.0), 0.05); stem = min(stem, ring(p - vec3(0.0, 0.98, 0.0), 0.10, 0.045));
      float foot = egg(p - vec3(0.0, 0.05, 0.0), vec3(0.66, 0.30, 0.66)); foot = max(foot, -y); foot = min(foot, ring(p - vec3(0.0, 0.055, 0.0), 0.655, 0.05)); foot = join(foot, stem, 0.14); bowl = join(bowl, stem, 0.07);
      h = near(h, vec2(min(bowl, foot), 1.0)); h = near(h, vec2(min(ring(p - vec3(0.0, 1.66, 0.0), 0.765, 0.028), ring(p - vec3(0.0, 2.10, 0.0), 0.795, 0.028)), 1.0));
      float k = floor(a / 1.0472 + 0.5) * 1.0472; vec3 g = p - vec3(0.0, 1.88, 0.0); g.xz = mat2(cos(k), sin(k), -sin(k), cos(k)) * g.xz; h = near(h, vec2(egg(g - vec3(0.0, 0.0, 0.795), vec3(0.115, 0.135, 0.07)), 2.0)); h = near(h, vec2(ring((g - vec3(0.0, 0.0, 0.80)).xzy * vec3(1.0, 1.0, 0.86), 0.125, 0.020), 1.0)); return h; }`,
    paint: `void paint(float id, vec3 p, vec3 n, inout Skin s) {
      if (id < 0.5) { float d = length(p.xz); vec2 f = fract(p.xz * 1.1 + 0.3); s.color = mix(vec3(0.045, 0.030, 0.055), vec3(0.075, 0.045, 0.085), step(0.5, abs(f.x - f.y) * 2.0 * 0.5 + 0.1)); s.rough = 0.7; }
      else if (id < 1.5) { s.color = uTint.rgb; s.metal = uTint.a; s.rough = uMore.x; s.mark = 1.0; } else { s.color = vec3(0.42, 0.008, 0.020); s.rough = 0.08; s.shine = 1.8; } }`,
  });
  // Reflection at normal incidence, from physicallybased.info. Gold is over 1 in red there and is cut off.
  const COLORS = { Gold: [1.0, 0.773, 0.307], Copper: [0.932, 0.623, 0.522], Silver: [0.991, 0.985, 0.974] };
  const view = (P, metal) => ({ eye: [0, 2.35, 7.4], aim: [0, 1.16, 0], lens: 4.35, lights: [{ az: -48, el: 46, wide: 34, tone: light('#fff6e8', 2.3) }, { az: 118, el: 24, wide: 26, tone: light('#a9c4ff', 1.3) }], sky: light('#8fa3c4', 0.30), side: light('#5a4a62', 0.16), low: light('#1c1524', 0.3), back: light('#1b1422', 1), back2: light('#3a2a45', 1), more: [P.r, 0, 0, 0], tint: [...COLORS[P.c].map((v) => (metal ? v : v * 0.8)), metal], expose: 0.95 });
  const SAYS = (r, c) => [r < 0.25 ? 'glazed, or wet paint' : r < 0.55 ? 'plastic' : 'unglazed clay', r < 0.25 ? `polished ${c.toLowerCase()}` : r < 0.55 ? `brushed ${c.toLowerCase()}` : `old, worn ${c.toLowerCase()}`];
  let takes = null;
  define('reading-materials', {
    h: H,
    params: [{ k: 'r', label: 'Roughness', min: 0.08, max: 1, step: 0.01, v: 0.3 }, { k: 'c', label: 'Color', type: 'select', options: Object.keys(COLORS), v: 'Gold' }],
    hint: 'Find the brightest spots on both cups. On the left they are white, on the right they have the color of the cup. Now slide the roughness: the spots grow and fade, and you name another material each time.',
    modelNote: 'The words under the cups are ours. The picture is traced, and only the switch between paint and metal differs.',
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      takes ||= [scene.take(), scene.take()]; const says = SAYS(P.r, P.c);
      U.pair(ctx, H, [{ label: 'White reflections', verdict: `Looks like ${says[0]}` }, { label: 'Reflections in its own color', verdict: `Looks like ${says[1]}` }], (c, w, top, bottom, i) => takes[i].draw(c, 0, top, w, bottom - top, view(P, i)));
    },
  });
})();
