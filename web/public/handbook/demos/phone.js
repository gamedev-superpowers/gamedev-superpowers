// Demos on a phone. A demo draws on 640 units and a phone shows them on about 350 pixels, so its words shrink to half.
// type() makes the words of a canvas readable again, as far as there is room next to the other words.
// arrange() stacks views that stand side by side and gives every view its name and result in a strip of its own.
// The runner uses both below PHONE; above it a demo is drawn as it was written.
(() => {
  const { U } = window.Demo, { W, C, font } = U;
  const PHONE = 480; // width of the canvas in CSS pixels
  const READABLE = 11; // height of the smallest text in CSS pixels
  const TALLEST = 1.75; // height of stacked views against their width

  // ---- words ----
  const LINE = 0.94; // height of a line of text against its font size
  const EDGE = 2;
  const REST = { g: 1, dx: 0, dy: 0, n: 1 }; // as the demo wrote it
  const fonts = new Map();
  const sizeOf = (css) => { if (!fonts.has(css)) fonts.set(css, Number(css.match(/([\d.]+)px/)?.[1]) || 10); return fonts.get(css); };
  const overlap = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
  const holds = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  const cut = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; };

  // A text in n lines of about the same length.
  function split(text, n) {
    const out = [], parts = text.trim().split(/\s+/);
    for (let left = n; left > 1; left--) {
      const aim = parts.join(' ').length / left;
      let line = parts.shift();
      while (parts.length >= left && Math.abs(line.length + 1 + parts[0].length - aim) <= Math.abs(line.length - aim)) line += ` ${parts.shift()}`;
      out.push(line);
    }
    return [...out, parts.join(' ')];
  }
  const share = (text, n) => (n < 2 ? 1 : Math.min(1, (Math.max(...split(text, n).map((line) => line.length)) / text.trim().length) * 1.06));

  // The place a word takes when it is g times as large, in n lines. A label on a small plate takes its plate with it.
  function rectOf(word, { g, dx, dy, n } = word) {
    const wide = word.w * (g * (n > 1 ? share(word.text, n) : 1) - 1), base = word.plate || word, high = word.h * g * n;
    const tall = word.plate ? Math.max(0, word.size * g * (n + 0.3) - base.h) : high - word.h;
    return { x: base.x - wide * word.side + dx, y: base.y - tall / 2 + dy, w: base.w + wide, h: base.h + tall };
  }

  const still = ({ g, dx, dy, n }) => g === 1 && !dx && !dy && n < 2;

  function type(ctx) {
    let off = true, scale = 1, shown = 1, words = [], plates = [], before = [], beforePlates = [], clip, clips, path;
    const place = (x, y, w, h) => { const m = ctx.getTransform(); return m.b || m.c || m.a <= 0 ? null : { x: (m.e + x * m.a) / scale, y: (m.f + y * m.d) / scale, w: (w * m.a) / scale, h: (h * m.d) / scale }; };
    const native = {};
    for (const name of ['fillText', 'strokeText', 'fillRect', 'roundRect', 'rect', 'beginPath', 'clip', 'save', 'restore']) native[name] = ctx[name].bind(ctx);

    // A plate of the last frame that grew with its label, for a plate drawn now at about the same place.
    function plate(x, y, w, h) {
      if (off || w < 14 || h < 11) return null;
      const at = place(x, y, w, h);
      if (!at || at.w > W * 0.95) return null;
      if (!plates.some((p) => Math.abs(p.x - at.x) + Math.abs(p.y - at.y) + Math.abs(p.w - at.w) + Math.abs(p.h - at.h) < 1)) plates.push(at);
      const word = before.find(({ plate: p }) => p && Math.abs(p.h - at.h) < 3 && Math.abs(p.w - at.w) < 30 && Math.abs(p.x + p.w / 2 - at.x - at.w / 2) + Math.abs(p.y - at.y) < 24);
      if (!word || still(word)) return null;
      const r = rectOf(word), zoom = at.w / w;
      return [x + (r.x - word.plate.x) / zoom, y + (r.y - word.plate.y) / zoom, w + (r.w - word.plate.w) / zoom, h + (r.h - word.plate.h) / zoom];
    }

    function write(name, label, x, y, most) {
      const text = String(label), size = sizeOf(ctx.font), width = text.trim() ? ctx.measureText(text).width : 0;
      const raw = () => (most == null ? native[name](label, x, y) : native[name](label, x, y, most));
      if (!width || ctx.globalAlpha < 0.05) return raw();
      const side = { center: 0.5, right: 1, end: 1 }[ctx.textAlign] || 0;
      const middle = { middle: 0, top: 0.4, hanging: 0.4, bottom: -0.4, ideographic: -0.4 }[ctx.textBaseline] ?? -0.35;
      const at = place(x - width * side, y + middle * size - (size * LINE) / 2, width, size * LINE);
      if (!at || !holds(clip, at.x + at.w / 2, at.y + at.h / 2)) return raw();
      const zoom = at.w / width;
      const word = { ...at, text, side, size: size * zoom, want: Math.max(1, READABLE / (size * zoom * shown)), clip, after: plates.length, ...REST };
      let old = null, near = 60;
      for (const w of before) {
        if (w.used === name || Math.abs(w.size - word.size) > 0.5 || w.side !== side) continue;
        const far = Math.abs(w.x + w.w * side - at.x - at.w * side) + Math.abs(w.y - at.y) + (w.text === text ? 0 : 25);
        if (far < near) { near = far; old = w; }
      }
      if (old) { old.used = name; word.old = old; for (const k in REST) word[k] = old[k]; }
      if (name === 'fillText') words.push(word);
      if (still(word)) return raw();
      const kept = ctx.font;
      ctx.font = kept.replace(/[\d.]+px/, `${size * word.g}px`);
      const pieces = word.n > 1 ? split(text, word.n) : [label], big = size * word.g;
      pieces.forEach((piece, i) => native[name](piece, x + word.dx / zoom, y + word.dy / zoom - middle * size * (word.g - 1) + (i - (pieces.length - 1) / 2) * big, ...(most == null ? [] : [most * word.g])));
      ctx.font = kept;
    }

    ctx.fillText = (...a) => (off ? native.fillText(...a) : write('fillText', ...a));
    ctx.strokeText = (...a) => (off ? native.strokeText(...a) : write('strokeText', ...a));
    ctx.fillRect = (x, y, w, h) => native.fillRect(...(plate(x, y, w, h) || [x, y, w, h]));
    ctx.roundRect = (x, y, w, h, r) => native.roundRect(...(plate(x, y, w, h) || [x, y, w, h]), r);
    ctx.plate = plate;
    ctx.beginPath = () => { path = null; native.beginPath(); };
    ctx.rect = (x, y, w, h) => { path = place(x, y, w, h); native.rect(x, y, w, h); };
    ctx.clip = (...a) => { if (path && clip) clip = cut(clip, path); native.clip(...a); };
    ctx.save = () => { clips?.push(clip); native.save(); };
    ctx.restore = () => { if (clips?.length) clip = clips.pop(); native.restore(); };

    return {
      // sharp = canvas pixels per unit, size = CSS pixels per unit
      begin(sharp, size, H) {
        scale = sharp; shown = size; off = size >= 0.95;
        before = words; beforePlates = plates; words = []; plates = [];
        before.forEach((w) => { w.used = ''; });
        clip = { x: 0, y: 0, w: W, h: H }; clips = [];
      },
      end() { if (!off) settle(words, plates); },
      get words() { return words; },
    };
  }

  // Takes from a room what a plate drawn after the word would cover.
  function leave(room, plate, word) {
    if (overlap(plate, word)) return;
    const right = room.x + room.w, bottom = room.y + room.h;
    if (plate.y < word.y + word.h && word.y < plate.y + plate.h) {
      if (plate.x >= word.x + word.w - 1) room.w = Math.min(right, plate.x) - room.x;
      else { room.x = Math.max(room.x, plate.x + plate.w); room.w = right - room.x; }
    } else if (plate.x < word.x + word.w && word.x < plate.x + plate.w) {
      if (plate.y >= word.y + word.h - 1) room.h = Math.min(bottom, plate.y) - room.y;
      else { room.y = Math.max(room.y, plate.y + plate.h); room.h = bottom - room.y; }
    }
  }

  // Finds the size and place of every word: as large as it wants, inside its frame, and clear of the others.
  function settle(words, plates) {
    for (const word of words) {
      const x = word.x + word.w / 2, y = word.y + word.h / 2;
      const around = plates.filter((p) => holds(p, x, y) && p.w >= word.w - 2).sort((a, b) => a.w * a.h - b.w * b.h)[0];
      word.around = around;
    }
    for (const word of words) {
      const { around } = word, alone = around && words.every((w) => w === word || w.around !== around);
      word.plate = alone && around.w - word.w < 48 && around.h < word.size * 2.6 ? around : null;
      const outer = word.plate ? plates.filter((p) => p !== around && p.w > around.w + 8 && p.h > around.h + 8 && holds(p, around.x, around.y) && holds(p, around.x + around.w, around.y + around.h)).sort((a, b) => a.w * a.h - b.w * b.h)[0] : around;
      const natural = rectOf(word, REST), room = { ...(outer ? cut(word.clip, outer) : word.clip) };
      plates.slice(word.after).forEach((p) => leave(room, p, natural));
      const x = Math.min(room.x + EDGE, natural.x), y = Math.min(room.y, natural.y);
      word.room = { x, y, w: Math.max(room.x + room.w - EDGE, natural.x + natural.w) - x, h: Math.max(room.y + room.h, natural.y + natural.h) - y };
      const most = () => 1 + (word.room.w - natural.w) / word.w, spaces = word.text.trim().split(/\s+/).length;
      word.to = { ...REST, g: Math.min(word.want, most()) };
      for (let n = 2; n <= Math.min(3, spaces) && word.to.g < word.want - 0.05 && word.h * word.want * n <= word.room.h; n++) {
        const g = Math.min(word.want, most() / share(word.text, n));
        if (g > word.to.g * 1.15) word.to = { ...REST, g, n };
      }
      word.to.g = Math.max(1, word.to.g);
      word.natural = natural;
    }
    const at = (w) => rectOf(w, w.to);
    const keepIn = (w) => {
      const r = at(w), { room } = w;
      w.to.dx += Math.max(0, room.x - r.x) - Math.max(0, r.x + r.w - room.x - room.w);
      w.to.dy += Math.max(0, room.y - r.y) - Math.max(0, r.y + r.h - room.y - room.h);
    };
    const pairs = [];
    words.forEach((a, i) => words.slice(i + 1).forEach((b) => { if ((a.want > 1 || b.want > 1) && !overlap(a.natural, b.natural)) pairs.push([a, b]); }));
    words.forEach(keepIn);
    for (let round = 0; round < 40; round++) {
      let clear = true;
      for (const [a, b] of pairs) {
        const p = at(a), q = at(b);
        if (!overlap(p, q)) continue;
        clear = false;
        const right = p.x + p.w / 2 < q.x + q.w / 2, over = p.y + p.h / 2 < q.y + q.h / 2;
        const ox = right ? p.x + p.w - q.x : q.x + q.w - p.x, oy = over ? p.y + p.h - q.y : q.y + q.h - p.y;
        const [one, two] = [a, b].map((w) => (w.want > 1 ? 1 : 0)), all = one + two;
        if (round % 4 === 3) for (const w of [a, b]) w.to = { ...w.to, g: Math.max(1, w.to.g * 0.92), dx: w.to.dx * 0.6, dy: w.to.dy * 0.6 };
        else if (oy <= ox) { a.to.dy += ((over ? -1 : 1) * oy * one) / all; b.to.dy += ((over ? 1 : -1) * oy * two) / all; }
        else { a.to.dx += ((right ? -1 : 1) * ox * one) / all; b.to.dx += ((right ? 1 : -1) * ox * two) / all; }
        for (const w of [a, b]) {
          const reach = w.size * 1.4;
          w.to.dx = U.clamp(w.to.dx, -reach, reach); w.to.dy = U.clamp(w.to.dy, -reach, reach);
          keepIn(w);
        }
      }
      if (clear) break;
    }
    // Lines of one paragraph or list keep one size.
    for (const a of words) for (const b of words) if (a !== b && Math.abs(a.size - b.size) < 0.1 && a.side === b.side && Math.abs(a.x + a.w * a.side - b.x - b.w * b.side) < 1 && Math.abs(a.y - b.y) < a.size * 2.2) a.to.g = b.to.g = Math.min(a.to.g, b.to.g);
    // Whoever still touches a neighbour goes back to the size it was written in.
    for (let again = true, n = 0; again && n < 12; n++) {
      again = false;
      for (const [a, b] of pairs) if (overlap(at(a), at(b))) for (const w of [a, b]) if (!still(w.to)) { w.to = REST; again = true; }
    }
    for (const w of words) w.n = w.to.n;
    for (const w of words) for (const k of ['g', 'dx', 'dy']) { const from = w.old ? w.old[k] : w.to[k], next = from + (w.to[k] - from) * 0.25; w[k] = Math.abs(next - w.to[k]) < 0.02 ? w.to[k] : next; }
  }

  // ---- views ----
  // Strips are drawn in CSS pixels, so their words have the same size in every demo.
  const STRIP = { name: 13, result: 12.5, line: 17, pad: 7, side: 12 };
  const lines = (ctx, text, room) => {
    const out = [''];
    for (const part of String(text).split(' ')) { const next = out.at(-1) ? `${out.at(-1)} ${part}` : part; if (ctx.measureText(next).width <= room || !out.at(-1)) out[out.length - 1] = next; else out.push(part); }
    return out;
  };

  // views = what U.lanes, U.pair and U.cols leave: { x, y, w, h } in units, and a head with the words of the strip.
  // Returns the pieces of the demo and where each goes, in units of the new canvas, or null when the demo stays in one piece.
  function arrange(views, H) {
    if (!views.length || !views.every((v) => v.head)) return null;
    const rows = views.every((v) => Math.abs(v.w - W) < 1), top = Math.min(...views.map((v) => v.y)), bottom = Math.max(...views.map((v) => v.y + v.h));
    if (!rows && Math.abs(views.reduce((sum, v) => sum + v.w, 0) - W) > 1) return null;
    const n = views.length, tall = (v) => v.h - v.head.top - v.head.bottom;
    let across = 1;
    if (!rows) for (across = 1; across < n; across++) if (n % across === 0 && (n / across) * (Math.max(...views.map(tall)) * (W / across / views[0].w) + 60) + H - (bottom - top) <= W * TALLEST) break;
    const zoom = rows ? 1 : W / across / views[0].w;
    return { across, zoom, top, bottom, rows, need: views.map(() => 0) };
  }

  function strips(ctx, plan, views, width) {
    const room = width / plan.across - 2 * STRIP.side;
    return views.map(({ head }, i) => {
      const dot = head.good == null ? 0 : 14;
      ctx.font = font(STRIP.name, 600);
      const name = head.label ? lines(ctx, head.label, room - dot) : [], first = name.length === 1 ? ctx.measureText(name[0]).width + dot : room;
      ctx.font = font(STRIP.result, 600);
      const result = head.result ? lines(ctx, head.result, room - 8) : [], wide = Math.max(0, ...result.map((l) => ctx.measureText(l).width));
      const beside = result.length === 1 && name.length === 1 && first + wide + 26 <= room;
      const count = beside || !result.length ? name.length : name.length + result.length;
      plan.need[i] = Math.max(plan.need[i], count);
      return { name, result, wide, beside, dot };
    });
  }

  // Draws the pieces of `sheet`, where the demo was drawn at `sharp` pixels per unit, on the canvas of the page.
  function compose(ctx, sheet, sharp, views, plan, H, width, ratio) {
    const { across, zoom, top, bottom } = plan, unit = width / W, cell = width / across, heads = strips(ctx, plan, views, width);
    const px = (v) => Math.round(v * ratio), pieces = [];
    const copy = (x, y, w, h, dx, dy, dw) => { if (h > 0.5) { const dh = (h * dw) / w; pieces.push({ x, y, w, h, dx, dy, dw, dh, sharp }); return dh; } return 0; };
    let y = copy(0, 0, W, top, 0, 0, width);
    const spots = [];
    for (let row = 0; row * across < views.length; row++) {
      const some = views.slice(row * across, (row + 1) * across), need = Math.max(...plan.need.slice(row * across, (row + 1) * across));
      const strip = need ? need * STRIP.line + 2 * STRIP.pad : 0;
      let tall = 0;
      some.forEach((v, k) => {
        const h = copy(v.x, v.y + v.head.top, v.w, v.h - v.head.top - v.head.bottom, k * cell, y + strip, cell);
        tall = Math.max(tall, h);
        spots[row * across + k] = { x: k * cell, y, strip, h };
      });
      y += strip + tall;
    }
    y += copy(0, bottom, W, H - bottom, 0, y, width);
    const { canvas } = ctx, wide = px(width), high = px(y);
    if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, wide, high);
    for (const p of pieces) ctx.drawImage(sheet, p.x * sharp, p.y * sharp, p.w * sharp, p.h * sharp, px(p.dx), px(p.dy), px(p.dx + p.dw) - px(p.dx), px(p.dy + p.dh) - px(p.dy));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.textBaseline = 'middle';
    heads.forEach(({ name, result, wide: resultWide, beside, dot }, i) => {
      const { good, resultGood } = views[i].head, { x, y: at, strip } = spots[i];
      if (!strip) return;
      const line = (k) => at + STRIP.pad + (k + 0.5) * STRIP.line, tone = (g) => (g == null ? C.ink : g ? C.good : C.bad);
      ctx.fillStyle = C.rule; ctx.fillRect(x, at + strip - 1, cell, 1); if (i % across) ctx.fillRect(x, at, 1, strip);
      if (dot) U.circle(ctx, x + STRIP.side + 3.5, line(0), 3.5, tone(good));
      ctx.textAlign = 'left'; ctx.fillStyle = C.ink; ctx.font = font(STRIP.name, 600);
      name.forEach((text, k) => ctx.fillText(text, x + STRIP.side + dot, line(k) + 1));
      if (!result.length) return;
      const color = tone(resultGood), from = beside ? 0 : name.length, rx = beside ? x + cell - STRIP.side - resultWide : x + STRIP.side + dot;
      if (beside) { ctx.globalAlpha = 0.14; U.shape(ctx, rx - 6, line(0) - 9, resultWide + 12, 18, color, color); ctx.globalAlpha = 1; }
      ctx.fillStyle = color; ctx.font = font(STRIP.result, 600);
      result.forEach((text, k) => ctx.fillText(text, rx, line(from + k) + 1));
    });
    return pieces;
  }

  // The place in the demo under a point of the canvas. A point on a strip belongs to the picture under it.
  function point(pieces, x, y) {
    const away = (p) => Math.hypot(Math.max(p.dx - x, 0, x - p.dx - p.dw), Math.max(p.dy - y, 0, y - p.dy - p.dh));
    const p = pieces.reduce((best, piece) => (away(piece) < away(best) ? piece : best));
    return { x: p.x + U.clamp((x - p.dx) / p.dw, 0, 1) * p.w, y: p.y + U.clamp((y - p.dy) / p.dh, 0, 1) * p.h };
  }

  window.Demo.phone = { WIDTH: PHONE, type, arrange, compose, point };
})();
