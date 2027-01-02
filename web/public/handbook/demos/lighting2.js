// Lighting and frame diagnostics. All image calculations use small, nearest-scaled canvases.
(() => {
  const { define, U } = window.Demo;
  const { C, mix, clamp } = U, TAU = Math.PI * 2;
  const tick = (S, dt) => { S.t += dt; };
  function surface(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    return cv.getContext('2d', { willReadFrequently: true });
  }
  function box(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  const display = x => 255 * Math.sqrt(clamp(x, 0, 1));

  // Equal-area panorama: longitude across, direction.y down from +1 to -1.
  // Each texel subtends the same solid angle. Project it once onto the nine
  // terms of the order-2 clamped-cosine kernel, including the Lambert 1/pi.
  function probe() {
    if (probe.cache) return probe.cache;
    const c = surface(256, 128);
    U.world(c, 0, 0, 256, 64, { theme: 'snow', sun: false, line: 64, layers: false });
    box(c, 0, 0, 256, 64, C.blue + '35');
    for (let y = 64; y < 128; y += 4) box(c, 0, y, 256, 4, mix(C.accent, C.bg, .18 + .009 * (y - 64)));
    for (let x = 0; x < 256; x += 32) {
      box(c, x, 64, 16, 4, C.bg + '50');
      box(c, x + 16, 68, 16, 6, C.bg + '50');
    }
    const sky = c.getImageData(0, 0, 256, 128), sh = new Float32Array(27);
    const map = new Float32Array(256 * 128 * 3);
    let sun = 0;
    for (let j = 0; j < 128; j++) {
      const y = 1 - (j + .5) / 64, r = Math.sqrt(1 - y * y);
      for (let i = 0; i < 256; i++) {
        const a = TAU * ((i + .5) / 256 - .5), x = r * Math.sin(a), z = r * Math.cos(a);
        const k = j * 256 + i, power = y * .6 + z * .8 > .985 ? 23 : 0;
        sun += power * 4 / 32768;
        const basis = [1, 2*x, 2*y, 2*z, 3.75*x*y, 3.75*y*z, 3.75*z*x, .9375*(x*x-z*z), .3125*(3*y*y-1)];
        for (let b = 0; b < 3; b++) {
          const L = (sky.data[4*k+b] / 255) ** 2 * (y > 0 ? [.8, 1.05, 1.55][b] : 1) + power * [1, .86, .58][b];
          map[3*k+b] = L;
          if (power) sky.data[4*k+b] = 255;
          for (let m = 0; m < 9; m++) sh[9*b+m] += basis[m] * L / 32768;
        }
      }
    }
    c.putImageData(sky, 0, 0);
    // A box-filtered pyramid for progressively rougher metal.
    const levels = [map];
    for (let w = 128; w >= 8; w /= 2) {
      const src = levels.at(-1), dst = new Float32Array(w * w / 2 * 3);
      for (let j = 0; j < w / 2; j++) for (let i = 0; i < w; i++) for (let b = 0; b < 3; b++) {
        const k = (j * 4 * w + 2 * i) * 3 + b;
        dst[(j*w+i)*3+b] = (src[k] + src[k+3] + src[k+6*w] + src[k+6*w+3]) / 4;
      }
      levels.push(dst);
    }
    return probe.cache = { sky: c.canvas, sh, levels, sun };
  }

  function irradiance(s, i, x, y, z) {
    return s[i] + s[i+1]*x + s[i+2]*y + s[i+3]*z + s[i+4]*x*y + s[i+5]*y*z +
      s[i+6]*z*x + s[i+7]*(x*x-z*z) + s[i+8]*(3*y*y-1);
  }

  function balls(S, P, ibl, angle) {
    const { levels, sh, sun } = S.env, data = S.img.data;
    const ca = Math.cos(angle), sa = Math.sin(angle), w = 256 >> P.mip;
    const inside = P.room, leak = inside && !P.occlude;
    let total = 0, count = 0;
    for (const metal of [true, false]) {
      const r = metal ? 34 : 29, cx = metal ? 42 : 116;
      for (let j = -r; j < r; j++) for (let i = -r; i < r; i++) {
        const x = (i + .5) / r, y = -(j + .5) / r, zz = 1 - x*x - y*y;
        if (zz <= 0) continue;
        const z = Math.sqrt(zz), nx = x*ca - z*sa, nz = z*ca + x*sa;
        const rx = 2*x*z, ry = 2*y*z, rz = 2*zz - 1;
        const u = (.5 + (Math.atan2(rx, rz) - angle) / TAU + 1) % 1;
        const at = (Math.floor((1-ry)*w/4)*w + Math.floor(u*w))*3;
        const ndl = Math.max(0, .6*y + .8*nz);
        const hit = .6*ry + .8*(rz*ca + rx*sa) > .985;
        const pixel = ((72-r+j)*160 + cx+i)*4;
        for (let b = 0; b < 3; b++) {
          const key = sun * [1, .86, .58][b];
          let L = metal ? .07 + (hit ? 1 : 0) : .14 + .62*ndl;
          if (ibl) {
            L = metal ? levels[P.mip][at+b] : Math.max(0, irradiance(sh, 9*b, nx, y, nz));
            if (P.twice) L += metal ? (hit ? 23 : 0) : key*ndl;
          }
          if (inside && !(ibl && metal && leak)) L = .003 * (1 + y*.5);
          if (metal) { total += L; count++; }
          data[pixel+b] = display(L * (metal ? .95 : .9) * (1 - .5 * Math.max(0, -y) ** 6));
        }
        data[pixel+3] = 255;
      }
    }
    S.buf[ibl].putImageData(S.img, 0, 0);
    return total / count;
  }

  define('image-based-lighting', {
    h: 304,
    hint: 'The sky above the shelf is a moving light map. Chrome reads one reflected direction. White paint averages the hemisphere with nine spherical harmonic terms. Blur the reflection, count the sun twice, or close the shutters and check for a sky leak. The meter averages the linear RGB on the chrome ball before display clipping.',
    params: [
      { k: 'mip', label: 'Reflection mip', min: 0, max: 5, step: 1, v: 0 },
      { k: 'twice', label: 'Sun in map + directional', type: 'bool', v: false },
      { k: 'room', label: 'Close shutters', type: 'bool', v: false },
      { k: 'occlude', label: 'Specular occlusion', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, env: probe(), buf: [surface(160, 72), surface(160, 72)], img: new ImageData(160, 72) }),
    update: tick,
    draw(ctx, S, P, W, H) {
      const angle = 1.15 * Math.sin(S.t * .94 - 1.3), issue = P.room ? !P.occlude : P.twice;
      const panels = [
        { label: 'Flat ambient + sun', good: false, caption: 'The metal has a glint but no surroundings.' },
        { label: P.room ? 'Outdoor probe indoors' : 'Image-based lighting', good: !issue,
          caption: P.room ? issue ? 'Sky leaks through the closed shutters.' : 'Occlusion blocks the outdoor reflection.' :
            issue ? 'A second sun overexposes the white paint.' : 'One sky lights both the chrome and the paint.' },
      ];
      panels.forEach((p, i) => {
        p.verdict = 'Chrome mean ' + balls(S, P, i, angle).toFixed(3) + (i && !P.room ? (P.twice ? ' · 2 suns' : ' · 1 sun') : '');
      });
      U.pair(ctx, H, panels, (c, w, top, base, i) => {
        U.wall(c, 0, top, w, base-top, U.themes.castle.ground[2]);
        if (!P.room) {
          const left = Math.round(-96 + angle * 512 / TAU);
          U.blit(c, S.env.sky, left, top, 512, 256);
          box(c, 0, top+126, w, 8, C.bg);
        }
        for (const x of [0, 306]) U.wall(c, x, top, 14, 174, U.themes.castle.ground[1]);
        for (let j = 0; j < 6; j++) box(c, 0, 190+j*10, w, 10, mix(C.accent, C.bg, .39 + .035*j));
        U.wall(c, 0, 244, w, 32, U.themes.castle.ground[2]);
        for (const x of [84, 232]) {
          U.shadow(c, x, 226, 0, 102);
          U.shadow(c, x, 228, 0, 68);
        }
        if (P.room) box(c, 0, top, w, base-top, C.bg + 'bd');
        U.blit(c, S.buf[i].canvas, 0, 84, 320, 144);
      });
    },
  });


  // Rasterize the emitter on the mirror's pixel grid. With the same flux,
  // each covered sample gets 1/N of the energy. Bloom is display-only.
  function emitter(shape, size) {
    const c = surface(81, 41), img = c.createImageData(81, 41);
    const r = Math.round(size * 15);
    let pixels = 0;
    for (let y = -20; y <= 20; y++) for (let x = -40; x <= 40; x++) {
      const on = shape === 'Point' ? !x && !y :
        shape === 'Sphere' ? x*x + y*y <= r*r :
        shape === 'Tube' ? Math.abs(x) <= 2*r && Math.abs(y) <= 2 :
        Math.abs(x) <= 1.55*r && Math.abs(y) <= r && Math.abs(x) > 1 && Math.abs(y) > 1;
      if (!on) continue;
      pixels++;
      const k = ((20+y)*81+40+x)*4;
      img.data.fill(255, k, k+4);
    }
    c.putImageData(img, 0, 0);
    const peak = 1152 / pixels;
    c.globalCompositeOperation = 'source-in';
    box(c, 0, 0, 81, 41, mix(C.accent, C.ink, peak / (peak + .45)));
    return { cv: c.canvas, pixels, peak };
  }

  function lampRoom(c, lamp, lit, t) {
    const x = 192, y = 88, floor = 158, reflected = 2 * floor - y;
    U.wall(c, 0, 28, 320, 130, U.themes.castle.ground[2]);
    for (const px of [6, 284]) U.wall(c, px, 28, 30, 130, U.themes.castle.ground[1]);
    box(c, 0, 28, 320, 130, C.bg + '8a');
    box(c, 0, floor, 320, 126, mix(C.bg, C.violet, .11));
    for (let j = 0; j < 6; j++) {
      box(c, 0, floor + j*j*4, 320, 2, C.bg + '70');
      U.pixelLine(c, j*60+10, floor, j*96-80, 284, C.bg + '65');
    }
    if (lit) {
      U.glow(c, x, y, 154, C.accent, .88);
      c.save(); c.translate(x, floor+8); c.scale(1, .34);
      U.glow(c, 0, 0, 200, C.accent, .8);
      c.restore();
    }
    box(c, x-3, 28, 6, y-28, C.bg);
    box(c, x-8, y-12, 16, 12, C.line);
    box(c, 0, floor-8, 320, 8, C.bg);
    const bob = Math.round(2*Math.sin(t*3));
    for (const flip of [1, -1]) {
      c.save();
      c.translate(0, floor+8); c.scale(1, flip);
      if (flip < 0) c.globalAlpha = .33;
      U.prop(c, 'crate', 14, -4, 44);
      U.hero(c, 68, 0, { h: 70+bob, color: C.accent });
      c.restore();
    }
    U.shadow(c, 68, floor+8, 0, 56);
    if (!lit) box(c, 0, 28, 320, 256, C.bg + 'ba');
    for (const cy of [y, reflected]) {
      const mirror = cy === reflected;
      U.glow(c, x, cy, lamp.pixels === 1 ? 29 : 78, C.yellow, mirror ? .36 : .63);
      c.save();
      if (mirror) c.globalAlpha = .88;
      U.blit(c, lamp.cv, x-81, cy-41, 162, 82);
      c.restore();
      if (!mirror && lamp.pixels === 1) U.shape(c, x-5, cy-5, 10, 10, C.ink);
    }
  }

  const shapes = ['Window', 'Tube', 'Sphere'];
  define('area-lights', {
    h: 312,
    hint: 'Look at the mirror floor. Spread a fixed amount of light over more pixels and the peak falls. The line below each view counts the pixels of the lamp in the mirror and how bright they are. Switch to an emissive mesh to separate seeing a bright surface in a mirror from lighting the wall through global illumination.',
    params: [
      { k: 'shape', label: 'Emitter', type: 'select', options: ['Cycle', ...shapes, 'Point'], v: 'Cycle' },
      { k: 'size', label: 'Source size', min: .25, max: 1.25, step: .05, v: 1 },
      { k: 'mesh', label: 'Emissive mesh only', type: 'bool', v: false },
      { k: 'gi', label: 'GI from mesh', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, point: emitter('Point', 0) }),
    update: tick,
    draw(ctx, S, P, W, H) {
      const shape = P.shape === 'Cycle' ? shapes[Math.floor(S.t/1.9)%3] : P.shape;
      if (S.key !== shape + P.size) {
        S.lamp = emitter(shape, P.size);
        S.key = shape + P.size;
      }
      const lit = !P.mesh || P.gi;
      const result = l => 'Mirror image: ' + l.pixels + (l.pixels === 1 ? ' pixel, ' : ' pixels, ') + (l.peak < 10 ? l.peak.toFixed(1) : Math.round(l.peak)) + '× white';
      U.pair(ctx, H, [
        { label: 'Point light', good: false, verdict: result(S.point), caption: 'A smooth floor reflects a single bright dot.' },
        { label: shape + (P.mesh ? ' mesh' + (P.gi ? ' + GI' : '') : ' light'), good: lit && shape !== 'Point', verdict: result(S.lamp),
          caption: !lit ? 'The mesh reflects in the floor but leaves the wall dark.' : 'The mirror shows the source shape. Try resizing it.' },
      ], (c, w, top, base, i) => lampRoom(c, i ? S.lamp : S.point, !i || lit, S.t));
    },
  });


  // Krystek's Planckian locus in 1960 UCS, then XYZ -> linear sRGB.
  function kelvin(T) {
    const u = (.860117757 + 1.54118254e-4*T + 1.28641212e-7*T*T) / (1 + 8.42420235e-4*T + 7.08145163e-7*T*T);
    const v = (.317398726 + 4.22806245e-5*T + 4.20481691e-8*T*T) / (1 - 2.89741816e-5*T + 1.61456053e-7*T*T);
    const X = 1.5*u/v, Z = (4-u-10*v)/(2*v);
    return [3.2406*X-1.5372-.4986*Z, -.9689*X+1.8758+.0415*Z, .0557*X-.204+1.057*Z];
  }
  const white = kelvin(6500);

  function meterScene(office, moon) {
    const c = surface(160, 120);
    if (office) {
      U.world(c, 0, 0, 160, 120, { theme: 'lab', line: 99, ground: true });
      U.wall(c, 0, 0, 160, 98, mix(C.violet, C.line, .55));
      box(c, 78, 0, 4, 16, C.bg);
      U.shape(c, 50, 14, 60, 7, C.bg);
      box(c, 53, 21, 54, 5, C.ink);
      U.glow(c, 80, 26, 80, C.ink, .68);
      U.prop(c, 'server', 153, 98, 52);
      U.prop(c, 'crate', 8, 98, 32);
    } else {
      U.world(c, 0, 0, 160, 120, { theme: moon ? 'night' : 'dusk', line: 98, ground: true, sun: false });
      U.circle(c, 108, 25, 14, C.ink);
      U.glow(c, 108, 25, 36, C.ink, .6);
      U.prop(c, 'tree', 8, 98, 62);
      U.prop(c, 'rock', 145, 98, 14);
    }
    U.shadow(c, 65, 98, 0, 96);
    U.hero(c, 47, 98, { h: 60, color: C.accent });
    box(c, 99, 76, 5, 22, C.line);
    box(c, 91, 95, 21, 3, C.bg);
    box(c, 81, 44, 41, 38, C.bg);
    box(c, 83, 46, 37, 34, C.ink);
    // The inset is an 18% neutral reflector in linear space.
    const src = c.getImageData(0, 0, 160, 120);
    for (let y = 48; y < 78; y++) for (let x = 85; x < 118; x++) {
      const k = (y*160+x)*4;
      src.data.fill(Math.round(display(.18)), k, k+3);
    }
    return { c, src: src.data, out: c.createImageData(160, 120), lut: new Uint8ClampedArray(768) };
  }

  function expose(scene, gain, tint) {
    const { c, src, out, lut } = scene, d = out.data;
    for (let b = 0; b < 3; b++) for (let i = 0; i < 256; i++) {
      lut[256*b+i] = display((i/255)**2 * gain * tint[b]);
    }
    for (let k = 0; k < src.length; k += 4) {
      d[k] = lut[src[k]]; d[k+1] = lut[256+src[k+1]]; d[k+2] = lut[512+src[k+2]]; d[k+3] = 255;
    }
    c.putImageData(out, 0, 0);
    return c.canvas;
  }

  const presets = ['Sun', 'Office', 'Moon', 'Manual'];
  define('light-units', {
    h: 296,
    hint: 'Both views share a camera. Watch the EV100 change from 14.6 outdoors to 8.5 indoors. Each room has a gray card that should sit near 18% of white. Over 100% it turns white, and close to 0% it is black. One stop halves the number. Try moonlight at EV −4, or move an 800 lm bulb from one metre to two. Kelvin changes the lamp tint.',
    params: [
      { k: 'camera', label: 'Camera', type: 'select', options: ['Tour', ...presets], v: 'Tour' },
      { k: 'ev', label: 'EV100', min: -6, max: 18, step: .1, v: 14.6 },
      { k: 'sky', label: 'Outside', type: 'select', options: ['Sun', 'Overcast', 'Moon', 'Arbitrary 3.0'], v: 'Sun' },
      { k: 'lamp', label: 'Inside', type: 'select', options: ['Office', '800 lm bulb'], v: 'Office' },
      { k: 'dist', label: 'Bulb distance', min: .25, max: 4, step: .25, v: 1, unit: ' m' },
      { k: 'temp', label: 'Lamp (K)', type: 'select', options: ['1850', '2700', '5600', '6500', '10000'], v: '6500' },
    ],
    visible: (p, P) => (p.k !== 'ev' || P.camera === 'Manual') && (p.k !== 'dist' || P.lamp !== 'Office'),
    init: () => ({ t: 0, views: {} }),
    update: tick,
    draw(ctx, S, P, W, H) {
      const phase = U.beat(S.t, [['sun', 2.1], ['open', 1], ['office', 2.1], ['close', 1]]);
      const ev = P.camera === 'Tour' ? [14.6, 14.6-6.1*phase.u, 8.5, 8.5+6.1*phase.u][phase.i] :
        [14.6, 8.5, -4, P.ev][presets.indexOf(P.camera)];
      const bulb = P.lamp !== 'Office', moon = P.sky === 'Moon', arbitrary = P.sky === 'Arbitrary 3.0';
      const lux = [moon ? .25 : arbitrary ? 3 : P.sky === 'Sun' ? 100000 : 1000, bulb ? 800/(4*Math.PI*P.dist**2) : 500];
      const gain = lux.map(e => e / (Math.PI * 1.2 * 2**ev));
      const tint = kelvin(+P.temp).map((v, b) => Math.max(0, v / white[b]));
      const views = gain.map((g, i) => {
        const card = .18*g;
        return {
          label: (i ? P.lamp : P.sky) + (i || !arbitrary ? ' · ' + (i && bulb ? lux[i].toFixed(1) : lux[i]) + ' lx' : ''),
          good: card >= .035 && card < .5,
          verdict: 'EV ' + ev.toFixed(1) + ' · gray card at ' + (card < .001 ? 'under 0.1' : card < .1 ? (card * 100).toFixed(1) : Math.round(card * 100)) + '% of white',
          caption: i ? bulb ? 'Twice the distance gives a quarter of the lux.' : 'The office gets 500 lux at the card.' :
            arbitrary ? 'An arbitrary sun breaks the daylight ratio.' : 'Both cameras use the same exposure.',
        };
      });
      U.pair(ctx, H, views, (c, w, top, base, i) => {
        const cv = expose(Demo.art.keep(S.views, i ? 'office' : moon ? 'moon' : 'sun', () => meterScene(!!i, !!moon)), gain[i], i ? tint : [1,1,1]);
        U.blit(c, cv, 0, top, w, base-top);
      });
    },
  });


  // Temporal resolve of one luminous layer over a stationary background.
  // One scalar per pixel suffices here: both the ship and railing emit cyan.
  const TW = 320, TH = 60, N = TW*TH;
  function halton(n, base) {
    let sum = 0, weight = 1;
    while (n) {
      weight /= base;
      sum += n % base * weight;
      n = Math.floor(n/base);
    }
    return sum;
  }
  function shipPixels() {
    const c = surface(36, 28);
    U.prop(c, 'ship', 18, 28, 28);
    return c.getImageData(0, 0, 36, 28).data;
  }

  function temporalState() {
    const sprite = shipPixels();
    const history = () => ({
      old: new Float32Array(N), next: new Float32Array(N), trail: 0, flicker: 0,
    });
    return {
      x: 110, dx: 0, frame: 0, dir: 1, sprite, layers: [history(), history()],
      prev: new Float32Array(N), sample: new Float32Array(N),
      buf: surface(TW, TH), img: new ImageData(TW, TH),
    };
  }

  function sampleFrame(S, P, dt) {
    // The picture of the ship may still be on its way when the demo starts.
    if (!S.sprite.some((v, i) => i % 4 === 3 && v)) S.sprite = shipPixels();
    const old = S.x, step = S.dir * P.speed * dt * 60;
    S.x = clamp(S.x + step, 3, TW-39);
    S.dx = Math.round(S.x) - Math.round(old);
    if (S.x === 3 || S.x === TW-39) S.dir *= -1;
    const j = S.frame % 16 + 1, jx = halton(j, 2), jy = halton(j, 3);
    S.frame++;
    const a = S.sample;
    a.fill(0);
    for (let y = 6; y < 36; y++) for (let x = Math.floor(S.x); x < S.x+36; x++) {
      const u = Math.floor(x + jx - S.x), v = Math.floor(y + jy - 6.35);
      if (u < 0 || u >= 36 || v < 0 || v >= 28) continue;
      const k = (v*36 + (S.dir > 0 ? u : 35-u))*4;
      if (S.sprite[k+3]) a[y*TW+x] = (S.sprite[k]+S.sprite[k+1]+S.sprite[k+2])/640;
    }
    for (let y = 38; y < 53; y++) for (let x = 1; x < TW-1; x++) {
      if ((x+jx+.09*y) % 6.4 < .68 || y === 40 || y === 50) a[y*TW+x] = .62;
    }
  }

  function resolve(S, P, layer, vectors) {
    const { sample: a, prev, dx } = S, { old, next } = layer;
    let diff = 0, trail = 0;
    const x0 = Math.floor(S.x), x1 = x0+36, margin = P.clip;
    for (let y = 1; y < TH-1; y++) for (let x = 1; x < TW-1; x++) {
      const k = y*TW+x, v = a[k], moving = y < 36 && v > 0;
      const from = k - (vectors && moving ? dx : 0);
      let h = old[from];
      // A revealed background sample cannot inherit the ship's history.
      if (S.frame === 1 || (vectors && y < 36 && !!prev[from] !== !!v)) h = v;
      if (Math.abs(h - v) > margin) {
        let lo = v, hi = v;
        for (let row = k-TW; row <= k+TW; row += TW) {
          lo = Math.min(lo, a[row-1], a[row], a[row+1]);
          hi = Math.max(hi, a[row-1], a[row], a[row+1]);
        }
        h = clamp(h, lo-margin, hi+margin);
      }
      next[k] = h*P.history + v*(1-P.history);
      if (y >= 38 && y < 53) diff += Math.abs(next[k]-old[k]);
      if (y < 36 && next[k] > .08) trail = Math.max(trail, S.dir > 0 ? x0-x : x-x1);
    }
    layer.flicker = .9*layer.flicker + .1*diff*255/(TW*15);
    layer.trail = trail;
    layer.next = old;
    layer.old = next;
  }

  const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i+2), 16));
  const cyan = channels(C.info), paper = channels(C.ink);
  function drawResolve(c, S, layer, velocity, dx) {
    const d = S.img.data;
    for (let k = 0; k < N; k++) {
      const v = layer.old[k], j = k*4;
      if (velocity) {
        d[j+3] = k < TW*36 && S.prev[k] ? Math.min(255, Math.abs(dx)*45+35) : 0;
      } else {
        for (let b = 0; b < 3; b++) d[j+b] = U.lerp(cyan[b], paper[b], v);
        d[j+3] = 255 * Math.min(1, v*1.3);
      }
    }
    S.buf.putImageData(S.img, 0, 0);
    if (velocity) {
      S.buf.globalCompositeOperation = 'source-in';
      box(S.buf, 0, 0, TW, TH, dx ? (dx > 0 ? C.accent : C.info) : C.line);
      S.buf.globalCompositeOperation = 'source-over';
      box(c, 0, 28, 640, 120, C.bg2);
    } else {
      U.world(c, 0, 28, 640, 120, { theme: 'night', line: 106, ground: true, sun: false });
      for (const x of [16, 156, 296, 436, 576]) {
        box(c, x, 100, 6, 34, C.line);
        box(c, x-2, 98, 10, 4, C.accent);
      }
    }
    U.blit(c, S.buf.canvas, 0, 28, 640, 120);
  }

  define('temporal-reprojection', {
    h: 320,
    hint: 'Both views mix a little of each new frame into the old ones, which keeps the thin fence smooth. Above, the old color comes from the same spot on the screen, so the moving ship turns into a ghost. Below, a motion vector says where the ship was. Set the clip margin to 0: the ghost goes away, and the fence starts to flicker. Set the history to 0 to see one raw frame.',
    params: [
      { k: 'motion', label: 'Motion vectors (lower view)', type: 'bool', v: true },
      { k: 'speed', label: 'Speed at 60 Hz', min: 0, max: 10, step: .5, v: 3, unit: ' px/frame' },
      { k: 'history', label: 'History weight', min: 0, max: .98, step: .01, v: .93 },
      { k: 'clip', label: 'Clip margin', min: 0, max: 1, step: .01, v: .6 },
      { k: 'velocity', label: 'Velocity view', type: 'bool', v: false },
    ],
    init: temporalState,
    update(S, dt, P) {
      sampleFrame(S, P, dt);
      resolve(S, P, S.layers[0], false);
      resolve(S, P, S.layers[1], P.motion);
      const tmp = S.prev; S.prev = S.sample; S.sample = tmp;
    },
    draw(ctx, S, P, W, H) {
      const lanes = S.layers.map((l, i) => {
        const tracked = i && P.motion;
        return {
          label: tracked ? 'Reads the old frame where the ship was' : 'Reads the old frame at the same spot', good: !!tracked,
          verdict: P.velocity ? 'speed ' + (tracked ? Math.abs(S.dx) : 0) + ' px/frame' :
            'ghost ' + l.trail + ' px long',
          caption: (tracked ? 'The history follows the ship, and what the ship uncovers starts again.' : 'Old samples stay where they were, so the ship smears.') + ' The fence changes by ' + l.flicker.toFixed(1) + ' of 255 from frame to frame.',
        };
      });
      U.lanes(ctx, H, lanes, (c, w, h, i) => drawResolve(c, S, S.layers[i], P.velocity, i && P.motion ? S.dx : 0));
    },
  });


  // A synthetic replay. Shadow-map resolution and vertex work stay fixed.
  // The other three passes shade the scaled target, so their cost follows area.
  const passes = [
    { name: 'Shadow', color: C.violet, ms: 2.1, draws: 46, target: 'D32', fixed: true },
    { name: 'G-buffer', color: C.blue, ms: 3.2, draws: 119, target: 'RGBA8 × 3', fixed: true },
    { name: 'Lighting', color: C.yellow, ms: 3, draws: 8, target: 'RGBA16F' },
    { name: 'Smoke', color: C.bad, ms: 10.8, draws: 64, target: 'RGBA16F' },
    { name: 'Post', color: C.teal, ms: .9, draws: 3, target: 'RGBA8' },
  ];
  function capture(S, P) {
    const guided = P.order === 'Guided' && S.pick == null && !P.fix;
    const beat = U.beat(S.t, [['guess', 1.7], ['rank', 2], ['fix', 3]]);
    const sorted = guided ? beat.i > 0 : P.order === 'Longest first';
    const scale = P.scale / 100;
    const rows = passes.map((p, i) => ({ ...p, i, cost: p.ms * (p.fixed ? 1 : scale*scale) }));
    const rank = [...rows].sort((a, b) => b.cost-a.cost);
    const chosen = rows[S.pick ?? (sorted || P.fix ? rank[0].i : 4)];
    const fix = P.fix || (guided && beat.i !== 1);
    let sum = 0, full = 0, half = 0;
    for (const p of rows) {
      const factor = fix && chosen === p ? .5 : 1;
      full += p.ms*factor;
      half += p.ms*factor*(p.fixed ? 1 : .25);
      p.start = sum;
      p.now = p.cost*factor;
      sum += p.now;
    }
    return { rows, list: sorted ? rank : rows, sorted, chosen, sum, full, half,
      saved: chosen.cost-chosen.now, score: (full-half)/(.75*full) };
  }

  function previewPass(c, i) {
    c.save();
    c.translate(358, 119);
    c.beginPath(); c.rect(0, 0, 266, 138); c.clip();
    U.world(c, 0, 0, 266, 138, { theme: 'night', line: 112, ground: true });
    U.prop(c, 'tree', 19, 112, 90);
    U.prop(c, 'tree', 251, 112, 74);
    U.shadow(c, 70, 112, 0, 64);
    U.hero(c, 70, 112, { h: 60, color: C.accent });
    U.prop(c, 'crate', 222, 112, 32);
    U.prop(c, 'rock', 118, 112, 12);
    U.prop(c, 'rock', 147, 112, 16);
    if (i === 0) {
      box(c, 0, 0, 266, 138, C.line);
      box(c, 0, 112, 266, 26, C.mute);
      U.hero(c, 70, 112, { h: 60, flash: true });
      box(c, 206, 80, 32, 32, C.ink);
      for (const x of [19, 251]) {
        box(c, x-5, 88, 10, 24, C.ink);
        for (let k = 0; k < 15; k++) box(c, x-2*k, 26+4*k, 4*k+2, 6, C.ink);
      }
    } else if (i === 1) {
      c.globalCompositeOperation = 'screen';
      box(c, 0, 0, 266, 138, C.violet + '66');
    } else {
      U.glow(c, 133, 88, 100, C.accent, .8);
      if (i >= 3) {
        for (let j = 0; j < 32; j++) {
          const r = 5+Math.floor(j*.54), x = 132+Math.round(j*.56 + (U.hash(j, 7)-.5)*2.1*r);
          U.shape(c, x-r, 81-j*2-r, 2*r, 2*r, (j%3 ? C.mute : C.ink) + '50');
        }
      }
      U.torch(c, 133, 108, .3, 1.8);
      if (i === 4) {
        c.globalCompositeOperation = 'lighter';
        U.glow(c, 133, 77, 60, C.accent, .8);
        U.glow(c, 208, 40, 52, C.ink, .5);
      }
    }
    c.restore();
  }

  define('gpu-frame-captures', {
    h: 330,
    tip: 'Click a pass in the timeline or list to inspect it',
    hint: 'Simulated GPU times. The tour halves Post, sorts the original costs, then halves the slowest pass instead. The timeline stays in submission order. Select a pass to take over. Try 50% render scale. The pixel-bound score divides the time saved at half resolution by 75% of the full-resolution time.',
    params: [
      { k: 'scale', label: 'Render scale', min: 50, max: 100, step: 5, v: 100, unit: '%' },
      { k: 'order', label: 'Events', type: 'select', options: ['Guided', 'Capture order', 'Longest first'], v: 'Guided', reset: true },
      { k: 'fix', label: 'Halve selected cost', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, pick: null }),
    update(S, dt, P, I) {
      S.t += dt;
      if (!I.mouse.clicked) return;
      const f = capture(S, P), { x, y } = I.mouse;
      if (x >= 12 && x <= 342 && y >= 113 && y < 288) S.pick = f.list[Math.floor((y-113)/35)].i;
      if (y >= 36 && y <= 76) {
        const t = (x-18)/29.5;
        S.pick = f.rows.find(p => t >= p.start && t < p.start+p.now)?.i ?? S.pick;
      }
    },
    draw(ctx, S, P, W, H) {
      const f = capture(S, P), p = f.chosen, ms = v => v.toFixed(2);
      const good = f.sum <= 1000/60, scale = P.scale/100;
      U.clear(ctx, H);
      U.lanes(ctx, H, [{
        label: 'Simulated GPU capture · ' + P.scale + '%',
        verdict: ms(f.sum+f.saved) + (f.saved ? ' → ' + ms(f.sum) : '') + ' ms · ' + Math.round(f.score*100) + '% pixel-bound',
        good, caption: f.saved ? 'Halving ' + p.name + ' saves ' + ms(f.saved) + ' ms. The 60 fps budget is 16.67 ms.' :
          'The longest pass offers the biggest saving for the same percentage cut.',
      }], c => {
        U.strip(c, 18, 70, 590, { from: 0, to: 20, tick: 1, fmt: String });
        for (const row of f.rows) {
          const x = 18+row.start*29.5, w = row.now*29.5;
          box(c, x, 40, w-1, 24, row.color + (row === p ? 'ff' : '96'));
          if (w > 66) U.text(c, row.name, x+w/2, 56, C.bg, 11, 'center');
          if (row === p) box(c, x, 36, w-1, 2, C.ink);
        }
        U.marker(c, 18+29.5*1000/60, 31, 69, '', C.ink);
        U.text(c, f.sorted ? 'By duration ↓' : 'Event order', 18, 106);
        U.text(c, 'Before', 270, 106, C.mute, 11, 'right');
        U.text(c, 'Now (ms)', 332, 106, C.mute, 11, 'right');
        f.list.forEach((row, j) => {
          const y = 113+35*j;
          if (row === p) U.shape(c, 12, y, 330, 32, C.grid);
          box(c, 18, y+10, 10, 12, row.color);
          U.text(c, row.name, 36, y+20, row === p ? C.ink : C.mute);
          U.bar(c, 112, y+12, 102, 9, row.cost/10.8, row.color+'55');
          box(c, 112, y+12, 102*row.now/10.8, 9, row.color);
          U.text(c, ms(row.cost), 270, y+20, C.mute, 11, 'right', U.MONO);
          U.text(c, ms(row.now), 332, y+20, row.now < row.cost ? C.good : C.ink, 11, 'right', U.MONO);
        });
        U.text(c, p.name + ' · ' + p.draws + ' draws', 358, 106, p.color);
        U.text(c, (100*p.now/f.sum).toFixed(1) + '%', 624, 106, C.ink, 12, 'right');
        previewPass(c, p.i);
        U.text(c, (p.i ? Math.round(1920*scale)+' × '+Math.round(1080*scale) : '2048 × 2048') + ' · ' + p.target, 358, 278);
        box(c, 14, 291, 610, 1, C.line);
        for (const [j, v] of [f.full, U.lerp(f.half, f.full, 5/12), f.half].entries()) {
          U.text(c, (100-j*25)+'%   '+ms(v)+' ms', 18+216*j, 311, C.mute, 11, 'left', U.MONO);
        }
      });
    },
  });
})();

