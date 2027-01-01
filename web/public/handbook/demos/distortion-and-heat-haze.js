// A smithy at night: an oven with hot air over it, blasts that race outward and a glass ball. None of them adds a color.
// The shader reads the finished picture a few pixels to the side, and a small map says which way and how far.
(() => {
  const { U, define, GL } = window.Demo;
  const { C } = U, W = U.W, T = GL.T;
  const H = 360, SIZE = 2, FLOOR = 306;
  const OVEN = { x: 168, y: 282 }, BALL = 50, CARD = { w: 104, h: 132 }; // CARD: the little picture that holds the robot
  const INSET = { x: 470, y: 250, w: 160, h: 90 };
  const BLAST = 0.8; // seconds a ring lives

  // The noise texture: two smooth random fields that tile. The shader and the arrows read the same numbers.
  const N = 64, CELLS = 12, noise = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 2; k++) {
    const u = (x / N) * CELLS, v = (y / N) * CELLS, i = Math.floor(u), j = Math.floor(v), s = (f) => f * f * (3 - 2 * f);
    const at = (a, b) => U.hash(a % CELLS, b % CELLS, 7 + k * 5);
    noise[(y * N + x) * 4 + k] = 255 * U.lerp(U.lerp(at(i, j), at(i + 1, j), s(u - i)), U.lerp(at(i, j + 1), at(i + 1, j + 1), s(u - i)), s(v - j));
    noise[(y * N + x) * 4 + 3] = 255;
  }
  const read = (u, v, k) => noise[((((Math.round(v * N) % N) + N) % N) * N + (((Math.round(u * N) % N) + N) % N)) * 4 + k] / 127.5 - 1;
  const step = (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function paint(g) {
    g.scale(SIZE, SIZE);
    const r = U.rng(5), box = (x, y, w, h, c, round = 3) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, round); g.fill(); };
    g.fillStyle = '#233a4d'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < FLOOR; y += 18) for (let x = -20 + ((y / 18) % 2) * 20; x < W; x += 40) {
      const n = r(); box(x + 1, y + 1, 38, 16, `hsl(${203 + n * 10} ${30 + n * 10}% ${24 + n * 8}%)`, 3);
      g.fillStyle = '#ffffff10'; g.fillRect(x + 3, y + 2, 33, 1.5);
    }
    // the window
    box(316, 44, 92, 108, '#6c4a34', 46); g.save(); g.beginPath(); g.roundRect(324, 52, 76, 92, 38); g.clip();
    const sky = g.createLinearGradient(0, 50, 0, 146); sky.addColorStop(0, '#1d2a63'); sky.addColorStop(1, '#8c6bb5'); g.fillStyle = sky; g.fillRect(320, 50, 90, 100);
    U.circle(g, 376, 84, 13, '#fff3c8'); for (let k = 0; k < 14; k++) U.circle(g, 326 + r() * 74, 54 + r() * 60, 0.9, '#fff');
    g.fillStyle = '#34265c'; g.beginPath(); g.moveTo(320, 146); g.lineTo(346, 112); g.lineTo(366, 130); g.lineTo(384, 116); g.lineTo(404, 146); g.fill(); g.restore();
    g.fillStyle = '#6c4a34'; g.fillRect(360, 52, 4, 92); g.fillRect(324, 98, 76, 4); box(308, 146, 108, 9, '#8a6041');
    // shelves of bottles and books
    const tones = ['#f2b84b', '#e8604c', '#57b8a5', '#c8a5e6', '#efe3c2', '#6fa8dc', '#f08fa8'];
    for (const [y, x0, x1] of [[92, 446, 622], [156, 446, 622], [84, 14, 96]]) {
      for (let x = x0 + 8; x < x1 - 16;) {
        const c = tones[Math.floor(r() * tones.length)], h = 20 + r() * 16;
        if (r() < 0.45) { const w = 8 + r() * 4; box(x, y - h, w, h, c, 1.5); g.fillStyle = '#00000030'; g.fillRect(x, y - h + 5, w, 2); g.fillRect(x, y - 7, w, 2); x += w + 2; }
        else { const w = 17; box(x, y - h * 0.68, w, h * 0.68, c, 6); box(x + w / 2 - 3, y - h, 6, h * 0.4, c, 1); box(x + w / 2 - 4, y - h - 3, 8, 5, '#8a6041', 1.5); g.fillStyle = '#ffffff70'; g.fillRect(x + 3, y - h * 0.5, 2.5, h * 0.3); x += w + 5; }
      }
      box(x0, y, x1 - x0, 8, '#9a6b46', 2); g.fillStyle = '#00000040'; g.fillRect(x0 + 2, y + 8, x1 - x0 - 4, 5);
    }
    // hanging tools
    g.lineCap = 'round'; box(434, 184, 196, 6, '#54616b');
    for (let k = 0; k < 6; k++) { const x = 450 + k * 32; g.strokeStyle = '#a47148'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 190); g.lineTo(x, 226); g.stroke();
      if (k % 2) box(x - 11, 222, 22, 13, '#aebbc4', 3); else { g.strokeStyle = '#aebbc4'; g.beginPath(); g.arc(x, 234, 8, Math.PI * 0.9, Math.PI * 2.1, true); g.stroke(); } }
    // the floor
    for (let row = 0; row < 3; row++) for (let k = -14; k < 15; k++) {
      const y0 = [FLOOR, FLOOR + 13, FLOOR + 31][row], y1 = [FLOOR + 13, FLOOR + 31, H][row], X = (n, y) => 320 + n * (38 + (y - FLOOR) * 0.55);
      g.fillStyle = (k + row) & 1 ? '#b98a5e' : '#8d6242'; g.beginPath(); g.moveTo(X(k, y0), y0); g.lineTo(X(k + 1, y0) + 0.5, y0); g.lineTo(X(k + 1, y1) + 0.5, y1 + 0.5); g.lineTo(X(k, y1), y1 + 0.5); g.fill();
    }
    const dim = g.createLinearGradient(0, FLOOR, 0, FLOOR + 16); dim.addColorStop(0, '#00000066'); dim.addColorStop(1, '#00000000'); g.fillStyle = dim; g.fillRect(0, FLOOR, W, 16);
    // a low oven: most of the haze stands in front of the wall, where straight lines show it
    const o = OVEN.x; g.fillStyle = '#00000045'; g.beginPath(); g.ellipse(o, 312, 108, 10, 0, 0, 7); g.fill();
    const clay = g.createLinearGradient(o - 90, 0, o + 90, 0); clay.addColorStop(0, '#9c4f38'); clay.addColorStop(0.45, '#dc8257'); clay.addColorStop(1, '#843c30');
    g.fillStyle = clay; g.beginPath(); g.moveTo(o - 88, 312); g.lineTo(o - 88, 268); g.bezierCurveTo(o - 88, 190, o + 88, 190, o + 88, 268); g.lineTo(o + 88, 312); g.fill();
    for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; g.save(); g.translate(o + Math.cos(a) * 52, 274 + Math.sin(a) * 42); g.rotate(a + Math.PI / 2); box(-9, -7, 18, 14, k % 2 ? '#f0c68c' : '#d99f6a', 3); g.restore(); }
    g.fillStyle = '#2a0f12'; g.beginPath(); g.moveTo(o - 44, 308); g.lineTo(o - 44, 274); g.ellipse(o, 274, 44, 35, 0, Math.PI, 0); g.lineTo(o + 44, 308); g.fill();
    box(o - 98, 304, 196, 10, '#b9a48d', 3);
    // a rack of pokers over the oven, more straight lines
    box(118, 66, 100, 5, '#54616b'); for (let k = 0; k < 5; k++) { const x = 128 + k * 20; g.strokeStyle = ['#d9dfe2', '#f2b84b'][k % 2]; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 72); g.lineTo(x, 142); g.stroke(); U.circle(g, x, 146, 5, '#e8604c'); }
  }

  const FRAG = `
    precision highp float;
    uniform sampler2D uBack, uHero, uNoise; uniform float uTime, uPower, uMap, uGuard, uInset; uniform vec4 uCard, uBlast[3], uSpot; uniform vec3 uBall; varying vec2 vUv;
    vec3 back(vec2 p){
      vec3 c=texture2D(uBack,p/vec2(640.,360.)).rgb; vec2 o=vec2(${OVEN.x}.,308.), q=(p-o)/vec2(44.,70.);
      float arch=p.y>274. ? 1.-smoothstep(.96,1.,abs(q.x)) : 1.-smoothstep(.96,1.,length((p-vec2(o.x,274.))/vec2(44.,35.)));
      float n=texture2D(uNoise,p/150.+vec2(0.,uTime*.55)).r, f=1.05-abs(q.x)*.75+q.y*1.05+(n-.5)*1.1;
      vec3 fire=mix(vec3(.9,.16,.06),mix(vec3(1.,.58,.1),vec3(1.,.95,.6),smoothstep(.45,.85,f)),smoothstep(.1,.45,f));
      if(p.y<308.) c=mix(c,fire,arch*smoothstep(0.,.14,f));
      float far=length((p-o+vec2(0.,26.))/vec2(1.,.8));
      return c+vec3(.42,.17,.03)*exp(-far/95.)*(.9+.1*sin(uTime*7.)*sin(uTime*4.3))*(p.y<308. ? 1.-arch : 1.);
    }
    vec4 hero(vec2 p){ vec2 q=(p-uCard.xy)/uCard.zw; return q.x<0.||q.y<0.||q.x>1.||q.y>1. ? vec4(0.) : texture2D(uHero,q); }
    vec2 bend(vec2 p){
      float m=smoothstep(1.,.3,abs(p.x-${OVEN.x}.)/108.)*smoothstep(4.,90.,p.y)*smoothstep(300.,232.,p.y);
      vec2 off=(texture2D(uNoise,p/230.+vec2(0.,uTime*.4)).rg*2.-1.)*m*uPower*1.5;
      for(int k=0;k<3;k++){ vec2 d=p-uBlast[k].xy; float far=length(d), w=(far-uBlast[k].z)/15.; off-=d/max(far,1.)*exp(-w*w)*uBlast[k].w; }
      return off;
    }
    // what the card of hot air shows: the finished picture, a few pixels to the side
    vec3 screen(vec2 p){
      vec2 from=clamp(p+bend(p),vec2(1.),vec2(639.,359.)); vec4 h=hero(from), me=hero(p);
      vec3 c=back(from); if(uGuard>.5){ if(h.a>.5) c=back(p); } else c=mix(c,h.rgb,h.a);
      return mix(c,me.rgb,me.a);
    }
    // a solid ball of glass, n = 1.5: where a straight ray lands on the wall behind it
    vec2 through(vec2 p){
      vec2 q=(p-uBall.xy)/uBall.z; float h=min(length(q),.999), a=asin(h), b=asin(h/1.5), turn=min(2.*(a-b),1.3), exit=2.*b-a;
      return uBall.xy+normalize(q+1e-5)*uBall.z*(sin(exit)-tan(turn)*(2.1-cos(exit)));
    }
    void main(){
      vec2 p=vec2(vUv.x*640.,(1.-vUv.y)*360.); float map=uMap;
      vec2 i=(p-uSpot.xy)/uSpot.zw; if(uInset>.5&&i.x>0.&&i.y>0.&&i.x<1.&&i.y<1.){ p=i*vec2(640.,360.); map=1.; }
      float ball=smoothstep(uBall.z+.6,uBall.z-.6,length(p-uBall.xy)); vec2 to=through(p);
      if(map>.5){ vec2 off=mix(bend(p),to-p,ball); gl_FragColor=vec4(vec3(.5+clamp(off/26.,-.5,.5),.78),1.); return; }
      vec3 c=screen(p); if(ball>0.) c=mix(c,screen(clamp(to,vec2(1.),vec2(639.,359.))),ball);
      gl_FragColor=vec4(c,1.);
    }`;

  let view;
  function build() {
    const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sheet = (w, h, draw) => { const t = GL.canvasTex(w * SIZE, h * SIZE, draw, { srgb: false, mips: false }); t.flipY = false; return t; };
    const grain = new T.DataTexture(noise, N, N, T.RGBAFormat); grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.magFilter = grain.minFilter = T.LinearFilter; grain.needsUpdate = true;
    const V = (v) => ({ value: v }), hero = sheet(CARD.w, CARD.h, () => {});
    const u = { uBack: V(sheet(W, H, paint)), uHero: V(hero), uNoise: V(grain), uTime: V(0), uPower: V(0), uMap: V(0), uGuard: V(1), uInset: V(1),
      uCard: V([0, 0, CARD.w, CARD.h]), uBlast: V([0, 1, 2].map(() => [0, 0, 0, 0]).flat()), uBall: V([0, 0, BALL]), uSpot: V([INSET.x, INSET.y, INSET.w, INSET.h]) };
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG }));
    mesh.frustumCulled = false; scene.add(mesh);
    return { scene, cam, u, hero, pen: hero.image.getContext('2d') };
  }

  const ring = (b, P) => { const a = b.age / BLAST; return [b.x, b.y, 8 + 230 * (1 - (1 - a) ** 1.7), P.power * 3.2 * (1 - a)]; };
  function bend(S, P, rings, x, y) { // the same sum as in the shader, for the arrows
    const bx = x - S.ball.x, by = y - S.ball.y, h = Math.hypot(bx, by) / BALL;
    if (h < 0.999) {
      const a = Math.asin(h), b = Math.asin(h / 1.5), turn = Math.min(2 * (a - b), 1.3), out = 2 * b - a, to = Math.sin(out) - Math.tan(turn) * (2.1 - Math.cos(out));
      return h < 1e-3 ? [0, 0] : [(bx / h) * (to - h), (by / h) * (to - h)];
    }
    const m = step(1, 0.3, Math.abs(x - OVEN.x) / 108) * step(4, 90, y) * step(300, 232, y) * P.power * 1.5, v = y / 230 + S.t * 0.4;
    const off = [read(x / 230, v, 0) * m, read(x / 230, v, 1) * m];
    for (const [cx, cy, r, s] of rings) { const dx = x - cx, dy = y - cy, far = Math.hypot(dx, dy) || 1, w = Math.exp(-(((far - r) / 15) ** 2)) * s; off[0] -= (dx / far) * w; off[1] -= (dy / far) * w; }
    return off;
  }

  define('distortion-and-heat-haze', {
    h: H,
    tip: 'Drag the glass ball, or click for a blast',
    hint: 'Drag the glass ball, and click anywhere else for a blast. Look at the edge of the robot while it walks past the heat, then switch off "Leave out what is in front". Show the arrows to see where each spot takes its color from.',
    params: [
      { k: 'power', label: 'Strength', min: 0, max: 16, step: 1, v: 7, unit: ' px' },
      { k: 'guard', label: 'Leave out what is in front', type: 'bool', v: true },
      { k: 'show', label: 'Show', type: 'select', options: ['Picture', 'Arrows', 'Distortion map'], v: 'Picture' },
    ],
    init: () => ({ t: 0, x: 250, face: -1, ball: { x: 420, y: 130 }, grab: null, next: 2.6, count: 0, blasts: [], sparks: [] }),
    update(S, dt, P, I) {
      S.t += dt;
      S.x = 196 + 76 * Math.cos(S.t * 0.55); S.face = Math.sin(S.t * 0.55) > 0 ? -1 : 1;
      const blast = (x, y) => { S.blasts.push({ x, y, age: 0 }); if (S.blasts.length > 3) S.blasts.shift(); U.fx.add(S.sparks, x, y, 16, { speed: 210, color: '#ffe08a', r: 2.2, life: 0.5, g: 300 }); };
      for (const b of S.blasts) b.age += dt;
      S.blasts = S.blasts.filter((b) => b.age < BLAST);
      U.fx.step(S.sparks, dt);
      const { x, y, clicked, down } = I.mouse;
      if (I.auto) {
        S.ball.x += (428 + 92 * Math.sin(S.t * 0.62 + 0.4) - S.ball.x) * Math.min(1, dt * 3); S.ball.y += (122 + 42 * Math.sin(S.t * 0.93) - S.ball.y) * Math.min(1, dt * 3);
        if ((S.next -= dt) < 0) { S.next = 2.3; blast(...[[500, 168], [330, 190], [566, 110]][S.count++ % 3]); }
      } else if (clicked) {
        if (Math.hypot(x - S.ball.x, y - S.ball.y) < BALL + 6) S.grab = [S.ball.x - x, S.ball.y - y]; else blast(x, y);
      }
      if (!down) S.grab = null;
      if (S.grab) { S.ball.x = U.clamp(x + S.grab[0], 30, W - 30); S.ball.y = U.clamp(y + S.grab[1], 30, H - 30); }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', W / 2, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { u, pen } = view, map = P.show === 'Distortion map', arrows = P.show === 'Arrows', rings = S.blasts.map((b) => ring(b, P));
      pen.setTransform(SIZE, 0, 0, SIZE, 0, 0); pen.clearRect(0, 0, CARD.w, CARD.h);
      U.hero(pen, CARD.w / 2, CARD.h - 6, { h: 104, color: C.info, face: S.face, run: S.t * 6 });
      view.hero.needsUpdate = true;
      u.uCard.value[0] = S.x - CARD.w / 2; u.uCard.value[1] = 338 - CARD.h;
      u.uTime.value = S.t; u.uPower.value = P.power; u.uGuard.value = P.guard ? 1 : 0; u.uMap.value = map ? 1 : 0; u.uInset.value = map ? 0 : 1;
      for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) u.uBlast.value[k * 4 + i] = rings[k]?.[i] ?? 0;
      u.uBall.value[0] = S.ball.x; u.uBall.value[1] = S.ball.y;
      GL.render(ctx, view.scene, view.cam, 0, 0, W, H);

      if (!map) { // a thin shine, so the ball reads as glass
        const { x, y } = S.ball; ctx.lineCap = 'round';
        ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, BALL - 1, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, BALL - 9, Math.PI * 1.08, Math.PI * 1.34); ctx.stroke();
        for (const p of S.sparks) { ctx.globalAlpha = U.clamp(p.life * 4, 0, 1); U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
      }
      if (arrows) {
        ctx.fillStyle = '#0c1420a8'; ctx.fillRect(0, 0, W, INSET.y); ctx.fillRect(0, INSET.y, INSET.x, H - INSET.y); ctx.fillRect(INSET.x + INSET.w, INSET.y, W, H - INSET.y); ctx.fillRect(INSET.x, INSET.y + INSET.h, INSET.w, H);
        for (let y = 12; y < H; y += 20) for (let x = 10; x < W; x += 20) {
          if (x > INSET.x - 8 && y > INSET.y - 24) continue;
          const [dx, dy] = bend(S, P, rings, x, y), far = Math.hypot(dx, dy);
          if (far < 0.8) { U.circle(ctx, x, y, 1, '#ffffff50'); continue; }
          const k = Math.min(far * 1.6, 24) / far; U.arrow(ctx, x, y, x + dx * k, y + dy * k, far > 8 ? C.yellow : C.info, 2);
        }
      }
      // The interface comes last, so a blast goes past it without touching it.
      for (let k = 0; k < 3; k++) U.prop(ctx, 'heart', 26 + k * 27, 40, 24);
      if (!map) {
        const { x, y, w, h } = INSET; ctx.strokeStyle = '#fff6df'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
        U.tag(ctx, x + w / 2, y - 8, U.phone ? 'The map' : 'Distortion map', C.ink);
      }
    },
  });
})();
