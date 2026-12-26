// A rollback library at work. Two machines play the same game, a kangaroo against an ostrich, and each guesses the other's
// buttons. Every frame the game saves is a sheet of film in the stack. When a guess was wrong, one sheet is loaded and the
// sheets in front of it are thrown away and drawn again. The session below is real: two simulations, delayed packets.
(() => {
  const { U, GL, define } = window.Demo;
  const { clamp } = U;
  const { T } = GL;
  const W = U.W, VIEW = 404, H = 660, TAU = Math.PI * 2, FPS = 60;
  const smooth = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const INK = '#1c2f4a', SOFT = '#5d7288', SHEET = '#f4f8fa', CYAN = '#1597c4', ROSE = '#e02f63', LEAF = '#0f8a5f', SUN = '#f2b01e';

  // ---------------------------------------------------------------- the game. Whole numbers only, in 1/256 of a pixel
  const K = 256, FIELD = 560, JUMP = 1, KICK = 2, SIZE = 28, ONE = 10, EACH = 9;
  const [X, Y, VX, VY, ACT, TIME, LAST, SCORE, FACE] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const [IDLE, CROUCH, AIR, READY, DIVE, LAND, BACK, DOWN, CHEER, DAZED] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const [FRAME, RANDOM, PHASE, CLOCK, NUT_X, NUT_Y, NUT_WAIT] = [0, 1, 2, 3, 4, 5, 6];
  const who = (n) => ONE + n * EACH;
  function fresh() { const s = new Int32Array(SIZE); s[RANDOM] = 77031; s[NUT_Y] = -1; s[NUT_WAIT] = 40; place(s); return s; }
  function place(s) { s[PHASE] = 0; s[CLOCK] = 0; for (const n of [0, 1]) { const p = who(n); s[p + X] = (n ? 400 : 160) * K; s[p + Y] = 0; s[p + VX] = s[p + VY] = 0; s[p + ACT] = IDLE; s[p + TIME] = 0; s[p + FACE] = n ? -1 : 1; } }
  function random(s) { let r = s[RANDOM]; r ^= r << 13; r ^= r >>> 17; r ^= r << 5; s[RANDOM] = r; return r >>> 1; }

  // One frame. `tell` hears what happened, for sounds and stickers. The game never waits for an answer from it.
  function step(s, inputs, startup, tell) {
    const roll = random(s), go = (p, act) => { s[p + ACT] = act; s[p + TIME] = 0; };
    s[FRAME]++;
    if (s[NUT_Y] < 0) { if (--s[NUT_WAIT] <= 0) { s[NUT_X] = (60 + roll % (FIELD - 120)) * K; s[NUT_Y] = 300 * K; s[NUT_WAIT] = 30 + (roll >> 10) % 70; } } else { s[NUT_Y] -= 4 * K; if (s[NUT_Y] < 0) s[NUT_Y] = -1; }
    for (const n of [0, 1]) {
      const p = who(n), pressed = inputs[n] & ~s[p + LAST]; s[p + LAST] = inputs[n]; s[p + TIME]++;
      const act = s[p + ACT], time = s[p + TIME], face = s[p + FACE];
      if (act === IDLE) {
        s[p + FACE] = s[who(1 - n) + X] >= s[p + X] ? 1 : -1;
        if (s[PHASE] === 0 && pressed & JUMP) { go(p, CROUCH); if (!startup) launch(s, p, n, tell); }
        else if (s[PHASE] === 0 && pressed & KICK) { go(p, BACK); s[p + VX] = -3 * K * s[p + FACE]; s[p + VY] = 5 * K; }
      } else if (act === CROUCH && time >= startup) launch(s, p, n, tell);
      else if (act === AIR && pressed & KICK) { go(p, READY); s[p + VX] = 0; s[p + VY] = K; if (!startup) dive(s, p, n, tell); }
      else if (act === READY && time >= startup) dive(s, p, n, tell);
      else if ((act === LAND && time >= 7) || (act === DAZED && time >= 40)) go(p, IDLE);
      const now = s[p + ACT];
      if (now === AIR || now === BACK || now === DOWN || now === READY || now === DIVE) {
        s[p + X] += s[p + VX]; s[p + Y] += s[p + VY]; if (now !== DIVE) s[p + VY] -= now === READY ? 20 : 118;
        if (s[p + Y] <= 0) { s[p + Y] = 0; s[p + VX] = s[p + VY] = 0; if (now !== DOWN) go(p, LAND); }
      }
      s[p + X] = clamp(s[p + X], 34 * K, (FIELD - 34) * K); void face;
    }
    const a = who(0), b = who(1);
    if (s[PHASE] === 0) {
      const hits = [[a, b], [b, a]].map(([p, q]) => { const fx = s[p + X] + 46 * K * s[p + FACE], fy = s[p + Y] + 26 * K; return s[p + ACT] === DIVE && Math.abs(fx - s[q + X]) < 30 * K && fy > s[q + Y] - 6 * K && fy < s[q + Y] + 104 * K; });
      if (hits[0] || hits[1]) {
        s[PHASE] = 1; s[CLOCK] = 0; tell('POW', hits[0] ? 1 : 0, s);
        for (const n of [0, 1]) { const p = who(n); if (hits[1 - n]) { go(p, DOWN); s[p + VX] = -5 * K * s[p + FACE]; s[p + VY] = 9 * K; } else { s[p + SCORE]++; if (s[p + Y] === 0) go(p, IDLE); } }
      }
      if (s[NUT_Y] >= 0) for (const n of [0, 1]) { const p = who(n); if (s[p + ACT] !== DAZED && Math.abs(s[NUT_X] - s[p + X]) < 26 * K && s[NUT_Y] < s[p + Y] + 112 * K && s[NUT_Y] > s[p + Y] + 40 * K) { s[NUT_Y] = -1; go(p, s[p + Y] > 0 ? DOWN : DAZED); if (s[p + ACT] === DOWN) go(p, AIR); s[p + VX] = 0; tell('BONK', n, s); } }
    } else if (++s[CLOCK] > 78) { place(s); } else for (const n of [0, 1]) if (s[who(n) + ACT] === IDLE) go(who(n), CHEER);
  }
  function launch(s, p, n, tell) { s[p + ACT] = AIR; s[p + TIME] = 0; s[p + VX] = 0; s[p + VY] = 10 * K; tell('BOING', n, s); }
  function dive(s, p, n, tell) { s[p + ACT] = DIVE; s[p + TIME] = 0; s[p + VX] = 8 * K * s[p + FACE]; s[p + VY] = -7 * K; tell('SWISH', n, s); }
  function checksum(s) { let a = 1, b = 0; for (let k = 0; k < SIZE; k++) { a = (a + (s[k] & 0xffff) + (s[k] >>> 16)) % 65521; b = (b + a) % 65521; } return ((b << 16) | a) >>> 0; }

  // ---------------------------------------------------------------- the library's side, for one of the two players
  const AHEAD = 8, KEEP = 32;
  class Peer {
    constructor(me, rules) { this.me = me; this.rules = rules; this.state = fresh(); this.frame = 0; this.saved = []; this.inputs = [new Map(), new Map()]; this.guess = new Map(); this.heard = -1; this.wrong = null; this.mail = []; this.sums = new Map(); this.lastHeard = 0; this.calls = []; }
    remote(f) { const known = this.inputs[1 - this.me].get(f); if (known !== undefined) return known; this.guess.set(f, this.lastHeard); return this.lastHeard; }
    save() { const copy = this.state.slice(); if (!this.rules.whole) copy[RANDOM] = 0; this.saved[this.frame % KEEP] = copy; this.calls.push(['save', this.frame]); }
    load(f) { const random = this.state[RANDOM]; this.state = this.saved[f % KEEP].slice(); if (!this.rules.whole) this.state[RANDOM] = random; this.frame = f; this.calls.push(['load', f]); }
    advance(replay) {
      const f = this.frame, inputs = [0, 0]; inputs[this.me] = this.inputs[this.me].get(f) ?? 0; inputs[1 - this.me] = this.remote(f);
      this.save(); step(this.state, inputs, this.rules.startup, (word, n, s) => this.hear?.(word, n, s, f, replay)); this.frame++; this.calls.push(['advance', f]);
    }
    // Called once for each frame. Returns false when the game has to wait: nobody may guess further than eight frames.
    tick(pad, now, other) {
      this.calls = []; this.rolled = null;
      for (const p of this.mail.filter((q) => q.at <= now)) { this.inputs[1 - this.me].set(p.frame, p.input); if (this.guess.has(p.frame) && this.guess.get(p.frame) !== p.input) this.wrong = Math.min(this.wrong ?? Infinity, p.frame); this.guess.delete(p.frame); if (p.frame > this.heard) { this.heard = p.frame; this.lastHeard = p.input; } }
      this.mail = this.mail.filter((q) => q.at > now);
      if (this.wrong != null) {
        const to = this.frame, from = this.wrong, before = this.state.slice(); this.wrong = null; this.load(from); const fresh = []; while (this.frame < to) { this.advance(true); fresh.push(this.state.slice()); }
        this.rolled = { from, to, fresh, moved: this.jumped(before, this.state) };
      }
      if (this.frame - this.heard > AHEAD) return false;
      const at = this.frame + this.rules.delay; if (!this.inputs[this.me].has(at)) { this.inputs[this.me].set(at, pad); other.mail.push({ frame: at, input: pad, at: now + this.rules.travel }); }
      this.advance(false);
      // A frame is certain once the other player's buttons for it have arrived.
      for (const f of [this.heard]) if (f >= 0 && f < this.frame && this.saved[f % KEEP]?.[FRAME] === f) { const copy = this.saved[f % KEEP].slice(); copy[RANDOM] = 0; this.sums.set(f, checksum(copy)); if (this.sums.size > 90) this.sums.delete(this.sums.keys().next().value); }
      for (const map of [...this.inputs, this.guess]) for (const f of map.keys()) if (f < this.frame - 60) map.delete(f);
      return true;
    }
    jumped(a, b) { const p = who(1 - this.me); return Math.round(Math.hypot(a[p + X] - b[p + X], a[p + Y] - b[p + Y]) / K); }
  }

  // A player who is not there: jumps, waits for the right height and kicks.
  function brain(peer, mind, chance) {
    const s = peer.state, me = who(peer.me), it = who(1 - peer.me); if (mind.hold > 0) { mind.hold--; return mind.key; } mind.wait--;
    const press = (key, wait) => { mind.key = key; mind.hold = 4; mind.wait = wait; return key; };
    if (s[PHASE]) { mind.wait = 20 + chance() * 40; return 0; }
    const gap = Math.abs(s[me + X] - s[it + X]) / K, high = s[me + Y] / K, theirs = s[it + Y] / K;
    if (s[me + ACT] === AIR) { const reach = (high - theirs - 30) * 8 / 7 + 46; if (mind.wait <= 0 && high > 40 && (Math.abs(reach - gap) < 34 || (s[me + VY] < 0 && chance() < 0.08))) return press(KICK, 14); return 0; }
    if (s[me + ACT] === IDLE && mind.wait <= 0) return chance() < 0.86 ? press(JUMP, 6 + chance() * 10) : press(KICK, 24);
    return 0;
  }

  // ---------------------------------------------------------------- the two fighters, inked on film
  function draw2d(ctx) {
    const done = (fill, line = 3.4, edge = INK) => { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = edge; ctx.lineWidth = line; ctx.stroke(); } };
    const shape = (pts, fill, line, edge, close = true) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) p.length === 2 ? ctx.lineTo(...p) : p.length === 4 ? ctx.quadraticCurveTo(...p) : ctx.bezierCurveTo(...p); if (close) ctx.closePath(); done(fill, line, edge); };
    const oval = (x, y, a, b, fill, turn = 0, line, edge) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, turn, 0, TAU); done(fill, line, edge); };
    const limb = (pts, w, fill, line = 3.4) => { const path = () => { ctx.beginPath(); ctx.moveTo(...pts[0]); if (pts.length === 3) ctx.quadraticCurveTo(...pts[1], ...pts[2]); else ctx.lineTo(...pts[1]); }; path(); ctx.strokeStyle = INK; ctx.lineWidth = w + line * 2; ctx.stroke(); path(); ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.stroke(); };
    const at = (x, y, turn, fn, sx = 1, sy = 1) => { ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(sx, sy); fn(); ctx.restore(); };
    return { shape, oval, limb, at };
  }
  const poseOf = (s, p) => { const act = s[p + ACT], time = s[p + TIME], v = s[p + VY] / K; return { act, time, v, crouch: act === CROUCH ? 1 : act === LAND ? 1 - time / 7 : act === READY ? 0.5 : 0, kick: act === DIVE ? 1 : 0, air: act === AIR || act === READY || act === BACK, down: act === DOWN, cheer: act === CHEER, dazed: act === DAZED, f: s[FRAME] }; };

  const FUR = '#ef8b3c', CREAM = '#ffe6c2', GLOVE = '#e8324e', DARKFUR = '#c9622a';
  function kangaroo(g, q) {
    const bob = q.air || q.kick || q.down ? 0 : Math.sin(q.f * 0.16) * 2, sink = q.crouch * 20 + (q.cheer ? -14 * Math.abs(Math.sin(q.time * 0.22)) : 0), tilt = q.kick ? -0.5 : q.air ? (q.v > 0 ? -0.12 : 0.1) : q.crouch * 0.28 + (q.dazed ? Math.sin(q.f * 0.2) * 0.12 : 0), tuck = q.air ? 1 : 0;
    const body = () => {
      const tail = q.kick ? -26 : tuck ? 8 : 26; g.shape([[-12, -46 + sink], [-34, -40 + sink, -52, -14 + tail * 0.3, -80, -16 + tail * 0.6], [-86, -10 + tail * 0.6, -78, -7 + tail * 0.6], [-46, 2 + tail * 0.2, -26, -16 + sink * 0.8, -4, -22 + sink * 0.6]], FUR);
      const leg = (dx, front) => { const hip = [-2 + dx, -36 + sink]; if (q.kick && front) { g.limb([hip, [26, -30], [44, -14]], 14, FUR); g.shape([[38, -20], [50, -26, 74, -4], [82, 6, 74, 11], [60, 8, 36, -4]], CREAM); } else { const lift = q.kick ? 14 : tuck * 16; g.limb([hip, [18 + dx, -30 + sink * 0.7 - lift * 0.4], [-10 + dx, -10 - lift]], 11, FUR); g.shape([[-18 + dx, -12 - lift], [-4 + dx, -13 - lift, 24 + dx, -9 - lift + tuck * 6], [38 + dx, -5 - lift + tuck * 10, 34 + dx, 0 - lift + tuck * 8], [8 + dx, 1 - lift + tuck * 3, -20 + dx, 0 - lift]], CREAM); } };
      leg(-9, false);
      g.at(0, -36 + sink, tilt, () => {
        const punch = q.cheer ? -34 : 0; g.limb([[14, -46], [30, -34], [34, -48 + punch]], 9, DARKFUR); g.oval(37, -52 + punch, 11, 10.5, '#b8213b');
        g.shape([[-22, 8], [-32, -12, -10, -34], [-2, -44, 0, -56], [22, -62, 24, -44], [26, -20, 20, 4], [0, 20, -22, 8]], FUR);
        g.shape([[2, 10], [-6, -14, 10, -40], [22, -42, 22, -30], [24, -10, 18, 5], [12, 12, 2, 10]], CREAM, 2.6);
        g.oval(8, -14 + bob * 0.4, 7, 7.5, FUR, 0, 2.4); g.shape([[3, -19], [1, -30, 5, -31], [9, -27, 8, -20]], FUR, 2.2); g.oval(10.5, -15, 1.5, 2, INK, 0, 0); g.shape([[-3, -8], [8, -3, 21, -9], [22, 4, 16, 6], [4, 10, -2, 5]], CREAM, 2.6);
        g.at(12, -60 + bob * 0.6, -tilt * 0.7, () => {
          for (const [d, c] of [[-12, DARKFUR], [-2, FUR]]) { const flop = q.air ? (q.v > 0 ? 14 : -4) : bob; g.shape([[d - 3, -16], [d - 16 - flop * 0.5, -40 + flop * 0.5, d - 7 - flop * 0.5, -46 + flop * 0.5], [d + 8, -40, d + 8, -17]], c); }
          g.shape([[-14, -6], [-14, -24, 6, -23], [18, -22, 32, -9], [38, -2, 31, 3], [16, 8, 2, 8], [-12, 8, -14, -6]], FUR); g.shape([[14, 4], [18, -8, 30, -8], [37, -2, 31, 3], [24, 7, 14, 4]], CREAM, 2.4); g.oval(33, -7, 4.6, 4, INK, 0, 0);
          if (q.down || q.dazed) for (const d of [-1, 1]) g.shape([[6, -12 - 4 * d], [14, -12 + 4 * d]], null, 3, INK, false); else { g.oval(10, -11, 5, 6, '#fff', 0, 2.2); g.oval(12, -10.5, 2.2, 3.2, INK, 0, 0); g.shape([[3, -19], [11, -19, 17, -14]], null, 3, INK, false); }
          g.shape([[-14.5, -14], [0, -25, 17, -17], [15, -11], [0, -18, -14, -7]], GLOVE, 2.4); g.shape([[-14, -11], [-30, -14 + bob, -32, -2 + bob * 2], [-24, -3, -14, -7]], GLOVE, 2.4);
        });
        const swing = q.kick ? -16 : q.cheer ? -44 : bob; g.limb([[4, -44], [16, -26], [24, -36 + swing]], 10, FUR); g.oval(28, -40 + swing, 12.5, 12, GLOVE); g.shape([[20, -46 + swing], [25, -50 + swing, 31, -48 + swing]], null, 2.4, '#ffb3bf', false);
      });
      leg(4, true);
    };
    if (q.down) g.at(0, -30, -Math.min(q.time * 0.16, 1.65), () => { g.at(0, 30, 0, body); }); else body();
  }

  const PLUME = '#4b3f9e', PLUME2 = '#6f62cc', SKIN = '#ff9db2', BEAK = '#ffb52e', SCARF = '#12b3a2';
  function ostrich(g, q) {
    const bob = q.air || q.kick || q.down ? 0 : Math.sin(q.f * 0.13 + 1) * 2.4, sink = q.crouch * 26 + (q.cheer ? -14 * Math.abs(Math.sin(q.time * 0.22)) : 0), tilt = q.kick ? -0.42 : q.air ? (q.v > 0 ? -0.16 : 0.08) : q.crouch * 0.2 + (q.dazed ? Math.sin(q.f * 0.2) * 0.12 : 0), up = q.air ? 1 : 0;
    const body = () => {
      const leg = (dx, front) => { const hip = [dx, -54 + sink], tone = front ? SKIN : '#e87b95'; let knee = [dx - 12 - q.crouch * 10, -30 + sink * 0.6], foot = [dx + 2, -3]; if (q.kick) { knee = front ? [28, -38] : [6, -34]; foot = front ? [56, 0] : [-12, -26]; } else if (up) { knee = [dx + 16, -40]; foot = [dx - 6, -16]; } g.limb([hip, knee], 7, tone); g.limb([knee, foot], 6, tone); g.at(foot[0], foot[1], q.kick && front ? 0.55 : up ? 0.5 : 0, () => g.shape([[-7, -3], [4, -7, 22, -1], [26, 3, 20, 4], [9, 2], [16, 6], [2, 5, -7, 3]], tone, 2.8)); };
      leg(-8, false);
      g.at(0, -60 + sink, tilt, () => {
        for (const [x, y, r, c] of [[-40, -14, 14, '#fff'], [-46, 0, 13, '#eef0ff'], [-36, 9, 12, '#fff']]) g.oval(x, y - bob, r, r * 0.86, c, -0.4, 3);
        g.shape([[-36, 4], [-40, -26, -4, -26], [26, -26, 28, -4], [26, 18, -4, 19], [-28, 20, -36, 4]], PLUME);
        g.limb([[20, -10], [40 - q.crouch * 8, -22 + q.crouch * 12], [28, -58 + bob * 0.5 + q.crouch * 12]], 9, SKIN);
        g.shape([[13, -22], [26, -14, 38, -24], [42, -15], [28, -4, 11, -12]], SCARF, 2.8); g.shape([[13, -20], [-2, -30 - bob * 2, -14, -20 - bob * 3], [-8, -12, 12, -12]], SCARF, 2.8);
        const flap = q.air ? Math.sin(q.f * 0.9) * 0.5 - 0.3 : q.kick ? -0.9 : q.cheer ? Math.sin(q.time * 0.7) * 0.6 - 0.4 : 0; g.at(6, -12, flap, () => { g.shape([[0, -6], [-30, -14, -42, 4], [-32, 6], [-36, 15], [-22, 12], [-22, 20], [-2, 16, 4, 4]], PLUME2, 3); });
        g.at(28, -62 + bob * 0.5 + q.crouch * 12, -tilt * 0.8, () => {
          for (const d of [-0.5, 0, 0.5]) g.at(-2, -10, d - 0.1 - (q.air ? q.v * 0.05 : bob * 0.05), () => g.shape([[0, 0], [-3, -10, 0, -15]], null, 3, INK, false));
          g.shape([[10, -8], [28, -8, 36, 0], [26, 6, 8, 6]], BEAK, 2.8); g.shape([[10, 0], [22, 2, 35, 0]], null, 2.2, INK, false); g.oval(2, -2, 13, 12, SKIN);
          if (q.down || q.dazed) for (const d of [-1, 1]) g.shape([[0, -4 - 4 * d], [8, -4 + 4 * d]], null, 3, INK, false); else { g.oval(4, -5, 7, 7.6, '#fff', 0, 2.4); g.oval(7, -4.5, 2.6, 3.8, INK, 0, 0); g.shape([[-3, -9], [4, -13, 11, -8]], '#e87b95', 2.4); g.shape([[-3, -10], [-8, -13]], null, 2.4, INK, false); }
        });
      });
      leg(6, true);
    };
    if (q.down) g.at(0, -40, -Math.min(q.time * 0.16, 1.7), () => { g.at(0, 40, 0, body); }); else body();
  }

  // Paints one saved state. (0, 0) is the lower left of the field.
  function paint(ctx, s, w, h) {
    const g = draw2d(ctx); ctx.lineJoin = ctx.lineCap = 'round'; const k = w / FIELD;
    ctx.save(); ctx.scale(k, k); ctx.translate(0, h / k - 26);
    if (s[NUT_Y] >= 0) { const x = s[NUT_X] / K, y = -s[NUT_Y] / K; g.oval(x, y, 14, 13, '#8a5a35', 0, 3.2); for (const [a, b] of [[4, 2], [9, 0], [6, 7]]) g.oval(x + a - 5, y + b - 5, 1.9, 2.1, INK, 0, 0); }
    for (const n of s[who(0) + ACT] === DIVE ? [1, 0] : [0, 1]) { const p = who(n), q = poseOf(s, p); g.at(s[p + X] / K, -s[p + Y] / K, 0, () => (n ? ostrich : kangaroo)(g, q), s[p + FACE], 1); if (q.dazed) for (let i = 0; i < 3; i++) { const a = q.f * 0.12 + i * 2.1; g.oval(s[p + X] / K + Math.cos(a) * 24, -124 + Math.sin(a) * 6, 4, 4, SUN, 0, 2.2); } }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the stack of film
  const FILM = { w: 5.6, h: 3.0, gap: 0.56 }, PX = 800, PY = Math.round(PX * FILM.h / FILM.w), SHEETS = 26;
  let stage = null;
  function open() {
    if (stage || !T) return stage; const r = GL.get('default'); if (!r) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, W / VIEW, 0.1, 60), plane = new T.PlaneGeometry(FILM.w, FILM.h);
    const FILM_FRAG = `varying vec2 vAt; uniform sampler2D uMap; uniform vec3 uTint; uniform float uPale, uShow, uMark, uMirror;
      void main() {
        vec4 c = texture2D(uMap, vAt); float shade = 0.0; for (int k = 0; k < 6; k++) { float a = float(k) * 1.047; shade += texture2D(uMap, vAt + vec2(-0.010, 0.018) + vec2(cos(a) * 0.006, sin(a) * 0.011)).a; }
        shade *= 0.030; vec2 size = vec2(5.6, 3.0), p = vAt * size, d = min(p, size - p); float edge = 1.0 - smoothstep(0.012, 0.028, min(d.x, d.y)), gloss = smoothstep(0.10, 0.0, abs(fract((p.x + p.y * 0.55) * 0.18 + 0.12) - 0.5) - 0.06) * 0.05;
        float hole = smoothstep(0.065, 0.055, length((p - vec2(2.8, 0.15)) * vec2(1.0, 1.0))) + smoothstep(0.03, 0.02, max(abs(abs(p.x - 2.8) - 0.9) - 0.13, abs(p.y - 0.15) - 0.018));
        vec3 film = mix(vec3(0.70, 0.84, 0.92), uTint, uMark); float sheet = 0.05 + 0.10 * uMark + gloss;
        vec3 col = mix(film, vec3(0.10, 0.2, 0.34), shade / (shade + sheet)); float a = max(sheet, 0.0) + shade * (1.0 - sheet);
        vec3 line = mix(vec3(0.36, 0.58, 0.70), uTint, max(uMark, step(0.001, uMark) * 0.9)); col = mix(col, line, edge); a = mix(a, 0.75, edge); col = mix(col, line, hole * 0.6); a = mix(a, 0.5, hole);
        vec3 ink = c.a > 0.001 ? c.rgb / c.a : vec3(1.0); ink = mix(ink, mix(vec3(0.955, 0.975, 0.985), uTint, uMark * 0.75), uPale); col = mix(col * a, ink, c.a) / max(mix(a, 1.0, c.a), 1e-4); a = mix(a, 1.0, c.a);
        gl_FragColor = vec4(col, a * uShow * (uMirror > 0.5 ? 0.20 * smoothstep(0.42, 0.0, vAt.y) : 1.0));
      }`;
    const sheets = Array.from({ length: SHEETS }, () => {
      const canvas = document.createElement('canvas'); canvas.width = PX; canvas.height = PY; const map = Object.assign(new T.CanvasTexture(canvas), { generateMipmaps: false, minFilter: T.LinearFilter, premultiplyAlpha: true });
      const make = (mirror) => { const m = new T.Mesh(plane, new T.ShaderMaterial({ vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FILM_FRAG, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { uMap: { value: map }, uTint: { value: new T.Color() }, uPale: { value: 0 }, uShow: { value: 1 }, uMark: { value: 0 }, uMirror: { value: mirror } } })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; };
      return { canvas, ctx: canvas.getContext('2d'), map, mesh: make(0), below: make(1), busy: false };
    });
    const table = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShaderMaterial({ vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }', depthWrite: false, depthTest: false, fragmentShader: `varying vec3 vAt;
      float line(float x, float w) { float d = abs(fract(x + 0.5) - 0.5) / fwidth(x); return 1.0 - smoothstep(w - 0.5, w + 0.5, d); }
      void main() { vec2 p = vAt.xz; float far = length(p - vec2(0.0, -1.0)), fade = smoothstep(9.5, 3.0, far); vec2 c = vec2(abs(p.x) / 1.4, abs(p.y + 1.4) / 1.4); float ring = max(c.x, c.y);
        float ink = max(line(p.x / 0.35, 0.5), line(p.y / 0.35, 0.5)) * 0.16 + line(ring * 2.0, 0.9) * 0.35 + max(1.0 - smoothstep(0.5, 1.5, abs(p.x) / fwidth(p.x)), 1.0 - smoothstep(0.5, 1.5, abs(p.y + 1.4) / fwidth(p.y))) * 0.5;
        vec3 paper = mix(vec3(0.905, 0.945, 0.965), vec3(0.985, 0.995, 1.0), smoothstep(9.0, 1.0, far)); float under = smoothstep(2.0, 0.0, max(abs(p.x) - 2.6, abs(p.y + 1.6) - 1.8)) * 0.05;
        gl_FragColor = vec4(mix(paper, vec3(0.08, 0.60, 0.78), ink * fade * 0.75) - under, 1.0); }` }));
    table.rotation.x = -Math.PI / 2; table.renderOrder = -5; table.frustumCulled = false; scene.add(table); scene.background = new T.Color(0.905, 0.945, 0.965).convertSRGBToLinear();
    stage = { scene, camera, sheets, owner: null, list: [], flying: [] }; return stage;
  }
  function take() { const s = stage.sheets.find((q) => !q.busy) || (stage.flying.length ? drop(stage.flying.shift()) : null); if (s) s.busy = true; return s; }
  function drop(entry) { entry.sheet.busy = false; entry.sheet.mesh.visible = entry.sheet.below.visible = false; return entry.sheet; }
  function sheet(frame, state, wait = 0) { const s = take(); if (!s) return null; s.ctx.setTransform(1, 0, 0, 1, 0, 0); s.ctx.clearRect(0, 0, PX, PY); paint(s.ctx, state, PX, PY); s.map.needsUpdate = true; return { frame, sheet: s, born: -wait, guess: true }; }

  // Brings the stack up to date with the machine it shows: new sheets in front, thrown sheets into the air.
  function follow(S) {
    if (stage.owner !== S) { [...stage.list, ...stage.flying].forEach(drop); stage.list = []; stage.flying = []; stage.owner = S; S.seen = null; }
    // A hidden page can skip many frames. Only the last of them are still in the stack.
    const news = S.events.splice(0).slice(-16);
    for (const e of news) {
      if (news.length > 8) stage.flying.splice(0).forEach(drop);
      if (e.kind === 'roll') { const old = stage.list.filter((q) => q.frame > e.from); stage.list = stage.list.filter((q) => q.frame <= e.from); old.forEach((q, k) => { q.gone = -k * 0.03 - (e.slow ? 0.55 : 0); q.lane = q.frame; stage.flying.push(q); }); e.fresh.forEach((state, k) => { const frame = e.from + 1 + k; if (frame < e.to - AHEAD - 1) return; const made = sheet(frame, state, e.slow ? 0.95 + k * 0.13 : k * 0.02); if (made) { made.redrawn = 1; stage.list.push(made); } }); }
      else { const made = sheet(e.frame, e.state, 0); if (made) { made.born = 1; stage.list.push(made); } }
      while (stage.list.length > AHEAD + 2) drop(stage.list.shift());
    }
  }
  const raw = (hex) => new T.Color().setRGB(...[1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255));
  const TINT = T && { rose: raw('#f0407a'), sun: raw('#ffc21f'), leaf: raw('#19c48a') };
  function arrange(S, dt) {
    const front = S.you.frame, { camera } = stage, sway = Math.sin(S.wall * 0.35) * 0.12;
    camera.position.set(-3.6 + sway, 2.95, 7.9); camera.lookAt(-0.12, 1.30, -0.9); camera.updateMatrixWorld();
    const set = (q, x, y, z, turn, show, mark, tint, pale, order) => { const { mesh, below } = q.sheet; mesh.visible = show > 0.01; below.visible = mesh.visible && y < 0.4; mesh.position.set(x, y + FILM.h / 2, z); mesh.rotation.set(turn[0], turn[1], turn[2]); below.position.set(x, -y - FILM.h / 2, z); below.rotation.set(-turn[0], turn[1], -turn[2]); below.scale.y = -1; mesh.renderOrder = order; below.renderOrder = order - 200; for (const m of [mesh, below]) { m.material.uniforms.uShow.value = show; m.material.uniforms.uMark.value = mark; if (tint) m.material.uniforms.uTint.value.copy(tint); m.material.uniforms.uPale.value = pale; } };
    for (const q of stage.list) { q.born += dt; if (q.redrawn > 0) q.redrawn -= dt * 1.1; const depth = front - q.frame + S.slide, down = 1 - smooth(q.born / 0.2), sure = q.frame <= S.you.heard + 1; set(q, 0, down * 1.3, -depth * FILM.gap, [0, 0, 0], q.born < 0 ? 0 : (1 - down) * clamp(AHEAD + 1.6 - depth, 0, 1), q.redrawn > 0 ? 0.9 * q.redrawn : sure ? 0 : 0.55, q.redrawn > 0 ? TINT.leaf : TINT.sun, clamp(0.16 + depth * 0.105, 0, 0.86) * (depth < 0.5 ? smooth(depth * 2) : 1), 100 - depth); }
    for (const q of stage.flying) { q.gone += dt; const u = clamp(q.gone / 0.75, 0, 1), depth = front - q.lane + S.slide; set(q, u * 1.5 + u * u * 3.8, u * 2.1 - u * u * 0.8, -depth * FILM.gap + u * 1.2, [u * 0.7, u * 1.3, -u * 0.9], 1 - smooth((u - 0.45) / 0.55), 0.85, TINT.rose, 0.35, 150 - depth); }
    stage.flying = stage.flying.filter((q) => q.gone < 0.75 || (drop(q), false));
  }

  // ---------------------------------------------------------------- the panel
  const say = (ctx, text, x, y, size = 15, color = INK, align = 'left', weight = 650, family) => { ctx.font = U.font(size, weight, family); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); return ctx.measureText(text).width; };
  const inside = ([x, y, w, h], m) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  const PADS = [[14, VIEW + 88, 112, 66], [132, VIEW + 88, 112, 66]], SWITCH = [[256, VIEW + 88, 370, 34], [256, VIEW + 124, 370, 34], [256, VIEW + 160, 370, 34]], PACE = [14, VIEW + 160, 230, 34];
  const PING = { x: 28, y: VIEW + 234, w: 260, most: 14 }, DELAY = { x: 350, y: VIEW + 234, w: 262, most: 6 };
  const SWITCHES = [['whole', 'Save the random number too', 'left out of the save'], ['once', 'Sounds wait until the end', 'played inside the step'], ['startup', '4 frames before each move']];

  function strip(ctx, S) {
    const n = 26, w = (W - 28) / n, y = VIEW + 26, now = S.you.frame, first = now - n + 5; ctx.fillStyle = SHEET; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.fillStyle = '#c9dae4'; ctx.fillRect(0, VIEW, W, 1.5);
    const cx = (f) => 14 + (f - first + 0.5) * w;
    for (let k = 0; k < n; k++) { const f = first + k, sure = f <= S.you.heard, past = f < now, x = 14 + k * w; ctx.fillStyle = !past ? '#e4edf2' : sure ? '#9fc6d9' : '#fbd67c'; ctx.beginPath(); ctx.roundRect(x + 1.5, y, w - 3, 24, 3); ctx.fill(); const key = S.keys.get(f); if (key) { ctx.fillStyle = INK; const mid = y + 12, one = key & JUMP; ctx.beginPath(); ctx.moveTo(x + w / 2 - 5, mid + (one ? 4 : -4)); ctx.lineTo(x + w / 2 + 5, mid + (one ? 4 : -4)); ctx.lineTo(x + w / 2, mid + (one ? -5 : 5)); ctx.fill(); } }
    const r = S.last; if (r && now - r.to < 20 && S.wall - r.at < 3) { const a = cx(r.to - 1), b = cx(r.from), fade = clamp((3 - (S.wall - r.at)) * 1.2, 0, 1); ctx.save(); ctx.globalAlpha = fade; ctx.strokeStyle = ROSE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a, y - 1); ctx.quadraticCurveTo((a + b) / 2, y - 24, b, y - 3); ctx.stroke(); ctx.fillStyle = ROSE; ctx.beginPath(); ctx.moveTo(b, y - 1); ctx.lineTo(b - 2, y - 12); ctx.lineTo(b + 9, y - 8); ctx.fill(); ctx.strokeStyle = ROSE; ctx.lineWidth = 2.5; ctx.strokeRect(b - w / 2 + 1.5, y - 1, a - b + w - 3, 26); ctx.restore(); }
    let x = 14; const line = y + 46; for (const [tone, text] of [['#9fc6d9', 'buttons arrived'], ['#fbd67c', 'guessed']]) { ctx.fillStyle = tone; ctx.beginPath(); ctx.roundRect(x, line - 11, 14, 13, 3); ctx.fill(); x += 20 + say(ctx, text, x + 20, line, 14, SOFT, 'left', 550) + 18; }
    const text = !r ? '' : `${r.to - r.from} ${r.to - r.from === 1 ? 'frame' : 'frames'} redone, the ostrich moved ${r.moved} px`; say(ctx, S.wait > 0.2 ? 'Waiting: 8 guesses is the limit' : text, W - 14, line, 14, S.wait > 0.2 || (r && r.moved > 24) ? ROSE : INK, 'right', 650);
  }
  function panel(ctx, S) {
    strip(ctx, S); const box = (b, fill, edge) => { ctx.beginPath(); ctx.roundRect(...b, 9); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); };
    [['Jump', JUMP, '#ffd9b8'], ['Kick', KICK, '#ffc4ce']].forEach(([name, bit, tone], k) => { const on = S.pad & bit, b = PADS[k]; box([b[0], b[1] + (on ? 3 : 0), b[2], b[3]], on ? (k ? GLOVE : FUR) : tone, INK); say(ctx, name, b[0] + 56, b[1] + 41 + (on ? 3 : 0), 19, on ? '#fff' : INK, 'center', 750); });
    box(PACE, S.hover === 'pace' ? '#e4edf2' : '#fff', '#b9ccd8'); say(ctx, S.slow ? 'Stops at big corrections' : 'Runs at full speed', PACE[0] + 115, PACE[1] + 23, 15, INK, 'center');
    SWITCHES.forEach(([key, on, off], k) => { const b = SWITCH[k], yes = !!S.rules[key], good = yes; if (S.hover === key) { ctx.fillStyle = '#e4edf2'; ctx.beginPath(); ctx.roundRect(...b, 9); ctx.fill(); } ctx.fillStyle = good ? '#17a673' : '#c3d2dc'; ctx.beginPath(); ctx.roundRect(b[0] + 8, b[1] + 7, 38, 20, 10); ctx.fill(); U.circle(ctx, b[0] + (yes ? 36 : 18), b[1] + 17, 7.5, '#fff'); const text = key === 'startup' ? (yes ? on : 'Moves start at once') : yes ? on : `${key === 'whole' ? 'Random number' : 'Sounds'} ${off}`, sum = S.sums[S.rules.startup]; const w = say(ctx, text, b[0] + 56, b[1] + 23, 15.5, yes ? INK : ROSE); if (key === 'startup' && sum.n > 2) say(ctx, `, ${Math.round(sum.px / sum.n)} px off`, b[0] + 56 + w, b[1] + 23, 15.5, yes ? LEAF : ROSE); });
    for (const [bar, name, value, text] of [[PING, 'Round trip', S.rules.travel, `${Math.round(S.rules.travel * 2000 / FPS / 10) * 10} ms`], [DELAY, 'Input delay', S.rules.delay, `${S.rules.delay} ${S.rules.delay === 1 ? 'frame' : 'frames'}`]]) {
      const w = say(ctx, `${name} `, bar.x - 12, bar.y - 20, 15.5); say(ctx, text, bar.x - 12 + w, bar.y - 20, 15.5, CYAN, 'left', 750); ctx.strokeStyle = '#c3d2dc'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bar.x, bar.y); ctx.lineTo(bar.x + bar.w, bar.y); ctx.stroke(); const x = bar.x + value / bar.most * bar.w; ctx.strokeStyle = CYAN; ctx.beginPath(); ctx.moveTo(bar.x, bar.y); ctx.lineTo(x, bar.y); ctx.stroke(); U.circle(ctx, x, bar.y, 12, '#fff'); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(x, bar.y, 12, 0, TAU); ctx.stroke(); }
  }

  const TV = [W - 172, 14, 158, 84.6];
  function overlay(ctx, S) {
    // stickers sit on the front sheet
    const v = T && new T.Vector3(); for (const e of S.stickers) { const at = GL.toScreen(v.set((e.x / FIELD - 0.5) * FILM.w, (e.y + 26) / 300 * FILM.h, 0.02), stage.camera, 0, 0, W, VIEW); if (!at) continue; const u = e.t / 0.8, size = (e.word === 'POW' ? 40 : 24) * (0.6 + 0.4 * smooth(e.t / 0.08)); ctx.save(); ctx.translate(at[0] + e.dx, at[1] + e.dy - u * 14); ctx.rotate(e.turn); ctx.globalAlpha = clamp((1 - u) * 3, 0, 1); ctx.font = U.font(size, 850); ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.strokeText(e.word, 0, 0); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeText(e.word, 0, 0); ctx.fillStyle = e.word === 'POW' ? SUN : e.word === 'BONK' ? '#ff8b3d' : '#fff'; ctx.fillText(e.word, 0, 0); ctx.restore(); }
    const [x, y, w, h] = TV, apart = S.apart != null; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, h + 30, 9); ctx.fill(); ctx.strokeStyle = apart ? ROSE : INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = '#e8f1f5'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#cfe0e9'; ctx.fillRect(x, y + h - 9, w, 9); ctx.translate(x, y); paint(ctx, S.they.state, w, h); ctx.restore(); say(ctx, apart ? 'A different game' : "The ostrich's screen", x + w / 2, y + h + 18, 14, apart ? ROSE : INK, 'center');
    const s = S.you.state; [[FUR, s[who(0) + SCORE], 'You'], [PLUME, s[who(1) + SCORE], 'Ostrich']].forEach(([tone, n, name], k) => { const px = 14 + k * 78; ctx.fillStyle = tone; ctx.beginPath(); ctx.roundRect(px, 14, k ? 96 : 72, 42, 9); ctx.fill(); say(ctx, name, px + 9, 31, 12.5, '#fff', 'left', 650); say(ctx, String(n), px + (k ? 86 : 62), 44, 24, '#fff', 'right', 800); });
    const call = S.show ? (S.show.t < 0.5 ? ['The guess was wrong', ROSE] : S.show.t < 0.95 ? [`load_game_state: frame ${S.show.from}`, ROSE] : [`advance_frame: ${Math.min(S.show.count, Math.floor((S.show.t - 0.95) / 0.13) + 1)} of ${S.show.count}`, LEAF]) : S.apart != null ? [`Checksums differ since frame ${S.apart}`, ROSE] : S.loud > 0 ? [`One sound played ${S.many} times`, ROSE] : null;
    if (call) { ctx.font = U.font(17, 700); const cw = ctx.measureText(call[0]).width + 26; ctx.fillStyle = call[1]; ctx.beginPath(); ctx.roundRect(14, 64, cw, 32, 9); ctx.fill(); say(ctx, call[0], 27, 86, 17, '#fff', 'left', 700); }
  }

  // ---------------------------------------------------------------- the demo
  const TOUR = [{ rules: {}, long: 13 }, { rules: { startup: 4 }, long: 12 }, { rules: { once: false }, long: 11 }, { rules: { whole: false }, long: 13 }];
  const BASE = { whole: true, once: true, startup: 0, travel: 5, delay: 1 };
  function begin(S) {
    S.you = new Peer(0, S.rules); S.they = new Peer(1, S.rules); S.now = 0; S.keys = new Map(); S.apart = null; S.slide = 0; S.last = null; S.show = null; S.wait = 0; S.stickers = []; S.played = new Map(); S.loud = 0; S.many = 0; S.minds = [{ wait: 26, hold: 0 }, { wait: 14, hold: 0 }]; S.events = [{ kind: 'new', frame: 0, state: S.you.state.slice() }]; S.fresh = true;
    S.you.hear = (word, n, s, f, replay) => { const key = `${word}${n}:${f}`, before = S.played.get(key) || 0; if (S.rules.once && before) return; S.played.set(key, before + 1); void replay; if (S.played.size > 80) S.played.delete(S.played.keys().next().value); const p = who(n), k = before; S.stickers.push({ word, x: s[p + X] / K, y: s[p + Y] / K + (word === 'POW' ? 70 : word === 'BONK' ? 130 : word === 'BOING' ? 8 : 60), t: 0, dx: k * 13, dy: -k * 17, turn: (n ? 0.12 : -0.12) + k * 0.05 }); if (S.stickers.length > 24) S.stickers.shift(); if (k) { S.many = k + 1; S.loud = 1.6; } };
  }
  // One frame of both machines.
  function tick(S, I) {
    const auto = I.auto, mine = auto ? brain(S.you, S.minds[0], S.chance) : S.pad, theirs = brain(S.they, S.minds[1], S.chance); if (auto) S.pad = mine;
    const ran = S.you.tick(mine, S.now, S.they); S.they.tick(theirs, S.now, S.you); S.now++;
    const r = S.you.rolled; if (r) { const slow = S.slow && r.to - r.from >= 2 && r.moved > 6 && (S.rules.whole || !I.auto), sum = S.sums[S.rules.startup]; sum.n++; sum.px += r.moved; S.last = { ...r, at: S.wall }; S.events.push({ kind: 'roll', from: r.from, to: r.to, fresh: r.fresh, slow }); if (slow) S.show = { t: 0, from: r.from, count: r.to - r.from, long: 1.35 + (r.to - r.from) * 0.13 }; }
    if (ran) { S.wait = 0; S.events.push({ kind: 'new', frame: S.you.frame, state: S.you.state.slice() }); } else S.wait += 0.1;
    for (let f = S.you.frame - 14; f <= S.you.frame; f++) S.keys.set(f, S.you.inputs[1].get(f) || 0); for (const f of S.keys.keys()) if (f < S.you.frame - 40) S.keys.delete(f);
    if (S.apart == null) for (const [f, sum] of S.you.sums) { const other = S.they.sums.get(f); if (other !== undefined && other !== sum) { S.apart = f; break; } }
  }

  define('using-ggpo', {
    h: H, params: [], hint: 'Jump, then kick in the air. Raise the round trip and watch how many sheets are thrown away.', watch: 'The yellow frames are guesses, drawn before the ostrich\'s buttons arrived. When a guess was wrong, the game goes back and plays those frames again before it shows the next picture. Watch how far the ostrich jumps then. With four frames of wind-up before each move, it jumps much less.',
    modelNote: 'Both machines run in this tab, each with its own copy of the game, and only button presses travel between them, always in order and never lost. The limit of 8 guessed frames and the names of the calls are those of GGPO, but this is not its code. The round trip is counted in whole frames, and the "px off" figure is the average correction so far.',
    play: { controls: 'jump, then kick in the air', tap: 'Pad' },
    init() { const S = { wall: 0, chance: U.rng(5), rules: { ...BASE }, slow: true, pad: 0, hover: null, drag: null, step: 0, left: TOUR[0].long, mine: false, gather: 0, sums: { 0: { n: 0, px: 0 }, 4: { n: 0, px: 0 } } }; begin(S); for (let k = 0; k < 9; k++) tick(S, { auto: true }); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.wall += dt; S.dt = (S.dt || 0) + dt; if (S.events.length > 40) S.events.splice(0, 20);
      const spot = !m.inside ? null : inside(PADS[0], m) ? 'jump' : inside(PADS[1], m) ? 'kick' : inside(PACE, m) ? 'pace' : SWITCHES.find((_, k) => inside(SWITCH[k], m))?.[0] ?? null; S.hover = spot;
      const change = (key, value) => { if (S.rules[key] === value) return; S.rules = { ...S.rules, [key]: value }; S.mine = true; begin(S); };
      if (!I.auto) {
        if (!S.played2) { S.played2 = true; S.slow = false; }
        if (m.clicked) { if (spot === 'pace') S.slow = !S.slow; else if (spot && spot !== 'jump' && spot !== 'kick') change(spot, spot === 'startup' ? (S.rules.startup ? 0 : 4) : !S.rules[spot]); else if (m.y > PING.y - 30) S.drag = m.x < 320 ? 'travel' : 'delay'; else if (m.y < VIEW) S.touch = m.x < W / 2 ? JUMP : KICK; else if (spot) S.touch = spot === 'jump' ? JUMP : KICK; }
        if (!m.down) { S.drag = null; S.touch = 0; } const has = (...codes) => codes.some((c) => I.keys.has(c) || I.pressed.has(c));
        S.pad = (S.touch || 0) | (has('Space', 'ArrowUp', 'ArrowLeft', 'KeyZ') ? JUMP : 0) | (has('ArrowRight', 'ArrowDown', 'KeyX') ? KICK : 0);
      } else { S.played2 = false; if (!S.mine) S.slow = true; }
      if (S.drag) { const bar = S.drag === 'travel' ? PING : DELAY; change(S.drag, Math.round(clamp((m.x - bar.x) / bar.w, 0, 1) * bar.most)); }
      for (const e of S.stickers) e.t += dt * (S.show ? 0.3 : 1); S.stickers = S.stickers.filter((e) => e.t < 0.8); S.loud -= dt; S.left -= dt;
      if (I.auto && !S.mine && S.left < 0 && !S.show) { S.step = (S.step + 1) % TOUR.length; S.left = TOUR[S.step].long; S.rules = { ...BASE, ...TOUR[S.step].rules }; begin(S); }
      if (S.show) { S.show.t += dt; if (S.show.t > S.show.long) S.show = null; return; }
      if (S.wait > 0) S.wait -= dt;
      S.gather += dt * FPS * (I.auto && S.slow ? 0.55 : 1); let n = 0; while (S.gather >= 1 && n < 4 && !S.show) { S.gather -= 1; tick(S, I); n++; } if (n === 4) S.gather = 0; S.slide = 0;
    },
    draw(ctx, S) {
      if (!open()) { ctx.fillStyle = SHEET; ctx.fillRect(0, 0, W, H); panel(ctx, S); return; }
      follow(S); arrange(S, S.dt || 0); S.dt = 0; GL.render(ctx, stage.scene, stage.camera, 0, 0, W, VIEW); panel(ctx, S); overlay(ctx, S);
    },
  });
})();
