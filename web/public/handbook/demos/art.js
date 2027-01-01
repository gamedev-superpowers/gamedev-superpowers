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
})();
