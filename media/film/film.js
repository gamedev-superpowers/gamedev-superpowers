// Two films from the same scenes: the loop at the top of the README, and the longer showcase with sound.
// Every game scene is a demo of the site running live. Times are seconds, sizes are for a picture 1080 px high.
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const mixed = (a, b, u) => a + (b - a) * u;
const CURVES = {
  inOut: (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
  out: (u) => 1 - (1 - u) ** 3.2,
  whip: (u) => (u < 0.4 ? 0.4 * (u / 0.4) ** 3 : 1 - 0.6 * ((1 - u) / 0.6) ** 3.4),
};
const ease = (t, from, to, curve = 'inOut') => CURVES[curve](clamp((t - from) / (to - from)));
const INK = { text: '#f2f0e8', muted: '#9aa19d', signal: '#c4f042', bad: '#ff7a8a', void: '#08090b', card: '#121417', line: '#2c3134' };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Each complaint is seen first, then its technique. panel = which half of the demo, crop = [left, top, width] in demo px.
// from = demo time when that side appears.
const SHOTS = {
  weather: { slug: 'weather-effects', quote: 'It rains indoors.', name: 'Weather effects', whole: true, crop: [48, 46, 512], from: [0.7, 1.7] },
  tell: { slug: 'telegraphing', quote: 'That hit came from nowhere.', name: 'Telegraphing', crop: [8, 40, 226], from: [0.35, 1.5] },
  weight: { slug: 'hit-stop', quote: 'My hits have no weight.', name: 'Hit-stop', crop: [142, 28, 212], from: [0.3, 0.3] },
  drop: { slug: 'ragdolls', quote: 'The body just drops.', name: 'Ragdolls', low: true, crop: (s, i, wide) => [Math.min(640 - wide, Math.max(20, s.figs[i].b.x[0] - wide * 0.45)), 30, wide], wide: 290, from: [0.66, 0.9] },
  knock: { slug: 'physical-hit-reactions', quote: 'One punch ruins the walk.', name: 'Hit reactions', crop: (s, i, wide) => [s.clip.x - wide * 0.56, 36, wide], wide: 300, from: [1.7, 1.7] },
  fold: { slug: 'active-ragdolls', quote: 'My fighter folds like a towel.', name: 'Active ragdolls', crop: [180, 36, 300], from: [0.75, 0.75] },
  flat: { slug: 'parallax-layers', quote: 'The background looks flat.', name: 'Parallax', crop: [90, 30, 234], from: [1, 1] },
  sword: { slug: 'hdr-bloom', quote: 'The magic sword is not magic.', name: 'HDR bloom', crop: [8, 40, 300], from: [2.2, 2.2] },
};
const JUMP = { slug: 'coyote-time', quote: 'I pressed jump!', name: 'Coyote time', from: 0.72, slow: [1.36, 1.56], fail: 1.76, back: 1.0, end: 2.45 };

class Film {
  constructor({ kind, mark }) {
    this.loop = kind === 'readme';
    Object.assign(this, this.loop ? { W: 1280, H: 800, fps: 30 } : { W: 1920, H: 1080, fps: 60 });
    this.kind = kind; this.mark = mark; this.k = this.H / 1080;
    this.out = canvas(this.W, this.H); this.pen = this.out.getContext('2d');
    this.a = canvas(this.W, this.H); this.b = canvas(this.W, this.H);
    this.events = []; // what the sound track needs to know
    this.parts = [];
    this.loop ? this.readme() : this.showcase();
    this.duration = this.parts.at(-1).end;
    this.frames = Math.round(this.duration * this.fps);
    this.shots = {};
  }

  // ---------- Timelines ----------
  add(length, draw, name, extra = {}) {
    const start = this.parts.at(-1)?.end ?? 0;
    this.parts.push({ start, end: start + length, draw, name, ...extra });
    return start;
  }
  sound(t, kind, more = {}) { this.events.push({ t: +t.toFixed(3), kind, ...more }); }

  readme() {
    this.add(2.1, (pen, t) => this.poster(pen, t), 'poster');
    this.jump(0.1);
    for (const key of ['weather', 'knock', 'drop', 'sword']) this.shot(key, 0.85, 0.95);
    this.add(2.6, (pen, t) => this.wall(pen, t), 'wall', { cut: 'none' });
    // The last part flies back into the first frame.
    this.add(0.9, (pen, t) => this.poster(pen, t - 0.9), 'poster');
  }

  // 120 beats a minute: every cut and every wipe lands on one.
  showcase() {
    this.jump(0);
    this.add(3, (pen, t) => this.title(pen, t), 'title');
    this.sound(this.parts.at(-1).start, 'title');
    for (const key of ['weather', 'tell', 'weight', 'drop', 'knock', 'fold', 'flat', 'sword']) this.shot(key, 1, 1);
    this.sound(this.parts.at(-1).end, 'wall');
    this.add(6, (pen, t) => this.wall(pen, t), 'wall', { cut: 'none' });
    this.agentAt = this.add(10, (pen, t) => this.agent(pen, t), 'agent');
    for (let i = 0; i < 21; i++) this.sound(this.agentAt + 0.75 + i * 0.05, 'key');
    [2.25, 2.75, 3, 3.25, 3.5, 3.75].forEach((s) => this.sound(this.agentAt + s, 'tick'));
    [4.5, 4.75].forEach((s) => this.sound(this.agentAt + s, 'key'));
    this.sound(this.agentAt + 5.5, 'fixed');
    const end = this.add(6, (pen, t) => this.poster(pen, t, true), 'end');
    this.sound(end, 'end');
  }

  // Missing the jump, rewinding, and making it. Demo time runs along a list of [film time, demo time].
  jump(lead) {
    const keys = [[0, JUMP.from]];
    let t = lead;
    keys.push([t, JUMP.from]);
    const to = (demo, speed) => keys.push([t += Math.abs(demo - keys.at(-1)[1]) / speed, demo]);
    to(JUMP.slow[0], 1); to(JUMP.slow[1], 0.36); to(JUMP.fail, 0.85); keys.push([t += 0.3, JUMP.fail]);
    const rewind = t; to(JUMP.back, 1.7); const again = t;
    to(JUMP.slow[0], 1); to(JUMP.slow[1], 0.34); const leap = t; to(JUMP.end, 0.95);
    const length = this.loop ? t : Math.round(t * 2) / 2 + 0.5, start = this.add(length, (pen, now) => this.replay(pen, now), 'jump');
    this.replayKeys = keys; Object.assign(this.at = {}, { rewind, again, leap });
    this.sound(start + rewind - 0.62, 'miss'); this.sound(start + rewind, 'rewind', { length: again - rewind }); this.sound(start + leap - 0.25, 'jump'); this.sound(start + leap + 0.1, 'fixed');
  }

  shot(key, before, after) {
    const start = this.add(before + after, (pen, t) => this.compare(pen, key, t, before, before + after), key);
    this.sound(start, 'cut'); this.sound(start + before, 'wipe');
  }

  // ---------- One frame ----------
  render(frame) {
    const t = (frame + 0.5) / this.fps, i = this.parts.findIndex((part) => t < part.end), part = this.parts[i], pen = this.pen;
    const next = this.parts[i + 1], before = this.parts[i - 1], WHIP = 0.16;
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalAlpha = 1;
    // A whip pan is half in the scene that leaves and half in the one that arrives.
    const leaving = next && next.cut !== 'none' && t > part.end - WHIP, arriving = before && part.cut !== 'none' && t < part.start + WHIP;
    if (!leaving && !arriving) part.draw(pen, t - part.start);
    else {
      const [one, two] = leaving ? [part, next] : [before, part], middle = one.end;
      one.draw(this.a.getContext('2d'), Math.min(t, middle - 0.01) - one.start);
      two.draw(this.b.getContext('2d'), Math.max(0, t - middle));
      const steps = 14;
      for (let k = 0; k < steps; k++) {
        const u = ease(t + (k / steps) * 0.55 / this.fps, middle - WHIP, middle + WHIP, 'whip');
        pen.globalAlpha = 1 / (k + 1);
        pen.drawImage(this.a, -u * this.W, 0); pen.drawImage(this.b, (1 - u) * this.W, 0);
      }
      pen.globalAlpha = 1;
    }
    return this.out;
  }

  // ---------- Demos ----------
  take(name, slug, side, options = {}) {
    const key = `${name}:${side}`;
    return (this.shots[key] ||= { take: new Take(slug, { seed: 5, ...options }) });
  }

  // Draw one side of a demo over the whole picture. The scene is drawn a few times first, so the lamps have warmed up.
  view(pen, entry, panel, crop, state) {
    const [x, y, w] = crop, region = { side: panel, x, y, w, h: w * this.H / this.W };
    if (!entry.warm) { for (let i = 0; i < 3; i++) entry.take.draw(pen, region, 0, 0, this.W, this.H, state); entry.warm = true; }
    entry.take.draw(pen, region, 0, 0, this.W, this.H, state);
  }

  replayTime(t) {
    const keys = this.replayKeys;
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, from] = keys[i - 1], [b, to] = keys[i]; return b > a ? mixed(from, to, (t - a) / (b - a)) : to; }
    return keys.at(-1)[1] + t - keys.at(-1)[0];
  }

  replay(pen, t) {
    const at = this.at, time = this.replayTime(t), seam = mixed(-0.2, 1.2, ease(t, at.rewind + 0.03, at.again - 0.03));
    // Every step is kept, so that the film can run it slowly and backwards.
    const states = this.jumpStates ||= [0, 1].map((side) => { const { take } = this.take('jump', JUMP.slug, side), list = []; for (let i = 0; i <= 5 * 240; i++) list.push(structuredClone(take.to(i / 240, 1 / 240).state)); return list; });
    const show = (side, on) => { const state = states[side][Math.min(states[side].length - 1, Math.round(time * 240))], lead = states[1][Math.round(time * 240)] || state; this.view(on, this.shots[`jump:${side}`], side, [lead.r[1].x - (this.loop ? 80 : 98), 129 - (this.loop ? 180 : 214) * this.H / this.W, this.loop ? 180 : 214], state); };
    this.wipe(pen, seam, (on) => show(0, on), (on) => show(1, on));
    const tape = Math.min(ease(t, at.rewind, at.rewind + 0.06), 1 - ease(t, at.again - 0.06, at.again + 0.03));
    if (tape > 0) this.tape(pen, t, tape);
    this.words(pen, { quote: JUMP.quote, name: JUMP.name, seam, show: ease(t, at.rewind - 0.75, at.rewind - 0.6, 'out'), named: ease(t, at.leap - 0.1, at.leap + 0.1, 'out') });
  }

  tape(pen, t, amount) {
    const { W, H, k } = this;
    for (let i = 0; i < 9; i++) {
      const y = ((U.hash(i, 3) + t * (1.4 + U.hash(i, 4))) % 1) * H, h = (6 + U.hash(i, 5) * 40) * k, shift = (U.hash(i, Math.floor(t * 30)) - 0.5) * 90 * k * amount;
      pen.drawImage(this.out === pen.canvas ? this.out : pen.canvas, 0, y, W, h, shift, y, W, h);
    }
    pen.fillStyle = `rgb(255 255 255 / ${0.07 * amount})`;
    for (let y = (t * 900) % (8 * k); y < H; y += 8 * k) pen.fillRect(0, y, W, 2 * k);
    pen.fillStyle = INK.text; pen.globalAlpha = amount;
    for (const x of [0, 44]) { pen.beginPath(); pen.moveTo(W - (110 - x) * k, H - 90 * k); pen.lineTo(W - (150 - x) * k, H - 118 * k); pen.lineTo(W - (110 - x) * k, H - 146 * k); pen.fill(); }
    pen.globalAlpha = 1;
  }

  compare(pen, key, t, turn, length) {
    const shot = SHOTS[key], seam = mixed(-0.2, 1.2, ease(t, turn - 0.1, turn + 0.2));
    if (shot.whole) {
      // This demo has its own line between wrong and right, so the film drags that one across.
      const entry = this.take(key, shot.slug, 0), { take } = entry;
      Object.assign(take.input.mouse, { down: true, inside: true, x: mixed(620, 18, ease(t, turn - 0.1, turn + 0.3)), y: 200 });
      take.input.auto = false;
      take.to(shot.from[0] + t);
      this.view(pen, entry, null, shot.crop);
      this.words(pen, { quote: shot.quote, name: shot.name, low: shot.low, seam: ease(t, turn - 0.05, turn + 0.05) * 3 - 1, show: ease(t, 0.02, 0.16, 'out'), named: ease(t, turn, turn + 0.16, 'out') });
      return;
    }
    const side = (i) => (on) => {
      const entry = this.take(key, shot.slug, i), time = shot.from[i] + (i ? Math.max(0, t - turn + 0.1) : t);
      entry.take.to(time);
      this.view(on, entry, i, typeof shot.crop === 'function' ? shot.crop(entry.take.state, i, shot.wide) : shot.crop);
    };
    this.wipe(pen, seam, side(0), side(1));
    this.words(pen, { quote: shot.quote, name: shot.name, low: shot.low, seam, show: ease(t, 0.02, 0.16, 'out'), named: 1 });
  }

  // A leaning blade of light crosses the picture and leaves the right version behind it.
  edge(seam, y) { return this.W * (seam + (0.5 - y / this.H) * 0.16); }
  half(pen, seam, left) {
    pen.beginPath(); pen.moveTo(this.edge(seam, 0), 0); pen.lineTo(this.edge(seam, this.H), this.H);
    pen.lineTo(left ? -this.W : this.W * 2, this.H); pen.lineTo(left ? -this.W : this.W * 2, 0); pen.closePath(); pen.clip();
  }
  wipe(pen, seam, before, after) {
    if (seam < 1.15) before(pen);
    if (seam <= -0.15) return;
    pen.save(); if (seam < 1.15) this.half(pen, seam, true); after(pen); pen.restore();
    if (seam >= 1.15) return;
    pen.save(); pen.globalCompositeOperation = 'lighter';
    for (const [width, alpha] of [[260, 0.1], [90, 0.22], [26, 0.5], [7, 1]]) {
      pen.strokeStyle = INK.signal; pen.globalAlpha = alpha; pen.lineWidth = width * this.k;
      pen.beginPath(); pen.moveTo(this.edge(seam, -40), -40); pen.lineTo(this.edge(seam, this.H + 40), this.H + 40); pen.stroke();
    }
    pen.restore();
  }

  // ---------- Words ----------
  write(pen, text, x, y, { size, face = 'sans', weight = 500, italic = false, color = INK.text, align = 'left', spacing = 0 }) {
    // Restored at the end, or the demos would write their own labels with this spacing.
    pen.save();
    const family = { sans: '"Host Grotesk Variable"', serif: '"Source Serif 4 Variable"', mono: '"JetBrains Mono Variable"' }[face];
    pen.font = `${italic ? 'italic ' : ''}${weight} ${size * this.k}px ${family}`;
    pen.letterSpacing = `${spacing * size * this.k}px`;
    pen.textAlign = align; pen.textBaseline = 'alphabetic'; pen.fillStyle = color;
    pen.fillText(text, x * this.k, y * this.k);
    const wide = pen.measureText(text).width / this.k;
    pen.restore();
    return wide;
  }

  // The complaint on the wrong side of the blade, the name of the technique on the right side.
  fitted(pen, text, x, y, style) {
    const room = this.W / this.k - x * 2, wide = this.write(pen, text, -9999, 0, style);
    this.write(pen, text, x, y, wide > room ? { ...style, size: style.size * room / wide } : style);
  }

  words(pen, { quote, name, low, seam, show, named }) {
    const { W, H, k } = this, deep = 400 * k, top = low ? 780 : 0;
    const shade = pen.createLinearGradient(0, low ? H : 0, 0, low ? H - deep : deep);
    shade.addColorStop(0, 'rgb(4 5 8 / 84%)'); shade.addColorStop(0.5, 'rgb(4 5 8 / 52%)'); shade.addColorStop(1, 'rgb(4 5 8 / 0%)');
    pen.save(); pen.globalAlpha = Math.max(show, seam > 0 ? 1 : 0); pen.fillStyle = shade; pen.fillRect(0, low ? H - deep : 0, W, deep); pen.restore();
    const big = this.loop ? 1.16 : 1;
    pen.save(); this.half(pen, seam, false); pen.globalAlpha = show;
    this.fitted(pen, `\u201c${quote}\u201d`, 84, top + 170 + (1 - show) * 26, { size: 104 * big, face: 'serif', weight: 460, italic: true, spacing: -0.02 });
    pen.restore();
    pen.save(); this.half(pen, seam, true); pen.globalAlpha = named;
    this.fitted(pen, name, 80, top + 184 + (1 - named) * 26, { size: 132 * big, face: 'serif', weight: 660, spacing: -0.04, color: INK.signal });
    pen.restore();
  }

  // ---------- The flying robot ----------
  flight(pen, t, { x = 0.7, y = 0.5, size = 1.55, moon = true } = {}) {
    const { Ragdoll: Robot } = Demo, tall = 360, wide = tall * this.W / this.H, scale = this.H / tall, speed = 150;
    pen.save(); pen.scale(scale, scale);
    const scene = () => U.world(pen, 0, 0, wide, tall, { theme: 'night', line: 354, camera: (t + 20) * speed, seed: 4, sun: moon });
    scene();
    // One strip of trees right in front of the camera, out of focus because it is so close.
    const strip = U.scenery('night', 2, 640), near = 1500, off = ((t + 20) * speed * 2.4) % near;
    pen.save(); pen.filter = `brightness(.42) blur(${5 * this.k}px)`;
    for (let left = -off; left < wide; left += near) pen.drawImage(strip, left, tall - 330, near, near * 420 / 1280);
    pen.restore();
    const flyer = this.flyer ||= { time: -1.5, pose: Robot.blankPose(), th: new Float64Array(11), cape: null };
    const pose = (now) => { const lean = Robot.poseFly(now * 0.42, flyer.th); flyer.th.set([0, -0.16, -1.02 + 0.05 * Math.sin(now * 1.7), 0.35, -0.2, -2.62 + 0.04 * Math.sin(now * 2.6), -0.08]); Robot.fk(0, Math.sin(now * 2.2) * 5, -0.2 + lean + 0.045 * Math.sin(now * 1.4), flyer.th, flyer.pose); };
    if (!flyer.cape || flyer.time > t + 0.02) { flyer.time = -2.4; pose(flyer.time); flyer.cape = Robot.newCape(flyer.pose, 300, -40); }
    while (flyer.time < t) {
      flyer.time += Robot.STEP; pose(flyer.time);
      Robot.capeStep(flyer.cape, flyer.pose, flyer.time);
      flyer.cape.forEach((node, k) => { if (k > 1) { node.px += 1.5; node.py += 0.2 + 0.3 * Math.sin(flyer.time * 11 - k * 0.5); } });
    }
    pen.fillStyle = 'rgb(214 232 255)';
    for (let i = 0; i < 26; i++) {
      const fast = 500 + U.hash(i, 1) * 900, px = wide * 1.2 - ((t + 9) * fast + U.hash(i, 2) * 2000) % (wide * 1.5), py = U.hash(i, 3) * tall * 0.9;
      pen.globalAlpha = 0.05 + 0.16 * U.hash(i, 4); pen.fillRect(px, py, 18 + fast * 0.05, 1);
    }
    pen.globalAlpha = 1;
    pen.translate(wide * x, tall * y); pen.scale(size, size);
    Robot.draw(pen, flyer.pose, { color: '#ff6f5e', cape: flyer.cape });
    pen.restore();
  }

  logo(pen, x, y, size) {
    pen.drawImage(this.mark, x * this.k, y * this.k, size * this.k, size * this.k);
    this.write(pen, 'GameDev Superpowers', x + size * 1.2, y + size * 0.7, { size: size * 0.6, weight: 650, spacing: -0.02 });
  }

  poster(pen, t, end = false) {
    const wide = this.W / this.k;
    this.flight(pen, t, { x: end ? 0.73 : 0.75, y: 0.5, size: end ? 1.9 : 1.75 });
    const shade = pen.createLinearGradient(0, 0, this.W * 0.62, 0);
    shade.addColorStop(0, 'rgb(4 6 12 / 82%)'); shade.addColorStop(0.6, 'rgb(4 6 12 / 46%)'); shade.addColorStop(1, 'rgb(4 6 12 / 0%)');
    pen.fillStyle = shade; pen.fillRect(0, 0, this.W, this.H);
    const line = (i, draw) => { const u = end ? ease(t, 0.25 + i * 0.5, 0.7 + i * 0.5, 'out') : 1; pen.save(); pen.globalAlpha = u; pen.translate(0, (1 - u) * 34 * this.k); draw(); pen.restore(); };
    const size = this.loop ? 168 : 176, big = { size, face: 'serif', weight: 640, spacing: -0.045 };
    line(0, () => this.logo(pen, 92, 92, 84));
    line(1, () => { this.write(pen, 'How games', 86, 400, big); this.write(pen, 'actually', 86, 400 + size * 0.94, { ...big, weight: 420, italic: true, color: INK.signal }); this.write(pen, 'work.', 86, 400 + size * 1.88, big); });
    line(2, () => {
      const y = this.loop ? 858 : 880;
      if (end) this.write(pen, 'gamedevsuperpowers.com', 92, y, { size: 58, weight: 640, spacing: -0.02 });
      else this.write(pen, 'Playable lessons for you.', 92, y, { size: 50, weight: 560 });
      this.write(pen, end ? 'Free and open source. For you and your coding agent.' : 'A plugin for your coding agent.', 92, y + 66, { size: end ? 40 : 50, weight: 500, color: end ? INK.muted : INK.text });
      if (!end) this.write(pen, 'Free and open source.', 92, y + 132, { size: 50, weight: 500, color: INK.signal });
    });
  }

  // ---------- The title ----------
  title(pen, t) {
    const entry = this.take('title', 'parallax-layers', 1);
    entry.take.to(1 + t);
    this.view(pen, entry, 1, [40, 30, 252]);
    pen.fillStyle = 'rgb(4 6 10 / 46%)'; pen.fillRect(0, 0, this.W, this.H);
    const words = [['Every', 0], ['problem', 0.25], ['has', 0.5], ['a name.', 0.75]], y = 330, style = { size: 146, face: 'serif', weight: 640, spacing: -0.045 };
    let x = 0;
    const widths = words.map(([word]) => this.write(pen, word, -9999, 0, style)), gap = 36, whole = widths.reduce((a, b) => a + b, 0) + gap * 3;
    x = (1920 - whole) / 2;
    words.forEach(([word, at], i) => {
      const u = ease(t, 0.1 + at, 0.42 + at, 'out');
      pen.save(); pen.globalAlpha = u;
      this.write(pen, word, x, y + (1 - u) * 60, i === 3 ? { ...style, italic: true, weight: 430, color: INK.signal } : style);
      pen.restore();
      x += widths[i] + gap;
    });
  }

  // ---------- The wall ----------
  wall(pen, t) {
    const { W, H, k } = this, length = this.parts.find((part) => part.name === 'wall'), last = { key: 'sword', crop: SHOTS.sword.crop }; // the scene right before
    if (!this.tiles) {
      const all = Object.keys(Demo.defs), columns = this.loop ? 20 : 22, rows = Math.ceil(all.length / columns), first = ['physical-hit-reactions', 'weather-effects', 'coyote-time', 'ragdolls', 'flow-and-difficulty', 'telegraphing', 'color-grading', 'quaternions', 'foveated-rendering', 'parallax-layers', 'toon-shading', 'mode-7', 'procedural-animation', 'foliage-wind', 'cloth-simulation', 'active-ragdolls', 'camera-look-ahead', 'jump-arcs-from-height-and-time', 'hitbox-hurtbox', 'screen-shake', 'tone-mapping', 'client-prediction', 'spacewar-gravity', 'asset-pipeline'];
      const home = [Math.floor(columns / 2), Math.floor(rows / 2)], rest = all.filter((slug) => !first.includes(slug) && slug !== SHOTS[last.key].slug), pick = U.rng(11);
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(pick() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const cells = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) cells.push([c, r, Math.hypot((c - home[0]) * W / H, r - home[1])]);
      cells.sort((a, b) => a[2] - b[2]);
      const queue = [SHOTS[last.key].slug, ...first, ...rest], w = this.loop ? 256 : 384, h = Math.round(w * H / W);
      this.tiles = cells.slice(0, queue.length).map(([c, r], i) => ({ slug: queue[i], x: c - home[0], y: r - home[1], canvas: canvas(w, h), i }));
      this.grid = { columns, rows };
    }
    const seconds = length.end - length.start, u = ease(t, 0, this.loop ? 1.7 : 2.4), gap = 0.05;
    // One tile fills the picture at first. At the end the whole wall is in view.
    const zoom = (1 / 8.4) ** u * (1 + 0.05 * (1 - t / seconds) * u), turn = -0.07 * Math.sin(Math.PI * Math.min(1, u * 0.62));
    pen.fillStyle = INK.void; pen.fillRect(0, 0, W, H);
    pen.save(); pen.translate(W / 2, H / 2); pen.rotate(turn); pen.scale(zoom, zoom); pen.translate((0.35 * u + t * 0.06 * u) * -W, -0.4 * u * H);
    const frame = Math.round(t * this.fps), reach = 0.75 / zoom + 1;
    for (const tile of this.tiles) {
      const x = tile.x * (1 + gap), y = tile.y * (1 + gap);
      if (Math.abs(x - 0.4 * u) > reach || Math.abs(y - 0.4 * u) > reach) continue;
      if (tile.i === 0) {
        const entry = this.take(last.key, tile.slug, 1);
        entry.take.to(entry.take.time + 1 / this.fps);
        this.view(this.b.getContext('2d'), entry, 1, last.crop);
        tile.picture = this.b;
      } else if (!tile.drawn || (frame + tile.i) % 2 === 0) {
        tile.take ||= new Take(tile.slug, { seed: tile.i + 1 });
        tile.take.to(2.4 + (tile.i % 5) * 0.3 + t);
        const high = tile.take.def.h || 300, w = Math.min(640, high * W / H), h = w * H / W;
        tile.take.draw(tile.canvas.getContext('2d'), { x: (640 - w) / 2, y: (high - h) / 2, w, h }, 0, 0, tile.canvas.width, tile.canvas.height);
        tile.drawn = true; tile.picture = tile.canvas;
      }
      pen.save(); pen.translate(x * W, y * H);
      pen.beginPath(); pen.roundRect(-W / 2, -H / 2, W, H, W * 0.035 * Math.min(1, u * 5)); pen.clip();
      pen.drawImage(tile.picture, -W / 2, -H / 2, W, H);
      pen.restore();
    }
    pen.restore();
    const say = ease(t, this.loop ? 0.7 : 1.5, this.loop ? 1.2 : 2, 'out');
    if (say <= 0) return;
    const shade = pen.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6);
    shade.addColorStop(0, 'rgb(4 5 8 / 84%)'); shade.addColorStop(0.5, 'rgb(4 5 8 / 58%)'); shade.addColorStop(1, 'rgb(4 5 8 / 0%)');
    pen.save(); pen.globalAlpha = say; pen.fillStyle = shade; pen.fillRect(0, 0, W, H);
    const wide = W / k;
    this.write(pen, 'Free and open source.', wide / 2, 540, { size: this.loop ? 150 : 176, face: 'serif', weight: 650, spacing: -0.045, align: 'center', color: INK.signal });
    pen.globalAlpha = ease(t, this.loop ? 1 : 2.5, this.loop ? 1.4 : 3, 'out');
    this.write(pen, 'Every lesson is a demo you can play.', wide / 2, 650, { size: this.loop ? 62 : 64, weight: 560, align: 'center' });
    pen.restore();
  }

  // ---------- The agent ----------
  agent(pen, t) {
    const { W, H, k } = this, FIX = 5.5;
    pen.fillStyle = INK.void; pen.fillRect(0, 0, W, H);
    const haze = pen.createRadialGradient(W * 0.72, H * 0.55, 0, W * 0.72, H * 0.55, W * 0.6);
    haze.addColorStop(0, t > FIX ? 'rgb(40 58 22 / 70%)' : 'rgb(48 28 40 / 70%)'); haze.addColorStop(1, 'rgb(8 9 11 / 0%)');
    pen.fillStyle = haze; pen.fillRect(0, 0, W, H);
    const fade = (from, long = 0.3) => ease(t, from, from + long, 'out');
    this.write(pen, 'Your coding agent', 92, 172, { size: 104, face: 'serif', weight: 640, spacing: -0.04 });
    const half = this.write(pen, 'learns the same craft.', 92, 282, { size: 104, face: 'serif', weight: 430, italic: true, spacing: -0.03, color: INK.signal });

    // The game, before and after the change.
    const entry = this.take('agent', 'jump-arcs-from-height-and-time', null, { params: { t: 0.72, fall: 1, h: 3.5 } }), { take } = entry;
    if (t >= FIX) Object.assign(take.params, { t: 0.34, fall: 2 });
    take.to(0.4 + t);
    const x = 860 * k, y = 376 * k, w = 968 * k, h = w * 0.54;
    pen.save(); pen.beginPath(); pen.roundRect(x, y, w, h, 26 * k); pen.clip();
    // The camera follows the robot, a little late.
    const goal = Math.min(210, Math.max(30, take.state.b.x - 200));
    entry.eye = entry.eye == null ? goal : mixed(entry.eye, goal, 1 - Math.exp(-4 / this.fps));
    take.draw(pen, { x: entry.eye, y: 106, w: 400, h: 400 * h / w }, x, y, w, h); pen.restore();
    pen.strokeStyle = t > FIX ? INK.signal : INK.line; pen.lineWidth = 3 * k; pen.beginPath(); pen.roundRect(x, y, w, h, 26 * k); pen.stroke();
    const flash = Math.exp(-Math.max(0, t - FIX) * 5) * (t > FIX ? 1 : 0);
    if (flash > 0.01) { pen.save(); pen.globalAlpha = flash * 0.5; pen.fillStyle = INK.signal; pen.beginPath(); pen.roundRect(x, y, w, h, 26 * k); pen.fill(); pen.restore(); }
    this.write(pen, t > FIX ? 'after' : 'before', 1828, 358, { size: 34, face: 'mono', align: 'right', color: t > FIX ? INK.signal : INK.muted });

    // The conversation.
    const say = 'the jump feels floaty', typed = Math.floor(clamp((t - 0.7) / 1.05) * say.length);
    pen.save(); pen.globalAlpha = fade(0.3);
    pen.fillStyle = INK.card; pen.strokeStyle = INK.line; pen.lineWidth = 2 * k;
    pen.beginPath(); pen.roundRect(92 * k, 376 * k, 708 * k, 104 * k, 24 * k); pen.fill(); pen.stroke();
    this.write(pen, '\u203a', 124, 444, { size: 46, face: 'mono', color: INK.signal });
    const end = this.write(pen, say.slice(0, typed), 168, 443, { size: 42, face: 'mono' });
    if (t < 2 && Math.floor(t * 4) % 2 === 0) { pen.fillStyle = INK.signal; pen.fillRect((172 + end) * k, 406 * k, 4 * k, 46 * k); }
    pen.restore();
    const row = (from, text, y0, style = {}) => { pen.save(); pen.globalAlpha = fade(from, 0.2); this.write(pen, text, 124, y0, { size: 36, ...style }); pen.restore(); };
    row(2.25, 'Before it edits, it checks every cause:', 548, { color: INK.muted });
    ['Time to the top of the jump', 'Speed of the fall', 'Short hop on early release', 'Late and early presses'].forEach((text, i) => {
      const from = 2.75 + i * 0.25, y0 = 612 + i * 56;
      row(from, text, y0, { size: 40, weight: 560 });
      pen.save(); pen.globalAlpha = fade(from, 0.15); pen.strokeStyle = INK.signal; pen.lineWidth = 6 * k; pen.lineCap = 'round'; pen.lineJoin = 'round';
      pen.beginPath(); pen.moveTo(742 * k, (y0 - 14) * k); pen.lineTo(752 * k, (y0 - 3) * k); pen.lineTo(772 * k, (y0 - 28) * k); pen.stroke(); pen.restore();
    });
    [['time_to_apex', '0.72', '0.34'], ['fall_gravity', '1.0', '2.0']].forEach(([name, was, now], i) => {
      const y0 = 874 + i * 56, a = fade(4.5 + i * 0.25, 0.2);
      pen.save(); pen.globalAlpha = a;
      const at = 124 + this.write(pen, name, 124, y0, { size: 38, face: 'mono', color: INK.muted }) + 34, wide = this.write(pen, was, at, y0, { size: 38, face: 'mono', color: INK.bad });
      this.write(pen, '\u2192', at + wide + 22, y0, { size: 38, face: 'mono', color: INK.muted });
      this.write(pen, now, at + wide + 76, y0, { size: 38, face: 'mono', weight: 700, color: INK.signal });
      pen.restore();
    });
  }
}
const { U } = Demo;
