// needs: traced
// The parts of light on a round form: a ball with every part named, and the same seven on an enemy you would really paint.
// Both stand under one lamp in one traced picture. Taking a part away stops the light that makes it, so you see what it was for.
(() => {
  const { U, Traced, define } = window.Demo;
  const { C, clamp } = U, { norm, dot, light, lampAt } = Traced;
  const H = 400, BALL = [-1.42, 1.0, 0.1];

  const scene = Traced.scene({
    lights: 1, bounces: 4,
    map: `vec2 map(vec3 p) {
      vec2 h = vec2(p.y, 0.0); h = near(h, vec2(ball(p - vec3(-1.42, 1.0, 0.1), 1.0), 1.0));
      vec3 q = p - vec3(1.85, 0.0, 0.0); float far = length(q - vec3(0.0, 1.0, 0.0)) - 1.75; if (far > 0.4) return near(h, vec2(far, 2.0));
      float stem = cone(q, vec3(0.0, 0.42, 0.0), vec3(0.0, 1.0, 0.0), 0.50, 0.36); stem = max(stem, -q.y);
      float cap = egg(q - vec3(0.0, 1.12, 0.0), vec3(1.16, 0.92, 1.16)); cap = carve(cap, egg(q - vec3(0.0, 0.72, 0.0), vec3(1.10, 0.52, 1.10)), 0.12); cap = max(cap, -(q.y - 0.88) * 0.9);
      vec3 s = vec3(abs(q.x), q.yz); float feet = egg(s - vec3(0.30, 0.13, 0.26), vec3(0.24, 0.15, 0.34));
      h = near(h, vec2(cap, 2.0)); h = near(h, vec2(stem, 3.0)); h = near(h, vec2(feet, 4.0));
      h = near(h, vec2(egg(s - vec3(0.17, 0.62, 0.43), vec3(0.068, 0.115, 0.05)), 5.0)); return h; }`,
    paint: `void paint(float id, vec3 p, vec3 n, inout Skin s) {
      if (id < 0.5) { s.color = vec3(0.50, 0.43, 0.34); s.rough = 0.9; s.shine = 0.0; }
      else if (id < 1.5) { s.color = vec3(0.66, 0.13, 0.055); s.rough = 0.36; }
      else if (id < 2.5) { vec3 q = normalize(p - vec3(1.85, 1.05, 0.0)); float d = 1.0; d = min(d, distance(q, normalize(vec3(-0.25, 0.75, 0.62))) / 0.27); d = min(d, distance(q, normalize(vec3(0.62, 0.52, 0.58))) / 0.21); d = min(d, distance(q, normalize(vec3(-0.82, 0.30, 0.48))) / 0.17); d = min(d, distance(q, normalize(vec3(0.20, 0.16, 0.97))) / 0.13); d = min(d, distance(q, normalize(vec3(0.5, 0.9, -0.3))) / 0.25); d = min(d, distance(q, normalize(vec3(0.95, 0.12, 0.2))) / 0.14);
        s.color = p.y < 0.9 ? vec3(0.62, 0.46, 0.33) : mix(vec3(0.78, 0.70, 0.55), vec3(0.055, 0.30, 0.34), smoothstep(0.90, 0.98, d)); s.rough = 0.36; }
      else if (id < 3.5) { s.color = vec3(0.72, 0.60, 0.44); s.rough = 0.6; }
      else if (id < 4.5) { s.color = vec3(0.30, 0.12, 0.07); s.rough = 0.5; }
      else { s.color = vec3(0.012); s.rough = 0.25; } }`,
  });
  let take = null;
  const PARTS = ['nothing', 'the highlight', 'the reflected light', 'the cast shadow', 'the contact shadow'];
  const view = (P) => ({
    eye: [0, 2.0, 9.4], aim: [0, 1.02, 0], lens: 4.15, lights: [{ az: P.az, el: P.el, wide: 15, tone: light('#fff0d8', 2.5) }],
    sky: light('#8fa9c8', 0.34), side: light('#7d8aa0', 0.20), low: light('#40465a', 0.1), back: light('#4b5a70', 0.6), back2: light('#7f93a8', 0.75), expose: 0.92,
    shine: P.off === PARTS[1] ? 0 : 1, bounce: P.off === PARTS[2] ? 0 : 1.15, cast: P.off === PARTS[3] ? 0 : 1, contact: P.off === PARTS[4] ? 0 : 1,
  });

  // The places the labels point at follow from the lamp: the highlight is halfway between lamp and eye, the terminator a quarter turn from the lamp.
  function marks(o, P) {
    const at = Traced.place(o, 640, H), L = lampAt(P.az, P.el), V = norm(Traced.sub(o.eye, BALL)), on = (n) => at(BALL.map((v, i) => v + n[i])), side = L[0] < 0 ? 1 : -1;
    const across = norm(V.map((v, i) => v - L[i] * dot(V, L))), turn = (deg) => { const a = (deg * Math.PI) / 180; return norm(L.map((v, i) => v * Math.cos(a) + across[i] * Math.sin(a) )); };
    const tilt = (n, k) => { const r = norm(Traced.cross(L, n)); const q = norm(n.map((v, i) => v * Math.cos(k) + r[i] * Math.sin(k))); return dot(q, V) > 0.12 ? q : n; };
    const flat = Math.hypot(L[0], L[2]) || 1, reach = Math.min(1.9, 1 / Math.tan((P.el * Math.PI) / 180)) + 0.35;
    return [['Highlight', on(norm(L.map((v, i) => v + V[i])))], ['Halftone', on(tilt(turn(56), 0.35))], ['Terminator', on(tilt(turn(90), 0.15))], ['Core shadow', on(tilt(turn(107), -0.1))],
      ['Reflected light', on(norm([side * 0.42, -0.74, 0.5]))], ['Contact shadow', at([BALL[0] + side * 0.1, 0.0, BALL[2] + 0.3])], ['Cast shadow', at([BALL[0] - (L[0] / flat) * reach, 0, BALL[2] - (L[2] / flat) * reach])]];
  }
  define('anatomy-of-shading', {
    h: H,
    params: [{ k: 'az', label: 'Lamp, left to right', min: -100, max: 100, step: 1, v: -52, unit: '°' }, { k: 'el', label: 'Lamp height', min: 15, max: 80, step: 1, v: 44, unit: '°' }, { k: 'off', label: 'Take away', type: 'select', options: PARTS, v: PARTS[0] }, { k: 'l', label: 'Names', type: 'bool', v: true }],
    hint: 'Find the darkest band on the ball. It is not at the far edge: light from the table lifts that edge. Then find the same parts on the mushroom, and take them away one at a time.',
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const o = view(P); take ||= scene.take(); take.draw(ctx, 0, 0, 640, H, o); if (!P.l) return;
      const gone = PARTS.indexOf(P.off), lost = { 1: 'Highlight', 2: 'Reflected light', 3: 'Cast shadow', 4: 'Contact shadow' }[gone];
      const list = marks(o, P).filter(([name]) => name !== lost && !(gone === 2 && name === 'Core shadow'));
      // Names stand in a column on each side of the ball, next to their place, so that no line crosses another.
      const middle = Traced.place(o, 640, H)(BALL)[0];
      for (const right of [false, true]) {
        const side = list.filter(([, p]) => p[0] >= middle === right).sort((a, b) => a[1][1] - b[1][1]), ys = side.map(([, p]) => clamp(p[1], 24, H - 24));
        for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + 25);
        for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === ys.length - 1 ? H - 20 : ys[i + 1] - 25);
        side.forEach(([name, p], i) => {
          const x = right ? 291 : 101; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, ys[i]); ctx.lineTo(p[0], p[1]); ctx.stroke();
          U.circle(ctx, p[0], p[1], 3.2, C.ink, '#10141c'); U.tag(ctx, x, ys[i] + 4, name, C.ink, right ? 'left' : 'right');
        });
      }
    },
  });
})();
