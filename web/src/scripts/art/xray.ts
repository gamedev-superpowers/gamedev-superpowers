// X-ray: six ways to look at a picture of your own. The file is read and drawn in the browser and goes nowhere.
import { fill, words } from '../words';
import { make } from './canvas';

/** A wider picture shows nothing more here, and every pixel is counted several times. */
const WIDEST = 960;
/** About the width of a game in a list of a store, in CSS pixels. */
const SMALL = 120;

const sheet = (width: number, height: number) => make('canvas', { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
const pen = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })!;

/** Halves the picture until it is nearly small enough. One big jump would skip most of its pixels. */
function shrink(from: HTMLCanvasElement, width: number): HTMLCanvasElement {
  let now = from;
  while (now.width > width) {
    const next = sheet(Math.max(width, now.width / 2), now.height * Math.max(width / now.width, 0.5));
    const c = pen(next);
    c.imageSmoothingQuality = 'high';
    c.drawImage(now, 0, 0, next.width, next.height);
    now = next;
  }
  return now;
}

// The light of a pixel: its channels are decoded first, because 128 is far less than half as bright as 255.
const LINEAR = Float32Array.from({ length: 256 }, (_, v) => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
const light = (d: Uint8ClampedArray, i: number) => 0.2126 * LINEAR[d[i]] + 0.7152 * LINEAR[d[i + 1]] + 0.0722 * LINEAR[d[i + 2]];
const encode = (y: number) => 255 * (y <= 0.0031308 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055);
/** CIE lightness, from 0 to 100: equal steps look equal. */
const lightness = (y: number) => (y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);

function recolor(from: HTMLCanvasElement, tone: (y: number) => number) {
  const out = sheet(from.width, from.height);
  const image = pen(from).getImageData(0, 0, from.width, from.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = tone(light(d, i));
  pen(out).putImageData(image, 0, 0);
  return out;
}

/** Three box blurs of the small picture come close to a Gaussian, and Safari has no blur for a canvas. */
function squint(from: HTMLCanvasElement) {
  const small = shrink(from, 200);
  const { width: w, height: h } = small;
  const image = pen(small).getImageData(0, 0, w, h);
  const d = image.data;
  const r = 3;
  const line = new Float32Array(Math.max(w, h));
  const blur = (start: number, step: number, count: number) => {
    for (let k = 0; k < count; k++) {
      let sum = 0;
      for (let j = -r; j <= r; j++) sum += d[start + Math.min(count - 1, Math.max(0, k + j)) * step];
      line[k] = sum / (2 * r + 1);
    }
    for (let k = 0; k < count; k++) d[start + k * step] = line[k];
  };
  for (let pass = 0; pass < 3; pass++) {
    for (let channel = 0; channel < 3; channel++) {
      for (let y = 0; y < h; y++) blur(y * w * 4 + channel, 4, w);
      for (let x = 0; x < w; x++) blur(x * 4 + channel, w * 4, h);
    }
  }
  pen(small).putImageData(image, 0, 0);
  const out = sheet(from.width, from.height);
  const c = pen(out);
  c.imageSmoothingQuality = 'high';
  c.drawImage(small, 0, 0, out.width, out.height);
  return out;
}

/** Dark where the lightness changes fast (Sobel), on white. */
function edges(from: HTMLCanvasElement) {
  const small = shrink(from, 640);
  const { width: w, height: h } = small;
  const c = pen(small);
  const image = c.getImageData(0, 0, w, h);
  const d = image.data;
  const tone = Float32Array.from({ length: w * h }, (_, i) => lightness(light(d, i * 4)));
  const at = (x: number, y: number) => tone[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const across = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
      const along = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      const i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = 255 - Math.min(235, Math.hypot(across, along) * 1.6);
    }
  }
  c.putImageData(image, 0, 0);
  return small;
}

function mirror(from: HTMLCanvasElement) {
  const out = sheet(from.width, from.height);
  const c = pen(out);
  c.translate(out.width, 0);
  c.scale(-1, 1);
  c.drawImage(from, 0, 0);
  return out;
}

const VIEWS: Record<string, (picture: HTMLCanvasElement) => HTMLCanvasElement> = {
  squint,
  gray: (picture) => recolor(picture, encode),
  values: (picture) => recolor(picture, (y) => [26, 128, 232][Math.min(2, Math.floor((lightness(y) / 100) * 3))]),
  edges,
  small: (picture) => shrink(picture, SMALL * Math.min(3, devicePixelRatio)),
  mirror,
};

export function mountXray(root: HTMLElement) {
  const own = root.querySelector<HTMLCanvasElement>('[data-x-own]')!;
  const drop = root.querySelector<HTMLElement>('[data-x-drop]')!;
  const input = root.querySelector<HTMLInputElement>('[data-x-file]')!;
  const status = root.querySelector<HTMLElement>('[data-x-status]')!;
  const text = words.art;
  let asked = 0;

  const put = (from: HTMLCanvasElement, to: HTMLCanvasElement) => {
    to.width = from.width;
    to.height = from.height;
    pen(to).drawImage(from, 0, 0);
  };

  const show = async (file: Blob, message: string) => {
    const mine = ++asked;
    let picture: ImageBitmap;
    try {
      picture = await createImageBitmap(file);
    } catch {
      status.textContent = text.xrayFailed;
      return;
    }
    if (mine !== asked) return;
    const full = sheet(picture.width, picture.height);
    const c = pen(full);
    // Transparent parts would turn black.
    c.fillStyle = 'white';
    c.fillRect(0, 0, full.width, full.height);
    c.drawImage(picture, 0, 0);
    picture.close();
    const base = shrink(full, WIDEST);
    put(base, own);
    root.style.setProperty('--ar', String(base.width / base.height));
    status.textContent = message;
    for (const canvas of root.querySelectorAll<HTMLCanvasElement>('[data-x-view]')) {
      put(VIEWS[canvas.dataset.xView!](base), canvas);
    }
  };
  const take = (file: File | null | undefined) => {
    if (file) void show(file, fill(text.xrayShows, { name: file.name }));
  };

  input.addEventListener('change', () => take(input.files?.[0]));
  addEventListener('paste', (event) => take(event.clipboardData?.files[0]));
  // A picture dropped next to the field would otherwise replace the page.
  addEventListener('dragover', (event) => {
    event.preventDefault();
    drop.classList.add('over');
  });
  addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) drop.classList.remove('over');
  });
  addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('over');
    take(event.dataTransfer?.files[0]);
  });

  void fetch(root.dataset.sample!)
    .then((answer) => answer.blob())
    .then((blob) => {
      if (!asked) return show(blob, status.textContent!);
    });
}
