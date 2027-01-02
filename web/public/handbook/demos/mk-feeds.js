// Social media demos: where to post, what to post, and how often one person can
(() => {
  const { define, U } = window.Demo; const { C } = U;

  // A small made-up platformer, used as the game in every post.
  function game(ctx, x, y, w, h, t, o = {}) {
    const { theme = 'dusk', size = h * 0.3, hazard = true } = o;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y);
    const floor = Math.round(h * 0.8), u = (t * 0.42) % 1, jump = u > 0.28 && u < 0.72 ? Math.sin(((u - 0.28) / 0.44) * Math.PI) : 0;
    U.world(ctx, 0, 0, w, h, { theme, line: floor }); U.platform(ctx, -4, floor, w + 8, h - floor + 4);
    if (hazard) U.prop(ctx, 'spikes', w * 0.5, floor, size * 0.45);
    if (hazard && u < 0.5) U.prop(ctx, 'coin', w * 0.5, floor - size * 1.35, size * 0.45);
    U.hero(ctx, w * (0.12 + u * 0.76), floor - jump * size * 1.15, { h: size, color: C.info, face: 1, run: jump ? null : t * 9, air: jump > 0 });
    ctx.restore();
  }

  // ---- choosing-your-channels ----
  const WEEKS = 12, WEEK = 1.15, UPKEEP = 1, MAX = 6;
  define('choosing-your-channels', {
    h: 392, fidelity: 'model', modelNote: 'One hour of upkeep per place and one hour per post are our round numbers. Yours will differ.',
    hint: 'Every place costs an hour a week in replies and habits before you post anything. Lower the number of places and watch the phones light up. A simple model, not a forecast.',
    params: [
      { k: 'places', label: 'Places you post in', min: 1, max: MAX, step: 1, v: 4 },
      { k: 'hours', label: 'Hours you have', min: 3, max: 10, step: 1, v: 5, unit: ' h/week' },
      { k: 'crowd', label: 'Who reads there', type: 'select', options: ['players of this kind of game', 'other developers'], v: 'players of this kind of game' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t = (S.t + dt) % (WEEKS * WEEK + 2); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const n = Math.round(P.places), hours = Math.round(P.hours), left = Math.max(0, hours - n * UPKEEP), rate = left / n, now = Math.min(WEEKS, S.t / WEEK), players = P.crowd.startsWith('players');
      const every = rate ? 1 / rate : Infinity, good = every <= 1.01 && players;
      // the k-th post in place i, in weeks; places take turns
      const postsBy = (i, at) => (rate ? Math.max(0, Math.floor((at - 0.15 - (i / n) * every) * rate + 1)) : 0);
      const verdict = !rate ? 'no time left to post at all' : every <= 1.01 ? `${+rate.toFixed(1)} posts a week in each place` : `each place hears from you every ${+every.toFixed(1)} weeks`;
      U.lanes(ctx, H, [{ label: `week ${Math.min(WEEKS, Math.floor(now) + 1)} of ${WEEKS}`, good, verdict, verdictGood: every <= 1.01,
        caption: !players ? 'developers are kind and useful, and few of them buy the game' : !rate ? 'all the time goes into being there, and none into showing the game' : every > 1.01 ? 'the hours are spread so thin that every place looks abandoned' : 'few places, each one alive, and people who play this kind of game' }], (c, w, h) => {
        // the week as blocks of an hour
        U.text(c, 'your week', 24, 56, C.mute, 12);
        for (let k = 0; k < hours; k++) { const up = k < Math.min(hours, n * UPKEEP); U.shape(c, 104 + k * 25, 42, 21, 19, up ? C.line : C.good); }
        U.shape(c, 376, 46, 11, 11, C.line); U.text(c, 'upkeep', 393, 56, C.mute, 12); U.shape(c, 456, 46, 11, 11, C.good); U.text(c, 'making posts', 473, 56, C.mute, 12);
        const pw = 86, ph = 150, gap = 101, x0 = (w - (MAX * gap - (gap - pw))) / 2, y0 = 80;
        let total = 0;
        for (let i = 0; i < MAX; i++) {
          const x = x0 + i * gap;
          if (i >= n) { c.save(); c.strokeStyle = C.line; c.setLineDash([4, 5]); c.strokeRect(x + 0.5, y0 + 0.5, pw, ph); c.restore(); U.text(c, 'not opened', x + pw / 2, y0 + ph / 2 + 4, C.mute, 11, 'center'); continue; }
          const made = postsBy(i, now), last = made ? 0.15 + (made - 1 + i / n) * every : -1, age = now - last, fresh = made > 0 && age < 1.35, since = made ? age * WEEK : 9;
          total += made;
          U.shape(c, x, y0, pw, ph, fresh ? '#202427' : C.bg2, fresh ? C.ink : C.line);
          c.fillStyle = C.line; c.fillRect(x + pw / 2 - 9, y0 + 5, 18, 3);
          c.save(); c.beginPath(); c.rect(x + 5, y0 + 13, pw - 10, ph - 20); c.clip();
          const slide = made ? U.clamp(1 - since / 0.3, 0, 1) : 0;
          for (let k = 0; k < 3; k++) { // your last posts, the newest on top
            const y = y0 + 13 + (k - slide) * 66;
            if (k < made) { game(c, x + 5, y, pw - 10, 48, S.t + k * 0.7 + i * 0.4, { theme: ['dusk', 'city', 'desert', 'snow'][(made - k + i) % 4], size: 19 }); c.fillStyle = C.line; c.fillRect(x + 7, y + 53, 40, 4); }
            else { c.fillStyle = C.grid; c.fillRect(x + 5, y, pw - 10, 48); c.fillRect(x + 7, y + 53, 40, 4); }
          }
          if (!fresh) { c.fillStyle = C.bg + '98'; c.fillRect(x, y0, pw, ph); }
          c.restore();
          U.text(c, !made ? 'no post yet' : fresh ? 'new post' : `${Math.floor(age)} weeks ago`, x + pw / 2, y0 + ph + 17, fresh ? C.good : C.mute, 11.5, 'center');
          // the people standing in front of this phone
          window.Demo.art.enter('');
          for (let k = 0; k < 3; k++) {
            const px = x + 15 + k * 28, happy = fresh && since < 0.9, hop = happy ? Math.abs(Math.sin(since * 9 + k)) * 4 : 0;
            c.save(); c.globalAlpha = fresh ? 1 : 0.45; U.hero(c, px, y0 + ph + 72 - hop, { h: 26, color: players ? [C.info, C.yellow, C.good][k] : C.violet, face: k % 2 ? -1 : 1 }); c.restore();
            if (happy && (players || k === 1)) { c.save(); c.globalAlpha = 1 - since / 0.9; if (players) U.prop(c, 'heart', px, y0 + ph + 45 - since * 14, 13); else U.text(c, 'nice!', px, y0 + ph + 40 - since * 6, C.violet, 11, 'center'); c.restore(); }
          }
        }
        // wishlists collected
        const wl = players ? total : Math.floor(total / 8), y = 324, shown = Math.min(wl, 108);
        U.text(c, 'wishlists', 24, y + 12, C.ink, 12.5);
        for (let k = 0; k < shown; k++) { c.fillStyle = C.accent; c.fillRect(104 + (k % 54) * 9, y + Math.floor(k / 54) * 13, 7, 10); }
        for (let k = shown; k < 54; k++) { c.fillStyle = C.grid; c.fillRect(104 + k * 9, y, 7, 10); }
        U.text(c, `${total} posts in total`, 104, y + 44, C.mute, 12); U.text(c, players ? 'people who can want the game' : 'people who make their own games', w - 24, y + 44, players ? C.good : C.violet, 12, 'right');
      });
    },
  });

  // ---- posts-that-show-the-game ----
  const POSTS = {
    'one action, looping': { text: 'Jump, grab, land.', alt: 'A small robot jumps over spikes and takes a coin.' },
    'before and after': { text: 'Same level, four months apart.', alt: 'Gray boxes turn into a green valley with a windmill.' },
    'a funny bug': { text: 'I touched one number.', alt: 'The robot spins in the air as coins pour out of it.' },
    'a question': { text: 'Which jump would you keep?', alt: 'Two robots side by side: a low jump and a high jump.' },
  };
  function scene(ctx, kind, x, y, w, h, t, size) {
    const loop = 1 / 0.42;
    if (kind === 'one action, looping') return game(ctx, x, y, w, h, t, { size });
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const floor = Math.round(h * 0.8);
    if (kind === 'before and after') {
      game(ctx, x, y, w, h, t, { size });
      const u = (t % (loop * 2)) / (loop * 2), cut = w * U.clamp(u < 0.5 ? 1.25 - u * 3 : -0.25 + (u - 0.5) * 3, 0.04, 0.96), run = (t * 0.42) % 1, jump = run > 0.28 && run < 0.72 ? Math.sin(((run - 0.28) / 0.44) * Math.PI) : 0;
      ctx.beginPath(); ctx.rect(x, y, cut, h); ctx.clip();
      ctx.fillStyle = '#5d6468'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#7d868b'; ctx.fillRect(x, y + floor, w, h); ctx.fillStyle = '#4a5054';
      [[0.08, 0.3], [0.3, 0.2], [0.68, 0.36], [0.86, 0.22]].forEach(([a, b]) => ctx.fillRect(x + a * w, y + floor - b * h, w * 0.1, b * h));
      ctx.fillStyle = C.bad; ctx.fillRect(x + w * 0.5 - size * 0.25, y + floor - size * 0.35, size * 0.5, size * 0.35);
      ctx.fillStyle = C.ink; ctx.fillRect(x + w * (0.12 + run * 0.76) - size * 0.2, y + floor - jump * size * 1.15 - size, size * 0.4, size);
      ctx.fillStyle = C.ink; ctx.fillRect(x + cut - 2, y, 2, h);
    } else if (kind === 'a funny bug') {
      U.world(ctx, x, y, w, h, { theme: 'desert', line: floor }); U.platform(ctx, x - 4, y + floor, w + 8, h - floor + 4);
      const u = (t * 0.42) % 1, up = u < 0.25 ? 0 : 1, cx = x + w * 0.5, cy = y + floor - size * 0.5 - up * size * 0.75;
      if (up) for (let k = 0; k < 14; k++) { const life = (u * 3 + k / 14) % 1, a = k * 2.4; U.prop(ctx, 'coin', cx + Math.cos(a) * life * size * 2.6, cy + size * 0.2 - Math.sin(life * Math.PI) * size * 0.9 + life * size * 0.6, size * 0.3); }
      ctx.save(); ctx.translate(cx, cy); if (up) ctx.rotate(u * 38); U.hero(ctx, 0, size * 0.5, { h: size, color: C.info, face: 1, air: up > 0 }); ctx.restore();
    } else {
      for (let k = 0; k < 2; k++) {
        const hx = x + (k * w) / 2, u = (t * 0.62) % 1, jump = Math.sin(U.clamp((u - 0.1) / 0.7, 0, 1) * Math.PI) * size * (k ? 1.25 : 0.45);
        ctx.save(); ctx.beginPath(); ctx.rect(hx, y, w / 2, h); ctx.clip();
        U.world(ctx, hx, y, w / 2, h, { theme: k ? 'city' : 'dusk', line: floor }); U.platform(ctx, hx - 4, y + floor, w / 2 + 8, h - floor + 4);
        U.hero(ctx, hx + w / 4, y + floor - jump, { h: size, color: k ? C.yellow : C.info, face: 1, air: jump > 1 }); ctx.restore();
        U.tag(ctx, hx + 14, y + 16, k ? 'B' : 'A', k ? C.yellow : C.info);
      }
      ctx.fillStyle = C.bg; ctx.fillRect(x + w / 2 - 1, y, 2, h);
    }
    ctx.restore();
  }
  const MON = { x: 24, y: 58, w: 352, h: 198 }, CELL = { x: 452, y: 42, w: 152, h: 316 };
  define('posts-that-show-the-game', {
    h: 384,
    hint: 'The left side is your monitor, the right side is what arrives on a phone. Go from the whole screen to the action, then try the other kinds of post.',
    params: [
      { k: 'post', label: 'Post', type: 'select', options: Object.keys(POSTS), v: 'one action, looping' },
      { k: 'crop', label: 'Recorded', type: 'select', options: ['the whole editor', 'close on the action'], v: 'the whole editor' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const close = P.crop !== 'the whole editor', post = POSTS[P.post], mw = CELL.w - 12, mh = close ? mw : Math.round((mw * MON.h) / MON.w), k = mw / MON.w;
      const heroMon = 40, tall = close ? 42 : Math.round(heroMon * k), hud = Math.round(12 * k);
      U.lanes(ctx, H, [{ label: 'your monitor, then a phone', good: close, verdict: `the character is ${tall} px tall on the phone`,
        caption: close ? 'one thing happens, it is large, and it starts again by itself' : 'panels, tiny text and a tiny character: true to your day, and unreadable in a feed' }], (c, w, h) => {
        // monitor with an engine around the game
        U.shape(c, MON.x - 6, MON.y - 6, MON.w + 12, MON.h + 12, C.bg, C.line); c.fillStyle = C.line; c.fillRect(MON.x + 146, MON.y + MON.h + 6, 60, 12); c.fillRect(MON.x + 116, MON.y + MON.h + 18, 120, 4);
        const editor = (c2, x, y, s) => { // the whole editor window, drawn at scale s
          c2.save(); c2.translate(x, y); c2.scale(s, s);
          c2.fillStyle = '#24282b'; c2.fillRect(0, 0, MON.w, MON.h);
          U.text(c2, 'File  Edit  Build  Window', 8, 13, C.mute, 11);
          for (let i = 0; i < 8; i++) { c2.fillStyle = C.line; c2.fillRect(8 + (i % 3) * 6, 28 + i * 15, 48 - (i % 3) * 6, 5); c2.fillRect(MON.w - 62, 28 + i * 15, 24, 5); c2.fillStyle = C.bg; c2.fillRect(MON.w - 34, 26 + i * 15, 27, 9); }
          c2.fillStyle = C.bg; c2.fillRect(0, 154, MON.w, 44);
          for (let i = 0; i < 8; i++) U.shape(c2, 10 + i * 42, 162, 30, 28, [C.line, C.blue, C.violet, C.line][i % 4]);
          c2.restore();
          scene(c2, P.post, x + 66 * s, y + 20 * s, 218 * s, 130 * s, S.t, heroMon * s);
        };
        editor(c, MON.x, MON.y, 1);
        const r = close ? [MON.x + 66 + 44, MON.y + 20, 130, 130] : [MON.x, MON.y, MON.w, MON.h];
        c.save(); c.strokeStyle = C.accent; c.lineWidth = 2; c.setLineDash([7, 5]); c.lineDashOffset = -S.t * 14; c.strokeRect(r[0], r[1], r[2], r[3]); c.restore();
        if (close || !U.phone) { U.circle(c, MON.x + 5, MON.y + MON.h + 32, 5, S.t % 1 < 0.6 ? C.accent : C.line); U.text(c, close ? 'recording the action' : 'recording everything', MON.x + 17, MON.y + MON.h + 36, C.mute, 12); }
        U.arrow(c, 392, 158, 432, 158, C.accent, 2.5);
        // the phone
        U.shape(c, CELL.x, CELL.y, CELL.w, CELL.h, '#1d2123', C.ink); c.fillStyle = C.line; c.fillRect(CELL.x + CELL.w / 2 - 16, CELL.y + 6, 32, 3);
        const px = CELL.x + 6, py = CELL.y + 16;
        U.circle(c, px + 11, py + 11, 9, C.info); U.text(c, 'Your game', px + 26, py + 15, C.ink, 11.5);
        c.font = U.font(12, 500); c.fillStyle = C.ink; c.textAlign = 'left';
        let line = '', ty = py + 38; for (const word of post.text.split(' ')) { if (c.measureText(line + word).width > mw - 6) { c.fillText(line, px + 2, ty); ty += 15; line = ''; } line += word + ' '; } c.fillText(line, px + 2, ty);
        const my = py + 62;
        if (close) scene(c, P.post, px, my, mw, mh, S.t, tall); else editor(c, px, my, k);
        c.fillStyle = C.line; c.fillRect(px, my + mh, mw, 3); c.fillStyle = C.accent; c.fillRect(px, my + mh, mw * ((S.t * 0.42) % 1), 3);
        const by = my + mh + 14; // answers under the post
        if (P.post === 'a question' && close) [['A', 0.42, C.info], ['B', 0.58, C.yellow]].forEach(([name, part, col], i) => { c.fillStyle = C.grid; c.fillRect(px, by + i * 20, mw, 15); c.fillStyle = col + '88'; c.fillRect(px, by + i * 20, mw * part * U.clamp((S.t % 5) / 1.5, 0, 1), 15); U.text(c, name, px + 6, by + 12 + i * 20, C.ink, 11); });
        else for (let i = 0; i < 2; i++) { U.circle(c, px + 8, by + 7 + i * 20, 6, close ? [C.yellow, C.violet][i] : C.line); c.fillStyle = C.line; c.fillRect(px + 20, by + 4 + i * 20, [82, 54][i], 6); }
        // what a screen reader says
        U.text(c, U.phone ? 'alt text, for people who cannot see it' : 'alt text, read aloud to people who cannot see the clip', 24, 324, C.mute, 11.5);
        U.text(c, post.alt, 24, 344, C.ink, 12.5);
        if (!close) U.text(c, `12 px editor text arrives at ${hud} px`, MON.x + MON.w, MON.y + MON.h + 36, C.bad, 12, 'right');
      });
    },
  });

  // ---- posting-without-burning-out ----
  const SPARE = 14, HOLD = 5; // hours outside the day job, and the hours of posting a person can hold week after week
  function season(P) {
    const rows = []; let energy = 100, stopped = null, queue = 0;
    for (let week = 0; week < WEEKS; week++) {
      const off = P.rest && week % 4 === 3, cost = P.how === 'one batch' ? 0.75 : 1.5, want = Math.round(P.posts);
      if (stopped != null) { rows.push({ posts: 0, hours: 0, game: 0, from: energy, to: energy, stopped: true }); continue; }
      const batch = P.how === 'one batch', hours = off ? 0 : want * cost, from = energy;
      energy = U.clamp(energy + (off ? 25 : (HOLD - hours) * 4.6), 0, 100);
      queue = batch && off ? want : 0;
      rows.push({ posts: off ? queue : want, queued: off && batch, off, hours, game: Math.max(0, SPARE - hours - (off ? 4 : 0)), from, to: energy });
      if (energy <= 0) stopped = week;
    }
    return { rows, stopped };
  }
  define('posting-without-burning-out', {
    h: 400, fidelity: 'model', modelNote: 'The model gives a post 1.5 hours when it is made from scratch and 0.75 hours in a batch, and lets a person hold 5 hours of posting a week. All three are our guesses.',
    hint: 'A post every day looks brave for a few weeks. Lower the number, make the posts in one batch, or keep a week free, and see which rhythm is still alive in week 12. A simple model, not a forecast.',
    params: [
      { k: 'posts', label: 'Posts a week', min: 1, max: 7, step: 1, v: 7 },
      { k: 'how', label: 'Made in', type: 'select', options: ['one at a time', 'one batch'], v: 'one at a time' },
      { k: 'rest', label: 'Every fourth week off', type: 'bool', v: false },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t = (S.t + dt) % (WEEKS * WEEK + 2.6); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const { rows, stopped } = season(P), now = Math.min(WEEKS - 0.001, S.t / WEEK), week = Math.floor(now), day = (now - week) * 7, row = rows[week];
      const out = row.stopped || (stopped === week && day > 6), energy = U.lerp(row.from, row.to, now - week), posts = rows.reduce((a, r) => a + r.posts, 0), made = rows.reduce((a, r) => a + r.game, 0);
      U.lanes(ctx, H, [{ label: `week ${week + 1}`, good: stopped == null, verdict: stopped == null ? `${posts} posts, and still going in week ${WEEKS}` : `${posts} posts, then silence from week ${stopped + 2 > WEEKS ? WEEKS : stopped + 2}`,
        caption: stopped == null ? 'a rhythm that leaves hours for the game, and a person at the end of it' : 'the account goes quiet, and the game has lost those hours too' }], (c, w, h) => {
        // the room
        const rx = 24, ry = 44, rw = 196, rh = 150;
        c.save(); c.beginPath(); c.rect(rx, ry, rw, rh); c.clip();
        U.world(c, rx, ry, rw, rh, { theme: out ? 'night' : energy < 45 ? 'city' : 'dawn', line: 118 });
        c.fillStyle = '#3a2f33'; c.fillRect(rx, ry + 126, rw, 24); c.fillStyle = '#7a5a45'; c.fillRect(rx + 96, ry + 86, 88, 7); c.fillRect(rx + 102, ry + 93, 5, 34); c.fillRect(rx + 172, ry + 93, 5, 34);
        U.shape(c, rx + 122, ry + 48, 50, 34, C.bg, C.line); c.fillStyle = C.line; c.fillRect(rx + 143, ry + 82, 8, 4);
        if (!out && !row.off) game(c, rx + 125, ry + 51, 44, 28, S.t, { size: 11 });
        if (out) { c.save(); c.translate(rx + 62, ry + 122); c.rotate(-Math.PI / 2); U.hero(c, 0, 12, { h: 52, color: C.info, face: 1 }); c.restore(); ['z', 'z', 'z'].forEach((z, k) => U.text(c, z, rx + 66 + k * 12, ry + 84 - k * 12 - Math.sin(S.t * 2 + k) * 3, C.ink, 12 + k * 2)); }
        else if (row.off) { U.prop(c, 'tree', rx + 24, ry + 127, 62); U.hero(c, rx + 62 + Math.sin(S.t * 1.2) * 18, ry + 127, { h: 52, color: C.info, face: Math.cos(S.t * 1.2) > 0 ? 1 : -1, run: S.t * 6 }); }
        else U.hero(c, rx + 78, ry + 127 + (energy < 45 ? 0 : -Math.abs(Math.sin(S.t * 7)) * 3), { h: 52, color: C.info, face: 1, hurt: energy < 30 });
        c.restore();
        const mood = out ? 'stopped' : row.off ? 'a week off' : energy < 45 ? 'tired' : 'fine';
        U.tag(c, rx + 8, ry + 16, mood, out || mood === 'tired' ? C.bad : C.good, 'left');
        U.text(c, 'energy', rx, 218, C.mute, 12); c.fillStyle = C.grid; c.fillRect(rx + 50, 208, 146, 12); c.fillStyle = energy < 45 ? C.bad : C.good; c.fillRect(rx + 50, 208, 146 * energy / 100, 12);
        // the calendar: one column a week, one box a day
        const cx = 264, cy = 62, cw = 29.5;
        U.text(c, 'what the audience sees', cx, 54, C.mute, 12);
        rows.forEach((r, i) => {
          const x = cx + i * cw, order = [2, 5, 0, 4, 1, 6, 3].slice(0, r.posts);
          for (let d = 0; d < 7; d++) {
            const past = i < week || (i === week && d <= day), on = order.includes(d);
            c.fillStyle = past && on ? (r.queued ? C.blue : C.good) : C.grid; c.fillRect(x, cy + d * 18, cw - 4, 14);
            if (past && on) { c.fillStyle = C.bg; c.beginPath(); c.moveTo(x + 9.5, cy + d * 18 + 3); c.lineTo(x + 17, cy + d * 18 + 7); c.lineTo(x + 9.5, cy + d * 18 + 11); c.fill(); }
          }
          U.text(c, `${i + 1}`, x + (cw - 4) / 2, 204, i === week ? C.ink : C.mute, 11, 'center');
        });
        U.text(c, 'week', cx - 8, 204, C.mute, 11, 'right');
        if (P.how === 'one batch' && P.rest) { c.fillStyle = C.blue; c.fillRect(478, 46, 9, 9); U.text(c, 'posted from the queue', w - 26, 54, C.mute, 11, 'right'); }
        // the hours
        const by = 336, scale = 6.6;
        U.text(c, 'your spare hours', cx, 232, C.mute, 12);
        rows.forEach((r, i) => {
          const x = cx + i * cw, part = i < week ? 1 : i === week ? now - week : 0; c.fillStyle = C.grid; c.fillRect(x, by - SPARE * scale, cw - 4, SPARE * scale);
          c.fillStyle = C.accent; c.fillRect(x, by - r.hours * scale * part, cw - 4, r.hours * scale * part);
          c.fillStyle = C.info; c.fillRect(x, by - (r.hours + r.game) * scale * part, cw - 4, r.game * scale * part);
        });
        c.fillStyle = C.accent; c.fillRect(cx, 350, 10, 10); U.text(c, 'posting', cx + 16, 359, C.mute, 12); c.fillStyle = C.info; c.fillRect(cx + 84, 350, 10, 10); U.text(c, 'the game', cx + 100, 359, C.mute, 12);
        U.text(c, 'after 12 weeks', rx, 266, C.mute, 12); U.text(c, `${posts} posts`, rx, 292, stopped == null ? C.good : C.bad, 20); U.text(c, `${Math.round(made)} hours`, rx, 322, C.info, 20); U.text(c, 'for the game', rx, 340, C.mute, 12);
      });
    },
  });
})();
