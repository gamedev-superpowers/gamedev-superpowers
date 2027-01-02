// A face whose catchlights are painted on the iris, next to one whose cornea reflects the window.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo, { clamp } = U;
  const TOP = 28, VIEW = 270;
  const face = Sculpt.make('face', {
    eye: [0, 0.03, 4.6], at: [0, -0.1, 0], zoom: 4.7,
    // pose.x closes the lids.
    scene: `
const vec3 C0=vec3(.385,0.,0.);const float R=.31;
float gap(vec3 e,float s){float u=e.x/R,v=e.y/R;float up=mix(.66,-.34,pose.x)*(1.-.85*u*u)+.06*u*(1.-pose.x),lo=-.44*(1.-.8*u*u);return max(v-up,lo-v)*R*.72;}
vec2 scene(vec3 p){
  vec3 q=vec3(sqrt(p.x*p.x+.0016),p.yz),e=vec3(abs(p.x),p.yz)-C0;
  float skull=egg(p-vec3(0,.12,-.62),vec3(1.0,1.05,.8));
  float d=sm(skull,egg(q-vec3(.36,-.52,-.22),vec3(.36,.33,.36)),.25);        // cheeks
  d=sm(d,egg(p-vec3(0,-.78,-.3),vec3(.52,.42,.5)),.25);                       // jaw
  vec3 k=p;k.y-=.75*p.x*p.x;d=sm(d,egg(k-vec3(0,-.70,.1),vec3(.25,.05,.1)),.06);d=sm(d,egg(k-vec3(0,-.80,.1),vec3(.19,.055,.1)),.06); // lips
  float mouth=k.y+.745;d+=.02*exp(-mouth*mouth*3500.)*smoothstep(.32,.24,abs(p.x))*step(0.,p.z);
  d=sm(d,rod(q,vec3(.08,.34,.1),vec3(.62,.36,-.05),.13,.1),.16);               // brow ridge
  d=sm(d,rod(p,vec3(0,.18,.1),vec3(0,-.33,.26),.075,.1),.16);                 // nose
  d=sm(d,ball(p-vec3(0,-.36,.3),.105),.08);d=sm(d,egg(q-vec3(.09,-.385,.235),vec3(.07,.055,.08)),.05);
  d=sx(d,-ball(q-vec3(.065,-.435,.29),.032),.03);
  float lids=ball(e,R*1.13);
  d=sm(d,lids,.09);
  float g=gap(e,0.);
  d=sx(d,-max(g,.02-e.z),.018);
  float lash=max(abs(ball(e,R*1.16))-.018,abs(gap(e,0.)+.0)-.012);lash=max(lash,abs(e.x)-R*1.08);lash=max(lash,-(e.y-mix(.02,-.36,pose.x)*R*1.));
  vec3 b=q-vec3(.38,.49,.19);b.y+=.9*b.x*b.x-.02*b.x;b.z+=.55*b.x*b.x;
  float brow=egg(b,vec3(.3,.05-.06*b.x,.05));
  float ear=egg(vec3(q.x-1.18,q.y-.1-.4*(q.x-1.),q.z+.55),vec3(.5,.2,.08));
  d=sm(d,ear,.1);
  float fringe=sm(egg(p-vec3(-.42,.98,.0),vec3(.8,.3,.42)),egg(p-vec3(.55,1.02,-.02),vec3(.62,.3,.4)),.06)-.012*sin(p.x*34.+p.y*26.);
  vec2 r=vec2(d,0.);r=both(r,vec2(ball(e,R),1.));r=both(r,vec2(lash,2.));r=both(r,vec2(brow,3.));return both(r,vec2(fringe*.8,3.));
}`,
    shade: `
uniform vec3 gaze,light;uniform float real,bend,plane;
// The window: four panes in the direction of the light.
float window(vec3 d,float blur){
  vec3 l=normalize(light),x=normalize(cross(vec3(0,1,0),l)),y=cross(l,x);if(dot(d,l)<=0.)return 0.;
  vec2 w=vec2(dot(d,x),dot(d,y))/dot(d,l);float s=.03+blur;
  float a=smoothstep(s,-s,abs(w.x)-.36)*smoothstep(s,-s,abs(w.y)-.46);
  return a*(1.-.8*smoothstep(.06,.02,abs(w.x))*step(blur,.1))*(1.-.8*smoothstep(.06,.02,abs(w.y-.04))*step(blur,.1));
}
vec3 iris(vec2 k,vec3 toLight){
  float r=length(k)/.56,a=atan(k.y,k.x);if(r>1.)return vec3(-1.);
  float f=.55+.25*vn(vec3(a*9.,r*2.5,1.))+.3*vn(vec3(a*26.,r*4.,5.));
  vec3 c=mix(vec3(.85,.42,.04),vec3(.10,.42,.25),smoothstep(.38,.72,r+.1*vn(vec3(a*8.,2.,2.))))*f;
  c*=1.-.9*smoothstep(.8,1.,r);c*=smoothstep(.36,.42,r);return c;
}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  vec3 l=normalize(light),key=vec3(1.,.9,.78)*3.1,sky=mix(vec3(.10,.07,.12),vec3(.20,.22,.34),n.y*.5+.5),rim=normalize(vec3(-sign(light.x)*1.1,.35,-.45));
  if(m>.5&&m<1.5){
    vec3 c=vec3(sign(p.x)*C0.x,0.,0.),e=(p-c)/R,g=normalize(gaze+vec3(-sign(p.x)*.05,0.,0.));
    vec3 x=normalize(cross(vec3(0,1,0),g)),y=cross(g,x);
    vec3 white=vec3(.80,.76,.72)*mix(vec3(1.),vec3(1.,.75,.7),smoothstep(.55,1.,length(e.xy))*.6),col=white;
    vec2 k=vec2(dot(e,x),dot(e,y));bool front=dot(e,g)>0.;vec3 nc=e,spot;
    // the clear cornea stands out a little from the white
    vec3 cc=g*.44;float rc=.645,b=dot(e-cc,-v),q=b*b-dot(e-cc,e-cc)+rc*rc;
    bool over=false;vec3 hit=e;if(q>0.){hit=e-v*(-b-sqrt(q));over=dot(hit,g)>.82;if(over)nc=(hit-cc)/rc;}
    vec3 i=vec3(-1.);
    if(real>.5&&over){
      vec3 d=bend>.5?refract(-v,nc,1./1.376):-v;float t=(plane-dot(hit,g))/min(dot(d,g),-.02);vec3 on=hit+d*t;
      i=iris(vec2(dot(on,x),dot(on,y)),l);
      if(i.x>=0.)i*=.62+.8*clamp(-dot(normalize(on-g*plane+1e-4),l)*length(on-g*plane)*1.7,0.,1.);
    }else if(real<.5&&front)i=iris(k,l);
    float edge=smoothstep(.60,.50,length(k));if(i.x>=0.)col=i;else if(front)col=mix(white,white*.4,smoothstep(.66,.55,length(k)));
    float shadow=mix(.25,1.,ao);
    col=col*(key/3.14159*(max(dot(n,l),0.)*.85+.15)+sky*1.1)*shadow*shadow;
    if(real>.5){
      vec3 w=reflect(-v,nc);float f=.04+.96*pow(1.-max(dot(nc,v),0.),5.);
      col+=window(w,0.)*vec3(1.,.95,.86)*min(1.,f*38.)*smoothstep(.15,.5,ao)+f*vec3(.5,.55,.8)*(w.y*.5+.5);
    }else if(front){
      // the same window, painted at one place of the iris
      vec2 s=(k-vec2(-.17,.2))/.19;float a=smoothstep(1.06,.94,max(abs(s.x),abs(s.y)*.8))*(1.-.8*smoothstep(.2,.08,min(abs(s.x),abs(s.y))));
      col+=a*vec3(1.,.95,.86)*1.15;
    }
    return col;
  }
  if(m>1.5&&m<2.5)return vec3(.012,.006,.012);
  vec3 base;float r=.5;
  if(m>2.5){base=vec3(.20,.035,.045)*(.7+.6*vn(vec3(p.x*26.+p.y*14.,p.y*3.,1.)));r=.38;}
  else{
    vec2 a=abs(p.xy);base=vec3(.20,.37,.30);
    base=mix(base,vec3(.42,.13,.16),.7*smoothstep(.07,.02,abs(p.y+.75-.75*p.x*p.x)-.01)*smoothstep(.27,.2,a.x));
    base=mix(base,vec3(.50,.20,.20),.55*exp(-dot(vec2(a.x-.45,p.y+.36),vec2(a.x-.45,p.y+.36))*16.)+.5*exp(-length(p.xy-vec2(0.,-.36))*9.)); // cheeks and nose
    base=mix(base,vec3(.15,.15,.20),.75*smoothstep(.03,-.05,gap(vec3(a.x,p.yz)-C0,0.)-.035)*smoothstep(-.02,.1,p.y));                       // eye shadow
    {vec2 u=p.xy*17.,c=floor(u),f=fract(u)-.5;float k=h3(vec3(c,3.));base*=1.-.45*smoothstep(.17,.1,length(f-.5*(vec2(k,h3(vec3(c,9.)))-.5)))*step(.35,k)*exp(-dot(vec2(a.x-.33,p.y+.27),vec2(a.x-.33,p.y+.27))*14.);} // freckles
    base*=.94+.12*fbm(p*12.);
  }
  // Skin lets light bleed past the edge of a shadow, red the farthest.
  float nl=dot(n,l);vec3 wrap=clamp((nl+vec3(.34,.17,.14))/(1.+vec3(.34,.17,.14)),0.,1.);
  vec3 col=base/3.14159*wrap*key*mix(.35,1.,ao)+base*sky*ao;
  col+=(lit(n,v,l,vec3(0.),r,0.)*key+lit(n,v,rim,base,r,0.)*vec3(.35,.5,1.)*3.2)*ao;
  return col;
}`,
    back: `vec3 back(vec2 q,vec3 d){return mix(vec3(.035,.022,.055),vec3(.012,.01,.03),smoothstep(0.,1.5,length(q-vec2(sign(light.x)*.8,.5))));}`,
  });
  define('eye-shading', {
    h: TOP + VIEW + 28, fidelity: 'model',
    modelNote: 'One ray bends at a round cornea and lands on a flat iris. A real cornea is not a perfect sphere, and the lens behind the iris is left out. Reflections are brighter than in life so that they read at this size.',
    tip: 'The eyes look at your pointer while you press',
    hint: 'Look at the small white windows while the eyes turn. On the left they ride along with the pupil. On the right they stay where the window is.',
    params: [
      { k: 'light', label: 'Window to the left or right', min: -2, max: 2, step: 0.05, v: -0.9 },
      { k: 'bend', label: 'Bend the view at the cornea', type: 'bool', v: true },
      { k: 'depth', label: 'Depth of the iris', min: 0.6, max: 0.88, step: 0.01, v: 0.76 },
    ],
    init: () => ({ t: 0, gaze: [0, 0], blink: 2.2 }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      // Eyes jump from one thing to the next and rest in between.
      const stops = [[0, 0], [-0.5, 0.05], [0.5, 0.06], [0.28, -0.16], [-0.35, 0.16]], at = stops[Math.floor(S.t / 1.5) % stops.length];
      const to = m.down ? [clamp(((m.x % 320) - 160) / 220, -0.62, 0.62), clamp((150 - m.y) / 420, -0.25, 0.28)] : at;
      const k = 1 - Math.exp(-dt * 13); S.gaze = S.gaze.map((v, i) => v + (to[i] - v) * k);
      S.blink -= dt; if (S.blink < -0.2) S.blink = 3.1;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const lid = S.blink < 0 ? Math.sin((clamp(-S.blink, 0, 0.2) / 0.2) * Math.PI) : 0, [x, y] = S.gaze;
      const common = { gaze: [Math.sin(x), Math.sin(y), Math.cos(x) * Math.cos(y)], light: [P.light, 0.75, 1.15], bend: +P.bend, plane: P.depth };
      U.pair(ctx, H, [
        { label: 'Spark painted on the iris', good: false, verdict: 'it turns with the eye', caption: 'The spark is part of the picture of the iris, so it follows the pupil and ignores the window.' },
        { label: 'Spark reflected by the cornea', good: true, verdict: 'it stays with the window', caption: 'The clear front of the eye mirrors the window, and the iris lies behind it.' },
      ], (c, w, top, base, i) => face.draw(c, 0, top, w, VIEW, { ...common, real: i }, [Math.round(lid * 20) / 20, 0, 0, 0]));
    },
  });
})();
