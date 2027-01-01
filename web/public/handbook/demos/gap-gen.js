// Generators that follow rules: a text grammar, a mission graph turned into rooms, a level solver, and a build graph with a cache.
(() => {
  const { define, U } = window.Demo;
  const { C } = U;
  const shuffled = (list, random) => {
    const out = [...list];
    for (let k = out.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [out[k], out[j]] = [out[j], out[k]]; }
    return out;
  };
  // One full-width view with its name and its measured result in the header.
  const single = (ctx, H, lane, fn) => U.lanes(ctx, H, [lane], fn);
  // A param changed since the state was made.
  const changed = (S, P) => S.made !== JSON.stringify(P);

  // ---------------------------------------------------------------------------------------------- text-grammars
  // Entries are 'text with #symbols#', or [text, fact it needs]. Modifiers: a, s, cap.
  const FACT = {
    sword: (w) => w.held === 'sword', shield: (w) => w.held === 'shield', flask: (w) => w.held === 'flask', key: (w) => w.held === 'key',
    noSword: (w) => w.held !== 'sword', noShield: (w) => w.held !== 'shield', noFlask: (w) => w.held !== 'flask', noKey: (w) => w.held !== 'key',
    night: (w) => w.night, day: (w) => !w.night, hurt: (w) => w.hurt, well: (w) => !w.hurt,
  };
  const WHY = { sword: 'no sword', shield: 'no shield', flask: 'no flask', key: 'no key', noSword: 'has one', noShield: 'has one', noFlask: 'has one', noKey: 'has one', night: 'it is day', day: 'it is night', hurt: 'not hurt', well: 'is hurt' };
  const GREETING = {
    origin: ['#greet#, #hero#! #praise# #rumor# #sky#', '#greet#, #hero#. #sky# #praise# #rumor#', '#greet#, #hero#. #body# #praise# #rumor#'],
    greet: ['Halt', 'Well met', 'You there', 'Psst', 'Oh, it is you'],
    hero: ['Bramble', 'Osric', 'Tansy', 'Wick', 'Juniper', 'Mallow'],
    praise: [['Now that is #look.a# sword.', 'sword'], ['Point that sword at the floor.', 'sword'], ['Good #look# shield you carry.', 'shield'], ['Is that #drink# in the flask?', 'flask'], ['What does that #look# key open?', 'key']],
    look: ['old', 'fine', 'borrowed', 'ugly', 'honest'],
    drink: ['soup', 'ink', 'goose fat', 'holy water'],
    rumor: ['They say #hero# #deed#.', 'My cousin swears that #hero# #deed#.'],
    deed: ['wrestled #beast.a#', 'married #beast.a#', 'owes the miller six #goods.s#', 'was raised by #beast.s#'],
    beast: ['ogre', 'wolf', 'goose', 'angry cook', 'owl'],
    goods: ['goose', 'egg', 'loaf', 'penny'],
    sky: [['The gate stays shut until dawn.', 'night'], ['Dark night for a walk.', 'night'], ['Hot sun today.', 'day'], ['The market is open.', 'day']],
    body: [['You are bleeding on my floor.', 'hurt'], ['Sit down before you fall down.', 'hurt'], ['You look well rested.', 'well']],
  };
  const QUEST = {
    origin: ['#wealth#', '#protection#', '#knowledge#', '#comfort#'],
    wealth: ['I owe the miller money. #get.cap#. We sell the #thing# and split it.'],
    protection: ['#beast.a.cap# scares my hens. #get.cap#. Then wave the #thing# at it.'],
    knowledge: ['I study old things. #get.cap#. I only want to draw the #thing#.'],
    comfort: ['I sleep badly without my #thing#. #get.cap#.'],
    get: ['#go# and dig up the #thing#', '#go# and take the #thing# from #owner.a#', '#errand#, and #owner.a# will hand you the #thing#'],
    errand: ['#go# and feed #beast.a#', '#go# and mend the roof', '#errand#, then #go#'],
    go: ['go to the #place#', 'cross the river to the #place#', 'follow the geese to the #place#'],
    place: ['mill', 'chapel', 'old tower', ['day market', 'day'], ['night market', 'night']],
    thing: ['bell', 'silver spoon', ['sword', 'noSword'], ['shield', 'noShield'], ['key', 'noKey'], ['flask', 'noFlask']],
    owner: ['ogre', 'hermit', 'tax collector', 'angry cook'],
    beast: ['wolf', 'owl', 'goose', 'ogre'],
  };
  const KEPT = ['hero', 'thing'];
  const PLURAL = { goose: 'geese', wolf: 'wolves', loaf: 'loaves', penny: 'pennies' };
  const MOD = {
    a: (s) => `${/^([aeiou]|honest)/i.test(s) ? 'an' : 'a'} ${s}`,
    s: (s) => PLURAL[s] || `${s}s`,
    cap: (s) => s[0].toUpperCase() + s.slice(1),
  };
  const WORLDS = [{ held: 'flask', night: true, hurt: false }, { held: 'sword', night: false, hurt: true }, { held: 'key', night: true, hurt: true }, { held: 'shield', night: false, hurt: false }];
  const entry = (raw) => (Array.isArray(raw) ? { text: raw[0], needs: raw[1] } : { text: raw });
  // 'text #name.a# text' as a list of text and symbols
  const parse = (text, depth, bad) => text.split('#').map((part, k) => {
    if (k % 2 === 0) return { text: part, bad, age: 0 };
    const [name, ...mods] = part.split('.');
    return { name, mods, depth, bad, age: 0 };
  }).filter((token) => token.name || token.text);
  const MAX_DEPTH = 4; // deeper than this, a list may not call itself
  // How many different texts a symbol can become. A kept name counts once.
  function possible(grammar, name, world, checks, depth = 0, kept = new Set()) {
    if (kept.has(name)) return 1;
    const open = grammar[name].map(entry).filter((e) => (!checks || !e.needs || FACT[e.needs](world)) && (depth <= MAX_DEPTH || !e.text.includes(`#${name}#`)));
    const total = open.reduce((sum, e) => sum + parse(e.text, 0).filter((k) => k.name).reduce((n, k) => n * possible(grammar, k.name, world, checks, depth + 1, kept), 1), 0);
    if (KEPT.includes(name)) kept.add(name);
    return total;
  }
  function speech(P, turn, recent = {}) {
    const S = { made: JSON.stringify(P), turn, recent, random: U.rng(71 + turn * 13), grammar: P.kind === 'A quest' ? QUEST : GREETING, world: WORLDS[turn % 4], tokens: parse('#origin#', 0), saved: {}, first: {}, clock: 0, draw: null, done: 0, picks: 0 };
    S.many = possible(S.grammar, 'origin', S.world, P.facts);
    begin(S, P);
    return S;
  }
  // Find the next symbol and what its list offers now.
  function begin(S, P) {
    const at = S.tokens.findIndex((k) => k.name);
    if (at < 0) { S.draw = null; return; }
    const token = S.tokens[at], list = S.grammar[token.name].map(entry);
    list.forEach((e, k) => { e.k = k; e.out = Boolean(e.needs) && !FACT[e.needs](S.world); });
    let open = P.facts ? list.filter((e) => !e.out) : list;
    if (token.depth > MAX_DEPTH) open = open.filter((e) => !e.text.includes(`#${token.name}#`));
    const used = S.recent[token.name] || [], fresh = open.filter((e) => !used.includes(e.k)), pool = fresh.length ? fresh : open;
    S.draw = { at, token, list, pool, pick: pool[Math.floor(S.random() * pool.length)], kept: P.save && S.saved[token.name], t: 0 };
  }
  function replace(S, P) {
    const { at, token, pick, kept, list } = S.draw;
    const made = kept ? [{ text: kept, bad: token.bad, age: 0 }] : parse(pick.text, token.depth + 1, token.bad || pick.out);
    if (!kept) {
      S.recent[token.name] = [...(S.recent[token.name] || []), pick.k].slice(-Math.max(1, Math.floor(list.length / 2) - 1));
      S.picks++;
    }
    if (KEPT.includes(token.name)) {
      const value = made[0].text;
      if (P.save) S.saved[token.name] = value;
      if (S.first[token.name] && S.first[token.name] !== value) made[0].bad = true;
      S.first[token.name] ??= value;
      made[0].kept = true;
    }
    // "a" and a capital belong to the first word that comes out, a plural to the last one.
    for (const mod of token.mods) {
      const target = made[mod === 's' ? made.length - 1 : 0];
      if (target.name) target.mods = [...target.mods, mod]; else target.text = MOD[mod](target.text);
    }
    S.tokens.splice(at, 1, ...made);
    begin(S, P);
  }
  const tint = (depth) => [C.violet, C.info, C.yellow, C.pink, C.blue][depth % 5];
  // Words and symbols on lines. A symbol keeps the punctuation that follows it.
  function lay(ctx, tokens, width) {
    const groups = [[]];
    for (const token of tokens) {
      const parts = token.name ? [`#${token.name}#`] : token.text.split(/( )/).filter(Boolean);
      for (const part of parts) {
        if (part === ' ') { groups.push([]); continue; }
        ctx.font = token.name ? U.font(14, 400, U.MONO) : U.font(18, 600);
        groups[groups.length - 1].push({ token, part, w: ctx.measureText(part).width + (token.name ? 12 : 0) });
      }
    }
    let x = 0, line = 0;
    const out = [];
    for (const group of groups) {
      const w = group.reduce((a, p) => a + p.w, 0);
      if (x && x + w > width) { x = 0; line++; }
      for (const p of group) { out.push({ ...p, x, line }); x += p.w; }
      x += 6;
    }
    return { out, lines: line + 1 };
  }
  define('text-grammars', {
    h: 392, tip: 'Click to change what the traveler holds and start again',
    hint: 'Each colored name is a list. One entry replaces it, and that entry can hold more names. Turn off a switch and the pink words show what the speaker got wrong.',
    params: [
      { k: 'kind', label: 'Speaker says', type: 'select', options: ['A greeting', 'A quest'], v: 'A greeting', reset: true },
      { k: 'save', label: 'Keep a chosen name', type: 'bool', v: true, reset: true },
      { k: 'facts', label: 'Only lines that are true', type: 'bool', v: true, reset: true },
    ],
    init: (P) => speech(P, 0),
    update(S, dt, P, I) {
      if (changed(S, P)) { Object.assign(S, speech(P, S.turn)); return; }
      S.clock += dt;
      S.tokens.forEach((k) => { k.age += dt; });
      if (I.mouse.clicked) { Object.assign(S, speech(P, S.turn + 1, S.recent)); return; }
      if (S.draw) { S.draw.t += dt; if (S.draw.t > (S.draw.kept ? 0.55 : 0.75)) replace(S, P); }
      else { S.done += dt; if (S.done > 4.5) Object.assign(S, speech(P, S.turn + 1, S.recent)); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const w = S.world, wrong = S.tokens.filter((k, i) => k.bad && k.text && /\w/.test(k.text) && !S.tokens[i - 1]?.bad).length, talk = !S.draw;
      const verdict = wrong ? `${wrong} ${wrong === 1 ? 'thing is' : 'things are'} wrong` : talk ? 'every line fits' : `${S.picks} ${S.picks === 1 ? 'pick' : 'picks'} so far`;
      single(ctx, H, { label: P.kind === 'A quest' ? 'the guard has a job for you' : 'the guard at the gate', good: !wrong, verdict,
        caption: `Right now these lists can make ${S.many.toLocaleString('en-US')} different texts. Whether anybody notices the difference is another question.` }, () => {
        // the scene: what is true right now
        const x0 = 12, y0 = 178, sw = 336, sh = H - y0 - 20, floor = sh - 26;
        ctx.save(); ctx.translate(x0, y0); ctx.beginPath(); ctx.rect(0, 0, sw, sh); ctx.clip();
        U.world(ctx, 0, 0, sw, sh, { theme: w.night ? 'night' : 'dusk', line: floor });
        U.platform(ctx, -4, floor, sw + 8, 34);
        U.shadow(ctx, 72, floor, 0, 40); U.shadow(ctx, 224, floor, 0, 26);
        U.hero(ctx, 72, floor + (talk ? 0 : Math.round(Math.sin(S.clock * 11))), { h: 96, color: '#d8a24a', face: 1, kind: 'brute' });
        U.hero(ctx, 224, floor, { h: 62, color: C.info, face: -1, hurt: w.hurt });
        const lift = floor - 78 + Math.sin(S.clock * 2.4) * 2;
        U.glow(ctx, 224, lift - 12, 30, C.yellow, 0.4);
        U.prop(ctx, w.held, 224, lift, w.held === 'key' ? 18 : 26);
        for (let k = 0; k < 3; k++) { ctx.globalAlpha = k < (w.hurt ? 1 : 3) ? 1 : 0.22; U.prop(ctx, 'heart', 280 + k * 19, 24, 15); }
        ctx.globalAlpha = 1;
        ctx.restore();
        // the text so far
        const paper = '#f4eedd', dark = '#26221c', { out, lines } = lay(ctx, S.tokens, 584), lh = 27, top = 36, bh = 132;
        U.shape(ctx, 12, top, 616, bh, paper);
        ctx.fillStyle = paper; ctx.beginPath(); ctx.moveTo(74, top + bh - 1); ctx.lineTo(106, top + bh - 1); ctx.lineTo(86, top + bh + 20); ctx.fill();
        const y1 = top + bh / 2 - ((lines - 1) * lh) / 2 + 6;
        for (const p of out) {
          const x = 28 + p.x, y = y1 + p.line * lh, k = p.token;
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
          if (k.name) {
            const on = S.draw?.token === k, color = tint(k.depth);
            U.shape(ctx, x, y - 16, p.w - 2, 22, on ? color : U.mix(color, paper, 0.45), on ? dark : undefined);
            ctx.fillStyle = dark; ctx.font = U.font(14, 400, U.MONO); ctx.fillText(p.part, x + 5, y);
            continue;
          }
          const fresh = U.clamp(1 - k.age / 0.7, 0, 1);
          if (fresh) { ctx.globalAlpha = fresh * 0.8; ctx.fillStyle = '#f3d774'; ctx.fillRect(x - 2, y - 17, p.w + 4, 23); ctx.globalAlpha = 1; }
          if (k.bad || k.kept) { ctx.fillStyle = k.bad ? '#c22563' : '#2b7f6d'; ctx.fillRect(x, y + 4, p.w, 2); }
          ctx.fillStyle = k.bad ? '#b01e58' : k.kept ? '#1f6d5c' : dark; ctx.font = U.font(18, 600); ctx.fillText(p.part, x, y);
        }
        // the list being read
        const cx = 360, cy = 178, cw = 268, ch = H - cy - 20;
        U.panel(ctx, cx, cy, cw, ch);
        if (S.draw) {
          const { token, list, pick, pool, kept, t } = S.draw;
          ctx.font = U.font(14, 400, U.MONO); ctx.textAlign = 'left'; ctx.fillStyle = tint(token.depth); ctx.fillText(`#${token.name}#`, cx + 12, cy + 22);
          if (kept) U.text(ctx, `kept: ${kept}`, cx + cw - 12, cy + 22, C.good, 12, 'right');
          const settled = kept || t >= 0.42, spin = settled ? pick.k : pool[Math.floor(t * 18) % pool.length].k;
          list.forEach((e, k) => {
            const y = cy + 48 + k * 22, off = P.facts && e.out, lit = kept ? e.text === kept : k === spin;
            if (lit) { ctx.fillStyle = settled ? (e.out ? C.bad : C.good) : C.mute; ctx.globalAlpha = 0.32; ctx.fillRect(cx + 6, y - 15, cw - 12, 21); ctx.globalAlpha = 1; }
            const room = cw - 24 - (off ? 68 : 0), full = e.text.replace(/#(\w+)[.\w]*#/g, '[$1]');
            let label = full; ctx.font = U.font(12.5, 500);
            for (let n = full.length; ctx.measureText(label).width > room; n--) label = `${full.slice(0, n).trimEnd()}...`;
            ctx.textAlign = 'left'; ctx.fillStyle = off ? '#858b8e' : lit || !kept ? C.ink : C.mute; ctx.fillText(label, cx + 12, y);
            if (off) { ctx.fillRect(cx + 12, y - 5, ctx.measureText(label).width, 1); U.text(ctx, WHY[e.needs], cx + cw - 12, y, C.bad, 11, 'right'); }
          });
        } else {
          const kept = Object.entries(S.saved);
          U.text(ctx, 'No names left to replace', cx + 12, cy + 24, C.ink, 13);
          const says = [[`${S.picks} picks from ${Object.keys(S.grammar).length} short lists`, C.mute],
            ...(kept.length ? kept.map(([k, v]) => [`the ${k} stayed "${v}"`, C.good]) : [['nothing was kept between mentions', C.bad]]),
            [P.facts ? 'false lines were never offered' : 'nobody checked the traveler', P.facts ? C.good : C.bad]];
          says.forEach(([line, color], k) => { U.circle(ctx, cx + 17, cy + 50 + k * 24, 3, color); U.text(ctx, line, cx + 28, cy + 54 + k * 24, color, 12); });
        }
      });
    },
  });

  // ---------------------------------------------------------------------------------------------- mission-space-grammars
  const LOCKS = [C.yellow, C.info, C.pink, C.violet];
  const MODES = ['Mission first', 'Keys scattered afterwards', 'Extra doors added freely'];
  const copy = (g) => ({ nodes: g.nodes.map((n) => ({ ...n, items: [...n.items] })), edges: g.edges.map((e) => [...e]), chains: [...g.chains] });
  const degree = (g, id) => g.edges.filter((e) => e.includes(id)).length;
  // entrance -> obstacle -> obstacle -> goal, then rules that each rewrite one obstacle.
  function grow(seed, size) {
    const random = U.rng(seed * 101 + 7), g = { nodes: [], edges: [], chains: [{ parent: 0 }] };
    let next = 0, locks = 0;
    const add = (kind, chain, more) => { const n = { id: next++, kind, chain, items: [], from: null, ...more }; g.nodes.push(n); return n; };
    const [a, b, c, d] = ['entrance', 'obstacle', 'obstacle', 'goal'].map((kind) => add(kind, 0));
    g.edges.push([a.id, b.id], [b.id, c.id], [c.id, d.id]);
    const steps = [{ rule: 'start', g: copy(g) }];
    const RULES = {
      'lock and key': { weight: 4, ok: () => locks < 4 && g.nodes.length + 3 <= size, run(n, A, B) {
        const lock = locks++, side = g.chains.push({ parent: n.chain }) - 1, from = n.id;
        const fork = add('empty', n.chain, { from }), gate = add('lock', n.chain, { from, lock }), task = add('obstacle', side, { from }), key = add('key', side, { from, items: [lock] });
        g.edges.push([A, fork.id], [fork.id, gate.id], [gate.id, B], [fork.id, task.id], [task.id, key.id]);
      } },
      'two ways': { weight: 2, ok: (A, B) => degree(g, A) < 4 && degree(g, B) < 4 && g.nodes.length < size, run(n, A, B) {
        const side = g.chains.push({ parent: n.chain }) - 1, from = n.id, fight = add('fight', n.chain, { from }), way = add('way', side, { from });
        g.edges.push([A, fight.id], [fight.id, B], [A, way.id], [way.id, B]);
      } },
      lengthen: { weight: 2, ok: () => g.nodes.length < size, run(n, A, B) {
        const from = n.id, one = add('obstacle', n.chain, { from }), two = add('obstacle', n.chain, { from });
        g.edges.push([A, one.id], [one.id, two.id], [two.id, B]);
      } },
    };
    for (let tries = 0; g.nodes.length < size && tries < 80; tries++) {
      const open = g.nodes.filter((n) => n.kind === 'obstacle');
      if (!open.length) break;
      const n = open[Math.floor(random() * open.length)], A = g.edges.find((e) => e[1] === n.id)[0], B = g.edges.find((e) => e[0] === n.id)[1];
      const fit = Object.entries(RULES).filter(([, r]) => r.ok(A, B));
      if (!fit.length) continue;
      let roll = random() * fit.reduce((s, [, r]) => s + r.weight, 0);
      const [name, rule] = fit.find(([, r]) => (roll -= r.weight) < 0) || fit[0];
      g.nodes = g.nodes.filter((k) => k !== n); g.edges = g.edges.filter((e) => !e.includes(n.id));
      rule.run(n, A, B);
      steps.push({ rule: name, hit: n.id, g: copy(g) });
    }
    const col = columns(g);
    for (const n of g.nodes) if (n.kind === 'obstacle') n.kind = ['trap', 'puzzle', 'fight'][(col[n.id] + Math.floor(random() * 2)) % 3];
    steps.push({ rule: 'fill in the obstacles', g: copy(g) });
    return { g, steps, random };
  }
  // Longest distance from the entrance. A key counts as coming before its lock, so the drawing reads in play order.
  function columns(g) {
    const col = Object.fromEntries(g.nodes.map((n) => [n.id, 0])), before = [...g.edges];
    for (const k of g.nodes) if (k.kind === 'key') for (const l of g.nodes) if (l.kind === 'lock' && l.lock === k.items[0]) before.push([k.id, l.id]);
    for (let pass = 0, moved = true; moved && pass < 60; pass++) { moved = false; for (const [a, b] of before) if (col[b] < col[a] + 1) { col[b] = col[a] + 1; moved = true; } }
    return col;
  }
  const MAIN = 82, LANE = 34;
  // Where each node is drawn: left to right in play order, every branch in the nearest free row.
  function arrange(g) {
    const col = columns(g), last = Math.max(...Object.values(col)), used = {}, lane = {};
    g.chains.forEach((chain, c) => {
      const mine = g.nodes.filter((n) => n.chain === c).map((n) => col[n.id]), home = lane[chain.parent] ?? 0;
      if (!mine.length) { lane[c] = home; return; }
      const from = Math.min(...mine) - 0.6, to = Math.max(...mine) + 0.6;
      const free = (l) => l >= -1 && l <= 2 && !(used[l] || []).some(([a, b]) => a < to && b > from);
      lane[c] = c ? [1, -1, 2, -2, 3, -3].map((d) => home + d).find(free) ?? 2 : 0;
      (used[lane[c]] ||= []).push(c ? [from, to] : [-1, 99]);
    });
    const step = Math.min(62, 580 / last), left = 320 - (step * last) / 2;
    return Object.fromEntries(g.nodes.map((n) => [n.id, [left + col[n.id] * step, MAIN + lane[n.chain] * LANE]]));
  }
  // Rooms on a grid, one per node, neighbors in the graph side by side. Backtracks when a room has nowhere to go.
  const GW = 11, GH = 4;
  const near = (cell) => [cell % GW ? cell - 1 : -1, cell % GW < GW - 1 ? cell + 1 : -1, cell - GW, cell + GW].filter((c) => c >= 0 && c < GW * GH);
  function embed(source, random) {
    const g = copy(source);
    let next = 1000;
    const hall = (e) => { const n = { id: next++, kind: 'hall', chain: 0, items: [], from: null }, b = e[1]; g.nodes.push(n); e[1] = n.id; g.edges.push([n.id, b]); };
    // A loop with an odd number of rooms cannot lie on a square grid, so it gets one plain hall.
    for (let guard = 0; guard < 12; guard++) {
      const side = { [g.nodes[0].id]: 0 }, queue = [g.nodes[0].id]; let odd = null;
      for (const at of queue) for (const e of g.edges) {
        if (!e.includes(at)) continue;
        const to = e[0] === at ? e[1] : e[0];
        if (side[to] == null) { side[to] = 1 - side[at]; queue.push(to); } else if (side[to] === side[at]) odd ||= e;
      }
      if (!odd) break;
      hall(odd);
    }
    for (let round = 0; round < 24; round++) {
      const links = Object.fromEntries(g.nodes.map((n) => [n.id, g.edges.filter((e) => e.includes(n.id)).map((e) => (e[0] === n.id ? e[1] : e[0]))]));
      const order = [g.nodes.find((n) => n.kind === 'entrance').id];
      for (const id of order) for (const to of links[id]) if (!order.includes(to)) order.push(to);
      const pos = {}, taken = new Set(); let work = 0;
      const place = (k) => {
        if (k === order.length) return true;
        if (++work > 2500) return false;
        const id = order[k], placed = links[id].filter((n) => pos[n] != null);
        const spots = k ? near(pos[placed[0]]).filter((c) => !taken.has(c) && placed.every((n) => near(pos[n]).includes(c))) : [0, 1, 2, 3].map((r) => r * GW);
        const eager = random() < 0.7; // most of the time, try to move on to the right first
        for (const cell of shuffled(spots, random).sort((a, b) => (eager ? (b % GW) - (a % GW) : 0))) {
          pos[id] = cell; taken.add(cell);
          const room = [id, ...placed].every((n) => near(pos[n]).filter((c) => !taken.has(c)).length >= links[n].filter((m) => pos[m] == null).length);
          if (room && place(k + 1)) return true;
          delete pos[id]; taken.delete(cell);
        }
        return false;
      };
      if (place(0)) return { g, pos, order };
      if (round % 4 === 3 && g.nodes.length < 26) hall(g.edges[Math.floor(random() * g.edges.length)]);
    }
    return null;
  }
  function scatter(g, random) {
    const rooms = g.nodes.filter((n) => !['entrance', 'goal', 'hall'].includes(n.kind)), keys = g.nodes.flatMap((n) => n.items);
    g.nodes.forEach((n) => { n.items = []; if (n.kind === 'key') n.kind = 'empty'; });
    for (const key of keys) rooms[Math.floor(random() * rooms.length)].items.push(key);
  }
  // Plays the level: takes the nearest key it can reach, until the goal is in reach or nothing is.
  function play(g, extra = []) {
    const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n])), have = new Set(), route = [g.nodes.find((n) => n.kind === 'entrance').id];
    const doors = [...g.edges.map(([a, b]) => ({ a, b, lock: byId[b].kind === 'lock' ? byId[b].lock : null })), ...extra.map(([a, b]) => ({ a, b, lock: null }))];
    for (;;) {
      const at = route[route.length - 1], prev = { [at]: null }, queue = [at];
      for (const id of queue) for (const d of doors) {
        const to = d.a === id ? d.b : d.b === id ? d.a : null;
        if (to == null || to in prev || (d.lock != null && !have.has(d.lock))) continue;
        prev[to] = id; queue.push(to);
      }
      const goal = queue.find((id) => byId[id].kind === 'goal'), aim = goal ?? queue.find((id) => byId[id].items.some((k) => !have.has(k)));
      if (aim == null) return { won: false, route, seen: new Set(route), blocked: doors.find((d) => d.lock != null && !have.has(d.lock) && (d.a in prev) !== (d.b in prev)) };
      const path = [];
      for (let id = aim; id !== at; id = prev[id]) path.unshift(id);
      for (const id of path) { route.push(id); byId[id].items.forEach((k) => have.add(k)); }
      if (goal != null) return { won: true, route, seen: new Set(route) };
    }
  }
  const RULE_TIME = 1.05, ROOM_TIME = 0.15, WALK_TIME = 0.36, SEEDS = 200;
  function mission(P, turn = 0) {
    let seed = P.seed + turn, made, space;
    for (let tries = 0; !space && tries < 60; tries++, seed += 1000) { made = grow(seed, P.size); space = embed(made.g, made.random); }
    const mode = MODES.indexOf(P.order), extra = [];
    if (mode === 1) scatter(space.g, made.random);
    if (mode === 2) {
      const at = Object.entries(space.pos).map(([id, cell]) => [+id, cell]), joined = (a, b) => space.g.edges.some((e) => e.includes(a) && e.includes(b));
      for (const [a, ca] of at) for (const [b, cb] of at) if (a < b && near(ca).includes(cb) && !joined(a, b)) extra.push([a, b]);
    }
    const S = { made: JSON.stringify(P), turn, t: 0, mode, extra, steps: made.steps, ...space, run: play(space.g, extra), at: {}, finished: 0 };
    if (mode < 2) for (let k = 0; k < SEEDS; k++) { const test = grow(5000 + k, P.size); if (mode) scatter(test.g, test.random); S.finished += play(test.g).won; }
    S.plans = S.steps.map((s) => arrange(s.g));
    S.tRooms = S.steps.length * RULE_TIME + 0.3; S.tWalk = S.tRooms + space.order.length * ROOM_TIME + 0.5; S.tEnd = S.tWalk + (S.run.route.length - 1) * WALK_TIME;
    settle(S, 0);
    return S;
  }
  // Nodes glide to their place in the current graph. New ones start where the replaced one stood.
  function settle(S, dt) {
    const k = Math.min(S.steps.length - 1, Math.floor(S.t / RULE_TIME)), plan = S.plans[k], f = 1 - Math.exp(-dt * 9);
    for (const n of S.steps[k].g.nodes) {
      const to = plan[n.id], p = (S.at[n.id] ||= [...(S.at[n.from] || to)]);
      p[0] += (to[0] - p[0]) * f; p[1] += (to[1] - p[1]) * f;
    }
  }
  function padlock(ctx, x, y, s, color) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, s * 0.16); ctx.beginPath(); ctx.arc(x, y - s * 0.14, s * 0.25, Math.PI, 0); ctx.stroke(); ctx.lineWidth = 1;
    U.shape(ctx, x - s * 0.4, y - s * 0.12, s * 0.8, s * 0.58, color); ctx.fillStyle = C.bg; ctx.fillRect(x - 1.5, y + s * 0.06, 3, s * 0.22);
  }
  function keyMark(ctx, x, y, s, color) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, s * 0.17); ctx.beginPath(); ctx.arc(x - s * 0.24, y, s * 0.2, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - s * 0.02, y); ctx.lineTo(x + s * 0.46, y); ctx.moveTo(x + s * 0.4, y); ctx.lineTo(x + s * 0.4, y + s * 0.24); ctx.moveTo(x + s * 0.2, y); ctx.lineTo(x + s * 0.2, y + s * 0.18); ctx.stroke(); ctx.lineWidth = 1;
  }
  function mark(ctx, n, x, y, s) {
    if (n.kind === 'entrance') U.prop(ctx, 'doorOpen', x, y + s * 0.5, s);
    else if (n.kind === 'goal') U.prop(ctx, 'chest', x, y + s * 0.42, s * 0.85);
    else if (n.kind === 'lock') padlock(ctx, x, y, s, LOCKS[n.lock]);
    else if (n.kind === 'fight') U.prop(ctx, 'sword', x, y + s * 0.42, s * 0.8);
    else if (n.kind === 'trap') U.prop(ctx, 'spikes', x, y + s * 0.36, s * 0.62);
    else if (n.kind === 'puzzle') U.prop(ctx, 'crate', x, y + s * 0.4, s * 0.76);
    else if (n.kind === 'way') for (let k = -1; k < 2; k++) { ctx.fillStyle = C.mute; ctx.fillRect(x + k * s * 0.28 - 2, y - (k ? 0 : 5), 4, 4); }
    else if (n.kind === 'obstacle') U.text(ctx, '?', x, y + s * 0.26, C.ink, s * 0.72, 'center');
  }
  const RULE_TEXT = { start: 'four nodes to start from', 'lock and key': 'an obstacle became a lock and its key', 'two ways': 'an obstacle became a fight or a way around', lengthen: 'one obstacle became two', 'fill in the obstacles': 'each ? became a trap, a fight or a puzzle' };
  // What replaces the obstacle: [kind, column, row] and the lines between them.
  const PICTURE = {
    'lock and key': { nodes: [['empty', 0, -0.5], ['lock', 2, -0.5], ['obstacle', 1, 0.5], ['key', 2, 0.5]], lines: [[0, 1], [0, 2], [2, 3]] },
    'two ways': { nodes: [['fight', 0, -0.5], ['way', 0, 0.5]], lines: [] },
    lengthen: { nodes: [['obstacle', 0, 0], ['obstacle', 1, 0]], lines: [[0, 1]] },
    'fill in the obstacles': { nodes: [['trap', 0, 0], ['puzzle', 1, 0], ['fight', 2, 0]], lines: [] },
  };
  const MODE_TEXT = [
    'A lock and its key come from the same rule, so the key is always on the near side of its door.',
    'The same rooms, but the keys were dropped into random ones. A key can land behind its own door.',
    'Red doors join rooms that only happen to be side by side. The mission never asked for them, and they jump over it.',
  ];
  define('mission-space-grammars', {
    h: 416, tip: 'Click to grow the next dungeon',
    hint: 'The graph above grows first, one rule at a time. Then every node becomes a room below and the robot plays it. Change how it is built to see a dungeon break.',
    params: [
      { k: 'order', label: 'How it is built', type: 'select', options: MODES, v: MODES[0], reset: true },
      { k: 'size', label: 'Nodes in the mission', min: 7, max: 17, step: 1, v: 14, reset: true },
      { k: 'seed', label: 'Seed', min: 1, max: 99, step: 1, v: 12, reset: true },
    ],
    init: (P) => mission(P),
    update(S, dt, P, I) {
      if (changed(S, P)) { Object.assign(S, mission(P)); return; }
      S.t += dt;
      if (I.mouse.clicked || S.t > S.tEnd + 3.4) { Object.assign(S, mission(P, S.turn + 1)); return; }
      settle(S, dt);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const k = Math.min(S.steps.length - 1, Math.floor(S.t / RULE_TIME)), step = S.steps[k], since = S.t - k * RULE_TIME;
      const walking = S.t >= S.tWalk, ended = S.t >= S.tEnd, laid = U.clamp(Math.floor((S.t - S.tRooms) / ROOM_TIME), 0, S.order.length);
      const { route, won, blocked } = S.run, tasks = S.g.nodes.filter((n) => !['hall', 'empty', 'entrance'].includes(n.kind)), missed = tasks.filter((n) => !S.run.seen.has(n.id)).length;
      const good = won && S.mode < 2;
      const verdict = ended ? (S.mode === 2 ? `skipped ${missed} of ${tasks.length} tasks` : `${won ? 'finished' : 'stuck'} · ${S.finished} of ${SEEDS} seeds can be finished`) : walking ? 'playing it' : laid ? 'one room for each node' : RULE_TEXT[step.rule];
      single(ctx, H, { label: laid || walking ? 'space: rooms that fit the mission' : 'mission: rewriting the graph', good: ended ? good : null, verdict, caption: MODE_TEXT[S.mode] }, () => {
        const walked = walking ? Math.min(route.length - 1, (S.t - S.tWalk) / WALK_TIME) : 0, at = Math.floor(walked);
        const here = walking ? route[at] : null, been = new Set(walking ? route.slice(0, at + 1) : []);
        // the mission, in play order from left to right
        const nodes = S.mode === 1 && laid ? S.g.nodes.filter((n) => n.id < 1000) : step.g.nodes;
        ctx.lineWidth = 2;
        for (const [a, b] of step.g.edges) {
          const p = S.at[a], q = S.at[b], turn = Math.abs(p[1] - MAIN) <= Math.abs(q[1] - MAIN) ? p[0] : q[0];
          ctx.strokeStyle = '#5b6165'; ctx.beginPath(); ctx.moveTo(p[0], p[1]);
          if (Math.abs(p[1] - q[1]) > 2) { ctx.lineTo(turn, p[1]); ctx.lineTo(turn, q[1]); }
          ctx.lineTo(q[0], q[1]); ctx.stroke();
        }
        for (const n of nodes) for (const lock of n.items) { // the link that every rule keeps
          const p = S.at[n.id], q = S.at[nodes.find((m) => m.kind === 'lock' && m.lock === lock).id];
          ctx.strokeStyle = LOCKS[lock]; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.lineWidth = 1;
        for (const n of nodes) {
          const [x, y] = S.at[n.id], fresh = step.hit != null && n.from === step.hit && since < 1, visited = been.has(n.id);
          if (n.kind === 'empty' && !n.items.length) { U.circle(ctx, x, y, n.id === here ? 7 : 5, n.id === here ? C.ink : visited ? C.good : '#7b8286'); continue; }
          if (fresh) { ctx.globalAlpha = 0.35 * (1 - since); U.circle(ctx, x, y, 16 + since * 12, C.yellow); ctx.globalAlpha = 1; }
          U.shape(ctx, x - 13, y - 13, 26, 26, C.bg2, n.id === here ? C.ink : visited ? C.good : fresh ? C.yellow : '#5b6165');
          if (n.items.length) keyMark(ctx, x, y - 1, 20, LOCKS[n.items[0]]); else mark(ctx, n, x, y, 19);
        }
        // the space
        const cw = 56, ch = 55, middle = (list) => (Math.min(...list) + Math.max(...list) + 1) / 2;
        const ox = Math.round(W / 2 - middle(Object.values(S.pos).map((c) => c % GW)) * cw), oy = Math.round(290 - middle(Object.values(S.pos).map((c) => Math.floor(c / GW))) * ch);
        const room = (id) => [ox + (S.pos[id] % GW) * cw, oy + Math.floor(S.pos[id] / GW) * ch];
        ctx.fillStyle = C.rule; ctx.fillRect(0, 171, W, 1);
                const shown = new Set(S.order.slice(0, laid)), byId = Object.fromEntries(S.g.nodes.map((n) => [n.id, n])), inset = (id) => (byId[id].kind === 'hall' ? 11 : 0);
        for (const id of shown) {
          const [x, y] = room(id), s = inset(id);
          U.shape(ctx, x + 1 + s, y + 1 + s, cw - 2 - s * 2, ch - 2 - s * 2, '#77708a');
          U.field(ctx, x + 5 + s, y + 5 + s, cw - 10 - s * 2, ch - 10 - s * 2, { kind: 'stone', seed: 3 });
          if (been.has(id)) { ctx.globalAlpha = 0.2; ctx.fillStyle = C.good; ctx.fillRect(x + 5 + s, y + 5 + s, cw - 10 - s * 2, ch - 10 - s * 2); ctx.globalAlpha = 1; }
        }
        const door = (a, b, color) => {
          if (!shown.has(a) || !shown.has(b)) return;
          const [ax, ay] = room(a), [bx, by] = room(b), mx = (ax + bx + cw) / 2, my = (ay + by + ch) / 2, [first, second] = ax + ay < bx + by ? [a, b] : [b, a];
          const back = 6 + inset(first), length = back + 6 + inset(second);
          ctx.fillStyle = '#4b555e';
          if (ay === by) ctx.fillRect(mx - back, my - 8, length, 16); else ctx.fillRect(mx - 8, my - back, 16, length);
          if (color && ay === by) U.shape(ctx, mx - 4, my - 10, 8, 20, color); else if (color) U.shape(ctx, mx - 10, my - 4, 20, 8, color);
        };
        for (const [a, b] of S.g.edges) door(a, b, byId[b].kind === 'lock' && !been.has(b) ? LOCKS[byId[b].lock] : null);
        for (const [a, b] of S.extra) door(a, b, C.accent);
        for (const id of shown) {
          const n = byId[id], [rx, ry] = room(id), x = rx + cw / 2, y = ry + ch / 2, alone = n.kind === 'empty' || n.kind === 'key';
          if (n.kind === 'goal' && ended && won) U.prop(ctx, 'chestOpen', x + 11, y + 12, 22);
          else if (n.kind === 'lock' ? !been.has(id) : n.kind !== 'key') mark(ctx, n, x, y, n.kind === 'lock' ? 20 : 26);
          if (!been.has(id)) n.items.forEach((lock, j) => keyMark(ctx, x + (alone ? 0 : 12), y + j * 12 - (alone ? 0 : 12), 22, LOCKS[lock]));
        }
        if (laid && laid < S.order.length && S.order[laid - 1] < 1000) { // which node this room is
          const id = S.order[laid - 1], [x, y] = room(id), p = S.at[id];
          ctx.strokeStyle = C.yellow; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(p[0], p[1] + 13); ctx.lineTo(x + cw / 2, y + 2); ctx.stroke(); ctx.setLineDash([]); ctx.strokeRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
        }
        if (walking) {
          const p = room(route[at]), q = room(route[Math.min(at + 1, route.length - 1)]), f = walked - at;
          const x = U.lerp(p[0], q[0], f) + cw / 2 - (ended && won ? 13 : 0), y = U.lerp(p[1], q[1], f) + ch / 2 + 15;
          U.glow(ctx, x, y - 12, 30, ended ? (good ? C.good : C.bad) : C.yellow, 0.45);
          U.hero(ctx, x, y, { h: 32, color: C.accent, face: q[0] < p[0] ? -1 : 1, run: ended ? null : S.t * 14 });
          const held = [...been].flatMap((id) => byId[id].items);
          if (!ended) held.forEach((lock, j) => keyMark(ctx, x - (held.length - 1) * 7 + j * 14, y - 38, 13, LOCKS[lock]));
          if (ended && blocked) {
            const [kx, ky] = room(S.g.nodes.find((n) => n.items.includes(blocked.lock)).id);
            ctx.strokeStyle = C.bad; ctx.lineWidth = 2; ctx.strokeRect(kx + 2, ky + 2, cw - 4, ch - 4); ctx.lineWidth = 1;
            U.tag(ctx, U.clamp(kx + cw / 2, 60, 580), ky > 220 ? ky - 4 : ky + ch + 12, 'out of reach', C.bad);
          }
        }
        if (!laid) { // the rule that was just used, as a picture
          U.text(ctx, k ? `rule ${k} of ${S.steps.length - 1}: ${step.rule}` : 'the rooms come later', W / 2, 218, C.mute, 13, 'center');
          const { nodes: parts, lines } = PICTURE[step.rule] || { nodes: [], lines: [] }, size = 34, px = (p) => 342 + p[1] * 54, py = (p) => 296 + p[2] * 48;
          const box = (x, y, n) => { U.shape(ctx, x - size / 2, y - size / 2, size, size, C.bg2, '#7b8286'); if (n.kind === 'key') keyMark(ctx, x, y - 1, 25, C.yellow); else mark(ctx, n, x, y, 25); };
          if (parts.length) { box(212, 296, { kind: 'obstacle' }); U.arrow(ctx, 246, 296, 296, 296, C.mute); }
          ctx.strokeStyle = '#7b8286'; ctx.lineWidth = 2;
          for (const [a, b] of lines) { ctx.beginPath(); ctx.moveTo(px(parts[a]), py(parts[a])); ctx.lineTo(px(parts[a]), py(parts[b])); ctx.lineTo(px(parts[b]), py(parts[b])); ctx.stroke(); }
          ctx.lineWidth = 1;
          for (const p of parts) if (p[0] === 'empty') U.circle(ctx, px(p), py(p), 6, '#7b8286'); else box(px(p), py(p), { kind: p[0], lock: 0 });
        }
      });
    },
  });

  // ---------------------------------------------------------------------------------------------- constraint-level-gen
  const N = 8, CELLS = N * N, START = 0, EXIT = CELLS - 1, MIN_WALLS = 10, FAR = 1e6;
  const OPEN = 1, WALL = 2;
  const NEXT = Array.from({ length: CELLS }, (_, i) => [i % N ? i - 1 : -1, i % N < N - 1 ? i + 1 : -1, i - N, i + N].filter((j) => j >= 0 && j < CELLS));
  const keyMayBe = (i) => (i % N) + Math.floor(i / N) >= 5 && i !== EXIT; // the key is not next to the entrance
  function flood(cell, from, pass, skip = -1) {
    const dist = new Array(CELLS).fill(FAR);
    if (!pass(cell[from]) || from === skip) return dist;
    dist[from] = 0;
    const queue = [from];
    for (const at of queue) for (const j of NEXT[at]) if (dist[j] === FAR && j !== skip && pass(cell[j])) { dist[j] = dist[at] + 1; queue.push(j); }
    return dist;
  }
  const isOpen = (v) => v === OPEN, maybe = (v) => v !== WALL;
  const RULES = [
    { k: 'walls', name: (P) => `${MIN_WALLS} to ${P.walls} walls` },
    { k: 'reach', name: () => U.phone ? 'in reach' : 'key and exit in reach' },
    { k: 'pocket', name: () => U.phone ? 'no pockets' : 'no sealed pockets' },
    { k: 'route', name: (P) => U.phone ? `${P.steps}+ steps` : `${P.steps}+ steps by the key` },
    { k: 'skip', name: () => U.phone ? 'key needed' : 'no exit without key', on: (P) => P.skip },
  ];
  // The first rule a finished level breaks, or null. Written apart from the solver, so it can check the solver.
  function breaks(cell, key, P) {
    const walls = cell.filter((v) => v === WALL).length, s = flood(cell, START, isOpen), k = flood(cell, key, isOpen);
    if (walls < MIN_WALLS || walls > P.walls) return 'walls';
    if (s[key] === FAR || s[EXIT] === FAR) return 'reach';
    if (cell.some((v, i) => v === OPEN && s[i] === FAR)) return 'pocket';
    if (s[key] + k[EXIT] < P.steps) return 'route';
    if (P.skip && flood(cell, START, isOpen, key)[EXIT] < FAR) return 'skip';
    return null;
  }
  // Fill in every square that has only one value left. Returns the broken rule, or null.
  function propagate(S, P) {
    const { cell, key } = S, put = (i, v) => { cell[i] = v; S.trail.push(i); S.forced.push(i); };
    for (let moved = true; moved;) {
      moved = false;
      const walls = cell.filter((v) => v === WALL).length, free = cell.filter((v) => !v).length;
      if (walls > P.walls || walls + free < MIN_WALLS) return 'walls';
      if (free && (walls === P.walls || walls + free === MIN_WALLS)) { const v = walls === P.walls ? OPEN : WALL; cell.forEach((c, i) => { if (!c) put(i, v); }); moved = true; continue; }
      const hope = flood(cell, START, maybe);
      if (hope[EXIT] === FAR || hope[key] === FAR) return 'reach';
      const s = flood(cell, START, isOpen), k = flood(cell, key, isOpen), e = flood(cell, EXIT, isOpen);
      if (s[key] + k[EXIT] < P.steps) return 'route';
      const sx = P.skip && flood(cell, START, isOpen, key), ex = P.skip && flood(cell, EXIT, isOpen, key);
      if (P.skip && sx[EXIT] < FAR) return 'skip';
      const touch = (dist, i) => Math.min(...NEXT[i].map((j) => dist[j])) + 1;
      for (let i = 0; i < CELLS && !moved; i++) {
        if (hope[i] === FAR && cell[i] === OPEN) return 'pocket';
        if (cell[i]) continue;
        const a = touch(s, i), b = touch(k, i), c = touch(e, i);
        const short = Math.min(s[key], a + b) + Math.min(k[EXIT], b + c) < P.steps;
        const slips = P.skip && touch(sx, i) < FAR && touch(ex, i) < FAR;
        if (hope[i] === FAR || short || slips) { put(i, WALL); moved = true; }
      }
      if (moved) continue;
      // a square that every remaining way must use has to stay open
      for (const target of [key, EXIT]) for (let at = target; at !== START; at = NEXT[at].find((j) => hope[j] === hope[at] - 1)) {
        if (cell[at]) continue;
        cell[at] = WALL; const cut = flood(cell, START, maybe)[target] === FAR; cell[at] = 0;
        if (cut) { put(at, OPEN); moved = true; }
      }
    }
    return null;
  }
  const BUDGET = 1600;
  // Depth-first search with undo. Every step is kept so that the search can be watched.
  function solve(P, seed, pins) {
    const random = U.rng(seed), film = [], count = { choices: 0, undos: 0 };
    let limit = 60, last = null;
    const places = Array.from({ length: CELLS }, (_, i) => i).filter((i) => keyMayBe(i) && pins[i] !== WALL);
    const attempt = (S, at) => { S.forced = []; const broke = propagate(S, P); film.push({ cell: S.cell.join(''), key: S.key, broke, at, forced: S.forced, ...count }); last = broke || last; return broke; };
    const choose = (S, choice) => { S.stack.push(choice); S.cell[choice.i] = choice.v; S.trail.push(choice.i); };
    for (;;) {
      let spent = 0, cut = false;
      for (const key of shuffled(places, random)) {
        const S = { cell: new Array(CELLS).fill(0), key, trail: [], forced: [], stack: [] };
        Object.entries(pins).forEach(([i, v]) => { S.cell[i] = v; });
        S.cell[START] = S.cell[EXIT] = S.cell[key] = OPEN;
        let broke = attempt(S, key);
        for (;;) {
          if (broke) {
            let top;
            do { top = S.stack.pop(); if (top) S.trail.splice(top.mark).forEach((i) => { S.cell[i] = 0; }); } while (top?.flipped);
            if (!top) break; // nothing left to try with this key
            count.undos++;
            choose(S, { ...top, v: 3 - top.v, flipped: true });
          } else {
            const open = S.cell.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
            if (!open.length) return { film, cell: S.cell, key, ...count };
            const reached = flood(S.cell, START, isOpen), edge = open.filter((i) => NEXT[i].some((j) => reached[j] < FAR)), pool = edge.length ? edge : open;
            count.choices++;
            choose(S, { i: pool[Math.floor(random() * pool.length)], v: random() < 0.5 ? WALL : OPEN, mark: S.trail.length, flipped: false });
          }
          broke = attempt(S, S.stack[S.stack.length - 1].i);
          if (++spent > limit || film.length > BUDGET) { cut = true; break; }
        }
        if (cut) break;
      }
      if (!cut) return { film, none: true, last, ...count };
      if (film.length > BUDGET) return { film, gaveUp: true, last, ...count };
      limit *= 1.5; // start over with other choices, and look a little longer each time
    }
  }
  function shortest(cell, from, to) {
    const dist = flood(cell, to, isOpen), path = [from];
    for (let at = from; at !== to;) { at = NEXT[at].find((j) => dist[j] === dist[at] - 1); path.push(at); }
    return path;
  }
  // What a player does: the shortest way out. When the exit can be reached without the key, nobody fetches it.
  function walkOf(cell, key) {
    const skip = flood(cell, START, isOpen, key)[EXIT] < FAR;
    return { skip, path: skip ? shortest(cell, START, EXIT) : [...shortest(cell, START, key), ...shortest(cell, key, EXIT).slice(1)] };
  }
  function levels(P, turn = 0, pins = {}) {
    const right = solve(P, P.seed * 977 + turn * 31, pins);
    if (right.cell) { right.wrong = breaks(right.cell, right.key, P); right.walk = walkOf(right.cell, right.key); }
    const S = { made: JSON.stringify(P), turn, pins, t: 0, right, time: U.clamp(right.film.length / 14, 1.2, 5.5), random: U.rng(P.seed * 13 + turn), left: { tries: 0, fails: {}, done: null } };
    guess(S, P);
    return S;
  }
  // The simple generator: scatter walls and a key, test, throw away, repeat.
  function guess(S, P) {
    const L = S.left, r = S.random, cell = new Array(CELLS).fill(OPEN);
    let walls = MIN_WALLS + Math.floor(r() * (P.walls - MIN_WALLS + 1));
    Object.entries(S.pins).forEach(([i, v]) => { cell[i] = v; if (v === WALL) walls--; });
    for (let guard = 0; walls > 0 && guard < 400; guard++) { const i = Math.floor(r() * CELLS); if (cell[i] === OPEN && i !== START && i !== EXIT && !(i in S.pins)) { cell[i] = WALL; walls--; } }
    const keys = cell.map((v, i) => i).filter((i) => cell[i] === OPEN && keyMayBe(i));
    L.cell = cell; L.key = keys[Math.floor(r() * keys.length)] ?? EXIT - 1; L.tries++;
    const broke = breaks(cell, L.key, P);
    if (broke) L.fails[broke] = (L.fails[broke] || 0) + 1; else { L.done = walkOf(cell, L.key); L.at = S.t; }
  }
  const GRID = 30, TOP = 36, WIDE = N * GRID;
  const spot = (i) => [(i % N) * GRID + GRID / 2, Math.floor(i / N) * GRID + GRID / 2];
  function board(ctx, left, cell, key, o) {
    ctx.save(); ctx.translate(left, TOP);
    U.field(ctx, 0, 0, WIDE, WIDE, { kind: 'stone', seed: 5 });
    const rock = U.themes.castle.ground, outline = (i, color, inset, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.strokeRect((i % N) * GRID + inset, Math.floor(i / N) * GRID + inset, GRID - inset * 2, GRID - inset * 2); ctx.lineWidth = 1; };
    for (let i = 0; i < CELLS; i++) {
      const x = (i % N) * GRID, y = Math.floor(i / N) * GRID, v = +cell[i];
      if (v === WALL) {
        ctx.fillStyle = rock[1]; ctx.fillRect(x, y, GRID, GRID); ctx.fillStyle = rock[0]; ctx.fillRect(x, y, GRID, 4);
        ctx.fillStyle = rock[2]; ctx.fillRect(x, y + GRID - 7, GRID, 7); ctx.fillRect(x + 9 + (i % 3) * 5, y + 8, 2, 7); ctx.fillRect(x + 3, y + 15, GRID - 6, 1);
      } else if (!v) { // two values are still possible
        ctx.fillStyle = '#17191bdd'; ctx.fillRect(x + 1, y + 1, GRID - 2, GRID - 2);
        ctx.fillStyle = '#6d7376'; ctx.fillRect(x + 9, y + 13, 4, 4); ctx.fillRect(x + 17, y + 13, 4, 4);
      }
      if (o.pins[i]) outline(i, C.blue, 3, 2);
    }
    for (const i of o.forced || []) outline(i, C.good, 1.5, 1);
    if (o.at != null) outline(o.at, o.broke ? C.accent : C.ink, 1, 2);
    const [ex, ey] = spot(EXIT), [kx, ky] = spot(key), robot = (x, y, more) => U.hero(ctx, x, y + 13, { h: 27, color: C.accent, ...more });
    U.prop(ctx, 'door', ex, ey + 14, 27);
    if (o.walk) {
      const { path, skip } = o.walk, p = U.clamp(o.since * 9, 0, path.length - 1), k = Math.floor(p), a = spot(path[k]), b = spot(path[Math.min(k + 1, path.length - 1)]), got = !skip && k >= path.indexOf(key);
      U.trail(ctx, path.slice(0, k + 1).map(spot), skip ? C.bad : C.yellow);
      const x = U.lerp(a[0], b[0], p - k), y = U.lerp(a[1], b[1], p - k);
      if (!got) keyMark(ctx, kx, ky, 22, C.yellow);
      robot(x, y, { face: b[0] < a[0] ? -1 : 1, run: p < path.length - 1 ? o.since * 22 : null });
      if (got) keyMark(ctx, x, Math.max(5, y - 20), 13, C.yellow);
    } else { keyMark(ctx, kx, ky, 22, C.yellow); robot(...spot(START)); }
    ctx.restore();
  }
  define('constraint-level-gen', {
    h: 316, tip: 'Click a square on the right to demand a wall there, again for floor, again to let go',
    hint: 'Both sides need a level that obeys the five rules. The left scatters walls and tests. The right rules out squares, chooses one, and undoes a choice that cannot work.',
    params: [
      { k: 'steps', label: 'Shortest route by the key', min: 14, max: 30, step: 2, v: 26, unit: 'steps', reset: true },
      { k: 'walls', label: 'Most walls allowed', min: 16, max: 30, step: 1, v: 24, reset: true },
      { k: 'skip', label: 'Forbid leaving without the key', type: 'bool', v: true, reset: true },
      { k: 'seed', label: 'Seed', min: 1, max: 99, step: 1, v: 3, reset: true },
    ],
    init: (P) => levels(P),
    update(S, dt, P, I) {
      if (changed(S, P)) { Object.assign(S, levels(P, 0, S.pins)); return; }
      S.t += dt;
      const m = I.mouse, gx = Math.floor((m.x - (U.W - WIDE - 8)) / GRID), gy = Math.floor((m.y - TOP) / GRID), i = gy * N + gx;
      if (m.clicked && gx >= 0 && gx < N && gy >= 0 && gy < N && i !== START && i !== EXIT) {
        const pins = { ...S.pins };
        if (pins[i] === OPEN) delete pins[i]; else pins[i] = pins[i] === WALL ? OPEN : WALL;
        Object.assign(S, levels(P, S.turn, pins)); return;
      }
      for (let k = 0; k < 5 && !S.left.done; k++) guess(S, P);
      if (S.t > S.time + (S.right.walk ? S.right.walk.path.length / 9 : 0) + 3.2) Object.assign(S, levels(P, S.turn + 1, S.pins));
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const { left: L, right: R } = S, done = S.t >= S.time, solved = done && R.cell, frame = R.film[done ? R.film.length - 1 : Math.floor((S.t / S.time) * R.film.length)], rx = W - WIDE - 8;
      board(ctx, 8, L.cell, L.key, { pins: S.pins, walk: L.done, since: S.t - (L.at || 0) });
      board(ctx, rx, frame.cell, frame.key, solved ? { pins: S.pins, walk: R.walk, since: S.t - S.time } : { pins: S.pins, forced: frame.forced, at: frame.at, broke: frame.broke });
      // the rules between the two
      const mid = W / 2, most = Math.max(1, ...Object.values(L.fails));
      RULES.forEach((rule, k) => {
        const y = 62 + k * 46, on = !rule.on || rule.on(P), bar = Math.round(((L.fails[rule.k] || 0) / most) * 58);
        U.text(ctx, rule.name(P), mid, y, on ? C.ink : '#858b8e', 12, 'center');
        if (!on) { U.text(ctx, 'not asked for', mid, y + 18, '#858b8e', 11, 'center'); return; }
        ctx.fillStyle = C.bad; ctx.fillRect(mid - 6 - bar, y + 9, bar, 7);
        U.circle(ctx, mid + 12, y + 12.5, 4, (done && R.none ? R.last : frame.broke) === rule.k ? C.accent : solved ? C.good : '#5b6165');
      });
      const strip = (x, label, good, verdict, verdictGood) => {
        U.circle(ctx, x + 6, 14, 3.5, good ? C.good : C.bad); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.ink; ctx.font = U.font(12.5, 600); ctx.fillText(label, x + 17, 18);
        ctx.font = U.font(12, 600); const color = verdictGood ? C.good : C.bad;
        ctx.globalAlpha = 0.14; U.shape(ctx, x, H - 28, ctx.measureText(verdict).width + 14, 19, color); ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.fillText(verdict, x + 7, H - 14);
      };
      const tries = L.tries.toLocaleString('en-US');
      strip(8, 'scatter, test, throw away', false, L.done ? `one passed after ${tries} tries` : `${tries} levels thrown away`, L.done);
      strip(rx, 'solve the rules', true, !done ? `${frame.choices} choices · ${frame.undos} undone` : R.none ? 'proved: no such level exists' : R.gaveUp ? `gave up after ${R.choices} choices` : `solved: ${R.choices} choices, ${R.undos} undone`, !done || solved);
      ctx.fillStyle = C.rule; ctx.fillRect(0, 27, W, 1);
      U.captions = [{ color: C.bad, caption: 'Pink bars show which rule threw the most levels away.' },
        { color: C.good, caption: solved && R.walk.skip ? 'Every rule holds, and still the player walks out and leaves the key. Nobody told the solver that this is a problem.' : done && R.none ? 'The search tried everything that was left, so this is an answer and not a time-out. Loosen a rule.' : 'A square with two dots may still be floor or wall. Nobody chose the green squares: the rules left only one value.' }];
    },
  });

  // ---------------------------------------------------------------------------------------------- asset-pipeline-at-scale
  const fnv = (text) => { let h = 0x811c9dc5; for (let k = 0; k < text.length; k++) h = Math.imul(h ^ text.charCodeAt(k), 0x01000193); h ^= h >>> 15; return (h >>> 0).toString(16).padStart(8, '0'); };
  const SOURCES = ['sword', 'shield', 'key', 'heart', 'flask', 'coin', 'tree', 'rock', 'flag', 'crate', 'barrel', 'chest', 'bolt', 'glove', 'cannon', 'ship', 'speaker', 'screen', 'server', 'door', 'sandbag', 'spikes', 'chestOpen', 'doorOpen'];
  const SOURCE_NAME = { chestOpen: 'open chest', doorOpen: 'open door' };
  const FLAT = ['key', 'spikes']; // drawn smaller, because they are wide
  const LINKS = ['Only what each step reads', 'One collection of everything'];
  const COST = { cook: 0.5, collection: 1.4, set: 0.7, map: 1.1, game: 0.9 };
  const PLACES = ['dusk', 'cavern', 'desert', 'snow'];
  const BEN = 228, PITCH = 22.4;
  // Steps in build order. inputs = the steps whose result is part of this step's key.
  function buildGraph(links) {
    const steps = [], add = (id, kind, inputs, x, y, k = 0) => steps.push({ id, kind, inputs, x, y, k }), all = links === LINKS[1];
    SOURCES.forEach((_, k) => add(`s${k}`, 'source', [], 22 + k * PITCH, 18, k));
    SOURCES.forEach((_, k) => add(`c${k}`, 'cook', [`s${k}`], 22 + k * PITCH, 42, k));
    if (all) add('all', 'collection', SOURCES.map((_, k) => `c${k}`), 280, 62);
    for (let k = 0; k < 8; k++) add(`t${k}`, 'set', all ? ['all'] : [0, 1, 2].map((j) => `c${k * 3 + j}`), 44.4 + k * 67.2, 84, k);
    for (let k = 0; k < 4; k++) add(`m${k}`, 'map', [`t${k * 2}`, `t${k * 2 + 1}`], 78 + k * 134.4, 122, k);
    add('game', 'game', ['m0', 'm1', 'm2', 'm3'], 592, 104);
    return steps;
  }
  // The key of a step is a hash of its tool and of what goes in. Same key, same result, on any machine.
  function keysOf(steps, versions) {
    const key = {};
    for (const s of steps) key[s.id] = fnv(s.kind === 'source' ? `${s.id}:${versions[s.id] || 0}` : `${s.kind}@3|${s.inputs.map((i) => key[i]).join('|')}`);
    return key;
  }
  function studio(P) {
    const steps = buildGraph(P.links), versions = {}, keys = keysOf(steps, versions), stores = [new Map(), new Map()];
    if (P.shared) stores[1] = stores[0];
    for (const s of steps) if (s.kind !== 'source') for (const store of stores) store.set(keys[s.id], { kind: s.kind, born: -9, used: -9 });
    const person = () => ({ have: { ...keys }, want: { ...keys }, jobs: [], stale: new Set(), done: {}, built: 0, fetched: 0, time: 0, busy: false });
    return { made: JSON.stringify(P), shared: P.shared, steps, by: Object.fromEntries(steps.map((s) => [s.id, s])), versions, stores, people: [person(), person()], phase: 'idle', wait: 0.7, clock: 0, turn: 0, news: null, flights: [] };
  }
  const forget = (M) => { M.done = {}; M.jobs = []; M.built = M.fetched = M.time = 0; };
  // A person takes the newest pictures. Every step whose key is no longer the one they have is stale.
  function sync(S, who) {
    const M = S.people[who];
    forget(M);
    M.want = keysOf(S.steps, S.versions);
    M.stale = new Set(S.steps.filter((s) => M.want[s.id] !== M.have[s.id]).map((s) => s.id)); M.busy = true;
    for (const id of M.stale) if (S.by[id].kind === 'source') { M.have[id] = M.want[id]; M.stale.delete(id); M.done[id] = 'new'; }
  }
  function change(S, k, back) {
    S.versions[`s${k}`] = (S.versions[`s${k}`] || 0) + (back ? -1 : 1);
    S.news = { k, back }; S.phase = 'ana';
    sync(S, 0); forget(S.people[1]);
  }
  // Where a result sits on the shelf, newest first.
  const shelf = (S, who) => (S.shared ? { x: 100, most: 14 } : { x: who ? 392 : 72, most: 6 });
  const shelfAt = (S, who, key) => { const { x, most } = shelf(S, who), k = [...S.stores[who].keys()].reverse().indexOf(key); return [x + U.clamp(k, 0, most - 1) * 38 + 17, 204]; };
  function work(S, who, dt) {
    const M = S.people[who], store = S.stores[who], place = (s) => [s.x, who * BEN + 28 + s.y];
    M.time += dt;
    for (const job of M.jobs) job.left -= dt;
    for (const { id, hit, left } of M.jobs) {
      if (left > 0) continue;
      const s = S.by[id], key = M.want[id];
      M.have[id] = key; M.stale.delete(id); M.done[id] = hit ? 'fetched' : 'built'; M[M.done[id]]++;
      if (!hit) { store.set(key, { kind: s.kind, born: S.clock, used: S.clock }); S.flights.push({ from: place(s), to: shelfAt(S, who, key), t: 0, color: C.good }); }
    }
    M.jobs = M.jobs.filter((j) => j.left > 0);
    // four workers, each takes a step whose inputs are ready
    for (const id of M.stale) {
      if (M.jobs.length >= 4) break;
      const s = S.by[id];
      if (M.jobs.some((j) => j.id === id) || s.inputs.some((i) => M.stale.has(i))) continue;
      const hit = store.get(M.want[id]), cost = hit ? 0.22 : COST[s.kind];
      if (hit) { hit.used = S.clock; S.flights.push({ from: shelfAt(S, who, M.want[id]), to: place(s), t: 0, color: C.blue }); }
      M.jobs.push({ id, left: cost, cost, hit: Boolean(hit) });
    }
    if (!M.stale.size) M.busy = false;
  }
  const KIND_COLOR = { cook: C.violet, collection: C.accent, set: C.yellow, map: C.teal, game: C.ink };
  const STATE_COLOR = { idle: '#454c50', stale: C.bad, busy: C.yellow, built: C.good, fetched: C.blue, new: C.accent };
  function graph(ctx, S, who) {
    const M = S.people[who], y0 = who * BEN + 28;
    const state = (id) => (M.jobs.some((j) => j.id === id) ? 'busy' : M.stale.has(id) ? 'stale' : M.done[id] || 'idle');
    ctx.fillStyle = '#141617'; ctx.fillRect(0, y0, U.W, 152);
    for (const live of [false, true]) for (const s of S.steps) for (const i of s.inputs) { // links, the active ones on top
      const from = S.by[i], on = state(i) !== 'idle' && state(s.id) !== 'idle';
      if (on !== live) continue;
      ctx.strokeStyle = on ? STATE_COLOR[state(s.id)] : '#363c3f'; ctx.lineWidth = on ? 2 : 1; ctx.beginPath();
      if (s.kind === 'game') { ctx.moveTo(from.x, y0 + 136); ctx.lineTo(from.x, y0 + 146); ctx.lineTo(592, y0 + 146); ctx.lineTo(592, y0 + 136); }
      else { ctx.moveTo(from.kind === 'collection' ? s.x : from.x, y0 + from.y + 6); ctx.lineTo(s.kind === 'collection' ? from.x : s.x, y0 + s.y - (s.kind === 'map' ? 14 : 5)); }
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (const s of S.steps) {
      const st = state(s.id), color = STATE_COLOR[st], y = y0 + s.y, job = M.jobs.find((j) => j.id === s.id), part = job ? 1 - job.left / job.cost : 0, fill = st === 'idle' ? '#23282a' : U.mix(color, C.bg, 0.6);
      if (s.kind === 'source') {
        const name = SOURCES[s.k], repainted = M.have[s.id] !== fnv(`${s.id}:0`);
        if (st === 'new') U.glow(ctx, s.x, y, 18, C.accent, 0.6);
        U.prop(ctx, name, s.x, y + 8, (FLAT.includes(name) ? 9 : 16) * (st === 'new' && M.busy ? 1 + 0.15 * Math.sin(S.clock * 14) : 1), repainted ? { color: C.accent } : {});
      } else if (s.kind === 'cook') {
        U.shape(ctx, s.x - 7, y - 7, 14, 14, fill, color);
        if (job) { ctx.fillStyle = color; ctx.fillRect(s.x - 5, y + 5 - part * 10, 10, part * 10); }
      } else if (s.kind === 'collection') {
        U.shape(ctx, 14, y - 5, 530, 10, fill, color);
        if (job) { ctx.fillStyle = color; ctx.fillRect(16, y - 3, 526 * part, 6); }
      } else if (s.kind === 'set') {
        U.shape(ctx, s.x - 26, y - 9, 52, 19, fill, color);
        for (let j = 0; j < 3; j++) { const name = SOURCES[s.k * 3 + j]; U.prop(ctx, name, s.x - 16 + j * 16, y + 6, FLAT.includes(name) ? 8 : 12); }
        if (job) { ctx.fillStyle = color; ctx.fillRect(s.x - 24, y + 6, 48 * part, 3); }
      } else {
        const game = s.kind === 'game', w = game ? 76 : 62, h = game ? 50 : 28, x = s.x - w / 2, t = y - h / 2, floor = t + h * 0.76;
        ctx.save(); ctx.beginPath(); ctx.rect(x, t, w, h); ctx.clip();
        U.world(ctx, x, t, w, h, { theme: game ? 'dusk' : PLACES[s.k], line: h * 0.76 }); U.platform(ctx, x - 2, floor, w + 4, h * 0.3);
        if (game) U.hero(ctx, x + w * 0.42, floor, { h: 24, color: C.info, run: M.busy ? null : S.clock * 9 });
        if (st === 'stale' || job) { ctx.fillStyle = 'rgba(16,17,18,0.6)'; ctx.fillRect(x, t, w, h); }
        if (job) { ctx.fillStyle = color; ctx.fillRect(x, t + h - 4, w * part, 4); }
        ctx.restore();
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(x, t, w, h); ctx.lineWidth = 1;
      }
    }
    U.text(ctx, 'the game', 592, y0 + 72, C.mute, 11, 'center');
  }
  define('asset-pipeline-at-scale', {
    h: 408, tip: 'Click one of the small pictures at the top to change it',
    hint: 'Pink steps are stale, green ones were built, blue ones came from the cache. Put everything in one collection, or stop sharing the cache, and count what is built.',
    params: [
      { k: 'links', label: 'What a set depends on', type: 'select', options: LINKS, v: LINKS[0], reset: true },
      { k: 'shared', label: 'Share one cache', type: 'bool', v: true, reset: true },
    ],
    init: (P) => studio(P),
    update(S, dt, P, I) {
      if (changed(S, P)) { Object.assign(S, studio(P)); return; }
      S.clock += dt;
      for (const f of S.flights) f.t += dt / 0.45;
      S.flights = S.flights.filter((f) => f.t < 1);
      const m = I.mouse, k = Math.round((m.x - 22) / PITCH);
      if (m.clicked && m.y > 28 && m.y < 62 && k >= 0 && k < SOURCES.length) { change(S, k, false); return; }
      if (S.phase === 'ana' || S.phase === 'ben') {
        const who = S.phase === 'ana' ? 0 : 1;
        work(S, who, dt);
        if (!S.people[who].busy) { S.phase = who ? 'idle' : 'handover'; S.wait = who ? 2.4 : 0.7; }
      } else if ((S.wait -= dt) <= 0) {
        if (S.phase === 'handover') { sync(S, 1); S.phase = 'ben'; return; }
        const { news } = S;
        S.turn++;
        if (S.turn % 3 === 0 && news && !news.back) change(S, news.k, true); // every third time, take the last change back
        else change(S, [5, 13, 2, 7, 18, 10, 21, 4][S.turn % 8], false);
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const [ana, ben] = S.people, { news } = S, name = news && (SOURCE_NAME[SOURCES[news.k]] || SOURCES[news.k]);
      const strip = (top, M, label, good) => {
        ctx.fillStyle = C.bg; ctx.fillRect(0, top, W, 28); ctx.fillStyle = C.rule; ctx.fillRect(0, top + 27, W, 1);
        U.circle(ctx, 16, top + 14, 3.5, M.busy ? C.yellow : C.good); ctx.font = U.font(12.5, 600); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.ink; ctx.fillText(label, 27, top + 18);
        const text = [M.built && `${M.built} built`, M.fetched && `${M.fetched} fetched`, (M.built || M.fetched) && `${M.time.toFixed(1)} s`].filter(Boolean).join(' · ');
        if (!text) return;
        ctx.font = U.font(12, 600); const color = good ? C.good : C.bad, tw = ctx.measureText(text).width;
        ctx.globalAlpha = 0.14; U.shape(ctx, W - 19 - tw, top + 5, tw + 14, 18, color); ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.textAlign = 'right'; ctx.fillText(text, W - 12, top + 18);
      };
      graph(ctx, S, 0); graph(ctx, S, 1);
      strip(0, ana, !news ? 'Ana has the last version' : news.back ? `Ana puts the old ${name} back` : `Ana changes the ${name}`, ana.built <= 4);
      strip(BEN, ben, S.phase === 'ben' || ben.built || ben.fetched ? 'Ben gets the change' : 'Ben, at the next desk', !ben.built);
      // the shelf of finished results, by key
      ctx.fillStyle = '#1b1e20'; ctx.fillRect(0, 180, W, 48);
      (P.shared ? ['Shared'] : ['Ana', 'Ben']).forEach((label, who) => {
        const { x, most } = shelf(S, who), left = who ? 332 : 12;
        U.text(ctx, label, left, 201, C.ink, 12); U.text(ctx, P.shared ? `${S.stores[0].size} results` : `${S.stores[who].size}`, left, 217, C.mute, 11);
        [...S.stores[who]].reverse().slice(0, most).forEach(([key, item], k) => {
          const cx = x + k * 38, fresh = S.clock - item.born < 0.7, hot = fresh ? C.good : S.clock - item.used < 0.7 ? C.blue : null;
          U.shape(ctx, cx, 188, 34, 32, hot ? U.mix(hot, C.bg, 0.55) : '#2a2f32', hot || '#454c50');
          ctx.fillStyle = KIND_COLOR[item.kind]; ctx.fillRect(cx + 5, 193, 24, 4);
          ctx.font = U.font(11, 400, U.MONO); ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.fillText(key.slice(0, 4), cx + 17, 213);
        });
      });
      if (!P.shared) { ctx.fillStyle = C.bg; ctx.fillRect(312, 180, 8, 48); }
      for (const f of S.flights) { const u = f.t * f.t * (3 - 2 * f.t); U.shape(ctx, U.lerp(f.from[0], f.to[0], u) - 6, U.lerp(f.from[1], f.to[1], u) - 6, 12, 12, f.color); }
      U.captions = [
        { color: C.ink, caption: P.links === LINKS[1] ? 'Every set reads the collection, so one picture makes all the sets, all the maps and the game stale.' : 'One picture makes only its own set, its map and the game stale.' },
        { color: P.shared ? C.good : C.bad, caption: P.shared ? 'The code on each box is a hash of everything that went into that step. Same hash, same result, so Ben fetches what Ana built.' : 'Ben builds again what Ana already has. His own cache only helps with inputs he has built before.' },
      ];
    },
  });
})();
