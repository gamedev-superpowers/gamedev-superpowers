// A sprayed wall under two lamps, with the math done on the stored numbers and on the light they stand for.
// needs: post
(() => {
  const { define, U, FX } = Demo, { C } = U;
  const TOP = 28, VIEW = 232, BAND = 56;
  const WALL = `
uniform float linear,power,gap,soft,strip;
vec3 dec(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float star(vec2 p,float r){const float an=.628319,en=3.141593/3.2;vec2 a=vec2(cos(an),sin(an)),e=vec2(cos(en),sin(en));float b=mod(atan(p.x,p.y),2.*an)-an;p=length(p)*vec2(cos(b),abs(sin(b)));p-=r*a;p+=e*clamp(-dot(p,e),0.,r*a.y/e.y);return length(p)*sign(p.x);}
// The only difference between the two halves: are the colors decoded before they are mixed and lit?
vec3 in1(vec3 c){return linear>.5?dec(c):c;}
vec3 out1(vec3 c){return linear>.5?enc(c):clamp(c,0.,1.);}
void main(){
  vec2 p=vec2((uv.x-.5)*res.x/res.y,uv.y-.5);
  vec3 green=vec3(.22,.74,.42),red=vec3(.95,.18,.16);
  if(strip>.5){o=vec4(out1(mix(in1(red),in1(green),clamp((uv.x-.04)/.92,0.,1.))),1.);return;}
  // wall: bricks under green paint
  vec2 b=p*vec2(7.,15.);float row=floor(b.y);b.x+=mod(row,2.)*.5;vec2 f=fract(b);float mortar=min(min(f.x,1.-f.x)*2.1,min(f.y,1.-f.y));
  float shade1=mix(.66,1.,smoothstep(.04,.13,mortar))*(.90+.14*hash(floor(b)))*(.95+.08*n2(p*60.));
  vec3 c=in1(green)*shade1;
  // red spray: how much of the paint covers each spot
  float d=star(p-vec2(0.,-.03),.30),fog=n2(p*9.)*.5+n2(p*23.)*.3+n2(p*70.)*.2;
  float cover=1.-smoothstep(-soft*.35,soft,d+(fog-.5)*soft*.9);
  for(int i=0;i<4;i++){float k=float(i),x=-.17+.12*k+.03*sin(k*7.),len=.10+.07*fract(k*.37);cover=max(cover,smoothstep(.007,.003,abs(p.x-x))*step(p.y,-.18)*step(-.24-len,p.y)*.9);}
  c=mix(c,in1(red)*shade1,cover);
  // two lamps, added together
  float a=max(0.,1.-length((p-vec2(-gap,.06))*vec2(1.,1.1))/.9),e=max(0.,1.-length((p-vec2(gap,.06))*vec2(1.,1.1))/.9);
  vec3 light=vec3(1.,.93,.82)*a*a*power*1.25+vec3(.86,.93,1.)*e*e*power*1.25+.09;
  o=vec4(out1(c*light),1.);
}`;
  define('gamma-linear', {
    h: TOP + VIEW + BAND + 28, fidelity: 'live-gpu', tip: 'Drag sideways to pull the lamps apart',
    hint: 'Both walls get the same paint and the same two lamps. Look at the rim of the red spray and at the place where the lamps meet. On the left the rim is a dirty brown and the light falls off too fast.',
    params: [{ k: 'power', label: 'Strength of the lamps', min: 0.4, max: 2, step: 0.05, v: 1.1 }, { k: 'sep', label: 'Distance between the lamps', min: 0, max: 0.6, step: 0.02, v: 0.34 }, { k: 'soft', label: 'Softness of the spray', min: 0.01, max: 0.2, step: 0.01, v: 0.12 }],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) { S.t += dt; S.gap = I.mouse.down ? Math.min(0.6, Math.abs((I.mouse.x % 320) - 160) / 270) : P.sep + 0.1 * Math.sin(S.t * 0.7); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!FX.init()) return FX.none(ctx, W, H);
      const prog = FX.program('gamma-wall', WALL), k = Math.min(2, ctx.getTransform().a || 1), gap = S.gap ?? P.sep;
      U.pair(ctx, H, [
        { label: 'Math on the stored numbers', good: false, verdict: 'half of 0 and 1 gives 21% of the light', caption: 'The stored numbers follow a curve made for the eye. Half of the number is much less than half of the light.' },
        { label: 'Math on the light', good: true, verdict: 'half of 0 and 1 gives 50% of the light', caption: 'Decode the colors first, mix and light them, and encode the result once for the screen.' },
      ], (c, w, top, base, i) => {
        const put = (strip, y, h) => { FX.pass(prog, { linear: i, power: P.power, gap, soft: P.soft, strip }, null, w * k, h * k); FX.copy(c, w * k, h * k, 0, y, w, h); };
        put(0, top, VIEW); put(1, top + VIEW + 26, BAND - 26);
        c.fillStyle = C.bg; c.fillRect(0, top + VIEW, w, 26); U.text(c, 'the rim of the spray, stretched out', 12, top + VIEW + 17, C.mute, 11);
      });
    },
  });
})();
