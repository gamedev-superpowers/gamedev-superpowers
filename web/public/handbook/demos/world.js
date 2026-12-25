// World kit: skies, parallax scenery, terrain, characters and props for the demos, with light from lamps.
// Everything is painted once at the size a demo asks for, then cached.
(() => {
  const { U } = window.Demo;
  const { C } = U;

  const PIXEL = 2;
  const CACHE_LIMIT = 400;
  const SKY_STEPS = 18;

  // The colors of each place, for demos that paint with them. sky = from the top down, ground = lit edge, its shade, rock, light rock, dark rock.
  const THEMES = {
    dusk: { sky: ['#2a6570', '#4d8a84', '#9cbf97', '#f0dba8'], ground: ['#93b98a', '#5f8a5a', '#5b4238', '#765646', '#3c2a29'] },
    dawn: { sky: ['#10172a', '#1b2f4c', '#356474', '#b9826b', '#f4bd86'], ground: ['#d8b25c', '#a67a3e', '#4a353c', '#65494f', '#2a2029'] },
    night: { sky: ['#0c0d0f', '#121417', '#191c20', '#23272c'], ground: ['#86a58c', '#4f6b58', '#2c3034', '#3b4045', '#1a1c1f'] },
    city: { sky: ['#1d1a3d', '#42305f', '#8d4f70', '#f09c70'], ground: ['#a39ab5', '#6d6584', '#3b3550', '#4d4666', '#262238'] },
    cavern: { sky: ['#0c1218', '#101b23', '#16262f', '#1d343c'], ground: ['#6d8a8c', '#47616a', '#2a3a43', '#3a4d57', '#18232a'] },
    castle: { sky: ['#1a1a24', '#1e1f2b', '#242633', '#2a2d3c'], ground: ['#9a93a6', '#6a6479', '#3a3848', '#4b485c', '#23222e'] },
    desert: { sky: ['#2f6f86', '#6fa79c', '#e2cd94', '#f7b271'], ground: ['#f0c980', '#cf9a58', '#9a5f41', '#b4744e', '#6d3f30'] },
    snow: { sky: ['#22506e', '#4f86a0', '#a5cdd0', '#f6e8d0'], ground: ['#f7fbf8', '#b7d3da', '#56717f', '#6f8d9a', '#3a4f5c'] },
    space: { sky: ['#07080f', '#0a0d1a', '#10162a', '#1a2240'], ground: ['#8f95b8', '#5c6288', '#30344f', '#404564', '#1d2034'] },
    lab: { sky: ['#12201f', '#142524', '#172b29', '#1b3230'], ground: ['#86a79d', '#4f7068', '#263a37', '#34504b', '#172523'] },
  };

  const cache = new Map();
  let theme = THEMES.night;

  // ---- rendered art ----
  // Sheets are renders much larger than anything on screen. Each sprite is shrunk once to the exact size a demo asks
  // for, cut to hard edges and tinted, then kept. One texel is one canvas pixel. A sheet loads when a demo first needs
  // it. The Blender scripts are in media/demo-art/.
  const art = (() => {
    const CELL = 192, METRE = 96, FEET = 24, STRIP = 640;
    const FRAMES = { idle: 8, jump: 9, idleHurt: 10, jumpHurt: 11, torso: 12 };
    // Place in the sheet, height in metres, and height in px when a demo gives no size.
    const PROP = { flag: [0, 1.04, 28], rock: [1, 0.98, 14], crate: [2, 1.03, 24], coin: [3, 1, 16], tree: [4, 1.02, 28], heart: [5, 1.0, 14], chest: [6, 1.02, 20], spikes: [7, 0.66, 12], speaker: [8, 1.02, 26], bolt: [9, 1, 16], barrel: [11, 1, 24], cannon: [12, 1.52, 24], glove: [13, 0.76, 24], sandbag: [14, 1.5, 24], door: [15, 1.62, 32], doorOpen: [16, 1.62, 32], chestOpen: [17, 1.12, 20], key: [18, 0.5, 10], shield: [19, 1, 16], ship: [20, 1.24, 18], server: [21, 1.22, 28], screen: [22, 1.18, 20], flask: [23, 1.25, 16] };
    const DEFAULT_TINT = { flag: '#79c08f', tree: '#74a854', shield: '#6fd3cf', ship: '#e08f3c', screen: '#6fd3cf', flask: '#6fd3cf' };
    // layers = [sheet, scroll speed, colour of the air in front of it, how much at the top and at the bottom], from far to near.
    // near = the layers that lamps light. sky = colours from top to horizon. sun = [colour, x, y, size, shaded side].
    // lamps = [x, y, radius, colour, strength] of the lights in the nearest layer, as a share of its size. fill = a room, so its wall covers the view.
    const scenes = {
      night: { layers: [['night0', 0.1, '#1d3a5f', 0.58, 0.94], ['night1', 0.25, '#1b3a55', 0.35, 0.72], ['night2', 0.5, '#0e2233', 0.05, 0.34]], near: ['night2'], ground: 'groundnight', earth: '#17151d',
        sky: [[6, 10, 28], [12, 26, 58], [30, 62, 100], [58, 98, 134]], stars: 0.0018, cloud: [34, 56, 92], sun: ['#fcf4d8', 0.78, 0.33, 0.115, 'moon'], halo: [70, 92, 120], lamps: [[0.312, 0.92, 26, '#ffb14a', 0.55]] },
      dawn: { layers: [['dawn0', 0.1, '#8a7388', 0.4, 0.86], ['dawn1', 0.25, '#4d5a70', 0.4, 0.74], ['dawn2', 0.5, '#1b3040', 0.05, 0.4]], near: ['dawn2'], ground: 'grounddawn', earth: '#1c171c',
        sky: [[16, 26, 52], [40, 66, 104], [150, 118, 128], [246, 186, 130]], stars: 0.0007, cloud: [226, 140, 120], sun: ['#fff1cf', 0.86, 0.74, 0.1], halo: [140, 84, 40], lamps: [[0.312, 0.92, 26, '#ffb14a', 0.5]] },
      dusk: { layers: [['dusk0', 0.1, '#a9c9a8', 0.4, 0.78], ['dusk1', 0.25, '#9dbb8c', 0.22, 0.5], ['dusk2', 0.5, '#7fa588', 0.08, 0.26]], near: ['dusk2'], ground: 'grounddusk', earth: '#2a2020',
        sky: [[46, 112, 124], [98, 156, 146], [186, 204, 158], [250, 226, 172]], cloud: [255, 236, 200], sun: ['#fff6d8', 0.74, 0.5, 0.12], halo: [70, 56, 24], lamps: [] },
      city: { layers: [['city0', 0.12, '#a35f78', 0.3, 0.72], ['city1', 0.4, '#3d2c5c', 0.04, 0.42]], near: ['city1'], ground: 'groundcity', earth: '#231c36',
        sky: [[34, 28, 74], [78, 52, 110], [158, 84, 118], [250, 164, 112]], stars: 0.0004, cloud: [230, 120, 130], sun: ['#ffe3a8', 0.7, 0.3, 0.14], halo: [100, 50, 30], lamps: [] },
      desert: { layers: [['desert0', 0.12, '#f0bd8a', 0.24, 0.62], ['desert1', 0.4, '#e09a62', 0, 0.16]], near: ['desert1'], ground: 'grounddesert', earth: '#5a3428',
        sky: [[52, 124, 146], [118, 176, 168], [228, 212, 156], [252, 190, 126]], cloud: [255, 240, 214], sun: ['#fff6da', 0.3, 0.34, 0.12], halo: [80, 66, 34], lamps: [] },
      snow: { layers: [['snow0', 0.1, '#a9cbdc', 0.34, 0.76], ['snow1', 0.25, '#8db4c8', 0.3, 0.6], ['snow2', 0.5, '#44708a', 0.04, 0.3]], near: ['snow2'], ground: 'groundsnow', earth: '#2b3744',
        sky: [[40, 92, 128], [92, 150, 178], [176, 212, 216], [248, 234, 212]], cloud: [240, 248, 252], sun: ['#fffaf0', 0.62, 0.4, 0.09], halo: [60, 54, 40], lamps: [[0.312, 0.92, 26, '#ffb14a', 0.45]] },
      space: { layers: [['space0', 0.12, '#1a2140', 0.25, 0.6], ['space1', 0.4, '#141a34', 0, 0.3]], near: ['space1'], ground: 'groundspace', earth: '#171a2c',
        sky: [[4, 5, 12], [8, 10, 24], [15, 20, 44], [28, 36, 72]], stars: 0.005, cloud: [58, 44, 110], sun: ['#5f9fd8', 0.8, 0.32, 0.17, 'planet'], halo: [30, 50, 90], lamps: [[0.22, 0.93, 20, '#ffd27a', 0.5]] },
      castle: { layers: [['castle0', 0.25, '#171428', 0.16, 0.42]], near: ['castle0'], ground: 'groundcastle', earth: '#1b1926', fill: true, sky: [[6, 10, 28], [12, 26, 58], [30, 62, 100], [58, 98, 134]], stars: 0.0018, cloud: [34, 56, 92], halo: [0, 0, 0], lamps: [] },
      cavern: { layers: [['cavern0', 0.2, '#0b1820', 0.42, 0.5], ['cavern1', 0.45, '#0c1a22', 0.12, 0.2]], near: ['cavern0', 'cavern1'], ground: 'groundcavern', earth: '#101b21', fill: true, sky: [[10, 18, 24], [14, 26, 34], [18, 36, 44], [22, 46, 54]], cloud: [18, 36, 44], halo: [0, 0, 0],
        lamps: [[0.12, 0.93, 46, '#4fe3c1', 0.5], [0.355, 0.93, 46, '#59c8ff', 0.5], [0.59, 0.93, 46, '#b48cff', 0.5], [0.83, 0.93, 46, '#4fe3c1', 0.5]] },
      lab: { layers: [['lab0', 0.25, '#10201f', 0.34, 0.5]], near: ['lab0'], ground: 'groundlab', earth: '#14211f', fill: true, sky: [[18, 32, 31], [20, 38, 36], [24, 44, 41], [27, 50, 48]], cloud: [24, 44, 41], halo: [0, 0, 0],
        lamps: [[0.1, 0.75, 58, '#5ff0b0', 0.4], [0.45, 0.75, 58, '#59c8ff', 0.4], [0.75, 0.75, 58, '#5ff0b0', 0.4]] },
    };
    const SPRITES = ['robot', 'brute', 'doll', 'props'];
    const filesOf = (group) => SPRITES.includes(group) ? [group, `${group}_mask`, `${group}_normal`]
      : [...scenes[group].layers.map(([name]) => name), ...scenes[group].near, scenes[group].ground].flatMap((name) => (scenes[group].near.includes(name) || name === scenes[group].ground ? [name, `${name}_normal`] : [name])).filter((name, k, all) => all.indexOf(name) === k);
    // The light of each place: what comes from everywhere, and the sun or moon with the direction it comes from (right, up, towards you).
    const PLAIN = { all: [1, 1, 1], key: [0, 0, 0], from: [0, 1, 0] };
    const LIGHT = {
      night: { all: [0.66, 0.76, 1.0], key: [0.75, 0.98, 1.4], from: [0.70, 0.66, 0.02] },
      castle: { all: [0.72, 0.69, 0.88], key: [0.42, 0.60, 1.05], from: [0.25, 0.92, 0.1] },
      dusk: { all: [0.72, 0.84, 0.80], key: [0.95, 0.76, 0.42], from: [0.72, 0.55, 0.12] },
      dawn: { all: [0.58, 0.60, 0.78], key: [1.3, 0.78, 0.44], from: [0.88, 0.40, 0.05] },
      city: { all: [0.66, 0.54, 0.80], key: [1.25, 0.70, 0.52], from: [0.75, 0.52, 0.05] },
      cavern: { all: [0.62, 0.80, 0.86], key: [0.30, 0.85, 0.75], from: [-0.3, 0.9, 0.1] },
      desert: { all: [0.84, 0.76, 0.70], key: [0.95, 0.74, 0.38], from: [-0.68, 0.62, 0.15] },
      snow: { all: [0.80, 0.90, 1.0], key: [0.65, 0.62, 0.50], from: [0.4, 0.85, 0.1] },
      space: { all: [0.64, 0.68, 0.88], key: [1.1, 1.08, 1.0], from: [0.85, 0.45, 0.05] },
      lab: { all: [0.72, 0.84, 0.80], key: [0.40, 0.55, 0.52], from: [0, 0.98, 0.2] },
    };
    let place = null, light = PLAIN, lamps = [];
    const enter = (name) => { place = null; light = LIGHT[name] || PLAIN; lamps = []; };
    const BOOK = new URL('../assets/kit/', document.currentScript?.src || location.href).href;
    const sheets = {}, loading = new Map(), here = new Set(), drafts = new WeakSet();
    let missed = 0;
    // Texels per canvas pixel. The site uses 1. The films set 2 or 3 before the first drawing, for sharp close-ups.
    let detail = 1;
    // True when a character, the props or a place can be drawn. The first call starts the download.
    function has(group) {
      if (!here.has(group) && !loading.has(group)) loading.set(group, Promise.all(filesOf(group).map(load)).then(() => here.add(group)).catch((error) => console.error('demo art', group, error)));
      if (!here.has(group)) missed++;
      return here.has(group);
    }
    // For a demo that keeps a picture it painted: store[key], or what make() returns. When some art was not there yet, it is made again the next time.
    function keep(store, key, make) {
      if (store[key] && !drafts.has(store[key])) return store[key];
      const before = missed, made = make();
      if (missed !== before) drafts.add(made);
      return (store[key] = made);
    }
    async function load(name) {
      const image = new Image();
      image.src = `${BOOK}${name}.webp`;
      await image.decode();
      sheets[name] = image;
    }
    // For a demo that loads pictures of its own.
    const wait = (name, promise) => { loading.set(name, promise); };
    // Resolves when everything asked for so far is there. A still picture waits for this and draws again.
    let arrived = 0; // how many of the things asked for are known to be there
    async function settled() {
      for (let known = -1; known !== loading.size;) { known = loading.size; await Promise.all(loading.values()); }
      arrived = loading.size;
    }
    // Draws the first picture until nothing in it is missing: its art, or shaders the driver still has to compile.
    // Resolves to true when a part had to be left out, because a demo that measured such a picture has to start over.
    let missing = null;
    async function first(draw) {
      let incomplete = false;
      for (let tries = 0; tries < 8; tries++) {
        const late = (missing = []);
        try { draw(); } catch (error) { if (!late.length) throw error; } finally { missing = null; }
        if (arrived === loading.size && !late.length) break;
        incomplete ||= late.length > 0;
        await Promise.all([settled(), ...late]);
      }
      return incomplete;
    }
    const later = (promise) => missing.push(promise);
    // Resolves when `ready()` says yes. Asking the graphics card can hold up the page for 100 ms while the card is
    // busy with another program, so a slow answer means a longer wait before the next question.
    async function until(ready) {
      for (let asked = performance.now(); !ready(); asked = performance.now()) {
        const pause = Math.min(1000, 16 + 8 * (performance.now() - asked));
        await new Promise((done) => setTimeout(done, pause));
      }
    }
    // Resolves when the graphics card has got through all the work it was given. Any question before that, even whether a
    // shader is ready, makes the page wait for all of it. This one does not.
    async function quiet(gl) {
      const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), start = performance.now();
      gl.flush();
      const passed = () => gl.isContextLost() || performance.now() - start > 20000 || gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED;
      do await new Promise((next) => setTimeout(next, 8)); while (!passed());
      gl.deleteSync(mark);
    }
    // Work that is too long for one go, written as a generator with a `yield` wherever it can pause. Call the result in
    // draw(). For a first picture it returns null until the work is done, and the page stays free in between. At any other
    // time it does all that is left at once. A promise that is yielded is waited for when there is time to wait.
    function inParts(work) {
      let steps, going, done = false, result;
      const step = () => {
        const next = steps.next();
        if (next.done) { done = true; result = next.value; }
        return next.value;
      };
      async function run() {
        while (!done) {
          const start = performance.now();
          let wait;
          while (!done && !wait?.then && performance.now() - start < 16) wait = step();
          await (!done && wait?.then ? wait : new Promise((next) => setTimeout(next)));
        }
      }
      return () => {
        if (done) return result;
        steps ||= work();
        if (missing) later((going ||= run()));
        else while (!done) step();
        return done ? result : null;
      };
    }
    const everything = () => { [...SPRITES, ...Object.keys(scenes)].forEach(has); return settled(); };

    function shrink(c, name, x, y, w, h, dw, dh) {
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(sheets[name], x, y, w, h, 0, 0, dw, dh);
    }

    // All reading back of pixels goes through one canvas that lives in main memory.
    const desk = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const pixels = new Map();
    function read(key, w, h, paint) {
      let data = pixels.get(key);
      if (data) return data;
      if (pixels.size > 160) pixels.delete(pixels.keys().next().value);
      if (desk.canvas.width < w || desk.canvas.height < h) { desk.canvas.width = Math.max(w, desk.canvas.width); desk.canvas.height = Math.max(h, desk.canvas.height); }
      desk.clearRect(0, 0, w, h);
      desk.save(); paint(desk); desk.restore();
      data = desk.getImageData(0, 0, w, h).data;
      pixels.set(key, data);
      return data;
    }
    const cut = (sheet, cell, n) => read(`${sheet}:${cell}:${n}`, n, n, (c) => shrink(c, sheet, cell * CELL, 0, CELL, CELL, n, n));

    // The colours of a sprite before any light of the place falls on it.
    function paintwork(sheet, cell, n, tint) {
      const key = `paint:${sheet}:${cell}:${n}:${tint}`;
      if (pixels.has(key)) return pixels.get(key);
      const d = new Uint8ClampedArray(cut(sheet, cell, n)), m = cut(`${sheet}_mask`, cell, n), body = channels(tint), dark = channels(mix(tint, '#10131f', 0.72)), bright = channels(mix(tint, '#ffffff', 0.38));
      for (let at = 0; at < d.length; at += 4) {
        d[at + 3] = d[at + 3] > 110 ? 255 : 0;
        if (!d[at + 3]) continue;
        const amount = m[at] / 255, glows = m[at + 2] / 255, shade = (d[at] * 0.3 + d[at + 1] * 0.59 + d[at + 2] * 0.11) / 255;
        for (let q = 0; q < 3; q++) {
          const ramp = shade < 0.88 ? U.lerp(dark[q], body[q], (shade / 0.88) ** 1.25) : U.lerp(body[q], bright[q], (shade - 0.88) / 0.12);
          const lit = amount > 0.2 ? U.lerp(body[q], 255, 0.35) : Math.min(255, d[at + q] * 1.35);
          d[at + q] = U.lerp(U.lerp(d[at + q], ramp, amount), lit, glows);
        }
      }
      pixels.set(key, d);
      return d;
    }

    // style: solid, ghost (outline only) or flash (white). side = -1 when the sprite will be drawn mirrored.
    function sprite(sheet, cell, size, tint, style = 'solid', side = 1) {
      const n = Math.max(8, Math.round(size * detail)), key = light.from.join() + light.all.join();
      return cached(`art:${sheet}:${cell}:${n}:${tint}:${style}:${side}:${key}`, n, n, (c) => {
        const paint = paintwork(sheet, cell, n, tint), m = cut(`${sheet}_mask`, cell, n), f = cut(`${sheet}_normal`, cell, n), image = c.createImageData(n, n), d = image.data, body = channels(tint), solid = (k) => paint[k * 4 + 3];
        for (let k = 0; k < n * n; k++) {
          const at = k * 4, px = k % n;
          if (!solid(k)) {
            // A dark rim keeps small figures readable on any background.
            const edge = (px > 0 && solid(k - 1)) || (px < n - 1 && solid(k + 1)) || solid(k - n) || solid(k + n);
            if (edge) d.set(style === 'ghost' ? [...body, 255] : style === 'flash' ? [255, 255, 255, 90] : [9, 12, 22, 150], at);
            continue;
          }
          if (style === 'ghost') { d.set([...body, 26], at); continue; }
          if (style === 'flash') { d.set([255, 255, 255, 255], at); continue; }
          const nx = (f[at] / 127.5 - 1) * side, ny = f[at + 1] / 127.5 - 1, nz = f[at + 2] / 127.5 - 1, glows = m[at + 2] / 255;
          const key1 = Math.max(0, nx * light.from[0] + ny * light.from[1] + nz * light.from[2]), above = 0.82 + 0.18 * ny;
          for (let q = 0; q < 3; q++) d[at + q] = paint[at + q] * U.lerp(light.all[q] * above + light.key[q] * key1 * key1 * 1.15, 1, glows) + light.key[q] * key1 ** 4 * 26;
          d[at + 3] = 255;
        }
        c.putImageData(image, 0, 0);
      });
    }

    // Only the light that one lamp adds to a sprite. turn = where the lamp is, in sixteenths of a circle.
    function lamplit(sheet, cell, size, tint, side, turn, color) {
      const n = Math.max(8, Math.round(size * detail));
      return cached(`lit:${sheet}:${cell}:${n}:${tint}:${side}:${turn}:${color}`, n, n, (c) => {
        const paint = paintwork(sheet, cell, n, tint), f = cut(`${sheet}_normal`, cell, n), image = c.createImageData(n, n), d = image.data, tone = channels(color), a = turn * Math.PI / 8, lx = Math.cos(a) * 0.88 * side, ly = Math.sin(a) * 0.88;
        for (let at = 0; at < d.length; at += 4) {
          if (!paint[at + 3]) continue;
          const k = Math.max(0, (f[at] / 127.5 - 1) * lx + (f[at + 1] / 127.5 - 1) * ly + (f[at + 2] / 127.5 - 1) * 0.42);
          for (let q = 0; q < 3; q++) d[at + q] = (paint[at + q] + 24) * tone[q] / 255 * k * 1.5;
          d[at + 3] = 255;
        }
        c.putImageData(image, 0, 0);
      });
    }

    function stamp(ctx, sheet, index, x, y, cell, tint, style, o) {
      const side = o.face < 0 ? -1 : 1, tall = o.tall || 30;
      ctx.save();
      ctx.translate(x, y);
      if (o.alpha != null) ctx.globalAlpha *= o.alpha;
      if (o.lean) ctx.transform(1, 0, -o.lean, 1, 0, 0);
      if (o.rot) { ctx.translate(0, -tall / 2); ctx.rotate(o.rot); ctx.translate(0, tall / 2); }
      ctx.scale(side * (o.sx || 1), o.sy || 1);
      const put = (image) => blit(ctx, image, -cell / 2, -cell * (1 - FEET / CELL), cell, cell);
      put(sprite(sheet, index, cell, tint, style, side));
      if (style === 'solid' && lamps.length) {
        ctx.globalCompositeOperation = 'lighter';
        const alpha = ctx.globalAlpha;
        lamps.map((lamp) => { const dx = lamp.x - x, dy = y - tall / 2 - lamp.y; return { lamp, dx, dy, power: lamp.power * Math.max(0, 1 - Math.hypot(dx, dy) / lamp.reach) ** 1.4 }; })
          .filter((l) => l.power > 0.05).sort((a, b) => b.power - a.power).slice(0, 3)
          .forEach(({ lamp, dx, dy, power }) => { ctx.globalAlpha = alpha * Math.min(1, power); put(lamplit(sheet, index, cell, tint, side, ((Math.round(Math.atan2(dy, dx) / (Math.PI / 8)) % 16) + 16) % 16, lamp.color)); });
      }
      ctx.restore();
    }

    function figure(ctx, x, y, o) {
      const h = o.h || 24, brute = o.kind === 'brute', style = o.ghost ? 'ghost' : o.flash ? 'flash' : 'solid';
      const pose = o.legs === false ? 'torso' : o.air ? 'jump' : 'idle';
      const step = ((Math.round((o.run ?? 0) / (Math.PI / 4)) % 8) + 8) % 8;
      const cell = brute ? 0 : pose === 'idle' && o.run != null && !o.hurt ? step : FRAMES[pose === 'torso' ? pose : pose + (o.hurt ? 'Hurt' : '')];
      const size = (h / (brute ? 1.52 : 1.42)) * (CELL / METRE);
      stamp(ctx, brute ? 'brute' : 'robot', cell, x, y, size, o.color.slice(0, 7), style, { ...o, tall: h });
    }

    function thing(ctx, name, x, y, size, o) {
      const [cell, metres, usual] = PROP[name], h = size || usual, all = (h / metres) * (CELL / METRE);
      stamp(ctx, 'props', cell, x, y, all, (o.color || DEFAULT_TINT[name] || '#ffffff').slice(0, 7), 'solid', { ...o, tall: h });
    }

    // The sword lies along x in its cell: the handle 0.85 m left of the middle, the tip 1.72 m further.
    function sword(ctx, x, y, angle, length, color) {
      const size = (length / 1.72) * (CELL / METRE), here = light;
      light = PLAIN;
      const image = sprite('props', 10, size * 2, color === '#f8f6ea' ? '#e6edf2' : color.slice(0, 7));
      light = here;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.drawImage(image, -size * (0.5 - 0.85 / 2), -size * (1 - FEET / CELL - 0.6 / 2), size, size);
      ctx.restore();
    }

    // ---- the jointed robot ----
    // Pieces that turn freely, for demos where every joint matters. Each piece is lit after it has turned.
    // parts = [[name, x, y, angle, far]] from back to front, size = px per metre, cape = rows of [x, y, x, y] from the neck down.
    const PIECE = { head: [0, 0.47], chest: [1, 0.38], hips: [2, 0.32], arm: [3, 0.22], forearm: [4, 0.26], thigh: [5, 0.25], shin: [6, 0.3] };
    const easel = document.createElement('canvas').getContext('2d');
    function doll(ctx, parts, o) {
      const zoomed = o.zoomed || 1;
      if (detail !== zoomed) {
        const more = (list) => list.map((v) => v * detail);
        ctx.save(); ctx.scale(1 / detail, 1 / detail);
        doll(ctx, parts.map(([name, x, y, turn, far]) => [name, x * detail, y * detail, turn, far]), { ...o, size: o.size * detail, cape: o.cape && o.cape.map(more), zoomed: detail });
        ctx.restore();
        return;
      }
      const { size, color = C.info, face = 1, cape, ghost, alpha = 1 } = o, n = Math.min(CELL, Math.round(size * 2)), tint = color.slice(0, 7), body = channels(tint);
      const spots = [...parts.map((p) => [p[1], p[2]]), ...(cape || []).flatMap((r) => [[r[0], r[1]], [r[2], r[3]]])], edge = size * 0.5 + 3;
      const left = Math.floor(Math.min(...spots.map((p) => p[0])) - edge), top = Math.floor(Math.min(...spots.map((p) => p[1])) - edge);
      const w = Math.min(900, Math.ceil(Math.max(...spots.map((p) => p[0])) + edge) - left), h = Math.min(900, Math.ceil(Math.max(...spots.map((p) => p[1])) + edge) - top);
      const image = easel.createImageData(w, h), d = image.data, root = parts.find((p) => p[0] === 'chest') || parts[0];
      const near = lamps.map((l) => ({ ...l, x: l.x * zoomed, y: l.y * zoomed, reach: l.reach * zoomed })).map((lamp) => { const dx = lamp.x - root[1], dy = root[2] - lamp.y, far = Math.hypot(dx, dy) || 1; return { x: dx / far * 0.88, y: dy / far * 0.88, tone: channels(lamp.color), power: Math.min(1, lamp.power * Math.max(0, 1 - far / lamp.reach) ** 1.4) }; }).filter((l) => l.power > 0.05).sort((a, b) => b.power - a.power).slice(0, 3);
      // No lists or closures in here: this runs for every pixel of the robot in every frame.
      const [fx, fy, fz] = light.from, [ar, ag, ab] = light.all, [kr, kg, kb] = light.key, lampCount = near.length;
      const shade = (at, r, g, b, nx, ny, nz, glows) => {
        const k = Math.max(0, nx * fx + ny * fy + nz * fz), above = 0.82 + 0.18 * ny, k2 = k * k * 1.15, k4 = k * k * k * k * 26, dull = 1 - glows;
        let vr = r * ((ar * above + kr * k2) * dull + glows) + kr * k4, vg = g * ((ag * above + kg * k2) * dull + glows) + kg * k4, vb = b * ((ab * above + kb * k2) * dull + glows) + kb * k4;
        for (let n = 0; n < lampCount; n++) {
          const l = near[n], amount = (nx * l.x + ny * l.y + nz * 0.42) * 1.5 * l.power / 255;
          if (amount <= 0) continue;
          vr += (r + 24) * l.tone[0] * amount; vg += (g + 24) * l.tone[1] * amount; vb += (b + 24) * l.tone[2] * amount;
        }
        d[at] = vr; d[at + 1] = vg; d[at + 2] = vb; d[at + 3] = 255;
      };
      if (cape && !ghost) for (let k = 0; k + 1 < cape.length; k++) {
        const [ax, ay, bx, by] = cape[k], [cx, cy, ex, ey] = cape[k + 1];
        for (const tri of [[ax, ay, bx, by, ex, ey], [ax, ay, ex, ey, cx, cy]]) {
          const [x0, y0, x1, y1, x2, y2] = tri, area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
          if (Math.abs(area) < 0.5) continue;
          // Seen from inside, the cape shows its lining. A fold catches light where it turns up.
          const [r, g, b] = area * face > 0 ? [206, 38, 32] : [226, 196, 140], run = Math.hypot(cx - ax, cy - ay) || 1, nx = -(cy - ay) / run * 0.7, ny = Math.abs(cx - ax) / run * 0.7;
          for (let y = Math.max(top, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(top + h - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(left, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(left + w - 1, Math.max(x0, x1, x2)); x++) {
            const px = x + 0.5, py = y + 0.5, u = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area, v = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
            if (u >= -0.03 && v >= -0.03 && u + v <= 1.03) shade(((y - top) * w + x - left) * 4, r, g, b, nx, ny, 0.6, 0);
          }
        }
      }
      for (const [name, cx, cy, turn, far] of parts) {
        const [cell, reach] = PIECE[name], paint = paintwork('doll', cell, n, tint), glow = cut('doll_mask', cell, n), f = cut('doll_normal', cell, n);
        const c = Math.cos(turn), s = Math.sin(turn), r = reach * size + 1, zoom = n / size, dim = far ? 0.66 : 1, half = n / 2, down = n * 4 * 2;
        const y0 = Math.max(top, Math.floor(cy - r)), y1 = Math.min(top + h - 1, cy + r), x0 = Math.max(left, Math.floor(cx - r)), x1 = Math.min(left + w - 1, cx + r);
        for (let y = y0; y <= y1; y++) {
          const dy = y + 0.5 - cy, row = ((y - top) * w - left) * 4;
          for (let x = x0; x <= x1; x++) {
            const dx = x + 0.5 - cx, u = ((c * dx + s * dy) * face * zoom + half) | 0, v = ((c * dy - s * dx) * zoom + half) | 0;
            if (u < 2 || v < 2 || u >= n - 2 || v >= n - 2) continue;
            const from = (v * n + u) * 4, at = row + x * 4;
            if (!paint[from + 3]) continue;
            if (ghost) { d[at] = body[0]; d[at + 1] = body[1]; d[at + 2] = body[2]; d[at + 3] = 255; continue; }
            const rim = paint[from + 11] && paint[from - 5] && paint[from + down + 3] && paint[from - down + 3] ? dim : dim * 0.6, lx = (f[from] / 127.5 - 1) * face, ly = f[from + 1] / 127.5 - 1;
            shade(at, paint[from] * rim, paint[from + 1] * rim, paint[from + 2] * rim, c * lx + s * ly, c * ly - s * lx, f[from + 2] / 127.5 - 1, glow[from + 2] / 255);
          }
        }
      }
      if (!ghost) for (let at = 3; at < d.length; at += 4) if (!d[at]) {
        const px = (at >> 2) % w;
        if ((px > 0 && d[at - 4] === 255) || (px < w - 1 && d[at + 4] === 255) || d[at - w * 4] === 255 || d[at + w * 4] === 255) { d[at - 3] = 9; d[at - 2] = 12; d[at - 1] = 22; d[at] = 160; }
      }
      if (easel.canvas.width < w || easel.canvas.height < h) { easel.canvas.width = Math.max(w, easel.canvas.width); easel.canvas.height = Math.max(h, easel.canvas.height); }
      easel.putImageData(image, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha *= alpha;
      ctx.drawImage(easel.canvas, 0, 0, w, h, left, top, w, h);
      ctx.restore();
    }

    // ---- lamps ----
    // Every glow and torch of a demo is also a lamp: it lights the figures drawn after it, the wall behind it and the ground.
    const asked = new Map();
    function lamp(ctx, x, y, radius, color, alpha) {
      const tone = color.slice(0, 7), reach = radius * 2.1;
      lamps.push({ x, y, reach, color: tone, power: Math.min(1.5, alpha * 2.4) });
      if (!place || !place.still || radius < 18) return;
      const r = Math.ceil(radius / 14) * 24, gx = Math.round(x / 3) * 3, gy = Math.round(y / 3) * 3, key = `lamp:${place.key}:${gx - place.x}:${gy - place.y}:${r}:${tone}`;
      // A lamp that moves would need a new picture every frame, so only one that stays put lights the wall.
      if (asked.size > 400) asked.clear();
      const times = (asked.get(key) || 0) + 1;
      asked.set(key, times);
      if (times < 3) return;
      const image = cached(key, r * 2, r * 2, (c) => {
        const out = c.createImageData(r * 2, r * 2), d = out.data, t = channels(tone);
        for (const s of place.surfaces) {
          const paint = s.paint(), face = s.face();
          for (let py = 0; py < r * 2; py++) {
            const sy = gy - r + py - s.top;
            if (sy < 0 || sy >= s.h) continue;
            for (let px = 0; px < r * 2; px++) {
              const dx = r - px, dy = r - py, far = Math.hypot(dx, dy);
              if (far >= r) continue;
              const sx = ((Math.round(gx - r + px - s.left) % s.w) + s.w) % s.w, from = (sy * s.w + sx) * 4, at = (py * r * 2 + px) * 4;
              if (paint[from + 3] < 90) continue;
              const long = Math.hypot(far, 24), k = Math.max(0, (face[from] / 127.5 - 1) * dx - (face[from + 1] / 127.5 - 1) * dy + (face[from + 2] / 127.5 - 1) * 24) / long;
              const fall = (1 - far / r) ** 1.7, amount = fall * (0.32 + 0.68 * k) * 2.3;
              for (let q = 0; q < 3; q++) d[at + q] = (paint[from + q] + 10) * t[q] / 255 * amount;
              d[at + 3] = 255;
            }
          }
        }
        c.putImageData(out, 0, 0);
      });
      ctx.save();
      ctx.beginPath(); ctx.rect(place.x, place.y, place.width, place.height); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= Math.min(1, alpha * 1.7);
      blit(ctx, image, gx - r, gy - r, r * 2, r * 2);
      ctx.restore();
    }

    // ---- scenery ----
    const value = (x, y) => U.vnoise(x, y, 7) * 0.55 + U.vnoise(x * 2.1, y * 2.1, 8) * 0.3 + U.vnoise(x * 4.3, y * 4.3, 9) * 0.15;
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

    function paintSky(c, w, h, horizon, seed, it, sun) {
      const image = c.createImageData(w, h), d = image.data, { sky, cloud: tone, halo, stars = 0 } = it, kind = sun && sun[4];
      const mx = sun ? w * sun[1] : 0, my = sun ? horizon * sun[2] : 0, r = sun ? U.clamp(horizon * sun[3], 9 * detail, (kind === 'planet' ? 44 : 26) * detail) : 0, face = sun && channels(sun[0]);
      // Clouds are soft, so one value for every 4 x 2 pixels is enough.
      const cw = Math.ceil(w / 4), veils = new Float32Array(cw * Math.ceil(h / 2)).map((_, k) => value((k % cw) * 4 / (90 * detail) + seed * 3, Math.floor(k / cw) * 2 / (26 * detail) + seed));
      for (let y = 0, at = 0; y < h; y++) for (let x = 0; x < w; x++, at += 4) {
        const dither = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16, u = U.clamp(y / horizon, 0, 1), step = Math.floor(u * 26 + dither) / 26, i = Math.min(2, Math.floor(step * 3)), f = Math.min(1, step * 3 - i);
        const dx = x - mx, dy = y - my, far = Math.hypot(dx, dy), near = sun && far < horizon ? Math.exp(-Math.max(0, far - r) / (horizon * 0.22)) : 0;
        const cloud = Math.floor(U.clamp((veils[(y >> 1) * cw + (x >> 2)] - 0.5) * 5, 0, 1) * 5 + dither) / 5 * (1 - u * 0.5);
        for (let q = 0; q < 3; q++) d[at + q] = U.lerp(U.lerp(sky[i][q], sky[i + 1][q], f) + halo[q] * near * 0.5, tone[q] + halo[q] * near * 0.6, cloud * 0.5);
        if (stars && U.hash(x, y, seed) > 1 - stars / detail ** 1.5 && u < 0.85 && cloud < 0.3) { const s = 110 + 145 * U.hash(x, y, seed + 1); d[at] = s * 0.86; d[at + 1] = s * 0.93; d[at + 2] = s; }
        if (sun && far < r) {
          let s = Math.hypot(dx + r * 0.22, dy + r * 0.2) > r * 0.98 ? 0.92 : 1;
          if (kind === 'moon' && (Math.hypot(dx + r * 0.3, dy + r * 0.18) < r * 0.27 || Math.hypot(dx - r * 0.3, dy - r * 0.35) < r * 0.19 || Math.hypot(dx - r * 0.22, dy + r * 0.48) < r * 0.13)) s = 0.87;
          if (kind === 'planet') s = (0.8 + 0.4 * value(dx / (26 * detail) + 9, dy / (7 * detail) + dx * 0.01)) * U.clamp(1.15 - Math.hypot(dx - r * 0.45, dy + r * 0.35) / (r * 1.5) * 0.95 + dither * 0.1, 0.16, 1.05);
          for (let q = 0; q < 3; q++) d[at + q] = face[q] * s;
        }
        d[at + 3] = 255;
      }
      c.putImageData(image, 0, 0);
    }

    function strip(name, w, h, mist, top, low) {
      return cached(`strip:${name}:${w}:${h}`, w, h, (c) => {
        shrink(c, name, 0, 0, 1280, 420, w, h);
        c.globalCompositeOperation = 'source-atop';
        const air = c.createLinearGradient(0, 0, 0, h), hex = (a) => mist + Math.round(a * 255).toString(16).padStart(2, '0');
        air.addColorStop(0.3, hex(top));
        air.addColorStop(1, hex(low));
        c.fillStyle = air;
        c.fillRect(0, 0, w, h);
      });
    }

    // One layer of a place as a picture, for demos that move the layers themselves. k = 0 is the farthest.
    const picture = (place, k, w) => {
      const [name, , mist, top, low] = scenes[place].layers[k];
      return has(place) ? strip(name, w * detail, Math.round(w * detail * 420 / 1280), mist, top, low) : document.createElement('canvas');
    };

    const places = new Map();
    function scene(ctx, x, y, width, height, o) {
      enter(o.name);
      const ready = has(o.name), it = scenes[o.name], w = Math.ceil(width), h = Math.ceil(height), line = Math.round(o.line);
      // Smaller views get smaller scenery, in a few sizes so that it stays crisp.
      const scale = it.fill ? Math.max(0.55, Math.ceil(line / 21) / 10) : line >= 220 ? 1 : line >= 140 ? 0.75 : line >= 90 ? 0.55 : 0.4;
      const wide = Math.round(STRIP * scale), tall = Math.round(210 * scale);
      // In a small view the figures are small too, so more air behind them keeps them readable.
      const haze = scale < 0.6 ? 0.2 : scale < 0.8 ? 0.1 : 0;
      const sky = cached(`artsky:${w}:${h}:${line}:${o.seed}:${o.sun}:${o.name}`, w * detail, h * detail, (c) => paintSky(c, w * detail, h * detail, Math.max(line, 20) * detail, o.seed, it, o.sun && it.sun));
      const surfaces = [], spot = `${o.name}:${x}:${y}:${w}:${h}:${line}:${o.seed}`, moved = places.get(spot) !== o.camera;
      places.set(spot, o.camera);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      blit(ctx, sky, x, y, w, h);
      if (o.layers && ready) for (const [name, speed, mist, top, low] of it.layers) {
        const image = strip(name, wide * detail, tall * detail, mist, Math.min(1, top + haze), Math.min(1, low + haze));
        const offset = Math.round((((o.camera * (o.parallax ? speed : 1) + U.hash(o.seed, 5) * wide) % wide) + wide) % wide);
        for (let left = -offset; left < width; left += wide) blit(ctx, image, x + left, y + line - tall, wide, tall);
        if (sheets[`${name}_normal`]) surfaces.push({ left: x - offset, top: Math.round(y + line - tall), w: wide, h: tall, paint: () => read(`strip:${name}:${wide}`, wide, tall, (c) => c.drawImage(image, 0, 0, wide, tall)), face: () => read(`face:${name}:${wide}`, wide, tall, (c) => shrink(c, `${name}_normal`, 0, 0, 1280, 420, wide, tall)) });
        if (name === 'castle0') moonbeams(ctx, x - offset, y + line, wide, tall, width + offset);
        if (name === it.layers.at(-1)[0]) for (let left = -offset; left < width; left += wide) for (const [u, v, radius, color, power] of it.lamps) glow(ctx, x + left + wide * u, y + line - tall * (1 - v), radius * scale, color, power);
      }
      // Below the horizon there is earth, even when a demo draws its own floor.
      if (!o.ground && height > o.line) { ctx.fillStyle = it.earth; ctx.fillRect(x, y + line, width, height - line); }
      if (o.ground) {
        const offset = Math.round(((o.camera % STRIP) + STRIP) % STRIP);
        for (let left = -offset; left < width; left += STRIP) ground(ctx, x + left, y + line, STRIP, height - line, true);
        if (ready) surfaces.push({ left: x - offset, top: Math.round(y + line) - 8, w: STRIP, h: 80, paint: () => read(`strip:${it.ground}`, STRIP, 80, (c) => shrink(c, it.ground, 0, 0, 1280, 160, STRIP, 80)), face: () => read(`face:${it.ground}`, STRIP, 80, (c) => shrink(c, `${it.ground}_normal`, 0, 0, 1280, 160, STRIP, 80)) });
      }
      ctx.restore();
      place = { x, y, width, height, surfaces, still: !moved, key: `${spot}:${Math.round(o.camera)}` };
    }

    // Moonlight falls through the tall windows and lands on the floor.
    function moonbeams(ctx, x, floor, wide, tall, width) {
      const image = cached(`beams:${wide}:${tall}`, wide, tall + 8, (c) => {
        for (const w of [0.125, 0.375, 0.625, 0.875]) for (const shift of [0, wide, -wide]) {
          const cx = w * wide + shift, half = wide * 0.037, top = tall * 0.26, sill = tall * 0.75, lean = -wide * 0.13;
          const shine = c.createLinearGradient(cx, top, cx + lean, tall);
          shine.addColorStop(0, '#9cc4ff26'); shine.addColorStop(0.55, '#8ab4ff1b'); shine.addColorStop(1, '#8ab4ff0a');
          c.fillStyle = shine;
          for (const grow of [1, 0.72]) { c.beginPath(); c.moveTo(cx - half * grow, top); c.lineTo(cx + half * grow, top); c.lineTo(cx + half * grow, sill * 0.96); c.lineTo(cx + lean + half * 1.5 * grow, tall); c.lineTo(cx + lean - half * 1.5 * grow, tall); c.fill(); }
          c.fillStyle = '#a9ccff40'; c.fillRect(cx + lean - half * 1.4, tall, half * 2.8, 5);
        }
      });
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let left = 0; left < width; left += wide) blit(ctx, image, x + left, floor - tall, wide, tall + 8);
      ctx.restore();
    }

    // Terrain with its walking line at y. Grass stands a little above it.
    function ground(ctx, x, y, width, depth, open) {
      const name = Object.keys(scenes).find((key) => THEMES[key] === theme);
      if (!has(name)) {
        ctx.fillStyle = scenes[name].earth;
        ctx.fillRect(x, y, width, depth);
        return;
      }
      const over = 8, w = Math.round(width), d = Math.max(4, Math.round(depth)), sheet = scenes[name].ground, from = open ? 0 : Math.floor(U.hash(w, 3) * STRIP);
      const image = cached(`artground:${name}:${w}:${d}:${open}`, w * detail, (d + over) * detail, (c) => {
        c.scale(detail, detail);
        c.imageSmoothingQuality = 'high';
        c.fillStyle = scenes[name].earth;
        c.fillRect(0, over + 4, w, d - 4);
        for (let left = -from; left < w; left += STRIP) c.drawImage(sheets[sheet], 0, 0, 1280, Math.min(160, (d + over) * 2), left, 0, STRIP, Math.min(80, d + over));
        const dark = c.createLinearGradient(0, over + 6, 0, over + 70);
        dark.addColorStop(0, `${scenes[name].earth}00`); dark.addColorStop(1, `${scenes[name].earth}cc`);
        c.fillStyle = dark;
        c.fillRect(0, over + 6, w, d);
        if (!open) { c.fillStyle = '#0a0c1699'; c.fillRect(0, over + 3, 1, d); c.fillRect(w - 1, over + 3, 1, d); c.fillRect(0, over + d - 1, w, 1); }
      });
      blit(ctx, image, x, y - over, w, d + over);
    }
    return { scenes, has, keep, wait, settled, first, later, until, quiet, inParts, patient: () => Boolean(missing), everything, enter, lamp, world: scene, scenery: picture, ground, hero: figure, prop: thing, sharpen: (n) => { detail = n; }, doll, blade: sword };
  })();

  function cached(key, width, height, paint) {
    let canvas = cache.get(key);
    if (canvas) return canvas;
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    paint(canvas.getContext('2d'), canvas.width, canvas.height);
    cache.set(key, canvas);
    return canvas;
  }

  function blit(ctx, image, x, y, width, height) {
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, x, y, width, height);
    ctx.imageSmoothingEnabled = smooth;
  }

  const channels = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  function mix(from, to, amount) {
    const target = channels(to);
    return `#${channels(from).map((value, k) => Math.round(U.lerp(value, target[k], amount)).toString(16).padStart(2, '0')).join('')}`;
  }

  // ---- scenery ----
  const ramp = (colors, position) => {
    const at = U.clamp(position, 0, 1) * (colors.length - 1), index = Math.min(Math.floor(at), colors.length - 2);
    return mix(colors[index], colors[index + 1], at - index);
  };

  // Vertical gradient in a few flat steps.
  function bands(ctx, width, height, horizon, colors, steps = SKY_STEPS) {
    for (let k = 0; k < steps; k++) {
      const top = Math.round((k / steps) * horizon);
      ctx.fillStyle = ramp(colors, k / (steps - 1));
      ctx.fillRect(0, top, width, height - top);
    }
  }

  function disc(ctx, cx, cy, radius, color, shade) {
    for (let y = -radius; y <= radius; y++) {
      const half = Math.round(Math.sqrt(radius ** 2 - y ** 2));
      ctx.fillStyle = color;
      ctx.fillRect(cx - half, cy + y, half * 2, 1);
      if (!shade) continue;
      ctx.fillStyle = shade;
      const lit = Math.round(Math.sqrt(Math.max(0, radius ** 2 - (y + radius * 0.35) ** 2)) - radius * 0.35);
      ctx.fillRect(cx + Math.max(-half, lit), cy + y, half - Math.max(-half, lit), 1);
    }
  }

  // Fills a rect with a place. line = height of the horizon inside the rect, camera = scroll in px,
  // ground = also draw terrain from the line down, sun = draw the sun, moon or planet of the place.
  function world(ctx, x, y, width, height, options = {}) {
    const { theme: name = 'night', line = height * 0.75, camera = 0, seed = 1, parallax = true, ground = false, sun = true, layers = true } = options;
    theme = THEMES[name];
    art.world(ctx, x, y, width, height, { name, line, camera, seed, parallax, ground, sun, layers });
  }

  // Solid terrain with a lit top edge, in the place of the last world drawn.
  // open = no darkened ends, for terrain that continues past the view.
  const platform = (ctx, x, y, width, depth = 26, { open = false } = {}) => art.ground(ctx, x, y, width, depth, open);

  // Dark drop between two platforms.
  function pit(ctx, x, y, width, depth) {
    const shade = theme.ground[4], w = Math.round(width / PIXEL), d = Math.round(depth / PIXEL);
    const image = cached(`pit:${shade}:${w}:${d}`, w, d, (c) => bands(c, w, d, d, [mix(shade, theme.sky[0], 0.5), mix(shade, C.bg, 0.5), C.bg]));
    blit(ctx, image, x, y, width, depth);
  }

  // Character with its feet at (x, y). The role color tints the robot's body and eyes, or the whole brute.
  // o = { h, sx, sy, color, face, lean, run: phase, air, ghost, flash, hurt, alpha, legs, kind: 'robot' | 'brute' }
  function hero(ctx, x, y, o = {}) {
    const { color = C.info, face = 1, kind = 'robot', hurt = false } = o;
    if (art.has(kind)) art.hero(ctx, x, y, { ...o, color, face, kind, hurt });
  }

  // Prop standing on (x, y). size = height in px.
  function prop(ctx, name, x, y, size, o = {}) {
    if (!art.has('props')) return;
    if (name === 'sword') art.blade(ctx, x - size * 0.4, y - size * 0.1, -Math.PI / 4, size * 1.2, o.color || '#f8f6ea');
    else art.prop(ctx, name, x, y, size, o);
  }

  function shadow(ctx, x, groundY, altitude = 0, width = 18) {
    const size = U.clamp(1 - altitude / 140, 0.25, 1), half = width * 0.6 * size;
    ctx.fillStyle = `rgba(8, 14, 16, ${0.42 * size})`;
    ctx.fillRect(x - half, groundY, half * 2, PIXEL);
    ctx.fillRect(x - half * 0.7, groundY + PIXEL, half * 1.4, PIXEL);
  }

  // Line of square pixels: blades, ropes, beams.
  function pixelLine(ctx, x0, y0, x1, y1, color, size = PIXEL) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / size));
    ctx.fillStyle = color;
    for (let k = 0; k <= steps; k++) ctx.fillRect(Math.round(U.lerp(x0, x1, k / steps) / size) * size - size / 2, Math.round(U.lerp(y0, y1, k / steps) / size) * size - size / 2, size, size);
  }

  const blade = (ctx, x, y, angle, length, { color = '#f8f6ea' } = {}) => { if (art.has('props')) art.blade(ctx, x, y, angle, length, color); };

  // Soft light pool.
  function glow(ctx, x, y, radius, color = C.accent, alpha = 0.35) {
    art.lamp(ctx, x, y, radius, color, alpha);
    const r = Math.max(2, Math.round(radius / PIXEL));
    const image = cached(`glow:${r}:${color}`, r * 2, r * 2, (c) => {
      const light = c.createRadialGradient(r, r, 0, r, r, r);
      light.addColorStop(0, `${color}cc`);
      light.addColorStop(0.4, `${color}55`);
      light.addColorStop(1, `${color}00`);
      c.fillStyle = light;
      c.fillRect(0, 0, r * 2, r * 2);
    });
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function torch(ctx, x, y, time, size = 1) {
    glow(ctx, x, y - 18 * size, (46 + Math.sin(time * 9) * 3) * size, '#ffa24a', 0.5);
    ctx.fillStyle = '#4d3226';
    ctx.fillRect(x - 2 * size, y - 14 * size, 4 * size, 14 * size);
    for (const [color, width, height] of [['#e0562f', 10, 14], ['#ff9d42', 7, 10], ['#ffe9a8', 3, 5]]) {
      ctx.fillStyle = color;
      for (let row = 0; row < height; row += 2) {
        const sway = Math.round(Math.sin(time * 11 + row * 0.7) * (row / height) * 2) * size;
        const half = (width / 2) * (1 - (row / height) ** 1.6);
        ctx.fillRect(x + sway - half * size, y - (16 + row) * size, half * 2 * size, 2 * size);
      }
    }
  }

  function burst(ctx, x, y, radius, color = '#ffffff', points = 8, rotation = 0) {
    for (let k = 0; k < points; k++) {
      const angle = rotation + (k / points) * Math.PI * 2, reach = radius * (k % 2 ? 0.65 : 1);
      pixelLine(ctx, x + Math.cos(angle) * radius * 0.35, y + Math.sin(angle) * radius * 0.35, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, color, 3);
    }
  }

  const fx = {
    ...U.fx,
    draw(ctx, list) {
      for (const p of list) {
        const size = Math.max(PIXEL, Math.round(p.r * 1.6 * (0.5 + (0.5 * p.life) / p.max) / PIXEL) * PIXEL);
        ctx.globalAlpha = p.life / p.max > 0.35 ? 1 : 0.6;
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x / PIXEL) * PIXEL - size / 2, Math.round(p.y / PIXEL) * PIXEL - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    },
  };

  const panel = (ctx, x, y, width, height) => U.shape(ctx, x, y, width, height, C.bg, C.line);

  function keycap(ctx, x, y, label, on, width = 22) {
    ctx.fillStyle = on ? mix(C.accent, C.bg, 0.45) : C.bg;
    ctx.fillRect(x, y + 3, width, 18);
    U.shape(ctx, x, y + (on ? 2 : 0), width, 18, on ? C.accent : C.bg2, C.line);
    U.text(ctx, label, x + width / 2, y + (on ? 15 : 13), on ? C.bg : C.ink, 11, 'center');
  }

  function planet(ctx, x, y, radius, color) {
    const r = Math.round(radius / PIXEL);
    blit(ctx, cached(`planet:${r}:${color}`, r * 2 + 1, r * 2 + 1, (c) => disc(c, r, r, r, color, mix(color, C.bg, 0.5))), x - r * PIXEL, y - r * PIXEL, (r * 2 + 1) * PIXEL, (r * 2 + 1) * PIXEL);
  }

  // Brick wall, any width.
  function wall(ctx, x, y, width, height, color = '#9a93a6') {
    const w = Math.max(1, Math.round(width / PIXEL)), h = Math.round(height / PIXEL);
    blit(ctx, cached(`wall:${w}:${h}:${color}`, w, h, (c) => {
      const mortar = mix(color, C.bg, 0.42);
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        const course = Math.floor(py / 5), seam = py % 5 === 4 || (px + (course % 2) * 5) % 10 === 9;
        c.fillStyle = seam ? mortar : mix(color, C.bg, U.hash(Math.floor((px + (course % 2) * 5) / 10), course, 3) * 0.12);
        c.fillRect(px, py, 1, 1);
      }
      c.fillStyle = mix(color, '#ffffff', 0.35);
      c.fillRect(0, 0, w, 1);
    }), x, y, width, h * PIXEL);
  }

  // Flat-bottomed cloud, width in px.
  function cloud(ctx, x, y, width, color, seed = 1) {
    const w = Math.round(width / PIXEL), h = Math.round(w * 0.34);
    blit(ctx, cached(`cloud:${w}:${color}:${seed}`, w, h, (c) => {
      const puffs = Array.from({ length: 5 }, (_, k) => ({ x: w * (0.18 + k * 0.16), r: h * (0.42 + U.hash(k, seed) * 0.5) * (1 - Math.abs(k - 2) * 0.16) }));
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        const inside = puffs.some((puff) => Math.hypot(px - puff.x, (py - h) * 1.1) < puff.r);
        if (!inside) continue;
        c.fillStyle = py / h > 0.72 ? mix(color, '#10172a', 0.22) : color;
        c.fillRect(px, py, 1, 1);
      }
    }), x, y, w * PIXEL, h * PIXEL);
  }

  // Dotted trail of square pixels.
  function trail(ctx, points, color, step = 1) {
    ctx.fillStyle = color;
    points.forEach(([x, y], k) => { if (k % step === 0) ctx.fillRect(Math.round(x / PIXEL) * PIXEL - PIXEL, Math.round(y / PIXEL) * PIXEL - PIXEL, PIXEL * 2, PIXEL * 2); });
  }

  // ---- top-down maps ----
  const FLOORS = { grass: ['#4f7f4a', '#5c8f52', '#6f9f58'], sand: ['#c99f63', '#d9b377', '#e8c88f'], stone: ['#39414a', '#424b54', '#4e5862'], snow: ['#b7d3da', '#cfe3e6', '#e6f2f1'], dirt: ['#5b4238', '#674b3e', '#765646'] };
  function field(ctx, x, y, width, height, { kind = 'grass', seed = 1 } = {}) {
    const w = Math.ceil(width / PIXEL), h = Math.ceil(height / PIXEL), [dark, base, light] = FLOORS[kind];
    blit(ctx, cached(`field:${kind}:${w}:${h}:${seed}`, w, h, (c) => {
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        c.fillStyle = U.vnoise(px / 46, py / 30, seed) > 0.62 ? mix(base, light, 0.45) : base;
        c.fillRect(px, py, 1, 1);
      }
      c.fillStyle = mix(base, dark, 0.6);
      for (let k = 0; k < (w * h) / 900; k++) {
        const px = Math.floor(U.hash(k, 1, seed) * w), py = Math.floor(U.hash(k, 2, seed) * h);
        if (kind === 'grass') { c.fillRect(px, py, 1, 2); c.fillRect(px + 2, py, 1, 2); c.fillRect(px + 1, py + 1, 1, 1); } else c.fillRect(px, py, 2, 1);
      }
    }), x, y, w * PIXEL, h * PIXEL);
  }

  // Terrain map from a height function returning 0..1. Returns a canvas of width x height texels.
  const BIOMES = [[0.3, '#1d4e66'], [0.4, '#2f7585'], [0.45, '#e2cd94'], [0.56, '#8fae5a'], [0.66, '#5a8a4f'], [0.76, '#7b8586'], [1, '#f2f5ee']].map(([top, color]) => [top, channels(color)]);
  function biomes(canvas, width, height, sample) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(width, height);
    for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
      const value = sample(x, y);
      image.data.set((BIOMES.find(([top]) => value < top) || BIOMES[BIOMES.length - 1])[1], at);
      image.data[at + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  // Curve through points drawn with square pixels.
  function curve(ctx, points, color, size = 3) {
    for (let k = 1; k < points.length; k++) pixelLine(ctx, ...points[k - 1], ...points[k], color, size);
  }

  // Filled chart area made of columns. color = one color or (index) => color.
  function area(ctx, points, base, color, { alpha = 0.3, step = 4, edge = 3 } = {}) {
    const pick = typeof color === 'function' ? color : () => color;
    let k = 0;
    if (points.length < 2) return;
    for (let x = Math.ceil(points[0][0] / step) * step; x <= points[points.length - 1][0]; x += step) {
      while (k < points.length - 2 && points[k + 1][0] < x) k++;
      const [x0, y0] = points[k], [x1, y1] = points[k + 1];
      const y = Math.round(U.lerp(y0, y1, U.clamp((x - x0) / Math.max(1e-6, x1 - x0), 0, 1)) / PIXEL) * PIXEL;
      ctx.fillStyle = pick(k);
      ctx.globalAlpha = alpha;
      ctx.fillRect(x, y, step - 1, Math.max(0, base - y));
      ctx.globalAlpha = 1;
      ctx.fillRect(x, y, step, edge);
    }
  }

  // Arrow pointer with its tip at (x, y).
  const POINTER = ['k.........', 'kk........', 'kwk.......', 'kwwk......', 'kwwwk.....', 'kwwwwk....', 'kwwwwwk...', 'kwwwwwwk..', 'kwwwkkkkk.', 'kwkwwk....', 'kk.kwwk...', 'k...kk....'];
  const pointer = (ctx, x, y) => blit(ctx, cached('pointer', 10, 12, (c) => POINTER.forEach((row, py) => [...row].forEach((key, px) => { if (key !== '.') { c.fillStyle = key === 'w' ? '#f8f6ea' : '#1b2226'; c.fillRect(px, py, 1, 1); } }))), x, y, 20, 24);

  // Flat backdrop for diagrams.
  function clear(ctx, height, color = C.bg) {
    art.enter('');
    theme = THEMES.night;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, U.W, height);
  }

  Object.assign(U, { world, platform, pit, hero, prop, shadow, pixelLine, blade, glow, torch, burst, fx, clear, mix, panel, keycap, trail, planet, cloud, wall, field, biomes, blit, curve, area, pointer, themes: THEMES, scenery: art.scenery });
  U.doll = (ctx, parts, o) => { if (art.has('doll')) art.doll(ctx, parts, o); };
  window.Demo.art = art;
  U.ground = (ctx, x, y, width, depth = 8) => platform(ctx, x, y, width, depth);
})();
