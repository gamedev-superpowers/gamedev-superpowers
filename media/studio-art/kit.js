// Helpers for the pictures of the Art studio. tools/studio_art.py runs them in a browser and saves the results.
// A picture is 480 x 300 units and is painted at twice that. The places, the robot, the monster and the props come
// from web/public/handbook/demos/world.js. Here every layer of a place can be toned on its own, so that one quality
// of a picture can be damaged while all the rest stays the same.
const { U, art } = Demo, K = ArtKit.U;
const W = 480, H = 300, S = 2;
art.sharpen(S);
const { lerp, clamp } = U;

const IMG = {};
async function loadKit() {
  const names = Object.values(art.scenes).flatMap((s) => s.layers.map(([n]) => n));
  await Promise.all(names.map(async (n) => { const i = new Image(); i.src = `/handbook/assets/kit/${n}.webp`; await i.decode(); IMG[n] = i; }));
  await Promise.all([art.everything(), loadWave()]);
}

const surface = (w = W * S, h = H * S) => { const s = document.createElement('canvas'); s.width = w; s.height = h; return s; };
// A sheet as large as the picture, in picture units.
const sheet = () => { const c = surface().getContext('2d'); c.scale(S, S); return c; };
const lay = (c, s, o = {}) => { c.save(); if (o.alpha != null) c.globalAlpha = o.alpha; if (o.op) c.globalCompositeOperation = o.op; if (o.blur) c.filter = `blur(${o.blur * S}px)`; c.drawImage(s.canvas, 0, 0, W, H); c.restore(); };
const rect = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const round = (c, x, y, w, h, r, fill, stroke, lw = 1) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
const down = (c, y0, y1, a, b) => K.grad(c, 0, y0, 0, y1, [[0, a], [1, b]]);
const shine = (c, x, y, r, col, a = 1) => { const s = c.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, col + 'ff'); s.addColorStop(0.35, col + '70'); s.addColorStop(1, col + '00'); c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.fillStyle = s; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };

// ---------- places ----------
const strips = new Map();
function strip(name, o = {}) {
  const { mist, top = 0, low = 0, sat = 1, bright = 1, blur = 0, tint, much = 0 } = o, key = JSON.stringify([name, mist, top, low, sat, bright, blur, tint, much]);
  if (strips.has(key)) return strips.get(key);
  const s = surface(1280, 420), x = s.getContext('2d');
  x.filter = `saturate(${sat}) brightness(${bright})${blur ? ` blur(${blur}px)` : ''}`;
  x.drawImage(IMG[name], 0, 0); x.filter = 'none';
  x.globalCompositeOperation = 'source-atop';
  const hex = (a) => mist + Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0');
  if (mist) { const g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0.3, hex(top)); g.addColorStop(1, hex(low)); x.fillStyle = g; x.fillRect(0, 0, 1280, 420); }
  if (tint) { x.globalAlpha = much; x.fillStyle = tint; x.fillRect(0, 0, 1280, 420); }
  strips.set(key, s);
  return s;
}
function layer(c, name, { x = 0, base = 228, scale = 1, ...o } = {}) {
  const s = strip(name, o), w = 640 * scale, h = 210 * scale, off = ((x % w) + w) % w;
  for (let l = -off; l < W; l += w) c.drawImage(s, l, base - h, w, h);
}
// One thing out of a layer: from and to are pixels of its sheet. It stands on (x, base). scale 1 = its size in the place.
// trim leaves out the lowest pixels, which are grass from edge to edge.
function cut(c, name, [from, to], x, base, scale = 1, { blur = 0, trim = 0, ...o } = {}) {
  const s = strip(name, o), w = (to - from) / 2 * scale, h = (420 - trim) / 2 * scale;
  c.save(); c.translate(x, base); if (o.flip) c.scale(-1, 1); if (o.alpha != null) c.globalAlpha = o.alpha;
  if (blur) c.filter = `blur(${blur * S}px)`;
  c.drawImage(s, from, 0, to - from, 420 - trim, -w / 2, -h, w, h); c.restore();
}
const THING = { windmill: ['dusk2', [295, 465]], oak: ['dusk2', [4, 151]], oaks: ['dusk2', [475, 745]], maple: ['dusk2', [1088, 1178]], cabin: ['dawn2', [350, 490]], pine: ['dawn2', [238, 354]], snowcabin: ['snow2', [475, 600]], snowpine: ['snow2', [238, 354]], mesa: ['desert0', [0, 210]], mesaS: ['desert0', [235, 345]], mesaW: ['desert0', [355, 620]], spire: ['desert0', [690, 905]], mesaT: ['desert0', [940, 1160]], mesaXS: ['desert0', [1170, 1250]], cactus: ['desert1', [175, 245]], bones: ['desert1', [840, 960]], dome: ['space1', [180, 345]], rocket: ['space1', [585, 690]], dish: ['space1', [900, 990]] };
const thing = (c, name, x, base, scale = 1, o = {}) => cut(c, ...THING[name], x, base, scale, o);

