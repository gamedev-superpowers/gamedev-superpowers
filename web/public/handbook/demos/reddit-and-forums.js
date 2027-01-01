// Three burrows in a hill, each with its own animals and its own rules on the door. The same post is loved in one,
// thrown out of another and ignored in the third.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 380, TAU = Math.PI * 2;
  const KINDS = ['Clip', 'Question', 'Store link'], HOME = [320, 46], HILL = 132, FLOOR = 326;
  // weeks: how long somebody has to be a member before the filter of the room lets a post through
  const ROOMS = [
    { x: 110, name: 'Clip club', loves: 0, bans: 2, weeks: 2, wall: '#7a4a6b', light: '#b56f86', fur: '#f1e3d3', ear: 'rabbit' },
    { x: 320, name: 'Question den', loves: 1, bans: 0, weeks: 1, wall: '#2f6470', light: '#4f9690', fur: '#a9a3b8', ear: 'mouse' },
    { x: 530, name: 'Free game fair', loves: 2, bans: 1, weeks: 3, wall: '#96612f', light: '#d79a4b', fur: '#e27a3f', ear: 'fox' },
  ];
  const COLORS = ['#ef5f6b', '#3b9fb5', '#e9a52f'];

  function judge(room, kind, P) {
    if (P.weeks < room.weeks) return { good: -1, why: 'Too new here' };
    if (!P.honest) return { good: -1, why: 'Hid who made it' };
    if (room.bans === kind) return { good: -1, why: 'Against the rules' };
    return room.loves === kind ? { good: 1, why: 'Loved' } : { good: 0, why: 'Ignored' };
  }

  function icon(ctx, kind, x, y, s, color) {
    ctx.fillStyle = ctx.strokeStyle = color; ctx.lineJoin = ctx.lineCap = 'round';
    if (kind === 0) { ctx.beginPath(); ctx.moveTo(x - s * 0.55, y - s * 0.75); ctx.lineTo(x + s * 0.8, y); ctx.lineTo(x - s * 0.55, y + s * 0.75); ctx.closePath(); ctx.fill(); }
    else if (kind === 1) { ctx.lineWidth = s * 0.34; ctx.beginPath(); ctx.arc(x, y - s * 0.35, s * 0.46, Math.PI, Math.PI * 2.35); ctx.quadraticCurveTo(x, y + s * 0.1, x, y + s * 0.34); ctx.stroke(); U.circle(ctx, x, y + s * 0.84, s * 0.2, color); }
    else { ctx.beginPath(); ctx.roundRect(x - s * 0.75, y - s * 0.3, s * 1.5, s * 1.15, s * 0.2); ctx.fill(); ctx.lineWidth = s * 0.2; ctx.beginPath(); ctx.arc(x, y - s * 0.3, s * 0.42, Math.PI, 0); ctx.stroke(); }
  }
  function heart(ctx, x, y, r, color = '#ff5f7c') { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.8, y - r * 1.5, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 2, y - r * 0.4, x, y + r); ctx.fill(); }
  function cross(ctx, x, y, r) { ctx.strokeStyle = '#c8324a'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); }
  function card(ctx, kind, x, y, s, turn = 0, torn = false) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(s, s); ctx.fillStyle = '#2b1a2444'; ctx.beginPath(); ctx.roundRect(-27, -19, 58, 44, 6); ctx.fill(); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(-30, -22, 60, 44, 6); ctx.fill();
    ctx.fillStyle = COLORS[kind]; ctx.beginPath(); ctx.roundRect(-25, -17, 50, 27, 4); ctx.fill(); icon(ctx, kind, 0, -4, 10, '#fffaf0'); ctx.fillStyle = '#c9bcae'; ctx.fillRect(-25, 14, 32, 3); if (torn) cross(ctx, 0, -2, 15); ctx.restore();
  }

  function backdrop() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    const g = x.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, '#f6b98a'); g.addColorStop(1, '#fdebc0'); x.fillStyle = g; x.fillRect(0, 0, W, H); U.circle(x, 84, 46, 24, '#fff6d8');
    x.fillStyle = '#e9a88a88'; x.beginPath(); x.moveTo(0, 150); for (let i = 0; i <= W; i += 10) x.lineTo(i, 102 - 18 * Math.sin(i * 0.012 + 1)); x.lineTo(W, 150); x.fill();
    const top = (i) => HILL - 6 * Math.sin(i * 0.0147 + 0.2), s = x.createLinearGradient(0, HILL, 0, H); s.addColorStop(0, '#8d5b43'); s.addColorStop(1, '#4f3038'); x.fillStyle = s; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, top(i)); x.lineTo(W, H); x.fill();
    for (let i = 0; i < 120; i++) { x.fillStyle = i % 3 ? '#3a202a33' : '#e7b08a33'; x.beginPath(); x.ellipse(U.hash(i, 1) * W, 156 + U.hash(i, 2) * 220, 3 + U.hash(i, 3) * 6, 2 + U.hash(i, 4) * 3, i, 0, TAU); x.fill(); }
    x.strokeStyle = '#6fa35b'; x.lineWidth = 12; x.beginPath(); for (let i = -8; i <= W + 8; i += 8) x.lineTo(i, top(i) + 3); x.stroke(); x.strokeStyle = '#93c46d'; x.lineWidth = 5; x.beginPath(); for (let i = -8; i <= W + 8; i += 8) x.lineTo(i, top(i) - 1); x.stroke();
    for (let i = 0; i < 46; i++) { const px = U.hash(i, 6) * W; x.strokeStyle = '#7fb162'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, top(px)); x.lineTo(px + 3, top(px) - 8); x.stroke(); if (i % 4 === 0) U.circle(x, px + 3, top(px) - 9, 2.6, i % 8 ? '#fff6d8' : '#ef7f8b'); }
    for (const r of ROOMS) {
      x.fillStyle = '#3a212b'; x.fillRect(r.x - 27, HILL - 8, 54, 70); x.beginPath(); x.roundRect(r.x - 99, 174, 198, 166, 44); x.fill();
      const l = x.createRadialGradient(r.x, 236, 10, r.x, 250, 120); l.addColorStop(0, r.light); l.addColorStop(1, r.wall); x.fillStyle = l; x.beginPath(); x.roundRect(r.x - 93, 180, 186, 154, 38); x.fill(); x.fillStyle = r.wall; x.fillRect(r.x - 21, HILL - 4, 42, 52);
      x.save(); x.beginPath(); x.roundRect(r.x - 93, 180, 186, 154, 38); x.clip(); x.fillStyle = '#00000026'; x.fillRect(r.x - 93, FLOOR - 12, 186, 30);
      if (r.ear === 'rabbit') { x.fillStyle = '#3a2338'; x.beginPath(); x.roundRect(r.x - 78, 206, 34, 24, 4); x.fill(); x.fillStyle = '#ffd9a8'; x.beginPath(); x.roundRect(r.x - 75, 209, 28, 18, 2); x.fill(); x.fillStyle = '#3a2338'; x.beginPath(); x.roundRect(r.x + 44, 206, 34, 24, 4); x.fill(); x.fillStyle = '#a8e0d8'; x.beginPath(); x.roundRect(r.x + 47, 209, 28, 18, 2); x.fill(); }
      else if (r.ear === 'mouse') for (const k of [-80, 44]) { x.fillStyle = '#25444e'; x.fillRect(r.x + k, 204, 36, 44); for (let b = 0; b < 14; b++) { x.fillStyle = ['#e9c46a', '#e07a5f', '#f4f1de', '#81b29a'][b % 4]; const h = 12 + (b * 5) % 6; x.fillRect(r.x + k + 2 + (b % 7) * 4.6, (b < 7 ? 224 : 246) - h, 4, h); } }
      else for (let i = 0; i < 12; i++) { x.fillStyle = COLORS[i % 3]; const bx = r.x - 90 + i * 15, by = 198 + 9 * Math.sin((i + 0.5) / 12 * Math.PI); x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + 14, by); x.lineTo(bx + 7, by + 13); x.fill(); }
      x.restore();
    }
    return c;
  }

  function critter(ctx, room, x, y, s, t, mood, k) {
    const up = mood === 1 ? Math.abs(Math.sin(t * 8 + k * 1.3)) * 15 : 0, angry = mood === -1 && k === 1, asleep = mood === 0, f = room.fur, face = k === 0 ? 1 : k === 2 ? -1 : 0;
    ctx.save(); ctx.translate(x + (angry ? Math.sin(t * 30) * 1 : 0), y); ctx.scale(s, s); ctx.fillStyle = '#00000038'; ctx.beginPath(); ctx.ellipse(0, 1, 19 - up * 0.3, 4, 0, 0, TAU); ctx.fill(); ctx.translate(0, -up);
    if (room.ear === 'fox') { ctx.strokeStyle = f; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, -5); ctx.quadraticCurveTo(-27, -6, -25, -20 + Math.sin(t * 2 + k) * 2); ctx.stroke(); U.circle(ctx, -25, -22 + Math.sin(t * 2 + k) * 2, 5, '#fff3e2'); }
    ctx.fillStyle = ['#6d8fc7', '#5aa67f', '#c56a8c'][k]; ctx.beginPath(); ctx.ellipse(0, -13, 15, 14, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = f; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); for (const e of [-1, 1]) { ctx.moveTo(e * 12, -18); ctx.lineTo(e * (mood === 1 ? 20 : 15), mood === 1 ? -33 : angry ? -24 : -9); } ctx.stroke();
    ctx.translate(0, asleep ? 2 + Math.sin(t * 1.6 + k) : 0); ctx.rotate(asleep ? 0.12 * (k - 1 || 1) : face * 0.04); const hy = -36;
    for (const e of [-1, 1]) { ctx.fillStyle = f; if (room.ear === 'rabbit') { ctx.save(); ctx.translate(e * 7, hy - 10); ctx.rotate(e * (asleep ? 1 : 0.16)); ctx.beginPath(); ctx.ellipse(0, -14, 5, 16, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#eda6a6'; ctx.beginPath(); ctx.ellipse(0, -13, 2.3, 11, 0, 0, TAU); ctx.fill(); ctx.restore(); } else if (room.ear === 'mouse') { U.circle(ctx, e * 14, hy - 12, 10, f); U.circle(ctx, e * 14, hy - 12, 6, '#e8b0b8'); } else { ctx.beginPath(); ctx.moveTo(e * 17, hy - 2); ctx.lineTo(e * 16, hy - 26); ctx.lineTo(e * 3, hy - 13); ctx.fill(); } }
    ctx.fillStyle = f; ctx.beginPath(); ctx.ellipse(0, hy, 18, 15.5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff6ea'; ctx.beginPath(); ctx.ellipse(face * 3, hy + 6, 10, 7, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#4a2f38'; ctx.beginPath(); ctx.ellipse(face * 3, hy + 2, 2.6, 2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#33222e'; ctx.lineWidth = 2; for (const e of [-1, 1]) { const ex = e * 7.5 + face * 3, ey = hy - 3; if (asleep) { ctx.beginPath(); ctx.arc(ex, ey - 1, 3.2, 0.2, Math.PI - 0.2); ctx.stroke(); } else if (mood === 1) { ctx.beginPath(); ctx.arc(ex, ey + 1, 3.4, Math.PI + 0.2, -0.2); ctx.stroke(); } else { U.circle(ctx, ex, ey, 2.5, '#33222e'); if (mood === -1) { ctx.beginPath(); ctx.moveTo(ex + e * 4, ey - 7); ctx.lineTo(ex - e * 3, ey - 4); ctx.stroke(); } } }
    if (mood === 1) { ctx.fillStyle = '#a8394f'; ctx.beginPath(); ctx.arc(face * 3, hy + 7, 4, 0, Math.PI); ctx.fill(); }
    if (k === 1) { ctx.fillStyle = '#33435e'; ctx.beginPath(); ctx.roundRect(-13, hy - 20, 26, 8, 4); ctx.fill(); ctx.fillRect(-16, hy - 14, 32, 3); U.circle(ctx, 0, hy - 16, 2.6, '#ffd75e'); } // the moderator
    ctx.restore();
  }

  const LAND = 0.55, SAY = 0.62; // seconds after the drop: on the table, and the answer of the room
  define('reddit-and-forums', {
    h: H,
    hint: 'Drag the post to a burrow and let go. Each door shows what that room loves and what it forbids. Choose another post, post as a newcomer, or hide that you made the game.',
    tip: 'Drag the post to a burrow',
    fidelity: 'model',
    modelNote: 'Three made-up communities with simple rules. Real ones have longer rules that change, moderators who decide case by case, and a good deal of luck.',
    params: [
      { k: 'post', label: 'What you post', type: 'select', options: ['All in turn', ...KINDS], v: 'All in turn' },
      { k: 'weeks', label: 'A member for', min: 0, max: 8, step: 1, v: 4, unit: ' weeks' },
      { k: 'honest', label: 'Say you made the game', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, turn: 0, kind: 0, clock: 0, sent: 0, tried: new Set(), x: HOME[0], y: HOME[1], held: false, rooms: ROOMS.map(() => null) }),
    update(S, dt, P, I) {
      S.t += dt; const pick = KINDS.indexOf(P.post), kind = pick < 0 ? S.turn % 3 : pick;
      if (kind !== S.kind) { S.kind = kind; S.tried.clear(); }
      for (const r of S.rooms) if (r) r.age += dt;
      const drop = (i) => { S.rooms[i] = { kind: S.kind, age: 0, x: S.x, y: S.y, ...judge(ROOMS[i], S.kind, P) }; S.x = HOME[0]; S.y = HOME[1]; S.grow = 0; S.tried.add(i); if (S.tried.size === 3) S.nextIn = I.auto ? 99 : 2; };
      S.grow = Math.min(1, (S.grow ?? 1) + dt * 4); if (S.nextIn < 90 && (S.nextIn -= dt) < 0) { S.nextIn = 99; S.turn++; S.tried.clear(); }
      if (I.auto) {
        S.clock += dt; const i = S.sent;
        if (i < 3) { const u = U.clamp((S.clock - 0.1 - i * 0.72) / 0.5, 0, 1), e = u * u * (3 - 2 * u); S.x = U.lerp(HOME[0], ROOMS[i].x, e); S.y = HOME[1] + 24 * e; if (u >= 1) { drop(i); S.sent++; } }
        else if (S.clock > 6) { S.clock = 0; S.sent = 0; S.turn++; S.tried.clear(); S.rooms = ROOMS.map(() => null); }
      } else {
        const was = S.held; S.held = I.mouse.down; const e = Math.min(1, dt * 22);
        if (S.held || I.mouse.clicked) { S.x = was ? U.lerp(S.x, I.mouse.x, e) : I.mouse.x; S.y = Math.min(100, was ? U.lerp(S.y, I.mouse.y, e) : I.mouse.y); }
        if ((was && !S.held) || (I.mouse.clicked && !S.held)) drop(U.clamp(Math.floor(S.x / (W / 3)), 0, 2));
        else if (!S.held) { S.x = U.lerp(S.x, HOME[0], e * 0.5); S.y = U.lerp(S.y, HOME[1], e * 0.5); }
      }
    },
    draw(ctx, S, P, W, H) {
      S.back ||= backdrop(); ctx.drawImage(S.back, 0, 0, W, H); const t = S.t;
      ROOMS.forEach((room, i) => {
        const r = S.rooms[i], mood = r && r.age > SAY ? r.good : null, over = S.held && Math.floor(S.x / (W / 3)) === i;
        // the door, with what the room loves and what it forbids
        if (over) { ctx.fillStyle = '#fff6d877'; ctx.beginPath(); ctx.ellipse(room.x, HILL - 2, 34, 9, 0, 0, TAU); ctx.fill(); }
        const sx = room.x + 62; ctx.fillStyle = '#6a4334'; ctx.fillRect(sx - 2, 112, 4, 22); ctx.fillStyle = '#9a6a4a'; ctx.beginPath(); ctx.roundRect(sx - 36, 90, 72, 28, 5); ctx.fill(); ctx.fillStyle = '#fff3d9'; ctx.beginPath(); ctx.roundRect(sx - 33, 93, 66, 22, 3); ctx.fill();
        icon(ctx, room.loves, sx - 23, 104, 7, COLORS[room.loves]); heart(ctx, sx - 9, 104, 4.6); icon(ctx, room.bans, sx + 11, 104, 7, COLORS[room.bans]); cross(ctx, sx + 24, 104, 4);
        U.text(ctx, room.name, room.x, 197, '#fff3d9', 13, 'center');

        critter(ctx, room, room.x - 58, FLOOR - 6, 0.98, t, mood, 0); critter(ctx, room, room.x + 58, FLOOR - 6, 0.98, t, mood, 2); if (mood !== -1 || r.age > 1.6) critter(ctx, room, room.x, FLOOR - 16, 0.98, t, mood, 1);
        if (mood === -1 && r.age <= 1.6) critter(ctx, room, room.x, FLOOR - 8, 1.08, t, mood, 1);
        if (r) {
          if (r.age < LAND) { const u = r.age / LAND, a = Math.min(1, u / 0.35), b = Math.max(0, (u - 0.35) / 0.65); card(ctx, r.kind, U.lerp(r.x, room.x, a), U.lerp(U.lerp(r.y, HILL - 26, a), 232, b * b), U.lerp(1, 0.72, a)); }
          else if (r.good < 0 && r.age > SAY + 0.25) { const u = r.age - SAY - 0.25, y = 232 - 420 * u + 190 * u * u, side = i === 2 ? -1 : 1; if (u < 2.2) { card(ctx, r.kind, room.x + (y < 120 || u > 0.4 ? (u - 0.25) * 62 * side : 0), y, 0.72, u * 5 * side, true); } }
          else { const k = Math.max(0, 1 - (r.age - LAND) * 4), grow = r.good === 1 && mood != null ? 1 + 0.06 * Math.sin(t * 8) : 1; card(ctx, r.kind, room.x, 232 + k * 4, 0.84 * grow, r.good === 0 && mood != null ? 0.14 : 0, r.good < 0); }
          if (mood === 1) for (let k = 0; k < 4 + P.weeks; k++) { const a = (r.age * 0.55 + k * 0.137) % 1; ctx.globalAlpha = Math.sin(a * Math.PI); heart(ctx, room.x + (U.hash(k, 3) - 0.5) * 150 + Math.sin(t * 3 + k) * 4, 296 - a * 92, 5 + U.hash(k, 7) * 3); ctx.globalAlpha = 1; }
          if (mood === 0) for (let k = 0; k < 3; k++) { const a = (t * 0.45 + k / 3) % 1; ctx.globalAlpha = Math.sin(a * Math.PI); U.text(ctx, 'z', room.x + 62 + a * 16, 268 - a * 36, '#fff3d9', 13 + a * 5); ctx.globalAlpha = 1; }
          if (mood != null) { const pop = Math.min(1, (r.age - SAY) * 6), col = ['#c8324a', '#6b5f6b', '#23835a'][mood + 1]; ctx.save(); ctx.translate(room.x, 352); ctx.scale(pop, pop); ctx.fillStyle = '#fff6e2'; ctx.beginPath(); ctx.roundRect(-78, -14, 156, 27, 13); ctx.fill(); U.text(ctx, r.why, 0, 5, col, 14, 'center'); ctx.restore(); }
        }
      });
      const bob = S.held ? 0 : Math.sin(t * 2.4) * 2; card(ctx, S.kind, S.x, S.y + bob, (S.held ? 1.2 : 1.08) * (S.grow ?? 1), S.held ? 0.06 * Math.sin(t * 9) : 0);
    },
  });
})();
