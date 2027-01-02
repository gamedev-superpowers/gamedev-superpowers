// Two pictures of the studio, one over the other, with an edge that can be dragged.
import { make } from './canvas';

const ARROWS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg>';

export interface Wipe extends HTMLDivElement {
  /** Shows other pictures. With one picture there is nothing to compare, so the edge goes away. */
  show(before: string, after?: string): Promise<void>;
  set(percent: number): void;
  /** Moves the edge until nearly all of the second picture is visible. */
  sweep(): void;
}

export function createWipe(label: string): Wipe {
  const before = make('img', { alt: '' });
  const after = make('img', { alt: '' });
  const knob = make('i');
  knob.innerHTML = ARROWS;
  const range = make('input', { type: 'range', min: '0', max: '100', step: '0.1' });
  range.setAttribute('aria-label', label);
  const el = make('div', { className: 'art-wipe' }, before, after, knob, range) as Wipe;
  let ride = 0;

  el.set = (percent) => {
    range.value = String(percent);
    el.style.setProperty('--at', `${percent}%`);
  };
  el.show = async (first, second) => {
    cancelAnimationFrame(ride);
    el.classList.toggle('shut', !second);
    before.src = first;
    after.src = second ?? first;
    await Promise.allSettled([before.decode(), after.decode()]);
  };
  el.sweep = () => {
    cancelAnimationFrame(ride);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 850);
      el.set(100 - 93 * (1 - (1 - t) ** 3));
      if (t < 1) ride = requestAnimationFrame(step);
    };
    el.set(100);
    ride = requestAnimationFrame(step);
  };
  range.addEventListener('input', () => {
    cancelAnimationFrame(ride);
    el.style.setProperty('--at', `${range.value}%`);
  });
  el.set(50);
  return el;
}

/** The pictures with a word under each side. */
export function withSides(inner: HTMLElement, left: string, right: string) {
  const sides = make('figcaption', { className: 'art-sides' }, make('span', { textContent: left }), make('span', { textContent: right }));
  return make('figure', {}, inner, sides);
}
