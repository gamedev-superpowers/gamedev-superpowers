// Multiple-scattering energy compensation, on a crown: a rough metal in a white furnace, with and without the added lobe.
// The directional albedo E(mu) is integrated numerically for GGX (single scattering), then the Kulla-Conty lobe is built from it.
// needs: sculpt, post
(() => {
  const { U, define, Sculpt } = window.Demo;
  const { C, clamp } = U;
  const { sqrt, cos, max, min, round } = Math;
  const HEADER = 28;
  const N = 33; // table nodes in mu = cos(theta)
  const MU = Array.from({ length: N }, (_, k) => max(0.02, k / (N - 1)));
  const METALS = {
    Gold: [1, 0.72, 0.3], // illustrative tints, not measured metals
    Copper: [0.94, 0.5, 0.36],
    'Neutral mirror': [1, 1, 1],
  };
  const FRESNEL = ['Corrected (appendix)', 'Original slides', 'Left out'];
  const pct = (x) => round(100 * x) + '%';

  // GGX with alpha = roughness^2, height-correlated Smith visibility, Schlick Fresnel.
  const visibility = (nv, nl, a2) => 0.5 / (nl * sqrt(nv * nv * (1 - a2) + a2) + nv * sqrt(nl * nl * (1 - a2) + a2));
  const schlick = (f, c) => f + (1 - f) * (1 - c) ** 5;

  // Integrate the lobe over all light directions for one view direction. Sample the half vector with
  // pdf D(h) n.h, so D cancels and the Jacobian 4 v.h / n.h remains. out[0] is Fresnel = 1, out[1..3] are per channel.
  function albedo(nv, rough, f0, out) {
    const vx = sqrt(1 - nv * nv), a2 = max(0.045, rough) ** 4, S = 1024;
    let e = 0, r = 0, g = 0, b = 0;
    for (let k = 0; k < S; k++) {
      const u = (k + 0.5) / S, nh = sqrt((1 - u) / (1 + (a2 - 1) * u));
      const vh = vx * sqrt(1 - nh * nh) * cos(k * 2.39996323) + nv * nh;
      const nl = 2 * vh * nh - nv;
      if (nl <= 0 || vh <= 0) continue;
      const w = visibility(nv, nl, a2) * nl * 4 * vh / nh;
      e += w; r += w * schlick(f0[0], vh); g += w * schlick(f0[1], vh); b += w * schlick(f0[2], vh);
    }
    out[0] = min(1, e / S); out[1] = r / S; out[2] = g / S; out[3] = b / S;
  }

  // Build E(mu), the Fresnel-weighted albedo per channel, E_avg and the Fresnel factor of the added lobe.
  function bake(rough, f0, mode) {
    const E = [], EF = [[], [], []], tmp = [0, 0, 0, 0];
    MU.forEach((mu) => {
      albedo(min(0.9999, mu), rough, f0, tmp);
      E.push(tmp[0]); for (let c = 0; c < 3; c++) EF[c].push(min(tmp[0], tmp[c + 1]));
    });
    // E_avg = 2 * integral of E(mu) mu dmu, by the trapezoid rule on the table nodes
    let sum = 0;
    for (let k = 1; k < N; k++) sum += 0.5 * (E[k] * MU[k] + E[k - 1] * MU[k - 1]) * (MU[k] - MU[k - 1]);
    const Eavg = 2 * sum;
    // F_avg = 2 * integral of Schlick Fresnel mu dmu = F0 + (1 - F0) / 21 exactly
    const Favg = f0.map((f) => f + (1 - f) / 21);
    // Corrected: F^2 E / (1 - F (1 - E)). Original slides: F E / (1 - F (1 - E)). Left out: the Fresnel = 1 lobe as is.
    const Fms = Favg.map((f) => (mode === FRESNEL[2] ? 1 : (mode === FRESNEL[1] ? f : f * f) * Eavg / (1 - f * (1 - Eavg))));
    return { E, EF, Eavg, Favg, Fms };
  }

  const look = (arr, mu) => {
    const t = clamp((mu - MU[0]) / (1 - MU[0]), 0, 1) * (N - 1), i = min(N - 2, t | 0), f = t - i;
    return arr[i] + (arr[i + 1] - arr[i]) * f;
  };

  const crown = Sculpt.make('crown', {
    eye: [0, 1.15, 4.2], at: [0, 0.02, 0], zoom: 3.15,
    scene: `
vec2 scene(vec3 p){
  float R=length(p.xz),a=atan(p.z,p.x)+.3,seg=6.2831853/8.,b=mod(a,seg)-.5*seg;
  float wide=.78+.22*(p.y+.4),peak=.30+.42*pow(max(0.,cos(b*4.)),1.6);
  float band=max(abs(R-wide)-.035,max(-p.y-.45,p.y-peak+.12))*.7;
  band=min(band,ring(p-vec3(0,-.42,0),.79,.07));band=min(band,ring(p-vec3(0,-.14,0),.845,.035));
  vec3 q=vec3((R)*cos(b),p.y,(R)*sin(b));
  float tip=ball(q-vec3(.99,.66,0),.085);band=sm(band,tip,.03);
  float c=mod(a+seg*.5,seg)-.5*seg;vec3 g=vec3(R*cos(c),p.y+.28,R*sin(c));
  float gem=egg(g-vec3(.82,0,0),vec3(.07,.085,.11));
  float mount=egg(g-vec3(.80,0,0),vec3(.06,.12,.15));band=sm(band,mount,.02);
  vec2 r=vec2(band,0.);r=both(r,vec2(gem,1.));
  float pillow=box(p-vec3(0,-.78,0),vec3(1.28,.24,1.05),.22)+.02*sin(p.x*5.)*sin(p.z*5.);
  return both(r,vec2(pillow*.9,2.));
}`,
    shade: `
uniform vec3 f0,factor;uniform float rough,more,white;
// Eight values over the cosine of the angle: the share one bounce returns, and the part that comes from Fresnel.
uniform vec4 e0,e1,g0,g1;
float at8(vec4 a,vec4 b,float x){x*=7.;float i=min(floor(x),6.),f=x-i;float w[8];for(int k=0;k<4;k++){w[k]=a[k];w[k+4]=b[k];}int j=int(i);return mix(w[j],w[j+1],f);}
vec3 room(vec3 d,float r){
  if(white>.5)return vec3(.80);
  vec3 c=mix(vec3(.16,.08,.05),vec3(.30,.27,.30),smoothstep(-.5-.3*r,.8+.3*r,d.y));
  c+=vec3(1.,.78,.5)*2.2*smoothstep(.12+r,-.06-r*.5,length(d-normalize(vec3(-.7,.55,.5)))-.35)+vec3(.35,.5,.9)*1.2*smoothstep(.1+r,-.05-r*.5,length(d-normalize(vec3(.95,.25,.1)))-.3);
  return c;
}
vec3 shade(vec3 p,vec3 n,float m,float ao,vec3 v){
  float nv=clamp(dot(n,v),0.,1.);
  if(m>.5){
    vec3 base=m<1.5?vec3(.02,.20,.12):vec3(.16,.012,.03);float r=m<1.5?.1:.9;
    return base*mix(vec3(.25),room(n,1.),.8)*ao+room(reflect(-v,n),r)*around(vec3(.04),r,nv)*(m<1.5?2.:.6)*ao;
  }
  // The split of an engine: light from around, times the share that one bounce returns, plus the lost share.
  float E=at8(e0,e1,nv);vec3 b=normalize(mix(reflect(-v,n),n,rough*rough*.7));
  vec3 one=(f0*E+(1.-f0)*at8(g0,g1,nv)),extra=more*factor*(1.-E);
  return room(b,rough)*(one+extra)*(white>.5?1.:mix(.35,1.,ao));
}`,
    back: `vec3 back(vec2 q,vec3 d){return white>.5?vec3(.80):mix(vec3(.11,.045,.05),vec3(.018,.01,.018),smoothstep(0.,1.6,length(q-vec2(-.4,.3))));}`,
  });
  function measure(T) {
    // The mean over a ball in an evenly white room, in the green channel: what an eye compares with the room.
    const sum = [0, 0]; for (let k = 0; k < 400; k++) { const mu = sqrt((k + 0.5) / 400), e = look(T.EF[1], mu); sum[0] += e; sum[1] += e + T.Fms[1] * (1 - look(T.E, mu)); }
    return sum.map((v) => v / 400);
  }

  const VIEW = 244, PLOT = 124;
  define('multiscatter-energy', {
    h: HEADER + VIEW + 28 + PLOT, fidelity: 'model',
    modelNote: 'The share that one bounce returns is integrated from GGX with 1024 samples per angle, and the added light follows Kulla and Conty. The crown is lit by its surroundings only. The tints are made up, not measured metals.',
    hint: 'Both crowns have the same gold and the same rough finish. The left one lost the light that hits a second tiny facet, so it looks dirty. Put a neutral mirror in the white room: the right crown vanishes, because it returns everything, and the left one stays gray.',
    params: [
      { k: 'rough', label: 'Roughness', min: 0.05, max: 1, step: 0.01, v: 0.95 },
      { k: 'metal', label: 'Metal', type: 'select', options: Object.keys(METALS), v: 'Gold' },
      { k: 'white', label: 'Evenly white room', type: 'bool', v: false },
      { k: 'fres', label: 'Color lost at each extra bounce', type: 'select', options: FRESNEL, v: FRESNEL[0] },
    ],
    init: () => ({ t: 0, key: '', yaw: 0 }),
    tip: 'Drag sideways to look around the crown',
    update(S, dt, P, I) {
      S.t += dt;
      const key = [P.rough, P.metal, P.fres].join('|');
      if (key !== S.key) { S.key = key; S.T = bake(P.rough, METALS[P.metal], P.fres); S.mean = measure(S.T); }
      const m = I.mouse;
      if (m.down) { if (S.from != null) S.yaw += (m.x - S.from) * 0.01; S.from = m.x; } else { S.from = null; S.yaw += dt * 0.16; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const T = S.T, f0 = METALS[P.metal], at = Array.from({ length: 8 }, (_, k) => k / 7);
      const E = at.map((m) => look(T.E, m)), edge = at.map((m, k) => { const c = f0[2] < 1 ? 2 : -1; return c < 0 ? 0 : max(0, (look(T.EF[c], m) - f0[c] * E[k]) / (1 - f0[c])); });
      const common = { f0, factor: T.Fms, rough: P.rough, white: +P.white, e0: E.slice(0, 4), e1: E.slice(4), g0: edge.slice(0, 4), g1: edge.slice(4) };
      crown.look.eye = [Math.sin(S.yaw) * 4.2, 1.15, Math.cos(S.yaw) * 4.2].map((v) => round(v * 500) / 500);
      const fair = S.mean[1] <= 1.002;
      U.pair(ctx, H - PLOT, [
        { label: 'One bounce only', good: false, verdict: `returns ${pct(S.mean[0])} of a white room`, caption: 'Light that hits a second tiny facet is dropped, so the metal gets darker as it gets rougher.' },
        { label: 'The lost light given back', good: fair, verdict: `returns ${pct(S.mean[1])} of a white room`, caption: 'The missing share is added, with the color that the metal takes at each extra bounce.' },
      ], (c, w, top, base, i) => crown.draw(c, 0, top, w, VIEW, { ...common, more: i }));
      // Share of the light that comes back, from a view along the surface to one straight onto it.
      const px = 176, pw = 440, top = H - PLOT + 14, ph = PLOT - 40, y = (v) => top + ph * (1 - v), X = (m) => px + pw * m, g = 1, one = (m) => look(T.EF[g], m), all = (m) => min(1.15, one(m) + T.Fms[g] * (1 - look(T.E, m)));
      ctx.fillStyle = C.bg; ctx.fillRect(0, H - PLOT, W, PLOT);
      const area = (lo, hi, color) => { ctx.beginPath(); for (let s = 0; s <= 72; s++) ctx.lineTo(X(s / 72), y(hi(s / 72))); for (let s = 72; s >= 0; s--) ctx.lineTo(X(s / 72), y(lo(s / 72))); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); };
      area(() => 0, one, C.blue + '77'); area(one, all, C.good + '88');
      ctx.fillStyle = C.mute; ctx.fillRect(px, y(1), pw, 1);
      U.text(ctx, 'all light', px - 8, y(1) + 4, C.mute, 10.5, 'right'); U.text(ctx, 'none', px - 8, y(0), C.mute, 10.5, 'right');
      U.text(ctx, 'seen along the surface', px, H - 8, C.mute, 10.5); U.text(ctx, 'seen head-on', px + pw, H - 8, C.mute, 10.5, 'right');
      U.text(ctx, 'one bounce', X(0.5), y(0) - 10, C.ink, 11, 'center'); if (1 - look(T.E, 0.6) > 0.2) U.text(ctx, 'given back', X(0.62), y((one(0.62) + all(0.62)) / 2) + 4, C.ink, 11, 'center');
      U.text(ctx, 'Green light', 12, top + 22, C.ink, 12); U.text(ctx, 'that comes back', 12, top + 38, C.ink, 12);
    },
  });
})();
