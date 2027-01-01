// Scrolling textures. A toy forge where nothing moves but pictures: the lava, the belt and the force field are still surfaces,
// and every frame a wrapped offset slides their texture along. Two layers at different sizes and speeds make the lava churn.
(() => {
  const { U, define, GL } = window.Demo;
  const { C } = U, T = GL.T, W = U.W, H = 360, TAU = Math.PI * 2;
  const LAVA = { x: 62, y: 62, w: 132, h: 190 }, GATE = { x: 470, y: 150, r: 84 }, BELT = { x: 0, y: 274, w: 640, h: 40 };
  const REPEAT = 80; // pixels of belt in one repeat of its picture
  const SURFACES = ['lava', 'gate', 'belt'];
  const HOME = { lava: { x: 0, y: 0.34 }, gate: { x: 0.16, y: -0.2 }, belt: { x: 0.9, y: 0 } }; // repeats a second

  const wrap = (v) => v - Math.floor(v); // the offset stays between 0 and 1, so it never grows too large to add small steps to

  // Noise that tiles: its cells repeat after `n` cells, so the right edge matches the left one.
  function tile() {
    const size = 128, bytes = new Uint8Array(size * size * 4), raw = new Float32Array(size * size), fade = (t) => t * t * (3 - 2 * t);
    const cell = (x, y, n, s) => { const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j), h = (a, b) => U.hash(a % n, b % n, s); return U.lerp(U.lerp(h(i, j), h(i + 1, j), u), U.lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
    let low = 9, high = 0;
    for (let k = 0; k < raw.length; k++) { const x = (k % size) / size, y = Math.floor(k / size) / size; raw[k] = cell(x * 5, y * 5, 5, 1) * 0.56 + cell(x * 10, y * 10, 10, 2) * 0.28 + cell(x * 20, y * 20, 20, 3) * 0.16; low = Math.min(low, raw[k]); high = Math.max(high, raw[k]); }
    raw.forEach((v, k) => { bytes.fill(((v - low) / (high - low)) * 255, k * 4, k * 4 + 3); bytes[k * 4 + 3] = 255; });
    const t = new T.DataTexture(bytes, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
    return t;
  }

  function room(g) {
    const wall = g.createLinearGradient(0, 0, 0, 280); wall.addColorStop(0, '#2c2350'); wall.addColorStop(1, '#5a3a72'); g.fillStyle = wall; g.fillRect(0, 0, W, H);
    for (let row = 0; row < 10; row++) for (let i = -1; i < 11; i++) { const x = i * 64 + (row % 2) * 32, y = row * 28 - 4; g.fillStyle = `rgba(${U.hash(i, row) < 0.5 ? '255,190,220' : '20,8,50'},${0.03 + U.hash(i, row, 2) * 0.05})`; g.beginPath(); g.roundRect(x + 2, y + 2, 60, 24, 5); g.fill(); }
    // the stone mouth of the lava, and the basin below it
    const { x, y, w, h } = LAVA, warm = g.createRadialGradient(x + w / 2, y + h * 0.6, 40, x + w / 2, y + h * 0.6, 240); warm.addColorStop(0, 'rgba(255,120,50,.5)'); warm.addColorStop(1, 'rgba(255,90,60,0)'); g.fillStyle = warm; g.fillRect(0, 0, 420, 280);
    g.fillStyle = '#3b2b4e'; g.beginPath(); g.roundRect(x - 24, y - 30, w + 48, h + 40, 20); g.fill();
    for (let i = 0; i < 7; i++) for (const s of [0, 1]) { g.fillStyle = ['#8c7596', '#7a6489', '#9b829f'][(i + s) % 3]; g.beginPath(); g.roundRect(s ? x + w + 1 : x - 25, y - 6 + i * 28, 24, 26, 6); g.fill(); g.fillStyle = 'rgba(255,235,240,.16)'; g.fillRect((s ? x + w + 1 : x - 25) + 4, y - 3 + i * 28, 16, 3); }
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#a78ba8', '#8f7799'][i % 2]; g.beginPath(); g.roundRect(x - 25 + i * 36.6, y - 34, 34.5, 30, 7); g.fill(); g.fillStyle = 'rgba(255,240,240,.2)'; g.fillRect(x - 19 + i * 36.6, y - 30, 22, 3); }
    // the ring of the gate
    const { x: gx, y: gy, r } = GATE, cold = g.createRadialGradient(gx, gy, 50, gx, gy, 190); cold.addColorStop(0, 'rgba(90,240,230,.4)'); cold.addColorStop(1, 'rgba(90,240,230,0)'); g.fillStyle = cold; g.fillRect(270, 0, 370, 290);
    g.fillStyle = '#2b2346'; g.beginPath(); g.roundRect(gx - 74, gy + 70, 148, 58, 10); g.fill();
    U.circle(g, gx, gy + 3, r + 25, '#2b2346'); U.circle(g, gx, gy, r + 23, '#d9a05a'); U.circle(g, gx, gy, r + 15, '#b5783f'); U.circle(g, gx, gy, r + 3, '#543352');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26; U.circle(g, gx + Math.cos(a) * (r + 13), gy + Math.sin(a) * (r + 13), 5, '#ffe0a0'); U.circle(g, gx + Math.cos(a) * (r + 13), gy + Math.sin(a) * (r + 13) + 1, 3.4, '#8f5b36'); }
    // the frame of the belt
    g.fillStyle = '#1d1836'; g.fillRect(0, 262, W, 98);
    const metal = g.createLinearGradient(0, 314, 0, 346); metal.addColorStop(0, '#e8b05c'); metal.addColorStop(1, '#a8673f'); g.fillStyle = metal; g.fillRect(0, 314, W, 27); g.fillStyle = 'rgba(255,255,220,.45)'; g.fillRect(0, 314, W, 3); g.fillStyle = '#0f0b20'; g.fillRect(0, 341, W, 19);
  }
  function slats(g) { // one repeat of the belt: what leaves on the right comes in on the left
    g.fillStyle = '#4b5573'; g.fillRect(0, 0, REPEAT, BELT.h);
    for (let i = 0; i < 4; i++) { const s = g.createLinearGradient(i * 20, 0, i * 20 + 20, 0); s.addColorStop(0, '#77839f'); s.addColorStop(0.2, '#59648a'); s.addColorStop(0.9, '#434b6b'); s.addColorStop(1, '#232743'); g.fillStyle = s; g.fillRect(i * 20, 0, 20, BELT.h); }
    g.fillStyle = '#ffce5a'; g.beginPath(); g.moveTo(21, 20); g.lineTo(30, 11); g.lineTo(39, 20); g.lineTo(30, 29); g.fill();
  }
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); draw(g); const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; };

  let view;
  function build() {
    const belt = paint(REPEAT, BELT.h, slats); belt.wrapS = T.RepeatWrapping;
    const two = () => ({ value: new T.Vector2() });
    const u = { room: { value: paint(W, H, room) }, noise: { value: tile() }, belt: { value: belt }, lavaA: two(), lavaB: two(), gateA: two(), gateB: two(), beltA: two(), two: { value: 1 } };
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 at; void main(){ at=vec2(uv.x*640.,(1.-uv.y)*360.); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
        uniform sampler2D room, noise, belt; uniform vec2 lavaA, lavaB, gateA, gateB, beltA; uniform float two; varying vec2 at;
        // One layer is the picture as it is. Two are multiplied, the second at twice the size of the pattern.
        float layers(vec2 uv, vec2 a, vec2 b){ float x=texture2D(noise,uv-a).r, y=texture2D(noise,uv*2.-b).r; return mix(x,clamp(x*y*1.7,0.,1.),two); }
        vec3 lava(float v){ vec3 c=mix(vec3(.20,.05,.13),vec3(.80,.13,.10),smoothstep(.12,.36,v)); c=mix(c,vec3(1.,.48,.10),smoothstep(.36,.62,v)); return mix(c,vec3(1.,.93,.52),smoothstep(.64,.98,v)); }
        void main(){
          vec3 c=texture2D(room,vec2(at.x/640.,1.-at.y/360.)).rgb;
          vec2 p=at-vec2(${LAVA.x}.,${LAVA.y}.);
          if(p.x>0.&&p.x<${LAVA.w}.&&p.y>-4.&&p.y<${LAVA.h}.){
            c=lava(layers(p/vec2(150.,210.),lavaA,lavaB));
            float x=p.x/${LAVA.w}.; c*=.55+.45*smoothstep(0.,.16,x)*smoothstep(1.,.84,x); c*=.5+.5*smoothstep(-4.,22.,p.y);
          }
          vec2 g=(at-vec2(${GATE.x}.,${GATE.y}.))/${GATE.r}.; float r=length(g);
          if(r<1.){
            float v=layers(g*.42+.5,gateA,gateB);
            vec3 f=mix(vec3(.05,.09,.27),vec3(.06,.50,.62),smoothstep(.12,.5,v)); f=mix(f,vec3(.36,.93,.82),smoothstep(.46,.8,v)); f=mix(f,vec3(.93,1.,.97),smoothstep(.74,1.1,v));
            f+=vec3(.2,.7,.75)*pow(r,7.)*.7; c=mix(f,c,smoothstep(.985,1.,r));
          }
          vec2 b=at-vec2(0.,${BELT.y}.);
          if(b.y>0.&&b.y<${BELT.h}.){ c=texture2D(belt,vec2(b.x/${REPEAT}.-beltA.x,1.-b.y/${BELT.h}.)).rgb; c*=.62+.38*smoothstep(0.,13.,b.y); c+=vec3(.5,.16,.05)*.55*exp(-pow((b.x-128.)/110.,2.)); }
          gl_FragColor=vec4(c,1.);
        }`,
    }));
    quad.frustumCulled = false;
    const scene = new T.Scene(); scene.add(quad);
    return { scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), u };
  }

  function hit(x, y) {
    if (y > BELT.y - 46) return 'belt';
    if (Math.hypot(x - GATE.x, y - GATE.y) < GATE.r + 26) return 'gate';
    return x > LAVA.x - 30 && x < LAVA.x + LAVA.w + 30 && y > LAVA.y - 40 ? 'lava' : null;
  }
  const CENTER = { lava: [LAVA.x + LAVA.w / 2, LAVA.y + LAVA.h / 2], gate: [GATE.x, GATE.y], belt: [330, BELT.y + 20] };
  function pointer(ctx, x, y, dx, dy) { // a big arrow with a dark rim
    const long = Math.hypot(dx, dy); if (long < 6) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx)); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(long, -4); ctx.lineTo(long, -13); ctx.lineTo(long + 20, 0); ctx.lineTo(long, 13); ctx.lineTo(long, 4); ctx.lineTo(0, 4); ctx.closePath();
    ctx.strokeStyle = '#1a1030'; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
  }
  const GOODS = ['crate', 'barrel', 'crate', 'chest'];

  define('scrolling-textures', {
    h: H,
    tip: 'Swipe the lava, the gate or the belt',
    hint: 'Nothing here moves but the pictures. Swipe a surface to send its picture that way, faster with a longer swipe. Watch the lava with one layer, then with two.',
    params: [
      { k: 'two', label: 'Two layers', type: 'bool', v: true },
      { k: 'second', label: 'Speed of the second layer', min: 0, max: 4, step: 0.1, v: 1.4, unit: '×' },
      { k: 'speed', label: 'Speed of all', min: 0, max: 3, step: 0.1, v: 1, unit: '×' },
      { k: 'push', label: 'Belt pushes the crates', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, go: structuredClone(HOME), a: { lava: { x: 0, y: 0 }, gate: { x: 0, y: 0 }, belt: { x: 0, y: 0 } }, b: { lava: { x: 0.3, y: 0.1 }, gate: { x: 0.4, y: 0.7 }, belt: { x: 0, y: 0 } }, goods: [90, 260, 430, 600], grab: null, from: null, show: {}, two: 1, sparks: [], r: U.rng(3) }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse;
      if (m.clicked) { S.grab = hit(m.x, m.y); S.from = { x: m.x, y: m.y }; }
      if (!m.down) S.grab = null;
      if (S.grab) {
        const dx = m.x - S.from.x, dy = m.y - S.from.y;
        if (Math.hypot(dx, dy) > 12) { S.go[S.grab] = S.grab === 'belt' ? { x: U.clamp(dx / 90, -2.5, 2.5), y: 0 } : { x: U.clamp(dx / 180, -0.9, 0.9), y: U.clamp(dy / 180, -0.9, 0.9) }; S.show[S.grab] = 1.6; }
      }
      // While nobody has touched it, the second layer leaves for a moment, so the lava is a sliding picture and then alive again.
      const both = P.two && !(I.auto && S.t % 8 > 4.6 && S.t % 8 < 7);
      S.two += ((both ? 1 : 0) - S.two) * (1 - Math.exp(-7 * dt));
      for (const k of SURFACES) {
        const v = S.go[k], a = S.a[k], b = S.b[k];
        a.x = wrap(a.x + v.x * P.speed * dt); a.y = wrap(a.y + v.y * P.speed * dt);
        // Times two, because the second layer repeats twice on the same surface.
        const lean = k === 'lava' ? 0.06 : -0.1;
        b.x = wrap(b.x + (v.x + lean) * 2 * P.second * P.speed * dt); b.y = wrap(b.y + v.y * 2 * P.second * P.speed * dt);
        S.show[k] = Math.max(0, (S.show[k] || 0) - dt);
      }
      // One speed for the picture and for the goods: repeats a second times the length of a repeat.
      if (P.push) for (let i = 0; i < 4; i++) S.goods[i] = ((S.goods[i] + S.go.belt.x * P.speed * REPEAT * dt + 60) % 760 + 760) % 760 - 60;
      if (S.sparks.length < 26 && S.r() < dt * 14) S.sparks.push({ x: LAVA.x + S.r() * LAVA.w, y: 250, vx: (S.r() - 0.5) * 40, vy: -50 - S.r() * 60, life: 1.2 });
      for (const s of S.sparks) { s.life -= dt; s.vy += 60 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
      S.sparks = S.sparks.filter((s) => s.life > 0);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { u, scene, cam } = view, { a, b } = S;
      u.lavaA.value.set(a.lava.x, a.lava.y); u.lavaB.value.set(b.lava.x, b.lava.y); u.gateA.value.set(a.gate.x, a.gate.y); u.gateB.value.set(b.gate.x, b.gate.y); u.beltA.value.set(a.belt.x, 0); u.two.value = S.two;
      GL.render(ctx, scene, cam, 0, 0, W, H);

      // the lip of the basin, in front of the lava
      const { x, y, w, h } = LAVA;
      ctx.fillStyle = '#8c7596'; ctx.beginPath(); ctx.roundRect(x - 32, y + h - 6, w + 64, 24, 9); ctx.fill(); ctx.fillStyle = 'rgba(255,190,120,.55)'; ctx.fillRect(x - 24, y + h - 4, w + 48, 3);
      for (const s of S.sparks) { ctx.globalAlpha = Math.min(1, s.life * 1.6); U.circle(ctx, s.x, s.y, 1.8, s.life > 0.7 ? '#ffe08a' : '#ff8a3c'); }
      ctx.globalAlpha = 1;

      S.goods.forEach((gx, i) => { ctx.fillStyle = 'rgba(12,8,34,.42)'; ctx.beginPath(); ctx.ellipse(gx + 4, BELT.y + 22, 29, 7, 0, 0, TAU); ctx.fill(); U.prop(ctx, GOODS[i], gx, BELT.y + 24, 48); });
      // the rollers turn with the same offset as the picture
      for (let i = 0; i < 9; i++) { const rx = 36 + i * 71, turn = a.belt.x * TAU; U.circle(ctx, rx, 328, 9, '#4a2f45'); U.circle(ctx, rx, 328, 6.5, '#f6d592'); ctx.strokeStyle = '#7d4b3b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(rx - Math.cos(turn) * 6, 328 - Math.sin(turn) * 6); ctx.lineTo(rx + Math.cos(turn) * 6, 328 + Math.sin(turn) * 6); ctx.stroke(); }

      for (const k of SURFACES) if (S.show[k] > 0) {
        const [cx, cy] = CENTER[k], v = S.go[k], long = k === 'belt' ? 34 : 90; ctx.globalAlpha = Math.min(1, S.show[k] * 2);
        pointer(ctx, cx, cy, v.x * long, v.y * long); ctx.globalAlpha = 1;
      }
      U.tag(ctx, x + w / 2, 20, S.two > 0.5 ? 'two layers' : 'one layer', S.two > 0.5 ? C.good : C.bad);
    },
  });
})();
