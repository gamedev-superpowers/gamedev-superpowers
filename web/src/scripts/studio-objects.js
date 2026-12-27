import { canRunWebGL, compileScene, gpuQuiet } from './gpu';
import { loadScript } from './pixel-kit';

// One WebGL context for all exhibits. Each canvas retains its last frame at rest.
let renderer;
async function mount(element) {
  if (!(await canRunWebGL())) return;
  const [buffer] = await Promise.all([
    fetch(element.dataset.model).then(response => {
      if (!response.ok) throw new Error(`Could not load ${element.dataset.model}`);
      return response.arrayBuffer();
    }),
    loadScript('vendor/three.min'),
  ]);
  const T = window.THREE;
  if (!renderer) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
    if (!context) return;
    renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.debug.checkShaderErrors = false;
    renderer.setSize(640, 480, false);
  }
  const button = element.querySelector('button');
  const ctx = button.querySelector('canvas').getContext('2d');
  const model = (await new T.GLTFLoader().parseAsync(buffer, '')).scene;
  const scene = new T.Scene();
  const pivot = new T.Group();
  pivot.add(model);
  scene.add(pivot, new T.HemisphereLight(0xfff8eb, 0x858694, 1.45));
  const light = (x,y,z,color,intensity) => {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x,y,z);
    scene.add(source);
  };
  light(-4, 6, 5, 0xffedd9, 2.1);
  light(3, 2, -4, 0xffdeb0, 3.2);
  light(5, 1, 2, 0xdceaff, 1.1);
  const scale = {learn:7.2, daily:7.4, sources:7.8, people:6.7}[element.dataset.object];
  const camera = new T.OrthographicCamera(-scale/2, scale/2, scale*3/8, -scale*3/8, .1, 40);
  camera.position.set(4, 3.3, 11);
  camera.lookAt(0,0,0);
  await gpuQuiet(renderer.getContext());
  await compileScene(renderer, scene, camera);
  let yaw = 0, pitch = 0, rest = 0, frame = 0;
  let drag;
  let moved = false;
  function draw() {
    pivot.rotation.y += (yaw - pivot.rotation.y) * .15;
    pivot.rotation.x += (pitch - pivot.rotation.x) * .15;
    renderer.render(scene, camera);
    ctx.clearRect(0,0,640,480);
    ctx.drawImage(renderer.domElement,0,0);
    frame = 0;
    if (Math.abs(yaw - pivot.rotation.y) + Math.abs(pitch - pivot.rotation.x) > .002) schedule();
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
  button.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    drag = { x:e.clientX, angle:yaw };
    moved = false;
  };
  button.onpointermove = e => {
    if (drag) {
      moved ||= Math.abs(e.clientX - drag.x) > 4;
      rest = yaw = drag.angle + (e.clientX - drag.x) * 5 / button.clientWidth;
    } else if (e.pointerType === 'mouse') {
      const rect = button.getBoundingClientRect();
      yaw = rest + ((e.clientX - rect.left)/rect.width - .5) * 1.1;
      pitch = ((e.clientY - rect.top)/rect.height - .5) * .65;
    }
    schedule();
  };
  button.onlostpointercapture = () => { drag = undefined; };
  button.onpointerleave = () => { pitch = 0; yaw = rest; schedule(); };
  button.onclick = e => {
    if (moved && e.detail) return;
    rest = Math.round(rest / (2*Math.PI)) * 2*Math.PI + 2*Math.PI;
    yaw = rest;
    pitch = 0;
    schedule();
  };
  draw();
  button.hidden = false;
}

export function observeModels() {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      mount(entry.target).catch(error => console.warn('Using studio poster', error));
    }
  }, { rootMargin: '100px' });
  document.querySelectorAll('[data-model]').forEach(el => {
    // Inert posters cannot be hovered or rotated, so the static render needs no WebGL context.
    if (!el.closest('[inert]')) observer.observe(el);
  });
}
