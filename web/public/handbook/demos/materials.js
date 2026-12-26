// Materials & surfaces. Small CPU shading buffers double as measurement probes.
(() => {
  const { U, define, FX } = window.Demo;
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

  function plinth(ctx, t) {
    U.world(ctx, 0, 0, 320, 264, { theme: 'night', line: 238, sun: false });
    U.platform(ctx, 0, 238, 320, 26, { open: true });
    U.platform(ctx, 76, 226, 168, 12);
    U.shadow(ctx, 160, 228, 12, 112);
    for (let k = 0; k < 24; k++) {
      ctx.fillStyle = k % 3 ? C.info : C.yellow;
      ctx.fillRect(28 + floor(hash(k, 1) * 264), 224 - floor((hash(k, 5) * 80 + t * 10) % 80), 2, 2);
    }
  }

  // Integrate the white furnace once. Importance sample D(H) NoH, then
  // cancel D and include the reflection Jacobian 4 VoH. F = 1 throughout.
  function visibility(nv, nl, a2) {
    return .5 / (nl * sqrt(nv * nv * (1 - a2) + a2) + nv * sqrt(nl * nl * (1 - a2) + a2));
  }
  function distribution(nh, a2) {
    const d = nh * nh * (a2 - 1) + 1;
    return a2 / (PI * d * d);
  }
  const fresnel = (f, c) => f + (1 - f) * (1 - c) ** 5;
  function albedo(nv, r) {
    const vx = sqrt(1 - nv * nv), a2 = max(.045, r) ** 4;
    let sum = 0;
    for (let k = 0; k < 1024; k++) {
      const u = (k + .5) / 1024, nh = sqrt((1 - u) / (1 + (a2 - 1) * u));
      const vh = vx * sqrt(1 - nh * nh) * cos(k * 2.39996323) + nv * nh;
      const nl = 2 * vh * nh - nv;
      if (nl > 0) sum += visibility(nv, nl, a2) * nl * 4 * vh / nh;
    }
    return min(1, sum / 1024);
  }
  let furnace;
  function bakeFurnace() {
    const strip = buffer(320, 46), means = [];
    for (let b = 0; b < 5; b++) {
      const E = Array.from({ length: 65 }, (_, k) => albedo(max(.01, k / 64), b / 4));
      let energy = 0, count = 0;
      for (let x = -21; x <= 21; x++) for (let y = -21; y <= 21; y++) {
        const z2 = 1 - (x * x + y * y) / 441;
        if (z2 < 0) continue;
        const e = E[Math.round(sqrt(z2) * 64)], j = ((23 + y) * 320 + 32 + 64 * b + x) * 4;
        for (let c = 0; c < 3; c++) strip.data[j + c] = ink[c] * sqrt(e);
        strip.data[j + 3] = 255; energy += e; count++;
      }
      means.push(energy / count);
    }
    strip.upload();
    return { strip, means };
  }

  // Local half-vector slopes on a moving, corrugated surface. Widen alpha
  // with a capped estimate of the footprint variance across the pixel.
  function glints(S, P) {
    const out = S.balls.data, phase = S.t * 4, hot = [0, 0];
    for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
      const u = (x - 39.5) / 39, v = (y - 39.5) / 39, zz = 1 - u * u - v * v;
      if (zz <= 0) continue;
      const z = sqrt(zz), a = x * 3.8 + phase + 9 * z, b = y * 4.3 - phase * .7 + 4 * sin(a);
      const dx = .2 * sin(a), dy = .2 * sin(b);
      for (let i = 0; i < 2; i++) {
        // Integrate the sinusoid over one pixel (sinc), and transfer
        // unresolved slope variance into the GGX distribution.
        const filtered = i && P.aa;
        const nx = u + dx * (filtered ? .498 : 1), ny = v + dy * (filtered ? .389 : 1);
        const inv = 1 / sqrt(nx * nx + ny * ny + zz);
        const nv = z * inv, nl = max(0, (-.48 * nx - .64 * ny + .6 * z) * inv);
        const vh = sqrt(.8), nh = (nl + nv) / (2 * vh);
        const a2 = min(1, P.rough ** 4 + (filtered ? .032 : 0));
        const spec = nl > 0 ? distribution(nh, a2) * visibility(nv, nl, a2) * fresnel(.7, vh) * nl : 0;
        if (spec > 2) hot[i]++;
        const j = (y * 160 + i * 80 + x) * 4;
        const base = .075 + .42 * max(0, -.4 * u - .8 * v + .3 * z);
        for (let c = 0; c < 3; c++) {
          out[j + c] = gold[c] * sqrt(base + .8 * spec) + sky[c] * (1 - z) ** 3;
        }
        out[j + 3] = 255;
      }
    }
    S.balls.upload();
    return hot;
  }

  define('microfacet-brdf', {
    h: 374,
    fidelity: 'live-sim',
    modelNote: 'Integrates the GGX white-furnace albedo numerically on the CPU and shades live moving bumpy spheres with real GGX distribution, Smith visibility, and specular AA.',
    params: [menu('energy', 'White furnace', ['Alternate', 'Single bounce', 'Compensated']),
      slider('rough', 'Bumpy ball roughness', .15, .05, .6, .01), toggle('aa', 'Specular AA on right', true)],
    hint: 'Roughness runs from 0 to 1 in quarter steps. Each number is mean reflected energy in a uniform white furnace. Compensation returns the missing light. Below, count the pixels where the moving GGX highlight exceeds twice the incident radiance.',
    init() { furnace ||= bakeFurnace(); return { t: 0, balls: buffer(160, 80) }; },
    tip: 'Drag sideways to scrub the moving normal pattern',
    update(S, dt, P, I) {
      if (I.mouse.down) S.t = I.mouse.x * 6 / 640;
      else S.t += dt;
    },
    draw(ctx, S, P, W, H) {
      const comp = P.energy === 'Alternate' ? S.t % 6 > 2.8 : P.energy === 'Compensated';
      const hot = glints(S, P);
      U.clear(ctx, H);
      U.lanes(ctx, H, [{ label: comp ? 'White furnace · compensated' : 'White furnace · single bounce',
        verdict: 'Roughest metal returns ' + pct(comp ? 1 : furnace.means[4]), good: comp }], () => {
        ctx.fillStyle = C.ink; ctx.fillRect(0, 28, W, 92);
        if (!comp) furnace.strip.draw(ctx, 0, 28);
        furnace.means.forEach((e, i) => {
          const x = 64 + 128 * i;
          ctx.fillStyle = C.bg; ctx.fillRect(x - 1, 116, 2, 4);
          U.text(ctx, 'r ' + (i / 4).toFixed(2) + '  ·  ' + pct(comp ? e * (1 + (1 / e - 1)) : e), x, 136, C.ink, 11, 'center');
        });
        ctx.save(); ctx.translate(0, 146);
        U.lanes(ctx, H - 146, [{ label: 'GGX · moving normals', verdict: 'Hot pixels   ' + hot.join('  →  '), verdictGood: P.aa }], () => {
          U.world(ctx, 0, 28, W, 188, { theme: 'city', sun: false, line: 188 });
          for (let i = 0; i < 2; i++) {
            const x = i * 320;
            U.tag(ctx, x + 10, 46, i && P.aa ? 'Filtered' : 'Raw', i && P.aa ? C.info : C.ink, 'left');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(S.balls.cv, i * 80, 0, 80, 80, x + 80, 40, 160, 160);
            U.shadow(ctx, x + 160, 208, 18, 128);
          }
        });
        ctx.restore();
      });
    },
  });

  // Anisotropic GGX axes lie in the tangent plane. The two interference
  // paths through a film of index 1.3 are sampled at three wavelengths.
  const enamel = rgb(C.teal), velvet = rgb(C.pink), waves = [650, 530, 460];
  function shadeLobes(S, P) {
    const data = S.image.data, angle = S.angle ?? S.t * .72;
    const lx = .8 * sin(angle - 1.3), ly = -.51, lz = sqrt(1 - lx * lx - ly * ly);
    const vh = sqrt((1 + lz) / 2), hx = lx / (2 * vh), hy = ly / (2 * vh);
    const active = name => P.solo === 'Combined' ? P[name] : P.solo === name;
    const coat = active('Coat'), sheen = active('Sheen'), film = active('Film'), aniso = active('Anisotropy');
    const ca = cos(angle), sa = sin(angle), ax = aniso ? .57 : .115, ay = .115;
    let energy = 0, n = 0;
    for (let y = 0; y < 92; y++) for (let x = 0; x < 92; x++) {
      const u = (x - 45.5) / 46, v = (y - 45.5) / 46, z2 = 1 - u * u - v * v;
      if (z2 <= 0) continue;
      const z = sqrt(z2), nl = max(0, u * lx + v * ly + z * lz);
      const nh = sat(u * hx + v * hy + z * vh);
      const tx = (hx - nh * u) / sqrt(1 - u * u), ty = (z * hy - v * vh) / sqrt(1 - u * u);
      const vis = visibility(z, nl, ay * ay);
      const fc = coat ? fresnel(.04, z) : 0;
      const fiber = sheen ? .7 * (1 - z) ** 2 : 0;
      const charlie = sheen ? (4 / PI) * (1 - nh * nh) ** 3 * nl / max(.01, z + nl - z * nl) : 0;
      const top = coat ? distribution(nh, .0016) * fresnel(.04, vh) * nl / (4 * vh * vh) : 0;
      const path = 2 * P.nm * sqrt(1.69 - 1 + z2);
      // The direct beam crosses the coat on both the incoming and outgoing paths.
      const under = coat && P.scale ? (1 - fresnel(.04, nl)) * (1 - fc) : 1;
      // Separate smooth-coat test under uniform illumination. The cosine-weighted
      // mean of Schlick (1 - mu)^5 is 1/21. Omit internal interreflection.
      const entry = 1 - (.04 + .96 / 21);
      energy += fc + (coat && P.scale ? entry * (1 - fc) : 1);
      n++;
      for (let i = 0; i < 2; i++) {
        const D = i && aniso ? 1 / (PI * ax * ay * (((ca * tx + sa * ty) / ax) ** 2 +
          ((ca * ty - sa * tx) / ay) ** 2 + nh * nh) ** 2) : distribution(nh, ay * ay);
        const gloss = D * vis * fresnel(.17, vh) * nl;
        const j = (y * 184 + x + 92 * i) * 4;
        for (let c = 0; c < 3; c++) {
          const tint = i && film ? .14 + .86 * (.5 + .5 * cos(2 * PI * path / waves[c])) : 1;
          const base = (enamel[c] / 255) ** 2 * (.09 + .77 * nl) + .54 * gloss + .13 * (1 - z) ** 4;
          const lower = base * tint * (1 - (i ? fiber : 0)) + (i ? (fiber + charlie) * (velvet[c] / 255) ** 2 : 0);
          const reflection = .18 + .68 * smooth((.38 - v - .4 * z) * 6);
          const light = i ? lower * under + top + fc * reflection : lower;
          data[j + c] = sqrt(light) * ink[c];
        }
        data[j + 3] = 255;
      }
    }
    S.image.upload();
    return energy / n;
  }

  define('material-lobes', {
    h: 304,
    fidelity: 'model',
    modelNote: 'Live GGX shading with a three-wavelength film approximation. The separate white-base test uses a smooth coat with no internal reflections.',
    tip: 'Drag sideways to sweep the lamp and rotate the brushed finish',
    params: [menu('solo', 'Preview', ['Combined', 'Coat', 'Sheen', 'Anisotropy', 'Film']),
      toggle('Coat', 'Clear coat', true), toggle('Sheen', 'Sheen', true), toggle('Anisotropy', 'Anisotropy', true),
      toggle('Film', 'Thin film', true), slider('nm', 'Film thickness (nm)', 360, 100, 400, 5),
      toggle('scale', 'Attenuate both coat crossings', true)],
    hint: 'Preview one effect on the teal enamel or combine the checked layers. Watch the sharp coat reflection, pink fiber rim, rotating streak and film colors. Disable attenuation and watch the smooth coat plus white base return more than 100%.',
    init: () => ({ t: 0, image: buffer(184, 92) }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down) S.angle = (I.mouse.x / 640 - .5) * 2 * PI;
    },
    draw(ctx, S, P) {
      const energy = shadeLobes(S, P);
      compare(ctx, 'Material lobes', 'Coat + white base  ' + pct(energy) + ' returned', ['Bare enamel', P.solo], i => {
        plinth(ctx, S.t);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(S.image.cv, i * 92, 0, 92, 92, 68, 34 + 4 * Math.round(sin(S.t * 2)), 184, 184);
      }, energy < 1.001);
    },
  });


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
      compare(ctx, 'Subsurface scattering', 'Peak ear transmission  ' + pct(peak), ['Plain diffuse', P.mode], i => {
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


  // One orthographic ray per texel, shared by both views. All coordinates
  // below are in object space, including the normal used to weight the axes.
  const BRICKS = `
uniform float turn, sharpness, mode, debugAxis, checker;
vec3 material(vec2 p, out vec3 n){
  p*=vec2(2.15,4.3);
  if(checker>.5) {
    n=vec3(0.,0.,1.);
    return mix(c_line,c_ink,mod(floor(p.x*2.)+floor(p.y),2.));
  }
  p.x+=.5*mod(floor(p.y),2.);
  vec2 f=fract(p), e=min(f,1.-f)*vec2(2.,1.);
  float h=min(e.x,e.y);
  vec2 slope=sign(f-.5)*(1.-smoothstep(vec2(.03),vec2(.14),e));
  n=normalize(vec3(slope*.74,1.));
  float fleck=hash(floor(p*vec2(36.,18.)));
  vec3 clay=mix(c_bad,c_accent,.14+.42*hash(floor(p)));
  clay*=.61+.29*hash(floor(p)+9.)+.09*fleck;
  return mix(c_grid,clay,smoothstep(.015,.065,h));
}
vec3 reorient(vec3 detail,vec3 base, float s){
  if(mode>2.5) return vec3(base.xy+detail.xy,base.z*detail.z);
  return vec3(detail.xy,detail.z*s);
}
void main(){
  vec2 pixel=(vec2(fract(uv.x*2.),uv.y)-.5)*vec2(160.,132.)/37.;
  float c=cos(turn),s=sin(turn);
  mat3 R=mat3(vec3(c,0.,s),vec3(.34*s,.9404,-.34*c),vec3(-.9404*s,.34,.9404*c));
  vec3 ray=R[2], p=R*vec3(pixel,1.65);
  vec3 q;
  for(int j=0;j<12;j++){
    q=max(abs(p)-.67,0.);
    float d=length(q)-.29;
    if(d<.001) break;
    p-=ray*d;
  }
  if(length(q)>.30){o=vec4(0.);return;}
  vec3 N=normalize(q*sign(p));
  vec3 light=R*normalize(vec3(-.65,.86,.5));
  if(uv.x<.5){
    vec3 topN;
    vec3 top=material(p.xz,topN);
    o=vec4(top*(.36+.84*max(0.,dot(N,light))),1.);
    return;
  }
  vec3 w=pow(abs(N),vec3(sharpness)); w/=w.x+w.y+w.z;
  vec3 sg=sign(N), a,b,d;
  vec3 cx=material(p.zy*vec2(sg.x,1.),a);
  vec3 cy=material(p.xz*vec2(sg.y,1.),b);
  vec3 cz=material(p.xy*vec2(sg.z,1.),d);
  vec3 col=cx*w.x+cy*w.y+cz*w.z;
  vec3 n=N;
  if(mode>.5){
    if(mode<1.5) n=normalize(a*w.x+b*w.y+d*w.z);
    else{
      a.x*=sg.x;b.x*=sg.y;d.x*=sg.z;
      n=normalize(reorient(a,N.zyx,sg.x).zyx*w.x+
        reorient(b,N.xzy,sg.y).xzy*w.y+reorient(d,N,sg.z)*w.z);
    }
  }
  if(debugAxis>.5) col=c_bad*w.x+c_good*w.y+c_blue*w.z;
  float diffuse=.36+.84*max(0.,dot(n,light));
  vec3 shade=col*diffuse+c_violet*.12*(1.-max(0.,dot(n,ray)));
  o=vec4(shade,1.);
}`;
  const normalModes = ['Off', 'Naive', 'Swizzle', 'Whiteout'];
  define('triplanar-mapping', {
    h: 304, fidelity: 'live-gpu', tip: 'Drag sideways to turn the block.',
    params: [slider('sharp', 'Sharpness', 4, 1, 12, 1), toggle('axis', 'Debug axes'), toggle('check', 'Checker'),
      menu('normal', 'Normal map', normalModes, 'Whiteout')],
    hint: 'One overhead projection stretches down near-vertical faces. The right block blends three projections with normalized powers of the surface normal. Red, green and blue show X, Y and Z weights. Try a flat checker to see which normal methods preserve the bevel.',
    init: () => ({ t: 0, yaw: .45 }),
    update(S, dt, P, I) {
      tick(S, dt);
      if (I.mouse.down && S.prev != null) S.yaw += (I.mouse.x - S.prev) / 80;
      else if (I.auto) S.yaw += dt * .43;
      S.prev = I.mouse.down ? I.mouse.x : null;
    },
    draw(ctx, S, P, W, H) {
      if (!FX.init()) return FX.none(ctx, W, H);
      const mode = normalModes.indexOf(P.normal);
      FX.pass(FX.program('material-projection', BRICKS), { turn: S.yaw, sharpness: P.sharp, mode,
        debugAxis: +P.axis, checker: +P.check }, null, 320, 132);
      compare(ctx, 'Triplanar mapping', 'Samples per map   1  →  3', ['Top down', P.axis ? 'Axis weights' : 'Triplanar'], i => {
        plinth(ctx, S.t);
        FX.copy(ctx, 320, 132, -320 * i, 0, 640, 264);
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
      U.lanes(ctx, H, ['Linear cross-fade', 'Height blend'].map((label, i) => ({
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
      compare(ctx, 'Breaking repetition', 'Texture samples   1  →  ' + costs[P.mode], ['Repeat', P.mode], i => {
        U.world(ctx, 0, 0, 320, 90, { theme: 'desert', line: 78 });
        S.ground.draw(ctx, -320 * i, 76);
        U.prop(ctx, 'rock', 24, 87, 24); U.prop(ctx, 'rock', 54, 84, 13);
        U.prop(ctx, 'flag', 276, 94, 56);
        U.shadow(ctx, 270, 94, 0, 28);
      });
    },
  });

})();
