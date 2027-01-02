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
