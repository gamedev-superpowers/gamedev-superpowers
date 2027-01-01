// Materials & surfaces. Small CPU shading buffers double as measurement probes.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp, hash, vnoise, mix } = U;
  const { sin, cos, sqrt, floor, abs, min, max, PI } = Math;
  const sat = x => clamp(x, 0, 1);
  const smooth = x => (x = sat(x), x * x * (3 - 2 * x));
  const fract = x => x - floor(x);
  const pct = x => Math.round(100 * x) + '%';
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const ink = rgb(C.ink), gold = rgb(C.accent), sky = rgb(C.blue);
  const toggle = (k, label, v = false) => ({ k, label, type: 'bool', v });
  const menu = (k, label, options, v = options[0]) => ({ k, label, type: 'select', options, v });
  const slider = (k, label, v, min = 0, max = 1, step = .05) => ({ k, label, v, min, max, step });
  const tick = (S, dt) => { S.t += dt; };

  function buffer(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), image = c.createImageData(w, h);
    return {
      data: image.data, cv,
      upload() { c.putImageData(image, 0, 0); },
      draw(ctx, x = 0, y = 0) { U.blit(ctx, cv, x, y, 2 * w, 2 * h); },
    };
  }

  // Common 160 x 132 view on each side, with one shared measurement.
  function compare(ctx, title, result, labels, paint, good = true) {
    U.lanes(ctx, 304, [{ label: title, verdict: result, verdictGood: good }], () => {
      for (let i = 0; i < 2; i++) {
        ctx.save(); ctx.translate(320 * i, 28);
        ctx.beginPath(); ctx.rect(0, 0, 320, 264); ctx.clip();
        paint(i);
        U.tag(ctx, 10, 20, labels[i], i ? C.info : C.ink, 'left');
        ctx.restore();
      }
      ctx.fillStyle = C.bg; ctx.fillRect(319, 28, 2, 264);
    });
  }

  // An elf portrait. The face, nose and thin ears supply different depth
  // and transmission to the same screen-space filter. Hair and eyes are
  // opaque sprites composited after the lighting passes.
  const skin = rgb(mix(C.bad, C.accent, .54)), rose = rgb(C.bad);
  function portrait() {
    const size = 160 * 132, field = () => new Float32Array(size * 3);
    const N = field(), depth = new Float32Array(size), thin = new Float32Array(size);
    for (let y = 20; y < 112; y++) for (let x = 10; x < 150; x++) {
      const k = y * 160 + x, a = abs(x - 80);
      let u = (x - 80) / 36, v = (y - 66) / 40, z2 = 1 - u * u - v * v;
      if (z2 > 0) {
        depth[k] = 50 + 25 * sqrt(z2);
        const nose = 1 - ((x - 80) / 5) ** 2 - ((y - 81) / 4) ** 2;
        if (nose > 0) {
          u = (x - 80) / 5; v = (y - 81) / 4; z2 = nose;
          depth[k] += 4 * sqrt(nose);
        }
      } else {
        const rim = min(y - (63 - .42 * (a - 32)), 87 - .83 * (a - 32) - y, 65 - a);
        if (rim <= 0 || a < 31) continue;
        depth[k] = 44 + min(rim, 3); thin[k] = .4 + .6 * Math.exp(-rim / 4);
        u = Math.sign(x - 80) * (rim < 3 ? .6 : -.25); v = rim < 3 ? -.58 : .36;
        z2 = 1 - u * u - v * v;
      }
      N[3 * k] = u; N[3 * k + 1] = v; N[3 * k + 2] = sqrt(z2);
    }
    const weights = [];
    for (let d of [2.8, 1.4, .7]) for (let j = 0; j <= 5; j++) {
      const r = max(.55, j);
      weights.push((Math.exp(-r / d) + Math.exp(-r / (3 * d))) / r);
    }
    return { t: 0, depth, thin, N, weights, src: field(), tmp: field(), dst: field(), image: buffer(320, 132) };
  }
  function diffusePass(S, src, dst, stride, aware) {
    for (let y = 21; y < 113; y++) for (let x = 9; x < 151; x++) {
      const k = y * 160 + x, d = S.depth[k];
      if (aware && !d) continue;
      let r = 0, g = 0, b = 0, wr = 0, wg = 0, wb = 0;
      for (let j = -5; j <= 5; j++) {
        const q = k + j * stride;
        if (aware && abs(S.depth[q] - d) > 10) continue;
        const a = abs(j), w = S.weights;
        r += src[q * 3] * w[a]; wr += w[a];
        g += src[q * 3 + 1] * w[a + 6]; wg += w[a + 6];
        b += src[q * 3 + 2] * w[a + 12]; wb += w[a + 12];
      }
      dst[3 * k] = r / wr; dst[3 * k + 1] = g / wg; dst[3 * k + 2] = b / wb;
    }
  }
  function lightFace(S, P) {
    const { N, src, dst, image, depth, thin } = S;
    const lx = (S.x - 80) / 86, ly = (S.y - 68) / 100;
    const z = P.back ? .85 - 2.45 * abs(lx) : .68;
    const inv = 1 / sqrt(lx * lx + ly * ly + z * z), lz = z * inv;
    const scattering = P.mode === 'Scattering';
    let peak = 0;
    for (let k = 0; k < depth.length; k++) {
      if (!depth[k]) continue;
      const j = 3 * k, nz = N[j + 2], nl = (N[j] * lx + N[j + 1] * ly) * inv + nz * lz;
      const gloss = 1.3 * sat((nl + nz) / sqrt(2 + 2 * lz)) ** 96;
      const exposed = (k % 160 - 80) * lx > 0; // The skull occludes the far ear.
      const trans = scattering && exposed ? thin[k] * sat(-(lz + .2 * nz) / sqrt(1.04 + .4 * nl)) ** 4 : 0;
      peak = max(peak, trans);
      const diffuse = P.mode === 'Wrap' ? sat((nl + .54) / 1.54) : sat(nl);
      const out = (floor(k / 160) * 320 + k % 160) * 4;
      for (let c = 0; c < 3; c++) {
        const base = (skin[c] / 255) ** 2, spec = gloss * (ink[c] / 255) ** 2;
        const ambient = .11 * base + .038 * (sky[c] / 255) ** 2;
        image.data[out + c] = 255 * sqrt(ambient + base * sat(nl) + spec);
        src[j + c] = ambient + base * diffuse + trans * 3 * (c === 0 ? 1 : c === 1 ? .1 + .32 * thin[k] ** 2 : .025 + .07 * thin[k] ** 3)
          + (P.wax && scattering ? spec : 0);
        dst[j + c] = P.wax && scattering ? 0 : spec;
      }
      image.data[out + 3] = 255;
    }
    if (scattering) {
      diffusePass(S, src, S.tmp, 1, P.aware);
      diffusePass(S, S.tmp, S.blur, 160, P.aware);
    }
    const lit = scattering ? S.blur : src;
    for (let k = 0; k < depth.length; k++) {
      const j = k * 3, out = (floor(k / 160) * 320 + k % 160 + 160) * 4;
      const leak = !depth[k] && scattering && !P.aware ? sat(lit[j] * 6) : 0;
      image.data[out + 3] = depth[k] ? 255 : 255 * leak;
      if (depth[k] || leak) for (let c = 0; c < 3; c++) {
        image.data[out + c] = leak ? rose[c] : 255 * sqrt(lit[j + c] + dst[j + c]);
      }
    }
    image.upload();
    return peak;
  }
  function elf(ctx, t) {
    const hair = mix(C.teal, C.bg, .67), fringe = mix(C.teal, C.bg, .42);
    function block(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(2 * x, 2 * y, 2 * w, 2 * h); }
    for (let x = -44; x <= 44; x += 2) {
      const a = abs(x), crown = 13 + floor((x + 4) ** 2 / 58) + (a > 34 ? 6 : 0);
      const end = floor(49 + 7 * sin(x / 7) + 5 * sin(x / 4) + (a > 28 ? (a - 28) * 2 : 0));
      block(80 + x, crown, 2, end - crown, hair);
      block(80 + x, crown, 2, end - crown - 6, fringe);
      block(80 + x, crown, 2, 3, C.teal);
      if (a < 32 && (x + 44) % 14 < 10) block(80 + x, crown + 9, 2, 3, C.teal);
      const collar = floor(101 + 6 * (1 - a / 44) + max(0, a - 30) * 1.3);
      block(80 + x, collar, 2, 132 - collar, hair);
      block(80 + x, collar, 2, 5, fringe);
      block(80 + x, collar, 2, 2, C.teal);
    }
    for (const sign of [-1, 1]) {
      const x = 80 + 16 * sign, blink = t % 3.3 < .13;
      block(x - 7, 60, 13, 2, hair);
      block(x - 5, 70, 10, blink ? 2 : 7, C.bg);
      if (!blink) {
        block(x - 3, 68, 6, 11, C.bg); block(x - 3, 75, 6, 2, C.teal);
        block(x - 3, 69, 3, 3, C.ink);
      }
      for (let j = 0; j < 3; j++) block(x + sign * (4 + j * 4), 82 - j % 2 * 2, 2, 2, C.bad);
      block(78 + sign * 43, 76, 4, 7, C.accent); block(79 + sign * 43, 77, 2, 3, C.yellow);
    }
    block(75, 91, 10, 2, C.bg); block(73, 89, 2, 2, C.bg); block(85, 89, 2, 2, C.bg);
    for (let i = -6; i <= 6; i++) block(74 + abs(i), 117 + i, 13 - 2 * abs(i), 1, abs(i) < 4 ? C.info : C.yellow);
  }
  define('subsurface-scattering', {
    h: 304, fidelity: 'live-sim',
    modelNote: 'Computes live per-pixel diffuse lighting, thin-ear transmission, and a depth-aware separable screen-space scattering blur on the CPU.',
    tip: 'Drag the lamp to either edge to backlight an ear.',
    params: [menu('mode', 'Right side', ['Scattering', 'Wrap', 'Plain']), toggle('back', 'Lamp arcs behind ears', true),
      toggle('wax', 'Blur specular too'), toggle('aware', 'Depth aware', true)],
    hint: 'The lamp swings behind the ears near either edge. Thin skin transmits red light. Scattering spreads diffuse light farther in red than blue. Disable the depth check to spill red beyond the silhouette, or blur the highlight to see a waxy finish.',
    init() { const s = portrait(); s.blur = new Float32Array(s.src.length); return s; },
    update(S, dt, P, I) {
      tick(S, dt);
      if (I.mouse.down) {
        S.x = clamp((I.mouse.x % 320) / 2, 6, 154); S.y = clamp((I.mouse.y - 28) / 2, 6, 120);
      } else if (I.auto || S.x == null) {
        S.x = 80 + 73 * sin(S.t * 1.28 + .7); S.y = 12 + 48 * ((S.x - 80) / 73) ** 2;
      }
    },
    draw(ctx, S, P) {
      const peak = lightFace(S, P);
      compare(ctx, 'The same face and lamp', `${pct(peak)} of the light comes through the ear`, ['All light bounces off', P.mode], i => {
        U.world(ctx, 0, 0, 320, 264, { theme: 'city', sun: false, line: 270 });
        U.glow(ctx, S.x * 2, S.y * 2, 88, C.accent, 1);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(S.image.cv, i * 160, 0, 160, 132, 0, 0, 320, 264);
        elf(ctx, S.t);
        const x = Math.round(S.x) * 2, y = Math.round(S.y) * 2;
        U.pixelLine(ctx, x - 13, y, x + 13, y, C.yellow, 2);
        U.pixelLine(ctx, x, y - 13, x, y + 13, C.yellow, 2);
        ctx.fillStyle = C.accent; ctx.fillRect(x - 8, y - 8, 16, 16);
        ctx.fillStyle = C.ink; ctx.fillRect(x - 6, y - 6, 12, 12);
      });
    },
  });

  // Paired swatches use the very same texels. Bake a slightly staggered
  // stone path and wind-blown sand, retaining height separately from light.
  let pathMaps;
  function cobbles() {
    const count = 320 * 62, height = new Float32Array(count), base = new Uint8ClampedArray(count * 6);
    const stone = rgb(mix(C.blue, C.line, .31)), sand = rgb(mix(C.yellow, C.accent, .53));
    for (let y = 0; y < 62; y++) for (let x = 0; x < 320; x++) {
      const k = y * 320 + x, u = x / 21, v = y / 15;
      let first = 9, second = 9, tint = 0;
      for (let j = floor(v) - 1; j <= floor(v) + 1; j++) for (let i = floor(u) - 1; i <= floor(u) + 1; i++) {
        const dx = u - i - .26 - .42 * (j & 1) - .36 * (hash(i, j) - .5);
        const dy = v - j - .5 - .43 * (hash(i, j, 1) - .5);
        const d = dx * dx + dy * dy;
        if (d < first) { second = first; first = d; tint = hash(i, j, 2); }
        else if (d < second) second = d;
      }
      const grain = hash(x, y), noise = vnoise(x / 5, y / 5);
      const h = sat((sqrt(second) - sqrt(first) + noise * .12 - .12) * 3.1);
      const ripple = sin(.57 * y + .044 * x + 3 * vnoise(x * .024, y * .04));
      const sandH = .44 + ripple * .07 + grain * .06;
      height[k] = h * (.78 + .22 * tint) - sandH;
      const light = x && y ? clamp((2 * height[k] - height[k - 1] - height[k - 320]) * .87, -.45, .5) : 0;
      const grit = grain < .025 ? -.24 : grain > .965 ? .14 : 0;
      for (let c = 0; c < 3; c++) {
        base[6 * k + c] = sand[c] * (.95 + ripple * .052 + grit + grain * .045) + (ripple > .9 ? 9 : 0);
        base[6 * k + 3 + c] = stone[c] * (.23 + h * (.46 + tint * .33) + grain * .06 + grit * .34) + ink[c] * light;
      }
    }
    return { base, height };
  }

  define('height-blending', {
    h: 328,
    fidelity: 'live-sim',
    params: [slider('paint', 'Painted stone weight', .5), slider('strength', 'Height strength', .72),
      slider('width', 'Blend window', .16, 0, .5, .01), toggle('winner', 'Show winner'), toggle('sweep', 'Sweep brush', true)],
    hint: 'The same paint gradient crosses both lanes. Mixed pixels contain between 5% and 95% stone. A narrow height window lets high stones break through while sand fills cracks. Freeze the brush to compare a particular weight or inspect the winner.',
    init() { pathMaps ||= cobbles(); return { t: 0, strip: buffer(320, 124) }; }, update: tick,
    draw(ctx, S, P, W, H) {
      const { base, height } = pathMaps, out = S.strip.data, counts = [0, 0];
      const center = P.paint + (P.sweep ? sin(S.t * 1.26) * .17 : 0);
      for (let k = 0; k < height.length; k++) {
        const p = sat(center + (k % 320 - 160) / 258);
        const delta = 2 * p - 1 + height[k] * P.strength;
        const a = max(0, P.width + min(0, delta)), b = max(0, P.width - max(0, delta));
        const w = p === 0 || p === 1 ? p : a + b > 0 ? a / (a + b) : +(delta >= 0);
        for (let i = 0; i < 2; i++) {
          const f = i ? w : p, j = (k + i * height.length) * 4;
          if (f > .05 && f < .95) counts[i]++;
          for (let c = 0; c < 3; c++) out[j + c] = P.winner ? (f >= .5 ? sky : gold)[c]
            : lerp(base[k * 6 + c], base[k * 6 + 3 + c], f);
          out[j + 3] = 255;
        }
      }
      S.strip.upload();
      U.lanes(ctx, H, ['Mixed by the painted amount', 'The higher one wins'].map((label, i) => ({
        label, good: !!i, verdict: pct(counts[i] / height.length) + ' mixed pixels',
      })), (c, w, h, i) => {
        c.imageSmoothingEnabled = false;
        c.drawImage(S.strip.cv, 0, i * 62, 320, 62, 0, 28, 640, 124);
        const x = Math.round(320 + 516 * (.5 - center));
        if (x > 13 && x < 627) {
          for (let j = 0; j < 6; j++) {
            c.fillStyle = C.bg; c.fillRect(x - 6 + j, 28 + j, 13 - 2 * j, 1);
            c.fillRect(x - 6 + j, 151 - j, 13 - 2 * j, 1);
          }
        }
      });
    },
  });

  // One 16 x 16 gravel tile. Its black stone is the feature to follow.
  const gravel = new Float32Array(256);
  let mean = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const k = x + 16 * y, h = hash(x, y);
    const d = ((x - 6) / 3.3) ** 2 + ((y - 6) / 2.6) ** 2;
    let value = .68 + .24 * hash(x >> 1, y >> 1) + (h < .1 ? -.17 : h > .9 ? .17 : 0);
    if (d < 1.17) value = y < 5 ? .54 : .2;
    else if (d < 1.86 && y < 6) value = 1.22;
    if ((x - 12) ** 2 + (y - 12) ** 2 <= 3) value = y < 12 ? 1.15 : .55;
    gravel[k] = value; mean += value / 256;
  }
  const sample = (u, v) => gravel[(floor(u * 16) & 15) + 16 * (floor(v * 16) & 15)];
  const transforms = Array.from({ length: 256 }, (_, i) => {
    const a = hash(i, 0) * PI;
    return { c: cos(a), s: sin(a), x: hash(i, 1), y: hash(i, 2) };
  });
  function rotated(x, y, u, v) {
    const t = transforms[floor(hash(x, y) * 256)];
    return sample(t.c * u - t.s * v + t.x, t.s * u + t.c * v + t.y);
  }
  function hex(u, v) {
    // Skew to an equilateral lattice. Three neighbors contribute inside
    // each triangle. Weights vanish on the edge opposite their vertex.
    const y = v * 1.1547, x = u - y * .5;
    const flip = fract(x) + fract(y) > 1, step = flip ? -1 : 1;
    const i = floor(x) + Number(flip), j = floor(y) + Number(flip);
    const a = abs(x - i), b = abs(y - j);
    const p = (1 - a - b) ** 2, q = a * a, r = b * b;
    const value = p * (rotated(i, j, u, v) - mean) + q * (rotated(i + step, j, u, v) - mean)
      + r * (rotated(i, j + step, u, v) - mean);
    return mean + value / sqrt(p * p + q * q + r * r);
  }
  function noTile(mode, u, v, plain) {
    if (mode === 'Hex tiling') return hex(u, v);
    if (mode === 'Macro tint') return plain * (.49 + .5 * sample(u / 6, v / 6) + .24 * sample(u / 12, v / 12));
    if (mode === 'Noise offsets') {
      const n = vnoise(u * .54, v * .54) * 8, k = floor(n);
      const a = transforms[k], b = transforms[k + 1];
      return lerp(sample(u + a.x, v + a.y), sample(u + b.x, v + b.y), smooth((n - k - .25) * 2));
    }
    return plain;
  }
  const costs = { 'Hex tiling': 3, 'Noise offsets': 2, 'Macro tint': 3, 'Repeat': 1 };
  const dust = rgb(mix(C.accent, C.mute, .43)), shade = rgb(mix(C.bg, C.violet, .24));
  define('anti-tiling', {
    h: 304,
    fidelity: 'live-sim',
    params: [menu('mode', 'Sampler', Object.keys(costs)), slider('zoom', 'Camera distance', 1, .5, 2),
      toggle('pull', 'Pull back', true), toggle('grid', 'Tile borders')],
    hint: 'Follow the dark stone. The grid shows the original 16 × 16 repeat period. Macro tint varies brightness, noise blends two offsets, and hex tiling rotates three patches and restores their contrast. The count covers texture samples per pixel.',
    init: () => ({ t: 0, ground: buffer(320, 94) }), update: tick,
    draw(ctx, S, P) {
      const zoom = P.zoom * (P.pull ? 1.03 - .38 * cos(S.t * 1.02) : 1), out = S.ground.data;
      for (let y = 0; y < 94; y++) {
        const z = 1 + y / 46, scale = zoom / (z * 12);
        const v = -zoom * 14 / z + .8, fog = .36 * (1 - y / 94) ** 3;
        for (let x = 0; x < 160; x++) {
          const u = (x - 80) * scale + .13, plain = sample(u, v);
          const border = P.grid && (fract(u) < scale || fract(v) < zoom * .3 / (z * z));
          const varied = noTile(P.mode, u, v, plain);
          for (let i = 0; i < 2; i++) {
            const j = (y * 320 + x + 160 * i) * 4, value = sat(i ? varied : plain);
            for (let c = 0; c < 3; c++) out[j + c] = border ? sky[c] : lerp(lerp(shade[c], dust[c], value), gold[c], fog);
            out[j + 3] = 255;
          }
        }
      }
      S.ground.upload();
      compare(ctx, 'The same small picture of sand', `${costs[P.mode]} ${costs[P.mode] > 1 ? 'reads' : 'read'} for each pixel on the right`, ['Repeat', P.mode], i => {
        U.world(ctx, 0, 0, 320, 90, { theme: 'desert', line: 78 });
        S.ground.draw(ctx, -320 * i, 76);
        U.prop(ctx, 'rock', 24, 87, 24); U.prop(ctx, 'rock', 54, 84, 13);
        U.prop(ctx, 'flag', 276, 94, 56);
        U.shadow(ctx, 270, 94, 0, 28);
      });
    },
  });

})();
