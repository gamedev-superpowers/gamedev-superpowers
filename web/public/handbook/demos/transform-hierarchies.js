// Transform hierarchies. A dinosaur crane lifts a basket with a passenger: body, neck, neck, head, basket, each one the child of the one before.
// Every part is drawn with a real 2 by 3 matrix, parent times local, so an uneven scale on a parent slants its children by itself.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 384, TAU = Math.PI * 2, GROUND = 326;
  const INK = '#35204a', ROOT = { x: 176, y: GROUND };
  const ZERO = { x: 462, y: GROUND }; // where the map counts from, close enough that a wrong basket stays in view
  const LONG = [126, 112], TIP = [64, 10], REST = [-1, 0.6, 0.75], LIMIT = [[-2.7, 0.35], [-1.5, 2], [-1.7, 2]];
  const TALL = 84; // from the floor of the basket to its handle
  const PLACES = [{ x: 404, y: GROUND - TALL }, { x: 520, y: 206 - TALL }];

  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const inverse = ([a, b, c, d, e, f]) => { const k = 1 / (a * d - b * c); return [d * k, -b * k, -c * k, a * k, (c * f - d * e) * k, (b * e - a * f) * k]; };
  const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const local = (x, y, angle, sx = 1) => { const c = Math.cos(angle), s = Math.sin(angle); return [c * sx, s * sx, -s, c, x, y]; };

  // World matrices of the body, both halves of the neck and the head.
  // old = the matrices of the moment the links were cut: a part then keeps asking for a parent that no longer moves.
  function chain(turn, lean, stretch, old) {
    const body = local(ROOT.x, ROOT.y, lean), one = mul(old ? old[0] : body, local(58, -116, turn[0], stretch));
    const two = mul(old ? old[1] : one, local(LONG[0], 0, turn[1]));
    return [body, one, two, mul(old ? old[2] : two, local(LONG[1], 0, turn[2]))];
  }
  const mouth = (m) => apply(m[3], ...TIP);

  // Turns the three joints until the mouth is at the goal (damped least squares, as in many arm solvers).
  function reach(S, goal, stretch) {
    for (let n = 0; n < 5; n++) {
      for (let i = 0; i < 3; i++) S.turn[i] += (REST[i] - S.turn[i]) * 0.012;
      const now = mouth(chain(S.turn, S.lean, stretch)), ex = goal.x - now[0], ey = goal.y - now[1], J = [];
      for (let i = 0; i < 3; i++) { S.turn[i] += 0.001; const t = mouth(chain(S.turn, S.lean, stretch)); S.turn[i] -= 0.001; J.push([(t[0] - now[0]) * 1000, (t[1] - now[1]) * 1000]); }
      let a = 900, b = 0, d = 900; for (const [x, y] of J) { a += x * x; b += x * y; d += y * y; }
      const det = a * d - b * b, px = (d * ex - b * ey) / det, py = (a * ey - b * ex) / det;
      J.forEach(([x, y], i) => { S.turn[i] = clamp(S.turn[i] + clamp(x * px + y * py, -0.08, 0.08), ...LIMIT[i]); });
    }
  }

  function grab(S, P) {
    const hand = S.world[3], was = [S.item[4], S.item[5]];
    // With the sum, the basket stays where it is. Without it, its place on the map is read as a distance from the head.
    S.local = P.convert ? mul(inverse(hand), S.item) : [1, 0, 0, 1, was[0] - ZERO.x, was[1] - ZERO.y];
    S.held = true; S.item = mul(hand, S.local); S.bite = 1;
    const far = Math.hypot(S.item[4] - was[0], S.item[5] - was[1]);
    S.jump = far > 2 ? { x: was[0], y: was[1], far, t: 0 } : null;
  }
  function release(S) { S.held = false; S.fall = 0; S.free = false; S.bite = 0; } // free again once the mouth has moved away

  const round = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const poly = (c, fill, ...points) => { c.fillStyle = fill; c.beginPath(); points.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); };

  let back;
  function paint() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const c = back.getContext('2d'), random = U.rng(7); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, '#f7b267'); sky.addColorStop(0.55, '#fbd29b'); sky.addColorStop(1, '#ffeccb'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    for (const [r, a] of [[92, '#fff6dd44'], [68, '#fff6dd77'], [46, '#fffaf0']]) U.circle(c, 330, 120, r, a);
    poly(c, '#eda77c', [0, 330], [0, 240], [70, 205], [150, 250], [196, 214], [232, 150], [262, 150], [300, 226], [420, 250], [520, 212], [640, 250], [640, 330]);
    poly(c, '#d98573', [0, 330], [0, 280], [110, 262], [240, 288], [400, 268], [540, 290], [640, 268], [640, 330]);
    for (const [x, y, s] of [[40, 300, 1], [600, 316, 1.5], [338, 296, 0.7]]) { // palms
      c.strokeStyle = '#8a4b5c'; c.lineWidth = 7 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + 20); c.quadraticCurveTo(x + 12 * s, y - 40 * s, x - 3 * s, y - 92 * s); c.stroke();
      for (let k = 0; k < 7; k++) { const a = -0.35 - k * 0.42, ex = Math.cos(a) * 46 * s, ey = Math.sin(a) * 24 * s; c.fillStyle = k % 2 ? '#3f8f7b' : '#56a987'; c.beginPath(); c.moveTo(x - 3 * s, y - 92 * s); c.quadraticCurveTo(x + ex * 0.6, y - 104 * s + ey * 1.3, x + ex, y - 80 * s + ey); c.quadraticCurveTo(x + ex * 0.5, y - 92 * s + ey * 0.6, x - 3 * s, y - 92 * s); c.fill(); }
    }
    c.fillStyle = '#9c5563'; c.fillRect(0, GROUND, W, H); c.fillStyle = '#b96d6b'; c.fillRect(0, GROUND, W, 9);
    for (let k = 0; k < 40; k++) { c.fillStyle = k % 2 ? '#8a4859' : '#ae6568'; c.beginPath(); c.ellipse(random() * W, GROUND + 16 + random() * 40, 4 + random() * 9, 2 + random() * 2, 0, 0, TAU); c.fill(); }
    round(c, 478, 206, 84, 124, 4, '#8b5a72'); round(c, 486, 222, 68, 108, 3, '#a46e7f'); // the tower
    c.strokeStyle = '#8b5a72'; c.lineWidth = 7; c.beginPath(); c.moveTo(488, 224); c.lineTo(552, 326); c.moveTo(552, 224); c.lineTo(488, 326); c.stroke();
    round(c, 468, 204, 104, 14, 5, '#ffd25e'); round(c, 468, 213, 104, 5, 3, '#d99a35');
  }

  const SKIN = '#25a39a', LIGHT = '#56cdb9', DARK = '#15766f';
  function body(c, S) {
    poly(c, DARK, [-52, -70], [-160, -92], [-172, -104], [-150, -62], [-52, -36]); // tail
    for (let k = 0; k < 4; k++) poly(c, '#ffb52e', [-148 + k * 28, -88 + k * 3], [-136 + k * 28, -110 + k * 2], [-122 + k * 28, -83 + k * 3]);
    round(c, -66, -112, 142, 78, 34, SKIN); round(c, -54, -107, 116, 26, 13, LIGHT);
    for (let k = 0; k < 4; k++) poly(c, '#ffb52e', [-50 + k * 25, -108], [-37 + k * 25, -133], [-22 + k * 25, -109]);
    round(c, -42, -84, 48, 30, 6, INK); round(c, -38, -80, 40, 22, 4, '#bdeef0'); poly(c, '#ffffff99', [-32, -58], [-20, -80], [-10, -80], [-22, -58]);
    round(c, -84, -42, 166, 42, 21, INK); round(c, -76, -35, 150, 28, 14, '#5a3c70');
    for (let k = 0; k < 4; k++) { U.circle(c, -60 + k * 39, -21, 11, '#ffb52e'); U.circle(c, -60 + k * 39, -21, 4.5, INK); }
    U.circle(c, 58, -116, 26, DARK);
  }
  function neck(c, long, thick, next) {
    c.beginPath(); c.moveTo(0, -thick); c.lineTo(long, -next); c.arc(long, 0, next, -Math.PI / 2, Math.PI / 2); c.lineTo(0, thick); c.arc(0, 0, thick, Math.PI / 2, -Math.PI / 2); c.fillStyle = SKIN; c.fill();
    poly(c, LIGHT, [2, -thick + 3], [long, -next + 3], [long, -next + 10], [2, -thick + 12]);
    for (let k = 0; k < 3; k++) { const x = long * (0.3 + k * 0.2), t = lerp(thick, next, x / long); poly(c, '#ffb52e', [x - 11, -t + 1], [x - 2, -t - 15], [x + 11, -t + 1]); }
    for (let k = 0; k < 3; k++) { const x = long * (0.28 + k * 0.22); poly(c, INK, [x, 13], [x + 9, 2], [x + 17, 2], [x + 8, 13]); }
  }
  function head(c, S) {
    c.save(); c.rotate(0.06 + S.jaw * 0.42); round(c, 2, 3, 62, 15, 7, DARK); for (let k = 0; k < 4; k++) poly(c, '#fff8ea', [26 + k * 9, 5], [30 + k * 9, -2], [34 + k * 9, 5]); c.restore();
    round(c, -19, -25, 58, 39, 18, SKIN); round(c, 12, -17, 62, 24, 11, SKIN); round(c, -9, -21, 74, 9, 5, LIGHT);
    for (let k = 0; k < 4; k++) poly(c, '#fff8ea', [36 + k * 9, 6], [40 + k * 9, 14], [44 + k * 9, 6]);
    U.circle(c, 64, -10, 2.4, INK);
    U.circle(c, 17, -16, 12, '#fffaf0'); U.circle(c, 21, -14, 6.5, INK); U.circle(c, 23, -17, 2.2, '#fff');
  }
  function basket(c, S) { // zero is the grip of its handle
    c.strokeStyle = '#7a3f46'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-29, 52); c.quadraticCurveTo(-27, 0, 0, 0); c.quadraticCurveTo(27, 0, 29, 52); c.stroke();
    U.hero(c, 0, TALL - 8, { h: 54, color: '#f2617a', face: 1, air: S.held && S.carry });
    poly(c, '#e9584e', [-35, 50], [35, 50], [28, TALL], [-28, TALL]); poly(c, '#f98b6c', [-35, 50], [35, 50], [33.5, 59], [-33.5, 59]);
    c.strokeStyle = '#b93f45'; c.lineWidth = 2.5; c.beginPath(); for (const x of [-17, 0, 17]) { c.moveTo(x, 61); c.lineTo(x * 0.85, TALL - 1); } c.moveTo(-32, 71); c.lineTo(32, 71); c.stroke();
  }

  define('transform-hierarchies', {
    h: H,
    play: { controls: 'drag the neck or the head, tap the basket to let go', tap: 'steer' },
    hint: 'Drag the lower neck, and everything after it comes along. Touch the handle with the mouth to pick up the basket. Then stretch the lower neck and watch the corners of the head, or switch off the sum and pick the basket up again.',
    params: [
      { k: 'link', label: 'Parts follow their parent', type: 'bool', v: true },
      { k: 'convert', label: 'Keep its place at pickup', type: 'bool', v: true },
      { k: 'stretch', label: 'Stretch the lower neck', min: 1, max: 1.8, step: 0.05, v: 1, unit: '×' },
    ],
    init: (P) => {
      const S = { t: 0, lean: 0, turn: [...REST], old: null, item: [1, 0, 0, 1, PLACES[0].x, PLACES[0].y], local: null, held: false, fall: 9, free: true, jaw: 0, bite: 0, jump: null, drag: null, clock: 0, carry: false, place: 0, from: null, spark: 0 };
      S.world = chain(S.turn, 0, P.stretch); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; S.lean = Math.sin(S.t * 1.7) * 0.012;
      if (P.link) S.old = null; else S.old ||= S.world.map((m) => [...m]);

      if (I.auto) {
        S.clock += dt; S.drag = null;
        if (!S.from) { const at = mouth(chain(S.turn, S.lean, P.stretch)); S.from = { x: at[0], y: at[1] }; S.to = S.carry || !P.link ? PLACES[S.place ^= 1] : { x: S.item[4], y: S.item[5] }; }
        const long = S.carry ? 1.9 : 1.25, u = clamp((S.clock - 0.15) / long, 0, 1), k = u * u * (3 - 2 * u);
        reach(S, { x: lerp(S.from.x, S.to.x, k), y: lerp(S.from.y, S.to.y, k) - Math.sin(Math.PI * k) * (S.carry ? 62 : 34) }, P.stretch);
      } else {
        S.from = null; S.clock = 0; S.carry = S.held;
        const { x, y, down, clicked } = I.mouse;
        if (clicked) {
          const inside = Math.abs(x - S.item[4] - S.item[2] * 50) < 42 && Math.abs(y - S.item[5] - S.item[3] * 50) < 46;
          if (S.held && inside) release(S);
          else {
            let best = 70; S.drag = null;
            for (let i = 0; i < 3; i++) {
              const a = apply(S.world[i + 1], 0, 0), b = apply(S.world[i + 1], i < 2 ? LONG[i] : 66, 0), dx = b[0] - a[0], dy = b[1] - a[1];
              const u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0.12, 1), far = Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u);
              if (far < best) { best = far; S.drag = { i, off: null }; }
            }
          }
        }
        if (!down) S.drag = null;
        if (S.drag) { // in the space of the parent the part turns around its own joint, whatever the parents do
          const { i } = S.drag, p = apply(inverse((S.old || S.world)[i]), x, y), pin = [[58, -116], [LONG[0], 0], [LONG[1], 0]][i], a = Math.atan2(p[1] - pin[1], p[0] - pin[0]);
          S.drag.off ??= a - S.turn[i];
          const turn = a - S.drag.off - S.turn[i], step = Math.atan2(Math.sin(turn), Math.cos(turn));
          S.turn[i] = clamp(S.turn[i] + step * (1 - Math.exp(-25 * dt)), ...LIMIT[i]);
        }
      }
      S.world = chain(S.turn, S.lean, P.stretch, S.old);

      const at = mouth(S.world), gap = Math.hypot(at[0] - S.item[4], at[1] - S.item[5]);
      if (S.held) S.item = mul(S.world[3], S.local);
      else {
        S.fall += dt; if (gap > 40) S.free = true;
        const k = 1 - Math.exp(-12 * dt), x = clamp(S.item[4], 300, 604), floor = Math.abs(x - 520) < 62 && S.item[5] < 150 ? PLACES[1].y : PLACES[0].y;
        const y = S.item[5] < floor ? Math.min(floor, S.item[5] + (40 + S.fall * 620) * dt) : lerp(S.item[5], floor, k);
        S.item = [lerp(S.item[0], 1, k), lerp(S.item[1], 0, k), lerp(S.item[2], 0, k), lerp(S.item[3], 1, k), lerp(S.item[4], x, k), y];
        if (!I.auto && S.free && gap < 20) grab(S, P);
      }
      if (I.auto && S.clock > (S.carry ? 2.15 : 1.5)) {
        if (S.carry) { if (S.held) release(S); S.carry = false; } else if (gap < 24) { if (!S.held) grab(S, P); S.carry = true; }
        S.clock = 0; S.from = null;
      }
      S.jaw += ((S.held ? 0.15 : clamp(1.3 - gap / 110, 0.1, 1)) - S.jaw) * (1 - Math.exp(-14 * dt));
      if (S.jump && (S.jump.t += dt) > 1.8) S.jump = null;
    },
    draw(ctx, S, P) {
      if (!back) paint();
      ctx.drawImage(back, 0, 0, W, H);
      const shade = (x, w) => { ctx.fillStyle = '#5c2c4a55'; ctx.beginPath(); ctx.ellipse(x, GROUND + 4, w, 6, 0, 0, TAU); ctx.fill(); };
      shade(ROOT.x, 104); if (S.item[5] > 150 || Math.abs(S.item[4] - 520) > 62) shade(S.item[4], clamp(40 - (GROUND - TALL - S.item[5]) * 0.1, 14, 40));
      if (!P.convert) { // the zero point of the map
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ZERO.x - 9, ZERO.y); ctx.lineTo(ZERO.x + 9, ZERO.y); ctx.moveTo(ZERO.x, ZERO.y - 9); ctx.lineTo(ZERO.x, ZERO.y + 9); ctx.stroke();
        U.text(ctx, 'map 0, 0', ZERO.x, ZERO.y + 28, '#fffaf0', 13, 'center');
      }
      const put = (m, fn) => { ctx.save(); ctx.transform(...m); fn(); ctx.restore(); };
      const [trunk, one, two, skull] = S.world;
      put(trunk, () => body(ctx, S));
      put(one, () => neck(ctx, LONG[0], 24, 19));
      put(two, () => neck(ctx, LONG[1], 19, 15));
      put(S.item, () => basket(ctx, S));
      put(skull, () => head(ctx, S));

      // The own axes of every part. They stay square until a parent is stretched.
      const axes = (m, size) => {
        const o = [m[4], m[5]], n = Math.hypot(m[0], m[1]), k = Math.hypot(m[2], m[3]);
        for (const [x, y, color] of [[m[0] / n, m[1] / n, '#ff4f5e'], [-m[2] / k, -m[3] / k, '#fff06a']]) {
          const e = [o[0] + x * size, o[1] + y * size]; U.arrow(ctx, ...o, ...e, INK, 6); U.arrow(ctx, ...o, ...e, color, 3);
        }
        U.circle(ctx, ...o, 6.5, INK); U.circle(ctx, ...o, 4, '#fffaf0');
      };
      axes(one, 38); axes(two, 38); axes(skull, 38);
      if (S.held) axes(S.item, 28);

      const corner = Math.acos(clamp((skull[0] * -skull[2] + skull[1] * -skull[3]) / (Math.hypot(skull[0], skull[1]) * Math.hypot(skull[2], skull[3])), -1, 1)) * 180 / Math.PI;
      const say = (label, x, y, color) => { ctx.font = U.font(15, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; const w = ctx.measureText(label).width + 20; x = clamp(x, w / 2 + 6, W - w / 2 - 6); y = clamp(y, 26, H - 14); round(ctx, x - w / 2, y - 18, w, 26, 9, INK); ctx.fillStyle = color; ctx.fillText(label, x, y); };
      if (S.jump) {
        const { x, y, far, t } = S.jump; ctx.globalAlpha = clamp((1.8 - t) * 3, 0, 1);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(S.item[4], S.item[5]); ctx.stroke(); ctx.setLineDash([]);
        U.circle(ctx, x, y, 7, '#ffffff'); say(`jumped ${Math.round(far)} px`, x, y - 20, '#ff9db0'); ctx.globalAlpha = 1;
      } else if (Math.abs(corner - 90) > 1) say(`corner: ${Math.round(corner)}°`, skull[4] + 20, skull[5] - 62, '#ff9db0');
      else if (!P.link) say('no parent', two[4], two[5] - 50, '#ff9db0');
    },
  });
})();
