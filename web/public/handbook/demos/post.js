// Shaders & post-processing: real fragment shaders on one shared WebGL 2 context.
// FX renders full-screen passes (optionally into half-float targets) and copies the
// result into the demo's 2D canvas, where the storytelling strips are drawn on top.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;

  // Art colors in display space. Decode them before adding radiance.
  const rgb = (hex) => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(5));
  const palette = Object.entries(C).map(([k, v]) => `const vec3 c_${k}=vec3(${rgb(v)});`).join('\n');

  // ---------- shared WebGL 2 full-screen pass helper ----------
  const FX = (() => {
    let gl = null, canvas = null, tried = false, floatOK = false, vao = null, parallel = null;
    const programs = {}, targets = {};
    const HEAD = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 o;
uniform vec2 res;
uniform float time;
${palette}
uniform sampler2D art;
vec3 backdrop(vec2 p){return texture(art,vec2(p.x,1.-p.y)).rgb;}
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 srgb(vec3 c){ return pow(clamp(c,0.,1.),vec3(1./2.2)); }
`;
    function init() {
      if (tried) return gl;
      tried = true;
      try {
        canvas = document.createElement('canvas');
        canvas.width = 640; canvas.height = 480;
        gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
        if (!gl) return null;
        floatOK = !!gl.getExtension('EXT_color_buffer_float');
        parallel = gl.getExtension('KHR_parallel_shader_compile');
        gl.getExtension('OES_texture_float_linear');
        vao = gl.createVertexArray();
      } catch (e) { console.warn('[post] WebGL 2 unavailable', e); gl = null; }
      return gl;
    }
    function program(key, frag) {
      if (programs[key]) return programs[key];
      const shaders = [];
      const compile = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        shaders.push(s); return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, `#version 300 es
out vec2 uv;
void main(){ vec2 v=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); uv=v; gl_Position=vec4(v*2.-1.,0.,1.); }`));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + frag));
      gl.linkProgram(p);
      Object.assign(p, { key, shaders });
      return (programs[key] = p);
    }
    // False while the driver still compiles and the demo prepares its first picture. Any other time this waits, as WebGL does.
    let queue = Promise.resolve();
    function linked(p) {
      if (p.loc) return true;
      const { art } = window.Demo;
      if (parallel) {
        const compiled = () => gl.isContextLost() || gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR);
        if (art.patient() && !compiled()) {
          art.later(art.until(compiled));
          return false;
        }
      } else if (art.patient() && !p.ready) {
        // Without KHR_parallel_shader_compile (e.g. Firefox), wait for the GPU fence before querying LINK_STATUS.
        art.later((p.wait ||= (queue = queue.then(async () => {
          await art.quiet(gl);
          await new Promise((next) => setTimeout(next, 24));
          p.ready = true;
        }))));
        return false;
      }
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`[post] ${p.key}: ${p.shaders.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(p)}`);
      p.loc = {};
      return true;
    }
    function target(key, w, h, hdr = true) {
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
      const t = targets[key];
      if (t && t.w === w && t.h === h) return t;
      if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const useFloat = hdr && floatOK;
      gl.texImage2D(gl.TEXTURE_2D, 0, useFloat ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, useFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return (targets[key] = { tex, fb, w, h });
    }
    // A cached pixel-world layer sampled one texel at a time by the fragment shader.
    const paint = (key, w, h, draw) => window.Demo.art.keep(targets, key, () => {
      if (targets[key]) gl.deleteTexture(targets[key].tex);
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      draw(cv.getContext('2d'), w, h);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      return { tex, w, h };
    });
    // run one full-screen pass. uniforms: number -> float, [a,b(,c,d)] -> vec, {tex} -> sampler
    function pass(prog, uniforms, out, w, h) {
      if (!linked(prog)) return;
      w = Math.round(w); h = Math.round(h);
      if (!out && (canvas.width < w || canvas.height < h)) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(prog);
      gl.disable(gl.BLEND);
      let unit = 0;
      const all = { res: [w, h], ...uniforms };
      for (const [name, value] of Object.entries(all)) {
        const loc = name in prog.loc ? prog.loc[name] : (prog.loc[name] = gl.getUniformLocation(prog, name));
        if (loc == null) continue;
        if (typeof value === 'number') gl.uniform1f(loc, value);
        else if (value && value.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, value.tex); gl.uniform1i(loc, unit++); }
        else if (value.length === 2) gl.uniform2fv(loc, value);
        else if (value.length === 3) gl.uniform3fv(loc, value);
        else if (value.length === 4) gl.uniform4fv(loc, value);
      }
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // copy the last w x h pass drawn to the screen into ctx at (x, y, dw, dh)
    function copy(ctx, w, h, x, y, dw, dh) {
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(canvas, 0, canvas.height - Math.round(h), Math.round(w), Math.round(h), x, y, dw, dh);
      ctx.restore();
    }
    function none(ctx, W, H) { U.clear(ctx, H); U.text(ctx, 'This demo needs WebGL 2, which this browser does not provide.', W / 2, H / 2, C.bad, 13, 'center'); }
    return { init, program, target, paint, pass, copy, none, get float() { return floatOK; } };
  })();
  window.Demo.FX = FX;

  // render a single-pass shader into a panel rect
  function panel(ctx, key, frag, uniforms, x, y, w, h, scale = 1) {
    const prog = FX.program(key, frag), rw = w * scale, rh = h * scale;
    FX.pass(prog, uniforms, null, rw, rh);
    FX.copy(ctx, rw, rh, x, y, w, h);
  }

  // 2 x 2 grid of views, each with the name and measured result in one strip.
  const STRIP = 24;
  function grid(ctx, W, H, cells, fn) {
    const w = W / 2, h = H / 2;
    U.captions = cells.map(({ good, caption }) => ({ color: good == null ? C.ink : good ? C.good : C.bad, caption }));
    cells.forEach((cell, i) => {
      const x = (i % 2) * w, y = Math.floor(i / 2) * h;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      fn(ctx, x, y + STRIP, w, h - STRIP, i);
      ctx.fillStyle = C.bg; ctx.fillRect(x, y, w, STRIP);
      if (cell.good != null) U.circle(ctx, x + 14, y + STRIP / 2, 3.5, cell.good ? C.good : C.bad);
      U.text(ctx, cell.label, x + (cell.good == null ? 10 : 24), y + 16, C.ink, 12);
      if (cell.verdict) U.text(ctx, cell.verdict, x + w - 10, y + 16, cell.good == null ? C.mute : cell.good ? C.good : C.bad, 11, 'right');
      ctx.restore();
    });
    ctx.fillStyle = C.bg; ctx.fillRect(W / 2 - 1, 0, 2, H); ctx.fillRect(0, H / 2 - 1, W, 2);
  }

  // ---------- Raymarching signed distance fields ----------
  // The cutaway and camera use the same field. Only the single probe ray runs in JS.
  const RAYMARCH = `
uniform float k, steps, soft, view, slice;
uniform vec3 drop;
float field(vec3 p){
  float a=length(p-vec3(0.,.42,0.))-.64;
  float b=length(p-drop)-.245;
  float h=max(k-abs(a-b),0.)/max(k,.0001);
  return min(a,b)-h*h*k*.25;
}
float map(vec3 p){return min(field(p),p.y);}
vec3 normal(vec3 p){
  vec2 e=vec2(1.,-1.)*.0005;
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
}
float shadow(vec3 ro,vec3 rd){
  float r=1., d=.025;
  for(int i=0;i<32;i++){
    float h=map(ro+rd*d);
    r=min(r,soft*h/d); d+=clamp(h,.02,.25);
    if(r<.002||d>3.) break;
  }
  return clamp(r,0.,1.);
}
void main(){
  if(slice>.5){
    vec2 p=(uv*vec2(320,264)-vec2(187,39))/97.;
    float d=field(vec3(p,0.));
    vec3 col=mix(c_bg,c_grid,.65*step(.91,fract(d*5.)));
    if(d<0.) col=mix(c_teal,c_info,step(-.045,d));
    if(p.y<0.) col=mix(c_grid,c_mute,step(-.03,p.y));
    o=vec4(col,1.); return;
  }
  vec2 screen=(uv*2.-1.)*vec2(res.x/res.y,1.);
  vec3 ro=vec3(0.,1.15,3.1), f=normalize(vec3(0.,-.40,-3.1));
  vec3 rd=normalize(mat3(vec3(1,0,0),cross(vec3(1,0,0),f),f)*vec3(screen,2.72));
  float d=0., n=0.; bool hit=false;
  for(int i=0;i<96;i++){
    if(float(i)>=steps) break;
    float h=map(ro+rd*d); n=float(i+1);
    if(h<.001*d){hit=true;break;}
    d+=h; if(d>14.) break;
  }
  vec3 col=backdrop(uv);
  if(view==1.){
    col=mix(c_bg,c_accent,min(1.,2.*n/steps));
    col=mix(col,c_bad,smoothstep(.55,1.,n/steps));
  }else if(hit){
    vec3 q=ro+rd*d, nr=normal(q), l=normalize(vec3(-.7,.9,.45));
    float sun=max(0.,dot(nr,l))*shadow(q+nr*.005,l);
    float ao=0.;
    for(int i=0;i<5;i++){
      float h=.02+.025*float(i);
      ao+=clamp(map(q+nr*h)/h,0.,1.)*.2;
    }
    if(q.y<.015){
      col=mix(c_teal*.35,c_good,sun)*(.55+.45*ao);
      if(hash(floor(q.xz*7.))>.93) col*=.88;
      col=mix(col,backdrop(uv),smoothstep(3.7,5.3,d));
    }else{
      col=mix(mix(c_bg,c_teal,.58),c_info,sun)*(.55+.45*ao);
      col+=c_info*.23*pow(1.-max(0.,dot(nr,-rd)),3.);
      if(dot(nr,normalize(l-rd))>.966) col=c_ink;
      vec2 face=abs(q.xy-vec2(0.,.52));
      if(abs(face.x-.208)<.043&&face.y<.095) col=c_bg;
      if(face.x<.075&&abs(q.y-.43)<.02) col=c_bg;
      if(abs(face.x-.32)<.066&&abs(q.y-.42)<.028) col=c_pink;
    }
    if(view==2.) col=nr*.5+.5;
    if(view==3.) col=mix(c_ink,c_bg,smoothstep(2.,5.,d));
  }
  o=vec4(col,1.);
}`;
  const views = ['shaded', 'steps per pixel', 'normals', 'distance'];
  define('raymarching-sdf', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag in the cutaway to aim the ray',
    hint: 'Each circle is empty all the way to the closest surface. Its radius is a safe step along the ray. Aim just over the slime to see why grazing rays take so many steps. Lower the limit and check which pixels disappear.',
    params: [
      { k: 'k', label: 'Smooth blend', min: 0, max: 0.6, step: 0.01, v: 0.3 },
      { k: 'steps', label: 'Step limit', min: 4, max: 96, step: 1, v: 64 },
      { k: 'soft', label: 'Shadow sharpness', min: 2, max: 32, step: 1, v: 8 },
      { k: 'view', label: 'Show', type: 'select', options: views, v: views[0] },
    ],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.x > 365) S.angle = Math.atan2(142 - I.mouse.y, I.mouse.x - 361);
      else if (I.auto) S.angle = null;
    },
    draw(ctx, S, P, W, H) {
      if (!FX.init()) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      const art = FX.paint('meadow', 320, 264, (c, w, h) => {
        U.world(c, 0, 0, w, h, { theme: 'dusk', line: 205, ground: true, sun: false });
        U.prop(c, 'tree', 32, 189, 80); U.prop(c, 'tree', 286, 186, 56);
        U.prop(c, 'rock', 259, 190, 15);
      });
      const drop = [.63 * Math.sin(S.t * 1.7), 1.13 + .38 * Math.cos(S.t * 2.5), 0];
      const angle = S.angle ?? -.4 + .34 * Math.sin(S.t * 1.45);
      const circles = [];
      let d = 0, hit = false;
      for (let i = 0; i < P.steps; i++) {
        const x = -146 / 97 + Math.cos(angle) * d, y = 111 / 97 + Math.sin(angle) * d;
        const a = Math.hypot(x, y - .42) - .64, b = Math.hypot(x - drop[0], y - drop[1]) - .245;
        const h = Math.max(P.k - Math.abs(a - b), 0) / Math.max(P.k, .0001);
        const step = Math.min(y, Math.min(a, b) - h * h * P.k * .25);
        circles.push([187 + x * 97, 253 - y * 97, step * 97]);
        if (step < .001 * d) { hit = true; break; }
        d += step;
        if (d > 14) break;
      }
      U.pair(ctx, H, [
        { label: 'sphere tracing', verdict: `${P.view} · ${P.steps} steps allowed`, caption: 'The droplet melts into the slime as the two distance fields blend.' },
        { label: 'one ray through the middle slice', good: hit, verdict: `${hit ? 'hit' : d > 14 ? 'miss' : 'limit reached'} in ${circles.length} steps`, caption: 'Each step starts at a dot and ends on its circle. Near a surface the steps shrink.' },
      ], (c, w, top, base, i) => {
        panel(c, 'raymarch', RAYMARCH, { art, ...P, view: views.indexOf(P.view), slice: i, drop }, 0, top, w, base - top, .5);
        if (!i) return;
        const [endX, endY] = circles.at(-1);
        for (const [x, y, radius] of circles) {
          c.lineWidth = 1.5;
          U.circle(c, x, y, Math.max(.5, radius), C.blue + '12', C.blue);
        }
        U.pixelLine(c, 41, 142, endX, endY, C.yellow, 2);
        circles.forEach(([x, y]) => U.circle(c, x, y, 3, C.ink));
        U.circle(c, endX, endY, 5, hit ? C.good : C.bad, C.bg);
        U.tag(c, 41, 126, 'eye');
      });
    },
  });

  // ---------- HDR and bloom ----------
  function shrine(c, w, h) {
    U.world(c, 0, 0, w, h, { theme: 'night', line: 200, ground: true, seed: 12 });
    U.platform(c, 116, 178, 88, 22);
    U.platform(c, 106, 186, 108, 14);
    U.prop(c, 'rock', 96, 200, 14);
    U.hero(c, 68, 200, { h: 45, color: C.info });
    U.prop(c, 'chest', 241, 200, 26);
    for (const x of [28, 292]) {
      c.fillStyle = C.bg;
      c.fillRect(x - 5, 128, 10, 72);
      c.fillRect(x - 14, 100, 28, 34);
      c.fillRect(x - 18, 96, 36, 6);
      c.fillRect(x - 8, 90, 16, 6);
      c.fillStyle = C.accent;
      c.fillRect(x - 9, 106, 18, 22);
      c.fillRect(x - 9, 134, 18, 4);
    }
  }
  const NIGHT = `
uniform sampler2D item;
uniform float power, ldr;
void main(){
  vec2 p=uv*vec2(320,244);
  vec3 col=pow(backdrop(uv),vec3(2.2));
  if(abs(abs(p.x-160.)-132.)<9. && abs(p.y-127.)<11.) col=pow(c_accent,vec3(2.2))*9.;
  vec2 st=(p-vec2(124.,90.+floor(6.*sin(time*2.))*2.))/72.;
  vec4 sword=texture(item,vec2(st.x,1.-st.y));
  if(sword.a>.5 && all(lessThan(abs(st-.5),vec2(.5)))){
    col=pow(sword.rgb,vec3(2.2));
    if(sword.b>.6) col=col*vec3(.016,.8,1.)*power;
  }
  o=vec4(ldr>.5?min(col,vec3(1.)):col,1.);
}`;
  const PREFILTER = `
uniform sampler2D src; uniform float threshold;
void main(){
  vec3 c=texture(src,uv).rgb;
  float b=max(c.r,max(c.g,c.b)), knee=threshold*.5;
  float s=clamp(b-threshold+knee,0.,2.*knee); s=s*s/(4.*knee+1e-4);
  o=vec4(c*max(s,b-threshold)/max(b,1e-4),1.);
}`;
  const DOWN = `
uniform sampler2D src; uniform vec2 texel;
uniform float first;
vec3 tap(float x,float y){return texture(src,uv+texel*vec2(x,y)).rgb;}
vec4 box4(vec3 a,vec3 b,vec3 c,vec3 d){
  vec3 avg=(a+b+c+d)*.25;
  float w=1./(1.+first*dot(avg,vec3(.2126,.7152,.0722)));
  return vec4(avg,1.)*w;
}
void main(){
  vec3 e=tap(0.,0.), a=tap(-2.,0.), b=tap(0.,2.), c=tap(2.,0.), d=tap(0.,-2.);
  vec4 sum=box4(tap(-1.,-1.),tap(1.,-1.),tap(-1.,1.),tap(1.,1.)) * 4.;
  sum+=box4(e,a,b,tap(-2.,2.))+box4(e,b,c,tap(2.,2.));
  sum+=box4(e,c,d,tap(2.,-2.))+box4(e,d,a,tap(-2.,-2.));
  o=vec4(sum.rgb/sum.a,1.);
}`;
  const UP = `
uniform sampler2D src, low; uniform vec2 texel;
void main(){
  vec3 c=texture(src,uv).rgb;
  vec3 b=texture(low,uv).rgb*.25;
  b+=texture(low,uv+texel*vec2(-1,0)).rgb*.125; b+=texture(low,uv+texel*vec2(1,0)).rgb*.125;
  b+=texture(low,uv+texel*vec2(0,-1)).rgb*.125; b+=texture(low,uv+texel*vec2(0,1)).rgb*.125;
  b+=texture(low,uv+texel*vec2(-1,-1)).rgb*.0625; b+=texture(low,uv+texel*vec2(1,-1)).rgb*.0625;
  b+=texture(low,uv+texel*vec2(-1,1)).rgb*.0625; b+=texture(low,uv+texel*vec2(1,1)).rgb*.0625;
  o=vec4(c+b,1.);
}`;
  const COMPOSE = `
uniform sampler2D scene, bloom;
uniform float intensity, levels, alone;
void main(){
  vec3 c=texture(scene,uv).rgb, glow=texture(bloom,uv).rgb/levels;
  o=vec4(srgb(aces(alone>.5?glow:mix(c,glow,intensity))),1.);
}`;
  function bloomChain(w, h, P, ldr, time, power) {
    const art = FX.paint('shrine', 320, 244, shrine);
    const item = FX.paint('blade', 72, 72, c => U.prop(c, 'sword', 36, 72, 72));
    const scene = FX.target('night', w, h);
    FX.pass(FX.program('night', NIGHT), { art, item, time, power, ldr }, scene, w, h);
    const bright = FX.target('bright', w, h);
    FX.pass(FX.program('prefilter', PREFILTER), { src: scene, threshold: P.threshold }, bright, w, h);
    const chain = [bright];
    for (let i = 1; i <= P.levels; i++) {
      const prev = chain[i - 1], next = FX.target(`down${i}`, prev.w / 2, prev.h / 2);
      FX.pass(FX.program('down', DOWN), { src: prev, first: +(i === 1), texel: [1 / prev.w, 1 / prev.h] }, next, next.w, next.h);
      chain.push(next);
    }
    let low = chain[chain.length - 1];
    for (let i = chain.length - 2; i >= 1; i--) {
      const out = FX.target(`up${i}`, chain[i].w, chain[i].h);
      FX.pass(FX.program('up', UP), { src: chain[i], low, texel: [1 / low.w, 1 / low.h] }, out, out.w, out.h);
      low = out;
    }
    FX.pass(FX.program('compose', COMPOSE), { scene, bloom: low, intensity: P.intensity, levels: P.levels, alone: +P.alone }, null, w, h);
  }
  define('hdr-bloom', {
    h: 300,
    fidelity: 'live-gpu',
    hint: 'Watch the blade pulse next to the white helmet. Clipping first makes both equally bright. Keep the light in a floating-point texture and the sword can cast a much wider glow. Switch to bloom alone to see the half-size blurs combined.',
    params: [
      { k: 'power', label: 'Sword brightness', min: 1, max: 200, step: 1, v: 96, unit: '×' },
      { k: 'threshold', label: 'Threshold', min: 0, max: 12, step: 0.1, v: 0 },
      { k: 'intensity', label: 'Bloom strength', min: 0, max: 0.4, step: 0.01, v: 0.12 },
      { k: 'levels', label: 'Blur levels', min: 1, max: 6, step: 1, v: 5 },
      { k: 'alone', label: 'Bloom alone', type: 'bool', v: false },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      if (!FX.init()) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      if (!FX.float) return U.text(ctx, 'HDR bloom needs floating-point render targets.', W / 2, H / 2, C.bad, 13, 'center');
      const power = 1 + (P.power - 1) * (.62 + .38 * Math.sin(S.t * 2.4));
      U.pair(ctx, H, [
        { label: 'clip before bloom', good: false, verdict: 'light capped at 1× white', caption: 'The sword loses its extra brightness before the blur.' },
        { label: 'bloom before tone mapping', good: true, verdict: `sword power ${power.toFixed(0)}× · ${P.levels} blur levels`, caption: 'Only the blade pulses. The moon and the helmet keep their ordinary brightness.' },
      ], (c, w, top, base, i) => {
        bloomChain(w / 2, (base - top) / 2, P, 1 - i, S.t, power);
        FX.copy(c, w / 2, (base - top) / 2, 0, top, w, base - top);
      });
    },
  });

  // ---------- Tone mapping ----------
  function windowScene(c, w, h) {
    U.world(c, 0, 0, w, h, { theme: 'castle', line: h, layers: false });
    U.wall(c, 0, 0, w, h, U.themes.castle.ground[2]);
    c.fillStyle = C.bg; c.fillRect(104, 6, 192, 128);
    U.world(c, 110, 12, 180, 112, { theme: 'snow', line: 112, sun: false });
    U.wall(c, 98, 126, 204, 10, U.themes.castle.ground[1]);
    c.fillStyle = C.bg;
    for (const x of [158, 238]) c.fillRect(x, 12, 6, 114);
    c.fillRect(110, 82, 180, 6);
    U.world(c, 0, 154, w, h - 154, { theme: 'castle', ground: true, line: 0, layers: false });
    U.prop(c, 'crate', 50, 154, 42);
    U.prop(c, 'flask', 50, 112, 32);
    U.hero(c, 100, 154, { h: 60, color: C.accent });
    U.prop(c, 'rock', 278, 154, 14);
  }
  const ROOM = `
uniform float ev;
vec3 scene(vec2 uv0){
  vec2 p=uv0*vec2(320,176);
  p.y=176.-p.y;
  vec3 col=pow(backdrop(uv0),vec3(2.2));
  if(p.x>110.&&p.x<290.&&p.y<124.&&p.y>12.&&col.b>.08){
    col*=8.;
    vec2 sun=vec2(202.+floor(31.*sin(time*.84))*2.,47.+floor(6.*cos(time*.84))*2.);
    if(length(p-sun)<16.) col=pow(c_ink,vec3(2.2))*45.;
  }
  if(p.y>=80.&&p.y<112.&&abs(p.x-50.)<16.&&col.g>col.r*1.4) col=vec3(.08,.55,14.);
  col+=vec3(.005,.055,.7)*exp(-length(p-vec2(50.,100.))*.076)*(.8+.65*sin(time*3.));
  if(p.y>=164.) col=vec3(exp2(floor(uv0.x*10.)-5.));
  return col;
}
vec3 reinhard(vec3 c){ return c/(1.+c); }
vec3 agx(vec3 c){
  const mat3 inM=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 outM=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  c=inM*max(c,vec3(1e-10));
  c=clamp((log2(c)+12.47393)/16.5,0.,1.);
  vec3 x2=c*c, x4=x2*x2;
  c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
  return pow(max(outM*c,vec3(0.)),vec3(2.2));
}
void main(){
  vec2 cell=floor(uv*2.);
  float op=cell.x+2.*(1.-cell.y);
  vec3 c=scene(fract(uv*2.))*exp2(ev);
  vec3 m=op<.5?min(c,vec3(1.)):op<1.5?reinhard(c):op<2.5?aces(c):agx(c);
  o=vec4(srgb(m),1.);
}`;
  const OPERATORS = [
    { label: 'clamp', good: false, caption: 'Watch the sun disappear into the clipped sky.' },
    { label: 'Reinhard', caption: 'Reinhard keeps the bright steps separate but softens contrast.' },
    { label: 'ACES fit', caption: 'The filmic curve adds contrast. Look at the blue flask.' },
    { label: 'AgX', good: true, caption: 'AgX fades very bright colors toward white.' },
  ];
  define('tone-mapping', {
    h: 400,
    fidelity: 'live-gpu',
    hint: 'Watch the sun pass behind the window frame. All four rooms get the same light. Each patch below the room is twice as bright as the last, from 1/32 to 16. The counter reads the actual 8-bit output. Lower exposure until the hills return, then check what happened to the room.',
    params: [{ k: 'ev', label: 'Exposure', min: -4, max: 4, step: 0.1, v: 0, unit: ' EV' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const gl = FX.init();
      if (!gl) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      const art = FX.paint('window', 320, 176, windowScene);
      FX.pass(FX.program('room', ROOM), { art, ev: P.ev, time: S.t }, null, 320, 176);
      if (S.ev !== P.ev) {
        S.ev = P.ev;
        S.cells = OPERATORS.map((op, i) => {
          const bytes = new Uint8Array(160 * 4), values = new Set();
          gl.readPixels(i % 2 * 160, i < 2 ? 90 : 2, 160, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
          for (let x = 8; x < 160; x += 16) values.add(bytes[4 * x + 1]);
          return { ...op, verdict: `${values.size} of 10 grays left` };
        });
      }
      grid(ctx, W, H, S.cells, (c, x, y, w, h, i) => FX.copy(c, 320, 176, 0, i < 2 ? STRIP : STRIP * 2, 640, 352));
    },
  });

  // ---------- Color grading with LUTs ----------
  // Pure 2D: the pixel-art scene is painted once, then every pixel is sent through a 3D lookup table in JS,
  // exactly what a grading pass does on the GPU.
  const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = (rgb, k) => { const l = luma(...rgb); return rgb.map((v) => l + (v - l) * k); };
  const contrast = (rgb, k, pivot = 0.45) => rgb.map((v) => pivot + (v - pivot) * k);
  const GRADES = {
    'identity': rgb => rgb,
    'day for night': ([r, g, b]) => { const l = luma(r, g, b), glow = Math.max(0, l - .755) * 2.55; return [l * .16 + r * .18 + glow, l * .31 + g * .25 + glow, l * .69 + b * .38 + .05 + glow * .65].map((v) => v * .76); },
    'teal and orange': ([r, g, b]) => { const l = luma(r, g, b), lo = (1 - l) ** 1.5, hi = l ** 1.2; return contrast(sat([r + 0.22 * hi - 0.16 * lo, g + 0.04 * hi + 0.06 * lo, b - 0.2 * hi + 0.2 * lo], 1.25), 1.12); },
    'warm film': ([r, g, b]) => [r, g, b].map((v, i) => { const s = v * v * (3 - 2 * v); return 0.07 + 0.86 * s + [0.07, 0.025, -0.06][i]; }),
    'bleach bypass': (rgb) => contrast(sat(rgb, 0.35), 1.45),
  };
  // n^3 table of graded colors, stored as floats (for grading) and as a slice strip (for display)
  function makeLut(n, grade, strength) {
    const f = GRADES[grade], table = new Float32Array(n * n * n * 3), strip = new ImageData(n * n, n);
    for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
      const src = [r / (n - 1), g / (n - 1), b / (n - 1)], dst = f(src), k = (b * n * n + g * n + r) * 3, px = (g * n * n + b * n + r) * 4;
      for (let c = 0; c < 3; c++) { const v = U.clamp(src[c] + (dst[c] - src[c]) * strength, 0, 1); table[k + c] = v; strip.data[px + c] = Math.round(v * 255); }
      strip.data[px + 3] = 255;
    }
    return { n, table, strip };
  }
  function lookup({ n, table }, r, g, b, out) {
    const x = r * (n - 1), y = g * (n - 1), z = b * (n - 1);
    const x0 = Math.min(n - 2, Math.floor(x)), y0 = Math.min(n - 2, Math.floor(y)), z0 = Math.min(n - 2, Math.floor(z));
    const fx = x - x0, fy = y - y0, fz = z - z0;
    for (let c = 0; c < 3; c++) {
      const at = (i, j, k) => table[((z0 + k) * n * n + (y0 + j) * n + (x0 + i)) * 3 + c];
      const a = at(0, 0, 0) + (at(1, 0, 0) - at(0, 0, 0)) * fx, bb = at(0, 1, 0) + (at(1, 1, 0) - at(0, 1, 0)) * fx;
      const cc = at(0, 0, 1) + (at(1, 0, 1) - at(0, 0, 1)) * fx, d = at(0, 1, 1) + (at(1, 1, 1) - at(0, 1, 1)) * fx;
      const near = a + (bb - a) * fy, far = cc + (d - cc) * fy;
      out[c] = near + (far - near) * fz;
    }
    return out;
  }
  const GRADE_SCENE = { w: 640, h: 230 };
  const gradeScene = () => window.Demo.art.keep(graded, 'scene', () => {
    const { w, h } = GRADE_SCENE, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), ground = Math.round(h * 0.74);
    U.world(c, 0, 0, w, h, { theme: 'dusk', line: ground, ground: true, seed: 2 });
    U.prop(c, 'tree', 92, ground, 64);
    U.prop(c, 'tree', 150, ground, 44);
    U.prop(c, 'rock', 470, ground, 22);
    U.prop(c, 'chest', 392, ground, 26);
    U.prop(c, 'flag', 590, ground, 40, { color: C.accent });
    for (let k = 0; k < 5; k++) U.prop(c, 'coin', 236 + k * 18, ground - 52 - Math.sin(k * 0.8) * 6, 12);
    U.hero(c, 300, ground, { h: 30, color: C.info });
    U.hero(c, 520, ground, { kind: 'brute', h: 34, color: C.bad, face: -1 });
    const pixels = c.getImageData(0, 0, w, h);
    return { cv, pixels, ground };
  });
  function graded(lut, key) {
    const { pixels } = gradeScene();
    if (graded.key === key && graded.from === pixels) return graded.cv;
    graded.from = pixels;
    const { w, h } = GRADE_SCENE, out = (graded.out ||= new ImageData(w, h)), src = pixels.data, dst = out.data, rgb = [0, 0, 0];
    // Flat artwork repeats a few dozen colors. Interpolate each distinct input once.
    const colors = new Map(), words = new Uint32Array(src.buffer), output = new Uint32Array(dst.buffer);
    for (let i = 0; i < words.length; i++) {
      const word = words[i], at = i * 4;
      if (!colors.has(word)) {
        lookup(lut, src[at] / 255, src[at + 1] / 255, src[at + 2] / 255, rgb);
        for (let ch = 0; ch < 3; ch++) dst[at + ch] = rgb[ch] * 255;
        dst[at + 3] = 255;
        colors.set(word, output[i]);
      } else output[i] = colors.get(word);
    }
    graded.cv ||= document.createElement('canvas'); graded.cv.width = w; graded.cv.height = h;
    graded.cv.getContext('2d').putImageData(out, 0, 0);
    graded.key = key;
    return graded.cv;
  }
  const SAMPLES = [['sky', 600, 40], ['grass', 40, 171], ['robot', 300, 160], ['brute', 520, 160]];
  define('color-grading', {
    h: 340,
    fidelity: 'live-sim',
    modelNote: 'Builds a real 3D lookup table and trilinearly interpolates every scene pixel on the CPU to match a GPU 3D-LUT grading pass.',
    tip: 'Drag across the picture to move the split',
    hint: 'One pixel-art scene, split down the middle. Right of the line, every pixel goes through a 3D lookup table: its color is the address, and the stored color is the answer. The strip below is that table, one slice per level of blue, and the swatches show where a few colors go. Try two levels per side and look at the sky. Switch to identity to check the original colors.',
    params: [
      { k: 'grade', label: 'Grade', type: 'select', options: Object.keys(GRADES), v: 'day for night' },
      { k: 'size', label: 'LUT size', type: 'select', options: ['2', '4', '8', '16', '32'], v: '16' },
      { k: 'strength', label: 'Strength', min: 0, max: 1, step: 0.05, v: 1 },
    ],
    init: () => ({ t: 0, split: 0.5, held: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside) { S.split = U.clamp(I.mouse.x / U.W, 0.11, 0.89); S.held = 3; }
      else if (S.held > 0) S.held -= dt;
      else S.split = 0.5 + 0.3 * Math.sin(S.t * 0.6);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const n = +P.size, key = `${P.grade}:${n}:${P.strength}`;
      if (S.key !== key) {
        S.key = key;
        S.lut = makeLut(n, P.grade, P.strength);
        S.strip ||= document.createElement('canvas');
        if (S.strip.width !== n * n || S.strip.height !== n) { S.strip.width = n * n; S.strip.height = n; }
        S.strip.getContext('2d').putImageData(S.lut.strip, 0, 0);
      }
      const lut = S.lut, scene = gradeScene(), after = graded(lut, key);
      const identity = P.grade === 'identity' || !P.strength;
      const top = 28, viewH = GRADE_SCENE.h, x = Math.round(S.split * W);
      U.lanes(ctx, H, [{
        label: `color grade · ${P.grade}`, good: identity || n >= 16,
        verdict: `${n}³ table · ${(n ** 3).toLocaleString('en-US')} colors · 1 lookup per pixel`,
        caption: identity ? 'The colors on both sides match. An identity table returns the original color.' :
          'Each input color picks a point in the cube. Small tables have fewer points to capture the grade.',
      }], () => {});
      // before | after
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(scene.cv, 0, top);
      ctx.beginPath(); ctx.rect(x, top, W - x, viewH); ctx.clip();
      ctx.drawImage(after, 0, top);
      ctx.restore();
      ctx.fillStyle = C.ink; ctx.fillRect(x - 1, top, 2, viewH);
      U.shape(ctx, x - 6, top + viewH / 2 - 10, 12, 20, C.ink);
      U.tag(ctx, x - 40, top + 18, 'before', C.ink);
      U.tag(ctx, x + 40, top + 18, 'after', C.accent);
      // the table and where colors go
      const y = top + viewH;
      ctx.fillStyle = C.bg; ctx.fillRect(0, y, W, H - y);
      U.text(ctx, 'the lookup table', 12, y + 22, C.ink, 11);
      U.text(ctx, `${n} slices, one per blue level`, 12, y + 38, C.mute, 10);
      U.blit(ctx, S.strip, 12, y + 48, 300, 26);
      ctx.strokeStyle = C.line; ctx.strokeRect(12.5, y + 48.5, 300, 26);
      const out = [0, 0, 0];
      SAMPLES.forEach(([name, px, py], i) => {
        const k = (py * GRADE_SCENE.w + px) * 4, d = scene.pixels.data, r = d[k], g = d[k + 1], b = d[k + 2];
        lookup(lut, r / 255, g / 255, b / 255, out);
        const bx = 340 + i * 74, by = y + 30;
        U.shape(ctx, bx, by, 26, 26, `rgb(${r},${g},${b})`, C.line);
        U.shape(ctx, bx + 34, by, 26, 26, `rgb(${out.map((v) => Math.round(v * 255))})`, C.line);
        U.text(ctx, '→', bx + 30, by + 17, C.mute, 10, 'center');
        U.text(ctx, name, bx + 30, by + 42, C.mute, 10, 'center');
      });
    },
  });

  // ---------- Toon shading ----------
  // Intersect a small flying robot with orthographic rays. Its rounded shell
  // exposes the light gradient, and the strip below uses exactly the same ramp.
  const TOON = `
uniform float bands, rim, tint, spec, toon, la, debug;
float nearest=-1000.;
vec3 normal, color;
void oval(vec2 p,vec3 center, vec3 r, vec3 paint){
  vec2 xy=(p-center.xy)/r.xy;
  float z=1.-dot(xy,xy);
  if(z<0.) return;
  z=sqrt(z);
  float front=center.z+r.z*z;
  if(front<=nearest) return;
  nearest=front; normal=normalize(vec3(xy,z)/r); color=paint;
}
float ramp(float x){
  if(toon<.5) return x;
  return min(bands-1.,floor(x*bands))/(bands-1.);
}
void main(){
  vec2 px=uv*vec2(320,264);
  vec2 p=px-vec2(160.,143.+sin(time*2.5)*7.);
  float hand=sin(time*3.)*6.;
  vec3 col=backdrop(uv), L=normalize(vec3(cos(la),.52,.38+.36*sin(la)));
  vec2 side=vec2(abs(p.x),p.y);
  oval(p,vec3(0.,0.,0.),vec3(76.,67.,68.),c_accent);
  oval(p,vec3(0.,-66.,-20.),vec3(43.,29.,32.),c_teal);
  oval(side,vec3(75.,-5.,-6.),vec3(15.,31.,30.),c_bad);
  oval(side,vec3(59.,-65.+hand,4.),vec3(17.,20.,19.),c_ink);
  oval(p,vec3(0.,72.,-12.),vec3(4.,20.,4.),c_bg2);
  oval(p,vec3(0.,91.,-12.),vec3(11.),c_bad);
  if(nearest>-999.){
    float x=clamp(.5+.5*dot(normal,L),0.,1.);
    vec3 shade=tint>.5?mix(color*.35,c_violet*.62,.48):color*.32;
    col=mix(shade,color,ramp(x));
    float shine=dot(normal,normalize(L+vec3(0,0,1)));
    if(spec>.5) col=mix(col,c_ink,toon>.5?step(.973,shine):pow(max(0.,shine),34.));
    if(rim>.5) col+=c_ink*(toon>.5?step(normal.z,.34)*step(.5,x):pow(1.-normal.z,3.))*.7;
    vec2 visor=abs(p-vec2(0.,-6.))-vec2(41.,13.);
    if(length(max(visor,0.))<13.){
      col=mix(c_bg,c_line,ramp(x)*.46);
      float blink=step(.15,mod(time+.45,3.8));
      if(abs(side.x-22.)<5.&&abs(p.y+6.)<2.+9.*blink) col=c_info;
    }
    if(debug>.5) col=vec3(ramp(x));
  }
  if(px.y<14.) col=mix(c_bg,c_accent,ramp(uv.x));
  o=vec4(col,1.);
}`;
  define('toon-shading', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag across either robot to move the light',
    hint: 'The strip maps the angle to the light into a paint color. Follow the boundary on the helmet as the light moves. Switch to light only to remove the paint, rim and highlight.',
    params: [
      { k: 'bands', label: 'Light bands', min: 2, max: 6, step: 1, v: 2 },
      { k: 'tint', label: 'Tinted shadows', type: 'bool', v: true },
      { k: 'rim', label: 'Rim light', type: 'bool', v: true },
      { k: 'spec', label: 'Highlights', type: 'bool', v: true },
      { k: 'debug', label: 'Light only', type: 'bool', v: false },
      { k: 'spin', label: 'Light moves', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, la: 2.45 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside) S.la = Math.PI * (1 - (I.mouse.x % 320) / 320);
      else if (P.spin) S.la += dt * .85;
    },
    draw(ctx, S, P, W, H) {
      if (!FX.init()) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      const art = FX.paint('hangar', 320, 264, (c, w, h) => {
        U.world(c, 0, 0, w, h, { theme: 'city', line: 224, ground: true, sun: false });
        U.prop(c, 'crate', 23, 224, 42); U.prop(c, 'crate', 298, 224, 32);
        U.shadow(c, 160, 224, 18, 103);
      });
      U.pair(ctx, H, [
        { label: 'smooth lighting', verdict: 'continuous ramp', caption: 'Every change of angle changes the color of the shell.' },
        { label: 'toon shading', good: true, verdict: `${P.bands} flat tones on the ramp`, caption: 'Each range of angles gets one color. The hard highlight and rim are separate.' },
      ], (c, w, top, base, i) => panel(c, 'toon', TOON, {
        art, time: S.t, la: S.la, bands: P.bands, tint: +P.tint, rim: +P.rim, spec: +P.spec, debug: +P.debug, toon: i,
      }, 0, top, w, base - top, .5));
    },
  });

  // ---------- Outlines ----------
  // Clip a ray against the planes of an eight-sided cut gem. Store the
  // front face normal and linear depth, both encoded to fit RGBA8.
  const GBUF = `
uniform float angle;
float lo=-300., hi=300.;
vec3 face;
void clipPlane(vec3 p,vec3 ray,vec3 n,float extent){
  float d=dot(ray,n), t=(extent-dot(p,n))/(abs(d)<.00001?.00001:d);
  if(d<0.) lo=max(lo,t);
  else if(t<hi){ hi=t; face=normalize(n); }
}
void main(){
  vec2 xy=uv*vec2(320,264)-vec2(160.,152.+8.*sin(time*2.));
  float a=.26+.14*sin(time*1.2);
  vec3 p=vec3(xy.x,xy.y*cos(a),-xy.y*sin(a)), ray=vec3(0,sin(a),cos(a));
  for(int i=0;i<8;i++){
    float t=angle+float(i)*.78539816;
    vec3 n=vec3(cos(t),0.,sin(t));
    clipPlane(p,ray,n+vec3(0,1.05,0),97.);
    clipPlane(p,ray,n-vec3(0,.99,0),102.);
    clipPlane(p,ray,n,93.);
  }
  clipPlane(p,ray,vec3(0,1,0),46.);
  o=hi>=lo?vec4(face*.5+.5,.42-hi*.0025):vec4(.5,.5,.5,1.);
}`;
  const EDGES = `
uniform sampler2D g;
uniform float width, dth, nth, useN, mode;
void main(){
  vec4 c=texture(g,uv);
  vec3 n=c.rgb*2.-1.;
  float de=0., ne=0.;
  for(int i=0;i<4;i++){
    vec2 off=vec2(i==0?1.:i==1?-1.:0., i==2?1.:i==3?-1.:0.)*width/res;
    vec4 s=texture(g,uv+off);
    de=max(de,abs(s.a-c.a));
    if(max(c.a,s.a)<.99) ne=max(ne,length(2.*(s.rgb-c.rgb)));
  }
  float depth=step(dth,de), crease=step(nth,ne)*(1.-depth);
  if(mode==3.){ o=vec4(depth,crease,0.,1.); return; }
  float ink=max(depth,useN*crease);
  vec3 col=backdrop(uv);
  if(c.a<.99){
    float lit=dot(n,normalize(vec3(-.5,.8,.32)));
    col=mix(c_teal,c_info,.52+.48*lit);
    if(lit>.83) col=mix(c_info,c_ink,.72);
    if(n.y<-.4) col=mix(col,c_blue,.36);
  }
  col=mix(col,c_bg,ink);
  if(mode==1.) col=mix(c_bg,c_ink,ink);
  if(mode==2.) col=mix(col,c_accent,useN*crease);
  o=vec4(col,1.);
}`;
  const edgeModes = ['ink', 'mask only', 'highlight creases'];
  define('outline-rendering', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag to turn the gem',
    hint: 'Two faces meet at almost the same depth. Compare the direction they face, called the normal, to find the missing lines. Highlight creases to see exactly which pixels the second test adds.',
    params: [
      { k: 'width', label: 'Sample radius', min: 1, max: 4, step: 1, v: 2, unit: ' px' },
      { k: 'dth', label: 'Depth threshold', min: 0.01, max: 0.3, step: 0.01, v: 0.12 },
      { k: 'nth', label: 'Normal threshold', min: 0.05, max: 1.5, step: 0.05, v: 0.4 },
      { k: 'mode', label: 'Show', type: 'select', options: edgeModes, v: edgeModes[0] },
    ],
    init: () => ({ t: 0, angle: .18 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside) S.angle = I.mouse.x * .015;
      else S.angle += dt * .46;
    },
    draw(ctx, S, P, W, H) {
      const gl = FX.init();
      if (!gl) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      const w = W / 2, h = H - 56;
      const art = FX.paint('vault', w, h, (c, w, h) => {
        U.world(c, 0, 0, w, h, { theme: 'cavern', line: 240, ground: true });
        U.platform(c, 84, 232, 152, 8);
        U.prop(c, 'rock', 42, 240, 20); U.prop(c, 'rock', 282, 240, 15);
        U.glow(c, 160, 124, 155, C.teal, .4);
        U.shadow(c, 160, 232, 0, 64);
      });
      const g = FX.target('gbuf', w, h, false);
      FX.pass(FX.program('gbuf', GBUF), { time: S.t, angle: S.angle }, g, w, h);
      const edges = FX.program('edges', EDGES), args = { art, g, width: P.width, nth: P.nth, dth: P.dth };
      // Sample the two masks occasionally, keeping the readback out of ordinary frames.
      const key = JSON.stringify(P);
      if (key !== S.key || S.t >= S.next) {
        S.key = key; S.next = S.t + .4;
        FX.pass(edges, { ...args, mode: 3, useN: 1 }, null, w, h);
        S.mask ||= new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, S.mask);
        S.depth = S.extra = 0;
        for (let i = 0; i < S.mask.length; i += 4) {
          if (S.mask[i]) S.depth++;
          if (S.mask[i + 1]) S.extra++;
        }
      }
      U.pair(ctx, H, [
        { label: 'depth only', good: false, verdict: `${S.depth} edge pixels`, caption: 'A depth jump catches the silhouette but misses most folds.' },
        { label: 'depth and normals', good: true, verdict: `${S.extra} extra crease pixels`, caption: 'The direction changes sharply along each facet, even where depth barely changes.' },
      ], (c, w, top, base, i) => {
        FX.pass(edges, { ...args, mode: edgeModes.indexOf(P.mode), useN: i }, null, w, h);
        FX.copy(c, w, h, 0, top, w, h);
      });
    },
  });

  // ---------- Volumetric fog ----------
  // A 10 m hall, seen with an orthographic camera. Project each sample
  // back to the roof. Only light passing the three slots reaches the air.
  const FOG = `
uniform float steps, jitter, density, g, slope, history;
uniform sampler2D prev;
float roof(vec2 p,float z){
  float x=p.x-slope*(264.-p.y)+(z-5.)*9.;
  if(abs(z-5.)>1.5) return 0.;
  return float(abs(x-43.)<15. || abs(x-104.)<10. || abs(x-168.)<20.);
}
void main(){
  vec2 p=uv*vec2(320,264);
  float offset=jitter>.5?fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+time*.618034):.5;
  float ds=10./steps, through=exp(-density*ds), T=1., S=0.;
  float mu=dot(normalize(vec3(-slope,1.,.5)),vec3(0,0,1));
  float phase=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
  for(int i=0;i<64;i++){
    if(float(i)>=steps) break;
    float z=(float(i)+offset)*ds;
    S+=T*(1.-through)*roof(p,z)*phase;
    T*=through;
  }
  float beam=mix(S,texture(prev,uv).r,history);
  o=vec4(beam,0.,0.,1.);
}`;
  const HALL = `
