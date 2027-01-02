// needs: traced
// A white robot on four kinds of ground. On the left light stops at the first thing it hits. On the right it goes on, and the
// ground colors everything that faces down. Nobody painted that color: it is what the path tracer finds.
(() => {
  const { U, Traced, define } = window.Demo;
  const { light } = Traced;
  const H = 420;
  const scene = Traced.scene({
    lights: 1, bounces: 4,
    map: `
    vec2 map(vec3 p) {
      float soil = p.y + (uMore.x < 1.5 ? 0.05 * (lumps(vec3(p.xz * 2.2, 3.0)) - 0.5) : 0.0); if (uMore.x < 0.5) soil -= 0.035 * lumps(vec3(p.x * 26.0, p.y * 3.0, p.z * 26.0)); vec2 h = vec2(soil, 0.0);
      float far = length((p - vec3(0.0, 0.95, 0.0)) * vec3(1.0, 0.85, 1.0)) - 1.15; if (far > 0.4) return near(h, vec2(far, 1.0));
      p.xz = turn(0.38) * p.xz; vec3 q = vec3(abs(p.x), p.yz);
      float white = box(p - vec3(0.0, 1.38, 0.0), vec3(0.60, 0.42, 0.44), 0.17); white = min(white, box(p - vec3(0.0, 0.70, 0.0), vec3(0.34, 0.27, 0.27), 0.12));
      white = min(white, box(q - vec3(0.17, 0.11, 0.06), vec3(0.14, 0.11, 0.22), 0.06)); white = min(white, pipe(q, vec3(0.44, 0.82, 0.02), vec3(0.58, 0.52, 0.12), 0.085)); white = min(white, ball(q - vec3(0.60, 0.44, 0.15), 0.125));
      h = near(h, vec2(white, 1.0));
      float dark = box(p - vec3(0.0, 1.38, 0.42), vec3(0.47, 0.27, 0.05), 0.045); dark = min(dark, pipe(q, vec3(0.17, 0.20, 0.0), vec3(0.17, 0.46, 0.0), 0.08)); dark = min(dark, drum(p - vec3(0.0, 0.96, 0.0), 0.06, 0.17, 0.02)); dark = min(dark, pipe(p, vec3(0.0, 1.78, 0.0), vec3(0.0, 2.02, 0.0), 0.022)); h = near(h, vec2(dark, 2.0));
      h = near(h, vec2(min(box(q - vec3(0.19, 1.38, 0.475), vec3(0.060, 0.125, 0.012), 0.01), ball(p - vec3(0.0, 2.06, 0.0), 0.065)), 3.0));
      h = near(h, vec2(min(drum((q - vec3(0.60, 1.38, 0.0)).yxz, 0.045, 0.14, 0.02), box(p - vec3(0.0, 0.72, 0.265), vec3(0.11, 0.05, 0.02), 0.01)), 4.0)); return h; }`,
    paint: `void paint(float id, vec3 p, vec3 n, inout Skin s) {
      if (id < 0.5) { s.rough = 0.95; s.shine = 0.0; float k = lumps(vec3(p.xz * 3.0, 1.0)), g = lumps(vec3(p.xz * 40.0, 2.0)); s.color = uTint.rgb * (0.80 + 0.28 * k + 0.16 * g);
        if (uMore.x > 1.5 && uMore.x < 2.5) { vec2 f = abs(fract(p.xz * 0.9 + 0.5) - 0.5); s.color = uTint.rgb * (0.9 + 0.2 * g) * mix(0.7, 1.0, step(0.06, abs(f.x - f.y))); } }
      else if (id < 1.5) { s.color = vec3(0.82, 0.81, 0.79); s.rough = 0.42; s.mark = 1.0; } else if (id < 2.5) { s.color = vec3(0.025, 0.03, 0.045); s.rough = 0.3; }
      else if (id < 3.5) { s.color = vec3(0.1); s.glow = vec3(1.6, 0.55, 0.10); } else { s.color = vec3(0.80, 0.23, 0.04); s.rough = 0.4; } }`,
  });
  const GROUNDS = { Lawn: [0, [0.10, 0.34, 0.035], '#a8d4ea', '#dcefe8'], Sand: [1, [0.72, 0.46, 0.20], '#8fc8e8', '#e6e6d4'], 'Red carpet': [2, [0.58, 0.025, 0.035], '#6b4450', '#a87468'], Snow: [3, [0.82, 0.85, 0.90], '#88a8cc', '#cfdcea'] };
  const view = (P, k) => { const [kind, tint, top, low] = GROUNDS[P.g]; return { eye: [0, 1.15, 7.2], aim: [0, 1.0, 0], lens: 4.9, lights: [{ az: -48, el: 52, wide: 4, tone: light('#fff0d6', 2.5) }], sky: light(top, 0.55), side: light(low, 0.35), low: [0, 0, 0], back: light(low, 0.9), back2: light(top, 0.9), bounce: k, more: [kind, 0, 0, 0], tint: [...tint, 1], expose: 0.82 }; };
  let takes = null;
  define('bounce-light', {
    h: H,
    params: [{ k: 'g', label: 'He stands on', type: 'select', options: Object.keys(GROUNDS), v: 'Lawn' }, { k: 'b', label: 'Bounce on the right', min: 0, max: 2.5, step: 0.05, v: 1, unit: '×' }],
    hint: 'Look at the underside of his head, his hands and his feet. The left robot is pasted on. Change the ground and watch those places take its color. Then push the bounce over 1: where does the shadow side stop looking like shadow?',
    modelNote: 'At 1 the light is traced as it is in nature, with up to three bounces. Any other value multiplies the light after the first bounce, as a painter or a stylized game may do.',
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      takes ||= [scene.take(), scene.take()]; const b = P.b;
      const panels = [{ label: 'Light stops at the first surface', good: false, verdict: 'He could stand anywhere' }, { label: 'Light bounces off the ground', good: b >= 0.3 && b <= 1.6, verdict: b < 0.3 ? 'Too little to tie him to it' : b <= 1.6 ? 'He stands on this ground' : 'His shadow side glows' }];
      U.pair(ctx, H, panels, (c, w, top, bottom, i) => takes[i].draw(c, 0, top, w, bottom - top, view(P, i ? b : 0)));
    },
  });
})();
