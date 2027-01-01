// Rendering, part 2: post stack, depth of field, motion blur, lens effects, screen-space reflections,
// terrain clipmaps, impostors, frame timelines, Hi-Z culling, clusters, meshlets, VRS, frame generation,
// GPU architecture, scan, radix sort and GPU particles. Shader demos run real passes on the shared FX
// context (post.js); the others run the real algorithm in JS on small data you can watch step by step.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const FX = () => window.Demo.FX;
  const TOP = 28, FOOT = 12;

  // ---------------------------------------------------------------- shared HDR scene
  // A raymarched colonnade at dusk: pillars every 3 m, a lamp on each, spheres at 1.4, 7 and 14 m and a
  // spinning cross. Output: rgb = linear HDR radiance, a = view depth (negative on the floor, for SSR).
  // mode 1 writes screen velocity in pixels (rg) and view depth (b), from the previous camera and spin.
  const SCENE = `
uniform vec3 cp, ct, pp, pt;
uniform float spin, pspin, mode, mirror, tanh, fogk;
vec3 L(vec3 c){ return pow(c,vec3(2.2)); }
mat3 basis(vec3 p,vec3 t){ vec3 f=normalize(t-p), r=normalize(cross(f,vec3(0,1,0))); return mat3(r,cross(r,f),f); }
vec2 r2(vec2 p,float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c)*p; }
float box(vec3 p,vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
const vec3 SPC=vec3(.35,.8,-3.4);
const vec3 SUND=normalize(vec3(-.55,.30,.78));
vec2 map(vec3 p,float sp){
  vec2 r=vec2(p.y,1.);
  vec3 q=p; q.x=abs(q.x)-2.6; q.z-=3.*clamp(floor(q.z/3.+.5),-9.,0.);
  float d=box(q-vec3(0,1.3,0),vec3(.3,1.3,.3)); if(d<r.x) r=vec2(d,2.);
  d=length(q-vec3(0.,2.86,0.))-.14; if(d<r.x) r=vec2(d,4.);
  d=length(p-vec3(-1.05,.5,-1.5))-.5; if(d<r.x) r=vec2(d,3.);
  d=length(p-vec3(1.25,.7,-7.))-.7; if(d<r.x) r=vec2(d,6.);
  d=length(p-vec3(-1.1,.9,-14.))-.9; if(d<r.x) r=vec2(d,3.);
  vec3 s=p-SPC; s.xz=r2(s.xz,sp); s.xy=r2(s.xy,.45);
  d=min(box(s,vec3(.75,.1,.1)),box(s,vec3(.1,.1,.75)))-.03; if(d<r.x) r=vec2(d,5.);
  return r;
}
float march(vec3 ro,vec3 rd,float sp,out float id){
  float t=.04; id=0.;
  for(int i=0;i<96;i++){ vec2 h=map(ro+rd*t,sp); if(h.x<.0015*t){ id=h.y; return t; } t+=h.x; if(t>70.) break; }
  return 1e4;
}
vec3 nrm(vec3 p,float sp){ vec2 e=vec2(.002,0.);
  return normalize(vec3(map(p+e.xyy,sp).x-map(p-e.xyy,sp).x,map(p+e.yxy,sp).x-map(p-e.yxy,sp).x,map(p+e.yyx,sp).x-map(p-e.yyx,sp).x)); }
vec3 skyc(vec3 rd){
  float y=max(rd.y,0.);
  vec3 c=mix(L(vec3(.96,.66,.48))*1.3,L(vec3(.33,.42,.62))*.8,smoothstep(0.,.3,y));
  c=mix(c,L(vec3(.08,.11,.24))*.9,smoothstep(.25,.85,y));
  float mu=max(dot(rd,SUND),0.);
  return c+vec3(1.,.82,.6)*(pow(mu,700.)*60.+pow(mu,8.)*.35);
}
float shadow(vec3 p,float sp){ float r=1., t=.05; for(int i=0;i<18;i++){ float h=map(p+SUND*t,sp).x; r=min(r,10.*h/t); t+=clamp(h,.05,.6); if(r<.01||t>12.) break; } return clamp(r,0.,1.); }
vec3 albedo(float id,vec3 p){
  if(id==1.){ vec2 g=floor(p.xz*1.0); float k=mod(g.x+g.y,2.); return mix(L(c_line)*.8,L(c_mute)*.6,k); }
  if(id==2.) return mix(L(c_mute),L(c_accent),.3)*.62;
  if(id==3.) return L(c_teal);
  if(id==6.) return L(c_accent);
  return L(c_pink);
}
vec3 shade(vec3 ro,vec3 rd,float t,float id,float sp){
  if(id==0.) return skyc(rd);
  vec3 p=ro+rd*t;
  if(id==4.) return L(c_yellow)*28.;
  vec3 n=nrm(p,sp), a=albedo(id,p);
  float sun=max(dot(n,SUND),0.)*shadow(p+n*.01,sp);
  vec3 c=a*(vec3(1.,.74,.5)*2.2*sun+L(vec3(.30,.38,.58))*.42*(.6+.4*n.y));
  // warm bounce from the nearest lamp row
  vec3 q=p; q.x=abs(q.x)-2.6; q.z-=3.*clamp(floor(q.z/3.+.5),-9.,0.);
  vec3 lv=vec3(0.,2.86,0.)-q; float ld=length(lv);
  c+=a*L(c_yellow)*3.*max(dot(n,lv/ld),0.)/(1.+ld*ld*1.4);
  return mix(c,L(vec3(.62,.52,.58))*.75,1.-exp(-t*fogk));
}
vec2 proj(vec3 w,vec3 eye,vec3 tgt){ mat3 B=basis(eye,tgt); vec3 v=(w-eye)*B; return (v.xy/v.z/tanh/vec2(res.x/res.y,1.))*.5+.5; }
void main(){
  vec2 sp2=(uv*2.-1.)*vec2(res.x/res.y,1.)*tanh;
  mat3 B=basis(cp,ct); vec3 rd=normalize(B*vec3(sp2,1.));
  float id; float t=march(cp,rd,spin,id);
  vec3 hp=cp+rd*t; float z=id==0.?999.:dot(hp-cp,B[2]);
  if(mode>.5){
    vec2 prev;
    if(id==0.){ mat3 P=basis(pp,pt); vec3 v=rd*P; prev=(v.xy/v.z/tanh/vec2(res.x/res.y,1.))*.5+.5; }
    else { vec3 w=hp; if(id==5.) w.xz=SPC.xz+r2(hp.xz-SPC.xz,spin-pspin); prev=proj(w,pp,pt); }
    o=vec4((uv-prev)*res,z,1.); return;
  }
  vec3 col=shade(cp,rd,t,id,spin);
  if(id==1.&&mirror>.5){
    vec3 rr=reflect(rd,vec3(0,1,0)); float id2; float t2=march(hp+vec3(0,.01,0),rr,spin,id2);
    float F=.04+.96*pow(1.-max(-rd.y,0.),5.);
    col+=shade(hp,rr,t2,id2,spin)*mix(.35,1.,F)*.55;
  }
  o=vec4(col,id==1.?-z:z);
}`;
  const SHOW = `
uniform sampler2D img; uniform float ev;
void main(){ o=vec4(srgb(aces(texture(img,uv).rgb*ev)),1.); }`;

  // camera on a slow dolly down the colonnade
  function cam(t, sway = 1) {
    const x = Math.sin(t * 0.35) * 0.55 * sway, z = 2.4 + Math.sin(t * 0.21) * 0.4;
    return { cp: [x, 1.05, z], ct: [x * 0.4 - 0.1, 0.85, -6] };
  }
  function sceneUniforms(c, pc, spin, pspin, extra = {}) {
    return { cp: c.cp, ct: c.ct, pp: pc.cp, pt: pc.ct, spin, pspin, mode: 0, mirror: 0, tanh: 0.48, fogk: 0.02, ...extra };
  }
  // drag to wipe between two renders; a click without a drag goes to onClick(x, y)
  function wipe(S, I, H, onClick) {
    const m = I.mouse;
    if (m.down && m.inside && m.y > TOP && m.y < H - FOOT) {
      if (!S.drag) S.drag = { x: m.x, y: m.y, moved: false };
      if (Math.abs(m.x - S.drag.x) > 5) S.drag.moved = true;
      if (S.drag.moved || !onClick) S.split = U.clamp(m.x / U.W, 0.04, 0.96);
      S.hold = 4;
    } else {
      if (S.drag && !S.drag.moved && onClick) onClick(S.drag.x, S.drag.y);
      S.drag = null;
    }
  }
  function autoSplit(S, dt) { if (S.hold > 0) S.hold -= dt; else S.split = 0.5 + 0.28 * Math.sin(S.t * 0.5); }
  function splitLine(ctx, x, top, h, left, right, lc = C.bad, rc = C.good) {
    ctx.fillStyle = C.ink; ctx.fillRect(Math.round(x) - 1, top, 2, h);
    U.shape(ctx, x - 6, top + h / 2 - 10, 12, 20, C.ink);
    if (left) U.tag(ctx, Math.max(46, x - 52), top + 18, left, lc);
    if (right) U.tag(ctx, Math.min(U.W - 46, x + 52), top + 18, right, rc);
  }
  // copy the current default framebuffer twice: full width, then only right of the split
  function drawWipe(ctx, fx, w, h, x0, y0, W, viewH, split, renderLeft, renderRight) {
    renderLeft(); fx.copy(ctx, w, h, x0, y0, W, viewH);
    renderRight(); ctx.save(); ctx.beginPath(); ctx.rect(split * W, y0, W - split * W, viewH); ctx.clip(); fx.copy(ctx, w, h, x0, y0, W, viewH); ctx.restore();
  }
  // average a texture down to a tiny RGBA8 target and read it back (a few times a second)
  const REDUCE = `
uniform sampler2D src; uniform vec2 srcRes; uniform vec4 pick;
void main(){
  vec2 cell=srcRes/res; vec4 acc=vec4(0.); float n=0.;
  for(int y=0;y<12;y++) for(int x=0;x<12;x++){
    vec2 p=(floor(gl_FragCoord.xy)+(vec2(x,y)+.5)/12.)*cell/srcRes;
    acc+=texture(src,p); n+=1.;
  }
  o=acc/n;
}`;
  function readMean(fx, key, srcTarget, sw, sh) {
    const gl = fx.init(), t = fx.target(key, 16, 8, false);
    fx.pass(fx.program('r2reduce', REDUCE), { src: srcTarget, srcRes: [sw, sh] }, t, 16, 8);
    const buf = new Uint8Array(16 * 8 * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readPixels(0, 0, 16, 8, gl.RGBA, gl.UNSIGNED_BYTE, buf); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const m = [0, 0, 0, 0]; for (let i = 0; i < buf.length; i++) m[i & 3] += buf[i] / 255 / 128; return m;
  }
  function needGL(ctx, W, H) { const fx = FX(); if (!fx || !fx.init()) { if (fx) fx.none(ctx, W, H); else U.clear(ctx, H); return null; } return fx; }

  // ---------------------------------------------------------------- post stack (intro)
  const BLOOM_DOWN = `
uniform sampler2D src; uniform vec2 srcRes; uniform float first;
void main(){
  vec2 px=1./srcRes; vec3 s=vec3(0.); float wsum=0.;
  for(int i=0;i<4;i++){ vec2 o2=vec2(i&1,i>>1)*2.-1.; vec3 c=texture(src,uv+o2*px).rgb;
    float w=first>.5?1./(1.+dot(c,vec3(.2126,.7152,.0722))):1.; s+=c*w; wsum+=w; }
  o=vec4(s/wsum,1.);
}`;
  const BLOOM_UP = `
uniform sampler2D low, high; uniform vec2 lowRes;
void main(){
  vec2 px=1./lowRes; vec3 s=texture(low,uv).rgb*4.;
  s+=(texture(low,uv+vec2(px.x,0)).rgb+texture(low,uv-vec2(px.x,0)).rgb+texture(low,uv+vec2(0,px.y)).rgb+texture(low,uv-vec2(0,px.y)).rgb)*2.;
  s+=texture(low,uv+px).rgb+texture(low,uv-px).rgb+texture(low,uv+vec2(px.x,-px.y)).rgb+texture(low,uv+vec2(-px.x,px.y)).rgb;
  o=vec4(texture(high,uv).rgb+s/16.,1.);
}`;
  const STACK = `
uniform sampler2D img, bloom; uniform float ev, onBloom, onTone, onGrade, onVig, onGrain, raw, bloomK, frame;
void main(){
  vec3 c=texture(img,uv).rgb;
  if(raw>.5){ o=vec4(srgb(c*ev*.8),1.); return; }
  if(onBloom>.5) c=mix(c,texture(bloom,uv).rgb/5.,bloomK);
  c*=ev;
  c=onTone>.5?aces(c):clamp(c*.8,0.,1.);
  if(onGrade>.5){
    float l=dot(c,vec3(.2126,.7152,.0722));
    vec3 shadows=vec3(.86,1.,1.18), highs=vec3(1.14,1.0,.82);
    c=c*mix(shadows,highs,smoothstep(.05,.6,l));
    c=mix(vec3(l),c,1.12); c=pow(max(c,0.),vec3(1.06));
  }
  if(onVig>.5){ vec2 d=(uv-.5)*vec2(res.x/res.y,1.), k=vec2(.5*res.x/res.y,.5); float f=1./(1.+.4*dot(d,d)/dot(k,k)); c*=f*f; }
  vec3 s=srgb(c);
  if(onGrain>.5){ float n=hash(floor(gl_FragCoord.xy)+fract(frame*.618)*vec2(97.,41.))+hash(floor(gl_FragCoord.xy)*1.7+frame)-1.;
    float l=dot(s,vec3(.33)); s+=n*.04*(1.-abs(l*2.-1.)*.6); }
  o=vec4(s,1.);
}`;
  function bloomChain(fx, src, w, h, keyBase) {
    const down = fx.program('r2bdown', BLOOM_DOWN), up = fx.program('r2bup', BLOOM_UP);
    const mips = []; let cw = w, ch = h, prev = src;
    for (let i = 0; i < 5; i++) {
      cw = Math.max(2, Math.round(cw / 2)); ch = Math.max(2, Math.round(ch / 2));
      const t = fx.target(`${keyBase}d${i}`, cw, ch); fx.pass(down, { src: prev, srcRes: [prev.w, prev.h], first: i === 0 ? 1 : 0 }, t, cw, ch); mips.push(t); prev = t;
    }
    let low = mips[4];
    for (let i = 3; i >= 0; i--) { const t = fx.target(`${keyBase}u${i}`, mips[i].w, mips[i].h); fx.pass(up, { low, high: mips[i], lowRes: [low.w, low.h] }, t, mips[i].w, mips[i].h); low = t; }
    return low;
  }
  const LAYERS = [['onBloom', 'Bloom'], ['onTone', 'Tone map'], ['onGrade', 'Grade'], ['onVig', 'Vignette'], ['onGrain', 'Grain']];
  define('post-stack', {
    h: 330,
    fidelity: 'live-gpu',
    tip: 'Click a layer in the strip to switch it off · drag the picture to wipe',
    hint: 'The same HDR frame, rendered once. Left of the line you see it as the renderer wrote it, clamped straight to the screen: the lamps burn to flat white and the sky clips. Right of the line it goes through a post stack, in order: bloom on the HDR values, exposure and an ACES tone curve, a color grade, a vignette and film grain. Click a layer in the strip to take it out and see what it was doing.',
    params: [
      { k: 'ev', label: 'Exposure', min: -2, max: 2, step: 0.1, v: 0, unit: ' EV' },
      { k: 'bloom', label: 'Bloom strength', min: 0, max: 0.2, step: 0.01, v: 0.08 },
    ],
    init: () => ({ t: 0, split: 0.5, hold: 0, frame: 0, on: { onBloom: 1, onTone: 1, onGrade: 1, onVig: 1, onGrain: 1 } }),
    update(S, dt, P, I) {
      S.t += dt; autoSplit(S, dt);
      const m = I.mouse, stripY = 330 - FOOT - 44;
      if (m.clicked && m.y > stripY && m.y < stripY + 40) {
        const i = Math.floor((m.x - 112) / 96); if (i >= 0 && i < LAYERS.length) { const k = LAYERS[i][0]; S.on[k] = S.on[k] ? 0 : 1; S.hold = 4; }
        m.clicked = false;
      } else if (m.y < stripY) wipe(S, I, stripY + FOOT);
    },
    draw(ctx, S, P, W, H) {
      const fx = needGL(ctx, W, H); if (!fx) return;
      U.clear(ctx, H); S.frame++;
      const viewH = H - TOP - FOOT - 46, w = W / 2, h = viewH / 2;
      const c = cam(S.t), A = fx.target('r2stackA', w, h);
      fx.pass(fx.program('r2scene', SCENE), sceneUniforms(c, c, S.t * 0.6, S.t * 0.6, { mirror: 1 }), A, w, h);
      const bloom = bloomChain(fx, A, w, h, 'r2stk');
      const n = LAYERS.filter(([k]) => S.on[k]).length, ev = Math.pow(2, P.ev) * 0.9;
      U.lanes(ctx, H, [{ label: 'one HDR frame through the post stack', good: n >= 4, verdict: `${n} of 5 layers on · ${Math.round(S.split * 100)}% raw`,
        caption: 'Left: the raw frame clamped to the screen. Right: the same pixels after the stack. Each layer is one full-screen shader pass.' }], () => {});
      const prog = fx.program('r2stack', STACK), base = { img: A, bloom, ev, bloomK: P.bloom, frame: S.frame, ...S.on };
      drawWipe(ctx, fx, w, h, 0, TOP, W, viewH, S.split, () => fx.pass(prog, { ...base, raw: 1 }, null, w, h), () => fx.pass(prog, { ...base, raw: 0 }, null, w, h));
      splitLine(ctx, S.split * W, TOP, viewH, 'raw frame', 'after post');
      // the stack, in order
      const y = TOP + viewH + 4;
      ctx.fillStyle = C.bg; ctx.fillRect(0, y - 4, W, 48);
      U.text(ctx, 'HDR scene', 12, y + 24, C.ink, 11);
      LAYERS.forEach(([k, name], i) => {
        const x = 112 + i * 96, on = S.on[k];
        U.shape(ctx, x, y + 6, 86, 28, on ? C.bg2 : C.bg, on ? C.accent : C.line);
        U.text(ctx, name, x + 43, y + 24, on ? C.accent : C.mute, 11, 'center');
        U.text(ctx, '›', x - 6, y + 24, C.mute, 11, 'center');
      });
      U.text(ctx, '› screen', 112 + 5 * 96 - 2, y + 24, C.ink, 11);
    },
  });

  // ---------------------------------------------------------------- depth of field
  const COC = `
uniform sampler2D img, focus; uniform float A, fl, pxm, maxR;
void main(){ vec4 s=texture(img,uv); float z=abs(s.a), zf=max(texture(focus,vec2(.5)).r*64.,fl*2.);
  // thin lens: CoC diameter c = f^2/N * (z - zf) / (z (zf - f)); radius in pixels
  o=vec4(s.rgb,clamp(.5*A*(z-zf)/(z*(zf-fl))*pxm,-maxR,maxR)); }`;
  const FOCUS = `
uniform sampler2D img, prev; uniform vec2 fuv; uniform float rate;
void main(){ float z=min(abs(texture(img,fuv).a),63.)/64.; float p=texture(prev,vec2(.5)).r; o=vec4(mix(p,z,rate),0.,0.,1.); }`;
  const GATHER = `
uniform sampler2D coc, img; uniform float naive, samples, maxR, ev;
const float GA=2.39996323;
void main(){
  vec4 c0=texture(coc,uv); float cs=abs(c0.a), zc=abs(texture(img,uv).a);
  vec3 acc=c0.rgb; float tot=1.;
  for(int i=0;i<160;i++){
    if(float(i)>=samples) break;
    float u=(float(i)+.5)/samples, ang=float(i)*GA;
    if(naive>.5){
      vec2 off=vec2(cos(ang),sin(ang))*sqrt(u)*cs/res;
      acc+=texture(coc,uv+off).rgb; tot+=1.;
    } else {
      float r=sqrt(u)*maxR; vec2 tc=uv+vec2(cos(ang),sin(ang))*r/res;
      vec4 s=texture(coc,tc); float ss=abs(s.a);
      if(abs(texture(img,tc).a)>zc) ss=clamp(ss,0.,cs*2.);
      float m=smoothstep(r-.5,r+.5,ss);
      acc+=mix(acc/tot,s.rgb,m); tot+=1.;
    }
  }
  o=vec4(srgb(aces(acc/tot*ev)),1.);
}`;
  define('depth-of-field', {
    h: 310,
    fidelity: 'live-gpu',
    tip: 'Click something to focus on it · drag to wipe',
    hint: 'A real thin-lens circle of confusion computed from the depth buffer, then a gather blur with the same number of taps on both sides. Left: each pixel blurs by its own circle, the cheap way, so the sharp sphere smears into the soft pillars behind it and blurry things in front stop at a hard edge. Right: scatter-as-gather. Each tap asks whether its own circle reaches this pixel, and background taps cannot spill over a sharper foreground. The lamps turn into round bokeh because they are far brighter than 1.',
    params: [
      { k: 'fstop', label: 'Aperture (f-stop)', min: 1.2, max: 16, step: 0.1, v: 1.4, fmt: (v) => `f/${v.toFixed(1)}` },
      { k: 'focal', label: 'Focal length', min: 35, max: 200, step: 1, v: 70, unit: ' mm' },
      { k: 'samples', label: 'Taps per pixel', min: 8, max: 128, step: 4, v: 64 },
    ],
    init: () => ({ t: 0, split: 0.5, hold: 0, fuv: [0.55, 0.25], ping: 0, focusM: 0, frame: 0 }),
    update(S, dt, P, I) {
      S.t += dt; autoSplit(S, dt);
      wipe(S, I, 310, (x, y) => { S.fuv = [x / U.W, 1 - (y - TOP) / (310 - TOP - FOOT)]; S.picked = true; });
      if (!S.picked) S.fuv = Math.floor(S.t / 4) % 2 ? [0.42, 0.62] : [0.55, 0.25];
    },
    draw(ctx, S, P, W, H) {
      const fx = needGL(ctx, W, H); if (!fx) return;
      U.clear(ctx, H); S.frame++;
      const viewH = H - TOP - FOOT, w = W / 2, h = viewH / 2;
      const x = Math.sin(S.t * 0.2) * 0.1, c = { cp: [x - 1.25, 0.8, 3.6], ct: [-1.7, 1.75, -20] }, A = fx.target('r2dofA', w, h);
      const tanh = 18 / P.focal / (w / h);
      fx.pass(fx.program('r2scene', SCENE), sceneUniforms(c, c, S.t * 0.3, S.t * 0.3, { mirror: 1, tanh }), A, w, h);
      const F0 = fx.target('r2focus' + (S.ping & 1), 1, 1), F1 = fx.target('r2focus' + ((S.ping + 1) & 1), 1, 1); S.ping++;
      fx.pass(fx.program('r2focusp', FOCUS), { img: A, prev: F1, fuv: S.fuv, rate: S.frame < 3 ? 1 : 0.12 }, F0, 1, 1);
      // thin lens on a 36 mm wide sensor: the image is w pixels across the sensor
      const f = P.focal / 1000, N = P.fstop, maxR = 14, pxm = w / 0.036, Aq = (f * f) / N;
      const CO = fx.target('r2dofC', w, h);
      fx.pass(fx.program('r2coc', COC), { img: A, focus: F0, A: Aq, fl: f, pxm, maxR }, CO, w, h);
      if (S.frame % 10 === 1) S.focusM = Math.max(readMean(fx, 'r2dofRead', F0, 1, 1)[0] * 64, 2 * f);
      const zf = S.focusM, rInf = 0.5 * Aq / (zf - f) * pxm * 2;
      U.lanes(ctx, H, [{ label: `f/${N.toFixed(1)} · ${P.focal} mm · focus ${zf.toFixed(1)} m`, good: true, verdict: `background blur up to ${rInf.toFixed(0)} px across`,
        caption: 'Click anything to rack focus to it. Open the aperture (smaller f-number) or use a longer lens and the blur grows.' }], () => {});
      const g = fx.program('r2gather', GATHER), base = { coc: CO, img: A, samples: P.samples, maxR, ev: 0.9 };
      drawWipe(ctx, fx, w, h, 0, TOP, W, viewH, S.split, () => fx.pass(g, { ...base, naive: 1 }, null, w, h), () => fx.pass(g, { ...base, naive: 0 }, null, w, h));
      splitLine(ctx, S.split * W, TOP, viewH, 'own circle only', 'scatter as gather');
      const fx0 = S.fuv[0] * W, fy0 = TOP + (1 - S.fuv[1]) * viewH;
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5; ctx.strokeRect(fx0 - 7, fy0 - 7, 14, 14); ctx.lineWidth = 1;
    },
  });

  // ---------------------------------------------------------------- motion blur (McGuire et al. 2012)
  const TILEMAX = `
uniform sampler2D vel; uniform float K, shutter;
void main(){ vec2 best=vec2(0.); ivec2 b=ivec2(gl_FragCoord.xy)*int(K);
  for(int y=0;y<16;y++){ if(float(y)>=K) break; for(int x=0;x<16;x++){ if(float(x)>=K) break;
    vec2 v=texelFetch(vel,b+ivec2(x,y),0).rg*shutter; if(dot(v,v)>dot(best,best)) best=v; } }
  float l=length(best); if(l>K) best*=K/l; o=vec4(best,0.,1.); }`;
  const NEIGHBOR = `
uniform sampler2D tile;
void main(){ vec2 best=vec2(0.); ivec2 c=ivec2(gl_FragCoord.xy), sz=textureSize(tile,0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 v=texelFetch(tile,clamp(c+ivec2(x,y),ivec2(0),sz-1),0).rg; if(dot(v,v)>dot(best,best)) best=v; }
  o=vec4(best,0.,1.); }`;
  const RECON = `
uniform sampler2D img, vel, nmax; uniform float naive, samples, shutter, K, ev, frame;
float cone(float d,float v){ return clamp(1.-d/max(v,1e-3),0.,1.); }
float cyl(float d,float v){ return 1.-smoothstep(.95*v,1.05*v,d); }
float zcmp(float a,float b){ return clamp(1.-(a-b)/.4,0.,1.); }
void main(){
  vec2 X=gl_FragCoord.xy; vec3 cX=texture(img,uv).rgb; vec3 vx3=texelFetch(vel,ivec2(X),0).rgb; vec2 vX=vx3.rg*shutter; float zX=vx3.b;
  float lX=length(vX); if(lX>K) { vX*=K/lX; lX=K; }
  float j=hash(X+frame)-.5;
  if(naive>.5){
    vec3 acc=vec3(0.);
    for(int i=0;i<40;i++){ if(float(i)>=samples) break; float t=mix(-.5,.5,(float(i)+.5+j)/samples); acc+=texture(img,uv+vX*t/res).rgb; }
    o=vec4(srgb(aces(acc/samples*ev)),1.); return;
  }
  vec2 vN=texture(nmax,uv).rg; float lN=length(vN);
  if(lN<.5){ o=vec4(srgb(aces(cX*ev)),1.); return; }
  float w=1./max(lX,1.); vec3 sum=cX*w;
  for(int i=0;i<40;i++){
    if(float(i)>=samples) break;
    float t=mix(-1.,1.,(float(i)+j+1.)/(samples+1.));
    vec2 Y=X+vN*t*.5; float d=length(Y-X);
    vec3 vy3=texelFetch(vel,ivec2(clamp(Y,vec2(0.),res-1.)),0).rgb; float lY=min(length(vy3.rg*shutter),K), zY=vy3.b;
    float f=zcmp(zX,zY), b=zcmp(zY,zX);
    float a=f*cone(d,lY)+b*cone(d,lX)+cyl(d,lY)*cyl(d,lX)*2.;
    sum+=a*texture(img,Y/res).rgb; w+=a;
  }
  o=vec4(srgb(aces(sum/w*ev)),1.);
}`;
  define('motion-blur', {
    h: 310,
    fidelity: 'live-gpu',
    tip: 'Drag to wipe between the two',
    hint: 'The camera pans and the cross spins. Each frame writes a velocity buffer (how far every pixel moved since the last frame, in pixels) next to the color. Left: blur each pixel along its own velocity. The spinning cross smears inside its own outline, but the blur stops dead at its silhouette, because the background pixels around it are not moving. Right: McGuire\'s reconstruction filter. It takes the largest velocity in each 8 x 8 tile and its neighbors, then gathers along that, with depth tests deciding who covers whom. Now the cross smears out over the background as a real shutter would.',
    params: [
      { k: 'shutter', label: 'Shutter angle', min: 0, max: 360, step: 15, v: 180, unit: '°' },
      { k: 'spin', label: 'Spin speed', min: 0, max: 30, step: 1, v: 18, unit: ' rad/s' },
      { k: 'pan', label: 'Camera pan', min: 0, max: 2, step: 0.1, v: 0.5 },
      { k: 'samples', label: 'Taps per pixel', min: 4, max: 32, step: 1, v: 15 },
    ],
    init: () => ({ t: 0, split: 0.5, hold: 0, frame: 0 }),
    update(S, dt, P, I) { S.t += dt; autoSplit(S, dt); wipe(S, I, 310); },
    draw(ctx, S, P, W, H) {
      const fx = needGL(ctx, W, H); if (!fx) return;
      U.clear(ctx, H); S.frame++;
      const viewH = H - TOP - FOOT, w = W / 2, h = viewH / 2, dt = 1 / 60, Kt = 12;
      const camAt = (t) => { const x = Math.sin(t * 0.8) * 0.6 * P.pan; return { cp: [x + 0.2, 1.0, 0.4], ct: [0.35 + Math.sin(t * 0.8 + 0.6) * 1.6 * P.pan, 0.8, -6] }; };
      const c = camAt(S.t), pc = camAt(S.t - dt), spin = S.t * P.spin, pspin = (S.t - dt) * P.spin;
      const sc = fx.program('r2scene', SCENE), A = fx.target('r2mbA', w, h), V = fx.target('r2mbV', w, h);
      const u = sceneUniforms(c, pc, spin, pspin, { mirror: 0 });
      fx.pass(sc, u, A, w, h); fx.pass(sc, { ...u, mode: 1 }, V, w, h);
      const sh = P.shutter / 360, tw = Math.ceil(w / Kt), th = Math.ceil(h / Kt);
      const T1 = fx.target('r2mbT', tw, th), N1 = fx.target('r2mbN', tw, th);
      fx.pass(fx.program('r2tile', TILEMAX), { vel: V, K: Kt, shutter: sh }, T1, tw, th);
      fx.pass(fx.program('r2nbr', NEIGHBOR), { tile: T1 }, N1, tw, th);
      const tip = (P.spin * 0.75 * sh / 60) * (h / (2 * 0.48 * 3.8)) * 2;
      U.lanes(ctx, H, [{ label: `shutter ${P.shutter}° · ${Kt}×${Kt} tiles`, good: true, verdict: `cross tips move ~${tip.toFixed(1)} px per exposure`,
        caption: 'A 180° shutter blurs over half the frame time, like film. 0° is a still, 360° blurs the whole frame. The blur is capped at one tile (12 px here).' }], () => {});
      const r = fx.program('r2recon', RECON), base = { img: A, vel: V, nmax: N1, samples: P.samples, shutter: sh, K: Kt, ev: 0.9, frame: S.frame % 64 };
      drawWipe(ctx, fx, w, h, 0, TOP, W, viewH, S.split, () => fx.pass(r, { ...base, naive: 1 }, null, w, h), () => fx.pass(r, { ...base, naive: 0 }, null, w, h));
      splitLine(ctx, S.split * W, TOP, viewH, 'own velocity', 'tile max + depth');
    },
  });

  // ---------------------------------------------------------------- lens effects
  const LENS = `
uniform sampler2D img; uniform float ca, vig, grain, gsize, frame, ev, clean;
vec3 tm(vec2 p){ return aces(texture(img,p).rgb*ev); }
void main(){
  vec2 d=uv-.5; vec2 da=d*vec2(res.x/res.y,1.); float rn=dot(da,da)/dot(vec2(.5*res.x/res.y,.5),vec2(.5*res.x/res.y,.5));
  vec3 c;
  if(clean>.5) c=tm(uv);
  else { vec2 off=d*ca*rn/(res.x*2.); c=vec3(tm(uv-off).r,tm(uv).g,tm(uv+off).b); }
  if(clean<.5){ float f=1./(1.+rn*vig); c*=f*f; }
  vec3 s=srgb(c);
  if(clean<.5&&grain>0.){
    vec2 g=floor(gl_FragCoord.xy/gsize);
    float n=(hash(g+fract(frame*.1031)*113.)+hash(g*1.31+frame*.7)+hash(g*.71-frame)-1.5)*1.15;
    float l=dot(s,vec3(.2126,.7152,.0722));
    s+=n*grain*(.35+.65*4.*l*(1.-l));
  }
  o=vec4(s,1.);
}`;
  define('lens-effects', {
    h: 300,
    fidelity: 'live-gpu',
    tip: 'Drag to wipe between clean and lensed',
    hint: 'Three camera flaws, each one short shader pass on the tone-mapped frame. Chromatic aberration samples red and blue a little in and out from the center, growing with the square of the distance, so fringes appear only toward the corners. The vignette darkens the edges with a smooth falloff. Grain adds fresh noise every frame, strongest in the midtones as film does. The verdict turns pink when an effect reaches the point where most players read it as a broken screen rather than a camera.',
    params: [
      { k: 'ca', label: 'Chromatic aberration', min: 0, max: 12, step: 0.5, v: 1.5, unit: ' px' },
      { k: 'vig', label: 'Vignette', min: 0, max: 2, step: 0.05, v: 0.4 },
      { k: 'grain', label: 'Grain', min: 0, max: 0.2, step: 0.005, v: 0.035 },
      { k: 'gsize', label: 'Grain size', min: 1, max: 3, step: 1, v: 1, unit: ' px' },
    ],
    init: () => ({ t: 0, split: 0.5, hold: 0, frame: 0 }),
    update(S, dt, P, I) { S.t += dt; autoSplit(S, dt); wipe(S, I, 300); },
    draw(ctx, S, P, W, H) {
      const fx = needGL(ctx, W, H); if (!fx) return;
      U.clear(ctx, H); S.frame++;
      const viewH = H - TOP - FOOT, w = W / 2, h = viewH / 2;
      const c = cam(S.t * 0.3, 0.6), A = fx.target('r2lensA', w, h);
      fx.pass(fx.program('r2scene', SCENE), sceneUniforms(c, c, S.t * 0.4, S.t * 0.4, { mirror: 1 }), A, w, h);
      const fringe = P.ca, stops = 2 * Math.log2(1 + P.vig);
      const loud = fringe > 6 || P.grain > 0.09 || stops > 2.2;
      U.lanes(ctx, H, [{ label: `fringe ${fringe.toFixed(1)} px at the corners · vignette −${stops.toFixed(1)} stops`, good: !loud,
        verdict: loud ? 'reads as a broken screen' : `grain σ ${(P.grain * 100).toFixed(1)}% · reads as a camera`,
        caption: loud ? 'Past a few pixels of fringe, two stops of vignette or heavy grain, players stop seeing a lens and start seeing damage. Keep them subtle and give players an off switch.' :
          'Subtle settings: you notice them only when they are gone. Wipe to compare.' }], () => {});
      const lp = fx.program('r2lens', LENS), base = { img: A, ca: P.ca, vig: P.vig, grain: P.grain, gsize: P.gsize, frame: S.frame, ev: 0.9 };
      drawWipe(ctx, fx, w, h, 0, TOP, W, viewH, S.split, () => fx.pass(lp, { ...base, clean: 1 }, null, w, h), () => fx.pass(lp, { ...base, clean: 0 }, null, w, h));
      splitLine(ctx, S.split * W, TOP, viewH, 'clean', 'lens', C.ink, loud ? C.bad : C.good);
    },
  });

  // ---------------------------------------------------------------- screen-space reflections
  const SSR = `
uniform sampler2D img; uniform vec3 cp, ct; uniform float tanh, steps, thick, fade, view, ev;
mat3 basis(vec3 p,vec3 t){ vec3 f=normalize(t-p), r=normalize(cross(f,vec3(0,1,0))); return mat3(r,cross(r,f),f); }
vec3 skyp(vec3 rd){ float y=max(rd.y,0.); return mix(pow(vec3(.94,.62,.45),vec3(2.2))*1.6,pow(vec3(.29,.39,.55),vec3(2.2))*1.1,smoothstep(0.,.35,y))*.8; }
void main(){
  vec4 s=texture(img,uv); vec3 col=s.rgb;
  float hit=-1.;
  if(s.a<0.){
    mat3 B=basis(cp,ct); vec2 a=vec2(res.x/res.y,1.);
    vec3 rd=normalize(B*vec3((uv*2.-1.)*a*tanh,1.)); float z=-s.a;
    vec3 P=cp+rd*(z/dot(rd,B[2])), R=reflect(rd,vec3(0,1,0));
    float t=.05, dtt=18./steps; vec2 huv=vec2(0.); hit=0.;
    for(int i=0;i<128;i++){
      if(float(i)>=steps) break;
      vec3 X=P+R*t; vec3 v=(X-cp)*B; if(v.z<.05) break;
      vec2 q=(v.xy/v.z/tanh/a)*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
      float sz=abs(texture(img,q).a);
      if(v.z>sz&&v.z-sz<thick){
        float lo=t-dtt, hi=t;
        for(int k=0;k<6;k++){ float m=(lo+hi)*.5; vec3 Y=(P+R*m-cp)*B; vec2 qq=(Y.xy/Y.z/tanh/a)*.5+.5; if(Y.z>abs(texture(img,qq).a)) hi=m; else lo=m; }
        vec3 Y=(P+R*hi-cp)*B; huv=(Y.xy/Y.z/tanh/a)*.5+.5; hit=1.; break;
      }
      t+=dtt*(1.+t*.06);
    }
    float F=.04+.96*pow(1.-max(-rd.y,0.),5.), k=mix(.35,1.,F)*.55;
    vec3 probe=skyp(R);
    if(hit>.5){
      vec2 e=min(huv,1.-huv); float ef=fade>.5?smoothstep(0.,.12,min(e.x,e.y*1.6)):1.;
      col+=mix(probe,texture(img,huv).rgb,ef)*k; hit=ef;
    } else col+=probe*k;
  }
  if(view>1.5){ o=hit<0.?vec4(0.):vec4(1.-hit,hit,0.,1.); return; }
  if(view>.5){
    vec3 base=srgb(aces(s.rgb*ev))*.35;
    if(hit>=0.) base=mix(c_bad,c_good,hit)*.85+base*.3;
    o=vec4(base,1.); return;
  }
  o=vec4(srgb(aces(col*ev)),1.);
}`;
  define('screen-space-reflections', {
    h: 310,
    fidelity: 'live-gpu',
    tip: 'Drag to wipe against the ray-traced reference',
    hint: 'The floor is a mirror. Left of the line: screen-space reflections. For each floor pixel a ray walks through the depth buffer in the reflected direction, and when it passes behind something it takes that pixel\'s color. Right of the line: the same reflection traced against the real scene. SSR can only reflect what is on screen, so the far sides of the spheres, anything above the top edge and anything hidden behind a pillar fall back to the sky probe. Switch to the hit mask: green found a hit, red fell back.',
    params: [
      { k: 'steps', label: 'March steps', min: 8, max: 128, step: 4, v: 48 },
      { k: 'thick', label: 'Thickness', min: 0.05, max: 2, step: 0.05, v: 0.5, unit: ' m' },
      { k: 'pitch', label: 'Camera pitch', min: -0.4, max: 0.25, step: 0.01, v: 0 },
      { k: 'fade', label: 'Fade near screen edges', type: 'bool', v: true },
      { k: 'view', label: 'View', type: 'select', options: ['final', 'hit mask'], v: 'final' },
    ],
    init: () => ({ t: 0, split: 0.5, hold: 0, frame: 0, hitPct: 0 }),
    update(S, dt, P, I) { S.t += dt; autoSplit(S, dt); wipe(S, I, 310); },
    draw(ctx, S, P, W, H) {
      const fx = needGL(ctx, W, H); if (!fx) return;
      U.clear(ctx, H); S.frame++;
      const viewH = H - TOP - FOOT, w = W / 2, h = viewH / 2;
      const c0 = cam(S.t * 0.35, 0.7), c = { cp: c0.cp, ct: [c0.ct[0], c0.ct[1] + P.pitch * 10 - 0.3, c0.ct[2]] };
      const sc = fx.program('r2scene', SCENE), A = fx.target('r2ssrA', w, h), M = fx.target('r2ssrM', w, h, false);
      const u = sceneUniforms(c, c, S.t * 0.5, S.t * 0.5);
      fx.pass(sc, u, A, w, h);
      const ssr = fx.program('r2ssr', SSR), base = { img: A, cp: c.cp, ct: c.ct, tanh: 0.48, steps: P.steps, thick: P.thick, fade: P.fade ? 1 : 0, ev: 0.9 };
      if (S.frame % 12 === 1) { fx.pass(ssr, { ...base, view: 2 }, M, w, h); const m = readMean(fx, 'r2ssrRead', M, w, h); S.hitPct = m[1] / Math.max(1e-3, m[0] + m[1]); }
      U.lanes(ctx, H, [{ label: `${P.steps} steps · ${P.thick.toFixed(2)} m thick`, good: S.hitPct > 0.3, verdict: `${Math.round(S.hitPct * 100)}% of floor pixels resolved on screen`,
        caption: 'The rest fall back to the sky probe. Tilt the camera down and the share drops: reflected rays leave the top of the screen, where the depth buffer has nothing.' }], () => {});
      drawWipe(ctx, fx, w, h, 0, TOP, W, viewH, S.split, () => fx.pass(ssr, { ...base, view: P.view === 'hit mask' ? 1 : 0 }, null, w, h),
        () => { fx.pass(sc, { ...u, mirror: 1 }, A, w, h); fx.pass(fx.program('r2show', SHOW), { img: A, ev: 0.9 }, null, w, h); });
      splitLine(ctx, S.split * W, TOP, viewH, 'screen-space', 'ray traced');
    },
  });

  window.Demo.R2 = { SCENE, SHOW, cam, sceneUniforms, wipe, autoSplit, splitLine, drawWipe, readMean, needGL, TOP, FOOT };
})();

