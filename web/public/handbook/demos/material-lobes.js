// A scarab brooch on a velvet cushion in a brushed steel dish, with one plain reflection and with the layers each part needs.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo, { clamp } = U;
  const TOP = 28, VIEW = 268;
  const brooch = Sculpt.make('scarab', {
    eye: [0.35, 2.75, 3.15], at: [0, -0.12, 0.02], zoom: 3.55,
    scene: `
vec3 tilt(vec3 p){p-=vec3(0,.2,0);p.yz=rot(.28)*p.yz;return p;}
vec2 scene(vec3 w){
  vec3 p=tilt(w),q=vec3(abs(p.x),p.yz);
  // wing covers, with a seam and fine ribs
  float wings=egg(q-vec3(.03,.1,-.16),vec3(.4,.26,.52));
  wings=max(wings,-(p.z*-1.+.24+.25*q.x*q.x)+.02);
  wings+=.022*exp(-q.x*q.x*1800.);
  wings+=.0035*sin(q.x*44.)*smoothstep(.02,.1,q.x);
  float chest=egg(p-vec3(0,.1,.32),vec3(.37,.215,.2));
  chest+=.01*exp(-pow(abs(p.z-.2-.25*q.x*q.x),2.)*3000.);
  float head=egg(p-vec3(0,.07,.53),vec3(.2,.13,.14));head=min(head,ball(q-vec3(.15,.1,.56),.052));
  float horn=rod(p,vec3(0,.1,.6),vec3(0,.27,.78),.05,.018);head=sm(head,horn,.05);
  float legs=9.;
  legs=min(legs,min(rod(q,vec3(.28,.0,.38),vec3(.52,.04,.52),.045,.035),rod(q,vec3(.52,.04,.52),vec3(.5,-.06,.76),.035,.014)));
  legs=min(legs,min(rod(q,vec3(.36,.0,.1),vec3(.62,.06,.1),.045,.035),rod(q,vec3(.62,.06,.1),vec3(.8,-.1,.2),.035,.014)));
  legs=min(legs,min(rod(q,vec3(.34,.0,-.2),vec3(.58,.06,-.36),.045,.035),rod(q,vec3(.58,.06,-.36),vec3(.68,-.12,-.62),.035,.014)));
  // cushion: pinched where the brooch presses
  float c=egg(w-vec3(0,-.3,0),vec3(1.06,.36,1.0));
  c+=.1*exp(-dot(w.xz,w.xz)*3.)+.018*sin(atan(w.x,w.z)*11.)*smoothstep(.35,.95,length(w.xz))*smoothstep(1.05,.9,length(w.xz));
  float piping=ring(w-vec3(0,-.33,0),1.045,.035);
  // dish
  float R=length(w.xz);
  float dish=max(abs(w.y+.53-.34*smoothstep(1.,1.75,R))-.028,R-1.74);
  dish=min(dish,ring(w-vec3(0,-.2,0),1.74,.05));
  vec2 r=vec2(wings*.85,0.);r=both(r,vec2(chest*.9,1.));r=both(r,vec2(min(head,legs),1.5));
  r=both(r,vec2(c*.8,3.));r=both(r,vec2(piping,4.));r=both(r,vec2(dish*.8,5.));
  return both(r,vec2(w.y+.58,6.));
}`,
    shade: `
uniform vec3 lamp;uniform float layers,coat,sheen,brushed,glaze,nm,honest;
vec3 room(vec3 d,float r){
  float e=.05+r*.8;vec3 c=mix(vec3(.05,.03,.045),vec3(.13,.12,.17),smoothstep(-.5,.9,d.y));
  vec2 a=vec2(dot(d,normalize(vec3(.8,0.,.6))),dot(d,normalize(vec3(-.6,0.,.8))));
  c+=vec3(1.,.86,.66)*2.2*smoothstep(e,-e,abs(a.x+.35)-.16)*smoothstep(e,-e,abs(a.y+.15)-.42)*step(0.,d.y)/(1.+2.*r);
  c+=vec3(.4,.62,1.)*1.1*smoothstep(e,-e,abs(a.x-.72)-.1)*smoothstep(e,-e,abs(a.y)-.5)*step(-.1,d.y)/(1.+2.*r);
  return c;
}
float covered(vec3 p,vec3 l,float far){float r=1.,t=.05;for(int i=0;i<18;i++){float h=scene(p+l*t).x;r=min(r,9.*h/t);t+=clamp(h,.03,.3);if(r<.01||t>far)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
// Two paths through a thin film of index 1.3, one reflected at each side, at three wavelengths.
vec3 thin(float c){float path=2.*nm*sqrt(1.69-1.+c*c);return .5+.5*cos(6.2831853*path/vec3(650.,530.,460.));}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  vec3 l=lamp-p;float far=length(l);l/=far;vec3 h=normalize(l+v),key=vec3(1.,.92,.8)*26./(far*far)*covered(p+n*.015,l,far);
  float nv=max(dot(n,v),.02),nl=max(dot(n,l),0.),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
  vec3 base=vec3(.05),f0;float r=.5,w=0.;
  bool shell=m<1.25,cloth=m>2.5&&m<3.5,steel=m>4.5&&m<5.5;
  if(m<.5){base=vec3(.030,.17,.145);r=.42;}else if(m<1.25){base=vec3(.022,.10,.13);r=.42;}
  else if(m<1.75){base=vec3(.80,.50,.16);r=.3;w=1.;}
  else if(cloth){base=vec3(.17,.008,.045);r=.95;}
  else if(m<4.5){base=vec3(.72,.46,.16);r=.38;w=1.;}
  else if(steel){base=vec3(.50,.49,.48);r=.36;w=1.;}
  else{base=mix(vec3(.030,.016,.012),vec3(.07,.036,.022),fbm(vec3(p.x*1.5,1.,p.z*16.)));r=.5;}
  f0=mix(vec3(.04),base,w);vec3 b=reflect(-v,n),amb=mix(vec3(.05,.035,.04),vec3(.16,.15,.19),n.y*.5+.5);
  // Brushed steel: the scratches run around the dish, so a reflection is stretched across them.
  vec3 spec;float a=r*r;
  if(steel&&layers*brushed>.5){
    vec3 t=normalize(vec3(-p.z,0.,p.x));t=normalize(t-n*dot(t,n));vec3 s=cross(n,t);
    float g=vn(vec3(length(p.xz)*150.,atan(p.x,p.z)*2.,1.))-.5,ax=.07,ay=.5,tx=dot(t,h)/ax,ty=(dot(s,h)+g*.05)/ay,d=tx*tx+ty*ty+nh*nh;
    spec=fres(f0,vh)*smith(nl,nv,.2)/(3.14159265*ax*ay*d*d)*nl*key*(.8+.5*g);
    vec3 bent=normalize(mix(n,cross(t,cross(v,t)),.55));
    spec+=room(reflect(-v,bent),.30)*around(f0,.45,nv)*ao*(.85+.4*g);
  }else spec=f0==vec3(0.)?vec3(0.):fres(f0,vh)*ggx(nh,a)*smith(nl,nv,a)*nl*key+room(b,r)*around(f0,r,nv)*ao;
  vec3 col=(1.-w)*base*(nl/3.14159265*key+amb*ao)+spec;
  if(layers<.5)return col;
  if(shell&&glaze>.5){
    vec3 k=thin(nv);float f=.20+.45*pow(1.-nv,2.);
    col=col*(1.-f)+k*k*(room(b,.18)*1.5*ao+ggx(nh,.06)*smith(nl,nv,.06)*nl*key*.6)*f*2.4;
  }
  if(cloth&&sheen>.5){
    // Estevez and Kulla's "Charlie" shape: fibers that stand up catch the light along the outline.
    float sr=.42,sin2=1.-nh*nh,D=(2.+1./sr)*pow(sin2,.5/sr)/6.2831853,V=1./(4.*max(nl+nv-nl*nv,.05));
    vec3 tint=vec3(.95,.20,.38);float take=.35*pow(1.-nv,2.);
    col=col*(1.-take)+tint*(D*V*nl*key*.75+amb*pow(1.-nv,2.5)*2.6*ao);
  }
  if(shell&&coat>.5){
    float fc=.04+.96*pow(1.-nv,5.),fl=.04+.96*pow(1.-nl,5.);
    if(honest>.5)col*=(1.-fc)*(1.-fl);
    col+=(ggx(nh,.0025)*smith(nl,nv,.0025)*fres(vec3(.04),vh)*nl*key+room(b,.02)*fc*1.6*mix(ao,1.,.4));
  }
  return col;
}`,
    back: `vec3 back(vec2 q,vec3 d){return vec3(.012,.008,.01);}`,
  });
  // Share of the light of an evenly white room that a white base under the coat returns, averaged over a ball.
  function returned(honest) {
    let sum = 0, n = 0;
    for (let k = 0.5; k < 400; k++) { const nv = Math.sqrt(k / 400), f = 0.04 + 0.96 * (1 - nv) ** 5, enter = 1 - (0.04 + 0.96 / 21); sum += f + (honest ? enter * (1 - f) : 1); n++; }
    return sum / n;
  }
  const on = (k, label) => ({ k, label, type: 'bool', v: true });
  define('material-lobes', {
    h: TOP + VIEW + 28, fidelity: 'model',
    modelNote: 'The film is two light paths at three wavelengths, and its strength is set by eye. The percentage is a separate test: a white base under the coat in an evenly white room.',
    tip: 'Drag to move the lamp',
    hint: 'Same shapes, colors and lamp on both sides. Switch one layer off at a time: the sharp reflection on the shell, its shifting colors, the glowing edge of the velvet, the streaks on the brushed dish.',
    params: [on('Coat', 'Clear coat on the shell'), on('Film', 'Thin film on the shell'), on('Sheen', 'Sheen on the velvet'), on('Anisotropy', 'Brushed steel dish'),
      { k: 'nm', label: 'Film thickness', min: 100, max: 400, step: 5, v: 265, unit: ' nm' }, on('scale', 'The coat takes its light from the base')],
    init: () => ({ t: 0, lamp: [1, 3, 1] }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      const to = m.down ? [clamp(((m.x % 320) - 160) / 60, -2.6, 2.6), 2.6, clamp((m.y - TOP - VIEW / 2) / 50, -2.4, 2.4)] : [2.1 * Math.sin(S.t * 0.6), 2.7, 0.3 + 1.5 * Math.cos(S.t * 0.43)];
      const k = 1 - Math.exp(-dt * 7); S.lamp = S.lamp.map((v, i) => v + (to[i] - v) * k);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const total = Math.round(returned(P.scale) * 100), bad = P.Coat && !P.scale;
      const common = { lamp: S.lamp, coat: +P.Coat, sheen: +P.Sheen, brushed: +P.Anisotropy, glaze: +P.Film, nm: P.nm, honest: +P.scale };
      U.pair(ctx, H, [
        { label: 'One plain reflection each', good: false, verdict: 'it all feels like painted clay', caption: 'Every part has a color, a roughness and a metalness, and nothing else.' },
        { label: 'The layers each part needs', good: !bad, verdict: P.Coat ? `shell and coat return ${total}% of white light` : 'no coat', caption: bad ? 'The coat reflects light and the base below still gets all of it, so the shell sends out more than it receives.' : 'The shell has a clear coat and a thin film, the velvet has sheen, and the dish is brushed.' },
      ], (c, w, top, base, i) => brooch.draw(c, 0, top, w, VIEW, { ...common, layers: i }));
    },
  });
})();
