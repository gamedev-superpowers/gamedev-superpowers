import { mountLessonDemo } from './lesson-demo';
import { doneSet, handbookPlace, onProgress } from './progress';
import { fill, words } from './words';

/** The contents of the handbook: point at a lesson and its demo runs on the monitor. */
export function mountHandbookContents(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const chapters = [...root.querySelectorAll<HTMLDetailsElement>('[data-chapter]')];
  const lessons = [...root.querySelectorAll<HTMLAnchorElement>('[data-lesson]')];
  const screen = find('[data-screen]');
  const tube = find<HTMLAnchorElement>('[data-tube]');
  const name = find<HTMLAnchorElement>('[data-screen-name]');
  const narrow = matchMedia('(width < 56rem)');
  let shown: HTMLAnchorElement | undefined;

  function show(lesson: HTMLAnchorElement) {
    if (lesson === shown) return;
    shown?.removeAttribute('data-on');
    lesson.setAttribute('data-on', '');
    shown = lesson;
    const { lesson: slug, scripts, tagline } = lesson.dataset;
    name.href = tube.href = lesson.href;
    name.textContent = find('[data-phosphor-name]').textContent = lesson.textContent;
    find('[data-screen-tagline]').textContent = tagline!;
    find('[data-phosphor-state]').textContent = scripts ? words.handbook.loading : words.handbook.noDemo;

    // The last demo stays on until there is a picture of the next one.
    const previous = [...tube.querySelectorAll('canvas')];
    previous.filter((canvas) => !('ready' in canvas.dataset)).forEach((canvas) => canvas.remove());
    if (!scripts) return previous.forEach((canvas) => canvas.remove());
    const canvas = document.createElement('canvas');
    Object.assign(canvas.dataset, { demo: slug, scripts });
    const clear = () => previous.forEach((old) => old.remove());
    const still = new Image();
    still.src = lesson.dataset.poster ?? '';
    still.decode().then(() => {
      canvas.style.backgroundImage = `url(${still.src})`;
      canvas.dataset.still = '';
      clear();
    }, () => new MutationObserver(clear).observe(canvas, { attributeFilter: ['data-ready'] }));
    tube.append(canvas);
    mountLessonDemo(canvas);
  }

  const firstOf = (chapter: Element) => chapter.querySelector<HTMLAnchorElement>('[data-lesson]')!;

  function placeScreen() {
    const open = chapters.find((chapter) => chapter.open);
    if (narrow.matches && open) open.querySelector('ol')!.before(screen);
    else find('[data-screen-place]').append(screen);
  }

  /** One chapter is open at a time. The row that was pressed stays where it is on the screen. */
  function open(chapter?: HTMLDetailsElement, pressed?: HTMLElement) {
    const before = pressed?.getBoundingClientRect().top ?? 0;
    chapters.forEach((other) => (other.open = other === chapter));
    placeScreen();
    if (pressed) scrollBy(0, pressed.getBoundingClientRect().top - before);
    if (chapter && !chapter.contains(shown ?? null)) show(firstOf(chapter));
  }

  chapters.forEach((chapter) => {
    const summary = chapter.querySelector('summary')!;
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      open(chapter.open ? undefined : chapter, chapter);
    });
    summary.addEventListener('pointerenter', ({ pointerType }) => {
      if (pointerType === 'mouse' && !narrow.matches && !chapter.contains(shown ?? null)) show(firstOf(chapter));
    });
  });
  lessons.forEach((lesson) => {
    lesson.addEventListener('pointerenter', () => show(lesson));
    lesson.addEventListener('focus', () => show(lesson));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) =>
    button.addEventListener('click', () => {
      const next = lessons[(lessons.indexOf(shown!) + Number(button.dataset.step) + lessons.length) % lessons.length];
      open(next.closest('details')!);
      show(next);
    }),
  );
  narrow.addEventListener('change', placeScreen);

  const links = [...root.querySelectorAll<HTMLAnchorElement>('.parts a')];
  const sections = links.map((link) => find(link.hash));
  const here = new IntersectionObserver(
    () => {
      const above = sections.filter((section) => section.getBoundingClientRect().top <= innerHeight / 4).length;
      const current = Math.max(0, above - 1);
      links.forEach((link, index) => {
        if (index !== current) return link.removeAttribute('aria-current');
        link.setAttribute('aria-current', 'true');
        const strip = link.parentElement!;
        strip.scrollTo({ left: link.offsetLeft - strip.offsetLeft + link.offsetWidth / 2 - strip.clientWidth / 2 });
      });
    },
    // Everything above the line, so that a jump past several parts is noticed too.
    { rootMargin: '99999px 0px -75%' },
  );
  sections.forEach((section) => here.observe(section));

  function paint() {
    const done = doneSet();
    lessons.forEach((lesson) => lesson.toggleAttribute('data-read', done.has(lesson.dataset.lesson!)));
    chapters.forEach((chapter) => {
      const total = chapter.querySelectorAll('[data-lesson]').length;
      const read = chapter.querySelectorAll('[data-read]').length;
      const count = chapter.querySelector<HTMLElement>('[data-count]')!;
      count.textContent =
        read === total
          ? words.handbook.readDone
          : read
            ? fill(words.handbook.readProgress, { read, total })
            : fill(words.handbook.lessonsCount, { total });
      count.toggleAttribute('data-complete', read === total);
    });
    // The lesson left open comes first, then the next one not read yet.
    const place = Math.max(lessons.findIndex((lesson) => lesson.dataset.lesson === handbookPlace()), 0);
    const next = [...lessons.slice(place), ...lessons].find((lesson) => !('read' in lesson.dataset)) ?? lessons[0];
    const start = find<HTMLAnchorElement>('[data-start]');
    start.href = next.href;
    start.firstElementChild!.textContent = place || done.size ? words.handbook.continueReading : words.handbook.startReading;
    find('[data-start-name]').textContent = next.textContent;
    return next;
  }

  onProgress(paint);
  const next = paint();
  open(next.closest('details')!);
  show(next);
  if (location.hash.startsWith('#part-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
