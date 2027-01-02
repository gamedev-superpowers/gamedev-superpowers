// What looks wrong? room: a card for each complaint, which opens its likely causes, each with a wrong and a fixed picture.
import { words } from '../words';
import { make } from './canvas';
import { createWipe, withSides } from './wipe';

interface FlawCause {
  cause: string;
  see: string;
  check: string;
  fix: string;
  /** The pictures are short films, so they play side by side. */
  moves: boolean;
  bad: string;
  good: string;
  lessonName: string;
  lessonHref: string;
}

interface FlawItem {
  anchor: string;
  name: string;
  causes: FlawCause[];
}

export function mountFlaws(root: HTMLElement) {
  const flaws = JSON.parse(root.querySelector('[data-art-flaws-data]')!.textContent!) as FlawItem[];
  const pickPanel = root.querySelector<HTMLElement>('[data-w-pick]')!;
  const onePanel = root.querySelector<HTMLElement>('[data-w-one]')!;
  const cards = [...root.querySelectorAll<HTMLAnchorElement>('[data-w-sign]')];
  const backLink = root.querySelector<HTMLAnchorElement>('[data-w-back]')!;
  const seeEl = root.querySelector<HTMLElement>('[data-w-see]')!;
  const nameEl = root.querySelector<HTMLElement>('[data-w-name]')!;
  const causesEl = root.querySelector<HTMLElement>('[data-w-causes]')!;
  const checkLabel = root.dataset.checkLabel!;
  const fixLabel = root.dataset.fixLabel!;
  const text = words.art;

  const wipe = createWipe(text.wrongOrFixed);
  const still = withSides(wipe, text.wrong, text.fixed);
  let opened = -1;

  const showCause = (flaw: FlawItem, index: number) => {
    causesEl.querySelectorAll('li').forEach((li, i) => {
      li.classList.toggle('on', i === index);
      li.querySelector('button')!.setAttribute('aria-expanded', String(i === index));
    });
    const { moves, bad, good } = flaw.causes[index];
    if (moves) {
      const twins = make('div', { className: 'art-twins' }, make('img', { src: bad, alt: '' }), make('img', { src: good, alt: '' }));
      seeEl.replaceChildren(withSides(twins, text.wrong, text.fixed));
      return;
    }
    if (still.parentElement !== seeEl) seeEl.replaceChildren(still);
    void wipe.show(bad, good);
    wipe.set(50);
  };

  const openFlaw = (index: number) => {
    opened = index;
    const flaw = flaws[index];
    onePanel.hidden = false;
    pickPanel.hidden = true;
    nameEl.textContent = flaw.name;
    causesEl.replaceChildren(
      ...flaw.causes.map((c, n) => {
        const trigger = make('button', { type: 'button', textContent: c.cause });
        trigger.addEventListener('click', () => showCause(flaw, n));
        const body = make(
          'div',
          {},
          make('p', { textContent: c.see }),
          make('p', {}, make('b', { textContent: checkLabel }), c.check),
          make('p', {}, make('b', { textContent: fixLabel }), c.fix),
          make('a', { className: 'art-under', href: c.lessonHref, textContent: c.lessonName }),
        );
        return make('li', {}, trigger, body);
      }),
    );
    showCause(flaw, 0);
    scrollTo({ top: 0, behavior: 'instant' });
  };

  const close = () => {
    onePanel.hidden = true;
    pickPanel.hidden = false;
    cards[opened]?.focus();
    opened = -1;
  };

  const syncFromHash = () => {
    const index = flaws.findIndex(({ anchor }) => anchor === location.hash.slice(1));
    if (index >= 0) openFlaw(index);
    else close();
  };
  const closeHere = (event: Event) => {
    if (onePanel.hidden) return;
    event.preventDefault();
    history.pushState(null, '', location.pathname);
    close();
  };

  backLink.addEventListener('click', closeHere);
  document.querySelector('[data-art-tab="flaws"]')?.addEventListener('click', closeHere);
  addEventListener('hashchange', syncFromHash);
  addEventListener('popstate', syncFromHash);
  syncFromHash();
}
