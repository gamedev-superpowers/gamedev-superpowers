// Two living rooms with the same old TV. Both games switch to a picture the TV cannot show. One saves it at once and
// stays black, the other asks first and takes silence for no. Brightness is the setting that needs no question.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 384, VIEW = W / 2, TAU = Math.PI * 2;
  const MODES = [{ name: '720p', grain: 5 }, { name: '1080p', grain: 1.5 }, { name: '4K', grain: 1 }], LIMIT = 1; // the TV shows nothing above MODES[LIMIT]
  const SCR = { x: 46, y: 58, w: 228, h: 168 }, ROW = { x: 58, y: 92, w: 112, h: 36, gap: 42 };
  const ASK = { x: 60, y: 82, w: 200, h: 120 }, NO = { x: 70, y: 148, w: 86, h: 42 }, YES = { x: 164, y: 148, w: 86, h: 42 }, RESET = { x: 176, y: 290, w: 126, h: 44 };
  const INK = '#2b1d2c', within = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const rounded = (ctx, b, r, fill, stroke, lw = 2.5) => { ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };
  const box = (x, y, w, h) => ({ x, y, w, h });

  const rooms = [], views = [];
  const sheet = (w, h, k, paint) => { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.scale(k, k); paint(x); return c; };
  function room(i) {
    return rooms[i] ||= sheet(VIEW, H, 2, (c) => {
      const paper = c.createLinearGradient(0, 0, 0, 286); paper.addColorStop(0, i ? '#3f6f78' : '#8c5566'); paper.addColorStop(1, i ? '#5b938f' : '#b87a72'); c.fillStyle = paper; c.fillRect(0, 0, VIEW, H);
      for (let y = 40; y < 290; y += 34) for (let x = (y / 34 | 0) % 2 * 20 + 6; x < VIEW; x += 40) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = 'rgba(255,240,210,0.10)'; c.fillRect(-5, -5, 10, 10); c.restore(); }
      c.fillStyle = '#f0dfc0'; c.fillRect(0, 276, VIEW, 9); c.fillStyle = '#7a4c37'; c.fillRect(0, 285, VIEW, 110); for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(40,15,20,0.2)'; c.fillRect(0, 297 + k * 15 + k * k, VIEW, 2); }
      c.fillStyle = i ? '#d8a04c' : '#c76e5c'; c.beginPath(); c.ellipse(120, 348, 150, 22, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,240,210,0.55)'; c.lineWidth = 3; c.beginPath(); c.ellipse(120, 348, 138, 17, 0, 0, TAU); c.stroke();
      rounded(c, box(26, 250, 268, 40), 6, '#a5683f', INK, 3); c.fillStyle = '#c58550'; c.fillRect(28, 252, 264, 6); c.fillStyle = INK; c.fillRect(40, 290, 10, 16); c.fillRect(270, 290, 10, 16);
      c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.moveTo(150, 44); c.lineTo(118, 32); c.moveTo(168, 44); c.lineTo(204, 32); c.stroke();
      rounded(c, box(30, 42, 260, 204), 24, '#e0b57a', INK, 3.5); c.fillStyle = 'rgba(110,50,30,0.25)'; c.fillRect(44, 236, 232, 5); rounded(c, box(38, 50, 244, 184), 20, '#4b3540', INK, 2.5);
    });
  }
  // The same valley, drawn with as many dots as the chosen mode has.
  function valley(mode) {
    return views[mode] ||= sheet(SCR.w, SCR.h, 2 / MODES[mode].grain, (c) => {
      const sky = c.createLinearGradient(0, 0, 0, 130); sky.addColorStop(0, '#5aa9dd'); sky.addColorStop(1, '#fbe3b0'); c.fillStyle = sky; c.fillRect(0, 0, SCR.w, SCR.h);
      U.circle(c, 184, 40, 17, '#fff3c0');
      [['#7fa9c0', 92, 26, 0.03], ['#5f9a7c', 116, 15, 0.045], ['#3d7a55', 140, 9, 0.07]].forEach(([color, y, high, f], k) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, SCR.h); for (let x = 0; x <= SCR.w; x += 4) c.lineTo(x, y + Math.sin(x * f + k * 2) * high); c.lineTo(SCR.w, SCR.h); c.fill(); });
      for (const [x, y, s] of [[160, 134, 1], [184, 146, 1.3], [212, 132, 0.9]]) { c.fillStyle = '#5b3b2c'; c.fillRect(x - 2 * s, y, 4 * s, 14 * s); for (let k = 0; k < 3; k++) { c.fillStyle = k % 2 ? '#2c6b50' : '#245a48'; c.beginPath(); c.moveTo(x - (17 - k * 4) * s, y + 2 - k * 11 * s); c.lineTo(x, y - (19 + k * 11) * s); c.lineTo(x + (17 - k * 4) * s, y + 2 - k * 11 * s); c.fill(); } }
    });
  }

  const tv = (asks) => ({ asks, kept: 1, mode: 1, left: 0, dark: 0, last: 0, row: 1, flash: 0, thud: 0 });
  const black = (v) => v.mode > LIMIT;
  const choose = (v, i, P) => { if (v.left > 0) return; v.row = i; v.flash = 0.25; v.mode = i; v.dark = 0; v.last = 0; if (v.asks) { if (i !== v.kept) v.left = P.wait; } else v.kept = i; };
  const answer = (v, keep) => { if (black(v)) v.last = v.dark; if (keep) v.kept = v.mode; else v.mode = v.kept; v.row = v.mode; v.left = 0; v.flash = 0.25; };
  const reset = (v) => { Object.assign(v, tv(v.asks)); v.flash = 0.3; };

  define('settings-menus', {
    h: H,
    hint: 'Pick 4K on a TV that cannot show it, then wait. The left game saved it and stays black. The right game goes back when nobody answers. Windows waits 15 seconds.',
    tip: 'Pick a picture size on the TV',
    params: [
      { k: 'wait', label: 'Seconds to answer', min: 2, max: 15, step: 1, v: 5, unit: 's' },
      { k: 'silence', label: 'If nobody answers', type: 'select', options: ['Go back', 'Keep it'], v: 'Go back' },
      { k: 'light', label: 'Brightness, applied live', min: 0.3, max: 1.3, step: 0.05, v: 1, unit: '' },
    ],
    init(P) {
      const S = { t: 0, pair: [tv(false), tv(true)], beat: 0, story: 3, auto: true };
      // It opens with the 4K picture already chosen, so the first seconds show both outcomes.
      for (const v of S.pair) { choose(v, 2, P); v.dark = Math.min(3.2, P.wait - 0.5); if (v.left) v.left = P.wait - v.dark; }
      return S;
    },
    update(S, dt, P, I) {
      S.t += dt; const [a, b] = S.pair;
      for (const v of S.pair) {
        v.flash = Math.max(0, v.flash - dt); v.thud = Math.max(0, v.thud - dt);
        if (black(v)) v.dark += dt;
        if (v.left > 0) { v.left = Math.min(v.left, P.wait) - dt; if (v.left <= 0) answer(v, P.silence === 'Keep it'); }
      }
      if (!I.auto && S.auto) { S.auto = false; }
      if (I.auto) {
        S.beat += dt; const next = () => { S.story = (S.story + 1) % 5; S.beat = 0; };
        if (S.story === 0 && S.beat > 1.2) { for (const v of S.pair) choose(v, 0, P); next(); }
        else if (S.story === 1 && S.beat > 1.5) { if (b.left > 0) answer(b, true); next(); }
        else if (S.story === 2 && S.beat > 1.3) { for (const v of S.pair) choose(v, 2, P); next(); }
        else if (S.story === 3) { if (b.left > 0) S.beat = 0; if (Math.floor(S.beat / 1.1) !== Math.floor((S.beat - dt) / 1.1)) a.thud = 0.3; if (S.beat > 3.6) next(); }
        else if (S.story === 4 && S.beat > 0.2) { for (const v of S.pair) reset(v); next(); }
      } else if (I.mouse.clicked) {
        const side = I.mouse.x < VIEW ? 0 : 1, x = I.mouse.x - side * VIEW, y = I.mouse.y, v = S.pair[side];
        if (black(v) && within(RESET, x, y) && !v.left) reset(v);
        else if (within(SCR, x, y)) {
          // The safe answer has the focus, so a blind press in the dark goes back.
          if (black(v)) { if (v.left > 0) answer(v, false); else v.thud = 0.3; }
          else if (v.left > 0) { if (within(YES, x, y)) answer(v, true); else if (within(NO, x, y)) answer(v, false); }
          else { const row = Math.floor((y - ROW.y + 3) / ROW.gap); if (row >= 0 && row < 3 && x < ROW.x + ROW.w + 20) for (const s of S.pair) if (!black(s)) choose(s, row, P); }
        }
      }
    },
    draw(ctx, S, P) {
      U.pair(ctx, H, S.pair.map((v, i) => ({
        label: i ? (P.silence === 'Keep it' ? 'Asks, then keeps it' : 'Asks, then goes back') : 'Saves it at once', good: !!i && P.silence !== 'Keep it',
        verdict: black(v) ? `Black for ${v.dark.toFixed(1)} s` : v.last ? `Back after ${v.last.toFixed(1)} s` : 'The picture works', verdictGood: !black(v),
      })), (c, w, top, bottom, i) => {
        const v = S.pair[i], off = black(v), shake = v.thud ? Math.sin(v.thud * 70) * 3 : 0;
        c.drawImage(room(i), 0, 0, VIEW, H);
        c.save(); c.translate(shake, 0); c.save(); c.beginPath(); c.roundRect(SCR.x, SCR.y, SCR.w, SCR.h, 15); c.clip();
        if (off) {
          c.fillStyle = '#07060a'; c.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
          for (let k = 0; k < 7; k++) { const y = SCR.y + (U.hash(k, Math.floor(S.t * 12), 3) * SCR.h); c.fillStyle = `rgba(150,170,220,${0.05 + 0.08 * U.hash(k, 2, 5)})`; c.fillRect(SCR.x, y, SCR.w, 1 + 3 * U.hash(k, 7, 1)); }
        } else {
          c.imageSmoothingEnabled = v.mode !== 0; c.drawImage(valley(v.mode), SCR.x, SCR.y, SCR.w, SCR.h); c.imageSmoothingEnabled = true;
          if (!v.left) { U.text(c, 'Picture size', ROW.x + 2, ROW.y - 9, '#16324a', 14); MODES.forEach(({ name }, k) => { const b = box(ROW.x, ROW.y + k * ROW.gap, ROW.w, ROW.h), on = k === v.row; rounded(c, b, 8, on ? '#fff4d0' : 'rgba(24,42,66,0.78)', on ? INK : null, 2.5); U.text(c, name, b.x + 14, b.y + 24, on ? INK : '#f4f0e0', 16); if (on) { c.strokeStyle = '#1f8a5b'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(b.x + 84, b.y + 18); c.lineTo(b.x + 90, b.y + 25); c.lineTo(b.x + 101, b.y + 11); c.stroke(); } }); }
          const dim = P.light < 1 ? `rgba(8,6,16,${(1 - P.light) * 0.95})` : `rgba(255,248,225,${(P.light - 1) * 1.1})`; c.fillStyle = dim; c.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
        }
        if (v.left > 0) { // in the dark the question is there, but only as a ghost for whoever watches the demo
          c.globalAlpha = off ? 0.3 : 1; rounded(c, ASK, 12, off ? '#1a1822' : '#fff6de', off ? '#cfd6ff' : INK, 2.5); const ink = off ? '#e6e9ff' : INK;
          U.text(c, 'Keep this picture?', ASK.x + ASK.w / 2, ASK.y + 36, ink, 16, 'center');
          rounded(c, NO, 9, off ? '#2d2a3b' : '#2f6f88', ink, 3); U.text(c, 'Go back', NO.x + NO.w / 2, NO.y + 27, '#ffffff', 14, 'center'); rounded(c, YES, 9, off ? null : '#eadcb8', ink, 1.5); U.text(c, 'Keep', YES.x + YES.w / 2, YES.y + 27, ink, 14, 'center'); c.globalAlpha = 1;
        }
        if (v.flash) { c.fillStyle = `rgba(255,255,255,${v.flash * 1.2})`; c.fillRect(SCR.x, SCR.y + SCR.h / 2 - SCR.h * v.flash * 1.6, SCR.w, SCR.h * v.flash * 3.2); }
        const glass = c.createLinearGradient(SCR.x, SCR.y, SCR.x + 110, SCR.y + 130); glass.addColorStop(0, 'rgba(255,255,255,0.20)'); glass.addColorStop(0.42, 'rgba(255,255,255,0.03)'); glass.addColorStop(0.43, 'rgba(255,255,255,0)'); c.fillStyle = glass; c.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
        c.restore(); c.restore();

        // the picture lights the room, and a black one leaves it dark
        if (off) { c.fillStyle = 'rgba(14,8,32,0.52)'; c.beginPath(); c.rect(0, top, VIEW, bottom - top); c.roundRect(30, 42, 260, 204, 24); c.fill('evenodd'); }
        else { const glow = c.createRadialGradient(160, 236, 20, 160, 250, 190); glow.addColorStop(0, `rgba(255,236,180,${0.3 * P.light})`); glow.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = glow; c.fillRect(0, 246, VIEW, bottom - 246); }
        const upset = off && !v.left, hop = v.last && !off ? Math.abs(Math.sin(S.t * 6)) * 5 : 0;
        U.hero(c, 88 + (v.thud ? 7 : 0), 348 - hop, { h: 82, color: i ? '#63d6b0' : '#f58aa8', face: 1 });
        if (upset) { const y = 272 + Math.sin(S.t * 5) * 2; U.text(c, '?', 128, y + 10, '#ffd9e2', 30, 'center'); }

        if (v.left > 0) { // the time left, as an alarm clock on the floor
          const x = 236, y = 312, u = clamp(v.left / P.wait, 0, 1), ring = v.left < 1 ? Math.sin(S.t * 50) * 1.5 : 0;
          c.save(); c.translate(x + ring, y); c.lineWidth = 3; U.circle(c, -18, -26, 9, '#e8b551', INK); U.circle(c, 18, -26, 9, '#e8b551', INK); U.circle(c, 0, 0, 31, '#e8695c', INK); U.circle(c, 0, 0, 24, '#fff6de', INK);
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + u * TAU); c.fillStyle = '#9fdcc4'; c.fill(); U.text(c, String(Math.ceil(v.left)), 0, 8, INK, 22, 'center'); c.restore();
        } else if (off) { rounded(c, RESET, 10, '#e0605a', INK, 3); U.text(c, U.phone ? 'Reset' : 'Delete settings', RESET.x + RESET.w / 2, RESET.y + 27, '#ffffff', 13, 'center'); }
      });
    },
  });
})();
