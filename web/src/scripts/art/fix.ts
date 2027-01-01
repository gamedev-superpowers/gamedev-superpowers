// Fix it room: step-by-step repair bench with an animated wipe divider and step thumbnail strip.
import { loadEngine } from '../pixel-kit';
import { fill, words } from '../words';
import { createFigure, createWipe, make, paintCanvas, prefersCalm, type WipeElement } from './canvas';

interface FixStep {
  title: string;
  text: string;
  lessonName: string | null;
  lessonHref: string | null;
}

interface FixItem {
  id: string;
  label: string;
  height: number;
  steps: FixStep[];
}

const FIX_WIDTH = 360;

export async function mountFix(root: HTMLElement) {
  const fixes = JSON.parse(root.querySelector('[data-art-fix-data]')!.textContent!) as FixItem[];
  const picksEl = root.querySelector<HTMLElement>('[data-f-picks]')!;
  const seeEl = root.querySelector<HTMLElement>('[data-f-see]')!;
  const titleEl = root.querySelector<HTMLElement>('[data-f-title]')!;
  const textEl = root.querySelector<HTMLElement>('[data-f-text]')!;
  const lessonEl = root.querySelector<HTMLElement>('[data-f-lesson]')!;
  const backBtn = root.querySelector<HTMLButtonElement>('[data-fix-back]')!;
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-fix-next]')!;
  const stripEl = root.querySelector<HTMLElement>('[data-f-strip]')!;
  const text = words.art;
  const calm = prefersCalm();

  await loadEngine('demos/artkit', 'demos/art-type', 'demos/art-drills');
  const { repairs } = window.ArtKit!;

  let current = fixes[0];
  let step = 0;
  let far = 0;
  let view: WipeElement | undefined;
  let ride = 0;

  const drawStep = (n: number) => (ctx: CanvasRenderingContext2D, w: number, h: number) => repairs[current.id](ctx, w, h, n);

  const sweep = (n: number) => {
    cancelAnimationFrame(ride);
    if (!view) return;
    if (!n || calm) {
      view.set(n ? 7 : 0);
      return;
    }
    const target = view;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 850);
      target.set(100 - 93 * (1 - (1 - t) ** 3));
      if (t < 1) ride = requestAnimationFrame(tick);
    };
    target.set(100);
    ride = requestAnimationFrame(tick);
    target.onpointerdown = () => cancelAnimationFrame(ride);
  };

  const go = (n: number) => {
    step = n;
    far = Math.max(far, n);
    const s = current.steps[n];
    const last = n === current.steps.length - 1;
    titleEl.textContent = s.title;
    textEl.textContent = s.text;
    if (s.lessonName && s.lessonHref) {
      lessonEl.replaceChildren(make('a', { className: 'art-under', href: s.lessonHref, textContent: s.lessonName }));
    } else {
      lessonEl.replaceChildren();
    }
    backBtn.disabled = n === 0;
    nextBtn.textContent = last ? text.startAgain : n ? text.nextStep : text.startFixing;

    const sideSpans = seeEl.querySelectorAll<HTMLElement>('.art-sides span');
    if (sideSpans[0]) sideSpans[0].textContent = n ? text.whereStarted : '';
    if (sideSpans[1]) sideSpans[1].textContent = n ? text.now : '';

    view?.draw(drawStep(0), drawStep(n));
    view?.classList.toggle('shut', n === 0);
    sweep(n);

    stripEl.replaceChildren(
      ...current.steps.map((item, i) => {
        const btn = make('button', { type: 'button' }, String(i + 1));
        btn.setAttribute('aria-label', i <= far ? item.title : fill(text.stepNumber, { at: i + 1 }));
        btn.title = i <= far ? item.title : '';
        if (i === n) btn.setAttribute('aria-current', 'step');
        btn.addEventListener('click', () => go(i));
        if (i <= far) {
          const c = make('canvas');
          btn.append(c);
          requestAnimationFrame(() => paintCanvas(c, FIX_WIDTH, current.height, drawStep(i)));
        }
        return make('li', {}, btn);
      }),
    );
  };

  const open = (item: FixItem, updateHash: boolean) => {
    cancelAnimationFrame(ride);
    view?.destroy();
    current = item;
    far = 0;
    picksEl.querySelectorAll<HTMLButtonElement>('button').forEach((btn, idx) => {
      btn.setAttribute('aria-pressed', String(fixes[idx] === item));
    });
    view = createWipe(FIX_WIDTH, item.height, drawStep(0), drawStep(0), text.beforeOrAfter);
    seeEl.replaceChildren(createFigure(make('div', { className: 'art-fit' }, view), ' ', ' '));
    go(0);
    if (updateHash) history.replaceState(null, '', `#${item.id}`);
  };

  picksEl.replaceChildren(
    ...fixes.map((item) => {
      const btn = make('button', { type: 'button', textContent: item.label });
      btn.addEventListener('click', () => open(item, true));
      return btn;
    }),
  );

  nextBtn.addEventListener('click', () => go(step === current.steps.length - 1 ? 0 : step + 1));
  backBtn.addEventListener('click', () => go(step - 1));

  const openFromHash = () => {
    const id = location.hash.slice(1);
    const match = fixes.find((f) => f.id === id);
    open(match ?? fixes[0], false);
  };

  addEventListener('hashchange', openFromHash);
  void document.fonts.ready.then(() => {
    view?.draw();
    stripEl.querySelectorAll<HTMLCanvasElement>('canvas').forEach((c, i) => paintCanvas(c, FIX_WIDTH, current.height, drawStep(i)));
  });
  openFromHash();
}
