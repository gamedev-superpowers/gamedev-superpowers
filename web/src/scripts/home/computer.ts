// The computer of the home page. Blender rendered it once for every light: two rim lights, the daylight of the light
// theme and the glow of its own screen. The shader adds them up again, so the picture on the screen lights the case.
// The screen plays one film that holds every demo side by side, with its technique on above and off below.

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0, 1); }`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D key, left, right, glow, day, mask, film;
uniform vec2 size, now, was;
uniform float time, daylight, blend, noise, blur, tilt;
uniform mat3 toScreen;
uniform vec3 light, paper;
out vec4 color;

// The renders are stored with their highlights compressed, and this opens them again.
vec3 open(sampler2D layer, vec2 uv, float gain) {
  vec3 c = pow(texture(layer, uv).rgb, vec3(2.2));
  return c / (1.002 - c) / gain;
}

// Khronos PBR Neutral
vec3 tone(vec3 c) {
  float low = min(c.r, min(c.g, c.b));
  c -= low < .08 ? low - 6.25 * low * low : .04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < .76) return c;
  float pressed = 1. - .0576 / (peak + .24 - .76);
  c *= pressed / peak;
  return mix(c, vec3(pressed), 1. - 1. / (.15 * (peak - pressed) + 1.));
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec3 cell(vec2 which, vec2 at, float level) {
  return pow(textureLod(film, (which + clamp(at, .006, .994)) / vec2(4, 2), level).rgb, vec3(2.2));
}

vec3 picture(vec2 at, float level) { return mix(cell(was, at, level), cell(now, at, level), blend); }

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), uv = pixel / size;
  vec3 night = open(key, uv, 4.) * 1.15 + open(left, uv, 4.) * mix(2.1, .7, tilt) + open(right, uv, 4.) * mix(.55, 1.5, tilt);
  vec3 spill = open(glow, uv, 8.) * light;
  vec3 c = mix(tone(night + spill * 7.5), pow(texture(day, uv).rgb, vec3(2.2)) + spill * .8, daylight);

  float glass = texture(mask, uv).r;
  if (glass > .003) {
    vec3 h = toScreen * vec3(uv, 1);
    vec2 at = h.xy / h.z, middle = at - .5;
    at = .5 + middle * (.95 + .07 * dot(middle, middle));
    float frame = floor(time * 24.);
    float snow = hash(floor(at * vec2(190, 130)) + frame * 7.3);
    at.x += noise * .04 * (hash(vec2(floor(at.y * 26.), frame)) - .5);
    vec3 shown = picture(at, blur) * 1.02 + picture(at, blur + 3.5) * .14;
    shown = mix(shown, vec3(snow * snow * .7), noise);
    shown *= 1. - .07 * (.5 + .5 * cos(at.y * 6.2832 * 92.));
    shown *= 1. - .5 * dot(middle, middle);
    c += shown * glass;
  }

  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  float edge = smoothstep(0., .13, uv.x) * smoothstep(1., .86, uv.x) * smoothstep(0., .08, uv.y) * smoothstep(1., .84, uv.y);
  c = mix(paper, max(c, paper * (1. - daylight)), edge);
  // A little noise hides the steps in the dark gradients.
  color = vec4(c + (hash(pixel + fract(time) * 91.7) - .5) * (2. / 255.), 1);
}`;

const UNIFORMS = ['size', 'now', 'was', 'time', 'daylight', 'blend', 'noise', 'blur', 'tilt', 'light', 'paper', 'toScreen'] as const;
const LAYERS = ['key', 'left', 'right', 'glow', 'day', 'mask'] as const;
const FILM_UNIT = LAYERS.length;
const FPS = 24;
const DEMOS = 4;
/** Width of one demo in the film, and how much of the picture its screen takes. */
const CELL_WIDTH = 600;
const SCREEN_SHARE = 0.37;
/** The corners of the glass in the render, from 0 to 1, clockwise from the top left. */
const GLASS: Corner[] = [[0.3015, 0.13728], [0.67405, 0.15695], [0.65969, 0.55053], [0.29194, 0.50505]];

type Corner = [x: number, y: number];
type Color = [r: number, g: number, b: number];
type Cell = [demo: number, off: number];

export interface Computer {
  show(demo: number, on: boolean): void;
  /** Where the pointer is, from 0 at the left to 1. It moves the two rim lights. */
  aim(x: number): void;
}

/** The matrix, row by row, that takes a point of the render to a point of the screen with these corners. */
function screenMatrix([a, b, c, d]: Corner[]) {
  const [x1, x2, sx] = [b[0] - c[0], d[0] - c[0], a[0] - b[0] + c[0] - d[0]];
  const [y1, y2, sy] = [b[1] - c[1], d[1] - c[1], a[1] - b[1] + c[1] - d[1]];
  const scale = x1 * y2 - x2 * y1;
  const g = (sx * y2 - x2 * sy) / scale;
  const h = (x1 * sy - sx * y1) / scale;
  const [m0, m1, m2] = [b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], a[0]];
  const [m3, m4, m5] = [b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1], a[1]];
  // The inverse, up to a factor that the division by z removes.
  return new Float32Array([
    m4 - m5 * h, m2 * h - m1, m1 * m5 - m2 * m4,
    m5 * g - m3, m0 - m2 * g, m2 * m3 - m0 * m5,
    m3 * h - m4 * g, m1 * g - m0 * h, m0 * m4 - m1 * m3,
  ]);
}

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'The computer did not compile');
  gl.useProgram(program);
  return program;
}

