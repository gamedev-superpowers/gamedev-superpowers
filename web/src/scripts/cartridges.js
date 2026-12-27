import { canRunWebGL, compileScene, gpuQuiet } from './gpu';
import { loadScript } from './pixel-kit';

// One WebGL context and one model draw every cartridge. Each canvas keeps its last frame at rest.
const REST = { yaw: -0.4, pitch: 0.09, lift: 0 };
const VIEW = 4.3 * 1.24;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const moving = new Set();
let studio;
let frame = 0;
let last = 0;

/** The fine texture of molded plastic. */
function grain(T) {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < pixels.length; i += 4) pixels.fill(110 + Math.random() * 90, i, i + 3);
  const map = new T.DataTexture(pixels, size, size, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(8, 8);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

async function openStudio(model) {
  if (!(await canRunWebGL())) return null;
  const [buffer] = await Promise.all([
    fetch(model).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${model}`);
      return response.arrayBuffer();
    }),
    loadScript('vendor/three.min'),
  ]);
  const T = window.THREE;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  // Checking built-in material logs synchronously stalls the GPU pipeline for ~300 ms.
  renderer.debug.checkShaderErrors = false;
  renderer.setPixelRatio(1);

  const room = new T.Scene();
  const panel = (x, y, z, w, h, power) => {
    const light = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ side: T.DoubleSide }));
    light.material.color.setScalar(power);
    light.position.set(x, y, z);
    light.lookAt(0, 0, 0);
    room.add(light);
  };
  const walls = new T.Mesh(new T.BoxGeometry(24, 24, 24), new T.MeshBasicMaterial({ side: T.BackSide }));
  walls.material.color.setScalar(0.07);
  room.add(walls);
  panel(-9, 5, 3.5, 3, 9, 10);
  panel(0, 11, 1, 12, 4, 7);
  panel(9, 1, 2, 1.6, 10, 14);
  panel(-9, -2, -5, 2, 8, 9);
  panel(2, -8, 7, 9, 1.8, 7);

  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  // Pre-compile PMREM's internal blur, GGX, and integration shaders asynchronously before drawing.
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  const programs = new Set();
  const captured = [];
  const render = renderer.render;
  renderer.render = (target, view) => {
    if (parallel) {
      for (const material of renderer.compile(target, view)) {
        for (const program of renderer.properties.get(material).programs?.values() ?? []) programs.add(program);
      }
      return;
    }
    captured.push({
      target,
      material: target.isMesh ? target.material : null,
      view,
      rt: renderer.getRenderTarget(),
      tm: renderer.toneMapping,
    });
  };
  let dry;
  try {
    dry = pmrem.fromScene(room, 0.012);
  } finally {
    renderer.render = render;
  }
  if (parallel) {
    dry?.dispose();
    await gpuQuiet(context);
    const start = performance.now();
    while (performance.now() - start < 10000 && !context.isContextLost() && [...programs].some((p) => !p.isReady())) {
      await new Promise((next) => setTimeout(next, 8));
    }
  } else {
    try {
      for (const { target, material, view, rt, tm } of captured) {
        const prevRt = renderer.getRenderTarget();
        const prevTm = renderer.toneMapping;
        const prevMat = target.isMesh ? target.material : null;
        try {
          renderer.setRenderTarget(rt);
          renderer.toneMapping = tm;
          if (target.isMesh) target.material = material;
          await compileScene(renderer, target, view);
        } finally {
          if (target.isMesh) target.material = prevMat;
          renderer.setRenderTarget(prevRt);
          renderer.toneMapping = prevTm;
        }
      }
    } finally {
      dry?.dispose();
    }
  }
  scene.environment = pmrem.fromScene(room, 0.012).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.7;
  // The lamp stands close, so its light falls off across the face.
  const lamp = new T.PointLight(0xfff0de, 54);
  lamp.position.set(-2.6, 3.4, 4.6);
  const key = new T.DirectionalLight(0xffffff, 1.15);
  key.position.set(1, 1, 8);
  const rim = new T.DirectionalLight(0xdce8ff, 2.6);
  rim.position.set(7, 3, -2);
  const pivot = new T.Group();
  scene.add(pivot, lamp, key, rim);
  const parts = {};
  pivot.add((await new T.GLTFLoader().parseAsync(buffer, '')).scene);
  pivot.traverse((part) => { if (part.isMesh) parts[part.material.name] = part.material; });

  parts.Shell.bumpMap = grain(T);
  parts.Shell.bumpScale = 0.12;

  const camera = new T.PerspectiveCamera(22, 1, 1, 40);
  camera.position.set(0, -0.11, 0.29 + VIEW / 2 / Math.tan((11 * Math.PI) / 180));
  // Blank labels keep a texture bound, so the shaders compile once, before the first cartridge moves.
  const blank = new T.DataTexture(new Uint8Array([236, 232, 221, 255]), 1, 1, T.RGBAFormat);
  blank.colorSpace = T.SRGBColorSpace;
  blank.needsUpdate = true;
  for (const paper of [parts.LabelFront, parts.LabelBack]) {
    paper.map = blank;
    paper.color.setScalar(1);
  }
  await gpuQuiet(context);
  await compileScene(renderer, scene, camera);
  return { T, renderer, scene, pivot, parts, camera, blank, width: 0, height: 0 };
}

function texture(source) {
  const { T, renderer } = studio;
  const map = new T.Texture(source);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  map.needsUpdate = true;
  return map;
}

function wrap(context, text, x, y, width, line, rows) {
  const words = text.split(' ');
  let row = '';
  while (words.length && rows) {
    const next = row ? `${row} ${words[0]}` : words[0];
    if (context.measureText(next).width <= width || !row) {
      row = next;
      words.shift();
      if (words.length) continue;
    }
    rows--;
    context.fillText(words.length && !rows ? `${row}…` : row, x, y);
    y += line;
    row = '';
  }
  return y;
}

function print(element, draw, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const style = getComputedStyle(element);
  const token = (name) => style.getPropertyValue(name).trim();
  context.fillStyle = token('--cartridge-paper');
  context.fillRect(0, 0, width, height);
  context.fillStyle = token('--cartridge-ink');
  context.textBaseline = 'top';
  draw(context, token);
  return texture(canvas);
}

function printBack(element) {
  const [game, title, credit, problem] = JSON.parse(element.dataset.back);
  return print(element, (context, token) => {
    const serif = token('--font-serif');
    const sans = token('--font-sans');
    context.fillRect(0, 0, 1050, 22);
    context.font = `600 84px ${serif}`;
    let y = wrap(context, game, 60, 66, 930, 88, 2) + 12;
    context.font = `500 42px ${sans}`;
    y = wrap(context, title, 60, y, 930, 52, 2) + 8;
    context.font = `400 32px ${sans}`;
    y = wrap(context, credit, 60, y, 930, 42, 1) + 22;
    context.fillRect(60, y, 930, 3);
    context.font = `400 46px ${sans}`;
    wrap(context, problem, 60, y + 28, 930, 58, Math.max(1, Math.floor((820 - y - 28) / 58)));
  }, 1050, 850);
}

function printLabel(element) {
  const name = element.querySelector('.label').textContent.trim();
  return print(element, (context, token) => {
    context.font = `600 84px ${token('--font-serif')}`;
    wrap(context, name, 60, 90, 480, 92, 7);
  }, 600, 872);
}

function draw(item) {
  const { renderer, scene, pivot, parts, camera } = studio;
  const { canvas, context, pose } = item;
  const { width, height } = canvas;
  if (width > studio.width || height > studio.height) {
    studio.width = Math.max(width, studio.width);
    studio.height = Math.max(height, studio.height);
    renderer.setSize(studio.width, studio.height, false);
  }
  parts.Shell.color.set(item.plastic);
  parts.LabelFront.map = item.front;
  parts.LabelBack.map = item.back ?? studio.blank;
  pivot.rotation.set(pose.pitch, pose.yaw, 0);
  pivot.position.set(0, pose.lift * 0.1, pose.lift * 0.75);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setViewport(0, 0, width, height);
  renderer.setScissor(0, 0, width, height);
  renderer.setScissorTest(true);
  renderer.render(scene, camera);
  context.clearRect(0, 0, width, height);
  context.drawImage(renderer.domElement, 0, studio.height - height, width, height, 0, 0, width, height);
}

function tick(now) {
  const step = Math.min((now - last) / 1000, 0.034);
  last = now;
  frame = 0;
  for (const item of moving) {
    let energy = 0;
    for (const axis of ['yaw', 'pitch', 'lift']) {
      const gap = item.goal[axis] - item.pose[axis];
      if (still.matches) {
        item.pose[axis] = item.goal[axis];
        continue;
      }
      item.speed[axis] += (gap * 130 - item.speed[axis] * 17) * step;
      item.pose[axis] += item.speed[axis] * step;
      energy += Math.abs(gap) + Math.abs(item.speed[axis]) * 0.1;
    }
    if (energy < 0.0015) {
      Object.assign(item.pose, item.goal);
      moving.delete(item);
    }
    draw(item);
  }
  if (moving.size) frame = requestAnimationFrame(tick);
}

function move(item, goal) {
  Object.assign(item.goal, goal);
  if (!item.front) return;
  moving.add(item);
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function follow(item, area) {
  const lean = (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = item.element.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((event.clientY - box.top) / box.height) * 2 - 1));
    move(item, { yaw: x * 0.5, pitch: y * 0.26, lift: 1 });
  };
  const rest = () => move(item, area.matches(':focus-visible') ? { yaw: 0, pitch: 0, lift: 1 } : REST);
  area.addEventListener('pointermove', lean);
  area.addEventListener('pointerleave', rest);
  area.addEventListener('focus', rest);
  area.addEventListener('blur', rest);
  // Names the cartridge that was picked, so the browser carries it to the top of the next page.
  area.addEventListener('click', () => {
    item.element.style.viewTransitionName = 'cartridge';
    setTimeout(() => { item.element.style.viewTransitionName = ''; }, 2000);
  });
}

function handle(item, button) {
  let drag;
  let moved = false;
  const front = (yaw) => Math.round(yaw / Math.PI) * Math.PI;
  button.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, yaw: item.goal.yaw, pitch: item.goal.pitch };
    moved = false;
  });
  button.addEventListener('pointermove', (event) => {
    if (!drag) return;
    moved ||= Math.abs(event.clientX - drag.x) > 4;
    const turn = 4.5 / button.clientWidth;
    const pitch = Math.max(-0.7, Math.min(0.7, drag.pitch + (event.clientY - drag.y) * turn * 0.6));
    move(item, { yaw: drag.yaw + (event.clientX - drag.x) * turn, pitch });
  });
  button.addEventListener('lostpointercapture', () => {
    if (drag && moved) move(item, { yaw: front(item.goal.yaw) + REST.yaw * 0.6, pitch: REST.pitch });
    drag = undefined;
  });
  button.addEventListener('click', (event) => {
    if (moved && event.detail) return;
    move(item, { yaw: front(item.goal.yaw - REST.yaw * 0.6) + Math.PI + REST.yaw * 0.6, pitch: REST.pitch });
  });
  button.hidden = false;
}

// Cartridges that scroll in together start one per frame, so scrolling stays smooth.
let queue = Promise.resolve();
const turn = () => (queue = queue.then(() => new Promise(requestAnimationFrame)));

async function show(item) {
  item.visible = true;
  const { element, canvas } = item;
  studio = await (observeCartridges.opening ??= openStudio(element.dataset.cartridge));
  if (!studio) return;
  item.plastic ??= getComputedStyle(element.querySelector('.still'), '::after').backgroundColor;
  const cover = element.querySelector('.label img');
  const [art] = await Promise.all([cover?.decode().then(() => createImageBitmap(cover)), document.fonts.ready]);
  await turn();
  if (!item.visible || item.front) return art?.close();
  const density = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(canvas.clientWidth * density);
  canvas.height = Math.round(canvas.clientHeight * density);
  item.front = art ? texture(art) : printLabel(element);
  if (element.dataset.back) item.back ??= printBack(element);
  if (!canvas.width) return hide(item);
  draw(item);
  element.dataset.ready = '';
  if (!item.wired) {
    item.wired = true;
    const link = element.closest('[data-cartridge-link]');
    const button = element.querySelector('button');
    if (link) follow(item, link);
    if (button) handle(item, button);
    move(item, REST);
  }
}

// Cartridges far from the viewport give their memory back and show the still image.
function hide(item) {
  item.visible = false;
  moving.delete(item);
  item.front?.dispose();
  item.front?.image.close?.();
  item.back?.dispose();
  item.front = item.back = undefined;
  item.canvas.width = item.canvas.height = 0;
  delete item.element.dataset.ready;
}

export function observeCartridges() {
  const items = new Map();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const item = items.get(target);
      if (isIntersecting) show(item).catch((error) => console.warn('Using the still cartridge', error));
      else if (item.visible) hide(item);
    }
  }, { rootMargin: '300px' });
  document.querySelectorAll('[data-cartridge]').forEach((element) => {
    // Inert fans cannot be hovered or turned, so the static picture needs no WebGL context.
    if (element.closest('[inert]')) return;
    const canvas = element.querySelector('canvas');
    items.set(element, {
      element,
      canvas,
      context: canvas.getContext('2d'),
      plastic: undefined,
      pose: { yaw: 0, pitch: 0, lift: 0 },
      speed: { yaw: 0, pitch: 0, lift: 0 },
      goal: { ...REST },
    });
    observer.observe(element);
  });
}
