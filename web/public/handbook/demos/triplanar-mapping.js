// A rock arch with its picture laid on from above, and laid on from three sides.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo;
  const TOP = 28, VIEW = 272;
  const arch = Sculpt.make('arch', {
    eye: [0, 0.75, 5.0], at: [0, 0.32, 0], zoom: 2.75,
    // pose.x turns the rock, and the texture with it.
    scene: `
vec3 own(vec3 p){p.xz=rot(pose.x)*p.xz;return p;}
vec2 scene(vec3 w){
  vec3 p=own(w);
  float n=fbm(p*1.7)-.5,d;
  d=box(p-vec3(-.95,.1,0),vec3(.48,.95,.55),.25);
  d=sm(d,box(p-vec3(1.0,-.05,.05),vec3(.42,.85,.6),.25),.2);
  d=sm(d,box(p-vec3(.05,.98,0),vec3(1.35,.30,.52),.24),.25);
  d=sm(d,ball(p-vec3(-1.25,-.45,.25),.5),.25);
  d-=.34*n;
  d=max(d,-(length((p-vec3(.05,.0,0)).xy*vec2(1.25,.82))-.62-.2*n));
  float ground=p.y+.62-.10*fbm(p*vec3(1.2,0.,1.2)+3.)-.05*n;
  float edge=length(p.xz*vec2(.9,1.))-1.95-.3*n;
  ground=sx(ground,edge,.14);ground=max(ground,-(p.y+1.05-.35*n));
  float r=sm(d,ground,.14);
  vec3 h=p-vec3(.08,-.52,.34);                                                  // somebody for scale
  float who=rod(h,vec3(0,.05,0),vec3(0,.2,0),.055,.045);who=sm(who,ball(h-vec3(0,.315,0),.062),.01);
  who=min(who,max(ball(h-vec3(0,.33,-.005),.074),.315-h.y));
  return both(vec2(r*.72,0.),vec2(who,1.+step(.335,h.y)));
}`,
    shade: `
uniform float three,sharp,axis,check;
// Layered rock with moss, as one flat picture that repeats.
vec3 picture(vec2 u){
  if(check>.5){vec2 c=floor(u*3.);return mix(vec3(.08,.10,.13),vec3(.62,.60,.54),mod(c.x+c.y,2.));}
  float k=fbm(vec3(u*3.,2.)),y=u.y*3.2+.5*k;
  float layer=vn(vec3(floor(y)*3.7,1.,1.)),crack=smoothstep(.10,.0,abs(fract(y)-.5)-.40+.1*k);
  vec2 brick=vec2(u.x*1.7+floor(y)*.37+.4*k,y);float side=smoothstep(.05,.0,abs(fract(brick.x)-.5)-.46);
  vec3 c=mix(vec3(.20,.085,.05),vec3(.52,.27,.14),layer*.65+.5*k-.1);
  c*=mix(.35,1.,crack)*mix(1.,.55,side);c*=.75+.5*vn(vec3(u*38.,4.));
  return mix(c,vec3(.72,.46,.27),.35*smoothstep(.62,.72,vn(vec3(u*7.,8.))));
}
float covered(vec3 p,vec3 l){float r=1.,t=.06;for(int i=0;i<22;i++){float h=scene(p+l*t).x;r=min(r,7.*h/t);t+=clamp(h,.04,.3);if(r<.01||t>4.)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
vec3 shade(vec3 w,vec3 n,float m,float ao,vec3 v){
  vec3 p=own(w),q=n;q.xz=rot(pose.x)*q.xz;
  vec3 l=normalize(vec3(-.75,.85,.62)),base;
  if(m>.5)base=m<1.5?vec3(.55,.06,.05):vec3(.75,.55,.25);
  else if(three<.5)base=picture(p.xz);
  else{
    vec3 k=pow(abs(q),vec3(sharp));k/=k.x+k.y+k.z;
    if(axis>.5)base=k.x*vec3(.85,.10,.12)+k.y*vec3(.12,.60,.20)+k.z*vec3(.10,.30,.85);
    else base=picture(p.zy)*k.x+picture(p.xz)*k.y+picture(p.xy)*k.z;
  }
  if(m<.5&&axis*three<.5&&check<.5)base=mix(base,vec3(.19,.25,.05)*(.6+.8*fbm(p*9.)),smoothstep(.80,.93,n.y+.25*(fbm(p*5.)-.5))*.85);
  float s=covered(w+n*.02,l);
  vec3 sky=mix(vec3(.22,.13,.10),vec3(.28,.42,.62),n.y*.5+.5);
  return base*(vec3(1.,.82,.6)*1.5*max(dot(n,l),0.)*s+sky*.75*ao);
}`,
    back: `
vec3 back(vec2 q,vec3 d){
  vec3 c=mix(vec3(.95,.62,.38),vec3(.16,.38,.60),smoothstep(-.35,1.1,q.y));
  c+=vec3(.6,.35,.15)*exp(-dot(q-vec2(-.9,.2),q-vec2(-.9,.2))*2.);
  float a=.02+.28*fbm(vec3(q.x*1.5,3.,1.))-.25,b=-.28+.3*fbm(vec3(q.x*2.3,7.,1.))-.1;
  c=mix(c,vec3(.52,.36,.34),smoothstep(.01,-.01,q.y-a));c=mix(c,vec3(.33,.21,.23),smoothstep(.01,-.01,q.y-b));
  return mix(c,vec3(.55,.34,.27),smoothstep(-.35,-1.1,q.y)*.7);
}`,
  });
  define('triplanar-mapping', {
    h: TOP + VIEW + 28, fidelity: 'live-gpu', tip: 'Drag sideways to turn the rock',
    hint: 'The picture is the same on both sides. Look at the steep walls and inside the arch: laid on from above only, it is pulled into long streaks. Then show the directions and see which of the three pictures each wall takes.',
    params: [{ k: 'sharp', label: 'Sharpness of the blend', min: 1, max: 12, step: 1, v: 5 }, { k: 'axis', label: 'Show the three directions', type: 'bool', v: false }, { k: 'check', label: 'Checkerboard picture', type: 'bool', v: false }],
    init: () => ({ t: 0, yaw: 0.35 }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      if (m.down) { if (S.from != null) S.yaw += (m.x - S.from) * 0.012; S.from = m.x; S.rest = 2; return; }
      S.from = null; S.rest = Math.max(0, (S.rest || 0) - dt);
      if (!S.rest) { S.turn = (S.turn || 0) + dt; S.yaw += (0.35 + 0.55 * Math.sin(S.turn * 0.45) - S.yaw) * Math.min(1, dt * 1.5); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const pose = [Math.round(S.yaw * 400) / 400, 0, 0, 0];
      U.pair(ctx, H, [
        { label: 'Laid on from above', good: false, verdict: '1 read · streaks on the walls', caption: 'On a steep wall a few pixels of the picture have to cover many meters.' },
        { label: P.axis ? 'Which picture each wall takes' : 'Laid on from three sides', good: true, verdict: P.axis ? 'red: side · green: above · blue: front' : '3 reads · no streaks', caption: 'Each spot takes the picture from the side it faces, and a mix where it faces between two.' },
      ], (c, w, top, base, i) => arch.draw(c, 0, top, w, VIEW, { three: i, sharp: P.sharp, axis: +P.axis, check: +P.check }, pose));
    },
  });
})();