const floor = (c, y, x = -10, w = W + 20) => U.platform(c, x, y, w, H - y + 4, { open: true });
const ledge = (c, x, y, w, d = 16) => U.platform(c, x, y, w, d);
// A place with the air, the offset and the tone of each layer set by hand. tone(k) gives options for strip().
function place(c, name, o = {}) {
  const { line = 228, cam = 0, sun = true, seed = 3, air = 1, ground = true, scale: size, tone = () => ({}) } = o, it = art.scenes[name];
  U.world(c, 0, 0, W, H, { theme: name, line, seed, sun, layers: false, ground: false });
  const scale = size || (it.fill ? Math.max(0.55, Math.ceil(line / 21) / 10) : 1);
  it.layers.forEach(([n, speed, mist, top, low], k) => layer(c, n, { x: cam * speed * 2, base: line, scale, mist, top: top * air, low: low * air, ...tone(k) }));
  if (ground) floor(c, line);
}
// The same place as the demos paint it: with moonlight, and with walls that lamps light up.
const room = (c, name, o = {}) => U.world(c, 0, 0, W, H, { theme: name, line: 228, camera: 0, seed: 3, ground: true, ...o });

// ---------- figures ----------
const hero = (c, x, y, h = 54, o = {}) => U.hero(c, x, y, { h, color: '#7fd0e8', ...o });
const beast = (c, x, y, h = 130, o = {}) => U.hero(c, x, y, { h, kind: 'brute', color: '#8d7ad6', face: -1, ...o });
const prop = (c, name, x, y, h, o) => U.prop(c, name, x, y, h, o);
const torch = (c, x, y, s = 1) => U.torch(c, x, y, 0.35, s);
// A dark soft patch where something meets the ground.
const contact = (c, x, y, w, a = 0.55, h = 5) => { c.save(); c.filter = `blur(${1.6 * S}px)`; c.fillStyle = `rgba(10,10,24,${a})`; c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 7); c.fill(); c.restore(); };
// The shadow of whatever draw() paints with its feet at (x, y). It leans dx and lies down by len for each unit of height.
function cast(c, draw, x, y, dx, len, col = 'rgba(20,16,40,.5)', blur = 1) {
  const s = sheet(); draw(s); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#000'; s.fillRect(0, 0, W, H);
  s.globalCompositeOperation = 'source-in'; s.fillStyle = col; s.fillRect(0, 0, W, H);
  c.save(); c.translate(x, y); c.transform(1, 0, -dx, len, 0, 0); c.translate(-x, -y); if (blur) c.filter = `blur(${blur * S}px)`; c.drawImage(s.canvas, 0, 0, W, H); c.restore();
}
// Paints a thing on its own sheet first, so that light can be added on the thing alone.
function lit(c, draw, light, o) { const s = sheet(); draw(s); s.globalCompositeOperation = (o && o.op) || 'source-atop'; light(s); lay(c, s, o && { alpha: o.alpha }); }

// ---------- changes to the whole picture ----------
// fn(L, a, b, x, y) in OKLab, returns [L, a, b]. x and y are picture units.
const LIN = Float64Array.from({ length: 256 }, (_, i) => K.toLinear(i / 255));
function grade(c, fn) {
  const im = c.getImageData(0, 0, c.canvas.width, c.canvas.height), d = im.data, w = im.width;
  for (let i = 0; i < d.length; i += 4) {
    const r = LIN[d[i]], g = LIN[d[i + 1]], b = LIN[d[i + 2]];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const p = i / 4, o = fn(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, (p % w) / S, Math.floor(p / w) / S);
    const L = clamp(o[0], 0, 1), A = o[1], B = o[2], q = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, t = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, u = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    d[i] = K.toGamma(clamp(4.0767416621 * q - 3.3077115913 * t + 0.2309699292 * u, 0, 1)) * 255;
    d[i + 1] = K.toGamma(clamp(-1.2684380046 * q + 2.6097574011 * t - 0.3413193965 * u, 0, 1)) * 255;
    d[i + 2] = K.toGamma(clamp(-0.0041960863 * q - 0.7034186147 * t + 1.707614701 * u, 0, 1)) * 255;
  }
  c.putImageData(im, 0, 0);
}
const squeeze = (c, k, mid = 0.5) => grade(c, (L, a, b) => [mid + (L - mid) * k, a, b]);
const chroma = (c, k) => grade(c, (L, a, b) => [L, a * k, b * k]);
const vec = (C, h) => [C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)];
const soften = (c, px) => { const s = surface(), x = s.getContext('2d'); x.filter = `blur(${px * S}px)`; x.drawImage(c.canvas, 0, 0); c.drawImage(s, 0, 0, W, H); };
const near = (x, y, cx, cy, r) => { const d = Math.hypot(x - cx, y - cy) / r; return d >= 1 ? 0 : (1 - d * d) ** 2; };
const darkEdges = (c, a = 0.5, x = W / 2, y = H / 2) => { const g = c.createRadialGradient(x, y, 90, x, y, 320); g.addColorStop(0, 'rgba(8,8,20,0)'); g.addColorStop(1, `rgba(8,8,20,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H); };

// ---------- the list ----------
// PAIRS[id] = [wrong, fixed]. ROWS[id] = pictures that follow each other.
const PAIRS = {}, ROWS = {};
const pair = (id, fn) => { PAIRS[id] = [(c) => fn(c, false), (c) => fn(c, true)]; };
const rows = (id, n, fn) => { ROWS[id] = Array.from({ length: n }, (_, k) => (c) => fn(c, k)); };
function paint(fn) {
  const c = sheet();
  // A lamp lights the wall behind it only from the third time the same place is painted.
  for (let k = 0; k < 4; k++) { c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, W, H); c.save(); fn(c); c.restore(); }
  return c.canvas;
}
