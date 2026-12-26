// Demo engine: each concept registers a small canvas simulation with tunable params.
// def = { h, params:[{k,label,min,max,step,v,unit}|{k,label,type:'bool',v}|{k,label,type:'select',options:[..],v}],
//         tracks:['name', ..] for things in one view the visitor can pause one by one; update() skips I.held.has(index),
//         hint: what to do and what to look for, watch: what happens when nobody touches it, for a demo with no params,
//         play:{controls, tap:'Space'|'steer'} for demos the visitor can play, tip for a pointer action,
//         asDrawn: true when the size of its letters is the subject, so a phone must not enlarge them,
//         init(P) -> S, update(S, dt, P, I), draw(ctx, S, P, W, H) }
// I = { keys:Set (held), pressed:Set (this frame), mouse:{x,y,down,clicked,inside}, auto:bool (no user input yet) }
(() => {
  const W = 640;
  const C = {
    bg: '#101112', bg2: '#191b1d', grid: '#25282a', line: '#424649', ink: '#f6f4ec', mute: '#a3a7a9',
    accent: '#ff5a4e', good: '#74d6a0', bad: '#ff86b2', info: '#6fd3cf', blue: '#8fc1e8', violet: '#c3aef0', yellow: '#f2e3a6', pink: '#f3a9c4', teal: '#4fc3a8',
    rule: '#ffffff12', // hairline under header strips (hex so palette-to-shader code can parse it)
  };
  const SANS = '"Host Grotesk Variable", system-ui, sans-serif';
  const MONO = '"Departure Mono", ui-monospace, monospace';
  const HEADER = 28, FOOTER = 12;
  const font = (size, weight = 500, family = SANS) => `${weight} ${size}px ${family}`;

  function shape(ctx, x, y, w, h, fill, stroke) {
    [x, y, w, h] = ctx.plate?.(x, y, w, h) || [x, y, w, h];
    ctx.beginPath();
    ctx.moveTo(x + 2, y); ctx.lineTo(x + w - 2, y); ctx.lineTo(x + w - 2, y + 2); ctx.lineTo(x + w, y + 2);
    ctx.lineTo(x + w, y + h - 2); ctx.lineTo(x + w - 2, y + h - 2); ctx.lineTo(x + w - 2, y + h); ctx.lineTo(x + 2, y + h);
    ctx.lineTo(x + 2, y + h - 2); ctx.lineTo(x, y + h - 2); ctx.lineTo(x, y + 2); ctx.lineTo(x + 2, y + 2);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  // largest font size up to `size` that keeps `label` inside `room`
  function fitText(ctx, label, room, size, weight) {
    ctx.font = font(size, weight);
    const width = ctx.measureText(label).width;
    if (width <= room) return width;
    ctx.font = font(Math.max(8, size * room / width), weight);
    return ctx.measureText(label).width;
  }

  const tone = (good) => (good == null ? C.ink : good ? C.good : C.bad);

  // soft tinted pill behind a measured result in a header strip, so results read at a glance
  function chip(ctx, x, width, color, top = 0) {
    ctx.save();
    ctx.globalAlpha = 0.14; ctx.fillStyle = color;
    shape(ctx, Math.round(x) - 7, top + 5, Math.round(width) + 14, HEADER - 10, color);
    ctx.restore();
  }

  // Where each view of a split demo sits, in canvas pixels, so the page can pause one view and let the other run.
  // Its head holds the words of its strips and their heights, for a phone, where phone.js draws them beside the picture (U.apart).
  const viewsOf = (ctx, items, top, bottom, box, last = bottom) => {
    const m = ctx.getTransform();
    return items.map((item, i) => {
      const [x, y, w, h] = box(i);
      const lane = typeof item === 'string' ? { label: item } : item || {}, { good, verdictGood = good } = lane;
      const head = { label: lane.label || '', result: (lane.verdict || '').replace(/ ?[✓✗]/g, ''), good, resultGood: verdictGood, top: top * m.d, bottom: (i === items.length - 1 ? last : bottom) * m.d };
      return { label: head.label, head, x: m.e + x * m.a, y: m.f + y * m.d, w: w * m.a, h: h * m.d };
    });
  };

  // Keeps the views for the page. Returns whether phone.js draws their strips, which it does for the outer views only.
  let inside = false;
  const note = (views) => { U.views = views; if (!inside) U.parts.push(...views); return U.apart && !inside; };
  const within = (draw) => { const outer = inside; inside = true; try { draw(); } finally { inside = outer; } };

  const U = {
    views: [], parts: [], captions: [],
    phone: false, // true while a demo is drawn for a phone, for a label that needs shorter words there
    W, C, SANS, MONO, font, shape,
    clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
    lerp: (a, b, t) => a + (b - a) * t,
    // seeded PRNG (mulberry32)
    rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    hash(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; },
    // 1D gradient noise in [-1,1]
    noise1(x, s = 0) { const i = Math.floor(x), f = x - i, g = (k) => U.hash(k, 0, s) * 2 - 1; const u = f * f * (3 - 2 * f); return (g(i) * f + (g(i + 1) * (f - 1) - g(i) * f) * u) * 2; },
    // 2D value noise in [0,1]
    vnoise(x, y, s = 0) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = U.hash(xi, yi, s), b = U.hash(xi + 1, yi, s), c = U.hash(xi, yi + 1, s), d = U.hash(xi + 1, yi + 1, s); return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v); },
    // canvas helpers
    text(ctx, label, x, y, color = C.mute, size = 12, align = 'left', family = SANS) {
      ctx.fillStyle = color;
      ctx.font = font(Math.max(10.5, size * 1.06), size < 12 ? 500 : 600, family);
      ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, x, y);
    },
    // split canvas into n columns; fn(ctx, w, h, i) is called with translated/clipped context
    cols(ctx, H, labels, fn, { goodIndex = labels.length - 1 } = {}) {
      const n = labels.length, w = W / n;
      const apart = note(viewsOf(ctx, labels.map((label, i) => ({ label, good: n < 2 || goodIndex < 0 ? null : i === goodIndex })), 0, 0, (i) => [i * w, 0, w, H]));
      for (let i = 0; i < n; i++) {
        ctx.save(); ctx.translate(i * w, 0); ctx.beginPath(); ctx.rect(0, 0, w, H); ctx.clip();
        within(() => fn(ctx, w, H, i));
        if (labels[i] && !apart) {
          const col = n < 2 || goodIndex < 0 ? C.ink : i === goodIndex ? C.good : C.bad;
          const tw = fitText(ctx, labels[i], w - 24, 12, 600) + 16;
          shape(ctx, w / 2 - tw / 2, 5, tw, 20, C.bg);
          ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(labels[i], w / 2, 19);
        }
        ctx.restore();
        if (i) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(i * w, 0, 1, H); }
      }
    },
    bar(ctx, x, y, w, h, frac, color, label) { ctx.fillStyle = C.grid; ctx.fillRect(x, y, w, h); ctx.fillStyle = color; ctx.fillRect(x, y, w * U.clamp(frac, 0, 1), h); if (label) U.text(ctx, label, x, y - 4, C.mute, 10); },
    gridBg(ctx, w, h, step = 32, ox = 0, oy = 0) { ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = ((-ox % step) + step) % step; x < w; x += step) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
      for (let y = ((-oy % step) + step) % step; y < h; y += step) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); } ctx.stroke(); },
    circle(ctx, x, y, r, fill, stroke) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); } },
    arrow(ctx, x1, y1, x2, y2, color, w = 2) { const a = Math.atan2(y2 - y1, x2 - x1); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 7 * Math.cos(a - 0.4), y2 - 7 * Math.sin(a - 0.4)); ctx.lineTo(x2 - 7 * Math.cos(a + 0.4), y2 - 7 * Math.sin(a + 0.4)); ctx.fill(); },

    // ---- storytelling kit (v2) ----
    // Stacked full-width lanes, each with a header strip: name on the left, measured result on the right.
    // lanes = [{label, good:bool, verdict:'text'|null, caption:'text'}]; fn(ctx, w, h, i). Captions are shown by the page, below the canvas.
    lanes(ctx, H, lanes, fn) {
      const h = H / lanes.length;
      const apart = note(viewsOf(ctx, lanes, HEADER, FOOTER, (i) => [0, i * h, W, h], 0));
      lanes.forEach((lane, i) => {
        ctx.save(); ctx.translate(0, i * h); ctx.beginPath(); ctx.rect(0, 0, W, apart ? h - FOOTER : h); ctx.clip();
        within(() => fn(ctx, W, h, i));
        if (apart) { ctx.restore(); ctx.fillStyle = C.bg; ctx.fillRect(0, (i + 1) * h - FOOTER, W, FOOTER); return; }
        const { label = '', good, verdict, verdictGood = good } = lane;
        const result = (verdict || '').replace(/ ?[✓✗]/g, '');
        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, HEADER); ctx.fillRect(0, h - FOOTER, W, FOOTER);
        ctx.fillStyle = C.rule; ctx.fillRect(0, HEADER - 1, W, 1);
        if (good != null) U.circle(ctx, 16, HEADER / 2, 3.5, tone(good));
        ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        const taken = fitText(ctx, result, W * 0.5, 12, 600);
        if (result) chip(ctx, W - 12 - taken, taken, tone(verdictGood));
        ctx.fillStyle = tone(verdictGood);
        ctx.fillText(result, W - 12, HEADER / 2 + 4);
        ctx.textAlign = 'left'; ctx.fillStyle = C.ink;
        fitText(ctx, label, W - taken - 56, 12.5, 600);
        ctx.fillText(label, good == null ? 12 : 27, HEADER / 2 + 4);
        ctx.restore();
      });
      U.captions = lanes.map(({ good, caption }) => ({ color: tone(good), caption }));
    },
    // Side by side views, each with its name in a strip above and its measured result in a strip below.
    // panels = same shape as lanes; fn(ctx, w, top, bottom, i) draws between the strips.
    pair(ctx, H, panels, fn) {
      const w = W / panels.length, base = H - HEADER;
      const apart = note(viewsOf(ctx, panels, HEADER, HEADER, (i) => [i * w, 0, w, H]));
      U.captions = panels.map(({ good, caption }) => ({ color: tone(good), caption }));
      panels.forEach(({ label = '', good, verdict = '', verdictGood = good }, i) => {
        ctx.save(); ctx.translate(i * w, 0); ctx.beginPath(); ctx.rect(0, 0, w, H); ctx.clip();
        within(() => fn(ctx, w, HEADER, base, i));
        if (apart) { ctx.restore(); return; }
        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, HEADER); ctx.fillRect(0, base, w, HEADER);
        if (i) ctx.fillRect(0, 0, 2, H);
        if (good != null) U.circle(ctx, 16, HEADER / 2, 3.5, tone(good));
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = C.ink; fitText(ctx, label, w - 40, 12.5, 600); ctx.fillText(label, good == null ? 12 : 27, HEADER / 2 + 4);
        ctx.fillStyle = C.rule; ctx.fillRect(0, HEADER - 1, w, 1); ctx.fillRect(0, base, w, 1);
        const vw = fitText(ctx, verdict, w - 24, 12, 600);
        if (verdict) chip(ctx, 12, vw, tone(verdictGood), base);
        ctx.fillStyle = tone(verdictGood); ctx.fillText(verdict, 12, base + HEADER / 2 + 4);
        ctx.restore();
      });
    },
    // vertical event marker with a label on top ("jump", "hit")
    marker(ctx, x, y0, y1, label, color = C.ink) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), y0, 1, y1 - y0); if (label) U.text(ctx, label, x, y0 - 5, color, 10, 'center'); },
    // dashed zone with label (a time window, a radius, a band)
    zone(ctx, x, y, w, h, label, color = C.accent, fillA = 0.12) { ctx.fillStyle = color + Math.round(fillA * 255).toString(16).padStart(2, '0'); ctx.fillRect(x, y, w, h); ctx.strokeStyle = color; ctx.setLineDash([3, 3]); ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.setLineDash([]); if (label) U.text(ctx, label, x + w + 6, y + 10, color, 10); },
    // small pill tag anchored at a point
    tag(ctx, x, y, label, color = C.ink, align = 'center') {
      ctx.font = font(11, 600);
      const tw = ctx.measureText(label).width + 12, tx = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
      shape(ctx, tx, y - 11, tw, 18, C.bg);
      ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(label, tx + tw / 2, y + 2);
    },
    // dot with an index under it (frame ticks)
    tick(ctx, x, y, label, color = C.mute, filled = false) { ctx.lineWidth = 1.2; U.circle(ctx, x, y, 3.5, filled ? color : C.bg, color); ctx.lineWidth = 1; if (label != null) U.text(ctx, String(label), x, y + 15, color, 9, 'center'); },
    // looping story clock: returns {t, phase index, u in phase} for phases [[name, dur], ...]
    beat(t, phases) { const total = phases.reduce((a, p) => a + p[1], 0); let x = t % total; for (let i = 0; i < phases.length; i++) { if (x < phases[i][1]) return { t: x, i, name: phases[i][0], u: x / phases[i][1], total }; x -= phases[i][1]; } return { t: x, i: 0, name: phases[0][0], u: 0, total }; },
    // particles: list of {x,y,vx,vy,life,max,color,r}
    fx: {
      add(list, x, y, n, o = {}) { const { speed = 120, spread = Math.PI * 2, dir = -Math.PI / 2, life = 0.4, color = C.accent, r = 2, g = 400 } = o;
        for (let k = 0; k < n; k++) { const a = dir + (Math.random() - 0.5) * spread, v = speed * (0.4 + Math.random() * 0.6), L = life * (0.6 + Math.random() * 0.6); list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: L, max: L, color, r, g }); } },
      step(list, dt) { for (const p of list) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - 2 * dt; p.life -= dt; } for (let k = list.length - 1; k >= 0; k--) if (list[k].life <= 0) list.splice(k, 1); },
    },
    // time strip in ms: o = {from, to, now, tick, marks:[{t,label,color,align}], bars:[{t0,t1,label,color}], fmt}
    strip(ctx, x, y, w, o) {
      const X = (t) => x + ((t - o.from) / (o.to - o.from)) * w, step = o.tick || 0.05, fmt = o.fmt || ((t) => `${Math.round(t * 1000)}`);
      ctx.fillStyle = C.line; ctx.fillRect(x, y, w, 1);
      ctx.rise = 0;
      for (let k = Math.ceil(o.from / step - 1e-6); k * step <= o.to + 1e-6; k++) { const t = k * step, big = k % 2 === 0; ctx.fillStyle = Math.abs(t) < 1e-6 ? C.ink : C.line; ctx.fillRect(Math.round(X(t)), y - (big ? 3 : 1), 1, big ? 7 : 3); if (big) U.text(ctx, fmt(t), X(t), y + 13, C.mute, 8, 'center'); }
      ctx.rise = 1;
      (o.bars || []).forEach((b) => { const x0 = X(Math.max(o.from, b.t0)), x1 = X(Math.min(o.to, b.t1)); if (x1 <= x0) return; ctx.fillStyle = b.color + '30'; ctx.fillRect(x0, y - 6, x1 - x0, 12); if (!U.phone || !b.label) { ctx.fillStyle = b.color; ctx.fillRect(x0, y - 6, x1 - x0, 2); } if (b.label) U.text(ctx, b.label, x0 + 3, y - 10, b.color, 9); });
      (o.marks || []).forEach((m) => { if (m.t < o.from || m.t > o.to) return; const mx = X(m.t); ctx.fillStyle = m.color || C.ink; ctx.fillRect(Math.round(mx) - 1, y - (m.small ? 4 : 9), 2, m.small ? 8 : 18); if (m.label) U.text(ctx, m.label, mx + (m.align === 'right' ? -4 : m.align === 'left' ? 4 : 0), y - 12, m.color || C.ink, 9, m.align || 'center'); });
      ctx.rise = null;
      if (o.now != null && o.now >= o.from && o.now <= o.to) { const nx = X(o.now); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(nx, y + 1); ctx.lineTo(nx - 4, y + 7); ctx.lineTo(nx + 4, y + 7); ctx.fill(); }
      U.text(ctx, o.unit ?? 'ms', x + w + 6, y + 3, C.mute, 8);
    },
    // 3D: rotate by yaw (y axis) then pitch (x axis), perspective project to (cx,cy) with focal f
    proj(p, cam) { const { yaw = 0, pitch = 0, dist = 6, f = 300, cx = 320, cy = 150, tx = 0, ty = 0, tz = 0 } = cam;
      let x = p[0] - tx, y = p[1] - ty, z = p[2] - tz; const cy1 = Math.cos(yaw), sy1 = Math.sin(yaw);
      [x, z] = [x * cy1 - z * sy1, x * sy1 + z * cy1]; const cp = Math.cos(pitch), sp = Math.sin(pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
      z += dist; return z <= 0.05 ? null : [cx + (x * f) / z, cy - (y * f) / z, z]; },
    // quaternion helpers [x,y,z,w]
    q: {
      axis(ax, ang) { const s = Math.sin(ang / 2), l = Math.hypot(...ax); return [ax[0] / l * s, ax[1] / l * s, ax[2] / l * s, Math.cos(ang / 2)]; },
      mul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; },
      rot(q, v) { const p = U.q.mul(U.q.mul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]); return [p[0], p[1], p[2]]; },
      slerp(a, b, t, shortPath = true) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (shortPath && d < 0) { b = b.map((x) => -x); d = -d; }
        if (Math.abs(d) > 0.9995) { const r = a.map((x, i) => x + (b[i] - x) * t); const l = Math.hypot(...r); return r.map((x) => x / l); }
        const th = Math.acos(U.clamp(d, -1, 1)), s = Math.sin(th); return a.map((x, i) => (x * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s); },
      euler(yaw, pitch, roll) { return U.q.mul(U.q.mul(U.q.axis([0, 1, 0], yaw), U.q.axis([1, 0, 0], pitch)), U.q.axis([0, 0, 1], roll)); },
    },
  };
  const defs = {};
  document.fonts?.load(font(12));
  document.fonts?.load(font(12, 400, MONO));
  window.Demo = { U, defs, define: (slug, def) => { defs[slug] = def; } };
})();
