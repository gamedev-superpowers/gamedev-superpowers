// Influence maps: enemies and allies each stamp a falloff circle into a grid; a recipe combines the
// grids with an "interest" circle around the agent and the highest cell is where the agent should go.
// Left: the two base maps (enemy threat in red, ally threat in blue). Right: the recipe's result.
(() => {
  const { U, define } = Demo;
  const { C, clamp, mix } = U;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });

  const COLS = 16, ROWS = 14, CELL = 18, GX = 16, GY = 44, H = 340, PANEL_W = 320;
  const N = COLS * ROWS;
  const FALL = { 'linear (n = 1)': 1, 'curved (n = 2)': 2, 'flat, then steep (n = 4)': 4 };
  const FALL_KEYS = Object.keys(FALL);
  const RECIPES = ['Safe spot', 'Front line'];
  const SAFE = 0.05; // threat below this counts as "not in danger"

  const BASE = [
    { side: 'enemy', x: 4.5, y: 4.0, w: 1 },
    { side: 'enemy', x: 11.5, y: 3.5, w: 1 },
    { side: 'enemy', x: 8.0, y: 9.5, w: 2 },
    { side: 'ally', x: 3.0, y: 11.0, w: 1 },
    { side: 'ally', x: 13.0, y: 11.0, w: 1 },
    { side: 'agent', x: 8.0, y: 6.0, w: 0 },
  ];

  function make() {
    return { t: 0, touched: false, held: -1, units: BASE.map((u) => ({ ...u })), enemy: new Float32Array(N), ally: new Float32Array(N), score: new Float32Array(N), res: null };
  }

  // stamp each unit's circle: value = strength * (1 - (d / range)^n) inside the range, 0 outside
  function stamp(grid, u, R, n) {
    for (let y = Math.max(0, Math.floor(u.y - R)); y <= Math.min(ROWS - 1, Math.floor(u.y + R)); y++) {
      for (let x = Math.max(0, Math.floor(u.x - R)); x <= Math.min(COLS - 1, Math.floor(u.x + R)); x++) {
        const d = Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y);
        if (d < R) grid[y * COLS + x] += u.w * (1 - (d / R) ** n);
      }
    }
  }

  function compute(s, p) {
    const n = FALL[p.fall] || 4;
    s.enemy.fill(0); s.ally.fill(0); s.score.fill(0);
    for (const u of s.units) if (u.side !== 'agent') stamp(u.side === 'enemy' ? s.enemy : s.ally, u, p.range, n);
    const a = s.units[s.units.length - 1];
    let best = -1, top = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x, d = Math.hypot(x + 0.5 - a.x, y + 0.5 - a.y);
        const interest = d < p.reach ? 1 - d / p.reach : 0; // the agent only considers cells it can get to
        const v = p.recipe === 'Front line' ? clamp(s.enemy[i], 0, 1) * clamp(s.ally[i], 0, 1) : clamp(1 - s.enemy[i], 0, 1);
        s.score[i] = v * interest;
        if (s.score[i] > top + 1e-9) { top = s.score[i]; best = i; }
      }
    }
    const here = Math.floor(a.y) * COLS + Math.floor(a.x);
    const at = Math.min(N - 1, Math.max(0, here));
    const bx = best < 0 ? 0 : (best % COLS) + 0.5, by = best < 0 ? 0 : Math.floor(best / COLS) + 0.5;
    s.res = {
      best, top, at, bx, by,
      dist: best < 0 ? 0 : Math.hypot(bx - a.x, by - a.y),
      threatAt: s.enemy[at], allyAt: s.ally[at],
      threatBest: best < 0 ? 0 : s.enemy[best],
      stay: best >= 0 && best === at,
    };
  }

  const cx = (x) => GX + x * CELL, cy = (y) => GY + y * CELL;
  const SIDE_COLOR = { enemy: C.bad, ally: C.blue, agent: C.yellow };

  function drawUnits(c, s) {
    for (const [i, u] of s.units.entries()) {
      const big = u.side === 'enemy' && u.w > 1;
      const h = u.side === 'agent' ? 26 : big ? 28 : 20;
      if (s.held === i) U.circle(c, cx(u.x), cy(u.y), 15, 'rgba(255,255,255,0.12)');
      U.hero(c, cx(u.x), cy(u.y) + h * 0.34, { h, color: SIDE_COLOR[u.side], face: u.x < COLS / 2 ? 1 : -1 });
    }
  }

  define('influence-maps', {
    h: H, fidelity: 'live-sim',
    modelNote: 'Stamps every unit into a 16 x 14 grid, combines the grids and finds the best cell live, every frame. Distance is straight-line, so threat passes through walls, and the agent does not walk anywhere: the ring only marks the cell a decision system would pick.',
    tip: 'Drag any robot to move it',
    hint: 'Five robots and one agent (yellow) on a 16 x 14 grid. Each pink enemy writes threat into the cells around it: strongest under its feet and zero at its range. The big enemy counts double. Blue allies write their own map. Left: the two maps, where overlapping circles add. Right: a recipe applied to them. Safe spot is one minus the enemy threat, so empty ground scores high, multiplied by a circle around the agent that fades to zero at its reach. Front line is enemy threat times ally threat, again scaled by the circle. The ring marks the highest cell.',
    params: [
      { k: 'fall', label: 'Falloff', type: 'select', options: FALL_KEYS, v: FALL_KEYS[2] },
      range('range', 'Threat range', 3, 9, 5, 1, ' cells'),
      range('reach', 'Agent reach', 3, 12, 9, 1, ' cells'),
      { k: 'recipe', label: 'Recipe', type: 'select', options: RECIPES, v: RECIPES[0] },
    ],
    init: make,
    update(s, dt, p, I) {
      s.t += dt;
      const m = I && I.mouse;
      if (m) {
        const lx = m.x % PANEL_W, gx = (lx - GX) / CELL, gy = (m.y - GY) / CELL;
        if (m.clicked && m.x >= 0) {
          let near = -1, dist = 1.4;
          s.units.forEach((u, i) => { const d = Math.hypot(u.x - gx, u.y - gy); if (d < dist) { dist = d; near = i; } });
          s.held = near;
          if (near >= 0) s.touched = true;
        }
        if (!m.down) s.held = -1;
        if (s.held >= 0 && m.down) {
          const u = s.units[s.held];
          u.x = clamp(gx, 0.5, COLS - 0.5); u.y = clamp(gy, 0.5, ROWS - 0.5);
        }
      }
      if (!s.touched) { // until someone drags, one enemy and one ally patrol so the maps visibly follow
        s.units[0].x = BASE[0].x + 2.6 * Math.sin(s.t * 0.55);
        s.units[3].y = BASE[3].y - 1.6 * Math.sin(s.t * 0.4 + 1);
      }
      compute(s, p);
    },
    draw(c, s, p, w, h) {
      U.clear(c, H);
      const r = s.res || (compute(s, p), s.res);
      const stat = r.stay ? 'already the best cell' : r.best < 0 ? 'nothing in reach scores above 0' : `${r.dist.toFixed(1)} cells away`;
      const safeSpot = p.recipe === 'Safe spot';
      const found = r.best >= 0;
      const panels = [
        {
          label: 'Base maps: enemy threat and ally threat',
          good: r.threatAt < SAFE,
          verdict: `threat on the agent: ${r.threatAt.toFixed(2)}`,
          caption: 'each robot writes a circle of numbers that falls to zero at its range, and circles that overlap add. A big enemy writes double. Two maps are kept apart, one per side.',
        },
        {
          label: `Recipe: ${p.recipe.toLowerCase()}`,
          good: safeSpot ? found && r.threatBest < SAFE : found,
          verdict: found ? `best cell ${stat}${safeSpot ? ` · threat ${r.threatBest.toFixed(2)}` : ''}` : stat,
          caption: safeSpot
            ? 'one minus the enemy threat makes empty ground score high, and multiplying by a circle around the agent turns that into the nearest empty ground rather than the emptiest ground on the map'
            : 'enemy threat times ally threat is only above zero where both reach, so the best cell sits on the line between the two sides, and the circle picks the nearest part of it',
        },
      ];
      U.pair(c, H, panels, (c, pw, top, bottom, k) => {
        for (let y = 0; y < ROWS; y++) {
          for (let x = 0; x < COLS; x++) {
            const i = y * COLS + x, px = cx(x), py = cy(y);
            c.fillStyle = C.bg2; c.fillRect(px, py, CELL - 1, CELL - 1);
            if (k === 0) {
              // soft tone curve, so stacked circles above 1 still show structure instead of one flat colour
              const e = 1 - Math.exp(-1.3 * s.enemy[i]), a = 1 - Math.exp(-1.3 * s.ally[i]);
              if (e > 0.005) { c.globalAlpha = e * 0.85; c.fillStyle = C.bad; c.fillRect(px, py, CELL - 1, CELL - 1); }
              if (a > 0.005) { c.globalAlpha = a * 0.7; c.fillStyle = C.blue; c.fillRect(px, py, CELL - 1, CELL - 1); }
              c.globalAlpha = 1;
            } else if (r.top > 0 && s.score[i] > 0.005) {
              c.globalAlpha = clamp(s.score[i] / r.top, 0, 1) * 0.85; c.fillStyle = C.good; c.fillRect(px, py, CELL - 1, CELL - 1); c.globalAlpha = 1;
            }
          }
        }
        const a = s.units[s.units.length - 1];
        if (k === 1) {
          c.strokeStyle = C.yellow + '90'; c.lineWidth = 1; c.setLineDash([3, 4]);
          c.beginPath(); c.arc(cx(a.x), cy(a.y), p.reach * CELL, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
          if (found && !r.stay) U.arrow(c, cx(a.x), cy(a.y), cx(r.bx), cy(r.by), C.yellow, 1.5);
          if (found) { c.strokeStyle = C.accent; c.lineWidth = 2; c.strokeRect(cx(r.bx - 0.5) - 1, cy(r.by - 0.5) - 1, CELL + 1, CELL + 1); c.lineWidth = 1; }
        }
        drawUnits(c, s);
      });
    },
  });
})();