uniform sampler2D fog;
uniform float T, volume, slope, filterBeam;
void main(){
  vec2 p=uv*vec2(320,264);
  vec3 base=pow(backdrop(uv),vec3(2.2));
  float beam=texture(fog,uv).r;
  if(filterBeam>.5){
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++)
      beam+=texture(fog,uv+vec2(i,j)/res).r;
    beam*=.1;
  }
  float x=p.x-slope*(264.-p.y);
  float pool=1.-smoothstep(10.,28.,min(abs(x-43.),min(abs(x-104.),abs(x-168.))));
  if(p.y<=48.) {
    base+=pow(c_accent,vec3(2.2))*pool*.85*exp(-(48.-p.y)*.16);
    beam=0.;
  }
  vec3 col=base*T+pow(c_blue,vec3(2.2))*.037*(1.-T);
  if(volume>.5) col+=pow(mix(c_accent,c_ink,.34),vec3(2.2))*beam*2.5;
  o=vec4(srgb(col),1.);
}`;
  function hall(c, w, h) {
    U.world(c, 0, 0, w, h, { theme: 'castle', ground: true, line: 216 });
    U.wall(c, 0, 0, 24, 216, U.themes.castle.ground[2]);
    U.wall(c, 296, 0, 24, 216, U.themes.castle.ground[2]);
    U.prop(c, 'door', 236, 216, 80);
    U.prop(c, 'crate', 52, 216, 34);
    U.hero(c, 127, 216, { h: 45, color: C.info });
    U.prop(c, 'chest', 178, 216, 24);
    U.prop(c, 'rock', 282, 216, 14);
  }
  define('volumetric-fog', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag across the hall to turn the sunlight',
    hint: 'Both views lose the same fraction of light over ten meters. Only lit air sends sunlight toward the camera. Compare even steps with jittered ones at a low step count, then switch on frame blending to smooth the noise.',
    params: [
      { k: 'compare', label: 'Compare with', type: 'select', options: ['distance fog', 'even steps'], v: 'distance fog' },
      { k: 'steps', label: 'Steps per pixel', min: 4, max: 64, step: 1, v: 12 },
      { k: 'density', label: 'Fog density per meter', min: 0, max: 0.6, step: 0.01, v: 0.09 },
      { k: 'g', label: 'Forward scattering', min: -0.5, max: 0.9, step: 0.05, v: 0.3 },
      { k: 'blend', label: 'Blend previous frames', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, frame: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside) S.slope = (I.mouse.x % 320) / 360 - .16;
      else if (I.auto) S.slope = null;
    },
    draw(ctx, S, P, W, H) {
      if (!FX.init()) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      const w = 160, h = 132, art = FX.paint('hall', w * 2, h * 2, hall);
      const slope = S.slope ?? .32 + .2 * Math.cos(S.t * 1.1);
      const T = Math.exp(-10 * P.density), even = P.compare === 'even steps';
      const key = JSON.stringify(P), weight = P.blend && S.key === key && Math.abs(slope - S.last) < .025 ? .76 : 0;
      const prev = FX.target('haze' + (S.frame % 2), w, h);
      const fog = FX.target('haze' + (++S.frame % 2), w, h);
      const integrate = (out, jitter, history) => FX.pass(FX.program('fog', FOG), {
        prev, slope, jitter, history, time: S.frame, g: P.g, steps: P.steps, density: P.density,
      }, out, w, h);
      integrate(fog, 1, weight);
      S.key = key; S.last = slope;
      const regular = FX.target('regular', w, h);
      if (even) integrate(regular, 0, 0);
      U.pair(ctx, H, [
        { label: even ? 'even steps' : 'distance fog', good: false,
          verdict: even ? `${P.steps} fixed samples` : `${Math.round(T * 100)}% of wall light reaches you`,
          caption: even ? 'Neighboring pixels sample the same depths. Look for stripes along the beams.' : 'Distance fades the wall equally in sunlight and shadow.' },
        { label: 'volumetric fog', good: true, verdict: `${P.steps} jittered samples${P.blend ? ' · frame blend' : ''}`,
          caption: 'The shader adds light only where a sample can see the sun through the roof.' },
      ], (c, width, top, base, i) => {
        panel(c, 'hall', HALL, { art, slope, T, filterBeam: +(i && P.blend), fog: i ? fog : regular, volume: +(even || i) }, 0, top, width, base - top, .5);
      });
    },
  });

  // ---------- Atmospheric scattering ----------
  const SKY = `
