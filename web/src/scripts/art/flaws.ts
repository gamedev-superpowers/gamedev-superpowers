// What looks wrong? room: 16 visual problem cards opening into interactive before/after comparisons.
import { loadEngine } from '../pixel-kit';
import { fill, words } from '../words';
import { animationLoop, createFigure, createWipe, DRILL_WIDTH, drillHeight, make, paintCanvas, prefersCalm } from './canvas';
import type { Drill } from './types';

interface FlawCause {
  cause: string;
  check: string;
  fix: string;
  drill: string | null;
  lessonName: string;
  lessonHref: string;
  still: string;
}

interface FlawItem {
  anchor: string;
  name: string;
  cover: number;
  causes: FlawCause[];
}

const SEED = 7;

export async function mountFlaws(root: HTMLElement) {
  const flaws = JSON.parse(root.querySelector('[data-art-flaws-data]')!.textContent!) as FlawItem[];
  const pickPanel = root.querySelector<HTMLElement>('[data-w-pick]')!;
  const onePanel = root.querySelector<HTMLElement>('[data-w-one]')!;
  const signsEl = root.querySelector<HTMLElement>('[data-w-signs]')!;
  const backBtn = root.querySelector<HTMLButtonElement>('[data-w-back]')!;
  const seeEl = root.querySelector<HTMLElement>('[data-w-see]')!;
  const nameEl = root.querySelector<HTMLElement>('[data-w-name]')!;
  const causesEl = root.querySelector<HTMLElement>('[data-w-causes]')!;
  const checkLabel = root.dataset.checkLabel ?? 'Check it';
  const fixLabel = root.dataset.fixLabel ?? 'Fix it';
  const text = words.art;
  const calm = prefersCalm();

  await loadEngine('demos/artkit', 'demos/art-type', 'demos/art-drills');
  const drills = window.ArtKit!.drills;
  const byId: Record<string, Drill> = Object.fromEntries(drills.map((d) => [d.id, d]));

  const redrawThumbs = new Map<HTMLCanvasElement, () => void>();
  let currentFlaw = 0;
  let stopDetail = () => {};

  const cards = flaws.map((flaw, index) => {
    const coverCause = flaw.causes[flaw.cover];
    const drill = coverCause?.drill ? byId[coverCause.drill] : undefined;
    let art: HTMLElement;
    if (drill) {
      const canvas = make('canvas');
      const h = drillHeight(drill);
      const pics = drill.make(SEED, 1);
      redrawThumbs.set(canvas, () => paintCanvas(canvas, DRILL_WIDTH, h, pics.bad, 0.6));
      art = canvas;
    } else {
      art = make('img', { src: coverCause?.still ?? '', alt: '' });
    }
    const btn = make('button', { type: 'button' }, make('span', { className: 'art-thumb' }, art), make('b', { textContent: flaw.name }));
    btn.addEventListener('click', () => openFlaw(index, true));
    signsEl.append(make('li', {}, btn));
    return btn;
  });

  const paintAllThumbs = () => redrawThumbs.forEach((fn) => fn());

  const showCause = (causeIndex: number) => {
    stopDetail();
    stopDetail = () => {};
    const c = flaws[currentFlaw].causes[causeIndex];
    const drill = c.drill ? byId[c.drill] : undefined;

    causesEl.querySelectorAll('li').forEach((li, i) => {
      li.classList.toggle('on', i === causeIndex);
      li.querySelector('button')?.setAttribute('aria-expanded', String(i === causeIndex));
    });

    if (!drill) {
      const img = make('img', { src: c.still, alt: c.lessonName });
      img.style.setProperty('--ar', '1.6');
      seeEl.replaceChildren(createFigure(make('div', { className: 'art-fit' }, img), fill(text.fromLesson, { name: c.lessonName }), ''));
      return;
    }

    const h = drillHeight(drill);
    const pics = drill.make(SEED, 1);
    if (drill.anim) {
      const canvasA = make('canvas');
      const canvasB = make('canvas');
      const twins = make('div', { className: 'art-twins' }, canvasA, canvasB);
      seeEl.replaceChildren(createFigure(make('div', { className: 'art-fit' }, twins), text.wrong, text.fixed));
      const draw = (t: number) => {
        paintCanvas(canvasA, DRILL_WIDTH, h, pics.bad, t);
        paintCanvas(canvasB, DRILL_WIDTH, h, pics.good, t);
      };
      draw(0.6);
      if (!calm) stopDetail = animationLoop(seeEl, draw);
    } else {
      const wipe = createWipe(DRILL_WIDTH, h, pics.bad, pics.good, text.wrongOrFixed);
      seeEl.replaceChildren(createFigure(make('div', { className: 'art-fit' }, wipe), text.wrong, text.fixed));
      stopDetail = () => wipe.destroy();
    }
  };

  const setDetail = (on: boolean) => {
    onePanel.hidden = !on;
    pickPanel.hidden = on;
    if (!on) {
      stopDetail();
      stopDetail = () => {};
      requestAnimationFrame(paintAllThumbs);
    }
  };

  const openFlaw = (index: number, updateHash: boolean) => {
    currentFlaw = index;
    const flaw = flaws[index];
    setDetail(true);
    nameEl.textContent = flaw.name;
    causesEl.replaceChildren(
      ...flaw.causes.map((c, n) => {
        const trigger = make('button', { type: 'button', textContent: c.cause });
        trigger.addEventListener('click', () => showCause(n));
        const body = make(
          'div',
          {},
          make('p', {}, make('b', { textContent: checkLabel }), c.check),
          make('p', {}, make('b', { textContent: fixLabel }), c.fix),
          make('a', { className: 'art-under', href: c.lessonHref, textContent: c.lessonName }),
        );
        return make('li', {}, trigger, body);
      }),
    );
    showCause(flaw.cover);
    if (updateHash) history.pushState(null, '', `#${flaw.anchor}`);
    scrollTo({ top: 0, behavior: 'instant' });
  };

  backBtn.addEventListener('click', () => {
    setDetail(false);
    if (location.hash) history.pushState(null, '', location.pathname);
    cards[currentFlaw]?.focus();
  });

  document.querySelector('[data-art-tab="flaws"]')?.addEventListener('click', (event) => {
    if (!onePanel.hidden) {
      event.preventDefault();
      setDetail(false);
      if (location.hash) history.pushState(null, '', location.pathname);
    }
  });

  const syncFromHash = () => {
    const hash = location.hash.slice(1);
    const idx = hash ? flaws.findIndex((f) => f.anchor === hash) : -1;
    if (idx >= 0) openFlaw(idx, false);
    else setDetail(false);
  };

  addEventListener('hashchange', syncFromHash);
  addEventListener('popstate', syncFromHash);
  addEventListener('resize', paintAllThumbs);
  void document.fonts.ready.then(paintAllThumbs);
  requestAnimationFrame(paintAllThumbs);
  syncFromHash();
}
