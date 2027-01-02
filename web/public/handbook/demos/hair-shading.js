// A ponytail shaded with the white band alone, next to the same hair with the light that went through each strand.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo, { C, clamp } = U;
  const TOP = 28, VIEW = 262, FIBER = 84;
  const head = Sculpt.make('ponytail', {
    eye: [-2.75, 0.42, -3.3], at: [-0.02, -0.16, -0.28], zoom: 3.35,
    scene: `
const vec3 TIE=vec3(0.,.5,-.6);
vec3 dir;float along,round1;
// The ponytail: a chain of cones. Remembers the direction of the strands where it was asked last.
float tail(vec3 p){
  vec3 a[6];a[0]=TIE;a[1]=vec3(.0,.58,-.84);a[2]=vec3(-.02,.36,-1.1);a[3]=vec3(-.05,-.08,-1.18);a[4]=vec3(.02,-.55,-1.06);a[5]=vec3(-.06,-1.02,-1.12);
  float r[6];r[0]=.1;r[1]=.17;r[2]=.225;r[3]=.24;r[4]=.19;r[5]=.02;
  float d=9.,w=0.;vec3 s=vec3(0.);along=0.;
  for(int i=0;i<5;i++){vec3 k=a[i+1]-a[i],q=p-a[i];float L=dot(k,k),h=clamp(dot(q,k)/L,0.,1.);float e=length(q-k*h)-mix(r[i],r[i+1],h);
    float u=exp(-e*26.);s+=normalize(k)*u;w+=u;along+=u*(float(i)+h);d=sm(d,e,.07);}
  dir=normalize(s);along/=w;return d;
}
float cap(vec3 p){return egg(p-vec3(0,.12,-.04),vec3(.565,.66,.67));}
float wave(vec3 p,float n){return sin(atan(p.x-TIE.x,p.y-TIE.y)*n);}
vec2 scene(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float skin=sm(egg(p-vec3(0,.08,0),vec3(.51,.62,.6)),egg(p-vec3(0,-.3,.2),vec3(.36,.36,.38)),.18);
  skin=sm(skin,rod(p,vec3(0,-.3,-.12),vec3(0,-.95,-.16),.24,.25),.1);
  skin=sm(skin,rod(p,vec3(0,.05,.56),vec3(0,-.13,.68),.05,.07),.08);
  vec3 e=q-vec3(.52,-.06,-.02);e.xz=rot(-.35)*e.xz;
  float ear=egg(e,vec3(.055,.165,.105));ear=sx(ear,-egg(e-vec3(.05,.02,.02),vec3(.045,.1,.06)),.03);
  skin=sm(skin,ear,.03);
  float hair=max(cap(p)-.0035*(wave(p,31.)+.7*wave(p,53.))*smoothstep(.1,.35,length(p-TIE)),-(-p.z*.92+p.y*.72+.12+.2*smoothstep(.2,.0,abs(p.y+.02))*step(0.,p.z)));
  hair=max(hair,-(p.y+.42));
  float knot=ball(p-vec3(0,.49,-.59),.13);hair=sm(hair,knot,.12);
  float t=tail(p);float a=atan(p.x+.02,p.z+1.05);
  t-=.012*sin(a*15.+along*.7)*smoothstep(.0,.6,along)+.007*sin(a*37.+along*1.4);
  float band=ring((p-vec3(0,.545,-.715)).xzy*vec3(1.,1.,1.),.125,.038);
  float coat=sm(egg(p-vec3(0,-1.5,-.1),vec3(1.05,.62,.55)),max(tube(p-vec3(0,-.85,-.14),.36+.1*(p.y+.9),.17,.05),-tube(p-vec3(0,-.8,-.14),.29,.4,.02)),.1);
  vec2 r=vec2(skin,0.);r=both(r,vec2(hair*.8,1.));r=both(r,vec2(t*.8,2.));r=both(r,vec2(band,3.));return both(r,vec2(coat,4.));
}`,
    shade: `
uniform vec3 lamp,pigment;uniform float through,only;
float bell(float x,float b){return exp(-.5*x*x/(b*b))/(2.5066*b);}
float covered(vec3 p,vec3 l){float r=1.,t=.07;for(int i=0;i<18;i++){float h=scene(p+l*t).x;r=min(r,6.*h/t);t+=clamp(h,.04,.25);if(r<.01||t>2.5)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
// Karis, "Physically Based Hair Shading in Unreal" (2016), after Marschner et al. (2003).
vec3 strand(vec3 t,vec3 n,vec3 v,vec3 l,float rough,float lift,float s){
  float vl=dot(v,l),sl=clamp(dot(t,l),-1.,1.),sv=clamp(dot(t,v),-1.,1.),cd=cos(.5*abs(asin(sv)-asin(sl)));
  vec3 lp=l-sl*t,vp=v-sv*t;float cp=dot(lp,vp)*inversesqrt(dot(lp,lp)*dot(vp,vp)+1e-4),ch=sqrt(clamp(.5+.5*cp,0.,1.));
  float b=rough*rough,x=sl+sv;vec3 sum=vec3(0.);
  if(only<1.5)sum+=vec3(bell(x+2.*lift,b)*.25*ch*(.046+.954*pow(1.-sqrt(clamp(.5+.5*vl,0.,1.)),5.))*s*1.5);
  if(through>.5&&(only<.5||only>1.5&&only<2.5)){
    vec3 c=exp(-pigment*.8*2./max(cd,.3));
    sum+=c*bell(x-4.*lift,b*2.)*exp(17.*cp-16.78)*pow(1.-.046,2.)*.27;
  }
  if(through>.5&&(only<.5||only>2.5)){
    vec3 c=exp(-pigment*.5/max(cd,.3));sum+=c*bell(x-lift,b*.5+.05)*exp(-3.65*cp-3.98)*3.;
  }
  return sum;
}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  vec3 l=normalize(lamp-p),key=vec3(1.,.94,.85)*3.,sky=mix(vec3(.05,.05,.07),vec3(.16,.19,.24),n.y*.5+.5),rim=normalize(vec3(.9,.55,.35));
  float s=covered(p+n*.02,l);
  if(m>.5&&m<2.5){
    vec3 t;float id;
    if(m<1.5){vec3 w=TIE+vec3(0,.02,-.02)-p;t=normalize(w-n*dot(w,n));id=atan(p.x-TIE.x,p.y-TIE.y)*26.+p.z*2.;}
    else{tail(p);t=normalize(dir-n*dot(dir,n));id=atan(p.x+.02,p.z+1.05)*17.+along*1.2;}
    float a=vn(vec3(id,along*.8,m))-.5,b1=vn(vec3(id*3.7,along*1.5,m+3.))-.5,c1=vn(vec3(id*9.,1.,m+7.))-.5;
    vec3 side=cross(t,n);n=normalize(n+side*(a*.5+b1*.45));
    t=normalize(t+n*(a*.12+b1*.14+c1*.1));
    float nl=clamp((dot(n,l)+.25)/1.25,0.,1.);
    // Light that has bounced between many strands, as one soft color.
    vec3 c=exp(-pigment*1.15)*(.72+.5*(b1+c1)+.18);
    vec3 col=c/3.14159*(nl*nl*key*s*.62+sky*ao*1.6);
    col+=strand(t,n,v,l,.31,.05,1.)*key*5.2*mix(nl,1.,.25)*mix(s,1.,.1)*(.55+.9*(b1+.5));
    col+=(through>.5?strand(t,n,v,rim,.31,.05,1.):vec3(0.))*vec3(.6,.75,1.)*.5*ao;
    return col*mix(.35,1.,ao);
  }
  vec3 base=m<.5?vec3(.55,.30,.20):m<3.5?vec3(.75,.48,.10):vec3(.035,.10,.115)*(.85+.3*fbm(p*vec3(30.,8.,30.)));
  float r=m<.5?.5:m<3.5?.3:.8;
  if(m<.5)base=mix(base,vec3(.6,.2,.13),.5*smoothstep(.1,.0,length(vec3(abs(p.x),p.yz)-vec3(.55,-.06,-.02))-.08));
  float nl=dot(n,l);vec3 w=m<.5?clamp((nl+vec3(.3,.14,.1))/vec3(1.3,1.14,1.1),0.,1.):vec3(max(nl,0.));
  return base/3.14159*w*key*mix(s,1.,.08)+base*sky*ao*1.3+(lit(n,v,l,m>2.5&&m<3.5?base:vec3(0.),r,m>2.5&&m<3.5?1.:0.)*key*s+lit(n,v,rim,base,r,0.)*vec3(.5,.7,1.)*1.1)*ao;
}`,
    back: `vec3 back(vec2 q,vec3 d){float g=exp(-dot(q-vec2(.5,.15),q-vec2(.5,.15))*.9);return mix(vec3(.012,.022,.035),vec3(.07,.12,.13),g);}`,
  });
  // One strand from the side: its scales, the lamp and the three ways out.
  function fiber(ctx, y, h, P, tint) {
    const mid = y + h * 0.58, r = 13, x0 = 214, x1 = 620, R0 = 330;
    ctx.fillStyle = C.bg; ctx.fillRect(0, y, 640, h);
    U.text(ctx, 'One strand, up close', 14, y + 34, C.ink, 13); if (!U.phone) U.text(ctx, 'root on the left, tip on the right', 14, y + 52, C.mute, 10.5);
    ctx.fillStyle = tint; ctx.globalAlpha = 0.55; ctx.fillRect(x0, mid - r, x1 - x0, r * 2); ctx.globalAlpha = 1;
    ctx.strokeStyle = C.mute; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let x = x0; x < x1; x += 22) for (const s of [-1, 1]) { ctx.moveTo(x, mid + s * r); ctx.lineTo(x + 22, mid + s * (r + 3)); ctx.lineTo(x + 22, mid + s * r); }
    ctx.stroke(); ctx.lineWidth = 1;
    const on = (k) => P.show === 'All paths' || P.show === k, path = (pts, color, alpha) => { ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); const [a, b] = pts.slice(-2); U.arrow(ctx, a[0], a[1], b[0], b[1], color, 2.4); ctx.globalAlpha = 1; };
    path([[R0 - 42, y + 8], [R0, mid - r]], C.yellow, 1);
    path([[R0, mid - r], [R0 - 2 + 26, y + 6]], '#ffffff', on('White band') ? 1 : 0.15);
    path([[R0, mid - r], [R0 + 56, mid + r], [R0 + 112, mid - r], [R0 + 160, y + 8]], tint, on('Tinted band') ? 1 : 0.15);
    path([[R0, mid - r], [R0 + 56, mid + r], [R0 + 92, y + h - 3]], tint, on('Light from behind') ? 1 : 0.15);
    U.text(ctx, U.phone ? 'white' : 'bounces off: white', R0 + 32, y + 18, on('White band') ? C.ink : C.mute, 10.5, 'left');
    U.text(ctx, U.phone ? 'tinted' : 'in, back, out: tinted', R0 + 168, y + 18, on('Tinted band') ? C.ink : C.mute, 10.5);
    U.text(ctx, 'straight through', R0 + 100, y + h - 4, on('Light from behind') ? C.ink : C.mute, 10.5);
  }
  const SHOW = ['All paths', 'White band', 'Tinted band', 'Light from behind'];
  define('hair-shading', {
    h: TOP + VIEW + 28 + FIBER, fidelity: 'model',
    modelNote: 'The three paths use Brian Karis’s short version of the Marschner model. Light that bounces between many strands is one soft color here, and the strands are a pattern on a smooth shape.',
    tip: 'Drag to move the lamp around the head',
    hint: 'Left, one white stripe over painted hair. Right, a second band in the color of the hair sits beside it. Drag the lamp up and down and watch both travel. More pigment makes the second one fade.',
    params: [{ k: 'absorb', label: 'Pigment in the hair', min: 0.1, max: 2, step: 0.05, v: 0.6 }, { k: 'show', label: 'Show on the right', type: 'select', options: SHOW, v: SHOW[0] }],
    init: () => ({ t: 0, lamp: [-2, 2, -3] }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      let a = -2.5 + 0.35 * Math.sin(S.t * 0.5), e = 0.52 + 0.42 * Math.sin(S.t * 0.8);
      if (m.down) { a = -2.45 - ((m.x % 320) - 160) / 110; e = clamp((TOP + VIEW / 2 - m.y) / 105 + 0.25, -0.5, 1.45); }
      const to = [Math.sin(a) * Math.cos(e) * 4.5, Math.sin(e) * 4.5, Math.cos(a) * Math.cos(e) * 4.5], k = 1 - Math.exp(-dt * 8); S.lamp = S.lamp.map((v, i) => v + (to[i] - v) * k);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const pigment = [0.62, 2.1, 4.2].map((v) => v * P.absorb), crossed = Math.round(100 * Math.exp(-pigment[0] * 1.6));
      U.pair(ctx, H - FIBER, [
        { label: 'One white stripe', good: false, verdict: 'looks like painted plastic', caption: 'Only the light that bounces off the outside of each strand.' },
        { label: P.show === 'All paths' ? 'Light that went through too' : `Only: ${P.show.toLowerCase()}`, good: true, verdict: `${crossed}% of the red light survives the trip`, caption: 'Some light enters the strand, crosses its pigment and comes out farther along with the color of the hair.' },
      ], (c, w, top, base, i) => head.draw(c, 0, top, w, VIEW, { lamp: S.lamp, pigment, through: i, only: i ? SHOW.indexOf(P.show) : 0 }));
      const tint = `rgb(${pigment.map((v) => Math.round(255 * Math.exp(-v * 0.75) ** (1 / 2.2))).join()})`;
      fiber(ctx, H - FIBER, FIBER, P, tint);
    },
  });
})();