/** Without WebGL 2 the still picture behind the canvas stays. `onTime` gets the second of the film on every frame. */
export async function mountComputer(canvas: HTMLCanvasElement, onTime: (time: number) => void): Promise<Computer | undefined> {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const base = canvas.dataset.computer!;
  const [levels, ...images] = await Promise.all([
    // The average color of every frame of every demo, which is the light that the screen gives.
    fetch(`${base}pc-light.json`).then((response) => response.json() as Promise<Color[][]>),
    ...LAYERS.map((name) => loadImage(`${base}pc-${name}.avif`)),
    loadImage(`${base}pc-poster.webp`),
  ]);

  const program = createProgram(gl);
  const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation>;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  images.forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program, unit === FILM_UNIT ? 'film' : LAYERS[unit]), unit);
  });
  gl.activeTexture(gl.TEXTURE0 + FILM_UNIT);
  gl.uniformMatrix3fv(at.toScreen, true, screenMatrix(GLASS));

  const root = document.documentElement;
  const isDay = () => (root.dataset.theme === 'light' ? 1 : 0);
  const state = { now: [0, 0] as Cell, was: [0, 0] as Cell, blend: 1, noise: 0, tilt: 0.5, aim: 0.5, daylight: isDay() };
  let paper: Color = [0, 0, 0];
  let stale = true;
  let visible = false;
  let frame = 0;
  let shown = -1;
  let last = 0;

  const readPaper = () => {
    paper = getComputedStyle(canvas).backgroundColor.match(/[\d.]+/g)!.slice(0, 3).map((value) => Number(value) / 255) as Color;
    stale = true;
  };
  readPaper();
  new MutationObserver(readPaper).observe(root, { attributeFilter: ['data-theme'] });

  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    stale = true;
  }).observe(canvas);

  function draw(time: number, dt: number) {
    const before = JSON.stringify(state);
    const follow = (from: number, to: number, rate: number) => (Math.abs(to - from) < 0.003 ? to : from + (to - from) * Math.min(1, dt * rate));
    state.blend = Math.min(1, state.blend + dt * 7);
    state.noise = Math.max(0, state.noise - dt * 4);
    state.tilt = follow(state.tilt, state.aim, 5);
    state.daylight = follow(state.daylight, isDay(), 7);
    stale = JSON.stringify(state) !== before;

    const levelOf = ([demo, off]: Cell) => levels[demo + off * DEMOS][frame];
    const from = levelOf(state.was);
    const light = levelOf(state.now).map((to, i) => (from[i] + (to - from[i]) * state.blend) * (1 - state.noise) + 0.16 * state.noise);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.uniform2f(at.size, canvas.width, canvas.height);
    gl!.uniform2fv(at.now, state.now);
    gl!.uniform2fv(at.was, state.was);
    gl!.uniform1f(at.time, time % 60);
    gl!.uniform1f(at.daylight, state.daylight);
    gl!.uniform1f(at.blend, state.blend);
    gl!.uniform1f(at.noise, Math.min(1, state.noise * 1.6));
    gl!.uniform1f(at.blur, Math.max(0, Math.log2(CELL_WIDTH / (canvas.width * SCREEN_SHARE))));
    gl!.uniform1f(at.tilt, state.tilt);
    gl!.uniform3fv(at.light, light);
    gl!.uniform3fv(at.paper, paper);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    canvas.dataset.ready = '';
  }

  const film = document.createElement('video');
  const moves = !matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (moves) {
    film.muted = film.loop = film.playsInline = true;
    film.src = `${base}pc-film.mp4`;
  }

  function tick(ms: number) {
    if (!visible) return;
    requestAnimationFrame(tick);
    const time = ms / 1000;
    const dt = Math.min(0.05, time - last);
    last = time;
    const current = Math.min(levels[0].length - 1, Math.floor(film.currentTime * FPS + 0.01));
    if (current !== shown && film.readyState >= film.HAVE_CURRENT_DATA) {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, film);
      gl!.generateMipmap(gl!.TEXTURE_2D);
      shown = frame = current;
      stale = true;
      onTime(film.currentTime);
    }
    if (stale) draw(time, dt);
  }

  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
    if (!moves) return;
    // A phone that saves its battery refuses to play. The demos then stand still and the buttons still work.
    if (visible) film.play().catch(() => {});
    else film.pause();
  }).observe(canvas);

  return {
    show(demo, on) {
      const now: Cell = [demo, on ? 0 : 1];
      const changed = now[0] !== state.now[0];
      if (!changed && now[1] === state.now[1]) return;
      Object.assign(state, { was: changed ? now : state.now, now, blend: changed ? 1 : 0, noise: changed ? 1 : 0 });
      stale = true;
    },
    aim(x) {
      state.aim = x;
      stale = true;
    },
  };
}
