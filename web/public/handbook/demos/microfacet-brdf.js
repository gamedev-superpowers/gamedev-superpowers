// A steel shield lit by the three factors of the microfacet formula, and the tiny mirrors behind them.
// needs: sculpt, post
(() => {
  const { define, U, Sculpt } = Demo, { C, clamp } = U;
  const TOP = 28, VIEW = 236, STRIP = 104;
  const shield = Sculpt.make('shield', {
    eye: [0, 0.1, 4.3], at: [0, 0, 0], zoom: 3.5,
    scene: `
vec3 own(vec3 p){p.xz=rot(-.55)*p.xz;p.yz=rot(.2)*p.yz;return p;}
vec2 scene(vec3 w){
  vec3 p=own(w);float R=length(p.xy),a=atan(p.y,p.x);
  float face=abs(length(p-vec3(0,0,-1.75))-2.0)-.03;face=max(face,R-1.0);face=max(face,-p.z-.3);
  float rim=ring((p-vec3(0,0,-.015)).xzy,1.0,.07);
  float boss=max(ball(p-vec3(0,0,.13),.3),-p.z);boss=min(boss,ring((p-vec3(0,0,.24)).xzy,.33,.035));
  float seg=6.2831853/8.,b=mod(a+seg*.5,seg)-.5*seg;vec2 q=R*vec2(cos(b),sin(b));
  float rivet=ball(vec3(q-vec2(.84,0.),p.z-.045),.045);
  float c=mod(a,seg)-.5*seg;vec2 k=R*vec2(cos(c),sin(c));
  float rib=max(length(vec2(k.y,p.z-.2+.13*R*R))-.035,max(.34-R,R-.95));
  float d=sm(min(face,rib),rim,.02);d=sm(d,boss,.03);d=min(d,rivet);
  return vec2(d,0.);
}`,
    shade: `
uniform vec3 lamp;uniform float rough,part;
vec3 room(vec3 d,float r){return mix(vec3(.02,.022,.03),vec3(.10,.13,.17),smoothstep(-.5-r,.9+r,d.y))+vec3(.35,.5,.75)*.8*smoothstep(.15+r,-.1-r,abs(d.x-.72)-.1)/(1.+2.*r);}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  vec3 l=lamp-p;float far=length(l);l/=far;vec3 h=normalize(l+v);
  float nl=max(dot(n,l),0.),nv=max(dot(n,v),.001),a=max(rough*rough,.002);
  float D=ggx(max(dot(n,h),0.),a),G=smith(nl,nv,a)*4.*nl*nv;vec3 f0=vec3(.56,.57,.58),F=fres(f0,dot(v,h));
  // The parts are shown as plain gray, so undo the film curve that the picture goes through.
  if(part>.5){float x=part<1.5?min(D/6.,1.):part<2.5?(nl>0.?G:0.):F.g;x=pow(clamp(x,0.,1.),2.2)*.9;
    float A=2.51-2.43*x,B=.03-.59*x,c=-.14*x;return vec3((-B+sqrt(max(B*B-4.*A*c,0.)))/(2.*A));}
  return F*D*smith(nl,nv,a)*nl*vec3(1.,.9,.74)*22./(far*far)+room(reflect(-v,n),rough)*around(f0,rough,nv)*ao;
}`,
    back: `vec3 back(vec2 q,vec3 d){if(part>.5)return vec3(.004);float r=length(q-vec2(-.2,.25));return mix(vec3(.05,.055,.075),vec3(.010,.010,.016),smoothstep(0.,1.4,r));}`,
  });
  // GGX: how the slopes of the little mirrors are spread. Sampled evenly, so the same mirrors only tilt more or less.
  const COUNT = 34, EVEN = Array.from({ length: COUNT }, (_, k) => U.hash(k, 4)), SIDE = EVEN.map((_, k) => (U.hash(k, 9) < 0.5 ? -1 : 1));
  const tilt = (k, a) => SIDE[k] * Math.atan(a * Math.sqrt((EVEN[k] * 0.97) / (1 - EVEN[k] * 0.97)));
  function facets(ctx, w, top, h, P, S) {
    const a = Math.max(0.002, P.rough ** 2), base = top + h * 0.72, step = (w + 12) / COUNT;
    ctx.fillStyle = '#14171c'; ctx.fillRect(0, top, w, h);
    const view = Math.PI * 0.38, lampA = Math.PI * 0.5 + clamp(S.side, -1, 1) * 0.62, toLamp = [Math.cos(lampA), -Math.sin(lampA)], toEye = [Math.cos(view), -Math.sin(view)];
    const half = Math.atan2(-(toLamp[1] + toEye[1]), toLamp[0] + toEye[0]) - Math.PI / 2; // tilt that sends the lamp to the eye
    const pts = [[-6, base]];
    for (let k = 0; k < COUNT; k++) { const [x, y] = pts[k]; pts.push([x + step, y + Math.tan(clamp(-tilt(k, a), -1.2, 1.2)) * step]); }
    // keep the profile level: take the slow drift out of the sum
    const last = pts[COUNT][1] - base; pts.forEach((p, k) => { p[1] -= (last * k) / COUNT; });
    const mean = pts.reduce((s, p) => s + p[1], 0) / pts.length; pts.forEach((p) => { p[1] = clamp(base + (p[1] - mean), top + h * 0.5, top + h - 12); });
    const metal = ctx.createLinearGradient(0, base - 20, 0, top + h); metal.addColorStop(0, '#59616d'); metal.addColorStop(1, '#23272f');
    ctx.fillStyle = metal; ctx.beginPath(); ctx.moveTo(-6, top + h); pts.forEach((p) => ctx.lineTo(...p)); ctx.lineTo(w + 6, top + h); ctx.fill();
    const blocked = (i, [dx, dy]) => { const x0 = (pts[i][0] + pts[i + 1][0]) / 2, y0 = (pts[i][1] + pts[i + 1][1]) / 2; return pts.some(([x, y], k) => k !== i && k !== i + 1 && (x - x0) * Math.sign(dx) > 1 && Math.abs(dx) > 0.02 && y < y0 + ((x - x0) * dy) / dx - 0.5); };
    let right = 0, hidden = 0;
    for (let k = 0; k < COUNT; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], angle = Math.atan2(-(y1 - y0), x1 - x0), good = Math.abs(angle - half) < 0.11, shut = good && (blocked(k, toLamp) || blocked(k, toEye));
      if (good) right++; if (shut) hidden++;
      ctx.strokeStyle = good ? (shut ? C.bad : C.yellow) : '#aab3c0'; ctx.lineWidth = good ? 4 : 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (good && !shut) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; ctx.globalAlpha = 0.75; ctx.strokeStyle = C.yellow; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx + toLamp[0] * 150, my + toLamp[1] * 150); ctx.lineTo(mx, my); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + toEye[0] * 150, my + toEye[1] * 150); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    ctx.lineWidth = 1; ctx.lineCap = 'butt';
    U.tag(ctx, 12, top + 20, 'from the lamp', C.yellow, 'left'); U.tag(ctx, w - 12, top + 20, 'to your eye', C.ink, 'right');
    return { right, hidden };
  }
  define('microfacet-brdf', {
    h: TOP + VIEW + 28 + STRIP, fidelity: 'live-gpu',
    modelNote: 'The shield runs the real formula: GGX, Smith and Schlick. The tiny mirrors on the right are a flat cut with 34 of them, and a mirror counts when it is within 6 degrees of the right tilt.',
    tip: 'Drag to move the lamp',
    hint: 'Raise the roughness. On the right the tiny mirrors tilt apart, so fewer of them (yellow) send the lamp to your eye from any one place. On the shield the sharp spot spreads out and gets dimmer. Below are the three factors that are multiplied.',
    params: [{ k: 'rough', label: 'Roughness', min: 0.1, max: 1, step: 0.01, v: 0.4 }],
    init: () => ({ t: 0, lamp: [-1, 1, 2.6], side: 0.4 }),
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      const to = m.down && m.x < 320 && m.y < TOP + VIEW ? [(m.x - 160) / 62, (TOP + VIEW / 2 - m.y) / 62, 2.3] : [-1 + 0.9 * Math.sin(S.t * 0.6), 0.9 + 0.5 * Math.cos(S.t * 0.47), 2.3];
      const k = 1 - Math.exp(-dt * 7); S.lamp = S.lamp.map((v, i) => v + (to[i] - v) * k); S.side = -S.lamp[0] / 1.6;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      let seen = { right: 0, hidden: 0 };
      const common = { lamp: S.lamp, rough: P.rough, part: 0 }, off = document.createElement('canvas'); off.width = off.height = 1;
      const probe = off.getContext('2d'); seen = facets(probe, 318, TOP, VIEW, P, S);
      U.pair(ctx, H - STRIP, [
        { label: 'One steel shield, one lamp', verdict: `roughness ${P.rough.toFixed(2)}`, caption: 'The formula gives a sharp spot on polished steel and a wide glow on rough steel.' },
        { label: 'Its surface, far too small to see', verdict: `${seen.right - seen.hidden} of ${COUNT} mirrors send you the lamp${seen.hidden ? `, ${seen.hidden} hidden` : ''}`, caption: 'Only a mirror with the right tilt counts, and only when no neighbor stands in the way.' },
      ], (c, w, top, base, i) => (i ? facets(c, w, top, VIEW, P, S) : shield.draw(c, 0, top, w, VIEW, common)));
      const y = H - STRIP; ctx.fillStyle = C.bg; ctx.fillRect(0, y, W, STRIP);
      [['D', 'facing right'], ['G', 'not hidden'], ['F', 'reflected']].forEach(([name, note], k) => {
        const x = 8 + k * 158; shield.draw(ctx, x, y + 4, 92, STRIP - 8, { ...common, part: k + 1 });
        U.text(ctx, name, x + 98, y + 48, C.ink, 17); if (!U.phone) U.text(ctx, note, x + 98, y + 65, C.mute, 10);
        U.text(ctx, k < 2 ? '×' : '=', x + 130, y + 48, C.mute, 17);
      });
      shield.draw(ctx, 490, y + 4, 92, STRIP - 8, common); if (!U.phone) U.text(ctx, 'shine', 588, y + 52, C.ink, 13);
    },
  });
})();