uniform float sun, steps, mie, ray;
const float RE=6360e3, RA=6460e3, HR=8e3, HM=1.2e3;
const vec3 BR=vec3(5.802e-6,13.558e-6,33.1e-6);
vec2 sphere(vec3 ro,vec3 rd,float r){ float b=dot(ro,rd), c=dot(ro,ro)-r*r, d=b*b-c; if(d<0.) return vec2(-1.); d=sqrt(d); return vec2(-b-d,-b+d); }
vec3 sky(vec3 rd, vec3 sd){
  vec3 ro=vec3(0.,RE+2.,0.);
  vec2 ta=sphere(ro,rd,RA); float tmax=ta.y;
  vec2 tg=sphere(ro,rd,RE); if(tg.x>0.) tmax=tg.x;
  float odScale=tmax/(steps*steps), odR=0., odM=0.;
  vec3 sR=vec3(0.), sM=vec3(0.);
  float mu=dot(rd,sd), pR=3./(16.*3.14159)*(1.+mu*mu), gg=.80, pM=3./(8.*3.14159)*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
  vec3 bR=BR*ray, bM=vec3(3.996e-6)*mie;
  for(int i=0;i<32;i++){
    if(float(i)>=steps) break;
    float seg=odScale*float(2*i+1);
    vec3 p=ro+rd*(odScale*float(i*i)+.5*seg);
    float h=length(p)-RE, hr=exp(-h/HR)*seg, hm=exp(-h/HM)*seg;
    odR+=hr; odM+=hm;
    vec2 tl=sphere(p,sd,RA); float ls=tl.y/64., lR=0., lM=0.; bool ok=true;
    for(int j=0;j<8;j++){
      float dl=ls*float(2*j+1);
      vec3 q=p+sd*(ls*float(j*j)+.5*dl);
      float hq=length(q)-RE;
      if(hq<0.){ ok=false; break; }
      lR+=exp(-hq/HR)*dl; lM+=exp(-hq/HM)*dl;
    }
    if(ok){ vec3 att=exp(-(bR*(odR+lR)+bM*1.1*(odM+lM))); sR+=att*hr; sM+=att*hm; }
  }
  return 13.*(sR*bR*pR+sM*bM*pM);
}
uniform vec3 sunlight;
void main(){
  vec2 p=uv*vec2(320,84);
  float h=p.y-17.;
  bool lake=h<0.;
  float x=p.x-210.;
  if(lake) x+=floor(hash(floor(vec2(p.x*.18,p.y)))*9.)-4.;
  // Cylindrical view so both the high sun and the horizon fit in the frame.
  float alt=abs(h)*.0165, az=x*.0165;
  vec3 rd=vec3(sin(az)*cos(alt),sin(alt),cos(az)*cos(alt));
  vec3 sd=vec3(0.,sin(sun),cos(sun));
  vec3 col=sky(rd,sd);
  if(length(vec2(x,abs(h)-sun/.0165))<7.) col+=sunlight*24.;
  col=srgb(aces(col));
  if(lake) col*=mix(.46,.84,hash(floor(vec2(p.x*.12,p.y))));
  o=vec4(floor(col*40.+.5)/40.,1.);
}`;

  // Independent optical-depth probe for the direct beam, including dust.
  function sunlight(elev, ray, mie) {
    if (elev < 0) return [0, 0, 0];
    const b = 6360 * Math.sin(elev), len = Math.sqrt(b * b + 100 * 12820) - b;
    let air = 0, dust = 0;
    for (let k = 0; k < 96; k++) {
      const ds = len * (2 * k + 1) / (96 ** 2);
      const t = len * k * k / (96 ** 2) + ds * .5;
      const h = Math.sqrt(6360 ** 2 + t * (t + 2 * b)) - 6360;
      air += Math.exp(-h / 8) * ds;
      dust += Math.exp(-h / 1.2) * ds;
    }
    return [.005802, .013558, .0331].map(k => Math.exp(-k * air * ray - .00444 * dust * mie));
  }
  function lakeshore(c, y, w) {
    c.save(); c.translate(0, y);
    for (let x = 0; x < w; x += 2) {
      const edge = Math.min(1, Math.abs(x - 420) / 145);
      const peak = 2 + 2 * Math.floor(edge * (4 + U.noise1(x / 90, 2) * 13 + U.noise1(x / 36, 7) * 4));
      c.fillStyle = C.bg2 + 'a8'; c.fillRect(x, 134 - peak, 2, peak);
    }
    for (const [x, size] of [[0, 90], [60, 68], [554, 86], [602, 120]]) {
      for (let j = 0; j < size; j += 2) {
        const r = Math.floor(j * .19 + (j % 26) * .38);
        c.fillStyle = C.bg; c.fillRect(x - r, 142 - size + j, 2 * r + 2, 2);
      }
    }
    U.platform(c, -12, 140, 200, 30); U.platform(c, 530, 140, 130, 30);
    U.hero(c, 152, 140, { h: 30, color: C.accent });
    U.prop(c, 'rock', 96, 140, 14);
    c.restore();
  }
  define('atmospheric-scattering', {
    h: 416,
    fidelity: 'live-gpu',
    hint: 'Watch the direct sunlight reaching the shore. Blue scatters more strongly than red. Near the horizon light crosses much more air, so almost no blue reaches you directly. Turn off the sunset animation to set the sun height.',
    params: [
      { k: 'auto', label: 'Animate sunset', type: 'bool', v: true },
      { k: 'sun', label: 'Sun height', min: -4, max: 54, step: 0.5, v: 3, unit: '°' },
      { k: 'ray', label: 'Air (Rayleigh)', min: 0.2, max: 3, step: 0.1, v: 1 },
      { k: 'mie', label: 'Haze (Mie)', min: 0, max: 5, step: 0.1, v: 1 },
      { k: 'steps', label: 'Samples per ray', min: 4, max: 32, step: 1, v: 16 },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      if (!FX.init()) return FX.none(ctx, W, H);
      U.clear(ctx, H);
      const deg = P.auto ? U.clamp(P.sun + 2 + 4.9 * Math.cos(.84 * S.t + 1.67), -4, 54) : P.sun;
      const lanes = [48, deg].map((d, i) => {
        const sun = d * Math.PI / 180, light = sunlight(sun, P.ray, P.mie);
        return {
          label: `${i ? 'sun elevation' : 'high sun'} · ${d.toFixed(1)}°`, sun, light,
          verdict: d < 0 ? 'no direct sunlight' : `direct light · ${Math.round(light[0] * 100)}% red · ${Math.round(light[2] * 100)}% blue`,
          caption: i ? 'As the path lengthens, blue leaves the direct beam first.' : 'A short path leaves most colors in the beam. Scattered blue lights the sky.',
        };
      });
      U.lanes(ctx, H, lanes, (c, w, h, i) => {
        const { sun, light } = lanes[i];
        panel(c, 'sky', SKY, { sun, sunlight: light, steps: P.steps, mie: P.mie, ray: P.ray }, 0, 28, w, h - 40, .5);
        lakeshore(c, 28, w);
      });
    },
  });
})();
