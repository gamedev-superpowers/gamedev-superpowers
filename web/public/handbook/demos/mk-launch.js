// Marketing and launch demos: the first week, the two years after it, and a demo that people get through
(() => {
  const { define, U } = window.Demo; const { C } = U;
  const whole = (n) => Math.round(n).toLocaleString('en-US');

  // ---- launch week ----
  const DAYS = ['Day 1', '2', '3', '4', '5', '6', '7'];
  const SHARE = [0.34, 0.17, 0.13, 0.11, 0.09, 0.08, 0.08]; // our week; two reported launches sold 32% and 35% of it on day one
  // Copies sold in the first week for each wishlist, as the developers reported them.
  const REPORTED = [
    { ratio: 104 / 2500, name: 'Forge Industry', row: 0 },
    { ratio: 0.17, name: 'Lost Ember', row: 1 },
    { ratio: 11167 / 40432, name: 'Instruments of Destruction', row: 0 },
    { ratio: 1165 / 1400, name: 'Krumit’s Tale', row: 0 },
  ];
  const LOW = 0.02, HIGH = 1;
  const DROP = 0.55, WEEK = 7 * DROP;

  function box(ctx, x, y, w, h, returned) {
    if (returned) {
      ctx.strokeStyle = C.bad; ctx.lineWidth = 1; ctx.setLineDash([3, 2]); ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); ctx.setLineDash([]);
      return;
    }
    ctx.fillStyle = '#c99a5b'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = '#e0b878'; ctx.fillRect(x + 1, y + 1, w - 2, 2);
    ctx.fillStyle = '#f3dfb4'; ctx.fillRect(x + w / 2 - 2, y + 1, 4, h - 2);
  }

  define('launch-week', {
    h: 400, fidelity: 'model', modelNote: 'First-week copies are wishlists times a ratio, spread over seven days by a fixed curve. The four named points are ratios that developers reported for their own games. The band is GameDiscoverCo’s estimated median for September 2024 to August 2025.',
    hint: 'Move the ratio along the line and watch the same wishlists turn into a different week. A simple model, not a forecast; the four named dots are real reported launches.',
    params: [
      { k: 'wishlists', label: 'Wishlists at launch', min: 1000, max: 50000, step: 500, v: 5000 },
      { k: 'ratio', label: 'Copies per wishlist in week one', min: 0.02, max: 0.9, step: 0.01, v: 0.15 },
      { k: 'refunds', label: 'Refunded', min: 0, max: 25, step: 1, v: 10, unit: '%' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t = (S.t + dt) % (WEEK + 3.5); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const copies = P.wishlists * P.ratio, kept = copies * (1 - P.refunds / 100), good = P.ratio >= 0.1;
      const lane = {
        label: `${whole(P.wishlists)} wishlists, ${P.ratio.toFixed(2)} copies for each`, good, verdict: `${whole(copies)} sold, ${whole(kept)} kept`,
        caption: `with the same ${whole(P.wishlists)} wishlists, the lowest reported ratio here gives ${whole(P.wishlists * REPORTED[0].ratio)} copies and the highest ${whole(P.wishlists * REPORTED[3].ratio)}`,
      };
      U.lanes(ctx, H, [lane], (c, w) => {
        // The height of a stack shows the ratio, so one box stands for more copies when there are more wishlists.
        const floor = 252, left = 28, col = (w - 56) / 7, bw = 21, bh = 12, wide = 3;
        const rows = 14, per = Math.max(P.wishlists * 0.0025, (copies * SHARE[0]) / (wide * rows)), day = Math.floor(S.t / DROP);
        U.text(c, `one box = ${per < 10 ? per.toFixed(1) : whole(per)} copies`, w - 28, 50, C.mute, 11, 'right');
        let boxes = 0; // returned boxes are counted over the whole week, so that small days do not round up
        DAYS.forEach((name, d) => {
          const x = left + d * col, sold = copies * SHARE[d], shown = Math.max(1, Math.round(sold / per)), before = Math.round(boxes * P.refunds / 100);
          boxes += shown;
          const gone = Math.round(boxes * P.refunds / 100) - before;
          c.fillStyle = d === day ? '#2a2e31' : C.bg2; c.fillRect(x + 3, 60, col - 6, floor - 60);
          c.fillStyle = C.line; c.fillRect(x + 3, floor, col - 6, 3);
          U.text(c, name, x + col / 2, floor + 19, d <= day ? C.ink : C.mute, 12, 'center');
          if (d > day) return;
          const u = U.clamp((S.t - d * DROP) / DROP, 0, 1), ox = x + (col - wide * bw) / 2;
          for (let k = 0; k < shown; k++) {
            const start = (k / shown) * 0.6, fall = U.clamp((u - start) / 0.35, 0, 1);
            if (!fall) continue;
            const y = floor - (Math.floor(k / wide) + 1) * bh, from = 62;
            box(c, ox + (k % wide) * bw, from + (y - from) * fall * fall, bw, bh, k >= shown - gone && S.t > WEEK);
          }
          const top = floor - Math.ceil(shown / wide) * bh;
          if (u === 1) U.tag(c, x + col / 2, Math.max(76, top - 9), whole(sold), C.ink);
        });
        // The line of ratios. Equal steps to the right are equal multiples.
        const x0 = 40, x1 = w - 40, y = 326, X = (r) => x0 + (Math.log(r / LOW) / Math.log(HIGH / LOW)) * (x1 - x0);
        c.fillStyle = C.yellow + '3a'; c.fillRect(X(0.1), y - 9, X(0.15) - X(0.1), 18);
        c.fillStyle = C.line; c.fillRect(x0, y - 1, x1 - x0, 2);
        U.text(c, 'median', X(0.15) - 6, y + 26, C.yellow, 11, 'right');
        REPORTED.forEach((r, k) => {
          const x = X(r.ratio); U.circle(c, x, y, 5, C.info);
          c.fillStyle = C.info + '66'; c.fillRect(x, y + 6, 1, 8 + r.row * 16);
          U.text(c, U.phone ? r.name : `${r.name} ${r.ratio.toFixed(2)}`, x, y + 26 + (U.phone ? (k % 2) * 20 : r.row * 16), C.info, 11, 'center');
        });
        const you = X(P.ratio); c.fillStyle = C.accent; c.beginPath(); c.moveTo(you, y - 3); c.lineTo(you - 7, y - 15); c.lineTo(you + 7, y - 15); c.fill();
        U.text(c, 'you', you, y - 20, C.accent, 12, 'center');
      });
    },
  });

  // ---- after launch ----
  const WEEKS = 104, PRICE = 9; // what one more copy leaves a small studio, in dollars, after the store's share, taxes and discounts
  const COST = 1000; // one week of one person
  const SALES = [20, 33, 46, 59, 72, 85, 98], UPDATES = [14, 33, 59, 85];
  const PLANS = { 'nothing at all': [false, false], 'only the big sales': [true, false], 'updates, some on a sale': [true, true] };
  // Copies in one week as a share of week one. Tuned so that "only the big sales" ends near the median of GameDiscoverCo's study.
  const base = (w) => (w === 0 ? 1 : 0.21 * Math.pow(w, -1.05) + 0.001);
  const saleAt = (w) => { const k = SALES.indexOf(w); return k < 0 ? 0 : 0.26 * Math.pow(0.84, k); };
  const updateAt = (w) => {
    let extra = 0;
    UPDATES.forEach((u, k) => { if (w >= u && w < u + 5) extra += (SALES.includes(u) ? 0.16 : 0.09) * Math.pow(0.62, k) * Math.pow(0.45, w - u); });
    return extra;
  };
  const updateTotal = (k) => { let sum = 0; for (let j = 0; j < 5; j++) sum += (SALES.includes(UPDATES[k]) ? 0.16 : 0.09) * Math.pow(0.62, k) * Math.pow(0.45, j); return sum; };

  define('after-launch-sales', {
    h: 380, fidelity: 'model', modelNote: 'A made-up game. The plan with only sales is tuned to land near the medians GameDiscoverCo estimated in 2026 for about 5,000 Steam games: 2.59 times week one after a year, 3.32 times after two. The size of each update bump, $9 kept for a copy and $1,000 for a week of work are our own assumptions.',
    hint: 'Pick a plan, then make updates more expensive or the launch smaller. A green gift earned back its work, a red one did not, and that is the moment to stop. A simple model, not a forecast.',
    params: [
      { k: 'plan', label: 'After launch you do', type: 'select', options: Object.keys(PLANS), v: 'updates, some on a sale' },
      { k: 'first', label: 'Copies in week one', min: 500, max: 10000, step: 500, v: 3000 },
      { k: 'work', label: 'Work in one update', min: 1, max: 12, step: 1, v: 3, unit: ' weeks' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t = (S.t + dt) % 12; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const [sales, updates] = PLANS[P.plan], now = U.clamp(S.t / 8, 0, 1) * (WEEKS - 1);
      const at = (w) => base(w) + (sales ? saleAt(w) : 0) + (updates ? updateAt(w) : 0);
      const upTo = (end) => { let sum = 0; for (let w = 0; w <= end; w++) sum += at(w); return sum; };
      const paid = UPDATES.map((_, k) => updateTotal(k) * P.first * PRICE - P.work * COST), won = paid.filter((p) => p > 0).length, total = upTo(WEEKS - 1);
      const lane = {
        label: `${whole(P.first)} copies in week one, then two years`, good: sales && (!updates || won >= 2),
        verdict: updates ? `${total.toFixed(1)}x week one, ${won} of 4 updates paid off` : `${total.toFixed(1)}x week one`,
        caption: !sales ? 'the line sinks and nothing brings it back, since people waiting for a discount never hear about one'
          : !updates ? 'most later copies are sold in a few weeks, and each big sale brings a little less than the last'
            : won === 4 ? 'every update earned back its own work, so there is a reason to make another' : won ? `after ${won === 1 ? 'the first good update' : `${won} good updates`} the work costs more than the extra copies bring` : 'no update earned back its work: fix what is broken, join the sales and start the next game',
      };
      U.lanes(ctx, H, [lane], (c, w) => {
        const x0 = 34, x1 = w - 24, floor = 252, top = 62, step = (x1 - x0) / WEEKS, tall = (v) => Math.min(1, v / 0.42) * (floor - top - 14);
        [[0, 'launch'], [52, 'one year'], [103.5, 'two years']].forEach(([k, name], i) => { c.fillStyle = C.grid; c.fillRect(x0 + k * step, top, 1, floor - top); U.text(c, name, x0 + k * step, floor + 20, C.mute, 11, i === 0 ? 'left' : i === 1 ? 'center' : 'right'); });
        for (let k = 0; k < WEEKS; k++) {
          const x = x0 + k * step, seen = k <= now, a = seen ? '' : '30';
          let y = floor;
          [[base(k), C.blue], [sales ? saleAt(k) : 0, C.yellow], [updates ? updateAt(k) : 0, C.violet]].forEach(([v, color]) => { const h = tall(v); if (h <= 0) return; c.fillStyle = color + a; c.fillRect(x + 0.6, y - h, step - 1.2, h); y -= h; });
        }
        // Week one is far taller than the rest, so its column is cut.
        c.fillStyle = C.bg; c.fillRect(x0 - 2, top + 34, step + 4, 5); U.text(c, U.phone ? 'taller' : 'week one is much taller', x0 + 12, top + 22, C.mute, 11);
        c.fillStyle = C.line; c.fillRect(x0, floor, x1 - x0, 2);
        if (updates) UPDATES.forEach((u, k) => {
          const seen = u <= now, x = x0 + (u + 0.5) * step, y = floor - tall(at(u)) - 12 + (seen ? 0 : 6), ok = paid[k] > 0, color = !seen ? C.line : ok ? C.good : C.bad;
          c.fillStyle = color; c.fillRect(x - 9, y - 12, 18, 13); c.fillRect(x - 11, y - 16, 22, 5);
          c.fillStyle = C.bg; c.fillRect(x - 1.5, y - 16, 3, 17);
          c.strokeStyle = color; c.lineWidth = 2; c.beginPath(); c.arc(x - 4, y - 19, 3.5, 0, 7); c.moveTo(x + 7.5, y - 19); c.arc(x + 4, y - 19, 3.5, 0, 7); c.stroke(); c.lineWidth = 1;
          if (seen) U.text(c, `${ok ? '+' : '−'}$${whole(Math.abs(paid[k]))}`, x, y - 30, color, 12, 'center');
        });
        [[C.blue, 'every day', true], [C.yellow, 'big sale', sales], [C.violet, 'update', updates]].filter((r) => r[2]).forEach(([color, name], k) => { c.fillStyle = color; c.fillRect(w - 112, 44 + k * 17, 10, 10); U.text(c, name, w - 96, 53 + k * 17, C.mute, 11); });
        // Copies so far against the median.
        const y = 310, span = 5, X = (v) => x0 + (v / span) * (x1 - x0), sofar = upTo(Math.floor(now));
        U.text(c, 'copies so far', x0, y - 9, C.mute, 11);
        c.fillStyle = C.grid; c.fillRect(x0, y, x1 - x0, 16); c.fillStyle = C.info; c.fillRect(x0, y, X(sofar) - x0, 16);
        [[2.59, 'median, one year'], [3.32, 'median, two years']].forEach(([v, name], i) => { c.fillStyle = C.ink; c.fillRect(X(v) - 1, y - 4, 2, 24); U.text(c, name, X(v) + (i ? 4 : -4), y + 34, C.ink, 11, i ? 'left' : 'right'); });
      });
    },
  });

  // ---- demos and festivals ----
  // Minutes each player would stay if nothing stopped them, and whether the unclear first room loses them.
  const PLAYERS = [4, 9, 12, 14, 18, 21, 24, 28, 33, 38, 46, 58].map((want, k) => ({ want, lost: k % 5 === 1 || k % 5 === 3, color: [C.info, C.violet, C.yellow, C.pink, C.blue, C.good][k % 6], pace: 0.85 + U.hash(k, 3, 2) * 0.3 }));
  const SPAN = 60, BUG = 7;
  const LIMITS = { 'after 20 minutes': 20, 'after one chapter': 32, 'never: one chapter, replayable': null };
  const OUT = ['the day it begins', 'two months before'];

  define('demos-and-next-fest', {
    h: 400, fidelity: 'model', modelNote: 'Twelve invented players. How long each would like to play, the confusing room at minute 7 and the length of the chapter are made up. The 14-minute mark is the median of the median playtimes of 130 demos in How To Market A Game’s surveys from 2022.',
    hint: 'Twelve players try your demo in the festival. Change where it ends and when it came out, and see who falls into the confusing room and who hits the wall while still having fun. A simple model, not a forecast.',
    params: [
      { k: 'limit', label: 'The demo ends', type: 'select', options: Object.keys(LIMITS), v: 'after 20 minutes' },
      { k: 'out', label: 'The demo came out', type: 'select', options: OUT, v: OUT[0] },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t = (S.t + dt) % 11; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const wall = LIMITS[P.limit], fixed = P.out === OUT[1], clock = U.clamp(S.t / 8, 0, 1) * SPAN;
      const ends = PLAYERS.map((p) => (!fixed && p.lost && p.want > BUG ? { at: BUG, why: 'lost' } : wall && p.want > wall ? { at: wall, why: 'wall' } : { at: p.want, why: 'done' }));
      const sorted = ends.map((e) => e.at).sort((a, b) => a - b), median = (sorted[5] + sorted[6]) / 2;
      const lost = ends.filter((e) => e.why === 'lost').length, cut = ends.filter((e) => e.why === 'wall').length;
      const lane = {
        label: 'Twelve players in the festival', good: lost === 0 && cut <= 4, verdict: `half of them played ${Math.round(median)} minutes or more`,
        caption: `${lost ? `${lost} players got lost in a room that nobody had tested on strangers` : 'the confusing room was found and fixed before the crowd came'}${cut ? `, and ${cut} were stopped while they still wanted more` : ', and nobody was stopped while having fun'}`,
      };
      U.lanes(ctx, H, [lane], (c, w) => {
        const x0 = 30, x1 = w - 26, X = (m) => x0 + (m / SPAN) * (x1 - x0), top = 62, row = 23, bottom = top + row * 12;
        c.fillStyle = C.bg2; c.fillRect(x0, top, x1 - x0, bottom - top);
        // The room at minute 7: a hole, or a bridge once it is fixed.
        c.fillStyle = fixed ? C.good + '26' : C.bad + '30'; c.fillRect(X(BUG) - 9, top, 18, bottom - top);
        if (fixed) for (let y = top + 3; y < bottom; y += 8) { c.fillStyle = '#c99a5b'; c.fillRect(X(BUG) - 9, y, 18, 5); }
        U.text(c, fixed ? 'fixed room' : 'confusing room', X(BUG), top - 8, fixed ? C.good : C.bad, 11, 'center');
        if (wall) {
          for (let y = top; y < bottom; y += 12) for (let k = 0; k < 2; k++) { c.fillStyle = (y / 12 + k) % 2 < 1 ? '#7c4a46' : '#93574f'; c.fillRect(X(wall) + 7 + k * 8, y, 7, 11); }
          U.text(c, wall === 20 ? 'time is up' : 'end of the chapter', X(wall) + 14, top - 8, C.accent, 11, 'center');
        } else { c.fillStyle = C.good + '55'; c.fillRect(X(32), top, 2, bottom - top); U.text(c, 'chapter over, play it again', X(32), top - 8, C.good, 11, 'center'); }
        PLAYERS.forEach((p, k) => {
          const e = ends[k], m = Math.min(clock * p.pace, e.at), done = m >= e.at, y = top + row * (k + 1) - 2, x = X(m);
          c.fillStyle = p.color + '45'; c.fillRect(x0, y - 3, x - x0, 3);
          if (e.why === 'lost' && done) { U.hero(c, x, y + 1, { h: 19, color: C.mute, face: -1, lean: 0.3, alpha: 0.75 }); U.text(c, '?', x + 13, y - 5, C.bad, 13); } else {
            U.hero(c, x, y, { h: 19, color: p.color, face: 1, run: done ? null : S.t * 9 + k });
            if (done && e.why === 'done') { const side = p.want < 10 ? 1 : -1; c.fillStyle = C.bg2; c.fillRect(side > 0 ? x + 10 : x - 52, y - 16, 42, 14); U.text(c, `${p.want} min`, x + 12 * side, y - 5, C.ink, 11, side > 0 ? 'left' : 'right'); }
            if (done && e.why === 'wall') { const b = X(wall) + 28; c.fillStyle = C.accent; c.fillRect(b, y - 9, X(p.want) - b > 6 ? X(p.want) - b : 6, 4); }
          }
        });
        c.fillStyle = C.ink; for (let y = top; y < bottom; y += 7) c.fillRect(X(14), y, 1, 3);
        const base2 = bottom + 18;
        [0, 14, 30, 45, 60].forEach((m) => U.text(c, m === 0 ? 'start' : m === 14 ? '14: a real survey’s median' : `${m} min`, X(m), base2, m === 14 ? C.ink : C.mute, 11, m === 0 ? 'left' : m === 60 ? 'right' : 'center'));
        if (wall && cut) { c.fillStyle = C.accent; c.fillRect(x0, base2 + 16, 18, 4); U.text(c, 'play that the end of the demo cut off', x0 + 26, base2 + 21, C.mute, 11); }
      });
    },
  });
})();
