// needs: glow
// Crash reporting, on a computer small enough to see all of it. A duck pond is compiled into 1,024 words of memory, and each
// word is a key on the board. The game really crashes: from its own bugs, or because you flipped a bit. The report is read
// out of what is left in memory, and three builds of the game bring three tables of names. Only one fits.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, H = 716, SIDE = 32, WORDS = SIDE * SIDE, CODE = 32, DATA = 704, LOW = 800;
  const hex4 = (n) => (n & 0xffff).toString(16).padStart(4, '0');
  const short = (n) => (n << 16) >> 16;

  // ---------------------------------------------------------------- the game, in a small language
  const PARTS = {
    main: 'fn main() {\n  hatch(5);\n  while (1) {\n    play_frame();\n    wait();\n  }\n}',
    hatch: 'fn hatch(n) {\n  var d = flock;\n  var i = 0;\n  first = d;\n  while (i < n) {\n    d[0] = 200 + i * 90;\n    d[1] = 330;\n    d[4] = duck;\n    d[6] = 6;\n    d[5] = d + 8;\n    d = d + 8;\n    i = i + 1;\n  }\n  d = d - 8;\n  d[5] = 0;\n}',
    play_frame: 'fn play_frame() {\n  obey(key());\n  clear(1);\n  draw_pads();\n  step_flock();\n  write_name(4);\n}',
    draw_pads: 'fn draw_pads() {\n  var i = 0;\n  while (i < 4) {\n    sprite(pad, pads[i], pads[i + 4], 3, 0);\n    i = i + 1;\n  }\n  sprite(crumb, bread_x / 16 - 4, bread_y / 16 - 4, 10, 0);\n}',
    pull: 'fn pull(far, gap) {\n  if (far > gap) { return 3; }\n  if (far < 0 - gap) { return 0 - 3; }\n  return 0;\n}',
    swim: 'fn swim(d, x, y, gap) {\n  d[2] = d[2] * 7 / 8 + pull(x - d[0], gap);\n  d[3] = d[3] * 7 / 8 + pull(y - d[1], gap);\n  d[0] = d[0] + d[2];\n  d[1] = d[1] + d[3];\n}',
    draw_duck: 'fn draw_duck(d) {\n  var left = d[2] < 0;\n  sprite(d[4], d[0] / 16 - 4, d[1] / 16 - 4, d[6], left);\n}',
    step_flock: 'fn step_flock() {\n  var d = first;\n  var x = bread_x;\n  var y = bread_y;\n  var gap = 40;\n  while (d) {\n    swim(d, x, y, gap);\n    draw_duck(d);\n    x = d[0];\n    y = d[1];\n    gap = 100;\n    d = d[5];\n  }\n  look_for_bread(first);\n}',
    look_for_bread: 'fn look_for_bread(d) {\n  if (tapped()) {\n    bread_x = tap_x() * 16;\n    bread_y = tap_y() * 16;\n    return 0;\n  }\n  if (pull(bread_x - d[0], 60)) { return 0; }\n  if (pull(bread_y - d[1], 60)) { return 0; }\n  eaten = eaten + 1;\n  bread_x = 80 + random(608);\n  bread_y = 140 + random(380);\n}',
    count_flock: 'fn count_flock(d) {\n  if (d == 0) { return 0; }\n  return 1 + count_flock(d[5]);\n}',
    last_duck: 'fn last_duck() {\n  var d = first;\n  while (d[5]) { d = d[5]; }\n  return d;\n}',
    write_name: 'fn write_name(n) {\n  var text[4];\n  var i = 0;\n  while (i < n) {\n    text[i] = title[i];\n    i = i + 1;\n  }\n  i = 0;\n  while (i < 4) {\n    letter(text[i], 2 + i * 4, 2, 5);\n    i = i + 1;\n  }\n}',
    obey: 'fn obey(order) {\n  var d = last_duck();\n  if (order == 1) { d[4] = 0; }\n  if (order == 2) { d[5] = first; eaten = count_flock(first); }\n  if (order == 3) { d[5] = first; }\n  if (order == 4) { write_name(7); }\n}',
    on_crash: 'fn on_crash() {\n  var p = here();\n  while (p < 1024) {\n    save(p[0]);\n    p = p + 1;\n  }\n}',
  };
  const GLYPHS = [0b110101101101110, 0b101101101101111, 0b111100100100111, 0b101101110101101, 0b111100111001111, 0, 7, 21, 9, 33, 12, 5];
  const SPRITES = {
    duck: ['..11....', '.1311...', '221111..', '.1111..1', '.1111111', '..111111', '...1111.'], pad: ['..1111..', '.111111.', '1111.111', '111..111', '11111111', '.111111.', '..1111..'], crumb: ['........', '...1....', '..111...', '..1111..', '...11...', '........', '........'],
  };
  const DATAS = [['first', 0], ['bread_x', 420], ['bread_y', 260], ['eaten', 0], ['pads', [4, 34, 38, 17, 21, 10, 26, 13]], ['title', GLYPHS], ...Object.entries(SPRITES).map(([n, rows]) => [n, rows.map((r) => [...r].reduce((v, ch) => v * 4 + (+ch || 0), 0))]), ['flock', Array(48).fill(0)]];
  const BUILDS = [
    { id: '7c1e', tone: '#ffb020', order: ['main', 'play_frame', 'hatch', 'draw_pads', 'pull', 'swim', 'draw_duck', 'step_flock', 'look_for_bread', 'count_flock', 'last_duck', 'write_name', 'obey', 'on_crash'] },
    { id: '91b4', tone: '#35c98f', order: ['main', 'last_duck', 'count_flock', 'write_name', 'hatch', 'obey', 'pull', 'look_for_bread', 'draw_duck', 'swim', 'step_flock', 'draw_pads', 'play_frame', 'on_crash'] },
    { id: 'd3f0', tone: '#ff7aa8', order: ['main', 'on_crash', 'obey', 'step_flock', 'draw_duck', 'draw_pads', 'swim', 'pull', 'look_for_bread', 'write_name', 'play_frame', 'last_duck', 'hatch', 'count_flock'] },
  ];

  // Codes are far apart, so that a flipped bit often makes one that does not exist.
  const NAMES = ['push', 'tiny', 'get', 'put', 'load', 'store', 'add', 'sub', 'mul', 'div', 'less', 'more', 'same', 'jump', 'skip', 'call', 'enter', 'guard', 'back', 'drop', 'clear', 'sprite', 'letter', 'random', 'wait', 'key', 'tapped', 'tap_x', 'tap_y', 'here', 'save'];
  const OP = Object.fromEntries(NAMES.map((n, k) => [n, (k * 7 + 19) & 255])), OF = {}; for (const n of NAMES) OF[OP[n]] = n;
  const BUILTIN = { clear: 1, sprite: 5, letter: 4, random: 1, wait: 0, key: 0, tapped: 0, tap_x: 0, tap_y: 0, here: 0, save: 1 };

  function compile({ order }) {
    const image = new Uint16Array(WORDS), where = new Array(WORDS).fill(null), globals = {}, start = {}, later = []; let at = CODE, spot = DATA;
    for (const [name, v] of DATAS) { const list = Array.isArray(v) ? v : [v]; globals[name] = { at: spot, many: Array.isArray(v) }; for (const n of list) image[spot++] = n; }
    let line = 1; const text = order.map((n) => PARTS[n]).join('\n\n'), tokens = []; for (const m of text.matchAll(/\n|[a-z_]+\w*|\d+|==|[^\s]/g)) { if (m[0] === '\n') line++; else tokens.push([m[0], line]); }
    let k = 0, fn = null, locals = null, params = 0, deep = 0, guarded = false; const peek = () => tokens[k]?.[0], next = () => tokens[k++][0], want = (t) => { const g = next(); if (g !== t) throw new Error(`line ${tokens[k - 1][1]}: ${t}, not ${g}`); };
    const word = (v) => { where[at] = [fn, tokens[Math.min(k, tokens.length) - 1][1]]; image[at++] = v; }, op = (n, low = 0) => word((OP[n] << 8) | (low & 255)), push = (v) => { if (v > -128 && v < 128) op('tiny', v); else { op('push'); word(v); } };
    const hole = (n) => { op(n); word(0); return at - 1; };
    function atom() {
      const t = next(); if (/^\d/.test(t)) push(+t); else if (t === '(') { expr(); want(')'); }
      else if (peek() === '(') { next(); let n = 0; while (peek() !== ')') { expr(); n++; if (peek() === ',') next(); } next(); if (t in BUILTIN) op(t); else { op('call'); later.push([at, t]); word(0); } }
      else if (t in locals) { const l = locals[t]; if (l.many) { op('here', 1); push(l.at); op('add'); } else op('get', l.at); } else { const g = globals[t]; if (!g) throw new Error(`no ${t}`); push(g.at); if (!g.many) op('load'); }
      while (peek() === '[') { next(); expr(); want(']'); op('add'); op('load'); }
    }
    const level = (inner, table) => () => { inner(); while (table[peek()]) { const o = table[next()]; inner(); op(o); } };
    const expr = level(level(level(atom, { '*': 'mul', '/': 'div' }), { '+': 'add', '-': 'sub' }), { '<': 'less', '>': 'more', '==': 'same' });
    function block() { want('{'); while (peek() !== '}') statement(); next(); }
    function statement() {
      const t = peek();
      if (t === 'var') { next(); const name = next(); if (peek() === '[') { next(); const n = +next(); want(']'); deep += n; locals[name] = { at: -deep, many: true }; } else { want('='); expr(); locals[name] = { at: -++deep }; op('put', -deep); } want(';'); }
      else if (t === 'if') { next(); want('('); expr(); want(')'); const h = hole('skip'); block(); image[h] = at; }
      else if (t === 'while') { next(); want('('); const top = at; expr(); want(')'); const h = hole('skip'); block(); op('jump'); word(top); image[h] = at; }
      else if (t === 'return') { next(); expr(); want(';'); if (guarded) op('guard'); op('back', params); }
      else { const from = k, name = next(); if (peek() === '=') { next(); expr(); want(';'); if (name in locals) op('put', locals[name].at); else { push(globals[name].at); op('store'); } } else if (peek() === '[') { const l = locals[name]; next(); let depth = 1; const a = k; while (depth) { const c = next(); if (c === '[') depth++; if (c === ']') depth--; } const b = k; want('='); expr(); const after = k; k = a; if (l?.many) { op('here', 1); push(l.at); op('add'); } else if (l) op('get', l.at); else { push(globals[name].at); if (!globals[name].many) op('load'); } expr(); if (k !== b - 1) throw new Error('index'); op('add'); op('store'); k = after; want(';'); } else { k = from; expr(); op('drop'); want(';'); } }
    }
    while (k < tokens.length) {
      want('fn'); fn = next(); start[fn] = at; want('('); const names = []; while (peek() !== ')') { names.push(next()); if (peek() === ',') next(); } next(); params = names.length; locals = {}; names.forEach((n, i) => { locals[n] = { at: 2 + params - 1 - i }; });
      // room for the locals is made once, at the top of the function; a function with an array gets a guard word above it
      let need = 0; guarded = false; { let d = 0, j = k; do { const w = tokens[j++][0]; if (w === '{') d++; if (w === '}') d--; if (w === 'var') { if (tokens[j + 1][0] === '[') { need += +tokens[j + 2][0]; guarded = true; } else need++; } } while (d); }
      deep = guarded ? 1 : 0; op('enter', need + deep); if (guarded) op('guard', 1); block(); push(0); if (guarded) op('guard'); op('back', params);
    }
    for (const [a, n] of later) { if (!(n in start)) throw new Error(`no fn ${n}`); image[a] = start[n]; } if (at > DATA || spot > LOW) throw new Error(`too big: ${at}, ${spot}`);
    return { image, where, start, end: at, spot, globals };
  }
  BUILDS.forEach((b) => Object.assign(b, compile(b)));

  // ---------------------------------------------------------------- the machine
  const GW = 48, GH = 36, GUARD = 0xc0de, FLOOR = LOW;
  class Machine {
    constructor(build) { this.build = build; this.m = build.image.slice(); this.pc = build.start.main; this.sp = WORDS; this.fp = 0; this.screen = new Uint8Array(GW * GH).fill(1); this.trace = new Uint16Array(40000); this.long = 0; this.record = true; this.dead = null; this.order = 0; this.tap = null; this.since = 0; this.frames = 0; this.dice = 4711; this.out = null; this.put(0xffff); this.put(0xffff); }
    touch(a) { if (this.record && this.long < 40000) this.trace[this.long++] = a; }
    fail(kind, at) { throw { kind, at }; }
    get(a) { a &= 0xffff; if (a < CODE || a >= WORDS) this.fail('read', a); this.touch(a); return this.m[a]; }
    set(a, v) { a &= 0xffff; if (a < DATA || a >= WORDS) this.fail('write', a); this.touch(a); this.m[a] = v; }
    put(v) { if (this.sp - 1 < FLOOR) this.fail('full', this.sp - 1); this.sp--; this.m[this.sp] = v; this.touch(this.sp); }
    take() { if (this.sp >= WORDS) this.fail('read', this.sp); return this.m[this.sp++]; }
    paint(p, x, y, tint, left) { for (let r = 0; r < 7; r++) { const w = this.get(p + r); for (let c = 0; c < 8; c++) { const u = (w >> (2 * c)) & 3, px = x + (left ? c : 7 - c), py = y + r; if (u && px >= 0 && px < GW && py >= 0 && py < GH) this.screen[py * GW + px] = u === 1 ? tint & 15 : u === 2 ? 7 : 8; } } }
    // One instruction. Returns true at the end of a frame.
    one() {
      const at = this.pc, m = this.m; if (at < CODE || at >= DATA) this.fail('jump', at); const w = m[at], name = OF[w >> 8], low = (w << 24) >> 24; this.last = at; this.touch(at); if (!name) this.fail('illegal', at); this.pc++; const side = () => { this.touch(this.pc); return m[this.pc++]; }, two = (f) => { const b = short(this.take()), a = short(this.take()); this.put(f(a, b)); };
      switch (name) {
        case 'push': this.put(side()); break; case 'tiny': this.put(low); break; case 'get': this.put(this.get(this.fp + low)); break; case 'put': { const v = this.take(); this.set(this.fp + low, v); break; }
        case 'load': this.put(this.get(this.take())); break; case 'store': { const a = this.take(), v = this.take(); this.set(a, v); break; }
        case 'add': two((a, b) => a + b); break; case 'sub': two((a, b) => a - b); break; case 'mul': two((a, b) => a * b); break; case 'div': two((a, b) => (b ? Math.trunc(a / b) : this.fail('divide', at))); break;
        case 'less': two((a, b) => +(a < b)); break; case 'more': two((a, b) => +(a > b)); break; case 'same': two((a, b) => +(a === b)); break;
        case 'jump': this.pc = side(); break; case 'skip': { const to = side(); if (!this.take()) this.pc = to; break; } case 'call': { const to = side(); this.put(this.pc); this.pc = to; break; }
        case 'enter': this.put(this.fp); this.fp = this.sp; for (let k = 0; k < (w & 255); k++) this.put(0); break;
        case 'guard': if (low) this.set(this.fp - 1, GUARD); else if (this.get(this.fp - 1) !== GUARD) this.fail('fast', at); break;
        case 'back': { const v = this.take(); this.sp = this.fp; this.fp = this.take(); this.pc = this.take(); this.sp += w & 255; if (this.sp > WORDS) this.fail('read', this.sp); if (this.ends && this.sp >= this.ends) return true; this.put(v); break; }
        case 'drop': this.take(); break; case 'clear': this.screen.fill(this.take() & 15); this.put(0); break;
        case 'sprite': { const left = this.take(), tint = this.take(), y = short(this.take()), x = short(this.take()), p = this.take(); this.paint(p, x, y, tint, !left); this.put(0); break; }
        case 'letter': { const c = this.take(), y = short(this.take()), x = short(this.take()), g = this.take(); for (let k = 0; k < 15; k++) if (g >> (14 - k) & 1) { const px = x + k % 3, py = y + Math.floor(k / 3); if (px >= 0 && px < GW && py >= 0 && py < GH) this.screen[py * GW + px] = c & 15; } this.put(0); break; }
        case 'random': { const n = this.take() || 1; this.dice = (this.dice * 1103 + 12345) & 0xffff; this.put(this.dice % n); break; }
        case 'wait': this.put(0); this.since = 0; this.frames++; return true; case 'key': this.put(this.order); this.order = 0; break;
        case 'tapped': this.put(this.tap ? 1 : 0); if (this.tap) this.at = this.tap; this.tap = null; break; case 'tap_x': this.put(this.at?.[0] ?? 0); break; case 'tap_y': this.put(this.at?.[1] ?? 0); break;
        case 'here': this.put(low ? this.fp : this.top ?? this.sp); break; case 'save': this.out?.push(this.take()); this.put(0); break;
      }
      return false;
    }
    frame() { if (this.dead) return; try { for (let k = 0; k < 9000; k++) { this.since++; if (this.one()) { if (this.long) this.record = false; return; } } this.lost = (this.lost || 0) + 1; } catch (e) { if (!e.kind) throw e; this.dead = { ...e, pc: this.last, sp: this.sp, fp: this.fp }; } }
  }

  // ---------------------------------------------------------------- the report
  const TELL = { read: (a) => `read of 0x${hex4(a)}`, write: (a) => `write to 0x${hex4(a)}`, jump: (a) => `jump to 0x${hex4(a)}`, illegal: () => 'unknown instruction', divide: () => 'division by zero', full: () => 'stack overflow', hang: () => 'no frame for 2 seconds', fast: () => 'stack smashed' };
  // Walk the stack: every frame begins with the frame before it, and the address to go back to.
  function walk(pc, fp, get) { const list = [pc]; for (let k = 0; k < 60; k++) { const up = get(fp), back = get(fp + 1); if (back == null || back < CODE || back >= DATA) break; list.push(back - 1); if (up <= fp) break; fp = up; } return list; }
  function capture(vm, beside) {
    const d = vm.dead, base = { build: vm.build, kind: d.kind, at: d.at, code: vm.m.slice(CODE, DATA) }; if (d.kind === 'fast') return { lost: ['The guard word on the stack was gone,', 'so the system ended the process at once.', 'No handler gets to run, here or outside.'] };
    if (beside) return { ...base, frames: walk(d.pc, d.fp, (a) => (a >= LOW && a < WORDS ? vm.m[a] : null)) };
    if (d.kind === 'hang') return { lost: ['Nothing failed, so nothing called the handler.', 'The game just never finished its frame,', 'until the player closed it.'] };
    // The handler is a function of the game. It needs the stack, and the code, of the thing that just broke.
    try { vm.out = []; vm.top = d.sp; vm.sp = d.sp; vm.ends = d.sp - 1; vm.put(d.pc); vm.put(d.pc); vm.fp = d.fp; vm.pc = vm.build.start.on_crash; vm.ends = d.sp - 1; for (let k = 0; k < 9000; k++) { if (vm.one()) { const out = vm.out; if (!out.length) break; return { ...base, frames: walk(d.pc, d.fp, (a) => out[a - d.sp]) }; } } } catch (e) { if (!e.kind) throw e; if (e.kind === 'full') return { lost: ['The stack is full, and the handler', 'is a function that needs a piece of it.', 'It crashed too, before it saved a word.'] }; }
    return { lost: ['The handler lives in the same memory,', 'and that memory was broken as well.', 'It crashed too.'] };
  }

  // ---------------------------------------------------------------- the desk
  const DESK = '#2848dc', CREAM = '#f1eadb', EDGE = '#d3c8b2', INK = '#1c1a17', HOT = '#ff5a26', RED = '#e2264d', GREEN = '#138a5e', SOFT = '#c9d4ff';
  const PIXELS = ['#000000', '#2fb7b0', '#239c98', '#4fae5b', '#2f7f46', '#fff9ea', '#ffd23f', '#ff8a2b', '#25222b', '#ff8fb0', '#b87440', '#7fdcd2', '#a56bff', '#e2264d', '#8b93a5', '#ffffff'];
  const say = (ctx, text, x, y, size = 15, color = INK, align = 'left', weight = 600, family) => { ctx.font = U.font(size, weight, family); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); return ctx.measureText(text).width; };
  const print = (ctx, text, x, y, size, color, align) => say(ctx, text, x, y, size, color, align, 400, U.MONO);
  const slab = (ctx, [x, y, w, h], r, fill, drop = 6) => { if (drop) { ctx.fillStyle = 'rgba(12, 20, 92, 0.42)'; ctx.beginPath(); ctx.roundRect(x + 2, y + drop, w, h, r); ctx.fill(); } ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const inside = ([x, y, w, h], m) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  const SHELL = [14, 14, 258, 230], SCREEN = [23, 23, 240, 180], TRAY = [284, 14, 342, 346], BOARD = [292, 22, 326, 330];
  const KINDS = ['Null read', 'Endless call', 'Hang', 'Smashed stack'], BUTTONS = KINDS.map((_, k) => [14 + (k % 2) * 133, 256 + Math.floor(k / 2) * 54, 125, 48]);
  const PRINTER = [14, 402, 402, 54], SIDES = [[108, 408, 144, 38], [256, 408, 152, 38]], PAPER = [28, 450, 374, 250], CARDS = BUILDS.map((_, k) => [430, 430 + k * 91, 196, 82]);

  // The board: 1,024 keys, and a picture of their heights for the shadows.
  const ACROSS = 33.2, TILT = 0.24, PPU = BOARD[2] / ACROSS; let board = null;
  function open() {
    if (board || !T) return board; const scene = new T.Scene(), camera = new T.OrthographicCamera(-ACROSS / 2, ACROSS / 2, BOARD[3] / PPU / 2, -BOARD[3] / PPU / 2, 1, 120); camera.position.set(0, 60 * Math.cos(TILT), 60 * Math.sin(TILT) - 0.1); camera.lookAt(0, 0, -0.1);
    const high = new Uint8Array(WORDS * 4), map = new T.DataTexture(high, SIDE, SIDE); map.magFilter = map.minFilter = T.NearestFilter; map.needsUpdate = true;
    const LIGHT = `uniform sampler2D uHigh; const vec3 L = vec3(-0.50, 0.74, -0.45);
      float seen(vec3 p) { float lit = 1.0; for (int k = 1; k < 13; k++) { vec3 q = p + L * float(k) * 0.17; vec2 u = (q.xz + 16.0) / 32.0; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) break; vec2 f = abs(fract(q.xz) - 0.5); if (max(f.x, f.y) > 0.47) continue; float h = texture2D(uHigh, u).r * 3.0; lit = min(lit, 1.0 - smoothstep(0.0, 0.16, h - q.y)); } return lit; }`;
    const uniforms = { uHigh: { value: map } }, solid = new Glow.Solid(); solid.box(0, -1.5, 0, 0.95, 3, 0.95, [1, 1, 1], { bevel: 0.09 });
    const keys = new T.InstancedMesh(solid.build(), new T.ShaderMaterial({ uniforms, vertexShader: 'varying vec3 vAt; varying vec3 vUp; varying vec3 vTone; varying float vHeat; varying vec2 vTop; void main() { vec4 a = instanceMatrix[0], b = instanceMatrix[1]; vec3 p = position + vec3(a.x, a.z, a.y); vAt = p; vTop = position.xz; vUp = normal; vTone = b.rgb; vHeat = a.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: `varying vec3 vAt; varying vec3 vUp; varying vec3 vTone; varying float vHeat; varying vec2 vTop; ${LIGHT} void main() { vec3 n = normalize(vUp); float d = max(dot(n, normalize(L)), 0.0) * seen(vAt + n * 0.06); float low = smoothstep(-0.1, 0.9, vAt.y); vec3 c = vTone * (vec3(0.50, 0.53, 0.66) * mix(0.62, 1.0, low) + vec3(0.66, 0.60, 0.48) * d); float dish = smoothstep(0.42, 0.12, length(vTop)) * step(0.9, n.y); c *= 1.0 - dish * 0.07; c = mix(c, vec3(1.0, 0.36, 0.12), clamp(vHeat, 0.0, 1.0) * (0.55 + 0.45 * n.y)); c += vec3(1.0, 0.45, 0.1) * max(vHeat - 0.6, 0.0) * 0.35; gl_FragColor = vec4(c, 1.0); }` }), WORDS); keys.frustumCulled = false;
    const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShaderMaterial({ uniforms, vertexShader: 'varying vec3 vAt; void main() { vAt = vec3(position.x, 0.0, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vAt; ${LIGHT} void main() { gl_FragColor = vec4(vec3(0.40, 0.37, 0.36) * (0.45 + 0.55 * seen(vAt)), 1.0); }` })); floor.rotation.x = -Math.PI / 2; scene.add(floor, keys);
    board = { scene, camera, keys, map, high, rise: new Float32Array(WORDS).fill(1) }; return board;
  }
  const RAW = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255), TONE = { none: RAW('#8a5a78'), code: RAW('#f3ecdc'), data: RAW('#ffc64a'), stack: RAW('#7db2ff'), free: RAW('#a9a294'), flip: RAW('#ff3f7f'), dead: RAW('#e8143c'), path: RAW('#ff8a3c') };
  const spot = (a) => { const x = a % SIDE - 15.5, z = Math.floor(a / SIDE) - 15.5; return [BOARD[0] + BOARD[2] / 2 + x * PPU, BOARD[1] + BOARD[3] / 2 + ((z + 0.1) * Math.cos(TILT) - 1.05 * Math.sin(TILT)) * PPU]; };
  function keyAt(m) { const x = Math.floor((m.x - BOARD[0] - BOARD[2] / 2) / PPU + 16), z = Math.floor(((m.y - BOARD[1] - BOARD[3] / 2) / PPU + 1.0 * Math.sin(TILT)) / Math.cos(TILT) - 0.1 + 16); return x < 0 || x >= SIDE || z < 1 || z >= SIDE ? -1 : z * SIDE + x; }
  function drawBoard(ctx, S) {
    slab(ctx, TRAY, 16, CREAM); if (!open()) return; const { keys, rise, high } = board, vm = S.vm, a = keys.instanceMatrix.array, dead = S.over, path = new Set(S.report?.frames || []), soft = 1 - Math.exp(-22 * Math.min(S.dt, 0.1));
    for (let k = 0; k < WORDS; k++) {
      const v = vm.m[k], heat = S.glow[k], flipped = S.flips.has(k), used = k < CODE ? 'none' : k < vm.build.end ? 'code' : k < DATA ? 'free' : k < vm.build.spot ? 'data' : k < LOW ? 'free' : 'stack', live = used !== 'stack' || k >= vm.sp, crash = dead && k === dead.pc, tone = crash ? TONE.dead : flipped ? TONE.flip : path.has(k) ? TONE.path : TONE[used], shade = used === 'none' || used === 'free' ? 1 : live ? 0.91 + ((v * 40503) >> 4 & 15) / 15 * 0.12 : 0.5;
      const want = crash ? 1.9 : used === 'none' ? 0.3 : used === 'free' ? 0.45 : flipped ? 1.45 : path.has(k) ? 1.45 : live ? 1.12 - heat * 0.45 : 0.5; rise[k] += (want - rise[k]) * soft; high[k * 4] = clamp(rise[k] / 3, 0, 1) * 255;
      a.set([k % SIDE - 15.5, Math.floor(k / SIDE) - 15.5, rise[k], crash || flipped || path.has(k) ? 0 : heat * 0.95, tone[0] * shade, tone[1] * shade, tone[2] * shade, 0], k * 16);
    }
    keys.instanceMatrix.needsUpdate = board.map.needsUpdate = true; GL.render(ctx, board.scene, board.camera, ...BOARD); S.dt = 0;
    if (S.report && dead) { const list = S.report.frames.slice(0, 6).map(spot), u = clamp(S.since / 0.7, 0, 1); ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, c] of [[5, 'rgba(30, 8, 20, 0.55)'], [2.4, '#fff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash([400 * u, 4000]); ctx.beginPath(); list.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); } ctx.restore(); }
    if (dead && dead.pc >= 0) { const [x, y] = spot(clamp(dead.pc, 0, WORDS - 1)), r = 9 + 26 * Math.max(0, 1 - S.since * 1.8); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
  }

  let shot = null;
  function drawGame(ctx, S) {
    slab(ctx, SHELL, 18, CREAM); const [x, y, w, h] = SCREEN, vm = S.vm; if (!shot) { shot = document.createElement('canvas'); shot.width = GW; shot.height = GH; shot.rgb = PIXELS.map((p) => RAW(p).map((v) => v * 255)); }
    const g = shot.getContext('2d'), px = g.createImageData(GW, GH); vm.screen.forEach((v, k) => { const c = shot.rgb[v & 15], q = k * 4, wave = v === 1 && ((k * 7 + Math.floor(S.wall * 3) * 5 + Math.floor(k / GW) * 31) % 97) < 2 ? 34 : 0; px.data[q] = c[0] + wave; px.data[q + 1] = c[1] + wave; px.data[q + 2] = c[2] + wave; px.data[q + 3] = 255; }); g.putImageData(px, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(shot, x, y, w, h); ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = 'rgba(0, 30, 50, 0.10)'; for (let k = 1; k < GH; k++) ctx.fillRect(x, y + k * 5 - 0.5, w, 1); for (let k = 1; k < GW; k++) ctx.fillRect(x + k * 5 - 0.5, y, 1, h);
    if (S.over) { ctx.fillStyle = 'rgba(18, 16, 30, 0.72)'; ctx.fillRect(x, y, w, h); say(ctx, S.over.kind === 'hang' ? 'The player closed it.' : 'The game just closed.', x + w / 2, y + 76, 20, '#fff', 'center', 700); ctx.fillStyle = HOT; ctx.beginPath(); ctx.roundRect(x + 45, y + 96, 150, 44, 22); ctx.fill(); say(ctx, 'Start again', x + w / 2, y + 124, 17, '#fff', 'center', 700); } else if (vm.lost > 12) { ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; ctx.fillRect(x, y, w, h); say(ctx, 'Not responding', x + w / 2, y + 98, 21, INK, 'center', 700); }
    ctx.restore(); U.circle(ctx, 32, 224, 6, vm.build.tone); print(ctx, `build ${vm.build.id}`, 45, 229.5, 16, INK); say(ctx, S.over ? '' : 'tap: bread', 262, 229, 14, '#7a705d', 'right');
  }
  function mark(ctx, x, y, name, v) { const w = say(ctx, name, x, y, 12.5, v == null ? '#8d836f' : INK, 'left', 550); ctx.strokeStyle = v == null ? '#b9ae98' : v ? GREEN : RED; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); const q = x + w + 5; if (v == null) { ctx.moveTo(q, y - 4); ctx.lineTo(q + 6, y - 4); } else if (v) { ctx.moveTo(q, y - 4); ctx.lineTo(q + 3, y - 1); ctx.lineTo(q + 8, y - 8.5); } else { ctx.moveTo(q, y - 8); ctx.lineTo(q + 7, y - 1); ctx.moveTo(q + 7, y - 8); ctx.lineTo(q, y - 1); } ctx.stroke(); }
  function drawButtons(ctx, S) {
    BUTTONS.forEach((b, k) => { const down = S.push === k && S.pushed > 0; slab(ctx, down ? [b[0], b[1] + 3, b[2], b[3]] : b, 11, S.hover === k ? '#fffaf0' : CREAM, down ? 2 : 5); const y = b[1] + (down ? 3 : 0); say(ctx, KINDS[k], b[0] + 11, y + 20, 14.8, INK, 'left', 700); mark(ctx, b[0] + 11, y + 38, 'in game', S.seen[k][0]); mark(ctx, b[0] + 78, y + 38, 'own', S.seen[k][1]); });
    let x = 286; for (const [name, tone] of [['code', TONE.code], ['data', TONE.data], ['stack', TONE.stack]]) { ctx.fillStyle = `rgb(${tone.map((v) => v * 255)})`; ctx.beginPath(); ctx.roundRect(x, 376, 12, 12, 3); ctx.fill(); x += say(ctx, name, x + 17, 387, 14.5, '#fff') + 30; } say(ctx, 'rub the keys to flip bits', 626, 387, 14.5, '#fff', 'right');
  }
  const nameIn = (b, a) => { const w = b.where[a]; return w ? [w[0], `pond.c:${w[1]}`] : ['no name', '']; };
  function drawReport(ctx, S) {
    const r = S.report, [x, y, w, h] = PAPER, out = r ? U.clamp(S.since / 0.9, 0, 1) : 0, slide = 1 - (1 - out) ** 2;
    if (!r) { ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; ctx.lineWidth = 2; ctx.setLineDash([7, 7]); ctx.beginPath(); ctx.roundRect(x, y + 20, w, h - 22, 10); ctx.stroke(); ctx.setLineDash([]); const lines = S.over ? S.lost : ['When the game breaks, what is left', 'of its memory is printed here.']; if (S.over) say(ctx, 'No report', x + 22, y + 74, 27, '#fff', 'left', 750); lines.forEach((t, k) => say(ctx, t, x + 22, (S.over ? y + 108 : y + 118) + k * 25, 17, S.over ? '#fff' : SOFT)); }
    else {
      ctx.save(); ctx.beginPath(); ctx.rect(x - 10, PRINTER[1] + PRINTER[3] - 6, w + 30, H); ctx.clip(); const top = y - h * (1 - slide); ctx.fillStyle = 'rgba(12, 20, 92, 0.42)'; ctx.fillRect(x + 5, top + 6, w, h - 2); ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + w, top); ctx.lineTo(x + w, top + h - 7); for (let k = 0; k <= 34; k++) ctx.lineTo(x + w - k * w / 34, top + h - (k % 2 ? 0 : 7)); ctx.closePath(); ctx.fill();
      const card = S.card == null ? null : BUILDS[S.card], fits = card === r.build; print(ctx, `build ${r.build.id}`, x + 16, top + 36, 16, '#6d6556'); print(ctx, TELL[r.kind](r.at), x + w - 14, top + 36, 16, RED, 'right');
      const list = r.frames.slice(0, 5), more = r.frames.length - list.length; list.forEach((a, k) => { const at = top + 66 + k * 25; print(ctx, `0x${hex4(a)}`, x + 16, at, 16, INK); if (!card) { ctx.fillStyle = '#e6dfcf'; ctx.beginPath(); ctx.roundRect(x + 86, at - 12, 170 - k * 17, 13, 4); ctx.fill(); } else { const [f, l] = nameIn(card, a), u = clamp(S.fit * 9 - k, 0, 1); ctx.globalAlpha = u; print(ctx, f, x + 86, at, 16, fits ? INK : '#8a8171'); print(ctx, l, x + w - 14, at, 16, fits ? GREEN : '#8a8171', 'right'); ctx.globalAlpha = 1; } });
      const y2 = top + 66 + 5 * 25 + 8; ctx.fillStyle = '#e6dfcf'; ctx.fillRect(x + 16, y2 - 13, w - 32, 1.5);
      const [a, b, tone] = !card ? ['Only addresses. Which build was it?', 'Lay its symbols on the report.', INK] : !fits ? ['Real names, wrong build.', 'None of these lines did it.', RED] : r.bad ? [`${r.bad} word${r.bad > 1 ? 's' : ''} of its code differ${r.bad > 1 ? '' : 's'} from the build.`, 'Bad memory. Not a bug in the game.', RED] : S.flips.size ? [`Looks like a bug in ${nameIn(card, r.frames[0])[0]}.`, 'Nothing here shows that you flipped a bit.', RED] : [more > 0 ? `And ${more} more calls below these.` : 'The top line is where it broke.', more > 0 ? 'One function, calling itself.' : 'Below it: who called it, and from where.', GREEN]; say(ctx, a, x + 16, y2 + 13, 16, tone, 'left', 700); say(ctx, b, x + 16, y2 + 34, 15, INK, 'left', 550); ctx.restore();
    }
    slab(ctx, PRINTER, 14, CREAM); ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(PAPER[0] - 6, PRINTER[1] + 47, PAPER[2] + 12, 5, 2.5); ctx.fill(); say(ctx, 'Handler', 28, 433, 16.5, INK, 'left', 700); [['in the game', !S.beside], ['its own process', S.beside]].forEach(([n, on], k) => { const q = SIDES[k]; ctx.fillStyle = on ? INK : S.hover === `s${k}` ? '#fffaf0' : EDGE; ctx.beginPath(); ctx.roundRect(...q, 10); ctx.fill(); say(ctx, n, q[0] + q[2] / 2, q[1] + 25, 15.5, on ? '#fff' : INK, 'center'); });
  }
  function drawCards(ctx, S) {
    say(ctx, 'Symbols we kept', 430, 420, 15.5, '#fff'); BUILDS.forEach((b, k) => { const c = CARDS[k], on = S.card === k && S.report, x = c[0] - (on ? 14 : 0); slab(ctx, [x, c[1], c[2], c[3]], 12, b.tone, on ? 9 : 5); ctx.fillStyle = 'rgba(255, 255, 255, 0.34)'; ctx.beginPath(); ctx.roundRect(x + 8, c[1] + 34, c[2] - 16, c[3] - 42, 7); ctx.fill(); print(ctx, b.id, x + 13, c[1] + 25, 20, INK); if (S.hover === `c${k}` || on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, c[1], c[2], c[3], 12); ctx.stroke(); } [b.order[4], b.order[5]].forEach((n, i) => { print(ctx, hex4(b.start[n]), x + 15, c[1] + 50 + i * 17, 13, '#3d342a'); print(ctx, n, x + 58, c[1] + 50 + i * 17, 13, '#3d342a'); }); });
  }

  // ---------------------------------------------------------------- the desk at work
  function boot(S, k) { S.run = (k + BUILDS.length) % BUILDS.length; S.vm = new Machine(BUILDS[S.run]); Object.assign(S, { glow: new Float32Array(WORDS), head: 0, over: null, report: null, lost: null, card: null, flips: new Set(), since: 0, fit: 0, asked: null, clock: 0 }); for (let i = 0; i < 24; i++) S.vm.frame(); }
  function finish(S) { const vm = S.vm, r = capture(vm, S.beside); S.over = vm.dead; S.since = 0; if (r.lost) S.lost = r.lost; else { S.report = r; r.bad = r.code.reduce((n, v, k) => n + (v !== vm.build.image[CODE + k]), 0); } if (S.asked != null) S.seen[S.asked][S.beside ? 1 : 0] = !!S.report; }
  function flip(S, k) { if (k < CODE || S.flips.has(k) || S.over) return; S.vm.m[k] ^= 1 << Math.floor(S.chance() * 16); S.flips.add(k); S.glow[k] = 1; }
  const ask = (S, k) => { if (S.over) boot(S, S.run + 1); S.vm.order = k + 1; S.asked = k; S.push = k; S.pushed = 0.18; };
  const TOUR = [{ beside: true, ask: 0 }, { beside: false, ask: 1 }, { beside: true, ask: 1 }, { beside: true, rub: true }, { beside: false, ask: 2 }, { beside: true, ask: 2 }, { beside: true, ask: 3 }];
  define('crash-reporting', {
    h: H, params: [], hint: 'Press a crash, or rub the keys of the memory to flip bits. Then find the symbols that fit the report.', watch: 'A small game crashes, and the report holds only addresses. The symbols of the right build turn them into names: where it broke, and who called it. Then a call without end fills the stack, and a handler inside the game crashes too, before it saves a word. One in its own process still writes the report.',
    modelNote: 'The computer is simulated: 1,024 words, a small instruction set, and a game compiled in this page. The lights play one frame of the game again, slowly. Crashes, stacks, names and line numbers all come from running it. An operating system protects code from the game, so here only you can change it, as failing memory would. Noticing a hang takes a watcher that waits for a sign of life, which not every reporter has. A real reporter asks the player before it sends anything.',
    play: { controls: 'rub the keys, press a crash', tap: 'Rub' },
    init() { const S = { wall: 0, dt: 0, chance: U.rng(11), beside: true, seen: KINDS.map(() => [null, null]), hover: null, push: null, pushed: 0, step: 0, tour: 0, mine: false, tick: 0 }; boot(S, 0); return S; },
    update(S, dt, P, I) {
      const m = I.mouse, vm = S.vm; S.wall += dt; S.dt += dt; S.pushed -= dt; S.since += dt; S.clock += dt; if (S.card != null) S.fit += dt;
      if (!S.over) { S.tick += dt; while (S.tick >= 1 / 30 && !S.over) { S.tick -= 1 / 30; vm.frame(); if (!vm.dead && vm.lost >= 60) vm.dead = { kind: 'hang', pc: vm.last, sp: vm.sp, fp: vm.fp }; if (vm.dead) finish(S); } }
      // One frame of the game at a time, played again slowly on the keys.
      const fade = Math.exp(-7 * dt); for (let k = 0; k < WORDS; k++) S.glow[k] *= fade; if (!S.over) { const to = Math.min(vm.long, S.head + dt * 1500); for (; S.head < to; S.head++) S.glow[vm.trace[Math.floor(S.head)] % WORDS] = 1; if (S.head >= vm.long) { S.head = 0; vm.long = 0; vm.record = true; } }
      const over = !m.inside ? null : BUTTONS.findIndex((b) => inside(b, m)); S.hover = over == null ? null : over >= 0 ? over : SIDES.some((b) => inside(b, m)) ? `s${SIDES.findIndex((b) => inside(b, m))}` : CARDS.some((b) => inside(b, m)) ? `c${CARDS.findIndex((b) => inside(b, m))}` : null;
      const lay = (k) => { if (S.report) { S.card = k; S.fit = 0; } };
      if (!I.auto) {
        for (let k = 0; k < 4; k++) if (I.pressed.has(`Digit${k + 1}`)) { ask(S, k); S.mine = true; } if (I.pressed.has('Space')) { S.over ? boot(S, S.run + 1) : ask(S, 0); S.mine = true; } if (I.pressed.has('ArrowUp') || I.pressed.has('ArrowDown')) { S.beside = !S.beside; S.mine = true; } const turn = (I.pressed.has('ArrowRight') ? 1 : 0) - (I.pressed.has('ArrowLeft') ? 1 : 0); if (turn) { lay(((S.card ?? (turn > 0 ? -1 : 0)) + turn + 3) % 3); S.mine = true; }
        if (m.clicked) { S.mine = true; S.rub = inside(BOARD, m); if (typeof S.hover === 'number') ask(S, S.hover); else if (S.hover?.[0] === 's') S.beside = S.hover === 's1'; else if (S.hover?.[0] === 'c') lay(+S.hover[1]); else if (inside(SCREEN, m)) { if (S.over) boot(S, S.run + 1); else vm.tap = [Math.floor((m.x - SCREEN[0]) / 5), Math.floor((m.y - SCREEN[1]) / 5)]; } S.from = null; }
        if (S.rub && m.down) { const a = S.from || [m.x, m.y], n = Math.max(1, Math.ceil(Math.hypot(m.x - a[0], m.y - a[1]) / 5)); for (let k = 1; k <= n; k++) { const q = { x: lerp(a[0], m.x, k / n), y: lerp(a[1], m.y, k / n) }; if (inside(BOARD, q)) flip(S, keyAt(q)); } S.from = [m.x, m.y]; } else S.rub = false;
      } else if (!S.mine || S.over) {
        const t = TOUR[S.tour]; if (!S.over && !S.mine) { S.beside = t.beside; if (S.asked == null && t.ask != null && S.clock > 1.1) ask(S, t.ask); if (t.rub && S.clock > 1) { const u = (S.clock - 1) / 1.5, k = keyAt({ x: lerp(300, 610, (u * 1.7) % 1), y: 60 + 150 * u + 14 * Math.sin(u * 20) }); if (u < 1.6) flip(S, k); else if (S.clock > 6) flip(S, CODE + Math.floor(S.chance() * 500)); } }
        else if (!S.mine) { const right = S.run, wrong = (S.run + 1) % 3; if (S.report) { if (S.card == null && S.since > 1.5) lay(wrong); else if (S.card === wrong && S.since > 3.4) lay(right); } if (S.since > (S.report ? 7.4 : 4.6)) { S.tour = (S.tour + 1) % TOUR.length; boot(S, S.run + 1); } }
      }
    },
    draw(ctx, S) { ctx.fillStyle = DESK; ctx.fillRect(0, 0, W, H); drawGame(ctx, S); drawButtons(ctx, S); drawBoard(ctx, S); drawCards(ctx, S); drawReport(ctx, S); },
  });
})();
