// Accessibility and localization demos: flash limits, plurals and word order, and pseudolocalization.
(() => {
  const { define, U } = window.Demo; const { C } = U;

  function write(ctx, text, x, y, size, color, align = 'left') {
    ctx.font = U.font(size, 600); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(text, x, y);
  }

  // ---------- Flashing and photosensitivity ----------
  const FLASH = { perSecond: 3, area: 20, swing: 0.1, redSwing: 20 / 320, darkBelow: 0.8 }; // XAG 118
  const SWEEP = 4; // seconds across the graph
  define('photosensitivity', {
    h: 290,
    hint: 'Nothing here flashes: the graph shows how bright an effect would be. The counter applies the published limits to it. Slow it down, soften it or shrink it until it passes.',
    params: [
      { k: 'rate', label: 'Flashes', min: 0, max: 12, step: 0.5, v: 7, unit: ' per second' },
      { k: 'swing', label: 'Brightness change', min: 0, max: 100, step: 1, v: 60, unit: '%' },
      { k: 'area', label: 'Share of the screen', min: 0, max: 100, step: 5, v: 60, unit: '%' },
      { k: 'red', label: 'Saturated red', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, phase: 0, trace: [], low: 1, high: 0, dir: 0, turns: [] }),
    update(S, dt, P) {
      S.t += dt; S.phase += dt * P.rate;
      const level = 0.5 + (P.swing / 200) * Math.sin(S.phase * Math.PI * 2), need = P.red ? FLASH.redSwing : FLASH.swing;
      // A flash is a pair of opposing changes, each at least `need`, with the darker end below 0.8.
      const turn = (dir) => { S.dir = dir; S.low = S.high = level; S.turns.push(S.t); };
      S.low = Math.min(S.low, level); S.high = Math.max(S.high, level);
      if (S.dir >= 0 && S.high - level >= need && level < FLASH.darkBelow) turn(-1);
      else if (S.dir <= 0 && level - S.low >= need && S.low < FLASH.darkBelow) turn(1);
      while (S.turns.length && S.turns[0] <= S.t - 1) S.turns.shift();
      S.trace.push([S.t, level]);
      while (S.trace[0][0] < S.t - SWEEP * 0.94) S.trace.shift();
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const flashes = Math.floor(S.turns.length / 2), fast = flashes > FLASH.perSecond, large = P.area >= FLASH.area, fails = fast && large;
      const lane = {
        label: `${flashes} flashes in the last second, over ${P.area}% of the screen`, good: !fails, verdict: fails ? 'over the limit' : 'under the limit',
        caption: fails ? 'too fast and too large at once: change either one, or make the change in brightness smaller'
          : fast ? 'fast, but small on the screen: this passes the limit, and a smaller or slower effect is still kinder' : flashes ? 'three flashes a second or fewer: this passes the limit, though no game can promise to be safe for everyone' : 'the change is too small to count as a flash',
      };
      U.lanes(ctx, H, [lane], (c, w) => {
        const x = 24, y = 62, wide = 360, tall = 132, pad = 6, Y = (v) => y + tall - pad - v * (tall - 2 * pad), X = (t) => x + ((t % SWEEP) / SWEEP) * wide;
        U.text(c, 'brightness of the effect', x, y - 12, C.mute, 11);
        U.shape(c, x, y, wide, tall, C.bg2, C.line);
        c.globalAlpha = 0.6; c.strokeStyle = P.red ? C.accent : C.blue; c.lineWidth = 2; c.lineJoin = 'round'; c.beginPath();
        S.trace.forEach(([t, v], k) => { const px = X(t); if (!k || px < X(S.trace[k - 1][0])) c.moveTo(px, Y(v)); else c.lineTo(px, Y(v)); });
        c.stroke(); c.lineWidth = 1; c.globalAlpha = 1;
        U.text(c, 'one second', x + wide / SWEEP + 10, y + tall + 18, C.mute, 11);
        c.fillStyle = C.mute; c.fillRect(x, y + tall + 13, wide / SWEEP, 2);
        const sx = 424, sw = 192, sh = 108, k = Math.sqrt(P.area / 100);
        U.text(c, 'how much of the screen', sx, y - 12, C.mute, 11);
        U.shape(c, sx, y, sw, sh, C.bg2, C.line);
        c.fillStyle = (P.red ? C.accent : C.blue) + '66'; c.fillRect(sx + (sw - sw * k) / 2, y + (sh - sh * k) / 2, sw * k, sh * k);
        const e = Math.sqrt(FLASH.area / 100);
        c.strokeStyle = C.ink; c.setLineDash([3, 3]); c.strokeRect(sx + (sw - sw * e) / 2, y + (sh - sh * e) / 2, sw * e, sh * e); c.setLineDash([]);
        U.text(c, `dashed = ${FLASH.area}%`, sx, y + sh + 18, C.mute, 11);
        U.bar(c, sx, y + sh + 34, sw, 10, flashes / 12, fast ? C.bad : C.good);
        c.fillStyle = C.ink; c.fillRect(sx + (sw * FLASH.perSecond) / 12, y + sh + 30, 2, 18);
        U.text(c, `limit: ${FLASH.perSecond} per second`, sx, y + sh + 64, C.mute, 11);
      });
    },
  });

  // ---------- Text that survives translation ----------
  const SPEECH = {
    English: { code: 'en', pieces: ['You found', 'key', 's'], whole: { one: 'You found {n} key', other: 'You found {n} keys' } },
    German: { code: 'de', pieces: ['Du hast gefunden', 'Schlüssel', ''], whole: { one: 'Du hast {n} Schlüssel gefunden', other: 'Du hast {n} Schlüssel gefunden' } },
    Polish: { code: 'pl', pieces: ['Znaleziono', 'klucz', 'e'], whole: { one: 'Znaleziono {n} klucz', few: 'Znaleziono {n} klucze', many: 'Znaleziono {n} kluczy', other: 'Znaleziono {n} klucza' } },
  };
  for (const speech of Object.values(SPEECH)) speech.rules = new Intl.PluralRules(speech.code);
  function key(ctx, x, y) {
    ctx.strokeStyle = ctx.fillStyle = C.yellow; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y - 6, 5, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillRect(x - 1, y - 1, 3, 13); ctx.fillRect(x + 2, y + 8, 5, 3); ctx.fillRect(x + 2, y + 3, 4, 3);
  }
  define('localization-ready-text', {
    h: 300,
    hint: 'Left: the code glues three translated pieces together. Right: the translator gets the whole sentence, with one version for each plural form. Switch the language, then drag the count.',
    params: [
      { k: 'language', label: 'Language', type: 'select', options: Object.keys(SPEECH), v: 'Polish' },
      { k: 'n', label: 'Keys found', min: 0, max: 25, step: 1, v: 5 },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const { pieces, whole, rules } = SPEECH[P.language], form = rules.select(P.n), right = whole[form].replace('{n}', P.n);
      const ending = P.n === 1 ? '' : pieces[2], glued = `${pieces[0]} ${P.n} ${pieces[1]}${ending}`, same = glued === right;
      const panels = [
        { label: 'pieces glued in code', good: same, verdict: same ? 'reads correctly, this time' : pieces[2] === '' ? 'wrong word order' : 'wrong plural', caption: same ? 'it matches English habits, so it looks finished' : 'the code decided the order and the plural, and the translator cannot change either' },
        { label: 'one whole message', good: true, verdict: `plural form: ${form}`, caption: 'the translator owns the sentence, and the language picks the form' },
      ];
      U.pair(ctx, H, panels, (c, w, top, base, i) => {
        U.world(c, 0, 0, w, H, { theme: 'castle', line: 226 });
        U.platform(c, -4, 226, w + 8, 60);
        U.hero(c, 60, 226, { h: 44, color: C.info, face: 1 });
        for (let k = 0; k < Math.min(P.n, 8); k++) key(c, 110 + k * 24, 214);
        const line = i ? right : glued;
        U.shape(c, 14, 56, w - 28, 44, C.bg, i || same ? C.line : C.bad);
        c.font = U.font(17, 600); const size = Math.min(17, (17 * (w - 52)) / c.measureText(line).width);
        write(c, line, w / 2, 84, size, C.ink, 'center');
        const parts = i ? [whole[form]] : [pieces[0], String(P.n), pieces[1], ending].filter(Boolean);
        c.font = U.font(11, 600);
        const widths = parts.map((part) => c.measureText(part).width + 14), all = widths.reduce((a, x) => a + x, 0) + (parts.length - 1) * 6;
        let x = w / 2 - all / 2;
        parts.forEach((part, k) => { U.shape(c, x, 116, widths[k], 20, C.bg2, C.line); write(c, part, x + 7, 130, 11, C.mute); x += widths[k] + 6; });
      });
    },
  });

  // ---------- Pseudolocalization ----------
  const ACCENTS = Object.fromEntries([...'aceinouysptlrgdACEINOUYSPTLRGD'].map((from, k) => [from, [...'àçéîñôûýšþţļŕĝđÀÇÉÎÑÔÛÝŠÞŢĻŔĜĐ'][k]]));
  const pseudo = (text, extra) => `[${[...text].map((ch) => ACCENTS[ch] || ch).join('')}${'~'.repeat(Math.ceil((text.length * extra) / 100))}]`;
  const MENU = [['Play', 'Spielen'], ['Continue', 'Fortsetzen'], ['Options', 'Einstellungen'], ['Exit Game', 'Spiel beenden']];
  const BADGE = ['New!', 'Neu!'];
  define('pseudolocalization', {
    h: 330,
    hint: 'The English menu looks finished. Switch to the fake language: a missing bracket means the text was cut, and plain letters mean the text never went through translation. Then see the same faults in German.',
    params: [
      { k: 'text', label: 'Text', type: 'select', options: ['English', 'fake language', 'German'], v: 'fake language' },
      { k: 'extra', label: 'Extra length', min: 0, max: 100, step: 10, v: 40, unit: '%' },
      { k: 'fixed', label: 'Fix what it found', type: 'bool', v: false },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const say = ([en, de]) => (P.text === 'English' ? en : P.text === 'German' ? de : pseudo(en, P.extra));
      const size = 18, room = 92, labels = MENU.map(say), badge = P.fixed ? say(BADGE) : BADGE[0];
      ctx.font = U.font(size, 600);
      const widths = labels.map((label) => ctx.measureText(label).width), cut = P.fixed ? 0 : widths.filter((x) => x > room).length;
      const stuck = !P.fixed && P.text !== 'English' ? 1 : 0, english = P.text === 'English';
      const lane = {
        label: `the menu in ${english ? 'English' : P.text === 'German' ? 'German' : 'a fake language'}`, good: english ? null : !cut && !stuck,
        verdict: english ? 'no problem to be seen' : cut || stuck ? `${cut} cut off, ${stuck} never translated` : 'everything fits and is translated', verdictGood: english ? null : !cut && !stuck,
        caption: english ? 'a finished-looking menu, because the text it was built for always fits' : P.fixed ? 'buttons grow with their text and the badge reads from the string table' : P.text === 'German' ? 'the real translation breaks in the places the fake one pointed at' : 'no translator yet, and the faults are already on screen',
      };
      U.lanes(ctx, H, [lane], (c, w, h) => {
        U.world(c, 0, 0, w, h, { theme: 'dusk', line: 276 });
        U.platform(c, -4, 276, w + 8, 60);
        U.hero(c, 500, 276, { h: 60, color: C.accent, face: -1 }); U.prop(c, 'tree', 580, 276, 96);
        const wide = P.fixed ? Math.max(room, ...widths) + 28 : room + 28;
        labels.forEach((label, k) => {
          const x = 70, y = 52 + k * 54, bad = !P.fixed && widths[k] > room;
          U.shape(c, x, y, wide, 38, C.bg, bad ? C.bad : C.line);
          c.save(); c.beginPath(); c.rect(x + 14, y, wide - 28, 38); c.clip(); write(c, label, x + 14, y + 25, size, C.ink); c.restore();
        });
        c.font = U.font(13, 600);
        const bw = c.measureText(badge).width + 16;
        U.shape(c, 70 + wide + 12, 60, bw, 22, stuck ? C.bad : C.yellow); write(c, badge, 70 + wide + 20, 76, 13, C.bg);
      });
    },
  });
})();
