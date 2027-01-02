// Interface pictures: an item card and a quest log, for "What looks wrong?" and "Fix it".

const SANS = '"Host Grotesk Variable"', FACES = { comic: '"Comic Sans MS", cursive', serif: '"Times New Roman", serif', slab: 'Impact, sans-serif', mono: '"Courier New", monospace', script: '"Segoe Script", "Brush Script MT", cursive' };
function say(c, s, x, y, { size = 14, w = 500, col = '#f2efe8', face = SANS, align = 'left', track = 0 } = {}) { c.save(); c.font = `${w} ${size}px ${face}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.letterSpacing = `${track}px`; c.fillStyle = col; c.fillText(s, x, y); const n = c.measureText(s).width; c.restore(); return n; }
const wrapText = (c, s, size, w, face, width) => { c.font = `${w} ${size}px ${face}`; const lines = ['']; for (const word of s.split(' ')) { const next = `${lines.at(-1)} ${word}`.trim(); if (c.measureText(next).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = next; } return lines; };
const night = new Map();
// The game behind a window, out of focus.
function behind(c, name = 'castle', x = 120) { const key = name + x; if (!night.has(key)) { const s = sheet(); for (let k = 0; k < 3; k++) { if (art.scenes[name].fill) room(s, name, { line: 236, camera: x }); else place(s, name, { line: 236, cam: x }); } hero(s, 66, 238, 58); beast(s, 424, 240, 110); soften(s, 3); rect(s, 0, 0, W, H, 'rgba(12,12,28,.42)'); night.set(key, s.canvas); } c.drawImage(night.get(key), 0, 0, W, H); }

// The card of a sword. Every quality runs from 0 (raw) to 1 (right).
function itemCard(c, o = {}) {
  const q = { align: 1, spacing: 1, order: 1, leading: 1, accent: 1, face: 1, contrast: 1, depth: 1, ...o }, X = 116, Y = 10, w = 248, h = 280;
  behind(c);
  if (q.depth) { c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 26 * S; c.shadowOffsetY = 10 * S; round(c, X, Y, w, h, 12, '#1b1d30'); c.restore(); } else { rect(c, X + 7, Y + 7, w, h, '#000'); rect(c, X, Y, w, h, '#1b1d30'); c.strokeStyle = '#8c8fa8'; c.lineWidth = 2; c.strokeRect(X, Y, w, h); }
  const pad = q.spacing ? 18 : 7, L = X + pad, off = (k) => (q.align ? 0 : [0, 11, -3, 7, 15, 4, 9][k]), f = (k) => (q.face ? SANS : [FACES.comic, FACES.serif, FACES.mono, FACES.slab, FACES.script, FACES.serif][k]), dim = q.contrast ? '#b4b3c6' : '#5c5d78';
  const top = Y + (q.spacing ? 18 : 8), pic = q.spacing ? 74 : 82;
  round(c, L, top, w - pad * 2, pic, 7, down(c, top, top + pic, '#3a3f66', '#272a47')); shine(c, X + w / 2, top + pic / 2, 74, '#7fb4ff', 0.34); c.save(); c.beginPath(); c.rect(L, top, w - pad * 2, pic); c.clip(); U.blade(c, X + w / 2 - 62, top + pic / 2 + 26, -0.4, 138); c.restore();
  let y = top + pic + (q.order ? 29 : 19);
  say(c, 'Stormcaller', L + off(1), y, { size: q.order ? 25 : 13.5, w: q.order ? 700 : 500, face: f(0), col: q.contrast || q.order ? '#f6f3ea' : '#b9b8c8' });
  y += q.spacing ? 18 : q.order ? 15 : 17; say(c, 'Two-handed sword', L + off(2), y, { size: 13, face: f(1), col: dim });
  y += q.spacing ? 27 : 17;
  const stat = (k, v, x, i) => { const n = say(c, v, x, y, { size: q.order ? 18 : 13, w: q.order ? 700 : 500, face: f(2), col: '#f6f3ea' }); say(c, k, x + n + 5, y, { size: 13, face: f(i), col: dim }); }; stat('damage', '48', L + off(3), 3); stat('speed', '1.2', L + 104 + off(4), 3);
  y += q.spacing ? 24 : 16; const size = 13.5; wrapText(c, 'Every third hit jumps to the nearest other enemy.', size, 500, f(4), w - pad * 2 - (q.align ? 0 : 20)).forEach((s, i) => say(c, s, L + off(5), y + i * size * (q.leading ? 1.42 : 0.96), { size, face: f(4), col: q.contrast ? '#dedce8' : '#6d6e88' }));
  const by = Y + h - pad - 32; 
  if (q.accent) { round(c, L, by, 118, 32, 7, '#ffb347'); say(c, 'Equip', L + 59, by + 21, { size: 14.5, w: 700, align: 'center', col: '#33200a', face: f(0) }); say(c, 'Sell for 120', L + 132, by + 21, { size: 13, col: dim, face: f(1) }); }
  else { rect(c, L + off(6), by, 104, 32, '#e8413c'); say(c, 'Equip', L + 52 + off(6), by + 21, { size: 14.5, w: 700, align: 'center', col: '#fff', face: f(0) }); rect(c, L + 118, by, 104, 32, '#2fae5a'); say(c, 'Sell for 120', L + 170, by + 21, { size: 13, align: 'center', col: '#fff', face: f(1) }); for (const [x, yy, t, b] of [[X + w - 36, Y + 18, 'NEW', '#2e7bff'], [X + 22, top + pic - 8, 'RARE', '#c13bd8']]) { round(c, x - 22, yy - 9, 46, 19, 9, b); say(c, t, x + 1, yy + 5, { size: 10.5, w: 800, align: 'center', col: '#fff' }); } }
}
pair('card-align', (c, ok) => itemCard(c, { align: +ok }));
pair('card-spacing', (c, ok) => itemCard(c, { spacing: +ok }));
pair('card-fonts', (c, ok) => itemCard(c, { face: +ok }));
pair('card-order', (c, ok) => itemCard(c, { order: +ok }));

const QUEST = 'The miller says the wheel stopped three nights ago. Something big moved into the cave behind the falls, and it took his tools down with it. Bring back the iron key before the river freezes. The path along the cliff is the safe one. The bridge is shorter, but the third plank is rotten.';
// The log of a quest. wide = a line across the whole screen.
function questLog(c, { wide = false, tight = false, pale = false, fancy = false } = {}) {
  behind(c, 'dawn', 200); const w = wide ? 448 : 318, X = (W - w) / 2, Y = wide ? 54 : 22, size = wide ? 10.4 : 13.2, face = fancy ? FACES.script : SANS, lines = wrapText(c, QUEST, fancy ? 11.4 : size, 450, face, w - (wide ? 20 : 48)), lead = size * (tight ? 1.02 : 1.52), h = (tight ? 132 : wide ? 110 : 104) + lines.length * lead;
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24 * S; round(c, X, Y, w, h, 12, '#ece6d6'); c.restore(); const L = X + (wide ? 10 : 24);
  say(c, 'The silent mill', L, Y + 40, { size: 22, w: 700, col: '#2b2733' }); say(c, 'Quest from Otto, 2 days left', L, Y + 59, { size: 12, col: '#6d6474' });
  lines.forEach((s, i) => say(c, s, L, Y + 86 + i * lead, { size: fancy ? 11.4 : size, w: 450, face, col: pale ? '#beb6a6' : '#38323f' }));
  const y = Y + 86 + lines.length * lead + (tight ? 2 : -6); round(c, L, y, 12, 12, 3, null, '#8a8192', 1.6); say(c, 'Find the iron key', L + 20, y + 10.5, { size: 13, w: 600, col: '#2b2733' });
}
pair('text-long', (c, ok) => questLog(c, { wide: !ok }));
pair('text-tight', (c, ok) => questLog(c, { tight: !ok }));
pair('text-pale', (c, ok) => questLog(c, { pale: !ok }));
pair('text-face', (c, ok) => questLog(c, { fancy: !ok }));
