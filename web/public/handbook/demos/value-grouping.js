// The same castle yard twice. On the left everything glows, on the right the values are sorted and the way out keeps the strongest contrast.
// needs: artkit
(() => {
  const { U: D, art, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp } = U;
  const H = 384, PW = 320, PH = H - 56, CX = 160, GROUND = 262, VIEWS = ['Moving line', 'Color', 'Gray', 'Three values'];
  const scale = (rgb, k) => rgb.map((v) => Math.round(clamp(v * k, 0, 255))), css = (rgb, a = 1) => `rgba(${rgb.join(',')},${a})`, STONE = [104, 96, 124], WALL = [92, 84, 112];
  function yard(c, o) {
    const pane = U.hex(...[0, 1, 2].map((q) => lerp(WALL[q] * 0.7, [255, 186, 92][q], o.windows))), glass = U.parseHex(pane), exit = scale([255, 236, 186], o.exit), arch = scale(STONE, 1 - o.frame), loud = o.windows;
    const s = (k, rgb = STONE, a = 1) => css(scale(rgb, k), a);
    c.fillStyle = U.grad(c, 0, 0, 0, 170, [[0, '#2a2450'], [1, '#54477c']]); c.fillRect(0, 0, PW, PH); for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(226,218,255,${0.25 + 0.5 * U.hash(i, 3)})`; c.fillRect(U.hash(i, 1) * PW, U.hash(i, 2) * 74, 1.4, 1.4); }
    // the keep behind the wall
    c.fillStyle = s(0.72, WALL); c.fillRect(92, 44, 136, 130); for (let i = 0; i < 7; i++) c.fillRect(92 + i * 20.7, 34, 12, 12); U.poly(c, [[124, 36], [160, -12], [196, 36]], s(0.6, [126, 74, 110]));
    const wall = U.grad(c, 0, 90, 0, GROUND, [[0, s(1.04, WALL)], [1, s(0.84, WALL)]]); c.fillStyle = wall; c.fillRect(0, 96, PW, GROUND - 96); for (let x = -4; x < PW; x += 21) { c.fillStyle = s(1.04, WALL); c.fillRect(x, 85, 13, 13); } c.fillStyle = s(1.22, WALL); c.fillRect(0, 97, PW, 2.5);
    // a few blocks of stone, lighter and darker
    for (let r = 0; r < 11; r++) for (let k = 0; k < 11; k++) { const h = U.hash(k, r, 5); if (h < 0.66) continue; c.fillStyle = h > 0.83 ? s(1.12, WALL, 0.55) : s(0.8, WALL, 0.55); c.beginPath(); c.roundRect(k * 31 + (r % 2) * 15 - 8, 105 + r * 14, 25, 10, 2); c.fill(); }
    const light = (x, y, w, h) => { c.fillStyle = s(0.58, WALL); c.beginPath(); c.roundRect(x - w / 2 - 4, y - 4, w + 8, h + 7, [w * 0.7, w * 0.7, 2, 2]); c.fill(); if (loud > 0.25) { c.fillStyle = U.radial(c, x, y + h / 2, 34, [[0, css([255, 180, 90], 0.42 * (loud - 0.25))], [1, css([255, 180, 90], 0)]]); c.fillRect(x - 36, y - 26, 72, 80); } c.fillStyle = css(glass); c.beginPath(); c.roundRect(x - w / 2, y, w, h, [w / 2, w / 2, 1, 1]); c.fill(); c.fillStyle = s(0.58, WALL); c.fillRect(x - 0.9, y, 1.8, h); c.fillRect(x - w / 2, y + h * 0.55, w, 1.8); };
    for (const [x, y] of [[112, 66], [140, 62], [180, 62], [208, 66], [88, 120], [232, 120]]) light(x, y, 12, 19);
    // towers at both sides, closer to us
    for (const [x, w] of [[-8, 74], [254, 74]]) { c.fillStyle = U.grad(c, x, 0, x + w, 0, x < 0 ? [[0, s(0.92)], [1, s(1.14)]] : [[0, s(1.14)], [1, s(0.86)]]); c.fillRect(x, 50, w, GROUND - 46); c.fillRect(x - 5, 44, w + 10, 13); for (let i = 0; i < 4; i++) c.fillRect(x - 5 + i * 23, 33, 14, 13); c.fillStyle = s(0.76); c.fillRect(x - 5, 56, w + 10, 3); for (const y of [76, 124, 172]) for (const d of [0.32, 0.68]) light(x + w * d, y, 13, 23); }
    // the way out: a dark frame around the daylight behind the gate
    const gate = (half, top, fill) => { c.beginPath(); c.moveTo(CX - half, GROUND + 4); c.lineTo(CX - half, top + half); c.arc(CX, top + half, half, Math.PI, 0); c.lineTo(CX + half, GROUND + 4); c.closePath(); c.fillStyle = fill; c.fill(); };
    gate(54, 128, css(scale(arch, 1.05))); gate(46, 137, css(arch)); for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) / 9 * Math.PI; U.line(c, CX + Math.cos(a) * 46, 182 + Math.sin(a) * 46, CX + Math.cos(a) * 54, 182 + Math.sin(a) * 54, css(scale(arch, 0.72)), 1.6); }
    gate(29, 154, css(exit)); c.save(); gate(29, 154, css(exit)); c.clip(); c.fillStyle = css(scale(exit, 0.86)); c.beginPath(); c.moveTo(120, 246); c.quadraticCurveTo(150, 226, 196, 244); c.lineTo(196, 280); c.lineTo(120, 280); c.fill(); for (const x of [-19, -6.5, 6.5, 19]) c.fillRect(CX + x - 1, 150, 2, 0); c.restore(); for (const x of [-20, -10, 0, 10, 20]) { c.fillStyle = css(scale(arch, 0.8)); U.poly(c, [[CX + x - 2, 150], [CX + x + 2, 150], [CX + x + 2, 173], [CX + x, 179], [CX + x - 2, 173]], css(scale(arch, 0.8))); }
    // the ground, with the light that falls through the gate
    c.fillStyle = U.grad(c, 0, GROUND, 0, PH, [[0, '#5a4c66'], [1, '#3b3150']]); c.fillRect(0, GROUND, PW, PH); U.poly(c, [[CX - 29, GROUND], [CX + 29, GROUND], [CX + 74, PH], [CX - 74, PH]], css(exit, 0.34)); for (let i = 0; i < 46; i++) { const k = U.hash(i, 9), y = GROUND + 4 + k * k * 62; c.fillStyle = `rgba(30,22,48,${0.1 + 0.12 * U.hash(i, 8)})`; c.beginPath(); c.ellipse(U.hash(i, 7) * PW, y, 5 + k * 14, 1.5 + k * 3, 0, 0, 7); c.fill(); }
    // market stalls and lanterns: what makes the yard busy
    for (const [x, hue] of [[52, [198, 84, 84]], [268, [72, 140, 152]]]) { const k = lerp(0.42, 1, loud); c.fillStyle = s(0.42); c.fillRect(x - 30, 222, 4, 46); c.fillRect(x + 26, 222, 4, 46); c.fillStyle = css(scale([150, 104, 78], k)); c.fillRect(x - 32, 246, 64, 23); for (let i = 0; i < 6; i++) { c.fillStyle = css(scale(i % 2 ? [236, 222, 200] : hue, k * (i % 2 ? 0.94 : 1))); c.beginPath(); c.moveTo(x - 36 + i * 12, 224); c.lineTo(x - 30 + i * 10, 207); c.lineTo(x - 20 + i * 10, 207); c.lineTo(x - 24 + i * 12, 224); c.arc(x - 30 + i * 12, 224, 6, 0, Math.PI); c.fill(); } for (let i = 0; i < 5; i++) U.circle(c, x - 22 + i * 11, 244, 5, css(scale([[232, 160, 70], [206, 92, 74], [150, 178, 84]][i % 3], k))); }
    art.enter?.('castle'); D.hero(c, 128, 304, { h: 40, color: '#6fa8dc' }); art.enter?.('');
    return { exit: U.contrast(exit, arch), windows: U.contrast(glass, STONE) };
  }

  define('value-grouping', {
    h: H, tip: 'Move the pointer to slide the line', fidelity: 'live-sim',
    hint: 'Find the way out in both yards. The line takes the color away, and the same gate wins or drowns. Then raise the window brightness on the right and stop at the point where you have to search again.',
    params: [
      { k: 'windows', label: 'Window brightness', min: 0, max: 100, step: 5, v: 15, unit: '%' },
      { k: 'exit', label: 'Exit brightness', min: 30, max: 100, step: 5, v: 100, unit: '%' },
      { k: 'frame', label: 'Shadow around the exit', min: 0, max: 90, step: 5, v: 75, unit: '%' },
      { k: 'view', label: 'View', type: 'select', options: VIEWS, v: VIEWS[0] },
    ],
    init: () => ({ t: 0, store: {}, key: '', facts: [] }), update(S, dt) { S.t += dt; },
    draw(c, S, P, W, _, I) {
      const key = `${P.windows}|${P.exit}|${P.frame}`, looks = [{ windows: 1, exit: 0.85, frame: 0.1 }, { windows: P.windows / 100, exit: P.exit / 100, frame: P.frame / 100 }];
      const pictures = [0, 1].map((i) => { const k = i ? 'right' : 'left'; if (i && S.key !== key) { S.key = key; delete S.store[k]; } return art.keep(S.store, k, () => {
        const make = () => { const s = U.surface(PW * 2, PH * 2); s.getContext('2d', { willReadFrequently: true }).scale(2, 2); return s; }, color = make(), x = color.getContext('2d'); S.facts[i] = yard(x, looks[i]);
        const gray = make(), three = make(), im = x.getImageData(0, 0, PW * 2, PH * 2), d = im.data, g = gray.getContext('2d').createImageData(PW * 2, PH * 2), t = three.getContext('2d').createImageData(PW * 2, PH * 2);
        for (let n = 0; n < d.length; n += 4) { const v = U.grey(d[n], d[n + 1], d[n + 2])[0], q = v < 62 ? 26 : v < 150 ? 104 : 236; for (let z = 0; z < 3; z++) { g.data[n + z] = v; t.data[n + z] = q; } g.data[n + 3] = t.data[n + 3] = 255; }
        gray.getContext('2d').putImageData(g, 0, 0); three.getContext('2d').putImageData(t, 0, 0); return { color, gray, three };
      }); });
      D.pair(c, H, S.facts.map(({ exit, windows }, i) => { const wins = exit > windows * 1.5; return { label: i ? 'Values sorted' : 'Everything glows', good: wins, verdict: `${D.phone ? '' : 'contrast: '}exit ${exit.toFixed(1)}, windows ${windows.toFixed(1)}`, caption: wins ? 'Dark yard, one light opening. You would run there without thinking.' : 'The windows are as loud as the gate, so you have to search.' }; }), (x, w, top, base, i) => {
        const { color, gray, three } = pictures[i], put = (s) => x.drawImage(s, 0, top, w, base - top); put(P.view === 'Gray' ? gray : P.view === 'Three values' ? three : color); if (P.view !== VIEWS[0]) return;
        const m = I.mouse, over = m.inside && m.x >= i * w && m.x < (i + 1) * w && m.y > top && m.y < base, cut = clamp(over ? m.x - i * w : w * (0.5 - 0.5 * Math.cos(S.t * 0.7)), 0, w); x.save(); x.beginPath(); x.rect(0, top, cut, base - top); x.clip(); put(gray); x.restore(); x.fillStyle = '#fff'; x.fillRect(cut - 1, top, 2, base - top);
      });
    },
  });
})();
