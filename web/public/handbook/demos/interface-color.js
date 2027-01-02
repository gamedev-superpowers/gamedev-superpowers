// The hangar screen of a space game. Left: every color was picked where it was needed. Right: every color is a role.
// needs: lettering
(() => {
  const { U } = ArtKit, { css } = U, { put, box, pick, slide, flag, SANS } = Faces, pair = Demo.U.pair, H = 470;
  const SHIPS = [['Halberd', 'Ready', 'good'], ['Old Marrow', 'Hull at 12%', 'bad'], ['Petrel', 'Fuel low', 'warn'], ['Sundog', 'Ready', 'good']];
  // One list of roles and two sets of values. Only `tint` and `accent` know the hue of the faction.
  function roles(dark, hue, tint) {
    const g = (l, c = 0.016) => [l, tint ? c : 0, hue];
    return dark ? { page: g(0.18), card: g(0.25), raised: g(0.32, 0.022), line: g(0.36), text: g(0.96, 0.01), quiet: g(0.75, 0.02), accent: [0.78, 0.13, hue], onAccent: g(0.18, 0.03), good: [0.8, 0.14, 155], warn: [0.83, 0.14, 80], bad: [0.74, 0.16, 25] }
      : { page: g(0.93), card: g(0.985, 0.005), raised: g(1, 0), line: g(0.85), text: g(0.24, 0.03), quiet: g(0.48, 0.03), accent: [0.5, 0.15, hue], onAccent: [0.99, 0, 0], good: [0.5, 0.13, 155], warn: [0.54, 0.12, 65], bad: [0.53, 0.19, 27] };
  }
  // The same screen without a plan: a new color for every place. In the dark the values were only turned over.
  const LOOSE = {
    Day: { page: '#dfe6f5', card: ['#ffffff', '#fff6e0', '#f0fff2', '#fdf0ff'], line: '#9bb0c9', title: '#3a1d8a', text: ['#111111', '#2b2b6b', '#5b2a00', '#1e4d3a'], state: ['#00b050', '#ff3b30', '#d08a00', '#2aa84a'], button: '#ff5a1f', on: '#ffffff', second: '#1f8fff', quiet: '#8a93a3', bar: '#e040a0' },
    Night: { page: '#000000', card: ['#101010', '#1a0f2e', '#0e2014', '#2a1010'], line: '#3d5a80', title: '#ff4df0', text: ['#ffffff', '#d4d494', '#a4d5ff', '#e1b2c5'], state: ['#00ff66', '#ff0033', '#ffee00', '#00ff99'], button: '#00e5ff', on: '#000000', second: '#ff6a00', quiet: '#757575', bar: '#39ff14' },
  };
  const hull = (c, k, fill, glass) => { c.beginPath(); const p = [[[-17, 0], [-4, -6], [17, 0], [-4, 6]], [[-16, -7], [6, -8], [16, 0], [6, 8], [-16, 7], [-9, 0]], [[-15, -11], [-3, -3], [16, 0], [-3, 3], [-15, 11], [-8, 0]], [[-12, -9], [10, -4], [16, 0], [10, 4], [-12, 9], [-16, 0]]][k]; p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); U.circle(c, 5, 0, 2.4, glass); };
  Demo.define('interface-color', {
    h: H, hint: 'Switch from day to night. The right screen keeps its order, because page, card, text and accent are roles that only get new values. Then change the hue of the faction: one number moves, and the meaning colors stay where they are.',
    params: [pick('theme', 'Theme', ['Night', 'Day']), slide('hue', 'Faction hue', 265, 0, 360, 1, '°'), flag('tint', 'Tint the grays', true)],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const dark = P.theme === 'Night', r = roles(dark, P.hue, P.tint), q = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, css(v)])), L = LOOSE[P.theme];
      const clash = Math.min(...[155, 80, 25].map((h) => Math.abs(((P.hue - h + 540) % 360) - 180))) < 22;
      const count = new Set(Object.values(L).flat()).size;
      pair(ctx, H, [
        { label: 'picked one by one', good: false, verdict: `${count} separate colors`, caption: dark ? 'Turned over for the night: black page, glowing text, and the button is one of many bright things.' : 'Each color was fine when it was picked. Together they all ask for attention.' },
        { label: 'picked by role', good: !clash, verdict: `${Object.keys(q).length} roles, 1 accent`, caption: clash ? 'The accent now looks like a status. Keep the faction away from red, amber and green.' : `${dark ? 'Raised things are lighter, not glowing.' : 'Cards are lighter than the page.'} ${P.tint ? 'The grays lean a little toward the accent.' : 'Pure grays: correct, and a little dead.'}` },
      ], (c, w, top, base, i) => {
        const t = i ? { page: q.page, title: q.text, line: q.line, button: q.accent, on: q.onAccent, second: q.raised, secondText: q.text, quiet: q.quiet, bar: q.accent } : { ...L, secondText: '#ffffff' };
        c.fillStyle = t.page; c.fillRect(0, top, w, base - top); const x = 18, W = w - 36; let y = top + 36;
        put(c, 'Hangar', x, y, `750 22px ${SANS}`, t.title); put(c, 'Bay 4 of 6', w - x, y, `500 13px ${SANS}`, t.quiet, 'right'); y += 16;
        SHIPS.forEach(([name, state, kind], k) => {
          const card = i ? (k === 1 ? q.raised : q.card) : L.card[k], text = i ? q.text : L.text[k], col = i ? q[kind] : L.state[k]; box(c, x, y, W, 54, 8, card, i && k === 1 ? q.accent : t.line, i && k === 1 ? 2 : 1);
          c.save(); c.translate(x + 30, y + 27); hull(c, k, i ? q.quiet : L.state[(k + 2) % 4], i ? q.card : '#fff'); c.restore();
          put(c, name, x + 60, y + 24, `650 15px ${SANS}`, text); U.circle(c, x + 64, y + 37, 4, col); put(c, state, x + 74, y + 41.5, `550 13px ${SANS}`, col); y += 61;
        });
        y += 5; box(c, x, y, 150, 42, 8, t.button); put(c, 'Launch', x + 75, y + 27, `700 15px ${SANS}`, t.on, 'center'); box(c, x + 160, y, W - 160, 42, 8, t.second, i ? q.line : null, 1); put(c, 'Repair', x + 160 + (W - 160) / 2, y + 27, `600 15px ${SANS}`, t.secondText, 'center'); y += 58;
        const strip = i ? Object.values(q) : [...new Set(Object.values(L).flat())]; const s = W / strip.length; strip.forEach((col, k) => { c.fillStyle = col; c.fillRect(x + k * s, y, Math.ceil(s), 16); }); c.strokeStyle = t.line; c.lineWidth = 1; c.strokeRect(x, y, W, 16);
      });
    },
  });
})();
