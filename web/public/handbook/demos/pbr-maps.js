// A painted steel helmet with its three maps, next to one whose shine is painted into the color.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo, { clamp } = U;
  const TOP = 28, VIEW = 236, MAPS = 100;
  const helmet = Sculpt.make('helmet', {
    eye: [0, 0.34, 4.3], at: [0, 0.06, 0], zoom: 3.95,
    // pose.x turns the helmet. Texture patterns are looked up in the space of the helmet, so they turn with it.
    scene: `
vec3 own(vec3 p){p.xz=rot(pose.x)*p.xz;return p;}
vec2 scene(vec3 w){
  vec3 p=own(w),q=vec3(abs(p.x),p.yz);
  // shell: a dome that narrows to a ridge in front and runs down into the neck
  float front=smoothstep(-.1,.7,p.z);
  float dome=egg(p-vec3(0,.12,-.05),vec3(.6,.7,.74));
  float neck=tube(p-vec3(0,-.34,-.06),.53-.07*p.y,.4,.08);
  float d=sm(dome,neck,.2);
  d=sm(d,rod(q,vec3(0,.05,.66),vec3(0,-.5,.52),.1,.12),.22);               // ridge of the face
  d=max(d,-(p.y+.74-.12*front));
  d=min(d,max(abs(d)-.03,abs(p.y+.69-.12*front)-.055));                     // rolled lower edge
  float crest=max(box(p-vec3(0,.43,-.1),vec3(.035,.46,.66),.02),egg(p-vec3(0,.13,-.08),vec3(.3,.86,.88)));
  d=sm(d,crest,.05);
  // visor plate, a little in front of the shell
  float plate=max(max(egg(p-vec3(0,.05,.0),vec3(.645,.62,.77)),abs(p.y-.015)-.265+.12*q.x),-(p.z-.02));
  plate=sm(plate,max(rod(q,vec3(0,.2,.76),vec3(0,-.26,.75),.035,.05),-p.z),.07);
  d=min(d,plate);
  vec3 s=q-vec3(.24,.1,.6);s.xy=rot(-.13)*s.xy;d=max(d,-box(s,vec3(.185,.034,.5),.02));          // eye slits
  for(int i=0;i<3;i++){vec3 h=q-vec3(.13+.1*float(i),-.11-.02*float(i),.6);d=max(d,-max(length(h.xy*vec2(1.,.62))-.026,-h.z-.2));} // breaths
  float metal=ball(q-vec3(.6,.02,.0),.085);                                 // hinge
  for(int i=0;i<5;i++){float a=.35+.52*float(i);metal=min(metal,ball(q-vec3(.555*sin(a),-.63+.1*smoothstep(-.1,.7,.6*cos(a)),-.05+.56*cos(a)),.03));}
  float inside=egg(p-vec3(0,-.05,-.03),vec3(.5,.6,.56));
  return both(both(vec2(d*.8,0.),vec2(metal,1.)),vec2(inside,2.));
}`,
    shade: `
uniform vec3 lamp;uniform float useR,useM,useC,baked,view,flatR,flatM;
// Where the paint has come off: edges and a few scratches.
float bare(vec3 p){
  float n=fbm(p*5.+2.),q=abs(p.x);
  float edge=smoothstep(.1,.0,abs(p.x)-.02)*smoothstep(.4,.75,length(p.yz-vec2(0.,-.1)))*.24;
  edge+=.22*smoothstep(.07,.0,abs(p.y+.62))+.2*smoothstep(.05,0.,abs(abs(p.y-.015)-.25+.12*q))*step(.1,p.z);
  float chip=smoothstep(.66,.68,n+edge);
  float line=min(abs(dot(p,normalize(vec3(.5,.8,.1)))-.33),abs(dot(p,normalize(vec3(-.35,.9,.0)))+.03+.02*sin(p.x*7.)));
  return max(chip,smoothstep(.0085,.004,line)*smoothstep(.42,.5,fbm(p*3.+7.)));
}
void maps(vec3 p,float m,out vec3 color,out float rough,out float metal){
  float b=m>.5?1.:bare(p),k=fbm(p*7.);
  float stripe=smoothstep(.006,-.006,abs(p.x)-.085)*step(.1,p.y)*step(m,.5);
  vec3 paint=mix(vec3(.030,.115,.20),vec3(.72,.56,.33),stripe)*(.85+.3*k);
  color=mix(paint,vec3(.60,.585,.56)*(.85+.25*k),b);rough=mix(.62+.18*k,.2+.24*k,b);metal=b;
  if(m<.5&&m>-.5&&b<.5&&abs(p.y+.62)<.01)rough=.8;
}
vec3 room(vec3 d,float r){
  vec3 c=mix(vec3(.11,.075,.05),vec3(.13,.16,.2),smoothstep(-.6,.8,d.y));
  float e=.06+r*.9;vec2 a=vec2(atan(d.x,d.z),d.y);
  c+=vec3(1.,.82,.58)*2.3*smoothstep(e,-e,abs(a.x+1.05)-.32)*smoothstep(e,-e,abs(a.y-.35)-.5)/(1.+r*1.5);
  c+=vec3(.45,.7,1.)*1.1*smoothstep(e,-e,abs(a.x-1.75)-.25)*smoothstep(e,-e,abs(a.y-.1)-.7)/(1.+r*1.5);
  return c*smoothstep(-.9,.1,d.y+.3);
}
float covered(vec3 p,vec3 l,float far){float r=1.,t=.06;for(int i=0;i<16;i++){float h=scene(p+l*t).x;r=min(r,7.*h/t);t+=clamp(h,.04,.3);if(r<.01||t>far)break;}return smoothstep(0.,1.,clamp(r,0.,1.));}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  vec3 o1=own(p);if(m>1.5)return vec3(.002);
  vec3 color;float rough,metal;maps(o1,m,color,rough,metal);
  if(view>.5)return view<1.5?color:vec3(pow(view<2.5?rough:metal,2.2));
  float nv=max(dot(n,v),.02);
  if(baked>.5){
    // One picture painted under one light: the glints are strokes on the surface. Diffuse light only.
    vec3 no=n;no.xz=rot(pose.x)*no.xz;vec3 g=normalize(vec3(-.5,.75,.95));
    float s=pow(max(dot(no,normalize(g+vec3(0,.05,1))),0.),metal>.5?26.:60.);
    color=mix(color,metal>.5?vec3(.30,.29,.28):color,.8);color+=vec3(.95,.9,.8)*smoothstep(.25,.62,s)*(metal>.5?.9:.42)+metal*.35*smoothstep(.1,.8,no.y);
    rough=1.;metal=0.;
    vec3 l=lamp-p;float far=length(l);l/=far;
    return color/3.14159*max(dot(n,l),0.)*vec3(1.,.9,.75)*46.*covered(p+n*.02,l,far)/(far*far)+color*mix(vec3(.10,.085,.075),vec3(.24,.27,.32),n.y*.5+.5)*ao;
  }
  if(useC<.5)color=vec3(.3);
  if(useR<.5)rough=flatR;if(useM<.5)metal=flatM;
  vec3 l=lamp-p;float far=length(l);l/=far;
  vec3 col=lit(n,v,l,color,rough,metal)*vec3(1.,.9,.75)*46.*covered(p+n*.02,l,far)/(far*far);
  vec3 f0=mix(vec3(.04),color,metal),b=reflect(-v,n);
  col+=(1.-metal)*color*mix(vec3(.10,.085,.075),vec3(.24,.27,.32),n.y*.5+.5)*ao+room(b,rough)*around(f0,rough,nv)*ao;
  return col;
}`,
    back: `
vec3 back(vec2 q,vec3 d){
  if(view>.5)return vec3(.008);
  float r=length(q-vec2(0.,.05));
  vec3 c=mix(vec3(.16,.088,.05),vec3(.022,.014,.014),smoothstep(0.,1.5,r));
  c*=.9+.1*sin(q.x*26.)*smoothstep(1.2,.1,r);
  float stand=smoothstep(-.79,-.83,q.y+.06*q.x*q.x);
  return mix(c,vec3(.06,.03,.018)*(1.3-abs(q.x)),stand)*mix(1.,.35,smoothstep(.5,.1,length((q-vec2(0.,-.84))*vec2(.75,2.6)))*1.);
}`,
  });
  define('pbr-maps', {
    h: TOP + VIEW + 28 + MAPS, fidelity: 'live-gpu',
    tip: 'Drag sideways to turn the helmet, up and down to move the lamp',
    hint: 'Watch one glint while the helmets turn. On the left it is paint and stays on its spot. On the right it slides over the metal. Then turn one map off and see what the metal loses.',
    params: [
      { k: 'useR', label: 'Roughness map', type: 'bool', v: true }, { k: 'useM', label: 'Metal map', type: 'bool', v: true },
      { k: 'rough', label: 'Roughness when its map is off', min: 0, max: 1, step: 0.05, v: 0.5 }, { k: 'metal', label: 'Metal when its map is off', min: 0, max: 1, step: 0.05, v: 0 },
    ],
    init: () => ({ t: 0, yaw: -0.5, up: 0 }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      if (m.down) { if (S.from) { S.yaw += (m.x - S.from[0]) * 0.012; S.up = clamp(S.up + (S.from[1] - m.y) * 0.02, -1.5, 2); } S.from = [m.x, m.y]; S.rest = 1.5; return; }
      S.from = null; S.rest = Math.max(0, (S.rest || 0) - dt);
      if (!S.rest) { S.turn = (S.turn || 0) + dt; const to = Math.sin(S.turn * 0.6) * 0.75 - 0.25; S.yaw += (to - S.yaw) * Math.min(1, dt * 1.6); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const off = [!P.useR && 'roughness', !P.useM && 'metal'].filter(Boolean);
      const common = { lamp: [-2.1, 1.6 + S.up, 2.9], useC: 1, useR: +P.useR, useM: +P.useM, flatR: P.rough, flatM: P.metal, baked: 0, view: 0 }, pose = [Math.round(S.yaw * 500) / 500, 0, 0, 0];
      U.pair(ctx, H - MAPS, [
        { label: 'Shine painted into the color', good: false, verdict: 'glints stay glued', caption: 'One picture, painted under one light. When the helmet turns, the light turns with it.' },
        { label: off.length ? `Without the ${off.join(' and ')} map` : 'Three maps, lit by the game', good: !off.length, verdict: off.length ? (P.useM ? 'equally polished everywhere' : 'bare steel looks like gray paint') : 'glints slide', caption: 'The maps say what each spot is made of. The game works out the shine in every frame.' },
      ], (c, w, top, base, i) => helmet.draw(c, 0, top, w, VIEW, { ...common, baked: i ? 0 : 1 }, pose));
      const y = H - MAPS, names = [['Color', 'no light in it', 1], ['Roughness', 'dark is polished', P.useR], ['Metal', 'white is steel', P.useM]];
      ctx.fillStyle = U.C.bg; ctx.fillRect(0, y, W, MAPS);
      names.forEach(([name, note, on], k) => {
        const x = 8 + k * 212;
        ctx.globalAlpha = on ? 1 : 0.18; helmet.draw(ctx, x, y + 4, 104, MAPS - 8, { ...common, view: k + 1 }, pose); ctx.globalAlpha = 1;
        U.text(ctx, on ? name : `${name}: off`, x + 108, y + (U.phone ? 58 : 46), on ? U.C.ink : U.C.mute, 13); if (!U.phone) U.text(ctx, note, x + 108, y + 64, U.C.mute, 10.5);
      });
    },
  });
})();
