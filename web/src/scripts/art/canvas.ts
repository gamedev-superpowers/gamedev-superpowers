// Shared canvas drawing, resize/visibility loops, and draggable before/after wipe widget.
import type { Drill, Picture } from './types';

export const DRILL_WIDTH = 320;
const TALL_SCENES = ['card', 'poster'];
export const drillHeight = (drill: Drill) => (TALL_SCENES.includes(drill.scene) ? 350 : 260);
export const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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

export interface WipeElement extends HTMLDivElement {
  set(percent: number): void;
  draw(before?: Picture, after?: Picture): void;
  destroy(): void;
}

/** One picture over another, with a draggable divider. */
export function createWipe(w: number, h: number, before: Picture, after: Picture, label: string): WipeElement {
  const canvasA = make('canvas');
  const canvasB = make('canvas');
  const knob = make('i');
  knob.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg>';
  const range = make('input', { type: 'range', min: '0', max: '100', step: '0.1', value: '50' });
  range.setAttribute('aria-label', label);

  const el = make('div', { className: 'art-wipe' }, canvasA, canvasB, knob, range) as WipeElement;
  el.style.setProperty('--ar', String(w / h));
  range.addEventListener('input', () => el.style.setProperty('--at', `${range.value}%`));

  let curBefore = before;
  let curAfter = after;
  el.set = (percent: number) => {
    range.value = String(percent);
    el.style.setProperty('--at', `${percent}%`);
  };
  el.draw = (nextBefore = curBefore, nextAfter = curAfter) => {
    curBefore = nextBefore;
    curAfter = nextAfter;
    paintCanvas(canvasA, w, h, curBefore, 0.6);
    paintCanvas(canvasB, w, h, curAfter, 0.6);
  };
  const stopResize = onResize(() => el.draw(), el);
  el.destroy = () => stopResize();
  return el;
}

export function createFigure(inner: HTMLElement, left: string, right: string) {
  const fig = make('figure', {}, inner);
  const first = inner.firstElementChild as HTMLElement | null;
  const ar = first ? first.style.getPropertyValue('--ar') || getComputedStyle(first).getPropertyValue('--ar') : '';
  fig.style.setProperty('--ar', ar || '1.5');
  if (left) {
    fig.append(make('div', { className: 'art-sides' }, make('span', { textContent: left }), make('span', { textContent: right })));
  }
  return fig;
}

/** Puts the reason where the page tells what to do. */
export function sayFailed(root: HTMLElement) {
  root.querySelector('[data-art-ask] p, .art-how p')!.textContent = root.dataset.failed!;
}
