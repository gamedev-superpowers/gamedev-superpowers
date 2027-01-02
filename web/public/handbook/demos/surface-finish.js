// A wet frog and a dry one. Same model, color and lamp, and only the roughness differs.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo, { clamp } = U;
  const TOP = 28, VIEW = 264;
  const frog = Sculpt.make('frog', {
    eye: [1.15, 0.95, 4.2], at: [0.03, 0.03, 0], zoom: 3.05,
    scene: `
vec2 scene(vec3 p){
  vec3 q=vec3(abs(p.x),p.yz);
  float body=egg(p-vec3(0,-.06,-.28),vec3(.54,.45,.72));
  vec3 h=p-vec3(0,.2,.3);h.yz=rot(-.16)*h.yz;
  float head=egg(h,vec3(.56,.33,.5));
  float d=sm(body,head,.22);
  d=sm(d,egg(p-vec3(0,-.05,.52),vec3(.4,.25,.24)),.16);                    // throat
  d=sm(d,ball(q-vec3(.35,.47,.34),.185),.1);                               // eye sockets
  d=sm(d,egg(q-vec3(.25,.27,-.25),vec3(.07,.1,.5)),.16);                   // ridges on the back
  vec3 k=q-vec3(.6,-.2,-.32);k.xy=rot(-.28)*k.xy;
  float leg=egg(k,vec3(.23,.34,.46));                                      // folded hind leg
  leg=sm(leg,rod(q,vec3(.66,-.42,-.02),vec3(.8,-.5,.26),.1,.055),.1);
  for(int i=0;i<3;i++){float a=-.45+.5*float(i);vec3 e=vec3(.8,-.52,.26)+vec3(sin(a),0,cos(a))*.25;leg=sm(leg,min(rod(q,vec3(.8,-.52,.26),e,.04,.027),ball(q-e,.045)),.035);}
  d=sm(d,leg,.07);
  float arm=rod(q,vec3(.4,-.12,.42),vec3(.56,-.28,.62),.13,.085);
  arm=sm(arm,rod(q,vec3(.56,-.28,.62),vec3(.46,-.5,.78),.085,.06),.05);
  for(int i=0;i<3;i++){float a=-.75+.6*float(i);vec3 e=vec3(.46,-.525,.78)+vec3(sin(a),0,cos(a))*.2;arm=sm(arm,min(rod(q,vec3(.46,-.52,.78),e,.036,.025),ball(q-e,.042)),.03);}
  d=sm(d,arm,.06);
  // mouth: a thin line cut along the front of the head
  float line=abs(h.y+.075-.1*h.x*h.x+.012*cos(h.x*9.));
  d+=.016*exp(-line*line*4200.)*smoothstep(.05,.24,h.z);
  d+=.012*exp(-dot(q-vec3(.085,.285,.775),q-vec3(.085,.285,.775))*2600.); // nostrils
  float eyes=ball(q-vec3(.375,.5,.39),.162);
  vec3 s=p-vec3(0,-.95,-.05);s.y+=.035*fbm(p*3.)-.02;
  float stone=egg(s,vec3(1.35,.42,1.25))+.05*(fbm(p*2.6)-.5);
  return both(vec2(d,0.),both(vec2(eyes,1.),vec2(stone*.85,2.)));
}`,
    shade: `
uniform vec3 lamp,paint;uniform float rough,metal;
float covered(vec3 p,vec3 l,float far){float r=1.,t=.05;for(int i=0;i<22;i++){float h=scene(p+l*t).x;r=min(r,9.*h/t);t+=clamp(h,.03,.3);if(r<.01||t>far)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
vec3 sky(vec3 d,float r){return mix(vec3(.012,.03,.028),vec3(.10,.24,.20),smoothstep(-.3-r,.9+r,d.y))+vec3(.5,.9,.72)*.55*smoothstep(.22+r*.6,-.05-r*.3,length(d-normalize(vec3(-.55,.7,-.15))));}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  vec3 l=lamp-p;float far=length(l);l/=far;
  vec3 base=paint;float r=rough,w=metal;
  if(m<.5){base*=mix(1.,.9,smoothstep(.1,-.3,p.y));base*=.9+.16*fbm(p*9.);
    if(metal<.5)base=mix(base,vec3(.5,.2,.06),smoothstep(-.02,-.34,p.y)*.5);}
  else if(m<1.5){
    vec3 c=vec3(sign(p.x)*.375,.5,.39),g=normalize(vec3(sign(p.x)*.55,.12,1.));vec3 q=(p-c)/.162;float a=acos(clamp(dot(q,g),-1.,1.));
    vec3 k=q-g*dot(q,g);float slit=length(k*vec3(1.,1.9,1.));
    base=mix(vec3(.02,.008,.004),vec3(.16,.045,.012),smoothstep(.62,.78,a));base=mix(vec3(.004),base,smoothstep(.34,.4,slit));r=.12;w=0.;
  }else{float k=fbm(p*5.);base=mix(vec3(.05,.07,.06),vec3(.12,.15,.11),k);base=mix(base,vec3(.05,.11,.035),smoothstep(.45,.62,fbm(p*3.+4.))*smoothstep(.3,.9,n.y));r=.85;w=0.;}
  float s=covered(p+n*.01,l,far);
  vec3 col=lit(n,v,l,base,r,w)*vec3(1.,.93,.74)*9.5*s/(far*far);
  float nv=max(dot(n,v),0.);vec3 f0=mix(vec3(.04),base,w),b=reflect(-v,n);
  col+=(1.-w)*base*mix(vec3(.015,.04,.036),vec3(.08,.15,.13),n.y*.5+.5)*ao;
  col+=sky(b,r)*around(f0,r,nv)*mix(ao,1.,.3)*(m>1.5?.3:1.);
  return col;
}`,
    back: `
float leaf(vec2 q,vec2 at2,float a,vec2 r,float soft){q=rot(a)*(q-at2);q.y+=q.x*q.x*.25;float w=r.y*(1.-pow(abs(q.x/r.x),2.2));return smoothstep(soft,-soft,abs(q.y)-w)*step(abs(q.x),r.x);}
vec3 back(vec2 q,vec3 d){
  vec3 c=mix(vec3(.006,.022,.024),vec3(.025,.085,.075),smoothstep(-.9,.9,q.y));
  c+=vec3(.03,.1,.075)*exp(-dot(q-vec2(-.55,.5),q-vec2(-.55,.5))*1.6);
  c=mix(c,vec3(.018,.075,.055),leaf(q,vec2(.95,.55),.75,vec2(.95,.24),.05));
  c=mix(c,vec3(.014,.055,.045),leaf(q,vec2(-.98,.2),-1.1,vec2(.9,.22),.06));
  c=mix(c,vec3(.03,.1,.06),leaf(q,vec2(-.75,.95),-.35,vec2(.8,.2),.04));
  vec2 w=lamp.xy*vec2(.55,.62)-q;c+=vec3(.05,.045,.02)*exp(-dot(w,w)*2.);
  return c;
}`,
  });
  define('surface-finish', {
    h: TOP + VIEW + 28, fidelity: 'live-gpu',
    tip: 'Drag the firefly around the frogs',
    hint: 'The firefly is the only lamp. Follow the bright spot on both backs: on the wet frog it is small and sharp, on the dry one wide and dim. Then lower the roughness of the right frog until the two match.',
    params: [
      { k: 'rough', label: 'Roughness of the right frog', min: 0.1, max: 1, step: 0.01, v: 0.7 },
      { k: 'metal', label: 'Cast the right frog in metal', type: 'bool', v: false },
    ],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      const a = S.t * 0.7, auto = [Math.sin(a) * 1.15, 0.95 + 0.3 * Math.sin(a * 1.7), 1.15 + 0.35 * Math.cos(a * 0.9)];
      const to = m.down ? [clamp(((m.x % 320) - 160) / 90, -1.5, 1.5), clamp((TOP + VIEW / 2 - m.y) / 80 + 0.1, -0.3, 1.5), 1.5] : auto;
      if (!S.lamp) S.lamp = to;
      const k = 1 - Math.exp(-dt * (m.down ? 14 : 2.5)); S.lamp = S.lamp.map((v, i) => v + (to[i] - v) * k);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const lamp = S.lamp || [0, 1, 1.4], name = (r) => (r < 0.3 ? 'wet' : r < 0.6 ? 'damp' : 'dry');
      U.pair(ctx, H, [
        { label: 'Wet skin', verdict: 'roughness 0.22', caption: 'The bumps are smooth enough to send the light one way, so you see a small, sharp spot.' },
        { label: P.metal ? 'The same color, as metal' : `The same frog, ${name(P.rough)}`, verdict: `roughness ${P.rough.toFixed(2)}`, caption: P.metal ? 'Metal tints its reflection with its own color and is dark where it reflects nothing.' : 'The same lamp, but the bumps spread its light over many directions.' },
      ], (c, w, top, base, i) => {
        frog.draw(c, 0, top, w, VIEW, { lamp, paint: [0.56, 0.1, 0.018], rough: i ? P.rough : 0.22, metal: i && P.metal ? 1 : 0 });
        const [x, y] = frog.place(lamp, w, VIEW), on = 0.8 + 0.2 * Math.sin(S.t * 5);
        c.save(); c.beginPath(); c.rect(0, top, w, VIEW); c.clip(); c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(x, top + y, 0, x, top + y, 34);
        g.addColorStop(0, `rgba(255,240,170,${on})`); g.addColorStop(0.12, 'rgba(255,214,110,.55)'); g.addColorStop(1, 'rgba(255,190,80,0)');
        c.fillStyle = g; c.fillRect(x - 34, top + y - 34, 68, 68);
        c.globalCompositeOperation = 'source-over'; U.circle(c, x, top + y, 3, '#fffbe0');
        const f = Math.sin(S.t * 40) * 3; c.fillStyle = 'rgba(230,245,235,.6)';
        for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 5, top + y - 5, 5, 2.4, s * (-0.7 + f * 0.1), 0, 7); c.fill(); }
        c.restore();
      });
     
    },
  });
})();