// ---------------------------------------------------------------- environment: terrain clipmaps, impostors
(() => {
  const { U, define, GL } = window.Demo;
  const { C } = U;
  const T = GL && GL.T;
  const TOP = 28;

  // ---------- geometry clipmaps (Losasso & Hoppe 2004) ----------
  // Five nested 32 x 32 grids, each twice the spacing of the one inside it, snapped to the coarser
  // grid so their edges always land on coarse vertices. Near each ring's outer edge the heights blend
  // toward the coarse level's interpolation, so the shared edge has no T-junction cracks.
  const LV = 5, NQ = 32, NV = NQ + 1, S0 = 1;
  const hgt = (x, z) => {
    let a = 0, amp = 9, f = 1 / 60;
    for (let o = 0; o < 5; o++) { a += (U.vnoise(x * f, z * f, o + 3) - 0.5) * 2 * amp; amp *= 0.45; f *= 2.1; }
    return a + Math.abs(U.vnoise(x / 180, z / 180, 9) - 0.5) * 40;
  };
  const LEVEL_COL = [C.good, C.teal, C.info, C.blue, C.violet];
  function clipmapGeo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(LV * NV * NV * 3), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(LV * NV * NV * 3), 3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(LV * NQ * NQ * 6), 1));
    return g;
  }
  // returns {verts, cracks}: fills positions, colors and index for the camera at (vx, vz)
  function updateClipmap(g, vx, vz, morph, tint) {
    const pos = g.attributes.position.array, col = g.attributes.color.array, idx = g.index.array;
    const tmp = new T.Color(), low = new T.Color(C.bg2), high = new T.Color('#d8cfa8');
    let n = 0, cracks = 0, verts = 0; const centers = [];
    for (let l = 0; l < LV; l++) { const s = S0 * 2 ** l, snap = 2 * s; centers.push([Math.round(vx / snap) * snap, Math.round(vz / snap) * snap]); }
    for (let l = 0; l < LV; l++) {
      const s = S0 * 2 ** l, [cx, cz] = centers[l], base = l * NV * NV, lc = new T.Color(LEVEL_COL[l]);
      for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
        const x = cx + (i - NQ / 2) * s, z = cz + (j - NQ / 2) * s, k = base + j * NV + i;
        let h = hgt(x, z);
        const d = Math.max(Math.abs(x - vx), Math.abs(z - vz)) / s, a = l < LV - 1 ? U.clamp((d - (NQ / 2 - 4)) / 3, 0, 1) : 0;
        const oi = (i - NQ / 2) & 1, oj = (j - NQ / 2) & 1;
        if (a > 0 && (oi || oj)) {
          const hc = oi && oj ? (hgt(x + s, z - s) + hgt(x - s, z + s)) / 2 : oi ? (hgt(x - s, z) + hgt(x + s, z)) / 2 : (hgt(x, z - s) + hgt(x, z + s)) / 2;
          if (morph) h = U.lerp(h, hc, a); else if (a >= 1 && Math.abs(h - hc) > 0.05) cracks++;
        }
        pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
        tmp.copy(low).lerp(high, U.clamp((h + 6) / 40, 0, 1));
        if (tint) tmp.lerp(lc, 0.55);
        col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      }
      // skip the quads covered by the finer level inside (its extent lies on this level's even lines)
      const inner = l ? centers[l - 1] : null, half = (NQ / 2) * S0 * 2 ** (l - 1);
      for (let j = 0; j < NQ; j++) for (let i = 0; i < NQ; i++) {
        const x = cx + (i - NQ / 2 + 0.5) * s, z = cz + (j - NQ / 2 + 0.5) * s;
        if (inner && Math.abs(x - inner[0]) < half && Math.abs(z - inner[1]) < half) continue;
        const a = base + j * NV + i, b = a + 1, c = a + NV, d = c + 1;
        idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d;
      }
      verts += NV * NV;
    }
    g.setDrawRange(0, n); g.index.needsUpdate = true; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    g.computeVertexNormals(); g.computeBoundingSphere();
    return { verts, tris: n / 3, cracks, centers };
  }

  define('terrain-clipmaps', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag on the left view to steer',
    hint: 'Left: the terrain mesh the GPU draws, colored by ring. Right: the same rings from above. Every ring is the same 32 x 32 grid of vertices, each one twice as wide as the ring inside it, so detail falls off with distance at a fixed vertex count. As you fly, each ring jumps by two of its own cells at a time, which keeps its outer edge on the coarser ring\'s vertices. Turn off the blend and the odd vertices on each edge no longer match the coarse triangles: thin cracks open and the rings pop as they move.',
    params: [
      { k: 'speed', label: 'Fly speed', min: 0, max: 40, step: 1, v: 14, unit: ' m/s' },
      { k: 'morph', label: 'Blend heights at ring edges', type: 'bool', v: true },
      { k: 'tint', label: 'Color by ring', type: 'bool', v: true },
      { k: 'wire', label: 'Wireframe', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, x: 0, z: 0, yaw: 0.3, map: null }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside && I.mouse.x < 320) S.yaw += ((I.mouse.x - 160) / 160) * dt * 1.6;
      else if (I.auto) S.yaw += Math.sin(S.t * 0.15) * dt * 0.25;
      S.x += Math.sin(S.yaw) * P.speed * dt; S.z -= Math.cos(S.yaw) * P.speed * dt;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!GL || !GL.ok()) { U.text(ctx, 'WebGL is not available in this browser', W / 2, H / 2, C.bad, 12, 'center'); return; }
      if (!S.scene) {
        S.scene = new T.Scene(); S.scene.background = new T.Color('#9cbfc0'); S.scene.fog = new T.Fog('#9cbfc0', 140, 260);
        const sun = new T.DirectionalLight('#ffe2ad', 2.4); sun.position.set(-3, 5, 2);
        S.scene.add(sun, new T.HemisphereLight('#c7e4ff', '#5b4238', 1.4));
        S.geo = clipmapGeo();
        S.mesh = new T.Mesh(S.geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
        S.wire = new T.Mesh(S.geo, new T.MeshBasicMaterial({ color: '#0d1413', wireframe: true, transparent: true, opacity: 0.22 }));
        S.scene.add(S.mesh, S.wire);
        S.cam = new T.PerspectiveCamera(60, 1, 0.5, 600);
      }
      const info = updateClipmap(S.geo, S.x, S.z, P.morph, P.tint);
      S.wire.visible = P.wire;
      const fx = Math.sin(S.yaw), fz = -Math.cos(S.yaw), eye = hgt(S.x, S.z) + 9;
      S.cam.position.set(S.x - fx * 6, Math.max(eye, hgt(S.x - fx * 6, S.z - fz * 6) + 4), S.z - fz * 6);
      S.cam.lookAt(S.x + fx * 30, eye - 7, S.z + fz * 30);
      const top = TOP, bh = H - 2 * TOP, uniform = (2 * 16 * 2 ** (LV - 1) / S0 + 1) ** 2;
      GL.render(ctx, S.scene, S.cam, 0, top, 319, bh);
      // top-down map, 280 m across, centered on the camera
      const mw = 318, R = 150, sc = mw / (2 * R), mx0 = 322, cxm = mx0 + mw / 2, cym = top + bh / 2;
      const res = 48; S.map ||= document.createElement('canvas'); S.map.width = S.map.height = res;
      const mc = S.map.getContext('2d'), img = mc.createImageData(res, res);
      for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
        const h = hgt(S.x + (i / res - 0.5) * 2 * R, S.z + (j / res - 0.5) * 2 * R), v = U.clamp((h + 6) / 40, 0, 1), k = (j * res + i) * 4;
        img.data[k] = 23 + v * 90; img.data[k + 1] = 33 + v * 95; img.data[k + 2] = 31 + v * 70; img.data[k + 3] = 255;
      }
      mc.putImageData(img, 0, 0);
      ctx.save(); ctx.beginPath(); ctx.rect(mx0, top, mw, bh); ctx.clip();
      ctx.imageSmoothingEnabled = true; ctx.drawImage(S.map, cxm - R * sc, cym - R * sc, 2 * R * sc, 2 * R * sc);
      const X = (x) => cxm + (x - S.x) * sc, Z = (z) => cym + (z - S.z) * sc;
      info.centers.forEach(([cx, cz], l) => {
        const s = S0 * 2 ** l, e = (NQ / 2) * s;
        if (l >= 2) { ctx.strokeStyle = LEVEL_COL[l] + '55'; ctx.beginPath();
          for (let k = -NQ / 2; k <= NQ / 2; k++) { ctx.moveTo(X(cx + k * s), Z(cz - e)); ctx.lineTo(X(cx + k * s), Z(cz + e)); ctx.moveTo(X(cx - e), Z(cz + k * s)); ctx.lineTo(X(cx + e), Z(cz + k * s)); }
          ctx.stroke(); }
        ctx.strokeStyle = LEVEL_COL[l]; ctx.lineWidth = 2; ctx.strokeRect(X(cx - e), Z(cz - e), 2 * e * sc, 2 * e * sc); ctx.lineWidth = 1;
      });
      ctx.fillStyle = C.accent; ctx.beginPath(); ctx.moveTo(cxm, cym); ctx.lineTo(cxm + Math.sin(S.yaw - 0.5) * 60, cym - Math.cos(S.yaw - 0.5) * 60); ctx.lineTo(cxm + Math.sin(S.yaw + 0.5) * 60, cym - Math.cos(S.yaw + 0.5) * 60); ctx.closePath();
      ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1; U.circle(ctx, cxm, cym, 4, C.accent, C.bg);
      ctx.restore();
      U.pair(ctx, H, [
        { label: `camera view · ${LV} rings of 32 × 32`, good: P.morph, verdict: P.morph ? `${info.verts.toLocaleString('en-US')} vertices · no cracks` : `${info.cracks} edge vertices off the coarse edge`,
          caption: P.morph ? 'Heights blend toward the coarse ring before its edge, so the seams close and rings do not pop.' : 'Without the blend, odd vertices on each ring edge sit above or below the coarse triangle: T-junction cracks.' },
        { label: 'from above · rings snap to the coarser grid', good: true, verdict: `one 1 m grid this wide: ${uniform.toLocaleString('en-US')} vertices`,
          caption: 'Each ring is 32 cells across. Fly and watch the rings jump in steps of two of their own cells.' },
      ], () => {});
    },
    dispose(S) { if (S.geo) S.geo.dispose(); },
  });

  // ---------- octahedral impostors ----------
  const FR = 8, CELL = 64;
  let atlas = null, treeGeo = null, treeTris = 0;
  function makeTree() {
    const D = window.Demo.Diorama, b = new D.Batch(), ico = new T.IcosahedronGeometry(0.5, 2), rnd = U.rng(11);
    b.add(new T.CylinderGeometry(0.07, 0.12, 1.4, 7), D.paint.bark, 0, 0.7, 0);
    const greens = [D.paint.pine, D.paint.ivy, D.paint.tip, '#4f8a5a'];
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, r = 0.15 + rnd() * 0.45, y = 1.25 + rnd() * 1.3 - (r - 0.3) * 0.6, s = 0.45 + rnd() * 0.35;
      b.add(ico, greens[i % 4], Math.cos(a) * r, y, Math.sin(a) * r, s, s * 0.85, s);
    }
    const g = b.geometry(); treeTris = g.attributes.position.count / 3; return g;
  }
  // hemi-octahedral direction for atlas cell (i, j)
  function cellDir(i, j) {
    const gx = ((i + 0.5) / FR) * 2 - 1, gy = ((j + 0.5) / FR) * 2 - 1, px = (gx + gy) * 0.5, pz = (gx - gy) * 0.5;
    return new T.Vector3(px, Math.max(0.001, 1 - Math.abs(px) - Math.abs(pz)), pz).normalize();
  }
  function bake(r) {
    const scene = new T.Scene(), sun = new T.DirectionalLight('#ffe2ad', 2.6); sun.position.set(-3, 5, 2);
    scene.add(sun, new T.HemisphereLight('#c7e4ff', '#5b4238', 1.5), new T.Mesh(treeGeo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    const rt = new T.WebGLRenderTarget(FR * CELL, FR * CELL), cam = new T.OrthographicCamera(-1.35, 1.35, 1.35, -1.35, 0.1, 20), center = new T.Vector3(0, 1.45, 0);
    const prevRT = r.getRenderTarget(), prevC = new T.Color(); r.getClearColor(prevC); const prevA = r.getClearAlpha();
    r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear();
    rt.scissorTest = true;
    for (let j = 0; j < FR; j++) for (let i = 0; i < FR; i++) {
      const d = cellDir(i, j); cam.up.set(0, 1, 0); if (d.y > 0.98) cam.up.set(0, 0, -1);
      cam.position.copy(center).addScaledVector(d, 8); cam.lookAt(center);
      rt.viewport.set(i * CELL, j * CELL, CELL, CELL); rt.scissor.set(i * CELL, j * CELL, CELL, CELL);
      r.setRenderTarget(rt); GL.now(() => r.render(scene, cam));
    }
    rt.scissorTest = false; rt.viewport.set(0, 0, FR * CELL, FR * CELL);
    r.setRenderTarget(prevRT); r.setClearColor(prevC, prevA);
    return rt;
  }
  const IMP_VS = `
uniform float mode, frames; uniform vec3 camPos;
varying vec2 vLocal; varying vec4 vCell; varying vec2 vW;
void main(){
  vec3 center=(instanceMatrix*vec4(0.,1.45,0.,1.)).xyz; float sc=length(instanceMatrix[0].xyz);
  vec3 V=normalize(camPos-center);
  vec2 g;
  if(mode<.5){ g=vec2(1.,-1.)*(1.-.5/frames); }
  else { vec3 d=V; d.y=max(d.y,0.); d/=abs(d.x)+abs(d.y)+abs(d.z); g=vec2(d.x+d.z,d.x-d.z); }
  vec2 gp=clamp((g*.5+.5)*frames-.5,0.,frames-1.001);
  if(mode<1.5) { vCell=vec4(floor(gp+.5),floor(gp+.5)); vW=vec2(0.); }
  else { vec2 b=floor(gp); vCell=vec4(b,min(b+1.,frames-1.)); vW=gp-b; }
  vec3 up0=abs(V.y)>.98?vec3(0.,0.,-1.):vec3(0.,1.,0.);
  vec3 right=normalize(cross(up0,V)), up=cross(V,right);
  vLocal=position.xy*.5+.5;
  vec3 wp=center+(right*position.x+up*position.y)*1.35*sc;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
  const IMP_FS = `
uniform sampler2D atlasTex; uniform float frames;
varying vec2 vLocal; varying vec4 vCell; varying vec2 vW;
vec4 at(vec2 c){ return texture2D(atlasTex,(c+vLocal)/frames); }
void main(){
  vec4 a=at(vCell.xy), b=at(vec2(vCell.z,vCell.y)), c=at(vec2(vCell.x,vCell.w)), d=at(vCell.zw);
  vec4 col=mix(mix(a,b,vW.x),mix(c,d,vW.x),vW.y);
  if(col.a<.5) discard;
  gl_FragColor=vec4(col.rgb/col.a,1.);
  #include <colorspace_fragment>
}`;
  const MODES = ['octahedral, blended', 'octahedral, nearest view', 'one billboard view', 'all full meshes'];
  define('vegetation-impostors', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag on the left view to orbit',
    hint: 'The atlas on the right is real: the tree was rendered once from 64 directions over a half-sphere and packed in an 8 x 8 grid (hemi-octahedral layout). Trees beyond the switch distance are a single camera-facing quad that looks up the atlas cell for the direction you see them from. Orbit and watch the highlighted cell move. A single billboard view turns to face you like a cardboard cutout and looks flat from above; blending the four nearest views hides the jumps between cells.',
    params: [
      { k: 'mode', label: 'Far trees', type: 'select', options: MODES, v: MODES[0] },
      { k: 'near', label: 'Switch distance', min: 0, max: 60, step: 1, v: 14, unit: ' m' },
      { k: 'pitch', label: 'Camera height', min: 1, max: 40, step: 1, v: 9, unit: ' m' },
    ],
    init: () => ({ t: 0, yaw: 0.4 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside && I.mouse.x < 320) S.yaw += ((I.mouse.x - 160) / 160) * dt * 2;
      else if (I.auto) S.yaw += dt * 0.12;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!GL || !GL.ok() || !window.Demo.Diorama) { U.text(ctx, 'WebGL is not available in this browser', W / 2, H / 2, C.bad, 12, 'center'); return; }
      const r = GL.get();
      if (!treeGeo) treeGeo = makeTree();
      if (!atlas) atlas = bake(r);
      if (!S.scene) {
        const N = 13, sp = 4.2, rnd = U.rng(5); S.spots = [];
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) S.spots.push([(i - (N - 1) / 2) * sp + (rnd() - 0.5) * 2.4, (j - (N - 1) / 2) * sp + (rnd() - 0.5) * 2.4, 0.8 + rnd() * 0.5]);
        S.scene = new T.Scene(); S.scene.background = new T.Color('#9cbfc0');
        const sun = new T.DirectionalLight('#ffe2ad', 2.6); sun.position.set(-3, 5, 2);
        S.scene.add(sun, new T.HemisphereLight('#c7e4ff', '#5b4238', 1.5));
        const ground = new T.Mesh(new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#6f9a4f' }));
        S.scene.add(ground);
        S.trees = new T.InstancedMesh(treeGeo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), S.spots.length);
        S.mat = new T.ShaderMaterial({ vertexShader: IMP_VS, fragmentShader: IMP_FS, uniforms: { atlasTex: { value: atlas.texture }, frames: { value: FR }, mode: { value: 2 }, camPos: { value: new T.Vector3() } } });
        S.imps = new T.InstancedMesh(new T.PlaneGeometry(2, 2), S.mat, S.spots.length);
        S.imps.frustumCulled = S.trees.frustumCulled = false;
        S.scene.add(S.trees, S.imps);
        S.cam = new T.PerspectiveCamera(50, 1, 0.3, 300);
        S.ascene = new T.Scene(); S.ascene.background = new T.Color(C.bg);
        S.ascene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: atlas.texture, transparent: true })));
        S.acam = new T.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, -1, 1);
      }
      const R = 30, cam = S.cam; cam.position.set(Math.sin(S.yaw) * R, P.pitch, Math.cos(S.yaw) * R); cam.lookAt(0, 1.5, 0);
      const mode = MODES.indexOf(P.mode), m4 = new T.Matrix4(); let nm = 0, ni = 0;
      for (const [x, z, s] of S.spots) {
        m4.makeScale(s, s, s).setPosition(x, 0, z);
        const d = Math.hypot(x - cam.position.x, z - cam.position.z);
        if (mode === 3 || d < P.near) S.trees.setMatrixAt(nm++, m4); else S.imps.setMatrixAt(ni++, m4);
      }
      S.trees.count = nm; S.imps.count = ni; S.trees.instanceMatrix.needsUpdate = S.imps.instanceMatrix.needsUpdate = true;
      S.mat.uniforms.mode.value = mode === 0 ? 2 : mode === 1 ? 1 : 0; S.mat.uniforms.camPos.value.copy(cam.position);
      const bh = H - 2 * TOP;
      GL.renderViews(ctx, 0, TOP, W, bh, [[S.scene, cam, 0, 0, 319, bh], [S.ascene, S.acam, 321, 0, 319, bh]]);
      // highlight the atlas cell the center tree uses
      const V = cam.position.clone().sub(new T.Vector3(0, 1.45, 0)).normalize(); let gx, gy;
      if (mode === 2) { gx = FR - 1; gy = 0; } else { const d = V.clone(); d.y = Math.max(d.y, 0); d.divideScalar(Math.abs(d.x) + Math.abs(d.y) + Math.abs(d.z)); gx = U.clamp(Math.round(((d.x + d.z) * 0.5 + 0.5) * FR - 0.5), 0, FR - 1); gy = U.clamp(Math.round(((d.x - d.z) * 0.5 + 0.5) * FR - 0.5), 0, FR - 1); }
      const side = bh / 1.2, ax = 321 + 160 - side / 2, ay = TOP + bh / 2 - side / 2, cs = side / FR;
      ctx.strokeStyle = C.line; ctx.strokeRect(ax + 0.5, ay + 0.5, side - 1, side - 1);
      if (mode !== 3) { ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.strokeRect(ax + gx * cs, ay + (FR - 1 - gy) * cs, cs, cs); ctx.lineWidth = 1; }
      const meshTris = S.spots.length * treeTris, now = nm * treeTris + ni * 2;
      U.pair(ctx, H, [
        { label: mode === 3 ? 'every tree a full mesh' : `${nm} meshes near, ${ni} impostors far`, good: mode !== 2 && mode !== 3,
          verdict: `${now.toLocaleString('en-US')} triangles (all meshes: ${meshTris.toLocaleString('en-US')})`,
          caption: mode === 2 ? 'One captured view, turned to face you: fine from the side, flat as cardboard from above.' : mode === 3 ? 'Every tree costs its full triangle count, even when it covers a few pixels.' : 'Far trees are two triangles each and still show the side of the tree you are looking at.' },
        { label: `atlas · ${FR}×${FR} views of one tree`, good: true, verdict: `${FR * CELL}² texels · cell (${gx}, ${gy}) in use`,
          caption: 'Each cell is the tree seen from one direction on a half-sphere. The cell with the red frame is the one the center tree shows right now.' },
      ], () => {});
    },
  });
})();

// ---------------------------------------------------------------- performance: frame timeline, Hi-Z, clusters, meshlets, VRS, frame generation
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const TOP = 28, FOOT = 12;
  const HUES = [C.info, C.violet, C.accent, C.teal, C.pink, C.blue, C.yellow, C.good];

  // ---------- CPU-bound or GPU-bound: a pipelined frame timeline ----------
  // Game thread, render thread and GPU each work on a different frame. A stage waits when the one
  // before it has nothing for it, or when the one after it is full (at most 2 frames queued for the GPU).
  function addFrame(F, P, t0) {
    const i = F.length ? F[F.length - 1].i + 1 : 0, a = F[F.length - 1], b = F[F.length - 2];
    const j = (k) => 1 + (U.hash(i, k, 7) - 0.5) * 0.16, vs = P.vsync ? 1000 / 60 : 0;
    const gpu = P.gpu * (P.half ? 0.3 : 1);
    const f = { i };
    f.m0 = Math.max(a ? a.m1 : t0, a ? a.r0 : t0);
    f.m1 = f.m0 + P.game * j(1);
    f.r0 = Math.max(f.m1, a ? a.r1 : t0, b ? b.g1 : t0);
    f.r1 = f.r0 + P.render * j(2);
    f.g0 = Math.max(f.r1, a ? a.g1 : t0, vs && b ? b.p : t0);
    f.g1 = f.g0 + gpu * j(3);
    f.p = vs ? Math.ceil(f.g1 / vs) * vs : f.g1;
    if (vs && a && f.p <= a.p) f.p = a.p + vs;
    F.push(f);
  }
  const STAGES = [['game thread', 'm0', 'm1'], ['render thread', 'r0', 'r1'], ['GPU', 'g0', 'g1']];
  define('cpu-vs-gpu-bound', {
    h: 300,
    fidelity: 'model',
    modelNote: 'A timing model of a three-stage pipeline (game thread, render thread, GPU) with a two-frame GPU queue; the bars are computed from the sliders, not measured on your machine.',
    hint: 'Slow motion of the three workers behind every frame. The game thread runs gameplay for frame 5 while the render thread records draw calls for frame 4 and the GPU draws frame 3. The frame rate is set by the slowest of the three; the others finish early and wait (the dark gaps). Halve the resolution: if the frame gets faster, the GPU was the bottleneck. If nothing changes, look at the CPU.',
    params: [
      { k: 'game', label: 'Game thread (CPU)', min: 2, max: 30, step: 0.5, v: 7, unit: ' ms' },
      { k: 'render', label: 'Render thread (CPU)', min: 1, max: 30, step: 0.5, v: 5, unit: ' ms' },
      { k: 'gpu', label: 'GPU', min: 2, max: 30, step: 0.5, v: 14, unit: ' ms' },
      { k: 'half', label: 'Half resolution (GPU work × 0.3)', type: 'bool', v: false },
      { k: 'vsync', label: 'VSync at 60 Hz', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, F: [], key: '' }),
    update(S, dt, P) {
      const key = [P.game, P.render, P.gpu, P.half, P.vsync].join();
      if (key !== S.key) { S.key = key; S.F = []; S.t0 = S.t; }
      S.t += dt * 60;
      while (!S.F.length || S.F[S.F.length - 1].m0 < S.t + 40) addFrame(S.F, P, S.t0);
      while (S.F.length > 6 && S.F[2].p < S.t - 400) S.F.shift();
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const span = 150, x0 = 112, x1 = W - 12, X = (t) => x0 + (t - (S.t - span)) / span * (x1 - x0);
      const done = S.F.filter((f) => f.p <= S.t && f.p > S.t - 400 && f.m0 >= S.t0 + 60);
      const n = done.length, per = n > 1 ? (done[n - 1].p - done[0].p) / (n - 1) : 0;
      const lat = n ? done.reduce((a, f) => a + f.p - f.m0, 0) / n : 0;
      const busy = STAGES.map(([, s, e]) => n > 1 ? done.slice(1).reduce((a, f) => a + f[e] - f[s], 0) / (per * (n - 1)) : 0);
      const k = busy.indexOf(Math.max(...busy)), vsyncBound = P.vsync && busy[k] < 0.9;
      const name = n < 2 ? 'warming up' : vsyncBound ? 'waiting for VSync' : k === 2 ? 'GPU-bound' : 'CPU-bound (' + STAGES[k][0] + ')';
      U.lanes(ctx, H, [{ label: name, good: n < 2 || vsyncBound || per <= 1000 / 60 + 0.5, verdict: n > 1 ? `${per.toFixed(1)} ms per frame · ${(1000 / per).toFixed(0)} fps · input to screen ${lat.toFixed(0)} ms` : '',
        caption: k === 2 ? 'The CPU threads finish early and wait for the GPU. Cutting draw calls will not help; cut pixels or shader cost.' : vsyncBound ? 'Every stage has spare time; the display refresh sets the pace.' :
          'The GPU sits idle waiting for the CPU. A smaller resolution will not help; cut gameplay or draw-call work on the slow thread.' }], () => {});
      const rowH = 44, y0 = TOP + 18;
      STAGES.forEach(([label, s, e], r) => {
        const y = y0 + r * rowH;
        U.text(ctx, label, 12, y + 22, r === k && !vsyncBound ? C.ink : C.mute, 11);
        U.text(ctx, `${Math.round(busy[r] * 100)}% busy`, 12, y + 36, C.mute, 10);
        ctx.fillStyle = C.bg2; ctx.fillRect(x0, y + 6, x1 - x0, 30);
        for (const f of S.F) {
          const a = Math.max(X(f[s]), x0), b = Math.min(X(Math.min(f[e], S.t)), x1);
          if (f[s] > S.t || b <= a) continue;
          ctx.fillStyle = HUES[f.i % 4]; ctx.fillRect(a, y + 6, b - a - 1, 30);
          if (b - a > 22) U.text(ctx, String(f.i % 100), (a + b) / 2, y + 26, C.bg, 11, 'center');
        }
      });
      const yd = y0 + 3 * rowH;
      U.text(ctx, 'on screen', 12, yd + 18, C.mute, 11);
      ctx.fillStyle = C.line; ctx.fillRect(x0, yd + 12, x1 - x0, 1);
      for (const f of S.F) if (f.p <= S.t && X(f.p) > x0) { ctx.fillStyle = HUES[f.i % 4]; ctx.fillRect(X(f.p) - 2, yd + 4, 4, 17); }
      if (P.vsync) for (let v = Math.ceil((S.t - span) / (1000 / 60)) * (1000 / 60); v < S.t; v += 1000 / 60) { ctx.fillStyle = C.mute; ctx.fillRect(X(v), yd + 24, 1, 5); }
      // one frame's trip from input to screen
      const f = done[n - 1];
      if (f && X(f.m0) > x0) {
        const y = yd + 34; ctx.strokeStyle = C.ink; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(X(f.m0), y0 + 6); ctx.lineTo(X(f.m0), y); ctx.lineTo(X(f.p), y); ctx.lineTo(X(f.p), yd + 20); ctx.stroke(); ctx.setLineDash([]);
        U.tag(ctx, U.clamp((X(f.m0) + X(f.p)) / 2, 110, W - (U.phone ? 150 : 112)), y + 18, `frame ${f.i % 100}: ${(f.p - f.m0).toFixed(0)} ms from input to screen`, C.ink);
      }
      ctx.fillStyle = C.ink; ctx.fillRect(x1 - 1, y0, 2, yd + 22 - y0);
    },
  });

  // ---------- Hi-Z occlusion culling ----------
  const DW = 64, DH = 32, LVLS = 6;
  function hizScene(S, t) {
    const occ = S.occ.map((o) => ({ ...o, x: o.x + Math.sin(t * 0.35 + o.ph) * (1 - o.z) * 5 }));
    const depth = new Float32Array(DW * DH).fill(1);
    for (const o of occ) for (let y = Math.max(0, Math.floor(o.y)); y < Math.min(DH, Math.ceil(o.y + o.h)); y++)
      for (let x = Math.max(0, Math.floor(o.x)); x < Math.min(DW, Math.ceil(o.x + o.w)); x++) depth[y * DW + x] = Math.min(depth[y * DW + x], o.z);
    const pyr = [depth];
    for (let l = 1; l < LVLS; l++) {
      const pw = DW >> (l - 1), w = DW >> l, h = DH >> l, src = pyr[l - 1], dst = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
        dst[y * w + x] = Math.max(src[2 * y * pw + 2 * x], src[2 * y * pw + 2 * x + 1], src[(2 * y + 1) * pw + 2 * x], src[(2 * y + 1) * pw + 2 * x + 1]);
      pyr.push(dst);
    }
    return { occ, pyr };
  }
  function hizTest(pyr, o) {
    const L = U.clamp(Math.ceil(Math.log2(Math.max(o.w, o.h, 1))), 0, LVLS - 1), s = 2 ** L, w = DW >> L, h = DH >> L;
    const tx0 = U.clamp(Math.floor(o.x / s), 0, w - 1), tx1 = U.clamp(Math.floor((o.x + o.w - 1e-3) / s), 0, w - 1);
    const ty0 = U.clamp(Math.floor(o.y / s), 0, h - 1), ty1 = U.clamp(Math.floor((o.y + o.h - 1e-3) / s), 0, h - 1);
    let m = 0, reads = 0; for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) { m = Math.max(m, pyr[L][y * w + x]); reads++; }
    return { L, tx0, tx1, ty0, ty1, hidden: o.z > m, reads };
  }
  function exactHidden(depth, o) {
    let reads = 0;
    for (let y = Math.max(0, Math.floor(o.y)); y < Math.min(DH, Math.ceil(o.y + o.h)); y++)
      for (let x = Math.max(0, Math.floor(o.x)); x < Math.min(DW, Math.ceil(o.x + o.w)); x++) { reads++; if (o.z <= depth[y * DW + x]) return { hidden: false, reads }; }
    return { hidden: true, reads };
  }
  define('hi-z-occlusion-culling', {
    h: 300,
    fidelity: 'model',
    modelNote: 'Runs the real Hi-Z build and test in JavaScript on a 64 x 32 depth buffer, so you can see every texel it reads; a GPU does the same in a compute shader at full resolution.',
    tip: 'Drag a box to move it behind the buildings',
    hint: 'Left: the screen, 64 x 32 depth texels. The buildings write depth (darker is farther). Each box is an object to test. Right: the Hi-Z pyramid, where every texel keeps the farthest depth of the four below it. For each box the test picks the level where the box covers at most 2 x 2 texels and compares its nearest depth against those four: if the box is behind all of them, it is hidden. Orange boxes are hidden but were kept anyway: the coarse texel also covered a gap in the wall. That is the price of reading 4 texels instead of hundreds.',
    params: [
      { k: 'count', label: 'Objects', min: 10, max: 80, step: 5, v: 26, reset: true },
      { k: 'cull', label: 'Hi-Z culling', type: 'bool', v: true },
    ],
    init(P) {
      const r = U.rng(4), occ = [], obj = [];
      const walls = [[2, 10, 14, 22, 0.25], [18, 4, 8, 28, 0.35], [28, 12, 20, 20, 0.3], [47, 8, 12, 24, 0.4], [10, 0, 7, 9, 0.5], [56, 2, 8, 12, 0.55], [36, 2, 9, 9, 0.45]];
      walls.forEach(([x, y, w, h, z], i) => occ.push({ x, y, w, h, z, ph: i * 1.7 }));
      for (let i = 0; i < P.count; i++) { const s = 1.5 + r() * 6; obj.push({ x: r() * (DW - s), y: r() * (DH - s), w: s, h: s * (0.6 + r() * 0.8), z: 0.2 + r() * 0.78, vx: (r() - 0.5) * 3 }); }
      return { t: 0, occ, obj, sel: 0, drag: false };
    },
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse, sx = 320 / DW, top = TOP + 8;
      const mx = m.x / sx, my = (m.y - top) / sx;
      if (m.down && m.inside && m.x < 320) {
        if (!S.drag) { let best = 1e9; S.obj.forEach((o, i) => { const d = Math.hypot(o.x + o.w / 2 - mx, o.y + o.h / 2 - my); if (d < best) { best = d; S.sel = i; } }); S.drag = true; }
        const o = S.obj[S.sel]; o.x = U.clamp(mx - o.w / 2, 0, DW - o.w); o.y = U.clamp(my - o.h / 2, 0, DH - o.h);
      } else S.drag = false;
      S.obj.forEach((o, i) => { if (i === S.sel && !I.auto) return; o.x += o.vx * dt; if (o.x < 0 || o.x > DW - o.w) o.vx *= -1; o.x = U.clamp(o.x, 0, DW - o.w); });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const { occ, pyr } = hizScene(S, S.t), sx = 320 / DW, top = TOP + 8;
      let culled = 0, kept = 0, reads = 0, exactReads = 0;
      const res = S.obj.map((o) => { const h = hizTest(pyr, o), e = exactHidden(pyr[0], o); reads += h.reads; exactReads += e.reads; const hide = P.cull && h.hidden; if (hide) culled++; else if (e.hidden) kept++; return { h, e, hide }; });
      U.pair(ctx, H, [
        { label: P.cull ? `${culled} of ${S.obj.length} objects culled` : 'culling off: every object is drawn', good: P.cull,
          verdict: P.cull ? `${reads} texel reads · per pixel would be ${exactReads}` : `${S.obj.filter((o, i) => res[i].e.hidden).length} hidden objects drawn anyway`,
          caption: 'Green boxes pass the test and are drawn. Red dashed boxes are culled. Orange boxes are hidden but kept, because a coarse texel also covered empty sky.' },
        { label: 'Hi-Z pyramid · each texel keeps the farthest depth', good: true, verdict: `selected box tested at level ${res[S.sel] ? res[S.sel].h.L : 0}`,
          caption: 'The four outlined texels are all the selected box reads. A bigger box uses a coarser level, so every test costs the same.' },
      ], (c, w, t, b, i) => {
        if (i === 0) {
          for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const d = pyr[0][y * DW + x]; if (d < 1) { const v = Math.round(200 - d * 170); c.fillStyle = `rgb(${v * 0.85 | 0},${v * 0.8 | 0},${v * 0.7 | 0})`; c.fillRect(x * sx, top + y * sx, sx + 0.5, sx + 0.5); } }
          S.obj.forEach((o, k) => {
            const r = res[k], col = r.hide ? C.bad : r.e.hidden ? C.accent : C.good;
            c.strokeStyle = col; c.lineWidth = k === S.sel ? 2.5 : 1.2; if (r.hide) c.setLineDash([3, 2]);
            c.strokeRect(o.x * sx, top + o.y * sx, o.w * sx, o.h * sx); c.setLineDash([]); c.lineWidth = 1;
            if (!r.e.hidden) { c.fillStyle = col + '55'; c.fillRect(o.x * sx, top + o.y * sx, o.w * sx, o.h * sx); }
          });
          return;
        }
        const cw = 140, ch = 70, gx = 14, gy = 4;
        for (let l = 0; l < LVLS; l++) {
          const w2 = DW >> l, h2 = DH >> l, px = (cw / w2), ox = 12 + (l % 2) * (cw + gx), oy = top + Math.floor(l / 2) * (ch + gy + 10) + 10;
          U.text(c, `level ${l} · ${w2}×${h2}`, ox, oy - 2, C.mute, 10);
          for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const d = pyr[l][y * w2 + x], v = Math.round(200 - d * 170); c.fillStyle = d >= 1 ? C.bg2 : `rgb(${v * 0.85 | 0},${v * 0.8 | 0},${v * 0.7 | 0})`; c.fillRect(ox + x * px, oy + y * px, px + 0.3, px + 0.3); }
          const r = res[S.sel];
          if (r && r.h.L === l) { c.strokeStyle = r.hide ? C.bad : C.good; c.lineWidth = 2; c.strokeRect(ox + r.h.tx0 * px, oy + r.h.ty0 * px, (r.h.tx1 - r.h.tx0 + 1) * px, (r.h.ty1 - r.h.ty0 + 1) * px); c.lineWidth = 1; }
        }
      });
    },
  });

  // ---------- virtualized geometry: a cluster LOD hierarchy cut by screen-space error ----------
  // A 2048-segment outline split into clusters of 16 segments. Each level merges two neighbors and
  // simplifies them back to 16 segments with the shared ends locked. A cluster is drawn when its
  // projected error is under the threshold and its parent's is not, so exactly one level covers each span.
  const N0 = 2048, CS = 16, CL = Math.log2(N0 / CS) + 1;
  function vgBuild(lock) {
    const pts = [];
    for (let i = 0; i < N0; i++) { const a = (i / N0) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      let r = 1; for (let o = 0, f = 1.3, amp = 0.16; o < 6; o++, f *= 2.1, amp *= 0.55) r += (U.vnoise(c * f + 4, s * f + 4, o) - 0.5) * 2 * amp;
      pts.push([c * r * 118, s * r * 118]); }
    const P = (i) => pts[((i % N0) + N0) % N0];
    const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, t = U.clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l, 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const levels = [];
    for (let k = 0; k < CL; k++) {
      const span = CS << k, n = N0 / span, L = [];
      for (let j = 0; j < n; j++) {
        let keep = [];
        if (k === 0) for (let i = 0; i <= CS; i++) keep.push(j * span + i);
        else {
          const A = levels[k - 1][2 * j], B = levels[k - 1][2 * j + 1];
          keep = A.keep.concat(B.keep.slice(1));
          if (!lock) keep = keep.filter((v, i) => i % 2 === (k & 1));
          while (keep.length > CS + 1) {
            let best = -1, bestA = 1e18;
            for (let i = lock ? 1 : 0; i < keep.length - (lock ? 1 : 0); i++) {
              const a = P(keep[Math.max(0, i - 1)]), b = P(keep[i]), c = P(keep[Math.min(keep.length - 1, i + 1)]);
              const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
              if (area < bestA) { bestA = area; best = i; }
            }
            keep.splice(best, 1);
          }
        }
        let err = 0;
        for (let s = 0; s + 1 < keep.length; s++) for (let v = keep[s]; v <= keep[s + 1]; v++) err = Math.max(err, segDist(P(v), P(keep[s]), P(keep[s + 1])));
        const ch = k ? [levels[k - 1][2 * j], levels[k - 1][2 * j + 1]] : null;
        if (ch) err = Math.max(err, ch[0].err, ch[1].err);
        let cx = 0, cy = 0; for (let v = j * span; v <= (j + 1) * span; v++) { cx += P(v)[0]; cy += P(v)[1]; } cx /= span + 1; cy /= span + 1;
        let rad = 0; for (let v = j * span; v <= (j + 1) * span; v++) rad = Math.max(rad, Math.hypot(P(v)[0] - cx, P(v)[1] - cy));
        L.push({ k, j, keep, err, cx, cy, rad, pts: keep.map(P) });
      }
      levels.push(L);
    }
    return levels;
  }
  const vgCache = {};
  define('virtualized-geometry', {
    h: 320,
    fidelity: 'model',
    modelNote: 'A 2D outline stands in for a 3D mesh: the cluster hierarchy, simplification, error bounds and per-cluster LOD cut are computed for real, but on a polyline and with a tree of clusters, where Nanite uses a DAG of triangle clusters.',
    tip: 'Drag on the left view to move the camera',
    hint: 'The outline has 2,048 segments, cut into clusters of 16. Every level up the hierarchy merges two neighboring clusters and simplifies the pair back down to 16 segments, keeping the shared ends fixed, and records how far the simplified line strays from the original. Each frame, every part of the outline picks the coarsest cluster whose error, projected to the screen from the camera, is under the threshold. Clusters near the camera come from the bottom of the tree, far ones from the top. Turn off locking: clusters simplified on their own move their ends, and cracks open between them.',
    params: [
      { k: 'tau', label: 'Error threshold', min: 0.25, max: 8, step: 0.25, v: 1, unit: ' px' },
      { k: 'lock', label: 'Lock shared cluster ends', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, cam: [190, -40] }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse;
      if (m.down && m.inside && m.x < 320) S.cam = [(m.x - 160) * 1.25, (m.y - (TOP + 132)) * 1.25];
      else if (I.auto) { const a = S.t * 0.35, r = 150 + Math.sin(S.t * 0.5) * 50; S.cam = [Math.cos(a) * r, Math.sin(a) * r]; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const key = P.lock ? 'l' : 'u'; const levels = vgCache[key] || (vgCache[key] = vgBuild(P.lock));
      const f = 320, [cx, cy] = S.cam, proj = (c) => c.err * f / Math.max(Math.hypot(c.cx - cx, c.cy - cy) - c.rad, 8);
      const cut = [];
      const walk = (k, j) => { const c = levels[k][j]; if (k === 0 || proj(c) <= P.tau) cut.push(c); else { walk(k - 1, 2 * j); walk(k - 1, 2 * j + 1); } };
      walk(CL - 1, 0);
      cut.sort((a, b) => a.k === b.k ? a.j - b.j : 0);
      const segs = cut.reduce((a, c) => a + c.keep.length - 1, 0), maxPx = Math.max(...cut.map(proj));
      const used = new Set(cut.map((c) => c.k));
      // cracks: where one cluster's last point is not the next cluster's first point
      const order = cut.slice().sort((a, b) => a.j * (CS << a.k) - b.j * (CS << b.k));
      const gaps = [];
      for (let i = 0; i < order.length; i++) { const a = order[i], b = order[(i + 1) % order.length], pa = a.pts[a.pts.length - 1], pb = b.pts[0]; if (Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) > 0.01) gaps.push([pa, pb]); }
      U.pair(ctx, H, [
        { label: `${cut.length} clusters from ${used.size} levels`, good: !gaps.length, verdict: gaps.length ? `${gaps.length} cracks between clusters` : `${segs} of ${N0.toLocaleString('en-US')} segments · worst error ${maxPx.toFixed(2)} px`,
          caption: gaps.length ? 'Each cluster was simplified alone and moved its ends, so neighbors no longer meet.' : 'Color shows the level each part of the outline came from. Move the camera and the fine clusters follow it.' },
        { label: 'cluster hierarchy · the cut drawn this frame', good: true, verdict: `level 0 has ${N0 / CS} clusters, the top has 1`,
          caption: 'Each row is one level: 128 clusters at the bottom, 1 at the top. Lit cells are the clusters drawn now; together they cover the outline exactly once.' },
      ], (c, w, t, b, i) => {
        if (i === 0) {
          const ox = 160, oy = TOP + 132, s = 0.8;
          c.strokeStyle = C.grid; c.beginPath(); for (let k = 0; k <= 4; k++) { c.arc(ox + cx * s, oy + cy * s, k * 40, 0, Math.PI * 2); c.moveTo(ox + cx * s + (k + 1) * 40, oy + cy * s); } c.stroke();
          for (const cl of cut) { c.strokeStyle = HUES[cl.k]; c.lineWidth = 2; c.beginPath(); cl.pts.forEach((p, n) => n ? c.lineTo(ox + p[0] * s, oy + p[1] * s) : c.moveTo(ox + p[0] * s, oy + p[1] * s)); c.stroke(); }
          c.lineWidth = 1;
          for (const [a, bb] of gaps) { U.circle(c, ox + (a[0] + bb[0]) / 2 * s, oy + (a[1] + bb[1]) / 2 * s, 4, null, C.bad); }
          U.circle(c, ox + cx * s, oy + cy * s, 5, C.ink, C.bg);
          return;
        }
        const top = TOP + 14, rowH = (b - top - 8) / CL;
        for (let k = 0; k < CL; k++) {
          const n = levels[k].length, cw = (w - 64) / n, y = b - 8 - (k + 1) * rowH;
          U.text(c, `L${k}`, 12, y + rowH * 0.7, used.has(k) ? HUES[k] : C.mute, 10);
          for (let j = 0; j < n; j++) { c.fillStyle = C.bg2; c.fillRect(40 + j * cw, y + 2, Math.max(cw - (cw > 3 ? 1 : 0), 0.6), rowH - 4); }
        }
        for (const cl of cut) { const n = levels[cl.k].length, cw = (w - 64) / n, y = b - 8 - (cl.k + 1) * rowH; c.fillStyle = HUES[cl.k]; c.fillRect(40 + cl.j * cw, y + 2, Math.max(cw - (cw > 3 ? 1 : 0), 0.8), rowH - 4); }
      });
    },
  });

  // ---------- meshlets and mesh shaders ----------
  function torus(nu, nv) {
    const V = [], T = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u = (i / nu) * Math.PI * 2, v = (j / nv) * Math.PI * 2, R = 1, r = 0.42 + 0.06 * Math.sin(3 * u);
      V.push([(R + r * Math.cos(v)) * Math.cos(u), r * Math.sin(v), (R + r * Math.cos(v)) * Math.sin(u)]);
    }
    const id = (i, j) => (j % nv) * nu + (i % nu);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); T.push([a, c, b], [b, c, d]); }
    return { V, T };
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function buildMeshlets(M, maxV, maxT) {
    const nT = M.T.length, used = new Uint8Array(nT), byVert = M.V.map(() => []);
    M.T.forEach((t, i) => t.forEach((v) => byVert[v].push(i)));
    const N = M.T.map((t) => nrm(crs(sub(M.V[t[1]], M.V[t[0]]), sub(M.V[t[2]], M.V[t[0]]))));
    const out = [];
    for (let s = 0; s < nT; s++) {
      if (used[s]) continue;
      const tris = [], verts = new Set(), queue = [s];
      while (queue.length && tris.length < maxT) {
        const t = queue.shift(); if (used[t]) continue;
        const add = M.T[t].filter((v) => !verts.has(v)).length;
        if (verts.size + add > maxV) continue;
        used[t] = 1; tris.push(t); M.T[t].forEach((v) => { verts.add(v); for (const n of byVert[v]) if (!used[n]) queue.push(n); });
      }
      let ax = [0, 0, 0], ce = [0, 0, 0];
      tris.forEach((t) => { ax = [ax[0] + N[t][0], ax[1] + N[t][1], ax[2] + N[t][2]]; });
      verts.forEach((v) => { ce = [ce[0] + M.V[v][0], ce[1] + M.V[v][1], ce[2] + M.V[v][2]]; });
      ax = nrm(ax); ce = ce.map((x) => x / verts.size);
      let minDot = 1; tris.forEach((t) => { minDot = Math.min(minDot, dot(N[t], ax)); });
      let rad = 0; verts.forEach((v) => { rad = Math.max(rad, Math.hypot(...sub(M.V[v], ce))); });
      out.push({ tris, nv: verts.size, axis: ax, cut: minDot > 0 ? Math.sqrt(1 - minDot * minDot) : 2, ce, rad });
    }
    return { list: out, N };
  }
  const meshCache = {};
  define('mesh-shaders', {
    h: 320,
    fidelity: 'model',
    modelNote: 'Builds real meshlets (greedy by adjacency, with vertex and triangle limits) and their normal cones in JavaScript, and culls them per frame as a task shader would; the drawing is a 2D canvas, not a mesh-shader pipeline.',
    tip: 'Drag to turn the mesh',
    hint: 'The torus is 4,608 triangles split into meshlets: small groups of up to 64 vertices and the triangle limit you choose, grown from neighbors so they share vertices. Each meshlet keeps a cone that bounds its normals. Before any vertex is touched, a task shader tests the cone: if every normal in it points away from the camera, the whole meshlet is skipped. Right: the same mesh seen from behind, with skipped meshlets in pink and the ones outside the zoomed view in gray.',
    params: [
      { k: 'maxT', label: 'Triangles per meshlet', type: 'select', options: ['32', '64', '124', '256'], v: '124' },
      { k: 'cone', label: 'Cone culling', type: 'bool', v: true },
      { k: 'zoom', label: 'Zoom', min: 1, max: 3, step: 0.1, v: 1 },
    ],
    init: () => ({ t: 0, yaw: 0.6, pitch: 0.55 }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (m.down && m.inside) { if (S.lx != null) { S.yaw += (m.x - S.lx) * 0.01; S.pitch = U.clamp(S.pitch + (m.y - S.ly) * 0.01, -1.4, 1.4); } S.lx = m.x; S.ly = m.y; }
      else { S.lx = null; if (I.auto) S.yaw += dt * 0.3; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const M = meshCache.m || (meshCache.m = torus(48, 48));
      const key = P.maxT, ML = meshCache[key] || (meshCache[key] = buildMeshlets(M, 64, +P.maxT));
      const rot = (p, yaw, pitch) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); const x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy; return [x, p[1] * cp - z * sp, p[1] * sp + z * cp]; };
      const scale = 92 * P.zoom, half = 160, top = TOP, bot = H - TOP, mid = (top + bot) / 2;
      const view = [0, 0, 1];
      let drawnT = 0, drawnV = 0, coneN = 0, frN = 0;
      const state = ML.list.map((m) => {
        const ax = rot(m.axis, S.yaw, S.pitch), ce = rot(m.ce, S.yaw, S.pitch);
        const sx = ce[0] * scale, sy = ce[1] * scale, r = m.rad * scale;
        const off = Math.abs(sx) - r > half || Math.abs(sy) - r > (bot - top) / 2;
        const back = P.cone && dot(ax, view) >= m.cut;
        if (off) frN++; else if (back) coneN++; else { drawnT += m.tris.length; drawnV += m.nv; }
        return off ? 2 : back ? 1 : 0;
      });
      const drawMesh = (c, ox, yaw, pitch, side) => {
        const list = [];
        ML.list.forEach((m, k) => { if (!side && state[k]) return; for (const t of m.tris) {
          const p = M.T[t].map((v) => { const q = rot(M.V[v], yaw, pitch); return side ? [-q[0], q[1], -q[2]] : q; }), n = nrm(crs(sub(p[1], p[0]), sub(p[2], p[0])));
          if (n[2] > 0) continue; list.push({ p, z: (p[0][2] + p[1][2] + p[2][2]) / 3, k, l: 0.45 + 0.55 * Math.max(0, -n[2]) }); } });
        list.sort((a, b) => b.z - a.z);
        for (const tri of list) {
          const st = state[tri.k], base = st === 1 ? C.bad : st === 2 ? C.line : HUES[(tri.k * 5) % HUES.length];
          c.fillStyle = base; c.globalAlpha = tri.l * (side && st ? 0.9 : 1);
          c.beginPath(); tri.p.forEach((q, i) => { const x = ox + q[0] * (side ? 84 : scale), y = mid + q[1] * (side ? 84 : scale); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill();
        }
        c.globalAlpha = 1;
      };
      U.pair(ctx, H, [
        { label: `${ML.list.length} meshlets of up to 64 vertices, ${P.maxT} triangles`, good: true, verdict: `${drawnT.toLocaleString('en-US')} of ${M.T.length.toLocaleString('en-US')} triangles reach the rasterizer · ${drawnV.toLocaleString('en-US')} vertices shaded`,
          caption: 'Each color is one meshlet. Only meshlets that pass the task-shader tests run their vertices.' },
        { label: 'the same mesh seen from behind', good: coneN > 0 || !P.cone, verdict: `${coneN} skipped by cone · ${frN} outside the view`,
          caption: P.cone ? 'Pink meshlets face away from the camera and never run a single vertex. Smaller meshlets have tighter cones, so more of them get skipped.' : 'Without cone culling every on-screen meshlet runs, and the back faces are only thrown away one triangle at a time by the rasterizer.' },
      ], (c, w, t, b, i) => {
        if (i === 0) { c.save(); c.beginPath(); c.rect(0, t, w, b - t); c.clip(); drawMesh(c, half, S.yaw, S.pitch, false); c.restore(); return; }
        drawMesh(c, w / 2, S.yaw, S.pitch, true);
      });
    },
  });
})();

// ---------------------------------------------------------------- variable rate shading and frame generation
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const R2 = () => window.Demo.R2;

  // ---------- variable rate shading ----------
  // Tile pass: per 8 x 8 tile, the largest luminance step between neighbors (after tone mapping) picks
  // a rate of 1x1, 2x2 or 4x4. Final pass: each pixel takes the shade of its coarse pixel's center, as
  // hardware VRS broadcasts one shader result to the whole coarse pixel.
  const VRS_TILE = `
uniform sampler2D img; uniform float thresh, mode, ev; uniform vec2 focus;
float lum(ivec2 p){ return dot(srgb(aces(texelFetch(img,p,0).rgb*ev)),vec3(.2126,.7152,.0722)); }
void main(){
  ivec2 b=ivec2(gl_FragCoord.xy)*8; float c=0.;
  for(int y=0;y<8;y+=2) for(int x=0;x<8;x+=2){ float l=lum(b+ivec2(x,y)); c=max(c,max(abs(l-lum(b+ivec2(x+2,y))),abs(l-lum(b+ivec2(x,y+2))))); }
  float r=c<thresh*.35?4.:c<thresh?2.:1.;
  if(mode>.5&&mode<1.5){ vec2 d=(gl_FragCoord.xy/res-focus)*vec2(res.x/res.y,1.); float q=length(d); r=q<.28?1.:q<.5?2.:4.; }
  if(mode>1.5) r=2.;
  o=vec4(1./(r*r),r/4.,0.,1.);
}`;
  const VRS_OUT = `
uniform sampler2D img, rate; uniform float ev, full, overlay;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); float r=full>.5?1.:floor(texelFetch(rate,p/8,0).g*4.+.5);
  ivec2 q=(p/int(r))*int(r)+int(r)/2;
  vec4 me=texelFetch(img,p,0), s=texelFetch(img,q,0);
  if(abs(me.a-s.a)>.15*abs(me.a)) s=me; // another surface: the hardware shades each one in the block on its own, so its edge stays sharp
  vec3 c=srgb(aces(s.rgb*ev));
  if(overlay>.5&&full<.5){ vec3 t=r>3.?c_accent:r>1.?c_yellow:vec3(0.); if(r>1.) c=mix(c,t,.35); ivec2 e=p%8; if(e.x==0||e.y==0) c*=.75; }
  o=vec4(c,1.);
}`;
  define('variable-rate-shading', {
    h: 310,
    fidelity: 'model',
    modelNote: 'The rate image and the coarse shading are computed by real fragment shaders, but WebGL has no VRS hardware: each coarse pixel copies one shaded sample, so you see the result and the share of work saved, not a measured speedup.',
    tip: 'Drag to wipe between full rate and VRS',
    hint: 'Left of the line every pixel runs the pixel shader. Right of the line the screen is cut into 8 x 8 tiles and each tile picks a shading rate: flat sky and soft floor get one shade per 2 x 2 or 4 x 4 pixels, edges and texture detail keep one per pixel. Geometry edges stay sharp because the depth buffer is still full resolution; only the shading is coarse. In the overlay, yellow tiles run it once for 2 x 2 pixels and red ones once for 4 x 4. Switch the overlay off and try to see where the picture got coarser.',
    params: [
      { k: 'mode', label: 'Rate from', type: 'select', options: ['image contrast', 'distance from center (foveated)', 'everything at 2 x 2'], v: 'image contrast' },
      { k: 'thresh', label: 'Contrast threshold', min: 0.01, max: 0.2, step: 0.005, v: 0.08 },
      { k: 'overlay', label: 'Show rate overlay', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, split: 0.5, hold: 0, frame: 0, work: 1 }),
    update(S, dt, P, I) { S.t += dt; const R = R2(); R.autoSplit(S, dt); R.wipe(S, I, 310); },
    draw(ctx, S, P, W, H) {
      const R = R2(), fx = R.needGL(ctx, W, H); if (!fx) return;
      U.clear(ctx, H); S.frame++;
      const viewH = H - R.TOP - R.FOOT, w = W / 2, h = viewH / 2;
      const c = R.cam(S.t * 0.4, 0.8), A = fx.target('r2vrsA', w, h), T = fx.target('r2vrsT', Math.ceil(w / 8), Math.ceil(h / 8), false);
      fx.pass(fx.program('r2scene', R.SCENE), R.sceneUniforms(c, c, S.t * 0.6, S.t * 0.6, { mirror: 1 }), A, w, h);
      const mode = ['image contrast', 'distance from center (foveated)', 'everything at 2 x 2'].indexOf(P.mode);
      fx.pass(fx.program('r2vrsTile', VRS_TILE), { img: A, thresh: P.thresh, mode, ev: 0.9, focus: [0.5, 0.5] }, T, T.w, T.h);
      if (S.frame % 8 === 1) S.work = R.readMean(fx, 'r2vrsRead', T, T.w, T.h)[0] || S.work; // 0 while the shader is still being built
      U.lanes(ctx, H, [{ label: `rate from ${P.mode} · 8 × 8 tiles`, good: S.work < 0.7, verdict: S.work < 1 ? `pixel shader runs for ${Math.round(S.work * 100)}% of pixels` : '',
        caption: mode === 0 ? 'Only flat, low-contrast tiles are coarsened, so the saving depends on the scene. Raise the threshold to save more and watch where it starts to show.' :
          mode === 1 ? 'Foveated: full rate in the middle where the eye looks, coarse at the edges. Built for VR headsets with eye tracking.' : 'A fixed 2 x 2 rate everywhere saves 75% of the shading and blurs every texture: what a lower render resolution with sharp edges looks like.' }], () => {});
      const prog = fx.program('r2vrsOut', VRS_OUT), base = { img: A, rate: T, ev: 0.9, overlay: P.overlay ? 1 : 0 };
      R.drawWipe(ctx, fx, w, h, 0, R.TOP, W, viewH, S.split, () => fx.pass(prog, { ...base, full: 1 }, null, w, h), () => fx.pass(prog, { ...base, full: 0 }, null, w, h));
      R.splitLine(ctx, S.split * W, R.TOP, viewH, 'full rate', 'variable rate');
      if (P.overlay) [['one per 2 × 2', C.yellow], ['one per 4 × 4', C.accent]].forEach(([words, color], k) => U.tag(ctx, W - 10, H - R.FOOT - 34 + k * 22, words, color, 'right'));
    },
  });

  // ---------- frame generation ----------
  // Rendered frames come every T ms (GPU-bound). With generation on, a frame halfway between N-1 and N
  // is made from those two and shown first, so frame N itself is held back by half a frame plus the
  // generation cost. Positions in generated frames are interpolated linearly, as motion vectors would.
  const orbit = (t, sp) => { const a = t * sp; return [Math.cos(a) * 92, Math.sin(a) * 52]; };
  define('frame-generation', {
    h: 320,
    fidelity: 'model',
    modelNote: 'A timing model: rendered and generated frames, their display times and the input-to-photon latency are computed from the sliders with the queueing rules described in the hint; the generated images are linear interpolations of the ball position, not an optical-flow network.',
    hint: 'Top: a ball on a circular path, as shown on screen. Filled balls are rendered frames, hollow ones are generated between them. Bottom: when each frame is rendered and shown. A generated frame needs the rendered frame after it, so the newest rendered frame waits half a frame before it reaches the screen: motion gets twice as smooth while the delay from your input to the screen grows. Linear interpolation also cuts the corner of the curve: watch the hollow balls sit slightly inside the circle when the ball moves fast. Low-latency modes (Reflex, Anti-Lag) shrink the queue in front of the GPU to win some of it back.',
    params: [
      { k: 'fps', label: 'Rendered frame rate', min: 20, max: 120, step: 5, v: 40, unit: ' fps' },
      { k: 'gen', label: 'Frame generation', type: 'bool', v: true },
      { k: 'genMs', label: 'Generation cost', min: 0.5, max: 6, step: 0.5, v: 2, unit: ' ms' },
      { k: 'lowlat', label: 'Low-latency mode (no CPU queue)', type: 'bool', v: false },
      { k: 'speed', label: 'Ball speed', min: 1, max: 30, step: 1, v: 12, unit: ' rad/s' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt * 1000 * 0.25; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const T = 1000 / P.fps, q = P.lowlat ? 0 : T, g = P.gen ? T / 2 + P.genMs : 0;
      // rendered frame n: CPU samples input at (n-1)*T - q, GPU draws it from n*T to (n+1)*T, shown at (n+1)*T + g
      const shown = [];
      for (let n = Math.floor(S.t / T) - 12; n <= Math.floor(S.t / T) + 1; n++) {
        const done = (n + 1) * T, input = (n - 1) * T - q;
        if (P.gen) shown.push({ n, gen: true, at: done + P.genMs, pos: null, src: n });
        shown.push({ n, gen: false, at: done + g, input, pos: orbit((input) / 1000, P.speed) });
      }
      shown.forEach((f, i) => { if (f.gen) { const a = shown.find((x) => !x.gen && x.n === f.n - 1), b = shown.find((x) => !x.gen && x.n === f.n); f.pos = a && b ? [(a.pos[0] + b.pos[0]) / 2, (a.pos[1] + b.pos[1]) / 2] : null; f.truth = a && b ? orbit((a.input + b.input) / 2000, P.speed) : null; } });
      const vis = shown.filter((f) => f.pos && f.at <= S.t).sort((a, b) => a.at - b.at);
      const cur = vis[vis.length - 1];
      const realLat = 2 * T + q + g;
      const outFps = P.gen ? 2 * P.fps : P.fps;
      U.lanes(ctx, H, [
        { label: `${outFps} frames per second on screen`, good: outFps >= 60, verdict: P.gen ? `${P.fps} rendered + ${P.fps} generated` : `${P.fps} rendered`,
          caption: 'Filled: rendered. Hollow: generated. The faint ring is the true path.' },
        { label: 'when each frame is made and shown', good: realLat < 60, verdict: `input to screen ${realLat.toFixed(0)} ms` + (P.gen ? `, ${(2 * T + q).toFixed(0)} without` : ''),
          caption: P.gen ? 'Frame generation adds half a rendered frame plus its own cost to the delay, so it feels like the rendered rate, not the shown rate.' : 'Without generation the newest frame goes to the screen as soon as the GPU finishes it.' },
      ], (c, w, h, i) => {
        if (i === 0) {
          const cx = w / 2, cy = h / 2 + 6;
          c.strokeStyle = C.grid; c.lineWidth = 6; c.beginPath(); c.ellipse(cx, cy, 92, 52, 0, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1;
          vis.slice(-8).forEach((f, k, arr) => { const a = 0.25 + 0.75 * (k + 1) / arr.length; c.globalAlpha = a;
            if (f.gen) { U.circle(c, cx + f.pos[0], cy + f.pos[1], 5, null, C.accent); if (f.truth) { c.fillStyle = C.accent; c.fillRect(cx + f.truth[0] - 1, cy + f.truth[1] - 1, 2, 2); } }
            else U.circle(c, cx + f.pos[0], cy + f.pos[1], 5, C.info); });
          c.globalAlpha = 1;
          if (cur) U.circle(c, cx + cur.pos[0], cy + cur.pos[1], 7, cur.gen ? null : C.info, C.ink);
          return;
        }
        const x0 = 96, x1 = w - 12, span = 160, X = (t) => x0 + (t - (S.t - span * 0.75)) / span * (x1 - x0);
        const rows = [['GPU', 30], ['frame gen', 54], ['screen', 78]];
        rows.forEach(([name, y]) => { U.text(c, name, 12, y + 12, C.mute, 11); c.fillStyle = C.bg2; c.fillRect(x0, y, x1 - x0, 16); });
        for (let n = Math.floor(S.t / T) - 12; n <= Math.floor(S.t / T) + 2; n++) {
          const col = n % 2 ? C.info : C.blue, a = X(n * T), b = X((n + 1) * T);
          if (b > x0 && a < x1) { c.fillStyle = col; c.fillRect(Math.max(a, x0), 30, Math.min(b, x1) - Math.max(a, x0) - 1, 16); }
          if (P.gen) { const ga = X((n + 1) * T), gb = X((n + 1) * T + P.genMs); if (gb > x0 && ga < x1) { c.fillStyle = C.accent; c.fillRect(Math.max(ga, x0), 54, Math.max(gb - ga, 2), 16); } }
        }
        for (const f of shown) { const x = X(f.at); if (x > x0 && x < x1) { c.fillStyle = f.gen ? C.accent : C.info; c.fillRect(x - 1.5, 76, 3, 20); } }
        c.fillStyle = C.ink; c.fillRect(X(S.t), 26, 2, 74);
        const f = shown.filter((x) => !x.gen && x.at <= S.t).pop();
        if (f && X(f.input) > x0 - 40) {
          const y = 110; c.strokeStyle = C.ink; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(Math.max(X(f.input), x0), y); c.lineTo(X(f.at), y); c.stroke(); c.setLineDash([]);
          U.circle(c, Math.max(X(f.input), x0), y, 3, C.ink); U.tag(c, (Math.max(X(f.input), x0) + X(f.at)) / 2, y + 16, `input ${(f.at - f.input).toFixed(0)} ms before it shows`, C.ink);
        }
      });
    },
  });
})();

// ---------------------------------------------------------------- GPU programming: latency hiding, scan, radix sort, GPU particles
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const TOP = 28;

  // ---------- GPU architecture: occupancy and latency hiding ----------
  // One scheduler issues one warp instruction per cycle. Each warp loops: one memory load, then ALU
  // instructions that need its result. A warp waiting on memory is skipped; with enough resident warps
  // something is always ready. Resident warps are limited by registers: 16,384 per scheduler, 32 lanes.
  const REGS = 16384, MAXW = 16, HIST = 1100;
  function gaSim(P, S) {
    const nW = Math.max(1, Math.min(MAXW, Math.floor(REGS / (P.regs * 32))));
    if (!S.W || S.W.length !== nW || S.key !== P.lat + '/' + P.alu) { S.W = Array.from({ length: nW }, (_, i) => ({ pc: 0, ready: Math.floor(i * (P.lat + P.alu + 1) / nW) })); S.hist = []; S.key = P.lat + '/' + P.alu; S.cyc = 0; }
    const steps = Math.min(Math.floor(S.acc), 3000); S.acc = Math.min(S.acc - steps, 1);
    for (let s = 0; s < steps; s++) {
      const c = S.cyc++, row = new Uint8Array(nW);
      let pick = -1;
      for (let k = 0; k < nW; k++) { const w = S.W[(S.rr + k) % nW]; if (w.ready <= c) { pick = (S.rr + k) % nW; break; } }
      S.W.forEach((w, i) => { row[i] = w.ready > c ? 2 : 3; });
      if (pick >= 0) {
        const w = S.W[pick]; row[pick] = w.pc === 0 ? 4 : 1;
        if (w.pc === 0) { w.ready = c + 1 + P.lat; } else w.ready = c + 1;
        w.pc = (w.pc + 1) % (P.alu + 1); S.rr = (pick + 1) % nW;
      }
      S.hist.push(row); if (S.hist.length > HIST) S.hist.shift();
    }
    return nW;
  }
  define('gpu-architecture', {
    h: 330,
    fidelity: 'model',
    modelNote: 'A cycle-by-cycle model of one warp scheduler (one issue per cycle, fixed memory latency, register-limited occupancy) with round numbers from current GPUs; it runs in JavaScript and is not a measurement of your GPU.',
    hint: 'Each row is one warp: 32 threads that run the same instruction together. The scheduler can issue one instruction per cycle, so it hunts for a warp that is not waiting. Every warp loads from memory (orange), then needs that value for its next few math instructions, so it sleeps for hundreds of cycles (dark). With many warps resident, another one is always ready and the math units stay busy (green). Give each thread more registers and fewer warps fit, the gaps open up, and the same code runs slower. That is occupancy.',
    params: [
      { k: 'regs', label: 'Registers per thread', min: 24, max: 255, step: 1, v: 32 },
      { k: 'lat', label: 'Memory latency', min: 50, max: 800, step: 10, v: 400, unit: ' cycles' },
      { k: 'alu', label: 'Math instructions per load', min: 1, max: 60, step: 1, v: 24 },
    ],
    init: () => ({ acc: 0, rr: 0 }),
    update(S, dt) { S.acc += dt * 700; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const nW = gaSim(P, S), busy = S.hist.length ? S.hist.reduce((a, r) => a + (r.some((v) => v === 1 || v === 4) ? 1 : 0), 0) / S.hist.length : 0;
      const ideal = Math.min(1, nW * (P.alu + 1) / (P.lat + P.alu + 1));
      U.lanes(ctx, H, [{ label: `${nW} warps fit (${nW * 32} threads) at ${P.regs} registers each`, good: busy > 0.8,
        verdict: `math units busy ${Math.round(busy * 100)}% · best possible ${Math.round(ideal * 100)}%`,
        caption: busy > 0.8 ? 'Enough warps to cover the memory latency: while some wait, others compute.' : `Each warp waits ${P.lat} cycles per load but brings only ${P.alu + 1} instructions of work; ${Math.ceil((P.lat + P.alu + 1) / (P.alu + 1))} warps would hide it. Use fewer registers or do more math per load.` }], () => {});
      const x0 = 64, x1 = W - 12, y0 = TOP + 14, rowH = Math.min(14, (H - y0 - 64) / MAXW), cw = (x1 - x0) / HIST;
      const col = [C.bg2, C.good, '#2a3431', C.bg2, C.accent];
      for (let i = 0; i < MAXW; i++) {
        const y = y0 + i * rowH;
        U.text(ctx, i < nW ? `warp ${i}` : '', 12, y + rowH - 3, C.mute, 9);
        if (i >= nW) { ctx.fillStyle = '#121a18'; ctx.fillRect(x0, y + 1, x1 - x0, rowH - 2); continue; }
        ctx.fillStyle = col[2]; ctx.fillRect(x0, y + 1, x1 - x0, rowH - 2);
        S.hist.forEach((r, k) => { const v = r[i]; if (v === 3 || v === 2) return; ctx.fillStyle = col[v]; ctx.fillRect(x0 + k * cw, y + 1, Math.max(1, cw), rowH - 2); });
      }
      const yb = y0 + MAXW * rowH + 10;
      U.text(ctx, 'issue', 12, yb + 10, C.mute, 10);
      ctx.fillStyle = C.bad; ctx.fillRect(x0, yb, S.hist.length * cw, 12); S.hist.forEach((r, k) => { if (r.some((x) => x === 1 || x === 4)) { ctx.fillStyle = C.good; ctx.fillRect(x0 + k * cw, yb, Math.max(1, cw), 12); } });
      let lx = x0; [['math', C.good], ['memory load', C.accent], ['waiting', '#2a3431'], ['no slot: registers full', '#121a18'], ['nothing issued', C.bad]].forEach(([n, c]) => { ctx.fillStyle = c; ctx.fillRect(lx, yb + 22, 9, 9); U.text(ctx, n, lx + 14, yb + 30, C.mute, 10); ctx.font = U.font(10.6); lx += ctx.measureText(n).width + 34; });
    },
  });

  // ---------- parallel prefix sum (scan) ----------
  function scanSteps(input, algo) {
    const n = input.length, rows = [{ v: input.slice(), name: 'input', arrows: [] }]; let a = input.slice(), ops = 0;
    if (algo === 'Hillis-Steele') {
      for (let d = 1; d < n; d *= 2) { const b = a.slice(), arrows = []; for (let i = d; i < n; i++) { b[i] = a[i] + a[i - d]; arrows.push([i - d, i]); ops++; } a = b; rows.push({ v: a.slice(), name: `+ ${d} to the left`, arrows }); }
      return { rows, ops, exclusive: [0, ...a.slice(0, n - 1)], inclusive: true };
    }
    for (let d = 1; d < n; d *= 2) { const arrows = []; for (let i = 2 * d - 1; i < n; i += 2 * d) { a[i] += a[i - d]; arrows.push([i - d, i]); ops++; } rows.push({ v: a.slice(), name: `up-sweep, stride ${d}`, arrows }); }
    a[n - 1] = 0; rows.push({ v: a.slice(), name: 'clear the last', arrows: [] });
    for (let d = n / 2; d >= 1; d /= 2) { const arrows = []; for (let i = 2 * d - 1; i < n; i += 2 * d) { const t = a[i - d]; a[i - d] = a[i]; a[i] += t; arrows.push([i - d, i], [i, i - d]); ops += 1; } rows.push({ v: a.slice(), name: `down-sweep, stride ${d}`, arrows }); }
    return { rows, ops, exclusive: a.slice(), inclusive: false };
  }
  define('parallel-prefix-sum', {
    h: 400,
    fidelity: 'model',
    modelNote: 'The scan runs in JavaScript one step at a time so you can watch it; each row is one parallel step in which every arrow would be a separate GPU thread.',
    tip: 'Click an input cell to flip it between 0 and 1',
    hint: 'A prefix sum turns a list of counts into a list of starting positions. Every row is one parallel step: all arrows in a row happen at once, one thread each. Hillis-Steele adds the value d places to the left for every element, doubling d each step: few steps, but it does n log n additions. Blelloch\'s work-efficient scan builds partial sums up a tree and pushes them back down: twice the steps, but only about 2n additions, which matters when n is millions. The bottom row uses the result for stream compaction: each 1 in the input is a live particle, and its scan value is the slot it moves to.',
    params: [
      { k: 'algo', label: 'Algorithm', type: 'select', options: ['Blelloch (work-efficient)', 'Hillis-Steele'], v: 'Blelloch (work-efficient)' },
      { k: 'n', label: 'Elements', type: 'select', options: ['8', '16'], v: '16', reset: true },
    ],
    init(P) { const r = U.rng(3); return { t: 0, input: Array.from({ length: +P.n }, () => (r() < 0.55 ? 1 : 0)) }; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, n = +P.n, cw = Math.min(36, (U.W - 170) / n), y = TOP + 22;
      if (m.clicked && m.y > y - 4 && m.y < y + 22) { const i = Math.floor((m.x - 150) / cw); if (i >= 0 && i < n) { S.input[i] ^= 1; S.t = 0; } m.clicked = false; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const n = +P.n, algo = P.algo.startsWith('Hillis') ? 'Hillis-Steele' : 'Blelloch', R = scanSteps(S.input, algo);
      const shown = Math.min(R.rows.length, 1 + Math.floor(S.t / 0.8) % (R.rows.length + 3));
      const cw = Math.min(36, (W - 170) / n), x0 = 150, rowH = Math.min(26, (H - TOP - 110) / R.rows.length);
      const serial = n - 1, steps = R.rows.length - 1;
      U.lanes(ctx, H, [{ label: `${algo}: ${steps} parallel steps · ${R.ops} additions`, good: algo === 'Blelloch', verdict: `a single thread would do ${serial} additions in ${serial} steps`,
        caption: algo === 'Blelloch' ? 'Work stays close to the serial loop, so it scales to millions of elements.' : 'Fewest steps, but the extra additions cost real bandwidth once n is large.' }], () => {});
      R.rows.forEach((row, r) => {
        if (r >= shown) return;
        const y = TOP + 22 + r * rowH;
        U.text(ctx, row.name, 12, y + rowH * 0.62, r === shown - 1 ? C.ink : C.mute, 10);
        row.v.forEach((v, i) => { const changed = r > 0 && row.arrows.some(([, b]) => b === i); U.shape(ctx, x0 + i * cw + 1, y, cw - 3, rowH - 6, r === 0 ? (v ? C.bg2 : C.bg) : changed ? C.bg2 : C.bg, r === 0 ? (v ? C.accent : C.line) : changed ? C.info : C.line);
          U.text(ctx, String(v), x0 + i * cw + cw / 2 - 1, y + rowH * 0.55, r === 0 ? (v ? C.accent : C.mute) : changed ? C.ink : C.mute, 11, 'center'); });
        if (r === shown - 1) row.arrows.forEach(([a, b]) => { ctx.strokeStyle = C.info + 'aa'; ctx.beginPath(); ctx.moveTo(x0 + a * cw + cw / 2, y - 6); ctx.lineTo(x0 + b * cw + cw / 2, y + 1); ctx.stroke(); });
      });
      // stream compaction with the exclusive scan
      const yc = H - 62, done = shown >= R.rows.length;
      U.text(ctx, 'compacted', 12, yc + 14, done ? C.ink : C.mute, 10);
      const live = S.input.reduce((a, b) => a + b, 0);
      for (let i = 0; i < n; i++) U.shape(ctx, x0 + i * cw + 1, yc, cw - 3, 20, C.bg, i < live && done ? C.good : C.grid);
      if (done) S.input.forEach((v, i) => { if (!v) return; const to = R.exclusive[i]; ctx.strokeStyle = C.good + '88'; ctx.beginPath(); ctx.moveTo(x0 + i * cw + cw / 2, TOP + 44); ctx.lineTo(x0 + to * cw + cw / 2, yc); ctx.stroke(); U.text(ctx, `#${i}`, x0 + to * cw + cw / 2 - 1, yc + 14, C.good, 10, 'center'); });
      U.text(ctx, done ? `${live} live items packed into slots 0 to ${live - 1}, each slot from the exclusive scan` : '', x0, yc + 36, C.mute, 10);
    },
  });

  // ---------- GPU radix sort ----------
  const RK = 32, RBLK = 4, PER = RK / RBLK;
  function radixPasses(keys, bits) {
    const B = 1 << bits, passes = [];
    let cur = keys.slice();
    for (let shift = 0; shift < 8; shift += bits) {
      const dig = (k) => (k >> shift) & (B - 1);
      const hist = Array.from({ length: RBLK }, (_, b) => { const h = new Array(B).fill(0); for (let i = b * PER; i < (b + 1) * PER; i++) h[dig(cur[i])]++; return h; });
      const off = Array.from({ length: RBLK }, () => new Array(B).fill(0)); let run = 0;
      for (let d = 0; d < B; d++) for (let b = 0; b < RBLK; b++) { off[b][d] = run; run += hist[b][d]; }
      const next = new Array(RK), dest = new Array(RK), cnt = off.map((r) => r.slice());
      for (let b = 0; b < RBLK; b++) for (let i = b * PER; i < (b + 1) * PER; i++) { const d = dig(cur[i]); dest[i] = cnt[b][d]++; next[dest[i]] = cur[i]; }
      passes.push({ shift, before: cur, after: next, dest, hist, off, dig }); cur = next;
    }
    return passes;
  }
  define('gpu-radix-sort', {
    h: 380,
    fidelity: 'model',
    modelNote: 'Runs the real LSD radix sort (per-block digit histograms, an exclusive scan of the counts, stable scatter) in JavaScript on 32 keys in 4 blocks, so each pass can be watched; a GPU runs one workgroup per block over millions of keys.',
    tip: 'Click to start again with new keys',
    hint: 'Least-significant-digit radix sort never compares two keys. Each pass looks at a few bits of every key (the digit, shown by color). Each block of 8 keys counts how many of each digit it holds. A prefix sum over those counts, digit by digit and block by block, gives every block the exact slot where its first key of each digit goes, and the keys scatter there in one move. Because the scatter keeps order within a digit, sorting by the low bits first and the high bits last leaves the list sorted. More bits per pass means fewer passes but more counters per block.',
    params: [
      { k: 'bits', label: 'Bits per pass', type: 'select', options: ['1', '2', '4'], v: '2', reset: true },
      { k: 'speed', label: 'Speed', min: 0.25, max: 2, step: 0.25, v: 1 },
    ],
    init: (P) => { const r = U.rng(Math.floor(Math.random() * 1e6)); return { t: 0, keys: Array.from({ length: RK }, () => Math.floor(r() * 256)) }; },
    update(S, dt, P, I) { S.t += dt * P.speed; if (I.mouse.clicked && I.mouse.inside) { const r = U.rng(Math.floor(Math.random() * 1e6)); S.keys = Array.from({ length: RK }, () => Math.floor(r() * 256)); S.t = 0; I.mouse.clicked = false; } },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const bits = +P.bits, B = 1 << bits, passes = radixPasses(S.keys, bits), per = 2.6, total = passes.length * per + 1.5;
      const tt = S.t % total, pi = Math.min(passes.length - 1, Math.floor(tt / per)), u = tt >= passes.length * per ? 1 : U.clamp((tt - pi * per) / per, 0, 1);
      const p = passes[pi], move = U.clamp((u - 0.45) / 0.4, 0, 1), ease = move * move * (3 - 2 * move);
      const digCol = (d) => [C.info, C.accent, C.violet, C.good, C.pink, C.blue, C.yellow, C.teal, C.bad, '#9aa', '#c9a', '#ac9', '#79c', '#cb7', '#7cb', '#b7c'][d % 16];
      const sorted = tt >= passes.length * per;
      U.lanes(ctx, H, [
        { label: sorted ? 'sorted' : `pass ${pi + 1} of ${passes.length} · digit = bits ${p.shift} to ${p.shift + bits - 1}`, good: sorted, verdict: `${passes.length} passes × ${RK} keys · ${B} counters per block`,
          caption: 'Bar height is the key, color is the digit this pass sorts by. Blocks are the four groups of eight.' },
        { label: 'per-block digit counts → scanned starting slots', good: true, verdict: 'Onesweep: ~2n memory moves per pass, not ~3n',
          caption: 'Left number: how many keys of that digit the block holds. Right number: the slot its first one goes to, from an exclusive scan over all counts.' },
      ], (c, w, h, i) => {
        if (i === 0) {
          const bw = (w - 40) / RK, base = h - 18;
          for (let b = 1; b < RBLK; b++) { c.fillStyle = C.line; c.fillRect(20 + b * PER * bw - 1, 34, 1, base - 34); }
          p.before.forEach((k, idx) => {
            const from = idx, to = p.dest[idx], x = 20 + U.lerp(from, to, sorted ? 1 : ease) * bw, hh = 8 + (k / 255) * (base - 46);
            const d = sorted ? 0 : p.dig(k); c.fillStyle = sorted ? C.good : digCol(d); c.fillRect(x + 1, base - hh, bw - 2, hh);
          });
          return;
        }
        const cw = Math.min(70, (w - 120) / B), y0 = 40, rh = Math.min(22, (h - 56) / RBLK);
        for (let d = 0; d < B; d++) { c.fillStyle = digCol(d); c.fillRect(100 + d * cw + 4, y0 - 8, cw - 8, 3); }
        for (let b = 0; b < RBLK; b++) {
          U.text(c, `block ${b}`, 20, y0 + b * rh + rh * 0.6, C.mute, 10);
          for (let d = 0; d < B; d++) {
            const x = 100 + d * cw, y = y0 + b * rh;
            U.shape(c, x + 2, y + 2, cw - 4, rh - 4, C.bg2, u > 0.15 ? C.line : C.grid);
            if (u > 0.1) U.text(c, String(p.hist[b][d]), x + 8, y + rh * 0.62, C.ink, 10);
            if (u > 0.3) U.text(c, `→${p.off[b][d]}`, x + cw - 8, y + rh * 0.62, C.info, 10, 'right');
          }
        }
      });
    },
  });

  // ---------- GPU particles: state in float textures, updated and drawn without leaving the GPU ----------
  const SIM = `
uniform sampler2D state, solid; uniform float dt, t, side, life; uniform vec3 ball;
float hs(float n){ return fract(sin(n)*43758.5453); }
void main(){
  vec4 s=texture(state,uv); vec2 p=s.xy, v=s.zw; float id=floor(gl_FragCoord.y)*side+floor(gl_FragCoord.x);
  float h=hs(id*.7131), ph=(t+h*life)/life, prev=(t-dt+h*life)/life;
  if(t<dt*1.5){ p=vec2(hs(id*3.1),.55+.4*hs(id*5.3)); v=vec2(hs(id*7.7)-.5,hs(id*9.1)-.5)*.2; }
  else if(floor(ph)!=floor(prev)){ float a=hs(id*1.37+floor(ph))-.5, r=hs(id*2.11+floor(ph));
    p=vec2(.56+a*.01,.36); v=vec2(a*.5,.55+.35*r); }
  v+=vec2(sin(p.y*9.+t)*.15,-.55)*dt;
  vec2 np=p+v*dt;
  float m=texture(solid,vec2(np.x,1.-np.y)).a;
  if(m>.5){ float e=1./256.;
    vec2 g=vec2(texture(solid,vec2(np.x+e,1.-np.y)).a-texture(solid,vec2(np.x-e,1.-np.y)).a, -(texture(solid,vec2(np.x,1.-np.y+e)).a-texture(solid,vec2(np.x,1.-np.y-e)).a));
    vec2 n=length(g)>.01?-normalize(g):vec2(0.,1.); v=reflect(v,n)*vec2(.6,.45); np=p+v*dt; }
  if(texture(solid,vec2(p.x,1.-p.y)).a>.5){ np=p+vec2(0.,.004); v=vec2(0.); }
  vec2 d=np-ball.xy; d.x*=res.x/res.y; float dl=length(d);
  if(dl<ball.z){ vec2 n=d/max(dl,1e-4); n.x/=res.x/res.y; n=normalize(n); np=ball.xy+n*ball.z*vec2(res.y/res.x,1.)*1.01; v=reflect(v,n)*.5; }
  o=vec4(np,v);
}`;
  const PT_VS = `#version 300 es
uniform sampler2D state; uniform float side, aspect; out float spd;
void main(){ int i=gl_VertexID; vec4 s=texelFetch(state,ivec2(i%int(side),i/int(side)),0);
  spd=length(s.zw); gl_Position=vec4(s.xy*2.-1.,0.,1.); gl_PointSize=1.; }`;
  const PT_FS = `#version 300 es
precision highp float; in float spd; uniform float gain; out vec4 o;
void main(){ vec3 a=vec3(.44,.83,.81), b=vec3(1.,.71,.33); o=vec4(mix(a,b,clamp(spd*1.6,0.,1.))*gain,1.); }`;
  const BACK = `
uniform sampler2D solid;
void main(){ float m=texture(solid,vec2(uv.x,1.-uv.y)).a; vec3 bg=mix(c_bg,c_bg2,uv.y); o=vec4(mix(bg,c_line*.9,m),1.); }`;
  const BALLF = `
uniform vec3 ball;
void main(){ vec2 d=uv-ball.xy; d.x*=res.x/res.y; float l=length(d); if(l>ball.z) discard; o=vec4(mix(c_mute,c_ink,smoothstep(ball.z,ball.z*.6,l))*.5,1.); }`;
  let PG = null;
  function ptProgram(gl) {
    if (PG) return PG;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, PT_VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, PT_FS)); gl.linkProgram(p);
    PG = { p, vao: gl.createVertexArray(), loc: { state: gl.getUniformLocation(p, 'state'), side: gl.getUniformLocation(p, 'side'), gain: gl.getUniformLocation(p, 'gain') } };
    return PG;
  }
  function stateTarget(gl, side) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, side, side, 0, gl.RGBA, gl.FLOAT, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok ? { tex, fb, w: side, h: side } : null;
  }
  function jsCost(n) {
    const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { const k = i * 4; a[k + 3] -= 0.55 / 60; a[k + 2] += Math.sin(a[k + 1] * 9) * 0.15 / 60; a[k] += a[k + 2] / 60; a[k + 1] += a[k + 3] / 60; if (a[k + 1] < 0.2) { a[k + 3] = -a[k + 3] * 0.45; } }
    return performance.now() - t0;
  }
  const COUNTS = ['16,384', '65,536', '262,144', '1,048,576'];
  define('gpu-particles', {
    h: 320,
    fidelity: 'live-gpu',
    tip: 'Drag to move the ball the particles bounce off',
    hint: 'Every particle is one texel in a floating-point texture: position in two channels, velocity in the other two. Each frame a fragment shader reads last frame\'s texture and writes the new one, one thread per particle, then a draw call reads the same texture to place one point per particle. The positions never come back to JavaScript. Particles collide with the gray rocks by sampling a mask the way real engines sample the depth buffer, and with the ball you drag. The header compares a plain JavaScript loop doing the same update, measured on your machine.',
    params: [
      { k: 'count', label: 'Particles', type: 'select', options: COUNTS, v: COUNTS[2], reset: true },
      { k: 'life', label: 'Lifetime', min: 1, max: 10, step: 0.5, v: 5, unit: ' s' },
    ],
    init: () => ({ t: 0, simT: 0, pend: 0, ping: 0, ball: [0.66, 0.42], js: null }),
    update(S, dt, P, I) {
      S.t += dt; S.pend = Math.min(S.pend + dt, 0.5);
      const m = I.mouse, viewH = 320 - TOP - 12;
      if (m.down && m.inside) S.ball = [m.x / U.W, 1 - (m.y - TOP) / viewH];
      else if (I.auto) S.ball = [0.62 + Math.sin(S.t * 0.4) * 0.12, 0.4 + Math.cos(S.t * 0.3) * 0.06];
    },
    draw(ctx, S, P, W, H) {
      const fx = window.Demo.FX; const gl = fx && fx.init();
      if (!gl || !fx.float) { if (fx) fx.none(ctx, W, H); return; }
      U.clear(ctx, H);
      const side = Math.round(Math.sqrt(+P.count.replace(/,/g, ''))), n = side * side, viewH = H - TOP - 12, w = W, h = viewH;
      if (!S.T || S.side !== side) {
        if (S.T) S.T.forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); });
        S.T = [stateTarget(gl, side), stateTarget(gl, side)]; S.side = side; S.simT = 0; S.js = jsCost(n);
        if (!S.T[0]) { U.text(ctx, 'This GPU cannot render to 32-bit float textures.', W / 2, H / 2, C.bad, 12, 'center'); return; }
      }
      const solid = fx.paint('r2rocks', 256, 128, (c, cw, ch) => {
        c.fillStyle = '#000'; c.beginPath(); c.moveTo(0, ch);
        for (let x = 0; x <= cw; x += 4) c.lineTo(x, ch * 0.84 - Math.sin(x / cw * 7) * 6 - Math.sin(x / cw * 19) * 3);
        c.lineTo(cw, ch); c.fill();
        [[0.3, 0.55, 18], [0.42, 0.7, 12], [0.78, 0.66, 15], [0.18, 0.8, 10]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x * cw, y * ch, r * 1.6, r, 0.3, 0, Math.PI * 2); c.fill(); });
      });
      const steps = U.clamp(Math.round(S.pend * 60), 1, 30); S.pend = 0; let b = null;
      for (let k = 0; k < steps; k++) {
        const a = S.T[S.ping & 1]; b = S.T[(S.ping + 1) & 1]; S.ping++; S.simT += 1 / 60;
        fx.pass(fx.program('r2psim', SIM), { state: a, solid, dt: 1 / 60, t: S.simT, side, life: P.life, ball: [S.ball[0], S.ball[1], 0.07] }, b, side, side);
      }
      fx.pass(fx.program('r2pback', BACK), { solid }, null, w, h);
      fx.pass(fx.program('r2pball', BALLF), { ball: [S.ball[0], S.ball[1], 0.07] }, null, w, h);
      const pg = ptProgram(gl);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(pg.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform1i(pg.loc.state, 0); gl.uniform1f(pg.loc.side, side);
      gl.uniform1f(pg.loc.gain, U.clamp(60000 / n, 0.12, 1));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(pg.vao); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND);
      fx.copy(ctx, w, h, 0, TOP, W, viewH);
      const mb = (n * 16 * 2) / (1 << 20);
      U.lanes(ctx, H, [{ label: `${n.toLocaleString('en-US')} particles · ${mb.toFixed(mb < 10 ? 1 : 0)} MB of state on the GPU`, good: true,
        verdict: S.js != null ? `same update as a JavaScript loop: ${S.js.toFixed(1)} ms per frame` : '',
        caption: 'One texel per particle, two textures swapped every frame. The CPU only sends a handful of numbers: time, the ball and the lifetime.' }], () => {});
    },
  });
})();

