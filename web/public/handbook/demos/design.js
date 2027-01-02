// Game design chapter: each demo simulates a player (skill, reaction time, memory, loss aversion) and measures the result
(() => {
  const { define, U } = window.Demo; const { C } = U;
  const gauss = (a, b) => { const u = Math.max(1e-9, U.hash(a, b, 1)), v = U.hash(a, b, 2); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // ---------- Reward schedules ----------
  define('reward-schedules', {
    h: 400, fidelity: 'model',
    modelNote: 'Runs 1,000 Monte Carlo trials of fixed-rate drops versus linear pity escalation against a synthetic quit threshold to illustrate tail-risk distributions.',
    hint: '1,000 simulated players want the same rare prize. The bars count how many tries each one needed. The line is where many players give up.',
    params: [{ k: 'p', label: 'Drop chance', min: 1, max: 20, step: 1, v: 5, unit: ' %' }, { k: 'start', label: 'Pity starts after', min: 5, max: 60, step: 5, v: 15, unit: ' tries' },
      { k: 'step', label: 'Pity: chance added per try', min: 1, max: 10, step: 1, v: 3, unit: ' %' }, { k: 'quit', label: 'Players quit after', min: 20, max: 120, step: 10, v: 50, unit: ' dry tries' }],
    init: () => ({ t: 0, n: 0, A: [], B: [] }),
    roll(k, P, pity) { for (let t = 1; t < 400; t++) { const p = P.p / 100 + (pity && t > P.start ? (t - P.start) * P.step / 100 : 0); if (U.hash(k, t, 7) < p) return t; } return 400; },
    update(S, dt, P) { S.t += dt; const key = `${P.p}|${P.start}|${P.step}`; if (S.key !== key) Object.assign(S, this.init(), { key }); for (let r = 0; r < 12 && S.n < 1000; r++, S.n++) { S.A.push(this.roll(S.n, P, false)); S.B.push(this.roll(S.n, P, true)); } },
    draw(ctx, S, P, W, H) {
      const stats = (list) => {
        const sorted = [...list].sort((a, b) => a - b), n = sorted.length || 1;
        return { mean: sorted.reduce((a, b) => a + b, 0) / n, p99: sorted[Math.floor(n * 0.99)] || 0, quit: Math.round(100 * sorted.filter((v) => v > P.quit).length / n) };
      };
      const a = stats(S.A), b = stats(S.B);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${P.p}% chance every try`, good: false, verdict: `${a.quit}% give up`, caption: `average ${a.mean.toFixed(0)} tries, but a few players never see the prize` },
        { label: `better chances after ${P.start} tries`, good: true, verdict: `${b.quit}% give up`, verdictGood: b.quit < a.quit, caption: `average ${b.mean.toFixed(0)} tries, still a surprise and never a punishment` },
      ], (ctx, w, h, i) => {
        const ground = h - 40, scene = 168, list = i ? S.B : S.A;
        U.world(ctx, 0, 0, scene, h, { theme: 'cavern', line: ground, ground: true, seed: 3 });
        const rate = 14, player = list[Math.floor(S.t / 5) % Math.max(1, list.length)] || 1, tries = Math.min(player, Math.floor((S.t % 5) * rate) + 1);
        const dropped = tries >= player, sad = tries > P.quit, swing = dropped ? 0.6 : (S.t * rate) % 1;
        U.hero(ctx, 58, ground, { h: 36, color: sad ? C.bad : C.info, hurt: sad, lean: dropped ? 0 : 0.12 * swing });
        if (!dropped) U.blade(ctx, 70, ground - 16, -1.3 + swing * 1.6, 30);
        if (dropped) {
          U.glow(ctx, 118, ground - 22, 50, C.yellow, 0.7);
          U.prop(ctx, 'sword', 118, ground - 8 - Math.abs(Math.sin(S.t * 4)) * 6, 28);
        } else U.hero(ctx, 118, ground, { h: 34, kind: 'brute', color: C.violet, face: -1, flash: swing > 0.75, sx: swing > 0.75 ? 0.9 : 1 });
        U.tag(ctx, scene / 2, 50, dropped ? `drop on try ${player}` : `try ${tries}`, dropped ? C.yellow : sad ? C.bad : C.ink);

        const bins = 50, span = 150, left = scene + 22, bw = (w - left - 16) / bins, base = h - 36, block = 5, counts = new Array(bins).fill(0);
        list.forEach((v) => counts[Math.min(bins - 1, Math.floor((v / span) * bins))]++);
        const X = (tries) => left + (tries / span) * bins * bw, peak = Math.max(10, ...counts), rows = Math.floor((base - 62) / block);
        counts.forEach((count, k) => {
          ctx.fillStyle = (k / bins) * span > P.quit ? C.bad : i ? C.good : C.accent;
          for (let r = 0; r < Math.ceil((count / peak) * rows); r++) ctx.fillRect(left + k * bw, base - (r + 1) * block, bw - 1, block - 1);
        });
        ctx.fillStyle = C.line; ctx.fillRect(left, base, bins * bw, 2);
        ctx.fillStyle = C.bad; ctx.fillRect(X(P.quit) - 1, 46, 2, base - 46);
        U.text(ctx, 'players give up', X(P.quit) + 6, 54, C.bad, 10);
        if (i) { ctx.fillStyle = C.info; ctx.fillRect(X(P.start) - 1, 46, 2, base - 46); U.text(ctx, 'pity', X(P.start) + 5, 54, C.info, 10); }
        [0, 50, 100, 150].forEach((t) => U.text(ctx, `${t}`, X(t), base + 14, C.mute, 10, t === 150 ? 'right' : 'center'));
        U.text(ctx, `${list.length} players`, w - 14, 54, C.mute, 10, 'right');
      });
    },
  });

  // ---------- Telegraphing ----------
  define('telegraphing', {
    h: 400, fidelity: 'model',
    modelNote: 'Models player dodge rates by comparing wind-up duration against a Gaussian human reaction-time distribution plus visual-cue notice delay.',
    hint: 'The brute attacks again and again. Make the wind-up shorter and see when nobody can react in time.',
    params: [{ k: 'tell', label: 'Bottom: tell length', min: 150, max: 900, step: 50, v: 550, unit: ' ms' }, { k: 'flash', label: 'Bottom: color flash + sound', type: 'bool', v: true },
      { k: 'rt', label: 'Player reaction time', min: 180, max: 450, step: 10, v: 250, unit: ' ms' }],
    init: () => ({ t: 0, n: 0, att: [null, null], log: [[], []] }),
    lane(i, P) { return i ? { tell: P.tell / 1000, notice: P.flash ? 0.05 : 0.17 } : { tell: 0.25, notice: 0.17 }; },
    update(S, dt, P) {
      S.t += dt;
      [0, 1].forEach((i) => { let a = S.att[i]; const L = this.lane(i, P);
        if (!a) { const rt = (P.rt / 1000) + 0.04 * gauss(S.n, i + 3) + L.notice; a = S.att[i] = { t0: S.t + 0.6, rt, imp: S.t + 0.6 + L.tell, res: null }; S.n++; }
        if (!a.res && S.t >= a.imp) { a.res = a.t0 + a.rt <= a.imp ? 'dodged' : 'hit'; S.log[i].push(a.res); if (S.log[i].length > 20) S.log[i].shift(); }
        if (a.res && S.t > a.imp + 0.7) S.att[i] = null; });
    },
    draw(ctx, S, P, W, H) {
      const pct = (i) => { const log = S.log[i]; return log.length ? Math.round((log.filter((r) => r === 'dodged').length / log.length) * 100) : 0; };
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'a quick attack with no warning', good: false, verdict: `${pct(0)}% dodged`, caption: 'the pink line is the hit, and every dot is a player reacting too late' },
        { label: P.flash ? 'a slow wind-up with a flash' : 'a slow wind-up', good: true, verdict: `${pct(1)}% dodged`, verdictGood: pct(1) >= 70, caption: 'players see it coming, so the fight is about timing and not about luck' },
      ], (ctx, w, h, i) => {
        const a = S.att[i], lane = this.lane(i, P), ground = h - 38, scene = 350, bx = 110, t = a ? S.t - a.t0 : -1;
        U.world(ctx, 0, 0, scene, h, { theme: 'castle', line: ground, ground: true, seed: 2 });
        U.torch(ctx, 24, ground - 48, S.t); U.torch(ctx, 324, ground - 48, S.t + 2);
        const winding = t >= 0 && t < lane.tell, sinceHit = a ? S.t - a.imp : -1, swinging = sinceHit >= 0 && sinceHit < 0.3;
        const wind = winding ? Math.min(1, t / lane.tell) : 0, cue = winding && i === 1 && P.flash;
        const raise = i ? 1 : 0.35, angle = swinging ? -1.2 + Math.min(1, sinceHit / 0.08) * 1.9 : -0.9 - wind * 1.5 * raise;
        if (cue) U.glow(ctx, bx, ground - 34, 60 + Math.sin(S.t * 30) * 4, C.bad, 0.7);
        U.shadow(ctx, bx, ground, 0, 46);
        const sx = i ? 1 + wind * 0.08 : 1, sy = i ? 1 - wind * 0.1 : 1;
        U.hero(ctx, bx, ground, { kind: 'brute', h: 62, color: C.violet, sx, sy, lean: swinging ? 0.25 : -0.25 * wind * raise, flash: cue && Math.sin(S.t * 40) > 0.3 });
        U.blade(ctx, bx + 24, ground - 28, angle, 74, { color: cue ? C.bad : undefined });
        if (swinging) for (let k = 0; k < 8; k++) { const arc = -1.2 + k * 0.24; ctx.globalAlpha = 1 - sinceHit / 0.3; ctx.fillStyle = C.ink; ctx.fillRect(bx + 24 + Math.cos(arc) * 72, ground - 28 + Math.sin(arc) * 72, 5, 5); ctx.globalAlpha = 1; }
        const escape = a && t >= a.rt && (a.res !== 'hit') ? U.clamp((t - a.rt) / 0.12, 0, 1) : 0, hurt = a?.res === 'hit' && sinceHit < 0.5, px = 190 + escape * 84;
        U.shadow(ctx, px, ground);
        U.hero(ctx, px + (hurt ? 10 * sinceHit : 0), ground - Math.sin(escape * Math.PI) * 16, { h: 34, color: C.info, face: -1, hurt, flash: hurt && Math.floor(S.t * 20) % 2 === 1, air: escape > 0 && escape < 1 });
        if (hurt) U.burst(ctx, 186, ground - 20, 22 * (1 - sinceHit), C.bad);
        if (a?.res === 'dodged' && sinceHit < 0.5) U.tag(ctx, px, ground - 48, 'dodged', C.good);
        if (hurt) U.tag(ctx, px, ground - 48, 'hit', C.bad);
        if (cue) U.text(ctx, '!', bx, ground - 72, C.bad, 24, 'center', U.MONO);

        const left = scene + 22, span = 250, X = (s) => left + Math.min(1, s) * span, top = 66;
        ctx.fillStyle = C.bg2; ctx.fillRect(left, top - 8, span, 14);
        ctx.fillStyle = i ? C.accent : U.mix(C.mute, C.bg, 0.4); ctx.fillRect(left, top - 8, X(lane.tell) - left, 14);
        const stacks = {};
        for (let k = 0; k < 60; k++) {
          const react = P.rt / 1000 + 0.04 * gauss(k, 99) + lane.notice, bin = Math.round(X(react) / 7) * 7;
          stacks[bin] = (stacks[bin] || 0) + 1;
          ctx.fillStyle = react <= lane.tell ? C.good : C.bad;
          ctx.fillRect(bin, h - 58 - stacks[bin] * 4, 6, 3);
        }
        ctx.fillStyle = C.line; ctx.fillRect(left, h - 57, span, 2);
        ctx.fillStyle = C.bad; ctx.fillRect(X(lane.tell) - 1, top - 14, 2, h - 57 - top + 14);
        const early = lane.tell < 0.45; U.text(ctx, 'the hit', X(lane.tell) + (early ? -6 : 6), top + 22, C.bad, 11, early ? 'right' : 'left'); U.text(ctx, 'when 60 players react', left, h - 41, C.mute, 11);
        if (t >= 0 && t < 1) { ctx.fillStyle = C.ink; ctx.fillRect(X(t) - 1, top - 12, 2, 22); }
      });
    },
  });

  // ---------- Fitts's law ----------
  define('fitts-law', {
    h: 400, fidelity: 'model',
    modelNote: 'Simulates cursor travel and overshoot using the Fitts’s law index-of-difficulty formula rather than recording your own pointer movements. Faster moves land less exactly, and how much less is made up.',
    hint: 'A simulated hand moves from the center to each button. The time follows Fitts’s law: far and small targets are slower, and a miss costs a correction.',
    params: [{ k: 'w', label: 'Top: button size', min: 10, max: 60, step: 2, v: 16, unit: ' px' }, { k: 'd', label: 'Top: distance', min: 80, max: 280, step: 10, v: 250, unit: ' px' },
      { k: 'assist', label: 'Bottom: target magnetism', type: 'bool', v: true }],
    init: () => ({ t: 0, k: 0, mv: [null, null], log: [[], []], key: '' }),
    setup(i, P) { return i ? { w: 46, d: 120 } : { w: P.w, d: P.d }; },
    aim(S, i, P) { const c = this.setup(i, P), ang = U.hash(S.k, i, 5) * Math.PI * 2, tx = Math.cos(ang) * c.d, ty = Math.sin(ang) * c.d * 0.45, ID = Math.log2(c.d / c.w + 1), mt = 0.1 + 0.15 * ID;
          const sd = 0.015 * c.d / mt, lx = tx + sd * gauss(S.k, i + 1), ly = ty + sd * 0.6 * gauss(S.k, i + 7); let miss = Math.abs(lx - tx) > c.w / 2 || Math.abs(ly - ty) > c.w * 0.35;
          if (i && P.assist && Math.hypot(lx - tx, ly - ty) < c.w) miss = false;
          S.k++; return { t0: S.t, tx, ty, lx, ly, mt, miss, total: mt + (miss ? 0.1 + 0.15 * Math.log2(Math.hypot(lx - tx, ly - ty) / (c.w / 2) + 1) + 0.15 : 0), ID }; },
    update(S, dt, P) {
      S.t += dt; const key = `${P.w} ${P.d} ${P.assist}`;
      if (key !== S.key) { S.key = key; S.k = 180; S.mv = [null, null]; S.log = [0, 1].map((i) => Array.from({ length: 20 }, () => this.aim(S, i, P))); } // 20 moves that miss about as often as thousands of them do
      [0, 1].forEach((i) => { const m = S.mv[i] ||= this.aim(S, i, P);
        if (S.t - m.t0 > m.total + 0.35) { S.log[i].push(m); if (S.log[i].length > 20) S.log[i].shift(); S.mv[i] = null; } });
    },
    draw(ctx, S, P, W, H) {
      const stats = (i) => { const log = S.log[i]; return log.length ? { t: Math.round(1000 * log.reduce((sum, m) => sum + m.total, 0) / log.length), miss: Math.round(100 * log.filter((m) => m.miss).length / log.length) } : { t: 0, miss: 0 }; };
      const a = stats(0), b = stats(1), names = ['sword', 'flask', 'shield', 'key', 'heart', 'bolt'];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'small and far buttons', good: false, verdict: `${a.t} ms per click, ${a.miss}% missed`, caption: 'the hand needs longer, and it still goes too far now and then' },
        { label: 'big and near buttons', good: true, verdict: `${b.t} ms per click, ${b.miss}% missed`, verdictGood: b.t < a.t, caption: 'the same task in one quick movement' },
      ], (ctx, w, h, i) => {
        const scene = 430, sx = 0.7, sy = 0.56, cx = scene / 2, cy = h / 2 + 4, m = S.mv[i], set = this.setup(i, P), tone = i ? C.good : C.accent;
        U.world(ctx, 0, 0, scene, h, { theme: 'space', line: h, sun: false, seed: 5 });
        [50, 110, 170].forEach((r) => { for (let k = 0; k < 48; k++) { ctx.fillStyle = U.mix(C.line, C.bg, 0.3); ctx.fillRect(cx + Math.cos(k / 48 * 6.283) * r, cy + Math.sin(k / 48 * 6.283) * r * 0.36, 2, 2); } });
        const button = (angle, icon, lit) => {
          const x = cx + Math.cos(angle) * set.d * sx, y = cy + Math.sin(angle) * set.d * 0.45 * sy, bw = set.w * sx, bh = bw * 0.75;
          U.shape(ctx, x - bw / 2, y - bh / 2 + 3, bw, bh, U.mix(lit ? tone : C.line, C.bg, 0.5));
          U.shape(ctx, x - bw / 2, y - bh / 2, bw, bh, lit ? tone : C.bg2, lit ? C.ink : C.line);
          if (bw > 16) U.prop(ctx, icon, x, y + bh * 0.36, bh * 0.72, { alpha: lit ? 1 : 0.5 });
        };
        if (m) {
          const angle = Math.atan2(m.ty / 0.45, m.tx);
          for (let k = 1; k < 8; k++) button(angle + (k / 8) * Math.PI * 2, names[k % names.length], false);
          button(angle, names[Math.floor(Math.abs(angle) * 2) % names.length], true);
          if (i && P.assist) for (let k = 0; k < 24; k++) { const spin = k / 24 * 6.283 + S.t; ctx.fillStyle = C.good; ctx.fillRect(cx + (m.tx + Math.cos(spin) * set.w * 0.8) * sx, cy + (m.ty + Math.sin(spin) * set.w * 0.8) * sy, 2, 2); }
          const elapsed = S.t - m.t0, u = U.clamp(elapsed / m.mt, 0, 1), smooth = u * u * u * (10 - 15 * u + 6 * u * u);
          const fix = elapsed > m.mt && (m.miss || (i && P.assist)) ? U.clamp((elapsed - m.mt) / Math.max(0.01, m.total - m.mt), 0, 1) : 0;
          const x = cx + (m.lx * smooth + (m.tx - m.lx) * fix) * sx, y = cy + (m.ly * smooth + (m.ty - m.ly) * fix) * sy;
          const trail = []; for (let k = 0; k <= 14; k++) trail.push([U.lerp(cx, cx + m.lx * smooth * sx, k / 14), U.lerp(cy, cy + m.ly * smooth * sy, k / 14)]);
          U.trail(ctx, trail, tone);
          if (elapsed >= m.total) U.burst(ctx, cx + m.tx * sx, cy + m.ty * sy, 14 + (elapsed - m.total) * 60, C.yellow);
          if (m.miss && elapsed > m.mt) U.tag(ctx, U.clamp(cx + m.lx * sx, 70, scene - 70), U.clamp(cy + m.ly * sy - 16, 44, h - 40), 'overshoot → correct', C.bad);
          U.pointer(ctx, x, y);
        }
        ctx.fillStyle = C.info; ctx.fillRect(cx - 3, cy - 3, 6, 6);
        const left = scene + 18, span = w - left - 16, rows = 20, step = (h - 76) / rows;
        U.text(ctx, 'last 20 clicks, ms each', left, 46, C.mute, 10);
        S.log[i].forEach((click, k) => {
          ctx.fillStyle = C.bg2; ctx.fillRect(left, 54 + k * step, span, step - 2);
          ctx.fillStyle = click.miss ? C.bad : tone; ctx.fillRect(left, 54 + k * step, Math.min(span, (click.total / 1.2) * span), step - 2);
        });
      });
    },
  });

  // ---------- Hick's law and choice ----------
  define('hicks-law-choice', {
    h: 400, fidelity: 'model',
    modelNote: 'Both menus use the same formula, 0.2 s plus 0.15 s for every halving of the choices, and 0.2 s more for opening the hidden menu. Real players were not tested, and these numbers are examples.',
    hint: 'Both menus are asked for the same items in the same order. Each choice halves the lit items until one is left. In the bottom menu the favorites are decided among few, and the pink bars are the rare items that cost more steps. Make every item equally wanted and the groups lose.',
    params: [{ k: 'n', label: 'Items', min: 4, max: 40, step: 2, v: 24 }, { k: 'skew', label: 'How often players want the top items', min: 0, max: 2, step: 0.1, v: 1.6 }, { k: 'chunk', label: 'Bottom: group size', min: 3, max: 8, step: 1, v: 4 }],
    init: () => ({ t: 0, k: [0, 0], pick: [null, null], log: [[], []] }),
    probs(P) { const w = Array.from({ length: P.n }, (_, k) => 1 / (k + 1) ** P.skew), s = w.reduce((a, b) => a + b, 0); return w.map((x) => x / s); },
    cost(i, item, P) {
      const choose = (n) => 0.15 * Math.log2(n + 1);
      if (!i) return 0.2 + choose(P.n);
      // a favorite, or "something else"; then the group, then the item in it
      const first = 0.2 + choose(P.chunk + (P.n > P.chunk));
      if (item < P.chunk) return first;
      return first + choose(Math.ceil(P.n / P.chunk) - 1) + choose(P.chunk) + (item >= P.chunk * 3 ? 0.2 : 0);
    },
    average(i, P) { return this.probs(P).reduce((sum, p, item) => sum + p * this.cost(i, item, P), 0); },
    update(S, dt, P) {
      const menu = `${P.n} ${P.skew} ${P.chunk}`;
      if (S.menu !== menu) Object.assign(S, { menu, pick: [null, null], log: [[], []] }); // old bars belong to another menu
      S.t += dt; const pr = this.probs(P);
      [0, 1].forEach((i) => { let p = S.pick[i]; if (!p) { let r = U.hash(S.k[i], 31), item = 0; while (item < P.n - 1 && (r -= pr[item]) > 0) item++; p = S.pick[i] = { item, t0: S.t, dt: this.cost(i, item, P) }; S.k[i]++; }
        if (S.t - p.t0 > p.dt + 0.4) { S.log[i].push({ time: p.dt, slow: p.dt > this.cost(0, 0, P) }); if (S.log[i].length > 30) S.log[i].shift(); S.pick[i] = null; } });
    },
    draw(ctx, S, P, W, H) {
      const a = Math.round(1000 * this.average(0, P)), b = Math.round(1000 * this.average(1, P));
      const icons = ['sword', 'shield', 'flask', 'heart', 'bolt', 'key', 'coin', 'chest', 'rock', 'crate', 'flag', 'tree'], tints = [undefined, C.violet, C.pink, C.good, C.accent];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `all ${P.n} items at once`, good: false, verdict: `${a} ms on average`, caption: 'every choice is made among all the items, even for the sword you always use' },
        { label: 'favorites first, the rest in groups', good: true, verdict: `${b} ms on average`, verdictGood: b < a, caption: 'common items are quick, and rare ones cost more steps than in the top menu' },
      ], (ctx, w, h, i) => {
        const p = S.pick[i], scene = 440, sweep = p ? U.clamp((S.t - p.t0) / p.dt, 0, 1) : 0, picked = p && sweep >= 1, ground = h - 36;
        U.world(ctx, 0, 0, scene, h, { theme: 'desert', line: ground, ground: true, seed: 6 });
        const shown = i ? Math.min(P.n, P.chunk * 3) : P.n, cols = i ? P.chunk : Math.min(10, Math.max(4, Math.ceil(P.n / 3))), gap = 4;
        const rows = Math.ceil(shown / cols), room = i ? 400 - 178 : 400 - 92, cell = Math.floor(Math.min(34, room / cols - gap, (i ? 102 : 118) / rows - gap));
        const left = 76, top = 38, width = cols * (cell + gap) + (i ? (U.phone ? 104 : 74) : 12), height = rows * (cell + gap) + 10;
        // the items still possible: half as many after every step
        const others = i && p && p.item >= P.chunk, split = others ? this.cost(1, 0, P) / p.dt : 0, among = sweep < split;
        const first = !i || among ? 0 : Math.floor(p ? p.item / P.chunk : 0) * P.chunk, pool = i ? P.chunk : P.n;
        const part = among ? 0 : (sweep - split) / (1 - split), live = pool / 2 ** Math.floor(part * (Math.log2(pool) + 1));
        const from = first + (p && !among ? Math.floor((p.item - first) / live) * live : 0);
        U.panel(ctx, left, top, width, height);
        for (let k = 0; k < shown; k++) {
          const row = Math.floor(k / cols), x = left + 8 + (k % cols) * (cell + gap), y = top + 7 + row * (cell + gap), chosen = picked && p.item === k;
          const scanning = p && !picked && k >= from && k < from + live;
          U.shape(ctx, x, y, cell, cell, chosen ? U.mix(C.good, C.bg, 0.5) : scanning ? C.line : C.bg2, chosen ? C.good : scanning ? C.accent : C.grid);
          U.prop(ctx, icons[k % icons.length], x + cell / 2, y + cell - cell * 0.18 - (chosen ? 3 : 0), cell * (icons[k % icons.length] === 'key' ? 0.3 : 0.64), { color: tints[Math.floor(k / icons.length) % tints.length] });
        }
        if (i) for (let g = 0; g < rows; g++) U.text(ctx, ['Favorites', 'Combat', 'Utility'][g], left + 10 + cols * (cell + gap), top + 11 + (g + 0.5) * (cell + gap), C.mute, 10);
        const rare = i && p && p.item >= shown;
        if (i && P.n > shown) U.tag(ctx, left, top + height + 13, `more (${P.n - shown}) ▸${rare && picked ? ` item ${p.item + 1}` : ''}`, rare && !among ? C.accent : C.mute, 'left');
        U.shadow(ctx, 38, ground);
        U.hero(ctx, 38, ground, { h: 40, color: i ? C.good : C.accent, air: picked });
        if (!picked) U.text(ctx, '?'.repeat(1 + Math.floor(S.t * 4) % 3), 38, ground - 48, C.ink, 16, 'center', U.MONO);
        else U.prop(ctx, icons[p.item % icons.length], 38, ground - 46, 18);

        const x0 = scene + 18, span = w - x0 - 16, count = 18, step = (h - 80) / count;
        U.text(ctx, 'decision time', x0, 46, C.mute, 10);
        S.log[i].slice(-count).forEach(({ time, slow }, k) => {
          ctx.fillStyle = C.bg2; ctx.fillRect(x0, 54 + k * step, span, step - 2);
          ctx.fillStyle = !i ? C.mute : slow ? C.bad : C.good; ctx.fillRect(x0, 54 + k * step, Math.min(span, (time / 1.8) * span), step - 2);
        });
      });
    },
  });

  // ---------- Teaching through level design ----------
  define('teaching-through-level-design', {
    h: 400, fidelity: 'model',
    modelNote: 'Plots an exponential forgetting-curve model comparing massed upfront tutorials against spaced practice across levels.',
    hint: 'A simple model of memory. Every practice makes the skill fade more slowly, and practice after a pause helps more. The test comes five levels later.',
    params: [{ k: 'tut', label: 'Top: tutorial reps (all at once)', min: 2, max: 12, step: 1, v: 6 }, { k: 'gap', label: 'Bottom: gap between uses', min: 20, max: 120, step: 10, v: 60, unit: ' s' }, { k: 'test', label: 'Test after', min: 150, max: 600, step: 30, v: 330, unit: ' s' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t = (S.t + dt * 40) % 700; },
    curve(i, P) {
      const ev = i ? [0, 8, 8 + P.gap, 8 + 2 * P.gap, 8 + 3 * P.gap].filter((t) => t < P.test) : Array.from({ length: P.tut }, (_, k) => k * 6);
      const pts = []; let S = 30, last = 0, k = 0; for (let t = 0; t <= 700; t += 2) { while (k < ev.length && ev[k] <= t) { const R = Math.exp(-(ev[k] - last) / S); S *= 1 + 2.2 * (1 - R) + 0.15; last = ev[k]; k++; } pts.push([t, k ? Math.exp(-(t - last) / S) : 0]); }
      return { pts, ev };
    },
    draw(ctx, S, P, W, H) {
      const lanes = [0, 1].map((i) => this.curve(i, P)), recall = lanes.map((c) => c.pts[Math.min(c.pts.length - 1, Math.round(P.test / 2))][1]), [r0, r1] = recall.map((r) => Math.round(r * 100));
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'everything explained at the start', good: false, verdict: `${r0}% remember at the test`, caption: 'the colored area is memory: it fades because nobody uses the lesson again' },
        { label: 'one idea, used again and again', good: true, verdict: `${r1}% remember at the test`, verdictGood: r1 > r0 + 15, caption: 'every level brings the idea back just before it is forgotten' },
      ], (ctx, w, h, i) => {
        const { pts, ev } = lanes[i], left = 44, right = w - 16, X = (t) => left + (t / 700) * (right - left), ground = 92, scene = 108, hopAt = [...ev, P.test];
        U.world(ctx, 0, 0, w, scene, { theme: 'dusk', line: ground, ground: true, seed: 2 });
        const practice = i ? ev : [0, 1, 2].map((k) => (k * (P.tut - 1) * 6) / 2);
        practice.forEach((t, k) => { const x = X(t) + 8; U.pit(ctx, x - 7, ground, 14, scene - ground); if (i && k > 1) U.prop(ctx, 'spikes', x + 14, ground, 8); });
        const tx = X(P.test) + 12; U.pit(ctx, tx - 12, ground, 24, scene - ground); U.prop(ctx, 'flag', tx + 32, ground, 34);
        U.tag(ctx, tx, 46, 'test', C.accent);
        if (!i) U.tag(ctx, X(0) + 4, 46, 'READ ALL OF THIS', C.mute, 'left');
        else practice.forEach((t, k) => { if (k && P.gap >= 50) U.text(ctx, ['intro', 'develop', 'twist', 'conclude'][k - 1], X(t) + 8, 46, C.ink, 10, 'center'); });
        const x = Math.min(right, X(S.t) + 8), nearest = hopAt.reduce((best, t) => Math.min(best, Math.abs(S.t - t)), 99), failed = S.t >= P.test && recall[i] < 0.5, falling = failed && S.t < P.test + 60;
        const air = nearest < 14 ? Math.cos((nearest / 14) * Math.PI / 2) * 20 : 0;
        if (failed) U.hero(ctx, tx, ground + 10 + Math.min(20, (S.t - P.test) * 0.4), { h: 22, color: C.bad, hurt: true });
        else U.hero(ctx, x, ground - air, { h: 24, color: i ? C.good : C.accent, run: S.t * 0.35, air: air > 3 });
        if (falling) U.text(ctx, '?', tx, ground - 22, C.bad, 18, 'center', U.MONO);

        const top = scene + 12, base = h - 24, Y = (v) => base - v * (base - top), seen = pts.filter((p) => p[0] <= S.t).map(([t, v]) => [X(t), Y(v)]);
        for (const v of [0.5, 1]) { ctx.fillStyle = C.grid; ctx.fillRect(left, Y(v), right - left, 1); U.text(ctx, `${v * 100}%`, left - 6, Y(v) + 4, C.mute, 10, 'right'); }
        U.area(ctx, seen, base, i ? C.good : C.bad, { alpha: 0.35 });
        ev.forEach((t) => { if (t <= S.t) U.prop(ctx, 'bolt', X(t) + 2, top - 1, 10); });
        ctx.fillStyle = C.accent; ctx.fillRect(X(P.test), scene, 2, base - scene);
        if (S.t >= P.test) U.tag(ctx, X(P.test) + 8, Math.min(base - 10, Y(recall[i]) + 2), `${Math.round(recall[i] * 100)}% recall`, i ? C.good : C.bad, 'left');
      });
    },
  });

  // ---------- Risk and reward ----------
  define('risk-reward', {
    h: 400, fidelity: 'model',
    modelNote: 'Simulates player path choices using a prospect-theory loss-aversion utility curve (λ) and a logistic choice rule rather than live player telemetry.',
    hint: 'A simulated player picks a side again and again, and every square is one choice. Half of the risky runs fall. In both lanes the chest pays more on average than the coins. Set the first slider to 1, so that a loss weighs no more than a gain, and watch the top lane.',
    params: [{ k: 'lambda', label: 'A loss hurts this much more than a gain', min: 1, max: 3, step: 0.25, v: 2.25, unit: '×' }, { k: 'mult', label: 'Bottom: risky pays on average', min: 1, max: 3, step: 0.1, v: 1.8, unit: '×' }, { k: 'bank', label: 'Bottom: a checkpoint halves the loss', type: 'bool', v: true }],
    init: () => ({ t: 0, k: 0, run: [null, null], log: [[], []], key: '' }),
    // Half of the risky runs win. The chest holds what makes the average, falls included, `mult` times the safe 10.
    setup(i, P) { const mult = i ? P.mult : 1.1, loss = i && P.bank ? 5 : 10; return { mult, loss, win: Math.round(20 * mult + loss) }; },
    feel(i, P) { const c = this.setup(i, P); return 0.5 * c.win - P.lambda * 0.5 * c.loss; },
    choose(S, i, P) { const c = this.setup(i, P), risky = U.hash(S.k, i, 13) < 1 / (1 + Math.exp((10 - this.feel(i, P)) / 3)), win = U.hash(S.k, i, 29) < 0.5; S.k++; return { t0: S.t, risky, win, score: risky ? (win ? c.win : -c.loss) : 10 }; },
    update(S, dt, P) {
      S.t += dt;
      const key = `${P.lambda} ${P.mult} ${P.bank}`;
      if (key !== S.key) { S.key = key; S.k = 0; S.run = [null, null]; S.log = [0, 1].map((i) => Array.from({ length: 30 }, () => this.choose(S, i, P))); } // new rules show their result at once
      [0, 1].forEach((i) => { const r = S.run[i] ||= this.choose(S, i, P);
        if (S.t - r.t0 > 1.6) { S.log[i].push(r); if (S.log[i].length > 30) S.log[i].shift(); S.run[i] = null; } });
    },
    draw(ctx, S, P, W, H) {
      const stats = (i) => { const log = S.log[i]; return log.length ? { risky: Math.round((100 * log.filter((r) => r.risky).length) / log.length), score: log.reduce((sum, r) => sum + r.score, 0) / log.length } : { risky: 0, score: 0 }; };
      const a = stats(0), b = stats(1), fair = b.risky >= 30 && b.risky <= 95;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'the risk pays 1.1× on average', good: false, verdict: `${a.risky}% take the risk`, caption: P.lambda > 1.5 ? 'it is the better deal, but the fall weighs more than the extra coins, so most runs play safe (blue)' : 'without the fear of a loss, many more runs take the better deal' },
        { label: `the risk pays ${P.mult}×${P.bank ? ', and a fall costs less' : ''}`, good: true, verdict: `${b.risky}% take the risk`, verdictGood: fair, caption: 'green runs won, pink runs fell, and people still come back for the chest' },
      ], (ctx, w, h, i) => {
        const run = S.run[i], set = this.setup(i, P), scene = 440, ground = h - 42, start = 168, safe = 66, risky = 384;
        U.world(ctx, 0, 0, scene, h, { theme: 'cavern', line: ground, ground: true, seed: 4 });
        U.torch(ctx, start, ground - 46, S.t);
        for (let k = 0; k < 3; k++) U.prop(ctx, 'coin', safe - 16 + k * 14, ground - (k === 1 ? 6 : 0), 12);
        for (let k = 0; k < 3; k++) U.prop(ctx, 'spikes', 236 + k * 34, ground, 14);
        const u = run ? U.clamp((S.t - run.t0) / 1.1, 0, 1) : 0, done = run && u >= 1, opened = done && run.risky && run.win;
        U.glow(ctx, risky, ground - 14, 26 + set.mult * 14, C.yellow, opened ? 0.9 : 0.35);
        U.prop(ctx, opened ? 'chestOpen' : 'chest', risky, ground, 18 + set.mult * 8);
        U.tag(ctx, safe, ground - 58, 'always +10', C.blue);
        U.tag(ctx, risky, ground - 58, `+${set.win} or −${set.loss}`, C.accent);
        if (i && P.bank) U.prop(ctx, 'flag', start - 24, ground, 26);
        if (run) {
          const fell = run.risky && !run.win && u > 0.62, target = run.risky ? (fell ? 290 : risky - 34) : safe + 30, travel = fell ? 0.62 : u;
          const x = run.risky ? U.lerp(start, risky - 34, travel) : U.lerp(start, target, u);
          const hop = run.risky && !fell ? Math.abs(Math.sin(U.clamp((u - 0.25) / 0.7, 0, 1) * Math.PI * 2)) * 34 : 0;
          U.shadow(ctx, x, ground, hop);
          U.hero(ctx, x, ground - hop - (fell ? 8 : 0), { h: 32, color: fell ? C.bad : C.info, face: run.risky ? 1 : -1, run: done || fell ? null : S.t * 18, air: hop > 4, hurt: fell, flash: fell && u < 0.72 });
          if (fell && u < 0.9) U.burst(ctx, x, ground - 16, 24, C.bad);
          if (done) U.text(ctx, run.score > 0 ? `+${run.score.toFixed(0)}` : run.score.toFixed(0), x, ground - 78, run.score > 10 ? C.good : run.score < 0 ? C.bad : C.blue, 18, 'center', U.MONO);
        } else U.hero(ctx, start, ground, { h: 32 });

        const left = scene + 18, span = w - left - 16, size = span / 6;
        S.log[i].forEach((choice, k) => { ctx.fillStyle = choice.risky ? (choice.win ? C.good : C.bad) : C.blue; ctx.fillRect(left + (k % 6) * size, 34 + Math.floor(k / 6) * size, size - 4, size - 4); });
      });
    },
  });

  // ---------- Feedback latency ----------
  define('feedback-latency', {
    h: 400, fidelity: 'model',
    modelNote: 'Calculates input-to-photon delay from frame rate, pipeline stages, and simulated RTT against the ~100 ms immediacy threshold rather than measuring your display hardware.',
    hint: 'The button is pressed once a second. Each box is one frame. After about 100 ms, people stop feeling that their press caused the result.',
    params: [{ k: 'hz', label: 'Frame rate', type: 'select', options: ['30', '60', '120'], v: '60' }, { k: 'stages', label: 'Top: pipeline frames', min: 2, max: 8, step: 1, v: 4 },
      { k: 'server', label: 'Top: waits for server confirm', type: 'bool', v: true }, { k: 'rtt', label: 'Round trip', min: 30, max: 250, step: 10, v: 100, unit: ' ms' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    lat(i, P) { const f = 1000 / +P.hz, poll = f / 2; return i ? poll + f * 1.5 + 4 : poll + f * P.stages + 4 + (P.server ? P.rtt : 0); },
    draw(ctx, S, P, W, H) {
      const l0 = Math.round(this.lat(0, P)), l1 = Math.round(this.lat(1, P));
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: P.server ? 'wait for the server, then react' : 'react a few frames later', good: false, verdict: `${l0} ms after the press`, verdictGood: l0 <= 100, caption: 'the button feels soft, so players press it again and again' },
        { label: 'flash and sound at once', good: true, verdict: `${l1} ms after the press`, caption: 'answer the press now, and fix the result later if the server says no' },
      ], (ctx, w, h, i) => {
        const lat = this.lat(i, P) / 1000, phase = S.t % 1, pressed = phase < 0.14, since = phase - lat, lit = since >= 0 && since < 0.4, frame = 1 / +P.hz, tone = i ? C.good : C.accent;
        const scene = 250, ground = h - 40;
        U.world(ctx, 0, 0, scene, h, { theme: 'city', line: ground, ground: true, seed: 3, sun: false });
        ctx.fillStyle = C.bg; ctx.fillRect(30, ground - 18, 60, 18); ctx.fillStyle = C.line; ctx.fillRect(26, ground - 22, 68, 6);
        const drop = pressed ? 8 : 0;
        for (const [inset, y, color] of [[0, 0, U.mix(C.bad, C.bg, 0.4)], [4, -4, pressed ? U.mix(C.bad, C.ink, 0.5) : C.bad], [10, -8, pressed ? C.ink : U.mix(C.bad, C.ink, 0.35)]]) { ctx.fillStyle = color; ctx.fillRect(36 + inset, ground - 34 + y + drop, 48 - inset * 2, inset === 0 ? 12 - drop : 6); }
        U.text(ctx, pressed ? 'press!' : '', 60, ground - 52, C.ink, 12, 'center');
        const jump = lit ? Math.sin((since / 0.4) * Math.PI) * 44 : 0;
        if (lit) { U.glow(ctx, 176, ground - 24 - jump, 52, tone, 0.8 * (1 - since / 0.4)); if (since < 0.15) U.burst(ctx, 176, ground - 20, 20 + since * 160, tone); }
        U.shadow(ctx, 176, ground, jump);
        U.hero(ctx, 176, ground - jump, { h: 40, color: lit ? tone : C.mute, face: -1, air: lit, sy: !lit && since > 0.4 && since < 0.46 ? 0.8 : 1 });
        if (!lit && !pressed && phase < lat) U.text(ctx, '…', 176, ground - 48, C.ink, 18, 'center');

        const left = scene + 22, right = w - 18, span = 0.3, X = (s) => left + (s / span) * (right - left), top = 78, size = 26;
        for (let k = 0; k * frame < span - 1e-6; k++) {
          const t = k * frame, busy = t < lat - 1e-6, passed = phase >= t;
          ctx.fillStyle = busy ? U.mix(i ? C.good : C.bad, C.bg, passed ? 0.15 : 0.6) : C.bg2;
          ctx.fillRect(X(t) + 1, top, Math.max(2, X(frame) - left - 2), size);
        }
        if (!i && P.server) {
          const from = Math.max(0, lat - P.rtt / 1000), to = Math.min(span, lat);
          if (to > from) {
            ctx.fillStyle = C.blue; ctx.fillRect(X(from), top + size + 6, X(to) - X(from), 4);
            const trip = U.clamp((phase - from) / (P.rtt / 1000), 0, 1);
            if (phase > from && phase < lat && lat < span) U.prop(ctx, 'bolt', X(U.lerp(from, to, trip)), top + size + 18, 18);
            U.text(ctx, 'waiting for the server', Math.min(X(from), right - 118), top + size + 30, C.blue, 10);
          }
        }
        ctx.fillStyle = C.accent; for (let y = top - 14; y < top + size + 6; y += 6) ctx.fillRect(X(0.1) - 1, y, 2, 4);
        U.text(ctx, '100 ms: still feels instant', X(0.1), top - 19, C.accent, 10, 'center');
        if (phase < span) { ctx.fillStyle = C.ink; ctx.fillRect(X(phase) - 1, top - 6, 2, size + 12); }
        if (lat < span) { ctx.fillStyle = i ? C.good : C.bad; ctx.fillRect(X(lat) - 1, top - 6, 3, size + 12); }
        [0, 100, 200, 300].forEach((ms) => U.text(ctx, ms ? `${ms}` : 'press', X(ms / 1000), h - 30, C.mute, 10, ms === 300 ? 'right' : ms ? 'center' : 'left'));
      });
    },
  });
})();
