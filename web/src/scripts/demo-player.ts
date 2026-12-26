import { loadEngine } from './pixel-kit';
import { words } from './words';

// Mounts the full demo (canvas, controls and sliders) into a host element that names its
// lesson in data-slug and the scripts the demo needs in data-scripts.
export async function mountDemo(host: HTMLElement) {
  const engine = await loadEngine(...host.dataset.scripts!.split(' '), 'demos/phone', 'demos/runner');
  engine.mount!(host, host.dataset.slug!);
  const { hint } = host.dataset;
  if (!hint) return;
  host.querySelector('.demo-help summary')!.textContent = words.lesson.hint;
  host.querySelector('.demo-hint')!.textContent = hint;
}
