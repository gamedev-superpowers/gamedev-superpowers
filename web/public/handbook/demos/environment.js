// Environment rendering: volumetric clouds (GPU raymarch), ocean waves (Gerstner + a real FFT ocean)
// and water shading (refraction, depth absorption, shoreline foam). Everything is computed live.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const FX = () => window.Demo.FX;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (h) => hex(h).map((v) => v * v);
  const glsl = (h) => `vec3(${lin(h).map((v) => v.toFixed(4)).join(',')})`;
  const DUSK = U.themes.dusk;

  // ---------------------------------------------------------------- volumetric clouds
  // A real raymarch through a 1.5-4 km cloud slab: Beer-Lambert transmittance, a light march
  // toward the sun, Henyey-Greenstein phase and the powder term. The right view can update one
  // pixel in 16 per frame (Bayer order) and keep the rest from the previous frame.
  const CLOUD = `
uniform vec3 sd;
uniform float steps, cover, g, nice, jitter, frame, amort, wind, full;
uniform sampler2D prev;
const vec3 SUN=${glsl('#fff1cf')}*7.0;
const vec3 ZEN=${glsl(DUSK.sky[0])};
const vec3 MID=${glsl(DUSK.sky[1])};
const vec3 HOR=${glsl(DUSK.sky[3])};
float h3(vec3 p){ uvec3 q=uvec3(ivec3(p)+ivec3(4096)); uint n=q.x*1597334673u^q.y*3812015801u^q.z*2798796415u; n=(n^(n>>16u))*2246822519u; n^=n>>13u; return float(n)*(1./4294967295.); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float dens(vec3 p){
  float h=(p.y-1.5)/2.5; if(h<0.||h>1.) return 0.;
  vec3 q=p*vec3(.75,1.1,.75)+vec3(wind,0.,0.);
  float base=vn(q)*.6+vn(q*2.03+3.1)*.27+vn(q*4.1+7.7)*.13;
  float cov=clamp((base-(1.-cover)*.9-.08)*3.2,0.,1.);
  float shape=smoothstep(0.,.1,h)*smoothstep(1.,.25+.5*cov,h);
  float er=vn(q*7.3+1.7)*.35;
  return clamp(cov*shape-er*(1.-cov),0.,1.);
}
float hg(float mu,float gg){ float k=1.+gg*gg-2.*gg*mu; return (1.-gg*gg)/(12.566*pow(k,1.5)); }
vec3 sky(vec3 rd){ float y=max(rd.y,0.); vec3 c=mix(HOR,MID,smoothstep(0.,.25,y)); c=mix(c,ZEN,smoothstep(.25,.8,y));
  float mu=max(dot(rd,sd),0.); return c*.9+SUN*(pow(mu,900.)*4.+pow(mu,12.)*.05); }
float bayer(ivec2 p){ int x=p.x&3, y=p.y&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[y*4+x]); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy);
  if(amort>.5 && full<.5 && abs(bayer(px)-mod(frame,16.))>.5){ o=texelFetch(prev,px,0); return; }
  vec2 p=uv*2.-1.;
  vec3 rd=normalize(vec3(p.x*res.x/res.y*.62,p.y*.46+.40,1.));
  vec3 col=sky(rd); float T=1.; vec3 acc=vec3(0.);
  if(rd.y>.015){
    float t0=1.5/rd.y, t1=min(4./rd.y,t0+14.);
    float dt=(t1-t0)/steps;
    float j=jitter>.5?fract(h3(vec3(px,frame))+frame*.618):.5;
    float mu=dot(rd,sd);
    float ph=nice>.5?mix(hg(mu,g),hg(mu,-.25),.25)*12.566:1.;
    for(int i=0;i<64;i++){
      if(float(i)>=steps||T<.03) break;
      vec3 pos=rd*(t0+(float(i)+j)*dt);
      float d=dens(pos);
      if(d<=0.) continue;
      float od=0.;
      for(int k=1;k<=4;k++) od+=dens(pos+sd*(.28*float(k)));
      od*=.28*3.2;
      float beer=exp(-od);
      float E=nice>.5?mix(beer,2.*beer*(1.-exp(-2.*od)),.55-.45*mu):beer;
      float hh=(pos.y-1.5)/2.5;
      vec3 amb=mix(ZEN*.35+MID*.1,vec3(.22,.25,.3),hh*hh)*(nice>.5?.5:.6);
      vec3 S=SUN*E*ph*(nice>.5?.045:.085)+amb;
      float tt=t0+(float(i)+j)*dt;
      S=mix(S,mix(HOR,MID,.5)*.75,1.-exp(-tt*.03));
      float a=1.-exp(-d*7.*dt);
      acc+=T*a*S; T*=1.-a;
    }
  }
  vec3 c=col*T+acc;
  float fog=exp(-max(0.,1.-rd.y*6.)*.0);
  o=vec4(c*fog,1.);
}`;
  const SHOW = `
uniform sampler2D img;
void main(){ vec3 c=texelFetch(img,ivec2(gl_FragCoord.xy),0).rgb; c=srgb(aces(c*.8)); o=vec4(floor(c*26.+.5)/26.,1.); }`;

  function ridge(ctx, x0, y, w, h, seed) {
    for (let x = 0; x < w; x += 2) {
      const n = U.noise1(x / 70, seed) * 0.55 + U.noise1(x / 23, seed + 4) * 0.2;
      const top = Math.round((y - h * (0.35 + n * 0.5)) / 2) * 2;
      ctx.fillStyle = '#24545a'; ctx.fillRect(x0 + x, top, 2, y - top + 40);
      if (U.hash(x, 3, seed) < 0.16) { ctx.fillStyle = '#2b5f62'; ctx.fillRect(x0 + x, top - 6, 2, 6); ctx.fillRect(x0 + x - 2, top - 2, 6, 2); }
    }
  }

  define('volumetric-clouds', {
    h: 300,
    fidelity: 'live-gpu',
    tip: 'Drag across the sky to move the sun',
    hint: 'Look at the cloud edges near the sun. On the left light only fades on its way through the cloud, so the cloud looks like smoke. On the right it also scatters forward, toward you, and the rims glow. Drag the sun behind a cloud to compare. Updating one pixel in 16 is how games pay for it.',
    params: [
      { k: 'steps', label: 'Steps per ray', min: 8, max: 64, step: 1, v: 28 },
      { k: 'cover', label: 'Coverage', min: 0.2, max: 0.95, step: 0.01, v: 0.36 },
      { k: 'g', label: 'Forward scattering (g)', min: 0, max: 0.9, step: 0.05, v: 0.7 },
      { k: 'amort', label: 'Update 1 of 16 pixels per frame', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, frame: 0, az: 0.2, el: 0.3, key: '' }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside) {
        S.az = ((I.mouse.x % 320) / 320 - 0.5) * 1.6;
        S.el = U.clamp(0.75 - (I.mouse.y - 28) / 200, 0.04, 0.8);
        S.held = true;
      } else if (I.auto && !S.held) { S.az = 0.2 + Math.sin(S.t * 0.23) * 0.3; S.el = 0.3 + 0.08 * Math.sin(S.t * 0.31); }
    },
    draw(ctx, S, P, W, H) {
      const fx = FX();
      if (!fx || !fx.init()) return fx ? fx.none(ctx, W, H) : U.clear(ctx, H);
      U.clear(ctx, H);
      const w = 160, h = 122;
      const sd = [Math.sin(S.az) * Math.cos(S.el), Math.sin(S.el), Math.cos(S.az) * Math.cos(S.el)];
      const prog = fx.program('cloud', CLOUD), show = fx.program('cloudShow', SHOW);
      const common = { sd, steps: P.steps, cover: P.cover, g: P.g, wind: S.t * 0.05 };
      const key = `${P.steps}|${P.cover}|${P.g}|${P.amort}`;
      const full = key !== S.key || !P.amort ? 1 : 0;
      S.key = key; S.frame++;
      const A = fx.target('clA' + (S.frame % 2), w, h), B = fx.target('clA' + ((S.frame + 1) % 2), w, h), L = fx.target('clL', w, h);
      fx.pass(prog, { ...common, nice: 0, jitter: 0, frame: 0, amort: 0, full: 1, prev: B }, L, w, h);
      fx.pass(prog, { ...common, nice: 1, jitter: 1, frame: S.frame, amort: P.amort ? 1 : 0, full, prev: B }, A, w, h);
      const per = P.amort ? P.steps / 16 : P.steps;
      U.pair(ctx, H, [
        { label: 'light only fades', good: false, verdict: 'flat, like smoke',
          caption: 'Light only fades with depth. Clouds turn into gray smoke with no bright rim, and even steps leave bands.' },
        { label: 'light also scatters forward', good: true, verdict: P.amort ? `${per.toFixed(1)} steps per pixel each frame` : 'bright rims near the sun',
          caption: P.amort ? 'Each frame marches one pixel in 16 and keeps the rest. Move the sun fast and the stale pixels show: that is what reprojection fixes.' : 'Forward scattering makes the rims toward the sun glow; the powder term darkens edges that face it.' },
      ], (c, width, t, b, i) => {
        fx.pass(show, { img: i ? A : L }, null, w, h);
        fx.copy(c, w, h, 0, t, width, b - t);
        ridge(c, 0, b, width, 30, 5);
        U.hero(c, 252, b - 15, { h: 16, color: C.info, face: -1 });
      });
    },
  });

  // ---------------------------------------------------------------- ocean waves
  // Lane 1: a sum of three Gerstner waves, foam where the Jacobian drops, loops when it goes negative.
  // Lane 2: a 64x64 Tessendorf FFT ocean (Phillips spectrum), one patch tiled vs three cascades.
  const N = 64;
  function fft1(re, im, off, stride, n, rev, tw) {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { const a = off + i * stride, b = off + j * stride; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let s = 0; s < n; s += size) for (let k = 0; k < half; k++) {
        const wr = tw[0][k * step], wi = tw[1][k * step];
        const a = off + (s + k) * stride, b = off + (s + k + half) * stride;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  const REV = Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 6; b++) r |= ((i >> b) & 1) << (5 - b); return r; });
  const TW = [Float32Array.from({ length: N / 2 }, (_, k) => Math.cos(2 * Math.PI * k / N)), Float32Array.from({ length: N / 2 }, (_, k) => Math.sin(2 * Math.PI * k / N))];
  function ifft2(re, im) { for (let r = 0; r < N; r++) fft1(re, im, r * N, 1, N, REV, TW); for (let c = 0; c < N; c++) fft1(re, im, c, N, N, REV, TW); }

  function cascade(L, wind, seed, amp) {
    const rnd = U.rng(seed), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
    const h0r = new Float32Array(N * N), h0i = new Float32Array(N * N), w = new Float32Array(N * N), kx = new Float32Array(N * N), kz = new Float32Array(N * N);
    const Lw = wind * wind / 9.81, dir = [Math.cos(0.5), Math.sin(0.5)];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const i = z * N + x, nx = x < N / 2 ? x : x - N, nz = z < N / 2 ? z : z - N;
      const ax = 2 * Math.PI * nx / L, az = 2 * Math.PI * nz / L, k = Math.hypot(ax, az);
      kx[i] = ax; kz[i] = az; w[i] = Math.sqrt(9.81 * k);
      if (k < 1e-6) continue;
      const kd = (ax * dir[0] + az * dir[1]) / k;
      const ph = Math.exp(-1 / (k * Lw) ** 2) / k ** 4 * kd * kd * Math.exp(-((k * L / 2000) ** 2)) * (kd < 0 ? 0.15 : 1);
      const s = Math.sqrt(ph / 2);
      h0r[i] = gauss() * s; h0i[i] = gauss() * s;
    }
    let slope2 = 0;
    for (let i = 0; i < N * N; i++) slope2 += (h0r[i] ** 2 + h0i[i] ** 2) * (kx[i] ** 2 + kz[i] ** 2);
    const scale = amp / Math.sqrt(2 * slope2 + 1e-12) * Math.min(1.4, wind / 11);
    for (let i = 0; i < N * N; i++) { h0r[i] *= scale; h0i[i] *= scale; }
    const f = { L, h0r, h0i, w, kx, kz, A: [new Float32Array(N * N), new Float32Array(N * N)], B: [new Float32Array(N * N), new Float32Array(N * N)], Cc: [new Float32Array(N * N), new Float32Array(N * N)] };
    return f;
  }
  function evolve(f, t, chop) {
    const { h0r, h0i, w, kx, kz, A, B, Cc } = f;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const i = z * N + x, j = ((N - z) % N) * N + ((N - x) % N);
      const c = Math.cos(w[i] * t), s = Math.sin(w[i] * t);
      // h(k,t) = h0(k) e^{iwt} + conj(h0(-k)) e^{-iwt}
      const hr = h0r[i] * c - h0i[i] * s + h0r[j] * c - h0i[j] * s;
      const hi = h0r[i] * s + h0i[i] * c - (h0r[j] * s + h0i[j] * c);
      const k = Math.hypot(kx[i], kz[i]) || 1;
      // pack two real fields per complex transform: F1 + i*F2
      const sxr = -kx[i] * hi, sxi = kx[i] * hr; // i*kx*h
      const szr = -kz[i] * hi, szi = kz[i] * hr;
      const dxx = kx[i] * kx[i] / k, dzz = kz[i] * kz[i] / k, dxz = kx[i] * kz[i] / k;
      A[0][i] = hr - sxi; A[1][i] = hi + sxr;
      B[0][i] = szr - dxx * hi; B[1][i] = szi + dxx * hr;
      Cc[0][i] = dzz * hr - dxz * hi; Cc[1][i] = dzz * hi + dxz * hr;
    }
    ifft2(A[0], A[1]); ifft2(B[0], B[1]); ifft2(Cc[0], Cc[1]);
    const n = N * N, out = f.out || (f.out = { h: new Float32Array(n), sx: new Float32Array(n), sz: new Float32Array(n), J: new Float32Array(n) });
    for (let i = 0; i < n; i++) {
      const sign = ((i >> 6) + (i & 63)) & 1 ? -1 : 1; // no shift needed; kept for clarity of layout
      out.h[i] = A[0][i]; out.sx[i] = A[1][i]; out.sz[i] = B[0][i];
      const jxx = 1 - chop * B[1][i], jzz = 1 - chop * Cc[0][i], jxz = -chop * Cc[1][i];
      out.J[i] = jxx * jzz - jxz * jxz;
      void sign;
    }
  }
  function sample(f, field, x, z) {
    const u = (x / f.L) * N, v = (z / f.L) * N, x0 = Math.floor(u), z0 = Math.floor(v), fx = u - x0, fz = v - z0;
    const a = ((z0 % N) + N) % N, b = (a + 1) % N, c = ((x0 % N) + N) % N, d = (c + 1) % N, F = f.out[field];
    return (F[a * N + c] * (1 - fx) + F[a * N + d] * fx) * (1 - fz) + (F[b * N + c] * (1 - fx) + F[b * N + d] * fx) * fz;
  }

  const SEA_DEEP = lin('#0e2f3f'), SEA_MID = lin('#2b4d5d'), FOAM = lin('#f3efe0'), SKY_HI = lin(DUSK.sky[1]), SKY_LO = lin(DUSK.sky[3]), SUNC = lin('#fff3cf');
  function shadeSea(img, ox, w, h, casc, t, grid) {
    const camH = 14, pitch = 0.24, f = 1.0, px = img.data, sun = [0.35, 0.22, 0.91];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x / w) * 2 - 1, v = 1 - (y / h) * 2;
      let dx = u * 0.9, dy = v * 0.48 - pitch, dz = f;
      const len = Math.hypot(dx, dy, dz); dx /= len; dy /= len; dz /= len;
      let r, g, b;
      const at = (ox + x + y * img.width) * 4;
      if (dy > -0.012) {
        const s = U.clamp(dy * 6, 0, 1);
        r = U.lerp(SKY_LO[0], SKY_HI[0], s); g = U.lerp(SKY_LO[1], SKY_HI[1], s); b = U.lerp(SKY_LO[2], SKY_HI[2], s);
      } else {
        const tt = camH / -dy, wx = dx * tt + 13, wz = dz * tt;
        let hh = 0, sx = 0, sz = 0, J = 1, tile = -1;
        for (const c of casc) { hh += sample(c, 'h', wx, wz); sx += sample(c, 'sx', wx, wz); sz += sample(c, 'sz', wx, wz); J += sample(c, 'J', wx, wz) - 1; }
        tile = Math.floor(wx / casc[0].L) * 7 + Math.floor(wz / casc[0].L) * 13;
        const fade = Math.exp(-tt / 420);
        let nx = -sx * fade, ny = 1, nz = -sz * fade; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        const vd = -(dx * nx + dy * ny + dz * nz), rx = dx + 2 * vd * nx, ry = Math.abs(dy + 2 * vd * ny), rz = dz + 2 * vd * nz;
        const F = 0.02 + 0.98 * Math.pow(1 - U.clamp(vd, 0, 1), 5);
        const s = U.clamp(ry * 4, 0, 1);
        const sr = U.lerp(SKY_LO[0], SKY_HI[0], s), sg = U.lerp(SKY_LO[1], SKY_HI[1], s), sb = U.lerp(SKY_LO[2], SKY_HI[2], s);
        const crest = U.clamp(hh * 0.25 + 0.3, 0, 1);
        const br = U.lerp(SEA_DEEP[0], SEA_MID[0], crest), bg = U.lerp(SEA_DEEP[1], SEA_MID[1], crest), bb = U.lerp(SEA_DEEP[2], SEA_MID[2], crest);
        const spec = Math.pow(Math.max(0, rx * sun[0] + ry * sun[1] + rz * sun[2]), 180) * 6;
        r = U.lerp(br, sr, F) + spec * SUNC[0]; g = U.lerp(bg, sg, F) + spec * SUNC[1]; b = U.lerp(bb, sb, F) + spec * SUNC[2];
        const foam = U.clamp((0.8 - J) * 4, 0, 1) * fade;
        if (foam > 0.35 + U.hash(x, y, 9) * 0.3) { r = FOAM[0]; g = FOAM[1]; b = FOAM[2]; }
        const haze = 1 - fade * 0.85 - 0.15;
        r = U.lerp(r, SKY_LO[0], U.clamp(haze, 0, 1) * 0.7); g = U.lerp(g, SKY_LO[1], U.clamp(haze, 0, 1) * 0.7); b = U.lerp(b, SKY_LO[2], U.clamp(haze, 0, 1) * 0.7);
        if (grid) {
          const row = img.rows || (img.rows = [new Int32Array(w), new Int32Array(w)]), cur = row[y & 1], up = row[(y + 1) & 1];
          cur[x] = tile;
          if ((x > 0 && cur[x - 1] !== tile) || (y > 0 && up[x] !== tile)) { r = 0.95; g = 0.45; b = 0.12; }
        }
      }
      const q = (c) => Math.round(Math.sqrt(U.clamp(c, 0, 1)) * 15) / 15 * 255;
      px[at] = q(r); px[at + 1] = q(g); px[at + 2] = q(b); px[at + 3] = 255;
    }
  }

  // The same water straight from above, 1.5 m per cell. Near the horizon a repeat is smaller than a pixel, here it is plain.
  const MAP_W = 72, MAP_H = 28, MAP_TONES = ['#0e2f3f', '#2b4d5d', '#5f8c96', '#f3efe0'].map((h) => hex(h).map((v) => v * 255));
  function mapSea(img, ox, oy, casc, grid) {
    const v = new Float32Array(MAP_W * MAP_H); let sum = 0;
    for (let i = 0; i < v.length; i++) { for (const c of casc) v[i] += sample(c, 'h', (i % MAP_W) * 1.5, Math.floor(i / MAP_W) * 1.5); sum += v[i] * v[i]; }
    const sd = Math.sqrt(sum / v.length) || 1, every = Math.round(casc[0].L / 1.5);
    for (let i = 0; i < v.length; i++) {
      const x = i % MAP_W, y = Math.floor(i / MAP_W), edge = grid && ((x && x % every === 0) || (y && y % every === 0));
      img.data.set(edge ? [242, 115, 31] : MAP_TONES[U.clamp(Math.floor(v[i] / sd / 0.9 + 2), 0, 3)], ((oy + y) * img.width + ox + x) * 4);
    }
  }

  function gerstner(x0, t, s) {
    const waves = [[190, 0], [97, 1.7], [53, 4.1]];
    let X = x0, Y = 0, J = 1, Ys = 0;
    waves.forEach(([lam, ph], n) => {
      const k = (2 * Math.PI) / lam, A = lam / (11 * (n + 1.3)), w = Math.sqrt(9.81 * k * 40), th = k * x0 - w * t + ph;
      const Q = s / (k * A * waves.length);
      X -= Q * A * Math.sin(th); Y += A * Math.cos(th); J -= Q * A * k * Math.cos(th); Ys += A * Math.cos(th);
    });
    return { X, Y, J, Ys };
  }

  define('ocean-waves', {
    h: 360,
    fidelity: 'live-sim',
    modelNote: 'Computes live Gerstner wave profiles and a real 64×64 2D IFFT Tessendorf Phillips-spectrum ocean on the CPU, rendered via software ray-plane shading.',
    hint: 'Top: water moves in circles, which pulls it together at the crest. So the wave gets a sharper top and a wider valley than the dotted sine. Push the steepness past 1 and the crest folds into a loop. Bottom: a sea computed from a wind. The small maps show it from above: on the left the same square comes back again and again.',
    params: [
      { k: 's', label: 'Gerstner steepness', min: 0, max: 1.6, step: 0.05, v: 0.85 },
      { k: 'wind', label: 'Wind speed (m/s)', min: 4, max: 20, step: 1, v: 11 },
      { k: 'chop', label: 'Choppiness', min: 0, max: 2, step: 0.05, v: 1.1 },
      { k: 'grid', label: 'Show patch borders', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, key: '' }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (S.key !== `${P.wind}`) {
        S.key = `${P.wind}`;
        S.one = [cascade(24, P.wind, 11, 0.17)];
        S.many = [cascade(171, P.wind, 21, 0.1), cascade(24, P.wind, 11, 0.1), cascade(6.3, P.wind, 31, 0.07)];
      }
      for (const c of [...S.one, ...S.many]) evolve(c, S.t, P.chop);

      // lane 1 measurement
      let minJ = 9, folded = 0, n = 0;
      for (let x0 = -40; x0 < W + 40; x0 += 1) { const g = gerstner(x0, S.t, P.s); minJ = Math.min(minJ, g.J); if (g.J < 0) folded++; n++; }
      const fold = folded > 0;
      const lanes = [
        { label: 'Gerstner waves', good: !fold, verdict: fold ? 'too steep: the crests fold over' : minJ < 0.5 ? 'sharp crests, wide troughs' : 'round, like a sine',
          caption: fold ? 'Too steep: the points overtake each other, the surface folds into a loop and its normals flip.' : 'Points orbit in circles: sharp crests, wide troughs. The dotted line shows plain sines with the same height.' },
        { label: 'FFT ocean', good: true, verdict: 'one 24 m patch repeats, three sizes do not',
          caption: 'Left: one patch repeats every 24 m, as the map from above shows. Right: three patch sizes with no common period.' },
      ];
      U.lanes(ctx, H, lanes, (c, w, h, i) => {
        if (i === 0) {
          U.world(c, 0, 0, w, h, { theme: 'dusk', line: h * 0.62, layers: false, seed: 3 });
          const sea = h * 0.6;
          const tops = new Array(w / 2).fill(1e9), foam = new Array(w / 2).fill(false), loops = [];
          for (let x0 = -60; x0 < w + 60; x0 += 0.5) {
            const g = gerstner(x0, S.t, P.s), col = Math.floor(g.X / 2), y = sea - g.Y;
            if (col >= 0 && col < tops.length) { if (y < tops[col]) tops[col] = y; if (g.J < 0.5 && g.Y > 0) foam[col] = true; }
            if (g.J < 0) loops.push([g.X, y]);
          }
          const bands = ['#46697a', '#2b4d5d', '#173743', '#112b36'];
          for (let k = 0; k < tops.length; k++) {
            const y0 = Math.round(tops[k] / 2) * 2;
            for (let y = y0; y < h; y += 2) { const d = (y - y0) / 26; c.fillStyle = bands[Math.min(3, Math.floor(d))]; c.fillRect(k * 2, y, 2, 2); }
            if (foam[k]) { c.fillStyle = C.ink; c.fillRect(k * 2, y0, 2, 4); if (U.hash(k, Math.floor(S.t * 8)) < 0.5) c.fillRect(k * 2, y0 - 2 - Math.floor(U.hash(k, 3) * 3) * 2, 2, 2); }
          }
          c.fillStyle = C.ink;
          for (let x = 0; x < w; x += 6) { const g = gerstner(x, S.t, 0); c.fillRect(x, Math.round((sea - g.Ys) / 2) * 2, 2, 2); }
          for (let k = 0; k < 4; k++) c.fillRect(14 + k * 6, 44, 2, 2); U.text(c, 'the same waves as plain sines', 42, 49, C.bg, 12);
          c.fillStyle = C.bad; for (const [x, y] of loops) c.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 2, 2);
          // orbiting tracers
          for (const x0 of [150, 330, 500]) {
            c.fillStyle = 'rgba(246,211,101,0.45)';
            for (let k = 1; k < 16; k++) { const p = gerstner(x0, S.t - k * 0.09, Math.min(P.s, 1)); c.fillRect(Math.round(p.X / 2) * 2, Math.round((sea - p.Y) / 2) * 2, 2, 2); }
            const g = gerstner(x0, S.t, Math.min(P.s, 1));
            c.fillStyle = C.yellow; c.fillRect(Math.round(g.X) - 2, Math.round(sea - g.Y) - 2, 4, 4);
          }
          // buoy riding the surface
          const bx = 420, g = gerstner(bx, S.t, Math.min(P.s, 1)), g2 = gerstner(bx + 4, S.t, Math.min(P.s, 1));
          c.save(); c.translate(g.X, sea - g.Y - 2); c.rotate(Math.atan2(-(g2.Y - g.Y), g2.X - g.X) * 0.8);
          c.fillStyle = C.bad; c.fillRect(-4, -14, 8, 6); c.fillStyle = C.ink; c.fillRect(-4, -8, 8, 4); c.fillStyle = C.bad; c.fillRect(-5, -4, 10, 4); c.fillStyle = C.yellow; c.fillRect(-1, -18, 2, 4);
          c.restore();
        } else {
          const lw = 160, lh = Math.floor((h - 40) / 2);
          if (!S.img || S.img.height !== lh) { S.img = new ImageData(lw * 2, lh); S.cv = document.createElement('canvas'); S.cv.width = lw * 2; S.cv.height = lh; }
          S.img.rows = null; shadeSea(S.img, 0, lw, lh, S.one, S.t, P.grid); S.img.rows = null; shadeSea(S.img, lw, lw, lh, S.many, S.t, P.grid);
          const top = lh - MAP_H - 3; mapSea(S.img, 4, top, S.one, P.grid); mapSea(S.img, lw + 4, top, S.many, P.grid);
          S.cv.getContext('2d').putImageData(S.img, 0, 0);
          U.blit(c, S.cv, 0, 28, w, lh * 2);
          c.fillStyle = C.bg; c.fillRect(w / 2 - 1, 28, 2, lh * 2);
          U.tag(c, 70, 46, 'one patch, repeated', C.bad); U.tag(c, w / 2 + 64, 46, 'three sizes', C.good);
          for (const x of [44, w / 2 + 44]) U.tag(c, x, 28 + top * 2 - 7, 'from above', C.ink);
        }
      });
    },
  });

  // ---------------------------------------------------------------- water shading
  // One opaque pass (color + depth below the water surface), then a water pass per pixel.
  const PW = 160;
  function shoreDepth(x, y) { return (x - 46 - 14 * Math.sin(y * 0.07) + y * 0.42) * 0.055; }
  function paintScene(S, h, t) {
    if (!S.scene || S.scene.height !== h) {
      S.scene = document.createElement('canvas'); S.scene.width = PW; S.scene.height = h;
      S.front = document.createElement('canvas'); S.front.width = PW; S.front.height = h;
      S.sceneImg = S.scene.getContext('2d').createImageData(PW, h);
    }
    const sand = lin(DUSK.ground[0]), wet = lin('#c9a35a'), rock = lin('#65494f'), weed = lin('#467a68');
    const g = S.scene.getContext('2d'), img = S.sceneImg, d = img.data;
    const depth = S.depth && S.depth.length === PW * h ? S.depth : (S.depth = new Float32Array(PW * h));
    for (let y = 0; y < h; y++) for (let x = 0; x < PW; x++) {
      const z = shoreDepth(x, y), i = y * PW + x, n = U.vnoise(x * 0.11, y * 0.11, 4) * 0.7 + U.vnoise(x * 0.4, y * 0.4, 6) * 0.3;
      const ripple = Math.sin(x * 0.55 + y * 0.25 + U.vnoise(x * 0.05, y * 0.05, 3) * 4) > 0.55;
      let c = z <= 0 ? sand : wet;
      if (z > 0 && ripple) c = c.map((v) => v * 1.12);
      if (z > 1.1 && n < 0.26) c = weed;
      if (z > 0.4 && n > 0.74) c = rock;
      if (z > 0 && U.hash(x, y, 7) < 0.03) c = c.map((v) => v * 0.8);
      if (z <= 0 && U.hash(x, y, 2) < 0.06) c = sand.map((v) => v * 0.82);
      if (z <= 0 && z > -0.35) c = c.map((v) => v * 0.86);
      depth[i] = z;
      const q = (v) => Math.round(Math.sqrt(U.clamp(v, 0, 1)) * 255);
      d[i * 4] = q(c[0]); d[i * 4 + 1] = q(c[1]); d[i * 4 + 2] = q(c[2]); d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    U.prop(g, 'chest', 112, Math.round(h * 0.86), 9);
    U.prop(g, 'rock', 70, Math.round(h * 0.7), 10);
    U.prop(g, 'rock', 140, Math.round(h * 0.55), 8);
    for (let k = 0; k < 3; k++) { const fx = (t * (10 + k * 4) + k * 60) % 200 - 20, fy = h * (0.6 + k * 0.12); g.fillStyle = k ? C.accent : C.yellow; g.fillRect(Math.round(fx), Math.round(fy), 4, 2); g.fillRect(Math.round(fx) - 2, Math.round(fy) - 1, 2, 4); }
    // foreground: the pier and its posts stand in front of the water surface
    const f = S.front.getContext('2d'); f.clearRect(0, 0, PW, h);
    const deckY = Math.round(h * 0.3);
    f.fillStyle = '#5b4238'; f.fillRect(92, deckY, 68, 6); f.fillStyle = '#765646'; for (let x = 92; x < 160; x += 6) f.fillRect(x, deckY, 5, 4);
    f.fillStyle = '#3c2a29'; for (const px of [98, 120, 142]) f.fillRect(px, deckY + 6, 4, Math.round(h * 0.28));
    U.hero(f, 128, deckY, { h: 14, color: C.info, face: -1 });
    g.drawImage(S.front, 0, 0);
    const fr = f.getImageData(0, 0, PW, h).data, sc = g.getImageData(0, 0, PW, h).data;
    for (let i = 0; i < PW * h; i++) if (fr[i * 4 + 3] > 0) depth[i] = -1;
    S.color = sc; S.frontPx = fr;
  }

  function shadeWater(S, out, ox, h, t, P, smart) {
    const col = S.color, depth = S.depth, px = out.data, absorb = [0.45 * P.absorb, 0.16 * P.absorb, 0.05 * P.absorb];
    const inscat = lin('#1d5a78'), tint = lin('#2c7d8a'), skyA = lin(DUSK.sky[1]), skyB = lin(DUSK.sky[3]), foamC = lin('#f3efe0');
    let smear = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < PW; x++) {
      const i = y * PW + x, at = (y * out.width + ox + x) * 4, z = depth[i];
      let r, g, b;
      if (z <= 0) { r = col[i * 4] / 255; g = col[i * 4 + 1] / 255; b = col[i * 4 + 2] / 255; r *= r; g *= g; b *= b; }
      else {
        const nx = Math.sin(x * 0.45 + t * 2.1 + Math.sin(y * 0.3 + t)) * 0.6 + U.vnoise(x * 0.2 + t, y * 0.2, 8) - 0.5;
        const ny = Math.cos(y * 0.5 - t * 1.7 + Math.sin(x * 0.2)) * 0.6 + U.vnoise(x * 0.2, y * 0.2 - t, 9) - 0.5;
        let sx = Math.round(x + nx * P.refract), sy = Math.round(y + ny * P.refract * 0.7);
        sx = U.clamp(sx, 0, PW - 1); sy = U.clamp(sy, 0, h - 1);
        let j = sy * PW + sx;
        if (depth[j] < 0) { if (smart && P.fix) { j = i; } else smear++; }
        let rr = col[j * 4] / 255, gg = col[j * 4 + 1] / 255, bb = col[j * 4 + 2] / 255; rr *= rr; gg *= gg; bb *= bb;
        if (!smart) { r = U.lerp(rr, tint[0], 0.55); g = U.lerp(gg, tint[1], 0.55); b = U.lerp(bb, tint[2], 0.55); }
        else {
          const path = Math.max(0, depth[j] > 0 ? depth[j] : z) * 1.4;
          const T = absorb.map((a) => Math.exp(-a * path));
          r = rr * T[0] + inscat[0] * (1 - T[0]); g = gg * T[1] + inscat[1] * (1 - T[1]); b = bb * T[2] + inscat[2] * (1 - T[2]);
          const cos = U.clamp(0.22 + (y / h) * 0.7 + nx * 0.05, 0, 1), F = 0.02 + 0.98 * Math.pow(1 - cos, 5);
          const s = U.clamp(1 - y / h + ny * 0.1, 0, 1);
          r = U.lerp(r, U.lerp(skyB[0], skyA[0], s), F); g = U.lerp(g, U.lerp(skyB[1], skyA[1], s), F); b = U.lerp(b, U.lerp(skyB[2], skyA[2], s), F);
          if (nx > 0.62 && ny > 0.35) { r += 0.35; g += 0.32; b += 0.25; }
          const edge = P.foam > 0 ? 1 - z / P.foam : -1;
          const wave = 0.5 + 0.5 * Math.sin(t * 2.4 - z * 18 + U.vnoise(x * 0.3, y * 0.3, 5) * 3);
          if (edge > 0 && edge * wave > 0.35 + U.hash(x, y, Math.floor(t * 6)) * 0.25) { r = foamC[0]; g = foamC[1]; b = foamC[2]; }
        }
      }
      const fr = S.frontPx[i * 4 + 3];
      if (fr > 0) { r = col[i * 4] / 255; g = col[i * 4 + 1] / 255; b = col[i * 4 + 2] / 255; r *= r; g *= g; b *= b; }
      const q = (c) => Math.round(Math.sqrt(U.clamp(c, 0, 1)) * 20) / 20 * 255;
      px[at] = q(r); px[at + 1] = q(g); px[at + 2] = q(b); px[at + 3] = 255;
    }
    return smear;
  }

  define('water-shading', {
    h: 300,
    fidelity: 'live-sim',
    modelNote: 'Runs a live 2D CPU pixel pass over a synthetic shore depth buffer to compute per-channel Beer absorption, depth-checked refraction, Fresnel reflection, and shoreline foam.',
    hint: 'Both halves use the same scene: an opaque pass with color and depth below the surface, then a water pass. The left one tints everything the same and refracts without looking at depth, so the pier posts smear into the water. The right one reads the depth buffer: color fades per channel with depth (red first), refraction skips samples that are in front of the water, foam lines the shore, and Fresnel adds sky reflection at grazing angles.',
    params: [
      { k: 'absorb', label: 'Absorption', min: 0.2, max: 3, step: 0.05, v: 1 },
      { k: 'refract', label: 'Refraction offset (px)', min: 0, max: 8, step: 0.5, v: 5 },
      { k: 'foam', label: 'Foam width (m)', min: 0, max: 0.8, step: 0.05, v: 0.35 },
      { k: 'fix', label: 'Depth check on refraction', type: 'bool', v: true },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const h = Math.round((H - 56) / 2);
      paintScene(S, h, S.t);
      if (!S.out || S.out.height !== h) { S.out = new ImageData(PW * 2, h); S.cv = document.createElement('canvas'); S.cv.width = PW * 2; S.cv.height = h; }
      const a = shadeWater(S, S.out, 0, h, S.t, P, false), b = shadeWater(S, S.out, PW, h, S.t, P, true);
      S.cv.getContext('2d').putImageData(S.out, 0, 0);
      U.pair(ctx, H, [
        { label: 'flat tint, blind refraction', good: false, verdict: `one tint · ${a} px smeared`,
          caption: 'Every depth gets the same tint, so you cannot read the slope, and refracted samples pull the pier posts into the water.' },
        { label: 'depth-aware water', good: b === 0, verdict: `${b} px smeared · fades red first · foam ${P.foam} m`,
          caption: 'Depth drives per-channel absorption and shoreline foam; refraction falls back to the unbent pixel when the sample is in front of the water.' },
      ], (c, width, top, base, i) => {
        c.save(); c.imageSmoothingEnabled = false;
        c.drawImage(S.cv, i * PW, 0, PW, h, 0, top, width, base - top);
        c.restore();
      });
    },
  });
})();
