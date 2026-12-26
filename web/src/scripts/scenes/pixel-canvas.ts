import { type PixelKit, loadEngine } from '../pixel-kit';

export const PIXEL = 2;
const MAX_FRAME = 0.05;
const TIMER_SLACK = 2;

export interface PixelScene {
  update(dt: number): void;
  draw(context: CanvasRenderingContext2D, width: number, height: number): void;
}

export function mountPixelCanvas(canvas: HTMLCanvasElement, createScene: (kit: PixelKit) => PixelScene, fps = 60) {
  const interval = 1000 / fps - TIMER_SLACK;
  const context = canvas.getContext('2d')!;
  let scene: PixelScene | undefined;
  let loading = false;
  let visible = false;
  let width = 0;
  let height = 0;
  let frame = 0;
  let previous = 0;

  const resize = () => {
    const w = Math.ceil(width / PIXEL);
    const h = Math.ceil(height / PIXEL);
    if (!w || !h || (canvas.width === w && canvas.height === h)) return;
    canvas.width = w;
    canvas.height = h;
    context.setTransform(1 / PIXEL, 0, 0, 1 / PIXEL, 0, 0);
  };

  const draw = () => {
    if (!scene || !width || !height) return;
    resize();
    scene.draw(context, width, height);
  };

  const tick = (now: number) => {
    if (!canvas.isConnected) {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectObserver.disconnect();
      return;
    }
    frame = requestAnimationFrame(tick);
    if (now - previous < interval) return;
    scene!.update(Math.min((now - previous) / 1000, MAX_FRAME));
    previous = now;
    draw();
  };

  const run = () => {
    cancelAnimationFrame(frame);
    if (!scene || !visible || !canvas.isConnected) return;
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const load = async () => {
    const { U, art } = await loadEngine();
    if (!canvas.isConnected) return;
    if (!width || !height) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
    }
    scene = createScene(U);
    draw();
    await art.settled();
    draw();
    canvas.dataset.ready = '';
    run();
  };

  const resizeObserver = new ResizeObserver(([entry]) => {
    if (!canvas.isConnected) return;
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    if (loading) draw();
  });
  resizeObserver.observe(canvas);

  const intersectObserver = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !loading) {
        loading = true;
        load().catch(console.error);
      }
      run();
    },
    { rootMargin: '200px' },
  );
  intersectObserver.observe(canvas);
}
