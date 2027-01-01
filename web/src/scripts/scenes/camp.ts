// The campfire where everyone who built the site sits, with a free seat for the next person. Every pixel is three
// pixels of the screen. The canvas is only drawn to and copied, because reading it back would stop the graphics card.

const PIXEL = 3;
const FRAME_MS = 40;
const FAR_TREES = ['camp-night0', 'camp-night1', 'camp-night2'] as const;
const FIRE_WIDTH = 30;
const FIRE_HEIGHT = 34;
/** One camper in campers.webp: a row for each color, sitting on the left and jumping on the right. */
const CELL = 40;
const COLORS = 6;
const HAT_COLORS = ['#ff5c40', '#60a5fa', '#a78bfa', '#34d399', '#f59e0b', '#f472b6'];
const FLAMES: [heat: number, color: string][] = [[0.92, '#fff6cf'], [0.74, '#ffd976'], [0.52, '#ffa338'], [0.32, '#f4691f'], [0.14, '#c2331a']];
/** Above this width in pixels of the scene, the moon is large and stands beside the text. */
const WIDE = 300;

interface Camper {
  color: number;
  hat: number;
  shade: string;
}

export interface Camp {
  /** Gives somebody a seat and returns its number. */
  join(name: string): number;
  /** The camper that jumps, or -1. */
  point(camper: number): void;
}

type Brush = CanvasRenderingContext2D;

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Smooth noise from 0 to 1. */
function noise(x: number, y: number) {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - left, y - top].map((t) => t * t * (3 - 2 * t));
  const at = (i: number, j: number) => hash(i * 7.3 + j * 31.7);
  const above = at(left, top) * (1 - u) + at(left + 1, top) * u;
  const below = at(left, top + 1) * (1 - u) + at(left + 1, top + 1) * u;
  return above * (1 - v) + below * v;
}

function layer(width: number, height: number): Brush {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const brush = canvas.getContext('2d')!;
  brush.imageSmoothingEnabled = false;
  return brush;
}

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function glow(brush: Brush, x: number, y: number, radius: number, color: string, strength: number) {
  const light = brush.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, `rgba(${color},${strength})`);
  light.addColorStop(0.35, `rgba(${color},${strength * 0.42})`);
  light.addColorStop(1, `rgba(${color},0)`);
  brush.fillStyle = light;
  brush.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function veil(brush: Brush, width: number, top: number, bottom: number, color: string, strength: number) {
  const mist = brush.createLinearGradient(0, top, 0, bottom);
  mist.addColorStop(0, `rgba(${color},0)`);
  mist.addColorStop(1, `rgba(${color},${strength})`);
  brush.fillStyle = mist;
  brush.fillRect(0, top, width, bottom - top);
}

function disc(brush: Brush, x: number, y: number, radius: number) {
  for (let row = -radius; row <= radius; row++) {
    const half = Math.floor(Math.sqrt(radius * radius - row * row + 4));
    brush.fillRect(x - half, y + row, half * 2 + 1, 1);
  }
}

function hat(brush: Brush, { hat: kind, shade }: Camper) {
  brush.fillStyle = shade;
  if (kind === 1) { // Cap
    brush.fillRect(-8, -33, 18, 3);
    brush.fillRect(-6, -35, 14, 2);
    brush.fillRect(9, -31, 6, 1);
  } else if (kind === 2) { // Beanie
    brush.fillRect(-8, -33, 18, 3);
    brush.fillRect(-6, -36, 14, 3);
    brush.fillStyle = '#f4ead2';
    brush.fillRect(-8, -31, 18, 1);
    brush.fillRect(-1, -39, 4, 3);
  } else if (kind === 3) { // Ears
    brush.fillRect(-8, -34, 4, 4);
    brush.fillRect(-7, -36, 2, 2);
    brush.fillRect(6, -34, 4, 4);
    brush.fillRect(7, -36, 2, 2);
  }
}

