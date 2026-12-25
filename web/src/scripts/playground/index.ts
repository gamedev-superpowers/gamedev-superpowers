import { words } from '../words';
import { LAP, SPEED, autoplayPresses, wrap } from './level';
import { Runner, type Techniques } from './runner';
import { loadEngine } from '../pixel-kit';
import { Scene } from './scene';
import { mountSession } from './session';

const STEP = 1 / 120;
const MAX_FRAME = 0.1;
const MANUAL_TIMEOUT = 5;

const PLAIN: Techniques = { coyote: false, buffer: false, squash: false, particles: false, parallax: false };

interface Lane {
  runner: Runner;
  scene?: Scene;
  canvas: HTMLCanvasElement;
  verdict: HTMLElement;
  falls: HTMLElement;
}

export function mountPlayground(root: HTMLElement) {
  const find = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const switches = [...root.querySelectorAll<HTMLInputElement>('[data-technique]')];
  const techniques = { ...PLAIN };
  const pauseButton = find<HTMLButtonElement>('[data-pause]');
  const jumpButton = find<HTMLButtonElement>('[data-jump]');
  const stage = find<HTMLElement>('[data-stage]');

  const lanes: Lane[] = [...root.querySelectorAll<HTMLElement>('[data-lane]')].map((element) => {
    const canvas = element.querySelector('canvas')!;
    return {
      runner: new Runner(element.dataset.lane === 'plain' ? PLAIN : techniques),
      canvas,
      verdict: element.querySelector('[data-verdict]')!,
      falls: element.querySelector('[data-falls]')!,
    };
  });

  let distance = 24;
  let pendingPress = false;
  let manualTime = 0;
  let paused = false;
  let visible = false;
  let ready = false;
  let loading = false;
  let frame = 0;
  let previous = 0;
  let accumulator = 0;

  const syncTechniques = () => {
    for (const input of switches) techniques[input.dataset.technique as keyof Techniques] = input.checked;
  };

  const autoplayPressed = (from: number, to: number) =>
    autoplayPresses.some((position) => wrap(position - from, LAP) < to - from);

  const step = () => {
    const next = distance + SPEED * STEP;
    const pressed = pendingPress || (manualTime <= 0 && autoplayPressed(distance, next));
    pendingPress = false;
    manualTime -= STEP;
    distance = next;
    for (const { runner } of lanes) runner.step(STEP, distance, pressed);
  };

  const draw = () => {
    for (const { runner, scene, verdict, falls } of lanes) {
      scene?.draw(runner, distance);
      const text = runner.verdict?.text ?? '';
      if (verdict.textContent !== text) {
        verdict.textContent = text;
        verdict.dataset.ok = String(runner.verdict?.ok ?? '');
      }
      const count = String(runner.falls);
      if (falls.textContent !== count) falls.textContent = count;
    }
  };

  const tick = (now: number) => {
    accumulator += Math.min((now - previous) / 1000, MAX_FRAME);
    previous = now;
    for (; accumulator >= STEP; accumulator -= STEP) step();
    draw();
    frame = requestAnimationFrame(tick);
  };

  const updateLoop = () => {
    cancelAnimationFrame(frame);
    if (paused || !visible || !ready) return;
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const jump = () => {
    if (paused) setPaused(false);
    pendingPress = true;
    manualTime = MANUAL_TIMEOUT;
  };

  const setPaused = (value: boolean) => {
    paused = value;
    pauseButton.textContent = paused ? words.playground.play : words.playground.pause;
    updateLoop();
  };

  switches.forEach((input) => input.addEventListener('change', syncTechniques));
  pauseButton.addEventListener('click', () => setPaused(!paused));
  stage.addEventListener('pointerdown', jump);
  jumpButton.addEventListener('pointerdown', jump);
  jumpButton.addEventListener('click', (event) => {
    if (event.detail === 0) jump();
  });
  jumpButton.addEventListener('keydown', (event) => {
    if (event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return;
    event.preventDefault();
    jump();
  });

  mountSession(root, syncTechniques);
  syncTechniques();

  const load = async () => {
    const { U, art } = await loadEngine();
    for (const lane of lanes) lane.scene = new Scene(lane.canvas, U);
    // The first drawing asks for the art.
    draw();
    await art.settled();
    ready = true;
    draw();
    updateLoop();
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !loading) {
      loading = true;
      load().catch(console.error);
    }
    updateLoop();
  }, { rootMargin: '200px' }).observe(stage);
}
