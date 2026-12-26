// Art chapters: visual foundations, 2D art and 3D modeling.
// Every number shown is measured from the drawn pixels or the geometry on screen.
(() => {
  const { define, GL, U } = Demo;
  const { accent: orange, good: sage, bad: coral, ink, mute: muted, bg2: panelColor } = U.C;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });
  const toggle = (k, label, v) => ({ k, label, type: 'bool', v });
  function label(c, x, y, str, color = ink, align = 'left', size = 13) {
    c.fillStyle = color; c.font = U.font(size, 600); c.textAlign = align; c.fillText(str, x, y);
  }
  function box(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }
  function surface(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
  function poly(c, pts, color) { c.fillStyle = color; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); }

  // ---------- Silhouette ----------
  // Figure in a 100 x 100 box, feet at y = 96. swing: 0 = arm on the torso, 1 = raised clear of it.
  const pal = { skin: '#f3c79b', coat: U.C.bad, trim: U.C.yellow, leg: '#35505a', hair: '#59392c', steel: '#f8f6ea' };
  function limb(c, pts, width, color) {
    c.save(); c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); c.restore();
  }
  function bodyShape(c, solid) {
    const k = (color) => solid || color;
    limb(c, [[45, 62], [39, 78], [37, 93]], 9, k(pal.leg)); limb(c, [[55, 62], [60, 78], [65, 93]], 9, k(pal.leg));
    poly(c, [[37, 34], [61, 34], [65, 68], [33, 68]], k(pal.coat));
    U.circle(c, 49, 22, 11, k(pal.skin));
    poly(c, [[37, 21], [39, 11], [50, 8], [60, 13], [60, 18], [47, 18], [41, 27]], k(pal.hair));
    if (!solid) { box(c, 36, 55, 27, 4, pal.trim); box(c, 48, 35, 2, 20, pal.trim); box(c, 54, 21, 3, 4, '#231e1b'); }
  }
  function armShape(c, swing, solid) {
    const k = (color) => solid || color, a = U.lerp(1.5, -0.35, swing), b = U.lerp(2.0, -1.15, swing);
    const elbow = [55 + 15 * Math.cos(a), 39 + 15 * Math.sin(a)], hand = [elbow[0] + 13 * Math.cos(b), elbow[1] + 13 * Math.sin(b)];
    const s = U.lerp(-2.0, -1.0, swing);
    limb(c, [hand, [hand[0] + 27 * Math.cos(s), hand[1] + 27 * Math.sin(s)]], 4, k(pal.steel));
    limb(c, [[55, 39], elbow, hand], 7.5, k('#e0684f')); U.circle(c, ...hand, 4.5, k(pal.skin));
  }
  // Share of arm and sword pixels that fall outside the body at the target size.
  function armVisible(swing, size) {
    const mask = (draw) => {
      const c = surface(size, size).getContext('2d', { willReadFrequently: true });
      c.scale(size / 100, size / 100); draw(c); return c.getImageData(0, 0, size, size).data;
    };
    const body = mask((c) => bodyShape(c, '#fff')), arm = mask((c) => armShape(c, swing, '#fff'));
    let all = 0, clear = 0;
    for (let i = 3; i < arm.length; i += 4) if (arm[i] > 127) { all++; if (body[i] < 128) clear++; }
    return all ? clear / all : 0;
  }
  // The figure redrawn on a coarse grid with hard edges, `cells` texels tall.
  function figure(cells, swing, solid, view) {
    if (!view || view.width !== cells || view.height !== cells) view = surface(cells, cells);
    const c = view.getContext('2d', { willReadFrequently: true });
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cells, cells);
    c.scale(cells / 100, cells / 100); bodyShape(c, solid); armShape(c, swing, solid);
    const image = c.getImageData(0, 0, cells, cells);
    for (let at = 3; at < image.data.length; at += 4) image.data[at] = image.data[at] > 110 ? 255 : 0;
    c.putImageData(image, 0, 0);
    return view;
  }
  define('silhouette-readability', {
    h: 320, fidelity: 'live-sim', params: [range('swing', 'Arm clearance', 0, 100, 85, 5, '%'), range('size', 'Size in game', 16, 64, 32, 4, ' px'), toggle('detail', 'Show the costume', false)],
    hint: 'Lower the arm with the slider, then look at the small copy. That is the size players see.',
    init: () => ({ t: 0, cache: {}, bigBuf: surface(50, 50), smallBuf: null }),
    update(s, dt) { s.t += dt; },
    draw(c, s, p) {
      const breathe = Math.sin(s.t * 2), fill = p.detail ? '' : '#1b2226', poses = [0, p.swing / 100];
      const seen = poses.map((swing) => (s.cache[`${swing}|${p.size}`] ??= armVisible(swing, p.size)));
      if (!s.smallBuf || s.smallBuf.width !== p.size) s.smallBuf = surface(p.size, p.size);
      U.clear(c, 320);
      U.pair(c, 320, [
        { label: 'arm in front of the body', good: false, caption: 'the sword melts into the coat' },
        { label: 'arm away from the body', good: seen[1] >= 0.55, caption: 'same character, same sword: now the pose reads at any size' },
      ].map((panel, i) => ({ ...panel, verdict: `${Math.round(seen[i] * 100)}% of the arm and sword is visible` })), (c, w, top, base, i) => {
        const ground = base - 34, pose = U.clamp(poses[i] + (i ? breathe * 0.04 : 0), 0, 1), tall = 176;
        U.world(c, 0, top, w, base - top, { theme: 'dusk', line: ground - top, ground: true, sun: false, seed: 2 });
        const big = figure(50, pose, fill, s.bigBuf), small = figure(p.size, pose, fill, s.smallBuf);
        U.shadow(c, 112, ground, 0, 46); U.blit(c, big, 112 - tall / 2, ground - tall * 0.96 + breathe * 0.8, tall, tall);
        U.shadow(c, 264, ground, 0, p.size * 0.4); U.blit(c, small, 264 - p.size / 2, Math.round(ground - p.size * 0.96), p.size, p.size);
      });
    },
  });

  // ---------- Value grouping ----------
  const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  const tint = (rgb, k) => rgb.map((v) => Math.round(U.clamp(v * k, 0, 255)));
  const css = (rgb) => `rgb(${rgb.join(',')})`;
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  function courtyard(c, w, h, o) {
    const ground = h - 26, tower = [103, 93, 89], wall = [92, 84, 82], windows = tint([255, 176, 92], o.windows), exit = tint([255, 226, 160], o.exit), frame = tint(wall, 1 - o.frame);
    ['#24394a', '#2d4658', '#3a5565', '#4b6672'].forEach((color, k) => box(c, 0, k * 18, w, h, color));
    box(c, 0, 46, w, ground - 46, css(wall));
    for (let x = 0; x < w; x += 12) box(c, x, 41, 6, 6, css(wall));
    for (const x of [8, w - 38]) { box(c, x, 24, 30, ground - 24, css(tower)); for (let k = 0; k < 3; k++) box(c, x + k * 12, 18, 6, 6, css(tower)); }
    for (const x of [16, 25, w - 30, w - 21]) for (const y of [34, 54, 74]) box(c, x, y, 5, 8, css(windows));
    for (const x of [48, w - 53]) box(c, x, 58, 5, 8, css(windows));
    const cx = w / 2, arch = (half, top, color) => { for (let y = 0; y < half; y++) { const reach = Math.round(Math.sqrt(half * half - (half - y) ** 2)); box(c, cx - reach, top + y, reach * 2, 1, color); } box(c, cx - half, top + half, half * 2, ground - top - half, color); };
    arch(21, 50, css(frame)); arch(11, 64, css(exit));
    box(c, 0, ground, w, h - ground, '#3f3836'); box(c, 0, ground, w, 1, '#59514c');
    c.globalAlpha = 0.3 * o.exit; for (let y = 0; y < h - ground; y++) box(c, cx - 11 - Math.round(y * 0.5), ground + y, 22 + Math.round(y * 0.5) * 2, 1, css(exit)); c.globalAlpha = 1;
    U.hero(c, cx - 32, h - 8, { h: 15, color: '#6f7d86' });
    return { exit: ratio(exit, frame), windows: ratio(windows, tower) };
  }
  define('value-grouping', {
    h: 320, fidelity: 'live-sim', params: [range('windows', 'Window brightness', 10, 100, 45, 5, '%'), range('exit', 'Exit brightness', 30, 100, 100, 5, '%'), range('frame', 'Arch shadow', 0, 90, 75, 5, '%')],
    tip: 'Move the pointer to slide the line', hint: 'The moving line removes the color. Move the pointer over a scene to hold it. The sliders change the right scene.',
    init: () => ({ t: 0, views: [surface(160, 132), surface(160, 132)], key: '', scenes: null }),
    update(s, dt) { s.t += dt; },
    draw(c, s, p, W, H, I) {
      const key = `${p.windows}|${p.exit}|${p.frame}`;
      if (s.key !== key) {
        s.key = key;
        s.scenes = [{ windows: 1, exit: 0.85, frame: 0.1 }, { windows: p.windows / 100, exit: p.exit / 100, frame: p.frame / 100 }].map((look, i) => {
          const view = s.views[i], vc = view.getContext('2d');
          vc.clearRect(0, 0, 160, 132);
          return { view, ...courtyard(vc, 160, 132, look) };
        });
      }
      const scenes = s.scenes;
      U.clear(c, H);
      U.pair(c, H, scenes.map(({ exit, windows }, i) => {
        const wins = exit > windows * 1.5;
        return { label: i ? 'one bright spot' : 'everything is bright', good: wins, verdict: `exit contrast ${exit.toFixed(1)}, windows ${windows.toFixed(1)}`, caption: wins ? 'the exit is the strongest light, so the eye goes there first' : 'the windows shout as loud as the exit' };
      }), (c, w, top, base, i) => {
        const { x, y, inside } = I.mouse, over = inside && x >= i * w && x < (i + 1) * w && y > top;
        const split = Math.round((over ? x - i * w : w * (0.5 - 0.48 * Math.cos(s.t * 0.7))) / 2) * 2;
        U.blit(c, scenes[i].view, 0, top, w, base - top);
        c.save(); c.beginPath(); c.rect(0, top, split, base - top); c.clip(); c.filter = 'grayscale(1)'; U.blit(c, scenes[i].view, 0, top, w, base - top); c.restore();
        box(c, split, top, 2, base - top, ink);
      });
    },
  });

  // ---------- Integer pixel scaling ----------
  const sprite = ['.......kkk......', '.....kkrrk......', '....krrrrrk.....', '...krrrrrrrk....', '..krrkkkkkrrk...', '..krkskskskrk...', '..krkssssskrk...', '...krrrrrrrk....', '..kbbrryrrbbk...', '.kbbbbbybbbbbk..', '.kskbbbbbbbksk..', '..kkyyyyyyykk...', '...kbbbbbbbk....', '...kbbkkkbbk....', '...kkkk.kkkk....', '................'];
  const inks = { k: '#211a1a', r: '#e08a45', s: '#f1bd92', b: '#5d4f78', y: '#f3cb69' };
  const OUT = 96, ROWS = 60, MAG = 3;
  define('pixel-scaling', {
    h: 320, fidelity: 'live-sim', params: [range('scale', 'Requested scale', 1.25, 6, 3.5, 0.25, '×'), toggle('grid', 'Show column widths', true)],
    hint: 'The bars show how wide each column of the drawing became. Try 4× and the two sides match.',
    init: () => ({ t: 0, views: [surface(OUT, ROWS), surface(OUT, ROWS)] }),
    update(s, dt) { s.t += dt; },
    draw(c, s, p) {
      const views = [p.scale, Math.floor(p.scale)].map((scale, i) => {
        const view = s.views[i], v = view.getContext('2d'), swing = Math.sin(s.t * 0.9) * 8;
        v.clearRect(0, 0, OUT, ROWS);
        // Nearest sampling at pixel centers, as a GPU point filter does.
        const left = (OUT - 16 * scale) / 2 + (Number.isInteger(scale) ? Math.round(swing) : swing), top = Math.round((ROWS - 16 * scale) / 2), widths = Array(16).fill(0);
        let first = -1;
        for (let ox = 0; ox < OUT; ox++) {
          const col = Math.floor((ox + 0.5 - left) / scale); if (col < 0 || col > 15) continue;
          if (first < 0) first = ox; widths[col]++;
          for (let oy = 0; oy < ROWS; oy++) { const color = inks[sprite[Math.floor((oy + 0.5 - top) / scale)]?.[col]]; if (color) box(v, ox, oy, 1, 1, color); }
        }
        // At 6x the drawing is as wide as the view, so only complete columns are judged.
        const sizes = [...new Set(widths.filter((n, k) => left + k * scale >= 0 && left + (k + 1) * scale <= OUT))].sort();
        return { scale, view, widths, first, sizes, even: sizes.length === 1 };
      });
      U.clear(c, 320);
      U.pair(c, 320, views.map(({ scale, sizes, even }, i) => ({
        label: `${i ? 'whole scale' : 'any scale'}, ${scale}×`, good: even, verdict: even ? `every column is ${sizes[0]} px wide` : `columns are ${sizes.join(' or ')} px wide`,
        caption: i ? 'round down to a whole number and fill the rest with a border' : even ? 'a whole number needs no rounding' : 'some columns get an extra pixel, and they shimmer when the character moves',
      })), (c, w, top, base, i) => {
        const { view, widths, first, sizes, even } = views[i], x = (w - OUT * MAG) / 2;
        box(c, 0, top, w, base - top, panelColor);
        U.blit(c, view, x, top + 22, OUT * MAG, ROWS * MAG);
        if (!p.grid) return;
        let at = x + first * MAG;
        widths.forEach((n) => { if (n) box(c, at, 250, n * MAG - 2, 12, even || n === sizes[0] ? sage : coral); at += n * MAG; });
      });
    },
  });

  // ---------- Parallax ----------
  const TILE = 640, CUT = 520;
  const wrap = (x, n) => ((x % n) + n) % n;
  // Each picture repeats after TILE px. Repeating it after CUT px leaves edges that do not meet.
  function valley(c, cam, ground, f, period) {
    ['far', 'mid', 'near'].forEach((key, k) => {
      const picture = U.scenery('dusk', k, TILE), tall = TILE * 420 / 1280;
      for (let left = -Math.round(wrap(cam * f[key], period)); left < TILE; left += period) c.drawImage(picture, 0, 0, picture.width * period / TILE, picture.height, left, ground - tall, period, tall);
    });
  }

  define('parallax-layers', {
    h: 340, fidelity: 'live-sim', params: [range('far', 'Mountains', 0, 1, 0.15, 0.05, '×'), range('mid', 'Hills', 0, 1, 0.4, 0.05, '×'), range('near', 'Trees', 0, 1.2, 0.8, 0.05, '×'), toggle('seam', 'Edges match', true)],
    tip: 'Move the pointer left or right to steer', hint: 'Move the pointer left or right to steer. Turn off Edges match to see the hills jump where the picture repeats.',
    init: () => ({ t: 0, cam: 0 }),
    update(s, dt, p, I) { const v = I.mouse.inside ? (I.mouse.x - 320) * 0.8 : 110; s.t += dt * Math.min(1.4, Math.abs(v) / 110); s.face = v < 0 ? -1 : 1; s.cam += v * dt; },
    draw(c, s, p) {
      U.clear(c, 340);
      U.lanes(c, 340, [
        { label: 'everything moves together', good: false, verdict: 'looks flat', caption: 'the mountains slide past as fast as the grass' },
        { label: 'far things move slower', good: p.seam, verdict: p.seam ? `hills at ${Math.round(p.mid * 100)}% of the camera speed` : 'the picture jumps where it repeats', caption: p.seam ? 'each layer has its own speed, and the eye reads it as distance' : 'the left and right edges of a layer must meet' },
      ], (c, w, h, i) => {
        const ground = h - 34;
        U.world(c, 0, 28, w, h - 28, { theme: 'dusk', line: ground - 28, layers: false });
        valley(c, s.cam, ground, i ? p : { far: 1, mid: 1, near: 1 }, i && !p.seam ? CUT : TILE);
        U.ground(c, -(Math.round(wrap(s.cam, TILE) / 2) * 2), ground, TILE * 2, h - ground);
        U.shadow(c, 250, ground, 0, 24);
        U.hero(c, 250, ground, { run: s.t * 11, face: s.face || 1, color: U.C.accent, h: 40 });
      });
    },
  });

  const T = GL.T,
    D = Demo.Diorama;
  const free = (view) => D.dispose(view?.scene);
  function noWebGL(c, h) {
    U.text(c, 'WebGL is off. Measurements are still available.', 320, h / 2, muted, 13, 'center');
  }

  const STEP = 2,
    WALLS = 4;
  function kit() {
    const { scene } = D.stage('desert', 2.9, 14, 33);
    const { stone, slate, steel, brass, ember } = D.paint;
    const land = new D.Batch();
    D.island(land, 4, 0, 0, 13, 4.2);
    for (const x of [-1.25, 9.3]) {
      land.prop(D.pine(), x, 0, -0.4, 3.7);
      land.prop(D.pine(), x - 0.63, 0, 0.1, 2.1);
      land.prop(D.lantern(), x, 0, 1.1, 1.3);
    }
    for (let i = 0; i < 18; i++) {
      const x = i * 0.76 - 2;
      if (Math.abs(x - 5) > 1) D.rock(land, x, 0, 1.42 + Math.cos(i) * 0.32, 0.19 + 0.31 * U.hash(i, 9));
    }
    land.build(scene);
    const guard = D.place(scene, D.robot(), 5, 0, 0.62, 1.23, -0.33);
    D.shadow(scene, 5, 0.68, 1.6, 1);
    const walls = [],
      joins = [];
    for (let k = 0; k < WALLS; k++) {
      const b = new D.Batch();
      const gate = k === 2;
      for (let j = 0; j < 6; j++) {
        const gap = gate && j < 5 ? (j === 4 ? 0.38 : 0.58) : 0;
        for (const side of [-1, 1]) {
          const span = 1 - gap;
          const mid = 1 + side * (1 - span / 2);
          b.box(slate, mid, 0.19 + j * 0.38, 0, span, 0.38, 0.4);
          b.box(
            j === 0 ? slate : (j + k + side) % 3 ? stone : steel,
            mid,
            0.19 + j * 0.38,
            0.15,
            span - 0.02,
            0.358,
            0.22 + 0.03 * U.hash(j, k),
          );
        }
      }
      b.box(steel, 1, 2.36, 0, 2, 0.16, 0.64);
      for (const x of [0.25, 1.25]) b.box(stone, x, 2.61, 0, 0.5, 0.34, 0.5);
      if (!gate) {
        b.box(brass, 1, 2.04, 0.34, 0.88, 0.08, 0.09);
        b.box(ember, 1, 1.53, 0.33, 0.61, 0.99, 0.07);
        b.box(ember, 1, 1.04, 0.33, 0.43, 0.43, 0.07, 0, Math.PI / 4);
        b.box(U.C.yellow, 1, 1.53, 0.38, 0.25, 0.25, 0.04, 0, Math.PI / 4);
      }
      const wall = b.build(scene);
      wall.position.x = k * STEP;
      walls.push(wall);
      if (k) {
        const seam = new D.Batch().box(U.C.bad, 0.5, 1.23, 0.293, 1, 2.46, 0.08);
        const joint = seam.build(scene, new T.MeshBasicMaterial());
        joint.position.x = k * STEP;
        joins.push(joint);
      }
    }
    return { scene, walls, joins, guard, camera: new T.PerspectiveCamera(24, 640 / 220, 0.1, 60) };
  }
  define('modular-kits', {
    h: 340,
    fidelity: 'live-gpu',
    params: [
      range('width', 'Wall width', 1.8, 2.1, 1.94, 0.01, ' m'),
      range('angle', 'Camera turn', -35, 35, 0, 1, '°'),
    ],
    hint: 'Pivots snap every 2 m on the left edge of each wall. Set the width to 2.00 m to close every joint. Light shows through gaps and coral marks overlaps.',
    init: () => ({ t: 0 }),
    update(s, dt) {
      s.t += dt;
    },
    dispose(s) {
      free(s.view);
    },
    draw(c, s, p) {
      U.clear(c, 340);
      const gap = Math.round((STEP - p.width) * 100);
      if (GL.ok()) {
        const { camera: cam, walls, joins, guard } = (s.view ||= kit());
        walls.forEach((wall) => (wall.scale.x = p.width / STEP));
        for (const joint of joins) {
          joint.visible = gap !== 0;
          joint.material.color.set(gap < 0 ? U.C.bad : U.C.yellow);
          joint.scale.x = p.width - STEP;
        }
        guard.rotation.y = -0.28 + 0.32 * Math.sin(s.t);
        const a = ((p.angle + Math.sin(s.t * 0.5) * 2) * Math.PI) / 180;
        cam.position.set(4 + Math.sin(a) * 9.6, 3.25, Math.cos(a) * 9.6);
        cam.lookAt(4, 1.28, 0);
        GL.render(c, s.view.scene, cam, 0, 0, 640, 220);
      } else noWebGL(c, 220);
      const px = 62,
        X = (m) => 72 + m * px,
        y = 256;
      label(c, 16, y + 5, 'Plan', muted, 'left', 12);
      for (let i = 0; i < WALLS; i++)
        box(c, X(i * STEP), y - 8, p.width * px, 16, i % 2 ? D.paint.stone : D.paint.steel);
      for (let i = 1; i < WALLS; i++)
        if (gap) {
          const gw = Math.max(2, (Math.abs(gap) / 100) * px);
          box(c, gap > 0 ? X(i * STEP) - gw : X(i * STEP), y - 13, gw, 26, gap > 0 ? orange : coral);
        }
      for (let i = 0; i <= WALLS; i++) {
        box(c, X(i * STEP), y + 15, 1, 7, muted);
        label(c, X(i * STEP), y + 35, `${i * STEP} m`, muted, 'center', 11);
      }
      label(
        c,
        320,
        322,
        `2.00 − ${p.width.toFixed(2)} m  →  ` +
          (gap > 0
            ? `${gap} cm gap at every joint`
            : gap < 0
              ? `${-gap} cm overlap at every joint`
              : 'every joint is sealed'),
        gap ? coral : sage,
        'center',
      );
    },
  });

  // ---------- Bevel ----------
  // Cube of half-size h: 6 flat faces, 12 edge strips and 8 corner patches, each with n segments.
  function beveledCube(h, w, n) {
    const out = [],
      inner = h - w,
      quarter = Math.PI / 2,
      signs = [-1, 1];
    const quad = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let a = 0; a < 3; a++) {
      const point = (along, b, c) => {
        const v = [0, 0, 0];
        v[a] = along;
        v[(a + 1) % 3] = b;
        v[(a + 2) % 3] = c;
        return v;
      };
      for (const s of signs)
        quad(
          point(s * h, -inner, -inner),
          point(s * h, inner, -inner),
          point(s * h, inner, inner),
          point(s * h, -inner, inner),
        );
      if (w)
        for (const sb of signs)
          for (const sc of signs)
            for (let k = 0; k < n; k++) {
              const at = (j, side) =>
                point(
                  side * inner,
                  sb * (inner + w * Math.cos((j / n) * quarter)),
                  sc * (inner + w * Math.sin((j / n) * quarter)),
                );
              quad(at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1));
            }
    }
    if (w)
      for (const sx of signs)
        for (const sy of signs)
          for (const sz of signs)
            for (let u = 0; u < n; u++)
              for (let v = 0; v < n; v++) {
                const at = (i, j) => {
                  const a = (i / n) * quarter,
                    b = (j / n) * quarter;
                  return [
                    sx * (inner + w * Math.sin(a) * Math.cos(b)),
                    sy * (inner + w * Math.cos(a)),
                    sz * (inner + w * Math.sin(a) * Math.sin(b)),
                  ];
                };
                if (u) quad(at(u, v), at(u + 1, v), at(u + 1, v + 1), at(u, v + 1));
                else out.push(...at(0, v), ...at(1, v), ...at(1, v + 1)); // the pole is a single point
              }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  }
  function shrine(theme) {
    const { scene, sun } = D.stage(theme, 1.29, 8, 19);
    const b = new D.Batch();
    D.island(b, 0, -1.11, 0, 5.8, 4, theme);
    for (const sign of [-1, 1]) {
      const x = sign * (theme === 'snow' ? 1.5 : 2);
      b.prop(D.pine(theme === 'snow'), x, -1.11, -1.4, 2.45);
      b.prop(D.lantern(), x, -1.11, 0.61, 1.5);
      D.rock(b, x, -1.11, 1, 0.65);
    }
    b.box(D.paint.slate, 0, -1.05, 0, 2.81, 0.1, 2.8);
    b.build(scene);
    D.shadow(scene, 0, 0, 3.25, 3.25, -0.99);
    return { scene, sun };
  }
  function crate(width, segments) {
    const { scene, sun } = shrine('night');
    sun.intensity = 0.65;
    const mesh = D.place(
      scene,
      beveledCube(1, width, segments),
      0,
      0,
      0,
      1,
      0,
      new T.MeshStandardMaterial({
        color: D.paint.enamel,
        metalness: 0.28,
        roughness: 0.33,
        flatShading: true,
        side: T.DoubleSide,
      }),
    );
    const trim = new D.Batch();
    for (const s of [-1, 1]) {
      trim.box(D.paint.visor, 0, 0, s * 1.002, 0.73, 0.73, 0.02, 0, Math.PI / 4);
      trim.box(D.paint.brass, 0, 0, s * 1.019, 0.43, 0.43, 0.02, 0, Math.PI / 4);
      trim.box(D.paint.visor, s * 1.002, 0, 0, 0.02, 0.38, 0.97);
      for (const z of [-0.32, 0, 0.32]) trim.box(D.paint.brass, s * 1.02, 0, z, 0.02, 0.24, 0.14);
    }
    trim.build(mesh);
    const light = new T.PointLight(D.paint.key, 88);
    scene.add(light);
    return { scene, mesh, light, triangles: mesh.geometry.attributes.position.count / 3 };
  }
  define('beveled-edges', {
    h: 340,
    fidelity: 'live-gpu',
    params: [
      range('width', 'Bevel width', 1, 30, 10, 1, ' cm'),
      range('segments', 'Segments', 1, 8, 3),
      range('distance', 'View distance', 5, 60, 6, 1, ' m'),
    ],
    hint: 'A light circles two 2 m crates. Move farther away until the bevel drops below one pixel, then compare adding segments with adding width.',
    init: () => ({ t: 0 }),
    update(s, dt) {
      s.t += dt;
    },
    dispose(s) {
      free(s.sharp);
      free(s.soft);
    },
    draw(c, s, p) {
      U.clear(c, 340);
      const fov = 42,
        w = p.width / 100,
        px = (w * Math.SQRT2 * 248) / (2 * Math.tan((fov * Math.PI) / 360) * p.distance);
      if (GL.ok()) {
        const key = `${p.width}|${p.segments}`;
        s.sharp ||= crate(0, 1);
        if (s.key !== key) {
          free(s.soft);
          s.soft = crate(w, p.segments);
          s.key = key;
        }
        const cam = (s.cam ||= new T.PerspectiveCamera(fov, 319 / 248, 0.1, 100));
        cam.position.set(0, p.distance * 0.42, p.distance * 0.907);
        cam.lookAt(0, 0, 0);
        for (const v of [s.sharp, s.soft]) {
          v.scene.fog.near = p.distance + 2;
          v.scene.fog.far = p.distance + 12;
          v.mesh.rotation.y = 0.62 + Math.sin(s.t * 0.4) * 0.25;
          v.light.position.set(4.2 * Math.cos(s.t), 3.6, 4.2 * Math.sin(s.t));
        }
        GL.renderViews(c, 0, 0, 640, 248, [
          [s.sharp.scene, cam, 0, 0, 319, 248],
          [s.soft.scene, cam, 321, 0, 319, 248],
        ]);
      } else noWebGL(c, 248);
      U.tag(c, 14, 20, 'Sharp corner', U.C.ink, 'left');
      U.tag(c, 334, 20, 'Beveled corner', U.C.ink, 'left');
      const ok = px >= 1;
      label(c, 14, 274, 'No rim to catch light', coral);
      label(c, 334, 274, `Rim about ${px < 10 ? px.toFixed(1) : Math.round(px)} px wide`, ok ? sage : coral);
      label(c, 14, 296, '12 triangles', muted);
      if (s.soft) label(c, 334, 296, `${s.soft.triangles} triangles`, muted);
      label(
        c,
        320,
        325,
        ok
          ? 'Width sets the size of the highlight. Segments round it.'
          : 'Below one pixel. More segments cannot bring it back.',
        ink,
        'center',
      );
    },
  });

  // ---------- Flat and smooth shading ----------
  function ball(n, flat) {
    const { scene, sun } = shrine('snow'),
      geo = new T.SphereGeometry(1, n, Math.max(2, Math.round(n / 2)));
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color: D.paint.ember, roughness: 0.34, flatShading: flat }),
    );
    const wire = new T.LineSegments(
      new T.WireframeGeometry(geo),
      new T.LineBasicMaterial({ color: U.C.ink, transparent: true, opacity: 0.38 }),
    );
    wire.scale.setScalar(1.003);
    mesh.add(wire);
    scene.add(mesh);
    sun.intensity = 3.2;
    return { scene, mesh, wire, sun };
  }
  define('flat-smooth-shading', {
    h: 340,
    fidelity: 'live-gpu',
    params: [
      range('sides', 'Sides around', 6, 40, 10, 2),
      toggle('wire', 'Show wireframe', false),
      toggle('ring', 'Compare with a true circle', true),
    ],
    hint: 'Both balls use the same triangles. Smooth shading changes the highlight, but the outline keeps its corners until you add sides.',
    init: () => ({ t: 0 }),
    update(s, dt) {
      s.t += dt;
    },
    dispose(s) {
      s.balls?.forEach(free);
    },
    draw(c, s, p) {
      U.clear(c, 340);
      const radius = 85;
      if (GL.ok()) {
        if (s.sides !== p.sides) {
          s.balls?.forEach(free);
          s.balls = [ball(p.sides, true), ball(p.sides, false)];
          s.sides = p.sides;
        }
        const view = 124 / radius,
          cam = (s.cam ||= new T.OrthographicCamera(-159.5 / radius, 159.5 / radius, view, -view, 0.1, 20));
        cam.position.set(0, 1.5, 6);
        cam.lookAt(0, 0, 0);
        // Looking down the pole makes the outline a regular polygon with p.sides edges (even ring count puts a ring on the equator).
        s.balls.forEach((b) => {
          b.wire.visible = p.wire;
          b.mesh.rotation.set(Math.atan2(6, 1.5), s.t * 0.25, 0);
          b.sun.position.set(Math.cos(s.t * 0.8) * 4, 3.2, Math.sin(s.t * 0.8) * 4);
        });
        GL.renderViews(
          c,
          0,
          0,
          640,
          248,
          s.balls.map((b, i) => [b.scene, cam, i * 321, 0, 319, 248]),
        );
        if (p.ring)
          for (const x of [159.5, 480.5]) {
            c.save();
            c.strokeStyle = U.C.ink;
            c.lineWidth = 1.5;
            c.setLineDash([4, 4]);
            c.beginPath();
            c.arc(x, 124, radius, 0, 7);
            c.stroke();
            c.restore();
          }
      } else noWebGL(c, 248);
      U.tag(c, 14, 20, 'Flat', U.C.ink, 'left');
      U.tag(c, 334, 20, 'Smooth', U.C.ink, 'left');
      const rings = Math.max(2, Math.round(p.sides / 2)),
        tris = p.sides * (rings - 1) * 2,
        r = rings % 2 ? Math.cos(Math.PI / 2 / rings) : 1,
        miss = (1 - r * Math.cos(Math.PI / p.sides)) * radius;
      label(c, 14, 274, 'One normal per face', orange);
      label(c, 334, 274, 'Normals blend across faces', sage);
      label(c, 14, 296, `${tris} triangles`, muted);
      label(c, 334, 296, `${tris} triangles`, muted);
      label(
        c,
        320,
        325,
        miss < 1
          ? 'The outline is within 1 px of a circle.'
          : `Both outlines have ${p.sides} straight sides, up to ${miss.toFixed(1)} px off.`,
        ink,
        'center',
      );
    },
  });
})();
