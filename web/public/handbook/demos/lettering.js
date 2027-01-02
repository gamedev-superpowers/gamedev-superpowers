// Typefaces and text helpers for the demos about type and interfaces.
// needs: artkit
// Faces.use('Cinzel') at the top of a demo file starts the download, and the first picture waits for it.
(() => {
  const { U } = ArtKit;
  // File in ../fonts/, next to its license, and the weights it holds. Latin letters only.
  const FILES = {
    Alegreya: ['alegreya', '400 700'], 'EB Garamond': ['eb-garamond', '400 700'], 'Work Sans': ['work-sans', '400 700'],
    Cinzel: ['cinzel', '700'], Anton: ['anton', '400'], Fredoka: ['fredoka', '600'], 'Chakra Petch': ['chakra-petch', '600'],
  };
  const FOLDER = new URL('../fonts/', document.currentScript?.src || location.href).href;
  const asked = new Set();
  function use(...names) {
    for (const name of names) {
      if (asked.has(name)) continue;
      asked.add(name);
      const [file, weight] = FILES[name], face = new FontFace(name, `url("${FOLDER}${file}.woff2")`, { weight });
      document.fonts.add(face);
      Demo.art.wait(`face:${name}`, face.load().catch((error) => console.error('typeface', name, error)));
    }
  }
  const SANS = Demo.U.SANS, PIXEL = Demo.U.MONO;
  const spaced = (c, px) => { if ('letterSpacing' in c) c.letterSpacing = `${px}px`; };
  // Writes one line and returns its width. `track` is extra space between letters, in pixels.
  function put(c, text, x, y, font, color, align = 'left', track = 0) {
    c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; spaced(c, track);
    c.fillText(text, x, y);
    const width = c.measureText(text).width; spaced(c, 0);
    return width;
  }
  function wrap(c, text, width, font) {
    c.font = font;
    const lines = []; let line = '';
    for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && c.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }
    return [...lines, line];
  }
  const box = (c, x, y, w, h, r, fill, stroke, lw = 1.5) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
  // A painted background is made once for each size of the canvas: still(store, 'name', w, h, c, paint) draws it at 0, 0.
  function still(store, key, w, h, c, paint) {
    const m = c.getTransform(), scale = Math.hypot(m.a, m.b) || 1, name = `${key}@${scale.toFixed(3)}`;
    if (!store[name]) { const s = U.surface(w * scale, h * scale), q = s.getContext('2d'); q.scale(scale, scale); paint(q); store[name] = s; }
    c.drawImage(store[name], 0, 0, w, h);
  }
  // A canvas shadow is measured in device pixels, so it needs the scale of the canvas.
  const cast = (c, color, blur, dy, dx = 0) => { const k = c.getTransform().a; c.shadowColor = color; c.shadowBlur = blur * k; c.shadowOffsetX = dx * k; c.shadowOffsetY = dy * k; };
  const pick = (k, label, options, v = options[0]) => ({ k, label, type: 'select', options, v });
  const slide = (k, label, v, min, max, step, unit = '') => ({ k, label, min, max, step, v, unit });
  const flag = (k, label, v = false) => ({ k, label, type: 'bool', v });
  window.Faces = { use, put, wrap, box, still, cast, pick, slide, flag, SANS, PIXEL };
})();