/** `seat` is moved over the free place. Its style gets `--seat`, in percent of the width. */
export async function mountCamp(canvas: HTMLCanvasElement, folder: string, seat: HTMLElement): Promise<Camp> {
  const [crew, ground, ...trees] = await Promise.all(['campers', 'camp-ground', ...FAR_TREES].map((name) => loadImage(`${folder}${name}.webp`)));
  const screen = canvas.getContext('2d')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const campers: Camper[] = [];
  const fire = layer(FIRE_WIDTH, FIRE_HEIGHT);
  const body = layer(CELL, CELL);
  const sparks = Array.from({ length: 34 }, (_, i) => ({ age: hash(i) * 3, life: 1.6 + hash(i + 50) * 2, x: 0, drift: 0 }));
  const stars = Array.from({ length: 150 }, (_, i) => ({ x: hash(i), y: hash(i + 300) ** 1.4, pace: hash(i + 600), bright: i % 9 === 0 }));
  /** What stands above the lake. The lake copies it. */
  let scene = layer(1, 1);
  let width = 0;
  let height = 0;
  let time = 1.2;
  let shooting = -9;
  let jumping = -1;
  let look = 0;
  let aim = 0;
  let last = 0;
  let visible = false;

  const flicker = () => 0.84 + 0.1 * Math.sin(time * 9.1) + 0.06 * Math.sin(time * 23.7 + 1);

  /** Tongues of flame: a drop, bent and torn by noise that rises, cut into a few flat colors. */
  function burn() {
    fire.clearRect(0, 0, FIRE_WIDTH, FIRE_HEIGHT);
    for (let y = 0; y < FIRE_HEIGHT; y++) {
      const up = 1 - y / FIRE_HEIGHT;
      const sway = Math.sin(time * 3.1 + up * 3) * up * 3.4 + (noise(time * 1.7, up * 2.5) - 0.5) * up * 9;
      const half = 13 * Math.max(0, Math.sin(Math.min(1, up * 0.82 + 0.2) * Math.PI)) ** 0.8 * (1 - up * 0.52);
      for (let x = 0; x < FIRE_WIDTH; x++) {
        const out = Math.abs(x + 0.5 - FIRE_WIDTH / 2 - sway) / Math.max(1, half);
        const torn = noise(x / 4.2, y / 6.5 + time * 5.2) * 0.62 + noise(x / 2.1 + 40, y / 3.4 + time * 8) * 0.38;
        const heat = 1.12 - out * out * 0.95 - up * 0.62 + (torn - 0.56) * (0.5 + up * 1.5);
        const flame = FLAMES.find(([from]) => heat > from);
        if (!flame) continue;
        fire.fillStyle = flame[1];
        fire.fillRect(x, y, 1, 1);
      }
    }
  }

  function tile(image: HTMLImageElement, offset: number, y: number) {
    const start = ((Math.round(offset) % image.width) + image.width) % image.width;
    for (let x = -start; x < width; x += image.width) scene.drawImage(image, x, Math.round(y));
  }

  /** One camper, lit from the side of the fire. */
  function drawCamper(who: Camper, x: number, y: number, face: number, lift: number) {
    body.globalCompositeOperation = 'source-over';
    body.clearRect(0, 0, CELL, CELL);
    body.drawImage(crew, lift > 1 ? CELL : 0, who.color * CELL, CELL, CELL, 0, 0, CELL, CELL);
    body.globalCompositeOperation = 'source-atop';
    body.fillStyle = 'rgba(16,26,62,.3)';
    body.fillRect(0, 0, CELL, CELL);
    const far = Math.min(1, Math.abs(x - width / 2) / 210);
    const warm = body.createLinearGradient(CELL, 0, 6, 0);
    warm.addColorStop(0, `rgba(255,150,64,${(0.78 - far * 0.56) * flicker()})`);
    warm.addColorStop(0.75, 'rgba(255,120,50,0)');
    body.fillStyle = warm;
    body.fillRect(0, 0, CELL, CELL);
    scene.save();
    scene.translate(Math.round(x), Math.round(y - lift));
    scene.scale(face, 1);
    scene.drawImage(body.canvas, -20, -36);
    hat(scene, who);
    scene.restore();
  }

  function drawSky(shore: number, middle: number) {
    const sky = scene.createLinearGradient(0, 0, 0, shore);
    for (const [at, color] of [[0, '#07080a'], [0.22, '#0a1022'], [0.6, '#142a55'], [0.86, '#2d4f86'], [1, '#46689b']] as const) sky.addColorStop(at, color);
    scene.fillStyle = sky;
    scene.fillRect(0, 0, width, shore);

    for (const star of stars) {
      const [x, y] = [Math.floor(star.x * width), Math.floor(star.y * shore * 0.66)];
      // None behind the text.
      if (Math.abs(x - middle) < Math.min(122, width * 0.47) && y > 28 && y < 122) continue;
      const light = (0.25 + 0.75 * Math.abs(Math.sin(time * (0.4 + star.pace) + star.pace * 9))) * Math.min(1, star.y * 5);
      scene.fillStyle = `rgba(226,236,255,${light.toFixed(2)})`;
      scene.fillRect(x, y, 1, 1);
      if (!star.bright || light < 0.7) continue;
      scene.globalAlpha = 0.4;
      scene.fillRect(x - 1, y, 3, 1);
      scene.fillRect(x, y - 1, 1, 3);
      scene.globalAlpha = 1;
    }

    const wide = width >= WIDE;
    const moonX = Math.round((wide ? Math.max(width * 0.83, middle + 144) : width - 20) - look * 3);
    const moonY = wide ? Math.round(shore * 0.24) : 15;
    glow(scene, moonX, moonY, wide ? 86 : 40, '150,185,255', 0.3);
    scene.fillStyle = '#f3ecd2';
    disc(scene, moonX, moonY, wide ? 15 : 8);
    scene.fillStyle = '#cfc7ad';
    const craters = wide ? [[-7, -6, 6, 5], [3, -2, 4, 4], [-3, 5, 5, 4], [6, -9, 3, 3], [-10, 2, 3, 3]] : [[-4, -3, 3, 3], [2, 1, 3, 2]];
    for (const [x, y, w, h] of craters) scene.fillRect(moonX + x, moonY + y, w, h);

    // The top fades into the page above.
    const lid = scene.createLinearGradient(0, 0, 0, 46);
    lid.addColorStop(0, 'rgb(7,8,10)');
    lid.addColorStop(1, 'rgba(7,8,10,0)');
    scene.fillStyle = lid;
    scene.fillRect(0, 0, width, 46);

    const flight = time - shooting;
    if (flight < 0 || flight > 0.7) return;
    scene.fillStyle = '#eaf2ff';
    for (let i = 0; i < 14; i++) {
      scene.globalAlpha = (1 - i / 14) * (1 - flight / 0.7);
      scene.fillRect(Math.floor(width * 0.2 + flight * 150 - i * 2), Math.floor(shore * 0.12 + flight * 46 - i * 0.6), 2, 1);
    }
    scene.globalAlpha = 1;
  }

  function drawCampers(shore: number, middle: number) {
    const gap = Math.max(25, Math.min(33, (width / 2 - 58) / 5.2));
    const seats = 2 * Math.max(1, Math.min(7, Math.floor((width / 2 - 40) / gap)));
    const here = campers.slice(0, seats - 1);
    const placeOf = (index: number) => {
      const face = index % 2 ? -1 : 1;
      return { face, x: middle - face * (36 + (index >> 1) * gap) };
    };
    here.forEach((who, index) => {
      const { x, face } = placeOf(index);
      const nod = Math.sin(time * 2.1 + index * 1.7) > 0.55 ? 1 : 0;
      scene.fillStyle = 'rgba(4,8,18,.5)';
      scene.fillRect(x - 10, shore - 1, 20, 2);
      drawCamper(who, x, shore + 1, face, index === jumping ? Math.abs(Math.sin(time * 6)) * 9 : nod);
    });

    // The free seat: a dashed outline with a plus.
    const { x } = placeOf(here.length);
    scene.fillStyle = `rgba(255,214,150,${(0.45 + 0.4 * Math.sin(time * 3)).toFixed(2)})`;
    for (let i = 0; i < 18; i += 4) {
      scene.fillRect(x - 9 + i, shore - 33, 2, 1);
      scene.fillRect(x - 9 + i, shore - 1, 2, 1);
    }
    for (let i = 0; i < 32; i += 4) {
      scene.fillRect(x - 10, shore - 32 + i, 1, 2);
      scene.fillRect(x + 9, shore - 32 + i, 1, 2);
    }
    scene.fillRect(x - 3, shore - 18, 7, 1);
    scene.fillRect(x, shore - 21, 1, 7);
    seat.style.setProperty('--seat', `${(x / width) * 100}%`);
  }

  function drawFire(shore: number, middle: number) {
    for (const [color, from, w, h] of [['#23262f', 3, 5, 4], ['#4a4f5c', 4, 4, 1]] as const) {
      scene.fillStyle = color;
      for (const x of [-17, -12, 11, 16]) scene.fillRect(middle + x, shore - from, w, h);
    }
    scene.fillStyle = '#3b2018';
    scene.fillRect(middle - 13, shore - 4, 26, 4);
    scene.fillStyle = '#7a4526';
    scene.fillRect(middle - 12, shore - 5, 24, 2);
    scene.fillStyle = '#ff9a3c';
    for (let x = -9; x < 9; x += 5) scene.fillRect(middle + x, shore - 4, 2, 1);
    scene.drawImage(fire.canvas, middle - FIRE_WIDTH / 2, shore - 3 - FIRE_HEIGHT);
    for (const { age, life, x, drift } of sparks) {
      scene.globalAlpha = Math.max(0, 1 - age / life);
      scene.fillStyle = age < 0.5 ? '#fff0b8' : '#ff9a45';
      scene.fillRect(Math.floor(middle + x + Math.sin(age * 3 + drift) * 5 + drift * age * 3), Math.floor(shore - 26 - age * 26), 1, 1);
    }
    scene.globalAlpha = 1;
    glow(scene, middle, shore - 14, 26, '255,190,110', 0.3 * flicker());
  }

  /** The lake is the picture above it, upside down, moved row by row. */
  function drawLake(shore: number, middle: number) {
    const top = shore + 8;
    const depth = height - top;
    for (let y = 0; y < depth; y++) {
      const deep = y / depth;
      const wave = Math.sin(y * 0.9 - time * 2.4) * (0.6 + deep * 2.4) + Math.sin(y * 0.37 + time * 1.3) * (0.4 + deep * 1.6);
      screen.drawImage(scene.canvas, 0, Math.max(0, shore + 6 - Math.round(y * (1.5 + deep))), width, 1, Math.round(wave), top + y, width, 1);
    }
    const water = screen.createLinearGradient(0, top, 0, height);
    for (const [at, color] of [[0, 'rgba(6,14,34,.42)'], [0.6, 'rgba(6,10,20,.74)'], [1, 'rgb(7,8,10)']] as const) water.addColorStop(at, color);
    screen.fillStyle = water;
    screen.fillRect(0, top, width, depth);
    for (let i = 0; i < 26; i++) {
      const y = top + 2 + hash(i) * (depth - 6);
      const light = (0.1 + 0.3 * Math.max(0, Math.sin(time * 1.6 + i * 2.1))) * (1 - Math.min(1, (y - top) / depth));
      const fromFire = i % 2 === 1;
      screen.fillStyle = fromFire ? `rgba(255,164,88,${(light * flicker() * 1.5).toFixed(2)})` : `rgba(180,206,255,${(light * 0.7).toFixed(2)})`;
      const x = fromFire ? middle + (hash(i + 9) - 0.5) * 46 : hash(i + 40) * width;
      screen.fillRect(Math.floor(x), Math.floor(y), Math.floor(4 + hash(i + 70) * 9), 1);
    }
  }

  function draw() {
    if (!width) return;
    const shore = height - Math.round(height * 0.2);
    const middle = Math.round(width / 2);
    const warmth = flicker();
    const [far, wood, pines] = trees;
    drawSky(shore, middle);
    tile(far, 60 + look * 5, shore - 196);
    veil(scene, width, shore - 70, shore, '70,104,155', 0.85);
    tile(wood, 210 + look * 11, shore - 199);
    veil(scene, width, shore - 40, shore, '44,78,128', 0.6);
    tile(pines, 216 - middle + look * 20, shore - 206);
    scene.globalCompositeOperation = 'lighter';
    glow(scene, middle, shore - 20, 170 * (0.95 + warmth * 0.06), '255,120,48', 0.34 * warmth);
    scene.globalCompositeOperation = 'source-over';
    for (let x = 0; x < width; x += ground.width) scene.drawImage(ground, 0, 0, ground.width, 22, x, shore - 13, ground.width, 22);
    scene.globalCompositeOperation = 'lighter';
    glow(scene, middle, shore - 5, 120, '255,140,60', 0.3 * warmth);
    scene.globalCompositeOperation = 'source-over';
    drawCampers(shore, middle);
    drawFire(shore, middle);
    screen.drawImage(scene.canvas, 0, 0);
    drawLake(shore, middle);
  }

  function tick(ms: number) {
    if (!visible || still) return;
    requestAnimationFrame(tick);
    if (ms - last < FRAME_MS) return;
    const dt = Math.min(0.1, (ms - last) / 1000);
    last = ms;
    time += dt;
    look += (aim - look) * Math.min(1, dt * 4);
    for (const spark of sparks) {
      spark.age += dt;
      if (spark.age > spark.life) Object.assign(spark, { age: 0, x: (Math.random() - 0.5) * 12, drift: (Math.random() - 0.5) * 2.4 });
    }
    if (time - shooting > 9) shooting = time + Math.random() * 3;
    burn();
    draw();
  }

  burn();
  new ResizeObserver(() => {
    const [w, h] = [Math.ceil(canvas.clientWidth / PIXEL), Math.ceil(canvas.clientHeight / PIXEL)];
    if (!w || !h || (w === width && h === height)) return;
    width = canvas.width = w;
    height = canvas.height = h;
    screen.imageSmoothingEnabled = false;
    scene = layer(w, h);
    draw();
    canvas.dataset.ready = '';
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
  }, { rootMargin: '120px' }).observe(canvas);
  canvas.parentElement!.addEventListener('pointermove', (event) => (aim = (event.clientX / innerWidth) * 2 - 1));

  return {
    join(name) {
      let sum = 0;
      for (const letter of name.toLowerCase()) sum = (Math.imul(sum, 31) + letter.charCodeAt(0)) >>> 0;
      campers.push({ color: sum % COLORS, hat: (sum >>> 8) % 4, shade: HAT_COLORS[(sum >>> 4) % HAT_COLORS.length] });
      draw();
      return campers.length - 1;
    },
    point(camper) {
      jumping = camper;
    },
  };
}
