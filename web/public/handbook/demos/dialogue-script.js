// A shadow theatre that plays a dialogue script. The script under the stage is text in a small language, read by the
// parser below. Change a line and the show changes at once. Break one and the show stops, and the error names the line.
(() => {
  const { U, GL, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, STAGE = 284, ROW = 20, TOP = STAGE + 8, H = TOP + ROW * 18 + 8, CODE = 40, SIDE = 424, TYPE = 17.6;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the script. Each line has the versions a writer may try.
  const line = (id, ...ways) => ({ id, ways, way: 0 });
  const SCRIPT = () => [
    line('var', 'VAR knows_name = false', 'VAR knows_name = true'),
    line('start', '-> gate'),
    line('knot', '=== gate ==='),
    line('open', 'The gate is shut.', 'A gate. A guard. Soup.', 'The guard pretends to sleep.'),
    line('ask', '* [Ask his name]', '+ [Ask his name]'),
    line('bram', '  "Bram," he says.', '  "Gertrude," he says.', '  "I am not telling you."'),
    line('learn', '  ~ knows_name = true', '  ~ knows_name = false', '  ~ know_name = true'),
    line('back', '  -> gate', '  -> END', '  -> gaet'),
    line('call', '* {knows_name} [Say his name]', '* [Say his name]', '* {not knows_name} [Say his name]'),
    line('go', '  "Go on, then. Quietly."', '  "Nobody ever asks."', '  "Who told you that?"'),
    line('do', '  ~ open_gate()', '  ~ snow()', '  ~ dragon()', '  ~ elephant()'),
    line('end', '  -> END', '  -> gate'),
    line('walk', '+ [Walk away]', '* [Walk away]'),
    line('off', '  -> END', '  -> gate'),
  ];
  const CHEESE = () => [
    line('cheese', '+ [Offer cheese]', '* [Offer cheese]'),
    line('smell', '  "Hide it! She smells it!"', '  "For me? You are kind."'),
    line('beast', '  ~ dragon()', '  ~ snow()', '  ~ open_gate()'),
    line('again', '  -> gate', '  -> END'),
  ];
  const WHY = {
    var: 'the value at the start', open: 'plain text is what they read', ask: '* once, + again and again', bram: 'plain text is what he says', learn: '~ changes a variable', back: '-> jumps to a knot',
    call: '{ } decides if it is offered', go: 'plain text is what he says', do: '~ calls the game', end: '-> END closes the curtain', walk: '* once, + again and again', off: '-> jumps to a knot', cheese: '* once, + again and again', smell: 'plain text is what he says', beast: '~ calls the game', again: '-> jumps to a knot',
  };
  // The only things the script may ask of the game, with how long each takes.
  const COMMANDS = { open_gate: 2.4, snow: 1.8, dragon: 5.2 };

  // ---------------------------------------------------------------- the language: a small part of ink
  function parse(lines) {
    const vars = {}, knots = {}, errors = [], jumps = []; let knot = null, choice = null; const intro = [];
    const fail = (l, words) => { if (!errors.some((e) => e.id === l.id)) errors.push({ id: l.id, n: l.n, words }); };
    lines.forEach((l, k) => {
      const at = { id: l.id, n: k + 1 }, words = l.ways[l.way].trim(); let m;
      const add = (item) => { const to = choice ? choice.body : knot ? knot.body : intro; to.push({ ...at, ...item }); };
      if ((m = words.match(/^VAR (\w+) = (true|false)$/))) vars[m[1]] = m[2] === 'true';
      else if ((m = words.match(/^=== (\w+) ===$/))) { knot = knots[m[1]] = { name: m[1], body: [] }; choice = null; }
      else if ((m = words.match(/^-> (\w+)$/))) { add({ kind: 'jump', to: m[1] }); jumps.push([at, m[1]]); }
      else if ((m = words.match(/^~ (\w+) = (true|false)$/))) { add({ kind: 'set', name: m[1], value: m[2] === 'true' }); if (!(m[1] in vars)) fail(at, `no variable is called ${m[1]}`); }
      else if ((m = words.match(/^~ (\w+)\(\)$/))) { add({ kind: 'call', name: m[1] }); if (!COMMANDS[m[1]]) fail(at, `the game has no ${m[1]}()`); }
      else if ((m = words.match(/^([*+]) (?:\{(not )?(\w+)\} )?\[(.+)\]$/))) {
        choice = { ...at, kind: 'choice', once: m[1] === '*', test: m[3] ? { name: m[3], want: !m[2] } : null, label: m[4], body: [] }; knot.body.push(choice);
        if (m[3] && !(m[3] in vars)) fail(at, `no variable is called ${m[3]}`);
      } else add({ kind: 'text', words });
    });
    jumps.forEach(([at, to]) => { if (to !== 'END' && !knots[to]) fail(at, `no knot is called ${to}`); });
    return { vars, knots, errors, intro };
  }

  // ---------------------------------------------------------------- the reader. It keeps the place by name, never by line number.
  function begin(S) {
    Object.assign(S, { vars: { ...S.book.vars }, picked: new Set(), knot: null, inside: null, at: 0, mode: 'go', words: '', jam: null, until: 0, now: null, shows: null });
    Object.assign(S.play, { gate: 0, dragon: -1, snow: 0, walk: 0, hero: 0, last: 0, face: 1, bow: 0, fear: 0 });
  }
  const listOf = (S) => (S.inside ? S.book.knots[S.knot].body.find((i) => i.id === S.inside)?.body : S.knot ? S.book.knots[S.knot].body : S.book.intro) || [];
  const offered = (S, c) => (c.once && S.picked.has(c.id) ? 'picked, and * is once' : c.test && S.vars[c.test.name] !== c.test.want ? `${c.test.name} is ${S.vars[c.test.name]}` : null);
  const choices = (S) => (S.knot ? S.book.knots[S.knot].body.filter((i) => i.kind === 'choice') : []);
  function stop(S, error) { S.jam = error; S.mode = 'jam'; S.words = ''; }
  function step(S) {
    for (let guard = 0; guard < 20; guard++) {
      const item = listOf(S)[S.at];
      if (!item) return stop(S, { id: S.now, n: S.lines.findIndex((l) => l.id === S.now) + 1, words: 'the story runs out here' });
      if (item.kind === 'choice') {
        if (!choices(S).some((c) => !offered(S, c))) return stop(S, { id: item.id, n: item.n, words: 'no choice is left' });
        S.mode = 'wait'; S.now = null; S.waited = 0; return;
      }
      const bad = S.book.errors.find((e) => e.id === item.id); S.now = item.id; if (bad) return stop(S, bad);
      S.heard.add(item.id); S.at++;
      if (item.kind === 'jump') {
        if (item.to === 'END') { S.mode = 'end'; S.until = S.t + 4.2; S.words = ''; return; }
        S.knot = item.to; S.inside = null; S.at = 0; S.heard.add('knot'); continue;
      }
      if (item.kind === 'set') { if (S.vars[item.name] !== item.value) S.flash = 1; S.vars[item.name] = item.value; S.mode = 'pause'; S.until = S.t + 0.85; return; }
      if (item.kind === 'call') { S.mode = 'pause'; S.shows = item.name; S.showAt = S.t; S.until = S.t + COMMANDS[item.name]; if (item.name === 'snow') S.play.snow = 1; if (item.name === 'dragon') S.play.dragon = 0; return; }
      S.mode = 'say'; S.words = item.words; S.saidAt = S.t; S.until = S.t + 1.3 + item.words.length * 0.05; S.guard = item.words.startsWith('"'); return;
    }
  }
  function choose(S, c) { if (S.mode !== 'wait' || offered(S, c)) return; const bad = S.book.errors.find((e) => e.id === c.id); if (bad) return stop(S, bad); S.picked.add(c.id); S.heard.add(c.id); S.inside = c.id; S.at = 0; S.now = c.id; S.words = ''; S.play.bow = 1; if (c.id === 'walk') S.play.walk = 1; S.mode = 'pause'; S.until = S.t + 0.55; }
  // After an edit the story goes on from the same named place. What the reader already did is not undone.
  function edited(S, P) {
    const before = S.now, was = listOf(S)[S.at]?.id; S.book = parse(S.lines); S.heard.delete(S.touched);
    const early = P.check === CHECK[0] && S.book.errors[0];
    if (early) { if (S.mode !== 'jam') S.back = { mode: S.mode, now: before }; stop(S, early); return; }
    if (was) { const k = listOf(S).findIndex((i) => i.id === was); if (k >= 0) S.at = k; }
    if (S.mode === 'jam') { const b = S.back; S.back = null; S.jam = null; S.mode = 'go'; S.until = S.t + 0.4; if (b?.mode === 'end') begin(S); }
    if (S.mode === 'wait' && !choices(S).some((c) => !offered(S, c))) step(S);
    if (S.touched === 'var' && !S.heard.has('learn')) S.vars = { ...S.book.vars };
  }
  function rewrite(S, P, id, way) { const l = S.lines.find((x) => x.id === id); l.way = way; S.touched = id; S.mark = { id, t: 1 }; edited(S, P); }
  function addCheese(S, P) {
    const at = S.lines.findIndex((l) => l.id === 'walk'), has = S.lines.some((l) => l.id === 'cheese'); S.edit = null;
    if (has) { if (['cheese'].includes(S.inside)) { S.inside = null; S.at = 0; S.mode = 'go'; S.words = ''; } S.lines = S.lines.filter((l) => !['cheese', 'smell', 'beast', 'again'].includes(l.id)); ['cheese', 'smell', 'beast', 'again'].forEach((id) => S.heard.delete(id)); } else S.lines.splice(at, 0, ...CHEESE());
    S.touched = 'cheese'; S.mark = has ? null : { id: 'cheese', t: 1.6 }; edited(S, P);
  }
  const CHECK = ['at every edit', 'when a player gets there'];

  // ---------------------------------------------------------------- the puppets: leather cut by hand, with colored windows.
  // White lets the lamp through, a color tints it, dark stops it.
  const INK = '#0d0705', SIZE = 2;
  const sheet = (w, h, paint, scale = SIZE * 1.25) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale); const g = c.getContext('2d'); g.scale(scale, scale); paint(g); return { c, w, h }; };
  const shape = (g, d, fill, line2, width = 2) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line2) { g.strokeStyle = line2; g.lineWidth = width; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } return p; };
  const dot = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const leaf = (g, x, y, l, a, fill, w = 0.32) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -l * w, l / 2, 0); g.quadraticCurveTo(0, l * w, -l / 2, 0); g.fill(); g.restore(); };
  const flower = (g, x, y, r, fill, heart = '#fff', n = 6) => { for (let k = 0; k < n; k++) leaf(g, x + Math.cos(k / n * 6.283) * r * 0.62, y + Math.sin(k / n * 6.283) * r * 0.62, r * 0.78, k / n * 6.283, fill, 0.3); dot(g, x, y, r * 0.17, heart); };
  const RED = '#e23a22', GOLD = '#ffc23a', GREEN = '#3fae4e', TEAL = '#25a9a0', BLUE = '#3d6fe0', PLUM = '#a13bb0', SKIN = '#f0a35e', CREAM = '#fff0cf';

  function puppets() {
    const out = {};
    // Bram: a wide coat, a helmet, a moustache, and a lower jaw of his own. The feet stand at (60, 150).
    out.guard = sheet(124, 156, (g) => {
      shape(g, 'M40 148 L38 122 L58 122 L58 148 L64 152 L34 152 Z M66 148 L66 122 L86 122 L84 148 L94 152 L62 152 Z', INK); shape(g, 'M42 126 h13 v9 h-13 Z M69 126 h13 v9 h-13 Z', BLUE);
      shape(g, 'M36 58 Q62 46 88 58 Q102 78 104 128 Q62 140 18 128 Q22 78 36 58 Z', INK);
      shape(g, 'M41 64 Q50 60 57 60 L55 126 Q38 126 24 122 Q28 84 41 64 Z', RED); shape(g, 'M83 64 Q74 60 67 60 L69 126 Q86 126 98 122 Q95 84 83 64 Z', RED);
      for (let k = 0; k < 4; k++) { flower(g, 42 - k * 1.8, 74 + k * 13, 6.2, INK, GOLD); flower(g, 83 + k * 1.8, 74 + k * 13, 6.2, INK, GOLD); }
      for (let k = 0; k < 6; k++) dot(g, 62, 65 + k * 10.5, 2.5, GOLD);
      shape(g, 'M22 104 Q62 116 101 104 L102 113 Q62 125 20 113 Z', INK); for (let k = 0; k < 9; k++) leaf(g, 28 + k * 8.4, 110.5 + Math.sin(k / 8 * 3.14) * 5.2, 6.6, 0, GOLD, 0.42);
      shape(g, 'M28 58 Q38 48 50 55 L46 68 Q34 66 28 70 Z M96 58 Q86 48 74 55 L78 68 Q90 66 96 70 Z', INK); leaf(g, 38, 60, 14, -0.35, GOLD); leaf(g, 86, 60, 14, 0.35, GOLD);
    });
    out.guardHead = sheet(84, 84, (g) => { // faces left; the neck is at (46, 74)
      shape(g, 'M30 40 Q26 48 20 54 Q16 60 24 61 L28 62 L66 62 Q70 48 68 36 Z', INK); shape(g, 'M33 42 Q29 50 24 55 Q23 58 29 58 L62 58 Q65 48 64 40 Z', SKIN);
      dot(g, 37, 45, 3.6, INK); dot(g, 36, 44.2, 1.3, '#fff'); shape(g, 'M30 40 L43 39', null, INK, 2.6); shape(g, 'M48 57 Q46 48 54 46 Q58 50 56 57', INK); shape(g, 'M50 55 Q50 50 54 49.4', null, SKIN, 1.6);
      shape(g, 'M22 58 Q32 51 42 58 Q50 64 58 57 Q52 70 40 65 Q30 62 18 67 Q17 61 22 58 Z', INK); shape(g, 'M26 60 Q33 57 40 61 M44 63 Q50 63 53 60', null, GOLD, 1.4);
      shape(g, 'M22 40 Q24 14 48 12 Q72 14 74 42 L80 47 L18 44 Z', INK); shape(g, 'M28 37 Q31 19 46 17 L46 37 Z M50 17 Q66 20 69 38 L50 37 Z', TEAL); for (let k = 0; k < 6; k++) dot(g, 27 + k * 9, 41.4, 1.6, GOLD); leaf(g, 38, 29, 13, -1.1, INK); leaf(g, 58, 29, 13, 1.1, INK);
      shape(g, 'M48 13 Q44 -2 62 2 Q76 6 82 22 Q72 14 64 14 Q56 12 48 13 Z', INK); shape(g, 'M52 10 Q50 3 61 5 Q70 8 75 14 Q66 10 60 11 Z', RED);
    });
    out.jaw = sheet(44, 26, (g) => { shape(g, 'M4 4 L38 4 Q38 18 24 20 Q8 22 4 4 Z', INK); shape(g, 'M8 7 L34 7 Q33 15 23 16 Q11 17 8 7 Z', SKIN); for (let k = 0; k < 5; k++) shape(g, `M${10 + k * 5} 12 l1 5`, null, INK, 1.6); });
    out.spear = sheet(40, 190, (g) => { shape(g, 'M18.5 34 h3 v154 h-3 Z', INK); shape(g, 'M20 0 Q27 16 23 36 L17 36 Q13 16 20 0 Z', INK); shape(g, 'M20 8 Q23.5 18 21.5 31 L18.5 31 Q16.5 18 20 8 Z', CREAM); shape(g, 'M23 34 Q38 26 38 42 Q30 40 23 48 Z M17 36 L4 30 L8 44 L17 46 Z', INK); shape(g, 'M25 37 Q34 32 35 38 Q29 38 25 43 Z', GOLD); shape(g, 'M16 50 L11 66 L20 58 L29 66 L24 50 Z', RED); });
    out.arm = sheet(30, 58, (g) => { shape(g, 'M8 6 Q16 0 23 8 L25 38 Q24 44 20 46 Q24 52 16 55 Q7 55 9 46 L6 38 Z', INK); shape(g, 'M11 9 Q16 5 20 10 L21.5 36 L9.5 36 Z', RED); leaf(g, 15.5, 22, 18, 1.57, INK); leaf(g, 15.5, 22, 10, 1.57, GOLD); dot(g, 15.5, 49, 3.4, SKIN); });
    // The traveler: a patched cloak and a wide hat. The feet stand at (46, 128).
    out.hero = sheet(92, 132, (g) => {
      shape(g, 'M34 50 Q44 44 56 50 Q66 74 72 112 L64 108 L58 116 L50 109 L42 117 L34 109 L26 115 L16 110 Q24 74 34 50 Z', INK);
      shape(g, 'M36 55 Q40 51 45 51 L43 78 L27 80 Q30 66 36 55 Z', GREEN); shape(g, 'M49 51 Q53 52 55 55 Q60 66 62.5 78 L47 78 Z', TEAL); shape(g, 'M26 84 L43 82 L42 106 L34 103 L27 108 L21 105 Z', PLUM); shape(g, 'M47 82 L63.5 82 L67 104 L58 109 L50 103 L46.5 106 Z', GREEN);
      flower(g, 36, 68, 6, INK, GOLD, 5); flower(g, 53, 67, 6, INK, CREAM, 5); flower(g, 33, 94, 7, INK, GOLD, 5); flower(g, 56, 93, 7, INK, GOLD, 5);
      shape(g, 'M30 48 Q46 58 62 48 L62 56 Q46 65 29 56 Z', INK); for (let k = 0; k < 6; k++) leaf(g, 34 + k * 5, 55 + Math.sin(k / 5 * 3.14) * 2.6, 4.6, 0, RED, 0.5);
    });
    out.heroHead = sheet(84, 66, (g) => { // faces right; the neck is at (40, 58)
      shape(g, 'M26 30 L28 54 Q38 62 50 56 Q54 52 53 47 Q60 44 54 40 L54 30 Z', INK); shape(g, 'M31 33 L32 52 Q39 57 47 53 Q50 50 49 46 Q54 43 50 40 L50 33 Z', SKIN); dot(g, 45, 38, 2.7, INK); dot(g, 45.7, 37.4, 1, '#fff'); shape(g, 'M44 49 Q48 50 50 48', null, INK, 1.7);
      shape(g, 'M27 32 Q22 46 26 60 L34 58 Q31 44 34 33 Z', INK); shape(g, 'M29 36 Q27 46 29 55', null, RED, 2);
      shape(g, 'M2 33 Q40 20 82 34 Q60 38 40 35 Q20 34 2 33 Z', INK); shape(g, 'M24 29 Q28 4 48 6 Q58 10 56 29 Z', INK); shape(g, 'M29 24 Q32 9 46 10 Q53 13 52 24 Z', BLUE); for (let k = 0; k < 4; k++) dot(g, 31 + k * 7, 28, 1.6, GOLD); leaf(g, 41, 17, 11, 0, INK); shape(g, 'M26 26 Q8 20 6 2 Q20 6 28 20 Z', INK); shape(g, 'M23 21 Q12 16 10 7 Q19 11 25 20 Z', RED); });
    out.leg = sheet(22, 40, (g) => { shape(g, 'M6 2 L15 2 L14 30 L21 34 L21 38 L5 38 Z', INK); shape(g, 'M8.5 6 L12.5 6 L12 26 L8.5 26 Z', GOLD); });
    out.lantern = sheet(64, 70, (g) => { shape(g, 'M4 8 Q10 0 18 6 L42 18 L40 25 L10 18 Q2 16 4 8 Z', INK); shape(g, 'M10 8 L36 20 L35 21.5 L10 14 Z', GREEN); dot(g, 43, 22, 3.6, SKIN); shape(g, 'M44 24 v8', null, INK, 1.6); shape(g, 'M36 38 L44 30 L53 38 L51 60 L38 60 Z', INK); shape(g, 'M39.5 40 L49.5 40 L48.4 56 L40.6 56 Z', '#fff6d0'); shape(g, 'M44.5 40 v16', null, INK, 1.5); });
    // The dragon comes in parts: a head, a jaw, and scales that are laid along a curve.
    out.dragon = sheet(120, 92, (g) => { // faces left; the neck is at (100, 52)
      shape(g, 'M112 34 Q100 18 82 20 Q88 4 108 2 Q84 -4 70 18 Q54 20 42 32 L10 36 Q-2 40 4 50 L16 54 L58 58 Q84 66 112 72 Z', INK); shape(g, 'M108 40 Q96 26 80 26 Q60 26 48 37 L14 41 Q8 44 12 47 L58 52 Q84 58 108 65 Z', GREEN);
      dot(g, 66, 37, 8, INK); dot(g, 66, 37, 5.6, GOLD); leaf(g, 66, 37, 9, 1.57, INK, 0.25); shape(g, 'M54 30 Q64 22 78 32', null, INK, 3); dot(g, 13, 41, 2, INK);
      for (let k = 0; k < 6; k++) shape(g, `M${20 + k * 7} ${54 + k * 0.5} l3.4 9 l3.4 -8.4 Z`, INK); for (let k = 0; k < 6; k++) shape(g, `M${21.5 + k * 7} ${54.6 + k * 0.5} l1.9 5 l1.9 -4.8 Z`, CREAM);
      for (let k = 0; k < 4; k++) leaf(g, 86 + k * 6, 36 + k * 3 + (k % 2) * 8, 10, 0.6, INK); leaf(g, 34, 45, 20, 0.05, INK, 0.12); shape(g, 'M96 26 Q108 14 118 16 Q108 24 106 36 Z', INK); shape(g, 'M99 27 Q107 19 113 18.6 Q106 25 104 33 Z', RED); shape(g, 'M10 36 Q0 24 -2 30 M8 38 Q-4 34 -4 40', null, INK, 1.6);
    });
    out.maw = sheet(84, 34, (g) => { shape(g, 'M80 6 L78 24 Q50 34 20 22 L2 14 L8 8 Z', INK); shape(g, 'M74 12 L73 21 Q48 27 24 18 L14 13 Z', GREEN); for (let k = 0; k < 5; k++) shape(g, `M${14 + k * 8} 9 l3 -8 l3.4 8 Z`, INK); });
    out.scale = sheet(56, 64, (g) => { shape(g, 'M4 18 Q28 6 52 18 L52 46 Q28 58 4 46 Z', INK); shape(g, 'M7 21 Q28 11 49 21 L49 33 Q28 27 7 33 Z', GREEN); shape(g, 'M7 37 Q28 31 49 37 L49 43 Q28 53 7 43 Z', GOLD); for (let k = 0; k < 3; k++) { leaf(g, 14 + k * 14, 24, 9, 1.57, INK, 0.4); shape(g, `M${14 + k * 14} 36 v11`, null, INK, 1.6); } shape(g, 'M16 15 L26 0 L36 13 Z', INK); shape(g, 'M21 12.5 L26 5 L31 12 Z', RED); });
    out.wing = sheet(130, 110, (g) => { shape(g, 'M8 104 Q10 40 60 4 Q58 24 70 30 Q84 14 108 14 Q98 30 104 42 Q116 36 128 42 Q112 52 108 66 Q116 68 118 76 Q70 72 40 104 Z', INK); shape(g, 'M14 98 Q18 46 55 14 Q54 28 60 36 Q34 60 22 96 Z', PLUM); shape(g, 'M26 95 Q40 60 64 38 Q82 22 98 20 Q92 32 96 44 Q58 58 34 94 Z', RED); shape(g, 'M38 94 Q62 60 98 49 Q106 46 116 45 Q104 54 101 65 Q66 68 44 94 Z', PLUM); });
    out.flame = sheet(150, 60, (g) => { shape(g, 'M148 26 Q100 8 60 12 Q30 14 2 2 Q18 20 8 24 Q22 30 4 40 Q30 40 22 54 Q50 44 70 48 Q110 50 148 34 Z', '#c8230c'); shape(g, 'M146 28 Q100 14 62 18 Q38 20 22 14 Q30 24 26 27 Q34 32 24 40 Q48 36 70 42 Q110 44 146 32 Z', '#ff8a1c'); shape(g, 'M144 29 Q100 22 66 25 Q52 26 44 26 Q52 30 48 34 Q70 32 100 36 Q124 36 144 31 Z', '#fff2a8'); });
    // The bars of the gate.
    out.bars = sheet(100, 172, (g) => { for (let k = 0; k < 6; k++) { shape(g, `M${8 + k * 16} 0 h5 V158 l-2.5 10 l-2.5 -10 Z`, INK); } for (let k = 0; k < 7; k++) shape(g, `M0 ${12 + k * 23} h100 v5 h-100 Z`, INK); for (let k = 0; k < 6; k++) for (let j = 0; j < 7; j++) dot(g, 10.5 + k * 16, 14.5 + j * 23, 2, GOLD); });
    return out;
  }
  const GROUND = 216, GATE = { x: 466, w: 100, top: 74 };
  // Everything behind the puppets: the sky in dyed paper, hills, a town, and the wall with its hole.
  function backdrop(g) {
    const sky = g.createLinearGradient(0, 0, 0, GROUND); [['#2b3aa8', 0], ['#5a4fb4', 0.38], ['#d77a78', 0.72], ['#ffd28c', 1]].forEach(([c, k]) => sky.addColorStop(k, c)); g.fillStyle = sky; g.fillRect(0, 0, W, STAGE);
    dot(g, 150, 72, 27, '#fff8e2'); g.globalAlpha = 0.18; dot(g, 141, 66, 5, '#8a7a90'); dot(g, 158, 80, 7, '#8a7a90'); dot(g, 160, 62, 3, '#8a7a90'); g.globalAlpha = 1;
    const random = U.rng(9); for (let k = 0; k < 34; k++) dot(g, random() * W, 22 + random() * 90, 0.7 + random() * 0.9, '#fff');
    shape(g, 'M0 170 Q60 120 120 158 Q170 128 230 166 Q300 134 370 172 L370 220 L0 220 Z', '#80508c'); shape(g, 'M0 190 Q80 158 170 186 Q250 164 330 190 Q420 170 640 194 L640 220 L0 220 Z', '#54305e');
    shape(g, 'M40 146 l0 -26 l4 0 l0 -5 l5 0 l0 5 l5 0 l0 -5 l5 0 l0 5 l4 0 l0 26 Z M66 150 l0 -40 l8 -14 l8 14 l0 40 Z', '#54305e'); dot(g, 74, 118, 2, GOLD); dot(g, 51, 130, 1.7, GOLD);
    // clouds, cut in curls
    for (const [x, y, s] of [[255, 60, 1], [330, 104, 0.7], [36, 40, 0.8]]) { g.save(); g.translate(x, y); g.scale(s, s); shape(g, 'M-44 8 Q-48 -4 -34 -5 Q-30 -18 -14 -12 Q-4 -24 10 -13 Q26 -18 30 -5 Q46 -5 44 8 Z', '#4b3a86'); shape(g, 'M-30 3 Q-24 -7 -16 0 M-6 2 Q0 -12 10 -3 M18 3 Q24 -5 32 2', null, '#e7b7c0', 2.2); g.restore(); }
    // the town behind the gate
    const x = GATE.x; shape(g, `M${x - 4} ${GATE.top - 40} h108 V${GROUND} h-108 Z`, '#e08a4a'); g.save(); g.beginPath(); g.rect(x, GATE.top - 30, GATE.w, 180); g.clip();
    [[-4, 118, 34, '#7a2f3f'], [24, 98, 30, '#5a2a52'], [52, 124, 28, '#7a2f3f'], [74, 106, 34, '#5a2a52']].forEach(([a, b, w, c], k) => { shape(g, `M${x + a} ${GROUND} V${b + 18} L${x + a + w / 2} ${b - 6} L${x + a + w} ${b + 18} V${GROUND} Z`, c); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { g.fillStyle = (j + i + k) % 4 ? '#ffe27a' : '#b8563a'; g.fillRect(x + a + 6 + i * (w - 18), b + 25 + j * 21, 7, 11); } }); shape(g, `M${x} 128 Q${x + 50} 150 ${x + 100} 124`, null, INK, 1.4); for (let k = 0; k < 7; k++) shape(g, `M${x + 6 + k * 14} ${132 + Math.sin(k / 6 * 3.14) * 9} l8 0 l-4 10 Z`, [RED, GOLD, TEAL][k % 3]); g.restore();
  }
  // The wall, the tree and the ground are leather too, close to the cloth.
  function nearSet(g) {
    const x = GATE.x, t = GATE.top; g.fillStyle = INK; const wall = new Path2D(`M${x - 34} ${GROUND + 4} V44 h-6 V26 h14 v8 h10 v-8 h14 v8 h12 v-8 h14 v8 h12 v-8 h14 v8 h12 v-8 h14 v8 h12 v-8 h14 v8 h12 v-8 h14 V44 h-4 V${GROUND + 4} Z M${x} ${GROUND + 4} V${t + 34} Q${x} ${t} ${x + 50} ${t - 6} Q${x + 100} ${t} ${x + 100} ${t + 34} V${GROUND + 4} Z`); g.fill(wall, 'evenodd');
    for (let k = 0; k < 7; k++) { const a = Math.PI * (1 - k / 6), px = x + 50 + Math.cos(a) * 61, py = t + 36 - Math.sin(a) * 50; leaf(g, px, py, 15, -a + 1.57, k % 2 ? RED : GOLD, 0.4); }
    for (let k = 0; k < 6; k++) { flower(g, x - 17, 62 + k * 26, 8.5, k % 2 ? TEAL : GOLD, CREAM); flower(g, x + 121, 62 + k * 26, 8.5, k % 2 ? GOLD : TEAL, CREAM); } for (let k = 0; k < 11; k++) leaf(g, x - 26 + k * 15.4, 45, 11, 0, k % 2 ? PLUM : GREEN, 0.42);
    // tree
    shape(g, `M22 ${GROUND + 4} Q40 170 34 130 Q30 100 8 84 M35 140 Q44 110 66 98 M34 128 Q26 96 36 62 M36 90 Q46 76 60 70 M22 104 Q12 104 2 112 M52 106 Q64 108 74 120`, null, INK, 5); shape(g, `M12 ${GROUND + 4} Q34 200 36 150 L44 150 Q42 200 62 ${GROUND + 4} Z`, INK); const r = U.rng(4); for (let k = 0; k < 46; k++) { const a = r() * 6.28, d = Math.sqrt(r()), px = 36 + Math.cos(a) * d * 46, py = 82 + Math.sin(a) * d * 40, tilt = r() * 3.14; leaf(g, px, py, 17, tilt, INK, 0.36); leaf(g, px, py, 11.5, tilt, [RED, GOLD, '#f07a28', GREEN][Math.floor(r() * 4)], 0.36); }
    shape(g, `M0 ${GROUND + 2} Q160 ${GROUND - 5} 320 ${GROUND + 1} T640 ${GROUND} V${STAGE} H0 Z`, INK); for (let k = 0; k < 30; k++) shape(g, `M${8 + k * 21.7} ${GROUND + 2} q-3 -9 -7 -11 q5 2 8 7 q0 -9 4 -13 q-1 8 1 14 q3 -5 7 -6 q-5 4 -6 10 Z`, INK);
  }

  // ---------------------------------------------------------------- the lamp and the cloth
  const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const FRAG = `
    precision highp float; varying vec2 vUv; uniform sampler2D uFar, uNear; uniform float uTime, uLamp, uCurtain, uSnow; uniform vec3 uFire; uniform vec2 uLight;
    const vec2 SIZE = vec2(${W}.0, ${STAGE}.0);
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    vec3 far(vec2 p) { vec3 s = vec3(0.0); for (int k = 0; k < 9; k++) { float a = float(k) * 2.4, r = sqrt(float(k) / 9.0) * 1.7; s += texture2D(uFar, (p + vec2(cos(a), sin(a)) * r) / SIZE).rgb; } return s / 9.0; }
    // Close to the cloth a puppet is sharp. The flame is not a point, so every edge has a soft one around it.
    vec3 near(vec2 p, float soft) { vec3 s = texture2D(uNear, p / SIZE).rgb * 15.0; for (int k = 1; k < 13; k++) { float a = float(k) * 2.4, r = sqrt(float(k) / 12.0) * soft; s += texture2D(uNear, (p + vec2(cos(a), sin(a)) * r) / SIZE).rgb; } return s / 27.0; }
    float flakes(vec2 p) { float s = 0.0; for (int k = 0; k < 4; k++) { float n = float(k), cell = 26.0 + n * 9.0; vec2 q = p + vec2(sin(uTime * 0.7 + n * 2.0 + p.y * 0.02) * 9.0 + uTime * (6.0 + n * 3.0), uTime * (34.0 + n * 11.0)); vec2 i = floor(q / cell), f = fract(q / cell) - 0.5, o = vec2(hash(i + n * 7.0), hash(i + n * 13.0 + 3.0)) - 0.5; float d = length((f - o * 0.7) * cell); s += smoothstep(2.6 - n * 0.3, 0.8, d) * step(0.35, hash(i + n * 31.0)); } return min(s, 1.0); }
    float edge(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main() {
      vec2 p = vUv * SIZE; vec2 sway = vec2(noise(p * 0.012 + uTime * 0.25) - 0.5, noise(p * 0.014 - uTime * 0.2) - 0.5) * 2.2;
      vec2 lamp = vec2(320.0, 150.0) + uLight * 9.0; float d = length((p - lamp) / vec2(420.0, 300.0)); float flick = 0.93 + 0.07 * noise(vec2(uTime * 7.0, 1.0)) + 0.03 * sin(uTime * 23.0);
      vec3 light = mix(vec3(1.62, 1.30, 0.92), vec3(0.50, 0.20, 0.085), smoothstep(0.0, 1.05, d)) * uLamp * flick; vec2 f = p - uFire.xy; light += vec3(2.0, 0.75, 0.16) * uFire.z * exp(-dot(f, f) / 9000.0);
      vec3 c = far(p + sway + (p - lamp) * 0.004 - uLight * 5.0); vec3 leather = near(p + sway * 0.8 - uLight * 1.5, 3.6); float white = flakes(p) * uSnow; c = mix(c, vec3(1.35), white * 0.85); leather = mix(leather, vec3(1.0), white * 0.35);
      c *= leather; c = light * c + light * vec3(0.012, 0.005, 0.003); // the cloth itself glows a little
      vec2 t = p * 2.1; float weave = 0.975 + 0.025 * sin(t.x * 3.14159) * sin(t.y * 3.14159); weave *= 0.94 + 0.12 * noise(p * vec2(0.9, 0.05)) * noise(p * vec2(0.05, 0.9)) * 2.0; weave *= 1.0 - 0.14 * smoothstep(2.0, 0.0, abs(p.x - 213.0 - sway.x)) - 0.14 * smoothstep(2.0, 0.0, abs(p.x - 430.0 - sway.x)); c *= weave;
      // wooden frame
      float e = edge(p - SIZE * 0.5, SIZE * 0.5 - vec2(12.0, 11.0), 12.0); c *= mix(1.0, 0.55, smoothstep(-16.0, 0.0, e));
      if (e > 0.0) { float grain = noise(p * vec2(0.05, 0.9) + noise(p * 0.03) * 4.0); vec3 wood = mix(vec3(0.085, 0.034, 0.018), vec3(0.17, 0.075, 0.035), grain); wood += vec3(0.62, 0.30, 0.09) * uLamp * exp(-e * 0.55) * 0.8 + vec3(0.7, 0.45, 0.16) * smoothstep(1.2, 0.0, abs(e - 5.5)) * 0.35; c = wood; }
      // velvet
      float side = min(p.x, SIZE.x - p.x), open = mix(330.0, 24.0 + 9.0 * sin(p.y * 0.016 + 0.6), uCurtain) + 2.0 * sin(p.y * 0.05 + uTime * 1.4) * (1.0 - uCurtain); 
      float hem = 246.0 + 5.0 * abs(sin(p.x * 0.0785)); hem = 24.0 + 9.0 * abs(sin(p.x * 0.0545)); float top = SIZE.y - p.y;
      float curtain = smoothstep(1.0, -1.0, side - open), valance = smoothstep(1.0, -1.0, top - hem);
      float u = side / max(open, 1.0), fold = 0.5 + 0.5 * sin(u * mix(58.0, 15.0, uCurtain) + 0.8 * sin(p.y * 0.02)); vec3 velvet = vec3(0.50, 0.022, 0.035) * (0.10 + 0.95 * fold * fold) * (0.45 + 0.75 * smoothstep(284.0, 0.0, p.y)); velvet += vec3(0.95, 0.55, 0.16) * smoothstep(3.0, 1.5, abs(side - open + 4.0)) * 0.6 * (0.5 + 0.5 * fold); velvet += vec3(0.75, 0.40, 0.12) * smoothstep(3.0, 1.0, abs(p.y - 14.0)) * 0.5;
      c *= 1.0 - 0.55 * smoothstep(20.0, 0.0, side - open) * (1.0 - curtain); c = mix(c, velvet, curtain);
      float f2 = 0.5 + 0.5 * sin(p.x * 0.327); vec3 cloth = vec3(0.46, 0.018, 0.032) * (0.18 + 0.75 * f2 * f2) * (0.6 + 0.4 * top / hem); cloth += vec3(1.0, 0.60, 0.18) * smoothstep(2.6, 1.2, abs(top - hem + 4.0)) * (0.55 + 0.45 * sin(p.x * 1.6)); c *= 1.0 - 0.5 * smoothstep(14.0, 0.0, top - hem) * (1.0 - valance); c = mix(c, cloth, valance);
      c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.22); gl_FragColor = vec4(pow(clamp(c * 1.12, 0.0, 1.0), vec3(1.0 / 1.75)) + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
    }`;
  let stage;
  function open() {
    if (stage) return stage; if (!T || !GL.ok()) return null;
    const make = () => { const c = document.createElement('canvas'); c.width = W * SIZE; c.height = STAGE * SIZE; const g = c.getContext('2d'); g.scale(SIZE, SIZE); g.fillStyle = '#fff'; g.fillRect(0, 0, W, STAGE); const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; return { c, g, t }; };
    const far = make(), set = make(), near = make(); backdrop(far.g); far.t.needsUpdate = true; set.g.clearRect(0, 0, W, STAGE); nearSet(set.g); const v = (value) => ({ value });
    const u = { uFar: v(far.t), uNear: v(near.t), uTime: v(0), uLamp: v(1), uCurtain: v(0), uSnow: v(0), uFire: v(new T.Vector3()), uLight: v(new T.Vector2()) }, scene = new T.Scene(), m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, depthTest: false })); m.frustumCulled = false; scene.add(m);
    return (stage = { near, set, u, scene, camera: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), art: puppets() });
  }
  // One part of a puppet, turned around its joint.
  const part = (g, s, x, y, jx, jy, turn = 0, flip = 1, size = 1) => { g.save(); g.translate(x, y); g.scale(flip * size, size); g.rotate(turn); g.drawImage(s.c, -jx, -jy, s.w, s.h); g.restore(); };
  const rod = (g, x, y, lean = 0) => { g.save(); g.globalAlpha = 0.5; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, STAGE); g.stroke(); g.restore(); };

  function perform(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = '#3a1c14'; ctx.fillRect(0, 0, W, STAGE); return; }
    const { near, set, u, art } = s, g = near.g, p = S.play, t = S.t, limp = S.limp; g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, W, STAGE);
    // gate
    g.save(); g.beginPath(); g.rect(GATE.x, GATE.top - 8, GATE.w, GROUND - GATE.top + 12); g.clip(); part(g, art.bars, GATE.x, GROUND - 168 - p.gate * 132 + Math.sin(t * 38) * (p.gate > 0.01 && p.gate < 0.99 ? 0.9 : 0), 0, 0); g.restore();
    g.drawImage(set.c, 0, 0, W, STAGE);
    // the dragon flies in over the wall
    if (p.dragon >= 0) {
      const a = p.dragon, come = ease(a / 1.3) * (1 - ease((a - 4.1) / 1.1)), hx = lerp(790, 338, come), wave = (k) => 84 + Math.sin(k * 0.62 - t * 2.4) * 15 * Math.min(1, k * 0.4) - Math.sin(k * 0.28) * 34;
      const flap = Math.sin(t * 5.2); part(g, art.wing, hx + 178, wave(4) - 4, 20, 104, -0.25 + flap * 0.32, 1, 1.02); for (let k = 13; k > 0; k--) { const x = hx + 30 + k * 27, y = wave(k), y2 = wave(k + 1); part(g, art.scale, x, y, 28, 32, Math.atan2(y2 - y, 27), 1, 1.08 - k * 0.045); }
      part(g, art.wing, hx + 150, wave(4) + 2, 20, 104, 0.15 + flap * 0.38, 1, 0.9); const roar = ease((a - 1.5) * 3) * (1 - ease((a - 3.4) * 3)), hy = wave(0) + 2; p.roar = roar; p.head = [hx - 70, hy + 10];
      if (roar > 0.02) { g.save(); g.globalAlpha = roar; part(g, art.flame, hx - 60, hy + 6, 148, 30, -0.30 + 0.05 * Math.sin(t * 17), 1, 0.95 + 0.10 * Math.sin(t * 29)); g.restore(); } part(g, art.maw, hx + 2, hy + 4, 76, 10, -roar * 0.42 - 0.04); part(g, art.dragon, hx, hy, 90, 50, roar * 0.16);
    } else p.roar = 0;
    // the guard
    const talk = S.mode === 'say' && S.guard && t < S.until - 0.7 ? Math.max(0, Math.sin((t - S.saidAt) * 15)) : 0, gx = 414 + p.gate * -26, fear = p.fear, by = GROUND + 2 + fear * 13 + limp * 9 + Math.sin(t * 1.7) * 0.8; rod(g, gx - 6, by - 60, -14); rod(g, gx + 22, by - 90, 30);
    part(g, art.spear, gx + 34 + limp * 8, by - 62, 20, 120, 0.04 + limp * 0.5 + fear * 0.25 + p.gate * 0.1); part(g, art.guard, gx, by, 60, 151, limp * 0.10 + fear * 0.05 * Math.sin(t * 30), 1, 0.98); const nod = -limp * 0.65 + talk * 0.05 + Math.sin(t * 1.1) * 0.02 - fear * 0.25;
    part(g, art.jaw, gx - 5, by - 93 + limp * 6, 30, 5, nod - 0.02 - talk * 0.22); part(g, art.guardHead, gx + 1, by - 86 + limp * 6, 46, 72, nod); part(g, art.arm, gx + 27, by - 88, 15, 8, -0.5 - limp * -0.4 - (S.mode === 'say' && S.guard ? 0.15 * Math.sin(t * 4) : 0) - p.gate * 0.7);
    // the traveler
    const pace = p.pace, hx = 208 + p.hero, hop = Math.abs(Math.sin(t * 7)) * 5 * pace, hy = GROUND + 2 - hop + fear * 12 + limp * 8, bow = p.bow, face = p.hero < p.last - 0.05 ? -1 : p.hero > p.last + 0.05 ? 1 : p.face || 1; p.face = face; p.last = p.hero; rod(g, hx, hy - 60, -10); rod(g, hx + 34 * face, hy - 60, 26 * face);
    for (const k of [0, 1]) part(g, art.leg, hx - 5 + k * 10, hy - 34, 10, 4, Math.sin(t * 7 + k * 3.14) * 0.5 * pace, face); part(g, art.lantern, hx + 9 * face, hy - 78 + bow * 3, 9, 11, 0.12 * Math.sin(t * 1.9) - bow * 0.45 + limp * 0.8, face);
    part(g, art.hero, hx, hy, 46, 129, bow * 0.13 + limp * 0.12 + 0.02 * Math.sin(t * 1.4), face); part(g, art.heroHead, hx + (2 + bow * 9) * face, hy - 78 + bow * 4 + limp * 5, 40, 55, bow * 0.38 + limp * 0.6 + 0.03 * Math.sin(t * 1.3 + 1), face);
    near.t.needsUpdate = true; u.uTime.value = t % 600; u.uLamp.value = S.lamp; u.uCurtain.value = S.curtain; u.uSnow.value = p.snowing; u.uFire.value.set((p.head?.[0] ?? 0) - 40, STAGE - (p.head?.[1] ?? 0), p.roar * (0.8 + 0.2 * Math.sin(t * 31))); u.uLight.value.set(Math.sin(t * 0.8), Math.sin(t * 1.27) * 0.6);
    const r = GL.get(), pw = Math.min(1280, ctx.canvas.width), ph = Math.round(pw * STAGE / W); r.setSize(pw, ph, false); r.setViewport(0, 0, pw, ph); r.render(s.scene, s.camera); ctx.drawImage(r.domElement, 0, 0, W, STAGE);
  }

  // ---------------------------------------------------------------- the page under the stage
  const MONO = '"Departure Mono", ui-monospace, monospace';
  const write = (ctx, words, x, y, size, color, align = 'left', weight = 600, family) => { ctx.font = U.font(size, weight, family); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(words, x, y); return ctx.measureText(words).width; };
  const box = (ctx, x, y, w, h, r, fill, edge) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1; } };
  // Colors for the parts of a line.
  const PARTS = /(".*"|\{.*?\}|\[.*?\]|===|->|~|VAR|\btrue\b|\bfalse\b|^\s*[*+]|\w+\(\))/g;
  const paint = (word) => (/^"/.test(word) ? C.ink : /^\{|true|false/.test(word) ? C.yellow : /^\[/.test(word) ? C.blue : /\(\)$/.test(word) ? C.teal : /===|->|~|VAR|[*+]/.test(word) ? C.violet : C.ink);
  function code(ctx, words, x, y, size, dim) { let at = x; for (const w of words.split(PARTS)) if (w) at += write(ctx, w, at, y, size, dim || paint(w), 'left', 400, MONO); return at; }
  const WIDE = W - SIDE - 8;
  const slots = (S) => (S.edit ? S.lines.find((l) => l.id === S.edit).ways.map((words, k) => ({ k, words, y: TOP + 56 + k * 52, h: 46 })) : choices(S).map((c, k) => ({ c, y: TOP + 26 + k * 52, h: 46 })));
  const BUTTON = { y: TOP + 314, h: 44 }, FACT = { y: TOP + 246, h: 56 };
  function touched(S, P, m) {
    if (m.y < STAGE) { if (S.mode === 'say') S.until = Math.min(S.until, S.t); S.edit = null; return; }
    if (m.x > SIDE - 6) {
      const slot = slots(S).find((o) => m.y > o.y - 3 && m.y < o.y + o.h + 3);
      if (S.edit) { if (slot) rewrite(S, P, S.edit, slot.k); S.edit = null; } else if (slot) choose(S, slot.c); else if (m.y > BUTTON.y - 4 && m.y < BUTTON.y + BUTTON.h + 6) addCheese(S, P); return;
    }
    const k = Math.floor((m.y - TOP) / ROW), near = [0, 1, -1].map((d) => S.lines[k + d]).find((l) => l && l.ways.length > 1); S.edit = near && near.id !== S.edit ? near.id : null;
  }
  function page(ctx, S, P) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, STAGE, W, H - STAGE);
    S.lines.forEach((l, k) => {
      const y = TOP + k * ROW, bad = S.jam?.id === l.id, live = S.now === l.id && S.mode !== 'end', base = y + 15.5; if (S.edit === l.id) box(ctx, 34, y, SIDE - 46, ROW, 5, null, C.ink); else if (bad) box(ctx, 34, y, SIDE - 46, ROW, 5, C.bad + '38'); else if (live) box(ctx, 34, y, SIDE - 46, ROW, 5, C.ink + '2e'); else if (S.mark?.id === l.id || (S.mark?.id === 'cheese' && ['smell', 'beast', 'again'].includes(l.id))) box(ctx, 34, y, SIDE - 46, ROW, 5, C.good + Math.round(clamp(S.mark.t, 0, 1) * 70).toString(16).padStart(2, '0'));
      write(ctx, String(k + 1), 27, base, 15, bad ? C.bad : S.heard.has(l.id) ? C.good : C.line, 'right', 400, MONO); const words = l.ways[l.way], end = code(ctx, words, CODE, base, TYPE, bad ? C.bad : null); if (l.ways.length > 1 && S.edit !== l.id) { ctx.strokeStyle = C.mute + '90'; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(CODE + (words.length - words.trimStart().length) * TYPE * 0.636, y + 19); ctx.lineTo(end, y + 19); ctx.stroke(); ctx.setLineDash([]); }
    });
    if (S.edit) {
      const l = S.lines.find((x) => x.id === S.edit), n = S.lines.indexOf(l) + 1; write(ctx, `Line ${n} says`, SIDE, TOP + 19, 19, C.ink, 'left', 700); write(ctx, WHY[l.id], SIDE, TOP + 43, 15.5, C.mute, 'left', 500);
      for (const o of slots(S)) { const on = o.k === l.way; box(ctx, SIDE, o.y, WIDE, o.h, 10, on ? C.ink : C.bg2, on ? null : C.line); const words = o.words.trim(); let size = TYPE; ctx.font = U.font(size, 400, MONO); size *= Math.min(1, (WIDE - 20) / ctx.measureText(words).width); if (size < 14) { const cut = words.indexOf(' ', words.length / 2 - 2); code(ctx, words.slice(0, cut), SIDE + 10, o.y + 20, 15, on ? C.bg : null); code(ctx, words.slice(cut + 1), SIDE + 10, o.y + 38, 15, on ? C.bg : null); } else code(ctx, words, SIDE + 10, o.y + 29, size, on ? C.bg : null); }
      return;
    }
    const ready = S.mode === 'wait'; write(ctx, ready ? 'Your choices' : 'Choices at this gate', SIDE, TOP + 15, 17, ready ? C.ink : C.mute);
    for (const o of slots(S)) { const no = offered(S, o.c), hot = ready && !no; box(ctx, SIDE, o.y, WIDE, o.h, 12, hot ? C.ink : C.bg2, hot ? null : C.line); if (no) { write(ctx, o.c.label, SIDE + 14, o.y + 20, 17, C.mute); write(ctx, no, SIDE + 14, o.y + 38, 14.5, C.bad, 'left', 500); } else write(ctx, o.c.label, SIDE + 14, o.y + 30, 19, hot ? C.bg : C.mute); }
    const known = S.vars.knows_name; box(ctx, SIDE, FACT.y, WIDE, FACT.h, 12, C.yellow + Math.round(20 + S.flash * 90).toString(16).padStart(2, '0')); write(ctx, 'knows_name', SIDE + 14, FACT.y + 35, TYPE, C.yellow, 'left', 400, MONO); write(ctx, String(known), W - 22, FACT.y + 35, TYPE, known ? C.good : C.mute, 'right', 400, MONO);
    const has = S.lines.some((l) => l.id === 'cheese'); box(ctx, SIDE, BUTTON.y, WIDE, BUTTON.h, 22, null, C.good); write(ctx, has ? 'Take the cheese out' : 'Write a new choice', SIDE + WIDE / 2, BUTTON.y + 29, 18, C.good, 'center');
  }
  function words(ctx, S) {
    if (S.jam) { const text = `Line ${S.jam.n}: ${S.jam.words}`; ctx.font = U.font(24, 700); const w = ctx.measureText(text).width + 48; box(ctx, W / 2 - w / 2, 112, w, 54, 14, C.bg + 'f2', C.bad); write(ctx, text, W / 2, 147, 24, C.bad, 'center', 700); return; }
    if (S.mode === 'end' && S.curtain < 0.25) { write(ctx, 'The end', W / 2, 142, 34, C.yellow, 'center', 700); write(ctx, `${S.lines.filter((l) => S.heard.has(l.id)).length} of ${S.lines.length} lines played so far`, W / 2, 174, 19, C.ink, 'center'); }
    if (S.mode === 'say') { const text = S.words.slice(0, Math.ceil((S.t - S.saidAt) * 36)), a = clamp((S.until - S.t) * 6, 0, 1); ctx.globalAlpha = a; write(ctx, text, W / 2, 256, 25, S.guard ? '#ffd58a' : C.ink, 'center', 600); ctx.globalAlpha = 1; }
  }

  // ---------------------------------------------------------------- a hand that plays, writes, breaks and repairs
  const TOUR = [['pick', 'ask'], ['pick', 'call'], ['end'], ['way', 'do', 2], ['pick', 'ask'], ['pick', 'call'], ['end'], ['pick', 'ask'], ['way', 'back', 2], ['hold', 2.6], ['way', 'back', 0], ['pick', 'call'], ['cheese'], ['pick', 'cheese'], ['way', 'call', 1], ['way', 'do', 0], ['pick', 'call'], ['end'], ['way', 'call', 0], ['pick', 'walk'], ['end'], ['cheese']];
  function selfPlay(S, P, dt) {
    S.hand ||= { x: W * 0.6, y: H + 30 }; const [kind, id, way = 0] = TOUR[S.step % TOUR.length], next = () => { S.step++; S.goal = null; S.handAt = S.t; }; let to = null, act = null;
    if (kind === 'pick') { if (S.mode === 'jam') { next(); return; } if (S.edit) S.edit = null; if (S.mode === 'wait' && S.t - S.handAt > 0.2) { const o = slots(S).find((x) => x.c?.id === id); if (!o || offered(S, o.c)) { next(); return; } to = [SIDE + 170, o.y + 30]; act = () => { choose(S, o.c); next(); }; } }
    else if (kind === 'end') { if (S.mode === 'end' && S.t > S.until - 0.5) next(); }
    else if (kind === 'hold') { if (S.t - S.handAt > id) next(); }
    else if (kind === 'cheese') { if (S.mode === 'wait') { to = [SIDE + 170, BUTTON.y + 28]; act = () => { addCheese(S, P); next(); }; } }
    else if (S.mode !== 'end' && S.curtain > 0.9) { if (S.edit !== id) { to = [250, TOP + (S.lines.findIndex((l) => l.id === id) + 0.7) * ROW]; act = () => { S.edit = id; S.goal = null; S.handAt = S.t; }; } else { const o = slots(S)[way]; to = [SIDE + 170, o.y + 30]; act = () => { rewrite(S, P, id, way); S.edit = null; next(); }; } }
    const aim = to || [W * 0.6, H + 30]; S.hand.x = toward(S.hand.x, aim[0], 5, dt); S.hand.y = toward(S.hand.y, aim[1], 5, dt);
    if (act && Math.hypot(S.hand.x - aim[0], S.hand.y - aim[1]) < 3) act();
  }

  define('dialogue-scripting', {
    h: H, fidelity: 'playable',
    play: { controls: 'pick, or rewrite a line', tap: 'Tap' },
    hint: 'Play the scene with the buttons on the right. Then tap an underlined line and give it other words: another name, another jump, another call to the game. The show follows at once, even in the middle of the scene. Send a jump to a knot that does not exist and see how you find out. Green numbers are lines that have been played.',
    modelNote: 'The parser reads a small part of the ink language. Real ink also wants a line that declares each call to the game, and it has much more: gathers, tunnels, lists. In a game you would use ink or Yarn Spinner and write no parser.',
    params: [{ k: 'check', label: 'Mistakes are found', type: 'select', options: CHECK, v: CHECK[0] }],
    init() {
      const S = { t: 0, lines: SCRIPT(), heard: new Set(['var']), play: { gate: 0, dragon: -1, snow: 0, snowing: 0, walk: 0, hero: 0, last: 0, bow: 0, fear: 0, pace: 0 }, curtain: 0, lamp: 1, limp: 0, flash: 0, step: 0, handAt: 0, quiet: 0, edit: null, hand: null };
      S.book = parse(S.lines); begin(S); S.mode = 'pause'; S.until = 1.0; return S;
    },
    update(S, dt, P, I) {
      S.t += dt; const p = S.play;
      if (S.checked !== P.check) { if (S.checked) { S.touched = null; edited(S, P); } S.checked = P.check; }
      if (I.auto) { if (S.t > S.quiet) selfPlay(S, P, dt); } else { S.hand = null; S.quiet = S.t + 12; if (I.mouse.clicked) touched(S, P, I.mouse); choices(S).forEach((c, k) => { if (I.pressed.has(`Digit${k + 1}`)) choose(S, c); }); }
      if (S.edit && S.mode !== 'jam') S.until += dt, S.saidAt += dt; // the show waits for the writer
      else if (S.mode === 'end' ? S.t > S.until : ['go', 'say', 'pause'].includes(S.mode) && S.t >= S.until) { if (S.mode === 'end') { begin(S); S.mode = 'pause'; S.until = S.t + 0.9; } else step(S); }
      const ended = S.mode === 'end', far = S.until - S.t; S.curtain = toward(S.curtain, ended && far < 2.9 ? 0 : 1, ended ? 3.2 : 2.2, dt); S.lamp = toward(S.lamp, S.jam ? 0.34 : 1, S.jam ? 9 : 4, dt); S.limp = toward(S.limp, S.jam ? 1 : 0, S.jam ? 7 : 5, dt); S.flash = Math.max(0, S.flash - dt * 0.9); if (S.mark && (S.mark.t -= dt * 0.7) <= 0) S.mark = null;
      if (S.jam) return;
      p.gate = clamp(p.gate + (S.shows === 'open_gate' ? dt / 1.7 : 0), 0, 1); if (p.dragon >= 0 && (p.dragon += dt) > 5.3) p.dragon = -1; p.snowing = toward(p.snowing, p.snow, 1.2, dt); p.fear = toward(p.fear, p.dragon > 0.5 && p.dragon < 4.3 ? 1 : 0, 6, dt); p.bow = toward(p.bow, S.mode === 'pause' && S.now && ['ask', 'call', 'cheese'].includes(S.now) ? 1 : 0, 6, dt);
      const goal = p.walk ? -290 : p.gate > 0.8 ? 310 : 0, was = p.hero; p.hero += clamp(goal - p.hero, -120 * dt, 105 * dt); p.pace = toward(p.pace, Math.abs(p.hero - was) > 0.01 ? 1 : 0, 9, dt);
    },
    draw(ctx, S, P) {
      perform(ctx, S); page(ctx, S, P); words(ctx, S); if (S.hand && S.hand.y < H + 16) U.pointer(ctx, S.hand.x, S.hand.y);
      U.captions = [{ color: C.violet, caption: '-> jumps to a knot. * offers a choice once, + every time. { } decides if it is offered. ~ sets a variable or calls the game.' }, { color: C.teal, caption: `The game lets this script call ${Object.keys(COMMANDS).map((n) => `${n}()`).join(', ')} and nothing else.` }];
    },
  });
})();
