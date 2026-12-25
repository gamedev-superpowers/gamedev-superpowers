import type { DemoParam } from './pixel-kit';
import { playChime } from './progress';
import { words } from './words';

const MOST_MISSIONS = 3;
/** How close to an end of its range a slider has to get. */
const END_ZONE = 0.05;
const POINT_MS = 1800;

interface Mission {
  item: HTMLElement;
  left: Set<string>;
}

/** A sentence with a control's name in bold. The name comes from the demo, so it goes in as text. */
function sentence(text: string, name = '') {
  const template = document.createElement('template');
  template.innerHTML = text;
  const strong = template.content.querySelector('strong')!;
  strong.textContent = strong.textContent!.replace('{name}', () => name);
  return template.content;
}

/** Asks the visitor to try the demo's own controls, shows where each one is, and ticks it off when used. */
export function mountMissions(host: HTMLElement, box: HTMLElement) {
  const demo = window.Demo!;
  const definition = demo.defs[host.dataset.slug!];
  if (!definition) return;
  const values = demo.tuned?.[host.dataset.slug!] ?? {};
  const list = box.querySelector('ul')!;
  const missions = new Map<string, Mission>();

  let pointed: HTMLElement | null = null;
  let pointTimer = 0;
  const unpoint = () => {
    clearTimeout(pointTimer);
    pointed?.removeAttribute('data-point');
  };
  const pointAt = (key: string) => {
    unpoint();
    const control = host.querySelector<HTMLElement>(key === 'play' ? '[data-a="mode"]' : `[data-k="${key}"]`);
    pointed = control?.closest<HTMLElement>('.dp') ?? control;
    if (!control || !pointed) return;
    pointed.dataset.point = '';
    pointed.scrollIntoView({ block: 'nearest' });
    control.focus({ preventScroll: true });
    pointTimer = window.setTimeout(unpoint, POINT_MS);
  };
  host.addEventListener('focusout', unpoint);

  const add = (key: string, text: Node, goals: string[]) => {
    if (missions.size === MOST_MISSIONS) return;
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.title = words.lesson.where;
    const copy = document.createElement('span');
    copy.append(text);
    button.append(copy);
    button.addEventListener('click', () => pointAt(key));
    item.append(button);
    list.append(item);
    missions.set(key, { item, left: new Set(goals) });
  };

  if (definition.play) add('play', sentence(words.lesson.play), ['played']);
  definition.params
    .filter((param) => !definition.visible || definition.visible(param, values))
    .forEach((param: DemoParam) => {
      if (param.type === 'bool') add(param.k, sentence(words.lesson.switch, param.label), ['changed']);
      else if (param.type === 'select') add(param.k, sentence(words.lesson.select, param.label), ['changed']);
      else add(param.k, sentence(words.lesson.push, param.label), ['low', 'high']);
    });
  if (!missions.size) return;
  box.hidden = false;

  const reach = (key: string | undefined, goal: string) => {
    const mission = missions.get(key ?? '');
    if (!mission?.left.delete(goal)) return;
    mission.item.dataset.state = mission.left.size ? 'half' : 'done';
    if ([...missions.values()].some(({ left }) => left.size)) return;
    box.dataset.done = '';
    playChime('pass');
  };

  host.addEventListener('input', ({ target }) => {
    if (target instanceof HTMLSelectElement) return reach(target.dataset.k, 'changed');
    if (!(target instanceof HTMLInputElement)) return;
    if (target.type === 'checkbox') return reach(target.dataset.k, 'changed');
    const share = (target.valueAsNumber - Number(target.min)) / (Number(target.max) - Number(target.min));
    if (share <= END_ZONE) reach(target.dataset.k, 'low');
    if (share >= 1 - END_ZONE) reach(target.dataset.k, 'high');
  });
  host.addEventListener('click', ({ target }) => {
    if ((target as Element).closest('canvas, [data-a="mode"]')) reach('play', 'played');
  });
}
