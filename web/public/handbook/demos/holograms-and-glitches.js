// The bridge of a ship: a captain reports as a hologram made of a bright edge, scan lines and a slight flicker.
// A magnet near the picture, or a weak signal, slides its rows, misplaces its blocks and pulls its colors apart.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, W = U.W, T = GL.T;
  const H = 360, SIZE = 2, TALL = 1.95; // TALL: the captain, in meters
  const MIDDLE = { x: 320, y: 160 }, LENS = { x: 320, y: 281 };

  function paint(g) {
    g.scale(SIZE, SIZE);
    const r = U.rng(11), fill = (c, draw) => { g.fillStyle = c; g.beginPath(); draw(); g.fill(); };
    const wall = g.createLinearGradient(0, 0, 0, 300); wall.addColorStop(0, '#2b2036'); wall.addColorStop(1, '#4a2f45'); g.fillStyle = wall; g.fillRect(0, 0, W, H);
    // one wide window
    const frame = () => g.roundRect(40, 22, 560, 196, 74); fill('#8a5560', () => g.roundRect(30, 12, 580, 216, 84)); fill('#5d3a4c', () => g.roundRect(35, 18, 570, 205, 79));
    g.save(); g.beginPath(); frame(); g.clip();
    const sky = g.createLinearGradient(0, 20, 0, 220); sky.addColorStop(0, '#0b0d24'); sky.addColorStop(1, '#241a40'); g.fillStyle = sky; g.fillRect(40, 20, 560, 200);
    for (let k = 0; k < 130; k++) U.circle(g, 40 + r() * 560, 20 + r() * 200, 0.4 + r() * 1.1, `rgba(255,${220 + r() * 35},${200 + r() * 55},${0.3 + r() * 0.6})`);
    const glow = g.createRadialGradient(128, 96, 30, 128, 96, 110); glow.addColorStop(0, '#ff9a5a55'); glow.addColorStop(1, '#ff9a5a00'); g.fillStyle = glow; g.fillRect(40, 20, 260, 200);
    const ringHalf = (from) => { g.strokeStyle = '#f5cf9b'; g.lineWidth = 6; g.beginPath(); g.ellipse(128, 96, 76, 17, -0.3, from, from + Math.PI); g.stroke(); g.strokeStyle = '#b9755f'; g.lineWidth = 2; g.beginPath(); g.ellipse(128, 96, 66, 13, -0.3, from, from + Math.PI); g.stroke(); };
    ringHalf(Math.PI); const ball = g.createRadialGradient(112, 76, 6, 130, 98, 54); ball.addColorStop(0, '#ffd08a'); ball.addColorStop(0.5, '#ec7b52'); ball.addColorStop(1, '#642347'); U.circle(g, 128, 96, 44, ball);
    ringHalf(0); U.circle(g, 524, 74, 13, '#9fa7c9'); U.circle(g, 519, 70, 3, '#7c84a8'); U.circle(g, 529, 79, 2, '#7c84a8'); g.restore();
    for (const x of [214, 426]) fill('#5d3a4c', () => g.rect(x - 4, 18, 8, 204));
    // floor, and lamps along the wall
    const floor = g.createLinearGradient(0, 262, 0, H); floor.addColorStop(0, '#3a2438'); floor.addColorStop(1, '#1d1424'); g.fillStyle = floor; g.fillRect(0, 262, W, 100); g.fillStyle = '#7b4c58'; g.fillRect(0, 260, W, 3);
    for (let k = 0; k < 12; k++) U.circle(g, 40 + k * 51, 244, 3.5, ['#ffb35c', '#ff6d5e', '#ffd98a'][k % 3]);
    // the round table with the projector in the middle
    fill('#00000055', () => g.ellipse(320, 346, 190, 18, 0, 0, 7)); fill('#2c1a2a', () => { g.moveTo(246, 310); g.lineTo(394, 310); g.lineTo(374, 350); g.lineTo(266, 350); });
    fill('#7a4536', () => g.ellipse(320, 303, 178, 27, 0, 0, 7)); const wood = g.createRadialGradient(320, 286, 10, 320, 294, 178); wood.addColorStop(0, '#86c9d8'); wood.addColorStop(0.3, '#8c6a68'); wood.addColorStop(1, '#a55f43'); fill(wood, () => g.ellipse(320, 294, 178, 26, 0, 0, 7));
    fill('#3c2a3a', () => g.ellipse(320, 290, 58, 11, 0, 0, 7)); fill('#d8a657', () => g.ellipse(320, 286, 52, 9.5, 0, 0, 7)); fill('#1d2c44', () => g.ellipse(320, 284, 42, 7, 0, 0, 7)); fill('#d9fbff', () => g.ellipse(320, 284, 30, 4.4, 0, 0, 7));
  }

  // The captain. The red of each part says how much light it gives on its own.
  function captain() {
    const ball = new T.SphereGeometry(1, 24, 16), tube = (a, b) => new T.CylinderGeometry(a, b, 1, 24), part = () => new D.Batch(), tone = (v) => new T.Color(v, v, v);
    const body = part(), head = part(), arm = part(), low = tone(0.25), mid = tone(0.55), high = tone(1);
    for (const s of [-1, 1]) { body.add(tube(0.1, 0.085), low, s * 0.13, 0.27, 0, 1, 0.5, 1).add(ball, mid, s * 0.13, 0.05, 0.05, 0.11, 0.07, 0.17); body.add(ball, high, s * 0.33, 1.1, 0, 0.13, 0.055, 0.12); }
    body.add(tube(0.25, 0.34), low, 0, 0.74, 0, 1, 0.72, 0.72).add(ball, low, 0, 1.08, 0, 0.33, 0.14, 0.2).add(tube(0.305, 0.315), high, 0, 0.66, 0, 1, 0.06, 0.74);
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) body.add(ball, high, s * 0.08, 0.8 + k * 0.11, 0.205, 0.022);
    body.add(tube(0.075, 0.065), low, -0.42, 0.9, 0.02, 1, 0.42, 1, 0, -0.18).add(ball, mid, -0.46, 0.66, 0.03, 0.085); // the arm at rest
    head.add(ball, low, 0, 0.2, 0, 0.27, 0.27, 0.25).add(ball, mid, 0, 0.17, 0.25, 0.055, 0.05, 0.06);
    for (const s of [-1, 1]) head.add(ball, high, s * 0.1, 0.24, 0.225, 0.032, 0.05, 0.03).add(ball, high, s * 0.085, 0.1, 0.235, 0.1, 0.04, 0.045, 0, s * -0.3).add(ball, mid, s * 0.265, 0.19, 0, 0.045, 0.07, 0.05);
    head.add(tube(0.27, 0.26), high, 0, 0.36, 0, 1, 0.07, 1).add(tube(0.35, 0.27), low, 0, 0.45, 0, 1, 0.12, 1).add(tube(0.35, 0.35), mid, 0, 0.515, 0, 1, 0.02, 1).add(ball, mid, 0, 0.345, 0.25, 0.2, 0.025, 0.13).add(ball, high, 0, 0.45, 0.31, 0.05);
    arm.add(tube(0.075, 0.07), low, 0, -0.14, 0, 1, 0.3, 1).add(ball, low, 0, -0.3, 0, 0.078); const fore = part(); fore.add(tube(0.07, 0.062), low, 0, 0.16, 0, 1, 0.3, 1).add(ball, mid, 0, 0.36, 0, 0.085);
    return { body, head, arm, fore };
  }

  const FULL = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const LIGHT_V = 'attribute vec3 color; varying vec3 vN, vEye; varying float vH, vTone; void main(){ vec4 w=modelMatrix*vec4(position,1.); vH=w.y; vTone=color.r; vN=mat3(modelMatrix)*normal; vEye=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  const LIGHT_F = `
    precision highp float; uniform float uTime, uRim, uLines; varying vec3 vN, vEye; varying float vH, vTone;
    void main(){
      float rim=pow(1.-clamp(dot(normalize(vN),normalize(vEye)),0.,1.),2.2);
      float wave=.5+.5*cos(6.2832*(vH*19.-uTime*1.6)), thin=fwidth(vH*19.), line=mix(wave,.5,clamp(thin*4.-1.,0.,1.));
      float light=(.14+vTone*.42+rim*1.15*uRim)*(1.-.62*uLines*(1.-line));
      gl_FragColor=vec4(vec3(light),1.);
    }`;
  const MIX = `
    precision highp float; uniform sampler2D uBack, uFigure; uniform float uTime, uWeak, uRows, uBlocks; uniform vec3 uPull; varying vec2 vUv;
    float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    float figure(vec2 p){ return p.x<0.||p.x>640.||p.y<0.||p.y>360. ? 0. : texture2D(uFigure,vec2(p.x/640.,1.-p.y/360.)).r; }
    void main(){
      vec2 p=vec2(vUv.x*640.,(1.-vUv.y)*360.), q=p; vec3 c=texture2D(uBack,p/vec2(640.,360.)).rgb;
      float near=uPull.z*exp(-dot(p-uPull.xy,p-uPull.xy)/5200.); // the magnet drags the lines next to it
      q-=(uPull.xy-p)*near*.55;
      float beat=floor(uTime*12.), weak=clamp(uWeak+near*.25,0.,1.), split=weak*weak*16.;
      float row=floor(p.y/6.), pick=hash(vec3(row,beat,1.)), wide=hash(vec3(floor(p.y/26.),beat,4.));
      if(uRows>.5){
        if(pick<weak*.8) q.x+=(hash(vec3(row,beat,2.))-.5)*weak*90.;
        if(wide<weak*.55) q.x+=(wide/max(weak*.55,.01)-.5)*weak*110.;
      } else split=0.;
      if(uBlocks>.5){
        vec2 cell=floor(p/vec2(26.,18.)); float slow=floor(uTime*7.);
        if(hash(vec3(cell,slow))<weak*.72) q+=floor((vec2(hash(vec3(cell,slow+3.)),hash(vec3(cell,slow+9.)))-.5)*weak*7.)*vec2(26.,18.);
      }
      vec3 f=vec3(figure(q+vec2(split,0.)),figure(q),figure(q-vec2(split,0.)));
      float grain=hash(vec3(floor(p/2.),beat+50.)), lost=smoothstep(.45,1.,weak); f*=mix(1.,step(lost*.9,grain)*1.25,lost);
      // the light that leaves the lens
      float up=(${LENS.y}.-p.y)/250., side=abs(p.x-${LENS.x}.)/(38.+up*92.), cone=up>0.&&up<1. ? smoothstep(1.,.55,side)*(1.-up) : 0.;
      float calm=1.+.03*sin(uTime*23.)*sin(uTime*9.1);
      c+=vec3(.20,.95,1.)*f*vec3(split>1.?2.6:1.,1.,1.)*calm*1.15+vec3(.1,.5,.62)*cone*(.34+.3*weak*(grain-.5));
      gl_FragColor=vec4(c,1.);
    }`;

  let view;
  function build() {
    const V = (v) => ({ value: v }), back = GL.canvasTex(W * SIZE, H * SIZE, paint, { srgb: false, mips: false }); back.flipY = false;
    const scene = new T.Scene(), shape = { uTime: V(0), uRim: V(1), uLines: V(1) }, skin = new T.ShaderMaterial({ uniforms: shape, vertexShader: LIGHT_V, fragmentShader: LIGHT_F });
    const man = new T.Group(), neck = new T.Group(), shoulder = new T.Group(), elbow = new T.Group(); scene.add(man); man.add(neck, shoulder); shoulder.add(elbow);
    const parts = captain(); for (const [name, to] of [['body', man], ['head', neck], ['arm', shoulder], ['fore', elbow]]) parts[name].build(to, skin);
    neck.position.set(0, 1.19, 0); shoulder.position.set(0.37, 1.07, 0.02); elbow.position.set(0, -0.3, 0);
    const cam = new T.PerspectiveCamera(30, W / H, 0.1, 20); cam.position.set(0, 1.35, 5.1); cam.lookAt(0, 0.79, 0); cam.updateMatrixWorld();
    const over = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), film = new T.WebGLRenderTarget(W * SIZE, H * SIZE, { depthBuffer: true, samples: 4 });
    const u = { uBack: V(back), uFigure: V(film.texture), uTime: V(0), uWeak: V(0), uRows: V(1), uBlocks: V(1), uPull: V(new T.Vector3()) };
    const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: FULL, fragmentShader: MIX, depthTest: false, depthWrite: false })); sheet.frustumCulled = false; over.add(sheet);
    return { scene, shape, man, neck, shoulder, elbow, cam, over, flat, film, u, back: new T.Color() };
  }

  function magnet(ctx, x, y, angle) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.lineCap = 'butt';
    const bow = (c, w, dx = 0) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-26, -15 + dx); ctx.lineTo(0, -15 + dx); ctx.arc(0, dx, 15, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-26, 15 + dx); ctx.stroke(); };
    bow('#00000050', 15, 4); bow('#8f1d2c', 15); bow('#ef4b4b', 11); bow('#ff9a8c', 2.5, -3);
    for (const s of [-1, 1]) { ctx.fillStyle = '#e8edf2'; ctx.fillRect(-30, s * 15 - 7.5, 12, 15); ctx.fillStyle = '#9aa7b5'; ctx.fillRect(-30, s * 15 + 3.5, 12, 4); }
    ctx.restore();
  }

  define('holograms-and-glitches', {
    h: H,
    tip: 'Drag the magnet near the captain',
    hint: 'Drag the magnet to the captain and watch the picture break. Then lower the signal until you cannot tell what they are doing. Switch off the bright edge and the scan lines to see what each one adds.',
    params: [
      { k: 'signal', label: 'Signal', min: 0, max: 100, step: 5, v: 100, unit: '%' },
      { k: 'fault', label: 'What breaks', type: 'select', options: ['Rows and blocks', 'Rows and color', 'Blocks'], v: 'Rows and blocks' },
      { k: 'rim', label: 'Bright edge', type: 'bool', v: true },
      { k: 'lines', label: 'Scan lines', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, x: 540, y: 150, pull: 0, weak: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      let to = null;
      if (I.auto) { const a = 0.5 - 0.5 * Math.cos(S.t * 1.02); to = [556 - 138 * a * a, 176 - 66 * a]; } // closest after about 3 seconds
      else if (I.mouse.down) to = [I.mouse.x, I.mouse.y];
      if (to) { const k = 1 - Math.exp(-14 * dt); S.x += (U.clamp(to[0], 24, W - 24) - S.x) * k; S.y += (U.clamp(to[1], 24, H - 24) - S.y) * k; }
      const far = Math.hypot(S.x - MIDDLE.x, (S.y - MIDDLE.y) * 0.75);
      S.pull = 1 - U.clamp((far - 40) / 170, 0, 1);
      const weak = 1 - (P.signal / 100) * (1 - 0.85 * S.pull * S.pull);
      S.weak += (weak - S.weak) * (1 - Math.exp(-10 * dt));
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', W / 2, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { scene, shape, man, neck, shoulder, elbow, cam, over, flat, film, u, back } = view, r = GL.get(), t = S.t;
      shape.uTime.value = u.uTime.value = t; shape.uRim.value = P.rim ? 1 : 0; shape.uLines.value = P.lines ? 1 : 0;
      u.uWeak.value = S.weak; u.uRows.value = P.fault !== 'Blocks' ? 1 : 0; u.uBlocks.value = P.fault !== 'Rows and color' ? 1 : 0; u.uPull.value.set(S.x, S.y, S.pull);
      // salute, then point while talking
      const u1 = (t % 7) / 7, salute = U.clamp(Math.min(u1 * 9, (0.62 - u1) * 9), 0, 1), s = salute * salute * (3 - 2 * salute), talk = Math.sin(t * 5) * (1 - s);
      man.rotation.y = Math.sin(t * 0.5) * 0.35; neck.rotation.set(talk * 0.05, Math.sin(t * 0.8) * 0.2, 0);
      shoulder.rotation.set(0, 0, U.lerp(0.25 + talk * 0.06, 1.65, s)); elbow.rotation.set(0, 0, U.lerp(-0.95 + talk * 0.3, -0.9, s));
      r.getClearColor(back); const alpha = r.getClearAlpha(); r.setClearColor(0x000000, 1); r.setRenderTarget(film); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.setClearColor(back, alpha);
      GL.render(ctx, over, flat, 0, 0, W, H);

      U.hero(ctx, 92, 346, { h: 92, color: C.yellow, face: 1 });
      U.hero(ctx, 556, 348, { h: 104, color: C.violet, face: -1, kind: 'brute' });
      const good = 1 - S.weak, tint = good > 0.66 ? C.good : good > 0.33 ? C.yellow : C.bad;
      for (let k = 0; k < 5; k++) { ctx.fillStyle = good * 5 > k + 0.02 ? tint : '#ffffff26'; ctx.beginPath(); ctx.roundRect(286 + k * 14, 341 - k * 4, 10, 8 + k * 4, 2); ctx.fill(); }
      magnet(ctx, S.x, S.y, Math.atan2(S.y - MIDDLE.y, S.x - MIDDLE.x));
    },
  });
})();
