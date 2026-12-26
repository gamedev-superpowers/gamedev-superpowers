// needs: glow
// Small mixed teams: six people make a paper monster. Down the line, one sheet goes from desk to desk with the earlier
// parts folded away, and a limit comes up only when the sheet reaches the person who knows it. Around the table, the
// same five limits come up before anybody draws. The chart keeps who worked on which day, and the sheet that waited.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, VIEW = 408, PANEL = 192, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); }, spring = (x) => { const u = clamp(x, 0, 1); return 1 - Math.exp(-6 * u) * Math.cos(9 * u) * (1 - u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the people and what each of them knows
  const CREW = [
    { name: 'Movement', color: '#e2604a', hair: '#4a2f2a', skin: '#f3c39a', cut: 0 }, { name: 'Graphics', color: '#3b86bd', hair: '#e8b04a', skin: '#e9b48a', cut: 1 }, { name: 'Animation', color: '#eeb03a', hair: '#2c2430', skin: '#8f5b3f', cut: 2 },
    { name: 'AI', color: '#6d5fd0', hair: '#c4552f', skin: '#f6cfae', cut: 3 }, { name: 'Writing', color: '#35a077', hair: '#efe6d6', skin: '#c98c62', cut: 1 }, { name: 'Levels', color: '#d2699f', hair: '#3a2a4a', skin: '#a86f4c', cut: 0 },
  ];
  const [, LOOK, POSE, MIND, WORDS, ROOM] = CREW.map((_, k) => k), WAIT = 1;
  // Part k is drawn by person k. The levels person draws no part and builds the room.
  const PARTS = [
    { name: 'legs', options: ['boots', 'spider', 'tentacles'] }, { name: 'body', options: ['fur', 'neck', 'box'] }, { name: 'arms', options: ['wings', 'claws', 'noodles'] }, { name: 'head', options: ['one eye', 'three eyes', 'big mouth'] }, { name: 'hat', options: ['fire', 'crown', 'umbrella'] },
  ];
  // Who has a limit on which part, and what they say about each option. Which option is out changes with every monster.
  const LIMITS = [
    { who: POSE, part: 0, says: ['Boots that big never sneak. I need it to sneak.', 'Eight legs? I pose every leg by hand.', 'Those have no knees. My walk needs knees.'] },
    { who: ROOM, part: 1, says: ['My corridor is narrow. All that fur gets stuck.', 'My doors are low. That neck will not fit.', 'I built stairs. A box cannot climb stairs.'] },
    { who: MIND, part: 2, says: ['It flies? My monsters find paths on the floor.', 'With claws that wide it blocks all the others.', 'Those arms reach the player through my walls.'] },
    { who: WORDS, part: 3, says: ['It has eleven lines to say. Where is the mouth?', 'It must not see the hero in act one.', 'It has to recognize the hero. With what eyes?'] },
    { who: LOOK, part: 4, says: ['See-through fire in every room? Too slow to draw.', 'Shiny gold needs reflections. We have none.', 'Those thin ribs will flicker from far away.'] },
  ];
  const outs = (seed) => { const random = U.rng(seed * 31 + 7); return LIMITS.map(() => Math.floor(random() * 3)); };
  const nameOf = (pick) => `${['Stomp', 'Skitter', 'Squelch'][pick[0]]}${['puff', 'stretch', 'crate'][pick[1]]} the ${[['Bright', 'Grand', 'Dry'], ['Burning', 'Royal', 'Prepared'], ['Warm', 'Hungry', 'Polite']][pick[3]][pick[4]]}`;

  // ---------------------------------------------------------------- cutting paper
  const PX = 190, mixHex = (hex, to, k) => `#${[1, 3, 5].map((i) => Math.round(lerp(parseInt(hex.slice(i, i + 2), 16), parseInt(to.slice(i, i + 2), 16), k)).toString(16).padStart(2, '0')).join('')}`;
  let fibers;
  function grain() {
    if (fibers) return fibers; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), random = U.rng(8), image = g.createImageData(256, 256);
    for (let k = 0; k < image.data.length; k += 4) { const v = random() < 0.5 ? 0 : 255; image.data[k] = image.data[k + 1] = image.data[k + 2] = v; image.data[k + 3] = random() * 20; } g.putImageData(image, 0, 0);
    for (let k = 0; k < 170; k++) { const x = random() * 256, y = random() * 256, a = random() * TAU, l = 4 + random() * 13; g.strokeStyle = random() < 0.5 ? '#ffffff30' : '#00000018'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.7) * l * 1.6, y + Math.sin(a + 0.7) * l * 1.6); g.stroke(); }
    return (fibers = c);
  }
  // A drawing in units of the stage: x from the middle, y from the bottom. Every shape gets the pale edge of cut paper.
  function sheet(w, h, draw, px = PX) {
    const canvas = document.createElement('canvas'); canvas.width = Math.ceil(w * px); canvas.height = Math.ceil(h * px); const c = canvas.getContext('2d'); c.setTransform(px, 0, 0, -px, canvas.width / 2, canvas.height); c.lineJoin = c.lineCap = 'round';
    const random = U.rng(Math.round(w * 100 + h * 10));
    const pen = {
      c,
      path(points, soft = true) { const n = points.length; c.beginPath(); if (!soft) { points.forEach((p) => c.lineTo(...p)); c.closePath(); return; } const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.moveTo(...mid(points[n - 1], points[0])); points.forEach((p, k) => c.quadraticCurveTo(...p, ...mid(p, points[(k + 1) % n]))); c.closePath(); },
      paint(color, { edge = 0.035, crayon = 0.5 } = {}) {
        if (edge) { c.lineWidth = edge * 2; c.strokeStyle = mixHex(color, '#fff6e2', 0.62); c.stroke(); } c.fillStyle = color; c.fill();
        c.save(); c.clip(); const shade = c.createLinearGradient(0, 0, 0, h); shade.addColorStop(0, '#0000002e'); shade.addColorStop(0.5, '#00000000'); shade.addColorStop(1, '#ffffff1c'); c.fillStyle = shade; c.fillRect(-w, 0, w * 2, h);
        c.lineWidth = 0.028; for (let k = 0; k < 34 * crayon; k++) { const x = (random() - 0.5) * w * 1.3, y = random() * h; c.strokeStyle = k % 2 ? '#ffffff16' : '#00000012'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.35, y + 0.30); c.stroke(); } c.restore();
      },
      blob(points, color, o) { pen.path(points); pen.paint(color, o); }, poly(points, color, o) { pen.path(points, false); pen.paint(color, o); },
      ball(x, y, rx, color, ry = rx, o) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); pen.paint(color, o); },
      rope(points, width, color) { const go = () => { c.beginPath(); c.moveTo(...points[0]); for (let k = 1; k < points.length - 1; k++) { const p = points[k], q = points[k + 1]; c.quadraticCurveTo(...p, k === points.length - 2 ? q[0] : (p[0] + q[0]) / 2, k === points.length - 2 ? q[1] : (p[1] + q[1]) / 2); } if (points.length === 2) c.lineTo(...points[1]); c.stroke(); }; c.lineWidth = width + 0.07; c.strokeStyle = mixHex(color, '#fff6e2', 0.62); go(); c.lineWidth = width; c.strokeStyle = color; go(); },
      dot(x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); },
    };
    draw(pen); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; for (let x = 0; x < canvas.width; x += 256) for (let y = 0; y < canvas.height; y += 256) c.drawImage(grain(), x, y); c.globalCompositeOperation = 'source-over';
    return canvas;
  }

  // ---------------------------------------------------------------- the monster
  const SKIN = ['#8d63c9', '#ef8a3c', '#3aa8a0'], PALE = ['#c9a8ee', '#ffd08a', '#a6e2d6'], INK = '#241c2b', CREAM = '#fff4dc', RED = '#dc4a3f', GOLD = '#f4be3e';
  const TOPS = [1.98, 2.32, 1.98], SHOULDER = [[0.70, 1.62], [0.40, 1.72], [0.74, 1.60]];
  // Layers of a part: name, size of the paper, where it hangs, the point it turns round, how far in front, and the drawing.
  function layersOf(part, option, body) {
    const skin = SKIN[body], pale = PALE[body], dark = mixHex(skin, '#1a1028', 0.35), both = (make) => [make(1), make(-1)];
    if (part === 0) {
      if (option === 0) return both((s) => ({ id: s > 0 ? 'legR' : 'legL', w: 0.95, h: 1.15, at: [s * 0.38, 0.98], pivot: [-s * 0.08, 1.02], z: 0.06, draw: (p) => { p.rope([[-s * 0.08, 1.02], [-s * 0.08, 0.35]], 0.25, dark); for (let k = 0; k < 3; k++) p.rope([[-s * 0.08 - 0.09, 0.84 - k * 0.15], [-s * 0.08 + 0.09, 0.84 - k * 0.15]], 0.045, CREAM); p.blob([[-0.30, 0.44], [0.12, 0.46], [0.16, 0.30], [0.40, 0.24], [0.42, 0.05], [-0.36, 0.05], [-0.38, 0.30]].map(([x, y]) => [x * s, y]), RED); p.poly([[-0.36, 0.04], [0.42, 0.04], [0.42, 0.13], [-0.36, 0.13]].map(([x, y]) => [x * s, y]), INK, { edge: 0.02 }); } }));
      if (option === 1) return both((s) => ({ id: s > 0 ? 'legR' : 'legL', w: 1.7, h: 1.35, at: [s * 0.30, 0.95], pivot: [-s * 0.62, 0.95], z: -0.05, draw: (p) => [[0.70, 1.22, 0.76], [0.48, 1.12, 0.46], [0.26, 0.98, 0.16], [0.10, 0.80, -0.16]].forEach(([x, y, foot]) => { p.rope([[-s * 0.62, 0.90], [s * (x - 0.35), y + 0.08], [s * (x - 0.02), y - 0.30], [s * foot, 0.06]], 0.10, dark); p.ball(s * foot, 0.08, 0.075, GOLD, 0.06, { edge: 0.02 }); }) }));
      return both((s) => ({ id: s > 0 ? 'legR' : 'legL', w: 1.5, h: 1.2, at: [s * 0.30, 1.02], pivot: [-s * 0.40, 1.02], z: s * 0.03, draw: (p) => [[0.58, 0.30], [0.12, 0.05]].forEach(([x, up], k) => { const y = [[-s * 0.40 + s * k * 0.05, 1.0], [-s * (0.42 - x * 0.3), 0.45], [s * (x * 0.4), 0.06 + up * 0.2], [s * x, 0.10 + up], [s * (x - 0.10), 0.24 + up]]; p.rope(y, 0.21, k ? skin : dark); for (let q = 0; q < 3; q++) p.dot(s * (-0.36 + q * 0.13 + x * 0.12), 0.62 - q * 0.17, 0.045, pale); }) }));
    }
    if (part === 1) {
      const belly = { id: 'belly', w: 1.3, h: 1.3, at: [0, body === 1 ? 0.78 : 0.86], pivot: [0, 0.05], z: 0.20, draw: (p) => (body === 2 ? (p.poly([[-0.42, 0.18], [0.42, 0.18], [0.42, 0.80], [-0.42, 0.80]], CREAM), p.rope([[-0.28, 0.42], [-0.05, 0.68], [0.12, 0.34], [0.28, 0.58]], 0.05, RED), [-0.25, 0, 0.25].forEach((x, k) => p.ball(x, 0.92, 0.055, [GOLD, RED, '#74d6a0'][k], 0.055, { edge: 0.015 }))) : body === 1 ? [0.24, 0.42, 0.60].forEach((y) => p.rope([[-0.24, y + 0.03], [0, y - 0.05], [0.24, y + 0.03]], 0.085, pale)) : p.blob([[-0.40, 0.14], [0.40, 0.14], [0.50, 0.55], [0.26, 0.95], [-0.26, 0.95], [-0.50, 0.55]], pale)) };
      return [{ id: 'body', w: 2.2, h: 1.95, at: [0, 0.72], pivot: [0, 0.08], z: 0.12, draw: (p) => {
        if (body === 0) { const ring = Array.from({ length: 44 }, (_, k) => { const a = k / 44 * TAU, r = k % 2 ? 1 : 1.14; return [Math.cos(a) * 0.82 * r, 0.80 + Math.sin(a) * 0.68 * r * (Math.sin(a) < 0 ? 0.95 : 1)]; }); p.poly(ring, skin); for (let k = 0; k < 9; k++) { const x = -0.62 + (k % 5) * 0.31, y = 0.45 + (k % 3) * 0.33; p.rope([[x, y + 0.09], [x + 0.03, y]], 0.03, dark); } }
        if (body === 1) p.blob([[-0.50, 0.12], [0.50, 0.12], [0.62, 0.55], [0.40, 0.98], [0.24, 1.30], [0.26, 1.86], [-0.26, 1.86], [-0.24, 1.30], [-0.40, 0.98], [-0.62, 0.55]], skin);
        if (body === 2) { p.poly([[-0.80, 0.14], [0.80, 0.14], [0.80, 1.36], [-0.80, 1.36]], skin); for (const x of [-0.68, 0.68]) for (const y of [0.26, 1.24]) p.dot(x, y, 0.045, dark); }
      } }, belly];
    }
    const [sx, sy] = SHOULDER[body];
    if (part === 2) return both((s) => ({ id: s > 0 ? 'armR' : 'armL', w: 2.0, h: 1.9, at: [s * sx, sy], pivot: [-s * 0.70, 0.95], z: option === 0 ? -0.10 : 0.30, draw: (p) => {
      if (option === 0) { p.poly([[-0.76, 0.98], [-0.30, 1.62], [0.30, 1.80], [0.92, 1.66], [0.70, 1.28], [0.80, 0.92], [0.42, 0.94], [0.36, 0.60], [0.02, 0.76], [-0.18, 0.46], [-0.40, 0.74]].map(([x, y]) => [x * s, y]), mixHex(RED, '#ff9a4a', 0.3)); for (const [x, y] of [[0.90, 1.64], [0.78, 0.94], [0.34, 0.62], [-0.18, 0.50]]) p.rope([[-0.70 * s, 1.0], [x * s, y]], 0.045, dark); }
      if (option === 1) { p.rope([[-0.70 * s, 0.95], [-0.25 * s, 0.70], [0.12 * s, 1.0]], 0.19, dark); p.blob([[0.05, 0.86], [0.42, 0.74], [0.82, 1.00], [0.86, 1.46], [0.62, 1.66], [0.60, 1.30], [0.40, 1.18], [0.44, 1.64], [0.16, 1.62], [-0.04, 1.22]].map(([x, y]) => [x * s, y]), RED); p.dot(0.30 * s, 1.02, 0.05, CREAM); }
      if (option === 2) { p.rope([[-0.70 * s, 0.95], [-0.30 * s, 0.30], [0.10 * s, 0.62], [0.30 * s, 1.20], [0.66 * s, 1.36]], 0.13, skin); for (const [x, y] of [[0.90, 1.52], [0.94, 1.30], [0.80, 1.70]]) p.rope([[0.66 * s, 1.38], [x * s, y]], 0.075, skin); p.ball(0.68 * s, 1.38, 0.13, skin); }
    } }));
    if (part === 3) {
      const y = TOPS[body];
      if (option === 0) return [{ id: 'head', w: 1.7, h: 1.4, at: [0, y - 0.10], pivot: [0, 0.10], z: 0.34, draw: (p) => { p.blob([[-0.46, 0.08], [0.46, 0.08], [0.74, 0.50], [0.52, 1.10], [0, 1.30], [-0.52, 1.10], [-0.74, 0.50]], skin); p.ball(0, 0.68, 0.44, CREAM); } }, { id: 'pupil', w: 0.6, h: 0.6, at: [0, y + 0.48], pivot: [0, 0.3], z: 0.44, draw: (p) => { p.ball(0, 0.3, 0.22, GOLD); p.dot(0, 0.3, 0.12, INK); p.dot(0.05, 0.37, 0.045, '#ffffff'); } }, { id: 'lid', w: 1.1, h: 0.62, at: [0, y + 0.90], pivot: [0, 0.52], z: 0.50, draw: (p) => p.blob([[-0.46, 0.16], [0, 0.02], [0.46, 0.16], [0.42, 0.50], [0, 0.62], [-0.42, 0.50]], dark) }];
      if (option === 1) return [{ id: 'head', w: 1.7, h: 1.5, at: [0, y - 0.10], pivot: [0, 0.10], z: 0.34, draw: (p) => { for (const [x, h] of [[-0.46, 0.98], [0, 1.18], [0.46, 0.98]]) { p.rope([[x * 0.5, 0.45], [x * 0.85, 0.75], [x, h]], 0.10, dark); p.ball(x, h, 0.21, CREAM); } p.blob([[-0.42, 0.06], [0.42, 0.06], [0.62, 0.34], [0.40, 0.68], [-0.40, 0.68], [-0.62, 0.34]], skin); p.rope([[-0.26, 0.38], [0, 0.24], [0.26, 0.38]], 0.055, INK); p.poly([[-0.13, 0.31], [-0.03, 0.29], [-0.08, 0.18]], CREAM, { edge: 0 }); } }, ...[[-0.46, 0.98], [0, 1.18], [0.46, 0.98]].map(([x, h], k) => ({ id: `pupil${k}`, w: 0.3, h: 0.3, at: [x, y - 0.10 + h - 0.10], pivot: [0, 0.15], z: 0.44, draw: (p) => { p.dot(0, 0.15, 0.10, INK); p.dot(0.03, 0.19, 0.03, '#ffffff'); } }))];
      return [{ id: 'jaw', w: 1.9, h: 0.9, at: [0, y + 0.02], pivot: [0, 0.55], z: 0.30, draw: (p) => { p.blob([[-0.78, 0.62], [0.78, 0.62], [0.70, 0.12], [0.30, 0.02], [-0.30, 0.02], [-0.70, 0.12]], skin); p.blob([[-0.60, 0.62], [0.60, 0.62], [0.50, 0.24], [-0.50, 0.24]], '#8f2436', { edge: 0.02 }); p.blob([[-0.30, 0.46], [0.30, 0.46], [0.24, 0.22], [-0.24, 0.22]], '#f08a94', { edge: 0.02 }); for (const x of [-0.52, -0.18, 0.18, 0.52]) p.poly([[x - 0.10, 0.50], [x + 0.10, 0.50], [x, 0.74]], CREAM, { edge: 0.012 }); } }, { id: 'head', w: 1.9, h: 1.0, at: [0, y + 0.36], pivot: [0, 0.10], z: 0.40, draw: (p) => { p.blob([[-0.80, 0.16], [-0.40, 0.10], [0.40, 0.10], [0.80, 0.16], [0.76, 0.56], [0.40, 0.86], [-0.40, 0.86], [-0.76, 0.56]], skin); for (const x of [-0.10, 0.10]) p.dot(x, 0.52, 0.05, dark); for (const x of [-0.60, -0.30, 0, 0.30, 0.60]) p.poly([[x - 0.11, 0.17], [x + 0.11, 0.17], [x, -0.08 + 0.10]], CREAM, { edge: 0.012 }); } }];
    }
    const y = TOPS[body] + [1.12, 1.14, 1.12][pickHead];
    if (option === 0) return [{ id: 'fire', w: 1.2, h: 1.0, at: [0, y - 0.08], pivot: [0, 0.05], z: 0.24, draw: (p) => p.poly([[-0.42, 0.06], [0.42, 0.06], [0.50, 0.42], [0.32, 0.36], [0.24, 0.72], [0.08, 0.50], [-0.06, 0.94], [-0.22, 0.48], [-0.38, 0.66], [-0.48, 0.32]], RED) }, { id: 'fire2', w: 0.8, h: 0.7, at: [0, y - 0.08], pivot: [0, 0.05], z: 0.32, draw: (p) => p.poly([[-0.24, 0.06], [0.24, 0.06], [0.26, 0.32], [0.14, 0.28], [0.02, 0.58], [-0.12, 0.28], [-0.26, 0.36]], GOLD) }];
    if (option === 1) return [{ id: 'crown', w: 1.2, h: 0.8, at: [0, y - 0.12], pivot: [0, 0.05], z: 0.48, draw: (p) => { p.poly([[-0.40, 0.06], [0.40, 0.06], [0.48, 0.56], [0.22, 0.34], [0, 0.66], [-0.22, 0.34], [-0.48, 0.56]], GOLD); for (const [x, q] of [[-0.24, RED], [0, '#3b86bd'], [0.24, RED]]) p.ball(x, 0.19, 0.055, q, 0.055, { edge: 0.012 }); } }];
    return [{ id: 'umbrella', w: 1.9, h: 1.15, at: [0, y - 0.10], pivot: [0, 0.02], z: 0.26, draw: (p) => { p.rope([[0, 0.02], [0, 0.95]], 0.05, INK); p.blob([[-0.84, 0.44], [-0.62, 0.52], [-0.42, 0.44], [-0.20, 0.53], [0, 0.45], [0.20, 0.53], [0.42, 0.44], [0.62, 0.52], [0.84, 0.44], [0.62, 0.92], [0, 1.10], [-0.62, 0.92]], '#3b86bd'); p.blob([[-0.30, 0.50], [0, 0.46], [0.30, 0.50], [0.20, 0.92], [0, 1.05], [-0.20, 0.92]], CREAM, { edge: 0.01 }); } }];
  }
  let pickHead = 0;
  const thumbs = new Map();
  // A small picture of one option for its card, in the colors of the body that was chosen.
  function thumb(part, option, body) {
    const key = `${part}:${option}:${part === 1 ? option : body}`; if (thumbs.has(key)) return thumbs.get(key);
    pickHead = 0; const list = [...layersOf(part, option, part === 1 ? option : body)].sort((a, b) => a.z - b.z), canvas = document.createElement('canvas'); canvas.width = 260; canvas.height = 190; const c = canvas.getContext('2d'); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const l of list) { const x = l.at[0] - l.pivot[0] - l.w / 2, y = l.at[1] - l.pivot[1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x + l.w); y0 = Math.min(y0, y); y1 = Math.max(y1, y + l.h); }
    const k = Math.min(250 / (x1 - x0), 180 / (y1 - y0)), ox = 130 - (x0 + x1) / 2 * k, oy = 95 + (y0 + y1) / 2 * k; c.shadowColor = '#00000070'; c.shadowBlur = 5; c.shadowOffsetY = 3;
    for (const l of list) c.drawImage(sheet(l.w, l.h, l.draw, 110), ox + (l.at[0] - l.pivot[0] - l.w / 2) * k, oy - (l.at[1] - l.pivot[1] + l.h) * k, l.w * k, l.h * k);
    thumbs.set(key, canvas); return canvas;
  }

  // ---------------------------------------------------------------- the stage
  const LENS = 33, WIDE = W / VIEW, DESKS = [-4.35, -2.61, -0.87, 0.87, 2.61, 4.35], SEATS = [[-2.15, 0.2], [-3.15, 1.15], [-4.15, 2.1], [2.15, 0.2], [3.15, 1.15], [4.15, 2.1]], SHEET = { w: 3.3, h: 4.05, y: 1.72, z: 0.1 };
  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, levels: 4, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return c * (1.0 - dot(q, q) * 0.45); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, WIDE, 0.5, 60), sky = new T.HemisphereLight(0xe8f0ff, 0xc99a78, 1.15), key = new T.DirectionalLight(0xffe6bd, 2.9);
    key.position.set(-5.5, 9.5, 9); key.target.position.set(0, 1.5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -8.5, right: 8.5, top: 7, bottom: -5, near: 2, far: 30 }); key.shadow.bias = -0.0012; key.shadow.normalBias = 0.01; key.shadow.radius = 3.2; scene.add(sky, key, key.target);
    const skins = new Map();
    function material(name, canvas) { if (!skins.has(name)) { const map = new T.CanvasTexture(canvas()); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; const m = new T.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.95, metalness: 0, side: T.DoubleSide }); m.alphaToCoverage = true; skins.set(name, m); } return skins.get(name); }
    // A cut-out hangs in a group at its turning point. The second copy behind it is the thickness of the card.
    function cut(name, w, h, pivot, draw, parent = scene, thick = 0.018) {
      const group = new T.Group(), skin = material(name, () => sheet(w, h, draw)), shape = new T.PlaneGeometry(w, h); shape.translate(-pivot[0], h / 2 - pivot[1], 0); const front = new T.Mesh(shape, skin); front.castShadow = front.receiveShadow = true; group.add(front);
      if (thick) { const back = new T.Mesh(shape, skin); back.position.z = -thick; back.castShadow = false; group.add(back); } parent.add(group); return group;
    }
    const flatten = (group) => { group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return group; }, wave = (n, f) => Array.from({ length: n + 1 }, (_, k) => [(k / n - 0.5) * 17, f((k / n - 0.5) * 17)]);
    // the set, from back to front
    flatten(cut('sky', 20, 10, [0, 0], (p) => { p.poly([[-10, 0], [10, 0], [10, 10], [-10, 10]], '#a9dcec', { edge: 0 }); p.poly([[-10, 0], [10, 0], ...Array.from({ length: 28 }, (_, k) => [10 - k * 0.75, 4.9 + 0.25 * Math.sin(k * 1.1)])], '#ffd9c0'); p.poly([[-10, 0], [10, 0], ...Array.from({ length: 28 }, (_, k) => [10 - k * 0.75, 3.7 + 0.2 * Math.sin(k * 0.9 + 1)])], '#ffc3b0'); }, scene, 0)).position.set(0, -0.6, -4.2);
    const sun = cut('sun', 3.6, 3.6, [0, 1.8], (p) => { p.poly(Array.from({ length: 40 }, (_, k) => { const a = k / 40 * TAU, r = k % 2 ? 1.72 : 1.38; return [Math.cos(a) * r, 1.8 + Math.sin(a) * r]; }), '#f08a58'); p.ball(0, 1.8, 1.16, '#f6a86a'); }); sun.position.set(2.9, 5.1, -3.9);
    const hill = (name, color, z, y, f, h = 4) => cut(name, 17, h, [0, 0], (p) => p.poly([...wave(60, f), [9, 0], [-9, 0]], color)).position.set(0, y, z);
    hill('far', '#7fb8ae', -3.3, -0.4, (x) => 2.5 + 0.8 * Math.sin(x * 0.55 + 1) + 0.25 * Math.sin(x * 1.7)); hill('mid', '#4f9a94', -2.5, -0.4, (x) => 1.7 + 0.7 * Math.sin(x * 0.48 - 1.2) + 0.2 * Math.sin(x * 2.1 + 2)); hill('near', '#2f7a7c', -1.7, -0.4, (x) => 1.05 + 0.35 * Math.sin(x * 0.7 + 0.5) + 0.08 * Math.abs(Math.sin(x * 4)));
    const trees = [[-6.4, -2.0, 1.3], [-5.3, -1.5, 1.0], [5.9, -2.0, 1.25], [6.7, -1.5, 0.95], [-3.4, -2.2, 0.8]].map(([x, z, s]) => { const g = cut('tree', 1.3, 2.4, [0, 0.02], (p) => { p.rope([[0, 0.02], [0, 0.6]], 0.13, '#7a4a35'); for (let k = 0; k < 3; k++) p.poly([[-0.56 + k * 0.12, 0.45 + k * 0.5], [0.56 - k * 0.12, 0.45 + k * 0.5], [0, 1.35 + k * 0.5]], k % 2 ? '#2f8f70' : '#23765f'); }); g.position.set(x, 0, z); g.scale.setScalar(s); return g; });
    const clouds = [[-3.7, 5.3, -2.9, 1.1], [0.4, 5.9, -3.2, 0.8], [5.3, 4.7, -2.7, 0.9]].map(([x, y, z, s]) => { const g = cut('cloud', 2.6, 1.3, [0, 0.6], (p) => p.blob([[-1.1, 0.2], [1.1, 0.2], [1.2, 0.55], [0.75, 0.75], [0.45, 1.15], [-0.15, 1.15], [-0.45, 0.8], [-0.95, 0.85], [-1.2, 0.5]], CREAM)); g.position.set(x, y, z); g.scale.setScalar(s); return g; });
    const floor = new T.Mesh(new T.PlaneGeometry(18, 9), material('floor', () => sheet(18, 9, (p) => { p.poly([[-9, 0], [9, 0], [9, 9], [-9, 9]], '#e9b36f', { edge: 0 }); for (let k = 0; k < 46; k++) { const x = (U.hash(k, 1) - 0.5) * 17, y = U.hash(k, 2) * 8; p.rope([[x, y], [x + 0.3, y + 0.05]], 0.05, k % 2 ? '#d99a56' : '#f3c98c'); } }, 90))); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1.5); floor.receiveShadow = true; scene.add(floor);
    const grass = (name, color, z, y) => cut(name, 17, 1, [0, 0], (p) => p.poly([...Array.from({ length: 121 }, (_, k) => [(k / 120 - 0.5) * 17, k % 2 ? 0.30 : 0.55 + 0.3 * U.hash(k, z * 10)]), [9, 0], [-9, 0]], color)).position.set(0, y, z); grass('grass', '#2f8f70', 3.9, -0.42);
    const table = new T.Group(); const top = cut('table', 3.2, 0.95, [0, 0.42], (p) => p.ball(0, 0.47, 1.52, '#a8613f', 0.42), table); top.rotation.x = -0.9; cut('leg', 1.2, 0.8, [0, 0], (p) => p.poly([[-0.28, 0], [0.28, 0], [0.14, 0.75], [-0.14, 0.75]], '#7a4a35'), table).position.z = -0.25; scene.add(table);

    // the sheet: a strip with a fold between the parts, and a flap for each part
    const paper = new T.Group(); flatten(cut('sheet', SHEET.w, SHEET.h, [0, 0], (p) => p.poly([[-SHEET.w / 2 + 0.03, 0.03], [SHEET.w / 2 - 0.03, 0.03], [SHEET.w / 2 - 0.03, SHEET.h - 0.03], [-SHEET.w / 2 + 0.03, SHEET.h - 0.03]], '#fbf0d8', { edge: 0.02 }), paper)).children[0].castShadow = true;
    for (const x of [-1.2, 1.2]) cut('clip', 0.22, 0.42, [0, 0.12], (p) => p.poly([[-0.07, 0.03], [0.07, 0.03], [0.05, 0.39], [-0.05, 0.39]], '#c98a4c', { edge: 0.015 }), paper).position.set(x, SHEET.h, 0.06);
    const BANDS = [[0, 0.80], [0.80, 1.72], [1.72, 2.82], [2.82, SHEET.h]];
    const flaps = BANDS.map(([a, b], k) => { const h = b - a, g = cut(`flap${k}`, SHEET.w, h, [0, h], (p) => { p.poly([[-SHEET.w / 2 + 0.03, 0.02], [SHEET.w / 2 - 0.03, 0.02], [SHEET.w / 2 - 0.03, h - 0.02], [-SHEET.w / 2 + 0.03, h - 0.02]], k % 2 ? '#f2dfba' : '#ead3a6', { edge: 0.02 }); p.c.strokeStyle = '#b98a5a'; p.c.lineWidth = 0.05; p.c.beginPath(); p.c.arc(0, h * 0.60, 0.11, Math.PI, -Math.PI * 0.35, true); p.c.lineTo(0, h * 0.38); p.c.stroke(); p.dot(0, h * 0.24, 0.04, '#b98a5a'); }, paper); g.position.set(0, b, 0.24); return g; });
    scene.add(paper);

    // the people
    const people = CREW.map((who, k) => {
      const g = new T.Group(), dark = mixHex(who.color, '#1a1028', 0.3); g.add(cut(`back${k}`, 0.9, 0.9, [0, 0.45], (p) => { if (who.cut === 1) p.blob([[-0.36, 0.10], [0.36, 0.10], [0.42, 0.62], [0, 0.88], [-0.42, 0.62]], who.hair); if (who.cut === 3) for (const s of [1, -1]) p.ball(s * 0.29, 0.68, 0.15, who.hair); }, g)); g.children[0].position.set(0, 1.18, -0.05);
      const body = cut(`person${k}`, 1.1, 1.7, [0, 0.02], (p) => { p.poly([[-0.24, 0.03], [-0.05, 0.03], [-0.05, 0.3], [-0.24, 0.3]], INK, { edge: 0.015 }); p.poly([[0.05, 0.03], [0.24, 0.03], [0.24, 0.3], [0.05, 0.3]], INK, { edge: 0.015 }); p.blob([[-0.40, 0.20], [0.40, 0.20], [0.36, 0.62], [0.22, 0.94], [-0.22, 0.94], [-0.36, 0.62]], who.color); p.rope([[-0.1, 0.86], [0, 0.78], [0.1, 0.86]], 0.04, CREAM);
        p.ball(0, 1.18, 0.29, who.skin, 0.31); if (who.cut !== 2) p.blob([[-0.32, 1.22], [-0.24, 1.32], [0.06, 1.30], [0.30, 1.18], [0.32, 1.40], [0, 1.60], [-0.32, 1.42]], who.hair, { edge: 0.02 }); else { for (let q = 0; q < 7; q++) p.ball(-0.27 + q * 0.09, 1.44 + 0.09 * Math.sin(q * 0.5 + 0.1), 0.10, who.hair, 0.10, { edge: 0.012 }); }
        for (const x of [-0.10, 0.11]) p.dot(x, 1.17, 0.032, INK); p.rope([[-0.07, 1.05], [0, 1.02], [0.07, 1.05]], 0.022, mixHex(who.skin, '#5a1f1f', 0.7)); if (k === MIND || k === WORDS) { p.c.strokeStyle = INK; p.c.lineWidth = 0.02; for (const x of [-0.10, 0.11]) { p.c.beginPath(); p.c.arc(x, 1.17, 0.075, 0, TAU); p.c.stroke(); } } }, g);
      const arm = cut(`arm${k}`, 0.34, 0.95, [0, 0.12], (p) => { p.rope([[0, 0.12], [0, 0.52]], 0.13, dark); p.ball(0, 0.56, 0.075, who.skin, 0.075, { edge: 0.015 }); p.rope([[-0.03, 0.56], [0.03, 0.84]], 0.045, GOLD); p.dot(0.033, 0.87, 0.018, INK); }, g); arm.position.set(0.27, 0.74, 0.05); scene.add(g); return { g, body, arm };
    });
    const flecks = new T.InstancedMesh(new T.PlaneGeometry(0.11, 0.07), new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide }), 150); flecks.frustumCulled = false; flecks.count = 0; flecks.castShadow = true; for (let k = 0; k < 150; k++) flecks.setColorAt(k, new T.Color([RED, GOLD, '#3b86bd', '#35a077', '#d2699f', CREAM][k % 6])); scene.add(flecks);
    const monster = new T.Group(); scene.add(monster);
    return (stage = { view, scene, camera, cut, sun, trees, clouds, table, paper, flaps, people, flecks, monster, parts: PARTS.map(() => null), worn: PARTS.map(() => '') });
  }
  // Puts the chosen part on the monster, when it is not the one that hangs there.
  function wear(s, k, pick) {
    const body = pick[1] ?? 0, head = pick[3] ?? 0, want = pick[k] == null ? '' : `${k}:${pick[k]}:${body}:${k === 4 ? head : ''}`; if (s.worn[k] === want) return; if (s.parts[k]) s.monster.remove(s.parts[k].group); s.worn[k] = want; s.parts[k] = null; if (!want) return;
    pickHead = head; const group = new T.Group(), layers = {}; for (const l of layersOf(k, pick[k], body)) { const g = s.cut(`${want.split(':').slice(0, 3).join(':')}:${l.id}`, l.w, l.h, l.pivot, l.draw, group); g.position.set(l.at[0], l.at[1], l.z); g.userData = l; layers[l.id] = g; } s.monster.add(group); s.parts[k] = { group, layers };
  }

  const m4 = T && new T.Matrix4(), quat = T && new T.Quaternion(), turn = T && new T.Euler(), va = T && new T.Vector3(), vb = T && new T.Vector3();
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg2; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'WebGL is not available in this browser', W / 2, VIEW / 2, C.bad, 14, 'center'); return; }
    const t = S.t, near = ease(S.alive * 1.2), eye = [S.look.x * 1.5 + Math.sin(t * 0.2) * 0.2, 3.1 - S.look.y * 0.6 - near * 0.4, 13.2 - near * 2.0]; s.camera.position.set(...eye); s.camera.lookAt(0, 2.55 - near * 0.15, 0);
    s.sun.rotation.z = t * 0.05; s.clouds.forEach((c, k) => { c.position.x += (Math.sin(t * 0.12 + k * 2) * 0.35 - (c.userData.dx || 0)); c.userData.dx = Math.sin(t * 0.12 + k * 2) * 0.35; }); s.trees.forEach((c, k) => { c.rotation.z = Math.sin(t * 0.9 + k) * 0.02; });
    // people: they walk to their place, bob when they work and shake when something cannot be done
    s.people.forEach(({ g, arm }, k) => { const p = S.people[k], busy = S.busy.includes(k), cheer = S.alive > 0.3, hop = cheer ? Math.abs(Math.sin(t * 6 + k)) * 0.22 : busy ? Math.abs(Math.sin(t * 9 + k)) * 0.05 : 0; g.position.set(p.x, hop, p.z); g.rotation.set(0, clamp((S.home.x - p.x) * 0.10, -0.4, 0.4), Math.sin(t * 1.3 + k * 2) * 0.015 + (S.speak?.who === k ? Math.sin(t * 22) * 0.05 * Math.exp(-S.speak.t * 2.2) : 0) + (p.x - S.places[k][0]) * 0.12); arm.rotation.z = cheer ? -0.85 + Math.sin(t * 9 + k) * 0.35 : busy ? -0.35 + Math.sin(t * 13 + k) * 0.35 : -2.55 + Math.sin(t * 1.1 + k) * 0.05; });
    // the sheet, the flaps and the table
    const line = S.mode === 'line', up = S.sheet; s.paper.visible = up > 0.01; s.paper.position.set(S.home.x, SHEET.y + (1 - up) * 6, SHEET.z); s.paper.rotation.set(0, 0, S.swing); s.flaps.forEach((g, k) => { const a = 1 - S.flaps[k]; g.rotation.x = -a * 1.9; g.scale.y = 1 - a * 0.75; g.visible = a < 0.97; });
    s.table.position.set(0, lerp(-1.6, 0.42, S.desk), 0.15); s.table.visible = S.desk > 0.01;
    // the monster
    for (let k = 0; k < 5; k++) wear(s, k, S.pick);
    const flat = S.flat, big = lerp(0.835, 1.0 + 0.22 * near, 1 - flat), y = line ? lerp(0.12, SHEET.y + 0.05 + (1 - up) * 0, flat) : lerp(0.12, 0.46, S.desk), a = S.alive > 0 ? S.beat : 0, roar = S.roar, jump = Math.max(0, Math.sin(roar * Math.PI)) * 0.55; s.monster.position.set(S.home.x, y + jump + (S.alive > 0 ? Math.abs(Math.sin(a * 5)) * 0.06 : 0), lerp(0.25, SHEET.z + 0.03, flat)); s.monster.rotation.set(0, S.alive > 0 ? Math.sin(a * 1.3) * 0.25 : 0, flat * S.swing + (S.alive > 0 ? Math.sin(a * 5) * 0.035 : 0)); s.monster.scale.set(big, big * (1 + 0.02 * Math.sin(t * 3) * (1 - flat)), big * lerp(1, 0.32, flat));
    s.parts.forEach((part, k) => { if (!part) return; const grow = spring(S.grow[k]), l = part.layers; part.group.visible = S.grow[k] > 0.01 && (!line || flat < 0.6 || S.flaps[[0, 1, 1, 2, 3][k]] < 0.85 || k === S.show);
      for (const [id, g] of Object.entries(l)) { const base = g.userData; g.rotation.set(-(1 - grow) * 1.5, 0, 0); g.scale.set(1, 1, 1); const side = id.endsWith('R') ? 1 : -1;
        if (id.startsWith('leg')) g.rotation.z = S.alive ? Math.sin(a * 5 + (side > 0 ? 0 : Math.PI)) * 0.16 : 0; if (id.startsWith('arm')) g.scale.x = lerp(1, 0.72, flat); if (id.startsWith('arm')) g.rotation.z = side * ((S.alive ? 0.25 * Math.sin(a * (S.pick[2] ? 3.5 : 9)) + 0.15 : Math.sin(t * 1.4) * 0.03 * (1 - flat)) + jump * 0.9);
        if (id.startsWith('pupil')) { g.position.x = base.at[0] + clamp(Math.sin(t * 0.8) * 0.12, -0.09, 0.09) * (1 - flat * 0.6); g.position.y = base.at[1] + Math.sin(t * 0.53) * 0.04; } if (id === 'lid') g.scale.y = (Math.sin(t * 0.9) > 0.985 ? 1.5 : 0.62) - jump * 0.5; if (id === 'jaw') g.rotation.x += 0; if (id === 'jaw') g.position.y = base.at[1] - (S.alive ? 0.10 * (0.5 + 0.5 * Math.sin(a * 5)) + jump * 0.35 : 0);
        if (id === 'fire') { g.scale.set(1 + 0.05 * Math.sin(t * 11), 1 + 0.12 * Math.sin(t * 9), 1); g.rotation.z = Math.sin(t * 7) * 0.05; } if (id === 'fire2') { g.scale.y = 1 + 0.16 * Math.sin(t * 13 + 1); g.rotation.z = -Math.sin(t * 8) * 0.07; } if (id === 'umbrella') g.rotation.z = Math.sin(a * 2.5) * 0.10; if (id === 'crown') g.position.y = base.at[1] + jump * 0.35; } });
    S.flecks.forEach((f, k) => { s.flecks.setMatrixAt(k, m4.compose(va.set(f.x, f.y, f.z), quat.setFromEuler(turn.set(f.t * 5 + k, f.t * 3 + k, k)), vb.setScalar(1))); }); s.flecks.count = S.flecks.length; s.flecks.instanceMatrix.needsUpdate = true;
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.10, expose: 1.16, time: t }); s.camera.updateMatrixWorld();
  }
  const spotOf = (x, y, z) => { if (!stage) return [W / 2, VIEW / 2]; va.set(x, y, z).project(stage.camera); return [(va.x * 0.5 + 0.5) * W, (0.5 - va.y * 0.5) * VIEW]; };

  // ---------------------------------------------------------------- how the work goes
  // Each step waits for the picture, then goes on: { secs, days, who, kind } or { pick: part }.
  const limitOn = (part) => LIMITS.findIndex((l) => l.part === part);
  const broken = (S, who) => LIMITS.findIndex((l, k) => l.who === who && S.pick[l.part] != null && S.pick[l.part] === S.outs[k]);
  function* work(S, who, days, kind, secs = 0.75) { S.busy = who; yield { secs, days, who, kind }; S.busy = []; }
  function* object(S, k) { S.known[k] = true; S.last = LIMITS[k].part; S.speak = { who: LIMITS[k].who, text: LIMITS[k].says[S.outs[k]], bad: true, t: 0 }; yield { secs: S.mine ? 2.6 : 3.0, days: 1, who: [LIMITS[k].who], kind: 'look' }; }
  function* pass(S, k) { S.at = k; S.show = null; yield { secs: 0.75, days: WAIT, who: [k], kind: 'wait' }; S.show = k; S.speak = null; yield { secs: 0.25 }; }
  function* line(S) {
    S.at = 0; S.show = 0; yield { secs: 0.5 }; let first = true;
    for (let k = 0; k < 6; k++) {
      if (!first) yield* pass(S, k); first = false;
      const bad = k === LOOK ? -1 : broken(S, k), late = k === ROOM && bad < 0;
      if (bad >= 0) { S.show = LIMITS[bad].part; yield* object(S, bad); S.returns++; k = LIMITS[bad].part - 1; S.again = LIMITS[bad].part; continue; }
      if (k < 5) { if (S.pick[k] == null || S.again === k) { S.pick[k] = null; S.grow[k] = 0; yield { pick: k }; S.again = null; S.speak = null; } yield* work(S, [k], 1, S.touched[k] ? 'redo' : 'work'); S.touched[k] = true; } else yield* work(S, [k], 1, S.touched[k] ? 'redo' : 'work');
      if (k === ROOM) S.touched[k] = true;
      if (late) { const hat = broken(S, LOOK); if (hat >= 0) { S.show = 4; yield* object(S, hat); S.returns++; S.again = 4; k = 3; } }
    }
  }
  function* table(S) {
    yield { secs: 0.9 };
    for (let k = 0; k < 5; k++) { const l = limitOn(k); S.known[l] = true; S.speak = { who: LIMITS[l].who, text: LIMITS[l].says[S.outs[l]], bad: false, t: 0 }; yield* work(S, [LIMITS[l].who], 0, 'talk', S.mine ? 0.35 : 1.2); yield { pick: k }; S.busy = CREW.map((_, i) => i); yield { secs: 0.3, days: 0.4, who: S.busy, kind: 'talk' }; S.busy = []; }
    S.speak = null; yield* work(S, CREW.map((_, i) => i), 1, 'work', 1.0); yield* work(S, CREW.map((_, i) => i), 1, 'work', 0.8);
  }
  function begin(S, mode, fresh) {
    if (fresh) { S.seed++; S.chart = { line: null, table: null }; } Object.assign(S, { mode, outs: outs(S.seed), pick: PARTS.map(() => null), grow: PARTS.map(() => 0), known: LIMITS.map(() => false), touched: Array(6).fill(false), at: mode === 'line' ? 0 : null, show: null, again: null, returns: 0, busy: [], speak: null, choose: null, step: null, alive: 0, beat: 0, roar: 0, flecks: [], end: 0, wait: 0 });
    S.chart[mode] = { days: 0, returns: 0, done: false, rows: CREW.map(() => []) }; S.flow = mode === 'line' ? line(S) : table(S); advance(S);
  }
  function advance(S) {
    const { value, done } = S.flow.next(); S.step = null; S.choose = null;
    if (done) { S.busy = []; S.speak = null; S.alive = 0.001; S.chart[S.mode].done = true; S.chart[S.mode].returns = S.returns; for (let k = 0; k < 150; k++) S.flecks.push({ x: (S.random() - 0.5) * 7, y: 5.5 + S.random() * 4, z: 0.4 + S.random() * 2.5, v: 0.8 + S.random() * 0.8, t: S.random() * 6 }); return; }
    if (value.pick != null) { S.choose = value.pick; return; } S.step = { days: 0, who: [], ...value, t: 0 }; if (S.step.days) for (const k of S.step.who) S.chart[S.mode].rows[k].push({ from: S.chart[S.mode].days, to: S.chart[S.mode].days, kind: S.step.kind });
  }
  function choose(S, option) { const k = S.choose; if (k == null) return; const l = limitOn(k); if (S.known[l] && S.outs[l] === option) return; S.pick[k] = option; S.grow[k] = 0.001; advance(S); }

  // ---------------------------------------------------------------- words and panel
  const CARDS = [0, 1, 2].map((k) => ({ x: 12 + k * 126, y: VIEW + 30, w: 120, h: 92 })), MODES = [{ k: 'line', x: 12, y: VIEW + 130, w: 118, h: 54, label: 'Down the line' }, { k: 'table', x: 134, y: VIEW + 130, w: 118, h: 54, label: 'One table' }], NEXT = { x: 256, y: VIEW + 130, w: 128, h: 54 };
  const inBox = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h, box = (ctx, b, fill, edge) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); if (edge) { ctx.lineWidth = 1.5; ctx.strokeStyle = edge; ctx.stroke(); ctx.lineWidth = 1; } };
  const days = (n) => `${Math.round(n)} day${Math.round(n) === 1 ? '' : 's'}`;
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); const part = S.choose, body = S.pick[1] ?? 0;
    U.text(ctx, part != null ? `Pick the ${PARTS[part].name}` : S.alive ? `Meet ${nameOf(S.pick)}` : S.speak?.bad ? 'The sheet goes back' : S.step?.kind === 'wait' ? 'The sheet waits for the next person' : 'They are working', 12, VIEW + 21, part != null ? C.yellow : C.ink, 15);
    const shown = part ?? S.last ?? 0; if (part != null) S.last = part;
    CARDS.forEach((b, k) => { const l = limitOn(shown), out = S.known[l] && S.outs[l] === k, on = S.pick[shown] === k, live = part != null && !out; ctx.globalAlpha = part == null && !on ? 0.4 : 1; box(ctx, b, S.hover === k && live ? '#4a4338' : on ? '#3b372f' : '#2a2824', live ? C.yellow + (S.hover === k ? '' : '70') : on ? C.ink : null); ctx.globalAlpha *= out ? 0.28 : 1; ctx.drawImage(thumb(shown, k, body), b.x + 8, b.y + 3, 104, 76); ctx.globalAlpha = part == null && !on ? 0.4 : 1; U.text(ctx, PARTS[shown].options[k], b.x + b.w / 2, b.y + b.h - 6, out ? C.bad : C.ink, 13, 'center'); if (out) { ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x + 36, b.y + 18); ctx.lineTo(b.x + 84, b.y + 62); ctx.moveTo(b.x + 84, b.y + 18); ctx.lineTo(b.x + 36, b.y + 62); ctx.stroke(); ctx.lineWidth = 1; } ctx.globalAlpha = 1; });
    const other = S.chart.table?.done ? null : 'table', hint = S.alive > 0 && other && S.mode === 'line' ? 'table' : null; for (const m of MODES) { const on = S.mode === m.k; box(ctx, m, on ? C.ink : hint === m.k ? C.good : C.bg2, on || hint === m.k ? null : C.line); U.text(ctx, m.label, m.x + m.w / 2, m.y + 32, on || hint === m.k ? C.bg : C.ink, 14, 'center'); }
    const go = S.alive > 0 && !hint; box(ctx, NEXT, go ? C.good : C.bg2, go ? null : C.line); U.text(ctx, 'New monster', NEXT.x + NEXT.w / 2, NEXT.y + 32, go ? C.bg : C.ink, 14, 'center');
    // who worked on which day
    const X = 408, wide = 220, most = Math.max(24, S.chart.line?.days || 0, S.chart.table?.days || 0), unit = wide / most;
    [['line', 'Down the line', VIEW + 8], ['table', 'One table', VIEW + 90]].forEach(([key, label, y]) => {
      const c = S.chart[key]; U.text(ctx, label, X, y + 13, c ? C.ink : C.mute, 14); if (c) U.text(ctx, days(c.days), X + wide, y + 13, c.done ? (!S.chart.line?.done || !S.chart.table?.done ? C.ink : key === 'line' ? C.bad : C.good) : C.mute, 14, 'right'); else U.text(ctx, 'not tried yet', X + wide, y + 13, C.mute, 12.5, 'right');
      CREW.forEach((who, k) => { const top = y + 20 + k * 9; ctx.fillStyle = C.bg2; ctx.fillRect(X, top, wide, 7); if (!c) return; for (const r of c.rows[k]) { const x = X + r.from * unit, w = Math.max(1, (r.to - r.from) * unit - 0.8); if (r.kind === 'wait') { ctx.fillStyle = C.line; ctx.fillRect(x, top + 2.5, w, 2); } else { ctx.fillStyle = r.kind === 'look' ? C.bad : who.color; ctx.globalAlpha = r.kind === 'talk' ? 0.55 : 1; ctx.fillRect(x, top, w, 7); ctx.globalAlpha = 1; } } });
    });
  }
  function wrap(ctx, text, wide) { const rows = ['']; for (const word of text.split(' ')) { const next = rows.at(-1) ? `${rows.at(-1)} ${word}` : word; if (ctx.measureText(next).width > wide && rows.at(-1)) rows.push(word); else rows[rows.length - 1] = next; } return rows; }
  function overlay(ctx, S) {
    if (!S.alive) CREW.forEach((who, k) => { const p = S.people[k], [x, y] = spotOf(p.x, -0.02, p.z + 0.1), on = S.busy.includes(k) || S.speak?.who === k; ctx.font = U.font(12.5, 600); const w = ctx.measureText(who.name).width + 14; ctx.fillStyle = on ? who.color : '#fff4dcd8'; ctx.beginPath(); ctx.roundRect(clamp(x - w / 2, 3, W - w - 3), Math.min(y + 2, VIEW - 22), w, 19, 9.5); ctx.fill(); ctx.fillStyle = on ? '#fffaf0' : '#3a2a2a'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(who.name, clamp(x, w / 2 + 3, W - w / 2 - 3), Math.min(y + 2, VIEW - 22) + 13.8); });
    if (S.speak) {
      const { who, text, bad, t } = S.speak, p = S.people[who], [x, y] = spotOf(p.x, 1.72, p.z); ctx.font = U.font(16, 600); const rows = wrap(ctx, text, 212), w = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 28, h = rows.length * 21 + 17, k = spring(t * 1.6), left = clamp(x - w / 2, 8, W - w - 8), top = clamp(y - h - 16, 50, VIEW);
      ctx.save(); ctx.translate(x, y - 6); ctx.scale(k, k); ctx.translate(-x, -(y - 6)); ctx.shadowColor = '#00000050'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(left, top, w, h, 13); const tip = clamp(x, left + 22, left + w - 22); ctx.moveTo(tip - 9, top + h - 1); ctx.lineTo(tip + 9, top + h - 1); ctx.lineTo(x, top + h + 13); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = bad ? '#b3263f' : '#3a2a2a'; ctx.textAlign = 'left'; rows.forEach((r, q) => ctx.fillText(r, left + 14, top + 24 + q * 21)); ctx.restore();
    }
    const c = S.chart[S.mode]; ctx.font = U.font(17, 600); const label = `Day ${Math.max(1, Math.ceil(c.days - 0.001))}`, w = ctx.measureText(label).width + 26; ctx.fillStyle = C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(12, 12, w, 32, 16); ctx.fill(); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.fillText(label, 25, 34);
    const said = S.alive > 0 ? `${nameOf(S.pick)}, ${S.mode === 'line' && S.returns ? `sent back ${S.returns === 1 ? 'once' : S.returns === 2 ? 'twice' : `${S.returns} times`}` : 'never sent back'}` : S.returns && S.mode === 'line' ? `Sent back: ${S.returns}` : null; if (said) { ctx.font = U.font(17, 600); const q = ctx.measureText(said).width + 26; ctx.fillStyle = C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(20 + w, 12, q, 32, 16); ctx.fill(); ctx.fillStyle = S.alive > 0 && !S.returns ? C.good : C.bad; if (S.alive > 0 && S.mode === 'table') ctx.fillStyle = C.good; ctx.fillText(said, 33 + w, 34); }
    if (!S.mine && S.hand) { const { x, y, down } = S.hand; ctx.save(); ctx.translate(x, y); if (down) { ctx.strokeStyle = C.ink + '90'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke(); } ctx.fillStyle = C.ink; ctx.strokeStyle = C.bg; ctx.lineWidth = 1.5; ctx.beginPath(); for (const [a, b] of [[0, 0], [0, 20], [5, 15.5], [8.5, 23], [12, 21.5], [8.6, 14.2], [15, 14]]) ctx.lineTo(a, b); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.lineWidth = 1; }
  }

  // ---------------------------------------------------------------- running it
  // The hand of the autoplay: down the line it walks into two limits, around the table it picks what is left.
  function autoplay(S, dt) {
    const go = (b) => { S.hand.x = toward(S.hand.x, b.x + b.w * 0.6, 8, dt); S.hand.y = toward(S.hand.y, b.y + b.h * 0.55, 8, dt); }; S.hand.down = false;
    if (S.choose != null) { const k = S.choose, l = limitOn(k), trap = S.mode === 'line' && !S.known[l] && (k === 0 || k === 1), option = trap ? S.outs[l] : (S.outs[l] + 1 + (S.seed + k) % 2) % 3; go(CARDS[option]); S.wait += dt; S.hand.down = S.wait > 0.75; if (S.wait > 0.9) { S.wait = 0; choose(S, option); } }
    if (S.alive > 0 && S.end > 5.2) { const b = S.mode === 'line' ? MODES[1] : NEXT; go(b); S.wait += dt; S.hand.down = S.wait > 0.6; if (S.wait > 0.8) begin(S, S.mode === 'line' ? 'table' : 'line', S.mode === 'table'); }
  }

  define('small-mixed-teams', {
    h: H, fidelity: 'model',
    modelNote: 'The days are made up: one for each piece of work, one for a sheet that waits for the next person, and two for the talk around the table. Real queues and real talks can be much longer. The first Cabal at Valve met four days a week for five months. The six people stand for the crafts in a small game team, and the monsters and the limits are invented.',
    play: { controls: 'pick a part', tap: 'Tap' },
    hint: 'Down the line, each person draws one part and folds it away, so you pick without knowing what the others need. When the sheet reaches somebody who cannot work with an earlier part, it goes back, and everyone after that touches up their part. Then press One table for a monster with the same five limits. In the chart every row is a person: color is work, a thin line is the sheet waiting, and pink is a limit found late. Tap the monster when it is alive. Keys: 1 to 3 pick, L and T change the way they work, N makes a new monster.',
    watch: 'Six people make one monster. Each draws a part and folds it away, so the next one cannot see it. The animator needs knees and gets tentacles, and the sheet goes back. Count the days, and how often a limit that was there all along turns up late.',
    params: [],
    init() {
      const S = { t: 0, seed: 2, random: U.rng(12), mine: false, hover: null, last: 0, look: { x: 0, y: 0 }, people: DESKS.map((x) => ({ x, z: 1.9 })), places: DESKS.map((x) => [x, 1.9]), home: { x: DESKS[0] }, swing: 0, spin: 0, sheet: 1, flaps: [0, 1, 1, 1], flat: 1, desk: 0, hand: { x: 220, y: VIEW + 110, down: false }, chart: { line: null, table: null } };
      begin(S, 'line', false); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.mine === I.auto) { const { t } = S; Object.assign(S, this.init(P), { t, mine: !I.auto, seed: I.auto ? 2 : 5 }); begin(S, 'line', false); }
      if (S.mine) {
        I.pinned = true; const at = m.inside ? CARDS.findIndex((b) => inBox(m, b)) : -1; S.hover = at < 0 ? null : at; if (m.clicked && at >= 0) choose(S, at); for (let k = 0; k < 3; k++) if (I.pressed.has(`Digit${k + 1}`)) choose(S, k);
        const mode = m.clicked ? MODES.find((b) => inBox(m, b))?.k : I.pressed.has('KeyL') ? 'line' : I.pressed.has('KeyT') ? 'table' : null; if (mode) begin(S, mode, false); else if ((m.clicked && inBox(m, NEXT)) || I.pressed.has('KeyN')) begin(S, S.mode === 'table' ? 'line' : S.mode, true);
        if (S.alive > 0 && m.clicked && m.y < VIEW) S.roar = 1; S.look.x = toward(S.look.x, m.inside ? m.x / W * 2 - 1 : 0, 3, dt); S.look.y = toward(S.look.y, m.inside && m.y < VIEW ? m.y / VIEW * 2 - 1 : 0, 3, dt);
      } else { S.look.x = toward(S.look.x, Math.sin(S.t * 0.35) * 0.5, 2, dt); S.look.y = toward(S.look.y, 0, 2, dt); autoplay(S, dt); }

      if (S.step) { const s = S.step, before = s.t; s.t = Math.min(s.secs, s.t + dt); const gone = s.days * (s.t - before) / Math.max(s.secs, 1e-6), c = S.chart[S.mode]; c.days += gone; if (s.days) for (const k of s.who) c.rows[k].at(-1).to = c.days; if (s.t >= s.secs) advance(S); }
      if (S.speak) S.speak.t += dt; const alive = S.alive > 0, line = S.mode === 'line'; if (alive) { S.alive = Math.min(1, S.alive + dt * 0.7); S.beat += dt; S.end += dt; if (!S.mine && S.end > 2.2 && S.end - dt <= 2.2) S.roar = 1; } S.roar = Math.max(0, S.roar - dt * 1.6);
      // where everybody stands
      S.places = alive ? CREW.map((_, k) => [(k < 3 ? -1 : 1) * (2.15 + (k % 3) * 0.78), 0.5 + (k % 3) * 0.65]) : line ? DESKS.map((x) => [x, 1.9]) : SEATS; S.people.forEach((p, k) => { p.x = toward(p.x, S.places[k][0], 4.5, dt); p.z = toward(p.z, S.places[k][1], 4.5, dt); });
      const goal = alive || !line ? 0 : clamp(DESKS[S.at], -3.6, 3.6), before = S.home.x; S.home.x = toward(S.home.x, goal, 6, dt); const push = (S.home.x - before) / Math.max(dt, 1e-3); S.spin += (-push * 0.05 - S.swing * 60 - S.spin * 5) * dt; S.swing = clamp(S.swing + S.spin * dt, -0.2, 0.2);
      S.sheet = toward(S.sheet, line && !alive ? 1 : 0, line && !alive ? 5 : 2.4, dt); S.flat = toward(S.flat, line && !alive ? 1 : 0, 5, dt); S.desk = toward(S.desk, !line && !alive ? 1 : 0, 5, dt);
      const seen = S.show == null ? -1 : [0, 1, 1, 2, 3, -1][S.show]; for (let k = 0; k < 4; k++) S.flaps[k] = toward(S.flaps[k], alive || k === seen ? 0 : 1, 9, dt);
      for (let k = 0; k < 5; k++) if (S.pick[k] != null) S.grow[k] = Math.min(1, S.grow[k] + dt * 1.5);
      for (const f of S.flecks) { f.t += dt; f.y -= f.v * dt; f.x += Math.sin(f.t * 2.3) * 0.4 * dt; } S.flecks = S.flecks.filter((f) => f.y > 0.03);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); overlay(ctx, S); panel(ctx, S);
      const { line: l, table: q } = S.chart, both = l?.done && q?.done, sum = (c) => c.rows.flat().filter((r) => r.kind !== 'wait').reduce((n, r) => n + r.to - r.from, 0);
      const text = both ? `${days(l.days)} down the line, ${days(q.days)} around the table. The table is not free: it took ${Math.round(sum(q))} days of people's time against ${Math.round(sum(l))}. For a part that needs one craft, let one person make it.`
        : S.alive > 0 ? (S.mode === 'line' ? (S.returns ? 'Nobody did bad work. Each limit was known from the start, by somebody further down the line.' : 'Lucky: none of your picks met a limit. The sheet still waited between the desks.') : 'Every limit came up before anybody drew, so nothing went back.')
          : S.mode === 'line' ? (S.speak ? 'The limit was there all along. It came up when the sheet did.' : 'Each person draws one part and folds it away. You see only what is on the desk now.') : 'Everyone who will build it is in the room, so the limits come first and the drawing second.';
      U.captions = [{ color: S.speak?.bad ? C.bad : S.alive > 0 ? C.good : C.yellow, caption: text }];
    },
  });
})();