// ---------------------------------------------------------------- async compute and memory bandwidth
(() => {
  const { U, define } = window.Demo;
  const { C } = U;

  // ---------- async compute: two queues sharing one GPU's units ----------
  // Each pass has a cost in ms when it runs alone and the share of three units it keeps busy then:
  // [math (ALU), memory bandwidth, geometry front end]. When two passes overlap, graphics keeps
  // priority (as on AMD GCN and RDNA) and compute gets whatever is left of the tightest unit.
  const UNITS = [['math', C.info], ['memory', C.violet], ['geometry', C.accent]];
  const GFX = [
    { name: 'Shadow maps', ms: 3, d: [0.25, 0.35, 0.85] },
    { name: 'G-buffer', ms: 4, d: [0.3, 0.85, 0.45] },
    { name: 'Lighting', ms: 3.5, d: [0.8, 0.5, 0], needs: true },
    { name: 'Post', ms: 2, d: [0.55, 0.7, 0] },
  ];
  const JOBS = {
    'Light culling (math-heavy)': { name: 'Light culling', ms: 2.5, d: [0.85, 0.2, 0] },
    'SSAO (memory-heavy)': { name: 'SSAO', ms: 2.5, d: [0.35, 0.85, 0] },
  };
  function asyncSim(job, start, async, tax) {
    const dt = 0.02, seg = { g: [], c: [], use: [] };
    let t = 0, gi = 0, gLeft = GFX[0].ms, cLeft = job.ms, cStarted = false;
    let curG = null, curC = null;
    const open = (list, name, at) => { const s = { name, a: at, b: at }; list.push(s); return s; };
    for (let guard = 0; guard < 5000 && (gi < GFX.length || cLeft > 1e-6); guard++) {
      if (!cStarted && (async ? gi >= start : GFX[gi] && GFX[gi].needs)) cStarted = true;
      const g = gi < GFX.length ? GFX[gi] : null;
      const blocked = g && g.needs && cLeft > 1e-6;
      const runC = cStarted && cLeft > 1e-6;
      const runG = g && !blocked && (async || !runC);
      let rg = runG ? 1 : 0, rc = 0;
      if (runC) {
        if (runG) { rg = 1 / (1 + tax); rc = Math.min(1, ...job.d.map((x, k) => (x > 0 ? Math.max(0, 1 - g.d[k] * rg) / x : 1))) / (1 + tax); }
        else rc = 1;
      }
      const use = UNITS.map((_, k) => (runG ? g.d[k] * rg : 0) + (runC ? job.d[k] * rc : 0));
      seg.use.push(use);
      if (runG) { if (!curG || curG.name !== g.name) curG = open(seg.g, g.name, t); curG.b = t + dt; gLeft -= rg * dt; if (gLeft <= 1e-6) { gi++; gLeft = gi < GFX.length ? GFX[gi].ms : 0; curG = null; } }
      else if (g && blocked) { if (!curG || curG.name !== 'wait') curG = open(seg.g, 'wait', t); curG.b = t + dt; }
      if (runC) { if (!curC) curC = open(seg.c, job.name, t); curC.b = t + dt; cLeft -= rc * dt; }
      t += dt;
    }
    return { ...seg, total: t, dt };
  }
  define('async-compute', {
    h: 380,
    fidelity: 'model',
    modelNote: 'A throughput model, not a GPU: each pass has a fixed cost and a share of math, memory and geometry units, overlapping passes split the tightest unit with graphics first, and the async tax slows both while they overlap. Real overlap depends on the chip, the driver and the cache.',
    hint: 'One frame of a deferred renderer: shadow maps, G-buffer, lighting and post on the graphics queue, plus one compute job that lighting needs. Top: one queue, so the compute job runs alone just before lighting. Bottom: the job runs on a second, async queue starting at the pass you pick, and the colored strips show how busy each unit is (red means full). Light culling is math-heavy and hides almost for free under the geometry-bound shadow pass. SSAO is memory-heavy: pair it with the G-buffer, which is memory-bound too, and both fight over the same unit, so the frame barely gets faster and the tax can make it slower. The pairing is the whole trick.',
    params: [
      { k: 'job', label: 'Compute job', type: 'select', options: Object.keys(JOBS), v: 'Light culling (math-heavy)' },
      { k: 'start', label: 'Overlap it with', type: 'select', options: ['Shadow maps', 'G-buffer'], v: 'Shadow maps' },
      { k: 'tax', label: 'Async tax (cache and scheduling contention)', min: 0, max: 30, step: 1, v: 8, unit: ' %' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const job = JOBS[P.job], start = P.start === 'Shadow maps' ? 0 : 1;
      const one = asyncSim(job, start, false, 0), two = asyncSim(job, start, true, P.tax / 100);
      const saved = one.total - two.total;
      const span = 16, play = (S.t * 4) % (span + 2);
      U.lanes(ctx, H, [
        { label: 'one queue: compute waits its turn', good: null, verdict: `${one.total.toFixed(1)} ms per frame`, caption: 'The compute job runs alone, so for 2.5 ms the units the graphics passes were using sit idle and the ones it uses are the only ones busy.' },
        { label: `async: ${job.name} beside ${P.start}`, good: saved > 0.3, verdict: `${two.total.toFixed(1)} ms · ${saved >= 0 ? 'saves' : 'costs'} ${Math.abs(saved).toFixed(1)} ms`,
          caption: saved > 0.3 ? 'The two jobs want different units, so the compute job fills gaps the graphics pass left. Fences make lighting wait until it is done.' : 'Both jobs want the same unit. Compute only gets the leftovers, finishes late, and lighting waits for it.' },
      ], (c, w, h, i) => {
        const r = i ? two : one, x0 = 104, x1 = w - 14, X = (ms) => x0 + ms / span * (x1 - x0);
        const rows = [['graphics', 36], ['compute', 60]];
        rows.forEach(([n, y]) => { U.text(c, n, 12, y + 13, C.mute, 11); c.fillStyle = C.bg2; c.fillRect(x0, y, x1 - x0, 18); });
        const col = (n) => (n === 'wait' ? C.grid : n === job.name ? C.pink : [C.blue, C.teal, C.yellow, C.good][GFX.findIndex((g) => g.name === n)]);
        for (const [list, y] of [[r.g, 36], [r.c, 60]]) for (const s of list) {
          const a = X(s.a), b = X(s.b); c.fillStyle = col(s.name); c.fillRect(a, y, Math.max(1, b - a - 1), 18);
          if (s.name === 'wait') { c.strokeStyle = C.bad; c.setLineDash([3, 3]); c.strokeRect(a + 0.5, y + 0.5, b - a - 1, 17); c.setLineDash([]); }
          const label = s.name === 'wait' ? 'idle' : s.name;
          if (b - a > 42) U.text(c, label, (a + b) / 2, y + 13, s.name === 'wait' ? C.bad : C.bg, 10, 'center');
        }
        UNITS.forEach(([n, hue], k) => {
          const y = 88 + k * 17; U.text(c, n, 12, y + 11, C.mute, 10); c.fillStyle = C.bg2; c.fillRect(x0, y, x1 - x0, 14);
          r.use.forEach((u, j) => { const v = Math.min(1, u[k]); if (v <= 0) return; c.fillStyle = u[k] > 0.985 ? C.bad : hue; c.globalAlpha = 0.25 + 0.75 * v; c.fillRect(X(j * r.dt), y + 14 - 14 * v, Math.max(1, (x1 - x0) / span * r.dt + 0.5), 14 * v); });
          c.globalAlpha = 1;
        });
        c.fillStyle = C.ink; c.fillRect(X(r.total), 30, 2, 116);
        U.text(c, `${r.total.toFixed(1)} ms`, X(r.total) + 4, 156, C.ink, 10);
        if (play < r.total) { c.fillStyle = 'rgba(243,239,224,0.35)'; c.fillRect(X(play), 32, 1, 114); }
      });
    },
  });

  // ---------- memory bandwidth: count the bytes a frame moves ----------
  const RES = { '1080p': [1920, 1080], '1440p': [2560, 1440], '4K': [3840, 2160] };
  const GB = {
    'Lean: 3 × RGBA8 + depth (16 B/px)': 16,
    'Fat: 4 × RGBA16F + depth (36 B/px)': 36,
    'Visibility buffer: IDs + depth (8 B/px)': 8,
  };
  const BUS = { '~450 GB/s (mid-range desktop GPU)': 450, '~90 GB/s (handheld APU)': 90, '~50 GB/s (phone)': 50 };
  function bwPasses(P) {
    const [w, h] = RES[P.res], px = w * h, g = GB[P.gbuf], hdr = P.hdr.startsWith('RGBA16F') ? 8 : 4, vis = g === 8;
    const L = [
      { name: 'G-buffer', b: px * g * P.over, hue: C.blue },
      { name: vis ? 'Material resolve + lighting' : 'Lighting', b: px * (g + hdr) + (vis ? px * 24 : 0), hue: C.teal },
    ];
    for (let i = 0; i < P.post; i++) L.push({ name: `Post ${i + 1}`, b: px * hdr * 2, hue: [C.yellow, C.accent, C.pink, C.violet][i % 4] });
    L.push({ name: 'To screen', b: px * (hdr + 4), hue: C.good });
    return { L, px, g, hdr, total: L.reduce((a, p) => a + p.b, 0) };
  }
  define('memory-bandwidth', {
    h: 320,
    fidelity: 'model',
    modelNote: 'Arithmetic, not a measurement: every full-screen read and write is counted once at its format size, with no cache hits, no tile memory and no framebuffer compression. Real GPUs move less thanks to caches and delta color compression, and the visibility buffer resolve here assumes 24 bytes of material data per pixel.',
    hint: 'Every full-screen pass reads some targets and writes others, and every byte crosses the memory bus. Top: the bytes one frame moves, pass by pass. Bottom: how much of a 60 fps frame the bus needs just to carry them, before a single shader instruction. Switch to 4K, a fat G-buffer and a handheld: the bus alone eats a large share of the frame. Then try a leaner G-buffer, R11G11B10F instead of RGBA16F, or fewer post passes, and watch the bar shrink. The visibility buffer writes 8 bytes per pixel instead of 16 to 36, which is why Nanite-style renderers use it.',
    params: [
      { k: 'res', label: 'Resolution', type: 'select', options: Object.keys(RES), v: '1440p' },
      { k: 'gbuf', label: 'G-buffer layout', type: 'select', options: Object.keys(GB), v: 'Fat: 4 × RGBA16F + depth (36 B/px)' },
      { k: 'hdr', label: 'HDR color format', type: 'select', options: ['RGBA16F (8 B/px)', 'R11G11B10F (4 B/px)'], v: 'RGBA16F (8 B/px)' },
      { k: 'post', label: 'Full-screen post passes', min: 1, max: 10, step: 1, v: 6 },
      { k: 'over', label: 'G-buffer overdraw', min: 1, max: 3, step: 0.1, v: 1.4, unit: '×' },
      { k: 'bus', label: 'Memory bandwidth', type: 'select', options: Object.keys(BUS), v: '~90 GB/s (handheld APU)' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const R = bwPasses(P), bus = BUS[P.bus], ms = R.total / (bus * 1e9) * 1000, share = ms / 16.67;
      const MB = (b) => (b / 1e6).toFixed(0);
      U.lanes(ctx, H, [
        { label: 'bytes moved per frame', good: null, verdict: `${MB(R.total)} MB · ${(R.total * 60 / 1e9).toFixed(1)} GB/s at 60 fps`,
          caption: `${(R.px / 1e6).toFixed(1)} million pixels × ${R.g} bytes of G-buffer, plus every read and write of the ${R.hdr}-byte HDR target.` },
        { label: `memory bus at ${bus} GB/s`, good: share < 0.25, verdict: `${ms.toFixed(1)} ms of 16.7 · ${(share * 100).toFixed(0)}% of the frame`,
          caption: share < 0.25 ? 'The bus has room; shader math or geometry is more likely the limit.' : 'Moving bytes alone takes a big share of the frame. Shrink formats and merge passes before optimizing shader math.' },
      ], (c, w, h, i) => {
        const x0 = 14, x1 = w - 14;
        if (i === 0) {
          let x = x0; const sc = (x1 - x0) / Math.max(R.total, 1);
          const lit = Math.floor((S.t * 2.5) % R.L.length);
          R.L.forEach((p, k) => { const pw = p.b * sc; c.fillStyle = p.hue; c.globalAlpha = k === lit ? 1 : 0.7; c.fillRect(x, 46, Math.max(1, pw - 2), 34); c.globalAlpha = 1;
            if (pw > 46) { U.text(c, U.phone ? p.name.replace('Post ', 'P') : p.name, x + 4, 96, C.ink, 10); U.text(c, U.phone ? `${MB(p.b)}` : `${MB(p.b)} MB`, x + 4, 110, C.mute, 10); }
            x += pw; });
          return;
        }
        const scale = (x1 - x0) / 16.67, y = 46;
        c.fillStyle = C.bg2; c.fillRect(x0, y, x1 - x0, 34);
        let x = x0; for (const p of R.L) { const pw = Math.min(p.b / (bus * 1e9) * 1000 * scale, x1 - x); if (pw <= 0) break; c.fillStyle = p.hue; c.fillRect(x, y, Math.max(1, pw - 1), 34); x += pw; }
        const sweep = x0 + ((S.t * 0.6) % 1) * (x1 - x0); c.fillStyle = 'rgba(243,239,224,0.4)'; c.fillRect(sweep, y - 4, 1, 42);
        for (let m = 0; m <= 16; m += 4) { U.text(c, `${m} ms`, x0 + m * scale, y + 52, C.mute, 10, m ? 'center' : 'left'); c.fillStyle = C.line; c.fillRect(x0 + m * scale, y + 36, 1, 4); }
        const rest = U.phone ? 'time left' : 'time left for everything else'; c.font = U.font(10.6, 500);
        if (x1 - x > c.measureText(rest).width * (U.phone ? 1.5 : 1) + 16) U.text(c, rest, x + 8, y + 22, C.mute, 10);
      });
    },
  });
})();
