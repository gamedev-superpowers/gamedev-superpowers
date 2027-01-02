// Fix it room: a weak picture that gets one repair at a time, each next to the picture before it.
import { words } from '../words';
import { make } from './canvas';
import { createWipe, withSides } from './wipe';

interface FixItem {
  id: string;
  label: string;
  steps: { title: string; text: string; picture: string; lessonName: string | null; lessonHref: string | null }[];
}

export function mountFix(root: HTMLElement) {
  const fixes = JSON.parse(root.querySelector('[data-art-fix-data]')!.textContent!) as FixItem[];
  const picksEl = root.querySelector<HTMLElement>('[data-f-picks]')!;
  const titleEl = root.querySelector<HTMLElement>('[data-f-title]')!;
  const textEl = root.querySelector<HTMLElement>('[data-f-text]')!;
  const lessonEl = root.querySelector<HTMLElement>('[data-f-lesson]')!;
  const backBtn = root.querySelector<HTMLButtonElement>('[data-fix-back]')!;
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-fix-next]')!;
  const stripEl = root.querySelector<HTMLElement>('[data-f-strip]')!;
  const text = words.art;

  const wipe = createWipe(text.beforeOrAfter);
  const figure = withSides(wipe, '', '');
  const [leftEl, rightEl] = figure.querySelectorAll<HTMLElement>('.art-sides span');
  root.querySelector('[data-f-see]')!.replaceChildren(figure);

  let current = fixes[0];
  let step = 0;

  const go = async (n: number) => {
    step = n;
    const { steps } = current;
    const { title, text: why, picture, lessonName, lessonHref } = steps[n];
    const last = n === steps.length - 1;
    titleEl.textContent = title;
    textEl.textContent = why;
    lessonEl.replaceChildren(...(lessonHref ? [make('a', { className: 'art-under', href: lessonHref, textContent: lessonName! })] : []));
    backBtn.disabled = n === 0;
    nextBtn.textContent = last ? text.startAgain : n ? text.nextStep : text.startFixing;
    stripEl.querySelectorAll('button').forEach((btn, i) => {
      if (i === n) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
    const thumb = stripEl.children[n] as HTMLElement;
    stripEl.scrollLeft = thumb.offsetLeft - (stripEl.clientWidth - thumb.offsetWidth) / 2;

    // Each step shows the one thing it changed. The last one shows the whole way.
    leftEl.textContent = n ? (last ? text.whereStarted : text.stepBefore) : '';
    rightEl.textContent = n ? text.now : '';
    await wipe.show(n ? steps[last ? 0 : n - 1].picture : picture, n ? picture : undefined);
    if (n && step === n) wipe.sweep();
  };

  const open = (item: FixItem) => {
    current = item;
    picksEl.querySelectorAll('button').forEach((btn, i) => btn.setAttribute('aria-pressed', String(fixes[i] === item)));
    stripEl.replaceChildren(
      ...item.steps.map(({ title, picture }, i) => {
        const btn = make('button', { type: 'button', title }, make('img', { src: picture, alt: '', decoding: 'async' }), make('i', { textContent: String(i + 1) }));
        btn.setAttribute('aria-label', title);
        btn.addEventListener('click', () => void go(i));
        return make('li', {}, btn);
      }),
    );
    void go(0);
  };

  picksEl.replaceChildren(
    ...fixes.map((item) => {
      const btn = make('button', { type: 'button', textContent: item.label });
      btn.addEventListener('click', () => {
        open(item);
        history.replaceState(null, '', `#${item.id}`);
      });
      return btn;
    }),
  );
  nextBtn.addEventListener('click', () => void go(step === current.steps.length - 1 ? 0 : step + 1));
  backBtn.addEventListener('click', () => void go(step - 1));

  const openFromHash = () => open(fixes.find(({ id }) => id === location.hash.slice(1)) ?? fixes[0]);
  addEventListener('hashchange', openFromHash);
  openFromHash();
}
