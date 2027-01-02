// Shared canvas drawing, and loops that follow the size and the visibility of an element.
import type { Drill, Picture } from './types';

export const DRILL_WIDTH = 320;
const TALL_SCENES = ['card', 'poster'];
export const drillHeight = (drill: Drill) => (TALL_SCENES.includes(drill.scene) ? 350 : 260);

export function make<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  props: Partial<HTMLElementTagNameMap[Tag]> = {},
  ...kids: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids);
  return el;
}

export function shuffle<T>(items: T[]): T[] {
  return items
    .map((v) => [Math.random(), v] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v);
}

/** Draws a picture that is w by h units as large as the canvas is on the page. */
export function paintCanvas(canvas: HTMLCanvasElement, w: number, h: number, draw: Picture, seconds = 0) {
  const scale = Math.min(3.4, Math.max(0.4, ((canvas.clientWidth || w) * devicePixelRatio) / w));
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  draw(ctx, w, h, seconds);
  ctx.restore();
}

export function onResize(fn: () => void, ...els: Element[]) {
  const ro = new ResizeObserver(fn);
  els.forEach((el) => ro.observe(el));
  return () => ro.disconnect();
}

export function animationLoop(el: Element, fn: (seconds: number) => void) {
  let active = false;
  let dead = false;
  const run = (now: number) => {
    if (!active || dead) return;
    fn(now / 1000);
    requestAnimationFrame(run);
  };
  const io = new IntersectionObserver(([entry]) => {
    const was = active;
    active = entry.isIntersecting;
    if (active && !was) requestAnimationFrame(run);
  });
  io.observe(el);
  return () => {
    dead = true;
    io.disconnect();
  };
}

/** Puts the reason where the page tells what to do. */
export function sayFailed(root: HTMLElement) {
  root.querySelector('[data-art-ask] p, .art-how p')!.textContent = root.dataset.failed!;
}
