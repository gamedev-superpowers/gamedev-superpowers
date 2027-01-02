// An inn sign that the player walks up to. Its star is stored in 32 x 32 pixels: as coverage, or as distance to the edge.
// needs: post
(() => {
  const { define, U, FX } = Demo, { C, clamp } = U;
  const TOP = 28, VIEW = 276, N = 32;
  const STAR = Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.17 : 0.42; return [0.5 + Math.cos(a) * r, 0.53 + Math.sin(a) * r]; });
  // The true distance to the star, in widths of the picture. Negative inside. It has a round hole in the middle.
  function far(x, y) {
    let d = 9, s = 1;
    for (let i = 0, j = 9; i < 10; j = i++) {
      const [ax, ay] = STAR[i], ex = STAR[j][0] - ax, ey = STAR[j][1] - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      const a = y >= ay, b = y < STAR[j][1], c = ex * wy > ey * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return Math.max(s * d, 0.07 - Math.hypot(x - 0.5, y - 0.53));
  }
  function store(c, spread) {
    const im = c.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v;
      if (spread) v = clamp(0.5 - (far((x + 0.5) / N, (y + 0.5) / N) * N) / (2 * spread), 0, 1);
      else { v = 0; for (let k = 0; k < 64; k++) if (far((x + ((k & 7) + 0.5) / 8) / N, (y + ((k >> 3) + 0.5) / 8) / N) < 0) v += 1 / 64; }
      im.data.set([v * 255, v * 255, v * 255, 255], (y * N + x) * 4);
    }
    c.putImageData(im, 0, 0);
  }
  const SIGN = `
uniform sampler2D stored;uniform float size,field,spread,line;
float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float texel(ivec2 p){return texelFetch(stored,clamp(p,ivec2(0),ivec2(31)),0).r;}
// What the graphics card does between four texels.
float blend(vec2 u){vec2 q=u*32.-.5,i=floor(q),f=q-i;ivec2 k=ivec2(i);return mix(mix(texel(k),texel(k+ivec2(1,0)),f.x),mix(texel(k+ivec2(0,1)),texel(k+ivec2(1,1)),f.x),f.y);}
float box2(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  vec2 px=vec2(uv.x-.5,.5-uv.y)*res;float s=size*res.y;       // size of the board on the screen
  vec2 p=px/s;float a=1./s;                                   // board units, and one pixel in them
  // evening street behind it, out of focus
  vec2 w=px/res.y+vec2(.0,.02)*size;
  vec3 c=mix(vec3(.16,.13,.27),vec3(.80,.43,.36),smoothstep(-.55,.45,w.y));
  for(int i=0;i<7;i++){float k=float(i),h=.02+.22*hash(vec2(k,3.));c=mix(c,vec3(.17,.11,.22)*(1.+.3*hash(vec2(k,1.))),smoothstep(.02,-.02,box2(w-vec2(-.72+.24*k,.5),vec2(.115,h+.18),.01)));
    vec2 q=w-vec2(-.72+.24*k+.03,.36-.05*hash(vec2(k,8.)));c+=vec3(1.,.66,.25)*.75*smoothstep(.034,.012,length(q));}
  // iron arm and chains
  float iron=min(box2(p-vec2(.1,-.80),vec2(.95,.035),.02),box2(p-vec2(1.02,-.2),vec2(.05,1.6),.01));
  for(int i=0;i<2;i++){float x=i==0?-.34:.34;vec2 q=vec2(p.x-x,mod(p.y+.78,.085)-.0425);if(p.y<-.50&&p.y>-.79)iron=min(iron,abs(length(q*vec2(1.5,1.))-.036)-.010);}
  c=mix(c,vec3(.075,.07,.10)+.10*smoothstep(.0,-.03,p.y+.80),smoothstep(a,-a,iron));
  // wooden board
  float board=box2(p,vec2(.52),.07),inner=box2(p,vec2(.445),.03);
  vec2 g=p;float plank=floor(g.y*4.5+.5),grain=n2(vec2(g.x*3.+plank*7.,g.y*64.))*.6+n2(vec2(g.x*9.,g.y*150.))*.4;
  vec3 wood=mix(vec3(.30,.155,.085),vec3(.50,.28,.15),grain),paint=vec3(.085,.235,.27)*(.82+.30*grain);
  float gap=smoothstep(.012,.004,.5-abs(fract(g.y*4.5+.5)-.5));paint*=1.-.55*gap;
  vec3 b=mix(wood,paint,smoothstep(a,-a,inner));
  b*=1.-.5*smoothstep(-.02,.0,board);b+=.10*smoothstep(.02,.0,abs(inner))*step(p.y,0.);
  // the star
  vec2 u=p/.86+.5;
  if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){
    float v=blend(u),on;vec3 gold=mix(vec3(.96,.71,.25),vec3(.98,.86,.52),smoothstep(.7,.2,u.y))*(.88+.18*grain);
    if(field>.5){
      float d=(.5-v)*2.*spread/32.*.86;                       // back to board units
      on=clamp(.5-d/a,0.,1.);
      if(line>0.)b=mix(b,vec3(.96,.93,.84),clamp(.5-(d-line)/a,0.,1.)*clamp(.5+(d-line*.45)/a,0.,1.));
    }else on=v;
    b=mix(b,gold,on);
  }
  c=mix(c,b,smoothstep(a,-a,board));
  o=vec4(c*(1.-.25*dot(uv-.5,uv-.5)),1.);
}`;
  define('signed-distance-fields', {
    h: TOP + VIEW + 28, fidelity: 'live-gpu', tip: 'Drag up and down to walk to the sign and back',
    hint: 'Both stars are stored in 32 by 32 pixels, shown in the corner. Walk up to the sign. The stored shape turns to fog, and the stored distance keeps its edge. Its tips get a little round.',
    params: [{ k: 'zoom', label: 'How close you stand', min: 0, max: 1, step: 0.01, v: 0.5 }, { k: 'walk', label: 'Walk up and back', type: 'bool', v: true }, { k: 'spread', label: 'Reach of the stored distance', min: 1, max: 8, step: 0.5, v: 4, unit: ' texels' }, { k: 'line', label: 'Outline from the same picture', type: 'bool', v: false }],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) { S.t += dt; S.near = I.mouse.down ? clamp((I.mouse.y - TOP - 20) / (VIEW - 40), 0, 1) : P.walk ? 0.5 - 0.5 * Math.cos(S.t * 0.55 + 0.9) : P.zoom; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!FX.init()) return FX.none(ctx, W, H);
      const prog = FX.program('sdf-sign', SIGN), k = Math.min(2, ctx.getTransform().a || 1), size = 0.3 * 9 ** (S.near ?? P.zoom);
      const shape = FX.paint('sdf:shape', N, N, (c) => store(c, 0)), field = FX.paint(`sdf:field:${P.spread}`, N, N, (c) => store(c, P.spread)), times = (size * VIEW * 0.86) / N;
      const small = (S.small ||= {}), peek = (i) => { const key = i ? `f${P.spread}` : 's'; return small[key] ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = N; store(cv.getContext('2d'), i ? P.spread : 0); return cv; })(); };
      U.pair(ctx, H, [
        { label: 'The shape is stored', good: false, verdict: times > 1.5 ? `fog ${Math.round(times)} px wide at the edge` : 'looks fine from here', verdictGood: times <= 1.5, caption: 'Each texel knows how much of it the star covers. Between two texels there is only a blend.' },
        { label: 'The distance to the edge is stored', good: true, verdict: 'edge 1 px wide at any size', caption: P.line ? 'The outline is the same stored distance, read a little farther out.' : 'The edge is where the distance is zero, and the shader finds that line in every pixel.' },
      ], (c, w, top, base, i) => {
        FX.pass(prog, { stored: i ? field : shape, size, field: i, spread: P.spread, line: P.line ? 0.045 : 0 }, null, w * k, VIEW * k); FX.copy(c, w * k, VIEW * k, 0, top, w, VIEW);
        c.fillStyle = C.bg; c.fillRect(8, top + VIEW - 84, 76, 76); c.imageSmoothingEnabled = false; c.drawImage(peek(i), 10, top + VIEW - 82, 72, 72);
      });
    },
  });
})();
