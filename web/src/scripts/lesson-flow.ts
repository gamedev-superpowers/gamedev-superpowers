import { mountCopyButtons } from './copy-code';
import { mountMissions } from './demo-missions';
import { mountDemo } from './demo-player';
import {
  isDone,
  isMastered,
  lessonMemory,
  lessonStatus,
  onProgress,
  paintProgress,
  rememberLesson,
  setDone,
  setLast,
  studyPath,
} from './progress';
import { fill, isTranslated, words } from './words';
import { mountFinishRun } from './scenes/finish-run';

const { lesson: t } = words;

/** Longest dock label, in characters, that fits a phone beside the other buttons. */
const SHORT_LABEL = 14;
/** Chinese and Japanese letters take the room of two. */
const WIDE = /[\u3000-\u9fff\uff00-\uffef]/g;

/**
 * Where the demo sits: a picture beside the idea, large with its controls while you try it,
 * and out of the way after that. The dock's button brings it back beside the text.
 */
const LAYOUTS: Record<string, string> = { learn: 'watch', try: 'open', deeper: 'read', check: 'solo', done: 'solo' };

export function mountLesson(root: HTMLElement) {
  const slug = root.dataset.lesson!;
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  const stepLinks = [...root.querySelectorAll<HTMLAnchorElement>('[data-step-link]')];
  const actGroups = [...root.querySelectorAll<HTMLElement>('[data-act-group]')];
  const dock = find('[data-dock]');
  const modeLink = find<HTMLAnchorElement>('[data-mode-link]');
  const back = find<HTMLAnchorElement>('[data-back]');
  const next = find<HTMLAnchorElement>('[data-next]');
  const nextLabel = find('[data-dock-label]');
  const place = find('[data-place]');
  const contents = find<HTMLDialogElement>('[data-contents]');
  const contentsOpen = find<HTMLButtonElement>('[data-contents-open]');
  const demoToggle = root.querySelector<HTMLButtonElement>('[data-demo-toggle]');
  const last = steps.length - 1;
  const seen = new Set<HTMLElement>();
  const settled = new Set<string>();

  let current = 0;
  let transition: ViewTransition | undefined;

  const { step: stoppedAt } = lessonMemory(slug);

  setLast(slug);

  followStudyPath();
  mountDemos();
  mountCopyButtons(root);
  mountVariants();
  const scene = find<HTMLCanvasElement>('[data-finish-scene]');
  mountFinishRun(scene);
  onProgress(paintStatus);
  paintStatus();

  // Opened from a study path: "next", the way back and the contents follow the path.
  function followStudyPath() {
    // A path is a list of English lessons.
    if (isTranslated) return;
    const path = studyPath();
    const at = path?.following ? path.lessons.findIndex((item) => item.slug === slug) : -1;
    if (!path || at < 0) return;
    const lessonUrl = (item: { slug: string }) => `../${item.slug}/`;
    const place = fill(t.place, { at: at + 1, all: path.lessons.length });

    const barLink = find<HTMLAnchorElement>('[data-bar-back]');
    barLink.href = path.url;
    barLink.setAttribute('aria-label', fill(t.backTo, { name: path.name }));
    find('[data-bar-name]').textContent = `${path.name} · ${place}`;

    const group = find<HTMLAnchorElement>('[data-contents-group]');
    group.href = path.url;
    group.textContent = path.name;
    find('[data-contents-lessons]').replaceChildren(
      ...path.lessons.map((item) => {
        const row = document.createElement('li');
        row.dataset.lessonSlug = item.slug;
        const link = document.createElement('a');
        link.href = lessonUrl(item);
        link.textContent = item.name;
        if (item.slug === slug) link.setAttribute('aria-current', 'page');
        row.append(link);
        return row;
      }),
    );

    const after = path.lessons[at + 1];
    root.dataset.nextLesson = after ? lessonUrl(after) : path.url;
    root.dataset.nextName = after ? after.name : path.name;
    const card = root.querySelector<HTMLAnchorElement>('[data-next-card]');
    if (!card) return;
    card.hidden = !after;
    if (!after) return;
    card.href = lessonUrl(after);
    card.querySelector('[data-card-kicker]')!.textContent = fill(t.nextIn, { name: path.name, at: at + 2, all: path.lessons.length });
    card.querySelector('[data-card-name]')!.textContent = after.name;
    card.querySelector('[data-card-tagline]')!.innerHTML = after.taglineHtml;
    card.querySelector('[data-card-minutes]')!.textContent = fill(t.minutes, { count: after.minutes });
    const canvas = card.querySelector('canvas');
    if (canvas && after.demoScripts) {
      canvas.dataset.demo = after.slug;
      canvas.dataset.scripts = after.demoScripts;
    }
  }

  function mountDemos() {
    const host = root.querySelector<HTMLElement>('.lesson-demo .demo');
    if (host) {
      mountDemo(host)
        .then(() => mountMissions(host, find('[data-missions]')))
        .catch(console.error);
    }
  }

  function mountVariants() {
    root.querySelectorAll<HTMLElement>('[data-variants]').forEach((box) => {
      const buttons = [...box.querySelectorAll<HTMLButtonElement>('[data-variant]')];
      const panels = [...box.querySelectorAll<HTMLElement>('[data-variant-panel]')];
      const pick = (index: number) => {
        buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
        panels.forEach((panel, i) => (panel.hidden = i !== index));
      };
      buttons.forEach((button, index) => button.addEventListener('click', () => pick(index)));
      pick(0);
    });
  }

  function paintStatus() {
    paintProgress(root);
    const state = lessonStatus(slug);
    const label = find('[data-lesson-status]');
    label.hidden = state === 'todo';
    label.dataset.state = state;
    label.textContent = { todo: '', read: t.read, mastered: t.mastered, review: t.review }[state];

    const mastered = isMastered(slug) && state !== 'review';
    scene.toggleAttribute('data-won', mastered);
    find('[data-finish-kicker]').textContent = mastered ? t.mastered : state === 'review' ? t.inReview : t.end;
    find('[data-finish-note]').textContent = mastered
      ? t.masteredNote
      : state === 'review'
        ? t.reviewNote
        : root.querySelector('[data-kind="check"]')
          ? t.answerNote
          : '';
  }

  // The step holding the hash target: the step itself or anything inside it.
  function stepFor(hash: string) {
    const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    return { target, index: target ? steps.findIndex((step) => step.contains(target)) : -1 };
  }

  function paintDock() {
    const step = steps[current];
    const after = steps[current + 1];
    const waiting =
      (step.dataset.kind === 'recall' && !settled.has('recall')) ||
      (step.dataset.kind === 'check' && !settled.has('check'));
    back.hidden = current === 0;
    if (current > 0) back.href = '#' + steps[current - 1].id;
    next.href = after ? '#' + after.id : root.dataset.nextLesson!;
    next.toggleAttribute('data-waiting', waiting);
    nextLabel.textContent = waiting ? t.skip : after ? after.dataset.title! : root.dataset.nextName!;
    nextLabel.toggleAttribute('data-long', nextLabel.textContent.replace(WIDE, '--').length > SHORT_LABEL);
    place.textContent = fill(t.place, { at: current + 1, all: steps.length });
  }

  function paintBar() {
    stepLinks.forEach((link) => {
      const index = steps.findIndex(({ id }) => id === link.dataset.stepLink);
      link.toggleAttribute('data-seen', seen.has(steps[index]));
      if (index === current) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
    // The reading page has the same sections, apart from the exercises.
    const { step: act } = steps[current].dataset;
    modeLink.hash = current > 0 && act !== 'check' && act !== 'done' ? steps[current].id : '';
    actGroups.forEach((group) =>
      group.toggleAttribute('data-current', group.dataset.actGroup === act),
    );
  }

  function showDemo(open: boolean) {
    if (!demoToggle) return;
    root.toggleAttribute('data-demo-open', open);
    demoToggle.setAttribute('aria-pressed', String(open));
    demoToggle.textContent = open ? t.hideDemo : t.openDemo;
  }

  function render() {
    steps.forEach((step, index) => (step.hidden = index !== current));
    const layout = LAYOUTS[steps[current].dataset.step!];
    root.dataset.layout = layout === 'read' && root.hasAttribute('data-demo-open') ? 'dock' : layout;
    paintBar();
    paintDock();
  }

  function show(index: number, target: HTMLElement | null) {
    current = Math.min(Math.max(index, 0), last);
    const step = steps[current];
    seen.add(step);
    if (step.dataset.step !== 'deeper') showDemo(false);
    render();
    rememberLesson(slug, {
      step: current > 0 && current < last ? { id: step.id, title: step.dataset.title!, at: current + 1, of: steps.length } : undefined,
    });
    const learned = steps.filter(({ dataset }) => dataset.step === 'learn' || dataset.step === 'deeper').every((item) => seen.has(item));
    if (current === last && learned && !isDone(slug)) setDone(slug, true);
    find('[data-resume]').hidden = true;
    const folded = target?.closest('details');
    if (folded) folded.open = true;
    if (target && target !== step) target.scrollIntoView({ block: 'start', behavior: 'instant' });
    else scrollTo({ top: root.offsetTop, behavior: 'instant' });
    step.focus({ preventScroll: true });
  }

  function go(index: number, target: HTMLElement | null = null) {
    transition?.skipTransition();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !document.startViewTransition) return show(index, target);
    root.dataset.direction = index < current ? 'back' : 'next';
    transition = document.startViewTransition(() => show(index, target));
    // A skipped transition rejects; the step itself has already changed.
    transition.ready.catch(() => {});
  }

  function followHash() {
    const { index, target } = stepFor(location.hash);
    const wanted = Math.max(index, 0);
    if (wanted !== current) go(wanted, target);
  }

  // Step links change the step at once and leave an entry in history, so Back walks the lesson in reverse.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    if (contents.open) contents.close();
    const hash = link.getAttribute('href')!;
    const { index, target } = stepFor(hash);
    if (index < 0) return;
    event.preventDefault();
    if (hash !== location.hash) history.pushState(null, '', hash);
    go(index, target);
  });
  addEventListener('hashchange', followHash);
  addEventListener('popstate', followHash);

  document.addEventListener('keydown', (event) => {
    if (contents.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const focused = document.activeElement;
    if (focused?.matches('input, select, textarea, canvas, pre, .table-wrap')) return;
    const onward = event.key === 'Enter' && focused?.matches('[data-step], [data-check-feedback]');
    if (event.key === 'ArrowRight' || onward) next.click();
    else if (event.key === 'ArrowLeft' && !back.hidden) back.click();
    else return;
    event.preventDefault();
  });

  const settle = (name: string) => () => {
    settled.add(name);
    paintDock();
  };
  root.addEventListener('lesson:recalled', settle('recall'));
  root.addEventListener('lesson:checked', settle('check'));

  demoToggle?.addEventListener('click', () => {
    const open = !root.hasAttribute('data-demo-open');
    showDemo(open);
    render();
    if (open) scrollTo({ top: root.offsetTop, behavior: 'smooth' });
  });

  contentsOpen.addEventListener('click', () => contents.showModal());
  find('[data-contents-close]').addEventListener('click', () => contents.close());
  contents.addEventListener('click', ({ target }) => {
    if (target === contents) contents.close();
  });
  root.dataset.ready = '';
  dock.hidden = false;
  const { index, target } = stepFor(location.hash);
  if (index > 0 || (index === 0 && target !== steps[0])) {
    show(index, target);
    return;
  }
  seen.add(steps[0]);
  render();
  if (stoppedAt && document.getElementById(stoppedAt.id)) {
    const resume = find<HTMLAnchorElement>('[data-resume]');
    resume.href = '#' + stoppedAt.id;
    resume.textContent = fill(t.pickUp, { title: stoppedAt.title });
    resume.hidden = false;
  }
}
