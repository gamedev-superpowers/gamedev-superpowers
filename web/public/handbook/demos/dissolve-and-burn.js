// Dissolve and burn. A sheet of paper lies above a desk, and a match sets fire to it where the visitor touches it.
// Every pixel has an order, made of noise and the way to the wound. A threshold climbs past it: glow, char and the hole are one comparison.
(() => {
  const { U, define, GL } = window.Demo;
  const { C } = U, T = GL.T, W = U.W, H = 360, TAU = Math.PI * 2;
  const PX = 34, PY = 34, PW = 420, PH = 292; // the sheet, in canvas pixels
  const IX = 484, IY = 214, IW = 132, IH = 92; // the small picture of the order
  const NW = 210, NH = 146, MOST = 4; // size of the noise, and how many places can burn at once
  const BURN = 4.6; // seconds from the first spark to nothing
  const KINDS = ['Clouds', 'Cells', 'Fibers'];

  const clouds = (x, y, s) => U.vnoise(x, y, s) * 0.55 + U.vnoise(x * 2.1, y * 2.1, s + 1) * 0.27 + U.vnoise(x * 4.3, y * 4.3, s + 2) * 0.13 + U.vnoise(x * 9, y * 9, s + 3) * 0.05;
  function cells(x, y) {
    let near = 9;
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) near = Math.min(near, Math.hypot(cx + i + U.hash(cx + i, cy + j, 5) - x, cy + j + U.hash(cx + i, cy + j, 6) - y));
    return near;
  }
  const RAW = {
    Clouds: (x, y) => clouds(x / 24, y / 24, 3),
    Cells: (x, y) => 1 - cells(x / 21, y / 21) + 0.06 * U.vnoise(x / 3, y / 3, 8),
    Fibers: (x, y) => clouds(x / 70 + y / 90, y / 5.5 - x / 40, 11),
  };
  // Every value is replaced by its rank, so the same share of the paper goes in every second whatever the noise.
  const made = {};
  function noise(kind) {
    return (made[kind] ||= (() => {
      const raw = new Float32Array(NW * NH), out = new Float32Array(NW * NH);
      for (let i = 0; i < raw.length; i++) raw[i] = RAW[kind](i % NW, Math.floor(i / NW));
      Array.from(raw.keys()).sort((a, b) => raw[a] - raw[b]).forEach((i, rank) => { out[i] = rank / raw.length; });
      const bytes = new Uint8Array(raw.length * 4);
      // Two bytes for each value: with one, the edge of the fire moves in visible steps.
      out.forEach((v, i) => { const a = Math.floor(v * 255); bytes[i * 4] = a; bytes[i * 4 + 1] = Math.floor((v * 255 - a) * 255); bytes[i * 4 + 3] = 255; });
      const tex = new T.DataTexture(bytes, NW, NH, T.RGBAFormat);
      tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true;
      return { out, tex };
    })());
  }

  function canvas(w, h, paint) {
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
    const g = c.getContext('2d'); g.scale(2, 2); paint(g, w, h);
    const tex = new T.CanvasTexture(c); tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
    return tex;
  }

  function desk(g) {
    g.fillStyle = '#2b1b22'; g.fillRect(0, 0, W, H);
    const r = U.rng(4);
    for (let p = 0; p < 5; p++) {
      const y = p * 74 - 6;
      g.fillStyle = ['#3a242a', '#34202a', '#3e282c', '#36222a', '#3b262b'][p]; g.fillRect(0, y, W, 72);
      g.lineWidth = 1;
      for (let k = 0; k < 15; k++) {
        const ly = y + 3 + k * 4.7, a = r() * 6;
        g.strokeStyle = k % 3 ? 'rgba(20,8,16,.22)' : 'rgba(255,190,150,.05)';
        g.beginPath(); for (let x = 0; x <= W; x += 16) g.lineTo(x, ly + Math.sin(x / 90 + a) * 2.4); g.stroke();
      }
      g.fillStyle = '#1b1017'; g.fillRect(0, y + 72, W, 2);
    }
    const v = g.createRadialGradient(330, 150, 90, 320, 180, 420);
    v.addColorStop(0, 'rgba(255,170,90,.16)'); v.addColorStop(1, 'rgba(8,3,14,.66)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }

  function sheet(g, tint, seed) {
    g.fillStyle = tint; g.fillRect(0, 0, PW, PH);
    const r = U.rng(seed);
    for (let i = 0; i < 46; i++) {
      const x = r() * PW, y = r() * PH, s = 20 + r() * 60, b = g.createRadialGradient(x, y, 0, x, y, s);
      b.addColorStop(0, r() < 0.5 ? 'rgba(150,90,40,.07)' : 'rgba(255,255,240,.09)'); b.addColorStop(1, 'rgba(200,150,90,0)');
      g.fillStyle = b; g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    g.fillStyle = 'rgba(90,50,20,.10)';
    for (const x of [PW / 3, (PW * 2) / 3]) { g.fillRect(x, 0, 2, PH); }
    g.fillRect(0, PH / 2, PW, 2);
  }
  const line = (g, pts, color, width, dash = []) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); g.setLineDash([]); };
  const blob = (g, x, y, rx, ry, seed, fill, stroke) => {
    g.beginPath();
    for (let a = 0; a < 60; a++) { const n = 0.78 + 0.44 * U.vnoise(Math.cos((a / 60) * TAU) * 2 + 9, Math.sin((a / 60) * TAU) * 2 + 9, seed); g.lineTo(x + Math.cos((a / 60) * TAU) * rx * n, y + Math.sin((a / 60) * TAU) * ry * n); }
    g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); }
  };
  const PICTURES = [
    (g) => { // a treasure map
      sheet(g, '#ecd6a2', 1);
      g.fillStyle = '#7fb9ae'; g.fillRect(16, 16, PW - 32, PH - 32);
      for (let i = 0; i < 26; i++) { const x = 30 + U.hash(i, 1) * 350, y = 34 + U.hash(i, 2) * 220; g.strokeStyle = 'rgba(255,255,240,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 3.5, 5.9); g.arc(x + 13, y, 7, 3.5, 5.9); g.stroke(); }
      for (const [grow, color] of [[14, 'rgba(240,226,180,.4)'], [0, '#e7c884']]) { blob(g, 158, 150, 118 + grow, 104 + grow, 3, color, grow ? null : '#6a4128'); blob(g, 332, 92, 58 + grow, 48 + grow, 7, color, grow ? null : '#6a4128'); }
      for (const [x, y, s] of [[104, 122, 34], [136, 106, 44], [168, 124, 32]]) { g.beginPath(); g.moveTo(x - s / 1.5, y + 14); g.lineTo(x, y - s); g.lineTo(x + s / 1.5, y + 14); g.closePath(); g.fillStyle = '#b06a4a'; g.fill(); g.strokeStyle = '#6a4128'; g.lineWidth = 2.5; g.stroke(); g.beginPath(); g.moveTo(x - s / 4, y - s * 0.56); g.lineTo(x, y - s); g.lineTo(x + s / 4, y - s * 0.56); g.fillStyle = '#fff4d8'; g.fill(); }
      for (const [x, y] of [[106, 186], [128, 198], [150, 184], [320, 76], [344, 70]]) { g.fillStyle = '#6a4128'; g.fillRect(x - 2, y, 4, 12); U.circle(g, x, y - 4, 11, '#5f8b57', '#39593e'); }
      line(g, [[86, 214], [120, 222], [170, 214], [206, 188], [226, 150], [270, 126], [322, 110]], '#a8342c', 5, [3, 11]);
      line(g, [[326, 94], [346, 114]], '#c02f2a', 8); line(g, [[346, 94], [326, 114]], '#c02f2a', 8);
      g.save(); g.translate(340, 216); // the wind rose
      for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); const long = i % 2 ? 40 : 24; g.beginPath(); g.moveTo(0, -long); g.lineTo(7, -7); g.lineTo(-7, -7); g.fillStyle = i % 2 ? '#7d3b2f' : '#ecd6a2'; g.fill(); }
      U.circle(g, 0, 0, 9, '#ecd6a2', '#6a4128'); g.restore();
    },
    (g) => { // a moon moth
      sheet(g, '#26385e', 2);
      g.fillStyle = '#1b2a4c'; g.fillRect(16, 16, PW - 32, PH - 32); g.strokeStyle = '#e9c983'; g.lineWidth = 3; g.strokeRect(24, 24, PW - 48, PH - 48);
      for (let i = 0; i < 46; i++) U.circle(g, 36 + U.hash(i, 3) * 348, 36 + U.hash(i, 4) * 220, 0.8 + U.hash(i, 5) * 1.8, '#f4e6bd');
      U.circle(g, 210, 92, 50, '#f4e0a4'); U.circle(g, 228, 82, 44, '#1b2a4c');
      for (const s of [-1, 1]) {
        g.save(); g.translate(210, 160); g.scale(s, 1);
        g.beginPath(); g.moveTo(4, 14); g.bezierCurveTo(50, 20, 96, 30, 78, 72); g.bezierCurveTo(66, 96, 24, 60, 4, 30); g.fillStyle = '#d9785a'; g.fill();
        g.beginPath(); g.moveTo(4, 8); g.bezierCurveTo(40, -66, 128, -76, 146, -40); g.bezierCurveTo(150, 0, 84, 36, 4, 24); g.fillStyle = '#f0b070'; g.fill(); g.strokeStyle = '#8a3c3c'; g.lineWidth = 3; g.stroke();
        for (const [x, y, q] of [[92, -22, 17], [50, 48, 11]]) { U.circle(g, x, y, q, '#fbe9c0'); U.circle(g, x, y, q * 0.62, '#8a3c3c'); U.circle(g, x + 2, y - 2, q * 0.25, '#fbe9c0'); }
        line(g, [[3, -12], [14, -36], [30, -46]], '#f0b070', 3); g.restore();
      }
      g.beginPath(); g.ellipse(210, 176, 11, 36, 0, 0, TAU); g.fillStyle = '#fbe3b8'; g.fill();
      for (let i = 0; i < 4; i++) { g.fillStyle = '#b55c4c'; g.fillRect(201, 172 + i * 9, 18, 4); }
    },
    (g) => { // a fish and the sun
      sheet(g, '#f3e7cf', 5);
      U.circle(g, 300, 96, 52, '#e2543f');
      for (let j = 0; j < 4; j++) for (let i = -1; i < 9; i++) { const x = i * 56 + (j % 2) * 28, y = 218 + j * 24; for (const [q, color] of [[34, '#2e5d7d'], [25, '#f3e7cf'], [18, '#2e5d7d'], [9, '#f3e7cf']]) { g.beginPath(); g.arc(x, y + 12, q, Math.PI, TAU); g.fillStyle = color; g.fill(); } }
      g.save(); g.translate(170, 128); g.rotate(-0.35);
      g.beginPath(); g.moveTo(-62, 0); g.quadraticCurveTo(-118, -52, -128, -18); g.quadraticCurveTo(-112, 0, -130, 34); g.quadraticCurveTo(-98, 48, -62, 6); g.fillStyle = '#d98437'; g.fill();
      g.beginPath(); g.moveTo(100, 0); g.bezierCurveTo(60, -62, -30, -50, -76, 0); g.bezierCurveTo(-30, 52, 60, 54, 100, 0); g.fillStyle = '#ee9d45'; g.fill(); g.strokeStyle = '#2b2f45'; g.lineWidth = 3; g.stroke();
      for (let i = 0; i < 5; i++) for (let j = -1; j < 2; j++) { g.strokeStyle = '#b8612b'; g.beginPath(); g.arc(-36 + i * 20, j * 17, 10, -1.2, 1.2); g.stroke(); }
      U.circle(g, 72, -9, 8, '#fff8e6'); U.circle(g, 74, -9, 4, '#2b2f45'); g.restore();
    },
  ];

  let view;
  function build() {
    const u = {
      desk: { value: canvas(W, H, desk) }, paper: { value: null }, order: { value: null },
      wounds: { value: Array.from({ length: MOST }, () => new T.Quaternion(0, 0, 1, 9)) }, // four numbers each: x, y, how far its fire can go, when it began
      cut: { value: 0 }, edge: { value: 0.1 }, turn: { value: 0.6 }, same: { value: 1 }, rise: { value: 0 }, time: { value: 0 },
    };
    const material = new T.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 at; void main(){ at=vec2(uv.x*640.,(1.-uv.y)*360.); gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
        uniform sampler2D desk, paper, order; uniform vec4 wounds[${MOST}]; uniform float cut, edge, turn, same, rise, time; varying vec2 at;
        const vec2 SIZE=vec2(${PW}.,${PH}.);
        float when(vec2 p){
          vec4 s=texture2D(order,p/SIZE); float n=s.r+s.g/255., first=9.;
          for(int i=0;i<${MOST};i++) first=min(first,mix(n,distance(p,wounds[i].xy)/wounds[i].z,turn)+wounds[i].w);
          return first;
        }
        float inside(vec2 p,float soft){ vec2 q=min(p,SIZE-p); return smoothstep(-soft,soft,min(q.x,q.y)); }
        float hot(vec2 p){ float d=when(p)-cut; return inside(p,.7)*step(0.,d)*clamp(1.-d/(edge*.4),0.,1.); }
        void main(){
          vec2 p=at-vec2(${PX}.,${PY}.)+vec2(0.,rise);
          vec3 c=texture2D(desk,vec2(at.x/640.,1.-at.y/360.)).rgb;
          vec2 ps=p-vec2(9.,13.)-rise*.12;
          float shade=inside(ps,7.)*mix(1.,smoothstep(-.015,.03,when(ps)-cut),same);
          c*=1.-.66*shade;
          float d=when(p)-cut, in0=inside(p,.7), aa=max(fwidth(d),1e-4);
          float burning=step(.0002,edge);
          c+=vec3(1.,.36,.08)*.55*exp(-abs(d)*16.)*step(d,0.)*inside(p,14.)*burning*step(-.9,cut);   // the fire lights the desk
          vec3 ink=texture2D(paper,vec2(p.x/SIZE.x,1.-p.y/SIZE.y)).rgb;
          float x=clamp(d/edge,0.,1.);
          ink=mix(vec3(.07,.035,.03),ink,mix(1.,smoothstep(.42,1.,x),burning));
          float glow=clamp(1.-x/.4,0.,1.)*burning;
          ink+=vec3(1.9,.72,.16)*glow*(.85+.15*sin(time*17.+p.x*.3+p.y*.2));
          c=mix(c,ink,in0*clamp(d/aa+.5,0.,1.));
          float fire=0., grain=fract(52.983*fract(dot(floor(at*2.),vec2(.0671,.00584)))); // the grain hides the steps of the loop
          for(int k=1;k<9;k++){ float f=float(k)-grain; vec2 q=p+vec2(sin(time*6.+p.y*.07+p.x*.045)*f*.75,f*4.4); fire+=hot(q)*(1.-f/9.); }
          fire*=burning*(.55+.45*sin(p.x*.21+time*9.)*sin(p.x*.083-time*5.));
          c+=vec3(1.,.5,.12)*min(fire*.42,.9)+vec3(.5,.45,.25)*max(0.,fire*.3-.35);
          vec2 i=(at-vec2(${IX}.,${IY}.));
          if(i.x>=0.&&i.y>=0.&&i.x<=${IW}.&&i.y<=${IH}.){
            vec2 q=i/vec2(${IW}.,${IH}.)*SIZE; float o=when(q), e=o-cut;
            float v=clamp(wounds[0].w>8.?texture2D(order,q/SIZE).r:o,0.,1.);
            c=mix(vec3(.10,.08,.13),vec3(.96,.93,.86),v);
            if(e<0.) c=vec3(.055,.03,.06); else if(e<max(edge*.45,.012)) c=vec3(1.,.53,.16);
          }
          gl_FragColor=vec4(c,1.);
        }`,
    });
    const scene = new T.Scene(), quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false; scene.add(quad);
    return { scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), u, papers: PICTURES.map((paint) => canvas(PW, PH, paint)) };
  }

  const cutOf = (S, P) => S.amount * (1 + P.edge) - P.edge;
  function when(S, P, x, y) { // the same sum as in the shader, for the sparks
    const n = noise(P.noise).out[U.clamp(Math.floor((y / PH) * NH), 0, NH - 1) * NW + U.clamp(Math.floor((x / PW) * NW), 0, NW - 1)];
    let first = 9;
    for (const w of S.wounds) first = Math.min(first, U.lerp(n, Math.hypot(x - w.x, y - w.y) / w.far, P.turn) + w.since);
    return first;
  }
  function light(S, P, x, y) {
    const w = { x, y, far: Math.hypot(Math.max(x, PW - x), Math.max(y, PH - y)), since: S.wounds.length ? S.amount * (1 + P.edge) : 0 };
    if (S.wounds.length < MOST) S.wounds.push(w);
  }
  const SPOTS = [[120, 218], [300, 70], [210, 250], [60, 60]];
  const ease = (t) => 1 - (1 - U.clamp(t, 0, 1)) ** 3;

  define('dissolve-and-burn', {
    h: H,
    tip: 'Touch the paper to light it',
    hint: 'Touch the paper and the fire starts there. In the small picture, dark spots go first. Set the direction to 0 to burn by noise alone, and switch off the test in the shadow to see what people forget.',
    params: [
      { k: 'noise', label: 'Noise', type: 'select', options: KINDS, v: 'Clouds' },
      { k: 'turn', label: 'Spreads from the touch', min: 0, max: 1, step: 0.05, v: 0.7 },
      { k: 'edge', label: 'Burning edge', min: 0, max: 0.3, step: 0.01, v: 0.12 },
      { k: 'same', label: 'Shadow burns too', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, page: 0, age: 0, amount: 0, wounds: [], sparks: [], over: 0, idle: 0, mx: 420, my: 90, r: U.rng(9) }),
    update(S, dt, P, I) {
      S.t += dt; S.age += dt;
      const [sx, sy] = SPOTS[S.page % SPOTS.length];
      S.idle = I.auto || I.mouse.down ? 0 : S.idle + dt;
      const self = I.auto || (S.idle > 6 && !S.wounds.length);
      if (self) {
        const go = S.wounds.length ? 0 : ease((S.age - 0.25) / 0.5), k = 1 - Math.exp(-9 * dt);
        S.mx += (U.lerp(560, PX + sx, go) - S.mx) * k; S.my += (U.lerp(120, PY + sy, go) - S.my) * k;
        if (!S.wounds.length && S.age > 0.85) light(S, P, sx, sy);
      } else {
        if (I.mouse.inside) { S.mx = I.mouse.x; S.my = I.mouse.y; }
        const x = I.mouse.x - PX, y = I.mouse.y - PY;
        if (I.mouse.clicked && S.age > 0.3 && S.amount < 0.95 && x > 0 && y > 0 && x < PW && y < PH) light(S, P, x, y);
      }
      if (S.wounds.length) S.amount = Math.min(1, S.amount + dt / BURN);
      const cut = cutOf(S, P);
      if (S.wounds.length && S.amount < 1) for (let i = 0; i < 90; i++) { // pixels about to go throw a spark
        const x = S.r() * PW, y = S.r() * PH, d = when(S, P, x, y) - cut;
        if (d > 0 && d < 0.02 && S.sparks.length < 130) S.sparks.push({ x: PX + x, y: PY + y, vx: (S.r() - 0.5) * 30, vy: -20 - S.r() * 50, life: 0, long: 0.7 + S.r() * 1.3, size: 1 + S.r() * 2.2, ash: S.r() < 0.35 });
      }
      for (const s of S.sparks) { s.life += dt; s.vx += Math.sin(S.t * 3 + s.y * 0.05) * 60 * dt; s.vy -= 26 * dt; s.x += s.vx * dt; s.y += s.vy * dt; }
      S.sparks = S.sparks.filter((s) => s.life < s.long);
      if (S.amount >= 1 && (S.over += dt) > 0.55) { S.page++; S.age = 0; S.amount = 0; S.over = 0; S.wounds = []; }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { u, scene, cam, papers } = view;
      u.paper.value = papers[S.page % papers.length]; u.order.value = noise(P.noise).tex;
      u.wounds.value.forEach((v, i) => { const w = S.wounds[i]; if (w) v.set(w.x, w.y, w.far, w.since); else v.set(0, 0, 1, 9); });
      u.cut.value = S.wounds.length ? cutOf(S, P) : -1; u.edge.value = Math.max(P.edge, 1e-4); u.turn.value = P.turn; u.same.value = P.same ? 1 : 0;
      u.rise.value = (1 - ease(S.age / 0.45)) * 340; u.time.value = S.t % 1000;
      GL.render(ctx, scene, cam, 0, 0, W, H);

      ctx.strokeStyle = '#f3e6c8'; ctx.lineWidth = 5; ctx.strokeRect(IX - 2.5, IY - 2.5, IW + 5, IH + 5);
      U.text(ctx, 'Dark goes first', IX + IW / 2, IY - 14, '#f3e6c8', U.phone ? 15 : 13, 'center');

      for (const s of S.sparks) {
        const k = 1 - s.life / s.long;
        ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = s.ash && k < 0.75 ? '#17101a' : k > 0.6 ? '#ffe39a' : '#ff8a35';
        ctx.fillRect(s.x, s.y, s.size * (s.ash ? 1.5 : 1), s.size);
      }
      ctx.globalAlpha = 1;
      // The match, with its flame at the point that lights the paper.
      const { mx, my } = S, flick = Math.sin(S.t * 23) * 1.5 + Math.sin(S.t * 11) * 1.5;
      const halo = ctx.createRadialGradient(mx, my, 0, mx, my, 60); halo.addColorStop(0, 'rgba(255,180,80,.42)'); halo.addColorStop(1, 'rgba(255,140,50,0)');
      ctx.fillStyle = halo; ctx.fillRect(mx - 60, my - 60, 120, 120);
      ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,8,14,.35)'; ctx.beginPath(); ctx.moveTo(mx + 12, my + 16); ctx.lineTo(mx + 62, my + 72); ctx.stroke();
      ctx.lineWidth = 7; ctx.strokeStyle = '#e2b67c'; ctx.beginPath(); ctx.moveTo(mx + 3, my + 4); ctx.lineTo(mx + 54, my + 58); ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = '#f8dcae'; ctx.beginPath(); ctx.moveTo(mx + 6, my + 4); ctx.lineTo(mx + 54, my + 55); ctx.stroke();
      ctx.lineWidth = 8; ctx.strokeStyle = '#2a171b'; ctx.beginPath(); ctx.moveTo(mx + 2, my + 3); ctx.lineTo(mx + 12, my + 13); ctx.stroke();
      for (const [size, color] of [[1, '#ff8a2e'], [0.66, '#ffd25e'], [0.34, '#fff6d4']]) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(mx + flick, my - 30 * size);
        ctx.bezierCurveTo(mx + 15 * size, my - 8 * size, mx + 12 * size, my + 8, mx + 2, my + 8); ctx.bezierCurveTo(mx - 12 * size, my + 8, mx - 11 * size, my - 8 * size, mx + flick, my - 30 * size); ctx.fill();
      }
    },
  });
})();
