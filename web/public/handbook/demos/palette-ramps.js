// Palette ramps: the slime king, shaded twice. The drawing and the lightness of every step are the same; only the hue turns or not.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P, { lerp } = U;
  const W = 104, H = 84, SCALE = 3;

  // ---------- the cave, in quiet colors so that the slime stays the brightest thing ----------
  const CAVE = P.hexes(['#0d1020', '#151a30', '#1f2742', '#2c3858', '#41506f']);
  function cave() {
    const cv = A.surface(W, H), c = cv.getContext('2d'), image = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const glow = Math.exp(-(((x - 52) / 44) ** 2) - ((y - 44) / 34) ** 2), arch = Math.hypot((x - 52) / 54, (y - 62) / 62), block = Math.floor(y / 9), wide = 15, shift = (block % 2) * 7, joint = y % 9 === 0 || (x + shift + block * 3) % wide === 0;
      let v = y > 68 ? 1.2 + glow * 1.6 - (y - 68) * 0.05 : arch > 0.98 ? 0.3 : 0.75 + glow * 1.7 + (A.hash(Math.floor((x + shift + block * 3) / wide), block, 4) - 0.5) * 0.7 - (joint ? 0.8 : 0);
      if (y > 68 && (y === 74 || (x * 2 + y * 3) % 31 === 0)) v -= 0.8;
      if (y === 69) v += 0.7;
      image.data.set(CAVE[U.clamp(Math.floor(v + (P.BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.35), 0, 4)], (y * W + x) * 4); image.data[(y * W + x) * 4 + 3] = 255;
    }
    c.putImageData(image, 0, 0); return cv;
  }

  // ---------- the king ----------
  const pts = (list, dx, dy, turn = 0) => list.map(([x, y]) => [dx + x * Math.cos(turn) - y * Math.sin(turn), dy + x * Math.sin(turn) + y * Math.cos(turn)]);
  function king(t) {
    const breath = Math.sin(t * 2.2), squash = 1 + breath * 0.025, top = 22 + (1 - squash) * -50, cy = 52, rx = 35 * (2 - squash), ry = (cy - top) * 1, sway = Math.sin(t * 1.1) * 1.2;
    const body = { mat: 'slime', at(x, y) {
      if (y > 76) return null;
      const skirt = y > cy ? 1 + ((y - cy) / 24) ** 2 * 0.24 + Math.sin(x * 0.5) * 0.012 * (y - cy) * 0.1 : 1, u = (x - 52 - (sway * (76 - y)) / 54) / (rx * skirt), v = y < cy ? (y - cy) / ry : (y - cy) / 44, r = u * u + v * v;
      if (r > 1) return null;
      const l = Math.hypot(u, v * 0.9, Math.sqrt(1 - r)); return [u / l, (v * 0.9) / l, Math.sqrt(1 - r) / l];
    }, dim: (x, y) => (y > 60 && Math.hypot((x - 60) / 26, (y - 74) / 11) < 1 ? -0.17 : 0) }; // light that went through the jelly comes out low on the far side
    const cx = 52 + sway, crown = top - 1;
    const gold = [P.plate('gold', pts([[-14, 4], [-16, -12], [-8, -4], [-5, -15], [0, -5], [6, -15], [8, -4], [16, -12], [14, 4]], cx, crown, -0.06), [-0.15, -0.1, 1], { edge: 2.2 }), P.limb('gold', cx - 13.5, crown + 4.5, 2.6, cx + 13.5, crown + 3, 2.6)];
    const gems = [[-16, -13], [-5, -16], [6, -16.5], [16, -13.5]].map(([x, y]) => P.ball('gem', cx + x, crown + y, 2.2));
    const eye = (x) => [P.ball('ink', x, 47 - breath, 5, 7.5), P.dots('shine', Math.round(x - 3), Math.round(42 - breath), ['33', '33', '33'])];
    const mouth = P.dots('ink', Math.round(45 + sway * 0.4), Math.round(59 - breath), ['0...........0', '00.........00', '.00000000000.', '..000000000..', '...00000.....']);
    const tongue = P.dots('gem', Math.round(49 + sway * 0.4), Math.round(61 - breath), ['.3332', '3332.']);
    const shine = P.dots('slime', Math.round(30 + sway * 0.7), Math.round(33 - breath), ['...444', '.44444', '.4444.', '444...', '444...', '.4....', '......', '.44...', '.4....']);
    const drip = [P.ball('slime', 13, 75.5, 6, 3.4), P.ball('slime', 93, 75.8, 5, 2.8)];
    return P.sculpt(W, H, [...drip, body, shine, eye(41 + sway * 0.5), eye(64 + sway * 0.5), mouth, tongue, gold, gems, P.ball('gem', cx, crown + 3.6, 3)]);
  }

  const INKS = { ink: P.hexes(['#150f24', '#241a3a']), shine: P.hexes(['#8fa0c8', '#c9d3ea', '#eef2fb', '#ffffff']) };
  const hueOf = (c) => A.toOk(...c).h, apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const grayOf = (c) => A.rgb(A.toOk(...c).L, 0, 0);
  let back;
  define('palette-ramps', {
    h: 364, fidelity: 'live-sim',
    hint: 'The same king, pixel for pixel. Slide the hue turn to 0 and the right one becomes the left one. Below 0 the turn goes the wrong way. “Only light and dark” shows that the steps are equally bright on both sides: all the difference is hue.',
    params: [{ k: 'shift', label: 'Hue turn per step', min: -20, max: 30, step: 1, v: 16, unit: '°' }, { k: 'hue', label: 'Color of the slime', min: 0, max: 355, step: 5, v: 145, unit: '°' }, { k: 'gray', label: 'Only light and dark', type: 'bool', v: false }],
    init: () => ({ t: 0, pads: [A.surface(W, H), A.surface(W, H)] }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, Q, _, h) {
      back ||= cave();
      const beat = Math.floor(S.t * 10); if (S.beat !== beat) { S.beat = beat; S.sprite = king(beat / 10); S.levels = P.steps(S.sprite, { wrap: 0.3, curve: 1.45 }); }
      const { sprite, levels } = S, tint = (set) => (Q.gray ? set.map(grayOf) : set);
      const sets = [0, Q.shift].map((turn) => ({ slime: P.ramp(Q.hue, turn, { chroma: 0.155 }), gold: P.ramp(85, turn, { chroma: 0.14, lo: 0.34, hi: 0.95 }), gem: P.ramp(18, turn, { chroma: 0.19, lo: 0.3, hi: 0.84 }) }));
      const turned = sets.map((s) => Math.round(apart(hueOf(s.slime[0]), hueOf(s.slime[4])))), wrong = Q.shift < 0;
      U.clear(ctx, h);
      U.pair(ctx, h, [
        { label: 'one green, darker and lighter', good: false, verdict: 'one hue from dark to light', caption: 'the shade is the same paint with the lamp turned down, so the king looks like plastic' },
        { label: wrong ? 'the hue turns the wrong way' : Q.shift ? 'the hue turns too' : 'no turn: the same as the left', good: Q.shift > 5, verdict: `${turned[1]}° between darkest and lightest`, caption: wrong ? 'yellow shade and violet light: sickly by day, and right for moonlight or poison' : 'shade leans to blue, like the cave around it, and light leans to yellow, like a torch' },
      ].map((v) => ({ ...v, label: v.label.replace('green', 'color') })), (c, w, top, bottom, i) => {
        const x = Math.round((w - W * SCALE) / 2), y = top;
        c.fillStyle = '#0d1020'; c.fillRect(0, top, w, bottom - top);
        P.blit(c, back, x - 4, y, W * SCALE + 8, H * SCALE);
        const ramps = { slime: tint(sets[i].slime), gold: tint(sets[i].gold), gem: tint(sets[i].gem), ink: tint(INKS.ink), shine: INKS.shine };
        P.blit(c, P.paint(sprite, levels, ramps, S.pads[i]), x, y, W * SCALE);
        ramps.slime.forEach((col, k) => { c.fillStyle = `rgb(${col})`; c.fillRect(w / 2 - 125 + k * 50, bottom - 48, 50, 38); });
        c.strokeStyle = '#0d1020'; c.lineWidth = 2; c.strokeRect(w / 2 - 125, bottom - 48, 250, 38);
      });
    },
  });
})();
