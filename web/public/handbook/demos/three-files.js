// How one game's code became an engine. One program reads four bytes a line and knows seven verbs. Three pictures and three
// scripts are files beside it, and any script plays with any pictures, because a script only holds numbers. Change a word,
// swap a file, scramble the bytes: the program stays the same. The pictures come from media/demo-art/adventure.py.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const W = U.W, PW = 320, PH = 144, VIEW = PH * 2, H = 528, ROW = 22, TOP = VIEW + 32, SIDE = 410;
  const from = document.currentScript?.src || '', at = (name) => new URL(`../assets/adventure/${name}`, from || location.href).href;
  const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

  // ---------------------------------------------------------------- the files. Pictures say what number 0, 1 and 2 look like. Scripts are bytes and lines to say.
  const [WALK, SAY, TAKE, JUMP, LIGHT, , AGAIN] = [1, 2, 3, 4, 5, 6, 7];
  const PICTURES = {
    cellar: { who: ['guard', 'rat', 'ghost'], thing: 'cheese', places: ['door', 'table', 'middle', 'stairs', 'away'], x: [48, 122, 186, 282], rest: [126, 110], tones: ['#ffd36a', '#c9c2d6', '#a9f0ff'] },
    shop: { who: ['keeper', 'cat', 'burglar'], thing: 'pie', places: ['door', 'table', 'middle', 'counter', 'away'], x: [48, 122, 186, 268], rest: [125, 109], tones: ['#e6b6ff', '#ffb45c', '#ffffff'] },
    dock: { who: ['robot', 'blob', 'pilot'], thing: 'crystal', places: ['gate', 'stand', 'middle', 'airlock', 'away'], x: [46, 122, 186, 278], rest: [125, 107], tones: ['#7ff0e6', '#a8ff7a', '#ffc27a'] },
  };
  const SCRIPTS = {
    cellar: { bytes: [WALK, 0, 0, 0, WALK, 1, 1, 0, TAKE, 1, 0, 0, LIGHT, 0, 0, 0, WALK, 2, 2, 0, SAY, 2, 0, 0, WALK, 1, 4, 0, SAY, 0, 1, 0, AGAIN, 0, 0, 0], lines: ['Got any crackers?', 'My cheese!', 'All quiet.', 'Boo.', 'Who goes there?'] },
    shop: { bytes: [WALK, 2, 3, 0, SAY, 2, 0, 0, WALK, 0, 2, 0, SAY, 0, 1, 0, WALK, 1, 1, 0, TAKE, 1, 0, 0, JUMP, 1, 0, 0, SAY, 0, 2, 0, AGAIN, 0, 0, 0], lines: ['This is a robbery.', 'Take a number.', 'Number one, please!', 'We are closed.', 'Meow.'] },
    dock: { bytes: [LIGHT, 0, 0, 0, WALK, 0, 1, 0, SAY, 0, 0, 0, WALK, 1, 2, 0, JUMP, 1, 0, 0, SAY, 1, 1, 0, LIGHT, 0, 0, 0, SAY, 2, 2, 0, AGAIN, 0, 0, 0], lines: ['Power is out again.', 'I ate a star.', 'Is it contagious?', 'Beep.', 'Please hold.'] },
  };
  const NAMES = Object.keys(PICTURES), HUES = { cellar: '#ff9a5c', shop: '#5fd0c0', dock: '#b79cff' };

  // ---------------------------------------------------------------- the program. It knows verbs and numbers. This is all of it, and it is what runs.
  const PROGRAM = {
    walk: (stage, who, where) => { const a = stage.actors[who]; a.goal = stage.x(who, where); return () => a.goal === null; },
    say: (stage, who, line) => { const a = stage.actors[who]; a.says = line; a.until = stage.t + 2.1; return () => stage.t >= a.until; },
    take: (stage, who) => { stage.thing.by = who; const end = stage.t + 0.5; return () => stage.t >= end; },
    jump: (stage, who) => { const a = stage.actors[who]; a.hop = stage.t; return () => stage.t - a.hop > 0.75; },
    light: (stage) => { stage.dark = !stage.dark; const end = stage.t + 0.6; return () => stage.t >= end; },
    wait: (stage) => { const end = stage.t + 1; return () => stage.t >= end; },
    again: (stage) => { stage.dark = false; stage.thing.by = null; stage.line = -1; const end = stage.t + 0.7; return () => stage.t >= end; },
    step: (stage, bytes, verbs) => { if (!stage.ready()) return; stage.line = (stage.line + 1) % (bytes.length / 4); const [verb, who, what] = bytes.slice(stage.line * 4); stage.verb = verb; stage.ready = PROGRAM[verbs[verb - 1]](stage, who, what); },
  };
  const VERBS = ['walk', 'say', 'take', 'jump', 'light', 'wait', 'again'], SIZE = Object.values(PROGRAM).reduce((n, f) => n + String(f).length, 0);
  // The mistake: a name from one set of pictures, written into the program.
  const NAMED = (stage, names) => { const guard = names.indexOf('guard'); if (guard < 0) throw new Error('guard'); stage.actors[guard].proud = true; };

  // ---------------------------------------------------------------- the stage
  const HOME = [206, 350, -34], LANE = [131, 139, 135];
  function open(S) { S.stage = { t: S.stage?.t || 0, actors: HOME.map((x, i) => ({ x, goal: null, face: i === 2 ? 1 : -1, says: null, until: -1, hop: -9, gait: 0 })), thing: { by: null, x: 0, y: 0 }, dark: false, line: -1, verb: 0, ready: () => true, x: (who, where) => (where === 4 ? HOME[who] < 0 ? -34 : 350 : PICTURES[S.pictures].x[where] + [0, 10, -10][who]) }; S.crash = null; }
  function init() { const S = { t: 0, clock: 0, step: -1, mine: false, last: -99, pictures: 'cellar', script: 'cellar', files: Object.fromEntries(NAMES.map((k) => [k, [...SCRIPTS[k].bytes]])), named: false, fade: 1, before: null, edits: 0, flash: {}, seen: new Set() }; open(S); return S; }
  function swap(S, what, name) { if (what === 'pictures') { S.before = S.now; S.fade = 0; } S[what] = name; S.flash[what] = 1; open(S); }
  const RANGE = { 1: [3, 5], 2: [3, 5], 3: [3, 1], 4: [3, 1], 5: [1, 1], 6: [1, 1], 7: [1, 1] };
  function change(S, line, slot) { const f = S.files[S.script], i = line * 4, verb = f[i]; if (slot === 0) { f[i] = (verb % 6) + 1; const [a, b] = RANGE[f[i]]; f[i + 1] %= a; f[i + 2] %= b; } else f[i + slot] = (f[i + slot] + 1) % RANGE[verb][slot - 1]; S.edits++; S.flash.line = line; S.flash.at = S.t; S.stage.line = line - 1; S.stage.ready = () => true; for (const a of S.stage.actors) { a.goal = null; a.until = -1; } }
  function scramble(S) { const f = S.files[S.script], lead = Math.floor(Math.random() * 3); for (let i = 0; i < f.length - 4; i += 4) { const enter = i < 8, verb = enter ? WALK : [WALK, SAY, SAY, TAKE, JUMP, LIGHT][Math.floor(Math.random() * 6)], [a, b] = RANGE[verb]; f[i] = verb; f[i + 1] = enter ? (lead + i / 4) % 3 : Math.floor(Math.random() * a); f[i + 2] = Math.floor(Math.random() * (enter ? 4 : b)); } S.edits++; S.flash.dice = 1; open(S); }
  const TOUR = [[13.5, 'pictures', 'dock'], [27, 'script', 'shop'], [41, 'pictures', 'cellar'], [52, 'scramble'], [66, 'named'], [71, 'pictures', 'dock'], [76, 'home'], [77, null]];

  // ---------------------------------------------------------------- where things are on the panel
  const button = (row, k) => [SIDE + k * 75, row ? VIEW + 84 : VIEW + 24, 70, row ? 28 : 36], DICE = [SIDE, H - 38, 108, 30], NAME = [SIDE + 114, H - 38, 106, 30], on = ([x, y, w, h], m) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  function words(S, line) { // the words of a line, with the names that the pictures give to its numbers
    const p = PICTURES[S.pictures], [verb, who, what] = S.files[S.script].slice(line * 4), out = [[VERBS[verb - 1], verb === AGAIN ? -1 : 0]]; if (verb <= JUMP) out.push([p.who[who], 1]); if (verb === WALK) out.push([p.places[what], 2]); if (verb === SAY) out.push([`"${SCRIPTS[S.script].lines[what]}"`, 2]); if (verb === TAKE) out.push([p.thing, -1]); if (verb === LIGHT) out.push(['on / off', -1]); return out;
  }
  const COLUMN = [14, 66, 132], hit = (m) => { const line = Math.floor((m.y - TOP) / ROW); return line >= 0 && line < 9 && m.x < 300 ? [line, m.x < COLUMN[1] - 4 ? 0 : m.x < COLUMN[2] - 4 ? 1 : 2] : null; };
  function press(S, m) {
    for (const k of [0, 1, 2]) { if (on(button(0, k), m)) return swap(S, 'pictures', NAMES[k]); if (on(button(1, k), m)) return swap(S, 'script', NAMES[k]); }
    if (on(DICE, m)) return scramble(S); if (on(NAME, m)) { S.named = !S.named; return open(S); } const h = hit(m); if (h && words(S, h[0]).some(([, slot]) => slot === h[1])) change(S, ...h);
  }

  function update(S, dt, P, I) {
    S.t += dt; const m = I.mouse; S.fade = Math.min(1, S.fade + dt * 2.2); for (const k of ['pictures', 'script', 'dice']) S.flash[k] = Math.max(0, (S.flash[k] || 0) - dt * 2);
    if (!I.auto) { S.mine = true; S.last = S.t; } else if (S.mine && S.t - S.last > 45) { Object.assign(S, init(), { t: S.t, now: S.now }); }
    S.hand = null; S.over = S.mine && m.inside ? hit(m) : null;
    if (S.mine) { if (m.clicked) press(S, m); }
    else {
      S.clock += dt; const next = TOUR[S.step + 1], k = NAMES.indexOf(next[2]), spot = next[1] === 'pictures' ? button(0, k) : next[1] === 'script' ? button(1, k) : next[1] === 'scramble' ? DICE : NAME, lead = clamp((S.clock - next[0] + 1.3) / 1.2, 0, 1);
      if (next[1] && next[1] !== 'home' && lead > 0) S.hand = [lerp(300, spot[0] + spot[2] / 2, ease(lead)), lerp(H + 16, spot[1] + spot[3] / 2, ease(lead))];
      if (S.clock > next[0]) { S.step++; if (next[1] === null) { S.clock = 0; S.step = -1; } else if (next[1] === 'scramble') scramble(S); else if (next[1] === 'named') { S.named = true; open(S); } else if (next[1] === 'home') { const keep = { t: S.t, now: S.now, clock: S.clock, step: S.step }; Object.assign(S, init(), keep); } else swap(S, next[1], next[2]); }
    }
    const { stage } = S; if (S.fade < 0.6) return; stage.t += dt;
    if (!S.crash) try { if (S.named) NAMED(stage, PICTURES[S.pictures].who); PROGRAM.step(stage, S.files[S.script], VERBS); } catch (error) { if (error.message !== 'guard') throw error; S.crash = stage.t; }
    if (S.crash) return;
    stage.actors.forEach((a, i) => { if (a.goal !== null) { const d = a.goal - a.x, go = 78 * P.pace * dt; a.face = Math.sign(d) || a.face; if (Math.abs(d) <= go) { a.x = a.goal; a.goal = null; } else { a.x += Math.sign(d) * go; a.gait += dt * 8 * P.pace; } } if (a.says !== null && stage.t >= a.until) a.says = null; if (i === 0 && a.goal === null && a.says === null) { const other = stage.actors.slice(1).filter((o) => o.x > 0 && o.x < PW).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0]; if (other) a.face = Math.sign(other.x - a.x) || 1; } });
  }

  // ---------------------------------------------------------------- picture: 320 by 144 pixels, drawn twice as large
  const art = {}, screen = surface(PW, PH), large = surface(PW * 4, PH * 4); let info = null, loading = null;
  function load() {
    if (loading) return; loading = Promise.all([fetch(at('sheets.json')).then((r) => r.json()), ...NAMES.map((n) => new Promise((done, fail) => { const i = new Image(); i.onload = () => { art[n] = i; done(); }; i.onerror = fail; i.src = at(`${n}.webp`); }))]).then(([j]) => { info = j; }).catch((e) => console.error('adventure', e)); window.Demo.art?.wait('adventure', loading);
  }
  const POSE = { stand: 0, talk: 1, walk: 2, jump: 6 }, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], ghostly = surface(64, 72);
  function sprite(c, sheet, row, col, x, y, face, dark) { // in the dark, a cool copy of the sprite
    const [cw, ch] = info.cell, g = ghostly.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cw, ch); g.drawImage(sheet, col * cw, PH * 2 + row * ch, cw, ch, 0, 0, cw, ch); if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(18,20,58,0.52)'; g.fillRect(0, 0, cw, ch); }
    c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(face, 1); c.drawImage(ghostly, -cw / 2, -ch + 4); c.restore();
  }
  function paint(S) {
    const c = screen.getContext('2d'), { stage } = S, p = PICTURES[S.pictures], sheet = art[S.pictures], t = stage.t; c.imageSmoothingEnabled = false; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, PW, PH); c.drawImage(sheet, 0, stage.dark ? PH : 0, PW, PH, 0, 0, PW, PH);
    if (stage.thing.by === null) sprite(c, sheet, 3, 0, p.rest[0], p.rest[1], 1, stage.dark && S.pictures !== 'dock');
    const order = [0, 2, 1]; for (const i of order) {
      const a = stage.actors[i], hop = clamp((t - a.hop) / 0.62, 0, 1), up = hop < 1 ? Math.sin(hop * Math.PI) * 20 : 0, walking = a.goal !== null, col = up > 2 ? POSE.jump : walking ? POSE.walk + (Math.floor(a.gait) % 4) : a.says !== null && Math.floor(t * 7) % 2 ? POSE.talk : POSE.stand, bob = !walking && !up && Math.sin(t * 2.2 + i * 2) > 0.6 ? 1 : 0;
      if (a.x < -30 || a.x > PW + 26) continue; c.fillStyle = 'rgba(10,8,20,0.38)'; c.beginPath(); c.ellipse(Math.round(a.x), LANE[i] - 1, 14 - up * 0.2, 3, 0, 0, 7); c.fill(); sprite(c, sheet, i, col, a.x, LANE[i] - up + bob, a.face, stage.dark); if (stage.thing.by === i) sprite(c, sheet, 3, 0, a.x + a.face * 17, LANE[i] - up - (i === 1 ? 14 : 27), a.face, stage.dark && S.pictures !== 'dock');
      if (a.proud && !S.crash) { c.fillStyle = '#ffe27a'; const y = LANE[i] - 70 + Math.round(Math.sin(t * 5)); c.fillRect(Math.round(a.x) - 1, y, 3, 5); c.fillRect(Math.round(a.x), y + 5, 1, 2); }
    }
    stage.actors.forEach((a, i) => { if (a.says === null) return; const say = SCRIPTS[S.script].lines[a.says]; c.font = `11px ${U.MONO}`; c.textAlign = 'left'; const w = Math.round(c.measureText(say).width), x = clamp(Math.round(a.x - w / 2), 4, PW - w - 4), y = Math.max(13, LANE[i] - (i === 1 ? 52 : 74)); c.fillStyle = '#140f1c'; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) c.fillText(say, x + dx, y + dy); c.fillStyle = p.tones[i]; c.fillText(say, x, y); });
    if (S.fade < 1 && S.before) { c.fillStyle = '#000'; const old = S.before; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (BAYER[y * 4 + x] / 16 > S.fade) { c.save(); c.beginPath(); for (let yy = y; yy < PH / 4; yy += 4) for (let xx = x; xx < PW / 4; xx += 4) c.rect(xx * 4, yy * 4, 4, 4); c.clip(); c.drawImage(old, 0, 0); c.restore(); } }
    if (S.crash) { c.fillStyle = 'rgba(12,10,60,0.86)'; c.fillRect(0, 0, PW, PH); c.textAlign = 'center'; c.font = `11px ${U.MONO}`; c.fillStyle = '#ffffff'; c.fillText('The program looks for "guard".', PW / 2, 58); c.fillText(`These pictures have ${p.who.join(', ')}.`, PW / 2, 76); if (Math.floor(S.t * 2) % 2) c.fillRect(PW / 2 - 4, 90, 8, 2); }
    S.now = surface(PW, PH); S.now.getContext('2d').drawImage(screen, 0, 0);
  }
  const plate = (ctx, [x, y, w, h], fill, line, wide = 1.5) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.lineWidth = wide; ctx.strokeStyle = line; ctx.stroke(); } };
  const hex = (v) => v.toString(16).padStart(2, '0').toUpperCase();
  function draw(ctx, S, P, w, h) {
    load(); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); if (!info) { U.text(ctx, 'Loading three small files', W / 2, H / 2, C.ink, 14, 'center'); return; }
    paint(S); const g = large.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(screen, 0, 0, large.width, large.height); ctx.imageSmoothingEnabled = true; ctx.drawImage(large, 0, 0, W, VIEW);
    const { stage } = S, file = S.files[S.script], hue = HUES[S.script];
    // the script, in words and in bytes
    U.text(ctx, `${S.script} script`, 14, VIEW + 22, hue, 14.5); U.text(ctx, `${file.length} bytes`, 394, VIEW + 22, C.mute, 13, 'right');
    for (let line = 0; line < file.length / 4; line++) {
      const y = TOP + line * ROW, live = line === stage.line && !S.crash, lit = S.flash.line === line ? clamp(1 - (S.t - S.flash.at) / 1.2, 0, 1) : 0; if (live) { ctx.fillStyle = C.bg2; ctx.fillRect(6, y, 394, ROW); ctx.fillStyle = hue; ctx.fillRect(6, y, 3, ROW); } if (lit) { ctx.fillStyle = `rgba(255,255,255,${lit * 0.25})`; ctx.fillRect(6, y, 394, ROW); }
      for (const [word, slot] of words(S, line)) { const x = COLUMN[Math.abs(slot) === 1 && slot < 0 ? (words(S, line).length > 2 ? 2 : line >= 0 && word === 'again' ? 0 : 1) : slot], over = S.over && S.over[0] === line && S.over[1] === slot, tone = slot === 0 || word === 'again' ? C.yellow : slot === 1 ? PICTURES[S.pictures].tones[file[line * 4 + 1]] : slot === 2 ? C.ink : C.mute; let size = 13.2; ctx.font = U.font(size * 1.06, 600); const wide = ctx.measureText(word).width, room = 292 - x; if (wide > room) size *= room / wide; if (over) { ctx.beginPath(); ctx.roundRect(x - 5, y + 2, Math.min(wide, room) + 10, ROW - 4, 5); ctx.fillStyle = C.line; ctx.fill(); } U.text(ctx, word, x, y + 16, tone, size); if (slot >= 0) { ctx.fillStyle = over ? C.ink : '#ffffff2b'; ctx.fillRect(x, y + 19, Math.min(wide, room), 1); } }
      for (let k = 0; k < 4; k++) { ctx.globalAlpha = k === 3 ? 0.35 : 1; U.text(ctx, hex(file[line * 4 + k]), 308 + k * 24, y + 16, live ? C.ink : C.mute, 13, 'left', U.MONO); ctx.globalAlpha = 1; }
    }
    // the two files on the machine
    U.text(ctx, 'Pictures', SIDE, VIEW + 18, C.ink, 13.5); U.text(ctx, 'Script', SIDE, VIEW + 78, C.ink, 13.5);
    NAMES.forEach((n, k) => { const a = button(0, k), b = button(1, k), lit = S.pictures === n, run = S.script === n; ctx.save(); ctx.beginPath(); ctx.roundRect(...a, 7); ctx.clip(); ctx.globalAlpha = lit ? 1 : 0.42; ctx.drawImage(art[n], 60, 34, 200, 103, ...a); ctx.restore(); ctx.beginPath(); ctx.roundRect(...a, 7); ctx.lineWidth = lit ? 2.5 : 1; ctx.strokeStyle = lit ? HUES[n] : C.line; ctx.stroke(); plate(ctx, b, run ? HUES[n] : C.bg2, run ? null : C.line, 1); U.text(ctx, n, b[0] + b[2] / 2, b[1] + 19, run ? C.bg : C.mute, 13.5, 'center'); });
    // the program
    const box = [SIDE - 6, VIEW + 122, 230, 74]; plate(ctx, box, '#16211f', S.crash ? C.bad : '#2c5a50'); U.text(ctx, 'The program', SIDE + 4, box[1] + 19, S.crash ? C.bad : C.good, 13.5); U.text(ctx, S.named ? 'fits one game' : 'never changes', SIDE + 214, box[1] + 19, S.named ? C.bad : C.mute, 12, 'right');
    VERBS.forEach((v, k) => { const x = SIDE + 2 + (k % 4) * 54, y = box[1] + 27 + Math.floor(k / 4) * 22, live = stage.verb === k + 1 && !S.crash; ctx.beginPath(); ctx.roundRect(x, y, 50, 19, 5); ctx.fillStyle = live ? C.good : '#20312d'; ctx.fill(); U.text(ctx, v, x + 25, y + 14, live ? C.bg : C.ink, 12, 'center'); });
    plate(ctx, DICE, S.flash.dice ? C.yellow : C.bg2, C.line, 1); U.text(ctx, 'Scramble', DICE[0] + DICE[2] / 2, DICE[1] + 20, S.flash.dice ? C.bg : C.ink, 13.5, 'center'); plate(ctx, NAME, S.named ? '#3a1f28' : C.bg2, S.named ? C.bad : C.line, 1); U.text(ctx, 'Name the guard', NAME[0] + NAME[2] / 2, NAME[1] + 20, S.named ? C.bad : C.mute, 12.5, 'center');
    if (S.hand) U.pointer?.(ctx, ...S.hand);
    const same = S.pictures === S.script; U.captions = S.crash ? [{ color: C.bad, caption: `Somebody wrote the name "guard" into the program. It works in the cellar and stops everywhere else, so the ${S.pictures} cannot run on it.` }] : [{ color: C.good, caption: `The program is ${SIZE.toLocaleString('en')} characters long and knows seven verbs. ${same ? `The ${S.script} is ${file.length} bytes of script and a set of pictures.` : `It plays the ${S.script} script with the ${S.pictures} pictures, and cannot tell that they were made for different games.`}` }];
  }

  define('first-game-engines', {
    h: H, fidelity: 'playable', play: { controls: 'tap a word, or swap a file', tap: 'Tap' },
    params: [{ k: 'pace', label: 'Walking speed', min: 0.5, max: 3, step: 0.1, v: 1, unit: '×' }],
    hint: 'Pick other pictures for the same script, or another script for the same pictures: there are nine games in these six files. Tap a word to change it, and watch the byte beside it. The names follow the pictures and the bytes do not, because the script only says 1 where you read rat, cat or blob. Scramble makes a new game that nobody wrote. Then press Name the guard, which writes one name into the program, and try the other pictures.',
    modelNote: 'The little program on this page is the one that runs, and the number under the picture is its real length. It is much smaller than SCUMM or the Z-machine and copies neither. Only the size of a line is borrowed: the SCUMM command that walks an actor to a door was packed into four bytes too. The lines people say and the pictures are not counted in the bytes. Here one script runs at a time. SCUMM could run several side by side.',
    init, update, draw,
  });
})();
