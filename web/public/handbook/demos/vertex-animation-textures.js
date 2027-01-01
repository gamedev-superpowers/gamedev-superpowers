// Vertex animation textures. The swimming of a koi is stored in a picture: a column for each vertex, a row for each moment.
// The vertex shader reads the picture and moves the fish, so paint on the picture bends every koi in the pond, all in one draw call.
(() => {
  const { U, define, GL } = window.Demo;
  const { C } = U, T = GL.T, W = U.W, H = 360, TAU = Math.PI * 2;
  const ACROSS = 5, ALONG = 21, COLS = ACROSS * ALONG, ROWS = 24; // the mesh, and the pictures of the loop
  const MOST = 300, REACH = 0.34; // koi, and how far a full color moves a vertex, in lengths of the body
  const CARD = { x: 392, y: 54, w: 228, h: 250 }, HERO = { x: 196, y: 176, size: 262 };
  const TURNS = 0.62; // loops a second

  const wide = (s) => 0.012 + 0.125 * Math.sin(Math.PI * Math.min(1, (s * 1.12) ** 0.62)) ** 0.9 + Math.max(0, s - 0.84) * 0.62; // half of the body, from nose to tail
  const mesh = (s) => Math.max(wide(s) + 0.006, 0.27 * U.clamp((s - 0.1) / 0.14, 0, 1) * U.clamp((0.66 - s) / 0.14, 0, 1)); // with room for the fins

  // The bake. Red holds the way to the side, green the way along the body. 0.5 is the rest pose.
  function bake() {
    const tex = new Float32Array(COLS * ROWS * 4);
    for (let f = 0; f < ROWS; f++) for (let v = 0; v < COLS; v++) {
      const s = Math.floor(v / ACROSS) / (ALONG - 1), e = ((v % ACROSS) / (ACROSS - 1)) * 2 - 1, phase = (f / ROWS) * TAU;
      const swing = 0.03 + 0.15 * s * s, side = swing * Math.sin(phase - s * 4.4) - 0.022 * Math.sin(phase - 0.4);
      const bend = (0.3 * s * Math.sin(phase - s * 4.4) - swing * 4.4 * Math.cos(phase - s * 4.4)); // slope, so the ribs stay square to the spine
      const o = (f * COLS + v) * 4;
      tex[o] = 0.5 + side / (2 * REACH); tex[o + 1] = 0.5 + (bend * e * mesh(s) * 0.8) / (2 * REACH); tex[o + 2] = 0.62; tex[o + 3] = 1;
    }
    return tex;
  }

  function skin() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const g = c.getContext('2d'), patch = (x, y, rx, ry, color, seed) => { g.fillStyle = color; g.beginPath(); for (let a = 0; a < 40; a++) { const n = 0.7 + 0.6 * U.vnoise(Math.cos((a / 40) * TAU) * 2 + 7, Math.sin((a / 40) * TAU) * 2 + 7, seed); g.lineTo(x + Math.cos((a / 40) * TAU) * rx * n, y + Math.sin((a / 40) * TAU) * ry * n); } g.fill(); };
    g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 512, 192);
    patch(70, 96, 50, 62, '#f0592f', 1); patch(218, 60, 74, 66, '#f0592f', 2); patch(342, 128, 56, 62, '#f0592f', 3);
    patch(150, 142, 22, 24, '#2b2a3c', 4); patch(288, 52, 20, 20, '#2b2a3c', 5); patch(398, 84, 16, 24, '#2b2a3c', 6);
    g.strokeStyle = 'rgba(120,60,50,.16)'; g.lineWidth = 2;
    for (let x = 96; x < 420; x += 17) for (let y = -8; y < 200; y += 20) { g.beginPath(); g.arc(x + ((y / 20) % 2) * 8, y, 11, -1.3, 1.3); g.stroke(); }
    g.strokeStyle = 'rgba(190,80,50,.5)'; g.lineWidth = 2.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(428, 96 + (i - 4) * 8); g.lineTo(512, 96 + (i - 4) * 23); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(90, 90, 330, 9);
    for (const y of [34, 158]) { g.fillStyle = '#1d1b2b'; g.beginPath(); g.ellipse(46, y, 10, 15, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(43, y - 6, 4, 5); }
    const t = new T.CanvasTexture(c); t.minFilter = T.LinearMipmapLinearFilter; return t;
  }

  let view;
  function build() {
    const place = new Float32Array(COLS * 3), uv = new Float32Array(COLS * 2), id = new Float32Array(COLS), index = [];
    for (let v = 0; v < COLS; v++) {
      const i = Math.floor(v / ACROSS), s = i / (ALONG - 1), e = ((v % ACROSS) / (ACROSS - 1)) * 2 - 1;
      place[v * 3] = 0.5 - s; place[v * 3 + 1] = e * mesh(s); uv[v * 2] = s; uv[v * 2 + 1] = e * mesh(s); id[v] = v;
      if (i < ALONG - 1 && e < 1) index.push(v, v + 1, v + ACROSS, v + 1, v + ACROSS + 1, v + ACROSS);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(place, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setAttribute('column', new T.BufferAttribute(id, 1)); geo.setIndex(index);
    const moves = new T.DataTexture(bake(), COLS, ROWS, T.RGBAFormat, T.FloatType); // filtering stays off: two vertices must never mix
    moves.minFilter = moves.magFilter = T.NearestFilter; moves.needsUpdate = true;
    const u = { moves: { value: moves }, skin: { value: skin() }, clock: { value: 0 }, blend: { value: 1 }, dark: { value: 0 }, hero: { value: 0 } };
    const shader = (dark) => new T.ShaderMaterial({
      uniforms: { ...u, dark: { value: dark } }, side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `
        uniform sampler2D moves; uniform float clock, blend, dark, hero; attribute float column; varying vec2 at; varying float tone;
        void main(){
          float shift=float(gl_InstanceID)==hero?0.:fract(float(gl_InstanceID)*.618);      // every koi starts at its own row
          float f=fract(clock+shift)*${ROWS}., a=floor(f), b=mod(a+1.,${ROWS}.);
          vec2 pa=texelFetch(moves,ivec2(int(column),int(a)),0).rg, pb=texelFetch(moves,ivec2(int(column),int(b)),0).rg;
          vec2 move=(mix(pa,pb,(f-a)*blend)*2.-1.)*${REACH};
          vec4 p=instanceMatrix*vec4(position.xy+move.yx,0.,1.);
          if(dark>.5) p.xy+=vec2(7.,-12.);
          at=uv; tone=float(gl_InstanceID)==hero?0.:fract(float(gl_InstanceID)*.37);
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader: `
        uniform sampler2D skin; uniform float dark; varying vec2 at; varying float tone;
        void main(){
          float s=at.x, y=abs(at.y), half_=.012+.125*pow(sin(3.14159*min(.9999,pow(max(s,0.)*1.12,.62))),.9)+max(0.,s-.84)*.62;
          float px=max(fwidth(at.y),1e-4), body=clamp((half_-y)/px+.5,0.,1.);
          body*=clamp((y-(s-.9)*1.9)/px+.5,0.,1.);                               // the fork in the tail
          vec2 q=vec2(s-.37,y-.165); q=mat2(.72,-.69,.69,.72)*q; float f=length(q/vec2(.125,.05));
          float fin=clamp((1.-f)/max(fwidth(f),1e-4)+.5,0.,1.)*(1.-body);
          if(body+fin<.01) discard;
          if(dark>.5){ gl_FragColor=vec4(.01,.10,.13,.34*max(body,fin*.7)); return; }
          float e=y/half_; vec3 c=texture2D(skin,vec2(s,.5+.5*at.y/half_)).rgb;
          if(tone>.66) c=mix(c,c.brg*vec3(.55,.5,.75)+vec3(.35,.28,.05),.55); else if(tone>.4) c=mix(c,vec3(1.,.78,.3),.5);
          c*=1.-.38*pow(min(e,1.),3.); c+=.08*(1.-min(e,1.));
          vec3 web=mix(vec3(1.,.93,.82),vec3(1.,.62,.42),.5+.5*sin(q.y*330.)*.5);
          gl_FragColor=vec4(mix(web,c,body),max(body,fin*.8));
        }`,
    });
    const scene = new T.Scene(), koi = new T.InstancedMesh(geo, shader(0), MOST), shade = new T.InstancedMesh(geo, shader(1), MOST);
    shade.instanceMatrix = koi.instanceMatrix; koi.frustumCulled = shade.frustumCulled = false; shade.renderOrder = 1; koi.renderOrder = 2;

    const pond = document.createElement('canvas'); pond.width = W * 2; pond.height = H * 2;
    const g = pond.getContext('2d'); g.scale(2, 2);
    const deep = g.createRadialGradient(200, 170, 30, 260, 180, 460); deep.addColorStop(0, '#3fa39b'); deep.addColorStop(0.5, '#25797f'); deep.addColorStop(1, '#123f52'); g.fillStyle = deep; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 110; i++) { const x = U.hash(i, 1) * W, y = U.hash(i, 2) * H, r = 5 + U.hash(i, 3) * 15; g.fillStyle = i % 2 ? 'rgba(10,50,62,.17)' : 'rgba(160,220,196,.08)'; g.beginPath(); g.ellipse(x, y, r, r * 0.7, U.hash(i, 4) * 3, 0, TAU); g.fill(); }
    const bottom = new T.CanvasTexture(pond);
    const water = new T.Mesh(new T.PlaneGeometry(W, H), new T.ShaderMaterial({
      uniforms: { bottom: { value: bottom }, clock2: { value: 0 } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D bottom; uniform float clock2; varying vec2 at;
        void main(){ vec2 p=at*vec2(640.,360.)*.021; float t=clock2*.5, c=1.;
          for(int i=0;i<3;i++){ p+=vec2(sin(p.y*1.3+t),cos(p.x*1.2-t*.8))*.55; c=min(c,abs(sin(p.x+t*.3)+cos(p.y*1.1-t*.2))); }
          gl_FragColor=vec4(texture2D(bottom,at).rgb+vec3(.5,.8,.7)*.16*pow(1.-clamp(c,0.,1.),9.),1.); }`,
    }));
    water.position.set(W / 2, H / 2, 0); water.renderOrder = 0;
    scene.add(water, shade, koi);
    const cam = new T.OrthographicCamera(0, W, H, 0, -10, 10);
    const chart = document.createElement('canvas'); chart.width = COLS; chart.height = ROWS;
    return { scene, cam, u, moves, koi, shade, water, chart, matrix: new T.Matrix4(), turn: new T.Quaternion(), pos: new T.Vector3(), size: new T.Vector3(), up: new T.Vector3(0, 0, 1) };
  }

  // The brush pushes the colors of a spot toward red or toward blue. It wraps from the last row to the first, as the loop does.
  function paint(S, x, y, to) {
    const cx = ((x - CARD.x) / CARD.w) * COLS, cy = ((y - CARD.y) / CARD.h) * ROWS;
    for (let f = -4; f <= 4; f++) for (let c = -18; c <= 18; c++) {
      const v = Math.round(cx) + c, row = ((Math.floor(cy) + f) % ROWS + ROWS) % ROWS; if (v < 0 || v >= COLS) continue;
      const far = Math.min(1, Math.hypot((v - cx) / 18, (Math.floor(cy) + f + 0.5 - cy) / 4.5)), k = (1 - far * far) ** 2 * 0.22, o = (row * COLS + v) * 4;
      S.tex[o] += (to - S.tex[o]) * k;
    }
    S.fresh = true;
  }
  const on = (m) => m.x > CARD.x - 8 && m.x < CARD.x + CARD.w + 8 && m.y > CARD.y - 8 && m.y < CARD.y + CARD.h + 8;

  define('vertex-animation-textures', {
    h: H,
    tip: 'Paint on the picture',
    hint: 'The picture holds the whole swim: each column is one vertex, each row one moment, and the white line is now. Paint on it and every koi bends there. Lift your finger and the picture slowly heals.',
    params: [
      { k: 'brush', label: 'Paint', type: 'select', options: ['Push left', 'Push right', 'Hold still'], v: 'Push left' },
      { k: 'count', label: 'Koi in one draw call', min: 1, max: MOST, step: 1, v: 24 },
      { k: 'blend', label: 'Blend between rows', type: 'bool', v: true },
      { k: 'speed', label: 'Speed', min: 0.1, max: 2, step: 0.1, v: 1, unit: '×' },
    ],
    init: () => ({ t: 0, clock: 0, tex: null, rest: null, fresh: true, hand: null, wait: 0 }),
    update(S, dt, P, I) {
      if (!T) return;
      if (!S.tex) { S.tex = bake(); S.rest = bake(); }
      S.t += dt; S.clock = (S.clock + dt * TURNS * P.speed) % 1;
      const to = P.brush === 'Push left' ? 0.74 : P.brush === 'Push right' ? 0.26 : 0.5;
      S.hand = null;
      if (I.auto) { // paints a band down the tail, lets it heal, and starts again
        const k = (S.t % 7) - 0.8;
        if (k > 0 && k < 1.7) { S.hand = { x: CARD.x + CARD.w * (0.72 + 0.05 * Math.sin(k * 5)), y: CARD.y + CARD.h * (0.06 + (k / 1.7) * 0.88) }; paint(S, S.hand.x, S.hand.y, to); paint(S, S.hand.x, S.hand.y, to); }
      } else if (I.mouse.down && on(I.mouse)) { S.hand = { x: U.clamp(I.mouse.x, CARD.x, CARD.x + CARD.w), y: U.clamp(I.mouse.y, CARD.y, CARD.y + CARD.h - 1) }; paint(S, S.hand.x, S.hand.y, to); }
      S.wait = S.hand ? 0 : S.wait + dt;
      if (S.wait > (I.auto ? 2 : 2.5) && S.wait < 14) { const k = 1 - Math.exp(-dt * (I.auto ? 1.6 : 0.6)); for (let o = 0; o < S.tex.length; o += 4) S.tex[o] += (S.rest[o] - S.tex[o]) * k; S.fresh = true; }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build(); S.tex ||= bake(); S.rest ||= bake();
      const { scene, cam, u, moves, koi, shade, water, chart, matrix, turn, pos, size, up } = view;
      moves.image.data.set(S.tex); moves.needsUpdate = true;
      u.clock.value = S.clock; u.hero.value = Math.round(P.count) - 1; u.blend.value = P.blend ? 1 : 0; water.material.uniforms.clock2.value = S.t;
      const n = Math.round(P.count), tiny = U.clamp(1.15 - n / 420, 0.5, 1.1);
      // The CPU only says where each koi is. The first is the big one, and is drawn last because it is the last in the list.
      for (let i = 0; i < n; i++) {
        let x = HERO.x, y = HERO.y, a = 0.12 * Math.sin(S.t * 0.5) + 0.32, s = HERO.size;
        if (i < n - 1) {
          const ring = 0.45 + U.hash(i, 2) * 0.85, go = U.hash(i, 3) < 0.5 ? 1 : -1, w = S.t * (0.1 + U.hash(i, 5) * 0.09) * go + U.hash(i, 4) * TAU;
          x = 270 + Math.cos(w) * 320 * ring; y = 180 + Math.sin(w) * 185 * ring; a = Math.atan2(Math.cos(w) * 185 * go, -Math.sin(w) * 320 * go); s = (42 + U.hash(i, 6) * 34) * tiny;
        }
        matrix.compose(pos.set(x, H - y, 0), turn.setFromAxisAngle(up, i < n - 1 ? -a : a), size.set(s, s, 1)); koi.setMatrixAt(i, matrix);
      }
      koi.count = shade.count = n; koi.instanceMatrix.needsUpdate = true;
      GL.render(ctx, scene, cam, 0, 0, W, H);

      // The picture, as a print that lies on the water.
      if (S.fresh) {
        const g = chart.getContext('2d'), img = g.createImageData(COLS, ROWS);
        for (let o = 0; o < S.tex.length; o += 4) { const r = S.tex[o]; img.data[o] = 30 + 225 * U.clamp((r - 0.18) / 0.64, 0, 1); img.data[o + 1] = 60 + 130 * S.tex[o + 1]; img.data[o + 2] = 235 - 150 * U.clamp((r - 0.18) / 0.64, 0, 1); img.data[o + 3] = 255; }
        g.putImageData(img, 0, 0); S.fresh = false;
      }
      const { x, y, w, h } = CARD;
      ctx.fillStyle = 'rgba(4,28,38,.35)'; ctx.fillRect(x - 4, y - 24, w + 22, h + 62);
      ctx.fillStyle = '#fbf3e0'; ctx.fillRect(x - 10, y - 32, w + 20, h + 64);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(chart, x, y, w, h); ctx.imageSmoothingEnabled = true;
      const big = U.phone ? 15 : 13;
      U.text(ctx, 'nose', x, y - 11, '#33485a', big); U.text(ctx, 'tail', x + w, y - 11, '#33485a', big, 'right'); U.text(ctx, 'one column = one vertex', x + w / 2, y + h + 20, '#33485a', big, 'center');
      const row = S.clock * ROWS, line = y + (((P.blend ? row : Math.floor(row)) + 0.5) % ROWS) / ROWS * h;
      ctx.fillStyle = 'rgba(20,30,50,.5)'; ctx.fillRect(x - 10, line - 3, w + 20, 6); ctx.fillStyle = '#fff'; ctx.fillRect(x - 10, line - 1.5, w + 20, 3);
      if (S.hand) { const { x: hx, y: hy } = S.hand, tint = P.brush === 'Push left' ? '#ff7a55' : P.brush === 'Push right' ? '#4a7bf0' : '#a58fae';
        ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(10,20,40,.3)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(hx + 16, hy + 12); ctx.lineTo(hx + 52, hy + 46); ctx.stroke();
        ctx.strokeStyle = '#7a4a34'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(hx + 15, hy - 15); ctx.lineTo(hx + 52, hy - 52); ctx.stroke(); ctx.strokeStyle = '#d9dfe0'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(hx + 11, hy - 11); ctx.lineTo(hx + 18, hy - 18); ctx.stroke();
        ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx - 1, hy - 14, hx + 7, hy - 17); ctx.lineTo(hx + 17, hy - 7); ctx.quadraticCurveTo(hx + 14, hy + 1, hx, hy); ctx.fill(); }
    },
  });
})();
